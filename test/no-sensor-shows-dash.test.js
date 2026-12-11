// SightLine tool UI — "no sensor shows a dash" regression tests.
//
// Why this file exists: the polish pass on 2026-12-10 found the tool UI
// showing a fake pre-sensor "+0.0° LIVE" in three places — a numeric zero
// before any sensor event had arrived. A zero is a real reading; showing
// one with no sensor is false precision. The fix was: no sensor event,
// no number — a dash ("—") and "NO SENSOR" everywhere instead. The
// throwaway jsdom checks that verified the fix lived in /tmp and are
// gone, so this file is the durable check, in the goal folder, runnable
// with `node --test test/no-sensor-shows-dash.test.js`.
//
// No dependencies, matching the tool UI itself. The pure display helpers
// (fmt / signed / angle) are extracted from app.js and run in a vm so
// the behaviour tested is the behaviour shipped, not a copy of it. The
// render guards are checked against the app.js source, because booting
// the whole IIFE needs a browser DOM. Run this after any edit to the
// readout, the sensor getters, or the display helpers.

"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const DIR = __dirname;
const APP_JS = fs.readFileSync(path.join(DIR, "..", "app.js"), "utf8");
const INDEX_HTML = fs.readFileSync(path.join(DIR, "..", "index.html"), "utf8");

// Extracts one top-level `function name(...) { ... }` from app.js source
// by brace matching, so nested braces inside the function are handled.
function extractFunction(src, name) {
  const start = src.indexOf("function " + name + "(");
  assert.notEqual(start, -1, "app.js must define function " + name);
  const open = src.indexOf("{", start);
  let depth = 0;
  for (let i = open; i < src.length; i++) {
    if (src[i] === "{") depth++;
    else if (src[i] === "}") {
      depth--;
      if (depth === 0) return src.slice(start, i + 1);
    }
  }
  throw new Error("unbalanced braces in function " + name);
}

// The display helpers, evaluated from the shipped source.
const helpersSrc = ["isNum", "round1", "fmt", "signed", "angle"]
  .map((name) => extractFunction(APP_JS, name))
  .join("\n");
const helpers = {};
vm.runInNewContext(helpersSrc + "\nthis.__out = { isNum, round1, fmt, signed, angle };", helpers, { filename: "sightline-display-helpers.js" });
const { isNum, round1, fmt, signed, angle } = helpers.__out;

test("fmt: no value means a dash, never a zero", () => {
  assert.equal(fmt(null), "—");
  assert.equal(fmt(undefined), "—");
  assert.equal(fmt(""), "—");
  assert.equal(fmt(NaN), "—");
  assert.equal(fmt("not a number"), "—");
});

test("fmt: a real zero from a sensor is still a number", () => {
  // The guard is the null, not the format: 0.0 is a legitimate reading
  // once a sensor has delivered it, so fmt(0) must stay "0.0".
  assert.equal(fmt(0), "0.0");
  assert.equal(fmt(0.04), "0.0");
  assert.equal(fmt(-0.4), "-0.4");
});

test("signed: no value means a dash; real values keep their sign", () => {
  assert.equal(signed(null), "—");
  assert.equal(signed(undefined), "—");
  assert.equal(signed(""), "—");
  assert.equal(signed(0.4), "+0.4");
  assert.equal(signed(-0.4), "-0.4");
  assert.equal(signed(0), "+0.0");
});

test("angle: no value means a dash with the degree mark", () => {
  assert.equal(angle(null), "—°");
  assert.equal(angle(0.4), "+0.4°");
  assert.equal(angle(-1.2), "-1.2°");
});

test("isNum: blank is not a number, so a blank field is never zero", () => {
  assert.equal(isNum(""), false);
  assert.equal(isNum(null), false);
  assert.equal(isNum(undefined), false);
  assert.equal(isNum("0"), true);
  assert.equal(isNum(0), true);
});

test("getCamberDeg returns null with no recent sensor event", () => {
  assert.match(
    APP_JS,
    /function getCamberDeg\(\) \{\s*if \(!sensorHasRecentEvent\(\)\) return null;/,
    "getCamberDeg must refuse to guess without a recent event"
  );
  assert.match(
    APP_JS,
    /function getHeadingDeg\(\) \{\s*if \(!sensorHasRecentEvent\(\)\) return null;/,
    "getHeadingDeg must refuse to guess without a recent event"
  );
});

test("sensor starts inactive with no event, so a fresh load has no reading", () => {
  assert.match(APP_JS, /active: false,/);
  assert.match(APP_JS, /lastEventAt: 0,/);
  assert.match(APP_JS, /heading: null,/);
});

test("tool readout: null camber paints a dash and NO SENSOR", () => {
  assert.match(
    APP_JS,
    /valueEl\.textContent = cam === null \? "—" : signed\(cam, 1\) \+ "°";/,
    "the big live camber number must be a dash until a sensor delivers"
  );
  assert.match(
    APP_JS,
    /stateEl\.textContent = live \? "LIVE" : "NO SENSOR";/,
    "the readout state must say NO SENSOR until a sensor delivers"
  );
});

test("no fake-zero readout literal anywhere in the shipped UI", () => {
  // The wart was a hardcoded "+0.0" shown before any sensor event.
  // "+0.0" as a *formatted* real reading (signed(0)) is fine and is
  // covered by the signed() test above; a literal in source or markup
  // is not. The user-target label "0.0° ±1.0°" is a target, not a
  // reading, so it is allowed and not matched here.
  assert.doesNotMatch(APP_JS, /textContent = "\+0\.0/);
  assert.doesNotMatch(APP_JS, />\+0\.0°</);
  assert.doesNotMatch(INDEX_HTML, /\+0\.0°/);
  assert.doesNotMatch(INDEX_HTML, /\+0\.0</);
});

test("index.html ships with dash / NO SENSOR as its initial state", () => {
  assert.match(INDEX_HTML, /<span id="tool-camber">—<\/span>/);
  assert.match(INDEX_HTML, /<span id="tool-state" class="readout-state">NO SENSOR<\/span>/);
  assert.match(INDEX_HTML, /<b id="hero-fl-camber">— NO SENSOR<\/b>/);
  assert.match(INDEX_HTML, /<b id="hero-fr-camber">— NO SENSOR<\/b>/);
});

test("locked-corner slots show NO SENSOR until a corner is locked", () => {
  assert.match(
    APP_JS,
    /fl\.textContent = w\.corners\.FL \? w\.corners\.FL \+ " LIVE" : "— NO SENSOR";/
  );
  assert.match(
    APP_JS,
    /fr\.textContent = w\.corners\.FR \? w\.corners\.FR \+ " LIVE" : "— NO SENSOR";/
  );
});

test("measure wizard: live angle and unit are dash / NO SENSOR with no reading", () => {
  assert.match(
    APP_JS,
    /\$\("#live-angle"\)\.textContent = w\.live === null \? "—" : signed\(w\.live, 1\);/
  );
  assert.match(
    APP_JS,
    /liveUnit\.textContent = \(w\.live !== null \|\| sensorHasRecentEvent\(\)\) \? "° LIVE" : "NO SENSOR";/
  );
});

test("settle / yaw readouts show a dash until a value exists", () => {
  assert.match(
    APP_JS,
    /valueEl\.textContent = obj\.live === null \? "—" : angle\(obj\.live\)/
  );
  assert.match(
    APP_JS,
    /\$\("#yaw-live"\)\.textContent = w\.drift\.length \? signed\(w\.drift\[w\.drift\.length - 1\], 1\) \+ "° LIVE" : "—";/
  );
});
