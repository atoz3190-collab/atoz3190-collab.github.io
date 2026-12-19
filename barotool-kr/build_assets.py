# -*- coding: utf-8 -*-
"""OG 이미지 · 아이콘 · 매니페스트 · 라이선스 등 정적 자산 생성."""
import os, json, math, textwrap
from PIL import Image, ImageDraw, ImageFont, ImageFilter

ROOT = os.path.dirname(os.path.abspath(__file__))
SITE = "https://atoz3190-collab.github.io/barotool-kr"
FONT_REG = "/usr/share/fonts/pickle-hwp/NotoSansCJKkr-Regular.ttf"
FONT_MONO = "/usr/share/fonts/pickle-hwp/NotoSansMonoCJKkr-Regular.ttf"

os.makedirs(os.path.join(ROOT, "assets", "og"), exist_ok=True)

import importlib.util
spec = importlib.util.spec_from_file_location("build_calc", os.path.join(ROOT, "build_calc.py"))
bc = importlib.util.module_from_spec(spec)
spec.loader.exec_module(bc)

def font(size, bold=False):
    return ImageFont.truetype(FONT_REG, size)

def lerp(a, b, t):
    return tuple(int(a[i] + (b[i] - a[i]) * t) for i in range(3))

W, H = 1200, 630

def base_bg(c1=(10, 20, 50), c2=(27, 58, 140)):
    img = Image.new("RGB", (W, H), c1)
    px = img.load()
    for y in range(H):
        t = y / (H - 1)
        col = lerp(c1, c2, t)
        for x in range(W):
            px[x, y] = col
    # accent glow overlays
    ov = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    d = ImageDraw.Draw(ov)
    d.ellipse((820, -180, 1380, 380), fill=(255, 122, 26, 60))
    d.ellipse((-220, 380, 420, 900), fill=(43, 91, 255, 90))
    ov = ov.filter(ImageFilter.GaussianBlur(120))
    img = Image.alpha_composite(img.convert("RGBA"), ov).convert("RGB")
    return img

def draw_bolt(d, x, y, size, fill=(255, 255, 255, 255)):
    s = size / 24.0
    pts = [(13, 2), (4.5, 13.2), (10.6, 13.2), (10.4, 22), (19.5, 10.4), (13.3, 10.4)]
    d.polygon([(x + px * s, y + py * s) for px, py in pts], fill=fill)

def brand_mark(img, x=76, y=64, size=76):
    # rounded gradient square
    box = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    bd = ImageDraw.Draw(box)
    for yy in range(size):
        t = yy / (size - 1)
        col = lerp((43, 91, 255), (255, 122, 26), t * 0.9)
        bd.line([(0, yy), (size, yy)], fill=col + (255,))
    mask = Image.new("L", (size, size), 0)
    ImageDraw.Draw(mask).rounded_rectangle((0, 0, size - 1, size - 1), radius=int(size * 0.28), fill=255)
    box.putalpha(mask)
    d2 = ImageDraw.Draw(box)
    draw_bolt(d2, size * 0.22, size * 0.2, size * 0.6)
    img.alpha_composite(box, (x, y))

def wrap(draw, text, fnt, max_w):
    words = text.split(" ")
    lines, cur = [], ""
    for w in words:
        trial = (cur + " " + w).strip()
        if draw.textlength(trial, font=fnt) <= max_w:
            cur = trial
        else:
            if cur:
                lines.append(cur)
            if draw.textlength(w, font=fnt) <= max_w:
                cur = w
            else:
                # break long token by character
                part = ""
                for ch in w:
                    if draw.textlength(part + ch, font=fnt) <= max_w:
                        part += ch
                    else:
                        lines.append(part)
                        part = ch
                cur = part
    if cur:
        lines.append(cur)
    return lines

def og_image(path, eyebrow, title, subtitle, accent=(255, 209, 102)):
    img = base_bg().convert("RGBA")
    brand_mark(img, 76, 60, 70)
    d = ImageDraw.Draw(img)
    d.text((162, 68), "바로툴", font=font(40), fill=(255, 255, 255, 255), stroke_width=1, stroke_fill=(255, 255, 255, 255))
    d.text((286, 78), "무료 도구", font=font(24), fill=(185, 199, 242, 255))

    # eyebrow pill
    if eyebrow:
        ef = font(26)
        tw = d.textlength(eyebrow, font=ef)
        d.rounded_rectangle((80, 190, 80 + tw + 44, 190 + 50), radius=25, fill=(30, 52, 112, 255), outline=(104, 132, 210, 255), width=2)
        d.text((80 + 22, 190 + 10), eyebrow, font=ef, fill=(228, 235, 252, 255))

    # title
    tsize = 78 if len(title) <= 22 else (68 if len(title) <= 30 else 58)
    tf = font(tsize)
    lines = wrap(d, title, tf, 1020)[:2]
    ty = 270 if len(lines) <= 1 else 258
    for i, ln in enumerate(lines):
        d.text((80, ty + i * int(tsize * 1.22)), ln, font=tf, fill=(255, 255, 255, 255), stroke_width=2, stroke_fill=(255, 255, 255, 255))

    # subtitle
    sf = font(33)
    slines = wrap(d, subtitle, sf, 1000)[:2]
    sy = ty + int(tsize * 1.22) * len(lines) + 22
    for i, ln in enumerate(slines):
        d.text((82, sy + i * 46), ln, font=sf, fill=accent + (255,))

    # footer
    d.line([(80, 548), (1120, 548)], fill=(255, 255, 255, 40), width=2)
    d.text((80, 566), "barotool  ·  " + SITE.replace("https://", ""), font=font(24), fill=(160, 174, 214, 255))

    # decorative translucent card on right-bottom
    d.rounded_rectangle((896, 430, 1120, 522), radius=22, fill=(25, 44, 98, 255), outline=(96, 122, 196, 255), width=2)
    d.text((922, 452), "무료 · 2026 기준", font=font(28), fill=(228, 235, 252, 255))
    img = img.convert("RGB")
    img.save(path, "PNG", optimize=True)

