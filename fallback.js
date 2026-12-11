// SightLine sensor-permission fallback (moved out of index.html 2026-12-08
// so the page can carry a tight CSP with no 'unsafe-inline').
// app.js owns data-action="request-sensor" and exposes
// window.SightlineSensor. If app.js did not load, wire the button straight
// to window.requestSensorPermission when it exists.
document.addEventListener('click', function (e) {
  var t = e.target && e.target.closest ? e.target.closest('[data-action="request-sensor"]') : null;
  if (!t || window.SightlineSensor) return;
  if (typeof window.requestSensorPermission === 'function') window.requestSensorPermission();
});
