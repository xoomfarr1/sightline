/* Jimothy — Openbearing help mascot (Project Jimothy lab division).
   Usage: link jimothy.css, then load jimothy.js with a
   data-jimothy-tips JSON attribute (see README.md in this folder).
   Or set window.JimothyConfig = { tips: [...] } before this script.
   He waits in the corner and only holds up a sign when tapped.
   Raccoons cannot talk. That is why he has signs. */
(function () {
  'use strict';
  if (window.__jimothyLoaded) return;
  window.__jimothyLoaded = true;

  var DEFAULT_TIPS = [
    'It looks like you are looking around. Tap me again and I will hold up another sign.',
    'Honest labels on everything here: live, in progress, concept. No dressing up.',
    'Raccoons cannot talk. That is why I have signs.'
  ];

  function readTips() {
    var cfg = window.JimothyConfig;
    if (cfg && Array.isArray(cfg.tips) && cfg.tips.length) return cfg.tips.slice();
    var el = document.querySelector('script[data-jimothy-tips]');
    if (el) {
      try {
        var parsed = JSON.parse(el.getAttribute('data-jimothy-tips'));
        if (Array.isArray(parsed) && parsed.length) return parsed;
      } catch (e) { /* fall through to defaults */ }
    }
    return DEFAULT_TIPS.slice();
  }

  var RACCOON_SVG =
    '<svg viewBox="0 0 120 104" role="img" aria-hidden="true" focusable="false">' +
    '<g class="jimothy-tail"><path d="M30 66 Q2 62 4 44 Q6 28 24 30 Q40 32 38 50 Q37 64 30 66Z" fill="#8b929b"/>' +
    '<path d="M12 34 Q20 44 16 58 M24 31 Q31 42 28 62" stroke="#2c3036" stroke-width="6" fill="none" stroke-linecap="round"/></g>' +
    '<ellipse cx="62" cy="72" rx="34" ry="26" fill="#7e858f"/>' +
    '<ellipse cx="66" cy="78" rx="20" ry="17" fill="#e3e6ea"/>' +
    '<rect x="40" y="82" width="46" height="7" rx="3" fill="#5c4a26"/>' +
    '<rect x="58" y="81" width="11" height="9" rx="2" fill="#ffb300"/>' +
    '<ellipse cx="48" cy="98" rx="10" ry="5" fill="#4c525a"/>' +
    '<ellipse cx="82" cy="98" rx="10" ry="5" fill="#4c525a"/>' +
    '<path d="M88 62 Q104 58 106 48" stroke="#7e858f" stroke-width="10" fill="none" stroke-linecap="round"/>' +
    '<circle cx="107" cy="47" r="6" fill="#3c4149"/>' +
    '<path d="M64 26 L58 8 Q72 4 76 18Z" fill="#6d747e"/><path d="M65 21 L62 12 Q69 10 71 17Z" fill="#e8b7c8"/>' +
    '<path d="M96 24 L100 6 Q112 12 106 24Z" fill="#6d747e"/><path d="M98 20 L100 11 Q106 14 103 20Z" fill="#e8b7c8"/>' +
    '<ellipse cx="84" cy="40" rx="27" ry="24" fill="#9aa1ab"/>' +
    '<path d="M60 38 Q84 26 108 38 Q106 50 94 50 Q84 44 74 50 Q62 50 60 38Z" fill="#202329"/>' +
    '<circle cx="75" cy="40" r="4.6" fill="#fff"/><circle cx="75" cy="40" r="2.4" fill="#111"/>' +
    '<circle cx="94" cy="40" r="4.6" fill="#fff"/><circle cx="94" cy="40" r="2.4" fill="#111"/>' +
    '<ellipse cx="96" cy="55" rx="13" ry="9" fill="#eef0f2"/>' +
    '<ellipse cx="103" cy="52" rx="4.6" ry="3.6" fill="#111"/>' +
    '<path d="M92 60 Q97 63 102 60" stroke="#3c4149" stroke-width="2" fill="none" stroke-linecap="round"/>' +
    '<path d="M104 54 L118 50 M104 57 L118 57 M103 60 L116 64" stroke="#d7dade" stroke-width="1.4" stroke-linecap="round"/>' +
    '</svg>';

  function init() {
    var tips = readTips();
    var idx = 0;
    var snoozed = false;
    try { snoozed = sessionStorage.getItem('jimothy-snoozed') === '1'; } catch (e) {}

    var root = document.createElement('div');
    root.className = 'jimothy-root';
    root.innerHTML =
      '<div class="jimothy-sign" role="status" aria-live="polite" hidden>' +
        '<div class="jimothy-sign-head"><span class="jimothy-sign-name">Jimothy says</span>' +
        '<span class="jimothy-sign-count"></span></div>' +
        '<p class="jimothy-tip"></p>' +
        '<div class="jimothy-sign-actions">' +
          '<button type="button" class="jimothy-btn jimothy-next">Next sign</button>' +
          '<button type="button" class="jimothy-btn jimothy-close">Put it down</button>' +
          '<button type="button" class="jimothy-btn jimothy-snooze">Snooze</button>' +
        '</div></div>' +
      '<button type="button" class="jimothy-mascot" aria-label="Jimothy, the help raccoon. Tap for a tip." aria-expanded="false">' +
        RACCOON_SVG + '</button>' +
      '<button type="button" class="jimothy-restore" hidden>Jimothy</button>';
    document.body.appendChild(root);

    var sign = root.querySelector('.jimothy-sign');
    var tipEl = root.querySelector('.jimothy-tip');
    var countEl = root.querySelector('.jimothy-sign-count');
    var mascot = root.querySelector('.jimothy-mascot');
    var restore = root.querySelector('.jimothy-restore');

    function show(i) {
      idx = ((i % tips.length) + tips.length) % tips.length;
      tipEl.textContent = tips[idx];
      countEl.textContent = (idx + 1) + ' / ' + tips.length;
      sign.hidden = false;
      mascot.setAttribute('aria-expanded', 'true');
    }
    function hideSign() {
      sign.hidden = true;
      mascot.setAttribute('aria-expanded', 'false');
    }
    function setSnoozed(on) {
      hideSign();
      mascot.hidden = on;
      restore.hidden = !on;
      try {
        if (on) sessionStorage.setItem('jimothy-snoozed', '1');
        else sessionStorage.removeItem('jimothy-snoozed');
      } catch (e) {}
    }

    mascot.addEventListener('click', function () {
      if (sign.hidden) show(idx); else show(idx + 1);
    });
    root.querySelector('.jimothy-next').addEventListener('click', function () { show(idx + 1); });
    root.querySelector('.jimothy-close').addEventListener('click', function () {
      hideSign(); mascot.focus();
    });
    root.querySelector('.jimothy-snooze').addEventListener('click', function () {
      setSnoozed(true); restore.focus();
    });
    restore.addEventListener('click', function () {
      setSnoozed(false); mascot.focus();
    });
    root.addEventListener('keydown', function (ev) {
      if (ev.key === 'Escape' && !sign.hidden) { hideSign(); mascot.focus(); }
    });

    if (snoozed) setSnoozed(true);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
