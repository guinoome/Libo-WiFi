# FDG Solar Visayas — Duplication Audit, resolution status (WS6)

Register of findings: [FDG-SOLAR-DUPLICATION-REGISTER.md](FDG-SOLAR-DUPLICATION-REGISTER.md) (Phase 0, unchanged except the additive K-05 row). This document records what was done with each item. **Nothing was deleted.**

| # | Finding | Resolution | Status |
|---|---|---|---|
| C-01 | Discount literal in two places | one owner `#sys-discount-amt` → `FDGPricing` | **RESOLVED** |
| C-02 | Rounding re-derived in UI/PDF | engine publishes `roundingC`; PDF reads `FDGQuoteCalc` | **RESOLVED** |
| C-03 | Hidden ceiling markup on mount/BOS | explicit rule; `exact` shows component cost, `legacy-rev361` keeps markup | **RESOLVED** (owner chooses rule) |
| C-04/05 | Sign & seal / permit shown in several documents | shared reference, registry links them | NO CHANGE NEEDED |
| C-06 | Net metering vs no-export | warning R3 | **OWNER DECISION** |
| C-07 | Professional fee vs sign & seal | warning R4 | **OWNER DECISION** |
| C-08 | Monitoring accessory vs inverter Wi-Fi | warning R5 | **OWNER DECISION** |
| C-09 | ATS + islanding relay always priced | noted | **OWNER DECISION** |
| C-12 | Add-ons vs BOM subtotal | verified no double count (sum-identity test) | PASS |
| K-01 | Design view production constants | canonical constants, savings capped | **RESOLVED** |
| K-03 | Mount take-off formula in BOM and Job Order | recorded; a shared `mountTakeoff()` is future work | OPEN (low risk, no price impact) |
| K-04 | `baseVatEx` computed twice | engine result reused, legacy fallback kept | **RESOLVED** |
| K-05 | Job Order declares its own local `bomTotal` (~index.html 4223) | local variable inside `openJobOrder`, shadows the global only in that function; does not affect the quote | LEGITIMATE (documented) |
| D-01 | `callout()` declared twice | first declaration is dead (hoisting); left in place — removal is a code-cleanup PR | OPEN (no behaviour impact) |
| D-06 | Several version strings | `release.json` is the single source; `?v=` query strings remain cache-busters only | **RESOLVED** |
| F-08 | Job Order lists BOS items that are not priced | not a duplicate — under-costing risk | **OWNER DECISION** |
| E | Unused captive-portal assets | not removed (needs owner confirmation) | OPEN |

Method and re-run: static scan (ids, global functions, listeners) + the registry rules on every quote. Re-run after any pricing change with `node --test tests/pricing.test.mjs` and `scratchpad/pdfharness/regress.mjs`.

## Addendum 2026-12-14 — add-on service controls (owner report)

| # | Finding | Resolution | Status |
|---|---|---|---|
| C-13 | Add-on services (blueprint sign & seal, HOA/permit, net metering) could be switched on in **two places** on the Quotation page: the Quote Studio "Add-on services" card and the older checkbox rows in System Configuration. Charged once (one checkbox per service underneath), but two controls for one charge. | Quote Studio card is the **only** on/off control; the older checkbox rows are hidden (kept in the DOM for the engine, snapshots and documents); the fee fields stay editable and say "include it in Add-on services". | **RESOLVED** |
