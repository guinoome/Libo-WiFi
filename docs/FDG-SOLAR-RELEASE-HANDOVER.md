# FDG Solar Visayas — Release Handover (3.8.0 · build 20261214-001)

Branch: `dev/unified-platform` (from `main` @ `aad534a`). **Not pushed. Not merged.** Owner testing first (§14 rule 14).

## 1. What changed

| WS | Change | Status |
|---|---|---|
| WS1 | Workflow strip + project states, roof-limited warning, canonical `FDGSolarProject` in saved quotes, design-view yield constants | PARTIAL (`installed` state reserved) |
| WS2 | Centavo pricing engine with explicit rule (Exact default / Legacy REV 3.6.1), one discount owner, Commercial integrity panel + item registry + overlap warnings, 2-decimal totals everywhere | PASS |
| WS3 | Full Quote rows no longer hidden under the footer; scoped print rules for flow documents | PASS (Turnover PARTIAL, Proposal NOT TESTED) |
| WS4 | `release.json` single source; sidebar badge, About dialog, document stamp, APK versionName | PASS |
| WS5 | Signed over-the-air web-app updates with staging, activation, automatic rollback | engine PASS (desktop) · **device NOT TESTED** |
| WS6 | Duplication register + resolution status | PASS (owner decisions listed) |

Unchanged on purpose: inverter DB, PV ceilings/targets, battery sizing, labour schedule, savings/ROI, SLD, Job Order, turnover/warranty, no-export assumption (verified identical in 5 scenarios).

## 2. Owner test checklist (web — `index.html` locally or a preview deploy)

1. Quotation view → workflow strip at the top; Commercial integrity panel under the grand total.
2. New quote shows centavos (e.g. logistics 2,750.55 → total ends .55). Pricing rule "Legacy REV 3.6.1" reproduces the old rounded totals.
3. Reopen a quote saved **before** this version → identical amount, rule shows Legacy.
4. Tick net metering → warning about no-export. Tick blueprint with VAT-inclusive → professional-fee review note.
5. Rooftop Designer: design fewer panels than the BOM → roof-limited warning; "Use in quote" clears it.
6. Generate the Full Quote → Save as PDF → page 2 shows FINAL INVESTMENT, generation, savings and payback rows above the footer.
7. Sidebar badge `v3.8.0 · build 20261214-001` → About dialog.

## 3. Android

APK: `C:\Users\FraNc!s\Downloads\FDG-Solar.apk` (3.8.0 / 20261214-001, same signing key as before → installs over the previous app, data kept). Then run the device acceptance test in [the update architecture](FDG-SOLAR-ANDROID-AUTO-UPDATE-ARCHITECTURE.md) §5 — the first real over-the-air update needs a push of `updates/stable/*`.

## 4. Keys and secrets

| Item | Location | In git? |
|---|---|---|
| APK signing keystore + password | `%USERPROFILE%\.fdg-android\fdg-solar.jks`, `.pass` | **No** (ignored) |
| Update signing private key | `%USERPROFILE%\.fdg-android\fdg-update-signing.pem` | **No** (ignored) — back it up with the keystore |
| Update public key | `android/update-public-key.pem` | Yes (public by design) |

Losing the update private key: devices accept no further OTA updates until a new APK with a new public key is installed. The client-side app password is not a security control (audit F-10) and is not repeated in any document.

## 5. Publishing a release (after the owner approves the push)

```
1. edit release.json  (appVersion, buildNumber YYYYMMDD-NNN, releaseDate, releaseNotes)
2. git commit -am "Release x.y.z"
3. node tools/release/make-update.mjs --commit HEAD
4. node tools/release/make-update.mjs --verify
5. git add updates/stable && git commit -m "Update manifest x.y.z"
6. push (owner approval) — web deploy + phones pick it up on their next check
7. optional: powershell -File android/build.ps1  → new APK for fresh installs
```

## 6. Open owner decisions

Net metering vs no-export (C-06) · professional fee vs sign & seal (C-07) · monitoring module vs inverter Wi-Fi (C-08) · ATS + islanding relay always priced (C-09) · unpriced Job Order BOS items (F-08) · removal of unused captive-portal assets (E) · default pricing rule for new quotes (now Exact).
