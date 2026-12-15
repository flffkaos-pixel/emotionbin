let myTrash = JSON.parse(localStorage.getItem('emotional_trash') || '[]');
let allTrash = JSON.parse(localStorage.getItem('all_emotional_trash') || '[]');
let firebasePosts = [];

// ===== 관리자 모드 =====
// 사용법: 사이트 주소 뒤에 ?admin=<키> 붙이면 관리자 모드 ON (삭제 버튼 표시)
//        ?admin=off 로 해제. 브라우저에 기억됩니다.
const ADMIN_KEY = 'eb-admin-9f3a7c2026';
let isAdmin = false;
(function initAdmin() {
  try {
    const q = new URLSearchParams(location.search).get('admin');
    if (q === 'off') localStorage.removeItem('eb_admin');
    else if (q) { if (q === ADMIN_KEY) localStorage.setItem('eb_admin', ADMIN_KEY); }
    isAdmin = localStorage.getItem('eb_admin') === ADMIN_KEY;
  } catch (e) { isAdmin = false; }
  if (isAdmin) {
    document.documentElement.classList.add('admin-mode');
    setTimeout(() => { try { showToast(t('admin-mode-on'), 'success', 2500); } catch (e) {} }, 1200);
  }
})();

function adminDeletePost(id) {
  if (!isAdmin) return;
  const item = allTrash.find(t => t.id === id) || myTrash.find(t => t.id === id);
  const preview = item ? item.content.replace(/\s+/g, ' ').slice(0, 60) : '';
  if (!confirm(t('admin-delete-confirm', { text: preview + (preview.length >= 60 ? '…' : '') }))) return;

  allTrash = allTrash.filter(t => t.id !== id);
  myTrash = myTrash.filter(t => t.id !== id);
  firebasePosts = firebasePosts.filter(t => t.id !== id);
  try {
    localStorage.setItem('all_emotional_trash', JSON.stringify(allTrash));
    localStorage.setItem('emotional_trash', JSON.stringify(myTrash));
  } catch (e) {}

  if (typeof sbDeletePost === 'function') sbDeletePost(id);
  if (typeof updateStats === 'function') updateStats();
  if (typeof renderFeed === 'function') renderFeed();
  if (typeof renderTop10 === 'function') renderTop10();
  if (typeof renderMyTrash === 'function') renderMyTrash();
  if (typeof updateTicker === 'function') updateTicker();
  showToast(t('admin-delete-done'), 'success');
}

function adminDeleteButton(id) {
  return isAdmin
    ? `<button class="admin-del" onclick="adminDeletePost(${id})" title="${escapeHtml(t('admin-delete-title'))}">${escapeHtml(t('admin-delete-label'))}</button>`
    : '';
}

function syncFromFirebase(fbList) {
  const fbIds = new Set(fbList.map(p => p.id));
  allTrash = allTrash.filter(t => t.privacy !== 'public' || fbIds.has(t.id));
  const localIds = new Set(allTrash.map(t => t.id));
  fbList.forEach(p => {
    if (localIds.has(p.id)) {
      const idx = allTrash.findIndex(t => t.id === p.id);
      if (idx >= 0) {
        allTrash[idx].comments = p.comments || [];
        allTrash[idx].reactions = p.reactions || {};
      }
    } else {
      allTrash.push(p);
      localIds.add(p.id);
      // 초기 시드 전에는 여기서 예약하지 않음(중복 방지) — 시드 이후 새 글만 실시간 추가
      if (window.__mountainSeeded && typeof scheduleTrashItem === 'function') scheduleTrashItem(p);
    }
  });
  allTrash.sort((a, b) => (b.timestamp || 0) - (a.timestamp || 0));
  if (allTrash.length > 500) allTrash = allTrash.slice(0, 500);
  localStorage.setItem('all_emotional_trash', JSON.stringify(allTrash));
}

// 저장된 공개 감정들로 3D 쓰레기산을 다시 쌓는다 (한 번만)
function seedMountain() {
  if (window.__mountainSeeded) return;
  const pubs = allTrash.filter(t => t.privacy === 'public');
  window.__mountainSeeded = true;
  if (pubs.length && typeof seedTrashItems === 'function') {
    seedTrashItems(pubs.slice(0, 160)); // 최신 160개(정렬은 seed 내부에서 오래된 순)
  }
}

function normalizeWeight(item) {
  const len = (item.content || '').length;
  if (!item.weightBefore || item.weightBefore < 5) {
    item.weightBefore = Math.min(200, 30 + Math.floor(len / 20));
  }
  if (!item.weightAfter || item.weightAfter < 1) {
    item.weightAfter = Math.max(5, Math.floor((item.weightBefore || 30) * 0.4));
  }
  item.weightDiff = (item.weightBefore || 30) - (item.weightAfter || 5);
  return item;
}

let needsSave = false;
allTrash.forEach(item => { const orig = item.weightBefore; normalizeWeight(item); if (item.weightBefore !== orig) needsSave = true; });
myTrash.forEach(item => { const orig = item.weightBefore; normalizeWeight(item); if (item.weightBefore !== orig) needsSave = true; });
if (needsSave) {
  localStorage.setItem('all_emotional_trash', JSON.stringify(allTrash));
  localStorage.setItem('emotional_trash', JSON.stringify(myTrash));
}

let selectedTags = [];
let pendingDumpData = null;
let lastAiCommentCount = -1;


function scrollToTop() {
  window.scrollTo({ top: 0, behavior: 'smooth' });
  showSection('mountain');
}

function showSection(id) {
  document.querySelectorAll('.section').forEach(s => s.classList.remove('active'));
  document.querySelectorAll('.nav-link').forEach(l => l.classList.remove('active'));
  document.getElementById(`section-${id}`).classList.add('active');
  document.querySelector(`.nav-link[onclick*="${id}"]`)?.classList.add('active');

  setAutoRotate(id === 'mountain');

  if (id === 'top10') renderTop10();
  if (id === 'feed') renderFeed();
  if (id === 'mytrash') {
    renderMyTrash();
    if (typeof ensureDrumReady === 'function') {
      setTimeout(ensureDrumReady, 100);
      setTimeout(() => rebuildDrumFromStorage(), 600);
    }
  }

  // 공개 피드 / TOP10에서는 웹 슬롯에 맞춘 인라인 광고만 표시 (앱)
  // 그 외 화면에서는 남아 있는 광고 오버레이를 정리한다.
  try {
    if (window.AndroidBridge) {
      if ((id === 'feed' || id === 'top10') && AndroidBridge.showFeedAd) AndroidBridge.showFeedAd();
      else if (AndroidBridge.hideFeedAd) AndroidBridge.hideFeedAd();
    }
  } catch (e) {}
}

