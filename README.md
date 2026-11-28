# Sightline — handoff notes

**Status:** Working prototype. Self-contained static site — no build step, no dependencies, no backend.
**Built:** 2026-11-27 by Aria, for Zach/Vesper review.
**Nothing deployed.** Files are local under `/root/sightline/` only.

## What this is

A phone wheel-alignment adapter concept (telescoping arms, fits 13"–24" wheels) paired with a guided measurement app. This prototype covers the **app GUI and the step-by-step wizard** — the research-backed core of the product. It is a front-end demo: the measurement readout is simulated, not reading real phone sensors.

## Files

| File | Purpose |
|---|---|
| `RESEARCH.md` | Market research, customer wants, name rationale, design tokens, honesty guardrails |
| `index.html` | Full single page: hero, how-it-works, wizard, session history, footer |
| `assets/styles.css` | Openbearing design language applied (acid / cyan / magenta / ink tokens) |
| `assets/app.js` | Wizard state machine — all six steps functional |
| `assets/sightline-mark.svg` | Logo: segmented wheel + sight-line + telescoping ticks |

## The wizard (all steps work)

1. **Vehicle** — name, year, model, VIN; pick measurement modes (camber / toe / caster / thrust)
2. **Fit the arm** — choose wheel diameter (13"–24"); arm-extension readout and tick guide update live
3. **Setup check** — level surface, phone seated, wheel free; Continue stays locked until all three are ticked
4. **Calibrate** — simulated 2.4s sensor zero with live jitter, then settles to 0.00°
5. **Measure** — four corners (FL → FR → RL → RR); live needle + settling readout; **Lock** unlocks only when settled; **Retake** resets a corner
6. **Results** — four rows judged in/out of spec; session appended to history table

Back/forward navigation, step rail highlighting, progress bar, and hints all work.

## Design language (inherited from Openbearing, not invented)

Exact tokens from the products page: `--ink #0d0e10`, `--ink-2 #12161b`, `--ink-3 #171c22`, `--line #26313a`, `--text #eef3f5`, `--muted #a9b9c4`, `--acid #a3e04c`, `--cyan #31e4ff`, `--magenta #ff4fd8`. Mono type for numbers/labels/status. 44px+ controls, visible focus rings, `prefers-reduced-motion` respected, responsive to 320px.

## Name decision

**Sightline** — plain-language word for the datum/reference line that the research showed users struggle to establish. Preliminary collision scan found no alignment product by that name ("Plumbline" and "Datum" were rejected). **This is not trademark clearance** — run USPTO + app-store + domain clearance before launch.

## Next steps (pick one)

1. **Wire real sensors** — DeviceMotion/DeviceOrientation API in `app.js` behind the same settle/lock UX; add the honest sensor-compatibility check from the research.
2. **Add vehicle profiles + storage** — localStorage now, then a real profile schema with target spec and tolerance.
3. **Build the hardware spec** — telescoping arm detents, phone clamp, collar for >22"; pair with the wheel-size selector values.
4. **Publish a landing page** — copy this into the personal-site web root as `sightline/` and link from the products page.
5. **Run real clearance** on the name before any public launch.

## Verification performed

- Page loads, 6 steps present, no JS errors, all interactive IDs resolve.
- Full wizard walked end-to-end in-browser: vehicle → wheel 20" → 3 checks → calibration → four corner locks → results (4 rows) → session saved (row appended).
- Fresh-load vehicle name seeds correctly; mobile 375px viewport has no horizontal overflow.
- Hero and wizard visually reviewed and on-brand.
