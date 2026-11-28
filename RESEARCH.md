# Market research — phone wheel-alignment adapter

**Question:** What do customers want in an app paired with a phone-on-wheel adapter (telescoping arms, multiple wheel sizes)?
**Date:** 2026-11-27 · **Researcher:** Aria · **Sources:** Gyraline (gyraline.com, App Store, Google Play), Car and Driver hands-on, StudioVRM 1-year review, iH8MUD / Moparts / PistonHeads / Vintage Mustang forums, Alignment Pro, CamberPro, RS-R, iAlign app-store reviews.

## Bottom line

A real, funded market exists (Gyraline: 20,000+ users, $190–$599 kits, covered by Car and Driver), but **customers are not consistently happy**. The winner is not "more sensors" — it's **repeatability plus hand-holding**. Every recurring complaint maps to something software can fix.

## The five things customers actually ask for

| # | What they want | Evidence from reviews | Our answer |
|---|---|---|---|
| 1 | **Instructions that are clear and step-by-step** | "Instructions are not very clear" (App Store); "Not intuitive… wild numbers" (RS-R); "manual could use an update" (Gyraline). The most-cited single complaint. | Guided wizard, one action per screen, no jargon, progress board. |
| 2 | **Repeatable results they can trust** | "Sensitive to bumping and jostling"; "must keep hands surgeon steady"; "readings clearly wrong and unrepeatable"; "takes patience to get repeatability". | Stabilization-window capture (settled average, not a jittery instant), 180° flip check, on-screen "hold still" prompt. |
| 3 | **Works on my phone (Android especially)** | Gyraline **abandoned Android** over IMU inconsistency; G2 costs $599 only to solve this. | Honest sensor-compatibility check at setup; support external sensor OR phone; don't overpromise. |
| 4 | **Multiple wheel sizes + fast, consistent mounting** | Gyraline added "wheel size support up to 45 inches per user request"; users 3D-print their own jigs for consistent phone position. Telescoping arms are the wedge. | Wheel-diameter selector, stored per-vehicle; arm extension guide with click-detents and a fit check. |
| 5 | **Save, compare, and export results** | "I'd love to see it store your previous results"; "no way to save data after each test or compare before/after?"; Alignment Pro's email-summary feature is praised. | Vehicle profiles, session history, before/after compare, shareable PDF/email report. |

## Secondary signals worth building in

- **Vehicle profiles with target spec + tolerance** — CamberPro's differentiator; customers want "in / out of tolerance" judged automatically, not raw degrees.
- **Cross-camber / cross-toe at a glance** — repeatedly requested.
- **Flat-surface and setup checks** — a bad driveway is blamed for drift; guide users through a level-surface check before measuring.
- **Toe is the hard one** — forum users call toe "the most important and probably the hardest," because establishing a straight datum is difficult. Wizard must narrate the datum/reference step carefully.
- **Castor sweep without math** — Gyraline markets "guided sweep, no math." Do the math in-app.
- **Private by default** — CamberPro markets "no account, no upload." Strong trust signal for a tool used in a driveway.
- **Offline use** — a forum user explicitly asks "what if there's no cell service where I measure?" Work offline; sync later.
- **Pricing sensitivity** — a $5 app (Alignment Pro) is called "underrated" while $135–$190 kits draw "seems unfinished for the price." Consider hardware kit + free app, or one-time unlock, not a subscription that outlives the tool.

## Who buys

DIY home-garage owners \u00b7 track/autocross and drift builders \u00b7 lifted trucks & offroad \u00b7 drag racers \u00b7 quick-check independent shops \u00b7 people who want to verify a shop's work. Car and Driver notes users align go-karts, trailers, even a sailboat rudder — **design the profile flow to be vehicle-agnostic**, not just cars.

## Positioning recommendation

> The alignment app that won't let you measure it wrong.

Lead with the **wizard + repeatability**, not sensor specs. The adapter's telescoping arms are the physical hook (fits more wheels than a printed jig); the guided workflow is the defensible software moat. Competitors sell precision; nobody is selling confidence.

## Honesty guardrails (from the reviews and product pages)

- Don't claim it replaces a rack. CamberPro and Camber Gauge both say plainly "not a substitute for a professional alignment rack" — keep that line.
- Don't promise a fixed accuracy number until we have our own repeatable test data; Car and Driver found camber off by 0.1–0.4°.
- Don't promise Android parity without a sensor check; that's exactly where the market leader lost trust.

---

## Name: **SIGHTLINE**

**Why it fits**
- Literal: the reference line you establish before toe/caster can mean anything. The forum quote that started this research: *"it's hard to establish a datum that points truly straight."* Sightline is that datum, in plain language.
- Plain-spoken, one word, no jargon — matches "Tech, translated." and the Openbearing family naming style (WatchCAT, Openbearing, Quietwatch).
- Evokes a marksman's sight picture: line up the reference, read true. Aligns with the wizard's "line it up → lock it → read it" flow.
- Works as both the app and the adapter name: **Sightline** app + **Sightline Arm** adapter.

**Collision scan (preliminary, not trademark clearance)**
- No alignment product named Sightline found. "Plumbline" (level apps) and "Datum" (generic alignment term) were rejected for that reason. "Gyraline" is the nearest neighbor and is distinct.
- **Before launch:** run a real USPTO + app-store + domain clearance. This is a naming recommendation, not legal clearance.

**Tagline options**
- "Line it up. Read it true."
- "A straight answer for every wheel."
- "Alignment you can repeat."

## Design language (inherited, not invented)

Openbearing family tokens from the products page — reuse verbatim so this feels like a sibling product:

| Token | Value | Use |
|---|---|---|
| `--ink` | `#0d0e10` | Base background |
| `--ink-2 / ink-3` | `#12161b / #171c22` | Panels |
| `--line` | `#26313a` | Borders |
| `--text / --muted` | `#eef3f5 / #a9b9c4` | Copy |
| `--acid` | `#a3e04c` | Primary / pass / active |
| `--cyan` | `#31e4ff` | Focus / live sensor |
| `--magenta` | `#ff4fd8` | Attention / out-of-spec |

Mono type (`ui-monospace`) for all numbers, labels, and status readouts. 44px+ controls, 16px body, visible focus rings, `prefers-reduced-motion` respected.

**Logo concept:** a wheel made of a segmented ring, with a single straight sight-line through the hub and two short telescoping ticks at the rim — the physical adapter and the datum in one mark. Rendered in acid on ink, readable at 32px.
