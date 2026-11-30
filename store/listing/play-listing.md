# Google Play 스토어 리스팅 (키워드 최적화본)

> 앱: `com.emotionbin.app` · 개발자: mementomori
> 작성일: 2026-11-30
> **아래 내용을 Play Console에 그대로 붙여넣으면 됩니다.**
> Play Console → `Grow users > Store presence > Main store listing` → 언어별 편집

---

## 0. 현재 상태 진단 (실측)

2026-11-30 Play 스토어 웹 검색으로 직접 확인한 결과입니다.

| 검색어 | 로케일 | 결과 |
|---|---|---|
| `감정쓰레기통` | ko-KR / KR | **1위** ✅ |
| `감정쓰레기통` | en-US / US | **1위** ✅ |
| `감정쓰레기통` | ko-KR / US | 2위 ✅ |
| `Emotion Trash Can` (영문 제목 그대로) | en-US / US | **결과 없음** ❌ |
| `mood diary` / `emotion journal` / `anonymous feelings` | en-US / US | **결과 없음** ❌ |
| `write down your feelings anonymously` (영문 짧은 설명 그대로) | en-US / US | **결과 없음** ❌ |

**결론**: 앱은 정상적으로 색인되어 있고(한국어 브랜드명으로 검색하면 1위), 국가 제한도 없습니다(US/GB/CA/AU/JP/KR 전부 설치 가능).
영문 검색에서만 안 보이는 이유는 **리스팅 텍스트가 아니라 순위(ranking) 문제**입니다.

### 왜 영문에서 안 뜨는가

1. **영문 짧은 설명에 카테고리 키워드가 하나도 없음**
   현재: `Write down your feelings anonymously and let them go.` (54자)
   → "journal" / "diary" / "mood" 단어가 0개. Google Play는 **제목(30자) + 짧은 설명(80자) + 긴 설명(4000자)** 를 색인합니다.
   긴 설명에만 `mood journal`이 1회 등장 → 신생 앱은 텍스트 외에 순위 신호가 없으므로 이것으로 부족합니다.

2. **행동 신호가 0**
   현재 **100+ 다운로드 / 리뷰 0개**. Play 순위는 리뷰·설치·재방문率을 함께 봅니다.
   "mood diary" 같은 대형 키워드는 Daylio(리뷰 수만 개)와 경쟁하므로 **단기간에 진입 불가**. 공략할 것은 **경쟁이 적은 롱테일 키워드**입니다.

3. **영문 제목의 첫 단어가 검색되지 않음**
   `Emotion Trash Can - Mood Diary` → "Trash Can"은 사람들이 감정일기를 찾을 때 치는 단어가 아닙니다.
   감정일기를 검색하는 사람이 실제로 치는 말: `anonymous mood journal`, `vent feelings anonymously`, `private emotion diary` 등.

4. **한국어 설명 끝의 키워드 나열 블록** ⚠️
   ```
   - 1차: 감정일기 · 감정 기록 · 감정 쓰레기통 · 익명 · 감정관리
   - 2차: 마음 기록 · 감정 정리 · 속마음 · 스트레스 · 일기 · 익명 일기 · 마음 정리
   - 3차: 감정 태그 · 감정 변화 · 비밀 일기 · 감정 공유
   ```
   Google 정책상 **"Repetitive, excessive, or irrelevant word blocks"** / keyword stuffing에 해당할 수 있어
   노출 감점·검토 리스크가 있습니다. **반드시 삭제**하고 자연스러운 문장으로 바꾸세요 (5절 ko-KR 참고).

---

## 1. 공격할 키워드 (롱테일 우선)

| 우선순위 | 키워드 | 경쟁도 | 비고 |
|---|---|---|---|
| 1 | anonymous mood journal | 낮음 | 메인 타깃 |
| 1 | anonymous feelings journal | 매우 낮음 | 메인 타깃 |
| 1 | anonymous emotion diary | 매우 낮음 | 메인 타깃 |
| 2 | private mood diary | 낮음 | USP |
| 2 | vent feelings anonymously | 낮음 | 행동 키워드 |
| 2 | write feelings anonymously | 낮음 | 행동 키워드 |
| 2 | anonymous venting app | 매우 낮음 | 차별점 |
| 3 | emotion journal | 중간 | 경쟁 있음 |
| 3 | stress journal / anxiety journal | 중간 | 경쟁 있음 |
| 4 | mood diary / mental health diary | 높음 | 단기간 목표 아님 (Daylio 등) |

