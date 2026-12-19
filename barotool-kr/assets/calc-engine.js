/* ==========================================================================
   바로툴 계산기 엔진 — 16종 계산 로직 (2026년 기준)
   각 페이지의 [data-calc="슬러그"] 안의 form 값을 읽어 .calc-result 에 렌더
   ========================================================================== */
(function () {
  'use strict';

  /* ------------------------------ 공통 helpers ------------------------------ */
  function nf(n) { return Math.round(n).toLocaleString('ko-KR'); }
  function won(n) { return nf(n) + '원'; }
  function numStr(n) { return Math.round(n).toLocaleString('ko-KR'); }
  function pctStr(x, d) { return (x * 100).toFixed(d === undefined ? 1 : d) + '%'; }
  function pad2(n) { return (n < 10 ? '0' : '') + n; }
  function parseYMD(s) {
    if (!s) return null;
    var m = String(s).match(/^(\d{4})-(\d{2})-(\d{2})$/);
    if (!m) return null;
    return Date.UTC(+m[1], +m[2] - 1, +m[3]);
  }
  function fmtDateUTC(ms) { var d = new Date(ms); return d.getUTCFullYear() + '-' + pad2(d.getUTCMonth() + 1) + '-' + pad2(d.getUTCDate()); }
  function median(arr) {
    if (!arr.length) return 0;
    var a = arr.slice().sort(function (x, y) { return x - y; });
    var m = Math.floor(a.length / 2);
    return a.length % 2 ? a[m] : (a[m - 1] + a[m]) / 2;
  }

  /* 2026년 소득세 기본세율 (소득세법 제55조) */
  var BRACKETS = [
    { max: 14000000, rate: 0.06, cum: 0 },
    { max: 50000000, rate: 0.15, cum: 1260000 },
    { max: 88000000, rate: 0.24, cum: 5760000 },
    { max: 150000000, rate: 0.35, cum: 15440000 },
    { max: 300000000, rate: 0.38, cum: 19940000 },
    { max: 500000000, rate: 0.40, cum: 25940000 },
    { max: 1000000000, rate: 0.42, cum: 35940000 },
    { max: Infinity, rate: 0.45, cum: 65940000 }
  ];
  function bracketOf(taxBase) {
    for (var i = 0; i < BRACKETS.length; i++) if (taxBase <= BRACKETS[i].max) return BRACKETS[i];
    return BRACKETS[BRACKETS.length - 1];
  }
  function progressive(taxBase) {
    taxBase = Math.max(0, taxBase);
    var b = bracketOf(taxBase);
    return { tax: Math.max(0, taxBase * b.rate - b.cum), rate: b.rate };
  }

  /* 2026년 기준값 */
  var MIN_WAGE_2026 = 10320;
  var PENSION_RATE = 0.0475;          // 근로자 4.75% (총 9.5%)
  var PENSION_BASE_LOW = 410000;      // 기준소득월액 하한 (2026.7~2027.6)
  var PENSION_BASE_HIGH = 6590000;    // 기준소득월액 상한 (2026.7~2027.6)
  var HEALTH_RATE = 0.0719;           // 총 7.19% → 근로자 3.595%
  var LTC_RATIO = 0.9448 / 7.19;      // 건강보험료 대비 장기요양 13.14%
  var EI_RATE = 0.009;                // 근로자 고용보험 0.9%
  var UI_UPPER = 68100;               // 2026 실업급여 1일 상한 (8시간)
  var UI_LOWER_BASE = 66048;          // 2026 실업급여 1일 하한 (8시간, 최저임금 10,320×80%×8)

  /* ==========================================================================
     계산기 정의
     ========================================================================== */
  var CALCS = {};

  /* 1. 연봉 실수령액 (2026) */
  CALCS.salary = {
    run: function (g) {
      var salary = Math.max(0, g.num('salary'));
      var nontaxM = Math.max(0, g.num('nontax'));
      var family = Math.max(1, Math.floor(g.num('family')) || 1);
      if (salary <= 0) return { main: { label: '월 실수령액 (추정)', value: '0', unit: '원' }, note: '연봉을 입력해 주세요.' };

      var gross = Math.max(0, salary - nontaxM * 12); // 총급여(비과세 제외)
      var monthly = gross / 12;

      // 4대보험 (근로자 부담, 원 단위 절사 → 10원 단위)
      var pensionBase = Math.min(Math.max(Math.floor(monthly / 10) * 10, PENSION_BASE_LOW), PENSION_BASE_HIGH);
      var pensionM = Math.floor(pensionBase * PENSION_RATE / 10) * 10;
      var healthM = Math.floor(monthly * HEALTH_RATE * 0.5 / 10) * 10;
      var ltcM = Math.floor(healthM * LTC_RATIO / 10) * 10;
      var eiM = Math.floor(monthly * EI_RATE / 10) * 10;
      var insM = pensionM + healthM + ltcM + eiM;

      var pensionY = pensionM * 12, healthY = healthM * 12, ltcY = ltcM * 12, eiY = eiM * 12;
      var publicDed = pensionY + healthY + ltcY; // 국민연금·건강보험(장기요양) 소득공제

      // 근로소득공제 (소득세법 제47조)
      var eid;
      if (gross <= 5000000) eid = gross * 0.7;
      else if (gross <= 15000000) eid = 3500000 + (gross - 5000000) * 0.4;
      else if (gross <= 45000000) eid = 7500000 + (gross - 15000000) * 0.15;
      else if (gross <= 100000000) eid = 12000000 + (gross - 45000000) * 0.05;
      else eid = 14750000 + (gross - 100000000) * 0.02;
      eid = Math.min(eid, 20000000, gross);

      var basic = 1500000 * family;
      var taxBase = Math.max(0, gross - eid - basic - publicDed);
      var pr = progressive(taxBase);
      var calcTax = Math.floor(pr.tax);

      // 근로소득세액공제 (소득세법 제59조)
      var wcRaw = calcTax <= 1300000 ? calcTax * 0.55 : 715000 + (calcTax - 1300000) * 0.30;
      var wcLimit;
      if (gross <= 33000000) wcLimit = 740000;
      else if (gross <= 70000000) wcLimit = Math.max(660000, 740000 - (gross - 33000000) * 0.008);
      else if (gross <= 120000000) wcLimit = Math.max(500000, 660000 - (gross - 70000000) * 0.5);
      else wcLimit = Math.max(200000, 500000 - (gross - 120000000) * 0.5);
      var wc = Math.min(Math.floor(wcRaw), wcLimit, calcTax);
      var incomeTax = Math.max(0, calcTax - wc);
      var localTax = Math.floor(incomeTax * 0.1 / 10) * 10;
      var totalTax = incomeTax + localTax;

      var annualNet = salary - insM * 12 - totalTax;
      var monthlyNet = Math.floor(annualNet / 12);
      var monthlyTax = Math.round(totalTax / 12);
      var monthlyGross = salary / 12;
      var netPct = monthlyGross > 0 ? Math.max(0, Math.min(100, monthlyNet / monthlyGross * 100)) : 0;

      return {
        main: { label: '월 실수령액 (추정)', value: numStr(monthlyNet), unit: '원', sub: '연 실수령 ' + won(annualNet) + ' · 월 공제 ' + won(monthlyGross - monthlyNet) + ' · 실효 공제율 ' + pctStr(1 - monthlyNet / monthlyGross) },
        tag: { text: '2026년 4대보험 요율 기준', kind: 'ok' },
        bar: { net: Math.round(netPct), netLabel: '실수령', dedLabel: '공제' },
        rows: [
          { k: '국민연금 (월 4.75%)', v: won(pensionM) + ' −', minus: true },
          { k: '건강보험 (월 3.595%)', v: won(healthM) + ' −', minus: true },
          { k: '장기요양 (건강보험료×13.14%)', v: won(ltcM) + ' −', minus: true },
          { k: '고용보험 (월 0.9%)', v: won(eiM) + ' −', minus: true },
          { k: '소득세 (월·추정)', v: won(monthlyTax) + ' −', minus: true },
          { k: '월 공제 합계', v: won(insM + monthlyTax), em: true },
          { k: '연봉 (세전)', v: won(salary) },
          { k: '총급여 (비과세 제외)', v: won(gross) },
          { k: '근로소득공제', v: won(eid) },
          { k: '인적공제 (본인 포함 ' + family + '명)', v: won(basic) },
          { k: '공적보험료 소득공제', v: won(publicDed) },
          { k: '과세표준', v: won(taxBase) },
          { k: '산출세액 (' + pctStr(pr.rate, 0) + ' 구간)', v: won(calcTax) },
          { k: '근로소득세액공제', v: won(wc) + ' −', minus: true },
          { k: '결정세액 (국세)', v: won(incomeTax) },
          { k: '지방소득세 (10%)', v: won(localTax) },
          { k: '연 실수령액', v: won(annualNet), em: true }
        ],
        note: '2026년 요율(국민연금 4.75%, 건강보험 7.19%, 장기요양 13.14%, 고용보험 0.9%)과 소득세 기본세율·근로소득공제·근로소득세액공제를 반영한 추정치입니다. 국민연금 기준소득월액은 2026.7~2027.6 상·하한(41만~659만원)을 적용했고, 부양가족 수는 본인을 포함합니다. 상여·성과급·식대 외 비과세·각종 세액공제(자녀·연금저축·월세 등)는 반영하지 않아 실제 급여명세서·연말정산과 차이가 날 수 있습니다.'
      };
    }
  };

  /* 2. 시급 → 월급·연봉 */
  CALCS.hourly = {
    run: function (g) {
      var wage = Math.max(0, g.num('wage'));
      var hours = Math.min(168, Math.max(0, g.num('hours')));
      var holidayH = hours >= 15 ? (hours >= 40 ? 8 : hours / 40 * 8) : 0;
      var weeklyTotal = hours + holidayH;
      var monthHours = Math.ceil(weeklyTotal * 365 / 12 / 7);
      var holidayPay = wage * holidayH;
      var weeklyPay = wage * weeklyTotal;
      var monthly = wage * monthHours;
      var annual = monthly * 12;
      var realWage = hours > 0 ? wage * weeklyTotal / hours : wage;
      var tags = [];
      if (hours > 0 && hours < 15) tags.push({ text: '주 15시간 미만 — 주휴수당 없음', kind: 'warn' });
      else if (wage > 0 && wage < MIN_WAGE_2026) tags.push({ text: '2026년 최저임금(10,320원) 미달', kind: 'warn' });
      else if (wage >= MIN_WAGE_2026) tags.push({ text: '2026년 최저임금(10,320원) 이상', kind: 'ok' });
      return {
        main: { label: '월급 (세전 · 주휴수당 포함)', value: numStr(monthly), unit: '원', sub: '연봉 ' + won(annual) + ' · 월 환산 ' + monthHours + '시간 (' + hours + '시간 + 주휴 ' + (Math.round(holidayH * 100) / 100) + '시간)' },
        tag: tags[0] || null,
        rows: [
          { k: '시급', v: won(wage) },
          { k: '주 소정근로시간', v: hours + '시간' },
          { k: '주휴 인정 시간', v: (Math.round(holidayH * 100) / 100) + '시간' },
          { k: '주휴수당 (주)', v: won(holidayPay) },
          { k: '주급 (주휴 포함)', v: won(weeklyPay) },
          { k: '월 환산 시간', v: monthHours + '시간', em: true },
          { k: '월급 (세전)', v: won(monthly), em: true },
          { k: '연봉 (세전)', v: won(annual) },
          { k: '주휴 포함 실질 시급', v: won(realWage) }
        ],
        note: '월 환산 시간은 (주 소정근로시간 + 주휴시간) × 4.345주를 올림한 값으로, 주 40시간·주휴 8시간이면 209시간입니다(2026년 최저임금 월 환산액 2,156,880원 = 10,320원 × 209시간). 주 15시간 이상이면 주휴수당이 발생하며, 주 40시간을 초과하는 시간은 주휴시간(8시간)에 포함되지 않습니다. 세전 금액입니다.'
      };
    }
  };

  /* 3. 주휴수당 */
  CALCS['weekly-allowance'] = {
    run: function (g) {
      var wage = Math.max(0, g.num('wage'));
      var hours = Math.min(168, Math.max(0, g.num('hours')));
      var holidayH = hours >= 15 ? (hours >= 40 ? 8 : hours / 40 * 8) : 0;
      var weekly = wage * holidayH;
      var weeklyPay = wage * (hours + holidayH);
      var monthly = weeklyPay * 365 / 12 / 7;
      var realWage = hours > 0 ? wage * (hours + holidayH) / hours : wage;
      var tag = hours < 15
        ? { text: '주 15시간 미만 — 주휴수당 없음', kind: 'warn' }
        : { text: '주휴수당 지급 대상 (주 15시간 이상)', kind: 'ok' };
      return {
        main: { label: '주휴수당 (1주)', value: numStr(weekly), unit: '원', sub: '월 환산 약 ' + won(monthly) + ' · 주휴시간 ' + (Math.round(holidayH * 100) / 100) + '시간 × 시급 ' + won(wage) },
        tag: tag,
        rows: [
          { k: '시급', v: won(wage) },
          { k: '주 소정근로시간', v: hours + '시간' },
          { k: '주휴 인정 시간', v: (Math.round(holidayH * 100) / 100) + '시간' },
          { k: '주휴수당 (1주)', v: won(weekly), em: true },
          { k: '주급 (근로 + 주휴)', v: won(weeklyPay) },
          { k: '월 예상 (4.345주)', v: won(monthly) },
          { k: '주휴 포함 실질 시급', v: won(realWage) }
        ],
        note: '주휴수당 = 시급 × 주휴시간. 주휴시간은 주 15시간 이상·40시간 미만이면 (주 근로시간 ÷ 40) × 8시간, 주 40시간 이상이면 8시간입니다. 1주 소정근로일을 모두 개근해야 지급되며, 주 15시간 미만은 대상이 아닙니다. 세전 금액입니다.'
      };
    }
  };

  /* 4. 퇴직금 */
  CALCS.severance = {
    run: function (g) {
      var wage3m = Math.max(0, g.num('wage3m'));
      var days3m = Math.max(28, Math.round(g.num('days3m')) || 92);
      var start = parseYMD(g.val('startDate'));
      var end = parseYMD(g.val('endDate'));
      var base = { main: { label: '예상 퇴직금 (세전)', value: '—', unit: '원' }, note: '입사일·퇴사일을 올바르게 입력해 주세요.' };
      if (start === null || end === null || end <= start || wage3m <= 0) return base;
      var days = Math.round((end - start) / 86400000) + 1;
      var years = days / 365;
      var avgDaily = wage3m / days3m;
      var severance = avgDaily * 30 * (days / 365);
      var eligible = days >= 365;
      return {
        main: { label: '예상 퇴직금 (세전)', value: numStr(Math.floor(severance)), unit: '원', sub: '1일 평균임금 ' + won(Math.floor(avgDaily)) + ' × 30일 × ' + (Math.round(years * 100) / 100) + '년' },
        tag: eligible ? { text: '퇴직금 지급 대상 (재직 1년 이상)', kind: 'ok' } : { text: '재직 1년 미만 — 퇴직금 지급 대상 아님', kind: 'warn' },
        rows: [
          { k: '입사일', v: fmtDateUTC(start) },
          { k: '퇴사일 (마지막 근무일)', v: fmtDateUTC(end) },
          { k: '재직일수', v: days.toLocaleString('ko-KR') + '일' },
          { k: '근속연수', v: (Math.round(years * 100) / 100) + '년' },
          { k: '최근 3개월 임금 총액', v: won(wage3m) },
          { k: '평균임금 산정일수', v: days3m + '일' },
          { k: '1일 평균임금', v: won(avgDaily) },
          { k: '예상 퇴직금 (세전)', v: won(Math.floor(severance)), em: true }
        ],
        note: '퇴직금 = 1일 평균임금 × 30일 × (재직일수 ÷ 365). 평균임금은 퇴직 전 3개월간 받은 임금 총액(기본급·수당·연차수당, 연간 상여금은 3/12 반영)을 그 기간의 총일수로 나눈 금액입니다. 주 15시간 미만 근로자와 1년 미만 재직자는 퇴직금 대상이 아닙니다. 세전 금액이며 퇴직소득세는 별도로 원천징수됩니다.'
      };
    }
  };

  /* 5. 실업급여(구직급여) */
  CALCS.unemployment = {
    run: function (g) {
      var salary = Math.max(0, g.num('salary'));
      var age = Math.max(0, g.num('age'));
      var years = Math.max(0, g.num('years'));
      var h = Math.min(8, Math.max(1, g.num('dailyHours') || 8));
      var avgDaily = salary * 3 / 92;
      var raw = avgDaily * 0.6;
      var upper = UI_UPPER * h / 8;
      var lower = UI_LOWER_BASE * h / 8;
      var daily = Math.floor(Math.min(upper, Math.max(lower, raw)));
      var applied = raw > upper ? '상한액' : (raw < lower ? '하한액' : '평균임금의 60%');
      var senior = age >= 50;
      var days;
      if (years < 1) days = 120;
      else if (years < 3) days = senior ? 180 : 150;
      else if (years < 5) days = senior ? 210 : 180;
      else if (years < 10) days = senior ? 240 : 210;
      else days = senior ? 270 : 240;
      var total = daily * days;
      return {
        main: { label: '총 예상 수급액 (세전)', value: numStr(total), unit: '원', sub: '1일 ' + won(daily) + ' × ' + days + '일 (' + applied + ' 적용)' },
        tag: { text: '2026년 1월 1일 이후 이직자 기준', kind: 'ok' },
        rows: [
          { k: '퇴직 전 3개월 월평균 급여', v: won(salary) },
          { k: '1일 평균임금 (월급×3÷92)', v: won(avgDaily) },
          { k: '평균임금의 60%', v: won(raw) },
          { k: '1일 상한액 (' + h + '시간 기준)', v: won(upper) },
          { k: '1일 하한액 (' + h + '시간 기준)', v: won(lower) },
          { k: '적용 기준', v: applied, em: true },
          { k: '1일 구직급여액', v: won(daily), em: true },
          { k: '나이', v: age + '세 (' + (senior ? '50세 이상' : '50세 미만') + ')' },
          { k: '고용보험 가입기간', v: years + '년' },
          { k: '소정급여일수', v: days + '일' },
          { k: '총 예상 수급액 (세전)', v: won(total), em: true }
        ],
        note: '1일 구직급여액 = 평균임금의 60%를 2026년 상한액(8시간 기준 68,100원)·하한액(8시간 기준 66,048원) 범위로 조정한 금액입니다. 평균임금은 월급×3÷92일로 근사했습니다(실제는 퇴직 전 3개월 임금총액 ÷ 그 기간 총일수). 소정급여일수는 이직 당시 나이와 고용보험 가입기간으로 정해지며(50세 이상·장애인은 30일 추가), 대기기간 7일은 지급되지 않습니다. 수급 자격(비자발적 퇴직·피보험 단위기간 180일 이상)은 고용센터에서 별도로 확인됩니다.'
      };
    }
  };

  /* 6. 연차수당 */
  CALCS['annual-leave'] = {
    run: function (g) {
      var monthly = Math.max(0, g.num('monthly'));
      var unused = Math.max(0, g.num('unused'));
      var dailyHours = Math.min(12, Math.max(1, g.num('dailyHours') || 8));
      var hourly = monthly / 209;
      var dailyPay = hourly * dailyHours;
      var pay = dailyPay * unused;
      return {
        main: { label: '연차수당 (세전)', value: numStr(Math.floor(pay)), unit: '원', sub: '1일 통상임금 ' + won(Math.floor(dailyPay)) + ' × 미사용 ' + unused + '일' },
        rows: [
          { k: '월 통상임금 (월급)', v: won(monthly) },
          { k: '월 환산 시간 (주 40시간 기준)', v: '209시간' },
          { k: '시간당 통상임금', v: won(hourly) },
          { k: '1일 소정근로시간', v: dailyHours + '시간' },
          { k: '1일 통상임금', v: won(dailyPay), em: true },
          { k: '미사용 연차일수', v: unused + '일' },
          { k: '연차수당 (세전)', v: won(Math.floor(pay)), em: true }
        ],
        note: '연차수당 = 1일 통상임금 × 미사용 연차일수. 월급제·주 40시간 근무 기준으로 월 통상임금 ÷ 209시간 × 1일 소정근로시간으로 계산했습니다. 통상임금에 포함되는 수당 범위는 회사 규정·판례에 따라 다를 수 있습니다. 퇴직 시 미사용 연차수당은 퇴직금과 별도로 지급해야 하며, 5인 미만 사업장은 연차유급휴가 규정 적용이 다릅니다. 세전 금액입니다.'
      };
    }
  };

  /* 7. 3.3% 프리랜서 실수령·실질 시급 */
  CALCS['freelance-33'] = {
    run: function (g) {
      var amount = Math.max(0, g.num('amount'));
      var hours = Math.max(0, g.num('hours'));
      var cost = Math.max(0, g.num('cost'));
      var incomeTax = Math.floor(amount * 0.03);
      var localTax = Math.floor(amount * 0.003);
      var withheld = incomeTax + localTax;
      var received = amount - withheld;
      var net = received - cost;
      var effHourly = hours > 0 ? net / hours : 0;
      var nominalHourly = hours > 0 ? amount / hours : 0;
      return {
        main: { label: '실질 시급 (비용 반영)', value: hours > 0 ? numStr(effHourly) : '—', unit: '원', sub: '세전 수입 ' + won(amount) + ' · 원천징수 ' + won(withheld) + ' · 비용 ' + won(cost) + ' · ' + hours + '시간 기준' },
        tag: { text: '3.3% = 소득세 3% + 지방소득세 0.3%', kind: 'ok' },
        rows: [
          { k: '세전 계약금·수입', v: won(amount) },
          { k: '소득세 (3%)', v: won(incomeTax) + ' −', minus: true },
          { k: '지방소득세 (0.3%)', v: won(localTax) + ' −', minus: true },
          { k: '원천징수 합계 (3.3%)', v: won(withheld) + ' −', minus: true },
          { k: '입금액 (실수령)', v: won(received), em: true },
          { k: '직접 비용 (유류비·장비 등)', v: won(cost) + ' −', minus: true },
          { k: '비용 반영 순수익', v: won(net), em: true },
          { k: '명목 시급 (세전)', v: hours > 0 ? won(nominalHourly) : '—' },
          { k: '실질 시급 (비용 반영)', v: hours > 0 ? won(effHourly) : '—', em: true }
        ],
        note: '프리랜서·배달 플랫폼 소득은 지급 시 소득세 3% + 지방소득세 0.3%를 원천징수한 뒤 입금됩니다. 3.3%는 최종 세금이 아니므로, 다음 해 5월 종합소득세 신고 때 필요경비와 소득공제를 반영해 추가 납부하거나 환급받습니다(다른 소득·경비율에 따라 달라짐). 근무시간은 실제 일한 시간(대기·이동 포함 여부 선택)으로 넣으면 더 정확합니다.'
      };
    }
  };

  /* 8. 배달 수수료·순수익 */
  CALCS['delivery-net'] = {
    run: function (g) {
      var revenue = Math.max(0, g.num('revenue'));
      var count = Math.max(0, g.num('count'));
      var hours = Math.max(0, g.num('hours'));
      var feeRate = Math.min(100, Math.max(0, g.num('feeRate')));
      var taxApply = g.val('tax33') === 'yes';
      var fuel = Math.max(0, g.num('fuel'));
      var other = Math.max(0, g.num('other'));
      var fee = revenue * feeRate / 100;
      var afterFee = revenue - fee;
      var incomeTax = taxApply ? Math.floor(afterFee * 0.03) : 0;
      var localTax = taxApply ? Math.floor(afterFee * 0.003) : 0;
      var withheld = incomeTax + localTax;
      var deposited = afterFee - withheld;
      var net = deposited - fuel - other;
      var hourly = hours > 0 ? net / hours : 0;
      var perOrder = count > 0 ? net / count : 0;
      var totalCost = fee + withheld + fuel + other;
      return {
        main: { label: '순수익 (실수령 − 비용)', value: numStr(net), unit: '원', sub: '시간당 ' + won(hourly) + ' · 건당 ' + won(perOrder) + ' · 총 비용 ' + won(totalCost) },
        tag: net < 0 ? { text: '비용이 수입보다 큽니다', kind: 'warn' } : (taxApply ? { text: '원천징수 3.3% 반영', kind: 'ok' } : null),
        rows: [
          { k: '총 정산 수입 (세전)', v: won(revenue) },
          { k: '플랫폼 수수료 (' + feeRate + '%)', v: won(fee) + ' −', minus: true },
          { k: '수수료 차감 후', v: won(afterFee) },
          { k: '원천징수 3.3% (소득세 3% + 지방세 0.3%)', v: won(withheld) + ' −', minus: true },
          { k: '입금액 (실수령)', v: won(deposited), em: true },
          { k: '유류비', v: won(fuel) + ' −', minus: true },
          { k: '기타 비용 (정비·보험·통신 등)', v: won(other) + ' −', minus: true },
          { k: '순수익', v: won(net), em: true },
          { k: '일한 시간', v: hours + '시간' },
          { k: '시간당 순수익', v: won(hourly), em: true },
          { k: '배달 건수', v: count + '건' },
          { k: '건당 순수익', v: won(perOrder) }
        ],
        note: '플랫폼 수수료율은 계약·요금제마다 다르므로 정산서에 찍힌 비율을 넣으세요(수수료가 없으면 0%). 원천징수 3.3%는 차감 후 금액 기준으로 계산했습니다. 유류비·정비·보험·통신비는 실제 지출을 넣을수록 정확합니다. 세금은 5월 종합소득세 신고에서 경비·공제에 따라 달라집니다.'
      };
    }
  };

  /* 9. 부가세 */
  CALCS.vat = {
    run: function (g) {
      var mode = g.val('mode'); // supply | total
      var amount = Math.max(0, g.num('amount'));
      var supply, vat, total;
      if (mode === 'total') {
        total = amount;
        supply = Math.round(amount / 1.1);
        vat = amount - supply;
      } else {
        supply = amount;
        vat = Math.round(supply * 0.1);
        total = supply + vat;
      }
      return {
        main: { label: '부가세 (10%)', value: numStr(vat), unit: '원', sub: (mode === 'total' ? '합계금액 ' + won(total) + ' 기준 → ' : '공급가액 ' + won(supply) + ' 기준 → ') + '공급가액 ' + won(supply) + ' + 부가세 ' + won(vat) + ' = ' + won(total) },
        tag: { text: '부가세율 10% · 일반과세자 기준', kind: 'ok' },
        rows: [
          { k: '공급가액 (부가세 별도)', v: won(supply) },
          { k: '부가세 (10%)', v: won(vat), em: true },
          { k: '합계금액 (부가세 포함)', v: won(total), em: true },
          { k: '신고·납부 (일반과세자 1기)', v: '1월 1일~6월 30일 → 7월 25일까지' },
          { k: '신고·납부 (일반과세자 2기)', v: '7월 1일~12월 31일 → 다음 해 1월 25일까지' },
          { k: '간이과세자 신고·납부', v: '다음 해 1월 25일까지' }
        ],
        note: '부가세 = 공급가액 × 10%. 합계금액에서 거꾸로 계산할 때는 공급가액 = 합계금액 ÷ 1.1(원 단위 반올림), 부가세 = 합계금액 − 공급가액입니다. 간이과세자는 직전 연도 공급대가 1억 400만 원 미만인 사업자로 업종별 부가율을 적용합니다. 면세사업·영세율·매입세액 공제·예정고지 등은 반영하지 않았습니다. 신고기한이 공휴일이면 다음 영업일까지입니다.'
      };
    }
  };

  /* 10. 종합소득세 간이 */
  CALCS['income-tax'] = {
    run: function (g) {
      var revenue = Math.max(0, g.num('revenue'));
      var expense = Math.max(0, g.num('expense'));
      var extraDed = Math.max(0, g.num('extraDed'));
      var prepaid = Math.max(0, g.num('prepaid'));
      var business = Math.max(0, revenue - expense);
      var basic = 1500000;
      var ded = basic + extraDed;
      var taxBase = Math.max(0, business - ded);
      var b = bracketOf(taxBase);
      var tax = Math.floor(progressive(taxBase).tax);
      var local = Math.floor(tax * 0.1 / 10) * 10;
      var total = tax + local;
      var balance = total - prepaid;
      var effective = revenue > 0 ? total / revenue : 0;
      return {
        main: { label: '총 납부세액 (국세 + 지방세)', value: numStr(total), unit: '원', sub: balance >= 0 ? '기납부 ' + won(prepaid) + ' 차감 → 추가 납부 ' + won(balance) : '기납부 ' + won(prepaid) + ' 차감 → 환급 예상 ' + won(-balance) },
        tag: { text: '2026년 귀속 종합소득세 기본세율', kind: 'ok' },
        rows: [
          { k: '연 수입 (매출)', v: won(revenue) },
          { k: '필요경비', v: won(expense) + ' −', minus: true },
          { k: '사업소득금액', v: won(business), em: true },
          { k: '기본공제 (본인 1인)', v: won(basic) + ' −', minus: true },
          { k: '추가 소득공제', v: won(extraDed) + ' −', minus: true },
          { k: '과세표준', v: won(taxBase), em: true },
          { k: '적용 세율 (' + pctStr(b.rate, 0) + ' 구간)', v: '누진공제 ' + won(b.cum) },
          { k: '산출세액 (국세)', v: won(tax) },
          { k: '지방소득세 (10%)', v: won(local) },
          { k: '총 납부세액 (국세 + 지방세)', v: won(total), em: true },
          { k: '기납부 세액 (원천징수 등)', v: won(prepaid) + ' −', minus: true },
          { k: balance >= 0 ? '추가 납부 예상' : '환급 예상', v: won(Math.abs(balance)), em: true },
          { k: '실효세율 (매출 대비)', v: pctStr(effective) }
        ],
        note: '2026년 귀속 종합소득세 기본세율(6%~45% 누진) 기준 간이 계산입니다. 기본공제는 본인 1인(150만 원)만 자동 반영하며, 부양가족·국민연금·건강보험료·노란우산 등 추가 소득공제는 ‘추가 소득공제’에 합산해 넣으세요. 장부 작성 시 실제 필요경비를, 추계신고 시에는 수입 × 단순(기준)경비율로 계산한 금액을 넣으면 됩니다. 세액공제(자녀·연금저축 등)와 부가세·건강보험료는 반영하지 않았습니다. 신고·납부 기한은 다음 해 5월 31일입니다.'
      };
    }
  };

  /* 11. 대출 이자 */
  CALCS.loan = {
    run: function (g) {
      var P = Math.max(0, g.num('principal'));
      var rate = Math.max(0, g.num('rate'));
      var n = Math.max(1, Math.min(600, Math.round(g.num('months') || 0)));
      var method = g.val('method');
      var r = rate / 100 / 12;
      var result = { main: { label: '월 상환액', value: '—', unit: '원' }, rows: [], note: '' };
      if (P <= 0) return result;

      var rows = [];
      var balance = P, totalInterest = 0, totalPay = 0;
      var pay = 0, yearly = [];
      var yr = { pay: 0, int: 0, prin: 0 };
      if (method === 'equalTotal') {
        pay = r === 0 ? P / n : P * r * Math.pow(1 + r, n) / (Math.pow(1 + r, n) - 1);
      }
      for (var i = 1; i <= n; i++) {
        var interest = balance * r;
        var principal, payment;
        if (method === 'equalTotal') { payment = pay; principal = payment - interest; }
        else if (method === 'equalPrincipal') { principal = P / n; payment = principal + interest; }
        else { principal = (i === n ? balance : 0); payment = interest + principal; }
        if (i === n) { principal = balance; payment = principal + interest; }
        balance = Math.max(0, balance - principal);
        totalInterest += interest; totalPay += payment;
        yr.pay += payment; yr.int += interest; yr.prin += principal;
        if (i % 12 === 0 || i === n) {
          yearly.push(['' + Math.ceil(i / 12) + '년차', won(yr.pay), won(yr.int), won(yr.prin), won(balance)]);
          yr = { pay: 0, int: 0, prin: 0 };
        }
      }

      if (method === 'equalTotal') {
        result.main = { label: '월 상환액 (원리금균등)', value: numStr(pay), unit: '원', sub: '총 이자 ' + won(totalInterest) + ' · 총 상환액 ' + won(P + totalInterest) };
      } else if (method === 'equalPrincipal') {
        var firstPay = P / n + P * r;
        var lastPay = P / n + P * r * (1 / n);
        result.main = { label: '첫 달 상환액 (원금균등)', value: numStr(firstPay), unit: '원', sub: '매달 ' + won(P / n) + ' 원금 상환 · 마지막 달 ' + won(lastPay) + ' · 총 이자 ' + won(totalInterest) };
      } else {
        var mInt = P * r;
        result.main = { label: '월 이자 (만기일시)', value: numStr(mInt), unit: '원', sub: '만기(' + n + '개월) 상환액 ' + won(P) + ' · 총 이자 ' + won(totalInterest) };
      }
      result.tag = { text: rate === 0 ? '이자율 0%' : '연 ' + rate + '% · ' + n + '개월', kind: '' };
      result.rows = [
        { k: '대출원금', v: won(P) },
        { k: '연 이자율', v: rate + '%' },
        { k: '대출기간', v: n + '개월 (' + (Math.round(n / 12 * 10) / 10) + '년)' },
        { k: '총 이자', v: won(totalInterest), em: true },
        { k: '총 상환액 (원금 + 이자)', v: won(P + totalInterest), em: true },
        { k: '이자 비율 (총 이자 ÷ 원금)', v: pctStr(P > 0 ? totalInterest / P : 0) }
      ];
      result.note = '월 단위 복리(연 이자율 ÷ 12)로 계산한 참고 금액입니다. 실제 대출은 은행별 상환 방식·우대금리·중도상환수수료·거치기간에 따라 달라집니다. 원리금균등은 매달 같은 금액, 원금균등은 원금을 매달 똑같이 나눠 이자가 점점 줄어드는 방식, 만기일시는 이자만 내다가 만기에 원금을 한 번에 갚는 방식입니다.';
      result.table = { head: ['구간', '납입액', '이자', '원금', '남은 원금'], rows: yearly };
      result.detailsTitle = '연간 상환 스케줄 보기 (' + yearly.length + '줄)';
      return result;
    }
  };

  /* 12. 부동산 중개수수료 */
  CALCS.brokerage = {
    run: function (g) {
      var kind = g.val('kind'); // sale | rent | monthly
      var price = Math.max(0, g.num('price'));
      var deposit = Math.max(0, g.num('deposit'));
      var rent = Math.max(0, g.num('rent'));
      var dealAmount, typeLabel, isSale = kind === 'sale';
      if (kind === 'monthly') {
        var t = deposit + rent * 100;
        dealAmount = t < 50000000 ? deposit + rent * 70 : t;
        typeLabel = '월세 (환산 거래금액)';
      } else {
        dealAmount = price;
        typeLabel = isSale ? '매매·교환' : '임대차(전세 등)';
      }
      var TABLE_SALE = [[50000000, 0.006, 250000], [200000000, 0.005, 800000], [900000000, 0.004, 0], [1200000000, 0.005, 0], [1500000000, 0.006, 0], [Infinity, 0.007, 0]];
      var TABLE_RENT = [[50000000, 0.005, 200000], [100000000, 0.004, 300000], [600000000, 0.003, 0], [1200000000, 0.004, 0], [1500000000, 0.005, 0], [Infinity, 0.006, 0]];
      var table = isSale ? TABLE_SALE : TABLE_RENT;
      var row = table[table.length - 1];
      for (var i = 0; i < table.length; i++) { if (dealAmount < table[i][0]) { row = table[i]; break; } }
      var rate = row[1], cap = row[2];
      var fee = dealAmount * rate;
      var capped = false;
      if (cap > 0 && fee > cap) { fee = cap; capped = true; }
      fee = Math.floor(fee);
      var vat = Math.round(fee * 0.1);
      return {
        main: { label: '법정 상한 중개보수 (부가세 별도)', value: numStr(fee), unit: '원', sub: '상한요율 ' + (rate * 100) + '%' + (cap ? ' · 한도 ' + won(cap) : '') + ' · 부가세 10% 포함 시 ' + won(fee + vat) },
        tag: { text: '공인중개사법 시행규칙 주택 상한요율 (2021.10~ 현행)', kind: 'ok' },
        rows: [
          { k: '거래 구분', v: typeLabel },
          { k: kind === 'monthly' ? '보증금 / 월세' : '거래금액', v: kind === 'monthly' ? won(deposit) + ' / ' + won(rent) : won(dealAmount) },
          { k: '적용 거래금액', v: won(dealAmount), em: true },
          { k: '상한요율', v: (rate * 100) + '%' },
          { k: '한도액', v: cap ? won(cap) + (capped ? ' (적용)' : ' (미적용)') : '없음' },
          { k: '중개보수 (상한)', v: won(fee), em: true },
          { k: '부가세 (10%)', v: won(vat) },
          { k: '부가세 포함 합계', v: won(fee + vat), em: true }
        ],
        note: '주택(아파트·연립·다세대·단독 등) 유상거래 기준 법정 상한요율입니다. 개업공인중개사와 협의해 상한 이하로 정할 수 있으며, 보통 매도·매수(임대·임차)인이 각각 부담합니다. 월세 거래금액은 보증금 + 월세×100(계산 결과가 5천만 원 미만이면 월세×70)으로 환산합니다. 주거용 오피스텔은 매매 0.5%·임대 0.4%, 상가·토지 등은 0.9% 이내 협의입니다. 지방자치단체 조례에 따라 달라질 수 있습니다.'
      };
    }
  };

  /* 13. 양도소득세 간이 */
  CALCS['capital-gains'] = {
    run: function (g) {
      var sale = Math.max(0, g.num('salePrice'));
      var buy = Math.max(0, g.num('buyPrice'));
      var exp = Math.max(0, g.num('expense'));
      var acq = parseYMD(g.val('acquireDate'));
      var sell = parseYMD(g.val('sellDate'));
      var residence = Math.max(0, g.num('resideYears'));
      var oneHouse = g.val('oneHouse') === 'yes';
      var heavy = g.val('heavy'); // none | 2 | 3
      if (acq === null || sell === null || sell <= acq || sale <= 0) {
        return { main: { label: '양도소득세 (지방세 포함)', value: '—', unit: '원' }, note: '취득일·양도일·양도가액을 올바르게 입력해 주세요.' };
      }
      var holdDays = Math.round((sell - acq) / 86400000);
      var holdYears = holdDays / 365.25;
      var fullYears = Math.floor(holdYears);
      var gain = Math.max(0, sale - buy - exp);
      var shortRate = holdDays < 365 ? 0.7 : (holdDays < 730 ? 0.6 : 0);

      var taxFree = oneHouse && holdYears >= 2 && sale <= 1200000000 && heavy === 'none' && shortRate === 0;
      if (taxFree) {
        return {
          main: { label: '예상 양도소득세', value: '0', unit: '원', sub: '1세대 1주택 비과세 요건 충족 — 보유 2년 이상 · 양도가액 12억 원 이하' },
          tag: { text: '비과세 예상', kind: 'ok' },
          rows: [
            { k: '보유기간', v: (Math.round(holdYears * 100) / 100) + '년 (' + holdDays.toLocaleString('ko-KR') + '일)' },
            { k: '양도차익 (양도가 − 취득가 − 필요경비)', v: won(gain) },
            { k: '1세대 1주택 비과세', v: '해당 (12억 이하·보유 2년 이상)', em: true },
            { k: '예상 양도소득세', v: '0원', em: true }
          ],
          note: '1세대가 1주택을 보유 2년 이상(조정대상지역 취득 주택은 거주 2년 요건 추가)하고 양도가액 12억 원 이하로 팔면 양도소득세가 비과세됩니다. 세대 기준(배우자·직계존비속 등), 분양권·입주권 포함 여부, 취득 시 조정대상지역 여부는 별도로 확인해야 합니다. 실제 신고는 홈택스 또는 세무사와 확인하세요.'
        };
      }

      var taxableGain = gain;
      var ratio = 1;
      var ratioNote = null;
      if (oneHouse && sale > 1200000000 && holdYears >= 2) {
        ratio = (sale - 1200000000) / sale;
        taxableGain = gain * ratio;
        ratioNote = '양도가액 12억 초과분 안분 과세 (과세비율 ' + pctStr(ratio) + ')';
      }

      var ltcPct = 0, ltcBasis = '';
      if (heavy !== 'none') { ltcPct = 0; ltcBasis = '다주택 중과 대상 — 장기보유특별공제 배제'; }
      else if (oneHouse && residence >= 2 && holdYears >= 3) {
        var hp = Math.min(fullYears, 10) * 0.04;
        var rp = Math.min(Math.floor(residence), 10) * 0.04;
        ltcPct = hp + rp;
        ltcBasis = '표2 (보유 ' + pctStr(hp, 0) + ' + 거주 ' + pctStr(rp, 0) + ')';
      } else if (holdYears >= 3) {
        ltcPct = Math.min(fullYears, 15) * 0.02;
        ltcBasis = '표1 (보유 ' + pctStr(ltcPct, 0) + ')';
      } else {
        ltcPct = 0; ltcBasis = '보유 3년 미만 — 공제 없음';
      }
      var ltcAmount = taxableGain * ltcPct;
      var incomeAmount = taxableGain - ltcAmount;
      var basicDed = 2500000;
      var taxBase = Math.max(0, incomeAmount - basicDed);
      var b = bracketOf(taxBase);
      var tax = 0, rateLabel = '';
      if (shortRate > 0) {
        tax = taxBase * shortRate;
        rateLabel = (shortRate * 100) + '% (보유 2년 미만 단기세율)';
      } else if (heavy === '2' || heavy === '3') {
        var add = heavy === '2' ? 0.20 : 0.30;
        tax = Math.max(0, taxBase * (b.rate + add) - b.cum);
        rateLabel = ((b.rate + add) * 100).toFixed(0) + '% (기본세율 ' + (b.rate * 100) + '% + 중과 ' + (add * 100) + '%p)';
      } else {
        tax = progressive(taxBase).tax;
        rateLabel = (b.rate * 100) + '% 구간 (누진공제 ' + won(b.cum) + ')';
      }
      tax = Math.floor(Math.max(0, tax));
      var local = Math.floor(tax * 0.1 / 10) * 10;
      var total = tax + local;
      var eff = gain > 0 ? total / gain : 0;

      var rows = [
        { k: '보유기간', v: (Math.round(holdYears * 100) / 100) + '년 (' + holdDays.toLocaleString('ko-KR') + '일)' },
        { k: '양도가액', v: won(sale) },
        { k: '취득가액', v: won(buy) },
        { k: '필요경비', v: won(exp) },
        { k: '양도차익', v: won(gain), em: true }
      ];
      if (ratioNote) {
        rows.push({ k: '과세대상 양도차익', v: won(taxableGain) });
        rows.push({ k: '비과세 (12억 이하 부분)', v: won(gain - taxableGain) });
      }
      rows.push({ k: '장기보유특별공제 (' + ltcBasis + ')', v: ltcPct > 0 ? won(ltcAmount) + ' (' + pctStr(ltcPct, 0) + ')' : '0원' });
      rows.push({ k: '양도소득금액', v: won(incomeAmount) });
      rows.push({ k: '양도소득 기본공제', v: won(basicDed) });
      rows.push({ k: '과세표준', v: won(taxBase), em: true });
      rows.push({ k: '적용 세율', v: rateLabel });
      rows.push({ k: '산출세액 (국세)', v: won(tax) });
      rows.push({ k: '지방소득세 (10%)', v: won(local) });
      rows.push({ k: '총 납부세액 (양도세 + 지방세)', v: won(total), em: true });
      rows.push({ k: '실효세율 (양도차익 대비)', v: pctStr(eff) });

      var tag;
      if (shortRate > 0) tag = { text: '보유 2년 미만 — 단기세율 ' + (shortRate * 100) + '%', kind: 'warn' };
      else if (heavy !== 'none') tag = { text: '다주택 중과 세율 반영', kind: 'warn' };
      else if (oneHouse && sale > 1200000000) tag = { text: '12억 초과분만 과세 (안분)', kind: '' };
      else if (oneHouse && residence < 2) tag = { text: '거주 2년 미만 — 표1 장기보유특별공제 적용', kind: 'warn' };
      else tag = { text: '2026년 기본세율 6~45% 적용', kind: 'ok' };

      return {
        main: { label: '총 납부세액 (양도세 + 지방세)', value: numStr(total), unit: '원', sub: '산출세액 ' + won(tax) + ' + 지방소득세 ' + won(local) + (ratioNote ? ' · ' + ratioNote : '') },
        tag: tag,
        rows: rows,
        note: '1세대 1주택 비과세(보유 2년 이상·양도가액 12억 이하)와 장기보유특별공제(표1·표2), 기본세율 6~45%, 단기세율(1년 미만 70%·2년 미만 60%), 지방소득세 10%를 반영한 간이 계산입니다. 취득가액은 실지거래가액 기준이며, 필요경비에는 취득세·중개보수·자본적 지출·양도비 등이 포함됩니다. 조정대상지역·다주택 중과(2026년 5월 9일 이후 양도분 적용 여부), 비사업용 토지, 분양권, 상속·증여 취득, 농어촌특별세 등은 별도로 확인해야 합니다. 실제 신고 전 홈택스 모의계산이나 세무사 상담을 권장합니다.'
      };
    }
  };

  /* 14. 취득세 */
  CALCS.acquisition = {
    run: function (g) {
      var price = Math.max(0, g.num('price'));
      var houses = g.val('houses'); // '1' | '2' | '3'
      var area = g.val('area'); // under | over
      var rate, eduRate, agRate, label, rateText;
      if (houses === '1') {
        if (price <= 600000000) rate = 0.01;
        else if (price <= 900000000) {
          var pctv = Math.round((price / 300000000 * 2 - 3) * 10000) / 10000; // %
          rate = pctv / 100;
          rateText = pctv + '%';
        } else rate = 0.03;
        if (!rateText) rateText = (Math.round(rate * 10000) / 100) + '%';
        eduRate = rate * 0.1;
        agRate = area === 'over' ? 0.002 : 0;
        label = '1주택 (일반세율)';
      } else if (houses === '2') {
        rate = 0.08; eduRate = 0.004; agRate = area === 'over' ? 0.006 : 0; rateText = '8%'; label = '2주택 (조정대상지역) · 3주택 (비조정) 중과';
      } else {
        rate = 0.12; eduRate = 0.004; agRate = area === 'over' ? 0.01 : 0; rateText = '12%'; label = '3주택 이상 (조정) · 4주택 이상 (비조정) · 법인 중과';
      }
      var acqTax = Math.floor(price * rate);
      var eduTax = houses === '1' ? Math.floor(acqTax * 0.1) : Math.floor(price * eduRate);
      var agTax = Math.floor(price * agRate);
      var total = acqTax + eduTax + agTax;
      var eff = price > 0 ? total / price : 0;
      return {
        main: { label: '총 납부세액 (취득세 + 지방교육세 + 농특세)', value: numStr(total), unit: '원', sub: '취득세 ' + won(acqTax) + ' + 지방교육세 ' + won(eduTax) + (agTax > 0 ? ' + 농어촌특별세 ' + won(agTax) : '') },
        tag: houses === '1' ? { text: '1주택 유상거래 세율 · 전용 ' + (area === 'over' ? '85㎡ 초과' : '85㎡ 이하'), kind: 'ok' } : { text: '다주택 중과 세율 반영', kind: 'warn' },
        rows: [
          { k: '취득가액 (매매가)', v: won(price) },
          { k: '구분', v: label },
          { k: '전용면적', v: area === 'over' ? '85㎡ 초과' : '85㎡ 이하 (국민주택규모)' },
          { k: '취득세율', v: rateText },
          { k: '취득세', v: won(acqTax), em: true },
          { k: '지방교육세', v: won(eduTax) },
          { k: '농어촌특별세', v: agTax > 0 ? won(agTax) : '비과세 (85㎡ 이하)' },
          { k: '총 납부세액', v: won(total), em: true },
          { k: '총 실효세율', v: pctStr(eff, 2) }
        ],
        note: '주택 유상취득(매매) 기준입니다. 1주택은 6억 원 이하 1%, 6억~9억 원 구간은 취득가액에 비례한 세율(취득가액 × 2/3억 − 3)%(소수점 넷째 자리까지), 9억 원 초과 3%이며, 지방교육세는 취득세의 10%, 농어촌특별세는 전용 85㎡ 초과 시 0.2%입니다. 다주택 중과는 조정대상지역·주택 수에 따라 달라집니다(2주택 8%·3주택 이상 12%, 지방교육세 0.4%, 농특세 85㎡ 초과 시 0.6%·1.0%). 생애최초 취득세 감면(최대 200만 원)·일시적 2주택 제외 등은 반영하지 않았습니다. 취득일부터 60일 이내 신고·납부하세요.'
      };
    }
  };

  /* 15. 유류비 */
  CALCS.fuel = {
    run: function (g) {
      var dist = Math.max(0, g.num('distance'));
      var roundTrip = g.val('trip') === 'round';
      var eff = Math.max(0.1, g.num('efficiency') || 1);
      var fuelPrice = Math.max(0, g.num('fuelPrice'));
      var times = Math.max(1, Math.round(g.num('times') || 1));
      var perTrip = dist * (roundTrip ? 2 : 1);
      var liters = perTrip / eff;
      var cost = liters * fuelPrice;
      var monthlyKm = perTrip * times;
      var monthly = cost * times;
      var perKm = fuelPrice / eff;
      return {
        main: { label: '월 예상 유류비', value: numStr(monthly), unit: '원', sub: '1회 ' + won(cost) + ' · 월 ' + nf(monthlyKm) + 'km (' + times + '회) · 1km당 ' + won(perKm) },
        rows: [
          { k: '편도 거리', v: nf(dist) + 'km (' + (roundTrip ? '왕복' : '편도') + ')' },
          { k: '1회 주행거리', v: nf(perTrip) + 'km' },
          { k: '필요 연료', v: (Math.round(liters * 100) / 100) + 'L' },
          { k: '1회 유류비', v: won(cost) },
          { k: '1km당 유류비', v: won(perKm) },
          { k: '월 주행거리 (' + times + '회)', v: nf(monthlyKm) + 'km' },
          { k: '월 유류비', v: won(monthly), em: true },
          { k: '연 환산 (12개월)', v: won(monthly * 12) }
        ],
        note: '유류비 = 주행거리 ÷ 연비 × 유가. 실제 연비는 계절·운전습관·정체에 따라 달라집니다(겨울철 10~20% 감소). 유류비 외 정비·보험·세금·감가상각(차량 유지비 전체)은 포함하지 않았습니다. 전기차라면 ‘연비’ 자리에 km/kWh를, ‘유가’ 자리에 kWh당 요금을 넣어 같은 방식으로 계산할 수 있습니다.'
      };
    }
  };

  /* 16. 평수·단위 변환 */
  var UNIT_DEFS = {
    area: {
      label: '면적', units: [
        { id: 'pyeong', name: '평', short: '평', toBase: function (v) { return v * 3.3057851239669422; }, fromBase: function (v) { return v / 3.3057851239669422; } },
        { id: 'm2', name: '제곱미터(㎡)', short: '㎡', toBase: function (v) { return v; }, fromBase: function (v) { return v; } },
        { id: 'ft2', name: '제곱피트(ft²)', short: 'ft²', toBase: function (v) { return v * 0.09290304; }, fromBase: function (v) { return v / 0.09290304; } },
        { id: 'pyeong_b', name: '평방자(坪)', short: '평방자', toBase: function (v) { return v * 0.3025; }, fromBase: function (v) { return v / 0.3025; } }
      ]
    },
    length: {
      label: '길이', units: [
        { id: 'mm', name: '밀리미터(mm)', short: 'mm', toBase: function (v) { return v / 1000; }, fromBase: function (v) { return v * 1000; } },
        { id: 'cm', name: '센티미터(cm)', short: 'cm', toBase: function (v) { return v / 100; }, fromBase: function (v) { return v * 100; } },
        { id: 'm', name: '미터(m)', short: 'm', toBase: function (v) { return v; }, fromBase: function (v) { return v; } },
        { id: 'km', name: '킬로미터(km)', short: 'km', toBase: function (v) { return v * 1000; }, fromBase: function (v) { return v / 1000; } },
        { id: 'inch', name: '인치(inch)', short: 'inch', toBase: function (v) { return v * 0.0254; }, fromBase: function (v) { return v / 0.0254; } },
        { id: 'ft', name: '피트(ft)', short: 'ft', toBase: function (v) { return v * 0.3048; }, fromBase: function (v) { return v / 0.3048; } },
        { id: 'yd', name: '야드(yd)', short: 'yd', toBase: function (v) { return v * 0.9144; }, fromBase: function (v) { return v / 0.9144; } },
        { id: 'ja', name: '자(한국 30.3cm)', short: '자', toBase: function (v) { return v * 0.30303; }, fromBase: function (v) { return v / 0.30303; } }
      ]
    },
    weight: {
      label: '무게', units: [
        { id: 'mg', name: '밀리그램(mg)', short: 'mg', toBase: function (v) { return v / 1000; }, fromBase: function (v) { return v * 1000; } },
        { id: 'g', name: '그램(g)', short: 'g', toBase: function (v) { return v; }, fromBase: function (v) { return v; } },
        { id: 'kg', name: '킬로그램(kg)', short: 'kg', toBase: function (v) { return v * 1000; }, fromBase: function (v) { return v / 1000; } },
        { id: 'ton', name: '톤(t)', short: 't', toBase: function (v) { return v * 1000000; }, fromBase: function (v) { return v / 1000000; } },
        { id: 'don', name: '돈 (3.75g)', short: '돈', toBase: function (v) { return v * 3.75; }, fromBase: function (v) { return v / 3.75; } },
        { id: 'nyang', name: '냥 (37.5g)', short: '냥', toBase: function (v) { return v * 37.5; }, fromBase: function (v) { return v / 37.5; } },
        { id: 'geun', name: '근 (600g)', short: '근', toBase: function (v) { return v * 600; }, fromBase: function (v) { return v / 600; } },
        { id: 'lb', name: '파운드(lb)', short: 'lb', toBase: function (v) { return v * 453.59237; }, fromBase: function (v) { return v / 453.59237; } },
        { id: 'oz', name: '온스(oz)', short: 'oz', toBase: function (v) { return v * 28.349523125; }, fromBase: function (v) { return v / 28.349523125; } }
      ]
    },
    temp: {
      label: '온도', units: [
        { id: 'c', name: '섭씨(℃)', short: '℃', toBase: function (v) { return v; }, fromBase: function (v) { return v; } },
        { id: 'f', name: '화씨(℉)', short: '℉', toBase: function (v) { return (v - 32) * 5 / 9; }, fromBase: function (v) { return v * 9 / 5 + 32; } }
      ]
    }
  };

  function fmtUnitVal(n) {
    if (!isFinite(n)) return '—';
    var abs = Math.abs(n);
    var d = abs >= 1000 ? 2 : (abs >= 1 ? 4 : 6);
    var v = Number(n.toFixed(d));
    return v.toLocaleString('ko-KR', { maximumFractionDigits: d });
  }

  CALCS.unit = {
    bind: function (form, run) {
      var catSel = form.elements.cat, fromSel = form.elements.fromUnit, toSel = form.elements.toUnit;
      function populate() {
        var def = UNIT_DEFS[catSel.value] || UNIT_DEFS.area;
        fromSel.innerHTML = ''; toSel.innerHTML = '';
        def.units.forEach(function (u) {
          var o1 = document.createElement('option'); o1.value = u.id; o1.textContent = u.name; fromSel.appendChild(o1);
          var o2 = document.createElement('option'); o2.value = u.id; o2.textContent = u.name; toSel.appendChild(o2);
        });
        fromSel.value = def.units[0].id;
        toSel.value = def.units[1] ? def.units[1].id : def.units[0].id;
      }
      populate();
      catSel.addEventListener('change', function () { populate(); run(); });
    },
    run: function (g) {
      var catKey = g.val('cat') || 'area';
      var def = UNIT_DEFS[catKey] || UNIT_DEFS.area;
      var fromId = g.val('fromUnit'), toId = g.val('toUnit');
      var from = null, to = null;
      def.units.forEach(function (u) { if (u.id === fromId) from = u; if (u.id === toId) to = u; });
      if (!from || !to) return { main: { label: '변환 결과', value: '—', unit: '' }, rows: [], note: '단위를 선택해 주세요.' };
      var v = g.num('value');
      var base = from.toBase(v);
      var out = to.fromBase(base);
      var rows = def.units.map(function (u) {
        var val = u.fromBase(base);
        return { k: u.name, v: fmtUnitVal(val) + ' ' + u.short, em: u.id === to.id };
      });
      var noteMap = {
        area: '1평 = 3.305785㎡(정확히 400/121㎡), 1㎡ = 0.3025평, 1평방피트 = 0.09290304㎡ 기준입니다. 부동산에서 말하는 ‘평’은 면적 단위이며, 아파트는 전용면적·공급면적·계약면적을 구분해 확인하세요.',
        length: '1인치 = 2.54cm, 1피트 = 30.48cm, 1야드 = 91.44cm, 1자 = 30.303cm 기준입니다.',
        weight: '1돈 = 3.75g, 1냥 = 37.5g, 1근 = 600g(고기 등 시장 기준), 1파운드 = 453.59237g, 1온스 = 28.3495g 기준입니다. 금 거래의 ‘돈’은 3.75g으로 같습니다.',
        temp: '섭씨 ↔ 화씨 변환: ℉ = ℃ × 9/5 + 32. 소수점 둘째 자리까지 반올림해 표시합니다.'
      };
      return {
        main: { label: fmtUnitVal(v) + ' ' + from.short + ' → ' + to.name, value: fmtUnitVal(out), unit: to.short, sub: fmtUnitVal(v) + ' ' + from.name + ' = ' + fmtUnitVal(out) + ' ' + to.short },
        tag: { text: def.label + ' 변환', kind: '' },
        rows: rows,
        note: noteMap[catKey] || ''
      };
    }
  };

  /* ==========================================================================
     렌더링 & 바인딩
     ========================================================================== */
  function el(tag, cls, text) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text !== undefined && text !== null) e.textContent = text;
    return e;
  }

  function renderResult(container, res) {
    container.innerHTML = '';
    var top = el('div', 'result-top');
    top.appendChild(el('div', 'result-label', res.main.label || '결과'));
    var main = el('div', 'result-main');
    main.appendChild(document.createTextNode(res.main.value === undefined ? '—' : String(res.main.value)));
    if (res.main.unit) main.appendChild(el('span', 'unit', res.main.unit));
    top.appendChild(main);
    if (res.main.sub) top.appendChild(el('div', 'result-sub', res.main.sub));
    if (res.tag) top.appendChild(el('span', 'result-tag' + (res.tag.kind ? ' ' + res.tag.kind : ''), res.tag.text));
    if (res.bar) {
      var track = el('div', 'bar-track'); track.setAttribute('aria-hidden', 'true');
      var n = el('i', 'bar-net'); n.style.width = Math.max(0, Math.min(100, res.bar.net)) + '%';
      var d = el('i', 'bar-ded'); d.style.width = Math.max(0, Math.min(100, 100 - res.bar.net)) + '%';
      track.appendChild(n); track.appendChild(d); top.appendChild(track);
      var lg = el('div', 'legend');
      var s1 = el('span'); var b1 = el('b'); b1.style.background = 'var(--gold)'; s1.appendChild(b1);
      s1.appendChild(document.createTextNode(res.bar.netLabel + ' ' + res.bar.net + '%'));
      var s2 = el('span'); var b2 = el('b'); b2.style.background = '#FF8B7B'; s2.appendChild(b2);
      s2.appendChild(document.createTextNode(res.bar.dedLabel + ' ' + (100 - res.bar.net) + '%'));
      lg.appendChild(s1); lg.appendChild(s2); top.appendChild(lg);
    }
    container.appendChild(top);

    if (res.rows && res.rows.length) {
      var rows = el('div', 'result-rows');
      res.rows.forEach(function (r) {
        var row = el('div', 'row' + (r.em ? ' em' : '') + (r.minus ? ' minus' : ''));
        row.appendChild(el('span', 'k', r.k));
        var vtxt = String(r.v);
        if (r.minus && / −$/.test(vtxt)) vtxt = '− ' + vtxt.replace(/ −$/, '');
        row.appendChild(el('span', 'v', vtxt));
        rows.appendChild(row);
      });
      container.appendChild(rows);
    }
    if (res.note) container.appendChild(el('div', 'result-note', res.note));
    if (res.table && res.table.rows && res.table.rows.length) {
      var det = el('details', 'result-details');
      det.appendChild(el('summary', '', res.detailsTitle || '자세히 보기'));
      var wrap = el('div', 'table-wrap');
      wrap.style.overflowX = 'auto';
      var table = el('table', 'result-table');
      var thead = el('thead'); var trh = el('tr');
      res.table.head.forEach(function (h) { trh.appendChild(el('th', '', h)); });
      thead.appendChild(trh); table.appendChild(thead);
      var tbody = el('tbody');
      res.table.rows.forEach(function (r) {
        var tr = el('tr');
        r.forEach(function (c) { tr.appendChild(el('td', '', c)); });
        tbody.appendChild(tr);
      });
      table.appendChild(tbody);
      wrap.appendChild(table);
      det.appendChild(wrap);
      container.appendChild(det);
    }
  }

  function debounce(fn, ms) {
    var t = null;
    return function () { clearTimeout(t); t = setTimeout(fn, ms); };
  }

  function init() {
    var roots = document.querySelectorAll('[data-calc]');
    Array.prototype.forEach.call(roots, function (root) {
      var slug = root.getAttribute('data-calc');
      var def = CALCS[slug];
      if (!def) return;
      var form = root.querySelector('form');
      var out = root.querySelector('.calc-result');
      if (!form || !out) return;
      function getVal(name) {
        var field = form.elements[name];
        if (!field) return '';
        return field.value;
      }
      var reader = {
        val: getVal,
        num: function (name) {
          var raw = String(getVal(name)).replace(/,/g, '').trim();
          if (raw === '') return 0;
          var v = parseFloat(raw);
          return isNaN(v) ? 0 : v;
        }
      };
      function run() {
        var res;
        try { res = def.run(reader); } catch (e) { res = { main: { label: '계산할 수 없습니다', value: '—', unit: '' }, note: '입력값을 확인해 주세요.' }; }
        renderResult(out, res);
      }
      if (typeof def.bind === 'function') def.bind(form, run);
      form.addEventListener('submit', function (e) { e.preventDefault(); run(); });
      form.addEventListener('input', debounce(run, 160));
      form.addEventListener('change', debounce(run, 60));
      form.addEventListener('reset', function () { setTimeout(run, 20); });
      run();
    });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
