# FDG Solar Visayas — PDF Rendering Standard (WS3)

Status: **PASS** for Full Quote, Portfolio, Job Order, SLD · **PARTIAL** Turnover (continuation page, no overlap) · **NOT TESTED** Client Proposal (main-window print). Defects and evidence: [PDF defect register](FDG-SOLAR-PDF-DEFECT-REGISTER.md).

## 1. Two document types, two rules

| Type | Documents | Page model | Rule |
|---|---|---|---|
| **Fixed sheet** | Full Quote, Portfolio | `.pg` = one A4 sheet (`297mm`, `overflow:hidden`), absolute `.footer-line` | Content must end above the footer zone. `FDGPrintFit.inject(html,'fit')` measures each sheet in the real document and, only if it overflows, scales that sheet's body (min 0.82). Below 0.82 the sheet switches to flow (height auto, footer static) rather than shrinking text further. Sheets that fit are not touched (byte-identical render). Cover pages are skipped. |
| **Flow** | Job Order, SLD, Turnover | content flows across pages | `FDGPrintFit.inject(html,'flow')` adds print-only break rules: `tr, li, figure, .spec-card` avoid breaks; `h1–h4` avoid break-after; paragraphs orphans/widows 3. **No blanket `break-inside:avoid`** on sections. |

## 2. Rules for anyone adding to a document

1. New document written with `document.write` → wrap it: `w.document.write(window.FDGPrintFit ? FDGPrintFit.inject(html, mode) : html)`.
2. Fixed sheets: never add content below the footer; long tables belong in a flow document or a new sheet.
3. Money: `fdgPesoFmt()` only (2 decimals). Never `toLocaleString()` on a total.
4. Every document footer carries the release stamp (`fdgAppStamp()` in `clientContactFooterHTML`).
5. A4 only, CSS `@page` size; test in print emulation, not screen.

## 3. Verification procedure (repeat after any document change)

1. Serve the app locally; run `node scratchpad/pdfharness/run.mjs <url> ./out <label>` (headless Chrome, CDP `Page.printToPDF`).
2. Check the report: every fixed sheet `contentBottom ≤ footerTop`; no clipped descendants.
3. Rasterise (`raster.py`) and pixel-diff against the previous run: only intended pages may change.
4. Look at the changed pages.

The harness lives outside the repository (scratchpad) and is described in the defect register; it needs Chrome + Node + PyMuPDF.
