// ===== 다국어(i18n) =====
// 1) 브라우저 언어 설정(navigator.languages)을 자동으로 따라간다
// 2) 사용자가 직접 언어를 고르면 그 선택이 우선(브라우저에 기억)
// 3) ko / en / ja / zh 지원 — 그 외 언어는 영어로 표시

const SUPPORTED_LANGS = ['ko', 'en', 'ja', 'zh'];
const LANG_LABELS = { ko: '한국어', en: 'English', ja: '日本語', zh: '中文' };
const LANG_HTML_LANG = { ko: 'ko-KR', en: 'en-US', ja: 'ja-JP', zh: 'zh-CN' };
const LANG_STORE_KEY = 'eb_lang';
// 'ko-KR' → 'ko', 'zh-Hant-TW' → 'zh' 등 정규화
function normalizeLangCode(code) {
  if (!code) return null;
  const c = String(code).toLowerCase().replace(/_/g, '-');
  if (c.startsWith('ko')) return 'ko';
  if (c.startsWith('ja')) return 'ja';
  if (c.startsWith('zh')) return 'zh';
  if (c.startsWith('en')) return 'en';
  return null;
}

// 브라우저 설정 언어 감지 (우선순위 목록 전체를 확인)
function detectBrowserLang() {
  let list = [];
  try {
    if (navigator.languages && navigator.languages.length) list = Array.from(navigator.languages);
  } catch (e) {}
  if (!list.length) {
    try { list = [navigator.language || navigator.userLanguage || 'ko']; } catch (e) { list = ['ko']; }
  }
  for (const code of list) {
    const n = normalizeLangCode(code);
    if (n) return n;
  }
  return 'en';
}

function getStoredLang() {
  try { return localStorage.getItem(LANG_STORE_KEY) || 'auto'; } catch (e) { return 'auto'; }
}

function resolveLang() {
  const stored = getStoredLang();
  if (stored && stored !== 'auto' && SUPPORTED_LANGS.includes(stored)) return stored;
  return detectBrowserLang();
}

let LANG = resolveLang();
let LANG_AUTO = getStoredLang() === 'auto';

