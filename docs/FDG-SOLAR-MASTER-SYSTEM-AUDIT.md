# FDG Solar Visayas — Master System Audit (Phase 0)

| | |
|---|---|
| Audit date | 2026-12-14 |
| Baseline | `main` @ `aad534a` (Android app: fix frozen, unscrollable screens) |
| Work branch | `dev/unified-platform` (local, **not pushed**) |
| Directive | FDG SOLAR VISAYAS — Master Development Directive (REUSE → EXTEND → MERGE → REPLACE → NEW) |
| Method | Static reading of every engine path named below + live reproduction in headless Chrome (CDP) and the in-app browser. FAIS-SSA-1001: reproduce → expected vs actual → hypotheses → smallest change → evidence |

Companion Phase-0 registers: [Data-flow map](FDG-SOLAR-DATA-FLOW-MAP.md) · [Duplication register](FDG-SOLAR-DUPLICATION-REGISTER.md) · [PDF defect register](FDG-SOLAR-PDF-DEFECT-REGISTER.md) · [Version & update audit](FDG-SOLAR-VERSION-AND-UPDATE-AUDIT.md) · [Implementation plan](FDG-SOLAR-IMPLEMENTATION-PLAN.md).

Existing governing documents read first and still authoritative: `QUOTATION-DOCUMENT-DATA-CONTRACT.md`, `DOCUMENT-DATA-SYNC-AUDIT.md`, `QUOTATION-DOCUMENT-CONSISTENCY-AUDIT-2026-10-02.md`, `INVERTER-MAX-PV-SPEC-REGISTER.md`, `FDG-SOLAR-UI-UX-REMASTER-REV-3.7.md`. Nothing in this branch overrides them; where this audit finds a gap it is recorded here and fixed additively.

## 1. System inventory

| Layer | File | Size | Role |
|---|---|---|---|
| Engine + UI | `index.html` | 9,291 lines, 196 named functions | Calculator, autosizer, Interactive BOM, quotation, hardware DB, history, cloud sync, pipeline, all document generators |
| Overlay | `resources/remaster-rev37.js/.css` | 1,312 / 1,046 | REV 3.7 visual remaster, sidebar, calculator flow presentation |
| Overlay | `resources/solar-design.js/.css` | 903 / 1,018 | System Design view (`#view-design`) — read-only over calculator DOM |
| Overlay | `resources/rooftop-designer.js/.css` | 2,168 / 209 | Rooftop designer (`#view-roof`), roof→quote panel sync, roof PDF page |
| Overlay | `resources/quote-studio.js/.css` | 271 / 147 | Quote cockpit — reads quotation DOM, never recomputes |
| Android | `android/` | MainActivity.java ~490 lines, Gradle-free `build.ps1` | WebView shell, asset interceptor, print/save bridge |
| Legacy vendor | `resources/adminlte*, bootstrap*, jquery*, alert.js, index.js/css, forced_browser.js, klcis.js(0 B), qr.js(0 B)` | — | Not loaded by `index.html` (Libo-WiFi captive-portal heritage). Classified *legacy/unused* in the duplication register; **not removed** |

## 2. Engine map (authoritative functions)

| Concern | Owner function (index.html line @ baseline) | Notes |
|---|---|---|
| Load-profile & autosizing | `calculateFlow` 3331, `runAutoSizerSilent` 3483, `applyAutoSizerSilent` 3772 | Recommendation layer |
| Installed system state | `getBOMSystemState` 2754 | Canonical per `QUOTATION-DOCUMENT-DATA-CONTRACT.md` |
| Production/savings | `getBOMSolarProjection` 2784 | `FDG_PEAK_SUN_HOURS 4.5 × FDG_SYSTEM_YIELD_FACTOR 0.81`, seasonal, consumption-capped |
| BOM line pricing | `calcBOM` 3855 | 7 lines; mount + electrical through `applyCeiling` 3184 |
| Labor | `calculateProgressiveSolarLabor` 3203 | Approved progressive schedule, ₱30,000 minimum |
| Grand total | `calcGrandTotal` 3931 | **Owns all rounding, discount, VAT** |
| Quote financial sync | `syncQuotationFinancialsFromBOM` 2858 | ROI cards |
| Snapshot/history | `captureQuoteSnapshot` 6523, `loadQuoteSnapshot` 6554, `saveQuote` 6602 | Every `input/select/textarea` with an id is captured |
| Documents | `generateDoc` 4352 (Client Proposal, main-window print), `openJobOrder` 4103, `openSLD` 4554, `generatePDFQuote` 6812, `generateMessengerCard` 7696, `generatePortfolio` 7901, `openTurnoverForm` 8291 | Popups via `window.open('')` + `document.write` |

