// 인라인 광고 슬롯 삽입 검증
//  공개 피드: 글 5개마다(5,10,15…) 반복  |  최악의 TOP10: 5번째 뒤 1회만  |  웹(비앱): 미삽입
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
  if (m.id && pending.has(m.id)) { const { res, rej } = pending.get(m.id); pending.delete(m.id); m.error ? rej(new Error(m.error.message)) : res(m.result); }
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
const READ = `function read(c){var slots=[].slice.call(c.querySelectorAll('.ad-slot'));var items=[].slice.call(c.querySelectorAll('.feed-item'));var pos=slots.map(function(s){var n=0,node=s;while((node=node.previousElementSibling)){if(node.classList.contains('feed-item'))n++;}return n;});return{items:items.length,slots:slots.length,positions:pos,slotNumbers:slots.map(function(s){return s.dataset.adSlot;}),heights:slots.map(function(s){return s.offsetHeight;}),order:[].map.call(c.children,function(ch){return ch.classList.contains('ad-slot')?'AD':(ch.classList.contains('feed-item')?'ITEM':ch.className);}).join('|')};}`;

const renderFeed = (n, privacyFn) => `(function(){ ${MK} ${READ} allTrash=Array.from({length:${n}},function(_,i){return mk(i${privacyFn || ''});}); showSection('feed'); return read(document.getElementById('feed-list')); })()`;
const renderTop10 = (n) => `(function(){ ${MK} ${READ} allTrash=Array.from({length:${n}},function(_,i){return mk(i);}); showSection('top10'); return read(document.getElementById('top10-list')); })()`;

// ── 웹(비앱) ──
{
  const out = await ev(renderFeed(12).replace('window.AndroidBridge', 'window.AndroidBridge')); // AndroidBridge 아직 주입 전
  check('웹(비앱) → 슬롯 미삽입', out.items === 12 && out.slots === 0, { items: out.items, slots: out.slots });
}

// 앱 시뮬레이션
await ev(`window.__adEvents = []; window.AndroidBridge = {
  syncAdSlots: function(id){ window.__syncedId = id; window.__adEvents.push('sync:' + id); },
  showFeedAd: function(){ window.__adEvents.push('showFeed'); },
  hideFeedAd: function(){ window.__adEvents.push('hideFeed'); },
  showModalAd: function(){ window.__adEvents.push('showModal'); },
  hideModalAd: function(){ window.__adEvents.push('hideModal'); }
}; true`);

// ── 공개 피드: 5개마다 반복 ──
{
  const out = await ev(renderFeed(12));
  check('feed: 12개 → 슬롯 2개 (5,10번째 뒤)', out.items === 12 && out.slots === 2 && JSON.stringify(out.positions) === '[5,10]', out);
  check('feed: 순번 1,2', JSON.stringify(out.slotNumbers) === '["1","2"]', { slotNumbers: out.slotNumbers });
  check('feed: 순서 ITEMx5 AD ITEMx5 AD ITEMx2', out.order === Array(5).fill('ITEM').concat(['AD']).concat(Array(5).fill('ITEM')).concat(['AD']).concat(Array(2).fill('ITEM')).join('|'), { order: out.order });
  check('feed: 슬롯 높이 56px', out.heights.length === 2 && out.heights.every(h => h >= 50 && h <= 64), { heights: out.heights });
}
{
  const out = await ev(renderFeed(4));
  check('feed: 4개 이하 → 0', out.items === 4 && out.slots === 0, { items: out.items, slots: out.slots });
}
{
  const out = await ev(renderFeed(50));
  check('feed: 50개 → 슬롯 10개 (쭉 반복)', out.items === 50 && out.slots === 10 && out.positions[0] === 5 && out.positions[9] === 50, { items: out.items, slots: out.slots, first: out.positions[0], last: out.positions[out.positions.length - 1] });
}
{
  const out = await ev(renderFeed(16));
  check('feed: 15번째 → 슬롯 3개', out.items === 16 && out.slots === 3 && out.positions[2] === 15, { slots: out.slots, positions: out.positions });
}
{
  const out = await ev(renderFeed(8, `, i%2===0?'public':'private'`));
  check('feed: 비공개 제외 → 공개 4개 → 0', out.items === 4 && out.slots === 0, { items: out.items, slots: out.slots });
}

