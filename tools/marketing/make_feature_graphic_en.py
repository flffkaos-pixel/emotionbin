# -*- coding: utf-8 -*-
"""Google Play feature graphic (English) — 1024x500, ASO keyword version.

실제 3D 씬(감정 쓰레기산) 위에 영문 카피를 얹는다.
- 제목: Emotion Trash Can (브랜드)
- 보조카피: Anonymous mood journal … (검색 키워드 자연 삽입)
Play 스토어 영어 리스팅용. 원본(make_feature_graphic_v3.py)의 한글 버전과 1:1 대응.
"""
from PIL import Image, ImageDraw, ImageFilter, ImageFont

W, H, S = 1024, 500, 2
BOLD = "C:/Windows/Fonts/segoeuib.ttf"
REG = "C:/Windows/Fonts/segoeui.ttf"
GREEN = (57, 255, 20)
RED = (255, 23, 68)


def F(sz, bold=True):
    return ImageFont.truetype(BOLD if bold else REG, int(sz * S))


def letterspaced(d, xy, text, fnt, fill, sp):
    x, y = xy
    for ch in text:
        d.text((x, y), ch, font=fnt, fill=fill)
        bb = d.textbbox((x, y), ch, font=fnt)
        x += (bb[2] - bb[0]) + sp * S
    return x


def text_width(d, text, fnt):
    bb = d.textbbox((0, 0), text, font=fnt)
    return bb[2] - bb[0]


def main():
    # 원본은 사이트 스크린샷(상단에 한글로_nav바 있음) → nav바를 잘라내고 사용
    raw = Image.open("store/scene-live-v2.png").convert("RGB")
    NAV_H = int(raw.height * 0.115)
    src = raw.crop((0, NAV_H, raw.width, raw.height))

    # 캔버스(2048x1000 = 1024x500 @2x)에 꽉 차도록 확대 후, 쓰레기산이 오른쪽에 오도록 창 이동
    scale = (H * S) / src.height
    big = src.resize((int(src.width * scale), int(src.height * scale)), Image.LANCZOS)
    pile_x = int(510 * scale)          # 원본에서 쓰레기산 중심 x
    x0 = max(0, min(big.width - W * S, pile_x - int(700 * S)))
    img = big.crop((x0, 0, x0 + W * S, H * S)).convert("RGBA")

    # ---- scrim: 좌측 어두운 그라디언트 ----
    scrim = Image.new("RGBA", (W * S, H * S), (0, 0, 0, 0))
    sd = ImageDraw.Draw(scrim)
    fade_end = 700 * S
    for x in range(0, W * S, 2 * S):
        t = min(1.0, x / fade_end)
        a = int(240 * (1 - t) ** 1.35)
        if a > 0:
            sd.rectangle([x, 0, x + 2 * S, H * S], fill=(6, 8, 6, a))
    for y in range(int(H * 0.62 * S), H * S, 2 * S):
        t = (y - H * 0.62 * S) / (H * 0.38 * S)
        a = int(70 * t)
        sd.rectangle([0, y, W * S, y + 2 * S], fill=(6, 8, 6, a))
    img = Image.alpha_composite(img, scrim)

    # ---- text layer ----
    txt = Image.new("RGBA", (W * S, H * S), (0, 0, 0, 0))
    td = ImageDraw.Draw(txt)
    letterspaced(td, (58 * S, 40 * S), "EMOTION TRASH CAN", F(18), GREEN, 7)

    # 2줄 제목 + 글로우
    tf = F(78)
    lines = ["Emotion", "Trash Can"]
    base = Image.new("RGBA", (W * S, H * S), (0, 0, 0, 0))
    bd = ImageDraw.Draw(base)
    y = 70 * S
    for ln in lines:
        bd.text((54 * S, y), ln, font=tf, fill=(255, 255, 255, 255))
        y += 86 * S
    glow = base.filter(ImageFilter.GaussianBlur(22 * S))
    glow.putalpha(glow.getchannel("A").point(lambda v: int(v * 0.5)))
    txt = Image.alpha_composite(txt, Image.alpha_composite(glow, base))
    td = ImageDraw.Draw(txt)

    # 초록/빨강 밑줄
    td.rounded_rectangle([(58 * S, 246 * S), (186 * S, 254 * S)], radius=4 * S, fill=GREEN)
    td.rounded_rectangle([(196 * S, 246 * S), (248 * S, 254 * S)], radius=4 * S, fill=RED)

    # 보조 카피 (키워드 포함)
    sub = F(24, bold=False)
    td.text((58 * S, 268 * S), "Anonymous mood journal \u2014 write it, let it go", font=sub,
            fill=(228, 228, 228, 255))
    td.text((58 * S, 304 * S), "No sign-up \u00b7 Free \u00b7 Private feelings \u00b7 AI empathy replies",
            font=sub, fill=(150, 150, 150, 255))

    # 칩
    chip_f = F(17)
    x, y = 58 * S, 360 * S
    for c in ["3D Emotion Mountain", "Anonymous", "AI Empathy"]:
        cw = text_width(td, c, chip_f) + 38 * S
        td.rounded_rectangle([(x, y), (x + cw, y + 42 * S)], radius=21 * S,
                             outline=(57, 255, 20, 210), width=2 * S, fill=(57, 255, 20, 30))
        td.text((x + 19 * S, y + 9 * S), c, font=chip_f, fill=(205, 255, 190, 255))
        x += cw + 12 * S

    # 검색 키워드 보조 라인 (자연스러운 문장 형태 — keyword stuffing 아님)
    kw = F(15, bold=False)
    td.text((58 * S, 418 * S), "Mood diary \u00b7 Emotion journal \u00b7 Stress relief \u00b7 Vent anonymously",
            font=kw, fill=(120, 140, 120, 255))

    img = Image.alpha_composite(img, txt)

    # ---- 코너 브래킷 ----
    br = Image.new("RGBA", (W * S, H * S), (0, 0, 0, 0))
    bnd = ImageDraw.Draw(br)
    for (bx, by, sx, sy) in [(24, 24, 1, 1), (W - 24, 24, -1, 1),
                             (24, H - 24, 1, -1), (W - 24, H - 24, -1, -1)]:
        bx, by = bx * S, by * S
        bnd.line([(bx, by), (bx + 24 * S * sx, by)], fill=GREEN + (210,), width=3 * S)
        bnd.line([(bx, by), (bx, by + 24 * S * sy)], fill=GREEN + (210,), width=3 * S)
    img = Image.alpha_composite(img, br)

    out = img.convert("RGB").resize((W, H), Image.LANCZOS)
    out.save("store/feature-graphic-en-1024x500.png", "PNG")
    print("saved store/feature-graphic-en-1024x500.png")


if __name__ == "__main__":
    main()
