// 인라인 광고 슬롯(글 5개마다) 삽입 검증 — 공개 피드 + TOP10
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
// 앱 환경 시뮬레이션: AndroidBridge.syncAdSlots 존재
await cdp('Page.addScriptToEvaluateOnNewDocument', { source: '' }, sessionId);
await sleep(100);

const ev = async (expr) => {
  const r = await cdp('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true }, sessionId);
  if (r.exceptionDetails) return { error: r.exceptionDetails.text || 'exception' };
  return r.result.value;
};

const results = [];
const check = (name, ok, detail) => { results.push({ name, ok }); console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? '  ' + JSON.stringify(detail) : ''}`); };

// 웹(비앱): AndroidBridge 없음 → 슬롯 삽입 안 됨
const webNoAd = await ev(`(() => {
  const mk=(i)=>({id:9000+i,content:'x'+(i),tags:[],timestamp:Date.now()-i*1000,privacy:'public',reactions:{}});
  allTrash=Array.from({length:12},(_,i)=>mk(i));
  showSection('feed');
  const c=document.getElementById('feed-list');
  return { items: c.querySelectorAll('.feed-item').length, slots: c.querySelectorAll('.ad-slot').length };
})()`);
check('웹(비앱) → 슬롯 미삽입', webNoAd.items === 12 && webNoAd.slots === 0, webNoAd);

// 앱 시뮬레이션: AndroidBridge.syncAdSlots 주입
await ev(`window.AndroidBridge = { syncAdSlots: function(id){ window.__syncedId = id; } }; true`);

// 12개 공개 글 주입
await ev(`(() => {
  const mk = (i) => ({ id: i + 1, content: 'test post number ' + (i + 1) + ' about my day', tags: ['분노'], timestamp: Date.now() - i * 60000, privacy: 'public', reactions: {}, weightDiff: 1, trashType: '캔' });
  allTrash = Array.from({ length: 12 }, (_, i) => mk(i));
  return allTrash.length;
})()`);

for (const section of [
  { sec: 'feed', fn: "showSection('feed')", container: 'feed-list', item: '.feed-item:not(.top10-item)', activate: 'section-feed' },
  { sec: 'top10', fn: "showSection('top10')", container: 'top10-list', item: '.feed-item', activate: 'section-top10' },
]) {
  const out = await ev(`(() => {
    ${section.fn};
    const c = document.getElementById('${section.container}');
    const slots = [...c.querySelectorAll('.ad-slot')];
    const items = [...c.querySelectorAll('${section.item}')];
    const positions = slots.map(s => {
      let n = 0, node = s;
      while ((node = node.previousElementSibling)) { if (node.classList.contains('feed-item')) n++; }
      return n;
    });
    return {
      items: items.length,
      slots: slots.length,
      heights: slots.map(s => s.offsetHeight),
      positions,
      slotNumbers: slots.map(s => s.dataset.adSlot),
      order: [...c.children].map(ch => ch.classList.contains('ad-slot') ? 'AD' : (ch.classList.contains('feed-item') ? 'ITEM' : ch.className)).join('|'),
      hidden: document.getElementById('${section.activate}').classList.contains('active') === false,
    };
  })()`);

  // TOP10은 최대 10개 → 12개 주입해도 10개 렌더, 슬롯은 floor(items/5)
  const expectedItems = section.sec === 'top10' ? 10 : 12;
  const expectedSlots = Math.floor(expectedItems / 5);

  check(`${section.sec}: 섹션 활성화`, out.hidden === false, { hidden: out.hidden });
  check(`${section.sec}: ${expectedItems}개 글 → 슬롯 ${expectedSlots}개`, out.items === expectedItems && out.slots === expectedSlots, { items: out.items, slots: out.slots });
  check(`${section.sec}: 슬롯이 5번째·10번째 뒤`, JSON.stringify(out.positions) === JSON.stringify(Array.from({length: expectedSlots}, (_, i) => (i + 1) * 5)), { positions: out.positions });
  check(`${section.sec}: 슬롯 순번`, JSON.stringify(out.slotNumbers) === JSON.stringify(Array.from({length: expectedSlots}, (_, i) => String(i + 1))), { slotNumbers: out.slotNumbers });
  check(`${section.sec}: 슬롯 높이 56px`, out.heights.every(h => h >= 50 && h <= 64) && out.heights.length === expectedSlots, { heights: out.heights });
  // 순서 확인
  const seq = out.order.split('|');
  let count = 0, okOrder = true, adCount = 0;
  for (const tok of seq) {
    if (tok === 'AD') { adCount++; if (count !== 5) okOrder = false; count = 0; }
    else if (tok === 'ITEM') { count++; }
  }
  if (adCount !== expectedSlots) okOrder = false;
  check(`${section.sec}: 순서 ITEMx5 [AD ...]`, okOrder, { order: out.order.slice(0, 140) });
}

// 4개 이하면 슬롯 없음
const few = await ev(`(() => { allTrash = allTrash.slice(0, 4); showSection('feed'); const c=document.getElementById('feed-list'); return { items: c.querySelectorAll('.feed-item').length, slots: c.querySelectorAll('.ad-slot').length }; })()`);
check('4개 이하 → 슬롯 0', few.items === 4 && few.slots === 0, few);

// 정확히 5개면 슬롯 1
const five = await ev(`(() => { const mk=(i)=>({id:1000+i,content:'x'+(i),tags:[],timestamp:Date.now()-i*1000,privacy:'public',reactions:{}}); allTrash=Array.from({length:5},(_,i)=>mk(i)); showSection('feed'); const c=document.getElementById('feed-list'); return { items: c.querySelectorAll('.feed-item').length, slots: c.querySelectorAll('.ad-slot').length }; })()`);
check('정확히 5개 → 슬롯 1', five.items === 5 && five.slots === 1, five);

// 50개면 슬롯 10 (피드 최대 50)
const fifty = await ev(`(() => { const mk=(i)=>({id:2000+i,content:'x'+(i),tags:[],timestamp:Date.now()-i*1000,privacy:'public',reactions:{}}); allTrash=Array.from({length:50},(_,i)=>mk(i)); showSection('feed'); const c=document.getElementById('feed-list'); return { items: c.querySelectorAll('.feed-item').length, slots: c.querySelectorAll('.ad-slot').length }; })()`);
check('50개 → 슬롯 10', fifty.items === 50 && fifty.slots === 10, fifty);

// TOP10 최대 10 → 슬롯 2 (5번째·10번째 뒤; 마지막 뒤도 '다섯 개 뒤' 규칙상 포함)
const top = await ev(`(() => { const mk=(i)=>({id:3000+i,content:'x'+(i),tags:[],timestamp:Date.now()-i*1000,privacy:'public',reactions:{공감: 100 - i}}); allTrash=Array.from({length:30},(_,i)=>mk(i)); showSection('top10'); const c=document.getElementById('top10-list'); return { items: c.querySelectorAll('.feed-item').length, slots: c.querySelectorAll('.ad-slot').length }; })()`);
check('TOP10 10개 → 슬롯 2', top.items === 10 && top.slots === 2, top);

// 비공개 글은 카운트 안 됨
const mixed = await ev(`(() => { const mk=(i,privacy)=>({id:4000+i,content:'x'+(i),tags:[],timestamp:Date.now()-i*1000,privacy,reactions:{}}); allTrash=Array.from({length:8},(_,i)=>mk(i, i%2===0?'public':'private')); showSection('feed'); const c=document.getElementById('feed-list'); return { items: c.querySelectorAll('.feed-item').length, slots: c.querySelectorAll('.ad-slot').length }; })()`);
check('공개 4개(비공개 제외) → 슬롯 0', mixed.items === 4 && mixed.slots === 0, mixed);

await cdp('Target.closeTarget', { targetId });
chrome.kill();
try { rmSync(PROFILE, { recursive: true, force: true, maxRetries: 3 }); } catch (e) {}

const failed = results.filter((r) => !r.ok);
console.log(`\nRESULT: ${results.length - failed.length}/${results.length} PASS`);
process.exit(failed.length ? 1 : 0);