// ─────────────────────────────────────────────
// 텍스트 사전
// ─────────────────────────────────────────────
const i18n = {
  // ── 페이지/네비 ──
  'page-title': { ko: '감정쓰레기통 - 익명 감정 배출 & 실시간 3D 시각화', en: 'Emotional Trash Can - Anonymous Emotion Dumping & 3D Visualization', ja: '感情ゴミ箱 - 匿名感情排出＆リアルタイム3D可視化', zh: '情绪垃圾桶 - 匿名情绪倾倒与实时 3D 可视化' },
  'meta-desc': { ko: '감정쓰레기통은 누구에게도 말할 수 없는 감정을 익명으로 버리고 3D 쓰레기산으로 볼 수 있는 무료 서비스입니다. 한국어·English·日本語·中文 지원.', en: 'Emotional Trash Can lets you anonymously dump your emotions and watch them pile up as a 3D trash mountain. Free. Korean · English · 日本語 · 中文.', ja: '感情ゴミ箱は誰にも言えない感情を匿名で捨て、3Dゴミの山として見られる無料サービスです。한국어·English·日本語·中文対応。', zh: '情绪垃圾桶让你匿名倾倒说不出口的情绪，并看着它们堆成 3D 垃圾山。免费。支持 한국어·English·日本語·中文。' },
  'nav-trash-mountain': { ko: '쓰레기산', en: 'Trash Mountain', ja: 'ゴミの山', zh: '垃圾山' },
  'nav-public-feed': { ko: '공개 피드', en: 'Public Feed', ja: '公開フィード', zh: '公开动态' },
  'nav-top10': { ko: '최악의 TOP 10', en: 'Worst TOP 10', ja: '最悪のTOP10', zh: '最糟 TOP 10' },
  'nav-my-trash': { ko: '내 쓰레기통', en: 'My Trash', ja: 'マイゴミ箱', zh: '我的垃圾桶' },
  'nav-home-aria': { ko: '홈으로 이동', en: 'Go home', ja: 'ホームへ', zh: '回到首页' },
  'nav-menu-aria': { ko: '메뉴 열기', en: 'Open menu', ja: 'メニューを開く', zh: '打开菜单' },
  'nav-main-aria': { ko: '메인 내비게이션', en: 'Main navigation', ja: 'メインナビゲーション', zh: '主导航' },

  // ── 통계/히어로 ──
  'stat-dumped': { ko: '버려진 감정', en: 'Emotions Dumped', ja: '捨てられた感情', zh: '已倾倒情绪' },
  'stat-today': { ko: '오늘 버려진', en: 'Dumped Today', ja: '今日捨てた', zh: '今日倾倒' },
  'stat-total-weight': { ko: '전체 무게', en: 'Total Weight', ja: '合計の重さ', zh: '总重量' },
  'hero-title': { ko: '세상의 모든 <span class="neon">감정 쓰레기</span>가 모이는 곳', en: 'Where all <span class="neon">emotional trash</span> gathers', ja: '世界中の<span class="neon">感情ゴミ</span>が集まる場所', zh: '汇聚天下所有<span class="neon">情绪垃圾</span>的地方' },
  'hero-subtitle': { ko: '당신의 모든 감정을 여기에 버리세요. 영원히 사라집니다.', en: 'Dump all your emotions here. They disappear forever.', ja: 'あなたの感情をここに捨てよう。永遠に消えていく。', zh: '把你的所有情绪倒在这里。它们会永远消失。' },
  'hero-cta': { ko: '지금 감정 버리기', en: 'Dump Now', ja: '今すぐ捨てる', zh: '立即倾倒' },
  'hero-cta-aria': { ko: '지금 감정 쓰레기 버리기', en: 'Dump your emotions now', ja: '今すぐ感情を捨てる', zh: '立即倾倒情绪' },

  // ── 피드/TOP10/내 쓰레기 ──
  'feed-title': { ko: '다른 사람의 감정', en: 'Others\' Emotions', ja: '他の人の感情', zh: '他人的情绪' },
  'feed-desc': { ko: '익명으로 남긴 다른 사람들의 감정. 응원 한마디가 큰 위로가 됩니다.', en: 'Anonymous emotions from others. A word of support can be great comfort.', ja: '匿名で残された他の人の感情。一言の応援が大きな慰めに。', zh: '其他人匿名留下的情绪。一句鼓励就是莫大的安慰。' },
  'top10-title': { ko: '오늘의 최악의 쓰레기 TOP 10', en: 'Worst Trash TOP 10 Today', ja: '今日の最悪のゴミTOP10', zh: '今日最糟的垃圾 TOP 10' },
  'top10-desc': { ko: '오늘 가장 무거운 감정을 버린 익명의 쓰레기들', en: 'Anonymous dumpers of the heaviest emotions today', ja: '今日いちばん重い感情を捨てた匿名のゴミたち', zh: '今天倾倒最沉重情绪的匿名垃圾' },
  'mytrash-title': { ko: '내 쓰레기통', en: 'My Trash Bin', ja: 'マイゴミ箱', zh: '我的垃圾桶' },
  'mytrash-desc': { ko: '당신이 버린 모든 감정들. 당신만 볼 수 있습니다.', en: 'All the emotions you dumped. Only you can see them.', ja: 'あなたが捨てた感情すべて。あなただけが見られます。', zh: '你倾倒过的所有情绪。只有你能看到。' },
  'mytrash-hint': { ko: '🖱️ 드래그로 회전 · 휠로 줌', en: '🖱️ Drag to rotate · Scroll to zoom', ja: '🖱️ ドラッグで回転・ホイールでズーム', zh: '🖱️ 拖动旋转 · 滚轮缩放' },
  'mytrash-empty': { ko: '아직 버린 감정이 없습니다', en: 'No emotions dumped yet', ja: 'まだ捨てた感情がありません', zh: '还没有倾倒过情绪' },
  'mytrash-first': { ko: '첫 감정 버리기', en: 'Dump your first', ja: '最初の感情を捨てる', zh: '倾倒第一条情绪' },

  // ── 작성 모달 ──
  'modal-title': { ko: '감정 버리기', en: 'Dump Emotions', ja: '感情を捨てる', zh: '倾倒情绪' },
  'modal-desc': { ko: '당신의 감정을 모두 쏟아내세요. 아무도 당신을 알지 못합니다.', en: 'Pour out all your emotions. No one knows who you are.', ja: '感情を全部吐き出そう。誰もあなたを知らない。', zh: '把你的情绪全部倒出来。没人知道你是谁。' },
  'modal-label': { ko: '당신의 감정을 마음껏 쏟아내세요', en: 'Pour out your emotions freely', ja: '感情を思う存分吐き出そう', zh: '尽情倾倒你的情绪' },
  'modal-placeholder': { ko: '글자가 길수록 더 크고 무거운 쓰레기가 됩니다. 냉장고, TV, 자동차도 될 수 있어요.', en: 'Longer text = bigger, heavier trash. Can become a fridge, TV, or even a car.', ja: '文字が長いほど大きなゴミになります。冷蔵庫やテレビ、車にもなれる。', zh: '文字越长，垃圾越大越重。可以是冰箱、电视，甚至汽车。' },
  'modal-tags-legend': { ko: '감정 태그 (중복 선택 가능)', en: 'Emotion Tags (multi-select)', ja: '感情タグ（複数選択可）', zh: '情绪标签（可多选）' },
  'modal-privacy-legend': { ko: '공개 설정', en: 'Privacy Setting', ja: '公開設定', zh: '公开设置' },
  'modal-public': { ko: '익명으로 공개 (쓰레기산에 표시됨)', en: 'Anonymous (shown on Trash Mountain)', ja: '匿名で公開（ゴミの山に表示）', zh: '匿名公开（显示在垃圾山上）' },
  'modal-private': { ko: '비공개 (나만 보기)', en: 'Private (only me)', ja: '非公開（自分のみ）', zh: '不公开（仅自己可见）' },
  'modal-submit': { ko: '쓰레기통에 버리기', en: 'Dump into Trash Bin', ja: 'ゴミ箱に捨てる', zh: '倒进垃圾桶' },
  'modal-trash-hint': { ko: '글자수에 따라 자동으로 쓰레기 종류가 결정됩니다', en: 'Trash type is auto-determined by text length', ja: '文字数に応じてゴミの種類が自動決定', zh: '垃圾类型会根据字数自动决定' },
  'modal-current': { ko: '현재', en: 'Current', ja: '現在', zh: '当前' },

  // ── 푸터/앱 배너 ──
  'footer-brand': { ko: '🗑️ 감정쓰레기통', en: '🗑️ Emotional Trash Can', ja: '🗑️ 感情ゴミ箱', zh: '🗑️ 情绪垃圾桶' },
  // 상단 로고 · 로딩 화면 브랜드명 (영문 검색 유입 유지를 위해 브랜드를 영문으로 노출)
  'nav-brand': { ko: '감정<span class="neon">쓰레기통</span>', en: 'Emotion<span class="neon"> Trash Can</span>', ja: '感情<span class="neon">ゴミ箱</span>', zh: '情绪<span class="neon">垃圾桶</span>' },
  'loader-brand': {
    ko: '감정쓰레기통<br><span>당신의 모든 감정을 여기에 버리세요</span>',
    en: 'Emotion Trash Can<br><span>Throw every feeling away here</span>',
    ja: '感情ゴミ箱<br><span>気持ちをここに投げ捨てよう</span>',
    zh: '情绪垃圾桶<br><span>把你的情绪丢到这里</span>',
  },
  'footer-desc': { ko: '익명으로 감정을 배출하고 3D 쓰레기산으로 시각화하는 서비스. 계정 없이 무료.', en: 'Anonymous emotional dumping visualized as a 3D trash mountain. Free, no account needed.', ja: '匿名で感情を排出し3Dゴミの山として可視化するサービス。アカウント不要で無料。', zh: '匿名倾倒情绪并以 3D 垃圾山呈现。免费，无需账号。' },
  'footer-quick': { ko: '바로가기', en: 'Quick Links', ja: 'クイックリンク', zh: '快速链接' },
  'footer-info': { ko: '정보', en: 'Info', ja: '情報', zh: '信息' },
  'footer-about': { ko: '소개', en: 'About', ja: '紹介', zh: '介绍' },
  'footer-faq': { ko: '자주 묻는 질문', en: 'FAQ', ja: 'よくある質問', zh: '常见问题' },
  'footer-contact': { ko: '문의하기', en: 'Contact', ja: 'お問い合わせ', zh: '联系我们' },
  'footer-privacy': { ko: '개인정보 처리방침', en: 'Privacy Policy', ja: 'プライバシーポリシー', zh: '隐私政策' },
  'footer-terms': { ko: '이용약관', en: 'Terms of Service', ja: '利用規約', zh: '服务条款' },
  'footer-disclaimer': { ko: '면책조항', en: 'Disclaimer', ja: '免責事項', zh: '免责声明' },
  'footer-copy': { ko: '© 2026 감정쓰레기통. 모든 데이터는 브라우저에 로컬 저장됩니다 · 익명성 보장', en: '© 2026 Emotional Trash Can. All data stored locally in browser · Anonymity guaranteed', ja: '© 2026 感情ゴミ箱。 すべてのデータはブラウザにローカル保存・匿名性保証', zh: '© 2026 情绪垃圾桶。数据均保存在本地浏览器 · 保障匿名' },
  'app-promo-title': { ko: '감정쓰레기통 앱 출시', en: 'Emotional Trash Can App', ja: '感情ゴミ箱 アプリ公開', zh: '情绪垃圾桶 App 上线' },
  'app-promo-desc': { ko: '계정 없이 무료 · 어디서나 감정 버리기', en: 'Free, no account needed · dump anywhere', ja: '登録不要で無料・どこでも捨てられる', zh: '免费无需账号 · 随处倾倒' },
  'app-promo-cta': { ko: 'Google Play 다운로드', en: 'Get it on Google Play', ja: 'Google Play で入手', zh: '下载到 Google Play' },
  'footer-playstore': { ko: 'Google Play 앱', en: 'Google Play app', ja: 'Google Play アプリ', zh: 'Google Play 应用' },

  // ── Google Play 리뷰 요청 ──
  'review-title': { ko: '감정쓰레기통이 도움이 됐다면', en: 'If Emotion Trash Can helped you', ja: '感情ゴミ箱が役に立ったら', zh: '如果情绪垃圾桶帮到了你' },
  'review-desc': { ko: 'Google Play에 짧은 리뷰 하나만 남겨주세요. 다음 사람에게 큰 도움이 됩니다', en: 'Please leave a short review on Google Play. It really helps the next person who needs it.', ja: 'Google Play に短いレビューを残して、次に困っている人の大きな助けになります。', zh: '请在 Google Play 上留一条简短评价，对下一个需要它的人会是很大的帮助。' },
  'review-cta': { ko: '별점 남기기', en: 'Rate the app', ja: '評価する', zh: '去评分' },
  'review-close-aria': { ko: '닫기', en: 'Close', ja: '閉じる', zh: '关闭' },

  // ── 언어 설정 ──
  'lang-title': { ko: '언어', en: 'Language', ja: '言語', zh: '语言' },
  'lang-menu-aria': { ko: '언어 선택', en: 'Select language', ja: '言語を選択', zh: '选择语言' },
  'lang-auto': { ko: '자동 (브라우저 설정)', en: 'Auto (browser)', ja: '自動 (ブラウザ設定)', zh: '自动（跟随浏览器）' },
  'lang-auto-hint': { ko: '브라우저 언어 설정에 맞춰 자동으로 전환됩니다', en: 'Automatically follows your browser language setting', ja: 'ブラウザの言語設定に合わせて自動で切り替わります', zh: '自动跟随浏览器的语言设置' },
  'lang-ko': { ko: '한국어', en: '한국어', ja: '한국어', zh: '한국어' },
  'lang-en': { ko: 'English', en: 'English', ja: 'English', zh: 'English' },
  'lang-ja': { ko: '日本語', en: '日本語', ja: '日本語', zh: '日本語' },
  'lang-zh': { ko: '中文', en: '中文', ja: '中文', zh: '中文' },

  // ── 번역(다른 언어 글 자동 번역) ──
  'translate-badge': { ko: '번역', en: 'Translated', ja: '翻訳', zh: '已翻译' },
  'translate-action': { ko: '번역 보기', en: 'Translate', ja: '翻訳を見る', zh: '查看翻译' },
  'translate-original': { ko: '원문 보기', en: 'Show original', ja: '原文を見る', zh: '显示原文' },
  'translate-loading': { ko: '번역 중…', en: 'Translating…', ja: '翻訳中…', zh: '翻译中…' },
  'translate-failed': { ko: '번역에 실패했어요', en: 'Translation failed', ja: '翻訳に失敗しました', zh: '翻译失败' },
  'translate-auto-label': { ko: '다른 언어 글 자동 번역', en: 'Auto-translate other languages', ja: '他言語の投稿を自動翻訳', zh: '自动翻译其他语言的帖子' },
  'translate-auto-hint': { ko: '내 언어로 쓰인 글은 내 언어(또는 브라우저 언어)로 자동 번역됩니다', en: 'Posts written in another language are automatically translated into your language', ja: '別の言語の投稿は自動であなたの言語に翻訳されます', zh: '用其他语言写的帖子会自动翻译成你的语言' },
  'translate-page-note': { ko: '자동 번역본입니다 · 원문 보기 가능', en: 'Automatically translated · original available', ja: '自動翻訳版 · 原文もご覧いただけます', zh: '自动翻译版本 · 可查看原文' },
  'footer-home': { ko: '홈', en: 'Home', ja: 'ホーム', zh: '首页' },
  'footer-rights': { ko: '© 2026 감정쓰레기통. All rights reserved.', en: '© 2026 Emotional Trash Can. All rights reserved.', ja: '© 2026 感情ゴミ箱. All rights reserved.', zh: '© 2026 情绪垃圾桶。保留所有权利。' },
  'privacy-translate-title': { ko: '다국어 자동 번역', en: 'Automatic Translation', ja: '多言語の自動翻訳', zh: '多语言自动翻译' },
  'privacy-translate-body': { ko: '해외 사용자를 위해, 다른 언어로 쓰인 글과 안내 문서는 방문자의 브라우저 언어에 맞춰 자동 번역 엔진을 통해 번역되어 표시됩니다. 이 과정에서 글의 일부 텍스트가 번역 서비스 제공자에게 전송될 수 있으며, 번역 결과는 사용자의 브라우저에만 저장됩니다. 원문 보기를 선택하면 언제든 원본을 볼 수 있습니다.', en: 'For overseas visitors, posts and information pages written in another language are automatically translated into your browser language by a translation engine. Part of the text may be sent to the translation provider; translated results are stored only in your own browser. You can switch back to the original at any time.', ja: '海外のお客様のために、他言語で書かれた投稿や案内ページは、ブラウザの言語設定に合わせて自動翻訳され表示されます。この過程でテキストの一部が翻訳サービスに送信される場合がありますが、翻訳結果はブラウザ内だけに保存されます。原文表示にいつでも切り替えられます。', zh: '为了让海外访客能够阅读，其他语言写成的动态和说明页面会根据浏览器语言设置自动翻译。此过程中部分文本可能会发送给翻译服务商，翻译结果仅保存在用户自己的浏览器中。您可以随时切回原文。' },

  // ── 런타임 메시지 ──
  'anon': { ko: '익명', en: 'Anonymous', ja: '匿名', zh: '匿名' },
  'admin-mode-on': { ko: '🔧 관리자 모드 ON', en: '🔧 Admin mode ON', ja: '🔧 管理者モード ON', zh: '🔧 管理员模式 已开启' },
  'admin-delete-confirm': { ko: '이 글을 삭제할까요?\n\n"{text}"', en: 'Delete this post?\n\n"{text}"', ja: 'この投稿を削除しますか？\n\n"{text}"', zh: '要删除这条动态吗？\n\n"{text}"' },
  'admin-delete-done': { ko: '🗑️ 관리자: 글을 삭제했습니다', en: '🗑️ Admin: post deleted', ja: '🗑️ 管理者：投稿を削除しました', zh: '🗑️ 管理员：已删除动态' },
  'admin-delete-label': { ko: '🗑 삭제', en: '🗑 Delete', ja: '🗑 削除', zh: '🗑 删除' },
  'admin-delete-title': { ko: '관리자 삭제', en: 'Admin delete', ja: '管理者削除', zh: '管理员删除' },
  'trash-added': { ko: '🗑️ {type} 추가됨', en: '🗑️ {type} added', ja: '🗑️ {type} を追加しました', zh: '🗑️ 已添加{type}' },
  'recorded-ok': { ko: '감정이 기록되었습니다 ✓', en: 'Your emotions were recorded ✓', ja: '感情を記録しました ✓', zh: '情绪已记录 ✓' },
  'input-required': { ko: '감정을 입력해주세요', en: 'Please write something first', ja: '感情を入力してください', zh: '请先输入内容' },
  'blocked-content': { ko: '🚫 이 글은 차단되었습니다', en: '🚫 This post was blocked', ja: '🚫 この投稿はブロックされました', zh: '🚫 该动态已被拦截' },
  'promo-blocked': { ko: '🚫 홍보·광고성 글은 쓸 수 없습니다', en: '🚫 Promotional posts are not allowed', ja: '🚫 宣伝・広告の投稿はできません', zh: '🚫 不允许发布推广/广告内容' },
  'top10-empty': { ko: '아직 공개된 감정 쓰레기가 없습니다\n첫 번째 쓰레기가 되어보세요', en: 'No public emotional trash yet\nBe the first one', ja: 'まだ公開された感情ゴミはありません\n最初の一個になってみよう', zh: '还没有公开的情绪垃圾\n来当第一个吧' },
  'feed-empty': { ko: '아직 공개된 감정이 없습니다\n첫 번째로 감정을 나눠보세요', en: 'No public emotions yet\nShare the first one', ja: 'まだ公開された感情はありません\n最初に気持ちを分け합시다', zh: '还没有公开的情绪\n来分享第一条吧' },
  'feed-empty-btn': { ko: '감정 버리기', en: 'Dump emotions', ja: '感情を捨てる', zh: '倾倒情绪' },
  'comment-placeholder': { ko: '익명 댓글...', en: 'Anonymous comment...', ja: '匿名コメント...', zh: '匿名评论…' },
  'comment-send': { ko: '전송', en: 'Send', ja: '送信', zh: '发送' },
  'comment-done': { ko: '💬 댓글 작성 완료', en: '💬 Comment posted', ja: '💬 コメントを投稿しました', zh: '💬 评论已发表' },
  'reaction-add': { ko: '{type} +1 💛', en: '{type} +1 💛', ja: '{type} +1 💛', zh: '{type} +1 💛' },
  'reaction-remove': { ko: '{type} 취소', en: '{type} cancelled', ja: '{type} を取り消しました', zh: '已取消{type}' },
  'mytrash-burn': { ko: '🔥 태우기', en: '🔥 Burn', ja: '🔥 燃やす', zh: '🔥 焚烧' },
  'mytrash-delete': { ko: '삭제', en: 'Delete', ja: '削除', zh: '删除' },
  'burned': { ko: '🔥 감정이 불태워졌습니다', en: '🔥 Your emotions burned away', ja: '🔥 感情が燃え尽きました', zh: '🔥 情绪已焚烧殆尽' },
  'delete-confirm': { ko: '이 감정을 완전히 삭제하시겠습니까?', en: 'Delete this emotion completely?', ja: 'この感情を完全に削除しますか？', zh: '要彻底删除这条情绪吗？' },
  'deleted': { ko: '삭제되었습니다', en: 'Deleted', ja: '削除しました', zh: '已删除' },
  'reset-confirm': { ko: '정말 모든 데이터를 삭제하시겠습니까?\n\n- 내 쓰레기통\n- 통계\n- 레벨\n- 공개된 쓰레기산\n\n이 작업은 되돌릴 수 없습니다.', en: 'Delete ALL data?\n\n- My trash bin\n- Stats\n- Level\n- Public trash mountain\n\nThis cannot be undone.', ja: '本当にすべてのデータを削除しますか？\n\n- マイゴミ箱\n- 統計\n- レベル\n- 公開ゴミの山\n\nこの操作は取り消せません。', zh: '确定要删除所有数据吗？\n\n- 我的垃圾桶\n- 统计\n- 等级\n- 公开垃圾山\n\n此操作无法撤销。' },
  'reset-done': { ko: '🗑️ 모든 데이터가 초기화되었습니다', en: '🗑️ All data has been reset', ja: '🗑️ すべてのデータを初期化しました', zh: '🗑️ 所有数据已重置' },
  'time-now': { ko: '방금 전', en: 'just now', ja: 'たった今', zh: '刚刚' },
  'time-min': { ko: '{n}분 전', en: '{n} min ago', ja: '{n}分前', zh: '{n} 分钟前' },
  'time-hour': { ko: '{n}시간 전', en: '{n} h ago', ja: '{n}時間前', zh: '{n} 小时前' },
  'time-yesterday': { ko: '어제', en: 'yesterday', ja: '昨日', zh: '昨天' },
  'time-date': { ko: '{m}월 {d}일', en: '{m}/{d}', ja: '{m}月{d}日', zh: '{m}月{d}日' },
  'ticker-empty': { ko: '아직 버려진 감정이 없습니다... 첫 번째 쓰레기가 되어보세요 🗑️', en: 'No emotions dumped yet... Be the first one 🗑️', ja: 'まだ捨てた感情がありません…最初の一個になってみよう 🗑️', zh: '还没有倾倒过情绪…来当第一个吧 🗑️' },
  'ticker-aria': { ko: '실시간 감정 쓰레기 소식', en: 'Live emotional trash feed', ja: 'リアルタイム感情ゴミ情報', zh: '实时情绪垃圾动态' },
  'ai-comment-arrived': { ko: '🤖 AI가 방금 댓글을 달았어요', en: '🤖 AI just left a comment', ja: '🤖 AIが今コメントを行いました', zh: '🤖 AI 刚刚留下了评论' },
  'ai-mode-auto': { ko: '🤖 AI 예약 알림', en: '🤖 AI scheduled reply', ja: '🤖 AI予約通知', zh: '🤖 AI 定时回复' },
  'ai-mode-none': { ko: 'AI 끄기', en: 'Turn off AI', ja: 'AIをオフ', zh: '关闭 AI' },
  'ai-delay-1h': { ko: '약 1시간 후', en: 'in about 1 hour', ja: '約1時間後', zh: '约 1 小时后' },
  'ai-delay-90m': { ko: '약 1시간 30분 후', en: 'in about 1 hour 30 min', ja: '約1時間30分後', zh: '约 1 小时 30 分钟后' },
  'ai-delay-2h': { ko: '약 2시간 후', en: 'in about 2 hours', ja: '約2時間後', zh: '约 2 小时后' },
  'ai-schedule-msg': { ko: 'AI가 {when} 이 글에 공감 댓글을 달아줘요.\n지금은 바로 달리지 않아요 — 천천히 올게요.', en: 'AI will leave an empathy comment on this post {when}.\nIt will not appear right away — take your time.', ja: 'AIがこの投稿に共感コメントを{when}付けます。\nすぐには出ません — ゆっくりしてください。', zh: 'AI 会在 {when} 给这条动态写一条共鸣评论。\n不会马上出现，请慢慢来。' },
  'ai-toast': { ko: '🤖 AI가 {when} 댓글을 달아요', en: '🤖 AI will comment {when}', ja: '🤖 AIが{when}コメントします', zh: '🤖 AI 将在{when}留言' },
};

