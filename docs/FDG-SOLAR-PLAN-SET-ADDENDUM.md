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

---

## Work package 3 — end-clamp quantity and PEC review of the quoted electrical basis (2026-12-15)

`resources/fdg-elec.js` v1.2.0, `resources/fdg-plan-set.js` v1.1.0, `index.html` (BOM, Job Order, quote snapshot).
Everything below changes **quoted quantities or ratings on purpose**; each change is listed with its effect.
Saved quotes are protected (see "Quote history").

### 1. Mounting counted per continuous panel run

**Defect.** Every BOM quoted **4 end clamps** whatever the array size. That is right only for one unbroken row
of modules. Each run has 2 rails and each rail has 2 ends, so every run needs 4 end clamps. The same
single-run assumption also undercounted rails for odd-sized runs and bonding lugs, and overcounted splices.

**Rule now** (`FDGElec.mounting(panels, runs)`, one place for BOM price, Job Order, quotation BOM and plan set S-1):

| Item | Per run of *k* modules |
|---|---|
| Rails 2.4 m | 2 × ceil(k/2) |
| L-feet | 3 per rail (unchanged) |
| Mid clamps | 2 × (k − 1) |
| End clamps | **4** |
| Splice kits | 2 × (ceil(k/2) − 1) |
| Grounding (bonding) lugs | **2** (one per rail, PEC Art. 2.50 / 6.90 bonding) |

One run gives exactly the former figures, so the old rule is the one-run case of the new one.

**How many runs** (`FDGElec.mountRuns`), in this order:
1. **Entered** in the new BOM field *Panel Runs (Mounting)*: a count (`2`) or modules per run (`5+3`).
2. **Rooftop Designer layout**, when its module count equals the quoted panel count. Runs are found by the row
   clustering that S-1 already used (moved from the plan set into `FDGElec.layoutRows`, so there is one copy).
3. **Estimate** when neither exists: at most **8 modules per run** (about 9–10 m in portrait), spread evenly.
   This is an assumption, not a measured value; the BOM row says "estimate" so it is visible.

**Price effect (live hardware prices on the test machine).** 10 panels, no layout: estimate 2 runs (5 + 5),
mounting ₱8,595.01 → ₱10,135.02 (+2 rails, +6 L-feet, +4 end clamps, +2 lugs, −2 mid clamps). 20 panels:
3 runs (7 + 7 + 6), ₱18,687.59. Enter `1` in the field to price a genuine single row.

**Quote history.** A saved quote now records the runs it was priced on (e.g. `5+5`) in its snapshot, so it
reopens with the same quantities even if the roof layout changes later. Quotes saved before this change have
no such entry; they reopen on **one run** (the old 4-end-clamp basis) and reproduce their saved amount
(checked: ₱8,595.01 before and after). Clear the field on a reopened quote to recount on the current rule.

### 2. PEC review of the electrical basis

Article-level citations only. No PEC table values are reproduced or assumed; confirm the PEC edition adopted
by the local building official.

| Item | Was | Now | Basis |
|---|---|---|---|
| PV string breaker (CB-PV) | 125 % × Isc 14.5 A = 18.1 A → **20 A** | 125 % × 125 % × Isc = 22.7 A → **25 A** | PEC Art. 6.90 (PV circuit maximum current is 125 % of Isc; the device is rated at least 125 % of that) and Art. 2.40. The plan set's string check already used 156 %; the BOM now agrees with it. 25 A is a standard ampere rating; the general breaker list skips it, so PV uses its own list. |
| PV DC device voltage (breaker, SPD, terminal block) | **400 V DC** (150 V for a 24 V battery) — taken from the battery bus voltage | **1000 V DC** | PEC Art. 6.90: PV equipment is rated for the maximum PV system voltage (string Voc at the lowest temperature). A 10 × 600 W string is about 534 V cold, above the former 400 V rating. |
| Bonding conductor label | "#6 AWG (16 mm²)" | "14 mm² (#6 AWG)" | #6 AWG is 13.3 mm²; the Philippine building-wire size is 14 mm². Label only, no quantity change. |
| MC4 connectors / DC terminal block poles on the quotation BOM | 1 per 7 panels | 1 per PV input (same count as the DC breakers and SPDs, and as the Job Order) | Consistency; no price effect (not priced separately). |

New plan-set design checks (E-4): PV breaker ≥ 1.5625 × module Isc; PV breaker ≤ module **maximum series
fuse rating** (new design input, from the module datasheet — INPUT REQUIRED until entered); PV DC device
rating ≥ highest string Voc at the lowest temperature.

