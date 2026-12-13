# FDG Solar Visayas — REV 3.9.0 Workflow Sync Addendum

Release 3.9.0 · build 20261214-004 · 2026-12-14 · branch `dev/unified-platform`
Addendum to the REV 3.8.0 release handover and test report. Those documents are not changed.

## 1. Requests and what was built

| # | Request | What changed | Files |
|---|---|---|---|
| 1 | Recommended Configuration is the starting point; System Design follows it as a workflow | System Design reads the real engine globals and BOM fields. The old code read element IDs that do not exist and always showed fallback numbers. A new strip shows Recommended → Rooftop layout → Quotation BOM, flags mismatches and links to each step. | `resources/solar-design.js`, `solar-design.css` |
| 2 | Grid backup not shown in hybrid | Root cause: the regex `/off.?grid/` matched "Hybrid On/Off-Grid", so the grid node was hidden for hybrid. Architecture now comes from `auto-sys-type`. In hybrid, the grid is drawn as backup (grid → inverter, ATS tag). Calculator Energy Flow: the battery state of charge is now tracked; scenarios are Typical day, Cloudy spell (2nd cloudy day, 35 % solar) and Brownout. | `solar-design.js`, `remaster-rev37.js/.css` |
| 3 | Better roof imagery (Satellite and Google) | Esri tiles get an optional sharpen + contrast + saturation pass, cached per tile, for display only; roof detection still reads raw pixels. | `rooftop-designer.js` |
| 4 | Google view needs an API key | Replaced the Static Maps key flow with Google's standard keyless map embed (`maps.google.com/maps?…&t=k&output=embed`). It sits under a transparent design canvas, is CSS-transformed between reloads and reloads at the nearest whole zoom (≤ 20). The key field and session key storage are removed. | `rooftop-designer.js/.css` |
| 5 | Layout panels sync with quotation | A "Keep quotation in sync with this layout" option, on by default, writes a valid layout's panel count to `qty-panels` while the designer is open. The manual "Use N panels" button remains. The designer's sized target is now the engine's `recPanels` for the BOM module. | `rooftop-designer.js` |
| 6 | Default 600 W, real size | `FDG_DEFAULT_PANEL_W = 600`. Sizing, Recommended Configuration and BOM pick the 600 W catalogue module (₱6,300, already in the hardware DB). Roof footprint preset for 595–635 W: 2382 × 1134 mm. | `index.html`, `rooftop-designer.js` |
| 7 | Wi-Fi monitoring dongle default | `applyDefaultAccessory()` fills an empty accessory line with the Wi-Fi monitoring dongle (qty = inverter count). A user's own pick, and accessories in reopened saved quotes, are kept. | `index.html` |
| 8 | Fill SLD photo library with images | `resources/fdg-sld-library.js`: 8 original SVG illustrations (PV array, inverter, battery, distribution panel, panel interior, meter, ATS, conduit). Each is marked "REFERENCE ILLUSTRATION · replace with site photo" and badged in the library. They fill empty slots only, are never saved to storage, and can be switched off. | `index.html`, `resources/fdg-sld-library.js` |

## 2. 600 W module data used

| Item | Value | Source |
|---|---|---|
| 72-cell 210R, 600 W class | 2382 × 1134 × 30 mm; Voc 52.22 V; Isc 13.60 A | LONGi Hi-MO 7 LR7-72HGD-600M (distributor listing) |
| 78-cell 600 W (alternative) | 2465 × 1134 × 35 mm, 34.6 kg | Jinko JKM590-610N-78HL4-BDV datasheet |

- DC PV breaker sizing basis moved from 14 A to 14.5 A (Isc 13.60 A plus margin). The breaker result is unchanged at 20 A.
- Engineering staff should confirm the exact module datasheet per project. The roof preset is a plan footprint, not a structural or electrical verification.

## 3. Verification evidence (2026-12-14)

| Check | Result |
|---|---|
| `tests/pricing.test.mjs` | 22 / 22 pass |
| Syntax check of every edited JS file | OK |
| Saved-quote history (`history.mjs`, baseline `aad534a` → 3.9.0) | All checks pass. Baseline quote reopens at ₱788,120.00 with the legacy rule and its reference. A new quote stores the computed rule and the project model. ¹ |
| Regression (`regress.mjs`) | Expected differences only, all fully explained by the 600 W default and the dongle (see §4). No other engineering change. |
| PDF harness (`run.mjs`) | All documents: 0 clipped, 0 overlaps. The SLD is now 5 PDF pages (was 3) because the photo page prints the illustrations. |
| Browser (desktop 1400 × 900) | System Design workflow strip and hybrid grid backup shown. Energy Flow: Cloudy spell shows grid backup. Brownout shows grid offline with the X marker. Google keyless imagery loads and covers the map. Layout sync 17 → 161 → 17 updates `qty-panels` and the grand total. The roof mirror in System Design shows the panels. The SLD library shows 8 badged illustrations. |

¹ `history.mjs` assumes the next quote reference is free. Because references come from the saved-quote count, the injected history made the new reference collide, and the app refused it with "already saved". The run passes with a unique reference. This is a pre-existing reference-numbering weakness, not a 3.9.0 change, and is listed in §5.

## 4. Expected quotation changes for new quotes

| Scenario | 3.8 baseline subtotal | 3.9.0 subtotal | Explained by |
|---|---|---|---|
| ₱15,000 bill | ₱921,000 (30 × 550 W) | ₱929,800 (27 × 600 W) | panels +₱11,100, dongle +₱1,500, mounting −₱2,000, labour −₱1,800 |
| 23 panels manual | ₱621,800 | ₱653,200 | 600 W panels +₱23,000, dongle +₱1,500, labour +₱6,900 (labour scales with kWp) |
| 1 kW inverter, 2 panels | ₱357,600 | ₱361,100 | panels +₱2,000, dongle +₱1,500 |

Saved quotes are not affected.

## 5. Limitations and open items

- **Google imagery:** street labels and POIs can't be switched off in the keyless embed. It needs internet; when offline a toast points to Esri or a drone photo. Google and Esri photos can differ by a few metres, so trace on the source you design with. Exports and detection use Esri.
- **Energy Flow scenarios** are presentation only. Sizing is unchanged. The battery capacity is the larger of the delivered kWh and 80 % of gross.
- **Quote reference collision** (pre-existing): references are count-based, so deleting a quote or importing history can make a new reference equal an existing one, and the save is then refused. Needs a separate fix.
- **Mobile layout:** the workflow strip and System Design were checked in browser mobile emulation (375 × 812): it stacks vertically with no horizontal overflow. It has not been checked on a physical phone or tablet.
- **Not yet verified:** an over-the-air update to 3.9.0 on a physical Android device (rule 10).
