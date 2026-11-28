# App Privacy Nutrition Labels — Sightline (draft)

Answer these in App Store Connect → App Privacy. The answers below MUST match the
shipped behaviour and `ios/Sightline/PrivacyInfo.xcprivacy`.

## Data Safety / Data Collected
**No Data Collected.** Select "No Data Collected" for the app overall.

| Category | Answer | Notes |
|---|---|---|
| Contact Info | Not collected | |
| Identifiers | Not collected | No UUID is transmitted; session UUIDs are local-only record keys. |
| Financial Info | Not collected | |
| Location | Not collected | No Core Location usage. |
| User Content | Not collected | Measurement records stay on device. |
| Diagnostics | Not collected | No crash/analytics SDK, no telemetry. |
| Personal Info | Not collected | Vehicle name/VIN-style text is stored only on device and is never transmitted. |
| Usage Data | Not collected | |
| Sensitive Info | Not collected | Motion data is processed on device and never collected or uploaded. |

## Privacy practices
- **Tracking:** No. `NSPrivacyTracking = false`, no tracking domains.
- **Third-party SDKs:** None. No ad, analytics, crash, or attribution SDK.
- **Account:** None. There is no sign-in and no demo account.
- **Data linked to you:** None.
- **Data used to track you:** None.

## Required-reason APIs
No required-reason API categories are used in this build. If `@AppStorage` or
`UserDefaults` is added later, update `PrivacyInfo.xcprivacy` with
`NSPrivacyAccessedAPICategoryUserDefaults` and reason code `CA92.1` before shipping.

## Privacy policy URL
Registered URLs (live as of this build): `https://xoomfarr1.github.io/sightline/privacy-policy.html` and `https://xoomfarr1.github.io/sightline/support.html`. They state no account, no upload, no analytics, on-device processing only, and local record deletion.

## Consistency check before submission
1. App Privacy answers match the table above.
2. Privacy manifest ships in the built app bundle (`PrivacyInfo.xcprivacy`).
3. No network entitlements or URLs were added during Mac-side work.
4. Marketing copy keeps the "no upload" claim only while behaviour stays local-only.