// 글쓰기 모달 안 배너: 폼 안에 확보된 슬롯 위치로만 동기화한다.
// 모달 자체 스크롤은 WebView 스크롤과 다르므로 별도로 따라간다.
let dumpModalAdFrame = 0;
function handleDumpModalScroll() {
  const modal = document.getElementById('dump-modal');
  if (!modal || !modal.classList.contains('active')) return;
  if (dumpModalAdFrame) return;
  dumpModalAdFrame = requestAnimationFrame(() => {
    dumpModalAdFrame = 0;
    syncAdSlots(modal);
  });
}

function openDumpModal() {
  document.getElementById('dump-modal').classList.add('active');
  document.getElementById('dump-btn').classList.remove('loading');
  document.getElementById('ai-response').style.display = 'none';
  document.body.style.overflow = 'hidden';
  const adSlot = document.getElementById('dump-modal-ad-slot');
  const canShowInlineAd = !!(window.AndroidBridge && typeof AndroidBridge.syncAdSlots === 'function');
  if (adSlot) adSlot.hidden = !canShowInlineAd;
  try { if (window.AndroidBridge && AndroidBridge.showModalAd) AndroidBridge.showModalAd(); } catch (e) {}
  // 모달 열림 애니메이션(0.3s)이 끝난 최종 좌표로 배너를 맞춘다.
  if (canShowInlineAd) {
    setTimeout(() => {
      const modal = document.getElementById('dump-modal');
      if (modal && modal.classList.contains('active')) syncAdSlots(modal);
    }, 350);
  }
}

function closeDumpModal() {
  document.getElementById('dump-modal').classList.remove('active');
  document.body.style.overflow = '';
  try { if (window.AndroidBridge && AndroidBridge.hideModalAd) AndroidBridge.hideModalAd(); } catch (e) {}
  const adSlot = document.getElementById('dump-modal-ad-slot');
  if (adSlot) adSlot.hidden = true;
  resetForm();

  if (pendingDumpData) {
    const data = pendingDumpData;
    pendingDumpData = null;

    if (typeof createExplosion === 'function') {
      const cx = window.innerWidth / 2;
      const cy = window.innerHeight / 2;
      createExplosion(cx, cy);
    }

    setTimeout(() => {
      try {
        if (typeof scheduleTrashItem === 'function') scheduleTrashItem(data);
        if (typeof addTrashToDrum === 'function') addTrashToDrum(data);
        if (typeof updateStats === 'function') updateStats();
        if (typeof showToast === 'function') showToast(t('trash-added', { type: tTrashType(data.trashType || '캔') }), 'success');
      } catch (e) {
        console.error('[dump animation error]', e);
        if (typeof showToast === 'function') showToast(t('recorded-ok'), 'success');
      }
    }, 200);
  }
}

document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') closeDumpModal();
});

document.getElementById('emotion-text').addEventListener('input', () => {
  const len = document.getElementById('emotion-text').value.length;
  document.getElementById('char-count').textContent = len;
  updateTrashPreview(len);
});

// 감정 작성창에 실시간 욕설→이모지 치환 (입력하는 순간에도 욕설이 안 보이게)
document.addEventListener('DOMContentLoaded', () => {
  bindProfanityLiveFilter(document.getElementById('emotion-text'));
});
if (document.readyState !== 'loading') {
  bindProfanityLiveFilter(document.getElementById('emotion-text'));
}

// 댓글 입력칸(동적으로 생성됨)에도 실시간 치환 적용
document.addEventListener('input', (e) => {
  const el = e.target;
  if (el && el.classList && el.classList.contains('comment-input')) {
    liveFilterProfanity(el);
  }
}, true);

function getTrashTypeByLength(len) {
  if (len <= 50) return { icon: '🥫', label: '캔' };
  if (len <= 200) return { icon: '📦', label: '박스' };
  if (len <= 500) return { icon: '📺', label: 'TV' };
  if (len <= 1000) return { icon: '🧊', label: '냉장고' };
  return { icon: '🚗', label: '자동차' };
}

function updateTrashPreview(len) {
  const el = document.getElementById('trash-preview');
  const hintEl = document.getElementById('trash-type-hint-value');
  const t = getTrashTypeByLength(len);
  const label = typeof tTrashType === 'function' ? tTrashType(t.label) : t.label;
  const text = `${t.icon} ${label}`;
  el.textContent = text;
  if (hintEl) hintEl.innerHTML = `${t.icon} <span data-i18n-trash="${t.label}">${label}</span>`;
}

document.querySelectorAll('.tag').forEach(el => {
  el.addEventListener('click', () => {
    const tag = el.dataset.tag;
    if (selectedTags.includes(tag)) {
      selectedTags = selectedTags.filter(t => t !== tag);
      el.classList.remove('active');
    } else {
      selectedTags.push(tag);
      el.classList.add('active');
    }
  });
  el.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      el.click();
    }
  });
});

