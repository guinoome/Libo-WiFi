# FDG Solar — Electrical Plan Set (A3) — Work Package 1 Addendum

Status: **implemented in the working tree, NOT committed, NOT released.** Additive. It does not replace
any existing document, calculation or output. Version label (`release.json`, REV label, APK) is unchanged
until this is accepted for release.

## What it is

A new **📐 Plan Set (A3)** button (next to ⚡ Single-Line Diagram on the Quotation Generator) opens a printable
A3-landscape drawing set built from the live quotation. This first package contains one sheet:

| Sheet | Content |
|---|---|
| **E-3** | Single-line diagram (PV arrays with per-input DC breaker and DC SPD, inverter, battery branch with main and per-string DC breakers, AC breaker and SPD, ATS with utility reserve (hybrid) or anti-islanding relay (grid-tie), main distribution panel, earth bar and ground rod), an equipment and protection schedule, and general notes. |

Every sheet carries a title block (company, project/client, system summary, sheet title, sheet number, date,
revision, drawing reference, drawn-by) and a red status stamp:

> **FOR ELECTRICAL ENGINEER REVIEW — NOT AN APPROVED DESIGN**

plus a blank "Electrical Engineer Review" block (name, license no., signature and seal, date). FDG does not
sign or seal; the reviewing licensed electrical engineer does.

## Files

- `resources/fdg-elec.js` — **shared electrical design basis** (`window.FDGElec`). One place for the protection
  ratings. `readSLDConfig()` (SLD page and plan set) and both BOM generators (`generateDoc`, `openJobOrder`) now use
  it for the PV Isc basis; `readSLDConfig()` uses it for all ratings.
- `resources/fdg-plan-set.js` — sheet registry, A3 frame, title block, sheet E-3 (`window.FDGPlanSet`).
- `index.html` — two script tags, the button, `readSLDConfig()` calling `FDGElec.design()`.

## Basis (unchanged from the BOM)

- AC current per inverter `I = kW·1000 / (V · √3 if 3-phase · 0.9)`; breaker = 125 % rounded up to the next
  standard size.
- PV string breaker on module Isc 14.5 A × 1.25 → 20 A (600 W class module).
- Battery DC current `I = inverter kW·1000 / battery bus V`; main and per-string breakers at 125 %.
- Utility-side breaker / ATS rating = AC current × 1.25 × 1.1, rounded up.
- Number of PV inputs (DC breaker + SPD each) = 1 per 4 kW of inverter, or the manual MPPT override.

### One behaviour change to know about

`readSLDConfig()` previously sized the **main battery DC breaker** with an extra `/ 0.976` factor that the BOM did
not use. The SLD now uses the BOM's rule, so the drawing, the BOM and the job order can no longer disagree. For
the default 10 kW / 48 V hybrid both give 300 A; in a few edge cases the SLD value can now be one standard size
lower than before (it now equals what is quoted).

## Deliberately NOT in this package

- **Cable sizes, voltage drop, short-circuit rating, coordination** — not calculated, not invented. The sheet says
  so; the electrical engineer determines them under the Philippine Electrical Code.
- Sheets **E-1** (notes/specifications/calculations), **E-2** (PV wiring diagram), **S-1…S-3** (mounting) — next
  packages. They plug into the `SHEETS` registry without changing the frame or title block.
- Any "approved", "signed" or "sealed" wording.

## Verification done (2026-12-14)

| Check | Result |
|---|---|
| `FDGElec.design()` vs the BOM formulas re-stated independently, 20 736 input combinations (1/3-phase, 220–400 V, 24–96 V DC, 3–30 kW, 1–3 inverters, 0–6 batteries, 8–60 panels) | 0 mismatches |
| Plan set builds for: hybrid, grid-tie no battery, off-grid, 3-phase 2 inverters, 1 array, 6 arrays, 8 arrays, 8 batteries, 0 panels, very long names | all build, no out-of-range or invalid drawing coordinates |
| Headless Chrome print to PDF (hybrid, grid-tie, 8 arrays) | exactly 1 page each, 420 × 297 mm |
| `tests/pricing.test.mjs` | 22 / 22 pass |
| `android/tests/run-update-tests.mjs` | 31 passed, 0 failed |
| PDF harness (quote, job order, SLD, turnover, portfolio) | no clipping, no overlaps; SLD still 5 PDF pages |
| Visual review in browser | stray-line and label-overlap defects found and fixed (3-argument `ln()` calls; SPD labels over ratings) |

