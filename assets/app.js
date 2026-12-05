/* Sightline — six gated task wizards. One state object, one render() entry point. */
(function () {
  "use strict";

  var CORNERS = ["FL", "FR", "RL", "RR"];

  /* ---------- live sensor integration (DeviceOrientation) ---------- */

  var sensor = {
    active: false,
    permissionRequested: false,
    beta: 0,
    gamma: 0,
    alpha: 0,
    zeroBeta: 0,
    zeroGamma: 0
  };

  function requestSensorPermission() {
    if (typeof DeviceOrientationEvent !== "undefined" && typeof DeviceOrientationEvent.requestPermission === "function") {
      DeviceOrientationEvent.requestPermission().then(function (response) {
        if (response === "granted") {
          sensor.permissionRequested = true;
          window.addEventListener("deviceorientation", handleOrientation, true);
        }
      }).catch(function (err) {
        console.warn("Sensor permission error:", err);
      });
    } else {
      sensor.permissionRequested = true;
      window.addEventListener("deviceorientation", handleOrientation, true);
    }
  }

  function handleOrientation(e) {
    if (e.beta !== null || e.gamma !== null) {
      sensor.active = true;
      sensor.beta = e.beta || 0;
      sensor.gamma = e.gamma || 0;
      sensor.alpha = e.alpha || 0;
    }
  }

  initSensors();
  function initSensors() {
    if (typeof window === "undefined") return;
    window.addEventListener("deviceorientation", handleOrientation, true);
  }

  var CORNER_NAMES = { FL: "FRONT LEFT", FR: "FRONT RIGHT", RL: "REAR LEFT", RR: "REAR RIGHT" };

  var state = {
    task: "measure",
    view: {
      renderedTask: null,
      timers: {},
      notice: "",
      sessionCounter: 0,
      yawRunning: false,
      calibrateDriftRunning: false,
      mountTrialKind: null
    },
    vehicle: {
      name: "", year: "", model: "", vin: "", preset: "custom",
      assumedPreset: "custom", assumedTireSize: "",
      tireDiameter: "", frontCamber: "", rearCamber: "", frontToe: "", rearToe: "",
      caster: "", axle: "independent", trackFront: "", trackRear: "",
      specAck: false, geometryAck: false
    },
    tasks: {
      calibrate: {
        name: "Calibrate", badge: "TASK 00 · CALIBRATE",
        sub: "Dedicated single-phone zero, settle, and 30 s drift decision.",
        steps: ["Surface", "Phone seating", "Zero / sync", "30 s drift", "Go / no-go", "Results"]
      },
      measure: {
        name: "Measure", badge: "TASK 01 · MEASURE",
        sub: "Four camber corners. Settle, lock, retake, review.",
        steps: ["Vehicle", "Fit the arm", "Setup check", "Calibrate", "Measure", "Results"]
      },
      toe: {
        name: "Toe plates", badge: "TASK 02 · TOE PLATES",
        sub: "Front/rear tape distances and an ASSUMED factory tire diameter make a geometry estimate.",
        steps: ["Tire data", "Front tapes", "Rear tapes", "Results"]
      },
      mount: {
        name: "Mount fit + flex", badge: "TASK 03 · BENCH CHECK",
        sub: "Five refits, a flip, and a flex check with prototype thresholds.",
        steps: ["Fit arm", "Five refit", "Flip test", "Flex test", "Results"]
      },
      yaw: {
        name: "Yaw decision", badge: "TASK 04 · DECISION TEST",
        sub: "30 s drift plus a cross-corner re-mount, then an explicit go/no-go.",
        steps: ["Plan", "30 s drift", "Re-mount", "Decision", "Results"]
      },
      spec: {
        name: "Vehicle / spec", badge: "TASK 05 · PROFILE",
        sub: "Provisional targets only. No factory geometry is claimed.",
        steps: ["Identity", "Targets", "Axle layout", "Results"]
      }
    },
    wizards: {
      calibrate: {
        step: 0,
        surface: { flat: false, level: false, nonmetal: false },
        seating: { flatBack: false, bumpSeated: false, noMagnets: false },
        zero: freshTrial(),
        elapsed: 0, drift: [], driftDone: false,
        decisionAccepted: false, saved: false
      },
      measure: {
        step: 0, wheel: "16", modes: { camber: true, toe: false, caster: false, thrust: false },
        checks: [false, false, false], calibrated: false,
        corners: { FL: null, FR: null, RL: null, RR: null }, cornerIndex: 0,
        settled: false, live: null, saved: false
      },
      toe: {
        step: 0, unit: "in", useAssumed: true, diameter: { front: "", rear: "" },
        axle: {
          front: { f: "", r: "", locked: false, settled: false, status: "" },
          rear: { f: "", r: "", locked: false, settled: false, status: "" }
        },
        saved: false
      },
      mount: {
        step: 0, wheel: "16", collars: false, five: [],
        trial: { live: null, settled: false, locked: false, status: "" },
        flip: { live: null, settled: false, locked: false, status: "" },
        flex: { live: null, settled: false, locked: false, status: "" },
        saved: false
      },
      yaw: {
        step: 0, surface: "level", corner: "FL", planAck: false,
        elapsed: 0, drift: [], driftDone: false,
        remount: { live: null, settled: false, locked: false, status: "" },
        decisionAccepted: false, saved: false
      },
      spec: { step: 0, saved: false }
    },
    history: []
  };

  var $ = function (selector, root) { return (root || document).querySelector(selector); };
  var $$ = function (selector, root) { return Array.prototype.slice.call((root || document).querySelectorAll(selector)); };

  /* ---------- small utilities ---------- */

  function getPath(obj, path) {
    return path.split(".").reduce(function (acc, key) { return acc == null ? undefined : acc[key]; }, obj);
  }

  function setPath(obj, path, value) {
    var parts = path.split(".");
    var last = parts.pop();
    var target = parts.reduce(function (acc, key) {
      if (acc[key] == null) acc[key] = {};
      return acc[key];
    }, obj);
    target[last] = value;
  }

  function esc(value) {
    return String(value == null ? "" : value).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }

  function isNum(value) {
    return String(value == null ? "" : value).trim() !== "" && isFinite(Number(value));
  }

  function round1(value) { return Math.round(Number(value) * 10) / 10; }

  function fmt(value, digits) {
    if (value === null || value === undefined || value === "" || !isFinite(Number(value))) return "—";
    return Number(value).toFixed(digits == null ? 1 : digits);
  }

  function signed(value, digits) {
    if (value === null || value === undefined || value === "" || !isFinite(Number(value))) return "—";
    var n = Number(value);
    return (n >= 0 ? "+" : "") + fmt(n, digits);
  }

  function angle(value) { return signed(value, 1) + "°"; }

  function freshTrial() { return { live: null, settled: false, locked: false, status: "" }; }

  function clearTimer(key) {
    var handle = state.view.timers[key];
    if (handle !== null && handle !== undefined) {
      clearInterval(handle);
      clearTimeout(handle);
      state.view.timers[key] = null;
    }
  }

  function clearAllTimers() {
    Object.keys(state.view.timers).forEach(clearTimer);
    state.view.yawRunning = false;
    state.view.calibrateDriftRunning = false;
    state.view.mountTrialKind = null;
    var m = state.wizards.measure;
    if (!m.settled && m.live !== null && m.cornerIndex < CORNERS.length) m.live = null;
    var c = state.wizards.calibrate;
    if (!c.zero.locked && c.zero.settled) { c.zero.settled = false; c.zero.status = ""; }
    var toe = state.wizards.toe;
    ["front", "rear"].forEach(function (axle) {
      if (!toe.axle[axle].locked && toe.axle[axle].settled) {
        toe.axle[axle].settled = false;
        toe.axle[axle].status = "";
      }
    });
    ["trial", "flip", "flex"].forEach(function (kind) {
      var t = state.wizards.mount[kind];
      if (t && !t.locked && t.settled) { t.settled = false; t.status = ""; }
    });
    if (!state.wizards.yaw.remount.locked && state.wizards.yaw.remount.settled) {
      state.wizards.yaw.remount.settled = false;
      state.wizards.yaw.remount.status = "";
    }
  }

  function invalidateSaved() {
    var w = state.wizards[state.task];
    if (w && w.saved) {
      w.saved = false;
      state.view.notice = "EDITED · SAVE AGAIN TO APPEND ANOTHER SESSION";
    }
  }

  function seedStateFromForm() {
    $$("#seed-form [data-seed]").forEach(function (input) {
      var value = input.getAttribute("data-seed-type") === "bool" ? input.checked : input.value;
      setPath(state, input.getAttribute("data-seed"), value);
    });
  }

  function syncAssumedToToe() {
    var assumed = Number(state.vehicle.assumedTireSize);
    if (!(assumed > 0)) return;
    state.vehicle.tireDiameter = String(assumed);
    if (state.wizards.toe.useAssumed) {
      state.wizards.toe.diameter.front = String(assumed);
      state.wizards.toe.diameter.rear = String(assumed);
    }
  }

  function applyAssumedPreset(name) {
    var values = { miata: "25.0", silverado: "33.0", c300: "26.0" };
    if (!values[name]) return;
    state.vehicle.assumedTireSize = values[name];
    state.wizards.toe.useAssumed = true;
    syncAssumedToToe();
    state.view.notice = "ASSUMED TIRE SIZE APPLIED · NOT FACTORY-VERIFIED";
  }

  /* ---------- geometry + verdicts ---------- */

  function effectiveDiameter(axle) {
    var assumed = Number(state.vehicle.assumedTireSize);
    if (state.wizards.toe.useAssumed && assumed > 0) return { value: assumed, assumed: true };
    var own = Number(state.wizards.toe.diameter[axle]);
    if (own > 0) return { value: own, assumed: false };
    if (assumed > 0) return { value: assumed, assumed: true };
    return { value: 0, assumed: false };
  }

  function tapeCalc(axle) {
    var w = state.wizards.toe;
    var dInfo = effectiveDiameter(axle);
    var d = dInfo.value;
    var a = w.axle[axle];
    if (!(d > 0) || !isNum(a.f) || !isNum(a.r) || !(Number(a.f) > 0) || !(Number(a.r) > 0)) return null;
    var delta = round1(Number(a.r) - Number(a.f));
    var per = Math.atan(delta / (2 * d)) * 180 / Math.PI;
    return { delta: delta, per: round1(per), total: round1(per * 2), diameter: d, assumed: dInfo.assumed };
  }

  function tapeValid(axle) {
    var w = state.wizards.toe;
    var a = w.axle[axle];
    var d = effectiveDiameter(axle).value;
    if (!(d > 0) || !isNum(a.f) || !isNum(a.r) || !(Number(a.f) > 0) || !(Number(a.r) > 0)) return false;
    return Math.abs(Number(a.r) - Number(a.f)) <= d * 0.5;
  }

  function mountVerdict() {
    var w = state.wizards.mount;
    if (w.five.length !== 5 || !w.flip.locked || !w.flex.locked) return null;
    var spread = round1(Math.max.apply(null, w.five) - Math.min.apply(null, w.five));
    var mean = w.five.reduce(function (a, b) { return a + b; }, 0) / w.five.length;
    var flipDelta = round1(Math.abs(w.flip.live - mean));
    var flexDelta = round1(Math.abs(w.flex.live - mean));
    var pass = spread <= 0.4 && flipDelta <= 0.5 && flexDelta <= 0.3;
    var warn = !pass && spread <= 0.8 && flipDelta <= 0.9 && flexDelta <= 0.6;
    return { spread: spread, mean: round1(mean), flipDelta: flipDelta, flexDelta: flexDelta, pass: pass, warn: warn };
  }

  function yawDecision() {
    var w = state.wizards.yaw;
    if (!w.driftDone || w.drift.length === 0 || !w.remount.locked) return null;
    var max = 0, sum = 0;
    w.drift.forEach(function (v) { var a = Math.abs(v); sum += a; if (a > max) max = a; });
    var mean = sum / w.drift.length;
    var last = w.drift[w.drift.length - 1];
    var delta = round1(Math.abs(w.remount.live - last));
    var maxRounded = round1(max);
    return {
      max: maxRounded, mean: round1(mean), last: last, delta: delta,
      go: maxRounded <= 0.4 && delta <= 0.5
    };
  }

  function calibrationDecision() {
    var w = state.wizards.calibrate;
    if (!w.driftDone || w.drift.length < 30 || !w.zero.locked) return null;
    var max = 0, sum = 0;
    w.drift.forEach(function (v) { var a = Math.abs(v); sum += a; if (a > max) max = a; });
    var maxRounded = round1(max);
    return {
      max: maxRounded, mean: round1(sum / w.drift.length),
      zero: w.zero.live, go: maxRounded <= 0.25
    };
  }

  /* ---------- gating ---------- */

  function panelReady(task, step) {
    var w = state.wizards[task];
    switch (task) {
      case "calibrate":
        if (step === 0) return w.surface.flat && w.surface.level && w.surface.nonmetal;
        if (step === 1) return w.seating.flatBack && w.seating.bumpSeated && w.seating.noMagnets;
        if (step === 2) return w.zero.locked;
        if (step === 3) return w.driftDone && w.drift.length >= 30;
        if (step === 4) return !!calibrationDecision() && w.decisionAccepted;
        return !!calibrationDecision() && !w.saved;
      case "measure":
        if (step === 0) {
          var anyMode = Object.keys(w.modes).some(function (k) { return w.modes[k]; });
          return (state.vehicle.name || "").trim().length > 0 && anyMode;
        }
        if (step === 1) return Number(w.wheel) >= 13 && Number(w.wheel) <= 24;
        if (step === 2) return w.checks.every(Boolean);
        if (step === 3) return w.calibrated;
        if (step === 4) return CORNERS.every(function (k) { return w.corners[k] !== null; });
        return CORNERS.every(function (k) { return w.corners[k] !== null; }) && !w.saved;
      case "toe":
        if (step === 0) return effectiveDiameter("front").value > 0 && effectiveDiameter("rear").value > 0 && (w.unit === "in" || w.unit === "mm");
        if (step === 1) return w.axle.front.locked && !!tapeCalc("front");
        if (step === 2) return w.axle.rear.locked && !!tapeCalc("rear");
        return !!tapeCalc("front") && !!tapeCalc("rear") && !w.saved;
      case "mount":
        if (step === 0) return Number(w.wheel) >= 13 && Number(w.wheel) <= 24 && w.collars;
        if (step === 1) return w.five.length === 5;
        if (step === 2) return w.flip.locked;
        if (step === 3) return w.flex.locked;
        return !!mountVerdict() && !w.saved;
      case "yaw":
        if (step === 0) {
          return (state.vehicle.name || "").trim().length > 0 && !!w.surface && !!w.corner && w.planAck;
        }
        if (step === 1) return w.driftDone && w.drift.length === 30;
        if (step === 2) return w.remount.locked;
        if (step === 3) return !!yawDecision() && w.decisionAccepted;
        return !!yawDecision() && !w.saved;
      case "spec":
        if (step === 0) return (state.vehicle.name || "").trim().length > 0 && (state.vehicle.model || "").trim().length > 0;
        if (step === 1) {
          var fields = ["frontCamber", "rearCamber", "frontToe", "rearToe", "caster", "assumedTireSize"];
          var numeric = fields.every(function (k) { return isNum(state.vehicle[k]); });
          return numeric && Number(state.vehicle.assumedTireSize) > 0 && state.vehicle.specAck;
        }
        if (step === 2) {
          return (state.vehicle.axle === "solid" || state.vehicle.axle === "independent") &&
            Number(state.vehicle.trackFront) > 0 && Number(state.vehicle.trackRear) > 0 && state.vehicle.geometryAck;
        }
        return !w.saved;
    }
    return false;
  }

  function gateHint(task, step, saved) {
    var w = state.wizards[task];
    var tw = state.wizards.toe;
    var calW = state.wizards.calibrate;
    var measureW = state.wizards.measure;
    var mountW = state.wizards.mount;
    var yw = state.wizards.yaw;
    if (saved) return "Session already appended — edit a step to save another";
    var hints = {
      calibrate: [
        calW.surface.flat && calW.surface.level && calW.surface.nonmetal ? "Surface confirmed" : "Confirm flat, level, non-metallic surface",
        calW.seating.flatBack && calW.seating.bumpSeated && calW.seating.noMagnets ? "Phone seating confirmed" : "Confirm phone back, camera bump, and no magnets",
        calW.zero.locked ? "Zero/sync locked" : "Settle and lock the zeroed yaw reading",
        calW.driftDone ? "30 simulated seconds captured" : "Run the 30 s drift sample",
        calW.decisionAccepted ? "Decision acknowledged" : "Acknowledge the go/no-go call",
        "Review the calibration data sheet, then save"
      ],
      measure: [
        !(state.vehicle.name || "").trim() ? "Add a vehicle name to continue" :
          !Object.keys(measureW.modes).some(function (k) { return measureW.modes[k]; }) ? "Select at least one reading" : "Vehicle saved locally",
        "Wheel size confirmed on the arm",
        measureW.checks.every(Boolean) ? "All three checks passed" : "Tick all three setup checks",
        measureW.calibrated ? "Sensors zeroed" : "Run calibration to continue",
        CORNERS.every(function (k) { return measureW.corners[k] !== null; }) ? "All four corners locked" : "Settle and lock every corner",
        "Review the simulated camber results, then save"
      ],
      toe: [
        effectiveDiameter("front").value > 0 && effectiveDiameter("rear").value > 0 ? "Tire size assumed from profile — override if known" : "Enter an assumed tire size or override both diameters",
        tw.axle.front.locked ? "Front tapes locked" : "Enter front/rear tape distances, then settle and lock",
        tw.axle.rear.locked ? "Rear tapes locked" : "Enter rear axle tapes, then settle and lock",
        "Review the estimates and formula limits, then save"
      ],
      mount: [
        mountW.collars ? "Arm collars locked" : "Confirm the collars are locked",
        mountW.five.length === 5 ? "Five refits captured" : "Capture five settled refits",
        mountW.flip.locked ? "Flip trial locked" : "Settle and lock the flipped fit",
        mountW.flex.locked ? "Flex trial locked" : "Settle and lock the flex trial",
        "Review prototype thresholds, then save"
      ],
      yaw: [
        yw.planAck ? "30 s protocol acknowledged" : "Acknowledge the drift protocol",
        yw.driftDone ? "30 simulated seconds captured" : "Run the 30 s drift sample",
        yw.remount.locked ? "Cross-corner re-mount locked" : "Settle and lock the re-mounted phone",
        yw.decisionAccepted ? "Decision acknowledged" : "Acknowledge the go/no-go call",
        "Review the data sheet, then save"
      ],
      spec: [
        (state.vehicle.name || "").trim() && (state.vehicle.model || "").trim() ? "Vehicle identity saved provisionally" : "Add a name and model",
        state.vehicle.specAck ? "Provisional targets + assumed tire size acknowledged" : "Enter provisional targets and accept assumed-size status",
        state.vehicle.geometryAck ? "Axle layout saved provisionally" : "Add track widths and accept provisional layout",
        "Review the provisional profile, then save"
      ]
    };
    return hints[task][step] || "";
  }

  /* ---------- markup helpers ---------- */

  function panel(index, body) {
    return '<div class="step-panel" data-panel="' + index + '">' + body + '</div>';
  }

  function head(index, task, title, sub, tags) {
    var tagHtml = (tags || []).map(function (t) {
      return '<span class="tag ' + t.cls + '">' + esc(t.text) + '</span>';
    }).join("");
    return '<div class="panel-head"><div><div class="panel-eyebrow-row">' +
      '<p class="eyebrow">STEP ' + (index + 1) + ' · ' + esc(state.tasks[task].name.toUpperCase()) + '</p>' + tagHtml +
      '</div><h2 class="panel-title">' + esc(title) + '</h2><p class="panel-sub">' + esc(sub) + '</p></div></div>';
  }

  function inputField(path, label, opts) {
    opts = opts || {};
    var value = getPath(state, path);
    return '<label class="field"><span>' + esc(label) + '</span><input type="' + (opts.type || "text") +
      '" data-field="' + esc(path) + '" value="' + esc(value) + '" ' + (opts.attrs || "") + '></label>';
  }

  function toeField(path, label, opts) {
    opts = opts || {};
    return '<label class="field"><span>' + esc(label) + '</span><input type="number" data-toe-field="' + esc(path) +
      '" value="' + esc(getPath(state, path)) + '" ' + (opts.attrs || 'min="0" step="0.1"') + '></label>';
  }

  function selectField(path, label, options) {
    var value = String(getPath(state, path));
    var opts = options.map(function (pair) {
      return '<option value="' + esc(pair[0]) + '"' + (String(pair[0]) === value ? " selected" : "") + '>' + esc(pair[1]) + '</option>';
    }).join("");
    return '<label class="field"><span>' + esc(label) + '</span><select data-field="' + esc(path) + '">' + opts + '</select></label>';
  }

  function checkRow(action, title, sub) {
    return '<label class="check-item"><input type="checkbox" data-action="' + esc(action) +
      '"><span class="check-box" aria-hidden="true"></span><span><b>' + esc(title) + '</b><small>' + esc(sub) + '</small></span></label>';
  }

  function graphic(file, alt) {
    return '<div class="graphic-strip"><img src="assets/' + esc(file) + '" alt="' + esc(alt) + '"></div>';
  }

  /* ---------- wizard composition ---------- */

  function composeCalibrate() {
    return [
      panel(0,
        head(0, "calibrate", "Set the reference surface.", "Single-phone mode only. Put the phone and rigid mount on a flat, level, non-metallic surface before you zero anything.", [{ cls: "sim", text: "SINGLE PHONE" }, { cls: "estimate", text: "ONE COLOR · SIMPLE" }]) +
        graphic("sightline-mark.svg", "Sightline calibration reference") +
        '<div class="checklist">' +
        checkRow("cal-surface-flat", "Surface is flat", "No crown, cracks, or soft rubber mat.") +
        checkRow("cal-surface-level", "Surface is level", "Use a bubble level or the phone level tool.") +
        checkRow("cal-surface-nonmetal", "Surface is non-metallic", "Keep magnets, steel plates, and toolboxes away.") +
        '</div>' +
        '<div class="note"><b>Two-device together-calibration is dormant framework only.</b> This wizard does not enable it. One phone, one mount, one reference surface.</div>'
      ),
      panel(1,
        head(1, "calibrate", "Seat the phone back.", "Phone back flat to the reference surface, camera bump fully seated, no magnets touching the phone or mount.", [{ cls: "estimate", text: "ONE COLOR · SIMPLE" }]) +
        '<div class="split-layout">' + graphic("wheel-camber.svg", "Flat phone reference diagram") +
        '<div class="stack"><div class="checklist">' +
        checkRow("cal-seat-flatBack", "Phone back is flat", "Glass back against the reference face — no Case lift.") +
        checkRow("cal-seat-bumpSeated", "Camera bump is seated", "The bump sits in its relief, not rocking the phone.") +
        checkRow("cal-seat-nomagnets", "No magnets present", "Magnets distort the compass and yaw reference.") +
        '</div><div class="note"><b>Use one color.</b> Mark only the reference edge in acid green; ignore extra scales or markings.</div></div></div>'
      ),
      panel(2,
        head(2, "calibrate", "Zero / sync yaw, then settle.", "Start the simulated zero, wait for the reading to settle, then lock it. Retake if the phone moves.", [{ cls: "sim", text: "SIMULATED READING" }]) +
        '<div class="trial-card"><div class="status-line sim" id="cal-zero-status">Start the simulated zero / sync</div>' +
        '<div class="trial-value" id="cal-zero-value">—</div>' +
        '<div class="inline-actions"><button class="btn primary" type="button" data-action="cal-zero">Start settle</button>' +
        '<button class="btn ghost" type="button" data-action="cal-zero-retake">Retake zero</button></div></div>' +
        '<div class="note"><b>Settle then lock.</b> A single-phone zero is only a workflow rehearsal in this static prototype.</div>'
      ),
      panel(3,
        head(3, "calibrate", "30-second drift check.", "Hold the phone still while the simulated clock advances 30 seconds in about 3 seconds. Every value below is SIMULATED.", [{ cls: "sim", text: "SIMULATED ×10 CLOCK" }]) +
        '<div class="trial-card"><div class="yaw-clock" id="cal-clock">00 / 30 s</div>' +
        '<div class="yaw-bar"><i id="cal-bar-fill"></i></div>' +
        '<div class="trial-value" id="cal-live">+0.0° SIM</div>' +
        '<div class="status-line sim" id="cal-drift-status">Not started · simulated clock ×10</div>' +
        '<div class="inline-actions"><button class="btn primary" type="button" data-action="cal-drift-start">Start 30 s drift</button>' +
        '<button class="btn ghost" type="button" data-action="cal-drift-retake">Retake drift</button></div></div>'
      ),
      panel(4,
        head(4, "calibrate", "Go / no-go decision.", "Prototype limit: max |drift| ≤ 0.25° after a locked zero. This is a heuristic, not a validated calibration tolerance.", [{ cls: "provisional", text: "HEURISTIC LIMIT" }]) +
        '<div class="metric-grid" id="cal-metrics"></div>' +
        '<div class="decision-card" id="cal-decision"></div>' +
        '<div class="checklist">' + checkRow("cal-decision-ack", "Acknowledge this decision", "Record it in the calibration data sheet and session history.") + '</div>' +
        '<div id="cal-sheet-brief"></div>'
      ),
      panel(5,
        head(5, "calibrate", "Calibration result.", "Single-phone calibration rehearsal complete. Two-device together-calibration remains dormant framework only.", [{ cls: "sim", text: "SIMULATED DATA" }, { cls: "provisional", text: "NO RACK CLAIM" }]) +
        '<div id="cal-results" class="results"></div>' +
        '<div class="disclaimer">All drift values are SIMULATED. This prototype is not a factory calibration, not rack-verified, and not a substitute for a professional alignment.</div>'
      )
    ].join("");
  }

  function composeMeasure() {
    var w = state.wizards.measure;
    var mode = function (key, title, sub) {
      return '<label class="choice"><input type="checkbox" data-mode="' + key + '"' + (w.modes[key] ? " checked" : "") +
        '><span><b>' + title + '</b><small>' + sub + '</small></span></label>';
    };
    var checks = [
      ["Parking surface is level", "A sloped driveway skews camber and caster."],
      ["Phone is fully clicked into the rigid arm", "A loose phone destroys repeatability."],
      ["Wheels are clean and free to turn", "Brake dust and a stuck wheel spoil the sweep."]
    ].map(function (pair, i) {
      return '<label class="check-item"><input type="checkbox" data-check="' + i + '"' + (w.checks[i] ? " checked" : "") +
        '><span class="check-box" aria-hidden="true"></span><span><b>' + pair[0] + '</b><small>' + pair[1] + '</small></span></label>';
    }).join("");
    var corners = CORNERS.map(function (k) {
      return '<div class="corner" data-corner="' + k + '"><span class="corner-label">' + k + '</span>' +
        '<span class="corner-value">—</span><span class="corner-tag">' + CORNER_NAMES[k] + '</span></div>';
    }).join("");

    return [
      panel(0,
        head(0, "measure", "What are we working on?", "These settings stay on this device. Every value below is a user-entered target, not factory data.", [{ cls: "provisional", text: "PROVISIONAL PROFILE" }]) +
        '<div class="field-grid">' +
        inputField("vehicle.name", "Vehicle name", { attrs: 'placeholder="e.g. Weekend Miata"' }) +
        inputField("vehicle.year", "Year", { type: "number", attrs: 'min="1950" max="2030"' }) +
        inputField("vehicle.model", "Make / model", { attrs: 'placeholder="e.g. Mazda Miata"' }) +
        inputField("vehicle.vin", "VIN (optional)", { attrs: 'placeholder="For your records only"' }) +
        '</div>' +
        '<fieldset class="choice-set"><legend>Readings noted for this session</legend><div class="choices">' +
        mode("camber", "Camber", "Measured here from gravity") +
        mode("toe", "Toe", "Not from yaw — use Toe plates") +
        mode("caster", "Caster", "±20° sweep, approx · unvalidated") +
        mode("thrust", "Thrust", "Solid-axle reference, provisional") +
        '</div></fieldset>' +
        '<div class="note warn"><b>Toe is not inferred from sequential yaw here.</b> Open the Toe plates task for tape-derived toe. ' +
        '<button class="btn small ghost" type="button" data-task="toe">Open toe plates →</button></div>' +
        '<div class="note"><b>Private by default.</b> Vehicle details are never uploaded by this prototype.</div>'
      ),
      panel(1,
        head(1, "measure", "What size wheel?", "The rigid arm telescopes to fit 13–24 inch wheels. Extension figures are geometry guides, not precision machining.", [{ cls: "estimate", text: "ARM GUIDE" }]) +
        '<div class="arm-layout"><div class="arm-visual"><svg viewBox="0 0 260 260" class="arm-svg" role="img" aria-label="Telescoping arm across a wheel">' +
        '<circle cx="130" cy="130" r="104" fill="none" stroke="#26313a" stroke-width="18"/>' +
        '<circle cx="130" cy="130" r="104" fill="none" stroke="#a3e04c" stroke-width="2" stroke-dasharray="6 8"/>' +
        '<circle cx="130" cy="130" r="70" fill="none" stroke="#26313a" stroke-width="10"/>' +
        '<circle cx="130" cy="130" r="14" fill="#0d0e10" stroke="#a3e04c" stroke-width="3"/>' +
        '<line x1="26" y1="130" x2="234" y2="130" stroke="#ff4fd8" stroke-width="6" stroke-linecap="round"/>' +
        '<line x1="26" y1="130" x2="26" y2="108" stroke="#31e4ff" stroke-width="3"/>' +
        '<line x1="234" y1="130" x2="234" y2="108" stroke="#31e4ff" stroke-width="3"/>' +
        '<text x="130" y="60" text-anchor="middle" fill="#a9b9c4" font-size="11" font-family="monospace" id="arm-label">Ø 16"</text>' +
        '</svg></div><div class="arm-controls">' +
        selectField("wizards.measure.wheel", "Wheel diameter", [["13", '13"'], ["14", '14"'], ["15", '15"'], ["16", '16"'], ["17", '17"'], ["18", '18"'], ["19", '19"'], ["20", '20"'], ["21", '21"'], ["22", '22"'], ["24", '24" (truck)']]) +
        '<div class="readout-box"><span class="mono-label">ARM EXTENSION</span><strong class="mono-value" id="arm-ext">—</strong><div class="tick-row" id="tick-row" aria-hidden="true"></div></div>' +
        '<div class="howto"><ol><li>Loosen both thumb wheels.</li><li>Slide each arm to the guide mark.</li><li>Tighten snug — do not overtighten.</li></ol></div>' +
        '</div></div><div class="note"><b>Fits 13"–24".</b> Above 22", use the included extension collars. Tire diameter for toe math is entered separately.</div>'
      ),
      panel(2,
        head(2, "measure", "Three quick checks.", "These are the usual reasons a reading will not repeat. All three must be confirmed.", [{ cls: "sim", text: "NO SENSOR CLAIM" }]) +
        '<div class="checklist">' + checks + '</div>' +
        '<div class="status-line" id="setup-status">0 of 3 checked</div>' +
        '<div class="note"><b>Settle then lock.</b> The app will not enable the lock button until the simulated readout is stable.</div>'
      ),
      panel(3,
        head(3, "measure", "Zero the baseline.", "Hold the phone still while the prototype takes a simulated baseline. No hardware sensor is read in this static build.", [{ cls: "sim", text: "SIMULATED" }]) +
        '<div class="calibrate"><div class="cal-dial" id="cal-dial"><span id="cal-value">—</span><small>DEGREES</small></div>' +
        '<div class="cal-side"><div class="sensor-status" id="sensor-status"><span class="pulse"></span> Waiting to start</div>' +
        '<button class="btn primary" type="button" data-action="cal-start">Start calibration</button>' +
        '<p class="fineprint">If the simulated baseline drifts, recalibrate. This is a workflow rehearsal, not a factory zero.</p></div></div>'
      ),
      panel(4,
        head(4, "measure", "Work around the car.", "Hold still until the simulated reading settles, then lock it. Retake any corner before moving on.", [{ cls: "sim", text: "SIMULATED READINGS" }]) +
        '<div class="corner-board" id="corner-board">' + corners + '</div>' +
        '<div class="live-card"><div class="live-head"><span class="mono-label">NOW MEASURING</span><strong id="live-corner">FRONT LEFT</strong><span class="mode-tag" id="live-mode">CAMBER · SIM</span></div>' +
        '<div class="live-gauge"><div class="gauge-needle" id="gauge-needle"></div><div class="gauge-center"></div></div>' +
        '<div class="live-readout"><span id="live-angle">+0.0</span><small>° SIM</small></div>' +
        '<div class="stability" id="stability"><span class="pulse"></span><span id="stability-text">Hold still — reading unsettled</span></div>' +
        '<button class="btn primary btn-wide" type="button" id="lock-btn" data-action="lock-corner" disabled>Lock this reading</button>' +
        '<button class="btn ghost btn-wide" type="button" id="retake-btn" data-action="retake-corner">Retake this corner</button></div>'
      ),
      panel(5,
        head(5, "measure", "Here's the camber pass.", "User targets only. Values are simulated from the prototype workflow and must not be treated as rack readings.", [{ cls: "sim", text: "SIMULATED" }, { cls: "provisional", text: "NO FACTORY CLAIM" }]) +
        '<div id="measure-results" class="results"></div>' +
        '<div class="disclaimer">A phone-based check is for comparison and tuning, not a substitute for a professional alignment rack. Verify critical settings with a qualified shop.</div>'
      )
    ].join("");
  }

  function composeToe() {
    var axleStep = function (axle, index, label) {
      var w = state.wizards.toe;
      return panel(index,
        head(index, "toe", label + " tapes.", "Tape across like-side sidewalls at the front and rear of the tires. Values below are user-entered measurements.", [{ cls: "estimate", text: "GEOMETRY ESTIMATE" }]) +
        graphic("toe-plates.svg", "Toe plate tape geometry") +
        '<div class="split-layout"><div class="stack">' +
        '<div class="tape-row">' +
        toeField("wizards.toe.axle." + axle + ".f", "Front tape F (" + w.unit + ")") +
        toeField("wizards.toe.axle." + axle + ".r", "Rear tape R (" + w.unit + ")") +
        '</div><div class="status-line" id="' + axle + '-status">Enter both tapes to continue</div>' +
        '<div class="inline-actions"><button class="btn primary" type="button" data-action="lock-tape" data-axle="' + axle + '">Settle &amp; lock tapes</button>' +
        '<button class="btn ghost" type="button" data-action="retake-tape" data-axle="' + axle + '">Retake tapes</button></div>' +
        '</div><div class="stack"><div class="delta-card"><span class="mono-label">Δ = R − F</span><strong id="' + axle + '-delta">—</strong></div>' +
        '<div class="formula"><b>Per wheel ≈ atan(Δ / 2D)</b><br>Total ≈ 2 × per wheel.<br>D uses the ASSUMED size unless you override it.<br>Positive Δ means toe-in under this convention.</div></div></div>'
      );
    };

    return [
      panel(0,
        head(0, "toe", "Start with the tire.", "Wild assumption authorized: every vehicle has a factory tire size. We prefill an ASSUMED size from the vehicle profile — override it whenever you know better.", [{ cls: "provisional", text: "ASSUMED · NOT VERIFIED" }]) +
        graphic("toe-plates.svg", "Toe plate tape geometry") +
        '<div class="field-grid three">' +
        selectField("wizards.toe.unit", "Tape units", [["in", "inches"], ["mm", "millimetres"]]) +
        selectField("vehicle.assumedPreset", "Assumed-size preset", [["custom", "Custom / override"], ["miata", "Weekend Miata · ASSUMED 25.0 in"], ["silverado", "Silverado 2500HD · ASSUMED 33.0 in"], ["c300", "C300 · ASSUMED 26.0 in"]]) +
        inputField("vehicle.assumedTireSize", "Assumed factory tire size — override if known", { type: "number", attrs: 'min="1" step="0.1"' }) +
        inputField("wizards.toe.diameter.front", "Front D override (blank = assumed)", { type: "number", attrs: 'min="1" step="0.1"' }) +
        inputField("wizards.toe.diameter.rear", "Rear D override (blank = assumed)", { type: "number", attrs: 'min="1" step="0.1"' }) +
        '</div>' +
        '<div class="inline-actions"><button class="btn small ghost" type="button" data-action="toe-use-assumed">Use assumed size for both axles</button></div>' +
        '<div class="note warn"><b>NOT FACTORY-VERIFIED · NOT RACKED.</b> The ASSUMED factory tire size is a placeholder, not a manufacturer spec. Override with the actual sidewall diameter when known.</div>' +
        '<div class="note estimate"><b>Honest formula note.</b> We assume a taut tape across like-side sidewalls at separation D and symmetric left/right toe. Sidewall bulge, tape sag, camber, and asymmetry are not modelled. Treat the result as an estimate in 0.1° steps, not a rack-certified alignment.</div>'
      ),
      axleStep("front", 1, "Front"),
      axleStep("rear", 2, "Rear"),
      panel(3,
        head(3, "toe", "Toe estimate, per wheel and total.", "Both axles use the same simplified geometry. No yaw data was used to derive these numbers.", [{ cls: "estimate", text: "ESTIMATE" }, { cls: "provisional", text: "ASSUMED · NOT RACKED" }]) +
        '<div id="toe-results" class="results"></div>' +
        '<div class="formula">per-wheel ≈ atan((R − F) / (2 × D)); total ≈ 2 × per-wheel. Rounded to 0.1°. ' +
        'D is ASSUMED unless overridden. Not factory-verified and not a rack-certified alignment.</div>'
      )
    ].join("");
  }

  function composeMount() {
    return [
      panel(0,
        head(0, "mount", "Fit the arm first.", "Confirm the rigid mount geometry before testing repeatability. Extension figures are guides, not certified tolerances.", [{ cls: "estimate", text: "ARM GUIDE" }]) +
        '<div class="split-layout">' + graphic("wheel-camber.svg", "Wheel and arm fit reference") +
        '<div class="stack">' +
        selectField("wizards.mount.wheel", "Wheel diameter", [["13", '13"'], ["14", '14"'], ["15", '15"'], ["16", '16"'], ["17", '17"'], ["18", '18"'], ["19", '19"'], ["20", '20"'], ["21", '21"'], ["22", '22"'], ["24", '24" (truck)']]) +
        '<div class="readout-box"><span class="mono-label">ARM EXTENSION</span><strong class="mono-value" id="mount-arm">—</strong></div>' +
        '<div class="checklist">' + checkRow("collars", "Both collars locked", "Thumb wheels seated, not overtightened.") + '</div>' +
        '<div class="howto"><ol><li>Fit the phone in the rigid cradle.</li><li>Lock both collars to the guide mark.</li><li>Keep this fit for every test below.</li></ol></div>' +
        '</div></div>'
      ),
      panel(1,
        head(1, "mount", "Five refits.", "Remove and re-seat the mount five times. Each reading must settle, then be locked before the next refit.", [{ cls: "sim", text: "SIMULATED READINGS" }]) +
        '<div class="slot-row" id="mount-slots"></div>' +
        '<div class="trial-card"><div class="status-line sim" id="five-status">Seat the mount to begin refit 1</div>' +
        '<div class="trial-value" id="five-value">—</div>' +
        '<div class="inline-actions"><button class="btn primary" type="button" data-action="trial" data-trial="five">Start settle</button>' +
        '<button class="btn ghost" type="button" data-action="retake-trial" data-trial="five">Retake refit</button></div></div>' +
        '<div class="note"><b>What this checks.</b> Spread across five refits is a prototype repeatability signal, not a safety certification.</div>'
      ),
      panel(2,
        head(2, "mount", "Flip the mount.", "Reverse the mount orientation on the same wheel, then settle and lock the new reading.", [{ cls: "sim", text: "SIMULATED" }]) +
        '<div class="trial-card"><div class="status-line sim" id="flip-status">Flip the mount, then start the settle</div>' +
        '<div class="trial-value" id="flip-value">—</div>' +
        '<div class="inline-actions"><button class="btn primary" type="button" data-action="trial" data-trial="flip">Start settle</button>' +
        '<button class="btn ghost" type="button" data-action="retake-trial" data-trial="flip">Retake flip</button></div></div>' +
        '<div class="note"><b>Compare against the five-refit mean.</b> A large flip delta suggests the cradle reference is not stable.</div>'
      ),
      panel(3,
        head(3, "mount", "Flex check.", "Apply light, repeatable hand pressure to the arm. Settle, then lock the simulated response.", [{ cls: "sim", text: "SIMULATED" }]) +
        '<div class="trial-card"><div class="status-line sim" id="flex-status">Apply light flex, then start the settle</div>' +
        '<div class="trial-value" id="flex-value">—</div>' +
        '<div class="inline-actions"><button class="btn primary" type="button" data-action="trial" data-trial="flex">Start settle</button>' +
        '<button class="btn ghost" type="button" data-action="retake-trial" data-trial="flex">Retake flex</button></div></div>' +
        '<div class="note warn"><b>Prototype thresholds.</b> Flex limits below are heuristic. They are not validated tolerances for a commercial wheel mount.</div>'
      ),
      panel(4,
        head(4, "mount", "Bench check summary.", "Repeatability, flip stability, and flex response against explicitly provisional thresholds.", [{ cls: "provisional", text: "HEURISTIC LIMITS" }]) +
        '<div id="mount-results" class="results"></div>' +
        '<div class="disclaimer">Pass here means only that this prototype workflow completed. It is not a product certification or a substitute for mechanical inspection.</div>'
      )
    ].join("");
  }

  function composeYaw() {
    return [
      panel(0,
        head(0, "yaw", "Plan the drift test.", "A 30 second drift window followed by a cross-corner re-mount. The prototype clock runs accelerated and every reading is simulated.", [{ cls: "sim", text: "SIMULATED ×10 CLOCK" }]) +
        graphic("thrust-line.svg", "Vehicle reference and thrust line") +
        '<div class="field-grid">' +
        selectField("wizards.yaw.surface", "Surface", [["level", "Level, hard surface"], ["slope", "Known slope (record only)"], ["unknown", "Surface not verified"]]) +
        selectField("wizards.yaw.corner", "First corner", [["FL", "Front left"], ["FR", "Front right"], ["RL", "Rear left"], ["RR", "Rear right"]]) +
        '</div>' +
        '<div class="checklist">' + checkRow("plan-ack", "I understand the 30 s protocol", "The app will show 30 simulated seconds in about 3 seconds.") + '</div>' +
        '<div class="note"><b>No sequential-yaw toe claim.</b> This test decides whether the mount is stable enough to trust; it does not calculate toe.</div>'
      ),
      panel(1,
        head(1, "yaw", "30 second drift sample.", "Hold the phone still while the simulated clock advances. All values below are labelled SIMULATED.", [{ cls: "sim", text: "SIMULATED" }]) +
        '<div class="trial-card"><div class="yaw-clock" id="yaw-clock">00 / 30 s</div>' +
        '<div class="yaw-bar"><i id="yaw-bar-fill"></i></div>' +
        '<div class="trial-value" id="yaw-live">+0.0° SIM</div>' +
        '<div class="status-line sim" id="yaw-drift-status">Not started · simulated clock ×10</div>' +
        '<div class="inline-actions"><button class="btn primary" type="button" data-action="yaw-start">Start 30 s drift</button>' +
        '<button class="btn ghost" type="button" data-action="yaw-retake">Retake drift</button></div></div>'
      ),
      panel(2,
        head(2, "yaw", "Cross-corner re-mount.", "Move the phone to the opposite corner, refit to the same rigid arm, then settle and lock.", [{ cls: "sim", text: "SIMULATED" }]) +
        '<div class="trial-card"><div class="status-line sim" id="remount-status">Re-mount the phone, then start the settle</div>' +
        '<div class="trial-value" id="remount-value">—</div>' +
        '<div class="inline-actions"><button class="btn primary" type="button" data-action="yaw-remount">Start settle</button>' +
        '<button class="btn ghost" type="button" data-action="yaw-retake-remount">Retake re-mount</button></div></div>' +
        '<div class="note"><b>Why this exists.</b> A stable mount should not change its reference when moved across the car. The delta is checked against a prototype threshold.</div>'
      ),
      panel(3,
        head(3, "yaw", "Go / no-go decision.", "Decision uses two heuristic limits: max |drift| ≤ 0.4° and re-mount delta ≤ 0.5°. Neither is a validated product tolerance.", [{ cls: "provisional", text: "HEURISTIC LIMITS" }]) +
        '<div class="metric-grid" id="yaw-metrics"></div>' +
        '<div class="decision-card" id="yaw-decision"></div>' +
        '<div class="checklist">' + checkRow("yaw-accept", "Acknowledge this decision", "Record it in the data sheet and session history.") + '</div>' +
        '<div id="yaw-sheet-brief"></div>'
      ),
      panel(4,
        head(4, "yaw", "Decision data sheet.", "Complete simulated record for this run. Save it to the session ledger when satisfied.", [{ cls: "sim", text: "SIMULATED DATA" }]) +
        '<div id="yaw-results" class="results"></div>' +
        '<div class="disclaimer">All numeric drift values are SIMULATED in this static prototype. The go/no-go rule is a workflow exercise, not safety or alignment certification.</div>'
      )
    ].join("");
  }

  function composeSpec() {
    return [
      panel(0,
        head(0, "spec", "Vehicle identity.", "This profile is a local draft. Nothing here is decoded from a VIN or verified against factory data.", [{ cls: "provisional", text: "NO FACTORY CLAIM" }]) +
        '<div class="field-grid">' +
        inputField("vehicle.name", "Vehicle name") +
        inputField("vehicle.year", "Year", { type: "number", attrs: 'min="1950" max="2030"' }) +
        inputField("vehicle.model", "Make / model") +
        inputField("vehicle.vin", "VIN (optional, for your records)") +
        '</div>' +
        '<div class="note"><b>Seeded from markup.</b> Pre-filled form values are read into the single JS state object on load, so the profile and the fields agree before you type.</div>'
      ),
      panel(1,
        head(1, "spec", "Provisional target set.", "Every number below is a user target. Presets are provisional aftermarket-style examples, never factory-verified specs.", [{ cls: "provisional", text: "PROVISIONAL TARGETS" }]) +
        selectField("vehicle.preset", "Example preset", [["custom", "Custom / as entered"], ["miata", "Weekend Miata (PROVISIONAL)"], ["silverado", "Silverado 2500HD (PROVISIONAL · aftermarket target)"], ["c300", "C300 (PROVISIONAL)"]]) +
        selectField("vehicle.assumedPreset", "Assumed tire-size preset", [["custom", "Custom / override"], ["miata", "Weekend Miata · ASSUMED 25.0 in"], ["silverado", "Silverado 2500HD · ASSUMED 33.0 in"], ["c300", "C300 · ASSUMED 26.0 in"]]) +
        '<div class="field-grid three">' +
        inputField("vehicle.frontCamber", "Front camber target °", { type: "number", attrs: 'step="0.1"' }) +
        inputField("vehicle.rearCamber", "Rear camber target °", { type: "number", attrs: 'step="0.1"' }) +
        inputField("vehicle.caster", "Caster target ° (approx)", { type: "number", attrs: 'step="0.1"' }) +
        inputField("vehicle.frontToe", "Front toe target °", { type: "number", attrs: 'step="0.1"' }) +
        inputField("vehicle.rearToe", "Rear toe target °", { type: "number", attrs: 'step="0.1"' }) +
        inputField("vehicle.assumedTireSize", "Assumed factory tire size — override if known", { type: "number", attrs: 'min="1" step="0.1"' }) +
        inputField("vehicle.tireDiameter", "Tire diameter mirror (linked)", { type: "number", attrs: 'min="1" step="0.1"' }) +
        '</div>' +
        '<div class="checklist">' + checkRow("spec-ack", "These are provisional user targets", "I am not claiming they are factory-verified alignment specs or a verified tire size.") + '</div>' +
        '<div class="note warn"><b>Assumption, not a fact.</b> Zach authorized a wild assumption that every vehicle has a factory tire size. The prefill above is <b>ASSUMED · NOT FACTORY-VERIFIED</b> and is shared with the toe calculator; override it whenever the real sidewall size is known. Caster from a ±20° steer sweep remains approximate and unvalidated.</div>'
      ),
      panel(2,
        head(2, "spec", "Axle layout.", "Thrust reference depends on axle architecture. Record the layout as a provisional assumption.", [{ cls: "provisional", text: "ASSUMPTION" }]) +
        graphic("thrust-line.svg", "Solid axle and thrust line reference") +
        '<div class="field-grid three">' +
        selectField("vehicle.axle", "Rear axle layout", [["independent", "Independent (provisional)"], ["solid", "Solid axle (provisional)"]]) +
        inputField("vehicle.trackFront", "Front track width", { type: "number", attrs: 'min="1" step="0.1"' }) +
        inputField("vehicle.trackRear", "Rear track width", { type: "number", attrs: 'min="1" step="0.1"' }) +
        '</div>' +
        '<div class="checklist">' + checkRow("spec-geometry-ack", "No factory spec is being claimed", "Track and thrust entries are user-provided assumptions.") + '</div>'
      ),
      panel(3,
        head(3, "spec", "Provisional profile saved locally.", "Review the draft before appending it to session history.", [{ cls: "provisional", text: "PROVISIONAL" }]) +
        '<div id="spec-results" class="results"></div>' +
        '<div class="disclaimer">Factory specifications were not consulted or verified. Confirm all alignment targets with the vehicle manufacturer or a qualified alignment provider.</div>'
      )
    ].join("");
  }

  function composeWizard(task) {
    switch (task) {
      case "calibrate": return composeCalibrate();
      case "measure": return composeMeasure();
      case "toe": return composeToe();
      case "mount": return composeMount();
      case "yaw": return composeYaw();
      case "spec": return composeSpec();
    }
    return "";
  }

  /* ---------- painting from state ---------- */

  function paintHub() {
    $$(".task-card").forEach(function (card) {
      var t = card.getAttribute("data-task");
      card.classList.toggle("active", t === state.task);
      var w = state.wizards[t];
      var badge = $('[data-task-state="' + t + '"]');
      if (!badge) return;
      if (w.saved) { badge.textContent = "SAVED"; badge.setAttribute("data-level", "saved"); }
      else if (w.step > 0) { badge.textContent = "IN PROGRESS"; badge.setAttribute("data-level", "progress"); }
      else { badge.textContent = "READY"; badge.setAttribute("data-level", ""); }
    });
  }

  function paintWorkspaceHeader(meta) {
    $("#workspace-title").textContent = meta.name + " · guided workspace";
    $("#workspace-sub").textContent = meta.sub + " Continue unlocks only when the current step's evidence is present.";
    $("#task-badge").textContent = meta.badge;
  }

  function paintRail(task, meta) {
    var w = state.wizards[task];
    $("#rail-task-name").textContent = meta.name;
    $("#step-list").innerHTML = meta.steps.map(function (name, i) {
      var cls = i < w.step ? "done" : i === w.step ? "active" : "locked";
      var glyph = i < w.step ? "✓" : i === w.step ? String(i + 1) : "·";
      return '<li data-goto-step="' + i + '" class="' + cls + '"' + (i === w.step ? ' aria-current="step"' : "") +
        ' title="' + esc(i <= w.step ? "Go to this step" : "Locked until reached") + '"><span class="dot">' + glyph +
        '</span><span>' + esc(name) + '</span></li>';
    }).join("");
    var pct = Math.round((w.step / Math.max(1, meta.steps.length - 1)) * 100);
    $("#step-counter").textContent = "STEP " + (w.step + 1) + " OF " + meta.steps.length;
    $("#progress-fill").style.width = pct + "%";
    $("#progress").setAttribute("aria-valuenow", String(pct));
    $("#rail-vehicle").textContent = (state.vehicle.name || "").trim() || "No vehicle set";
    $("#rail-wheel").textContent = "Wheel " + (state.wizards.measure.wheel || "—") + '"';
    $("#rail-mode").textContent = "SIMULATED where noted";
  }

  function paintNav(task, meta) {
    var w = state.wizards[task];
    var last = w.step === meta.steps.length - 1;
    $("#back-btn").disabled = w.step === 0;
    $("#next-btn").disabled = !panelReady(task, w.step);
    $("#next-btn").textContent = last ? (w.saved ? "Saved ✓" : "Save session ✓") : "Continue →";
    $("#nav-hint").textContent = gateHint(task, w.step, w.saved);
    $("#workspace-notice").textContent = state.view.notice || "";
  }

  function paintHistory() {
    var table = $("#session-table");
    var header = '<div class="session-row session-header"><span>SESSION</span><span>TASK</span><span>VEHICLE</span><span>DATE</span><span>STATUS</span></div>';
    if (state.history.length === 0) {
      table.innerHTML = header + '<div class="session-row empty"><span>No sessions yet — complete any wizard to see it here.</span></div>';
    } else {
      table.innerHTML = header + state.history.map(function (s) {
        return '<div class="session-row"><span>' + esc(s.id) + '</span><span>' + esc(s.task) + '</span><span>' +
          esc(s.vehicle) + '</span><span>' + esc(s.date) + '</span><span class="ok">' + esc(s.status) + '</span></div>';
      }).join("");
    }
    var count = state.view.sessionCounter;
    $("#session-count").textContent = count + (count === 1 ? " SESSION" : " SESSIONS");
  }

  function syncFields() {
    $$("[data-field]").forEach(function (el) {
      var value = getPath(state, el.getAttribute("data-field"));
      if (value === undefined) return;
      if (el.type === "checkbox") {
        if (el.checked !== !!value) el.checked = !!value;
      } else if (document.activeElement !== el && el.value !== String(value)) {
        el.value = String(value);
      }
    });
    $$("[data-toe-field]").forEach(function (el) {
      var value = getPath(state, el.getAttribute("data-toe-field"));
      if (document.activeElement !== el && el.value !== String(value)) el.value = String(value == null ? "" : value);
    });
    $$("[data-mode]").forEach(function (el) {
      var val = !!state.wizards.measure.modes[el.getAttribute("data-mode")];
      if (el.checked !== val) el.checked = val;
    });
    $$("[data-check]").forEach(function (el) {
      var val = !!state.wizards.measure.checks[Number(el.getAttribute("data-check"))];
      if (el.checked !== val) el.checked = val;
    });
    $$('input[data-action="collars"]').forEach(function (el) { if (el.checked !== state.wizards.mount.collars) el.checked = state.wizards.mount.collars; });
    $$('input[data-action="plan-ack"]').forEach(function (el) { if (el.checked !== state.wizards.yaw.planAck) el.checked = state.wizards.yaw.planAck; });
    $$('input[data-action="yaw-accept"]').forEach(function (el) { if (el.checked !== state.wizards.yaw.decisionAccepted) el.checked = state.wizards.yaw.decisionAccepted; });
    $$('input[data-action="spec-ack"]').forEach(function (el) { if (el.checked !== state.vehicle.specAck) el.checked = state.vehicle.specAck; });
    $$('input[data-action="spec-geometry-ack"]').forEach(function (el) { if (el.checked !== state.vehicle.geometryAck) el.checked = state.vehicle.geometryAck; });
    var cw = state.wizards.calibrate;
    var calChecks = {
      "cal-surface-flat": cw.surface.flat, "cal-surface-level": cw.surface.level, "cal-surface-nonmetal": cw.surface.nonmetal,
      "cal-seat-flatBack": cw.seating.flatBack, "cal-seat-bumpSeated": cw.seating.bumpSeated, "cal-seat-nomagnets": cw.seating.noMagnets,
      "cal-decision-ack": cw.decisionAccepted
    };
    Object.keys(calChecks).forEach(function (action) {
      $$('input[data-action="' + action + '"]').forEach(function (el) { if (el.checked !== calChecks[action]) el.checked = calChecks[action]; });
    });
  }

  function setStatus(id, text, cls) {
    var el = $("#" + id);
    if (!el) return;
    el.textContent = text;
    el.className = "status-line" + (cls ? " " + cls : "");
  }

  function syncMeasure(w) {
    var d = Number(w.wheel);
    var armLabel = $("#arm-label");
    if (armLabel) armLabel.textContent = 'Ø ' + d + '"';
    var ext = (d * 25.4 / 2).toFixed(0);
    if ($("#arm-ext")) $("#arm-ext").textContent = ext + " mm / side";
    if ($("#tick-row")) {
      var ticks = Math.min(12, Math.max(4, Math.round(d / 2)));
      $("#tick-row").innerHTML = Array.from({ length: 12 }, function (_, i) { return "<i class='" + (i < ticks ? "on" : "") + "'></i>"; }).join("");
    }
    var count = w.checks.filter(Boolean).length;
    setStatus("setup-status", count === 3 ? "✓ Setup looks good — ready to calibrate" : count + " of 3 checked", count === 3 ? "ok" : "");

    var calDial = $("#cal-dial"), calValue = $("#cal-value"), sensorStatus = $("#sensor-status");
    if (calDial) calDial.classList.toggle("done", w.calibrated);
    if (calValue) calValue.textContent = w.calibrated ? "0.0" : "—";
    if (sensorStatus) {
      sensorStatus.className = "sensor-status" + (w.calibrated ? " ready" : "");
      sensorStatus.innerHTML = '<span class="pulse"></span>' + (w.calibrated ? "Simulated baseline zeroed — ready to measure" :
        (state.view.timers.cal ? "Measuring simulated baseline…" : "Waiting to start"));
    }
    var calBtn = $('[data-action="cal-start"]');
    if (calBtn) { calBtn.disabled = !!state.view.timers.cal; calBtn.textContent = w.calibrated ? "Recalibrate" : "Start calibration"; }

    $$(".corner").forEach(function (c) {
      var k = c.getAttribute("data-corner");
      var key = CORNERS[w.cornerIndex];
      c.classList.toggle("active", k === key && w.corners[k] === null);
      c.classList.toggle("locked", w.corners[k] !== null);
      $(".corner-value", c).textContent = w.corners[k] || "—";
    });

    var key = CORNERS[w.cornerIndex];
    if (w.step === 4 && key && w.corners[key] === null && !w.settled && !state.view.timers.measure) startMeasureSim();
    if ($("#live-corner")) $("#live-corner").textContent = key ? CORNER_NAMES[key] : "ALL DONE";
    if ($("#live-angle")) $("#live-angle").textContent = w.live === null ? "+0.0" : signed(w.live, 1);
    if ($("#gauge-needle")) $("#gauge-needle").style.transform = "rotate(" + ((w.live || 0) * 12) + "deg)";
    if ($("#stability")) {
      $("#stability").className = "stability" + (w.settled ? " ready" : "");
      $("#stability-text").textContent = !key ? "All four corners locked" :
        w.settled ? "✓ Reading settled — lock it in" : "Hold still — simulated reading unsettled";
    }
    if ($("#lock-btn")) $("#lock-btn").disabled = !(key && w.settled && w.corners[key] === null);
    if ($("#retake-btn")) $("#retake-btn").disabled = !key || w.corners[key] !== null;

    if ($("#measure-results")) {
      var rows = CORNERS.map(function (k) {
        var v = w.corners[k] || "—";
        var n = Number.parseFloat(v);
        var inSpec = isFinite(n) && Math.abs(n) <= 1;
        return '<div class="result-row"><div class="rname">' + CORNER_NAMES[k] +
          '<small>SIMULATED CAMBER · user target 0.0° ±1.0°</small></div><div class="rvalue">' + esc(v) +
          '</div><div class="badge ' + (inSpec ? "in" : "out") + '">' + (inSpec ? "IN USER RANGE" : "REVIEW") + '</div></div>';
      }).join("");
      var modes = Object.keys(w.modes).filter(function (k) { return w.modes[k]; }).join(", ") || "none";
      $("#measure-results").innerHTML = rows + '<div class="note"><b>Notes:</b> ' + esc(modes) +
        '. Toe was not measured here; caster and thrust claims remain approximate or provisional.</div>';
    }
  }

  function syncToe(w) {
    ["front", "rear"].forEach(function (axle) {
      var a = w.axle[axle];
      var calc = tapeCalc(axle);
      var deltaEl = $("#" + axle + "-delta");
      if (deltaEl) deltaEl.textContent = calc ? signed(calc.delta, 1) + " " + w.unit : "—";
      var status = "Enter both tapes to continue";
      var cls = "";
      if (!isNum(a.f) || !isNum(a.r)) status = "Enter both tape distances";
      else if (!tapeValid(axle)) status = "Δ too large for D — check units and tire diameter";
      else if (state.view.timers.toe && state.view.toeAxle === axle) { status = "SETTLING TAPE GEOMETRY · SIMULATED"; cls = "sim"; }
      else if (a.settled && !a.locked) { status = "✓ Geometry settled — lock the tapes"; cls = "ok"; }
      else if (a.locked) { status = "✓ Tapes locked — retake to replace"; cls = "ok"; }
      setStatus(axle + "-status", status, cls);
      var lock = $('[data-action="lock-tape"][data-axle="' + axle + '"]');
      if (lock) {
        lock.disabled = a.locked || !tapeValid(axle) || (!!state.view.timers.toe && state.view.toeAxle === axle);
        lock.textContent = a.locked ? "Tapes locked" : a.settled ? "Lock tapes" : "Settle & lock tapes";
      }
      var retake = $('[data-action="retake-tape"][data-axle="' + axle + '"]');
      if (retake) retake.disabled = !a.locked && !a.settled;
    });

    if ($("#toe-results")) {
      var rows = ["front", "rear"].map(function (axle) {
        var c = tapeCalc(axle);
        var label = axle === "front" ? "FRONT AXLE" : "REAR AXLE";
        var dInfo = effectiveDiameter(axle);
        var dText = dInfo.value > 0 ? fmt(dInfo.value, 1) + " " + w.unit + " " + (dInfo.assumed ? "ASSUMED" : "OVERRIDE") : "—";
        return '<div class="result-row"><div class="rname">' + label +
          '<small>Δ ' + (c ? signed(c.delta, 1) + " " + w.unit : "—") + ' · D ' + dText + '</small></div>' +
          '<div class="rvalue">' + (c ? "per " + signed(c.per, 1) + "° / total " + signed(c.total, 1) + "°" : "—") +
          '</div><div class="badge neutral">' + (c && c.assumed ? "ASSUMED EST." : "ESTIMATE") + '</div></div>';
      }).join("");
      $("#toe-results").innerHTML = rows;
    }
  }

  function paintMountTrial(kind, obj, label) {
    var mw = state.wizards.mount;
    var allFiveDone = kind === "five" && mw.five.length >= 5;
    var valueEl = $("#" + kind + "-value");
    var btn = document.querySelector('[data-action="trial"][data-trial="' + kind + '"]');
    var retake = document.querySelector('[data-action="retake-trial"][data-trial="' + kind + '"]');
    var running = state.view.timers.mount && state.view.mountTrialKind === kind;
    var text, cls;
    if (allFiveDone && !obj.locked) { text = "✓ All five refits captured — retake to replace the last"; cls = "ok"; }
    else if (obj.locked) { text = "✓ " + label + " locked — retake to replace"; cls = "ok"; }
    else if (running) { text = "SETTLING · SIMULATED READING"; cls = "sim"; }
    else if (obj.settled) { text = "✓ Reading settled — lock " + label; cls = "ok"; }
    else { text = "Seat the mount, then settle " + label; cls = "sim"; }
    setStatus(kind + "-status", text, cls);
    if (valueEl) {
      valueEl.textContent = obj.live === null ? "—" : angle(obj.live) + (obj.locked ? "" : " SIM");
      valueEl.className = "trial-value" + (obj.locked ? " locked" : "");
    }
    if (btn) {
      btn.disabled = allFiveDone || !!running || obj.locked;
      btn.textContent = allFiveDone ? "Five captured" : obj.locked ? "Locked" : obj.settled ? "Lock " + label : "Start settle";
    }
    if (retake) retake.disabled = !obj.locked && !obj.settled && !running && !allFiveDone;
  }

  function syncMount(w) {
    var d = Number(w.wheel);
    if ($("#mount-arm")) $("#mount-arm").textContent = (d * 25.4 / 2).toFixed(0) + " mm / side";
    if ($("#mount-slots")) {
      $("#mount-slots").innerHTML = Array.from({ length: 5 }, function (_, i) {
        var filled = i < w.five.length;
        var active = i === w.five.length && w.five.length < 5;
        return '<div class="slot' + (filled ? " filled" : "") + (active ? " active" : "") + '"><span>REFIT ' + (i + 1) +
          '</span><strong>' + (filled ? angle(w.five[i]) : "—") + '</strong></div>';
      }).join("");
    }
    paintMountTrial("five", w.trial, "refit " + (w.five.length + 1));
    paintMountTrial("flip", w.flip, "flip");
    paintMountTrial("flex", w.flex, "flex");

    if ($("#mount-results")) {
      var v = mountVerdict();
      if (!v) {
        $("#mount-results").innerHTML = '<div class="result-row"><div class="rname">Bench check incomplete</div><div class="rvalue">—</div><div class="badge out">GATED</div></div>';
        return;
      }
      var badge = v.pass ? "PASS*" : v.warn ? "CHECK*" : "FAIL*";
      var cls = v.pass ? "in" : v.warn ? "neutral" : "out";
      $("#mount-results").innerHTML =
        '<div class="metric-grid"><div class="metric"><span>FIVE-REFIT SPREAD</span><strong class="' + (v.spread <= 0.4 ? "acid" : "magenta") + '">' + fmt(v.spread, 1) + '°</strong></div>' +
        '<div class="metric"><span>FLIP Δ FROM MEAN</span><strong class="' + (v.flipDelta <= 0.5 ? "acid" : "magenta") + '">' + fmt(v.flipDelta, 1) + '°</strong></div>' +
        '<div class="metric"><span>FLEX Δ FROM MEAN</span><strong class="' + (v.flexDelta <= 0.3 ? "acid" : "magenta") + '">' + fmt(v.flexDelta, 1) + '°</strong></div></div>' +
        '<div class="result-row"><div class="rname">Overall bench verdict<small>*Prototype limits: spread ≤0.4°, flip Δ ≤0.5°, flex Δ ≤0.3°</small></div>' +
        '<div class="rvalue">' + esc(badge) + '</div><div class="badge ' + cls + '">' + esc(v.pass ? "GO" : v.warn ? "CAUTION" : "NO-GO") + '</div></div>' +
        '<div class="note warn"><b>Not a certification.</b> These thresholds are heuristic and unvalidated.</div>';
    }
  }

  function paintYawTick() {
    var w = state.wizards.yaw;
    if ($("#yaw-clock")) $("#yaw-clock").textContent = String(w.elapsed).padStart(2, "0") + " / 30 s";
    if ($("#yaw-bar-fill")) $("#yaw-bar-fill").style.width = Math.min(100, (w.elapsed / 30) * 100) + "%";
    if ($("#yaw-live")) {
      var last = w.drift.length ? w.drift[w.drift.length - 1] : 0;
      $("#yaw-live").textContent = signed(last, 1) + "° SIM";
    }
    if ($("#yaw-drift-status")) {
      $("#yaw-drift-status").className = "status-line sim";
      $("#yaw-drift-status").textContent = state.view.yawRunning ? "RUNNING · SIMULATED ×10 CLOCK" :
        w.driftDone ? "✓ 30 simulated seconds captured" : w.elapsed > 0 ? "PAUSED · resume or retake" : "Not started · simulated clock ×10";
    }
    var btn = $('[data-action="yaw-start"]');
    if (btn) {
      btn.disabled = w.driftDone || state.view.yawRunning;
      btn.textContent = w.driftDone ? "Drift complete" : w.elapsed > 0 ? "Resume 30 s drift" : "Start 30 s drift";
    }
    var retake = $('[data-action="yaw-retake"]');
    if (retake) retake.disabled = !w.driftDone && w.elapsed === 0;
  }

  function yawSheetMarkup() {
    var w = state.wizards.yaw;
    var d = yawDecision();
    var rows = [
      ["Protocol", "30 s drift + cross-corner re-mount"],
      ["Surface", w.surface || "—"],
      ["First corner", w.corner || "—"],
      ["Drift samples", String(w.drift.length)],
      ["Max |drift|", d ? fmt(d.max, 1) + "° SIM" : "—"],
      ["Mean |drift|", d ? fmt(d.mean, 1) + "° SIM" : "—"],
      ["Re-mount reading", w.remount.locked ? angle(w.remount.live) + " SIM" : "—"],
      ["Re-mount delta", d ? fmt(d.delta, 1) + "° SIM" : "—"],
      ["Go / no-go", d ? (d.go ? "GO" : "NO-GO") : "GATED"]
    ].map(function (pair) {
      return "<tr><th>" + esc(pair[0]) + "</th><td>" + esc(pair[1]) + "</td></tr>";
    }).join("");
    return '<table class="data-sheet"><tbody>' + rows + '</tbody></table>';
  }

  function syncYaw(w) {
    paintYawTick();
    var remountRunning = state.view.timers.yawRemount && state.view.mountTrialKind === "yaw-remount";
    var text, cls;
    if (w.remount.locked) { text = "✓ Re-mount locked — retake to replace"; cls = "ok"; }
    else if (remountRunning) { text = "SETTLING · SIMULATED READING"; cls = "sim"; }
    else if (w.remount.settled) { text = "✓ Reading settled — lock the re-mount"; cls = "ok"; }
    else { text = "Re-mount the phone, then start the settle"; cls = "sim"; }
    setStatus("remount-status", text, cls);
    if ($("#remount-value")) {
      $("#remount-value").textContent = w.remount.live === null ? "—" : angle(w.remount.live) + (w.remount.locked ? "" : " SIM");
      $("#remount-value").className = "trial-value" + (w.remount.locked ? " locked" : "");
    }
    var btn = $('[data-action="yaw-remount"]');
    if (btn) {
      btn.disabled = !!remountRunning || w.remount.locked;
      btn.textContent = w.remount.locked ? "Locked" : w.remount.settled ? "Lock re-mount" : "Start settle";
    }
    var retake = $('[data-action="yaw-retake-remount"]');
    if (retake) retake.disabled = !w.remount.locked && !w.remount.settled && !remountRunning;

    var d = yawDecision();
    if ($("#yaw-metrics")) {
      $("#yaw-metrics").innerHTML =
        '<div class="metric"><span>MAX |DRIFT| · SIM</span><strong class="' + (d && d.max <= 0.4 ? "acid" : "magenta") + '">' + (d ? fmt(d.max, 1) + "°" : "—") + '</strong></div>' +
        '<div class="metric"><span>RE-MOUNT Δ · SIM</span><strong class="' + (d && d.delta <= 0.5 ? "acid" : "magenta") + '">' + (d ? fmt(d.delta, 1) + "°" : "—") + '</strong></div>' +
        '<div class="metric"><span>LIMITS · PROTOTYPE</span><strong class="cyan">0.4° / 0.5°</strong></div>';
    }
    if ($("#yaw-decision")) {
      $("#yaw-decision").className = "decision-card" + (d ? (d.go ? " go" : " no-go") : "");
      $("#yaw-decision").innerHTML = '<span class="mono-label"> DECISION · ' + (d ? "PROTOTYPE HEURISTIC" : "GATED") + '</span>' +
        '<strong>' + (d ? (d.go ? "GO" : "NO-GO") : "AWAITING DATA") + '</strong>' +
        '<span class="fineprint">' + (d ? "Max drift and re-mount delta were compared with provisional limits." : "Complete drift and re-mount first.") + '</span>';
    }
    if ($("#yaw-sheet-brief")) $("#yaw-sheet-brief").innerHTML = yawSheetMarkup();
    if ($("#yaw-results")) {
      $("#yaw-results").innerHTML =
        '<div class="result-row"><div class="rname">Yaw decision<small>30 s drift + cross-corner re-mount · SIMULATED</small></div>' +
        '<div class="rvalue">' + (d ? (d.go ? "GO" : "NO-GO") : "—") + '</div><div class="badge ' + (d && d.go ? "in" : "out") + '">' + (d && d.go ? "GO" : "REVIEW") + '</div></div>' +
        yawSheetMarkup();
    }
  }

  function syncSpec() {
    var presetNote = $('[data-field="vehicle.preset"]');
    if (presetNote) presetNote.setAttribute("aria-label", "Example preset — provisional, not factory data");
    if ($("#spec-results")) {
      var rows = [
        ["Vehicle", (state.vehicle.year || "—") + " " + (state.vehicle.model || "—")],
        ["Rear axle", state.vehicle.axle === "solid" ? "Solid axle (provisional)" : "Independent (provisional)"],
        ["Front camber target", signed(state.vehicle.frontCamber, 1) + "° PROVISIONAL"],
        ["Rear camber target", signed(state.vehicle.rearCamber, 1) + "° PROVISIONAL"],
        ["Caster target", signed(state.vehicle.caster, 1) + "° APPROX · UNVALIDATED"],
        ["Front toe target", signed(state.vehicle.frontToe, 1) + "° PROVISIONAL"],
        ["Rear toe target", signed(state.vehicle.rearToe, 1) + "° PROVISIONAL"],
        ["Assumed factory tire size", (state.vehicle.assumedTireSize || "—") + " ASSUMED · NOT FACTORY-VERIFIED"],
        ["Track front / rear", (state.vehicle.trackFront || "—") + " / " + (state.vehicle.trackRear || "—")]
      ].map(function (pair) {
        return '<div class="result-row"><div class="rname">' + esc(pair[0]) +
          '</div><div class="rvalue">' + esc(pair[1]) + '</div><div class="badge neutral">PROVISIONAL</div></div>';
      }).join("");
      $("#spec-results").innerHTML = rows;
    }
  }

  function paintCalTick() {
    var w = state.wizards.calibrate;
    if ($("#cal-clock")) $("#cal-clock").textContent = String(w.elapsed).padStart(2, "0") + " / 30 s";
    if ($("#cal-bar-fill")) $("#cal-bar-fill").style.width = Math.min(100, (w.elapsed / 30) * 100) + "%";
    if ($("#cal-live")) {
      var last = w.drift.length ? w.drift[w.drift.length - 1] : 0;
      $("#cal-live").textContent = signed(last, 1) + "° SIM";
    }
    if ($("#cal-drift-status")) {
      $("#cal-drift-status").className = "status-line sim";
      $("#cal-drift-status").textContent = state.view.calibrateDriftRunning ? "RUNNING · SIMULATED ×10 CLOCK" :
        w.driftDone ? "✓ 30 simulated seconds captured" : w.elapsed > 0 ? "PAUSED · resume or retake" : "Not started · simulated clock ×10";
    }
    var btn = $('[data-action="cal-drift-start"]');
    if (btn) {
      btn.disabled = w.driftDone || state.view.calibrateDriftRunning;
      btn.textContent = w.driftDone ? "Drift complete" : w.elapsed > 0 ? "Resume 30 s drift" : "Start 30 s drift";
    }
    var retake = $('[data-action="cal-drift-retake"]');
    if (retake) retake.disabled = !w.driftDone && w.elapsed === 0;
  }

  function calSheetMarkup() {
    var w = state.wizards.calibrate;
    var d = calibrationDecision();
    var rows = [
      ["Mode", "Single phone · rigid mount"],
      ["Surface", "Flat / level / non-metallic"],
      ["Phone seating", "Flat back / bump seated / no magnets"],
      ["Zero / sync", w.zero.locked ? angle(w.zero.live) + " SIM" : "GATED"],
      ["Drift samples", String(w.drift.length) + " · SIMULATED"],
      ["Max |drift|", d ? fmt(d.max, 1) + "° SIM" : "—"],
      ["Mean |drift|", d ? fmt(d.mean, 1) + "° SIM" : "—"],
      ["Prototype limit", "≤ 0.25°"],
      ["Go / no-go", d ? (d.go ? "GO" : "NO-GO") : "GATED"],
      ["Two-device mode", "DORMANT FRAMEWORK ONLY"]
    ].map(function (pair) {
      return "<tr><th>" + esc(pair[0]) + "</th><td>" + esc(pair[1]) + "</td></tr>";
    }).join("");
    return '<table class="data-sheet"><tbody>' + rows + '</tbody></table>';
  }

  function syncCalibrate() {
    var w = state.wizards.calibrate;
    paintCalTick();
    var running = !!state.view.timers.calZero;
    var text, cls;
    if (w.zero.locked) { text = "✓ Zero / sync locked — retake to replace"; cls = "ok"; }
    else if (running) { text = "SETTLING · SIMULATED READING"; cls = "sim"; }
    else if (w.zero.settled) { text = "✓ Reading settled — lock the zero"; cls = "ok"; }
    else { text = "Start the simulated zero / sync"; cls = "sim"; }
    setStatus("cal-zero-status", text, cls);
    if ($("#cal-zero-value")) {
      $("#cal-zero-value").textContent = w.zero.live === null ? "—" : angle(w.zero.live) + (w.zero.locked ? "" : " SIM");
      $("#cal-zero-value").className = "trial-value" + (w.zero.locked ? " locked" : "");
    }
    var zeroBtn = $('[data-action="cal-zero"]');
    if (zeroBtn) {
      zeroBtn.disabled = running || w.zero.locked;
      zeroBtn.textContent = w.zero.locked ? "Locked" : w.zero.settled ? "Lock zero" : "Start settle";
    }
    var zeroRetake = $('[data-action="cal-zero-retake"]');
    if (zeroRetake) zeroRetake.disabled = !w.zero.locked && !w.zero.settled && !running;

    var d = calibrationDecision();
    if ($("#cal-metrics")) {
      $("#cal-metrics").innerHTML =
        '<div class="metric"><span>LOCKED ZERO · SIM</span><strong class="cyan">' + (w.zero.locked ? angle(w.zero.live) : "—") + '</strong></div>' +
        '<div class="metric"><span>MAX |DRIFT| · SIM</span><strong class="' + (d && d.go ? "acid" : "magenta") + '">' + (d ? fmt(d.max, 1) + "°" : "—") + '</strong></div>' +
        '<div class="metric"><span>LIMIT · PROTOTYPE</span><strong>0.25°</strong></div>';
    }
    if ($("#cal-decision")) {
      $("#cal-decision").className = "decision-card" + (d ? (d.go ? " go" : " no-go") : "");
      $("#cal-decision").innerHTML = '<span class="mono-label"> DECISION · SINGLE PHONE</span>' +
        '<strong>' + (d ? (d.go ? "GO" : "NO-GO") : "AWAITING DATA") + '</strong>' +
        '<span class="fineprint">' + (d ? "Max simulated drift compared with a provisional limit. Two-device together-calibration remains dormant." : "Lock the zero and complete the 30 s sample first.") + '</span>';
    }
    if ($("#cal-sheet-brief")) $("#cal-sheet-brief").innerHTML = calSheetMarkup();
    if ($("#cal-results")) {
      $("#cal-results").innerHTML =
        '<div class="result-row"><div class="rname">Single-phone calibration<small>SIMULATED · not factory-verified · not rack-verified</small></div>' +
        '<div class="rvalue">' + (d ? (d.go ? "GO" : "NO-GO") : "—") + '</div><div class="badge ' + (d && d.go ? "in" : "out") + '">' + (d && d.go ? "GO" : "REVIEW") + '</div></div>' +
        calSheetMarkup();
    }
  }

  function syncWizard(task) {
    var w = state.wizards[task];
    if (task === "calibrate") syncCalibrate();
    if (task === "measure") syncMeasure(w);
    else if (task === "toe") syncToe(w);
    else if (task === "mount") syncMount(w);
    else if (task === "yaw") syncYaw(w);
    else if (task === "spec") syncSpec();
  }

  function render() {
    var task = state.task;
    var meta = state.tasks[task];
    paintHub();
    paintWorkspaceHeader(meta);
    paintRail(task, meta);
    paintNav(task, meta);
    paintHistory();
    if (state.view.renderedTask !== task) {
      $("#panel-stack").innerHTML = composeWizard(task);
      state.view.renderedTask = task;
    }
    $$(".step-panel").forEach(function (p) { p.classList.toggle("active", Number(p.getAttribute("data-panel")) === state.wizards[task].step); });
    syncFields();
    syncWizard(task);
  }

  /* ---------- simulated timers ---------- */

  function startMeasureSim() {
    var w = state.wizards.measure;
    var key = CORNERS[w.cornerIndex];
    if (!key || w.corners[key] !== null || w.settled || state.view.timers.measure) return;
    clearTimer("measure");
    w.settled = false;
    w.live = null;
    if (!sensor.active) {
        w.live = null;
        w.status = "SENSOR ERROR: PLEASE ALLOW SENSOR ACCESS";
        render();
        return;
    }
    var target = round1(sensor.beta - sensor.zeroBeta);
    var ticks = 0;
    var handle = setInterval(function () {
      ticks++;
      var settle = Math.min(1, ticks / 18);
      var rawLive = round1(sensor.beta - sensor.zeroBeta);
      var value = rawLive;
      w.live = round1(value);
      var readout = $("#live-angle");
      if (readout) readout.textContent = signed(w.live, 1);
      var needle = $("#gauge-needle");
      if (needle) needle.style.transform = "rotate(" + (w.live * 12) + "deg)";
      if (settle >= 1) {
        clearTimer("measure");
        w.live = target;
        w.settled = true;
        render();
      }
    }, 70);
    state.view.timers.measure = handle;
  }

  function startTapeLock(axle) {
    var w = state.wizards.toe;
    var a = w.axle[axle];
    if (!tapeValid(axle) || a.locked) return;
    clearTimer("toe");
    state.view.toeAxle = axle;
    a.settled = false;
    a.locked = false;
    a.status = "SETTLING";
    state.view.timers.toe = setTimeout(function () {
      state.view.timers.toe = null;
      state.view.toeAxle = null;
      a.settled = true;
      a.status = "SETTLED";
      invalidateSaved();
      render();
    }, 900);
    render();
  }

  function startMountTrial(kind) {
    var w = state.wizards.mount;
    var obj = kind === "five" ? w.trial : w[kind];
    if (!obj || obj.locked || obj.settled) return;
    clearTimer("mount");
    state.view.mountTrialKind = kind;
    obj.status = "SETTLING";
    var target = round1(Math.random() * 1.2 - 0.6);
    state.view.timers.mount = setTimeout(function () {
      state.view.timers.mount = null;
      obj.live = target;
      obj.settled = true;
      obj.status = "SETTLED";
      render();
    }, 900);
    render();
  }

  function lockMountTrial(kind) {
    var w = state.wizards.mount;
    var obj = kind === "five" ? w.trial : w[kind];
    if (!obj || !obj.settled || obj.locked) return;
    if (kind === "five") {
      if (w.five.length < 5) w.five.push(obj.live);
      w.trial = freshTrial();
    } else {
      obj.locked = true;
      obj.status = "LOCKED";
    }
    state.view.mountTrialKind = null;
    invalidateSaved();
    render();
  }

  function retakeMountTrial(kind) {
    var w = state.wizards.mount;
    clearTimer("mount");
    state.view.mountTrialKind = null;
    if (kind === "five") {
      if (w.five.length > 0) w.five.pop();
      w.trial = freshTrial();
    } else {
      w[kind] = freshTrial();
    }
    invalidateSaved();
    render();
  }

  function startCalZero() {
    var w = state.wizards.calibrate;
    if (w.zero.locked || w.zero.settled || state.view.timers.calZero) return;
    clearTimer("calZero");
    if (sensor.active) {
      sensor.zeroBeta = sensor.beta;
      sensor.zeroGamma = sensor.gamma;
    }
    w.zero = freshTrial();
    w.zero.status = "SETTLING";
    var target = sensor.active ? 0.0 : round1(Math.random() * 0.4 - 0.2);
    state.view.timers.calZero = setTimeout(function () {
      state.view.timers.calZero = null;
      w.zero.live = target;
      w.zero.settled = true;
      w.zero.status = "SETTLED";
      render();
    }, 900);
    render();
  }

  function startCalDrift() {
    var w = state.wizards.calibrate;
    if (w.driftDone) return;
    clearTimer("calDrift");
    w.elapsed = 0;
    w.drift = [];
    w.driftDone = false;
    state.view.calibrateDriftRunning = true;
    state.view.timers.calDrift = setInterval(function () {
      w.elapsed += 1;
      var v = Math.sin(w.elapsed / 3.6) * 0.09 + (Math.random() * 0.16 - 0.08);
      w.drift.push(round1(Math.max(-0.3, Math.min(0.3, v))));
      paintCalTick();
      if (w.elapsed >= 30) {
        clearTimer("calDrift");
        state.view.calibrateDriftRunning = false;
        w.driftDone = true;
        invalidateSaved();
        render();
      }
    }, 100);
    render();
  }

  function startYawDrift() {
    var w = state.wizards.yaw;
    if (w.driftDone) return;
    clearTimer("yaw");
    w.elapsed = 0;
    w.drift = [];
    w.driftDone = false;
    state.view.yawRunning = true;
    state.view.timers.yaw = setInterval(function () {
      w.elapsed += 1;
      var v = Math.sin(w.elapsed / 3.2) * 0.16 + (Math.random() * 0.3 - 0.15);
      w.drift.push(round1(Math.max(-0.8, Math.min(0.8, v))));
      paintYawTick();
      if (w.elapsed >= 30) {
        clearTimer("yaw");
        state.view.yawRunning = false;
        w.driftDone = true;
        invalidateSaved();
        render();
      }
    }, 100);
    render();
  }

  function startYawRemount() {
    var w = state.wizards.yaw;
    var obj = w.remount;
    if (obj.locked || obj.settled) return;
    clearTimer("yawRemount");
    state.view.mountTrialKind = "yaw-remount";
    obj.status = "SETTLING";
    var target = round1(Math.random() * 1.0 - 0.5);
    state.view.timers.yawRemount = setTimeout(function () {
      state.view.timers.yawRemount = null;
      state.view.mountTrialKind = null;
      obj.live = target;
      obj.settled = true;
      obj.status = "SETTLED";
      render();
    }, 900);
    render();
  }

  /* ---------- navigation + sessions ---------- */

  function summaryFor(task) {
    var w = state.wizards[task];
    if (task === "calibrate") {
      var d = calibrationDecision();
      return "CAL " + (d ? (d.go ? "GO" : "NO-GO") : "—") + " · MAX " + (d ? fmt(d.max, 1) + "° SIM" : "—");
    }
    if (task === "measure") {
      return "CAMBER " + CORNERS.map(function (k) { return k + " " + (w.corners[k] || "—"); }).join(" ");
    }
    if (task === "toe") {
      var f = tapeCalc("front"), r = tapeCalc("rear");
      var source = effectiveDiameter("front").assumed ? "ASSUMED" : "OVERRIDE";
      return "TOE " + source + " F " + (f ? signed(f.total, 1) + "°" : "—") + " R " + (r ? signed(r.total, 1) + "°" : "—");
    }
    if (task === "mount") {
      var v = mountVerdict();
      return "MOUNT " + (v ? (v.pass ? "PASS*" : v.warn ? "CHECK*" : "FAIL*") : "—");
    }
    if (task === "yaw") {
      var d = yawDecision();
      return "YAW " + (d ? (d.go ? "GO" : "NO-GO") : "—");
    }
    return "SPEC PROVISIONAL";
  }

  function saveSession() {
    var task = state.task;
    var w = state.wizards[task];
    if (w.saved || !panelReady(task, w.step)) return;
    state.view.sessionCounter += 1;
    var id = "SL-" + String(state.view.sessionCounter).padStart(4, "0");
    state.history.unshift({
      id: id,
      task: state.tasks[task].name,
      vehicle: (state.vehicle.name || "").trim() || "Unnamed vehicle",
      date: new Date().toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" }),
      status: "SAVED · " + summaryFor(task)
    });
    w.saved = true;
    state.view.notice = "SESSION APPENDED · " + id;
    render();
    var section = $("#sessions");
    if (section && section.scrollIntoView) section.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  function switchTask(task) {
    if (!state.tasks[task]) return;
    if (task !== state.task) {
      clearAllTimers();
      state.task = task;
      state.view.notice = "";
    }
    render();
    var wizard = $("#wizard");
    if (wizard && wizard.scrollIntoView) wizard.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  function goToStep(index) {
    var task = state.task;
    var w = state.wizards[task];
    if (index < 0 || index >= state.tasks[task].steps.length || index > w.step) return;
    if (task === "measure" && w.step === 4 && index < 4) clearTimer("measure");
    w.step = index;
    render();
  }

  function goNext() {
    var task = state.task;
    var meta = state.tasks[task];
    var w = state.wizards[task];
    if (!panelReady(task, w.step)) return;
    if (w.step === meta.steps.length - 1) { saveSession(); return; }
    if (task === "measure" && w.step === 3) clearTimer("measure");
    w.step += 1;
    if (task === "measure" && w.step === 4 && !w.settled && w.corners[CORNERS[w.cornerIndex]] === null) startMeasureSim();
    render();
  }

  function goBack() {
    var w = state.wizards[state.task];
    if (w.step === 0) return;
    if (state.task === "measure" && w.step === 4) clearTimer("measure");
    w.step -= 1;
    render();
  }

  /* ---------- one delegated event layer ---------- */

  function updateField(el) {
    var value = el.type === "checkbox" ? el.checked : el.value;
    var path = el.getAttribute("data-field") || "";
    if (el.hasAttribute("data-field")) setPath(state, path, value);
    if (el.hasAttribute("data-toe-field")) setPath(state, el.getAttribute("data-toe-field"), value);
    if (path.indexOf("wizards.toe.diameter.") === 0) state.wizards.toe.useAssumed = false;
    invalidateSaved();
    render();
  }

  function applyPreset(name) {
    var v = state.vehicle;
    if (name === "silverado") {
      v.year = "2024"; v.model = "Chevrolet Silverado 2500HD"; v.assumedPreset = "silverado"; v.assumedTireSize = "33.0"; v.tireDiameter = "33.0";
      v.frontCamber = "0.0"; v.rearCamber = "0.0"; v.caster = "3.5";
      v.frontToe = "0.0"; v.rearToe = "0.0"; v.axle = "solid"; v.trackFront = "69.0"; v.trackRear = "68.0";
    } else if (name === "c300") {
      v.year = "2022"; v.model = "Mercedes-Benz C300"; v.assumedPreset = "c300"; v.assumedTireSize = "26.0"; v.tireDiameter = "26.0";
      v.frontCamber = "-0.5"; v.rearCamber = "-1.0"; v.caster = "3.0";
      v.frontToe = "0.0"; v.rearToe = "0.1"; v.axle = "independent"; v.trackFront = "61.0"; v.trackRear = "61.0";
    } else if (name === "miata") {
      v.year = "1995"; v.model = "Mazda Miata"; v.assumedPreset = "miata"; v.assumedTireSize = "25.0"; v.tireDiameter = "25.0";
      v.frontCamber = "-0.5"; v.rearCamber = "-1.0"; v.caster = "3.0";
      v.frontToe = "0.0"; v.rearToe = "0.1"; v.axle = "independent"; v.trackFront = "58.0"; v.trackRear = "58.0";
    }
    if (name !== "custom") {
      state.wizards.toe.useAssumed = true;
      syncAssumedToToe();
      state.view.notice = "PROVISIONAL PRESET + ASSUMED TIRE SIZE · NOT FACTORY-VERIFIED";
    }
  }

  function handleChange(el) {
    if (el.hasAttribute("data-field") || el.hasAttribute("data-toe-field")) {
      updateField(el);
      var path = el.getAttribute("data-field");
      if (path === "vehicle.preset") {
        applyPreset(el.value);
        invalidateSaved();
        render();
      } else if (path === "vehicle.assumedPreset") {
        applyAssumedPreset(el.value);
        invalidateSaved();
        render();
      } else if (path === "vehicle.assumedTireSize" || path === "vehicle.tireDiameter") {
        if (path === "vehicle.tireDiameter") state.vehicle.assumedTireSize = el.value;
        state.wizards.toe.useAssumed = true;
        syncAssumedToToe();
        state.view.notice = "ASSUMED TIRE SIZE APPLIED · NOT FACTORY-VERIFIED";
        invalidateSaved();
        render();
      }
      return;
    }
    if (el.hasAttribute("data-mode")) {
      state.wizards.measure.modes[el.getAttribute("data-mode")] = el.checked;
      invalidateSaved();
      render();
      return;
    }
    if (el.hasAttribute("data-check")) {
      state.wizards.measure.checks[Number(el.getAttribute("data-check"))] = el.checked;
      invalidateSaved();
      render();
      return;
    }
    var action = el.getAttribute("data-action");
    if (!action) return;
    if (action === "collars") state.wizards.mount.collars = el.checked;
    else if (action === "plan-ack") state.wizards.yaw.planAck = el.checked;
    else if (action === "yaw-accept") state.wizards.yaw.decisionAccepted = el.checked;
    else if (action === "spec-ack") state.vehicle.specAck = el.checked;
    else if (action === "spec-geometry-ack") state.vehicle.geometryAck = el.checked;
    else if (action === "cal-surface-flat") state.wizards.calibrate.surface.flat = el.checked;
    else if (action === "cal-surface-level") state.wizards.calibrate.surface.level = el.checked;
    else if (action === "cal-surface-nonmetal") state.wizards.calibrate.surface.nonmetal = el.checked;
    else if (action === "cal-seat-flatBack") state.wizards.calibrate.seating.flatBack = el.checked;
    else if (action === "cal-seat-bumpSeated") state.wizards.calibrate.seating.bumpSeated = el.checked;
    else if (action === "cal-seat-nomagnets") state.wizards.calibrate.seating.noMagnets = el.checked;
    else if (action === "cal-decision-ack") state.wizards.calibrate.decisionAccepted = el.checked;
    else return;
    invalidateSaved();
    render();
  }

  function handleAction(el) {
    var action = el.getAttribute("data-action");
    var w = state.wizards[state.task];
    if (action === "cal-start") {
      clearTimer("cal");
      var calValue = $("#cal-value");
      if (calValue) calValue.textContent = "0.0";
      state.wizards.measure.calibrated = false;
      state.view.timers.cal = setTimeout(function () {
        state.view.timers.cal = null;
        state.wizards.measure.calibrated = true;
        invalidateSaved();
        render();
      }, 1200);
      render();
      return;
    }
    if (action === "cal-zero") {
      var cw = state.wizards.calibrate;
      if (cw.zero.settled && !cw.zero.locked) {
        cw.zero.locked = true;
        cw.zero.status = "LOCKED";
        invalidateSaved();
        render();
      } else startCalZero();
      return;
    }
    if (action === "cal-zero-retake") {
      state.wizards.calibrate.zero = freshTrial();
      clearTimer("calZero");
      invalidateSaved();
      render();
      return;
    }
    if (action === "cal-drift-start") { startCalDrift(); return; }
    if (action === "cal-drift-retake") {
      var cwd = state.wizards.calibrate;
      clearTimer("calDrift");
      cwd.elapsed = 0; cwd.drift = []; cwd.driftDone = false;
      state.view.calibrateDriftRunning = false;
      invalidateSaved();
      render();
      return;
    }
    if (action === "toe-use-assumed") {
      state.wizards.toe.useAssumed = true;
      syncAssumedToToe();
      invalidateSaved();
      render();
      return;
    }
    if (action === "lock-corner") {
      var key = CORNERS[w.cornerIndex];
      if (!key || !w.settled || w.corners[key] !== null) return;
      w.corners[key] = angle(w.live);
      w.cornerIndex += 1;
      w.settled = false;
      w.live = null;
      invalidateSaved();
      render();
      startMeasureSim();
      return;
    }
    if (action === "retake-corner") {
      var retakeKey = CORNERS[w.cornerIndex];
      if (!retakeKey || w.corners[retakeKey] !== null) return;
      clearTimer("measure");
      w.settled = false;
      w.live = null;
      invalidateSaved();
      render();
      startMeasureSim();
      return;
    }
    if (action === "lock-tape") {
      var axle = el.getAttribute("data-axle");
      if (!axle || !w.axle[axle]) return;
      if (w.axle[axle].settled && !w.axle[axle].locked) {
        w.axle[axle].locked = true;
        w.axle[axle].status = "LOCKED";
        invalidateSaved();
        render();
      } else startTapeLock(axle);
      return;
    }
    if (action === "retake-tape") {
      var tAxle = el.getAttribute("data-axle");
      if (!tAxle || !w.axle[tAxle]) return;
      clearTimer("toe");
      state.view.toeAxle = null;
      w.axle[tAxle] = { f: w.axle[tAxle].f, r: w.axle[tAxle].r, locked: false, settled: false, status: "" };
      invalidateSaved();
      render();
      return;
    }
    if (action === "trial") {
      var kind = el.getAttribute("data-trial");
      var obj = kind === "five" ? w.trial : w[kind];
      if (!obj) return;
      if (obj.settled && !obj.locked) lockMountTrial(kind);
      else startMountTrial(kind);
      return;
    }
    if (action === "retake-trial") { retakeMountTrial(el.getAttribute("data-trial")); return; }
    if (action === "yaw-start") { startYawDrift(); return; }
    if (action === "yaw-retake") {
      clearTimer("yaw");
      w.elapsed = 0; w.drift = []; w.driftDone = false; state.view.yawRunning = false;
      invalidateSaved();
      render();
      return;
    }
    if (action === "yaw-remount") {
      if (w.remount.settled && !w.remount.locked) {
        w.remount.locked = true;
        w.remount.status = "LOCKED";
        invalidateSaved();
        render();
      } else startYawRemount();
      return;
    }
    if (action === "yaw-retake-remount") {
      clearTimer("yawRemount");
      state.view.mountTrialKind = null;
      w.remount = freshTrial();
      invalidateSaved();
      render();
    }
  }

  document.addEventListener("input", function (e) {
    var el = e.target;
    if (el.hasAttribute("data-field") || el.hasAttribute("data-toe-field")) updateField(el);
  });

  document.addEventListener("change", function (e) { handleChange(e.target); });

  document.addEventListener("click", function (e) {
    var taskButton = e.target.closest("[data-task]");
    if (taskButton) { switchTask(taskButton.getAttribute("data-task")); return; }
    var stepButton = e.target.closest("[data-goto-step]");
    if (stepButton) { goToStep(Number(stepButton.getAttribute("data-goto-step"))); return; }
    var actionButton = e.target.closest("[data-action]");
    if (actionButton && actionButton.tagName !== "INPUT" && actionButton.tagName !== "SELECT") {
      handleAction(actionButton);
      return;
    }
    if (e.target.closest("#back-btn")) { goBack(); return; }
    if (e.target.closest("#next-btn")) goNext();
  });

  /* ---------- boot ---------- */

  seedStateFromForm();
  syncAssumedToToe();
  render();
  window.Sightline = Object.freeze({ state: state, render: render });
})();