// ── TOP 10: 5번째 뒤 1회만 ──
{
  const out = await ev(renderTop10(10));
  check('top10: 10개 → 슬롯 1개 (5번째 뒤)', out.items === 10 && out.slots === 1 && JSON.stringify(out.positions) === '[5]', { items: out.items, slots: out.slots, positions: out.positions });
  check('top10: 10번째 뒤 추가 안 함', (out.order.split('AD').length - 1) === 1, { order: out.order });
  check('top10: 순서 ITEMx5 AD ITEMx5', out.order === Array(5).fill('ITEM').concat(['AD']).concat(Array(5).fill('ITEM')).join('|'), { order: out.order });
}
{
  const out = await ev(renderTop10(30)); // TOP10 슬라이스
  check('top10: 슬라이스 10개 → 슬롯 1개', out.items === 10 && out.slots === 1, { items: out.items, slots: out.slots });
}

const synced = await ev(`window.__syncedId || null`);
check('syncAdSlots 콜백 호출', synced === 'feed-list' || synced === 'top10-list', { synced });

// 네이티브 표시/숨김 브리지 호출: feed·top10은 show, mountain은 hide
const visibility = await ev(`(function(){
  window.__adEvents = [];
  showSection('feed');
  var feed = window.__adEvents.slice();
  window.__adEvents = [];
  showSection('top10');
  var top10 = window.__adEvents.slice();
  window.__adEvents = [];
  showSection('mountain');
  var mountain = window.__adEvents.slice();
  window.__adEvents = [];
  openDumpModal();
  var modalOpen = window.__adEvents.slice();
  window.__adEvents = [];
  closeDumpModal();
  var modalClose = window.__adEvents.slice();
  return { feed, top10, mountain, modalOpen, modalClose };
})()`);
check('feed → sync + showFeedAd', visibility.feed.includes('sync:feed-list') && visibility.feed.includes('showFeed') && !visibility.feed.includes('hideFeed'), visibility.feed);
check('top10 → sync + showFeedAd (hide 아님)', visibility.top10.includes('sync:top10-list') && visibility.top10.includes('showFeed') && !visibility.top10.includes('hideFeed'), visibility.top10);
check('mountain → hideFeedAd', visibility.mountain.includes('hideFeed'), visibility.mountain);
check('모달 열기/닫기 → showModalAd/hideModalAd', visibility.modalOpen.includes('showModal') && visibility.modalClose.includes('hideModal'), { open: visibility.modalOpen, close: visibility.modalClose });

// 글쓰기 모달 내부 배너: 버튼 앞에 자리 확보 + 최종 좌표 동기화 + 닫으면 숨김
await ev(`window.__adEvents = []; openDumpModal(); true`);
await sleep(500);
const modalAd = await ev(`(function(){
  var slot = document.getElementById('dump-modal-ad-slot');
  return {
    hidden: slot.hidden,
    height: slot.getBoundingClientRect().height,
    next: slot.nextElementSibling ? slot.nextElementSibling.id : null,
    events: window.__adEvents.slice()
  };
})()`);
check('모달 내부 배너 슬롯 표시 + 56px', modalAd.hidden === false && modalAd.height >= 55 && modalAd.height <= 57, modalAd);
check('모달 배너가 태그 아래·공개 설정 앞', modalAd.next === 'trash-type-hint', { next: modalAd.next });
check('모달 열림 후 dump-modal 좌표 동기화', modalAd.events.includes('showModal') && modalAd.events.includes('sync:dump-modal'), modalAd.events);

await ev(`window.__adEvents = []; handleDumpModalScroll(); true`);
await sleep(100);
const modalScroll = await ev(`window.__adEvents.slice()`);
check('모달 내부 스크롤도 광고 좌표 동기화', modalScroll.includes('sync:dump-modal'), modalScroll);

await ev(`window.__adEvents = []; closeDumpModal(); true`);
const modalClosed = await ev(`(function(){ return { hidden: document.getElementById('dump-modal-ad-slot').hidden, events: window.__adEvents.slice() }; })()`);
check('모달 닫기 → 배너 슬롯 숨김 + hideModalAd', modalClosed.hidden === true && modalClosed.events.includes('hideModal'), modalClosed);

await cdp('Target.closeTarget', { targetId });
chrome.kill();
try { rmSync(PROFILE, { recursive: true, force: true, maxRetries: 3 }); } catch (e) { }

const failed = results.filter((r) => !r.ok);
console.log(`\nRESULT: ${results.length - failed.length}/${results.length} PASS`);
process.exit(failed.length ? 1 : 0);
