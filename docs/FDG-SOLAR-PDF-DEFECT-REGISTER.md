# FDG Solar Visayas — PDF Defect Register (Phase 0 + fix evidence)

## Reproduction method
Headless Chrome 158 driven over the DevTools protocol (`scratchpad/pdfharness/run.mjs`, kept outside the repo):
1. Load the app, capture each popup document exactly as `document.write()` receives it.
2. Render it in its own tab at the app origin, switch to print media, `Page.printToPDF` (A4, CSS page size).
3. Probe each `.pg` sheet (content height vs frame, clipped descendants) and rasterize every PDF page (PyMuPDF) for visual and text-position inspection.

Default demo project (10.45 kWp, 19 × 550 W, 1 inverter, 1 battery, VAT-ex).

## Defects

| ID | Document | Symptom (actual) | Expected | Root cause | Status |
|---|---|---|---|---|---|
| PDF-01 | Full Quote, sheet 2 | Footer text printed **on top of** "FINAL INVESTMENT" row and VAT note; rows "Estimated Solar Generation…Payback" missing | All rows visible above the footer | `.pg{height:297mm;max-height:297mm;overflow:hidden}` + `.footer-line{position:absolute;bottom:6mm}` (index.html ~7226). Sheet content = 1,287 px in a 1,123 px frame → content passes under the absolutely positioned footer, the rest is clipped | **FIXED** |
| PDF-02 | Full Quote, sheet 3 | Last 34 px under the footer (lowest text 824 pt vs footer top 792 pt) | Clear of footer | Same as PDF-01 | **FIXED** |
| PDF-03 | Turnover & Warranty, sheet 2 | Sheet is 1,410 px (flow layout); it continues onto an extra PDF page with no header; 7 PDF pages for 6 sheets | Continuation acceptable; no overlap | Flow layout (`min-height`, `overflow:visible`) — **no overlap or clipping** | **PARTIAL** — no data loss; header-less continuation page remains (content/legal text length decision) |
| PDF-04 | Job Order, SLD | 1 and 2 sheets flow to 3 PDF pages each | Readable, no overlap | Flow layout | **PASS** (no defect) |
| PDF-05 | Portfolio | 3 sheets = 3 pages, fixed frames, content fits | — | Same fixed-frame pattern as PDF-01 → latent risk if content grows | **PROTECTED** by the same fit runtime |
| PDF-06 | Client Proposal | Main-window `@media print` (index.html ~671) | — | Not popup-based | **NOT TESTED** in the harness (requires main-window print emulation; covered by manual test step) |

## Evidence (before → after, same project, same Chrome)

Text-block positions on the rendered PDF (A4 = 842 pt high; footer top 792 pt):

| Sheet | Before: lowest content bottom | After |
|---|---|---|
| Full Quote p2 | 849 pt → **collides** + clipped | 737 pt, all rows present |
| Full Quote p3 | 824 pt → **collides** | 769 pt |

Pixel diff of every page, before vs after (40 dpi raster): Full Quote p1 same · **p2 DIFF · p3 DIFF** · p4–p6 same; Portfolio p1–p3 same; Turnover p1–p7 same; Job Order p1–p3 same; SLD p1–p3 same. Only the two defective sheets changed.

## Fix (smallest change)
`resources/fdg-print-fit.js` (new) is inlined into each generated document (`FDGPrintFit.inject(html, mode)` at the five `document.write` sites):
- **fit mode** (Full Quote, Portfolio — fixed frames): measures each sheet against the real A4 geometry, reserves the footer zone (footer height + 6 mm offset + 2 mm), and scales only an overflowing sheet's body to fit. Floor 82 % (readability); below the floor the sheet switches to flowing mode (grows onto a second page, footer static) — never hidden. Cover sheets and sheets that fit are not touched (DOM unchanged).
- **flow mode** (Job Order, SLD, Turnover): scoped break rules only — `tr, li, figure, .spec-card` avoid breaks, headings avoid break-after, paragraph orphans/widows 3. No `break-inside:avoid` on whole sheets or sections.

Regression guard: rerun the harness, pixel-diff all pages, check footer/content positions.
