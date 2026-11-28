# Sightline — Features & Market Evidence

**Status:** Research/planning artifact. Qualitative signal only — **no market sizing, no TAM/SAM estimates, no conversion or revenue forecasts.** App-store listings and ratings are mutable; the citations below record what was observed at research time. Companion research: `../RESEARCH.md` (dated 2026-11-27).

**Product reality this document must stay consistent with:** one iPhone on a rigid 3D-printed wheel mount. Camber from accelerometer/gravity. Caster from a ±20° steer camber-change sweep — **approximate and unvalidated**. Toe is **not** reliable from phone yaw in sequential single-device use; toe comes from a toe-plates calculator (front/rear tape distances + tire diameter). Two-phone swap mode is **framework-only and dormant**. Target vehicles: 2003 Silverado 2500HD 4x4 (aftermarket target, not factory-verified) and 2008 Mercedes C300 W204 (provisional, ride-height dependent).

---

## 1. Evidence table — what customers actually ask for

Signal types: **C** = complaint/pain point, **R** = explicit user request, **M** = competitor marketed feature (validated demand proxy, not our claim).

| ID | Signal | Type | Source title + URL |
|---|---|---|---|
| E01 | "Instructions are not very clear"; wants full-length instruction video with do's/don'ts for repeatable results, not 15-second clips | C | Gyraline — App Store: https://apps.apple.com/us/app/gyraline/id6450752768 |
| E02 | Users must google to learn how to *interpret* readings; manual doesn't explain adjustment | C | Gyraline — App Store: https://apps.apple.com/us/app/gyraline/id6450752768 |
| E03 | "Not intuitive… gives wild numbers like 80°"; instructions don't show how to read toe | C | RSR Alignment App — App Store: https://apps.apple.com/us/app/rsr-alignment-app/id1503116170 |
| E04 | Calibration/rotation changes camber by >100° on 180° turn; wants on-screen level and a guided automated process with decent repeatability | C | iAlign — App Store: https://apps.apple.com/us/app/ialign/id334573404 |
| E05 | Device "sensitive to bumping and jostling"; value is pulling the kit off the shelf and getting the *same* result every time | C | Reviewed: Gyraline G1 — 1-Year Later, StudioVRM: https://www.studiovrm.racing/post/reviewed-gyraline-g1-1-year-later |
| E06 | "You must keep your hands surgeon steady"; camber differed 0.1–0.4° from rack; flat surface mandatory, raising vehicle spoils results | C | Car and Driver — Gyraline hands-on test: https://www.caranddriver.com/car-accessories/a70496131/gyraline-diy-alignment-tool-test/ |
| E07 | "Inconsistent results despite following instructions to the letter"; "front toe went from positive 17 degrees to 5 degrees negative on the same wheel" | C | Gyraline — Ratings & Reviews (App Store): https://apps.apple.com/us/app/gyraline/id6450752768?see-all=reviews&platform=iphone |
| E08 | "Readings clearly wrong and unrepeatable"; accuracy test now fails every time; no support, no videos, limited docs | C | Gyraline — Google Play: https://play.google.com/store/apps/details?id=com.mechly.gyraline |
| E09 | Android app abandoned over inconsistent onboard IMUs; even certain iPhones produce erratic/skewed results | C | StudioVRM 1-year review: https://www.studiovrm.racing/post/reviewed-gyraline-g1-1-year-later ; Car and Driver: https://www.caranddriver.com/car-accessories/a70496131/gyraline-diy-alignment-tool-test/ |
| E10 | "Is there going to be a way to save data after each test or compare before and after?" | R | Gyraline — Google Play: https://play.google.com/store/apps/details?id=com.mechly.gyraline |
| E11 | "I'd love to see it store your previous results"; developer points to an email-summary option on the results page | R / M | Alignment Pro — Google Play: https://play.google.com/store/apps/details?id=com.ja2488.alignmentpro&hl=en_US |
| E12 | "Hope in the future we could have a database telling us what the OEM camber, toe and other adjustments are" | R | Gyraline — App Store (fr-FR listing, same app): https://apps.apple.com/us/app/gyraline/id6450752768?l=fr-FR |
| E13 | Per-vehicle target + user tolerance, auto in/out-of-spec verdict, 4-wheel FL→FR→RL→RR progress board, cross camber at a glance | M | CamberPro: Camber Gauge — App Store: https://apps.apple.com/au/app/camberpro-camber-gauge/id6792477338 |
| E14 | 180° flip calibration to cancel sensor offset; ~1.5 s stabilization window that locks a settled average, not a jittery instant | M | CamberPro: Camber Gauge — App Store: https://apps.apple.com/au/app/camberpro-camber-gauge/id6792477338 |
| E15 | No account / no upload; data stays on phone; PDF reports and before/after compare marketed as Pro upgrades | M | CamberPro: Camber Gauge — App Store: https://apps.apple.com/au/app/camberpro-camber-gauge/id6792477338 |
| E16 | "No data collected"; "vehicle slop compensation to account for un-even driveways"; simple on-screen instructions | M | Alignment Pro — Google Play: https://play.google.com/store/apps/details?id=com.ja2488.alignmentpro&hl=en_US |
| E17 | Paired app with a 3D-printed jig for **consistent phone positioning**; "well worth the $5 price" | R / C | Alignment Pro — Google Play: https://play.google.com/store/apps/details?id=com.ja2488.alignmentpro&hl=en_US |
| E18 | "Ranked #8 in Top Paid Auto & Vehicles"; one-time $5 price praised while $135–$190 kits are called unfinished for the money | C / M | Alignment Pro — Google Play: https://play.google.com/store/apps/details?id=com.ja2488.alignmentpro&hl=en_US ; Gyraline — Google Play: https://play.google.com/store/apps/details?id=com.mechly.gyraline |
| E19 | One-time license preferred over subscriptions; G1 sells a lifetime DIY license, no subscription | R / M | Gyraline G1 product page: https://gyraline.com/products/gyraline-g1 |
| E20 | "Toe is the most important parameter and probably the hardest… hard to establish a datum that points truly straight" | C | DIY Alignment? — IH8MUD forum: https://forum.ih8mud.com/threads/diy-alignment-gyraline.1353523/page-3 |
| E21 | Toe via string/toe plates is trusted because reference is physical; "believe your tape before your eyes"; centreline setup is the fiddly part | C | DIY toe alignment question — Pelican Parts: http://forums.pelicanparts.com/off-topic-discussions/1090744-diy-toe-alignment-question.html ; Toe Alignment — tenth tenths: https://tentenths.com/forum/showthread.php?t=100092 |
| E22 | "What happens if you do not have cellular service or WiFi at your location of doing these measurements?" | R | DIY Alignment App — Vintage Mustang Forums: https://www.vintage-mustang.com/threads/diy-alignment-app.1227480/ |
| E23 | "Maybe your garage floor is not as even as you think"; level and good references are prerequisites | C | Wheel Alignment — Inside EVs Forum: https://www.insideevsforum.com/community/threads/wheel-alignment.12991/page-2 |
| E24 | Cross caster ~0.5° more positive on right to compensate road crown; lifted/leveled trucks change caster and wander without it | C | question about caster camber alignment 2500HD — GMC Truck Forum: https://www.gmfullsize.com/threads/question-about-caster-camber-alignment-2500hd.258147/ ; Alignment specs before/after — SilveradoSierra: https://www.silveradosierra.com/threads/alignment-specs-before-and-after.778422/ |
| E25 | W204: rear links and **ride height affect camber and toe together**; no factory camber/caster adjustment without fluted/offset bolts; toe is the standard adjustment | C | Should I have shop redo this alignment? — MBWorld: https://mbworld.org/forums/w212-s212-e-2009-2016-e-200-cdi-300-cdi-350-cdi-400-h-500/927470-should-i-have-shop-redo-alignment.html ; Castor Camber/Castor Fluted Adjustment Bolts — MBWorld: https://mbworld.org/forums/w204-s204-c-2008-2015-c-180-c-300-c320-cgi-cdi-c350-cgi-cdi/422896-castor-camber-castor-fluted-adjustment-bolts-question.html |
| E26 | Manufacturer alignment specs by VIN/plate/year-make-model with illustrated adjustment methods and service parts | M | SPC AlignPro: https://www.spcalignment.com/page/spc-alignpro |
| E27 | Guided caster sweep with automatic calculation ("no math"); thrust starts from rear axle; lifetime one-time license; works on virtually any vehicle | M | Gyraline G1: https://gyraline.com/products/gyraline-g1 |
| E28 | It's toe that eats tires; camber-only tools are explicitly "not a substitute for a professional alignment rack" | C / M | Camber Adjustment B6/B7 — Audizine: https://www.audizine.com/threads/how-to-camber-adjustment-for-the-b6-and-b7.209905/ ; CamberPro App Store (above) |

