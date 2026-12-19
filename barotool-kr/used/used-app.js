/* ==========================================================================
   바로툴 · 중고 시세·판매글 10초 완성
   - 추천 판매가: 카테고리 연 감가율 + 상태·구성품·보증 보정
   - 판매글 3버전(친절형 / 직거래형 / 네고불가형) 생성 · 원클릭 복사
   - 사진은 브라우저 안에서만 미리보기 (서버 전송 없음)
   ========================================================================== */
(function () {
  'use strict';

  var CATS = {
    phone: { name: '스마트폰', decay: 0.28, floor: 0.10, tag: '중고폰' },
    tablet: { name: '태블릿', decay: 0.24, floor: 0.12, tag: '중고태블릿' },
    laptop: { name: '노트북·PC', decay: 0.22, floor: 0.12, tag: '중고노트북' },
    camera: { name: '카메라·렌즈', decay: 0.12, floor: 0.35, tag: '중고카메라' },
    console: { name: '게임기', decay: 0.15, floor: 0.30, tag: '중고게임기' },
    appliance: { name: '대형 가전', decay: 0.25, floor: 0.10, tag: '중고가전' },
    smallapp: { name: '생활 가전', decay: 0.28, floor: 0.08, tag: '중고가전' },
    audio: { name: '음향·악기', decay: 0.12, floor: 0.30, tag: '중고악기' },
    bike: { name: '자전거', decay: 0.20, floor: 0.15, tag: '중고자전거' },
    baby: { name: '유아용품', decay: 0.30, floor: 0.08, tag: '중고유아용품' },
    fashion: { name: '패션·명품', decay: 0.08, floor: 0.40, tag: '중고명품' },
    furniture: { name: '가구', decay: 0.25, floor: 0.10, tag: '중고가구' },
    etc: { name: '기타', decay: 0.22, floor: 0.10, tag: '중고거래' }
  };

  var CONDITIONS = {
    S: { label: '새것 같은', factor: 1.08, desc: '미개봉·개봉만 한 상태', tag: 'S급', mood: '새것 같아요', state: '개봉만 했거나 새것과 다름없는 상태입니다.' },
    A: { label: '사용감 거의 없음', factor: 1.00, desc: '미세 기스 정도', tag: 'A급', mood: '깨끗해요', state: '사용감이 거의 없을 정도로 깨끗하게 사용했습니다.' },
    B: { label: '사용감 있음', factor: 0.86, desc: '생활 기스·흠집 조금', tag: 'B급', mood: '생활기스 조금', state: '일상에서 생긴 잔기스가 조금 있지만 사용하는 데 전혀 문제없습니다.' },
    C: { label: '사용감 많음', factor: 0.68, desc: '눈에 띄는 흠집·마모', tag: 'C급', mood: '사용감 있어요', state: '눈에 띄는 흠집과 사용감이 있어 가격에 반영했습니다.' },
    D: { label: '고장·부품용', factor: 0.35, desc: '정상 동작 어려움', tag: '부품용', mood: '부품용', state: '정상 사용이 어려워 부품용·수리용으로 판매합니다.' }
  };

  var PARTS = {
    full: { label: '풀박스', factor: 1.03, text: '풀박스(박스와 구성품 전부)' },
    some: { label: '구성품 있음', factor: 1.00, text: '박스 없이 구성품만' },
    body: { label: '본체만', factor: 0.92, text: '본체만' }
  };

  var WARRANTY = {
    none: { label: '없음·만료', factor: 1.00, text: '' },
    yes: { label: '보증 남음', factor: 1.04, text: '보증 남음' },
    unknown: { label: '모름', factor: 1.00, text: '' }
  };

  var state = { price: null, priceChoice: 'fair', texts: {}, photos: [] };

  function $(id) { return document.getElementById(id); }
  function fmt(n) { return window.baroNum(Math.round(n)) + '원'; }

  function roundNice(v) {
    var unit = v < 100000 ? 1000 : (v < 1000000 ? 5000 : 10000);
    return Math.round(v / unit) * unit;
  }

  function ageText(months) {
    months = Math.max(0, Math.round(months));
    if (months === 0) return '최근';
    if (months < 12) return months + '개월';
    var y = Math.floor(months / 12), m = months % 12;
    return m === 0 ? y + '년' : y + '년 ' + m + '개월';
  }

  /* ------------------------------ 입력 읽기 ------------------------------ */
  function readForm() {
    var ageVal = parseFloat($('fAge').value);
    if (isNaN(ageVal) || ageVal < 0) ageVal = 0;
    var ageMonths = $('fAgeUnit').value === 'year' ? ageVal * 12 : ageVal;
    var price = parseFloat($('fPrice').value);
    if (isNaN(price) || price < 0) price = 0;
    return {
      category: $('fCategory').value,
      condition: $('fCondition').value,
      model: $('fModel').value.trim(),
      option: $('fOption').value.trim(),
      ageMonths: ageMonths,
      price: price,
      parts: $('fParts').value,
      warranty: $('fWarranty').value,
      trade: $('fTrade').value,
      region: $('fRegion').value.trim(),
      extra: $('fExtra').value.trim()
    };
  }

  /* ------------------------------ 가격 계산 ------------------------------ */
  function computePrice(v) {
    var cat = CATS[v.category];
    var years = v.ageMonths / 12;
    var residual = Math.min(1, Math.max(cat.floor, Math.pow(1 - cat.decay, years)));
    var condF = CONDITIONS[v.condition].factor;
    var partsF = PARTS[v.parts].factor;
    var warrF = WARRANTY[v.warranty].factor;
    var raw = v.price * residual * condF * partsF * warrF;
    var fair = Math.round(Math.min(raw, v.price * 0.88));
    fair = Math.max(1000, roundNice(fair));
    fair = Math.min(fair, Math.floor(v.price * 0.9) || 1000);
    var fast = Math.max(1000, roundNice(fair * 0.85));
    var flex = Math.max(fair, roundNice(Math.min(fair * 1.12, v.price * 0.95)));
    return {
      fair: fair, fast: fast, flex: flex,
      residual: residual, condF: condF, partsF: partsF, warrF: warrF,
      discount: v.price > 0 ? Math.max(0, 1 - fair / v.price) : 0
    };
  }

  /* ------------------------------ 판매글 ------------------------------ */
  function buildTags(v) {
    var cat = CATS[v.category];
    var tokens = v.model.split(/\s+/).filter(Boolean);
    var base = tokens.slice(0, 2).join('').replace(/[^\w가-힣]/g, '');
    if (!base) base = '중고';
    var tags = ['#' + base];
    if (v.option) {
      var optTok = v.option.replace(/\s+/g, '').replace(/[\/·,]/g, '_').replace(/[^\w가-힣_]/g, '');
      if (optTok) tags.push('#' + base + '_' + optTok);
    }
    tags.push('#' + cat.tag);
    tags.push('#중고거래');
    tags.push(v.trade === 'direct' ? '#직거래' : (v.trade === 'delivery' ? '#택배가능' : '#직거래가능'));
    var out = [], seen = {};
    tags.forEach(function (t) { if (!seen[t]) { seen[t] = 1; out.push(t); } });
    return out.slice(0, 6).join(' ');
  }

  function buildTexts(v, p) {
    var c = CONDITIONS[v.condition], parts = PARTS[v.parts], w = WARRANTY[v.warranty];
    var modelOpt = v.model + (v.option ? ' ' + v.option : '');
    var ageTxt = ageText(v.ageMonths);
    var tradeShort = v.trade === 'direct' ? '직거래' : (v.trade === 'delivery' ? '택배가능' : '직거래·택배');
    var tradeLong = v.trade === 'direct' ? '직거래' : (v.trade === 'delivery' ? '택배' : '직거래·택배');
    var partsShort = v.parts === 'full' ? ' 풀박스' : (v.parts === 'body' ? ' 본체만' : '');
    var warrantyShort = w.text ? ' · ' + w.text : '';
    var partsFull = parts.text + (w.text ? ' / ' + w.text : '');
    var region = v.region;
    var extra = v.extra;
    var tags = buildTags(v);

    function priceOf(which) {
      return fmt(p[which]);
    }
    var priceFair = priceOf('fair');

    var titles = {
      warm: '[' + c.tag + '] ' + modelOpt + partsShort + ' · ' + c.mood + ' (' + tradeShort + ')',
      direct: modelOpt + ' ' + c.tag + partsShort + ' ' + tradeShort,
      firm: '[네고불가] ' + modelOpt + ' ' + c.tag + partsShort + warrantyShort
    };

    var warmTrade;
    if (v.trade === 'direct') {
      warmTrade = '직거래만 가능합니다.' + (region ? ' 지역은 ' + region + '입니다.' : '') + ' 오실 때 전원과 모든 기능을 직접 확인해 보세요.';
    } else if (v.trade === 'delivery') {
      warmTrade = '택배 거래 가능합니다. 상태 확인 영상 보내드리고 안전하게 포장해서 보내드릴게요.';
    } else {
      warmTrade = '직거래와 택배 모두 가능합니다.' + (region ? ' 직거래 지역은 ' + region + '입니다.' : '') + ' 편하신 방법으로 연락 주세요.';
    }

    var directTrade;
    if (v.trade === 'direct') directTrade = '현장에서 모든 기능을 직접 확인하시고 거래하실 분만 연락 주세요.';
    else if (v.trade === 'delivery') directTrade = '상태 확인 영상 보내드리고, 입금 확인 후 발송합니다.';
    else directTrade = '직거래 시 현장에서 모든 기능 확인 후 거래, 택배 시 상태 확인 영상 보내드리고 발송합니다.';

    /* 친절형 */
    var warmBody = [
      '안녕하세요! 소중히 써온 ' + modelOpt + ' 판매합니다.',
      '',
      '· 구매 시기: ' + ageTxt + ' 전',
      '· 상태: ' + c.label + ' (' + c.desc + ')',
      '· 구성: ' + partsFull,
      '· 가격: ' + priceFair,
      '',
      c.state,
      (extra ? '\n' + extra : ''),
      '',
      warmTrade,
      '관심 있으시면 편하게 채팅 주세요. 좋은 분께 넘어갔으면 좋겠습니다 :)',
      '',
      tags
    ].filter(function (line, idx, arr) { return !(line === '' && arr[idx - 1] === ''); }).join('\n');

    /* 직거래형 */
    var directLines = [
      '■ ' + modelOpt + ' ' + c.tag + partsShort + ' 판매합니다',
      '',
      '- 모델: ' + modelOpt,
      '- 구매 시기: ' + ageTxt + ' 전',
      '- 상태: ' + c.label + ' (' + c.desc + ')',
      '- 구성품: ' + partsFull,
      '- 가격: ' + priceFair,
      '- 거래: ' + tradeLong + (region ? ' / ' + region : '')
    ];
    if (extra) directLines.push('- 참고: ' + extra);
    directLines.push('', directTrade, '연락 주시면 빠르게 답장드립니다.', '', tags);
    var directBody = directLines.join('\n');

    /* 네고불가형 */
    var firmLines = [
      '[네고불가] ' + modelOpt + ' ' + c.tag + ' 판매합니다.',
      '가격은 ' + priceFair + ', 선착순·쿨거래 우선입니다.',
      '',
      '· 상태: ' + c.label + ' (' + c.desc + ')',
      '· 구성: ' + partsFull,
      '· 구매 시기: ' + ageTxt + ' 전',
      '· 거래: ' + tradeLong + (region ? ' / ' + region : '')
    ];
    if (extra) firmLines.push('· 참고: ' + extra);
    firmLines.push('', '가격 문의와 네고 메시지는 답변드리지 않습니다.', '상태와 구성을 확인하고 결정하실 분만 채팅 주세요. 감사합니다.', '', tags);
    var firmBody = firmLines.join('\n');

    return {
      warm: { title: titles.warm, body: warmBody },
      direct: { title: titles.direct, body: directBody },
      firm: { title: titles.firm, body: firmBody }
    };
  }

  /* ------------------------------ 렌더 ------------------------------ */
  function renderPrice(v) {
    var ok = v.price > 0;
    if (!ok) {
      state.price = null;
      $('phMain').innerHTML = '—<small>원</small>';
      $('phSub').textContent = '구입가를 입력하면 추천 판매가가 계산됩니다.';
      $('pFast').textContent = '—'; $('pFair').textContent = '—'; $('pFlex').textContent = '—';
      return;
    }
    var p = computePrice(v);
    state.price = p;
    $('phMain').innerHTML = window.baroNum(p.fair) + '<small>원</small>';
    $('phSub').textContent = '구입가 ' + fmt(v.price) + ' 대비 ' + Math.round(p.discount * 100) + '% 감가 · ' + CATS[v.category].name + ' · ' + CONDITIONS[v.condition].label;
    $('pFast').textContent = fmt(p.fast);
    $('pFair').textContent = fmt(p.fair);
    $('pFlex').textContent = fmt(p.flex);
    $('bAge').textContent = ageText(v.ageMonths) + ' 전';
    $('bResidual').textContent = Math.round(p.residual * 100) + '%';
    $('bCond').textContent = '×' + p.condF.toFixed(2);
    $('bParts').textContent = '×' + p.partsF.toFixed(2);
    $('bWarr').textContent = '×' + p.warrF.toFixed(2);
    var netPct = Math.max(0, Math.min(100, Math.round((1 - p.discount) * 100)));
    $('barNet').style.width = netPct + '%';
    $('barDed').style.width = (100 - netPct) + '%';
    $('legendNet').textContent = netPct + '%';
    $('legendDed').textContent = (100 - netPct) + '%';
  }

  function highlightChoice() {
    document.querySelectorAll('#priceChoice .chip').forEach(function (ch) {
      ch.classList.toggle('active', ch.getAttribute('data-price') === state.priceChoice);
    });
  }

  function renderCopy(v) {
    var hasModel = !!v.model;
    var ids = { warm: ['titleWarm', 'bodyWarm', 'countWarm'], direct: ['titleDirect', 'bodyDirect', 'countDirect'], firm: ['titleFirm', 'bodyFirm', 'countFirm'] };
    if (!hasModel || !state.price) {
      Object.keys(ids).forEach(function (k) {
        $(ids[k][0]).textContent = '(모델명을 입력하면 판매글 제목이 완성됩니다)';
        $(ids[k][1]).textContent = '모델명·상태·구매 시기를 입력하면 이곳에 바로 붙여넣을 수 있는 판매글이 만들어집니다.';
        $(ids[k][2]).textContent = '';
      });
      state.texts = {};
      return;
    }
    var p = state.price;
    var priced = { fast: { fair: p.fast, fast: p.fast, flex: p.fast }, fair: { fair: p.fair, fast: p.fast, flex: p.flex }, flex: { fair: p.flex, fast: p.fast, flex: p.flex } }[state.priceChoice];
    var texts = buildTexts(v, priced);
    state.texts = texts;
    Object.keys(ids).forEach(function (k) {
      $(ids[k][0]).textContent = texts[k].title;
      $(ids[k][1]).textContent = texts[k].body;
      var n = texts[k].title.length;
      $(ids[k][2]).textContent = '제목 ' + n + '자' + (n > 50 ? ' · 50자 이내를 권장해요(검색 결과에서 잘 보입니다)' : ' · 제목 길이 양호');
      $(ids[k][2]).style.color = n > 50 ? 'var(--warn)' : 'var(--muted)';
    });
  }

  function renderSearch(v) {
    var q = [v.model, v.option].filter(Boolean).join(' ').trim();
    $('queryPreview').textContent = q || '(모델명 입력)';
    var enc = encodeURIComponent(q);
    var urls = {
      daangn: 'https://www.daangn.com/kr/search/?q=' + enc,
      bunjang: 'https://m.bunjang.co.kr/search/products?q=' + enc,
      joongna: 'https://web.joongna.com/search/' + enc,
      naver: 'https://search.shopping.naver.com/search/all?query=' + enc,
      danawa: 'https://search.danawa.com/dsearch.php?query=' + enc
    };
    document.querySelectorAll('#searchLinks a').forEach(function (a) {
      var key = a.getAttribute('data-market');
      if (q) {
        a.setAttribute('href', urls[key]);
        a.removeAttribute('aria-disabled');
        a.style.opacity = '';
        a.style.pointerEvents = '';
      } else {
        a.setAttribute('href', '#');
        a.setAttribute('aria-disabled', 'true');
        a.style.opacity = '.45';
        a.style.pointerEvents = 'none';
      }
    });
    $('searchNote').textContent = q
      ? '새 탭에서 열립니다. 같은 모델의 최근 거래가를 보고 적정가를 최종 결정하세요.'
      : '모델명을 입력하면 검색 링크가 활성화됩니다.';
  }

  function update() {
    var v = readForm();
    $('ageSuffix').textContent = $('fAgeUnit').value === 'year' ? '년' : '개월';
    renderPrice(v);
    renderCopy(v);
    renderSearch(v);
  }

  var timer = null;
  function scheduleUpdate() {
    clearTimeout(timer);
    timer = setTimeout(update, 120);
  }

  /* ------------------------------ 사진 (로컬 미리보기) ------------------------------ */
  function renderPhotos() {
    var grid = $('photoGrid'), add = $('photoAdd');
    grid.querySelectorAll('.photo-tile').forEach(function (n) { n.remove(); });
    state.photos.forEach(function (p, idx) {
      var tile = document.createElement('div');
      tile.className = 'photo-tile';
      var img = document.createElement('img');
      img.src = p.url;
      img.alt = '물품 사진 미리보기 ' + (idx + 1);
      var btn = document.createElement('button');
      btn.type = 'button';
      btn.setAttribute('aria-label', '사진 ' + (idx + 1) + ' 삭제');
      btn.textContent = '×';
      btn.addEventListener('click', function () {
        try { URL.revokeObjectURL(p.url); } catch (e) {}
        state.photos.splice(idx, 1);
        renderPhotos();
      });
      tile.appendChild(img);
      tile.appendChild(btn);
      grid.insertBefore(tile, add);
    });
    add.style.display = state.photos.length >= 5 ? 'none' : '';
  }

  function initPhotos() {
    var input = $('photoInput');
    input.addEventListener('change', function () {
      var files = Array.prototype.slice.call(input.files || []);
      files.forEach(function (f) {
        if (state.photos.length >= 5) return;
        if (!/^image\//.test(f.type)) return;
        state.photos.push({ url: URL.createObjectURL(f), name: f.name });
      });
      input.value = '';
      renderPhotos();
      if (files.length && state.photos.length >= 5) window.baroToast('사진은 최대 5장까지 미리 볼 수 있어요', '');
    });
  }

  /* ------------------------------ 복사 ------------------------------ */
  function initCopy() {
    document.querySelectorAll('[data-copy]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var ver = btn.getAttribute('data-copy'), part = btn.getAttribute('data-part');
        var t = state.texts && state.texts[ver];
        if (!t) { window.baroToast('먼저 모델명과 구입가를 입력해 주세요', 'err'); return; }
        var text = part === 'all' ? (t.title + '\n\n' + t.body) : (part === 'title' ? t.title : t.body);
        window.baroCopy(text).then(function (ok) {
          if (ok) window.baroToast('복사했어요! 당근마켓·번개장터에 그대로 붙여넣으세요', 'ok');
          else window.baroToast('복사가 막혔어요. 본문을 길게 눌러 직접 복사해 주세요', 'err');
        });
      });
    });
  }

  /* ------------------------------ 초기화 ------------------------------ */
  function init() {
    var form = $('usedForm');
    form.addEventListener('submit', function (e) { e.preventDefault(); update(); window.baroToast('판매가와 판매글을 새로 만들었어요', 'ok'); });
    form.addEventListener('input', scheduleUpdate);
    form.addEventListener('change', scheduleUpdate);

    document.querySelectorAll('#priceChoice .chip').forEach(function (ch) {
      ch.addEventListener('click', function () {
        state.priceChoice = ch.getAttribute('data-price');
        highlightChoice();
        update();
      });
    });
    $('searchLinks').addEventListener('click', function (e) {
      var a = e.target.closest ? e.target.closest('a') : null;
      if (a && a.getAttribute('aria-disabled') === 'true') e.preventDefault();
    });

    initPhotos();
    initCopy();
    highlightChoice();
    update();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
