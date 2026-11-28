# Naming & mark — phone wheel-alignment adapter

> **STATUS: PRELIMINARY.** Everything in this document is a naming and identity
> recommendation, not legal clearance. **No USPTO / trademark-database search, no
> registrar or RDAP/WHOIS lookup, no domain availability check, no app-store
> clearance, and no counsel review was run.** The "collision scan" below is a set
> of public search-engine snapshots read on the date of this document only.
> Every result is **PRELIMINARY** and makes **no availability claim**. Risk bands
> describe *search-collision risk only* — never legal risk.

Sources read: `RESEARCH.md` (customer-voice research, Aria, 2026-11-27) and
`assets/styles.css` `:root` tokens (the inherited design language). Searches used
exact-phrase and product-category queries plus the nearest adjacent brands.

---

## 1. Preliminary name shortlist

All rows **PRELIMINARY**. "Collision finding" is a search snapshot, not clearance.

| # | Candidate (PRELIMINARY) | Search queries run | Collision finding (PRELIMINARY) |
|---|---|---|---|
| 1 | **Sightline** | `"Sightline" wheel alignment app phone`; `"Sightline" app OR software` | No alignment product named Sightline found. Generic software use exists (sightline-app.com design tool, Sightlinemac screenshot app, Sightline Systems analytics, Metrostar "Sightline" AI) — none in wheel alignment or automotive measurement. Nearest category neighbor **Gyraline** is a distinct string. |
| 2 | Lineup / Line Up | `"Lineup" OR "Line Up" wheel alignment app` | Generic; `LineEmUp` app exists (different string/domain). Crowded everyday phrase. |
| 3 | Straightline / Straight Line | `"Straightline" OR "Straight Line" wheel alignment gauge` | Descriptive phrase used across alignment tools/gauges; no exact same-name app found, but weak distinctiveness. |
| 4 | Lockline | `"Lockline" OR "Lock Line" alignment app tool` | `LockLines` (macOS), `LockLine` (Steam), `LockLine` (App Store) occupy the string in software. |
| 5 | Trueline / True Line | `"Trueline" OR "True Line" wheel alignment app` | **Same-niche collision:** True-Line Portable Laser Wheel Alignment (Repquip), True Line Wheel Alignment Inc. (El Cajon, CA), TrueLine Auto Service. |
| 6 | Repeat | `"Repeat" alignment app camber gauge` | No exact same-name alignment app found; extremely generic English word, hard to own or find. |
| 7 | Datum | `"Datum" wheel alignment app phone` | `DATUM Lasers` app exists; "datum" is a generic alignment/engineering term. |
| 8 | Plumbline | (carried over from `RESEARCH.md`) | Occupied by level/plumb apps; generic survey term. |

### Collision scorecard (search-collision risk only — all PRELIMINARY)

| Candidate | Fit to confirmed positioning | Collision finding (PRELIMINARY) | Risk band | Verdict |
|---|---|---|---|---|
| **Sightline** | High — names the straight reference the tool establishes; plain language; works as app + adapter | No same-category product; generic tech use outside niche | **low–medium** | **Recommend (PRELIMINARY)** |
| Lineup | Medium — matches "line it up → lock it → read it" | Generic phrase, LineEmUp nearby | medium | Hold / backup |
| Straightline | Medium — literal but descriptive | Crowded descriptive use | medium | Hold |
| Lockline | Medium — matches "lock it" step | String occupied in software | medium | Not recommended |
| Repeat | Medium — mirrors "alignment you can repeat" | Too generic to find or own | medium–high | Not recommended |
| Trueline | Medium — "read it true" | Same-niche wheel-alignment businesses | **high** | **Reject** |
| Datum | High conceptually — the exact datum quote | Generic term + DATUM Lasers app | medium–high | Set aside |
| Plumbline | Low — level metaphor, not alignment | Occupied by level apps | medium–high | Set aside |