**Price effect.** None from the PV changes: the hardware price list has one "DC Breaker" and one "DC SPD" price
for all ratings. A 1000 V DC device may cost more than a 400 V one — update those two prices if it does.

**Reviewed and left as they are (for the electrical engineer):**
- AC breakers at 125 % of the inverter current from kW ÷ (V × PF 0.9): consistent with the continuous-current
  rule (PEC Art. 2.40 / 6.90 / 7.5); confirm against the inverter's rated maximum continuous output current.
- Battery breakers at 125 % of inverter kW ÷ bus voltage (PEC Art. 4.80 / 2.40): unchanged.
- ATS on grid-tie, anti-islanding relay on off-grid, and 4 AC breakers per inverter on every topology: already
  flagged REVIEW on E-4; left in the BOM because removing them changes the price and is a commercial decision.
- CB-GRID / MDP and the utility interconnection point (PEC Art. 7.5) are still not quoted.
- Conductor ampacity, breaking capacity (kA), grounding electrode system and conductor sizes (PEC Art. 2.50,
  3.10): still the electrical engineer's selection; the plan set shows TBS rather than guessing.

### Verification (2026-12-15)

| Check | Result |
|---|---|
| Parity script: `design()` vs BOM formulas re-stated independently | 20,736 cases, 0 mismatches (PV breaker now 25 A) |
| BOM quantities (`qty`) | 225 cases, 0 mismatches |
| Mounting: one run = former rule (5 sizes); per-run lists (6); estimate (7 sizes, no run > 8); run-source priority (8 cases); `layoutRows` on a synthetic layout with a gap (runs 4 + 2 + 2 + 3 → 16 end clamps) | 0 mismatches |
| String and voltage-drop hand calculations | unchanged, exact |
| App (browser): 10 / 20 panels, entered `1`, `3`, `12+8` | quantities and mounting prices as in section 1 |
| Old quote reopened (snapshot without the field) | field set to 1, 4 end clamps, ₱8,595.01 = saved amount |
| New quote snapshot | runs pinned (`5+5`), reopens with 8 end clamps |
| Job Order BOM rows | runs, end clamps 4 × runs, lugs 2 × runs, 25 A / 1000 V DC devices, 14 mm² label |
| Plan set, 17-panel two-face layout | 3 runs (6 + 6 + 5); layout needs 12 end clamps, quoted 12 → PASS; new protection checks present |
| Plan-set PDF, 7 variants | 6 pages each, A3 420.2 × 297 mm, 0 bad or NaN coordinates, off-sheet text count unchanged |
| `tests/pricing.test.mjs` | 22 / 22 |
| `android/tests/run-update-tests.mjs` | 31 / 31 |
| Document regressions (`run.mjs`) | quote 6, job order 3, SLD 5, turnover 7, portfolio 3 pages; no clipping or overlaps |

**Not verified:** review by a licensed electrical engineer; the 8-modules-per-run estimate against real FDG
installations; real Rooftop Designer layouts other than the synthetic test layout; actual prices of 1000 V DC
breakers and SPDs; the APK and over-the-air update (not rebuilt or published for this change).

---

## Work package 4 — 3-rail option, 400 V PV DC basis, conductor / kA / grounding selection (2026-12-15)

`resources/fdg-elec.js` v1.3.0, `resources/fdg-plan-set.js` v1.2.0, `index.html`. Founder decisions recorded
2026-12-15: end clamps are counted per array/string run (not per panel — mid clamps sit between panels); the
8-modules-per-run estimate is accepted as FDG's safe level; PV DC devices use **400 V DC minimum** (what is
available locally). This section supersedes the "1000 V DC" row of work package 3.

### Mounting: 2 or 3 rails per run

New BOM field **Rails per Run**: 2 (standard) or 3 (high wind — mountain top, near the sea). Per run of *k*
modules with *r* rails: rails r × ceil(k/2), mid clamps r × (k − 1), **end clamps 2 × r** (4 for 2 rails,
6 for 3 rails), splices r × (ceil(k/2) − 1), bonding lugs r; L-feet 3 per rail. Example, 10 panels (5 + 5):
2 rails ₱10,135.02, 3 rails ₱15,262.93 (rails 18, end clamps 12, mid clamps 24). The choice is saved with the
quote; quotes saved before the field reopen on 2 rails.

### PV DC device voltage: 400 V minimum, stepped up by string voltage

