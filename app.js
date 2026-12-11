/* SightLine — phone-first instrument UI. One state object, one render() entry point.
 *
 * TOOL UI BUILD, 2026-12-06. Same live sensor build as the 2026-12-05
 * takeover (see ../sightline-takeover/live/HANDOFF.md), re-skinned as
 * a garage instrument: no hero, no landing copy, a live reading on
 * top, one gated job at a time, five thumb tabs at the bottom.
 * The wizard logic, gating, sensor core, settle rule, drift test,
 * toe math and export are unchanged — only the shell around them
 * moved. The one new behaviour is the readout poller at the bottom
 * of this file: it repaints the big live camber number from
 * getCamberDeg() every 200 ms and writes nothing to state.
 *
 * What was taken out (live build, 2026-12-05): every simulated
 * reading — the random-number fake readings and the fast (x10)
 * clock are gone. Nothing in here invents a number any more. If
 * there is no sensor event, the screen says so and the Lock button
 * stays off.
 *
 * What is live now: camber comes from the phone's real gravity sensor
 * (DeviceOrientation), heading comes from the real compass, and the 30 s
 * drift test runs in real time at 2 samples a second — a full 30 seconds,
 * not a sped-up clock. Toe still comes only from tape measurements on
 * toe plates; yaw is never turned into per-wheel toe, because that number
 * is biased even when total toe looks perfect.
 *
 * What is still UNKNOWN / gated, so don't treat this as a finished tool:
 * - The gamma/beta camber mapping has not been bench-verified yet. The
 *   phone has to sit back-flat to the wheel with its Y axis up the wheel
 *   radius; mount it rotated 90 degrees and gamma and beta swap.
 * - Caster from a +/-20 degree steer sweep is APPROX and UNVALIDATED.
 * - The Silverado tire size (30.5 in) is calculated from the factory
 *   LT245/75R16 size, not measured off the truck. The actual fitted size
 *   is still unconfirmed.
 * - The Silverado factory spec row is a 2001 LEMON row used against a
 *   2003 truck, so it is flagged verified=false for that year mismatch.
 * - The Green/Yellow/Red limits (0.10 / 0.30 degrees) are working
 *   guesses, not validated tolerances and not a rack calibration.
 *
 * Deployment: NOT deployed. This folder is the redesign only, for
 * Zach to try before anything goes to zacharymonroe.com/sightline/.
 * Do not deploy from here. */