async function dumpEmotion() {
  const rawText = document.getElementById('emotion-text').value.trim();
  if (!rawText) {
    showToast(t('input-required'), 'error');
    return;
  }
  // 홍보·광고·모집 글은 저장하지 않고 차단창을 띄운다
  if (detectPromo(rawText)) {
    showPromoBlocked();
    return;
  }
  const text = filterProfanity(rawText);

  const btn = document.getElementById('dump-btn');
  btn.classList.add('loading');

  const len = text.length;
  const weightBefore = Math.min(200, 30 + Math.floor(len / 20));
  const weightAfter = Math.max(5, Math.floor(weightBefore * 0.4));
  const privacy = document.querySelector('input[name="privacy"]:checked').value;
  // AI 댓글 지연: 60/90/120분 중 랜덤 — 알림과 서버가 같은 값을 씀
  const aiDelayMin = (privacy === 'public' && typeof pickAiDelayMinutes === 'function')
    ? pickAiDelayMinutes()
    : null;

  const data = {
    id: Date.now(),
    content: text,
    tags: [...selectedTags],
    weightBefore,
    weightAfter,
    weightDiff: weightBefore - weightAfter,
    timestamp: Date.now(),
    privacy,
    trashType: getTrashTypeByLength(len).label,
    aiDueAt: aiDelayMin ? Date.now() + aiDelayMin * 60 * 1000 : null,
    aiDelayMin,
  };

  myTrash.unshift(data);
  localStorage.setItem('emotional_trash', JSON.stringify(myTrash));

  if (privacy === 'public') {
    allTrash.unshift(data);
    if (allTrash.length > 500) allTrash = allTrash.slice(0, 500);
    localStorage.setItem('all_emotional_trash', JSON.stringify(allTrash));
    if (firebasePosts.length > 0) {
      firebasePosts.unshift(data);
    }
    if (typeof sbSavePost === 'function') {
      Promise.resolve(sbSavePost(data)).then(res => {
        if (res && res.blocked) {
          // 서버에서 차단된 글(차단 IP/금칙어) → 흔적 남기지 않고 되돌린다
          allTrash = allTrash.filter(t => t.id !== data.id);
          myTrash = myTrash.filter(t => t.id !== data.id);
          firebasePosts = firebasePosts.filter(t => t.id !== data.id);
          try {
            localStorage.setItem('all_emotional_trash', JSON.stringify(allTrash));
            localStorage.setItem('emotional_trash', JSON.stringify(myTrash));
          } catch (e) {}
          if (typeof renderFeed === 'function') renderFeed();
          if (typeof renderTop10 === 'function') renderTop10();
          if (typeof renderMyTrash === 'function') renderMyTrash();
          if (typeof updateStats === 'function') updateStats();
          if (typeof updateTicker === 'function') updateTicker();
          showToast(t('blocked-content'), 'error', 5000);
        }
      });
    }
  }

  btn.classList.remove('loading');

  pendingDumpData = data;
  setTimeout(() => {
    if (pendingDumpData === data) {
      pendingDumpData = null;
      if (typeof createExplosion === 'function') {
        createExplosion(window.innerWidth / 2, window.innerHeight / 2);
      }
      try {
        if (typeof scheduleTrashItem === 'function') scheduleTrashItem(data);
        if (typeof addTrashToDrum === 'function') addTrashToDrum(data);
        if (typeof updateStats === 'function') updateStats();
        if (typeof showToast === 'function') showToast(t('trash-added', { type: tTrashType(data.trashType || '캔') }), 'success');
      } catch (e) {
        console.error('[dump safety-net error]', e);
      }
    }
  }, 3000);

  // 공개 글만 AI 예약 알림 (비공개엔 AI 댓글 없음)
  if (privacy === 'public' && typeof getAIResponse === 'function') {
    getAIResponse(text, data.id, data.aiDelayMin);
  }
  maybeAskReview();
  closeDumpModal();
}

// ===== Google Play 리뷰 요청 =====
// Play 검색 순위의 핵심 신호(리뷰/평점)를 확보하기 위한 요청.
// 앱 안에서만 노출 (Play 리뷰는 앱에서만 가능), 감정 3개 버린 뒤 1회만.
const REVIEW_PROMPT_KEY = 'eb_review_prompted';
const REVIEW_DUMP_KEY = 'eb_dump_count';
const PLAY_PACKAGE = 'com.emotionbin.app';
const PLAY_STORE_URL = 'https://play.google.com/store/apps/details?id=' + PLAY_PACKAGE;

function hideReviewPrompt() {
  const el = document.getElementById('review-prompt');
  if (!el) return;
  el.classList.remove('show');
  setTimeout(() => { el.hidden = true; }, 500);
}

function maybeAskReview() {
  const bridge = window.AndroidBridge;
  const inApp = !!(bridge && typeof bridge.openPlayReview === 'function');
  if (!inApp) return;

  let count = 0;
  try {
    if (localStorage.getItem(REVIEW_PROMPT_KEY) === '1') return;
    count = (parseInt(localStorage.getItem(REVIEW_DUMP_KEY) || '0', 10) || 0) + 1;
    localStorage.setItem(REVIEW_DUMP_KEY, String(count));
  } catch (e) { return; }
  if (count < 3) return;

  const el = document.getElementById('review-prompt');
  if (!el || !el.hidden) return;
  el.hidden = false;
  setTimeout(() => el.classList.add('show'), 600);

  const btn = document.getElementById('review-prompt-btn');
  if (btn) btn.addEventListener('click', () => {
    try { localStorage.setItem(REVIEW_PROMPT_KEY, '1'); } catch (e) {}
    try { bridge.openPlayReview(); } catch (e) {
      try { window.open(PLAY_STORE_URL, '_blank'); } catch (e2) {}
    }
    hideReviewPrompt();
  });

  const close = el.querySelector('.review-prompt-close');
  if (close) close.addEventListener('click', () => {
    try { localStorage.setItem(REVIEW_PROMPT_KEY, '1'); } catch (e) {}
    hideReviewPrompt();
  });
}

function resetForm() {
  document.getElementById('emotion-text').value = '';
  document.getElementById('char-count').textContent = '0';
  selectedTags = [];
  document.querySelectorAll('.tag.active').forEach(el => el.classList.remove('active'));
  updateTrashPreview(0);
}

// ===== 홍보·광고·모집 글 차단 =====
// 감정 배출 공간이므로 홍보/모집/링크 글은 작성 자체를 막는다.
const PROMO_PATTERNS = [
  /돈\s*필요한\s*여자/i,                 // 이번 스팸 문구
  /조건\s*만남|성인\s*(오픈|모집|만남)/i,
  /선불\s*후불|후불\s*가능/i,
  /(오픈\s*채팅|오픈챗|텔레그램|t\.me)/i,
  /\b(?:ider|아이디|텔레|카톡|kakao|tele|line)\s*[:：]?\s*[a-z0-9_]{4,}/i, // ider732 같은 홍보 아이디
  /카톡\s*(아이디|주세요|문의)|라인\s*(아이디|주세요)/i,
  /(토토|바카라|카지노|도박\s*사이트|먹튀)/i,
  /(광고|홍보)\s*(문의|주세요|합니다|배너)/i,
  /(쪽지|디엠|DM)\s*주세요/i,
  /(https?:\/\/|www\.|\.xyz|\.shop|\.top|bit\.ly|t\.me\/)/i,
];

