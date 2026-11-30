// ===== 다국어 자동 번역 =====
// 다른 언어로 쓰인 글은 X(트위터)처럼 내 언어로 자동 번역해 보여준다.
// - 글의 언어 감지 (한글/일본어/중국어/영문/그 외)
// - 화면에 보이는 글만 번역(IntersectionObserver) → 빠르게 표시
// - 자동 번역 ON(기본) 이면 번역문을 먼저 보여주고, 원문 보기로 전환
// - 번역 결과는 브라우저에 캐시 (같은 글은 다시 번역하지 않음)
// - 번역은 외부 번역 엔진을 사용하므로 원문이 전송될 수 있음 (자동 번역 끄기 제공)

const TRANSLATE_CACHE_KEY = 'eb_translate_cache_v1';
const AUTO_TRANSLATE_KEY = 'eb_auto_translate';
const SB_TRANSLATE_FN = 'https://ufvqbjduffflcijtrkkn.supabase.co/functions/v1/translate';
const MAX_CACHE = 400;
const MAX_CHARS = 1800;

let trSeq = 0;
const trTexts = new Map();          // data-tr-id → 원문
const trPending = new Map();        // 캐시키 → 진행중 Promise
let trCache = {};
let trObserver = null;

try { trCache = JSON.parse(localStorage.getItem(TRANSLATE_CACHE_KEY) || '{}') || {}; } catch (e) { trCache = {}; }

function trSaveCache() {
  try {
    const keys = Object.keys(trCache);
    if (keys.length > MAX_CACHE) {
      const sorted = keys.sort((a, b) => (trCache[a].ts || 0) - (trCache[b].ts || 0));
      for (let i = 0; i < keys.length - MAX_CACHE; i++) delete trCache[sorted[i]];
    }
    localStorage.setItem(TRANSLATE_CACHE_KEY, JSON.stringify(trCache));
  } catch (e) {}
}

function trHash(str) {
  let h = 5381;
  for (let i = 0; i < str.length; i++) {
    h = ((h << 5) + h) + str.charCodeAt(i);
    h |= 0;
  }
  return (h >>> 0).toString(36) + '-' + str.length;
}

function trCacheKey(text, target) { return target + ':' + trHash(text); }

// ── 언어 감지 (문자 종류 기반) ──
function detectTextLang(text) {
  const s = String(text || '');
  if (!s.trim()) return 'unknown';
  const count = (re) => (s.match(re) || []).length;
  const hangul = count(/[가-힣ㄱ-ㅎ]/g);
  const kana = count(/[぀-ゟ゠-ヿ]/g);
  const han = count(/[一-鿿]/g);
  const latin = count(/[A-Za-z]/g);
  const cyrillic = count(/[Ѐ-ӿ]/g);
  const arabic = count(/[؀-ۿ]/g);
  const total = Math.max(1, s.length);

  if (kana > 0) return 'ja';                                   // 히라가나/카타카나 있으면 일본어
  if (hangul / total > 0.08) return 'ko';                      // 한글 8% 이상이면 한국어
  if (han / total > 0.15) return 'zh';                        // 한자 위주면 중국어
  if (hangul > 0) return 'ko';
  if (han > 0) return 'zh';
  if (cyrillic / total > 0.2) return 'ru';
  if (arabic / total > 0.2) return 'ar';
  if (latin / total > 0.3) return 'en';
  return 'unknown';
}

function isForeignLang(lang) {
  if (!lang || lang === 'unknown') return false;
  return lang !== LANG;
}

// ── 번역 엔진 호출 ──
async function trFetchJSON(url, options, timeoutMs = 9000) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const res = await fetch(url, Object.assign({}, options || {}, { signal: ctrl.signal }));
    if (!res.ok) throw new Error('HTTP ' + res.status);
    return await res.json();
  } finally {
    clearTimeout(timer);
  }
}

// 1순위: Supabase 엣지함수(Groq) — 고품질·무제한
// (함수가 없으면 한 번 확인 후 곧바로 다른 제공자로 넘어간다)
let edgeAvailable = null;
let edgeCheckedAt = 0;

async function translateViaEdge(text, target) {
  if (edgeAvailable === false && Date.now() - edgeCheckedAt < 10 * 60 * 1000) {
    throw new Error('edge: disabled');
  }
  const r = await trFetchJSON(SB_TRANSLATE_FN, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ text, target }),
  }, 7000);
  edgeAvailable = true;
  if (r && typeof r.translated === 'string' && r.translated.trim()) return r.translated.trim();
  throw new Error('edge: bad response');
}