Rating = first of 400 / 500 / 600 / 800 / 1000 / 1500 V DC that is ≥ the longest PV-input string × module Voc
at the lowest temperature (PEC Art. 6.90). Module Voc, its temperature coefficient and the site minimum come
from the plan-set design inputs (reference 600 W module 52.22 V, −0.23 %/°C, 15 °C when not entered).
Examples: 10 panels on 6 kW (5 + 5): 267 V → **400 V**; 8 panels on 5 kW (4 + 4): 214 V → 400 V; 9 panels on
one 4 kW input: 481 V → **500 V**. The step list after 400 V is an assumption about what can be bought — confirm
locally available ratings. No price change (one DC breaker / SPD price in the list).

### Conductor, breaking-capacity and grounding selection (was "TBS / by the EE")

**Source tables** (copper), transcribed from **PEC 2009 Part 1** as published on the Filipino Engineer wiki
(Articles 2.50 and 3.10), read 2026-12-15, two independent fetches agreeing: Table 3.10.1.16 ampacity
(60/75/90 °C, ≤ 3 current-carrying conductors, 30 °C), its ambient correction factors, Table 3.10.1.15(b)(2)(a)
grouping adjustment, Table 2.50.6.13 equipment grounding conductor, Table 2.50.3.17 grounding electrode
conductor and 2.50.3.17(a) (rod connection need not exceed 14 mm² Cu). **This is an unofficial transcription
of the 2009 edition — verify against the printed edition adopted by the building official (PEC 2017).** Rows
that looked irregular (175 and 375 mm² ampacity; EGC above 3000 A) are left out. The 2.40.1.4(d) small-conductor
limits (2.0 mm² 15 A, 3.5 mm² 20 A, 5.5 mm² 30 A) were not in the page read; they are applied because they can
only make a conductor larger.

**Conductor rule** (`FDGElec.sizeConductor`): copper THHN/THWN-2 (90 °C), terminals 75 °C. Smallest table size
whose 75 °C ampacity ≥ OCPD and whose 90 °C ampacity × ambient factor × grouping factor ≥ OCPD, not below the
voltage-drop minimum; above 150 mm², 2–4 parallel sets (≥ 50 mm² each, own raceway). Sizing on the OCPD keeps
every conductor protected by its breaker. An entered size is checked against the selection (PASS / REVIEW)
instead of being replaced; the BOM's 6 mm² PV wire passes where 5.5 mm² is required.

**Conditions** (new design inputs, all marked *assumed* until confirmed): ambient roof/outdoor 45 °C, indoor
35 °C; PV strings share one raceway (2 conductors per string count towards grouping).

**Breaking capacity** (`FDGElec.faultKa`, `kaRating`): available fault current from the utility transformer,
I = V / |Z| (1Ø) or V / (√3·|Z|) (3Ø), Ztr = V² / S × %Z, |Z| = √(Ztr² + Rcable²) — the transformer is taken
as pure reactance, which never overstates the impedance, so the current is not underestimated. CB-GRID on the
transformer alone; MDP and inverter AC devices after the W4 run. Battery DC: short-circuit current per string ×
strings. PV DC: fault limited to 1.25 × Isc per input → minimum 6 kA DC. Rating = next of 6/10/15/18/25/35/50/
65/85/100 kA. Defaults *assumed*: transformer 50 kVA, 2 % Z; battery 6 kA per string — **confirm with the
utility and the battery datasheet** (the plan set shows REVIEW until confirmed).

**Grounding:** EGC per circuit from Table 2.50.6.13 on its OCPD (not larger than the circuit conductor);
GEC from Table 2.50.3.17 on the service conductor (W4, or W3 off-grid), capped at 14 mm² for the rod
connection. BOM 14 mm² bare Cu is checked against both.

**Where it shows:** E-4 protective device schedule (new BREAK kA column), conductor schedule (CORR., selected
CONDUCTOR, EGC, G1 bonding and G2 GEC rows), design checks; E-0 and SLD notes; SLD document PV DC voltage.
The BOM line items and prices are unchanged by the conductor selection.

**Worked results (default inputs, hybrid 1Ø 230 V, 12 kW, 2 batteries, 50 kVA / 2 % Z):** PV string 25 A →
5.5 mm² (8 strings in one raceway → 8.0 mm², 6 mm² PV wire then REVIEW); battery 300 A → 2 × 60 mm²; inverter
AC / utility / ATS → MDP 75 A → 22 mm², EGC 8.0 mm²; fault 10.9 kA at the service → CB-GRID 15 kA, 6.5 kA at
the MDP → AC breakers 10 kA; battery 12 kA → 15 kA DC; GEC 8.0 mm² (BOM 14 mm² PASS).