// 감정 태그 이름
const tagI18n = {
  '분노': { ko: '분노', en: 'Anger', ja: '怒り', zh: '愤怒' },
  '짜증': { ko: '짜증', en: 'Irritation', ja: 'イライラ', zh: '烦躁' },
  '후회': { ko: '후회', en: 'Regret', ja: '後悔', zh: '后悔' },
  '실망': { ko: '실망', en: 'Disappointment', ja: '失望', zh: '失望' },
  '서운함': { ko: '서운함', en: 'Hurt Feelings', ja: '寂しさ', zh: '委屈' },
  '상처': { ko: '상처', en: 'Emotional Wound', ja: '傷', zh: '伤痛' },
  '슬픔': { ko: '슬픔', en: 'Sadness', ja: '悲しみ', zh: '悲伤' },
  '불안': { ko: '불안', en: 'Anxiety', ja: '不安', zh: '不安' },
  '스트레스': { ko: '스트레스', en: 'Stress', ja: 'ストレス', zh: '压力' },
  '외로움': { ko: '외로움', en: 'Loneliness', ja: '孤独', zh: '孤独' },
  '무기력': { ko: '무기력', en: 'Lethargy', ja: '無気力', zh: '无力' },
  '지침': { ko: '지침', en: 'Exhaustion', ja: '疲労', zh: '疲惫' },
};