## Not verified

- Output reviewed by a licensed electrical engineer — **required before any use beyond internal review**.
- Printing from a real phone/tablet or the Android WebView (A3 print is a desktop workflow).
- Whether the Android build bundles the new `resources/` files (build not re-run; the APK in `android/dist` is
  REV 3.9.0 and does not contain this work).
- Sheet legibility when printed on A3 paper (checked on screen and as PDF only).

---

## Work package 2 — professional six-sheet plan set (v1.0.0, 2026-12-14)

Added on top of work package 1; nothing above is changed. The single E-3 sheet has become a six-sheet A3 set
built from the same sources (quotation/BOM through `readSLDConfig()` + `FDGElec`, the Rooftop Designer layout,
and a new set of design inputs). Every sheet keeps the red stamp **FOR ELECTRICAL ENGINEER REVIEW — NOT AN APPROVED
DESIGN** and a blank engineer review block (name, PRC licence/PTR, signature and seal, date).

| Sheet | Content |
|---|---|
| E-0 | Cover: project data, applicable codes (PEC articles cited at article level, edition to be confirmed), sheet index with drawing numbers, design-check summary, "important" note |
| E-1 | General notes (general, PV/DC, storage, AC/interconnection, grounding, conductors, testing/handover), symbols legend, abbreviations |
| E-2 | PV string wiring diagram per PV input (JB-1 with CB-PV and SPD-DC), module data, inverter DC data, site temperatures, string calculation table with formulas |
| E-3 | Single-line diagram redrawn: hybrid inverter with LINE / LOAD / GEN ports, CB-LINE, CB-LOAD, CB-GEN, ATS-1 (N = inverter, R = utility), CB-MAIN or CB-PAR, MDP, utility meter, CB-GRID (by others), battery busbar and per-string breakers, earth bar and electrode; grid-tie and off-grid topologies drawn separately; conductor tags W1–W5, G1 |
| E-4 | Protective device schedule (tag, rating, poles, voltage, qty, basis — quantities equal the BOM), conductor and voltage-drop schedule, major equipment schedule, full design-check list |
| S-1 | Array layout from the Rooftop Designer (scaled 1:n with scale bar and north arrow), proposed stringing by colour, roof-face table, mounting quantities: quoted vs layout estimate |

Frame: zoned border (1–8 / A–F), title strip with project, client, location, sheet title, sheet n of N, scale,
revision, drawing number `FDG-<quote ref>-<sheet>`, designed/drawn/checked/date, revision table.

### Calculations added (`resources/fdg-elec.js` 1.1.0)

- `stringCheck(n, module, inverter, site)` — Voc at Tmin, Vmp at Tcell max and at Tmin, 1.25·Isc and
  1.5625·Isc; checks against inverter max DC V, MPPT range and max Isc. Missing inverter data → INPUT REQUIRED,
  never an assumed pass.
- `vdrop({I, L, V, A, sys, limitPct})` — resistive voltage drop, copper at 75 °C, k = 2 (DC/1Ø) or √3 (3Ø); also
  the smallest standard size meeting the drop limit. **This is not an ampacity selection**; conductor sizes not
  quoted in the BOM stay "TBS" for the electrical engineer.
- `qty` (BOM quantities) and `mounting(panels)` re-state the BOM rules so schedules equal the quotation.

### Design inputs (stored on the device, `localStorage fdg.planset.inputs.v1`)

Editable in the plan-set window ("⚙ Design inputs" → Apply and redraw). Defaults: 600 W-class reference module
values (Voc 52.22 V, Isc 13.60 A, βVoc −0.23 %/°C from published datasheets; Vmp 44.12 V marked unconfirmed;
γVmp taken as the Pmax coefficient −0.28 %/°C), inverter DC data **blank**, Tmin 15 °C and Tcell 70 °C marked
assumed, run lengths 25/3/10/15/3 m marked assumed, voltage-drop limits 3 %/3 %, PV conductor 6 mm² (BOM). Each
default that is not confirmed produces a REVIEW or INPUT REQUIRED check.

