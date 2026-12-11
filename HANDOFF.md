# Sightline — Phone-first instrument UI

**Date:** 2026-12-06. **Chosen by Zach** the same day (phone-first instrument, over the Hunter-style rack screen and the strip-the-hero option).
**Base:** `../sightline-takeover/live/` (live build 2026-12-05, 2,435 lines), copied here and re-skinned. Originals in `../sightline-takeover/original/` untouched. **NOT deployed** — this folder is the redesign only. Do not deploy from here; do not contact Aria about it (per brief).

## What changed

### Shell — new `index.html` (342 → 175 lines), new `styles.css` (399 → 354 lines)
- **No hero, no landing copy.** Gone: "Six jobs. One phone.", the task hub, the method/limits/how-it-works sections, the footer tagline. The page opens straight into the work.
- **Persistent top status bar** (sticky): brand, sensor chip, prominent "Enable motion sensors" button, then a second row with vehicle, tire size, wheel, and a Vehicle button. Always visible, no scrolling to find state.
- **Live reading is the face of the tool:** a huge monospace camber number (76px phone, 88px wide) at the top, with a provisional target line and the two locked FL/FR corner values beneath it. Shows a dash and NO SENSOR until a real sensor event arrives.
- **Bottom thumb nav, 5 tabs** (fixed, safe-area aware): Calibrate / Measure / Toe / Mount / Yaw. Each tab is 64px tall, with a status dot painted by `paintHub()` (cyan = in progress, acid = saved). The Vehicle / spec job is not a tab — it is the Vehicle button in the top bar, which switches to the same spec wizard as before.
- **One job at a time:** the same gated wizard shell (step rail, progress bar, Back / Continue) now sits in a single centred column (max 620px), with Back/Continue at 56px minimum. History is a compact section below the job, same ids as before.
- **Phone-first meta:** `viewport-fit=cover`, `theme-color #0d0e10`, `apple-mobile-web-app-capable` + `mobile-web-app-capable`, status-bar black-translucent, Apple touch icon. Dark only. No web fonts, no CDN, no new network dependencies — `index.html` loads `app.js` / `styles.css` from root, SVGs from `assets/`, same as the live build.
- **Defaults corrected to the truck:** seed form is now 2003 Silverado 2500HD 4x4 (was Weekend Miata 1995 in the live build), tire 30.5" labelled ASSUMED — UNCONFIRMED, axle solid, track 69.0/68.0. `applyPreset("silverado")` year fixed 2024 → 2003 (the live build's known bug, already fixed by Aria on GitHub in 2f23ed7).
- **`assets/wheel-camber.svg`** is the fixed 2f23ed7 copy from the deploy bundle ("LIVE READOUT IN APP") — the `live/` folder copy still said "SIMULATED READOUT IN APP". The other four SVGs are unchanged from `live/`.
- **`privacy-policy.html` / `support.html`** copied byte-identical from the deploy bundle (`../sightline-takeover/zacharymonroe-deploy-bundle.zip`, sha256 verified) — not invented.

### `app.js` — logic untouched except four deliberate edits (diff vs `live/app.js` reviewed)
1. Header comment rewritten for the tool UI build; deployment note now says NOT deployed.
2. `paintHub()` paints `.tab-btn` as well as `.task-card`; the tab status dot gets the level colour only, no text written into it.
3. `applyPreset("silverado")` year 2024 → 2003, plus its stale comment.
4. **New readout poller** (`updateToolReadout` / `startToolReadout`, at the bottom, started at boot): repaints `#tool-camber`, `#tool-state`, `#tool-target` and `#top-tire` every 200 ms from `getCamberDeg()` and the vehicle profile. Screen only — it never writes to state, never starts a settle, never enables a Lock. The target shown is the provisional front-camber target from the profile, labelled PROVISIONAL; the tire line is the assumed size, labelled UNCONFIRMED.

## What stayed, untouched in behaviour
- Sensor core: DeviceOrientation + iOS permission, `webkitCompassHeading`, camber = gamma − zeroGamma, sensor active only with a real event within 2 s.
- Settle rule (last 10 readings span ≤0.10° for ≥1.5 s), real 30 s drift at 2 Hz, two-tier rating Green <0.10° / Yellow <0.30° / Red ≥0.30°, toe plates math only, NO per-wheel yaw toe (null by design), caster ±20° sweep APPROX · UNVALIDATED, Silverado spec row GM Factory LEMON 2001 `verified: false` (2001→2003 mismatch), C300/Miata provisional, export JSON/CSV in `alignment-yaw-logger-export-v1` with Aria's 4 additions, local-only history, all six gated wizards and their gating.
- Plain-language comments, no filler words, no emojis in code.

## Verification (jsdom on this VM, test at `/tmp/tool-ui-test/test.js`)
- `node --check app.js`: **OK**. `grep Math.random`: **0**. `grep SIMULATED`: **0** in code (the only "simulated" left is the header comment explaining its removal). `grep 33.0`: **0**.
- **50 checks, 50 pass, 0 fail, 0 JS errors** (re-run after the SVG swap):
  - Loads, `window.SightlineSensor` exposed, permission UNKNOWN, chip SENSOR: UNKNOWN, readout "—" / NO SENSOR, top bar Silverado 2500HD + TIRE 30.5" · ASSUMED — UNCONFIRMED.
  - Bottom nav: exactly 5 tabs in order Calibrate/Measure/Toe/Mount/Yaw, Measure active; tabs ≥56px, Back/Continue ≥56px, readout number ≥56px (jsdom computed styles, stylesheet inlined).
  - Gating: on Measure step 4 with no sensor, Lock is DISABLED and the stability line says NO SENSOR CONNECTED.
  - Live sensor (synthetic `deviceorientation`, gamma 0.7°, heading 250°): sensor LIVE, chip SENSOR: LIVE, readout shows +0.7°, settles, Lock enables, FL locks at +0.7° and shows in the readout strip.
  - Tabs switch jobs (Toe, Calibrate, Vehicle → spec with Silverado 2003 preset, Yaw).
  - Drift: 4–8 samples in ~3.2 s at 2 Hz with `{t_s, heading_deg, rel_deg}` rows, not done after 3 s (real 30 s clock).
  - Results panel has Export JSON + Export CSV; history shows 0 sessions; privacy/support links kept.