**Set-aside log** (do not re-screen without new evidence): **Datum**, **Plumbline**
(prior research); **Trueline / True Line** (same-niche businesses).

---

## 2. Recommendation — **Sightline** (PRELIMINARY)

**Selected: Sightline.** Recommended name, pending the clearance steps in §5.

Rationale, grounded in the customer voice in `RESEARCH.md`:

- The research's origin quote — *"it's hard to establish a datum that points truly straight"* — names the exact difficulty. Sightline is that datum in plain, non-jargon language.
- The most-cited complaint is *"Instructions are not very clear."* The positioning line is **"The alignment app that won't let you measure it wrong."** Sightline frames the product as *confidence and guidance*, not sensor specs — what the research says the market is missing.
- It matches the wizard's physical cadence: **line it up → lock it → read it**, and the tagline options *"Line it up. Read it true."* / *"Alignment you can repeat."*
- Plain, one word, no jargon — consistent with the family naming style cited in research (WatchCAT, Openbearing, Quietwatch) and Zach's personal line **"Tech, translated."**
- Scales across the product: **Sightline** app + **Sightline Arm** adapter.

**Honesty guardrails carried into the identity:** no claim that the tool replaces a
professional rack; no fixed accuracy number until we have our own repeatable test
data; no Android parity promise without a sensor check; no trademark or
registration claim.

### Selected vs applied

- **Selected (this task):** Sightline — a preliminary recommendation with the caveat above.
- **Applied (this task): NONE.** No rename was applied. `index.html`,
  `assets/styles.css`, `assets/app.js`, `README.md`, and `RESEARCH.md` were not edited;
  no URLs, base paths, manifests, or metadata were changed; no commits were made.
- **Pre-existing state (honest note):** the prototype in `index.html` already renders
  "Sightline" as its working brand (page title, header, footer, and a favicon link to
  `assets/sightline-mark.svg`). That is prior work, not an action taken here.
- **Gated:** domain/registration, app-store listings, package metadata, and any formal
  rollout stay untouched until clearance is run and the user explicitly approves.

---

## 3. Identity rules

### 3.1 Inherited tokens (verbatim from `assets/styles.css` `:root`)

| Token | Value | Identity role |
|---|---|---|
| `--ink` | `#0d0e10` | Base background; favicon tile; hub core |
| `--ink-2` | `#12161b` | Panel / alternate dark field |
| `--ink-3` | `#171c22` | Raised dark field |
| `--line` | `#26313a` | Hairlines, dividers, mark mounting rule |
| `--text` | `#eef3f5` | Primary copy on dark |
| `--muted` | `#a9b9c4` | Secondary copy / property descriptor |
| `--acid` | `#a3e04c` | **Primary accent** — ring, hub, arms; pass/active |
| `--cyan` | `#31e4ff` | **Focus / live-sensor accent** — the sight-line datum |
| `--magenta` | `#ff4fd8` | Out-of-spec / attention in UI only — **not in the primary mark** |
| `--radius` | `14px` | Tile/corner geometry (favicon rx=14 in viewBox units) |
| `--mono` | `ui-monospace, …` | All numbers, labels, status readouts |
| `--sans` | `Inter, …` | Wordmark and prose |

Use at most the three semantic accents (acid, cyan, magenta). The primary mark uses
two (acid + cyan); the favicon uses one (acid).

### 3.2 Mark meaning (one sentence)

A segmented wheel with one straight sight-line through its hub and two telescoping
arm ticks at the rim — the phone-on-wheel adapter establishing a repeatable straight
datum, in one name-agnostic glyph.

### 3.3 Clear space

- Measure in viewBox units of the 64-unit mark. Minimum keep-out = **8 units on every
  side** of the visual bounds (⅛ of the box); use 12 units where the mark sits beside
  a wordmark. No text, rules, or other graphics inside that zone.
- The favicon keeps a **4-unit inner safe area** inside the 14px-radius tile.

