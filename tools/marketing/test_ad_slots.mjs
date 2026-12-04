// 인라인 광고 슬롯(글 5개 뒤 1회) 삽입 검증 — 공개 피드 + TOP10
// 사용: node tools/marketing/test_ad_slots.mjs [url]
import { spawn } from 'child_process';
import { rmSync } from 'fs';
import { tmpdir } from 'os';
import { join } from 'path';

const CHROME = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const PORT = 9459;
const URL_ = process.argv[2] || 'http://127.0.0.1:8123/index.html';

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const PROFILE = join(tmpdir(), `emotionbin-adslot-${Date.now()}`);

rmSync(PROFILE, { recursive: true, force: true });
const chrome = spawn(CHROME, [
  '--headless=new', '--disable-gpu', '--no-first-run', '--disable-extensions',
  '--disable-background-networking', '--hide-scrollbars',
  `--remote-debugging-port=${PORT}`, `--user-data-dir=${PROFILE}`,
  '--window-size=412,900', 'about:blank',
], { stdio: 'ignore' });

let wsUrl = null;
for (let i = 0; i < 40 && !wsUrl; i++) {
  try {
    const res = await fetch(`http://127.0.0.1:${PORT}/json/list`);
    const list = await res.json();
    const page = list.find((t) => t.type === 'page');
    if (page) wsUrl = page.webSocketDebuggerUrl;
  } catch { }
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
  new Promise((res, rej) => { const id = ++seq; pending.set(id, { res, rej }); ws.send(JSON.stringify({ id, method, params, sessionId })); });

const { targetId } = await cdp('Target.createTarget', { url: 'about:blank' });
const { sessionId } = await cdp('Target.attachToTarget', { targetId, flatten: true });
await cdp('Page.enable', {}, sessionId);
await cdp('Runtime.enable', {}, sessionId);
await cdp('Page.navigate', { url: URL_ }, sessionId);
await sleep(6000);

const ev = async (expr) => {
  const r = await cdp('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true }, sessionId);
  if (r.exceptionDetails) return { error: r.exceptionDetails.text || 'exception' };
  return r.result.value;
};

const results = [];
const check = (name, ok, detail) => { results.push({ name, ok }); console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? '  ' + JSON.stringify(detail) : ''}`); };

const MK = `var mk=function(i,privacy){return {id:9000+i,content:'x'+(i),tags:[],timestamp:Date.now()-i*1000,privacy:privacy||'public',reactions:{},weightDiff:1};};`;

// 웹(비앱): AndroidBridge 없음 → 슬롯 삽입 안 됨
const webNoAd = await ev(`(function(){ ${MK} allTrash=Array.from({length:12},function(_,i){return mk(i);}); showSection('feed'); var c=document.getElementById('feed-list'); return {items:c.querySelectorAll('.feed-item').length, slots:c.querySelectorAll('.ad-slot').length}; })()`);
check('웹(비앱) → 슬롯 미삽입', webNoAd.items === 12 && webNoAd.slots === 0, webNoAd);

// 앱 시뮬레이션
await ev(`window.AndroidBridge = { syncAdSlots: function(id){ window.__syncedId = id; } }; true`);

const FEED = `(function(){ ${MK} allTrash=Array.from({length:N},function(_,i){return mk(i);}); showSection('feed'); var c=document.getElementById('feed-list'); return read(c); })()`;
const READ_FEED = `function read(c){ var slots=[].slice.call(c.querySelectorAll('.ad-slot')); var items=[].slice.call(c.querySelectorAll('.feed-item')); var pos=slots.map(function(s){var n=0,node=s;while((node=node.previousElementSibling)){if(node.classList.contains('feed-item'))n++;}return n;}); return {items:items.length,slots:slots.length,positions:pos,slotNumbers:slots.map(function(s){return s.dataset.adSlot;}),heights:slots.map(function(s){return s.offsetHeight;}),order:[].map.call(c.children,function(ch){return ch.classList.contains('ad-slot')?'AD':(ch.classList.contains('feed-item')?'ITEM':ch.className);}).join('|')}; }`;

async function runFeed(n) { return ev(FEED.replace('N', String(n)).replace('read(c)', READ_FEED + ';return read(c);')); }

// ── 공개 피드 ──
{
  const out = await ev(`(function(){ ${MK} ${READ_FEED} allTrash=Array.from({length:12},function(_,i){return mk(i);}); showSection('feed'); return read(document.getElementById('feed-list')); })()`);
  check('feed: 섹션 활성화', out.order && out.order.indexOf('ITEM') === 0);
  check('feed: 12개 글 → 슬롯 1개', out.items === 12 && out.slots === 1, { items: out.items, slots: out.slots });
  check('feed: 슬롯이 5번째 뒤', JSON.stringify(out.positions) === '[5]', { positions: out.positions });
  check('feed: 순번 1', JSON.stringify(out.slotNumbers) === '["1"]', { slotNumbers: out.slotNumbers });
  check('feed: 슬롯 높이 56px', out.heights.length === 1 && out.heights[0] >= 50 && out.heights[0] <= 64, { heights: out.heights });
  check('feed: 순서 ITEMx5 AD ITEMx7', out.order === Array(5).fill('ITEM').concat(['AD']).concat(Array(7).fill('ITEM')).join('|'), { order: out.order });
}

// ── TOP 10 ──
{
  const out = await ev(`(function(){ ${MK} ${READ_FEED} allTrash=Array.from({length:30},function(_,i){return mk(i, i%2===0?'public':'private');}); /* 공개 15개 → TOP10 슬라이스 */ allTrash=Array.from({length:30},function(_,i){return mk(i);}); showSection('top10'); return read(document.getElementById('top10-list')); })()`);
  check('top10: 10개 글 → 슬롯 1개', out.items === 10 && out.slots === 1, { items: out.items, slots: out.slots });
  check('top10: 슬롯이 5번째 뒤', JSON.stringify(out.positions) === '[5]', { positions: out.positions });
  check('top10: 순서 ITEMx5 AD ITEMx5', out.order === Array(5).fill('ITEM').concat(['AD']).concat(Array(5).fill('ITEM')).join('|'), { order: out.order });
  check('top10: 10번째 뒤에는 추가 안 함', (out.order.split('AD').length - 1) === 1 && out.order.trim().endsWith('ITEM'), { order: out.order });
}

// ── 경계 케이스 ──
check('4개 이하 → 슬롯 0', (await ev(`(function(){ ${MK} ${READ_FEED} allTrash=Array.from({length:4},function(_,i){return mk(i);}); showSection('feed'); return read(document.getElementById('feed-list')); })()`)).slots === 0);
const five = await ev(`(function(){ ${MK} ${READ_FEED} allTrash=Array.from({length:5},function(_,i){return mk(i);}); showSection('feed'); return read(document.getElementById('feed-list')); })()`);
check('정확히 5개 → 슬롯 1', five.items === 5 && five.slots === 1, five);
const fifty = await ev(`(function(){ ${MK} ${READ_FEED} allTrash=Array.from({length:50},function(_,i){return mk(i);}); showSection('feed'); return read(document.getElementById('feed-list')); })()`);
check('50개 → 슬롯 1 (반복 안 함)', fifty.items === 50 && fifty.slots === 1, { items: fifty.items, slots: fifty.slots });
const mixed = await ev(`(function(){ ${MK} ${READ_FEED} allTrash=Array.from({length:8},function(_,i){return mk(i, i%2===0?'public':'private');}); showSection('feed'); return read(document.getElementById('feed-list')); })()`);
check('공개 4개(비공개 제외) → 슬롯 0', mixed.items === 4 && mixed.slots === 0, mixed);

// syncAdSlots 호출 확인
const synced = await ev(`window.__syncedId || null`);
check('syncAdSlots 콜백 호출', synced === 'feed-list' || synced === 'top10-list', { synced });

await cdp('Target.closeTarget', { targetId });
chrome.kill();
try { rmSync(PROFILE, { recursive: true, force: true, maxRetries: 3 }); } catch (e) { }

const failed = results.filter((r) => !r.ok);
console.log(`\nRESULT: ${results.length - failed.length}/${results.length} PASS`);
process.exit(failed.length ? 1 : 0);
