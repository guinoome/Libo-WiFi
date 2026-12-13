# FDG Solar Visayas — Canonical Data Contract (`FDGSolarProject`, schema 1)

Status: **PASS** (shape verified in saved snapshots) · Owner: `resources/fdg-core.js` `FDGCore.project()` · `dataSchemaVersion: 1`

Extends — does not replace — [QUOTATION-DOCUMENT-DATA-CONTRACT.md](QUOTATION-DOCUMENT-DATA-CONTRACT.md). The engineering engines remain the owners of their numbers; this contract is a **derived read-model**, rebuilt on demand, never edited directly.

## 1. Top level

| Field | Type | Source |
|---|---|---|
| `projectId` | string | quote reference if saved, else a draft id |
| `projectReference` | string | `currentQuoteRef` |
| `projectName` | string | client name / site |
| `clientInformation` | object | quote form (`cli-*`) |
| `siteInformation` | object | address, roof site from `FDGRoof.summary()` |
| `engineeringCalculator` | module | `recPanels`, `batteryQty`, battery Ah, inverter basis |
| `solarSystemDesign` | module | design view values (canonical constants) |
| `rooftopDesign` | module | roof summary (panels that fit, has design) |
| `validatedConfiguration` | module | workflow state, roofLimited, panelQty, pvKwp, invTotalKw |
| `interactiveBOM` | module | 7 BOM lines (qty, unit price, line total in centavos) |
| `quotation` | module | registry items + warnings |
| `pricing` | object | `FDGPricing.compute()` result (centavos, rule, note) |
| `documentReferences` | object | which documents can be generated from this state |
| `workflowState` | enum | `preliminary · engineer-adjusted · rooftop-validated · quoted` (`installed` reserved) |
| `applicationVersion` | object | `FDGRelease.info()` (release.json) |
| `dataSchemaVersion` | int | `1` |
| `createdAt`, `updatedAt` | ISO | — |

Each **module** block: `{ owner, revision, contentHash, status, syncStatus, data }`. `contentHash` lets a document or a later sync detect that a stage changed after another stage consumed it.

## 2. Registry item (one per charge — WS2)

`itemId, itemCode, description, category, sourceModule, pricingType, qty, unit, unitPrice, lineTotal, inclusionStatus, isOptional, isTaxable, isAlreadyIncluded, linkedBOMItemId, linkedServiceId` — exactly the directive's field list. `pricingType`: `catalogue · computed-takeoff · progressive-schedule · manual · manual-placeholder · fixed-service · rule`. Adjustments (rounding, discount, VAT, professional fee) are registry rows with `sourceModule: pricing-engine`.

## 3. Persistence

- Saved quotes (`localStorage fdgQuoteHistory_v1`) now also store `snapshot.project` and `snapshot.pricing`. Every `id`'d input is still captured as before, so `#pricing-rule` and `#sys-discount-amt` travel with the quote automatically.
- **Backward compatibility:** a snapshot without `pricing-rule` is a pre-change quote; it reopens under `legacy-rev361` with discount 5,000 and reproduces its saved amount (tested: ₱788,120.00 → ₱788,120.00).
- No storage key was renamed or removed.

## 4. Rules

1. Engines own numbers; the contract only reads them.
2. Money in the contract is integer centavos (`*C` fields) or display strings from `fdgPesoFmt` (2 decimals).
3. A schema change bumps `dataSchemaVersion` in `release.json` and adds a migration in `loadQuoteSnapshot`; the Android updater refuses nothing on schema (the web app migrates its own data).
