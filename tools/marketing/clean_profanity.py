#!/usr/bin/env python3
"""
기존 글/댓글에 들어있는 욕설을 이모지로 치환해 DB에서 정리한다.
(js/app.js 의 PROFANITY_WORDS 와 동일한 목록/동작)

사용:
  uv run python tools/marketing/clean_profanity.py            # 미리보기만
  uv run python tools/marketing/clean_profanity.py --apply    # 실제 DB 반영
"""
import json
import os
import re
import sys
import urllib.request

SB_URL = os.environ.get("SB_URL", "https://ufvqbjduffflcijtrkkn.supabase.co")
SB_KEY = os.environ.get(
    "SB_ANON_KEY",
    "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InVmdnFiamR1ZmZmbGNpanRya2tuIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODMxNjM5NDcsImV4cCI6MjA5ODczOTk0N30.Yp2R_4HWxZiDcyHD91Bd03kf6S92qhLkwnw-B6FzkNc",
)
TABLE = "public_posts"

WORDS = [
    "개새끼", "개세끼", "개색끼", "개새낀", "씹새끼", "씹새야", "씹새끼야", "뒤져버리",
    "뒤질래", "미친새끼", "미친놈", "미친년", "한남", "새끼야", "새끼", "쌍놈", "쌍년",
    "썅년", "썅", "씨발", "시발", "씨벌", "시벌", "씨팔", "시팔", "씨바", "병신",
    "느금마", "느금", "애미", "애비", "엠창", "미췬", "좆같", "ㅈ같", "좆까", "지랄",
    "지럴", "뒤져", "뒤질", "씹새", "씨부", "꺼져",
    "보지마", "보지", "창녀", "창난", "창남", "좆을", "좆아", "좆만", "좆", "ㅈㅈ", "ㅂㅈ",
    "존나", "존나게", "졸라", "개같", "개같다",
    "ㅅㅂ", "ㅂㅅ", "ㅅㄲ", "ㅈㄴ", "ㅁㅊ", "씹",
    "fuck", "shit", "bitch", "whore", "fucker",
]
EMOJIS = ["🐶", "🐱", "🐻", "🐰", "🦊", "🐼", "🐹", "🦁"]
RE = re.compile("(" + "|".join(re.escape(w) for w in sorted(WORDS, key=len, reverse=True)) + ")", re.I)


def clean(text):
    if not text:
        return text
    state = {"i": 0}

    def sub(_m):
        e = EMOJIS[state["i"] % len(EMOJIS)]
        state["i"] += 1
        return e

    return RE.sub(sub, str(text))


def has_profanity(text):
    return bool(text) and bool(RE.search(str(text)))


def req(method, path, body=None):
    url = f"{SB_URL}/rest/v1/{path}"
    data = json.dumps(body).encode("utf-8") if body is not None else None
    r = urllib.request.Request(url, data=data, method=method)
    r.add_header("apikey", SB_KEY)
    r.add_header("Authorization", f"Bearer {SB_KEY}")
    if data is not None:
        r.add_header("Content-Type", "application/json")
        r.add_header("Prefer", "return=minimal")
    with urllib.request.urlopen(r, timeout=30) as resp:
        raw = resp.read().decode("utf-8", "replace")
        return resp.status, raw


def main():
    try:
        sys.stdout.reconfigure(encoding="utf-8", errors="replace")
    except Exception:
        pass
    apply = "--apply" in sys.argv
    status, raw = req("GET", f"{TABLE}?select=id,content,comments&limit=1000")
    rows = json.loads(raw or "[]")
    print(f"불러온 글: {len(rows)}")

    changed = 0
    for row in rows:
        new_content = clean(row.get("content"))
        new_comments = None
        comments = row.get("comments") or []
        dirty = False
        out_comments = []
        for c in comments:
            c2 = dict(c)
            t = clean(c2.get("text"))
            if t != c2.get("text"):
                c2["text"] = t
                dirty = True
            out_comments.append(c2)
        if dirty:
            new_comments = out_comments
        if new_content != row.get("content") or new_comments is not None:
            changed += 1
            body = {}
            if new_content != row.get("content"):
                body["content"] = new_content
            if new_comments is not None:
                body["comments"] = new_comments
            print(f"  [{row['id']}] 수정 대상" + (" (내용)" if "content" in body else "") + (" (댓글)" if "comments" in body else ""))
            if apply:
                st, _ = req("PATCH", f"{TABLE}?id=eq.{row['id']}", body)
                print(f"    → PATCH {st}")

    print(f"\n수정 대상: {changed}건 {'(실제 반영됨)' if apply else '(미리보기 — --apply 로 반영)'}")
    if not apply and changed:
        print("실제 반영: uv run python tools/marketing/clean_profanity.py --apply")


if __name__ == "__main__":
    main()