> ❌ 피해야 할 것: `mood diary`, `journal`, `diary` 단독 헤드 키워드만 넣기 (도달 불가)
> ✅ 원칙: **짧은 설명에 타깃 키워드 1개**, **긴 설명에 같은 키워드 자연스럽게 3~5회**

---

## 2. en-US (영문) — **최우선 적용**

### App name (제목) — 30자 이하

| 옵션 | 텍스트 | 길이 | 설명 |
|---|---|---|---|
| **A (추천)** | `Anonymous Mood Diary & Journal` | 30/30 | 키워드 최대 흡수. 롱테일 3개 동시 커버 |
| B | `Emotion Trash Can: Mood Diary` | 28/30 | 브랜드 유지형. 현재와 거의 동일 → 효과 미미 |
| C | `Anonymous Feelings Journal` | 26/30 | 브랜드를 버리고 롱테일만 |

> **A를 권장합니다.** 현재처럼 "Trash Can"이 앞에 오면 영문 검색어와 매칭이 되지 않습니다.
> 브랜드 이름은 **아이콘 + 개발자명(mementomori) + 긴 설명 첫 줄**에서 살아남습니다.

### Short description (짧은 설명) — 80자 이하

```
Anonymous mood journal: dump stress, anger & feelings you can't say out loud.
```
**76/80자** ✅
→ 이것 하나로 `anonymous mood journal` / `mood journal` / `anonymous feelings` 3개 롱테일이 잡힙니다.

### Full description (긴 설명) — 4000자 이하

```
Some days the words stay stuck inside. Stress from work, an argument you replay at 2 AM, the quiet sadness you don't want anyone to know about. Emotion Trash Can is an anonymous mood journal where you can write it down exactly as it is — no sign-up, no account, no name attached.

WHAT YOU CAN DO

• Write anonymous feelings — type what's on your mind and let it go. Nothing is linked back to you.
• 12 emotion tags — anger, sadness, anxiety, loneliness, stress, lethargy and more, so you can sort how you feel.
• Emotional weight check — see how heavy your mood felt before and after writing.
• Public or private — keep it for yourself, or share it with the anonymous feed.
• 3D emotion mountain — every public emotion becomes part of a giant 3D trash mountain that grows in real time.
• AI empathy replies — someone, or the AI, sometimes answers with a little warmth. You are not alone in there.

WHY AN ANONYMOUS MOOD JOURNAL?

No sign-up means no friction. Open the app, write, close it. An emotion journal that asks nothing of you is easier to actually use on a bad day — whether you are logging anxiety, exam stress, anger at someone, or just a lonely evening.

A PRIVATE DIARY FOR EVERY DAY

Think of it as a private diary that throws your words away. Write your feelings anonymously, watch them turn into a mountain, and feel a little lighter. No feed to perform for. No audience. Just you and the page.

BUILT FOR EVERY LANGUAGE

The interface follows your phone language automatically — Korean, English, Japanese and Chinese. Posts written in another language are translated into yours, like a timeline that speaks your language.

You don't have to explain your feelings to anyone. Just write, and feel a little lighter.
```

**약 1,760자 / 4000자** ✅

### Promo text (프로모 텍스트) — 80자 이하 (검색결과 카드용 · 색인 X · 클릭률용)

```
Dump your feelings anonymously. Watch them become a 3D emotion mountain.
```

---

## 3. ja-JP (일본어)

### App name
```
感情ゴミ箱：匿名感情ダイアリー
```

### Short description
```
アカウント不要。匿名で気持ちを書いて、3Dの感情の山に変えて手放す。
```

### Full description
```
言えない気持ちを Silent に置く場所。

仕事のストレス、夜中に何度も思い返す辛さ、人に見せたくない寂しさ。感情ゴミ箱は、アカウント登録も名前も要らない「匿名の感情ダイアリー」です。

できること

• 匿名で気持ちを記録 — 書きたいことをそのまま書いて、手放すだけ。名前もアカウントも紐づきません。
• 12種類の感情タグ — 怒り・悲しみ・不安・孤独・ストレス・無力感など、今の気持ちに近いものを選べます。
• 感情の重さチェック — 書く前と後の「重さ」を比べて、心が軽くなる感覚を確認できます。
• 公開 / 非公開 — 自分だけに見せたいものは非公開。共有したいものは公開。
• 3D 感情の山 — 公開された感情が巨大な3Dの山に積まれて、リアルタイムに育っていきます。
• AI の共感コメント — 誰か、あるいはAIがたまに温かい一言を残します。

登録がないぶん手順はゼロ。開いて、書いて、閉じる。何も求めないダイアリーの方が、調子の悪い日にちゃんと使えるものです。

言葉を捨てる日記。気持ちを匿名で書き、山に積われていくのを見届けて、少しだけ軽くなる。見せる相手も観客もいない。あなたと画面だけ。

画面の言語は端末の設定にそのまま追従します。韓国語・英語・日本語・中国語に対応し、別の言語で書かれた投稿は自動で翻訳されます。
```

