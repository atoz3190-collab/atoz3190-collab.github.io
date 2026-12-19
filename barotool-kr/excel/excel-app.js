/* ==========================================================================
   바로툴 · 정산서·거래내역 → 엑셀 변환기
   모든 처리는 브라우저 안에서만 동작합니다. (서버 전송 없음)
   ========================================================================== */
(function () {
  'use strict';

  var FREE_LIMIT = 3;
  var QUOTA_KEY = 'barotool_excel_quota_v1';
  var PREVIEW_LIMIT = 200;

  var ROLE_OPTIONS = [
    ['date', '날짜'],
    ['item', '항목'],
    ['amount', '금액'],
    ['fee', '수수료·세액'],
    ['net', '순액·합계'],
    ['deposit', '입금'],
    ['withdraw', '출금'],
    ['ignore', '무시']
  ];

  /* ------------------------------ 샘플 데이터 (가상) ------------------------------ */
  var SAMPLES = {
    delivery: {
      label: '배달 정산서 샘플',
      text: [
        '정산일\t항목\t주문건수\t배달수입\t수수료\t실지급액',
        '2026-12-01\t배민배달 배달료\t14\t312,400\t-56,232\t256,168',
        '2026-12-01\t배민1 배달료\t9\t198,000\t-35,640\t162,360',
        '2026-12-02\t배민배달 배달료\t16\t355,200\t-63,936\t291,264',
        '2026-12-02\t쿠팡이츠 배달료\t11\t241,500\t-43,470\t198,030',
        '2026-12-03\t배민배달 배달료\t13\t290,800\t-52,344\t238,456',
        '2026-12-03\t광고성과보상\t0\t15,000\t0\t15,000'
      ].join('\n')
    },
    card: {
      label: '카드 매출 샘플',
      text: [
        '거래일시\t카드사\t승인금액\t수수료\t정산금액',
        '2026-12-01 11:24\t신한카드\t48,000\t-1,320\t46,680',
        '2026-12-01 12:05\tKB국민카드\t32,500\t-894\t31,606',
        '2026-12-02 18:42\t삼성카드\t76,000\t-2,090\t73,910',
        '2026-12-03 09:15\t현대카드\t21,000\t-578\t20,422',
        '2026-12-03 19:30\tBC카드\t55,000\t-1,513\t53,487'
      ].join('\n')
    },
    bank: {
      label: '은행 거래내역 샘플',
      text: [
        '거래일시\t적요\t출금\t입금\t잔액',
        '2026-12-01 09:10\t급여 입금\t\t3,200,000\t4,520,000',
        '2026-12-02 14:25\t관리비 자동이체\t186,400\t\t4,333,600',
        '2026-12-03 08:40\t통신비 자동이체\t55,000\t\t4,278,600',
        '2026-12-04 10:02\t적금 이체\t300,000\t\t3,978,600',
        '2026-12-05 12:30\t중고 거래 입금\t\t45,000\t4,023,600'
      ].join('\n')
    },
    invoice: {
      label: '거래명세서 샘플',
      text: [
        '거래일\t품목\t수량\t단가\t공급가액\t세액\t합계',
        '2026-12-03\tA4 복사용지(박스)\t5\t18,000\t90,000\t9,000\t99,000',
        '2026-12-05\t잉크젯 카트리지\t12\t22,500\t270,000\t27,000\t297,000',
        '2026-12-08\t라벨 스티커 100매\t30\t1,200\t36,000\t3,600\t39,600',
        '2026-12-12\t포장 테이프(대)\t10\t3,800\t38,000\t3,800\t41,800'
      ].join('\n')
    },
    plain: {
      label: '헤더 없는 텍스트 샘플',
      text: [
        '2026-12-01 배달앱 정산 284,500 51,210 233,290',
        '2026-12-02 배달앱 정산 312,700 56,286 256,414',
        '2026-12-03 배달앱 정산 198,300 35,694 162,606',
        '2026-12-04 배달앱 정산 267,800 48,204 219,596'
      ].join('\n')
    }
  };

  /* ------------------------------ 공통 유틸 ------------------------------ */
  function $(id) { return document.getElementById(id); }
  function pad2(n) { return (n < 10 ? '0' : '') + n; }
  function dashDate(d) { return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate()); }
  function stamp() { var d = new Date(); return '' + d.getFullYear() + pad2(d.getMonth() + 1) + pad2(d.getDate()) + '-' + pad2(d.getHours()) + pad2(d.getMinutes()); }
  function median(arr) {
    if (!arr.length) return 0;
    var a = arr.slice().sort(function (x, y) { return x - y; });
    var m = Math.floor(a.length / 2);
    return a.length % 2 ? a[m] : (a[m - 1] + a[m]) / 2;
  }

  /* ------------------------------ 금액·날짜 파싱 ------------------------------ */
  function parseAmount(v) {
    if (v === null || v === undefined) return NaN;
    if (typeof v === 'number') return v;
    var s = String(v).trim();
    if (!s) return NaN;
    var neg = false;
    if (/^\(.*\)$/.test(s)) { neg = true; s = s.slice(1, -1); }
    s = s.replace(/[₩￦원\s,]/g, '');
    if (/^[△▲\-−]/.test(s)) { neg = true; s = s.replace(/^[△▲\-−]+/, ''); }
    else if (/^\+/.test(s)) { s = s.slice(1); }
    if (!/^\d+(\.\d+)?$/.test(s)) return NaN;
    var n = parseFloat(s);
    return neg ? -n : n;
  }

  function isDateLike(v) {
    var s = String(v === null || v === undefined ? '' : v).trim();
    if (!s) return false;
    return /^(\d{4}[.\-\/]\d{1,2}[.\-\/]\d{1,2}|\d{4}년\s*\d{1,2}월\s*\d{1,2}일|\d{1,2}[.\-\/]\d{1,2}|\d{8})([ T]+\d{1,2}:\d{2}(:\d{2})?)?$/.test(s);
  }

  function normalizeDate(v) {
    var s = String(v === null || v === undefined ? '' : v).trim();
    if (!s) return '';
    var m;
    if ((m = s.match(/^(\d{4})[.\-\/](\d{1,2})[.\-\/](\d{1,2})(?:[ T]+(\d{1,2}):(\d{2}))?/))) {
      return m[1] + '-' + pad2(+m[2]) + '-' + pad2(+m[3]) + (m[4] !== undefined ? ' ' + pad2(+m[4]) + ':' + m[5] : '');
    }
    if ((m = s.match(/^(\d{4})년\s*(\d{1,2})월\s*(\d{1,2})일(?:\s*(\d{1,2}):(\d{2}))?/))) {
      return m[1] + '-' + pad2(+m[2]) + '-' + pad2(+m[3]) + (m[4] !== undefined ? ' ' + pad2(+m[4]) + ':' + m[5] : '');
    }
    if ((m = s.match(/^(\d{4})(\d{2})(\d{2})$/))) return m[1] + '-' + m[2] + '-' + m[3];
    if ((m = s.match(/^(\d{1,2})[.\-\/](\d{1,2})(?:[ T]+(\d{1,2}):(\d{2}))?$/))) {
      var y = new Date().getFullYear();
      return y + '-' + pad2(+m[1]) + '-' + pad2(+m[2]) + (m[3] !== undefined ? ' ' + pad2(+m[3]) + ':' + m[4] : '');
    }
    return s;
  }

  /* ------------------------------ 텍스트 → 표 ------------------------------ */
  function guessDelimiter(lines) {
    var sample = lines.slice(0, 8);
    var counts = { '\t': 0, ',': 0, ';': 0, '|': 0 };
    sample.forEach(function (l) {
      counts['\t'] += (l.match(/\t/g) || []).length;
      var noThousand = l.replace(/(\d),(?=\d{3}(\D|$))/g, '$1');
      counts[','] += (noThousand.match(/,/g) || []).length;
      counts[';'] += (l.match(/;/g) || []).length;
      counts['|'] += (l.match(/\|/g) || []).length;
    });
    var best = null, bestN = 0;
    Object.keys(counts).forEach(function (k) { if (counts[k] > bestN) { bestN = counts[k]; best = k; } });
    if (bestN === 0) return null;
    if (bestN < sample.length * 0.8) return null;
    return best;
  }

  function parseDSV(text, delim) {
    var rows = [], row = [], cur = '', inQ = false;
    for (var i = 0; i < text.length; i++) {
      var ch = text.charAt(i);
      if (inQ) {
        if (ch === '"') {
          if (text.charAt(i + 1) === '"') { cur += '"'; i++; } else { inQ = false; }
        } else cur += ch;
      } else {
        if (ch === '"' && cur === '') inQ = true;
        else if (ch === delim) { row.push(cur.trim()); cur = ''; }
        else if (ch === '\n') { row.push(cur.trim()); rows.push(row); row = []; cur = ''; }
        else if (ch === '\r') { /* skip */ }
        else cur += ch;
      }
    }
    if (cur !== '' || row.length) { row.push(cur.trim()); rows.push(row); }
    return rows.filter(function (r) { return r.some(function (c) { return c !== ''; }); });
  }

  function rowsFromText(text) {
    text = String(text || '').replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n');
    var lines = text.split('\n').filter(function (l) { return l.trim() !== ''; });
    if (!lines.length) return [];
    var delim = guessDelimiter(lines);
    if (delim) return parseDSV(text, delim);
    return lines.map(function (l) {
      if (l.indexOf('\t') !== -1) return l.split('\t').map(function (s) { return s.trim(); });
      var parts = l.trim().split(/\s{2,}/);
      if (parts.length >= 2) return parts.map(function (s) { return s.trim(); });
      return l.trim().split(/\s+/);
    });
  }

  /* ------------------------------ 열 역할 추측 ------------------------------ */
  var HEADER_WORD_RE = /(날짜|일자|일시|거래일|승인일|매출일|정산일|주문일|항목|내용|적요|품목|상품|가맹점|사용처|매출처|카드사|구분|금액|매출|승인|결제|수수료|세액|공제|순액|실지급|실수령|입금|출금|잔액|합계|총액|단가|수량|비고|건수|수입|description|amount|date|fee|net|total|price|item|qty)/i;

  function roleFromHeader(h) {
    var s = String(h || '').replace(/\s+/g, '').replace(/[()\[\]{}]/g, '');
    if (!s) return null;
    // 1) 무시할 열
    if (/^(번호|no\.?|no|순번|연번|수량|단가|잔액|잔고|비고|메모|주문건수|건수|건|코드|구분코드)$/i.test(s)) return 'ignore';
    if (/잔액|잔고/.test(s)) return 'ignore';
    if (/^(원본|원본행|raw)$/i.test(s)) return 'ignore';
    // 2) 수수료·세액
    if (/수수료|중개료|세액|부가세|vat|공제액|원천징수|원천세|광고비|광고료|서비스료|fee|charge/i.test(s)) return 'fee';
    // 3) 출금·입금
    if (/^(출금|출금액|인출|인출액|withdraw|withdrawal)/i.test(s)) return 'withdraw';
    if (/^(입금|입금액|deposit)/i.test(s)) return 'deposit';
    // 4) 순액·합계
    if (/(순액|순매출|순금액|순수익|실지급|실수령|실입금|실정산|받을금액|정산받을|정산금액|^정산금$|^정산액$|^합계$|^총액$|^합계금액$|net)/i.test(s)) return 'net';
    // 5) 날짜
    if (/(날짜|일자|일시|거래일|승인일|매출일|정산일|주문일|date)/i.test(s)) return 'date';
    if (/일$/.test(s)) return 'date';
    // 6) 항목 (금액보다 먼저: 매출처·카드사 등)
    if (/(항목|내용|적요|품목|상품|가맹점|사용처|매출처|카드사|결제처|업체|구분|내역|상호|description|item|memo)/i.test(s)) return 'item';
    // 7) 금액
    if (/(금액|매출|승인|결제|거래액|가액|공급가|판매가|수입|amount|price|total|합계|총액)/i.test(s)) return 'amount';
    return null;
  }

  function looksLikeHeaderRow(row) {
    var cells = row.filter(function (c) { return c !== ''; });
    if (cells.length < 2) return false;
    var dateLike = 0, pureNum = 0, keywordHits = 0;
    cells.forEach(function (c) {
      if (isDateLike(c)) dateLike++;
      if (!isNaN(parseAmount(c))) pureNum++;
      if (HEADER_WORD_RE.test(c.replace(/\s+/g, ''))) keywordHits++;
    });
    return keywordHits >= Math.max(2, Math.ceil(cells.length * 0.4)) && dateLike === 0 && pureNum <= cells.length * 0.25;
  }

  function buildTable(rawRows) {
    var rows = rawRows.map(function (r) { return r.map(function (c) { return c === null || c === undefined ? '' : String(c).trim(); }); });
    rows = rows.filter(function (r) { return r.some(function (c) { return c !== ''; }); });
    if (!rows.length) return null;
    var ncol = rows.reduce(function (m, r) { return Math.max(m, r.length); }, 0);
    rows.forEach(function (r) { while (r.length < ncol) r.push(''); });

    var headerIdx = -1;
    for (var i = 0; i < Math.min(rows.length, 6); i++) {
      if (looksLikeHeaderRow(rows[i])) { headerIdx = i; break; }
    }
    var hasHeader = headerIdx >= 0;
    var headers, dataRows;
    if (hasHeader) {
      headers = rows[headerIdx].map(function (h, idx) { return h || ('열 ' + (idx + 1)); });
      dataRows = rows.slice(headerIdx + 1);
    } else {
      headers = [];
      for (var j = 0; j < ncol; j++) headers.push('열 ' + (j + 1));
      dataRows = rows.slice();
    }
    var seen = {};
    headers = headers.map(function (h) {
      if (seen[h]) { seen[h]++; return h + ' (' + seen[h] + ')'; }
      seen[h] = 1; return h;
    });

    // 열별 값 통계
    var stats = [];
    for (var c = 0; c < ncol; c++) {
      var nonblank = 0, dateCount = 0, numCount = 0, negCount = 0, vals = [];
      dataRows.forEach(function (r) {
        var v = r[c];
        if (v === '') return;
        nonblank++;
        if (isDateLike(v)) dateCount++;
        var n = parseAmount(v);
        if (!isNaN(n)) { numCount++; vals.push(n); if (n < 0) negCount++; }
      });
      stats.push({
        nonblank: nonblank,
        dateRatio: nonblank ? dateCount / nonblank : 0,
        numRatio: nonblank ? numCount / nonblank : 0,
        negRatio: vals.length ? negCount / vals.length : 0,
        vals: vals
      });
    }

    var roles = hasHeader ? headers.map(function (h) { return roleFromHeader(h); }) : headers.map(function () { return null; });

    function hasRole(role) { return roles.indexOf(role) !== -1; }
    function firstIdx(role) { return roles.indexOf(role); }

    // 내용 기반으로 빈 역할 채우기
    var numericAuto = [];
    for (var c2 = 0; c2 < ncol; c2++) {
      if (roles[c2]) continue;
      var st = stats[c2];
      if (st.nonblank === 0) { roles[c2] = 'ignore'; continue; }
      if (st.dateRatio >= 0.5) roles[c2] = 'date';
      else if (st.numRatio >= 0.7) numericAuto.push(c2);
      else roles[c2] = 'item';
    }

    function decideSingle(colIdx, amountIdx) {
      var st = stats[colIdx];
      if (st.negRatio >= 0.5) return 'fee';
      var med = median(st.vals.map(Math.abs));
      var amtVals = amountIdx !== null && amountIdx >= 0 ? stats[amountIdx].vals.map(Math.abs) : [];
      var medA = median(amtVals);
      if (medA > 0 && med < medA * 0.5) return 'fee';
      return 'net';
    }

    var queue = numericAuto.slice();
    var hasDepositPair = hasRole('deposit') || hasRole('withdraw');
    if (!hasRole('amount') && !hasDepositPair && queue.length) {
      roles[queue.shift()] = 'amount';
    }
    if (!hasDepositPair) {
      var amtIdx = firstIdx('amount');
      if (!hasRole('fee') && !hasRole('net')) {
        if (queue.length === 1) {
          var onlyIdx = queue.shift();
          roles[onlyIdx] = decideSingle(onlyIdx, amtIdx);
        } else if (queue.length >= 2) {
          roles[queue.shift()] = 'fee';
          roles[queue.shift()] = 'net';
        }
      } else if (hasRole('fee') && !hasRole('net')) {
        if (queue.length >= 1) roles[queue.shift()] = 'net';
      } else if (hasRole('net') && !hasRole('fee')) {
        if (queue.length >= 1) {
          var qi = queue[0];
          if (stats[qi].negRatio >= 0.5) roles[queue.shift()] = 'fee';
          else roles[qi] = 'ignore';
        }
      }
    }
    // 남은 숫자 열은 무시
    queue.forEach(function (idx) { if (!roles[idx]) roles[idx] = 'ignore'; });

    return { headers: headers, dataRows: dataRows, roles: roles, hasHeader: hasHeader, stats: stats };
  }

  /* ------------------------------ 정규화 ------------------------------ */
  function normalizeRows() {
    var roles = state.roles || [], rows = state.dataRows || [];
    if (!rows.length) return [];
    var dateIdx = roles.indexOf('date');
    var itemIdxs = [], amountIdx = -1, feeIdx = -1, netIdx = -1, depIdx = -1, wdIdx = -1;
    roles.forEach(function (r, i) {
      if (r === 'item') itemIdxs.push(i);
      else if (r === 'amount' && amountIdx === -1) amountIdx = i;
      else if (r === 'fee' && feeIdx === -1) feeIdx = i;
      else if (r === 'net' && netIdx === -1) netIdx = i;
      else if (r === 'deposit' && depIdx === -1) depIdx = i;
      else if (r === 'withdraw' && wdIdx === -1) wdIdx = i;
    });

    var out = [];
    rows.forEach(function (row) {
      var joined = row.join(' \u00B7 ');
      if (!row.some(function (c) { return c !== ''; })) return;
      var date = dateIdx !== -1 ? normalizeDate(row[dateIdx]) : '';
      var item = itemIdxs.map(function (i) { return row[i]; }).filter(function (s) { return s !== ''; }).join(' ');

      var amount = NaN, fee = NaN, net = NaN;
      if (depIdx !== -1 || wdIdx !== -1) {
        var dep = depIdx !== -1 ? parseAmount(row[depIdx]) : NaN;
        var wd = wdIdx !== -1 ? parseAmount(row[wdIdx]) : NaN;
        if (!isNaN(dep) || !isNaN(wd)) amount = (isNaN(dep) ? 0 : dep) - (isNaN(wd) ? 0 : Math.abs(wd));
      } else if (amountIdx !== -1) {
        amount = parseAmount(row[amountIdx]);
      }
      if (feeIdx !== -1) {
        var f = parseAmount(row[feeIdx]);
        if (!isNaN(f)) fee = Math.abs(f);
      }
      if (netIdx !== -1) net = parseAmount(row[netIdx]);

      // 합계·총계 같은 마무리 행은 건너뜀
      var compactItem = item.replace(/\s+/g, '');
      if (!date && /^(합계|총계|소계|계|합계금액|총합계|total|grandtotal)$/i.test(compactItem)) return;
      if (!date && /^(합계|총계|소계|total)$/i.test(joined.replace(/[\s\u00B7,0-9.\-원₩]/g, ''))) return;

      if (isNaN(amount) && isNaN(net)) {
        if (item === '') return;
        amount = 0;
      }
      if (isNaN(amount)) amount = (netIdx !== -1 ? 0 : 0);
      if (isNaN(fee)) {
        fee = 0;
      }
      if (isNaN(net)) net = amount - fee;

      out.push({ date: date, item: item, amount: amount, fee: fee, net: net, raw: joined });
    });
    return out;
  }

  /* ------------------------------ 무료 횟수(로컬 저장) ------------------------------ */
  var memQuota = null;
  function getQuota() {
    var today = dashDate(new Date());
    try {
      var raw = window.localStorage.getItem(QUOTA_KEY);
      if (raw) {
        var q = JSON.parse(raw);
        if (q && q.date === today && typeof q.count === 'number') return { date: today, count: q.count };
      }
    } catch (e) {
      if (memQuota && memQuota.date === today) return memQuota;
    }
    return { date: today, count: 0 };
  }
  function saveQuota(q) {
    memQuota = q;
    try { window.localStorage.setItem(QUOTA_KEY, JSON.stringify(q)); } catch (e) { /* 저장 불가 시 메모리만 사용 */ }
  }
  function updateQuotaUI() {
    var q = getQuota();
    var used = Math.min(q.count, FREE_LIMIT);
    var left = Math.max(0, FREE_LIMIT - used);
    var dots = $('quotaDots');
    if (dots) {
      for (var i = 0; i < dots.children.length; i++) {
        dots.children[i].className = (i < used ? '' : 'off');
      }
    }
    var t = $('quotaText');
    if (t) t.textContent = '오늘 무료 저장 ' + used + '/' + FREE_LIMIT + '건 사용 · 남은 ' + left + '건' + (left === 0 ? ' (내일 0시 초기화)' : '');
  }

  /* ------------------------------ 상태 ------------------------------ */
  var state = {
    rawRows: null,
    headers: [],
    dataRows: [],
    roles: [],
    hasHeader: false,
    normalized: [],
    saved: false,
    countable: false,
    sourceLabel: '',
    wb: null,
    sheetName: ''
  };

  var els = {};

  /* ------------------------------ 렌더링 ------------------------------ */
  function showError(msg) {
    els.errorText.textContent = msg;
    els.errorBox.classList.remove('hidden');
  }
  function hideError() { els.errorBox.classList.add('hidden'); els.errorText.textContent = ''; }

  function setStatus(text, isErr) {
    els.uploadStatus.classList.remove('hidden');
    els.uploadStatus.classList.toggle('err', !!isErr);
    els.uploadStatusText.textContent = text;
  }

  function renderMapping() {
    var grid = els.mappingGrid;
    grid.innerHTML = '';
    state.headers.forEach(function (h, i) {
      var wrap = document.createElement('div');
      wrap.className = 'map-item';
      var lab = document.createElement('small');
      lab.textContent = h;
      lab.title = h;
      var sel = document.createElement('select');
      sel.setAttribute('data-col', String(i));
      sel.setAttribute('aria-label', '열 역할: ' + h);
      ROLE_OPTIONS.forEach(function (opt) {
        var o = document.createElement('option');
        o.value = opt[0];
        o.textContent = opt[1];
        if (state.roles[i] === opt[0]) o.selected = true;
        sel.appendChild(o);
      });
      sel.addEventListener('change', function () {
        state.roles[parseInt(sel.getAttribute('data-col'), 10)] = sel.value;
        render();
      });
      wrap.appendChild(lab);
      wrap.appendChild(sel);
      grid.appendChild(wrap);
    });
  }

  function render() {
    var norm = normalizeRows();
    state.normalized = norm;

    var sumAmount = 0, sumFee = 0, sumNet = 0;
    norm.forEach(function (r) { sumAmount += r.amount; sumFee += r.fee; sumNet += r.net; });

    els.sumCount.textContent = norm.length.toLocaleString('ko-KR') + '건';
    els.sumAmount.textContent = window.baroNum(sumAmount) + '원';
    els.sumFee.textContent = window.baroNum(sumFee) + '원';
    els.sumNet.textContent = window.baroNum(sumNet) + '원';

    var body = document.createDocumentFragment();
    var limit = Math.min(norm.length, PREVIEW_LIMIT);
    for (var i = 0; i < limit; i++) {
      var r = norm[i];
      var tr = document.createElement('tr');
      var cells = [
        { text: r.date || '–', cls: '' },
        { text: r.item || '–', cls: '' },
        { text: window.baroNum(r.amount), cls: 'num' },
        { text: window.baroNum(r.fee), cls: 'num' },
        { text: window.baroNum(r.net), cls: 'num', strong: true },
        { text: r.raw || '', cls: '' }
      ];
      cells.forEach(function (c, ci) {
        var td = document.createElement('td');
        td.textContent = c.text;
        if (c.cls) td.className = c.cls;
        if (c.strong) td.style.fontWeight = '800';
        if (ci === 5) { td.style.color = 'var(--muted)'; td.style.fontSize = '12.5px'; td.style.whiteSpace = 'nowrap'; td.style.maxWidth = '280px'; td.style.overflow = 'hidden'; td.style.textOverflow = 'ellipsis'; }
        if (ci >= 2 && ci <= 4 && /^-/.test(c.text)) td.style.color = '#C2410C';
        tr.appendChild(td);
      });
      body.appendChild(tr);
    }
    els.previewBody.innerHTML = '';
    els.previewBody.appendChild(body);

    els.previewCaption.textContent = norm.length > PREVIEW_LIMIT
      ? '전체 ' + norm.length.toLocaleString('ko-KR') + '행 중 상위 ' + PREVIEW_LIMIT + '행만 미리보기로 표시합니다. 다운로드 파일에는 전체 행이 들어갑니다.'
      : '전체 ' + norm.length.toLocaleString('ko-KR') + '행을 표시하고 있습니다.';

    updateDownloadState();
  }

  function updateDownloadState() {
    var q = getQuota();
    var blocked = state.countable && !state.saved && q.count >= FREE_LIMIT;
    var empty = !state.normalized.length;
    els.btnXlsx.disabled = blocked || empty;
    els.btnCsv.disabled = blocked || empty;
    if (blocked) {
      els.downloadBlockNote.textContent = '오늘 무료 저장 3건을 모두 사용했어요. 내일 0시에 다시 채워지며, 프로 이용권을 연결하면 횟수 제한 없이 바로 저장할 수 있어요.';
      els.downloadBlockNote.classList.remove('hidden');
    } else {
      els.downloadBlockNote.classList.add('hidden');
      els.downloadBlockNote.textContent = '';
    }
  }

  function showResult() {
    els.resultSection.classList.remove('hidden');
  }
  function hideResult() {
    els.resultSection.classList.add('hidden');
  }

  function applyTable(rawRows, opts) {
    opts = opts || {};
    hideError();
    var tbl = buildTable(rawRows);
    if (!tbl || !tbl.dataRows.length) {
      hideResult();
      showError('정리할 수 있는 데이터 줄을 찾지 못했습니다. 열 이름이나 숫자가 포함된 표인지 확인해 주세요.');
      return false;
    }
    state.headers = tbl.headers;
    state.dataRows = tbl.dataRows;
    state.roles = tbl.roles;
    state.hasHeader = tbl.hasHeader;
    state.saved = false;
    state.countable = !!opts.countable;
    state.sourceLabel = opts.label || '입력';
    els.sourceBadge.textContent = state.sourceLabel;
    renderMapping();
    render();
    showResult();
    return true;
  }

  /* ------------------------------ 다운로드 ------------------------------ */
  function consumeQuota() {
    if (!state.countable || state.saved) return true;
    var q = getQuota();
    if (q.count >= FREE_LIMIT) return false;
    q.count++;
    saveQuota(q);
    state.saved = true;
    updateQuotaUI();
    updateDownloadState();
    return true;
  }

  function exportRows() {
    var aoa = [['날짜', '항목', '금액', '수수료', '순액', '원본']];
    state.normalized.forEach(function (r) { aoa.push([r.date, r.item, r.amount, r.fee, r.net, r.raw]); });
    return aoa;
  }

  function downloadXlsx() {
    if (!state.normalized.length) return;
    if (!consumeQuota()) return;
    try {
      var aoa = exportRows();
      var ws = XLSX.utils.aoa_to_sheet(aoa);
      ws['!cols'] = [{ wch: 16 }, { wch: 30 }, { wch: 14 }, { wch: 12 }, { wch: 14 }, { wch: 38 }];
      for (var r = 1; r < aoa.length; r++) {
        for (var c = 2; c <= 4; c++) {
          var cell = ws[XLSX.utils.encode_cell({ r: r, c: c })];
          if (cell && typeof cell.v === 'number') cell.z = '#,##0';
        }
      }
      var wb = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(wb, ws, '정리결과');
      var sumAmount = 0, sumFee = 0, sumNet = 0;
      state.normalized.forEach(function (x) { sumAmount += x.amount; sumFee += x.fee; sumNet += x.net; });
      var summary = [
        ['바로툴 · 정산서 정리 요약'],
        ['생성 시각', new Date().toLocaleString('ko-KR')],
        ['입력', state.sourceLabel],
        ['인식한 행', state.normalized.length],
        ['금액 합계', sumAmount],
        ['수수료 합계', sumFee],
        ['순액 합계', sumNet],
        [],
        ['※ 모든 변환은 브라우저에서 처리되었습니다. 원본과 대조해 확인하세요.']
      ];
      var ws2 = XLSX.utils.aoa_to_sheet(summary);
      ws2['!cols'] = [{ wch: 16 }, { wch: 34 }];
      XLSX.utils.book_append_sheet(wb, ws2, '요약');
      XLSX.writeFile(wb, '바로툴_정리_' + stamp() + '.xlsx');
      window.baroToast('엑셀 파일(.xlsx)을 내려받았어요', 'ok');
    } catch (e) {
      showError('엑셀 파일을 만드는 중 문제가 생겼습니다: ' + (e && e.message ? e.message : e));
    }
  }

  function csvEscape(v) {
    var s = String(v === null || v === undefined ? '' : v);
    if (/[",\n\r]/.test(s)) return '"' + s.replace(/"/g, '""') + '"';
    return s;
  }

  function downloadCsv() {
    if (!state.normalized.length) return;
    if (!consumeQuota()) return;
    try {
      var lines = ['날짜,항목,금액,수수료,순액,원본'];
      state.normalized.forEach(function (r) {
        lines.push([r.date, r.item, r.amount, r.fee, r.net, r.raw].map(csvEscape).join(','));
      });
      var blob = new Blob(['\uFEFF' + lines.join('\r\n')], { type: 'text/csv;charset=utf-8' });
      var url = URL.createObjectURL(blob);
      var a = document.createElement('a');
      a.href = url;
      a.download = '바로툴_정리_' + stamp() + '.csv';
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      setTimeout(function () { URL.revokeObjectURL(url); }, 1500);
      window.baroToast('CSV 파일을 내려받았어요', 'ok');
    } catch (e) {
      showError('CSV 파일을 만드는 중 문제가 생겼습니다: ' + (e && e.message ? e.message : e));
    }
  }

  /* ------------------------------ 입력 처리: 파일 ------------------------------ */
  function resetFileMeta() {
    els.fileMeta.classList.add('hidden');
    els.sheetWrap.classList.add('hidden');
    els.fileName.textContent = '';
    els.sheetSelect.innerHTML = '';
  }

  function handleTextInput(text, label, countable) {
    if (!text || !text.trim()) {
      showError('변환할 내용이 비어 있습니다. 파일을 올리거나 표를 붙여넣어 주세요.');
      return false;
    }
    var rows = rowsFromText(text);
    var ok = applyTable(rows, { label: label, countable: countable });
    if (ok) scrollToResult();
    return ok;
  }

  function scrollToResult() {
    try { els.resultSection.scrollIntoView({ behavior: 'smooth', block: 'start' }); } catch (e) { /* 무시 */ }
  }

  function parseSheetByName(name) {
    var ws = state.wb.Sheets[name];
    if (!ws) { showError('선택한 시트를 읽을 수 없습니다.'); return; }
    var rows = XLSX.utils.sheet_to_json(ws, { header: 1, raw: false, defval: '', blankrows: false });
    var ok = applyTable(rows, { label: '엑셀 · ' + name, countable: true });
    setStatus('엑셀 파일에서 ' + rows.length + '줄을 읽었습니다.', !ok);
    if (ok) scrollToResult();
  }

  function handleExcelFile(file) {
    var reader = new FileReader();
    reader.onload = function (ev) {
      try {
        var wb = XLSX.read(new Uint8Array(ev.target.result), { type: 'array' });
        if (!wb.SheetNames.length) { showError('엑셀 파일에 시트가 없습니다.'); return; }
        state.wb = wb;
        els.sheetSelect.innerHTML = '';
        wb.SheetNames.forEach(function (n) {
          var o = document.createElement('option');
          o.value = n; o.textContent = n;
          els.sheetSelect.appendChild(o);
        });
        if (wb.SheetNames.length > 1) els.sheetWrap.classList.remove('hidden');
        else els.sheetWrap.classList.add('hidden');
        parseSheetByName(wb.SheetNames[0]);
      } catch (e) {
        showError('엑셀 파일을 읽지 못했습니다. 파일이 손상되었거나 지원하지 않는 형식일 수 있습니다.');
      }
    };
    reader.onerror = function () { showError('파일을 읽는 중 문제가 생겼습니다.'); };
    reader.readAsArrayBuffer(file);
  }

  function extractPdfRows(arrayBuffer) {
    if (!window.pdfjsLib) return Promise.reject(new Error('PDF 처리 라이브러리를 불러오지 못했습니다.'));
    window.pdfjsLib.GlobalWorkerOptions.workerSrc = '../vendor/pdf.worker.min.js';
    return window.pdfjsLib.getDocument({ data: arrayBuffer }).promise.then(function (pdf) {
      var pagePromises = [];
      for (var p = 1; p <= pdf.numPages; p++) pagePromises.push(pdf.getPage(p));
      var outRows = [];
      return Promise.all(pagePromises).then(function (pages) {
        return pages.reduce(function (chain, page) {
          return chain.then(function () {
            return page.getTextContent().then(function (tc) {
              var items = (tc.items || []).filter(function (it) { return it.str && it.str.trim() !== ''; });
              var lines = [];
              items.forEach(function (it) {
                var x = it.transform[4];
                var y = it.transform[5];
                var h = it.height || Math.abs(it.transform[3]) || 10;
                var found = null;
                for (var i = 0; i < lines.length; i++) {
                  if (Math.abs(lines[i].y - y) <= Math.max(2.5, h * 0.35)) { found = lines[i]; break; }
                }
                if (!found) { found = { y: y, items: [] }; lines.push(found); }
                found.items.push({ x: x, w: (typeof it.width === 'number' && it.width > 0) ? it.width : it.str.length * h * 0.55, h: h, str: it.str });
              });
              lines.sort(function (a, b) { return b.y - a.y; });
              lines.forEach(function (line) {
                line.items.sort(function (a, b) { return a.x - b.x; });
                var text = '';
                var prev = null;
                line.items.forEach(function (it) {
                  if (prev) {
                    var gap = it.x - (prev.x + prev.w);
                    var fs = Math.max(it.h, prev.h) || 10;
                    if (gap > fs * 1.2) text += '\t';
                    else if (gap > fs * 0.12) text += ' ';
                  }
                  text += it.str;
                  prev = it;
                });
                if (text.trim()) outRows.push(text);
              });
            });
          });
        }, Promise.resolve()).then(function () {
          return { rows: outRows, pages: pdf.numPages };
        });
      });
    });
  }

  function handlePdfFile(file) {
    setStatus('PDF에서 글자를 읽는 중입니다…', false);
    var reader = new FileReader();
    reader.onload = function (ev) {
      extractPdfRows(ev.target.result).then(function (res) {
        if (!res.rows.length) {
          hideResult();
          setStatus('PDF에서 글자를 찾지 못했습니다. 스캔 이미지 PDF는 지원하지 않습니다.', true);
          showError('이 PDF에는 추출할 수 있는 글자가 없습니다. 스캔본(이미지)이라면 원본 엑셀·CSV 파일을 이용해 주세요.');
          return;
        }
        var ok = applyTable(rowsFromText(res.rows.join('\n')), { label: 'PDF · ' + res.pages + '쪽', countable: true });
        setStatus('PDF ' + res.pages + '쪽에서 텍스트 ' + res.rows.length + '줄을 추출했습니다.', !ok);
        if (ok) scrollToResult();
      }).catch(function (e) {
        hideResult();
        setStatus('PDF를 읽지 못했습니다.', true);
        showError('PDF를 처리하지 못했습니다: ' + (e && e.message ? e.message : '파일이 암호로 잠겨 있거나 손상되었을 수 있습니다.'));
      });
    };
    reader.onerror = function () { showError('PDF 파일을 읽는 중 문제가 생겼습니다.'); };
    reader.readAsArrayBuffer(file);
  }

  function handleFile(file) {
    if (!file) return;
    hideError();
    hideResult();
    state.wb = null;
    resetFileMeta();
    els.fileMeta.classList.remove('hidden');
    els.fileName.textContent = file.name;
    var ext = (file.name.split('.').pop() || '').toLowerCase();
    var kind = (ext === 'pdf') ? 'PDF' : (ext === 'xlsx' || ext === 'xls') ? '엑셀' : (ext === 'csv') ? 'CSV' : (ext === 'tsv') ? 'TSV' : '텍스트';
    els.fileBadge.textContent = kind;
    els.uploadStatus.classList.add('hidden');

    if (ext === 'pdf') { handlePdfFile(file); }
    else if (ext === 'xlsx' || ext === 'xls') { handleExcelFile(file); }
    else if (ext === 'csv' || ext === 'tsv' || ext === 'txt' || ext === 'text') {
      var reader = new FileReader();
      reader.onload = function (ev) {
        var text = String(ev.target.result || '');
        var ok = handleTextInput(text, kind + ' · ' + file.name, true);
        if (ok) setStatus(kind + ' 파일에서 ' + state.dataRows.length + '줄을 읽었습니다.', false);
      };
      reader.onerror = function () { showError('파일을 읽는 중 문제가 생겼습니다.'); };
      reader.readAsText(file, 'utf-8');
    } else {
      // 알 수 없는 확장자도 텍스트로 시도
      var r2 = new FileReader();
      r2.onload = function (ev) { handleTextInput(String(ev.target.result || ''), file.name, true); };
      r2.onerror = function () { showError('지원하지 않는 파일 형식입니다. CSV·TXT·XLSX·PDF 파일을 올려 주세요.'); };
      r2.readAsText(file, 'utf-8');
    }
  }

  /* ------------------------------ 초기화 ------------------------------ */
  function resetAll() {
    state.rawRows = null; state.headers = []; state.dataRows = []; state.roles = []; state.normalized = [];
    state.saved = false; state.countable = false; state.wb = null; state.sourceLabel = '';
    hideResult(); hideError(); resetFileMeta();
    els.uploadStatus.classList.add('hidden');
    if (els.fileInput) els.fileInput.value = '';
    if (els.pasteArea) els.pasteArea.value = '';
  }

  /* ------------------------------ 초기 바인딩 ------------------------------ */
  function init() {
    els = {
      quotaBar: $('quotaBar'), quotaDots: $('quotaDots'), quotaText: $('quotaText'),
      tabs: Array.prototype.slice.call(document.querySelectorAll('.tab')),
      panels: Array.prototype.slice.call(document.querySelectorAll('.tab-panel')),
      dropzone: $('dropzone'), fileInput: $('fileInput'), fileMeta: $('fileMeta'), fileBadge: $('fileBadge'), fileName: $('fileName'),
      sheetWrap: $('sheetWrap'), sheetSelect: $('sheetSelect'), uploadStatus: $('uploadStatus'), uploadStatusText: $('uploadStatusText'),
      pasteArea: $('pasteArea'), btnPasteConvert: $('btnPasteConvert'), btnPasteClear: $('btnPasteClear'),
      errorBox: $('errorBox'), errorText: $('errorText'),
      resultSection: $('resultSection'), sourceBadge: $('sourceBadge'),
      sumCount: $('sumCount'), sumAmount: $('sumAmount'), sumFee: $('sumFee'), sumNet: $('sumNet'),
      mappingGrid: $('mappingGrid'), mappingDetails: $('mappingDetails'),
      previewBody: $('previewBody'), previewCaption: $('previewCaption'),
      btnXlsx: $('btnXlsx'), btnCsv: $('btnCsv'), btnReset: $('btnReset'), downloadBlockNote: $('downloadBlockNote')
    };

    updateQuotaUI();

    /* 탭 전환 */
    els.tabs.forEach(function (tab) {
      tab.addEventListener('click', function () {
        var key = tab.getAttribute('data-tab');
        els.tabs.forEach(function (t) { var on = t === tab; t.classList.toggle('active', on); t.setAttribute('aria-selected', on ? 'true' : 'false'); });
        els.panels.forEach(function (p) { p.classList.toggle('hidden', p.getAttribute('data-panel') !== key); });
      });
    });

    /* 파일 선택·드래그앤드롭 */
    els.fileInput.addEventListener('change', function () {
      if (els.fileInput.files && els.fileInput.files[0]) handleFile(els.fileInput.files[0]);
    });
    ['dragenter', 'dragover'].forEach(function (ev) {
      els.dropzone.addEventListener(ev, function (e) { e.preventDefault(); e.stopPropagation(); els.dropzone.classList.add('drag'); });
    });
    ['dragleave', 'drop'].forEach(function (ev) {
      els.dropzone.addEventListener(ev, function (e) { e.preventDefault(); e.stopPropagation(); els.dropzone.classList.remove('drag'); });
    });
    els.dropzone.addEventListener('drop', function (e) {
      var f = e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0];
      if (f) handleFile(f);
    });

    /* 시트 선택 */
    els.sheetSelect.addEventListener('change', function () {
      if (state.wb) parseSheetByName(els.sheetSelect.value);
    });

    /* 표 붙여넣기 */
    els.btnPasteConvert.addEventListener('click', function () {
      handleTextInput(els.pasteArea.value, '표 붙여넣기', true);
    });
    els.btnPasteClear.addEventListener('click', function () {
      els.pasteArea.value = '';
      els.pasteArea.focus();
    });

    /* 샘플 */
    document.querySelectorAll('.sample-btn').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var key = btn.getAttribute('data-sample');
        var s = SAMPLES[key];
        if (!s) return;
        hideError(); resetFileMeta();
        var ok = applyTable(rowsFromText(s.text), { label: s.label + ' (가상 데이터)', countable: false });
        if (ok) scrollToResult();
      });
    });

    /* 다운로드 */
    els.btnXlsx.addEventListener('click', downloadXlsx);
    els.btnCsv.addEventListener('click', downloadCsv);
    els.btnReset.addEventListener('click', resetAll);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
