# FDG Solar Visayas — Implementation Plan (Phase 0 output)

Branch `dev/unified-platform` from `aad534a`. Local only; nothing pushed until the owner has tested.
Order follows dependency: pricing correctness before documents, version identity before updates.

| Step | Workstream | Change (REUSE → EXTEND first) | Files | Verification |
|---|---|---|---|---|
| 1 | WS3 PDF | Inline print-fit runtime at the 5 `document.write` sites | `resources/fdg-print-fit.js` (new), `index.html` (5 call sites + 1 script tag) | CDP harness, PDF raster + text positions, pixel diff all pages |
| 2 | WS2 Pricing | `FDGPricing` integer-centavo engine with explicit rules `exact` / `legacy-rev361`; `calcGrandTotal`, `applyCeiling`, `calcBOM` totals and the PDF VAT block delegate to it; `pricing-rule` + `sys-discount-amt` controls (captured by snapshots); old snapshots reopen as `legacy-rev361` | `resources/fdg-core.js` (new), `index.html` (calcBOM, applyCeiling, calcGrandTotal, generatePDFQuote VAT block, loadQuoteSnapshot, quote form) | Node unit tests for both rules + browser check of the default quote + reopen of a pre-change snapshot |
| 3 | WS2 Registry | Unified item registry (directive fields) built from the BOM + services; duplicate/overlap rules; warning panel in Quotation view; never auto-deletes | `fdg-core.js`, quote view panel | Unit tests per rule; browser |
| 4 | WS1 Workflow | `FDGCore.project()` derived model; workflow state strip (preliminary / engineer-adjusted / rooftop-validated / quoted); roof-limited warning; `snapshot.project` | `fdg-core.js`, `captureQuoteSnapshot` (1 line) | Browser: roof < BOM warning, roof sync, snapshot content |
| 5 | WS1 Design view | Canonical yield constants in `solar-design.js` | `solar-design.js` | Browser value check |
| 6 | WS4 Version | `release.json` single source; About dialog; build stamps SHA; APK versionName from it | `release.json`, `resources/fdg-release.js`, `android/build.ps1` | Browser + `aapt2 dump badging` |
| 7 | WS5 Updates | Signed manifest + per-file SHA-256, staged bundles, atomic activation on next launch or user "Apply", automatic rollback if the new bundle fails to boot; built-in APK bundle always the fallback | `android/src/.../UpdateEngine.java`, `MiniJson.java`, `MainActivity.java`, `tools/release/make-update.mjs`, `android/update-public-key.pem` | Desktop-JVM tests of the engine (signature, tamper, hash, staging, activation, rollback, offline) — **device test NOT TESTED until run on a phone** |
| 8 | Docs | 9 handover documents (§12); existing docs updated additively | `docs/` | Review |

## Guardrails
- No engineering formula is changed; labour, inverter, battery, PV target logic untouched.
- No charge is removed; overlaps are warnings.
- Signing keys live in `%USERPROFILE%\.fdg-android\` and are git-ignored; only the **public** update key is committed.
- The app password is never repeated in code, docs or messages.

## Execution status 2026-12-14 (additive)
Steps 1–8 implemented on `dev/unified-platform`. Results per step: [test & acceptance report](FDG-SOLAR-TEST-AND-ACCEPTANCE-REPORT.md). Step 7 on-device verification remains **NOT TESTED**.
