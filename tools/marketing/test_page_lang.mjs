// 정적 페이지(정보/약관 등) 언어 자동 감지 + 자동 번역 검증
// 사용: node tools/marketing/test_page_lang.mjs <url> <lang> [outfile]
import { spawn } from 'child_process';
import { writeFileSync, rmSync, mkdirSync } from 'fs';
import { tmpdir } from 'os';
import { join, dirname } from 'path';

const CHROME = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const PORT = 9456;
const URL_ = process.argv[2] || 'http://127.0.0.1:8123/about.html';
const LOCALE = process.argv[3] || 'en-US';
const OUT = process.argv[4] || '';

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const PROFILE = join(tmpdir(), `emotionbin-plang-${Date.now()}`);

rmSync(PROFILE, { recursive: true, force: true });
const chrome = spawn(CHROME, [
  '--headless=new', '--disable-gpu', '--no-first-run', '--disable-extensions',
  '--disable-background-networking', '--hide-scrollbars',
  `--lang=${LOCALE}`,
  `--remote-debugging-port=${PORT}`, `--user-data-dir=${PROFILE}`,
  '--window-size=1100,900', 'about:blank',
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
await sleep(20000);

const r = await cdp('Runtime.evaluate', {
  expression: `(() => {
    const h1 = document.querySelector('h1');
    return {
      appLang: (typeof LANG !== 'undefined') ? LANG : null,
      h1: h1 ? h1.textContent.trim().slice(0, 120) : null,
      banner: document.querySelector('.tr-page-banner') ? document.querySelector('.tr-page-banner').textContent.trim() : null,
      firstP: document.querySelector('.page-wrap p') ? document.querySelector('.page-wrap p').textContent.trim().slice(0, 140) : null,
      htmlLang: document.documentElement.lang,
    };
  })()`, returnByValue: true,
}, sessionId);
console.log(JSON.stringify(r.result.value, null, 2));

if (OUT) {
  const shot = await cdp('Page.captureScreenshot', { format: 'png', captureBeyondViewport: true }, sessionId);
  mkdirSync(dirname(OUT), { recursive: true });
  writeFileSync(OUT, Buffer.from(shot.data, 'base64'));
}

await cdp('Target.closeTarget', { targetId });
chrome.kill();
try { rmSync(PROFILE, { recursive: true, force: true, maxRetries: 3 }); } catch (e) {}
process.exit(0);