function detectPromo(text) {
  if (!text) return null;
  const t = String(text);
  for (const re of PROMO_PATTERNS) {
    if (re.test(t)) return re.source;
  }
  return null;
}

function showPromoBlocked() {
  const el = document.getElementById('promo-modal');
  if (el) {
    el.classList.add('active');
    document.body.style.overflow = 'hidden';
  } else {
    showToast(t('promo-blocked'), 'error', 4500);
  }
  try { localStorage.setItem('promo_blocked_at', String(Date.now())); } catch (e) {}
}

function closePromoModal() {
  const el = document.getElementById('promo-modal');
  if (el) el.classList.remove('active');
  document.body.style.overflow = '';
}

function showToast(message, type, durationMs = 3000) {
  const toast = document.getElementById('toast');
  toast.textContent = message;
  toast.className = `toast ${type} show`;
  setTimeout(() => toast.classList.remove('show'), durationMs);
}

function updateStats() {
  const fb = firebasePosts.length > 0;
  const source = fb ? firebasePosts : allTrash;
  document.getElementById('total-trash-count').textContent = source.length;
  const todayStart = new Date();
  todayStart.setHours(0, 0, 0, 0);
  const todayCount = source.filter(t => t.timestamp >= todayStart.getTime()).length;
  document.getElementById('today-trash-count').textContent = todayCount;
  const totalWeight = source.reduce((sum, t) => sum + (t.weightBefore || 0), 0);
  document.getElementById('total-weight').textContent = totalWeight >= 1000
    ? `${(totalWeight / 1000).toFixed(1)}t`
    : `${totalWeight}kg`;
}

// ===== 인라인 광고 슬롯 =====
// 공개 피드: 글 5개마다(5,10,15…) 배너 슬롯을 **반복** 삽입.
// 최악의 TOP 10: 5번째 글 뒤에 **한 번만** 삽입.
// 앱에서는 AndroidBridge.syncAdSlots()로 네이티브 AdMob 배너가 슬롯 위치에 맞춰 채워진다.
const AD_SLOT_INTERVAL = 5;
const AD_SLOT_HEIGHT_PX = 56;

function adSlotHtml(n) {
  return `<div class="ad-slot" data-ad-slot="${n}" style="height:${AD_SLOT_HEIGHT_PX}px" aria-hidden="true"></div>`;
}

function insertAdSlots(htmlArray, repeatEvery5) {
  if (!Array.isArray(htmlArray)) return '';
  // 광고 슬롯은 앱(AndroidBridge)에서만 삽입 — 웹사이트에는 아무것도 안 넣는다
  const b = window.AndroidBridge;
  if (!b || typeof b.syncAdSlots !== 'function') return htmlArray.join('');
  const out = [];
  let adNo = 0;
  for (let i = 0; i < htmlArray.length; i++) {
    out.push(htmlArray[i]);
    if ((i + 1) % AD_SLOT_INTERVAL === 0) {
      // 공개 피드는 반복, TOP10은 첫 번째(5번째 뒤)만
      if (repeatEvery5 || adNo === 0) { adNo++; out.push(adSlotHtml(adNo)); }
    }
  }
  return out.join('');
}

function syncAdSlots(container) {
  if (!container) return;
  try {
    const b = window.AndroidBridge;
    if (b && typeof b.syncAdSlots === 'function') b.syncAdSlots(container.id);
  } catch (e) { /* 광고는 앱 기능에 영향 없음 */ }
}

function renderTop10() {
  const container = document.getElementById('top10-list');
  const publicTrash = allTrash.filter(t => t.privacy === 'public');
  const getReactions = (item) => {
    if (!item.reactions) return 0;
    return (item.reactions['공감'] || 0) + (item.reactions['위로'] || 0) + (item.reactions['응원'] || 0);
  };
  const sorted = [...publicTrash].sort((a, b) => getReactions(b) - getReactions(a) || (b.weightDiff || 0) - (a.weightDiff || 0));
  const top10 = sorted.slice(0, 10);

  if (top10.length === 0) {
    container.innerHTML = `
      <div class="empty-trash">
        <span class="empty-icon">🗑️</span>
        <p>${escapeHtml(t('top10-empty')).replace(/\n/g, '<br>')}</p>
      </div>
    `;
    return;
  }

  const tagColors = {
    '분노': '#ff1744', '짜증': '#ff6d00', '후회': '#9c27b0', '실망': '#4a148c',
    '서운함': '#5c6bc0', '상처': '#7b1fa2', '슬픔': '#1565c0', '불안': '#827717',
    '스트레스': '#e65100', '외로움': '#37474f', '무기력': '#616161', '지침': '#78909c',
  };

  container.innerHTML = insertAdSlots(top10.map((item, i) => `
    <div class="feed-item top10-item" style="animation-delay: ${i * 0.08}s" data-id="${item.id}">
      <div class="feed-header">
        <span>
          <span class="top10-rank-badge">#${i + 1}</span>
          <span class="feed-anon">${escapeHtml(t('anon'))}</span>
        </span>
        <span class="feed-time">${formatTime(item.timestamp)}${adminDeleteButton(item.id)}</span>
      </div>
      <div class="feed-text" data-tr-text="${encodeURIComponent(item.content)}">${escapeHtml(item.content)}</div>
      ${item.tags && item.tags.length ? `
        <div class="feed-tags">
          ${item.tags.map(tg => `<span class="feed-tag" style="border-color:${tagColors[tg] || '#666'};color:${tagColors[tg] || '#aaa'}">#${escapeHtml(tTag(tg))}</span>`).join('')}
        </div>
      ` : ''}
      <div class="feed-footer">
        <span class="feed-weight top10-weight-label">🤗 ${getReactions(item)}</span>
        <div class="feed-reactions">
          <button class="feed-reaction${localStorage.getItem('feed_reacted_' + item.id + '_공감') ? ' reacted' : ''}" onclick="reactToFeed(${item.id}, '공감')" data-type="공감">🤗 <span data-count="공감">${(item.reactions && item.reactions['공감']) || 0}</span></button>
          <button class="feed-reaction${localStorage.getItem('feed_reacted_' + item.id + '_위로') ? ' reacted' : ''}" onclick="reactToFeed(${item.id}, '위로')" data-type="위로">💪 <span data-count="위로">${(item.reactions && item.reactions['위로']) || 0}</span></button>
          <button class="feed-reaction${localStorage.getItem('feed_reacted_' + item.id + '_응원') ? ' reacted' : ''}" onclick="reactToFeed(${item.id}, '응원')" data-type="응원">✨ <span data-count="응원">${(item.reactions && item.reactions['응원']) || 0}</span></button>
        </div>
      </div>
      ${renderComments(item)}
    </div>
  `), false);

  if (typeof scanTranslatables === 'function') scanTranslatables(container);
  syncAdSlots(container);
}

