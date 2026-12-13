# FDG Solar Visayas — Duplication Register (Phase 0)

Classification: **CONFIRMED DUPLICATE** · **LEGITIMATE REPETITION** · **SHARED REFERENCE** · **LEGACY** · **UNUSED** · **UNRESOLVED CONFLICT**. Nothing listed here was deleted. Method: static scan of `index.html` + `resources/*.js` (scripted) and manual trace of every charge.

## A. Commercial charges (WS2)

| # | Item | Where charged | Also appears | Class | Action |
|---|---|---|---|---|---|
| C-01 | Discount ₱5,000 | `calcGrandTotal` `disc=5000` | `generatePDFQuote` `_discVal=5000` | CONFIRMED DUPLICATE (two owners of one value) | One owner: pricing engine + `sys-discount-amt` |
| C-02 | Rounding to ₱1,000 | `calcGrandTotal` anchor | Quote Studio "rounding" read-out; PDF re-derivation from anchor text | CONFIRMED DUPLICATE (re-derived) | Pricing engine publishes `rounding`; PDF consumes it |
| C-03 | Mount/BOS ceiling (+₱500…+₱1,500 each) | `applyCeiling` in `calcBOM` | Description text "Auto-calculated ceiling (Nearest 1k + 500)" | Hidden markup, not a duplicate | Explicit rule (`legacy-rev361` keeps it; `exact` shows component cost) |
| C-04 | Blueprint sign & seal ₱25,000 | `calcGrandTotal` (add-on) | PDF "Included/Excluded" row; Job Order cost line | SHARED REFERENCE (display only) | Registry links them; no change |
| C-05 | HOA/local permit ₱50,000 | add-on | PDF row | SHARED REFERENCE | — |
| C-06 | Net metering ₱75,000 | add-on | — | UNRESOLVED CONFLICT with no-export assumption | Warning, owner decision |
| C-07 | 10 % Professional Fee (VAT-in) vs sign & seal | `calcGrandTotal` VAT-in | — | UNRESOLVED (possible overlap) | Review warning |
| C-08 | Accessories "Monitoring Module" vs inverter Wi-Fi | BOM `acc` | — | UNRESOLVED (possible overlap) | Review warning when both present |
| C-09 | ATS + Islanding Relay | `rawBOS` unconditional | Job Order rows | UNRESOLVED (architecture fit) | Review note, no change |
| C-10 | DC Breaker price used for PV strings and battery | `rawBOS` | — | SHARED REFERENCE (same catalogue item, different quantity) | None |
| C-11 | Labor "Engineering, Execution & Testing" vs sign & seal | BOM labor | — | LEGITIMATE REPETITION (installation labor ≠ professional signing) — flagged for review only if a custom labor description mentions permits/blueprints | Keyword rule |
| C-12 | Raw BOM subtotal vs add-ons | `sys-subtotal` = 7 BOM lines only; add-ons added once in `calcGrandTotal` | — | No double counting found in code: add-ons are **not** inside `bomTotal` | Verified by unit test (sum identity) |

## B. Calculations

| # | Calculation | Locations | Class | Action |
|---|---|---|---|---|
| K-01 | Monthly solar production / savings | `getBOMSolarProjection` (canonical); `solar-design.js readState` (×30×0.8, uncapped); `calcROI` tool (×30, no derate) | CONFIRMED DUPLICATE (divergent constants) for design view; LEGACY standalone for `calcROI` | Design view uses canonical constants; `calcROI` documented, unchanged (separate tool with its own inputs) |
| K-02 | Panel count for capacity | `syncPanelsToCurrentInverter`, autosizer, `solar-design.js` (`ceil(cap/W)`), rooftop target | LEGITIMATE REPETITION (each stage's own question) | None |
| K-03 | Mount quantities (rails, clamps…) | `calcBOM` (price) and `openJobOrder` (rows) | SHARED REFERENCE (same formula, duplicated text) | Recorded; future: one `mountTakeoff()` helper |
| K-04 | `baseVatEx` | `calcGrandTotal`, `generatePDFQuote` | CONFIRMED DUPLICATE | Pricing engine result reused |

## C. Code

| # | Item | Locations | Class |
|---|---|---|---|
| D-01 | `callout()` | index.html 4901 and 5240 | CONFIRMED DUPLICATE — first is dead (hoisting) |
| D-02 | `byId/tx/iv/num/peso/esc/pct/build/render/init/openView/hourLabel` | IIFE-private in overlays | LEGITIMATE REPETITION (module scope, no global clash) |
| D-03 | `toast()` | index.html global; rooftop IIFE-private | LEGITIMATE REPETITION |
| D-04 | Static DOM ids | 244 ids in markup | **0 duplicates** |
| D-05 | Listeners | 7 `addEventListener` + 1 `window.onload` in index.html; overlays guard with `if(window.FDGx) return` | No double-binding found |
| D-06 | Revision strings | REV 3.4/3.5/3.6.1 in templates, `?v=` query strings, overlay `vX.Y.Z` | CONFIRMED DUPLICATE version sources → see version audit |

## D. Storage keys
All keys unique (see master audit §4). `fdgQuoteHistory` → `fdgQuoteHistory_v1` migration: LEGACY, retained for backward compatibility.

## E. Assets / files
`resources/adminlte*`, `bootstrap.bundle.min.js`, `jquery.min.js`, `alert.js`, `index.js/css`, `forced_browser.js`, `background.png`, payment logos, empty `klcis.js`/`qr.js`: not referenced by `index.html` → **UNUSED (legacy captive-portal assets)**. Not removed (Libo-WiFi repository heritage; removal needs owner confirmation).

## F. Addendum 2026-12-14 (additive)

| # | Calculation | Locations | Class | Action |
|---|---|---|---|---|
| K-05 | `bomTotal` | global in the quote engine; a second `let bomTotal` local to the Job Order builder | LEGITIMATE REPETITION (function-local, shadows the global only inside that builder) | None; see [duplication audit](FDG-SOLAR-DUPLICATION-AUDIT.md) for the resolution status of every item |