## 3. Findings (each: implementation · root cause · dependencies · fix · regression risk · verification)

### F-01 — Final investment always ends in ",000" (fabricated precision loss) — **CONFIRMED**
- **Current:** `calcGrandTotal` (3938–3941): `anchor = ceil(raw/1000)*1000; final = anchor − 5000`. `applyCeiling` (3184) additionally pads mounting and electrical to `ceil1000(raw)+500` (or `raw+1500` when already a multiple of 1000).
- **Root cause:** rounding is embedded in the calculation, not an explicit, configurable, displayed rule. The client sees ₱580,000.00 although the components sum to a different centavo-exact figure.
- **Dependencies:** `sys-anchor`, `sys-discount-val`, `sys-grandtotal` text; `generatePDFQuote` re-derives `baseVatEx` from the anchor text with its own hard-coded `_discVal = 5000` (6887); Quote Studio reads `sys-anchor` and shows `rounding = anchor − raw`; history stores `amount` text and `amountRaw`.
- **Fix:** single pricing engine with explicit rule (`exact` default for new quotes, `legacy-rev361` reproduces the old behaviour exactly); integer-centavo arithmetic; rule + discount stored as form controls so snapshots carry them; quotes saved before this change reopen under `legacy-rev361` automatically.
- **Regression risk:** HIGH (commercial). Mitigated by rule selector, legacy rule, snapshot default, unit tests on both rules.
- **Verification:** unit tests (pricing), browser comparison of default quote under both rules, reopen of a pre-change snapshot.

### F-02 — Full Quote PDF: content hidden under footer and cut off — **CONFIRMED (reproduced)**
See [PDF defect register](FDG-SOLAR-PDF-DEFECT-REGISTER.md) PDF-01. Fixed sheet `.pg{height:297mm;overflow:hidden}` + absolute footer; page 2 content is 1,287 px in a 1,123 px frame.

### F-03 — Document totals printed without fixed decimals — **CONFIRMED**
- `generatePDFQuote` prints `grandTotal.toLocaleString()` (hero, payback, "How This Was Computed"). A centavo total such as 585,123.40 prints as "585,123.4". Harmless today only because F-01 forces whole thousands.
- **Fix:** one peso formatter with exactly two decimals for money in the quote document. **Verification:** rendered PDF text.

### F-04 — Discount amount duplicated as a literal — **CONFIRMED**
`calcGrandTotal` `disc=5000` (3940) and `generatePDFQuote` `_discVal = 5000` (6887). Two owners for one charge. **Fix:** one owner (pricing engine, `sys-discount-amt` control), PDF reads the engine result.

### F-05 — System Design view recomputes savings with different constants — **CONFIRMED divergence**
`solar-design.js readState()` uses `kWp × PSH × 30 × 0.8` uncapped by consumption, vs canonical `getBOMSolarProjection` (`× 0.81`, 365/12-day month, capped by consumption). The design view is the pre-BOM *design* stage, so its *capacity* input (calculator recommendation) is legitimate, but its yield constants must be the canonical ones. **Fix:** read `FDG_PEAK_SUN_HOURS`/`FDG_SYSTEM_YIELD_FACTOR` and the 365/12 month; cap useful energy by consumption. Engineering inputs unchanged.

### F-06 — Net-metering add-on contradicts the no-export design assumption — **CONFLICT (not a duplicate)**
`QUOTATION-DOCUMENT-DATA-CONTRACT.md §No-export` says FDG designs do not assume export. The ₱75,000 net-metering service can still be ticked silently. **Fix:** warning in the item registry when ticked; never auto-untick (owner decision).