### 3.4 Minimum size

- Primary mark: **32 px** on screen (its stated legibility target). Below 24 px use only
  the favicon variant. Never below 16 px.
- Favicon: authored at 64 px, verified at **16 px** rendered.
- Do not reduce stroke weights when scaling; scale the whole SVG.

### 3.5 One-color behavior

- `favicon.svg` is the one-color reference: tile `--ink`, every mark stroke `--acid`.
- For any monochrome use, set both accent groups to a single `currentColor` (or a flat
  ink-on-light fill) and keep the hub's negative-space center. Meaning survives because
  geometry — not hue — distinguishes wheel, datum, and arms; the cyan datum simply
  becomes the same color.
- Do not reintroduce a second hue to restore the datum; do not use magenta as a
  substitute accent in the mark.

### 3.6 Do / Don't

**Do**
- Use the hex values above verbatim; mirror the tokens, don't re-tint them.
- Keep the mark on `--ink`/`--ink-2`/`--ink-3` fields (or plain light fields for mono).
- Preserve the four segments and their compass gaps and the straight horizontal datum.
- Set any label in `--mono`, uppercase, tracked; keep the wordmark (when approved) in `--sans`.
- Keep ≥44 px touch targets around any interactive placement; honor `prefers-reduced-motion`.

**Don't**
- No gradients, gradient text, glow, hard offset shadows, emoji, Unicode glyph stand-ins, or 3D bevels.
- No letters or numerals inside the mark — the glyph is name-agnostic on purpose.
- No stretching, skewing, recoloring outside the palette, or adding a second symbol.
- No placement on busy imagery without the clear-space zone; no magenta in the primary mark.
- No claims of trademark ownership, registration, certification, rack-grade accuracy, or fixed precision.

### 3.7 File manifest (deliverables of this task)

| File | Purpose |
|---|---|
| `docs/NAMING.md` | This document — shortlist, scorecard, recommendation, identity rules, statuses |
| `assets/logo-candidates/mark.svg` | Name-agnostic primary mark, two inherited accents, 32 px target |
| `assets/logo-candidates/favicon.svg` | One-color dark-tile favicon variant, 16 px target |

Exploration only — not wired into the site: the two files above are candidates in
`assets/logo-candidates/`; the site still links its pre-existing mark. No site file was changed.

---

## 4. Verification performed

- **XML parse:** both SVGs parsed with `xml.etree.ElementTree`; each has `viewBox="0 0 64 64"`,
  `width`/`height` = 64, and a `<title>`/`aria-labelledby` label.
- **Token audit:** every hex in both files is an exact inherited token — `mark.svg` uses
  acid `#a3e04c`, cyan `#31e4ff`, ink `#0d0e10`; `favicon.svg` uses acid + ink only.
  No gradient, filter, `<text>`, or embedded-image constructs.
- **Load check:** dark-background preview loaded in a browser; all five embedded images
  reported `naturalWidth = 64, naturalHeight = 64` and `loaded = true` (mark at 64/32/24 px,
  favicon at 32/16 px).
- **Visual inspection:** a screenshot of the dark preview was inspected. The mark reads as a
  segmented wheel, a straight horizontal datum through the hub, and two rim ticks; it stays
  legible at 32 px and 24 px. The one-color favicon is legible at 32 px and 16 px. No broken
  arcs, muddiness, or misalignment observed; fine detail is expectedly small at 16–24 px.

## 5. Open steps the user still owns

1. Run real clearance before launch: USPTO/trademark database, domain + RDAP/WHOIS,
   app-store name search, and relevant package registries.
2. Decide whether to keep "Sightline" or pick a shortlist alternate; approve rollout.
3. Choose rebrand-in-place vs new path with redirects; approve which properties adopt
   the mark (app, adapter, personal site) — none applied automatically.
4. Replace accuracy/marketing copy only with claims backed by our own test data.
