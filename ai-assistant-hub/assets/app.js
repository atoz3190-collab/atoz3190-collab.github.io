(function () {
  'use strict';

  var toast = document.getElementById('toast');
  var toastTimer = null;

  function showToast(message) {
    if (!toast) return;
    toast.textContent = message;
    toast.classList.add('show');
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(function () {
      toast.classList.remove('show');
    }, 2200);
  }

  function fallbackCopy(text) {
    var ta = document.createElement('textarea');
    ta.value = text;
    ta.setAttribute('readonly', '');
    ta.style.position = 'fixed';
    ta.style.top = '-1000px';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    ta.setSelectionRange(0, text.length);
    var ok = false;
    try {
      ok = document.execCommand('copy');
    } catch (e) {
      ok = false;
    }
    document.body.removeChild(ta);
    return ok;
  }

  function copyText(text) {
    if (navigator.clipboard && window.isSecureContext) {
      return navigator.clipboard.writeText(text).then(
        function () { return true; },
        function () { return fallbackCopy(text); }
      );
    }
    return Promise.resolve(fallbackCopy(text));
  }

  document.addEventListener('click', function (event) {
    var btn = event.target.closest ? event.target.closest('[data-copy]') : null;
    if (!btn) return;

    var value = btn.getAttribute('data-copy');
    var label = btn.getAttribute('data-copy-label') || '내용';
    var original = btn.getAttribute('data-original-text') || btn.textContent;
    btn.setAttribute('data-original-text', original);

    copyText(value).then(function (ok) {
      if (ok) {
        showToast(label + '를 복사했어요: ' + value);
        if (!btn.classList.contains('link-btn')) {
          btn.classList.add('copied');
          btn.textContent = '복사됨 ✓';
          setTimeout(function () {
            btn.classList.remove('copied');
            btn.textContent = original;
          }, 1800);
        }
      } else {
        showToast('복사가 안 되면 길게 눌러 직접 복사해 주세요: ' + value);
      }
    });
  });
})();
