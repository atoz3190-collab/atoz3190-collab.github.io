/* 바로툴 공통 스크립트: 내비게이션 활성화 · 토스트 · 복사 · 광고/이용권 슬롯 */
(function () {
  'use strict';
  var C = window.BAROTOOL_CONFIG || {};

  /* ---------- 내비게이션 활성 표시 ---------- */
  function markNav() {
    var path = location.pathname || '';
    document.querySelectorAll('[data-nav]').forEach(function (a) {
      var k = a.getAttribute('data-nav');
      if (k && path.indexOf('/' + k + '/') !== -1) a.classList.add('active');
    });
  }

  /* ---------- 토스트 ---------- */
  var toastEl = null, toastTimer = null;
  window.baroToast = function (msg, kind) {
    if (!toastEl) {
      toastEl = document.createElement('div');
      toastEl.className = 'toast';
      toastEl.setAttribute('role', 'status');
      toastEl.setAttribute('aria-live', 'polite');
      document.body.appendChild(toastEl);
    }
    toastEl.textContent = msg;
    toastEl.className = 'toast show' + (kind ? ' ' + kind : '');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { toastEl.className = 'toast' + (kind ? ' ' + kind : ''); }, 2200);
  };

  /* ---------- 클립보드 복사 ---------- */
  window.baroCopy = function (text) {
    return new Promise(function (resolve) {
      function fallback() {
        try {
          var ta = document.createElement('textarea');
          ta.value = text;
          ta.setAttribute('readonly', '');
          ta.style.position = 'fixed';
          ta.style.left = '-9999px';
          ta.style.top = '0';
          document.body.appendChild(ta);
          ta.focus();
          ta.select();
          ta.setSelectionRange(0, text.length);
          var ok = document.execCommand('copy');
          document.body.removeChild(ta);
          resolve(!!ok);
        } catch (e) { resolve(false); }
      }
      if (navigator.clipboard && window.isSecureContext) {
        navigator.clipboard.writeText(text).then(function () { resolve(true); }, fallback);
      } else {
        fallback();
      }
    });
  };

  /* ---------- 숫자 포맷 ---------- */
  window.baroNum = function (n, digits) {
    if (n === null || n === undefined || isNaN(n)) return '-';
    var d = typeof digits === 'number' ? digits : 0;
    return Number(n).toLocaleString('ko-KR', { minimumFractionDigits: d, maximumFractionDigits: d });
  };

  /* ---------- 프로 이용권 / 후원 슬롯 ---------- */
  function wireSlots() {
    document.querySelectorAll('[data-pro-link]').forEach(function (el) {
      if (C.proUrl) {
        el.setAttribute('href', C.proUrl);
        el.setAttribute('target', '_blank');
        el.setAttribute('rel', 'noopener sponsored');
        el.classList.remove('is-disabled');
        el.removeAttribute('aria-disabled');
        el.removeAttribute('disabled');
        el.textContent = (C.proLabel || '프로 이용권') + ' 보기';
      } else {
        el.classList.add('is-disabled');
        el.setAttribute('aria-disabled', 'true');
        if (el.tagName === 'A') { el.removeAttribute('href'); }
        else { el.setAttribute('disabled', ''); }
        el.textContent = (C.proLabel || '프로 이용권') + ' 준비 중';
      }
    });
    document.querySelectorAll('[data-pro-price]').forEach(function (el) {
      el.textContent = C.proPrice || '무제한 이용권';
    });
    document.querySelectorAll('[data-sponsor]').forEach(function (el) {
      if (C.sponsorUrl) {
        el.setAttribute('href', C.sponsorUrl);
        el.setAttribute('target', '_blank');
        el.setAttribute('rel', 'noopener sponsored');
        el.classList.remove('hidden');
      } else {
        el.classList.add('hidden');
      }
    });
  }

  /* ---------- AdSense 슬롯 (게시자 ID가 설정된 경우에만 활성화) ---------- */
  function initAds() {
    if (!C.adsenseClient) return;
    var slots = document.querySelectorAll('.ad-slot[data-ad]');
    if (!slots.length) return;
    var s = document.createElement('script');
    s.async = true;
    s.crossOrigin = 'anonymous';
    s.src = 'https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=' + encodeURIComponent(C.adsenseClient);
    document.head.appendChild(s);
    slots.forEach(function (box) {
      var name = box.getAttribute('data-ad');
      var slotId = (C.adsenseSlots && C.adsenseSlots[name]) || '';
      box.hidden = false;
      var ins = document.createElement('ins');
      ins.className = 'adsbygoogle';
      ins.style.display = 'block';
      ins.style.width = '100%';
      ins.setAttribute('data-ad-client', C.adsenseClient);
      if (slotId) ins.setAttribute('data-ad-slot', slotId);
      ins.setAttribute('data-ad-format', 'auto');
      ins.setAttribute('data-full-width-responsive', 'true');
      box.appendChild(ins);
      try { (window.adsbygoogle = window.adsbygoogle || []).push({}); } catch (e) {}
    });
  }

  function ready(fn) {
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', fn);
    else fn();
  }
  ready(function () {
    markNav();
    wireSlots();
    initAds();
    document.querySelectorAll('[data-year]').forEach(function (el) { el.textContent = new Date().getFullYear(); });
  });
})();
