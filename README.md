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
| Intro video (16:9) | https://youtu.be/AH_vfP31Luw |
| Webtoon / blog | https://blog.naver.com/ysj0228 |
| Naver OGQ — Narin | https://ogqmarket.naver.com/artworks/sticker/detail?artworkId=6605ba34e22f0 |
| Naver OGQ — Seoa | https://naver.me/xoGkiQtY |

## Structure

```
index.html          # the hub page (single file, no build step)
img/hero.jpg        # hero artwork
img/og.jpg          # social preview (1200×630)
img/cover-*.png     # LINE Store cover art per series
```

The page is a single static `index.html` with inline CSS and JavaScript.
No framework, no build, no external requests.

## Languages

Korean · English · Japanese · Traditional Chinese (zh-Hant) · Thai — switched in the top-right toggle.
The choice is remembered in the browser; first visit follows `navigator.language`
(`ko`→KO, `ja`→JA, `th`→TH, `zh-TW/HK/Hant`→繁中, everything else→EN).

LINE Store links follow the chosen language: every product and the author page open in that
locale (`/ko`, `/en`, `/ja`, `/zh-Hant`, `/th`). Sticker titles and descriptions follow the
localized titles registered on LINE STORE for each language.

## Notes

- Character images and stickers on this page were created with **AI assistance**.
- All artwork, characters and copy © 2026 NIA CREW G1. All rights reserved.
- Please do not redistribute the images or stickers without permission.