// 2순위: Google 번역 공개 엔드포인트
async function translateViaGoogle(text, target) {
  const url = 'https://translate.googleapis.com/translate_a/single?client=gtx&sl=auto&tl=' +
    encodeURIComponent(target) + '&dt=t&q=' + encodeURIComponent(text);
  const data = await trFetchJSON(url, {}, 9000);
  const parts = (data && data[0]) || [];
  const out = parts.map(p => (p && p[0]) || '').join('');
  if (out.trim()) return out.trim();
  throw new Error('google: empty');
}

// 3순위: MyMemory
async function translateViaMyMemory(text, target) {
  const url = 'https://api.mymemory.translated.net/get?q=' + encodeURIComponent(text) +
    '&langpair=auto|' + encodeURIComponent(target);
  const data = await trFetchJSON(url, {}, 9000);
  const out = data && data.responseData && data.responseData.translatedText;
  if (out && String(out).trim()) return String(out).trim();
  throw new Error('mymemory: empty');
}

// 공통 진입점 — 캐시 → 엣지 → 구글 → 마이메모리
async function translateText(text, target) {
  const src = String(text || '').trim();
  if (!src) return '';
  const tgt = target || LANG || 'en';
  const key = trCacheKey(src, tgt);

  if (trCache[key] && trCache[key].text) return trCache[key].text;

  const body = src.length > MAX_CHARS ? src.slice(0, MAX_CHARS) : src;
  let result = '';
  const providers = [translateViaEdge, translateViaGoogle, translateViaMyMemory];
  for (const fn of providers) {
    try {
      result = await fn(body, tgt);
      if (result) break;
    } catch (e) {
      if (fn === translateViaEdge) { edgeAvailable = false; edgeCheckedAt = Date.now(); }
    }
  }
  if (!result) throw new Error('translate failed');

  trCache[key] = { text: result, ts: Date.now() };
  trSaveCache();
  return result;
}

// 같은 문장이 여러 번 나오면 번역 요청을 한 번만
function trTranslateOnce(text, target) {
  const key = trCacheKey(String(text || '').trim(), target);
  if (trPending.has(key)) return trPending.get(key);
  const p = translateText(text, target).finally(() => { trPending.delete(key); });
  trPending.set(key, p);
  return p;
}

// ── 자동 번역 설정 ──
function isAutoTranslateOn() {
  try { return localStorage.getItem(AUTO_TRANSLATE_KEY) !== '0'; } catch (e) { return true; }
}
function setAutoTranslate(on) {
  try { localStorage.setItem(AUTO_TRANSLATE_KEY, on ? '1' : '0'); } catch (e) {}
  try {
    const cb = document.getElementById('auto-translate-toggle');
    if (cb) cb.checked = !!on;
  } catch (e) {}
}

// ── DOM 연동 ──
function resetTranslationRegistry() {
  trTexts.clear();
  trSeq = 0;
}

// 번역 대상 등록 (원문 보관 + 언어 판정)
function registerTranslatable(el, text) {
  if (!el) return;
  const id = 'tr' + (++trSeq);
  el.dataset.trId = id;
  el.dataset.trLang = detectTextLang(text);
  el.dataset.trState = 'idle';
  trTexts.set(id, String(text || ''));
}

function trLangLabel(lang) {
  const map = {
    ko: '한국어', en: 'English', ja: '日本語', zh: '中文',
    ru: 'Русский', ar: 'العربية',
  };
  return map[lang] || (lang || '').toUpperCase();
}

function trControlsHtml(lang) {
  return `
    <div class="tr-controls">
      <span class="tr-badge">${escapeHtml(t('translate-badge'))} · ${escapeHtml(trLangLabel(lang))}</span>
      <button type="button" class="tr-toggle" data-tr-action="toggle">${escapeHtml(t('translate-original'))}</button>
    </div>`;
}

// 화면에 보이는 항목에만 번역 적용 (IntersectionObserver)
function getTrObserver() {
  if (trObserver) return trObserver;
  if (!('IntersectionObserver' in window)) return null;
  trObserver = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (!entry.isIntersecting) return;
      trObserver.unobserve(entry.target);
      trTranslateElement(entry.target);
    });
  }, { rootMargin: '400px 0px' });
  return trObserver;
}