---

## 4. zh-CN (중국어 간체)

### App name
```
情绪垃圾桶：匿名情绪日记
```

### Short description
```
无需注册。匿名记录心情，写成3D情绪山，说完就轻松。
```

### Full description
```
说不出口的情绪，放在这里。

工作的压力、凌晨两点反复想起的争执、不想让人知道的孤独。情绪垃圾桶是一个无需注册、不需要名字的「匿名情绪日记」。

你可以做什么

• 匿名记录情绪 — 想写什么就写什么，写完就放下。不关联姓名，也不关联账号。
• 12种情绪标签 — 愤怒、悲伤、不安、孤独、压力、无力感等，选择最贴近此刻心情的标签。
• 情绪重量对比 — 写下前后对比「心理重量」，确认自己真的轻了一点。
• 公开 / 私密 — 只给自己看的设为私密，想分享的设为公开。
• 3D情绪山 — 公开的情绪会堆成一座巨大的3D垃圾山，实时长大。
• AI 共情回复 — 有时是别人，有时是AI，会留下一句温柔的话。

不用注册，步骤就是零。打开、写完、关掉。不向你索取任何东西的情绪日记，在难过的日子里反而更容易用起来。

一本会丢掉文字的私人日记。匿名写下情绪，看着它们堆成一座山，然后轻松一点点。没有需要表现的动态，没有观众，只有你和这一页。

界面自动跟随手机语言 — 支持韩语、英语、日语、中文。别人用别的语言写的帖子会自动翻译成你的语言。
```

---

## 5. es-ES (스페인어)

### App name
```
Diario Anónimo: Emociones 3D
```

### Short description
```
Diario anónimo: escribe tus emociones y libérate. Sin registro.
```

### Full description
```
Un diario anónimo para los sentimientos que no puedes decir en voz alta.

El estrés del trabajo, la discusión que repites a las dos de la mañana, la tristeza que no quieres que nadie sepa. Emotion Trash Can es un diario de emociones anónimo donde escribes exactamente como es: sin registro, sin cuenta, sin nombre.

Qué puedes hacer

• Registra emociones de forma anónima — escribe lo que tengas en la cabeza y suéltalo. Nada queda vinculado a ti.
• 12 etiquetas de emoción — enfado, tristeza, ansiedad, soledad, estrés, apatía y más, para ordenar cómo te sientes.
• Comprobación del peso emocional — compara lo pesado que se sentían tus emociones antes y después de escribir.
• Público o privado — lo que solo quieras ver tú, déjalo privado; lo que quieras compartir, publícalo.
• Montaña de emociones en 3D — cada emoción pública se convierte en parte de una montaña de basura 3D que crece en tiempo real.
• Respuestas de empatía con IA — a veces alguien, a veces la IA, deja unas palabras cálidas.

Sin registro no hay fricción. Abre la app, escribe, ciérrala. Un diario de emociones que no te pide nada es más fácil de usar un mal día, sin importar si registras ansiedad, estrés de exámenes, enfado con alguien o simplemente una noche solitaria.

Un diario privado que tira tus palabras. Escribe tus sentimientos de forma anónima, míralos convertirse en una montaña y siéntete un poco más ligero. Sin público al que representar. Sin audiencia. Solo tú y la página.

La interfaz sigue el idioma de tu teléfono automáticamente: coreano, inglés, japonés y chino. Las publicaciones escritas en otro idioma se traducen al tuyo.
```

---

## 6. ko-KR (한국어) — 키워드 블록 삭제 권장

### App name (변경 없음)
```
감정쓰레기통 - 익명 감정일기
```

### Short description (현재 확인 필요 — Play Console에서 80자 이하로 확인)
```
말하기 힘든 감정을 익명으로 기록하고 가볍게 털어내는 감정일기
```