function renderFeed() {
  const container = document.getElementById('feed-list');
  const publicTrash = allTrash.filter(t => t.privacy === 'public');
  const sorted = [...publicTrash].sort((a, b) => (b.timestamp || 0) - (a.timestamp || 0));
  const recent = sorted.slice(0, 50);

  if (recent.length === 0) {
    container.innerHTML = `
      <div class="empty-trash">
        <span class="empty-icon">🌍</span>
        <p>${escapeHtml(t('feed-empty')).replace(/\n/g, '<br>')}</p>
        <button class="cta-btn" onclick="openDumpModal()">${escapeHtml(t('feed-empty-btn'))}</button>
      </div>
    `;
    return;
  }

  const tagColors = {
    '분노': '#ff1744', '짜증': '#ff6d00', '후회': '#9c27b0', '실망': '#4a148c',
    '서운함': '#5c6bc0', '상처': '#7b1fa2', '슬픔': '#1565c0', '불안': '#827717',
    '스트레스': '#e65100', '외로움': '#37474f', '무기력': '#616161', '지침': '#78909c',
  };

container.innerHTML = insertAdSlots(recent.map((item, i) => `
    <div class="feed-item" style="animation-delay: ${i * 0.03}s" data-id="${item.id}">
      <div class="feed-header">
        <span class="feed-anon">${escapeHtml(t('anon'))}</span>
        <span class="feed-time">${formatTime(item.timestamp)}${adminDeleteButton(item.id)}</span>
      </div>
      <div class="feed-text" data-tr-text="${encodeURIComponent(item.content)}">${escapeHtml(item.content)}</div>
      ${item.tags && item.tags.length ? `
        <div class="feed-tags">
          ${item.tags.map(tg => `<span class="feed-tag" style="border-color:${tagColors[tg] || '#666'};color:${tagColors[tg] || '#aaa'}">#${escapeHtml(tTag(tg))}</span>`).join('')}
        </div>
      ` : ''}
      <div class="feed-footer">
        <span class="feed-weight">${item.content.length}kg</span>
          <div class="feed-reactions">
            <button class="feed-reaction${localStorage.getItem('feed_reacted_' + item.id + '_공감') ? ' reacted' : ''}" onclick="reactToFeed(${item.id}, '공감')" data-type="공감">🤗 <span data-count="공감">${(item.reactions && item.reactions['공감']) || 0}</span></button>
            <button class="feed-reaction${localStorage.getItem('feed_reacted_' + item.id + '_위로') ? ' reacted' : ''}" onclick="reactToFeed(${item.id}, '위로')" data-type="위로">💪 <span data-count="위로">${(item.reactions && item.reactions['위로']) || 0}</span></button>
            <button class="feed-reaction${localStorage.getItem('feed_reacted_' + item.id + '_응원') ? ' reacted' : ''}" onclick="reactToFeed(${item.id}, '응원')" data-type="응원">✨ <span data-count="응원">${(item.reactions && item.reactions['응원']) || 0}</span></button>
          </div>
      </div>
      ${renderComments(item)}
    </div>
  `), true);

  if (typeof scanTranslatables === 'function') scanTranslatables(container);
  syncAdSlots(container);
}

function reactToFeed(id, type) {
  const item = allTrash.find(t => t.id === id);
  if (!item) return;
  if (!item.reactions) item.reactions = {};
  const reactedKey = `feed_reacted_${id}_${type}`;
  const alreadyReacted = localStorage.getItem(reactedKey);

  if (alreadyReacted) {
    item.reactions[type] = Math.max(0, (item.reactions[type] || 1) - 1);
    localStorage.removeItem(reactedKey);
    if (typeof sbUpdateReactions === 'function') {
      sbUpdateReactions(id, type, item.reactions[type]);
    }
  } else {
    item.reactions[type] = (item.reactions[type] || 0) + 1;
    localStorage.setItem(reactedKey, '1');
    if (typeof sbUpdateReactions === 'function') {
      sbUpdateReactions(id, type, item.reactions[type]);
    }
  }

  localStorage.setItem('all_emotional_trash', JSON.stringify(allTrash));

  document.querySelectorAll(`[onclick*="reactToFeed(${id}, '${type}')"], [onclick*='reactToFeed(${id}, &quot;${type}&quot;)']`).forEach(btn => {
    const countSpan = btn.querySelector('[data-count]');
    if (countSpan) countSpan.textContent = item.reactions[type] || 0;
    btn.classList.toggle('reacted', !alreadyReacted);
  });

  showToast(alreadyReacted ? t('reaction-remove', { type: tReaction(type) }) : t('reaction-add', { type: tReaction(type) }), 'success');
}

function renderComments(item) {
  const comments = item.comments || [];
  let html = '<div class=\"comments-section\">';
  if (comments.length > 0) {
    html += comments.map(c => `
      <div class=\"comment-item\">
        <span class=\"comment-anon\">${c.author ? escapeHtml(c.author) : escapeHtml(t('anon'))}</span>
        <span class=\"comment-text\" data-tr-text="${encodeURIComponent(c.text)}">${escapeHtml(c.text)}</span>
        <span class=\"comment-time\">${formatTime(c.timestamp)}</span>
      </div>
    `).join('');
  }
  html += `<div class=\"comment-form\">
    <input class=\"comment-input\" type=\"text\" placeholder=\"${escapeHtml(t('comment-placeholder'))}\" maxlength=\"300\" onkeydown=\"if(event.key==='Enter')submitComment(${item.id}, this)\">
    <button class=\"comment-submit\" onclick=\"submitComment(${item.id}, this.previousElementSibling)\">${escapeHtml(t('comment-send'))}</button>
  </div></div>`;
  return html;
}

