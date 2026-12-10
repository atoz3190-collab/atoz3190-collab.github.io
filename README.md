# NIA CREW G1★ — Official Hub

> **"한 가지에 국한되지 않는다." / "Never bound to just one thing." / 「ひとつに縛られない。」 / 「不受限於單一事物。」 / 「ไม่จำกัดอยู่เพียงสิ่งเดียว」**

The official link hub for **NIA CREW G1** — three sisters: **Jieun · Seoa · Narin**.

Live site: **https://atoz3190-collab.github.io/**

## Links

| Channel | Where |
| --- | --- |
| LINE stickers — full author store | https://store.line.me/stickershop/author/6849713 |
| Narin · Comic Motion 24 | https://store.line.me/stickershop/product/38438836 |
| Seoa · Chic Butterfly (multilingual V2) | https://store.line.me/stickershop/product/38186329 |
| Jieun · Arcade Action 24 | https://store.line.me/stickershop/product/38343331 |
| Seoa · Hanbok Motion 24 | https://store.line.me/stickershop/product/38296637 |
| YouTube Shorts | https://www.youtube.com/@niacrewg1 |
| Shorts — PV teaser EP.1 《낮엔 평범한 자매, 밤엔…?》 (2026-12-05, 0:20) | https://youtube.com/shorts/51XQaDw6qR8 |
| Shorts — 3 Sisters Motion Relay 72 (2026-12-04, 0:33) | https://youtube.com/shorts/sXgVsqLeWb0 |
| Intro video (16:9) | https://youtu.be/AH_vfP31Luw |
| Webtoon / blog | https://blog.naver.com/ysj0228 |
| Naver OGQ — Narin | https://ogqmarket.naver.com/artworks/sticker/detail?artworkId=6605ba34e22f0 |
| Naver OGQ — Seoa | https://naver.me/xoGkiQtY |
| Marpple Shop — official goods (62 items on sale, 2026-12-08) | https://marpple.shop/kr/niacrew |
| **Official store hub — goods · stickers · Kmong files** | **https://atoz3190-collab.github.io/store/** |
| Kmong — NIA OFFICE (first file in review) | https://kmong.com/@NIAOFFICE |
| Adobe Stock — NIA CREW (in review, link opens on approval) | https://stock.adobe.com/kr/contributor/213789627 |

## Structure

```
index.html            # the hub page (single file, no build step)
store/index.html      # 공식 스토어 허브 (마플샵 62종 · 크몽 · OGQ/LINE · 유튜브, 단일 파일)
img/store/*.webp      # 스토어 상품 이미지 (560px, 10종)
sitemap.xml           # 5 URLs (hub + tools/toon/tarot/portfolio)
robots.txt            # allow all + Yeti/Daumoa + sitemap
tools/index.html      # 생활·혜택·단속알리미 (계산기·체크리스트, 단일 파일)
toon/index.html       # 캐릭터 도감 + 웹툰 뷰어 (EP.01 · EP.02)
tarot/index.html      # 오늘의 타로·운세 (3장 뽑기 + 12장 도감, 단일 파일)
tarot/*.jpg           # 타로 카드 캐릭터 이미지 (지은·나린·서아)
portfolio/index.html  # 1-page creative portfolio (print friendly)
img/hero.jpg          # hero artwork
img/og.jpg            # social preview (1200×630)
img/cover-*.png       # LINE Store cover art per series
img/shorts/pv-ep1.webp # poster for the PV teaser short (from pv_ending_title.png, 720×1279)
img/toon/*.jpg        # web-optimized character sheets & webtoon cuts (max 900px)
img/motion/*.webp     # animated WebP previews (나린·지은·서아 무빙 스티커, 5프레임)
img/goods/*.webp      # #goods 굿즈 6종 프리뷰 (3:4, 640×800) + Adobe Stock 20컷 시트 (900×940)
media/nia_relay_72_540.mp4    # 3자매 릴레이 쇼츠, mobile web 540×960 (4.0 MB, preload=none)
media/nia_relay_72_poster.jpg # poster frame for that player
```

The page is a single static `index.html` with inline CSS and JavaScript.
No framework, no build, no external requests.

### Sub-pages

| Path | What |
| --- | --- |
| `/store/` | NIA CREW & NIA OFFICE 공식 스토어. 마플샵 TOP 5·신상 굿즈, 크몽 준비 중 파일, OGQ·LINE·유튜브 채널을 한 페이지에. |
| `/tools/` | 라이더 순수익·K-패스·연말정산·후면 단속카메라 조회 + 미니게임. 순수 HTML/CSS/JS, 상태는 localStorage. |
| `/toon/` | 캐릭터 도감(프로필·시그니처 컬러·세계관/비하인드 슬롯)과 웹툰 EP.01 《회식 투표의 함정》, EP.02 《겨울밤의 붕어빵 작전!》 탭 뷰어 |
| `/portfolio/` | 구직 제출용 1페이지 포트폴리오. 인쇄·PDF 저장용 `@media print` 포함 |
| `/tarot/` | NIA CREW 오늘의 타로·운세. 3장 중 한 장을 뽑아 오늘의 풀이를 보고, 뽑은 카드는 12장 도감에 쌓인다. 순수 HTML/CSS/JS, 상태는 localStorage. |

## Languages

Korean · English · Japanese · Traditional Chinese (zh-Hant) · Thai — switched in the top-right toggle.
The choice is remembered in the browser; first visit follows `navigator.language`
(`ko`→KO, `ja`→JA, `th`→TH, `zh-TW/HK/Hant`→繁中, everything else→EN).

LINE Store links follow the chosen language: every product and the author page open in that
locale (`/ko`, `/en`, `/ja`, `/zh-Hant`, `/th`). Sticker titles and descriptions follow the
localized titles registered on LINE STORE for each language.

## Sections (index.html)

`#top` hero · `.motion` moving stickers · `#short` PV teaser + 72-relay shorts · `#new` LINE releases ·
`#goods` goods & global channels (Marpple Shop · Adobe Stock · store hub) · `#more` other channels.

> `#goods` (2026-12-08): Marpple Shop is **open — 62 items on sale**, so its card carries an
> **On sale** badge and links to `/store/`. The Adobe Stock contributor page returns 404 until the
> 20 submitted assets are approved, so that card is not a link yet — swap it for
> `<a href="https://stock.adobe.com/kr/contributor/213789627">` once live.

## Notes

- Character images and stickers on this page were created with **AI assistance**.
- All artwork, characters and copy © 2026 NIA CREW G1. All rights reserved.
- Please do not redistribute the images or stickers without permission.
