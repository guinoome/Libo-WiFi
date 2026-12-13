# FDG Solar Visayas — Unified Engineering Workflow (WS1)

Status: **PARTIAL** — read-model, state machine, roof feedback and warnings implemented and tested in a browser; the `installed` state is not yet wired (needs a turnover sign-off event). Branch `dev/unified-platform`.

## 1. Flow

```
Calculator ─▶ System Design ─▶ Rooftop Designer ─▶ Interactive BOM ─▶ Quotation ─▶ Documents
 (recPanels,     (inverter /     (panels that       (qty, catalogue,   (pricing rule,  (Full Quote, Proposal,
  battery sizing) yield view)     physically fit)    labour, BOS)       registry, save) Job Order, SLD, Turnover)
```

Nothing was rebuilt. Each stage keeps its existing engine; `resources/fdg-core.js` **reads** them and derives one project view (`FDGCore.project()`), so there is no second source of truth.

| Stage | Owner (unchanged) | What the workflow reads |
|---|---|---|
| Calculator | `index.html` engineering calculators | `recPanels`, `batQty`, `batSizeAh`, `recSysKw` |
| System Design | `resources/solar-design.js` | reads the same globals; production now uses the canonical yield factor and 365/12 days, savings capped by consumption (was ×30×0.8, uncapped — K-01) |
| Rooftop | `resources/rooftop-designer.js` (`FDGRoof.summary()`) | panels that fit, site, "Use in quote" |
| Interactive BOM | `calcBOM`, `getBOMSystemState()` | panel qty/W, kWp, inverter total |
| Quotation | `calcGrandTotal` → `FDGPricing` (see pricing standard) | registry, pricing result, saved reference |

## 2. Project states

| State | Condition (evaluated in order; later wins) |
|---|---|
| `preliminary` | default — calculator result only |
| `engineer-adjusted` | BOM panel qty ≠ calculator recommendation (engineer changed it) |
| `rooftop-validated` | a roof layout exists **and** the BOM panel qty ≤ panels that fit on the roof |
| `quoted` | the current quote reference is in quote history **and** its saved amount equals the current total |
| `installed` | **NOT IMPLEMENTED** — reserved; to be set by a turnover/commissioning sign-off |

The state strip at the top of the Quotation view shows each stage (done / active / warn / pending) and the state.

## 3. Roof feedback to the quote (directive: "the roof may reduce the panel count")

- BOM qty > roof panels → `roofLimited = true`, stage shows **warn**, and the warning *"The BOM has N panels but the roof layout fits only M…"* appears in the strip and the Commercial integrity panel.
- The quantity is **not** changed automatically. The engineer applies the roof count with the existing Rooftop Designer "Use in quote" button or edits the quantity. (Silent changes to a priced quantity are not allowed — §14 rule 2/5.)
- A reopened quote that is then edited shows *"<ref> changed since save (₱saved)"* and leaves the `quoted` state until saved again.

## 4. Evidence

`scratchpad/pdfharness/history.mjs` (browser, CDP): roof-limited warning PASS; within-roof → roof stage done PASS; edited reopened quote → not `quoted`, flagged PASS; reopen → `quoted` PASS. See the [test report](FDG-SOLAR-TEST-AND-ACCEPTANCE-REPORT.md).
