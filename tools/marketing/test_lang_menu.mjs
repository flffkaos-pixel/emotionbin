// 상단 메뉴바 언어 드롭다운 검증
// 사용: node tools/marketing/test_lang_menu.mjs <url> <lang> [outfile]
import { spawn } from 'child_process';
import { writeFileSync, rmSync, mkdirSync } from 'fs';
import { tmpdir } from 'os';
import { join, dirname } from 'path';

const CHROME = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const PORT = 9457;
const URL_ = process.argv[2] || 'http://127.0.0.1:8123/index.html';
const LOCALE = process.argv[3] || 'ko-KR';
const OUT = process.argv[4] || '';

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const PROFILE = join(tmpdir(), `emotionbin-lmenu-${Date.now()}`);

rmSync(PROFILE, { recursive: true, force: true });
const chrome = spawn(CHROME, [
  '--headless=new', '--disable-gpu', '--no-first-run', '--disable-extensions',
  '--disable-background-networking', '--hide-scrollbars',
  `--lang=${LOCALE}`,
  `--remote-debugging-port=${PORT}`, `--user-data-dir=${PROFILE}`,
  '--window-size=' + (process.env.VW || '1280') + ',' + (process.env.VH || '900'), 'about:blank',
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
await cdp('Emulation.setLocaleOverride', { locale: LOCALE }, sessionId);
await cdp('Page.navigate', { url: URL_ }, sessionId);
await sleep(5000);

const evalExpr = async (expr) => {
  const r = await cdp('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true }, sessionId);
  if (r.exceptionDetails) return { error: r.exceptionDetails.text };
  return r.result.value;
};

const state = async () => evalExpr(`(() => {
  const menu = document.getElementById('lang-menu');
  const trig = document.getElementById('lang-trigger');
  const dd = document.getElementById('lang-dropdown');
  const r = trig ? trig.getBoundingClientRect() : null;
  const dr = dd ? dd.getBoundingClientRect() : null;
  return {
    appLang: (typeof LANG !== 'undefined') ? LANG : null,
    triggerText: document.getElementById('lang-trigger-text') ? document.getElementById('lang-trigger-text').textContent.trim() : null,
    triggerVisible: trig ? (trig.offsetParent !== null || getComputedStyle(trig).display !== 'none') : false,
    triggerRect: r ? { x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height) } : null,
    menuOpen: menu ? menu.classList.contains('open') : null,
    dropdownDisplay: dd ? getComputedStyle(dd).display : null,
    dropdownRect: dr ? { x: Math.round(dr.x), y: Math.round(dr.y), w: Math.round(dr.width), h: Math.round(dr.height) } : null,
    langBtns: Array.from(document.querySelectorAll('.lang-dropdown [data-lang-btn]')).map(b => b.dataset.langBtn),
    activeBtn: Array.from(document.querySelectorAll('.lang-dropdown [data-lang-btn]')).filter(b => b.classList.contains('active')).map(b => b.dataset.langBtn),
    toggleExists: !!document.getElementById('auto-translate-toggle'),
    footerHasSwitcher: !!document.querySelector('.site-footer .lang-switcher, .site-footer [data-lang-btn]'),
    viewportW: window.innerWidth,
    overflowRight: dr ? Math.round(dr.right - window.innerWidth) : null,
  };
})()`);

console.log('CLOSED: ' + JSON.stringify(await state(), null, 2));

// 트리거 클릭 → 열림
await evalExpr(`document.getElementById('lang-trigger').click(); true`);
await sleep(500);
console.log('OPEN: ' + JSON.stringify(await state(), null, 2));

if (OUT) {
  const shot = await cdp('Page.captureScreenshot', { format: 'png' }, sessionId);
  mkdirSync(dirname(OUT), { recursive: true });
  writeFileSync(OUT, Buffer.from(shot.data, 'base64'));
}

// 영어 선택 → 적용 + 자동 닫힘
await evalExpr(`document.querySelector('.lang-dropdown [data-lang-btn="en"]').click(); true`);
await sleep(1200);
const after = await evalExpr(`(() => ({
  appLang: (typeof LANG !== 'undefined') ? LANG : null,
  stored: localStorage.getItem('eb_lang'),
  menuOpen: document.getElementById('lang-menu').classList.contains('open'),
  triggerText: document.getElementById('lang-trigger-text').textContent.trim(),
  navFirst: document.querySelector('.nav-link') ? document.querySelector('.nav-link').textContent.trim() : null,
}))()`);
console.log('AFTER SELECT: ' + JSON.stringify(after, null, 2));

await cdp('Target.closeTarget', { targetId });
chrome.kill();
try { rmSync(PROFILE, { recursive: true, force: true, maxRetries: 3 }); } catch (e) {}
process.exit(0);
