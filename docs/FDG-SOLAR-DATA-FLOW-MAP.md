# FDG Solar Visayas — Data Flow Map (Phase 0)

Baseline `aad534a`. Arrows are real code paths (function or DOM id), not intentions.

## 1. Forward flow (as built)

```text
Engineering Calculator  (#view-calc)
  inputs: flowBill / flowRate / amps / kWh basis, phase, architecture, battery hours
  calculateFlow() ── runAutoSizerSilent() ── applyAutoSizerSilent()
        │  globals: recPanels, recSysKw, invQty, invSize, batQty, batSizeAh, clientMonthlyKwh
        ▼
System Design view  (#view-design, solar-design.js — read-only over calculator DOM)
        │  reads flowCapacity, pvPanelWatt, flowInverterSize, flowBattQty …   (no writes)
        ▼
Rooftop Designer  (#view-roof, rooftop-designer.js)
        │  reads engine(): out-panels target, qty-panels, tariff
        │  FDGRoof.useInQuote()  ──writes──▶  qty-panels  (+ input event → calcBOM)
        ▼
Interactive BOM  (#view-quote table)              ◀── syncToQuotation() from calculator
  sel-/desc-/qty-/price-{panels,inverter,battery,acc}   (user-editable)
  price-{mount,electrical} ← calcBOM() via applyCeiling()
  price-labor            ← calculateProgressiveSolarLabor(getBOMSystemState().pvKwp)
        │  calcBOM() → bomTotal (global) → sys-subtotal
        ▼
Quotation  calcGrandTotal()
  + sys-mob + sys-delivery + [add-blueprint]sys-blueprint + [add-permit-service]sys-permit-service
  + [add-net-metering]sys-net-metering  = rawGrandTotal (global)
  → anchor = ceil1000(raw) → final = anchor − 5000 → VAT-in? +12% +10%
  → sys-anchor, sys-discount-val, sys-grandtotal, p-sys-grandtotal
  → syncQuotationFinancialsFromBOM() → p-roi-* cards
        ▼
Documents (each re-reads the DOM at click time)
  generateDoc('client')  Client Proposal  (main window @media print)
  generatePDFQuote()     Full Quote       (popup; re-derives baseVatEx from sys-anchor text, own 5000)
  openTurnoverForm()     Turnover & Warranty
  openSLD()/readSLDConfig()  Single-Line Diagram
  openJobOrder()         Internal Job Order
  generateMessengerCard() / generatePortfolio()
        ▼
Quote History  saveQuote() → captureQuoteSnapshot() → fdgQuoteHistory_v1
  reopen: loadQuoteSnapshot() → restore every control → calcBOM/calcGrandTotal (no autosizer)
```

## 2. Feedback paths

| From | To | Mechanism | Gap |
|---|---|---|---|
| Rooftop | BOM panel qty | `useInQuote()` writes `qty-panels` | No state recorded; BOM can later exceed roof fit silently (F-13) |
| BOM | Calculator | none | Correct — no circular loop |
| Calculator "Sync to quotation" | BOM | `syncToQuotation()` | Overwrites roof-limited qty without warning (toast in roof view mentions it) |

## 3. Ownership (who may write)

| Field group | Owner | Writers allowed |
|---|---|---|
| Load profile, recommendation | Engineering calculator | calculator only |
| Roof geometry, fitted panels | Rooftop designer | roof only |
| Installed configuration (qty, models, prices) | Interactive BOM | user, `syncToQuotation`, `useInQuote` |
| Mount / electrical / labor price | `calcBOM` | engine only (readonly inputs) |
| Rounding, discount, VAT, final | `calcGrandTotal` | engine only |
| Documents | generators | read-only consumers |
| History snapshot | `saveQuote` | immutable after save except status/edit dialog |

## 4. Target flow (this branch)

```text
Calculator ─▶ Design ─▶ Rooftop ─▶ Validated configuration ─▶ Interactive BOM ─▶ Quotation ─▶ Documents
                           └── roof may LOWER achievable panels: recorded as roof-limited, shown in quote,
                               never auto-applied (user presses "Use in quote" or edits qty)
```

- `FDGCore.project()` is a **derived read-model** over the owners above (no second source of truth). It carries `projectId`, `projectReference`, module blocks, workflow state, `applicationVersion`, `dataSchemaVersion`, timestamps, and is embedded in each saved snapshot as `snapshot.project`.
- `FDGPricing` becomes the single owner of rounding/discount/VAT arithmetic; `calcGrandTotal` and `generatePDFQuote` both consume its result.