// 쓰레기 종류 이름
const trashTypeI18n = {
  '캔': { ko: '캔', en: 'Can', ja: '缶', zh: '易拉罐' },
  '박스': { ko: '박스', en: 'Box', ja: '箱', zh: '纸箱' },
  'TV': { ko: 'TV', en: 'TV', ja: 'テレビ', zh: '电视' },
  '냉장고': { ko: '냉장고', en: 'Fridge', ja: '冷蔵庫', zh: '冰箱' },
  '자동차': { ko: '자동차', en: 'Car', ja: '車', zh: '汽车' },
};

// 반응(공감/위로/응원) 이름 — DB 키는 그대로 두고 표시만 번역
const reactionI18n = {
  '공감': { ko: '공감', en: 'Empathy', ja: '共感', zh: '共鸣' },
  '위로': { ko: '위로', en: 'Comfort', ja: '慰め', zh: '安慰' },
  '응원': { ko: '응원', en: 'Cheer', ja: '応援', zh: '加油' },
};

// ─────────────────────────────────────────────
// 헬퍼
// ─────────────────────────────────────────────
function t(key, vars) {
  let s = i18n[key] && (i18n[key][LANG] !== undefined ? i18n[key][LANG] : i18n[key].ko);
  if (s === undefined) return key;
  if (vars) {
    for (const k of Object.keys(vars)) {
      s = s.split('{' + k + '}').join(String(vars[k]));
    }
  }
  return s;
}