### Verification (2026-12-15)

| Check | Result |
|---|---|
| Parity script (design, qty, mounting incl. 3 rails, run priority, layout runs) | 0 mismatches |
| PV DC voltage: 7 inverter sizes × 8 panel counts × 3 modules, re-stated | 0 mismatches |
| Conductor selection: 14 OCPD × 5 ambients × 5 groupings × 3 VD minima, brute force vs table | 0 mismatches; hand spot checks 25 A → 5.5, 75 A → 22, 400 A → 2 × 100 mm² |
| EGC (9) / GEC (6) lookups; fault current 3 hand calculations; kA rounding | 0 mismatches |
| App: 2 vs 3 rails, old quote reopened with 3 rails selected | 3-rail quantities as above; old quote back to 1 run, 2 rails, ₱8,595.01 |
| Plan-set PDF, 7 variants | 6 pages, A3, 0 bad/NaN coordinates, off-sheet text count unchanged |
| `tests/pricing.test.mjs` / `android/tests/run-update-tests.mjs` | 22 / 22, 31 / 31 |
| Document regressions (`run.mjs`) | quote 6, job order 3, SLD 5, turnover 7, portfolio 3 pages; no clipping or overlaps |

**Not verified:** the transcribed tables against the printed PEC (and the 2017 edition); transformer and battery
fault data for any real site; locally available DC voltage steps above 400 V; conductor short-circuit
withstand; review by a licensed electrical engineer; APK / over-the-air update (not rebuilt or published).

---

## Work package 5 — 400 / 1000 V PV DC only, balanced MPPT strings, isometric sheet S-2 (2026-12-15)

`resources/fdg-elec.js` v1.4.0, `resources/fdg-plan-set.js` v1.3.0, `index.html`. Founder decisions 2026-12-15.
Supersedes the 400/500/600/800/1000/1500 V step list of work package 4.

### PV DC devices: 400 V DC or 1000 V DC only

FDG stocks only these two classes. Rating = **400 V DC** while the longest PV-input string's Voc at the lowest
temperature is ≤ 400 V, otherwise **1000 V DC** (PEC Art. 6.90). With the reference module (52.22 V, −0.23 %/°C,
15 °C → 53.42 V per module): **up to 7 modules per string → 400 V; 8 or more → 1000 V** (8 × 53.42 = 427 V).
Strings longer than 1000 V Voc cold are not possible on these devices and fail the E-2 voltage check.

### Panels balanced over the available MPPT inputs

Panels are spread over the MPPT inputs (1 per 4 kW of inverter, or the entered MPPT override) so strings differ
by at most one module. Before, the last input took the whole remainder (11 panels on 3 inputs: 3 + 3 + 5, now
4 + 4 + 3). Same rule in `FDGElec.design`, the BOM / Job Order PV DC rating and the SLD (`readSLDConfig`).
Quantities and prices do not change (one breaker and SPD per input, as before).

### Mounting estimate follows the rails-per-run choice

S-1 layout estimate (rail metres, end clamps, mid clamps) now uses 2 or 3 rails per run, same as the BOM.

### New sheet S-2 — system isometric and mounting detail

Original FDG drawing (no third-party sheet content reused; the founder's reference images were used only as a
style brief: design-basis table top-left, isometric views, leader callouts).

- **Design basis table:** code articles, array and runs, balanced strings, PV DC class with the string Voc that
  decides it, PV OCPD, selected conductors, breaking kA, grounding, rails per run.
- **View 1 — system isometric:** roof with the quoted runs (up to 8 drawn) on 2 or 3 rails, JB-1 (CB-PV + SPD-DC),
  inverter(s), battery bank and CB-BAT, ACDB, ATS-1 (hybrid), MDP, kWh meter and utility service, earth bar,
  G1 bonding and G2 to the ground rod; colour-coded W1–W5 / G1–G2 routes; callouts carry the ratings and sizes
  from the same model as E-3 / E-4. Roof tilt from the Rooftop Designer when saved, else 12° illustrative.
- **View 2 — mounting detail:** one run end on 2 or 3 rails: module, rails, L-feet, mid clamp, end clamps,
  splice, grounding lug and bonding jumper; per-run quantity formulas next to the project BOM quantities.