**Reading the evidence honestly:** competitive feature lists (type M) show what the market has converged on, not that those features work well. Several "C" rows are *competitor* failures — they are requirements for us, not evidence that our product already solves them.

---

## 2. Prioritized features, mapped to evidence

Priority logic: fix the trust failures first (guidance, repeatability, honest setup), then capture/save work, then breadth. Nothing below claims a new sensor capability.

### NOW — P0 (must ship before any accuracy conversation)

| # | Feature | Evidence | What it does / boundary |
|---|---|---|---|
| F01 | **Guided one-action-per-screen wizard** with progress, plain language, no jargon; dedicated "what does this number mean" screen | E01, E02, E03, E16 | Narrates line-it-up → lock-it → read-it. Each screen asks for exactly one physical action. Include a glossary for camber/caster/toe/thrust. |
| F02 | **Settled-window capture + hold-still prompt + repeat-and-compare** | E04, E05, E06, E07, E08, E14 | Watch the signal settle, then lock a settled average. Offer a second capture and show the *spread between repeats* — a repeatability indicator, never an absolute accuracy figure. |
| F03 | **180° flip check for camber** on the same spot | E04, E14 | Cancels mount/sensor offset. If the two orientations disagree beyond an app-defined threshold, block the reading and ask for a remount rather than averaging a bad pair. |
| F04 | **Setup checks before every session**: flat-surface prompt, phone seated/level on the rigid mount, tire-pressure and load note | E06, E16, E23 | A checklist that can refuse to proceed. Cannot verify the floor with one phone on a wheel — present it as a user-attested check, not a measured result. |
| F05 | **Toe-plates calculator** (front/rear tape distances + tire diameter) with explicit datum narration | E20, E21, E28 | All toe values are derived from tape measurements. Label the source of every toe number as "toe plates". **Never** present phone yaw as a toe measurement in single-device mode. |
| F06 | **Caster sweep helper, ±20° steer, math in-app** | E24, E27, E11 | Prompts both steering stops, computes the camber-change estimate. Always tagged **"approximate — unvalidated"**; shows cross-caster context and road-crown convention without asserting a factory target. |
| F07 | **Sensor-compatibility gate at setup** (iPhone-first; honest unsupported path) | E08, E09 | Detects sensor availability and fails clearly with a reason. No promise of Android parity. If unsupported, say so before the user buys hardware. |
| F08 | **Provenance-aware vehicle profile**: target and tolerance as separate rows, source label, `verified` flag, explicit "aftermarket / provisional" badges, `null` rendered as "unknown — not zero" | E12, E13, E26, E25 | Silverado: aftermarket Kryptonite/Hunter target + unverified Rancho tolerance, never merged into one verdict and never called factory. W204: provisional ride-height-dependent range; no single fixed target. No cross-source verdict is computed. |
| F09 | **Not-a-rack disclosure in the measurement flow**, not buried in settings | E06, E15, E16, E28 | Plain statement that this is a DIY reference aid, not a substitute for a professional alignment rack; critical work should be verified by a shop. |
| F10 | **Local-first session history + before/after compare on device** | E10, E11, E15, E16 | Stores per-vehicle sessions, no account. Compare uses measured-vs-measured; any demo/sample session is labelled SIMULATED. |