function submitComment(id, inputEl) {
  const raw = inputEl.value.trim();
  if (!raw) return;
  if (detectPromo(raw)) {
    showPromoBlocked();
    return;
  }
  const text = filterProfanity(raw);
  const item = allTrash.find(t => t.id === id);
  if (!item) return;
  if (!item.comments) item.comments = [];
  const comment = { text: text.substring(0, 300), timestamp: Date.now() };
  item.comments.push(comment);
  localStorage.setItem('all_emotional_trash', JSON.stringify(allTrash));
  const fbItem = firebasePosts.find(t => t.id === id);
  if (fbItem) {
    if (!fbItem.comments) fbItem.comments = [];
    fbItem.comments.push(comment);
  }
  if (typeof sbAddComment === 'function') {
    sbAddComment(id, text);
  }
  inputEl.value = '';
  showToast(t('comment-done'), 'success');
  renderFeed();
  renderTop10();
}

function renderMyTrash() {
  const container = document.getElementById('mytrash-list');

  if (myTrash.length === 0) {
    container.innerHTML = `
      <div class="empty-trash">
        <span class="empty-icon">🗑️</span>
        <p>${escapeHtml(t('mytrash-empty'))}</p>
        <button class="cta-btn" onclick="openDumpModal()">${escapeHtml(t('mytrash-first'))}</button>
      </div>
    `;
    return;
  }

  container.innerHTML = myTrash.map((item, i) => `
    <div class="mytrash-item" style="animation-delay: ${i * 0.05}s">
      <span class="mytrash-icon">${item.privacy === 'public' ? '🌍' : '🔒'}</span>
      <div class="mytrash-content">
        <div class="mytrash-text">${escapeHtml(item.content)}</div>
        ${item.tags && item.tags.length ? `
          <div class="mytrash-tags">
            ${item.tags.map(tg => `<span class="mytrash-tag">#${escapeHtml(tTag(tg))}</span>`).join('')}
          </div>
        ` : ''}
        <div class="mytrash-meta">
          ${formatTime(item.timestamp)} · ${item.weightBefore}kg → ${item.weightAfter}kg (${item.weightDiff > 0 ? '-' : '+'}${Math.abs(item.weightDiff)}kg)
        </div>
        ${(() => {
          const synced = allTrash.find(t => t.id === item.id);
          const comments = (synced && synced.comments) || item.comments || [];
          if (!comments.length) return '';
          return `<div class="mytrash-comments">`
            + comments.map(c => `
              <div class="comment-item">
                <span class="comment-anon">${c.author ? escapeHtml(c.author) : escapeHtml(t('anon'))}</span>
                <span class="comment-text" data-tr-text="${encodeURIComponent(c.text)}">${escapeHtml(c.text)}</span>
              </div>
            `).join('')
            + `</div>`;
        })()}
      </div>
      <div class="mytrash-actions">
        <button class="mytrash-burn" onclick="burnMyTrash(${item.id})">${escapeHtml(t('mytrash-burn'))}</button>
        <button class="mytrash-delete" onclick="deleteMyTrash(${item.id})">${escapeHtml(t('mytrash-delete'))}</button>
      </div>
    </div>
  `).join('');
}

function burnMyTrash(id) {
  const item = myTrash.find(t => t.id === id);
  if (!item) return;

  function cleanupData() {
    myTrash = myTrash.filter(t => t.id !== id);
    localStorage.setItem('emotional_trash', JSON.stringify(myTrash));
    const wasPublic = item.privacy === 'public';
    if (wasPublic) {
      allTrash = allTrash.filter(t => t.id !== id);
      localStorage.setItem('all_emotional_trash', JSON.stringify(allTrash));
      firebasePosts = firebasePosts.filter(t => t.id !== id);
      if (typeof sbDeletePost === 'function') sbDeletePost(id);
    }
    renderMyTrash();
    rebuildDrumFromStorage();
    updateStats();
    renderTop10();
    renderFeed();
    showToast(t('burned'), 'success');
    try { if (window.AndroidBridge && AndroidBridge.showInterstitial) AndroidBridge.showInterstitial(); } catch (e) {}
  }

  if (typeof burnInDrum === 'function' && typeof drumTrashObjects !== 'undefined' && drumTrashObjects.length > 0) {
    burnInDrum(item, cleanupData);
    return;
  }

  const els = document.querySelectorAll('.mytrash-item');
  let targetEl = null;
  for (const el of els) {
    if (el.querySelector('.mytrash-text')?.textContent === item.content) {
      targetEl = el;
      break;
    }
  }

  if (targetEl) {
    const rect = targetEl.getBoundingClientRect();
    createBurnEffect({
      left: rect.left + rect.width / 2,
      top: rect.top + rect.height / 2,
    }, cleanupData);
  } else {
    cleanupData();
  }
}

function deleteMyTrash(id) {
  if (!confirm(t('delete-confirm'))) return;
  const item = myTrash.find(t => t.id === id);
  myTrash = myTrash.filter(t => t.id !== id);
  localStorage.setItem('emotional_trash', JSON.stringify(myTrash));
  if (item && item.privacy === 'public') {
    allTrash = allTrash.filter(t => t.id !== id);
    localStorage.setItem('all_emotional_trash', JSON.stringify(allTrash));
    firebasePosts = firebasePosts.filter(t => t.id !== id);
    if (typeof sbDeletePost === 'function') sbDeletePost(id);
  }
  renderMyTrash();
  renderTop10();
  renderFeed();
  updateStats();
  showToast(t('deleted'), 'success');
  try { if (window.AndroidBridge && AndroidBridge.showInterstitial) AndroidBridge.showInterstitial(); } catch (e) {}
}

