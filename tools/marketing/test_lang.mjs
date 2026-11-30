// 언어 자동 감지 + 번역 동작 검증 (headless Chrome, --lang 로 브라우저 언어 지정)
// 사용: node tools/marketing/test_lang.mjs <url> <lang> [outfile]
import { spawn } from 'child_process';
import { writeFileSync, rmSync, mkdirSync } from 'fs';
import { tmpdir } from 'os';
import { join } from 'path';

const CHROME = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const PORT = 9455;
const URL_ = process.argv[2] || 'http://127.0.0.1:8123/index.html';
const LOCALE = process.argv[3] || 'en-US';
const OUT = process.argv[4] || '';

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const PROFILE = join(tmpdir(), `emotionbin-lang-${Date.now()}`);

rmSync(PROFILE, { recursive: true, force: true });
const chrome = spawn(CHROME, [
  '--headless=new', '--disable-gpu', '--no-first-run', '--disable-extensions',
  '--disable-background-networking', '--hide-scrollbars',
  `--lang=${LOCALE}`,
  `--remote-debugging-port=${PORT}`, `--user-data-dir=${PROFILE}`,
  '--window-size=1280,900', 'about:blank',
], { stdio: 'ignore' });

let wsUrl = null;
for (let i = 0; i < 40 && !wsUrl; i++) {
  try {
    const res = await fetch(`http://127.0.0.1:${PORT}/json/list`);
    const list = await res.json();
    const page = list.find((t) => t.type === 'page');
    if (page) wsUrl = page.webSocketDebuggerUrl;
  } catch { /* not up yet */ }
  if (!wsUrl) await sleep(500);
}
if (!wsUrl) { chrome.kill(); throw new Error('Chrome not reachable'); }

const ws = new WebSocket(wsUrl);
await new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej; });

let seq = 0;
const pending = new Map();
ws.onmessage = (e) => {
  const m = JSON.parse(e.data);
  if (m.id && pending.has(m.id)) {
    const { res, rej } = pending.get(m.id);
    pending.delete(m.id);
    m.error ? rej(new Error(m.error.message)) : res(m.result);
  }
};
const cdp = (method, params = {}, sessionId) =>
  new Promise((res, rej) => {
    const id = ++seq;
    pending.set(id, { res, rej });
    ws.send(JSON.stringify({ id, method, params, sessionId }));
  });

const { targetId } = await cdp('Target.createTarget', { url: 'about:blank' });
const { sessionId } = await cdp('Target.attachToTarget', { targetId, flatten: true });
await cdp('Page.enable', {}, sessionId);
await cdp('Runtime.enable', {}, sessionId);
await cdp('Network.enable', {}, sessionId);
await cdp('Emulation.setLocaleOverride', { locale: LOCALE }, sessionId);
await cdp('Network.setUserAgentOverride', {
  userAgent: await (async () => {
    const r = await cdp('Runtime.evaluate', { expression: 'navigator.userAgent', returnByValue: true }, sessionId);
    return r.result.value;
  })(),
  acceptLanguage: LOCALE,
}, sessionId);

await cdp('Page.navigate', { url: URL_ }, sessionId);
await sleep(6000);