function tTag(tag) {
  const d = tagI18n[tag];
  if (!d) return tag;
  return d[LANG] || d.ko || tag;
}

function tTrashType(type) {
  const d = trashTypeI18n[type];
  if (!d) return type;
  return d[LANG] || d.ko || type;
}

function tReaction(type) {
  const d = reactionI18n[type];
  if (!d) return type;
  return d[LANG] || d.ko || type;
}

// ─────────────────────────────────────────────
// 화면에 적용
// ─────────────────────────────────────────────
function applyLanguage() {
  // data-i18n → textContent
  document.querySelectorAll('[data-i18n]').forEach(el => {
    const key = el.dataset.i18n;
    const text = i18n[key] && i18n[key][LANG];
    if (text !== undefined) el.textContent = text;
  });

  // data-i18n-html → innerHTML (굵은 글씨/색상 span 보존용)
  document.querySelectorAll('[data-i18n-html]').forEach(el => {
    const key = el.dataset.i18nHtml;
    const text = i18n[key] && i18n[key][LANG];
    if (text !== undefined) el.innerHTML = text;
  });

  // data-i18n-placeholder → placeholder 속성
  document.querySelectorAll('[data-i18n-placeholder]').forEach(el => {
    const key = el.dataset.i18nPlaceholder;
    const text = i18n[key] && i18n[key][LANG];
    if (text !== undefined) el.placeholder = text;
  });

  // data-i18n-title / data-i18n-aria
  document.querySelectorAll('[data-i18n-title]').forEach(el => {
    const text = i18n[el.dataset.i18nTitle] && i18n[el.dataset.i18nTitle][LANG];
    if (text !== undefined) el.title = text;
  });
  document.querySelectorAll('[data-i18n-aria]').forEach(el => {
    const text = i18n[el.dataset.i18nAria] && i18n[el.dataset.i18nAria][LANG];
    if (text !== undefined) el.setAttribute('aria-label', text);
  });

  // 감정 태그
  document.querySelectorAll('.tag[data-tag]').forEach(el => {
    const tr = tagI18n[el.dataset.tag];
    if (tr && tr[LANG]) el.textContent = '#' + tr[LANG];
  });

  // 쓰레기 종류
  document.querySelectorAll('[data-i18n-trash]').forEach(el => {
    const tr = trashTypeI18n[el.dataset.i18nTrash];
    if (tr && tr[LANG]) el.textContent = tr[LANG];
  });

  // 문서 언어 / 메타
  document.documentElement.lang = LANG_HTML_LANG[LANG] || LANG;
  const meta = document.querySelector('meta[name="language"]');
  if (meta) meta.content = LANG;
  const desc = document.querySelector('meta[name="description"]');
  if (desc) {
    const d = i18n['meta-desc'];
    if (d && d[LANG]) desc.setAttribute('content', d[LANG]);
  }

  // 언어 선택 버튼 상태
  const current = LANG_AUTO ? 'auto' : LANG;
  document.querySelectorAll('[data-lang-btn]').forEach(btn => {
    const on = btn.dataset.langBtn === current;
    btn.classList.toggle('active', on);
    btn.setAttribute('aria-pressed', String(on));
    btn.setAttribute('aria-checked', String(on));
  });

  // 상단 메뉴바 언어 트리거 표시
  const trig = document.getElementById('lang-trigger');
  if (trig) {
    const txt = document.getElementById('lang-trigger-text');
    if (txt) txt.textContent = LANG_LABELS[LANG] || LANG.toUpperCase();
    trig.classList.toggle('auto', LANG_AUTO);
    trig.title = LANG_AUTO ? t('lang-auto-hint') : (LANG_LABELS[LANG] || LANG);
  }

  // 동적으로 그려진 부분 다시 렌더
  if (typeof renderFeed === 'function') renderFeed();
  if (typeof renderTop10 === 'function') renderTop10();
  if (typeof renderMyTrash === 'function') renderMyTrash();
  if (typeof updateTicker === 'function') updateTicker();
  if (typeof updateTrashPreview === 'function') updateTrashPreview(0);
  if (typeof refreshAiLabel === 'function') refreshAiLabel();

  document.dispatchEvent(new CustomEvent('langchange', { detail: { lang: LANG, auto: LANG_AUTO } }));
}