- Diagrammatic, NTS: equipment positions and conduit routes are fixed on site.

### Verification (2026-12-15)

| Check | Result |
|---|---|
| Parity script incl. new balance check (no two strings differ by more than one module) | 0 mismatches |
| PV DC class re-stated for 400 / 1000 V | 0 mismatches; 7 modules → 400 V, 8 → 1000 V |
| App: 11 panels on 12 kW | SLD and plan set both 4 + 4 + 3, 400 V |
| App: 3 rails, old quote reopened | 3-rail quantities; old quote back to 1 run, 2 rails, ₱8,595.01; quote history restored |
| Plan-set PDF, 7 variants | 7 pages, A3, 0 bad/NaN coordinates; off-sheet text 9 per sheet (frame labels, unchanged) |
| S-2 text overlap scan, 7 variants | 0 overlapping labels |
| `tests/pricing.test.mjs` / `android/tests/run-update-tests.mjs` / `run.mjs` | 22 / 22, 31 / 31, all documents clean |

**Not verified:** isometric drawn for a real site; review by a licensed electrical engineer; APK / OTA not rebuilt.

---

## Work package 6 — 600 V class, A3 printing on Android, 3-rail BOM labels (2026-12-15)

`resources/fdg-elec.js` v1.4.1, `resources/fdg-plan-set.js` v1.3.1, `index.html`,
`android/src/com/fdgsolar/visayas/MainActivity.java`. Founder decisions 2026-12-15.

- **PV DC classes 400 / 600 / 1000 V DC** (supersedes the 400 / 1000 V rule of work package 5): lowest class
  ≥ the longest string's Voc at the lowest temperature. Reference module (53.42 V per module cold): up to
  7 modules → 400 V, 8–11 → 600 V, 12 or more → 1000 V.
- **Plan set prints A3 landscape on Android.** The app forced every print to A4. The plan set now carries
  `<meta name="fdg-print-size" content="A3L">`; the injected print shim calls the new `FDGAndroid.printAs`,
  which prints ISO A3 landscape with no margins. All other documents stay A4. Desktop browsers already used the
  plan set's `@page { size: 420mm 297mm }`. **Needs a new APK** (native code): until then the Android print
  dialog would open on A4, so on those older app builds the plan set's print button instead writes an
  **A3 PDF file in the page** (each sheet rendered at 200 dpi onto an A3 landscape page, saved to
  Downloads/FDG Solar). That part is web code, so it reaches installed phones by the over-the-air update.
  A "⬇ A3 PDF file" button gives the same file on any device.
- **3 rails: every mounting part scales**, and the BOM / Job Order labels now say so: rails rr × ⌈k/2⌉,
  L-feet 3 per rail, mid clamps rr per module gap, end clamps 2 per rail, splices rr per rail joint, grounding
  lugs 1 per rail. One run of 7: 2 rails → 8 / 24 / 12 / 4 / 6 / 2; 3 rails → 12 / 36 / 18 / 6 / 9 / 3
  (rails / L-feet / mid / end / splices / lugs). 10 panels (5 + 5): ₱10,135.02 → ₱15,262.93.

**Verification:** parity 0 mismatches (incl. 3-rail hand check of every part and the 400 / 600 / 1000 V steps);
pricing 22 / 22; Android update tests 31 / 31; `javac` compiles `MainActivity.java` against android-35;
print-shim routing checked in a page (plan set → `printAs("A3L")`, other pages → `print()`); in-page A3 PDF on an
old-shell bridge: valid PDF 1.4, 7 pages, MediaBox 1190.55 × 841.89 pt (A3), xref offsets checked, 4.9 MB, 3.4 s; plan-set PDF
7 variants, 7 A3 pages; documents clean. **Not verified:** A3 printing on a physical Android device (APK not
rebuilt).

### 3.11.0 released (2026-12-15)

`dev/unified-platform` fast-forwarded into `main` (`7cc3e9b`); signed manifest 3.11.0 build 20261215-002 committed
(`8c2c5fb`, 17 files pinned to `7cc3e9b`, `minimumShellVersionCode` 0 so every installed shell from 3.8 takes it).
Checked as served from `raw.githubusercontent.com/.../main/updates/stable/`: signature valid with
`android/update-public-key.pem`, 17 / 17 file hashes match. APK 3.11.0 (versionCode 159) built, signed with the
same certificate (SHA-256 `cc4fb0f4…e3bd`), not committed (`android/dist` is ignored).
**Not verified:** download, activation and A3 printing on a physical Android phone.