- **390px layout:** checked by stylesheet/DOM audit, not a real browser — no Chromium on this VM. What was checked: viewport meta + `viewport-fit=cover`, no fixed width wider than the 620px tool column (media-query breakpoints excluded), bottom nav fixed with `safe-area-inset-bottom`, body reserves 84px + safe area for it, tab labels fit a 78px tab at 390px (5 × 78px), readout "+0.7°" fits at 76px. Needs a real iPhone/Safari pass for true layout proof.

## What is still unvalidated (unchanged from the live build)
- Gamma/beta camber mapping not bench-verified (sign could be backwards — the flip belongs in `getCamberDeg()` only).
- Two-tier Green/Yellow/Red bands are working guesses, not validated tolerances.
- Caster APPROX · UNVALIDATED; C300/Miata specs and tire sizes provisional/assumed; fitted Silverado tire size still unconfirmed (30.5" is calculated from LT245/75R16).
- Real-phone behaviour (iOS motion prompt, compass near steel, gamma sign, Add to Home Screen) **not tested** — jsdom has no real sensor.

## iPhone test steps for Zach (same as the live build, on this redesign)
1. Serve this folder over HTTPS (it is not deployed — open it from a local/static host or a staging copy, not zacharymonroe.com/sightline, which still runs the live build).
2. On iPhone Safari, Add to Home Screen if wanted, open the tool, tap **Enable motion sensors** and Allow.
3. Printed mount on the Silverado wheel, phone back flat, Y axis radial. Top bar should read Silverado 2500HD, TIRE 30.5" · ASSUMED — UNCONFIRMED.
4. Calibrate tab: zero on a flat, level, non-metal surface, then the real 30 s drift. Confirm the actual fitted tire size and override it in Vehicle if it differs from 30.5".
5. Measure tab: 4 corners in order, settle-then-lock each; Mount tab: 5 refits / flip / flex; Yaw tab: 30 s drift decision — Red drift means do not trust yaw-derived numbers.
6. Export JSON/CSV from any results panel and send to Aria for `analyze_logger.py`.

## Files
- `index.html`, `app.js` (2,492 lines), `styles.css`, `assets/*.svg` (5), `privacy-policy.html`, `support.html`, `HANDOFF.md` (this file).

## Audit fixes — 2026-12-08 (High-fix run, Zach: "fix it")

From `workspace/reviews/openbearing-full-audit-20261208.md`. Local files
only — no deploy, no push. SightLine has 0 tests; verification was
`node --check`, a throwaway export/preset logic check in /tmp (all four
vehicle cases pass in both copies), and serving the pages locally.

- **H4 — CSP / security headers.** `index.html` now carries a CSP meta tag
  (`default-src 'self'`, scripts/styles local only, no fetches, no
  third-party code) plus `Referrer-Policy: strict-origin-when-cross-origin`.
  The inline fallback `<script>` moved to `fallback.js` and (takeover
  copy) the two inline `style="…"` footer attributes moved to a
  `.footer-meta--small a` rule in `styles.css`, so the CSP needs no
  `'unsafe-inline'`. `frame-ancestors` / `X-Frame-Options` cannot be set
  from a meta tag — Caddy-level headers still needed (follow-up; the
  Caddy config was not audited).
- **M2 — export vehicle identity.** `buildExportJSON()` no longer hardcodes
  the Silverado: new `exportVehicleIdentity()` derives the id from the
  selected preset (`silverado-2500hd-2003` / `c300-2008` / `miata-1995` /
  `custom-<year>`), and `spec_row` is the LEMON 2001 factory row ONLY for
  the Silverado — C300 / Miata / custom export `spec_row: null` with the
  tyre note and warnings saying so. CSV uses the export's own id/row.
- **M3 — preset years.** C300 preset year `2022` → `2008` (Zach's car);
  Silverado preset year `2024` → `2003` (takeover copy; tool-ui already
  had 2003).
- **Canonical copy still undecided (needs Zach):** the live site serves
  the tool-ui build, but both copies were fixed identically in this pass
  so neither drifts further. Confirm which copy is canonical, then delete
  or freeze the other.

## Polish follow-up — 2026-12-10: durable no-sensor test

The 2026-12-10 shine-and-polish pass fixed the fake pre-sensor "+0.0°
LIVE" display (three places in this copy now show a dash until a sensor
event arrives) and noted the jsdom checks that verified it lived in /tmp
and were gone. Now durable: `test/no-sensor-shows-dash.test.js`, run
with `node --test test/no-sensor-shows-dash.test.js` — 13 tests, 13 pass,
no dependencies. It runs the shipped fmt/signed/angle helpers in a vm
and guards the render paths (tool readout, corner slots, live angle,
settle/yaw) plus the initial index.html state. Negative control verified:
reintroducing `"+0.0°"` for a null camber fails exactly the tool-readout
test. A real zero from a sensor still formats as a number — the guard is
the null, not the format. Local only — no deploy, no push.