function resetAllData() {
  if (!confirm(t('reset-confirm'))) return;
  localStorage.removeItem('emotional_trash');
  localStorage.removeItem('all_emotional_trash');
  myTrash = [];
  allTrash = [];
  firebasePosts = [];
  if (typeof clearDrumTrash === 'function') clearDrumTrash();
  if (typeof sbDeleteAllPosts === 'function') sbDeleteAllPosts();
  renderMyTrash();
  renderTop10();
  updateStats();
  updateTicker();
  showToast(t('reset-done'), 'success');
}

function rebuildDrumFromStorage() {
  if (typeof clearDrumTrash !== 'function' || typeof addTrashToDrum !== 'function') return;
  if (typeof isDrumReady === 'undefined' || !isDrumReady) return;
  clearDrumTrash();
  const recent = myTrash.slice(0, 20);
  recent.forEach((item, i) => {
    setTimeout(() => addTrashToDrum(item), i * 120);
  });
}

// 욕설 → 동물 이모지로 정화 (표시·저장 모두 적용)
const PROFANITY_WORDS = [
  '개새끼','개세끼','개색끼','개새낀','씹새끼','씹새야','씹새끼야','뒤져버리','뒤질래','미친새끼','미친놈','미친년','한남',
  '새끼야','새끼','쌍놈','쌍년','썅년','썅','씨발','시발','씨벌','시벌','씨팔','시팔','씨바','병신','느금마','느금',
  '애미','애비','엠창','미췬','좆같','ㅈ같','좆까','지랄','지럴','뒤져','뒤질','씹새','씨부','꺼져',
  // 성기어·성욕 관련 욕설
  '보지마','보지','창녀','창난','창남','좆을','좆아','좆만','좆','ㅈㅈ','ㅂㅈ',
  // 강한 부정·비속 표현
  '존나','존나게','졸라','개같','개같다',
  'ㅅㅂ','ㅂㅅ','ㅅㄲ','ㅈㄴ','ㅁㅊ','씹',
  'fuck','shit','bitch','whore','fucker'
].map(w => w.trim()).filter(Boolean);
const ANIMAL_EMOJIS = ['🐶','🐱','🐻','🐰','🦊','🐼','🐹','🦁'];
// 긴 단어 우선 매칭 (예: 씹새끼가 씹새에 잘리지 않게)
const PROFANITY_RE = new RegExp(
  '(' + PROFANITY_WORDS
    .slice()
    .sort((a, b) => b.length - a.length)
    .map(w => w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))
    .join('|') + ')',
  'gi'
);

function filterProfanity(text) {
  if (!text) return text;
  let i = 0;
  return String(text).replace(PROFANITY_RE, () => ANIMAL_EMOJIS[i++ % ANIMAL_EMOJIS.length]);
}

// 입력 중(타이핑)에도 욕설이 화면에 남지 않게 — 커서 위치까지 보정해서 즉시 이모지로 치환
function applyProfanityFilter(text, caret) {
  const src = String(text || '');
  const pos = typeof caret === 'number' ? caret : src.length;
  let out = '';
  let last = 0;
  let delta = 0;
  let i = 0;
  let newCaret = null;
  PROFANITY_RE.lastIndex = 0;
  let m;
  while ((m = PROFANITY_RE.exec(src)) !== null) {
    const start = m.index;
    const end = start + m[0].length;
    out += src.slice(last, start);
    const emoji = ANIMAL_EMOJIS[i++ % ANIMAL_EMOJIS.length];
    out += emoji;
    if (newCaret === null) {
      if (pos <= start) newCaret = pos + delta;  // 캐럿이 이 단어 앞 → 앞선 치환만 반영
      else newCaret = out.length;                 // 캐럿이 단어 안/뒤 → 이모지 바로 뒤
    }
    delta += emoji.length - m[0].length;
    last = end;
  }
  if (i === 0) return { text: src, caret: pos };
  out += src.slice(last);
  if (newCaret === null) newCaret = pos + delta;
  return { text: out, caret: Math.max(0, Math.min(out.length, newCaret)) };
}

// 입력창에 실시간 욕설 치환 연결 (감정 작성 + 댓글)
function liveFilterProfanity(el) {
  if (!el) return;
  const r = applyProfanityFilter(el.value, el.selectionStart);
  if (r.text !== el.value) {
    el.value = r.text;
    try { el.setSelectionRange(r.caret, r.caret); } catch (e) {}
  }
}

function bindProfanityLiveFilter(el) {
  if (!el || el.__profanityBound) return;
  el.__profanityBound = true;
  el.addEventListener('input', () => liveFilterProfanity(el));
}

function escapeHtml(text) {
  const div = document.createElement('div');
  div.textContent = filterProfanity(text);
  return div.innerHTML;
}

function formatTime(ts) {
  const d = new Date(ts);
  const now = new Date();
  const diff = now - d;
  if (diff < 60000) return t('time-now');
  if (diff < 3600000) return t('time-min', { n: Math.floor(diff / 60000) });
  if (diff < 86400000) return t('time-hour', { n: Math.floor(diff / 3600000) });
  if (diff < 172800000) return t('time-yesterday');
  return t('time-date', { m: d.getMonth() + 1, d: d.getDate() });
}

function updateTicker() {
  const track = document.getElementById('ticker-track');
  if (!track) return;

  const recent = allTrash
    .filter(t => t.privacy === 'public')
    .slice(0, 20);

  if (recent.length === 0) {
    track.innerHTML = `<span>${escapeHtml(t('ticker-empty'))}</span>`;
    return;
  }

  const items = recent.map(t => {
    const tag = t.tags && t.tags.length > 0 ? ` <span class="ticker-tag">#${t.tags[0]}</span>` : '';
    const text = t.content.length > 25 ? t.content.slice(0, 25) + '...' : t.content;
    return `<span>🗑️ ${escapeHtml(text)}${tag} · -${t.weightDiff || 0}kg · ${formatTime(t.timestamp)}</span>`;
  }).join('');

  track.innerHTML = items + items;
}

function refreshActiveSection() {
  const active = document.querySelector('.section.active');
  if (!active) return;
  const id = active.id?.replace('section-', '');
  if (id === 'feed') renderFeed();
  if (id === 'top10') renderTop10();
}

function toggleMobileNav() {
  document.getElementById('nav-links').classList.toggle('open');
}

function closeMobileNav() {
  document.getElementById('nav-links').classList.remove('open');
}

