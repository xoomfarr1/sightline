# Sightline — handoff notes

**Status:** Approved working brand "Sightline". Live sensor build published at
`https://xoomfarr1.github.io/sightline/` via GitHub Pages. Product-name approval
is Zach's decision; **no trademark/domain clearance was performed**. The live web
build reads real phone `DeviceOrientation`/compass events and shows `NO SENSOR`
when no fresh event has arrived; it does not invent readings. Caster, C300/Miata
specs and fitted tire sizes remain **PROVISIONAL / ASSUMED / UNVALIDATED**. Nothing
here is factory-verified or rack-certified.
**Built:** 2026-11-27 by Aria, for Zach/Vesper review.
**Deployment:** published at `https://xoomfarr1.github.io/sightline/` (GitHub Pages, public repo `xoomfarr1/sightline`). Zach's own Caddy host was not reachable from this sandbox at go-live time.

## What this is

A phone wheel-alignment adapter concept (telescoping arms, fits 13"–24" wheels) paired with a guided measurement app. The live web build covers the **app GUI and step-by-step wizard**; camber and heading come from the phone's real sensors, and toe comes from tape-measured toe plates. Caster, C300/Miata specs, fitted tire sizes, and the mount's unvalidated flex behavior remain provisional or unvalidated.

## Files

| File | Purpose |
|---|---|
| `index.html` | Hero, how-it-works, **six-task workspace**, session history, footer |
| `app.js` | One state object, one `render()`; six gated wizards with settle/lock/retake/history |
| `styles.css` | Sightline design language (acid / cyan / magenta / ink tokens — unchanged) |
| `assets/sightline-mark.svg` | Logo: segmented wheel + sight-line + telescoping ticks |
| `assets/{wheel-camber,steer-sweep-caster,toe-plates,thrust-line}.svg` | Diagram graphics |
| `assets/logo-candidates/` | Name-approved mark + favicon candidates (clearance still not run) |
| `docs/RESEARCH.md` | Market research, customer voice, name rationale, honesty guardrails |
| `docs/FEATURES.md` | Evidence table + NOW/NEXT/LATER feature backlog |
| `docs/NAMING.md` | Name shortlist, collision scan (PRELIMINARY), identity rules |
| `docs/modes.md` | Active single-phone mode + dormant two-phone framework |
| `ios/` | Native iOS App Store scaffold (see `ios/README.md`) |

## The workspace (six gated wizards)

1. **Calibrate phone** — surface, phone seating, zero/sync, 30 s drift, go/no-go, results. Dedicated header/hero/task-hub entry.
2. **Measure** — vehicle, fit arm, setup check, calibrate, four corners (FL/FR/RL/RR), results.
3. **Toe plates** — tire data (ASSUMED factory size, overridable), front tapes, rear tapes, results. Toe from tape geometry, **never** from sequential yaw.
4. **Mount fit + bench** — five refits, flip, flex, prototype verdict.
5. **Yaw decision** — 30 s drift + cross-corner re-mount + explicit go/no-go.
6. **Vehicle / spec** — provisional targets, ASSUMED tire size, axle layout, results.

Every step gates Continue on its prerequisite, supports back/forward, settle-then-lock and retake where relevant, and appends a session to the device-only history ledger.

## Tire-size assumption (Zach-directed)

Every vehicle is assumed to have a factory tire size. It is prefilled from a labelled preset (Silverado 2500HD · ASSUMED 30.5 in, calculated from factory LT245/75R16 and still unconfirmed as fitted; C300 · ASSUMED 26.0 in; Miata · ASSUMED 25.0 in), is user-overridable, and is always labelled **ASSUMED · NOT FACTORY-VERIFIED · NOT RACKED**.

## Design language (inherited from Zach's brand, not invented)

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
