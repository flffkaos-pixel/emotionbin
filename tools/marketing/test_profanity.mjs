// 욕설 필터 단위 테스트 (node tools/marketing/test_profanity.mjs)
const PROFANITY_WORDS = [
  '개새끼','개세끼','개색끼','개새낀','씹새끼','씹새야','씹새끼야','뒤져버리','뒤질래','미친새끼','미친놈','미친년','한남',
  '새끼야','새끼','쌍놈','쌍년','썅년','썅','씨발','시발','씨벌','시벌','씨팔','시팔','씨바','병신','느금마','느금',
  '애미','애비','엠창','미췬','좆같','ㅈ같','좆까','지랄','지럴','뒤져','뒤질','씹새','씨부','꺼져',
  '보지마','보지','창녀','창난','창남','좆을','좆아','좆만','좆','ㅈㅈ','ㅂㅈ',
  '존나','존나게','졸라','개같','개같다',
  'ㅅㅂ','ㅂㅅ','ㅅㄲ','ㅈㄴ','ㅁㅊ','씹',
  'fuck','shit','bitch','whore','fucker'
].map(w => w.trim()).filter(Boolean);
const ANIMAL_EMOJIS = ['🐶','🐱','🐻','🐰','🦊','🐼','🐹','🦁'];
const PROFANITY_RE = new RegExp(
  '(' + PROFANITY_WORDS.slice().sort((a,b)=>b.length-a.length)
    .map(w => w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|') + ')',
  'gi'
);
function filterProfanity(text){ if(!text) return text; let i=0; return String(text).replace(PROFANITY_RE, ()=>ANIMAL_EMOJIS[i++%ANIMAL_EMOJIS.length]); }
function applyProfanityFilter(text, caret){
  const src=String(text||''); const pos=typeof caret==='number'?caret:src.length;
  let out='',last=0,delta=0,i=0,newCaret=null; PROFANITY_RE.lastIndex=0; let m;
  while((m=PROFANITY_RE.exec(src))!==null){
    const start=m.index,end=start+m[0].length;
    out+=src.slice(last,start);
    const emoji=ANIMAL_EMOJIS[i++%ANIMAL_EMOJIS.length];
    out+=emoji;
    if(newCaret===null){
      if(pos<=start) newCaret=pos+delta;
      else newCaret=out.length;
    }
    delta+=emoji.length-m[0].length;
    last=end;
  }
  if(i===0) return {text:src,caret:pos};
  out+=src.slice(last);
  if(newCaret===null) newCaret=pos+delta;
  return {text:out,caret:Math.max(0,Math.min(out.length,newCaret))};
}

const cases = [
  ['보지 존나 크다', true],
  ['창녀야', true],
  ['좆', true],
  ['좆같아', true],
  ['보지마!!', true],
  ['좆을 왜', true],
  ['ㅈㅈ 미쳤다', true],
  ['존나 힘들다', true],
  ['존나게 화났어', true],
  ['졸라 웃겼다', true],
  ['개같아 진짜', true],
  ['개새끼놈', true],
  ['씹새끼야', true],
  ['뒤져버려', true],
  ['fuck you', true],
  ['안녕하세요 오늘 날씨가 좋네요', false],
  ['배고파서 라면 끓여먹었어요', false],
  [' prohibitive', false],
];
let fail = 0;
for (const [text, should] of cases) {
  const out = filterProfanity(text);
  const hit = out !== text;
  const ok = hit === should;
  if (!ok) fail++;
  console.log(`${ok ? 'PASS' : 'FAIL'} | ${text} -> ${out}`);
}
// 커서 보정 테스트
const r = applyProfanityFilter('오늘 보지 날씨', 4); // "보지" 바로 뒤 캐럿
console.log('caret:', JSON.stringify(r));
if (!r.text.includes('🐶')) { console.log('FAIL caret filter'); fail++; }
if (r.caret !== 5) { console.log('FAIL caret position (expected 5, got ' + r.caret + ')'); fail++; }
const r2 = applyProfanityFilter('오늘 보지 날씨', 2); // 단어 앞 캐럿
console.log('caret2:', JSON.stringify(r2));
if (r2.caret !== 2) { console.log('FAIL caret2 position'); fail++; }
const r3 = applyProfanityFilter('안녕하세요 오늘 날씨', 4); // 욕설 없음 → 그대로
if (r3.text !== '안녕하세요 오늘 날씨' || r3.caret !== 4) { console.log('FAIL no-match case'); fail++; }
console.log(fail === 0 ? '\nALL PASS' : `\n${fail} FAILED`);
process.exit(fail === 0 ? 0 : 1);
