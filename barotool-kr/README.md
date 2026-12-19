# 바로툴 (BaroTool)

설치 없이 브라우저에서 바로 쓰는 무료 웹도구 모음 — 정적 사이트(GitHub Pages)로 운영되며 서버 비용 0원.

- 주소: https://atoz3190-collab.github.io/barotool-kr/
- 모든 변환·계산은 클라이언트 자바스크립트로만 처리합니다. 파일·사진·입력값은 서버로 전송되지 않습니다.

## 구성

| 경로 | 내용 |
| --- | --- |
| `/` | 홈 (도구 3종 + 인기 계산기) |
| `/excel/` | ① 정산서·거래내역 → 엑셀 변환기 (CSV·TXT·XLSX·PDF·표 붙여넣기 → 날짜·항목·금액·수수료·순액 → .xlsx/.csv) |
| `/used/` | ② 중고 시세·판매글 10초 완성 (로컬 사진 미리보기 + 감가율 추천가 3단계 + 판매글 3종 복사) |
| `/calc/` | ③ 계산기 허브 (16종) |
| `/calc/<슬러그>/` | 개별 계산기 페이지 (SEO 메타·OG·JSON-LD WebApplication/BreadcrumbList/FAQPage) |
| `/about/`, `/privacy/` | 소개 · 개인정보처리방침 |
| `sitemap.xml`, `robots.txt`, `404.html` | 검색엔진·오류 페이지 |
| `assets/` | 공통 CSS/JS, 설정(`config.js`), OG 이미지(`assets/og/`), 아이콘 |
| `vendor/` | SheetJS(xlsx.full.min.js), PDF.js(pdf.min.js, pdf.worker.min.js) — 오류 시 `vendor/NOTICE.md` 참고 |
| `build_calc.py`, `build_assets.py` | 계산기 16개 페이지·허브·사이트맵·OG 이미지 생성 스크립트 |

## 운영 설정 (`assets/config.js` 하나만 수정)

```js
window.BAROTOOL_CONFIG = {
  siteUrl: 'https://atoz3190-collab.github.io/barotool-kr',
  proUrl: '',          // 프로 이용권 결제 링크 (리틀리·검로드·스마트스토어 등). 비우면 '준비 중'
  sponsorUrl: '',      // 후원 링크. 비우면 후원 버튼 숨김
  adsenseClient: '',   // 예: 'ca-pub-1234567890123456'. 비우면 광고 슬롯 숨김
  adsenseSlots: {}     // 예: { 'calc-inline': '1234567890', 'calc-bottom': '1234567891', 'calc-hub': '…', 'excel-inline': '…', 'used-inline': '…' }
};
```

- **프로 이용권 연결**: `proUrl`을 넣으면 엑셀 변환기의 상단·하단 ‘프로 이용권’ 버튼이 활성 링크로 바뀝니다.
- **애드센스 삽입 슬롯**: 각 계산기 페이지에 `calc-inline`(본문 위) · `calc-bottom`(FAQ 아래), 허브에 `calc-hub`, 도구 페이지에 `excel-inline` · `used-inline` 슬롯 div가 숨김 상태로 준비되어 있습니다. `adsenseClient`와 슬롯 ID를 설정하면 자동으로 `<ins class="adsbygoogle">`가 삽입됩니다.

## 무료 한도

- 엑셀 변환기: 내 파일·붙여넣기 결과 **저장(다운로드) 하루 3건 무료**. 같은 결과에서 xlsx·csv를 각각 받아도 1건. 샘플 체험은 차감 없음. 사용 횟수는 브라우저 `localStorage`(`barotool_excel_quota_v1`)에 날짜와 함께 저장되며 서버로 전송되지 않습니다.
- 중고 시세·판매글, 계산기 16종: 무제한 무료.

## 개발 메모

- 기준값은 2026년 기준입니다. 요율·세율이 바뀌면 `assets/calc-engine.js`의 상수와 `build_calc.py`의 본문(표·FAQ)을 함께 고친 뒤 `python3 build_calc.py`로 페이지를 재생성하세요.
- `python3 build_assets.py` → OG 이미지·아이콘·매니페스트 재생성 (Noto Sans CJK KR 폰트 필요).
- 로컬 확인: 저장소 루트를 `/barotool-kr/` 경로로 서빙하면 상대 경로가 그대로 동작합니다.
- 검수 스크립트: `../barotool-kr_tests/e2e.py` (로컬 서버 또는 `--base https://atoz3190-collab.github.io/barotool-kr/`).

## 라이선스

- 자체 코드·문구·이미지: 바로툴
- SheetJS Community Edition — Apache-2.0
- PDF.js — Apache-2.0 (Mozilla Foundation)