def main():
    # 대표 OG
    og_image(os.path.join(ROOT, "assets/og/home.png"), "무료 웹도구 모음", "바로툴 — 바로 쓰는 무료 도구", "정산서→엑셀 · 중고 시세·판매글 · 계산기 16종")
    og_image(os.path.join(ROOT, "assets/og/excel.png"), "무료 도구 ① · 문서 → 엑셀", "정산서·거래내역 → 엑셀 변환기", "CSV·PDF·표 붙여넣기 → 날짜·항목·금액·수수료·순액 자동 분리")
    og_image(os.path.join(ROOT, "assets/og/used.png"), "무료 도구 ② · 중고 판매", "중고 시세·판매글 10초 완성", "사진 + 모델명 → 추천 판매가 3단계 + 판매글 3종", accent=(255, 176, 102))
    og_image(os.path.join(ROOT, "assets/og/calc.png"), "무료 도구 ③ · 계산기 허브", "무료 계산기 16종", "연봉 실수령액 · 퇴직금 · 실업급여 · 부가세 · 중개수수료 · 양도세", accent=(154, 240, 205))
    for c in bc.CALCS:
        og_image(os.path.join(ROOT, "assets/og/calc-%s.png" % c["slug"]), "계산기 · %s" % bc.CATS[c["cat"]], c["h1"], c["card_desc"] + " · 2026년 기준", accent=(154, 240, 205))

    # 앱 아이콘 (512 → 192, 180)
    size = 512
    icon = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    grad = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    gd = ImageDraw.Draw(grad)
    for yy in range(size):
        t = yy / (size - 1)
        col = lerp((43, 91, 255), (255, 122, 26), t * 0.9)
        gd.line([(0, yy), (size, yy)], fill=col + (255,))
    mask = Image.new("L", (size, size), 0)
    ImageDraw.Draw(mask).rounded_rectangle((0, 0, size - 1, size - 1), radius=int(size * 0.24), fill=255)
    grad.putalpha(mask)
    icon.alpha_composite(grad)
    d = ImageDraw.Draw(icon)
    draw_bolt(d, size * 0.24, size * 0.2, size * 0.58)
    icon.save(os.path.join(ROOT, "assets/icon-512.png"))
    icon.resize((192, 192), Image.LANCZOS).save(os.path.join(ROOT, "assets/icon-192.png"))
    icon.resize((180, 180), Image.LANCZOS).save(os.path.join(ROOT, "assets/apple-touch-icon.png"))
    icon.resize((32, 32), Image.LANCZOS).save(os.path.join(ROOT, "assets/favicon-32.png"))
    icon.save(os.path.join(ROOT, "assets/favicon.ico"), sizes=[(16, 16), (32, 32), (48, 48)])

    # favicon.svg
    svg = '''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">
  <defs>
    <linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#2B5BFF"/>
      <stop offset="1" stop-color="#FF7A1A"/>
    </linearGradient>
  </defs>
  <rect width="64" height="64" rx="16" fill="url(#g)"/>
  <path d="M35 10 19 36h12l-1 18 17-27H35l0-17Z" fill="#fff"/>
</svg>
'''
    with open(os.path.join(ROOT, "assets/favicon.svg"), "w", encoding="utf-8") as f:
        f.write(svg)

    manifest = {
        "name": "바로툴 — 무료 웹도구 모음",
        "short_name": "바로툴",
        "description": "정산서→엑셀 변환, 중고 시세·판매글, 한국 계산기 16종 무료 웹도구",
        "lang": "ko",
        "start_url": "/barotool-kr/",
        "scope": "/barotool-kr/",
        "display": "standalone",
        "background_color": "#F3F5FB",
        "theme_color": "#2B5BFF",
        "icons": [
            {"src": "/barotool-kr/assets/icon-192.png", "sizes": "192x192", "type": "image/png"},
            {"src": "/barotool-kr/assets/icon-512.png", "sizes": "512x512", "type": "image/png"},
            {"src": "/barotool-kr/assets/favicon.svg", "sizes": "any", "type": "image/svg+xml"},
        ],
    }
    with open(os.path.join(ROOT, "assets/site.webmanifest"), "w", encoding="utf-8") as f:
        json.dump(manifest, f, ensure_ascii=False, indent=2)

if __name__ == "__main__":
    main()
    print("assets built:", len(os.listdir(os.path.join(ROOT, "assets/og"))), "og images")