### NEXT — P1 (after P0 repeatability is demonstrated)

| # | Feature | Evidence | What it does / boundary |
|---|---|---|---|
| F11 | **4-wheel FL→FR→RL→RR session board** with cross camber and cross toe at a glance | E13, E15 | Colour-coded against the *profile's* target/tolerance, with the provenance badge always visible next to any pass/fail. Rear axle of the Silverado is thrust-angle-only — do not show "rear camber adjust" guidance. |
| F12 | **PDF / email / shareable report** | E10, E11, E15 | Includes per-corner values, repeat spread, profile source labels, setup attestations, and the not-a-rack disclosure. |
| F13 | **Wheel-diameter selector + arm extension/fit guide, stored per vehicle** | E17, E27 | Fit check and consistent phone placement on the rigid mount. No claim about a supported diameter range until the mount is actually validated. |
| F14 | **Interpretation help baked into results** (glossary, "what to adjust", links to method illustrations) | E02, E03, E26 | Where adjustment isn't available (e.g. W204 OEM camber/caster, Silverado rear), say "no factory adjustment — parts/shop required" rather than suggesting an impossible tweak. |
| F15 | **Expand spec library with the same provenance model** | E12, E25, E26 | Add ride-height/load variants rather than one fixed number. Every row keeps source, license, verified flag, and unknowns as null. |
| F16 | **Raw session export** (values, settings, sensor IDs, repeat spreads) | E10, E11, E16 | Lets users keep their own records and lets us build a real repeatability dataset. This is the prerequisite for any future accuracy claim. |
| F17 | **Offline-complete operation** with delayed/later sync only if explicitly added | E22, E15, E16 | Measurement, profiles, history and reports work with no network. No account, no upload in the default path. |

### LATER — P2 (parked, gated on validation)