// 번역문을 적용 (원문 보관 + 원문/번역 전환)
function trApply(el, lang, translated) {
  if (!el || el.dataset.trState === 'done') return;
  const id = el.dataset.trId;
  const original = trTexts.get(id) || '';
  el.dataset.trState = 'done';
  el.dataset.trOriginal = original;
  el.dataset.trTranslated = translated;

  // 댓글은 간결하게 (🌐 버튼만) — 본문은 배지 + 버튼
  const compact = el.classList && el.classList.contains('comment-text');
  const holder = document.createElement('div');
  holder.className = compact ? 'tr-holder tr-inline' : 'tr-holder';
  holder.innerHTML = compact
    ? `<button type="button" class="tr-toggle tr-mini" title="${escapeHtml(t('translate-original'))}">🌐</button>`
    : trControlsHtml(lang);
  el.after(holder);

  const toggle = holder.querySelector('.tr-toggle');
  let showingTranslated = isAutoTranslateOn();

  const paint = () => {
    if (showingTranslated) {
      el.textContent = translated;
      toggle.textContent = compact ? '🌐' : t('translate-original');
      toggle.title = t('translate-original');
    } else {
      el.textContent = original;
      toggle.textContent = compact ? '🌐' : t('translate-action');
      toggle.title = t('translate-action');
    }
  };
  paint();

  toggle.addEventListener('click', () => {
    showingTranslated = !showingTranslated;
    paint();
  });
}

// "번역 보기" 버튼 (자동 번역 OFF 일 때)
function trManualButton(el, lang) {
  const holder = document.createElement('div');
  holder.className = 'tr-holder';
  holder.innerHTML = `<button type="button" class="tr-manual" data-tr-action="translate">${escapeHtml(t('translate-action'))}</button>`;
  el.after(holder);
  const btn = holder.querySelector('.tr-manual');
  btn.addEventListener('click', async () => {
    const text = trTexts.get(el.dataset.trId) || '';
    btn.textContent = t('translate-loading');
    btn.disabled = true;
    try {
      const translated = await trTranslateOnce(text, LANG);
      trApply(el, lang, translated);
    } catch (e) {
      btn.textContent = t('translate-failed');
      btn.disabled = false;
    }
  });
}

// 요소 하나를 번역
async function trTranslateElement(el) {
  if (!el || el.dataset.trState !== 'idle') return;
  const id = el.dataset.trId;
  const text = trTexts.get(id);
  if (!text || !text.trim()) { el.dataset.trState = 'skip'; return; }

  const lang = el.dataset.trLang;
  if (!isForeignLang(lang)) { el.dataset.trState = 'same'; return; }

  const key = trCacheKey(text.trim(), LANG);
  if (trCache[key] && trCache[key].text) {
    trApply(el, lang, trCache[key].text);
    return;
  }

  if (!isAutoTranslateOn()) {
    el.dataset.trState = 'manual';
    trManualButton(el, lang);
    return;
  }

  el.dataset.trState = 'loading';
  try {
    const translated = await trTranslateOnce(text, LANG);
    trApply(el, lang, translated);
  } catch (e) {
    el.dataset.trState = 'error';
    trManualButton(el, lang);
  }
}

// 컨테이너 안의 번역 대상을 찾아 등록하고 번역 시작
function scanTranslatables(root) {
  const scope = root || document;
  scope.querySelectorAll('[data-tr-text]').forEach(el => {
    if (el.dataset.trId) return;
    let raw = '';
    try { raw = decodeURIComponent(el.dataset.trText || ''); } catch (e) { raw = ''; }
    registerTranslatable(el, raw);
  });

  const observer = getTrObserver();
  scope.querySelectorAll('[data-tr-id]').forEach(el => {
    if (el.dataset.trState !== 'idle') return;
    if (observer) observer.observe(el);
    else trTranslateElement(el);
  });
}

// ── 정적 페이지(소개/약관/FAQ 등) 본문 자동 번역 ──
// 블록(문단) 단위로 번역 → 빠르고 문장 연결도 자연스러움
// 링크가 있는 블록은 구조를 보존하기 위해 텍스트 노드 단위로 번역
function trPageBlocks(container) {
  const sel = 'h1, h2, h3, h4, p, li, td, th, blockquote, a.back-link, a.back, .feature-card strong, .feature-card span, .stat-item-label';
  return Array.from(container.querySelectorAll(sel)).filter(el => {
    if (el.closest('.no-translate, footer, script, style')) return false;
    if (el.querySelector(sel)) return false;              // 하위 블록이 있으면 상위는 제외
    return (el.innerText || '').trim().length > 1;
  });
}