### Findings the checks raise on today's BOM rules (for the owner to decide — not changed here)

- **End clamps are quoted as a fixed 4.** Any layout with more than one continuous panel run needs 4 per run
  (example: 3 runs → 12). S-1/E-4 flag this as REVIEW.
- **ATS and anti-islanding relay are quoted on every system type**, including grid-tie (ATS unused) and off-grid
  (relay unused). Flagged as REVIEW.
- **4 AC breakers per inverter are quoted**; grid-tie uses 1 and off-grid 2. Flagged as spare.
- **CB-GRID and the MDP are not in the BOM.** Shown as existing / by others.

### Verification (2026-12-14, test data only)

| Check | Result |
|---|---|
| Parity — `design()` vs BOM formulas, 20 736 combinations | 0 mismatches |
| Parity — BOM quantities (`qty`), 225 combinations incl. MPPT override | 0 mismatches |
| Parity — mounting rule, 6 panel counts | 0 mismatches |
| `stringCheck` vs hand calculation (10 × 600 W, 15/70 °C) | exact; 11 modules on a 500 V inverter flags REVIEW; no inverter data → all INPUT REQUIRED |
| `vdrop` vs hand calculation (DC and 3-phase) | exact |
| Headless Chrome PDF: hybrid, hybrid + roof layout, grid-tie, off-grid, 3-phase 2 inverters 8 batteries, 8 arrays + very long client name, 0 panels | each exactly 6 pages, 420 × 297 mm, no invalid or out-of-sheet coordinates |
| Text crossing the title-block line or border, all sheets | none (only the zone markers in the outer margin) |
| Design inputs drawer: enter inverter data + conductor size → Apply | saved, set redrawn, string checks PASS, counts updated |
| `tests/pricing.test.mjs` | 22 / 22 pass |
| `android/tests/run-update-tests.mjs` | 31 passed, 0 failed |
| PDF harness: quote 6, job order 3, SLD 5, turnover 7, portfolio 3 pages | unchanged, no clipping, no overlaps |
| Visual review of all six sheets in the browser | label overlaps on E-3 and S-1 found and fixed |

### Not verified

- Review by a licensed electrical engineer — required before any use beyond internal review.
- Printed legibility on real A3 paper; printing from phone/tablet/Android WebView.
- Whether the Android build bundles the new files (APK not rebuilt).
- S-1 with real Rooftop Designer drawings beyond the synthetic two-face test layout.
- Module Vmp/Imp and Vmp temperature coefficient for the exact module supplied; all inverter DC data.

---

## Release 3.10.0 (build 20261215-001, 2026-12-15)

The plan set (work packages 1 and 2) ships as **REV 3.10.0**. `release.json` is the version source; the
`REV 3.9.0` fallbacks in `index.html` and `resources/fdg-release.js` were updated to match, and the
`fdg-release.js` cache key was bumped to `?v=1.0.2`. `minimumSupportedVersion` stays `3.8.0`. Version
comparison in the Android update engine is numeric per part (`compareSemver`), so 3.10.0 sorts after 3.9.0;
build numbers compare as `YYYYMMDD-NNN` (20261215-001 > 20261214-004).

The APK is rebuilt from the release commit (`android/build.ps1`). The over-the-air manifest
(`updates/stable/*`, handover §5 steps 3–5) is **not** generated or published in this release: installed
phones get 3.10.0 by installing the new APK, not over the air. Over-the-air updating is still not verified on
a physical device.

**Update, 2026-12-15 — over-the-air update published.** The note above is superseded: the signed manifest for
3.10.0 was generated with `tools/release/make-update.mjs --commit e004bcf`, checked with `--verify`, committed
(`227cb02`, "Update manifest 3.10.0") and pushed to `main`. Checked as served by
`raw.githubusercontent.com/guinoome/Libo-WiFi/main/updates/stable/`: signature valid against
`android/update-public-key.pem`, 17 files, 0 size/SHA-256 mismatches against commit `e004bcf`. One stale link in
`index.html` (`FDG Solar Claude_files/css2`) is not in the repository and is skipped by both the manifest and the
APK build. Phones on 3.8.0 or later pick it up on their next update check. **Still not verified:** a real phone
downloading, activating and (if needed) rolling back this update.