// 언어 선택 ('auto' 또는 ko/en/ja/zh)
function setLang(code) {
  try {
    if (!code || code === 'auto') localStorage.removeItem(LANG_STORE_KEY);
    else localStorage.setItem(LANG_STORE_KEY, code);
  } catch (e) {}
  LANG_AUTO = !code || code === 'auto';
  LANG = resolveLang();
  applyLanguage();
  if (typeof showToast === 'function') {
    try { showToast('🌐 ' + (LANG_AUTO ? t('lang-auto') : LANG_LABELS[LANG]), 'success', 2000); } catch (e) {}
  }
}

// 언어 메뉴 열기/닫기 (상단 메뉴바 드롭다운)
function toggleLangMenu(force) {
  const menu = document.getElementById('lang-menu');
  if (!menu) return;
  const open = force !== undefined ? force : !menu.classList.contains('open');
  menu.classList.toggle('open', open);
  const trig = document.getElementById('lang-trigger');
  if (trig) {
    trig.classList.toggle('open', open);
    trig.setAttribute('aria-expanded', String(open));
  }
}

// 언어 버튼 클릭 처리 (문서 위에서 한 번만 등록)
document.addEventListener('click', (e) => {
  // 1) 트리거 버튼 → 드롭다운 토글
  const trig = e.target.closest && e.target.closest('#lang-trigger');
  if (trig) {
    e.preventDefault();
    toggleLangMenu();
    return;
  }
  // 2) 메뉴 바깥 클릭 → 닫기
  const menu = document.getElementById('lang-menu');
  if (menu && menu.classList.contains('open') && !menu.contains(e.target)) {
    toggleLangMenu(false);
    return;
  }
  // 3) 언어 선택 → 적용 후 닫기
  const btn = e.target.closest && e.target.closest('[data-lang-btn]');
  if (!btn) return;
  e.preventDefault();
  setLang(btn.dataset.langBtn);
  toggleLangMenu(false);
});

// ESC로 닫기
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') toggleLangMenu(false);
});
