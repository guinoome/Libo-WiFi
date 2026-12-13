# FDG Solar Visayas — Test & Acceptance Report (3.8.0 · build 20261214-001)

Date 2026-12-14 · Branch `dev/unified-platform` · Baseline `main` @ `aad534a` · Labels: PASS / PARTIAL / FAIL / NOT TESTED / BLOCKED.
Automated by the implementer; **owner acceptance pending** (release handover §2).

## 1. Summary

| Area | Result | Evidence |
|---|---|---|
| Pricing engine unit tests | **PASS 22/22** | `node --test tests/pricing.test.mjs` |
| Engineering regression vs baseline (5 scenarios) | **PASS** — PV kWp, panels, inverter, battery, labour, monthly savings, yearly generation, catalogue prices identical | `regress.mjs` (headless Chrome, baseline and branch side by side) |
| Legacy rule reproduces baseline totals | **PASS** — all 5 scenarios identical to the centavo (₱580,000.00 · ₱890,600.00 · ₱624,000.00 · ₱353,000.00 · ₱916,000.00) | `regress.mjs` |
| Computed rule (default): sum of charges, never ends in 0 / .00, deterministic | **PASS** — default ₱578,771.71; VAT-in + all services ₱889,101.49; 23 panels + mob/logistics ₱622,812.41; 2 panels + 2 batteries ₱350,927.64; 30 panels ₱915,355.94; 7/12/41 panels ₱457,983.55 / ₱509,037.67 / ₱784,179.88 | `regress.mjs`, browser |
| Saved computed quote reopens identical | **PASS** — ₱578,771.71 → ₱578,771.71 | `history.mjs` |
| Add-on services: one control per charge | **PASS** — 3 duplicate toggles hidden, Studio card drives them, fees editable | browser |
| Quote history: pre-change quote reopens unchanged | **PASS** — ₱788,120.00 → ₱788,120.00, legacy rule, same reference | `history.mjs` |
| New snapshots carry rule, discount, 17-field project model, pricing | **PASS** | `history.mjs` |
| Workflow: roof-limited warning, validated state, changed-since-save | **PASS** | `history.mjs` |
| Commercial integrity panel + registry (16 items) + warnings | **PASS** (net metering, professional fee review; empty placeholder rows no longer flagged) | browser screenshot |
| Discount configurable end to end (UI, quote PDF, proposal) | **PASS** — 7,500 → "(₱7,500.00) Waived" | browser |
| Totals with 2 decimals (form, Quote Studio bar, PDF, add-on rows) | **PASS** | browser, PDF text |
| PDF Full Quote p2/p3 clear of footer | **PASS** — content ends 736 pt / 769 pt, footer 792 pt; FINAL INVESTMENT + payback rows present | `run.mjs` + PyMuPDF |
| PDF Portfolio / Job Order / SLD | **PASS** — no clipping, no overlap | `run.mjs` |
| PDF Turnover | **PARTIAL** — sheet 2 continues onto an unheaded page (no overlap, no loss) | `run.mjs` |
| Client Proposal (main-window print) | **NOT TESTED** in the harness — owner manual check | — |
| Release identity: badge, About, document stamp | **PASS** — "v3.8.0 · build 20261214-001"; footer "· App 3.8.0 (20261214-001)" | browser, PDF text |
| Updates UI (simulated bridge) | **PASS** — staged state, Restart & update, rows | browser |
| OTA engine (desktop JVM, real code, Node-signed manifests) | **PASS 31/31** — staging, reuse of unchanged files, activation on relaunch, bootOk, up-to-date, no downgrade, tamper → rejected, edited manifest → rejected, wrong key → rejected, `../` path → rejected, non-HTTPS → refused, needs-apk, offline, no key → disabled, 2-launch auto-rollback, never re-offer a failed build, watchdog rollback, user rollback, newer APK supersedes bundle, corrupt state → built-in | `node android/tests/run-update-tests.mjs` |
| APK build | **PASS** — compiles, v2/v3 signed, 294 KB, versionName 3.8.0 (20261214-001), public update key bundled | `android/build.ps1` |
| **OTA update on a real Android device** | **NOT TESTED** — no device or emulator on this workstation. Automatic updates are **not** claimed to work until the device script in the update architecture §5 passes. | — |
| `installed` project state | **NOT TESTED** (not implemented) | — |

## 2. Regression baseline (directive) — unchanged

Inverter DB · PV ceilings/targets · battery sizing · labour schedule · savings/ROI · BOM quantities · quote history · turnover/warranty · SLD · job orders · no-export assumption — verified identical through the engineering block of `regress.mjs`; documents generate without errors.

## 3. Known limits

- Tests run in headless Chrome 158 on Windows; WebView on old Android (7.0) not exercised.
- Harness scripts live outside the repository (`scratchpad/pdfharness`); method documented in the PDF defect register.
- Owner decisions open: see release handover §6.


---

## Addendum — REV 3.9.0 (2026-12-14)

See [FDG-SOLAR-REV-3.9-WORKFLOW-SYNC-ADDENDUM.md](FDG-SOLAR-REV-3.9-WORKFLOW-SYNC-ADDENDUM.md) for the 600 W default, Wi-Fi dongle default, System Design workflow sync, hybrid grid backup, keyless Google imagery, layout to quotation sync and SLD reference illustrations, with test evidence and expected quotation deltas.