async function trTranslateBlock(el) {
  const hasLink = !!el.querySelector('a');
  const nodes = [];
  if (hasLink) {
    const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT, {
      acceptNode: (n) => (n.nodeValue && n.nodeValue.trim() ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_REJECT),
    });
    let n;
    while ((n = walker.nextNode())) nodes.push(n);
  }

  if (!hasLink) {
    const raw = (el.innerText || '').trim();
    const lang = detectTextLang(raw);
    if (!isForeignLang(lang)) return null;
    try {
      const translated = await trTranslateOnce(raw, LANG);
      el.textContent = translated;
      return { el, original: raw, translated, mode: 'block' };
    } catch (e) { return null; }
  }

  // 링크가 있으면 텍스트 노드만 번역 (링크 구조 유지)
  const saved = [];
  for (const node of nodes) {
    const raw = node.nodeValue;
    const trimmed = raw.trim();
    if (trimmed.length < 2) continue;
    const lang = detectTextLang(trimmed);
    if (!isForeignLang(lang)) continue;
    try {
      const translated = await trTranslateOnce(trimmed, LANG);
      const idx = raw.indexOf(trimmed);
      if (idx < 0) continue;
      node.nodeValue = raw.slice(0, idx) + translated + raw.slice(idx + trimmed.length);
      saved.push({ node, original: raw, translated: node.nodeValue });
    } catch (e) { /* 원문 유지 */ }
  }
  return saved.length ? { el, nodes: saved, mode: 'nodes' } : null;
}

async function autoTranslatePage(container) {
  if (!container || !isAutoTranslateOn()) return;
  const blocks = trPageBlocks(container);
  if (!blocks.length) return;

  const results = [];
  let bannerShown = false;
  const showBanner = () => {
    if (bannerShown) return;
    bannerShown = true;
    trShowPageBanner(results);
  };

  // 4개씩 병렬 처리
  const CONCURRENCY = 4;
  let idx = 0;
  const worker = async () => {
    while (idx < blocks.length) {
      const el = blocks[idx++];
      try {
        const r = await trTranslateBlock(el);
        if (r) {
          results.push(r);
          showBanner();
        }
      } catch (e) { /* 무시 */ }
    }
  };
  await Promise.all(Array.from({ length: Math.min(CONCURRENCY, blocks.length) }, worker));
  showBanner();
}

function trShowPageBanner(results) {
  const target = document.querySelector('.page-wrap') || document.querySelector('main') || document.body;
  if (!target) return;
  if (document.querySelector('.tr-page-banner')) return;
  const bar = document.createElement('div');
  bar.className = 'tr-page-banner';
  const label = document.createElement('span');
  label.textContent = '🌐 ' + t('translate-badge') + ' · ' + t('translate-page-note');
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'tr-toggle';
  btn.textContent = t('translate-original');
  let showing = true;
  btn.addEventListener('click', () => {
    showing = !showing;
    results.forEach(r => {
      if (r.mode === 'block') {
        r.el.textContent = showing ? r.translated : r.original;
      } else if (r.nodes) {
        r.nodes.forEach(s => { s.node.nodeValue = showing ? s.translated : s.original; });
      }
    });
    btn.textContent = showing ? t('translate-original') : t('translate-action');
  });
  bar.appendChild(label);
  bar.appendChild(btn);
  target.insertBefore(bar, target.firstChild);
}

// 언어 변경 시 번역 다시 적용
document.addEventListener('langchange', () => {
  document.querySelectorAll('[data-tr-id]').forEach(el => {
    if (el.dataset.trState === 'done') {
      // 번역문이 있으면 원문으로 되돌리고 다시 처리
      const original = el.dataset.trOriginal;
      if (original !== undefined) el.textContent = original;
    }
    el.dataset.trState = 'idle';
    const holder = el.nextElementSibling;
    if (holder && holder.classList && holder.classList.contains('tr-holder')) holder.remove();
  });
  scanTranslatables(document);
});

// 자동 번역 체크박스 바인딩
document.addEventListener('DOMContentLoaded', () => {
  const cb = document.getElementById('auto-translate-toggle');
  if (cb) {
    cb.checked = isAutoTranslateOn();
    cb.addEventListener('change', () => {
      setAutoTranslate(cb.checked);
      document.querySelectorAll('[data-tr-id]').forEach(el => {
        if (el.dataset.trState === 'done') {
          const original = el.dataset.trOriginal;
          if (original !== undefined) el.textContent = original;
        }
        el.dataset.trState = 'idle';
        const holder = el.nextElementSibling;
        if (holder && holder.classList && holder.classList.contains('tr-holder')) holder.remove();
      });
      scanTranslatables(document);
    });
  }
});
