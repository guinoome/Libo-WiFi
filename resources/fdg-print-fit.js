/* ═══════════════════════════════════════════════════════════════
   FDG Solar Visayas — Print Fit  v1.0.0
   Fixes overlapping / clipped content in Save-as-PDF (WS3).

   Root cause (reproduced 2026-12-14, see docs/FDG-SOLAR-PDF-DEFECT-REGISTER.md):
   the Full Quote and Portfolio print each sheet as a FIXED A4 frame
   (.pg{height:297mm;overflow:hidden}) with an ABSOLUTE footer
   (.footer-line{position:absolute;bottom:6mm}). When a sheet's content is
   taller than the frame, it runs underneath the footer (overlap) and the
   remainder is cut off by overflow:hidden (clipping).

   Fix: measure each fixed sheet against the real print geometry and
   scale its body to fit ABOVE a reserved footer zone. If the required
   scale would fall below MIN_SCALE (readability floor), the sheet switches
   to flowing mode instead (grows onto a second page, footer becomes
   static) — content is never hidden. Flow documents (Job Order, SLD,
   Turnover) only receive scoped row/heading break rules.

   The snippet is INLINED into each generated document (popups are
   document.write()'d into about:blank windows, incl. Android sheets,
   where relative <script src> would not resolve).
   ═══════════════════════════════════════════════════════════════ */
;(function(){
'use strict';
if (window.FDGPrintFit) return;

var MIN_SCALE = 0.82;

/* Runs INSIDE the generated document. Must stay self-contained (stringified). */
function fitRuntime(MIN){
  var MM = 96 / 25.4;
  function px(v){ return parseFloat(v) || 0; }
  function fitAll(){
    var pages = document.querySelectorAll('.pg');
    for (var i = 0; i < pages.length; i++) fitPage(pages[i]);
    document.documentElement.setAttribute('data-fdg-fit', 'done');
  }
  function fitPage(pg){
    // Full-bleed cover sheets are composed to the frame on purpose: never touch.
    if (pg.classList.contains('cover-pg')) { pg.setAttribute('data-fdg-fit', 'cover'); return; }
    var foot = null, kids = [], c;
    for (var k = 0; k < pg.children.length; k++){
      c = pg.children[k];
      if (c.classList.contains('footer-line')) foot = c; else if (!c.classList.contains('fdg-fit-body')) kids.push(c);
    }
    var body = pg.querySelector(':scope > .fdg-fit-body');
    if (body){ body.style.transform = ''; body.style.width = ''; body.style.marginBottom = ''; }
    pg.classList.remove('fdg-flow');
    var cs = getComputedStyle(pg);
    var pageH = 297 * MM;
    var top = px(cs.paddingTop);
    // footer zone = footer box + its 6mm bottom offset + 2mm breathing gap
    var reserve = foot ? (foot.offsetHeight + 8 * MM) : px(cs.paddingBottom);
    var avail = pageH - top - reserve;
    // Content height measured in place (no DOM change unless the sheet overflows).
    var pgTop = pg.getBoundingClientRect().top + top, h = 0;
    var flow = body ? [body] : kids;
    flow.forEach(function(n){ if (getComputedStyle(n).position !== 'absolute') h = Math.max(h, n.getBoundingClientRect().bottom - pgTop); });
    var s = h > avail + 1 ? avail / h : 1;
    pg.setAttribute('data-fdg-fit', s.toFixed(3));
    if (s >= 0.999) return;
    if (!body){
      body = document.createElement('div'); body.className = 'fdg-fit-body';
      pg.insertBefore(body, kids[0]);
      kids.forEach(function(n){ if (getComputedStyle(n).position !== 'absolute') body.appendChild(n); });
      h = body.scrollHeight; s = h > avail ? avail / h : 1;
      pg.setAttribute('data-fdg-fit', s.toFixed(3));
    }
    if (s < MIN){ pg.classList.add('fdg-flow'); pg.setAttribute('data-fdg-fit', 'flow'); return; }
    body.style.transformOrigin = '0 0';
    body.style.transform = 'scale(' + s.toFixed(4) + ')';
    body.style.width = (100 / s).toFixed(3) + '%';
    body.style.marginBottom = (-(h * (1 - s))).toFixed(1) + 'px';
  }
  window.FDGFit = fitAll;
  if (document.readyState === 'complete') fitAll(); else window.addEventListener('load', fitAll);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(fitAll);
  window.addEventListener('beforeprint', fitAll);
  setTimeout(fitAll, 900);
}

var FIT_CSS =
  '.fdg-fit-body{display:block}' +
  '@media print{' +
    '.pg.fdg-flow{height:auto!important;max-height:none!important;overflow:visible!important;break-inside:auto!important}' +
    '.pg.fdg-flow>.footer-line{position:static!important;margin-top:6mm!important}' +
    '.fdg-fit-body tr,.fdg-fit-body .spec-card,.fdg-fit-body li{break-inside:avoid}' +
  '}';

/* Flow documents: no frame, only scoped break rules (never on whole sheets). */
var FLOW_CSS =
  '@media print{' +
    'tr,li,figure,.spec-card{break-inside:avoid;page-break-inside:avoid}' +
    'h1,h2,h3,h4{break-after:avoid;page-break-after:avoid}' +
    'p{orphans:3;widows:3}' +
  '}';

function inject(html, mode){
  if (typeof html !== 'string') return html;
  if (html.indexOf('data-fdg-print-fit') !== -1) return html;
  var tag = mode === 'flow'
    ? '<style data-fdg-print-fit="flow">' + FLOW_CSS + '</style>'
    : '<style data-fdg-print-fit="fit">' + FIT_CSS + '</style><script data-fdg-print-fit="fit">(' + fitRuntime.toString() + ')(' + MIN_SCALE + ');</' + 'script>';
  var at = html.lastIndexOf('</body>');
  return at === -1 ? html + tag : html.slice(0, at) + tag + html.slice(at);
}

window.FDGPrintFit = { version: '1.0.0', inject: inject, MIN_SCALE: MIN_SCALE };
})();