const evalExpr = async (expr) => {
  const r = await cdp('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true }, sessionId);
  if (r.exceptionDetails) return { error: r.exceptionDetails.text };
  return r.result.value;
};

// 공개 피드를 열어 실제로 그려진 글 + 번역 상태를 확인
await evalExpr(`(function(){ try { showSection('feed'); } catch(e) {} return true; })()`);
await sleep(12000);

const info = await evalExpr(`(() => {
  const q = (s) => document.querySelector(s);
  return {
    navigatorLang: navigator.language,
    navigatorLangs: navigator.languages,
    appLang: (typeof LANG !== 'undefined') ? LANG : null,
    htmlLang: document.documentElement.lang,
    navFirst: q('.nav-link') ? q('.nav-link').textContent.trim() : null,
    hero: q('h1') ? q('h1').textContent.trim() : null,
    placeholder: q('#emotion-text') ? q('#emotion-text').placeholder : null,
    feedTitle: q('#section-feed h2') ? q('#section-feed h2').textContent.trim() : null,
    footerCopy: q('.footer-copy span') ? q('.footer-copy span').textContent.trim() : null,
    langActive: Array.from(document.querySelectorAll('[data-lang-btn]')).filter(b => b.classList.contains('active')).map(b => b.dataset.langBtn),
    feedItems: document.querySelectorAll('#feed-list .feed-item').length,
    trBadges: document.querySelectorAll('.tr-badge').length,
    trControls: document.querySelectorAll('.tr-toggle').length,
    trManual: document.querySelectorAll('.tr-manual').length,
    firstFeedText: q('#feed-list .feed-text') ? q('#feed-list .feed-text').textContent.trim().slice(0, 80) : null,
    firstFeedLang: q('#feed-list .feed-text') ? q('#feed-list .feed-text').dataset.trLang : null,
    trState: q('#feed-list .feed-text') ? q('#feed-list .feed-text').dataset.trState : null,
    stateCounts: Array.from(document.querySelectorAll('#feed-list [data-tr-id]')).reduce((acc, el) => {
      const s = el.dataset.trState || 'none'; acc[s] = (acc[s] || 0) + 1; return acc;
    }, {}),
    langCounts: Array.from(document.querySelectorAll('#feed-list [data-tr-id]')).reduce((acc, el) => {
      const s = el.dataset.trLang || 'none'; acc[s] = (acc[s] || 0) + 1; return acc;
    }, {}),
    commentItems: document.querySelectorAll('#feed-list .comment-item').length,
    commentTrIds: document.querySelectorAll('#feed-list .comment-text[data-tr-id]').length,
    commentStates: Array.from(document.querySelectorAll('#feed-list .comment-text[data-tr-id]')).reduce((acc, el) => {
      const s = el.dataset.trState || 'none'; acc[s] = (acc[s] || 0) + 1; return acc;
    }, {}),
    firstComment: q('#feed-list .comment-text') ? q('#feed-list .comment-text').textContent.trim().slice(0, 90) : null,
    firstCommentTr: q('#feed-list .comment-text') ? q('#feed-list .comment-text').dataset.trState : null,
  };
})()`);

console.log(JSON.stringify(info, null, 2));

// 수동 언어 전환 테스트 (버튼 클릭 → LANG 변경 + UI 반영)
const manual = await evalExpr(`(function(){
  try {
    document.querySelector('[data-lang-btn="ja"]').click();
    return {
      appLang: (typeof LANG !== 'undefined') ? LANG : null,
      navFirst: document.querySelector('.nav-link') ? document.querySelector('.nav-link').textContent.trim() : null,
      activeBtn: Array.from(document.querySelectorAll('[data-lang-btn]')).filter(b => b.classList.contains('active')).map(b => b.dataset.langBtn),
      stored: localStorage.getItem('eb_lang'),
    };
  } catch (e) { return { error: String(e) }; }
})()`);
console.log('MANUAL SWITCH: ' + JSON.stringify(manual));

// 원래 언어로 복귀
await evalExpr(`(function(){ try { setLang('auto'); } catch(e){} return true; })()`);
if (OUT) {
  const shot = await cdp('Page.captureScreenshot', { format: 'png' }, sessionId);
  mkdirSync(OUT.replace(/\\/g, '/').split('/').slice(0, -1).join('/') || '.', { recursive: true });
  writeFileSync(OUT, Buffer.from(shot.data, 'base64'));
}

await cdp('Target.closeTarget', { targetId });
chrome.kill();
try { rmSync(PROFILE, { recursive: true, force: true, maxRetries: 3 }); } catch (e) {}
process.exit(0);