(function () {
  "use strict";

  var CORNERS = ["FL", "FR", "RL", "RR"];

  /* ---------- live sensor integration (DeviceOrientation) ----------
     LIVE BUILD 2026-12-05 (SightLine takeover): all simulated timers
     were removed; see HANDOFF.md. Nothing below fakes a reading.
     Camber mapping, stated explicitly:
       Phone back flat to the wheel plane, phone Y axis pointing UP along the
       wheel radius (radial). Camber is the phone's GAMMA tilt from the
       locked zero: camber = gamma - zeroGamma. Beta is fore-aft tilt and is
       NOT camber. If the phone is mounted rotated 90 deg, gamma/beta swap
       and this mapping does not apply.
     Heading: webkitCompassHeading on iOS Safari, else (360 - alpha) % 360.
     No sensor event -> no value is ever shown; Lock stays disabled. */

  var CAMBER_HELP = "Phone back flat to the wheel plane, phone Y axis up along the wheel radius. Camber is the gamma tilt from the locked zero. No sensor, no reading.";

  var sensor = {
    active: false,
    permission: "unknown",
    permissionRequested: false,
    beta: 0, gamma: 0, alpha: 0,
    heading: null, headingSource: "none",
    zeroBeta: 0, zeroGamma: 0, zeroHeading: null,
    lastEventAt: 0, error: ""
  };

  // How fresh is "live"? A sensor event counts only if one arrived in
  // the last 2 seconds. Older than that and the phone may have gone to
  // sleep, the tab may be backgrounded, or the sensor may have died —
  // so every getter below returns null instead of showing a stale number
  // as if it were fresh. 2 s is a judgement call, not a spec.
  function sensorHasRecentEvent() {
    return sensor.active && (Date.now() - sensor.lastEventAt) < 2000;
  }

  // Heading, or null. Null is the honest answer when there is no
  // recent sensor event — callers show NO SENSOR, they never guess.
  function getHeadingDeg() {
    if (!sensorHasRecentEvent()) return null;
    return sensor.heading;
  }

  // Camber in degrees, or null when there is no recent sensor event.
  // This is the whole measurement: gamma now minus gamma at zero.
  // Beta is fore-aft tilt (nose-up / nose-down) and is NOT camber — if
  // you ever "fix" this to use beta, every camber reading will be wrong
  // whenever the car sits on a slope. The sign of gamma is still to be
  // bench-verified: if camber reads backwards on the truck, the sign
  // flip belongs here, in one place, not scattered through the wizards.
  function getCamberDeg() {
    if (!sensorHasRecentEvent()) return null;
    return round1(sensor.gamma - sensor.zeroGamma);
  }

  // Paints the SENSOR chip and the enable button everywhere they
  // appear, plus the two locked-corner slots in the live readout
  // strip. The corner slots show a locked corner value with LIVE, or
  // "— NO SENSOR" — they never show a live number for a corner that
  // has not been locked.
  function updateSensorUI() {
    var label = "SENSOR: " + String(sensor.permission || "unknown").toUpperCase();
    if (sensor.permission === "granted" && !sensor.active) label = "SENSOR: GRANTED · WAITING FOR EVENTS";
    if (sensor.permission === "granted" && sensor.active) label = "SENSOR: LIVE";
    $$(".sensor-chip").forEach(function (el) {
      el.textContent = label;
      el.className = "sensor-chip sensor-" + (sensor.permission === "granted" ? "granted" : sensor.permission);
    });
    $$(".sensor-btn").forEach(function (el) {
      el.className = "sensor-btn btn ghost sensor-" + (sensor.permission === "granted" ? "granted" : sensor.permission);
      // Keep the full/short label spans (narrow phones show the short
      // one via CSS) — do not wipe them with a plain textContent set.
      var full = el.querySelector(".btn-full"), short = el.querySelector(".btn-short");
      if (full && short) {
        full.textContent = sensor.permission === "granted" ? "Motion sensors enabled" : "Enable motion sensors";
        short.textContent = sensor.permission === "granted" ? "Sensors enabled" : "Enable sensors";
      } else {
        el.textContent = sensor.permission === "granted" ? "Motion sensors enabled" : "Enable motion sensors";
      }
    });
    var fl = document.getElementById("hero-fl-camber");
    var fr = document.getElementById("hero-fr-camber");
    var w = state.wizards.measure;
    if (fl) fl.textContent = w.corners.FL ? w.corners.FL + " LIVE" : "— NO SENSOR";
    if (fr) fr.textContent = w.corners.FR ? w.corners.FR + " LIVE" : "— NO SENSOR";
  }

  // Asks the phone for motion-sensor permission. iOS Safari is the
  // awkward one: it needs a real user tap and a DeviceOrientationEvent
  // .requestPermission() call, and the user has to answer Allow. Other
  // browsers mostly just hand over the events, so the middle branch
  // listens straight away. A denial is not an error to retry in a loop
  // — the fix is in iOS Settings > Safari, and the message says so.
  function requestSensorPermission() {
    sensor.error = "";
    if (typeof DeviceOrientationEvent !== "undefined" && typeof DeviceOrientationEvent.requestPermission === "function") {
      DeviceOrientationEvent.requestPermission().then(function (response) {
        sensor.permissionRequested = true;
        if (response === "granted") {
          sensor.permission = "granted";
          window.addEventListener("deviceorientation", handleOrientation, true);
        } else {
          sensor.permission = "denied";
          sensor.error = "Motion permission denied in iOS Settings > Safari, or in the prompt.";
        }
        render();
      }).catch(function (err) {
        sensor.permission = "denied";
        sensor.error = String(err && err.message ? err.message : err);
        render();
      });
    } else if (typeof window !== "undefined" && "DeviceOrientationEvent" in window) {
      sensor.permissionRequested = true;
      sensor.permission = "granted";
      window.addEventListener("deviceorientation", handleOrientation, true);
      render();
    } else {
      sensor.permissionRequested = true;
      sensor.permission = "unavailable";
      sensor.error = "This browser/device does not expose DeviceOrientation events.";
      render();
    }
  }

  // One real sensor event lands here. Heading first: iOS gives us
  // webkitCompassHeading, which is already a true compass heading, so
  // use it as-is. Everywhere else we only get alpha (rotation around
  // the vertical axis, measured the other way round), so heading is
  // (360 - alpha) % 360. The two sources are not the same quality —
  // headingSource records which one we got, and the export keeps it.
  // Events with every field null are ignored: they carry no data.
  function handleOrientation(e) {
    if (e.beta === null && e.gamma === null && e.alpha === null && e.webkitCompassHeading == null) return;
    var wasActive = sensor.active;
    sensor.active = true;
    sensor.lastEventAt = Date.now();
    if (sensor.permission === "unknown") sensor.permission = "granted";
    sensor.beta = e.beta || 0;
    sensor.gamma = e.gamma || 0;
    sensor.alpha = e.alpha || 0;
    if (e.webkitCompassHeading != null) {
      sensor.heading = Number(e.webkitCompassHeading);
      sensor.headingSource = "webkitCompassHeading";
    } else if (e.alpha != null) {
      sensor.heading = (360 - Number(e.alpha)) % 360;
      sensor.headingSource = "alpha";
    }
    if (!wasActive) render();
  }

  // Start listening as soon as the file loads, so a browser that does
  // not need permission (most Android / desktop) is already live before
  // the user taps anything. iOS will stay silent until permission is
  // granted, which is expected — that is what the enable button is for.
  function initSensors() {
    if (typeof window === "undefined") return;
    window.addEventListener("deviceorientation", handleOrientation, true);
  }
  initSensors();
  window.requestSensorPermission = requestSensorPermission;
  window.SightlineSensor = sensor;
  window.SightlineCamberHelp = CAMBER_HELP;

  // Short corner codes used everywhere in state and the UI. FL/FR/RL/RR
  // is the order the Measure wizard walks round the car.
  var CORNER_NAMES = { FL: "FRONT LEFT", FR: "FRONT RIGHT", RL: "REAR LEFT", RR: "REAR RIGHT" };

  // The whole app lives in this one object, and render() is the only
  // way the screen gets repainted from it. If a value is wrong on
  // screen, the bug is almost always in here (stale state) or in a sync
  // function below — not in the HTML strings. Wizards hold their own
  // step, their own locked readings, and whether they have been saved;
  // history is just the list of saved sessions, newest first.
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
        name: "Mount fit + flex", badge: "TASK 03 · MOUNT FIT + FLEX",
        sub: "Five refits, a flip, and a flex check with prototype thresholds.",
        steps: ["Fit arm", "Five refit", "Flip test", "Flex test", "Results"]
      },
      yaw: {
        name: "Yaw decision", badge: "TASK 04 · YAW DECISION",
        sub: "30 s drift plus a cross-corner re-mount, then an explicit go/no-go.",
        steps: ["Plan", "30 s drift", "Re-mount", "Decision", "Results"]
      },
      spec: {
        name: "Vehicle / spec", badge: "TASK 05 · VEHICLE / SPEC",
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
        elapsed: 0, drift: [], driftSeries: [], driftDone: false,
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
        elapsed: 0, drift: [], driftSeries: [], driftDone: false,
        remount: { live: null, settled: false, locked: false, status: "" },
        decisionAccepted: false, saved: false
      },
      spec: { step: 0, saved: false }
    },
    history: []
  };

  // Tiny DOM helpers. $ is one element, $$ is all matches as a real
  // array so .forEach works on it.
  var $ = function (selector, root) { return (root || document).querySelector(selector); };
  var $$ = function (selector, root) { return Array.prototype.slice.call((root || document).querySelectorAll(selector)); };

  /* ---------- small utilities ---------- */

  // Reads/writes a value by a dotted path like "vehicle.name" or
  // "wizards.toe.axle.front.f". The form fields carry these paths in
  // data-field / data-toe-field attributes, so the HTML and the state
  // stay in step without a separate binding for every input.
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

  // Escapes user-typed text before it is dropped into HTML strings.
  // Without this, a vehicle name containing < or & would break the
  // markup or, worse, run as code. Every user string that reaches the
  // screen goes through here.
  function esc(value) {
    return String(value == null ? "" : value).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }

  // "Is this something we can do maths on?" Blank strings and
  // non-numbers are not numbers, even though Number("") is 0 — that
  // distinction matters, because a blank tape field must mean "not
  // entered", not "zero inches".
  function isNum(value) {
    return String(value == null ? "" : value).trim() !== "" && isFinite(Number(value));
  }

  // Everything the user sees is rounded to 0.1 degrees. The phone
  // sensor is noisier than that anyway, so showing more decimals would
  // be false precision — it would look accurate and mean nothing.
  function round1(value) { return Math.round(Number(value) * 10) / 10; }

  // Formats a number for display, or "—" when there is nothing to
  // show. "—" is deliberate: a blank or a dash means "no value", and
  // it must never be confused with 0.0, which is a real reading.
  function fmt(value, digits) {
    if (value === null || value === undefined || value === "" || !isFinite(Number(value))) return "—";
    return Number(value).toFixed(digits == null ? 1 : digits);
  }

  // Same as fmt, but with an explicit + on positive numbers, so
  // +0.4 and -0.4 can never be mixed up at a glance on a camber card.
  function signed(value, digits) {
    if (value === null || value === undefined || value === "" || !isFinite(Number(value))) return "—";
    var n = Number(value);
    return (n >= 0 ? "+" : "") + fmt(n, digits);
  }

  function angle(value) { return signed(value, 1) + "°"; }

  // A blank trial: no live reading yet, not settled, not locked.
  // Every settle-then-lock step (zero, refit, flip, flex, re-mount)
  // starts from one of these, and "retake" just throws it away and
  // makes a fresh one. That is why retakes are cheap and safe.
  function freshTrial() { return { live: null, settled: false, locked: false, status: "" }; }

  // Stops one named timer, whether it is an interval or a timeout,
  // and forgets the handle. Clearing a timer that is already gone is
  // fine — this is called defensively all over the place.
  function clearTimer(key) {
    var handle = state.view.timers[key];
    if (handle !== null && handle !== undefined) {
      clearInterval(handle);
      clearTimeout(handle);
      state.view.timers[key] = null;
    }
  }

  // Called when the user switches wizard. A settle or drift timer left
  // running would keep writing into the old wizard's state and repaint
  // a screen the user is no longer looking at. Half-settled readings
  // are also thrown away here on purpose: a reading that settled on a
  // different screen is stale, and letting the user lock it would be
  // recording a number from a moment they cannot see any more.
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

  // If a wizard was already saved and the user then edits anything,
  // the saved copy is now out of date. This marks it unsaved and tells
  // the user to save again, so the session history never silently
  // disagrees with what is on screen.
  function invalidateSaved() {
    var w = state.wizards[state.task];
    if (w && w.saved) {
      w.saved = false;
      state.view.notice = "EDITED · SAVE AGAIN TO APPEND ANOTHER SESSION";
    }
  }

  // On load, reads the pre-filled values out of the hidden seed form
  // in the HTML and into state. The HTML is the starting point, state
  // is the truth after that — if the two disagree, this is the first
  // place to look.
  function seedStateFromForm() {
    $$("#seed-form [data-seed]").forEach(function (input) {
      var value = input.getAttribute("data-seed-type") === "bool" ? input.checked : input.value;
      setPath(state, input.getAttribute("data-seed"), value);
    });
  }

  // Keeps the three copies of the tire size in step: the vehicle
  // profile's assumed size, the mirror field, and the toe wizard's
  // front/rear diameters. When the toe wizard is set to "use assumed",
  // both axles follow the profile; an override breaks that link (see
  // updateField). If these drift apart, toe maths uses the wrong D.
  function syncAssumedToToe() {
    var assumed = Number(state.vehicle.assumedTireSize);
    if (!(assumed > 0)) return;
    state.vehicle.tireDiameter = String(assumed);
    if (state.wizards.toe.useAssumed) {
      state.wizards.toe.diameter.front = String(assumed);
      state.wizards.toe.diameter.rear = String(assumed);
    }
  }

  // Applies just the tire-size half of a preset (Miata 25.0, Silverado
  // 30.5, C300 26.0 inches). Every one of these is ASSUMED, not measured
  // — the Silverado 30.5 in is calculated from the factory LT245/75R16
  // size and the actual fitted tyre on the truck is still unconfirmed.
  // Treat these as placeholders to override, not as facts.
  function applyAssumedPreset(name) {
    var values = { miata: "25.0", silverado: "30.5", c300: "26.0" };
    if (!values[name]) return;
    state.vehicle.assumedTireSize = values[name];
    state.wizards.toe.useAssumed = true;
    syncAssumedToToe();
    state.view.notice = "ASSUMED TIRE SIZE APPLIED · NOT FACTORY-VERIFIED";
  }

  /* ---------- geometry + verdicts ---------- */

  // Which tyre diameter does the toe maths actually use for this axle?
  // An explicit override wins; otherwise the assumed profile size is
  // used and flagged as assumed, so the results screen can say so.
  // Returns 0 when nothing is known — and every caller treats 0 as
  // "cannot calculate", not as a zero-size tyre.
  function effectiveDiameter(axle) {
    var assumed = Number(state.vehicle.assumedTireSize);
    if (state.wizards.toe.useAssumed && assumed > 0) return { value: assumed, assumed: true };
    var own = Number(state.wizards.toe.diameter[axle]);
    if (own > 0) return { value: own, assumed: false };
    if (assumed > 0) return { value: assumed, assumed: true };
    return { value: 0, assumed: false };
  }

  // Toe from tape measurements — the only toe maths in the app.
  // Delta is rear tape minus front tape; per-wheel toe is
  // atan(delta / (2 x diameter)), total is twice that. The 2x is
  // because the tape spans the full tyre diameter while each wheel
  // only turns by half the change. Assumes a taut tape across like-side
  // sidewalls, symmetric left/right toe, and no sidewall bulge, tape
  // sag, or camber effect — none of that is modelled, which is why the
  // result is labelled an estimate in 0.1 degree steps, never a rack
  // number. Returns null when the inputs are not good enough to use.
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

  // Sanity check before a tape reading can be locked: both tapes
  // entered and positive, a diameter known, and the difference no
  // bigger than half the diameter. A delta bigger than that is almost
  // certainly a wrong unit, a misread tape, or the wrong tyre size —
  // not a real toe angle — so the app refuses it rather than
  // calculating a nonsense angle from it.
  function tapeValid(axle) {
    var w = state.wizards.toe;
    var a = w.axle[axle];
    var d = effectiveDiameter(axle).value;
    if (!(d > 0) || !isNum(a.f) || !isNum(a.r) || !(Number(a.f) > 0) || !(Number(a.r) > 0)) return false;
    return Math.abs(Number(a.r) - Number(a.f)) <= d * 0.5;
  }

  // The two-tier rating used by every go/no-go in the app. Green under
  // 0.10 degrees means tight enough to go; yellow under 0.30 means
  // wide — usable with caution, not a pass; red at 0.30 and over means
  // fail. These are working guesses picked for the prototype, NOT
  // validated tolerances and NOT a calibration standard. If bench
  // testing shows the phone cannot hold 0.10, these numbers are the
  // first thing to revisit — change them here and every verdict in
  // the app follows, because they all go through this one function.
  function rateDrift(maxAbsDeg) {
    if (maxAbsDeg == null || !isFinite(Number(maxAbsDeg))) return { tier: "red", label: "Fail / Unstable", go: false, advisory: false };
    var m = Number(maxAbsDeg);
    if (m < 0.10) return { tier: "green", label: "Pass / Tight", go: true, advisory: false };
    if (m < 0.30) return { tier: "yellow", label: "Advisory / Wide", go: false, advisory: true };
    return { tier: "red", label: "Fail / Unstable", go: false, advisory: false };
  }

  // Bench-check verdict: needs all five refits plus a locked flip and
  // a locked flex trial, otherwise there is no verdict at all (null).
  // The worst of the three numbers — refit spread, flip delta from the
  // refit mean, and flex delta from the mean — decides the rating, so
  // one bad behaviour cannot hide behind two good ones.
  function mountVerdict() {
    var w = state.wizards.mount;
    if (w.five.length !== 5 || !w.flip.locked || !w.flex.locked) return null;
    var spread = round1(Math.max.apply(null, w.five) - Math.min.apply(null, w.five));
    var mean = w.five.reduce(function (a, b) { return a + b; }, 0) / w.five.length;
    var flipDelta = round1(Math.abs(w.flip.live - mean));
    var flexDelta = round1(Math.abs(w.flex.live - mean));
    var worst = Math.max(spread, flipDelta, flexDelta);
    var r = rateDrift(worst);
    return { spread: spread, mean: round1(mean), flipDelta: flipDelta, flexDelta: flexDelta,
      pass: r.go, warn: r.advisory, tier: r.tier, label: r.label, worst: worst };
  }

  // Yaw go/no-go: needs a finished 30 s drift and a locked re-mount.
  // Two things are rated — the biggest drift during the 30 s, and how
  // far the reading moved when the phone was re-mounted across the car
  // — and the worse of the two wins the tier. This decides whether the
  // mount is stable enough to trust. It does NOT calculate toe, and
  // nothing here should ever be reused to do that.
  function yawDecision() {
    var w = state.wizards.yaw;
    if (!w.driftDone || w.drift.length === 0 || !w.remount.locked) return null;
    var max = 0, sum = 0;
    w.drift.forEach(function (v) { var a = Math.abs(v); sum += a; if (a > max) max = a; });
    var mean = sum / w.drift.length;
    var last = w.drift[w.drift.length - 1];
    var delta = round1(Math.abs(w.remount.live - last));
    var maxRounded = round1(max);
    var r = rateDrift(maxRounded);
    var deltaTier = rateDrift(delta);
    var tier = (r.tier === "red" || deltaTier.tier === "red") ? "red" : (r.tier === "yellow" || deltaTier.tier === "yellow") ? "yellow" : "green";
    return { max: maxRounded, mean: round1(mean), last: last, delta: delta,
      tier: tier, label: tier === "green" ? "Pass / Tight" : tier === "yellow" ? "Advisory / Wide" : "Fail / Unstable",
      go: tier === "green", advisory: tier === "yellow" };
  }

  // Calibration go/no-go: needs a locked zero and a finished drift
  // sample of at least 30 readings. (At 2 Hz a full 30 s run gives 60,
  // so 30 is the floor, not the target — a half-finished run should
  // never produce a verdict.) Rated on the biggest absolute drift,
  // through the same two-tier limits as everything else.
  function calibrationDecision() {
    var w = state.wizards.calibrate;
    if (!w.driftDone || w.drift.length < 30 || !w.zero.locked) return null;
    var max = 0, sum = 0;
    w.drift.forEach(function (v) { var a = Math.abs(v); sum += a; if (a > max) max = a; });
    var maxRounded = round1(max);
    var r = rateDrift(maxRounded);
    return { max: maxRounded, mean: round1(sum / w.drift.length), zero: w.zero.live,
      tier: r.tier, label: r.label, go: r.go, advisory: r.advisory };
  }

  /* ---------- gating ---------- */

  // GATING — the heart of the wizards. Each step lists exactly what
  // evidence must exist before Continue unlocks: ticked checklists,
  // a locked zero, a finished drift, four locked corners, locked tapes,
  // five refits, an acknowledged decision. Nothing here is cosmetic —
  // if a gate is wrong, the user either gets stuck on a step they have
  // finished, or walks forward with no data behind them. The last step
  // of every wizard also requires "not already saved", so the same
  // session cannot be appended to history twice.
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

  // The one-line hint under the Continue button: tells the user, in
  // plain words, what is still missing for this step. It mirrors
  // panelReady step for step — if you change a gate, change the hint
  // to match, or the button will stay locked while the hint claims
  // everything is fine (or the other way round).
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
        calW.zero.locked ? "Zero/sync locked" : "Settle and lock the zero reading",
        calW.driftDone ? "30 live seconds captured" : "Run the 30 s drift sample",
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
        "Review the live camber results, then save"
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
        yw.driftDone ? "30 live seconds captured" : "Run the 30 s drift sample",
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

  // Markup helpers: small functions that build the HTML strings for
  // panels, headings, fields, checkboxes and diagrams. They only build
  // strings — nothing here reads the sensor or changes state.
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

  // TASK 00 — Calibrate. Single phone only: flat/level/non-metallic
  // surface, phone back seated with the camera bump in its relief and
  // no magnets nearby (magnets bend the compass and the yaw reference),
  // then a settled zero, a real 30 s drift, and a go/no-go. The
  // two-device together-calibration is dormant framework only — the
  // note in the markup says so, and nothing here enables it.
  function composeCalibrate() {
    return [
      panel(0,
        head(0, "calibrate", "Set the reference surface.", "Single-phone mode only. Put the phone and rigid mount on a flat, level, non-metallic surface before you zero anything.", [{ cls: "live", text: "SINGLE PHONE" }, { cls: "estimate", text: "ONE COLOR · SIMPLE" }]) +
        graphic("sightline-mark.svg", "SightLine calibration reference") +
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
        checkRow("cal-seat-flatBack", "Phone back is flat", "Glass back against the reference face — no case lift.") +
        checkRow("cal-seat-bumpSeated", "Camera bump is seated", "The bump sits in its relief, not rocking the phone.") +
        checkRow("cal-seat-nomagnets", "No magnets present", "Magnets distort the compass and yaw reference.") +
        '</div><div class="note"><b>Use one color.</b> Mark only the reference edge in acid green; ignore extra scales or markings.</div></div></div>'
      ),
      panel(2,
        head(2, "calibrate", "Zero / sync yaw, then settle.", "Start the live zero, wait for the reading to settle, then lock it. Retake if the phone moves.", [{ cls: "live", text: "LIVE READING" }]) +
        '<div class="trial-card"><div class="status-line live" id="cal-zero-status">Start the live zero / sync</div>' +
        '<div class="trial-value" id="cal-zero-value">—</div>' +
        '<div class="inline-actions"><button class="btn primary" type="button" data-action="cal-zero">Start settle</button>' +
        '<button class="btn ghost" type="button" data-action="cal-zero-retake">Retake zero</button></div></div>' +
        '<div class="note"><b>Settle then lock.</b> A single-phone zero is a reference point for this phone on this surface, not a factory zero.</div>'
      ),
      panel(3,
        head(3, "calibrate", "30-second drift check.", "Hold the phone still for a real 30-second sample. Every value below is a live sensor reading.", [{ cls: "live", text: "LIVE 30 s CLOCK" }]) +
        '<div class="trial-card"><div class="yaw-clock" id="cal-clock">00 / 30 s</div>' +
        '<div class="yaw-bar"><i id="cal-bar-fill"></i></div>' +
        '<div class="trial-value" id="cal-live">—</div>' +
        '<div class="status-line live" id="cal-drift-status">Not started · live 30 s sample</div>' +
        '<div class="inline-actions"><button class="btn primary" type="button" data-action="cal-drift-start">Start 30 s drift</button>' +
        '<button class="btn ghost" type="button" data-action="cal-drift-retake">Retake drift</button></div></div>'
      ),
      panel(4,
        head(4, "calibrate", "Go / no-go decision.", "Two-tier rating: Green <0.10° Pass/Tight, Yellow <0.30° Advisory/Wide, Red ≥0.30° Fail/Unstable. Not a validated calibration tolerance.", [{ cls: "provisional", text: "HEURISTIC LIMIT" }]) +
        '<div class="metric-grid" id="cal-metrics"></div>' +
        '<div class="decision-card" id="cal-decision"></div>' +
        '<div class="checklist">' + checkRow("cal-decision-ack", "Acknowledge this decision", "Record it in the calibration data sheet and session history.") + '</div>' +
        '<div id="cal-sheet-brief"></div>'
      ),
      panel(5,
        head(5, "calibrate", "Calibration result.", "Single-phone calibration complete. Two-device together-calibration remains dormant framework only.", [{ cls: "live", text: "LIVE DATA" }, { cls: "provisional", text: "NO RACK CLAIM" }]) +
        '<div id="cal-results" class="results"></div>' +
        '<div class="disclaimer">All drift values are live sensor readings. This is not a factory calibration, not rack-verified, and not a substitute for a professional alignment.</div>'
      )
    ].join("");
  }

  // TASK 01 — Measure. Four camber corners, walked in FL/FR/RL/RR
  // order. Camber is the only reading measured here from the sensor;
  // toe and caster are listed as modes so the session records what was
  // (and was not) done, but toe points at the Toe plates task and
  // caster stays labelled approximate and unvalidated.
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
        head(2, "measure", "Three quick checks.", "These are the usual reasons a reading will not repeat. All three must be confirmed.", [{ cls: "live", text: "LIVE SENSOR" }]) +
        '<div class="checklist">' + checks + '</div>' +
        '<div class="status-line" id="setup-status">0 of 3 checked</div>' +
        '<div class="note"><b>Settle then lock.</b> The app will not enable the lock button until the live readout is stable.</div>'
      ),
      panel(3,
        head(3, "measure", "Zero the baseline.", "Hold the phone still while the live sensor settles. No reading is shown until the sensor delivers one.", [{ cls: "live", text: "LIVE" }]) +
        '<div class="calibrate"><div class="cal-dial" id="cal-dial"><span id="cal-value">—</span><small>DEGREES</small></div>' +
        '<div class="cal-side"><div class="sensor-status" id="sensor-status"><span class="pulse"></span> Waiting to start</div>' +
        '<button class="btn primary" type="button" data-action="cal-start">Start calibration</button>' +
        '<p class="fineprint">If the live baseline drifts, recalibrate. This is a live zero, not a factory zero.</p></div></div>'
      ),
      panel(4,
        head(4, "measure", "Work around the car.", "Hold still until the live reading settles, then lock it. Retake any corner before moving on.", [{ cls: "live", text: "LIVE READINGS" }]) +
        '<div class="corner-board" id="corner-board">' + corners + '</div>' +
        '<div class="live-card"><div class="live-head"><span class="mono-label">NOW MEASURING</span><strong id="live-corner">FRONT LEFT</strong><span class="mode-tag" id="live-mode">CAMBER · LIVE</span></div>' +
        '<div class="live-gauge"><div class="gauge-needle" id="gauge-needle"></div><div class="gauge-center"></div></div>' +
        '<div class="live-readout"><span id="live-angle">—</span><small id="live-angle-unit">NO SENSOR</small></div>' +
        '<div class="stability" id="stability"><span class="pulse"></span><span id="stability-text">Hold still — reading unsettled</span></div>' +
        '<button class="btn primary btn-wide" type="button" id="lock-btn" data-action="lock-corner" disabled>Lock this reading</button>' +
        '<button class="btn ghost btn-wide" type="button" id="retake-btn" data-action="retake-corner">Retake this corner</button></div>'
      ),
      panel(5,
        head(5, "measure", "Here's the camber pass.", "User targets only. Values are live sensor readings and must not be treated as rack readings.", [{ cls: "live", text: "LIVE" }, { cls: "provisional", text: "NO FACTORY CLAIM" }]) +
        '<div id="measure-results" class="results"></div>' +
        '<div class="disclaimer">A phone-based check is for comparison and tuning, not a substitute for a professional alignment rack. Verify critical settings with a qualified shop.</div>'
      )
    ].join("");
  }

  // TASK 02 — Toe plates. Tape distances front and rear, per axle,
  // turned into a toe estimate by tapeCalc. The first panel is the
  // honest one: the tyre size is ASSUMED unless overridden, and the
  // formula note spells out what is not modelled (bulge, sag, camber,
  // asymmetry). No yaw data is used anywhere in this wizard.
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
        head(0, "toe", "Start with the tire.", "Assumed, not measured: the tire size is prefilled from the vehicle profile — override it whenever you know better.", [{ cls: "provisional", text: "ASSUMED · NOT VERIFIED" }]) +
        graphic("toe-plates.svg", "Toe plate tape geometry") +
        '<div class="field-grid three">' +
        selectField("wizards.toe.unit", "Tape units", [["in", "inches"], ["mm", "millimeters"]]) +
        selectField("vehicle.assumedPreset", "Assumed-size preset", [["custom", "Custom / override"], ["miata", "Weekend Miata · ASSUMED 25.0 in"], ["silverado", "Silverado 2500HD · 30.5 in — calculated from factory LT245/75R16, actual fitted size unconfirmed"], ["c300", "C300 · ASSUMED 26.0 in"]]) +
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

  // TASK 03 — Mount fit + flex (bench check). Five refits to test
  // repeatability, a flip to test whether the cradle reference moves
  // when reversed, and a flex test with light hand pressure. All three
  // are judged against the same provisional two-tier limits — a pass
  // here means the prototype workflow completed, not that the mount is
  // certified.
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
        head(1, "mount", "Five refits.", "Remove and re-seat the mount five times. Each reading must settle, then be locked before the next refit.", [{ cls: "live", text: "LIVE READINGS" }]) +
        '<div class="slot-row" id="mount-slots"></div>' +
        '<div class="trial-card"><div class="status-line live" id="five-status">Seat the mount to begin refit 1</div>' +
        '<div class="trial-value" id="five-value">—</div>' +
        '<div class="inline-actions"><button class="btn primary" type="button" data-action="trial" data-trial="five">Start settle</button>' +
        '<button class="btn ghost" type="button" data-action="retake-trial" data-trial="five">Retake refit</button></div></div>' +
        '<div class="note"><b>What this checks.</b> Spread across five refits is a prototype repeatability signal, not a safety certification.</div>'
      ),
      panel(2,
        head(2, "mount", "Flip the mount.", "Reverse the mount orientation on the same wheel, then settle and lock the new reading.", [{ cls: "live", text: "LIVE" }]) +
        '<div class="trial-card"><div class="status-line live" id="flip-status">Flip the mount, then start the settle</div>' +
        '<div class="trial-value" id="flip-value">—</div>' +
        '<div class="inline-actions"><button class="btn primary" type="button" data-action="trial" data-trial="flip">Start settle</button>' +
        '<button class="btn ghost" type="button" data-action="retake-trial" data-trial="flip">Retake flip</button></div></div>' +
        '<div class="note"><b>Compare against the five-refit mean.</b> A large flip delta suggests the cradle reference is not stable.</div>'
      ),
      panel(3,
        head(3, "mount", "Flex check.", "Apply light, repeatable hand pressure to the arm. Settle, then lock the live response.", [{ cls: "live", text: "LIVE" }]) +
        '<div class="trial-card"><div class="status-line live" id="flex-status">Apply light flex, then start the settle</div>' +
        '<div class="trial-value" id="flex-value">—</div>' +
        '<div class="inline-actions"><button class="btn primary" type="button" data-action="trial" data-trial="flex">Start settle</button>' +
        '<button class="btn ghost" type="button" data-action="retake-trial" data-trial="flex">Retake flex</button></div></div>' +
        '<div class="note warn"><b>Two-tier thresholds: Green <0.10°, Yellow <0.30°, Red ≥0.30°.</b> Flex limits below are heuristic. They are not validated tolerances for a commercial wheel mount.</div>'
      ),
      panel(4,
        head(4, "mount", "Bench check summary.", "Repeatability, flip stability, and flex response against explicitly provisional thresholds.", [{ cls: "provisional", text: "HEURISTIC LIMITS" }]) +
        '<div id="mount-results" class="results"></div>' +
        '<div class="disclaimer">Pass here means only that this prototype workflow completed. It is not a product certification or a substitute for mechanical inspection.</div>'
      )
    ].join("");
  }

  // TASK 04 — Yaw decision. Plan, a real 30 s drift, a cross-corner
  // re-mount, then an explicit go/no-go. The point is the mount, not
  // the car: if moving the phone across the car changes the reading,
  // the reference is not stable enough to trust for anything else.
  function composeYaw() {
    return [
      panel(0,
        head(0, "yaw", "Plan the drift test.", "A 30 second drift window followed by a cross-corner re-mount. The clock runs in real time and every reading is a live sensor reading.", [{ cls: "live", text: "LIVE 30 s CLOCK" }]) +
        graphic("thrust-line.svg", "Vehicle reference and thrust line") +
        '<div class="field-grid">' +
        selectField("wizards.yaw.surface", "Surface", [["level", "Level, hard surface"], ["slope", "Known slope (record only)"], ["unknown", "Surface not verified"]]) +
        selectField("wizards.yaw.corner", "First corner", [["FL", "Front left"], ["FR", "Front right"], ["RL", "Rear left"], ["RR", "Rear right"]]) +
        '</div>' +
        '<div class="checklist">' + checkRow("plan-ack", "I understand the 30 s protocol", "The app samples live heading for a full 30 seconds.") + '</div>' +
        '<div class="note"><b>No sequential-yaw toe claim.</b> This test decides whether the mount is stable enough to trust; it does not calculate toe.</div>'
      ),
      panel(1,
        head(1, "yaw", "30 second drift sample.", "Hold the phone still for a real 30-second sample. All values below are live sensor readings.", [{ cls: "live", text: "LIVE" }]) +
        '<div class="trial-card"><div class="yaw-clock" id="yaw-clock">00 / 30 s</div>' +
        '<div class="yaw-bar"><i id="yaw-bar-fill"></i></div>' +
        '<div class="trial-value" id="yaw-live">—</div>' +
        '<div class="status-line live" id="yaw-drift-status">Not started · live 30 s sample</div>' +
        '<div class="inline-actions"><button class="btn primary" type="button" data-action="yaw-start">Start 30 s drift</button>' +
        '<button class="btn ghost" type="button" data-action="yaw-retake">Retake drift</button></div></div>'
      ),
      panel(2,
        head(2, "yaw", "Cross-corner re-mount.", "Move the phone to the opposite corner, refit to the same rigid arm, then settle and lock.", [{ cls: "live", text: "LIVE" }]) +
        '<div class="trial-card"><div class="status-line live" id="remount-status">Re-mount the phone, then start the settle</div>' +
        '<div class="trial-value" id="remount-value">—</div>' +
        '<div class="inline-actions"><button class="btn primary" type="button" data-action="yaw-remount">Start settle</button>' +
        '<button class="btn ghost" type="button" data-action="yaw-retake-remount">Retake re-mount</button></div></div>' +
        '<div class="note"><b>Why this exists.</b> A stable mount should not change its reference when moved across the car. The delta is checked against a prototype threshold.</div>'
      ),
      panel(3,
        head(3, "yaw", "Go / no-go decision.", "Two-tier rating: Green <0.10°, Yellow <0.30°, Red ≥0.30° for both max |drift| and re-mount delta. Neither is a validated product tolerance.", [{ cls: "provisional", text: "HEURISTIC LIMITS" }]) +
        '<div class="metric-grid" id="yaw-metrics"></div>' +
        '<div class="decision-card" id="yaw-decision"></div>' +
        '<div class="checklist">' + checkRow("yaw-accept", "Acknowledge this decision", "Record it in the data sheet and session history.") + '</div>' +
        '<div id="yaw-sheet-brief"></div>'
      ),
      panel(4,
        head(4, "yaw", "Decision data sheet.", "Complete live record for this run. Save it to the session ledger when satisfied.", [{ cls: "live", text: "LIVE DATA" }]) +
        '<div id="yaw-results" class="results"></div>' +
        '<div class="disclaimer">All numeric drift values are live sensor readings. The go/no-go rule is a two-tier rating, not safety or alignment certification.</div>'
      )
    ].join("");
  }

  // TASK 05 — Vehicle / spec profile. A local draft of provisional
  // targets, nothing decoded from a VIN and nothing factory-verified.
  // The presets here (Miata / Silverado / C300) are aftermarket-style
  // example numbers, and the Silverado preset's tyre size is the same
  // assumed 30.5 in used everywhere else. The user has to tick an
  // acknowledgement that these are provisional before saving.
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
        selectField("vehicle.assumedPreset", "Assumed tire-size preset", [["custom", "Custom / override"], ["miata", "Weekend Miata · ASSUMED 25.0 in"], ["silverado", "Silverado 2500HD · 30.5 in — calculated from factory LT245/75R16, actual fitted size unconfirmed"], ["c300", "C300 · ASSUMED 26.0 in"]]) +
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

  // Picks which wizard's panels to build. One task, one set of
  // panels; render() only rebuilds this when the task changes.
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

  // Paints the bottom-nav tabs: which job is active, and whether
  // each wizard is READY, IN PROGRESS, or SAVED. The tab status dot
  // carries data-task-state, so it gets the level colour only — no
  // text is written into the dot, or the dot would become a label.
  // (The old task-card hub is gone; the tabs are the hub now.)
  function paintHub() {
    $$(".task-card, .tab-btn").forEach(function (card) {
      var t = card.getAttribute("data-task");
      card.classList.toggle("active", t === state.task);
      var w = state.wizards[t];
      var badge = $('[data-task-state="' + t + '"]');
      if (!badge) return;
      var level = w.saved ? "saved" : w.step > 0 ? "progress" : "";
      badge.setAttribute("data-level", level);
      if (!badge.classList.contains("tab-dot")) {
        badge.textContent = w.saved ? "SAVED" : w.step > 0 ? "IN PROGRESS" : "READY";
      }
    });
  }

  function paintWorkspaceHeader(meta) {
    $("#workspace-title").textContent = meta.name + " · guided workspace";
    $("#workspace-sub").textContent = meta.sub + " Continue unlocks only when the current step's evidence is present.";
    $("#task-badge").textContent = meta.badge;
  }

  // Paints the left rail: step list with done/active/locked marks,
  // the step counter, the progress bar, and the vehicle/wheel summary.
  // Steps ahead of the current one are shown locked and cannot be
  // jumped to (goToStep enforces that too).
  function paintRail(task, meta) {
    var w = state.wizards[task];
    $("#rail-task-name").textContent = meta.name;
    $("#step-list").innerHTML = meta.steps.map(function (name, i) {
      var cls = i < w.step ? "done" : i === w.step ? "active" : "locked";
      var glyph = i < w.step ? "✓" : i === w.step ? String(i + 1) : "·";
      return '<li data-goto-step="' + i + '" class="' + cls + '"' + (i === w.step ? ' aria-current="step"' : "") +
        ' tabindex="0" role="button"' +
        ' title="' + esc(i <= w.step ? "Go to this step" : "Locked until reached") + '"><span class="dot">' + glyph +
        '</span><span>' + esc(name) + '</span></li>';
    }).join("");
    var pct = Math.round((w.step / Math.max(1, meta.steps.length - 1)) * 100);
    $("#step-counter").textContent = "STEP " + (w.step + 1) + " OF " + meta.steps.length;
    $("#progress-fill").style.width = pct + "%";
    $("#progress").setAttribute("aria-valuenow", String(pct));
    $("#rail-vehicle").textContent = (state.vehicle.name || "").trim() || "No vehicle set";
    $("#rail-wheel").textContent = "Wheel " + (state.wizards.measure.wheel || "—") + '"';
    $("#rail-mode").textContent = "LIVE where noted";
  }

  // Paints the Back / Continue buttons and the gate hint. Continue
  // is disabled unless panelReady says the step's evidence is present,
  // and on the last step it becomes Save session. The button label and
  // the hint are the user's only guide to the gating, so keep them
  // honest.
  function paintNav(task, meta) {
    var w = state.wizards[task];
    var last = w.step === meta.steps.length - 1;
    $("#back-btn").disabled = w.step === 0;
    $("#next-btn").disabled = !panelReady(task, w.step);
    $("#next-btn").textContent = last ? (w.saved ? "Saved ✓" : "Save session ✓") : "Continue →";
    $("#nav-hint").textContent = gateHint(task, w.step, w.saved);
    $("#workspace-notice").textContent = state.view.notice || "";
  }

  // Paints the session ledger: newest saved session at the top, with
  // its id, task, vehicle, date and one-line status.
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

  // After every render, pushes state back into the form fields so
  // the screen agrees with state. The field the user is typing in is
  // left alone (document.activeElement check) — otherwise every
  // keystroke would be overwritten by the re-render it triggered.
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

  // One-line status setter for the trial cards: text plus an optional
  // class (live / ok) that colours it. Does nothing if the element is
  // not on the current screen.
  function setStatus(id, text, cls) {
    var el = $("#" + id);
    if (!el) return;
    el.textContent = text;
    el.className = "status-line" + (cls ? " " + cls : "");
  }

  // Keeps the Measure wizard's screen in step with its state: arm
  // extension guide, the three setup checks, the calibration dial, the
  // four corner tiles, the live gauge, and the results table. Two
  // things to know: the arm extension is just wheel diameter x 25.4 / 2
  // (radius in mm) — a fitting guide, not a machined dimension; and the
  // results table's "IN USER RANGE" badge uses a flat +/-1.0 degree
  // window around 0.0, which is a user target, not a factory spec. The
  // gauge needle turns 12 degrees of needle per degree of camber so
  // small angles are visible. If the user is on the measure step, has
  // a live sensor, and is not already measuring, this starts the live
  // settle automatically — that is why the reading appears without a
  // tap. The lock button stays disabled until the reading has settled.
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
      sensorStatus.innerHTML = '<span class="pulse"></span>' + (w.calibrated ? "Live baseline zeroed — ready to measure" :
        (state.view.timers.cal ? "Measuring live baseline…" : "Waiting to start"));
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
    if (w.step === 4 && key && w.corners[key] === null && !w.settled && !state.view.timers.measure && sensorHasRecentEvent()) startMeasureLive();
    if ($("#live-corner")) $("#live-corner").textContent = key ? CORNER_NAMES[key] : "ALL DONE";
    if ($("#live-angle")) $("#live-angle").textContent = w.live === null ? "—" : signed(w.live, 1);
    var liveUnit = $("#live-angle-unit");
    if (liveUnit) liveUnit.textContent = (w.live !== null || sensorHasRecentEvent()) ? "° LIVE" : "NO SENSOR";
    if ($("#gauge-needle")) $("#gauge-needle").style.transform = "rotate(" + ((w.live || 0) * 12) + "deg)";
    if ($("#stability")) {
      $("#stability").className = "stability" + (w.settled ? " ready" : "");
      $("#stability-text").textContent = !key ? "All four corners locked" :
        !sensorHasRecentEvent() ? "NO SENSOR CONNECTED — enable motion sensors" :
        w.settled ? "✓ Reading settled — lock it in" : "Hold still — live reading unsettled";
    }
    if ($("#lock-btn")) $("#lock-btn").disabled = !(key && w.settled && w.corners[key] === null);
    if ($("#retake-btn")) $("#retake-btn").disabled = !key || w.corners[key] !== null;

    if ($("#measure-results")) {
      var rows = CORNERS.map(function (k) {
        var v = w.corners[k] || "—";
        var n = Number.parseFloat(v);
        var inSpec = isFinite(n) && Math.abs(n) <= 1;
        return '<div class="result-row"><div class="rname">' + CORNER_NAMES[k] +
          '<small>LIVE CAMBER · user target 0.0° ±1.0°</small></div><div class="rvalue">' + esc(v) +
          '</div><div class="badge ' + (inSpec ? "in" : "out") + '">' + (inSpec ? "IN USER RANGE" : "REVIEW") + '</div></div>';
      }).join("");
      var modes = Object.keys(w.modes).filter(function (k) { return w.modes[k]; }).join(", ") || "none";
      $("#measure-results").innerHTML = rows + exportButtons() + '<div class="note"><b>Notes:</b> ' + esc(modes) +
        '. Toe was not measured here; caster and thrust claims remain approximate or provisional.</div>';
    }
  }

  // Keeps the Toe wizard's screen in step: the delta readout, the
  // per-axle status line, lock/retake buttons, and the results table.
  // The lock button is only enabled when the tapes pass tapeValid and
  // no settle timer is running; the results table labels each axle
  // ASSUMED EST. or ESTIMATE depending on where its diameter came from.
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
      else if (state.view.timers.toe && state.view.toeAxle === axle) { status = "SETTLING TAPE GEOMETRY"; cls = "live"; }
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
      $("#toe-results").innerHTML = rows + exportButtons();
    }
  }

  // One trial card (a refit, the flip, or the flex test): status line,
  // live-or-locked value, and start/lock/retake buttons. The button
  // label changes with the trial's state — Start settle, then Lock,
  // then Locked — so the button itself tells the user where they are.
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
    else if (running) { text = "SETTLING · LIVE READING"; cls = "live"; }
    else if (obj.settled) { text = "✓ Reading settled — lock " + label; cls = "ok"; }
    else { text = "Seat the mount, then settle " + label; cls = "live"; }
    setStatus(kind + "-status", text, cls);
    if (valueEl) {
      valueEl.textContent = obj.live === null ? "—" : angle(obj.live) + (obj.locked ? "" : " LIVE");
      valueEl.className = "trial-value" + (obj.locked ? " locked" : "");
    }
    if (btn) {
      btn.disabled = allFiveDone || !!running || obj.locked;
      btn.textContent = allFiveDone ? "Five captured" : obj.locked ? "Locked" : obj.settled ? "Lock " + label : "Start settle";
    }
    if (retake) retake.disabled = !obj.locked && !obj.settled && !running && !allFiveDone;
  }

  // Keeps the Mount wizard's screen in step: arm guide, the five
  // refit slots, the three trial cards, and the results. The results
  // only appear once mountVerdict has all its inputs; until then the
  // screen says the bench check is incomplete and GATED, rather than
  // showing a partial verdict.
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
        '<div class="metric-grid"><div class="metric"><span>FIVE-REFIT SPREAD</span><strong class="' + (v.spread < 0.10 ? "acid" : v.spread < 0.30 ? "cyan" : "magenta") + '">' + fmt(v.spread, 1) + '°</strong></div>' +
        '<div class="metric"><span>FLIP Δ FROM MEAN</span><strong class="' + (v.flipDelta < 0.10 ? "acid" : v.flipDelta < 0.30 ? "cyan" : "magenta") + '">' + fmt(v.flipDelta, 1) + '°</strong></div>' +
        '<div class="metric"><span>FLEX Δ FROM MEAN</span><strong class="' + (v.flexDelta < 0.10 ? "acid" : v.flexDelta < 0.30 ? "cyan" : "magenta") + '">' + fmt(v.flexDelta, 1) + '°</strong></div></div>' +
        '<div class="result-row"><div class="rname">Overall bench verdict<small>*Two-tier limits: Green <0.10°, Yellow <0.30°, Red ≥0.30° for spread, flip Δ and flex Δ</small></div>' +
        '<div class="rvalue">' + esc(badge) + '</div><div class="badge ' + cls + '">' + esc(v.pass ? "GO" : v.warn ? "CAUTION" : "NO-GO") + '</div></div>' +
        '<div class="note warn"><b>Not a certification.</b> These thresholds are the two-tier rating (Green <0.10°, Yellow <0.30°, Red ≥0.30°) and are unvalidated.</div>' + exportButtons();
    }
  }

  // Repaints the yaw drift clock, progress bar, latest live reading
  // and status line on every 500 ms tick of the drift run. This is
  // called from the timer, not from render(), so the clock keeps
  // moving without rebuilding the whole wizard.
  function paintYawTick() {
    var w = state.wizards.yaw;
    if ($("#yaw-clock")) $("#yaw-clock").textContent = String(w.elapsed).padStart(2, "0") + " / 30 s";
    if ($("#yaw-bar-fill")) $("#yaw-bar-fill").style.width = Math.min(100, (w.elapsed / 30) * 100) + "%";
    if ($("#yaw-live")) {
      $("#yaw-live").textContent = w.drift.length ? signed(w.drift[w.drift.length - 1], 1) + "° LIVE" : "—";
    }
    if ($("#yaw-drift-status")) {
      $("#yaw-drift-status").className = "status-line live";
      $("#yaw-drift-status").textContent = state.view.yawRunning ? "RUNNING · LIVE 30 s CLOCK" :
        w.driftDone ? "✓ 30 live seconds captured" : w.elapsed > 0 ? "PAUSED · resume or retake" : "Not started · live 30 s sample";
    }
    var btn = $('[data-action="yaw-start"]');
    if (btn) {
      btn.disabled = w.driftDone || state.view.yawRunning;
      btn.textContent = w.driftDone ? "Drift complete" : w.elapsed > 0 ? "Resume 30 s drift" : "Start 30 s drift";
    }
    var retake = $('[data-action="yaw-retake"]');
    if (retake) retake.disabled = !w.driftDone && w.elapsed === 0;
  }

  // The yaw data sheet: protocol, surface, corner, sample count,
  // max/mean drift, re-mount reading and delta, and the decision. It is
  // shown on both the decision step and the results step so the user
  // can see the numbers the verdict was based on.
  function yawSheetMarkup() {
    var w = state.wizards.yaw;
    var d = yawDecision();
    var rows = [
      ["Protocol", "30 s drift + cross-corner re-mount"],
      ["Surface", w.surface || "—"],
      ["First corner", w.corner || "—"],
      ["Drift samples", String(w.drift.length)],
      ["Max |drift|", d ? fmt(d.max, 1) + "° LIVE" : "—"],
      ["Mean |drift|", d ? fmt(d.mean, 1) + "° LIVE" : "—"],
      ["Re-mount reading", w.remount.locked ? angle(w.remount.live) + " LIVE" : "—"],
      ["Re-mount delta", d ? fmt(d.delta, 1) + "° LIVE" : "—"],
      ["Go / no-go", d ? (d.go ? "GO" : "NO-GO") : "GATED"]
    ].map(function (pair) {
      return "<tr><th>" + esc(pair[0]) + "</th><td>" + esc(pair[1]) + "</td></tr>";
    }).join("");
    return '<table class="data-sheet"><tbody>' + rows + '</tbody></table>';
  }

  // Keeps the Yaw wizard's screen in step: clock, re-mount trial
  // card, the metric tiles, the decision card, and the results. The
  // metric tiles colour each number by the two-tier limits, and the
  // third tile is a reminder of the limits themselves, not a reading.
  function syncYaw(w) {
    paintYawTick();
    var remountRunning = state.view.timers.yawRemount && state.view.mountTrialKind === "yaw-remount";
    var text, cls;
    if (w.remount.locked) { text = "✓ Re-mount locked — retake to replace"; cls = "ok"; }
    else if (remountRunning) { text = "SETTLING · LIVE READING"; cls = "live"; }
    else if (w.remount.settled) { text = "✓ Reading settled — lock the re-mount"; cls = "ok"; }
    else { text = "Re-mount the phone, then start the settle"; cls = "live"; }
    setStatus("remount-status", text, cls);
    if ($("#remount-value")) {
      $("#remount-value").textContent = w.remount.live === null ? "—" : angle(w.remount.live) + (w.remount.locked ? "" : " LIVE");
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
        '<div class="metric"><span>MAX |DRIFT| · LIVE</span><strong class="' + (d && d.max < 0.10 ? "acid" : d && d.max < 0.30 ? "cyan" : "magenta") + '">' + (d ? fmt(d.max, 1) + "°" : "—") + '</strong></div>' +
        '<div class="metric"><span>RE-MOUNT Δ · LIVE</span><strong class="' + (d && d.delta < 0.10 ? "acid" : d && d.delta < 0.30 ? "cyan" : "magenta") + '">' + (d ? fmt(d.delta, 1) + "°" : "—") + '</strong></div>' +
        '<div class="metric"><span>TIER · TWO-TIER</span><strong class="cyan">Green &lt;0.10°</strong></div>';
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
        '<div class="result-row"><div class="rname">Yaw decision<small>30 s drift + cross-corner re-mount · LIVE</small></div>' +
        '<div class="rvalue">' + (d ? (d.go ? "GO" : "NO-GO") : "—") + '</div><div class="badge ' + (d && d.go ? "in" : "out") + '">' + (d && d.go ? "GO" : "REVIEW") + '</div></div>' +
        yawSheetMarkup() + exportButtons();
    }
  }

  // Keeps the Spec wizard's results table in step. Every row is
  // labelled PROVISIONAL, and caster carries APPROX · UNVALIDATED —
  // the labels are part of the data here, not decoration.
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

  // Same job as paintYawTick, for the Calibrate wizard's drift run:
  // clock, bar, latest reading, status, and the start/retake buttons.
  // The two wizards share startDrift but keep separate paint functions
  // because they write to different element ids.
  function paintCalTick() {
    var w = state.wizards.calibrate;
    if ($("#cal-clock")) $("#cal-clock").textContent = String(w.elapsed).padStart(2, "0") + " / 30 s";
    if ($("#cal-bar-fill")) $("#cal-bar-fill").style.width = Math.min(100, (w.elapsed / 30) * 100) + "%";
    if ($("#cal-live")) {
      $("#cal-live").textContent = w.drift.length ? signed(w.drift[w.drift.length - 1], 1) + "° LIVE" : "—";
    }
    if ($("#cal-drift-status")) {
      $("#cal-drift-status").className = "status-line live";
      $("#cal-drift-status").textContent = state.view.calibrateDriftRunning ? "RUNNING · LIVE 30 s CLOCK" :
        w.driftDone ? "✓ 30 live seconds captured" : w.elapsed > 0 ? "PAUSED · resume or retake" : "Not started · live 30 s sample";
    }
    var btn = $('[data-action="cal-drift-start"]');
    if (btn) {
      btn.disabled = w.driftDone || state.view.calibrateDriftRunning;
      btn.textContent = w.driftDone ? "Drift complete" : w.elapsed > 0 ? "Resume 30 s drift" : "Start 30 s drift";
    }
    var retake = $('[data-action="cal-drift-retake"]');
    if (retake) retake.disabled = !w.driftDone && w.elapsed === 0;
  }

  // The calibration data sheet, including the line that two-device
  // mode is DORMANT FRAMEWORK ONLY — so nobody mistakes a single-phone
  // calibration for a two-phone one.
  function calSheetMarkup() {
    var w = state.wizards.calibrate;
    var d = calibrationDecision();
    var rows = [
      ["Mode", "Single phone · rigid mount"],
      ["Surface", "Flat / level / non-metallic"],
      ["Phone seating", "Flat back / bump seated / no magnets"],
      ["Zero / sync", w.zero.locked ? angle(w.zero.live) + " LIVE" : "GATED"],
      ["Drift samples", String(w.drift.length) + " · LIVE"],
      ["Max |drift|", d ? fmt(d.max, 1) + "° LIVE" : "—"],
      ["Mean |drift|", d ? fmt(d.mean, 1) + "° LIVE" : "—"],
      ["Two-tier rating", "Green <0.10° · Yellow <0.30° · Red ≥0.30°"],
      ["Go / no-go", d ? (d.go ? "GO" : "NO-GO") : "GATED"],
      ["Two-device mode", "DORMANT FRAMEWORK ONLY"]
    ].map(function (pair) {
      return "<tr><th>" + esc(pair[0]) + "</th><td>" + esc(pair[1]) + "</td></tr>";
    }).join("");
    return '<table class="data-sheet"><tbody>' + rows + '</tbody></table>';
  }

  // Keeps the Calibrate wizard's screen in step: zero trial card,
  // drift clock, metric tiles, decision card, data sheet and results.
  // Until the decision exists, the decision card says AWAITING DATA
  // rather than showing a verdict with no numbers behind it.
  function syncCalibrate() {
    var w = state.wizards.calibrate;
    paintCalTick();
    var running = !!state.view.timers.calZero;
    var text, cls;
    if (w.zero.locked) { text = "✓ Zero / sync locked — retake to replace"; cls = "ok"; }
    else if (running) { text = "SETTLING · LIVE READING"; cls = "live"; }
    else if (w.zero.settled) { text = "✓ Reading settled — lock the zero"; cls = "ok"; }
    else { text = "Start the live zero / sync"; cls = "live"; }
    setStatus("cal-zero-status", text, cls);
    if ($("#cal-zero-value")) {
      $("#cal-zero-value").textContent = w.zero.live === null ? "—" : angle(w.zero.live) + (w.zero.locked ? "" : " LIVE");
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
        '<div class="metric"><span>LOCKED ZERO · LIVE</span><strong class="cyan">' + (w.zero.locked ? angle(w.zero.live) : "—") + '</strong></div>' +
        '<div class="metric"><span>MAX |DRIFT| · LIVE</span><strong class="' + (d && d.go ? "acid" : "magenta") + '">' + (d ? fmt(d.max, 1) + "°" : "—") + '</strong></div>' +
        '<div class="metric"><span>TIER · TWO-TIER</span><strong>Green &lt;0.10°</strong></div>';
    }
    if ($("#cal-decision")) {
      $("#cal-decision").className = "decision-card" + (d ? (d.go ? " go" : " no-go") : "");
      $("#cal-decision").innerHTML = '<span class="mono-label"> DECISION · SINGLE PHONE</span>' +
        '<strong>' + (d ? (d.go ? "GO" : "NO-GO") : "AWAITING DATA") + '</strong>' +
        '<span class="fineprint">' + (d ? "Max live drift compared with the two-tier rating (Green <0.10°, Yellow <0.30°, Red ≥0.30°). Two-device together-calibration remains dormant." : "Lock the zero and complete the 30 s sample first.") + '</span>';
    }
    if ($("#cal-sheet-brief")) $("#cal-sheet-brief").innerHTML = calSheetMarkup();
    if ($("#cal-results")) {
      $("#cal-results").innerHTML =
        '<div class="result-row"><div class="rname">Single-phone calibration<small>LIVE · not factory-verified · not rack-verified</small></div>' +
        '<div class="rvalue">' + (d ? (d.go ? "GO" : "NO-GO") : "—") + '</div><div class="badge ' + (d && d.go ? "in" : "out") + '">' + (d && d.go ? "GO" : "REVIEW") + '</div></div>' +
        calSheetMarkup() + exportButtons();
    }
  }

  // Dispatch: hands the current task to its own sync function.
  // render() calls this after the panels exist, so every sync function
  // can assume its elements are in the document.
  function syncWizard(task) {
    var w = state.wizards[task];
    if (task === "calibrate") syncCalibrate();
    if (task === "measure") syncMeasure(w);
    else if (task === "toe") syncToe(w);
    else if (task === "mount") syncMount(w);
    else if (task === "yaw") syncYaw(w);
    else if (task === "spec") syncSpec();
  }

  // THE one repaint. Sensor chip, hub, header, rail, nav, history,
  // then — only if the task changed — rebuild the wizard panels, then
  // show the current step's panel and sync its fields and live values.
  // Everything that changes state ends by calling this, which is why
  // the screen can never show a value the state does not hold.
  function render() {
    updateSensorUI();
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

  /* ---------- live timers (real sensor readings, real time) ---------- */

  // SETTLE RULE — the same rule behind every lockable live reading
  // (camber corners, zero, refits, flip, flex, re-mount). Polls the
  // live sample function about every 200 ms (5 Hz) and keeps the last
  // 10 readings. It only settles when those 10 span 0.10 degrees or
  // less AND stay that tight for at least 1.5 seconds — one quiet
  // moment is not enough, the phone has to stay still. The settled
  // value is the mean of the 10, rounded to 0.1. If the sample is null
  // (no sensor), the window is thrown away and nothing settles: a
  // missing sensor can never produce a locked reading. Returns the
  // interval handle so the caller can stop it.
  function liveSettle(sampleFn, onSettled, intervalMs) {
    // Polls a live sample function at ~5 Hz. Settles when the last ~10
    // readings span <= 0.10 deg for at least 1.5 s. Returns null (no sensor)
    // if sampleFn returns null. Returns the interval handle.
    var window_ = [];
    var settledSince = null;
    return setInterval(function () {
      var v = sampleFn();
      if (v === null || v === undefined || !isFinite(Number(v))) {
        window_ = []; settledSince = null;
        return;
      }
      window_.push(Number(v));
      if (window_.length > 10) window_.shift();
      if (window_.length >= 10) {
        var span = Math.max.apply(null, window_) - Math.min.apply(null, window_);
        if (span <= 0.10) {
          if (settledSince === null) settledSince = Date.now();
          if (Date.now() - settledSince >= 1500) {
            var mean = window_.reduce(function (a, b) { return a + b; }, 0) / window_.length;
            onSettled(round1(mean));
          }
        } else settledSince = null;
      }
    }, intervalMs || 200);
  }

  // Starts the live settle for the current corner in the Measure
  // wizard. Refuses quietly if the corner is already locked, already
  // settled, or already measuring — and, importantly, refuses with a
  // NO SENSOR notice if there is no recent sensor event, instead of
  // starting a settle that could never complete.
  function startMeasureLive() {
    var w = state.wizards.measure;
    var key = CORNERS[w.cornerIndex];
    if (!key || w.corners[key] !== null || w.settled || state.view.timers.measure) return;
    clearTimer("measure");
    w.settled = false;
    w.live = null;
    if (!sensorHasRecentEvent()) {
      w.live = null;
      state.view.notice = "NO SENSOR CONNECTED — enable motion sensors, then retry.";
      setTimeout(function () { render(); }, 0);
      return;
    }
    state.view.timers.measure = liveSettle(getCamberDeg, function (mean) {
      clearTimer("measure");
      w.live = mean;
      w.settled = true;
      render();
    });
    render();
  }

  // Locks a set of tape measurements — but note this is NOT a sensor
  // settle. Tapes are numbers the user typed in, so there is nothing
  // live to settle; the 900 ms pause is just a beat that stops the
  // lock feeling instant and gives the status line time to say
  // SETTLING. Do not "fix" this to call liveSettle: there is no sample
  // function for a tape measure.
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

  // Starts the live settle for one mount trial (a refit, the flip, or
  // the flex test). Same NO SENSOR refusal as the measure live start:
  // no sensor, no trial, no invented number.
  function startMountTrial(kind) {
    var w = state.wizards.mount;
    var obj = kind === "five" ? w.trial : w[kind];
    if (!obj || obj.locked || obj.settled) return;
    if (!sensorHasRecentEvent()) {
      state.view.notice = "NO SENSOR CONNECTED — enable motion sensors, then retry.";
      render();
      return;
    }
    clearTimer("mount");
    state.view.mountTrialKind = kind;
    obj.status = "SETTLING";
    state.view.timers.mount = liveSettle(getCamberDeg, function (mean) {
      clearTimer("mount");
      state.view.mountTrialKind = null;
      obj.live = mean;
      obj.settled = true;
      obj.status = "SETTLED";
      render();
    });
    render();
  }

  // Locks a settled mount trial. For a refit ("five") the settled
  // value is pushed onto the list of five and the trial is reset for
  // the next refit; flip and flex just lock in place. Locking is only
  // possible from settled — an unsettled reading cannot be locked.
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

  // Undoes a mount trial. For a refit it pops the last value off the
  // list of five; flip/flex get a fresh blank trial. The timer is
  // stopped first so a settle finishing late cannot write into the
  // fresh trial.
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

  // Starts the Calibrate wizard's zero. First it snapshots the
  // phone's current beta/gamma/heading as the zero reference — that is
  // what "zero" means here: everything after is measured relative to
  // the phone's attitude at this moment, on this surface. Then it runs
  // the settle rule on camber. When it settles, the locked zero reads
  // 0.0 by definition (camber is gamma minus zero-gamma, and at the
  // zero they are equal) — that 0.0 is arithmetic, not a measurement,
  // so do not be surprised that it is exact. Needs a live sensor first.
  function startCalZero() {
    var w = state.wizards.calibrate;
    if (w.zero.locked || w.zero.settled || state.view.timers.calZero) return;
    if (!sensorHasRecentEvent()) {
      state.view.notice = "NO SENSOR CONNECTED — enable motion sensors, then retry.";
      render();
      return;
    }
    clearTimer("calZero");
    sensor.zeroBeta = sensor.beta;
    sensor.zeroGamma = sensor.gamma;
    sensor.zeroHeading = getHeadingDeg();
    w.zero = freshTrial();
    w.zero.status = "SETTLING";
    state.view.timers.calZero = liveSettle(function () { return getCamberDeg(); }, function (mean) {
      clearTimer("calZero");
      w.zero.live = 0.0;
      w.zero.settled = true;
      w.zero.status = "SETTLED";
      render();
    });
    render();
  }

  // REAL 30-SECOND DRIFT — shared by the Calibrate and Yaw wizards.
  // Samples live heading at 2 Hz (every 500 ms) for exactly 30 seconds
  // of wall-clock time: 60 samples. No accelerated clock, no fabricated
  // values — if the sensor stops delivering, that tick is skipped and
  // the elapsed count does not advance on invented data. Each sample
  // is stored twice: as a relative drift value (heading minus the zero
  // heading, wrapped to -180..+180 so crossing north does not look
  // like a 359-degree jump) and as a full time-series row
  // {t_s, heading_deg, rel_deg} that the export keeps raw. The
  // wrapping maths ((x + 540) % 360) - 180 is the standard way to pull
  // an angle difference into range; do not "simplify" it.
  function startDrift(w, runningKey, timerKey, paintFn) {
    // Real 30-second drift: samples live heading at 2 Hz for exactly 30 s.
    // No accelerated clock, no fabricated values.
    if (w.driftDone) return;
    if (!sensorHasRecentEvent()) {
      state.view.notice = "NO SENSOR CONNECTED — enable motion sensors, then retry.";
      render();
      return;
    }
    clearTimer(timerKey);
    w.elapsed = 0;
    w.drift = [];
    w.driftSeries = [];
    w.driftDone = false;
    state.view[runningKey] = true;
    var zeroHeading = sensor.zeroHeading != null ? sensor.zeroHeading : getHeadingDeg();
    var startAt = Date.now();
    state.view.timers[timerKey] = setInterval(function () {
      var t = (Date.now() - startAt) / 1000;
      var heading = getHeadingDeg();
      if (heading === null) { paintFn(); return; }
      var rel = round1(((heading - zeroHeading + 540) % 360) - 180);
      w.drift.push(rel);
      w.driftSeries.push({ t_s: round1(t), heading_deg: round1(heading), rel_deg: rel });
      w.elapsed = Math.min(30, Math.floor(t));
      paintFn();
      if (t >= 30) {
        clearTimer(timerKey);
        state.view[runningKey] = false;
        w.elapsed = 30;
        w.driftDone = true;
        invalidateSaved();
        render();
      }
    }, 500);
    render();
  }

  function startCalDrift() { startDrift(state.wizards.calibrate, "calibrateDriftRunning", "calDrift", paintCalTick); }

  function startYawDrift() { startDrift(state.wizards.yaw, "yawRunning", "yaw", paintYawTick); }

  // Starts the live settle for the yaw re-mount trial: the phone has
  // been moved to the opposite corner and refitted, and this settles a
  // fresh reading to compare against the drift run's last value.
  function startYawRemount() {
    var w = state.wizards.yaw;
    var obj = w.remount;
    if (obj.locked || obj.settled) return;
    if (!sensorHasRecentEvent()) {
      state.view.notice = "NO SENSOR CONNECTED — enable motion sensors, then retry.";
      render();
      return;
    }
    clearTimer("yawRemount");
    state.view.mountTrialKind = "yaw-remount";
    obj.status = "SETTLING";
    state.view.timers.yawRemount = liveSettle(getCamberDeg, function (mean) {
      clearTimer("yawRemount");
      state.view.mountTrialKind = null;
      obj.live = mean;
      obj.settled = true;
      obj.status = "SETTLED";
      render();
    });
    render();
  }

  /* ---------- export (alignment-yaw-logger-export-v1) ---------- */

  // The Export JSON / Export CSV buttons, stamped into every results
  // screen. They download a file; nothing is uploaded anywhere.
  function exportButtons() {
    return '<div class="inline-actions"><button class="btn small ghost" type="button" data-action="export-json">Export JSON</button>' +
      '<button class="btn small ghost" type="button" data-action="export-csv">Export CSV</button></div>';
  }

  // Builds the export file (format alignment-yaw-logger-export-v1).
  // Read the nulls carefully — they are the point, not gaps:
  // - caster_sweep and dual are null because caster was not measured
  //   as a sweep here and there is no second device in single-phone mode.
  // - total_front_toe_deg and per_wheel_toe_deg are null BY DESIGN:
  //   per-wheel toe from yaw is biased even when total toe is perfect,
  //   so SightLine never computes it from yaw. Toe lives only in
  //   toe_plates, from tape measurements.
  // - front_tape / rear_tape are null in this object even though the
  //   toe wizard holds tape values — the export carries the computed
  //   per/total degrees, not the raw tapes. (That is the current shape;
  //   if raw tapes are ever needed in the file, add them here.)
  // - yaw_zero_at is null: the zero heading is recorded, but not the
  //   time it was taken.
  // - sample is false, always: this file only ever contains live data.
  // The spec row is the Silverado LEMON 2001 row (verified=false for
  // the 2001-to-2003 year mismatch) ONLY when the Silverado is selected;
  // any other vehicle exports spec_row: null, and the tyre note +
  // warnings say so in plain language inside the file.
  // Export identity follows the SELECTED vehicle (M2, audit 2026-12-08) —
  // it used to hardcode the Silverado for every vehicle. Only the
  // Silverado has a factory spec row in this build (LEMON 2001 row,
  // verified=false for the year mismatch). C300 / Miata / custom export
  // spec_row: null — no factory row is loaded for them, and the file
  // must not claim the Silverado row.
  function exportVehicleIdentity() {
    var v = state.vehicle, preset = v.assumedPreset || "custom";
    var ids = { silverado: "silverado-2500hd-2003", c300: "c300-2008", miata: "miata-1995" };
    var id = ids[preset] || ("custom" + (v.year ? "-" + v.year : ""));
    var specRow = null;
    if (preset === "silverado") {
      specRow = { row_id: "silverado-factory-lemon-gmt800", label: "GM Factory — LEMON 2001 Silverado 2500 HD (GMT800 K25HD)", kind: "factory", source: "LEMON — 2001 Chevrolet Silverado 2500 HD factory alignment table, GMT800 K25HD row", verified: false };
    }
    return { id: id, specRow: specRow };
  }

  function buildExportJSON() {
    var cal = state.wizards.calibrate, yaw = state.wizards.yaw, meas = state.wizards.measure;
    var toeF = tapeCalc("front"), toeR = tapeCalc("rear");
    var driftSeries = (yaw.driftSeries && yaw.driftSeries.length ? yaw.driftSeries : cal.driftSeries) || [];
    var ident = exportVehicleIdentity();
    return {
      format: "alignment-yaw-logger-export-v1", app: "sightline-live",
      exported_at: new Date().toISOString(), sample: false,
      vehicle: { id: ident.id, name: state.vehicle.name || "", year: state.vehicle.year || "", make: "", model: state.vehicle.model || "" },
      spec_row: ident.specRow,
      tire_diameter_in: Number(state.vehicle.assumedTireSize) || null,
      tire_diameter_note: ident.specRow ? "Silverado 30.5 in calculated from factory LT245/75R16; actual fitted size unconfirmed." : "Tire diameter " + (state.vehicle.assumedTireSize || "?") + " in is an ASSUMED placeholder for the " + (state.vehicle.model || "selected vehicle") + "; actual fitted size unconfirmed. No factory spec row is loaded for this vehicle.",
      mode: "single",
      devices: [{ label: "A", role: "sensor", model: "this device" }],
      heading_source: sensor.headingSource,
      zeros: { yaw_zero_deg: sensor.zeroHeading, camber_zero_deg: sensor.zeroGamma, yaw_zero_at: null },
      stability_test: { drift_series: driftSeries, drift_deg: driftSeries.length ? round1(Math.max.apply(null, driftSeries.map(function (p) { return Math.abs(p.rel_deg); }))) : null, verdict: yaw.driftDone || cal.driftDone ? "live 30 s sample" : "not measured" },
      readings: {
        single: { FL: meas.corners.FL, FR: meas.corners.FR, RL: meas.corners.RL, RR: meas.corners.RR },
        caster_sweep: null,
        dual: null,
        runs: [{ run_id: 1, trial_id: "run1_normal", pass: "normal", left_device_id: "A", right_device_id: null, corner: yaw.corner || "FL" },
               { run_id: 2, trial_id: "run2_swapped", pass: "remount", left_device_id: "A", right_device_id: null, corner: yaw.corner || "FL", remount_deg: yaw.remount.locked ? yaw.remount.live : null }]
      },
      computed: { total_front_toe_deg: null, per_wheel_toe_deg: null,
        thrust_note: "Yaw gives trustworthy TOTAL toe only; per-wheel yaw toe is biased even when total toe is perfect. Toe is plates-only in SightLine." },
      toe_plates: { front_tape: null, rear_tape: null, per_wheel_deg: toeF ? toeF.per : null, total_deg: toeF ? toeF.total : null, rear_per_wheel_deg: toeR ? toeR.per : null, rear_total_deg: toeR ? toeR.total : null },
      warnings: ident.specRow ? ["Live sensor readings only — nothing in this file was invented.", "Per-wheel toe from yaw is NOT included (biased).", "Silverado factory row verified=false for the 2001-to-2003 year mismatch only.", "Tire diameter 30.5 in is calculated from factory LT245/75R16; actual fitted size unconfirmed."] : ["Live sensor readings only — nothing in this file was invented.", "Per-wheel toe from yaw is NOT included (biased).", "No factory spec row is loaded for this vehicle — export carries the selected vehicle only, no factory targets.", "Tire diameter is an ASSUMED placeholder; actual fitted size unconfirmed."]
    };
  }

  // Builds the CSV twin of the JSON export: one row per drift sample,
  // with the raw heading and the relative drift. Camber columns are
  // left blank on these rows because a drift sample is a heading
  // sample, not a camber reading — blank means "not this kind of
  // sample", not zero. If there was no drift run, the file is headers
  // only, which is honest: no samples, no rows.
  function buildExportCSV() {
    var rows = [["exported_at", "vehicle_id", "spec_row_id", "mode", "device", "t_iso", "yaw_raw_deg", "camber_raw_deg", "yaw_rel_deg", "camber_rel_deg", "corner", "phase", "trial_id", "run_id"]];
    var exp = buildExportJSON();
    var series = exp.stability_test.drift_series || [];
    series.forEach(function (p) {
      rows.push([exp.exported_at, exp.vehicle.id, exp.spec_row ? exp.spec_row.row_id : "", "single", "A", exp.exported_at, p.heading_deg, "", p.rel_deg, "", exp.readings.runs[0].corner, "stability_30s", "run1_normal", 1]);
    });
    return rows.map(function (r) { return r.join(","); }).join("\n");
  }

  // Turns the JSON or CSV text into a downloadable file with a
  // timestamped name, triggers the download, then releases the object
  // URL a second later so the browser can clean up.
  function downloadExport(kind) {
    var blob, name = "sightline-export-" + new Date().toISOString().slice(0, 19).replace(/[:T]/g, "-") + (kind === "csv" ? ".csv" : ".json");
    if (kind === "csv") blob = new Blob([buildExportCSV()], { type: "text/csv" });
    else blob = new Blob([JSON.stringify(buildExportJSON(), null, 2)], { type: "application/json" });
    var a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = name;
    document.body.appendChild(a); a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
  }

  /* ---------- navigation + sessions ---------- */

  // One-line summary stamped into the session ledger when a wizard is
  // saved, e.g. "CAL GO · MAX 0.1° LIVE" or the four locked cambers.
  // It is a snapshot of the moment of saving, not a live value.
  function summaryFor(task) {
    var w = state.wizards[task];
    if (task === "calibrate") {
      var d = calibrationDecision();
      return "CAL " + (d ? (d.go ? "GO" : "NO-GO") : "—") + " · MAX " + (d ? fmt(d.max, 1) + "° LIVE" : "—");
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

  // Appends the finished wizard to history as SL-0001, SL-0002, ...
  // and marks the wizard saved. Refuses if it was already saved or if
  // the current step's gate is not met, so history can never hold a
  // half-finished or duplicate session. After saving it scrolls the
  // sessions section into view so the user sees the entry land.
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

  // Switches wizard. Timers from the old wizard are stopped first
  // (see clearAllTimers — a settle must not finish on a screen the
  // user has left), the notice is cleared, and the view scrolls to the
  // wizard. Switching to the task you are already on just repaints.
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

  // Jumps to a step, but only backwards or to the current step — the
  // rail shows future steps as locked, and this enforces it. Leaving
  // the Measure step mid-corner also stops its live settle.
  function goToStep(index) {
    var task = state.task;
    var w = state.wizards[task];
    if (index < 0 || index >= state.tasks[task].steps.length || index > w.step) return;
    if (task === "measure" && w.step === 4 && index < 4) clearTimer("measure");
    w.step = index;
    render();
  }

  // Continue button. Does nothing unless the current step's gate
  // passes. On the last step it saves instead of advancing. Leaving
  // the Measure calibration step stops its timer, and arriving at the
  // measure step starts the live settle for the next unlocked corner.
  function goNext() {
    var task = state.task;
    var meta = state.tasks[task];
    var w = state.wizards[task];
    if (!panelReady(task, w.step)) return;
    if (w.step === meta.steps.length - 1) { saveSession(); return; }
    if (task === "measure" && w.step === 3) clearTimer("measure");
    w.step += 1;
    if (task === "measure" && w.step === 4 && !w.settled && w.corners[CORNERS[w.cornerIndex]] === null) startMeasureLive();
    render();
  }

  // Back button. Stops the Measure live settle when leaving the
  // measure step, for the same reason as goToStep: a settle must not
  // keep running for a screen the user has left.
  function goBack() {
    var w = state.wizards[state.task];
    if (w.step === 0) return;
    if (state.task === "measure" && w.step === 4) clearTimer("measure");
    w.step -= 1;
    render();
  }

  /* ---------- one delegated event layer ---------- */

  // One field changed: writes its value into state by its data-field
  // path, and if it was a toe diameter override, breaks the "use
  // assumed size" link so the override is not silently overwritten by
  // the next profile sync. Any edit marks the wizard unsaved.
  function updateField(el) {
    var value = el.type === "checkbox" ? el.checked : el.value;
    var path = el.getAttribute("data-field") || "";
    if (el.hasAttribute("data-field")) setPath(state, path, value);
    if (el.hasAttribute("data-toe-field")) setPath(state, el.getAttribute("data-toe-field"), value);
    if (path.indexOf("wizards.toe.diameter.") === 0) state.wizards.toe.useAssumed = false;
    invalidateSaved();
    render();
  }

  // Applies a whole example preset (vehicle + targets + axle + track
  // widths). These are PROVISIONAL example numbers, not factory specs.
  // The Silverado preset is the 2003 truck and the C300 preset is the
  // 2008 car (years corrected 2026-12-08; both were wrong before).
  // Choosing a preset also re-links the toe wizard to the assumed tyre
  // size.
  function applyPreset(name) {
    var v = state.vehicle;
    if (name === "silverado") {
      v.year = "2003"; v.model = "Chevrolet Silverado 2500HD"; v.assumedPreset = "silverado"; v.assumedTireSize = "30.5"; v.tireDiameter = "30.5";
      v.frontCamber = "0.0"; v.rearCamber = "0.0"; v.caster = "3.5";
      v.frontToe = "0.0"; v.rearToe = "0.0"; v.axle = "solid"; v.trackFront = "69.0"; v.trackRear = "68.0";
    } else if (name === "c300") {
      v.year = "2008"; v.model = "Mercedes-Benz C300"; v.assumedPreset = "c300"; v.assumedTireSize = "26.0"; v.tireDiameter = "26.0";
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

  // One delegated change handler for every checkbox, select and field
  // in the app. Data fields go to updateField; mode/check boxes flip
  // their bit in state; the long list of data-action checkboxes flips
  // the matching wizard flag (surface, seating, collars, acknowledgements
  // and so on). Anything unrecognised is ignored rather than crashing.
  // Every change marks the wizard unsaved and repaints.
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

  // One delegated click handler for every button in the app, routed
  // by data-action. The two zero paths are easy to confuse, so note
  // the difference: "cal-start" (Measure wizard) snapshots the current
  // beta/gamma as zero immediately and marks the wizard calibrated —
  // a quick snapshot with no settle, so trust it less than the
  // Calibrate wizard's settled zero ("cal-zero", which runs
  // startCalZero and the settle rule). Lock buttons only ever lock a
  // reading that has already settled; retakes throw the trial away
  // and start again. Every branch ends in render().
  function handleAction(el) {
    var action = el.getAttribute("data-action");
    var w = state.wizards[state.task];
    if (action === "cal-start") {
      if (!sensorHasRecentEvent()) {
        state.view.notice = "NO SENSOR CONNECTED — enable motion sensors, then retry.";
        render();
        return;
      }
      sensor.zeroBeta = sensor.beta;
      sensor.zeroGamma = sensor.gamma;
      sensor.zeroHeading = getHeadingDeg();
      state.wizards.measure.calibrated = true;
      invalidateSaved();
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
      cwd.elapsed = 0; cwd.drift = []; cwd.driftSeries = []; cwd.driftDone = false;
      state.view.calibrateDriftRunning = false;
      invalidateSaved();
      render();
      return;
    }
    if (action === "request-sensor") { requestSensorPermission(); return; }
    if (action === "export-json") { downloadExport("json"); return; }
    if (action === "export-csv") { downloadExport("csv"); return; }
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
      startMeasureLive();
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
      startMeasureLive();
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
      w.elapsed = 0; w.drift = []; w.driftSeries = []; w.driftDone = false; state.view.yawRunning = false;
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

  // Delegated events: the whole app listens at the document level
  // instead of attaching a handler to every button and field. That is
  // why the panels can be rebuilt from HTML strings on every task
  // switch without losing the wiring — the listeners live above the
  // panels, not on them. Input events update fields as you type;
  // change events handle checkboxes and selects; clicks route task
  // switches, step jumps, actions, and Back / Continue, in that order.
  document.addEventListener("input", function (e) {
    var el = e.target;
    if (el.hasAttribute("data-field") || el.hasAttribute("data-toe-field")) updateField(el);
  });

  document.addEventListener("change", function (e) { handleChange(e.target); });

  // Keyboard twin of the step-rail click: the rail steps are <li>
  // elements with tabindex, so Enter / Space must jump the same way
  // a tap does. goToStep still enforces the locked-future rule.
  document.addEventListener("keydown", function (e) {
    if ((e.key !== "Enter" && e.key !== " ") || !e.target.closest) return;
    var stepButton = e.target.closest("[data-goto-step]");
    if (stepButton) { e.preventDefault(); goToStep(Number(stepButton.getAttribute("data-goto-step"))); }
  });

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

  /* ---------- tool readout poller (tool UI only) ----------
     Repaints the big live camber number at the top of the tool every
     200 ms, straight from getCamberDeg() — the same null-safe getter
     the wizards use, so a missing sensor shows a dash and never a
     stale number. This writes to the screen only; it never touches
     state, never starts a settle, and never enables a Lock. The
     target line is the provisional front-camber target from the
     vehicle profile, labelled provisional, and the tire line is the
     assumed size, labelled unconfirmed — both are placeholders to
     override, not facts. */
  function updateToolReadout() {
    var cam = getCamberDeg();
    var valueEl = $("#tool-camber");
    if (valueEl) {
      valueEl.textContent = cam === null ? "—" : signed(cam, 1) + "°";
      valueEl.classList.toggle("no-sensor", cam === null);
    }
    var stateEl = $("#tool-state");
    if (stateEl) {
      var live = sensorHasRecentEvent();
      stateEl.textContent = live ? "LIVE" : "NO SENSOR";
      stateEl.classList.toggle("live", live);
    }
    var targetEl = $("#tool-target");
    if (targetEl) {
      var t = state.vehicle.frontCamber;
      targetEl.textContent = "TARGET " + (isNum(t) ? signed(Number(t), 1) + "°" : "—") + " · PROVISIONAL";
    }
    var tireEl = $("#top-tire");
    if (tireEl) {
      var s = state.vehicle.assumedTireSize;
      tireEl.textContent = isNum(s) ? 'TIRE ' + s + '" · ASSUMED — UNCONFIRMED' : "TIRE —";
    }
  }

  function startToolReadout() {
    updateToolReadout();
    setInterval(updateToolReadout, 200);
  }

  // Boot: seed state from the HTML form, sync the assumed tyre size
  // into the toe wizard, paint once, and expose a frozen handle
  // (window.Sightline) so the live build can be inspected from the
  // console without letting console code rewrite state. The sensor
  // object is also exposed as window.SightlineSensor for debugging.
  /* ---------- boot ---------- */

  seedStateFromForm();
  syncAssumedToToe();
  startToolReadout();
  render();
  window.Sightline = Object.freeze({ state: state, render: render });
})();