### Full description — **아래 3줄만 삭제**
현재 설명 마지막에 붙어 있는 아래 블록을 **삭제**하세요.

```
- 1차: 감정일기 · 감정 기록 · 감정 쓰레기통 · 익명 · 감정관리
- 2차: 마음 기록 · 감정 정리 · 속마음 · 스트레스 · 일기 · 익명 일기 · 마음 정리
- 3차: 감정 태그 · 감정 변화 · 비밀 일기 · 감정 공유
```

대신 설명 맨 앞에 다음 한 문장을 넣으세요 (키워드를 자연스럽게 1회 포함):

```
감정일기와 마음 기록을 위한 익명 공간. 말하기 어려운 속마음을 그대로 쓰고 가볍게 털어보세요.
```

> 이미 현재 한국어 설명 첫 줄이 "말하기 힘든 감정이 있나요?"이므로, 위 한 줄을 추가하면
> `감정일기` / `마음 기록` / `속마음` / `익명`이 자연스러운 문장 안에 1회씩 들어갑니다.

---

## 7. Play Console 작업 순서 (가장 중요)

### STEP 1 — 검색 키워드 타겟팅 스토어 리스팅 생성 ⭐ **가장 효과 큼**
`Grow users > Store presence > Store listings > Create store listing`

1. `Create a new listing` 선택
2. **Target audience: `Search keywords`** 선택 ← *이게 핵심*
3. `Select search keywords` 클릭 → Play가 "트래픽을 가져오는 키워드"를 추천 목록으로 보여줍니다.
   - 목록에 없으면 **직접 검색해서 입력** → `View variations`에서 철자 변형/번역 묶음 확인 후 선택
4. 아래 키워드를 우선 입력해 보세요:
   - `anonymous mood journal`
   - `anonymous feelings`
   - `anonymous diary`
   - `vent feelings`
   - `mood journal anonymous`
   - `emotion diary`
   - `private mood diary`
   - `write feelings anonymously`
5. **Language: English (United States)** 지정
6. 2절의 영문 타이틀 / 짧은설명 / 긴설명 붙여넣기
   (파란 "Generate descriptions using Gemini" 박스가 뜨면 → 고른 검색어로 새 설명을 생성해줄 수 있으니 **사용 후 반드시 검수**)
7. 그래픽은 기존 기본 리스팅에서 복제해도 됨
8. `Save` → 검토 → **Publish**

> 한 국가는 하나의 스토어 리스팅에만 타겟할 수 있으므로, US·GB 등 여러 나라는 **하나의 리스팅에 여러 국가를 묶어서** 타겟하세요.

### STEP 2 — 국가 / 지역 가용성 확인
`Grow users > Store presence > Store settings > Countries and regions`
→ **"Available in all countries"** 로 설정 (웹에서는 이미 전 국가 가능하지만 Play Console에서 확인 필수)

### STEP 3 — 카테고리 & 태그
`Grow users > Store presence > Store settings > App category`
- 현재: **Lifestyle** — Daylio와 동일 카테고리 ✅ 유지 권장
- **Manage tags** → 최대 5개. 추천:
  - `Mood tracking` / `Journal` / `Diary` / `Mental health` / `Stress relief`
  - (실제 목록의 이름이 다르면 가장 가까운 것 선택)
- 반영까지 최대 24시간

### STEP 4 — 스토어 리스팅 유입 리포트 확인
`Grow users > Store presence > Store listing acquisition report`
- `Search` 유입이 거의 0이면 → 리스팅이 검색에 안 뜬 것
- `Browse` 유입만 있다면 → 카테고리/태그 문제

### STEP 5 — 리뷰 확보 (순위 신호 0 → 1)
현재 리뷰 0개가 가장 큰 약점입니다. 아래 '8. 앱 코드 개선' 참고.
- 앱에서 감정 3개 버린 사용자에게 "평가 부탁" 요청
- 리뷰 1개만 있어도 검색 노출이 눈에 띄게 달라집니다

### STEP 6 — 스크린샷 / 피처그래픽 ⭐ **바로 올릴 수 있는 파일이 준비돼 있음**

| 용도 | 파일 | 규격 |
|---|---|---|
| Feature graphic (영문) | `store/feature-graphic-en-1024x500.png` | 1024×500 |
| Feature graphic (한글, 기존) | `store/feature-graphic-1024x500.png` | 1024×500 |
| Phone screenshots (영문) | `store/play-screenshots/01-mountain.png` … `05-top10.png` | 1080×1920 |

