"""Play 스토어 리스팅 문자 수 검증 (제목 30 / 짧은설명 80 / 긴설명 4000 / promo 80)"""
import io
import re
import sys

sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding="utf-8", errors="replace")

PATH = "store/listing/play-listing.md"
src = open(PATH, encoding="utf-8").read()

# 언어 섹션 경계
def section(start_marker, end_marker=None):
    i = src.index(start_marker)
    j = src.index(end_marker, i) if end_marker else len(src)
    return src[i:j]

blocks = {
    "en-US": section("## 2. en-US", "## 3. ja-JP"),
    "ja-JP": section("## 3. ja-JP", "## 4. zh-CN"),
    "zh-CN": section("## 4. zh-CN", "## 5. es-ES"),
    "es-ES": section("## 5. es-ES", "## 6. ko-KR"),
    "ko-KR": section("## 6. ko-KR", "## 7. Play Console"),
}

LIMITS = {"title": 30, "short": 80, "full": 4000, "promo": 80}

def fenced(block, label):
    """해당 라벨 뒤에 오는 첫 번째 코드펜스 내용"""
    m = re.search(re.escape(label) + r"[^\n]*\n+```(?:[a-z]*)\n(.*?)```", block, re.S)
    return m.group(1).strip() if m else None

ok = True
for lang, block in blocks.items():
    print(f"\n=== {lang} ===")
    if lang == "ko-KR":
        print("  (키워드 블록 삭제만 필요 — 길이 검증 생략)")
        continue
    checks = [
        ("title", fenced(block, "### App name")),
        ("short", fenced(block, "### Short description")),
        ("full", fenced(block, "### Full description")),
    ]
    if lang == "en-US":
        checks.append(("promo", fenced(block, "### Promo text")))
    for key, text in checks:
        if text is None:
            if key == "title" and lang == "en-US":
                # 표(table) 안에 있는 권장 안
                m = re.search(r"\*\*A \(추천\)\*\*\s*\|\s*`([^`]+)`", block)
                text = m.group(1) if m else None
                if text:
                    n = len(text)
                    flag = "OK " if n <= LIMITS[key] else "!! "
                    if n > LIMITS[key]:
                        ok = False
                    print(f"  {flag}{key:6s} {n:5d} / {LIMITS[key]}  (표에서 추출)")
                    continue
            print(f"  !! {key}: 블록을 찾지 못함")
            ok = False
            continue
        n = len(text)
        limit = LIMITS[key]
        flag = "OK " if n <= limit else "!! "
        if n > limit:
            ok = False
        print(f"  {flag}{key:6s} {n:5d} / {limit}")
    # 키워드 포함 여부 (영문만 검사)
    if lang == "en-US":
        full = fenced(block, "### Full description") or ""
        short = fenced(block, "### Short description") or ""
        title = fenced(block, "### App name") or ""
        hay = (title + " " + short + " " + full).lower()
        for kw in ["journal", "diary", "anonymous", "mood"]:
            cnt = hay.count(kw)
            mark = "OK " if cnt >= 2 else "-- "
            print(f"  {mark}keyword '{kw}' x{cnt}")
        if "anonymous" not in hay or ("journal" not in hay and "diary" not in hay):
            ok = False

# 영문 긴 설명 안에 키워드 나열 블록이 들어있는지 검사
en_full = fenced(blocks["en-US"], "### Full description") or ""
if re.search(r"-\s*\d[차단계]:", en_full):
    print("\n!! 영문 긴 설명에 키워드 나열 블록 발견")
    ok = False

print("\nRESULT:", "ALL OK" if ok else "NEEDS FIX")
sys.exit(0 if ok else 1)
