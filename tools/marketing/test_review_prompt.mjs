// Google Play 리뷰 요청 프롬프트 검증
// 사용: node tools/marketing/test_review_prompt.mjs [url]
import { spawn } from 'child_process';
import { rmSync } from 'fs';
import { tmpdir } from 'os';
import { join } from 'path';

const CHROME = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const PORT = 9458;
const URL_ = process.argv[2] || 'http://127.0.0.1:8123/index.html';

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const PROFILE = join(tmpdir(), `emotionbin-review-${Date.now()}`);

rmSync(PROFILE, { recursive: true, force: true });
const chrome = spawn(CHROME, [
  '--headless=new', '--disable-gpu', '--no-first-run', '--disable-extensions',
  '--disable-background-networking', '--hide-scrollbars',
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
  } catch { /* wait */ }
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
await cdp('Page.navigate', { url: URL_ }, sessionId);
await sleep(5000);

const evalExpr = async (expr) => {
  const r = await cdp('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true }, sessionId);
  if (r.exceptionDetails) return { error: r.exceptionDetails.text || 'exception' };
  return r.result.value;
};

const results = [];
const check = (name, ok, detail) => {
  results.push({ name, ok, detail });
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? '  ' + JSON.stringify(detail) : ''}`);
};

// 마크업 존재 + 함수 정의 확인
const markup = await evalExpr(`(() => {
  const el = document.getElementById('review-prompt');
  return {
    exists: !!el,
    initiallyHidden: el ? el.hidden : null,
    hasBtn: !!document.getElementById('review-prompt-btn'),
    hasClose: !!document.querySelector('.review-prompt-close'),
    fnExists: typeof maybeAskReview === 'function',
    bridge: !!window.AndroidBridge,
  };
})()`);
check('review-prompt 마크업 존재', markup.exists && markup.hasBtn && markup.hasClose, markup);
check('maybeAskReview 함수 정의', markup.fnExists === true);
check('처음에는 hidden', markup.initiallyHidden === true);

// CASE A: 웹(AndroidBridge 없음) → 절대 뜨면 안 됨
const webCase = await evalExpr(`(() => {
  localStorage.removeItem('eb_review_prompted');
  localStorage.setItem('eb_dump_count', '0');
  for (let i = 0; i < 5; i++) maybeAskReview();
  const el = document.getElementById('review-prompt');
  return { hidden: el.hidden, shown: el.classList.contains('show'), count: localStorage.getItem('eb_dump_count') };
})()`);
check('웹에서는 프롬프트 미표시', webCase.hidden === true && webCase.shown === false, webCase);

// CASE B: 앱(AndroidBridge 있음) → 3번째 덤프부터 표시
const appCase = await evalExpr(`(() => {
  window.__reviewOpened = 0;
  window.AndroidBridge = { openPlayReview: () => { window.__reviewOpened++; } };
  localStorage.removeItem('eb_review_prompted');
  localStorage.setItem('eb_dump_count', '0');
  const el = document.getElementById('review-prompt');
  const seq = [];
  for (let i = 0; i < 4; i++) {
    maybeAskReview();
    seq.push({ i: i + 1, hidden: el.hidden, shown: el.classList.contains('show') });
  }
  return { seq, count: localStorage.getItem('eb_dump_count') };
})()`);
const seqOk = appCase.seq[0].hidden === true && appCase.seq[1].hidden === true && appCase.seq[2].hidden === false;
check('3번째 감정 후 표시', seqOk, appCase);

// CASE C: 버튼 클릭 → Play 리뷰 열림 + 프롬프트 닫힘 + 1회만
const clickCase = await evalExpr(`(async () => {
  document.getElementById('review-prompt-btn').click();
  await new Promise(r => setTimeout(r, 800));
  const el = document.getElementById('review-prompt');
  const afterClick = { opened: window.__reviewOpened, hidden: el.hidden, prompted: localStorage.getItem('eb_review_prompted') };
  // 다시 시도해도 다시 뜨면 안 됨
  maybeAskReview();
  await new Promise(r => setTimeout(r, 200));
  return { afterClick, hiddenAfterRetry: el.hidden };
})()`);
check('버튼 클릭 → Play 리뷰 호출', clickCase.afterClick.opened === 1, clickCase);
check('클릭 후 프롬프트 닫힘', clickCase.afterClick.hidden === true);
check('1회만 표시(재시도해도 숨김)', clickCase.hiddenAfterRetry === true);
check('1회 플래그 저장', clickCase.afterClick.prompted === '1');

// CASE D: 닫기(X) 버튼 → 플래그 저장 + 숨김
const closeCase = await evalExpr(`(async () => {
  localStorage.removeItem('eb_review_prompted');
  localStorage.setItem('eb_dump_count', '2');
  const el = document.getElementById('review-prompt');
  el.hidden = false; el.classList.remove('show');
  maybeAskReview();
  const shown = !el.hidden;
  document.querySelector('.review-prompt-close').click();
  await new Promise(r => setTimeout(r, 800));
  return { shown, hidden: el.hidden, prompted: localStorage.getItem('eb_review_prompted') };
})()`);
check('X 버튼 → 닫힘 + 플래그 저장', closeCase.shown === true && closeCase.hidden === true && closeCase.prompted === '1', closeCase);

await cdp('Target.closeTarget', { targetId });
chrome.kill();
try { rmSync(PROFILE, { recursive: true, force: true, maxRetries: 3 }); } catch (e) {}

const failed = results.filter((r) => !r.ok);
console.log(`\nRESULT: ${results.length - failed.length}/${results.length} PASS`);
process.exit(failed.length ? 1 : 0);