스크린샷 내용:
1. `01-mountain.png` — 3D 감정 쓰레기산 메인 (영문 UI)
2. `02-write.png` — 감정 쓰기 모달 (12개 감정 태그 · 공개/비공개)
3. `03-feed.png` — 공개 피드 (다른 언어 글이 **"Translated" 배지 + "Show original"** 로 표시되는 모습 = 차별점)
4. `04-language.png` — 상단 언어 메뉴 (자동/한국어/English/日本語/中文 + 자동 번역 옵션)
5. `05-top10.png` — 오늘의 TOP 10

> 스크린샷은 이미 **영문 UI**로 캡처되어 있습니다. (재생성: `node tools/marketing/capture_play_screenshots.mjs`)
> 기본 리스팅(한국어)에는 한글 스크린샷을, 영어 리스팅에는 위 영문 스크린샷을 올리면 됩니다.
> Play는 리스팅별로 스크린샷을 따로 관리하므로 두 벌을 모두 올리는 게 좋습니다.

### STEP 7 — What's new (릴리스 노트) 영문
아래 9절의 영문 릴리스 노트를 그대로 사용하세요.

---

## 6.5 업로드 준비 완료된 앱 파일 (v21)

| 파일 | 설명 |
|---|---|
| `dist/v21/bundle/release/app-release.aab` | **Play Console 업로드용 AAB** (versionCode 21 / 1.2.5) |
| `dist/v21/apk/release/app-release.apk` | 에뮬레이터/직접 설치용 APK |

- 서명키: 기존 v18 AAB와 **동일** (SHA1 `81:B0:5C:A4:C5:9F:64:7E:46:1E:AF:4F:75:6A:B5:18:7F:F6:40:77`) → Play 업로드키 불일치 오류 없음
- 포함 기능: `openPlayReview()` 브리지(앱 내 리뷰 요청), 앱 이름 현지화(en/ja/zh)
- GitHub Actions가 `secrets.KEYSTORE_BASE64` 로 서명해서 매 push마다 `Build App` 아티팩트를 생성합니다.
  → 새 빌드 필요 시: push 후 `gh run download <run-id> -n emotionbin-app -D dist/vXX`

업로드 순서: `Grow users > Release > Testing > Internal testing` 또는 `Production > Create new release` →
`Upload artifact` → AAB 선택 → **Release notes**에 9절 영문 텍스트 → `Start rollout to Production` (또는 Internal testing 먼저 검증)

---

## 8. 앱 코드에서 할 수 있는 것 (순위 신호 확보)

Play 순위 신호는 리뷰 · 설치 · 재방문率입니다. 지금 리뷰 0개이므로 **앱에서 리뷰 요청을 띄우는 것**이
리스팅 텍스트보다 더 큰 효과입니다.

구현 완료 (v21 / 1.2.5, versionCode 21):
- 앱에서 감정 3개 버린 뒤 "Rate us on Google Play" 버튼 표시
- `AndroidBridge.openPlayReview()` → Play 스토어 페이지 열기 (`market://details?id=com.emotionbin.app`, 없으면 웹 폴백)
- 웹에서는 버튼이 아예 표시되지 않음 (Play 리뷰는 앱에서만 가능)
- 1회만 표시 (클릭·닫기 모두 `eb_review_prompted` 플래그 저장 → 재표시 없음)
- 검증: `tools/marketing/test_review_prompt.mjs` (10/10 PASS)

구현 완료 (앱 이름 현지화):
- `values-en/strings.xml` → "Emotion Trash Can"
- `values-ja/strings.xml` → "感情ゴミ箱"
- `values-zh/strings.xml` → "情绪垃圾桶"
- (한국어 기기는 기존 "감정쓰레기통" 유지)

> ⚠️ **앱 이름 현지화와 스토어 리스팅 제목은 별개입니다.**
> Play 검색에는 **Play Console의 Main store listing 제목**이 쓰입니다 → 2절(en-US)로 반드시 변경하세요.
> 앱 이름 현지화는 기기 런처/검색 결과 카드 표기에만 영향을 줍니다.

---

## 9. What's new (영문 릴리스 노트)

```
• The app now speaks your language — the interface follows your phone language (Korean, English, Japanese, Chinese) automatically.
• Posts written in another language are now translated into yours, with a one-tap "show original" button.
• New in-app "Rate us on Google Play" prompt — your review helps someone else find a safe place to vent.
• Performance and stability improvements.
```