document.addEventListener('click', (e) => {
  if (!e.target.closest('#navbar')) closeMobileNav();
});

setTimeout(() => {
  document.getElementById('loader').classList.add('hidden');
}, 800);

setInterval(() => {
  processDumpAnimation();
}, 200);

setInterval(() => {
  updateTicker();
}, 10000);

sbLoadPosts().then(list => {
  if (list.length > 0) {
    firebasePosts = list.map(p => normalizeWeight(p));
    syncFromFirebase(firebasePosts);
  } else if (allTrash.length === 0) {
    const sampleTrash = [
      { content: '오늘도 의미 없는 하루. 거울 속 내가 제일 싫다. 지친다.', tags: ['무기력', '지침'], weightBefore: 85, weightAfter: 40, timestamp: Date.now() - 300000, privacy: 'public', id: Date.now() - 1 },
      { content: '왜 나만 이렇게 사는 거지? 모두가 나를 떠나갔다. 아무도 없어.', tags: ['외로움', '슬픔'], weightBefore: 70, weightAfter: 25, timestamp: Date.now() - 600000, privacy: 'public', id: Date.now() - 2 },
      { content: '개같은 회사. 개같은 상사. 오늘도 참았다. 언젠간 터진다.', tags: ['분노', '짜증'], weightBefore: 120, weightAfter: 55, timestamp: Date.now() - 900000, privacy: 'public', id: Date.now() - 3 },
      { content: '또 실수했다. 왜 나는 항상 이 모양일까. 다 내 탓이다. 아침에 눈을 뜨는 순간부터 하루 종일 후회뿐이다. 말하지 말았어야 할 말들, 하지 말았어야 할 선택들. 시간을 되돌릴 수만 있다면 모든 걸 처음부터 다시 하고 싶다. 근데 그게 안 되니까 더 좆같다. 아무리 생각해도 답은 없고, 그냥 이대로 살아야 하는 게 너무 무겁다. 언젠간 괜찮아질 거라는 말, 더 이상 믿지 않는다.', tags: ['후회', '실망'], weightBefore: 150, weightAfter: 80, timestamp: Date.now() - 1800000, privacy: 'public', id: Date.now() - 4 },
      { content: '너만 행복하면 다야? 나는? 나는 버려도 돼?', tags: ['서운함', '상처'], weightBefore: 95, weightAfter: 45, timestamp: Date.now() - 3600000, privacy: 'public', id: Date.now() - 5 },
      { content: '오늘 회사에서 또 당했다. 팀장은 내 아이디어를 자기가 낸 것처럼 발표했고, 옆자리 XX는 내 실수를 사무실 전체에 알렸다. 점심때는 혼자 먹었고, 핸드폰을 봐도 연락하는 사람은 아무도 없었다. 퇴근 길에 비까지 맞았다. 집에 와서도 할 일은 산더미다. 내일도 똑같은 하루가 반복될 생각을 하니 숨이 막힌다. 이 지긋지긋한 일상 언제까지 버텨야 할까. 나는 왜 이렇게 사는 걸까. 세상에 너무 많은 사람이 있는데 왜 나는 혼자인 기분일까. 다들 행복해 보이는데 나만 제자리다. 뭘 해도 재미없고, 뭘 먹어도 맛없고, 누굴 만나도 시시하다. 이게 우울증이라는 건 알지만, 극복할 의지조차 없다. 그냥 모든 게 귀찮다. 숨 쉬는 것조차 귀찮다. 아무것도 하기 싫다. 다 던져버리고 싶다. 모든 걸. 회사도, 인간관계도, 이 도시도, 나 자신도. 우주 어딘가에 아무도 없는 곳으로 떠나고 싶다.', tags: ['분노', '짜증', '스트레스', '외로움', '무기력'], weightBefore: 195, weightAfter: 75, timestamp: Date.now() - 7200000, privacy: 'public', id: Date.now() - 6 },
    ];
    sampleTrash.forEach(d => { allTrash.push(d); });
    localStorage.setItem('all_emotional_trash', JSON.stringify(allTrash));
  }

  // 3D 산은 매 로드마다 새로 만들어지므로, 저장된 감정들로 산을 다시 쌓아준다
  seedMountain();
  updateStats();
  updateTicker();
  refreshActiveSection();

  sbSubscribePosts(list => {
    if (!list || list.length === 0) return;
    firebasePosts = list.map(p => normalizeWeight(p));
    firebasePosts.sort((a, b) => (b.timestamp || 0) - (a.timestamp || 0));
    syncFromFirebase(firebasePosts);
    updateStats();
    updateTicker();
    refreshActiveSection();

    // AI 댓글이 실제로 도착하면 알림 (예약 → 도착)
    let aiCount = 0;
    firebasePosts.forEach(p => {
      (p.comments || []).forEach(c => { if (c.author === '🤖 AI') aiCount++; });
    });
    if (lastAiCommentCount >= 0 && aiCount > lastAiCommentCount) {
      showToast(t('ai-comment-arrived'), 'success', 5000);
    }
    lastAiCommentCount = aiCount;
  });
});

applyLanguage();
updateTicker();
updateTrashPreview(0);

setTimeout(() => {
  if (typeof rebuildDrumFromStorage === 'function' && myTrash.length > 0) {
    rebuildDrumFromStorage();
  }
}, 1800);

if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('/sw.js');
}

// Google Play app promo (remembers dismissal for 7 days)
(function initAppPromo() {
  const KEY = 'appPromoDismissedAt';
  const el = document.getElementById('app-promo');
  if (!el) return;
  // 앱 안에서는 "Google Play 다운로드" 배너가 불필요 (이미 앱을 쓰는 중)
  if (window.AndroidBridge) return;
  let at = 0;
  try { at = parseInt(localStorage.getItem(KEY) || '0', 10) || 0; } catch (e) {}
  if (Date.now() - at < 7 * 86400000) return;
  el.hidden = false;
  setTimeout(() => el.classList.add('show'), 3500);
  const closeBtn = el.querySelector('.app-promo-close');
  if (closeBtn) closeBtn.addEventListener('click', () => {
    el.classList.remove('show');
    try { localStorage.setItem(KEY, String(Date.now())); } catch (e) {}
    setTimeout(() => { el.hidden = true; }, 700);
  });
})();
