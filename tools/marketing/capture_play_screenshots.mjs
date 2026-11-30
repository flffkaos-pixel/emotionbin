// Google Play용 영어 스크린샷 캡처 (1080x1920, 모바일 에뮬레이션)
// 사용: node tools/marketing/capture_play_screenshots.mjs [url] [outdir]
import { spawn } from 'child_process';
import { writeFileSync, rmSync, mkdirSync } from 'fs';
import { tmpdir } from 'os';
import { join } from 'path';

const CHROME = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const PORT = 9456;
const URL_ = process.argv[2] || 'http://127.0.0.1:8123/index.html';
const OUTDIR = process.argv[3] || 'store/play-screenshots';

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const PROFILE = join(tmpdir(), `emotionbin-playshot-${Date.now()}`);

rmSync(PROFILE, { recursive: true, force: true });
const chrome = spawn(CHROME, [
  '--headless=new', '--disable-gpu', '--no-first-run', '--disable-extensions',
  '--disable-background-networking', '--hide-scrollbars',
  `--remote-debugging-port=${PORT}`, `--user-data-dir=${PROFILE}`,
  'about:blank',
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
await cdp('Emulation.setDeviceMetricsOverride', {
  width: 1080, height: 1920, deviceScaleFactor: 1, mobile: true,
  screenWidth: 1080, screenHeight: 1920,
}, sessionId);
await cdp('Emulation.setLocaleOverride', { locale: 'en-US' }, sessionId);
await cdp('Emulation.setTouchEmulationEnabled', { enabled: true }, sessionId);
// 영어 강제 + 자동번역 ON
await cdp('Page.addScriptToEvaluateOnNewDocument', {
  source: `try { localStorage.setItem('eb_lang','en'); localStorage.setItem('eb_auto_translate','1'); } catch (e) {}`,
}, sessionId);

mkdirSync(OUTDIR, { recursive: true });
const ev = async (expr) => {
  const r = await cdp('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true }, sessionId);
  if (r.exceptionDetails) return { error: r.exceptionDetails.text || 'exception' };
  return r.result.value;
};
const shot = async (name) => {
  const s = await cdp('Page.captureScreenshot', { format: 'png', captureBeyondViewport: false }, sessionId);
  const p = join(OUTDIR, name);
  writeFileSync(p, Buffer.from(s.data, 'base64'));
  console.log('saved', p);
};

await cdp('Page.navigate', { url: URL_ }, sessionId);
await sleep(7000);

// 1) 3D 쓰레기산 메인 화면
console.log('lang:', await ev(`(typeof LANG !== 'undefined') ? LANG : '?'`));
await ev(`try { const t=document.getElementById('ticker'); if(t) t.style.display='none'; } catch(e){}`);
await ev(`try { const p=document.getElementById('app-promo'); if(p) p.remove(); } catch(e){}`);
await sleep(1500);
await shot('01-mountain.png');

// 2) 감정 쓰레기 쓰기 모달
await ev(`openDumpModal(); true`);
await sleep(1200);
await ev(`(() => {
  const ta = document.getElementById('emotion-text');
  if (!ta) return false;
  ta.focus();
  ta.value = "I had a long day and I just need to let it out somewhere. Nobody knows what I am carrying.";
  ta.dispatchEvent(new Event('input', { bubbles: true }));
  return true;
})()`);
await sleep(1200);
await shot('02-write.png');
await ev(`closeDumpModal(); true`);
await sleep(800);

// 3) 공개 피드
await ev(`showSection('feed'); true`);
await sleep(3500);
await shot('03-feed.png');

// 4) 언어 메뉴 (4개 언어 + 자동번역)
await ev(`showSection('mountain'); true`);
await sleep(1500);
await ev(`(() => { const b=document.getElementById('lang-trigger'); if(b) b.click(); return !!b; })()`);
await sleep(900);
await shot('04-language.png');

// 5) TOP 10
await ev(`(() => { const b=document.getElementById('lang-trigger'); if(b) b.click(); showSection('top10'); return true; })()`);
await sleep(3000);
await shot('05-top10.png');

await cdp('Target.closeTarget', { targetId });
chrome.kill();
try { rmSync(PROFILE, { recursive: true, force: true, maxRetries: 3 }); } catch (e) {}
process.exit(0);
