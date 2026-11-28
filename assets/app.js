/* Sightline — guided measurement wizard prototype */
(function () {
  "use strict";

  var state = {
    step: 0,
    vehicle: "",
    wheel: "16",
    checks: [false, false, false],
    calibrated: false,
    corners: { FL: null, FR: null, RL: null, RR: null },
    cornerIndex: 0,
    cornerOrder: ["FL", "FR", "RL", "RR"],
    cornerNames: { FL: "FRONT LEFT", FR: "FRONT RIGHT", RL: "REAR LEFT", RR: "REAR RIGHT" },
    settled: false,
    sessionComplete: false
  };

  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };

  var backBtn = $("#back-btn"), nextBtn = $("#next-btn"), navHint = $("#nav-hint");

  function panelReady(n) {
    switch (n) {
      case 0: return ($("#v-name").value || "").trim().length > 0;
      case 1: return true;
      case 2: return state.checks.every(Boolean);
      case 3: return state.calibrated;
      case 4: return Object.keys(state.corners).every(function (k) { return state.corners[k] !== null; });
      case 5: return true;
    }
    return false;
  }

  function hints(n) {
    return [
      panelReady(0) ? "Vehicle saved locally" : "Add a vehicle name to continue",
      "Wheel size shown on the arm",
      state.checks.every(Boolean) ? "All checks passed" : "Tick all three setup checks",
      state.calibrated ? "Sensors zeroed" : "Run calibration to continue",
      panelReady(4) ? "All four corners captured" : "Measure all four corners",
      "Session saved to this device"
    ][n];
  }

  function render() {
    var n = state.step;
    $$(".step-panel").forEach(function (p) { p.classList.toggle("active", +p.dataset.panel === n); });
    $$("#step-list li").forEach(function (li) {
      var i = +li.dataset.step;
      li.classList.toggle("active", i === n);
      li.classList.toggle("done", i < n);
    });
    $("#step-counter").textContent = "STEP " + (n + 1) + " OF 6";
    $("#progress-fill").style.width = Math.round((n / 5) * 100) + "%";
    $("#progress").setAttribute("aria-valuenow", Math.round((n / 5) * 100));
    backBtn.disabled = n === 0;
    nextBtn.textContent = n === 5 ? "Finish ✓" : "Continue →";
    nextBtn.disabled = !panelReady(n);
    navHint.textContent = hints(n);

    if (n === 1) updateArm();
    if (n === 4) renderCorner();
    if (n === 5) renderResults();
  }

  function updateArm() {
    var d = parseInt($("#wheel-size").value, 10);
    state.wheel = String(d);
    $("#arm-label").textContent = 'Ø ' + d + '"';
    var ext = (d * 25.4 / 2).toFixed(0);
    $("#arm-ext").textContent = ext + " mm / side";
    $("#rail-wheel").textContent = "Wheel " + d + '"';
    var ticks = Math.min(12, Math.max(4, Math.round(d / 2)));
    $("#tick-row").innerHTML = Array.from({ length: 12 }, function (_, i) {
      return "<i class='" + (i < ticks ? "on" : "") + "'></i>";
    }).join("");
  }

  // SETUP CHECKS
  $$("#setup-checks input").forEach(function (cb, i) {
    cb.addEventListener("change", function () {
      state.checks[i] = cb.checked;
      var ok = state.checks.every(Boolean);
      var s = $("#setup-status");
      s.textContent = ok ? "✓ Setup looks good — you're ready to calibrate" : (state.checks.filter(Boolean).length + " of 3 checked");
      s.classList.toggle("ok", ok);
      render();
    });
  });

  // CALIBRATION
  $("#cal-btn").addEventListener("click", function () {
    var btn = this, status = $("#sensor-status"), dial = $("#cal-dial"), val = $("#cal-value");
    btn.disabled = true;
    status.classList.remove("ready");
    status.innerHTML = "<span class='pulse'></span> Measuring baseline…";
    dial.classList.remove("done");
    var start = performance.now();
    var jitter = setInterval(function () {
      val.textContent = ((Math.random() * 0.4 - 0.2)).toFixed(2);
    }, 60);
    setTimeout(function () {
      clearInterval(jitter);
      val.textContent = "0.00";
      dial.classList.add("done");
      status.classList.add("ready");
      status.innerHTML = "<span class='pulse'></span> Sensors zeroed — ready to measure";
      btn.textContent = "Recalibrate";
      btn.disabled = false;
      state.calibrated = true;
      render();
    }, 2400);
  });

  // MEASUREMENT
  var simulateTimer = null;
  function renderCorner() {
    var key = state.cornerOrder[state.cornerIndex];
    $$(".corner").forEach(function (c) {
      var k = c.dataset.corner;
      c.classList.toggle("active", k === key && state.corners[k] === null);
      c.classList.toggle("locked", state.corners[k] !== null);
      $(".corner-value", c).textContent = state.corners[k] !== null ? state.corners[k] : "—";
    });
    if (key) {
      $("#live-corner").textContent = state.cornerNames[key];
      $("#measure-hint").textContent = "Measuring " + state.cornerNames[key] + ". Hold the phone still until the readout settles.";
      startSimulation(key);
    } else {
      $("#live-corner").textContent = "ALL DONE";
      $("#stability-text").textContent = "All four corners captured";
      $("#lock-btn").disabled = true;
    }
  }

  function startSimulation(key) {
    if (simulateTimer) clearInterval(simulateTimer);
    state.settled = false;
    $("#lock-btn").disabled = true;
    var stability = $("#stability");
    stability.classList.remove("ready");
    $("#stability-text").textContent = "Hold still — reading unsettled";
    var target = (Math.random() * 1.6 - 0.9); // -0.9 to +0.7 deg
    var ticks = 0;
    simulateTimer = setInterval(function () {
      ticks++;
      var settle = Math.min(1, ticks / 22);
      var value = target + (Math.random() * 0.8 - 0.4) * (1 - settle);
      $("#live-angle").textContent = (value >= 0 ? "+" : "") + value.toFixed(2);
      $("#gauge-needle").style.transform = "rotate(" + (value * 14) + "deg)";
      if (settle >= 1) {
        clearInterval(simulateTimer);
        state.settled = true;
        state.corners[key] = (value >= 0 ? "+" : "") + value.toFixed(2) + "°";
        stability.classList.add("ready");
        $("#stability-text").textContent = "✓ Reading settled — lock it in";
        $("#lock-btn").disabled = false;
      }
    }, 70);
  }

  $("#lock-btn").addEventListener("click", function () {
    var key = state.cornerOrder[state.cornerIndex];
    if (state.corners[key] === null) return;
    state.cornerIndex++;
    render();
  });
  $("#retake-btn").addEventListener("click", function () {
    var key = state.cornerOrder[state.cornerIndex];
    if (!key) return;
    state.corners[key] = null;
    startSimulation(key);
  });

  // RESULTS
  function renderResults() {
    var rows = state.cornerOrder.map(function (k, idx) {
      var v = state.corners[k] || "—";
      var num = parseFloat(v);
      var inSpec = !isNaN(num) && Math.abs(num) <= 1.0;
      return "<div class='result-row'><div class='rname'>" + state.cornerNames[k] + "<small>Camber · target 0.0° ±1.0°</small></div>" +
        "<div class='rvalue'>" + v + "</div>" +
        "<div class='badge " + (inSpec ? "in" : "out") + "'>" + (inSpec ? "IN SPEC" : "CHECK") + "</div></div>";
    });
    $("#results").innerHTML = rows.join("");
    $("#results-sub").textContent = (state.vehicle || "Your vehicle") + " · " + state.wheel + '" wheels · saved to this device';
  }

  // NAV
  nextBtn.addEventListener("click", function () {
    if (!panelReady(state.step)) return;
    if (state.step === 4) { state.sessionComplete = true; saveSession(); }
    if (state.step < 5) { state.step++; render(); }
    else { window.scrollTo({ top: $("#sessions").offsetTop - 80, behavior: "smooth" }); }
  });
  backBtn.addEventListener("click", function () {
    if (state.step > 0) { state.step--; render(); }
  });

  function saveSession() {
    var table = $("#session-table");
    $(".empty", table)?.remove();
    var row = document.createElement("div");
    row.className = "session-row";
    var today = new Date().toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
    row.innerHTML = "<span>SL-" + Date.now().toString().slice(-5) + "</span><span>" + escapeHtml(state.vehicle) + "</span><span>" + today + "</span><span style='color:var(--acid)'>COMPLETE</span>";
    table.appendChild(row);
  }
  function escapeHtml(s) { return String(s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }

  // VEHICLE updates rail
  $("#v-name").addEventListener("input", function () {
    state.vehicle = this.value.trim();
    $("#rail-vehicle").textContent = state.vehicle || "No vehicle set";
    render();
  });
  $("#wheel-size").addEventListener("change", updateArm);

  // Seed state from any pre-filled fields (e.g. demo values in the markup)
  state.vehicle = ($("#v-name").value || "").trim();
  $("#rail-vehicle").textContent = state.vehicle || "No vehicle set";

  render();
})();
