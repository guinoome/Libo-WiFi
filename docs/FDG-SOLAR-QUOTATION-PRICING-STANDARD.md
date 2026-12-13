# FDG Solar Visayas — Quotation Pricing Standard (WS2)

Status: **PASS** (18 unit tests, 5 browser regression scenarios, history reopen) · Owner: `resources/fdg-core.js` `FDGPricing`

## 1. One owner per number

| Number | Owner | Consumers |
|---|---|---|
| BOM line totals | `calcBOM` (centavo sum) | registry, PDF |
| Mount / electrical component cost | `applyCeiling` → `FDGPricing.componentCost(raw, rule)` | BOM |
| Rounding, discount, VAT, professional fee, final | `FDGPricing.compute()` | `calcGrandTotal`, `window.FDGQuoteCalc`, Full Quote PDF, Quote Studio, integrity panel |
| Discount amount | `#sys-discount-amt` (default 5,000) | engine only — the two literals (C-01) are gone |

## 2. Arithmetic

- All money is **integer centavos**. Line = `round(qty × unitPrice × 100)`. Sums are integer sums.
- VAT 12 % and professional fee 10 % are computed half-up on centavos (`divHalfUp`).
- Display: `fdgPesoFmt` → always 2 decimals (`₱389,178.01`), negative as `-₱…`. Quote Studio shows centavos whenever they are non-zero.
- No hidden rounding: the result object exposes `roundingC` and the integrity panel shows it as its own row.

## 3. Rules (explicit, selectable, stored with the quote)

| Rule | Component cost | Anchor | Use |
|---|---|---|---|
| `exact` (**default for new quotes**) | itemised take-off, no markup | none — final = sum of charges | directive WS2: exact centavo amounts |
| `legacy-rev361` | ceil to ₱1,000 + ₱500…₱1,500 (REV 3.6.1, byte-identical port) | ceil to ₱1,000, then −discount | reproduces every quote saved before this change |

Formula (both rules): `raw = BOM + extras` → `anchor = rule(raw)` → `base = anchor − discount` → VAT-ex: `final = base`; VAT-in: `final = base + VAT(base) + profFee(base)`.

Example (exact): ₱389,178.01 stays ₱389,178.01 — no rounding to ₱389,000/₱390,000.

## 4. Add-on services (one owner each, never inside `bomTotal`)

| Service | Default | Notes |
|---|---|---|
| 5 copies of blueprint with sign & seal | ₱25,000 | warning R4 if professional fee also applies |
| HOA / local permit processing | ₱50,000 | |
| Net-metering application & processing | ₱75,000 | warning R3: FDG designs assume no export |
| Mobilization, logistics | manual | |

## 5. Duplicate / overlap detection (`FDGRegistry.detect`) — warns, never deletes

R1 same description twice · R2 a service also appearing as a BOM line (keyword match) · R3 net metering vs no-export · R4 professional fee + sign & seal · R5 monitoring accessory with a hybrid inverter · R6 a priced line with qty but no price (empty "Custom Option" placeholders are ignored). Items are never mutated (tested).

## 6. Change control

Changing a price constant or rule = edit `FDGPricing` + add a unit test + regression run (`regress.mjs`) + bump `release.json`. Old quotes keep their rule.