### F-07 — Possible overlaps needing an owner decision — **UNRESOLVED (flagged, not changed)**
1. Blueprint sign & seal (₱25,000) and the VAT-in 10% Professional Fee are both professional-engineering charges.
2. Accessories "24/7 Mobile Monitoring Module" vs inverters that ship with Wi-Fi monitoring.
3. `ATS System` + `Islanding Relay` are priced unconditionally in BOS for every architecture (incl. off-grid / grid-tied).
4. Discount line "Engineering System Design (Waived)" discounts a service that is never charged as a line.
These are surfaced as registry *review* warnings. No charge is removed or altered.

### F-08 — Job Order lists BOS items that are not priced — **UNDER-COSTING RISK (not a duplicate)**
Grounding rod/clamp/#6 wire/connectors, MC4 pairs, terminal blocks, crimps, heat-shrink, glands appear in `openJobOrder` rows but not in `rawBOS`. Recorded for the owner; no pricing change.

### F-09 — Global function shadowing — **CONFIRMED duplicate (dead code)**
`callout()` is declared twice in `index.html` (4901, 5240); the second declaration wins by hoisting. Kept (documented); removal is safe but has no user value.

### F-10 — Client-side password gate is not a security control — **SECURITY NOTE**
The gate for Hardware DB / History / internal documents is a literal compared in browser JavaScript and the repository is public. Anyone can read it. This branch does **not** repeat, move or rotate the value. Recommendation: treat the gate as a UI convenience only; real protection requires server-side auth (out of scope; owner decision).

### F-11 — No application version source of truth — **CONFIRMED**
See [Version & update audit](FDG-SOLAR-VERSION-AND-UPDATE-AUDIT.md). Revision strings ("REV 3.4/3.5/3.6.1/3.7") are scattered through templates; overlays carry independent `vX.Y.Z`; Android derives `1.<commitCount>`.

### F-12 — No update path for the Android app other than reinstalling — **CONFIRMED**
Web content is baked into the APK. See version & update audit.

### F-13 — Roof feedback is one-way and silent — **GAP**
`FDGRoof.useInQuote()` writes the roof panel count into `qty-panels`; nothing tells the quotation whether the BOM is roof-validated, roof-limited, or was changed after the roof design. **Fix:** derived workflow state (preliminary → engineer-adjusted → rooftop-validated → quoted) with an explicit warning when the BOM exceeds the roof's fitted count.

### F-14 — Pre-existing items confirmed correct (regression baseline)
Inverter DB + `designPvKw`/`manufacturerMaxPvKw` separation; PV targets; battery sizing; progressive labor; consumption-capped savings; non-autosizing snapshot reopen; quote-ref continuity; no-export SLD wording. These are the regression baseline in the test report.

## 4. Storage inventory
`fdgSolarDB_v5` (hardware DB) · `fdgSolarDB_backup_*` (rolling backups) · `fdgQuoteHistory_v1` (legacy `fdgQuoteHistory` migrated) · `fdgSLDPhotos_v1` · `fdgCloudConfig_v1` · `fdgPipeline_v1` · `fdg.roofDesigner.v1` + `.photo.v1` · session `fdgUnlocked`, `fdg.roofDesigner.gkey`. No key collisions found.

## Resolution pointer (added 2026-12-14)
F-01, F-03, F-04 → [pricing standard](FDG-SOLAR-QUOTATION-PRICING-STANDARD.md) · F-02 → [PDF rendering standard](FDG-SOLAR-PDF-RENDERING-STANDARD.md) · F-05, F-13 → [unified workflow](FDG-SOLAR-UNIFIED-ENGINEERING-WORKFLOW.md) · F-06, F-07, F-08, F-09 → [duplication audit](FDG-SOLAR-DUPLICATION-AUDIT.md) · F-11 → [version management](FDG-SOLAR-VERSION-MANAGEMENT.md) · F-12 → [Android update architecture](FDG-SOLAR-ANDROID-AUTO-UPDATE-ARCHITECTURE.md). F-10 unchanged (security note stands).
