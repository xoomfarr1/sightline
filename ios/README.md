# Sightline — native iOS App Store submission scaffold

## Status — read this first

- This is a **scaffold, not a compiled app**. It was authored on a Linux box with **no Swift, no Xcode, no xcodegen**. **Nothing here has been compiled, built, archived, run, or test-executed.** Do not claim compile success.
- **No commit was made.** The root prototype (`index.html`, `assets/*`, `docs/*`, `README.md`, `RESEARCH.md`, `.github/*`) was not touched.
- Name **Sightline is APPROVED** as a product decision. **No trademark, domain, or App Store name clearance was performed.**
- Target: **Apple App Store, native iOS only.** No PWA, no web wrapper, no Cordova/Capacitor, no third-party SDKs, no dependencies beyond Apple frameworks.
- Product reality this build respects: **one iPhone active, on a rigid wheel mount**; camber from accelerometer/gravity; caster via ±20° steer camber-change is **APPROXIMATE / UNVALIDATED**; toe is **never** derived from sequential phone yaw in single-device mode — it comes from toe-plate tape distances + tire diameter; two-phone swap is **dormant framework only**; Silverado and C300 numbers are **PROVISIONAL, not factory-verified**; every vehicle "factory tire size" is **ASSUMED, user-overridable, never factory-verified**.

## What's in the box

| Path | Purpose |
|---|---|
| `project.yml` | XcodeGen spec (iPhone-only, iOS 17, no packages) |
| `Sightline/SightlineApp.swift` | SwiftUI `@main` entry, local store + motion injected |
| `Sightline/Design/Brand.swift` | Exact tokens: acid `#a3e04c`, cyan `#31e4ff`, magenta `#ff4fd8`, ink `#0d0e10` (+ ink-2/3, line, text, muted) |
| `Sightline/Logic/ToeMath.swift` | `atan(Δ/2D)` toe math, ASSUMED-diameter fallback, `|R−F| <= D/2` guard |
| `Sightline/Logic/Calibration.swift` | Settled window, 30-sample drift decision, mount verdict, gravity camber, approximate caster |
| `Sightline/Sensors/MotionManager.swift` | Real `CMMotionManager` device-motion stream + activity authorization; fails closed |
| `Sightline/Storage/SessionStore.swift` | Local-only JSON in Application Support; no network anywhere |
| `Sightline/Views/*` | Measure, Toe plates, Mount bench, Stability, Profile, History |
| `Sightline/Features/Dormant/TwoPhoneSwapFramework.swift` | Compiled-out protocol skeleton (`#if SIGHTLINE_TWO_PHONE_EXPERIMENT`), no UI entry point |
| `Sightline/Info.plist` | `NSMotionUsageDescription`, `ITSAppUsesNonExemptEncryption = false` |
| `Sightline/PrivacyInfo.xcprivacy` | No tracking, no collected data, no required-reason APIs |
| `Sightline/Assets.xcassets/AppIcon.appiconset/AppIcon-1024.png` | **Brand-token placeholder icon** — replace with final art |
| `SightlineTests/*` | XCTest coverage for toe math and calibration heuristics |
| `AppStoreConnect/*` | Metadata JSON, review notes, privacy nutrition labels |

## Exact Mac steps

1. **Install tools.** Xcode 15.4+ from the Mac App Store. Then:
   ```sh
   brew install xcodegen
   xcodegen --version
   ```
2. **Set identity before generating.** Edit `ios/project.yml`:
   - Replace `DEVELOPMENT_TEAM: YOUR_TEAM_ID` with your Apple Team ID — the one remaining identifier only your Apple account can supply.
   - Bundle IDs are set to `com.zacharymonroe.sightline` and `.tests`; register the app ID in App Store Connect to match before archiving. Confirm `MARKETING_VERSION`, `CURRENT_PROJECT_VERSION`, and deployment target iOS 17.0.
3. **Generate and open the project:**
   ```sh
   cd /root/sightline/ios
   xcodegen generate
   open Sightline.xcodeproj
   ```
   If you prefer not to use XcodeGen, create a plain iOS App target in Xcode, set bundle ID/team/signing manually, and drag in `Sightline/` and `SightlineTests/`; keep `Info.plist` and `PrivacyInfo.xcprivacy` as bundle resources and set the privacy manifest path in the target's build settings.