| # | Feature | Evidence | What it does / boundary |
|---|---|---|---|
| F18 | **External sensor / non-iPhone path** | E08, E09 | Only after a real sensor-consistency program. Do not announce cross-platform parity ahead of test data — that is exactly where the category leader lost trust. |
| F19 | **Two-phone swap mode** | E20, E09 | **Framework-only and dormant.** No UI entry point, no marketing promise, no implied toe accuracy until a validated swap procedure exists. |
| F20 | **Rear-axle-first / thrust-angle workflow** | E21, E27, E25 | Requires trustworthy multi-axle toe data. Do not present thrust angle from a single-device yaw estimate. |
| F21 | **Vehicle-agnostic profiles** (go-kart, trailer, etc.) | E27 (`../RESEARCH.md` also records non-car use) | Keep the profile model generic; no car-only assumptions in the data schema. |
| F22 | **Shop-facing / customer report and commercial licensing** | E11, E16, E18, E19 | Only if the product can meet commercial-use expectations; current competitor terms explicitly restrict non-commercial use. Prefer one-time unlock over subscription (E19). |

---

## 3. Honesty guardrails for any claimed accuracy

These are hard rules for UI copy, docs, screenshots, and marketing.

1. **Camber:** phone accelerometer/gravity gives an **estimate**, not a certified angle. Publish no ± accuracy number until we have our own repeatable test data. Car and Driver's observed 0.1–0.4° camber discrepancy (E06) and StudioVRM's >0.3° toe errors (E05) are **competitor benchmarks, not our performance claims** — never reuse them as our spec.
2. **Caster:** the ±20° steer camber-change result is **approximate and unvalidated**. Always display with an "approximate / unvalidated" tag and a plain-language note that it is a steer-sweep estimate. Never equate it with a rack caster reading.
3. **Toe:** every toe value must be traceable to the toe-plates inputs (front/rear tape distances, tire diameter). Never describe phone yaw as a toe sensor in sequential single-device use. Never claim a self-established straight datum from the phone alone — the datum is a physical measurement the user performs.
4. **Two-phone swap:** framework-only, dormant. Do not show it as available, list it as a roadmap promise with a delivery implication, or cite it as evidence of toe accuracy.
5. **Repeatability ≠ accuracy.** Showing that two captures agree is evidence of consistency, not proof of correctness. Label the UI accordingly ("repeat spread", not "error" or "accuracy").
6. **Spec data is provisional.** The 2003 Silverado 2500HD target is an **aftermarket** performance card, not factory-verified; the Rancho tolerance row is unverified and contains a suspected unit typo — do not use "2 degrees", and do not compute a verdict across sources. The 2008 W204 ranges are unverified, ride-height dependent, and have unknown fields (`null` means unknown, not zero). Badge every derived pass/fail with the source it came from.
7. **Simulated readings must be labelled SIMULATED** in the UI, in screenshots, in docs, and in test fixtures. Never present a synthetic session as a field measurement.
8. **Compatibility honesty:** supported-device status is determined by a sensor check, not by marketing. If the check fails, say the app cannot produce a trustworthy reading; do not offer a "best effort" number that looks authoritative.
9. **Not a substitute for a professional alignment rack.** State this in the flow and in reports. Recommend shop verification for safety-critical or persistent-pull cases (E28).
10. **Privacy claims must match behaviour.** "No account, no upload" is used here because it is the design intent (F10/F17); remove the claim if any telemetry or cloud sync is enabled.
11. **Qualitative evidence only.** This document is a review/forum signal summary. Do not turn ratings counts, review counts, or app rankings into market-size, share, or demand forecasts.
12. **Cite and date.** Store listings change; re-verify URLs and quotes before using any of them in public-facing copy.

---

## 4. Files changed and sources

**Files changed**
- Created: `/root/sightline/docs/FEATURES.md` (this file).
- Read only, not modified: `/root/sightline/RESEARCH.md`, `/root/phone-alignment/specs/vehicles.json`.
- Explicitly untouched: `/root/sightline/index.html`, `/root/sightline/assets/*`, `/root/sightline/README.md`, `/root/sightline/RESEARCH.md`. No commits made.

**Sources consulted (local + web)**
- Local: `/root/sightline/RESEARCH.md`; `/root/phone-alignment/specs/vehicles.json`.
- Competitor apps: Gyraline (App Store, Google Play, gyraline.com/products/gyraline-g1), CamberPro (App Store), Alignment Pro (Google Play, App Store), iAlign (App Store), RSR Alignment App (App Store), SPC AlignPro (spcalignment.com).
- Hands-on / review: Car and Driver Gyraline test; StudioVRM "Reviewed: Gyraline G1 — 1-Year Later".
- Owner forums: IH8MUD, Moparts, Pelican Parts, ten-tenths, Vintage Mustang, Inside EVs, Audizine, RX8Club, GM-Trucks, gmfullsize, SilveradoSierra, MBWorld (W204 threads).
- Full titles and URLs for every cited signal are in the evidence table in section 1.