4. **Signing & capabilities.** In target Signing, confirm Automatic signing, your team, and the bundle ID. **No capabilities are required** (no iCloud, push, associated domains, or network entitlements). Confirm `PrivacyInfo.xcprivacy` appears in **Copy Bundle Resources**.
5. **Build and test.** Select a **physical iPhone** — CoreMotion has no real data in Simulator. Press `⌘R`, then `⌘U` for the unit tests. Command-line equivalent:
   ```sh
   xcodebuild test -scheme Sightline -destination 'platform=iOS,name=YOUR_IPHONE' -allowProvisioningUpdates
   ```
   Grant motion access when prompted. Expect the "unavailable" state in Simulator — that is the honest fail-closed path, not a bug.
6. **Fix what the Mac reveals.** This scaffold has never been compiled. Expect to resolve compiler/API drift (Swift 5.10 / iOS 17 SDK), SwiftUI preview issues, and any signing provisioning. **Only after a real build and passing tests** should you proceed.
7. **Archive & TestFlight.** Product → Archive → Distribute App → App Store Connect → Upload. In App Store Connect → TestFlight, add internal/external testers and complete the beta App Review information. Exercise every tab on a real device with a real rigid mount.
8. **Create the App Store Connect record.** Use `AppStoreConnect/app-information.json` for name, subtitle, category, description, keywords, URLs. Privacy policy and support URLs are live Pages URLs; no `TARGET` placeholders remain. Confirm the bundle ID matches what you archived. Set release type to manual.
9. **App Privacy (nutrition labels).** Answer **"No Data Collected"** for every category, **Tracking: No**, no third-party SDKs — follow `AppStoreConnect/privacy_nutrition_labels.md`. These answers must keep matching `PrivacyInfo.xcprivacy` and the shipped behaviour.
10. **Export compliance.** `ITSAppUsesNonExemptEncryption` is `false`. If you add encryption, reevaluate before submission.
11. **Review notes.** Paste `AppStoreConnect/review_notes.txt` into App Review Information. There is no demo account; say so explicitly.
12. **Screenshots & icon.** Capture screenshots from a physical iPhone. Any image showing a number must be a real capture or visibly labelled **SIMULATED** — never pass a synthetic session off as field data. Replace the placeholder `AppIcon-1024.png` with final art.
13. **Submit.** Select the build, verify the not-a-rack and provisional language in the listing, and submit. Keep name-clearance as an open pre-launch task.

## What is still UNVERIFIED (state this plainly to Zach)

- **Compilation, tests, archive, TestFlight, and review:** none performed. No Mac, no Swift toolchain here.
- **Real-car validation:** camber sign/mount convention, 180° flip check, five-refit / flip / flex thresholds (0.4°/0.5°/0.3°, warn 0.8°/0.9°/0.6°), 0.25° drift limit, and the settled-window tolerance are **prototype heuristics**, not measured tolerances.
- **Caster:** the ±20° steer-sweep approximation is **unvalidated** and is not comparable to a rack reading.
- **Toe geometry assumptions:** taut tape, like-side sidewalls, symmetric left/right toe; sidewall bulge, tape sag, camber and asymmetry are not modelled. Result is an estimate in 0.1° steps, not rack-certified.
- **Tire size:** all factory tire sizes are **ASSUMED** (Miata 25.0 / Silverado 33.0 / C300 26.0 are placeholders), user-overridable, **not factory-verified**.
- **Vehicle specs:** 2003 Silverado 2500HD target is an aftermarket-style example; 2008 C300 W204 figures are provisional and ride-height dependent. **Nothing is factory-verified; no cross-source verdict is computed.**
- **Sensor compatibility:** only an on-device CoreMotion availability check decides whether a reading is produced. No device model is validated as "accurate."
- **Two-phone swap:** dormant framework only; no validated procedure, no UI entry point, no toe claim.
- **Trademark / domain / App Store name clearance:** **not performed**, despite name approval.
- **Privacy policy and support URLs:** placeholders; no live page exists yet.
- **App icon and screenshots:** placeholder / not produced.
- **Pricing / licensing model:** undecided; do not promise a one-time unlock or subscription until Zach decides.

## Honesty rules baked into the code

No fabricated measurements (missing input returns `nil`, never a number), no rack-certified or factory-verified claims, no yaw-based toe in single-device mode, no Android parity claim, repeatability labelled as repeatability (not accuracy), SIMULATED records blocked from persistence, and the not-a-rack disclosure shown in the measurement flow.
