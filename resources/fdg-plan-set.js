/* ═══════════════════════════════════════════════════════════════════
   FDG Solar Visayas — Electrical Plan Set (A3)                 v1.3.1

   Six A3-landscape sheets built from ONE source: the live quotation/BOM
   (readSLDConfig + FDGElec), the Rooftop Designer layout and the design
   inputs entered in the plan-set window.

     E-0  Cover sheet, project data, sheet index, codes, check summary
     E-1  General notes, symbols legend, abbreviations
     E-2  PV string wiring diagram, module/inverter data, string calculation
     E-3  Single-line diagram
     E-4  Protective device, conductor/voltage-drop and equipment schedules,
          design checks
     S-1  PV array layout, proposed stringing, mounting quantities

   Rules this file keeps:
   • Every sheet carries "FOR ELECTRICAL ENGINEER REVIEW — NOT AN APPROVED
     DESIGN" and a blank engineer review / signature-and-seal block.
   • Ratings and quantities come from FDGElec (= the BOM rules). Nothing on
     a drawing is rated differently from what is quoted.
   • No invented engineering data. Values without a source are shown as
     INPUT REQUIRED; assumed values are labelled as assumed; conductor
     ampacity selection is left to the electrical engineer.
   Units: millimetres on a 420 × 297 mm sheet.
   ═══════════════════════════════════════════════════════════════════ */
(function () {
  'use strict';

  var W = 420, H = 297, TB = 335;                // title-block strip starts at x = 335
  var STATUS_1 = 'FOR ELECTRICAL ENGINEER REVIEW';
  var STATUS_2 = 'NOT AN APPROVED DESIGN';
  var INK = '#111827', RED = '#b91c1c', GREEN = '#15803d', GREY = '#6b7280', LIGHT = '#f8fafc', AMBER = '#b45309', BLUE = '#1d4ed8';
  var STORE = 'fdg.planset.inputs.v1';
  var STRING_COLOURS = ['#2563eb', '#dc2626', '#059669', '#d97706', '#7c3aed', '#0891b2', '#db2777', '#65a30d', '#475569', '#9333ea'];

  /* ── design inputs (persisted on this device) ───────────────── */
  var DEFAULTS = {
    module: { model: '600 W class — reference values (LONGi Hi-MO 7 LR7-72HGD-600M)', voc: 52.22, vmp: 44.12, isc: 13.60, imp: '', bVoc: -0.23, gVmp: -0.28, maxFuse: '', confirmed: false },
    inverter: { model: '', vdcMax: '', mpptMin: '', mpptMax: '', iscMax: '', confirmed: false },
    site: { tMin: 15, tCellMax: 70, confirmed: false },
    runs: { pv: 25, bat: 3, inv: 10, grid: 15, mdp: 3, measured: false },
    vd: { dc: 3, ac: 3 },
    sizes: { pv: 6, bat: '', inv: '', grid: '', mdp: '' },
    cond: { ambRoof: 45, ambIn: 35, pvShared: true, confirmed: false },
    fault: { kva: 50, z: 2.0, batKa: 6, confirmed: false },
    project: { address: '', preparedBy: 'FDG Solar Visayas Engineering', checkedBy: '' }
  };
  function clone(o) { return JSON.parse(JSON.stringify(o)); }
  function loadInputs() {
    var d = clone(DEFAULTS), s = null;
    try { s = JSON.parse(localStorage.getItem(STORE) || 'null'); } catch (e) { s = null; }
    if (s && typeof s === 'object') Object.keys(d).forEach(function (k) { if (s[k] && typeof s[k] === 'object') Object.keys(d[k]).forEach(function (f) { if (s[k][f] !== undefined) d[k][f] = s[k][f]; }); });
    return d;
  }
  function saveInputs(o) { try { localStorage.setItem(STORE, JSON.stringify(o)); return true; } catch (e) { return false; } }

  /* ── text + drawing primitives ──────────────────────────────── */
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function clip(s, n) { s = String(s == null ? '' : s); return s.length > n ? s.slice(0, Math.max(1, n - 1)) + '…' : s; }
  function fitW(s, wMm, fs, k) { s = String(s == null ? '' : s); var caps = (s.replace(/[^A-Z]/g, '').length / Math.max(1, s.length)) > 0.5; return clip(s, Math.max(2, Math.floor(wMm / (fs * (k || (caps ? 0.66 : 0.53)))))); }
  function f(n, d) { return (n == null || !isFinite(n)) ? '—' : Number(n).toFixed(d == null ? 0 : d); }
  function wrap(s, n) {
    var out = [], cur = '';
    String(s).split(/\s+/).forEach(function (w) { if ((cur + ' ' + w).trim().length > n) { if (cur) out.push(cur); cur = w; } else cur = (cur + ' ' + w).trim(); });
    if (cur) out.push(cur); return out;
  }
  function wrapW(s, wMm, fs, k) { var caps = (String(s).replace(/[^A-Z]/g, '').length / Math.max(1, String(s).length)) > 0.5; return wrap(s, Math.max(8, Math.floor(wMm / (fs * (k || (caps ? 0.68 : 0.5)))))); }
  function ln(x1, y1, x2, y2, o) { o = o || {}; return '<line x1="' + x1 + '" y1="' + y1 + '" x2="' + x2 + '" y2="' + y2 + '" stroke="' + (o.c || INK) + '" stroke-width="' + (o.w || 0.5) + '"' + (o.d ? ' stroke-dasharray="' + o.d + '"' : '') + ' stroke-linecap="round"/>'; }
  function pl(pts, o) { o = o || {}; return '<polyline points="' + pts.map(function (p) { return p[0] + ',' + p[1]; }).join(' ') + '" fill="none" stroke="' + (o.c || INK) + '" stroke-width="' + (o.w || 0.5) + '"' + (o.d ? ' stroke-dasharray="' + o.d + '"' : '') + ' stroke-linejoin="round" stroke-linecap="round"/>'; }
  function poly(pts, o) { o = o || {}; return '<polygon points="' + pts.map(function (p) { return f(p[0], 2) + ',' + f(p[1], 2); }).join(' ') + '" fill="' + (o.fill || 'none') + '" stroke="' + (o.c || INK) + '" stroke-width="' + (o.w || 0.4) + '"' + (o.d ? ' stroke-dasharray="' + o.d + '"' : '') + (o.op ? ' fill-opacity="' + o.op + '"' : '') + '/>'; }
  function rc(x, y, w, h, o) { o = o || {}; return '<rect x="' + x + '" y="' + y + '" width="' + w + '" height="' + h + '" fill="' + (o.fill || 'none') + '" stroke="' + (o.c || INK) + '" stroke-width="' + (o.w == null ? 0.5 : o.w) + '"' + (o.rx ? ' rx="' + o.rx + '"' : '') + (o.d ? ' stroke-dasharray="' + o.d + '"' : '') + '/>'; }
  function tx(x, y, s, o) {
    o = o || {};
    return '<text x="' + x + '" y="' + y + '" font-size="' + (o.s || 2.6) + '" font-weight="' + (o.b ? 700 : 400) + '" fill="' + (o.c || INK) + '" text-anchor="' + (o.a || 'start') + '"' + (o.i ? ' font-style="italic"' : '') + (o.rot ? ' transform="rotate(' + o.rot + ' ' + x + ' ' + y + ')"' : '') + '>' + esc(s) + '</text>';
  }
  function dot(x, y) { return '<circle cx="' + x + '" cy="' + y + '" r="0.8" fill="' + INK + '"/>'; }
  function circ(x, y, r, o) { o = o || {}; return '<circle cx="' + x + '" cy="' + y + '" r="' + r + '" fill="' + (o.fill || '#fff') + '" stroke="' + (o.c || INK) + '" stroke-width="' + (o.w || 0.5) + '"/>'; }

  /* ── symbols ─────────────────────────────────────────────────── */
  function earth(x, y, c) { var o = { c: c || INK }; return ln(x, y, x, y + 2.6, o) + ln(x - 3, y + 2.6, x + 3, y + 2.6, o) + ln(x - 2, y + 3.9, x + 2, y + 3.9, o) + ln(x - 1, y + 5.2, x + 1, y + 5.2, o); }
  // circuit breaker on a horizontal wire centred at (x,y); vertical=true for a vertical wire
  function cb(x, y, vertical) {
    var g = ln(x - 6, y, x - 2.2, y) + ln(x + 2.2, y, x + 6, y) + dot(x - 2.2, y)
      + ln(x - 2.2, y, x + 2.4, y - 4.2) + ln(x + 1.2, y - 5.6, x + 3.6, y - 3.0) + ln(x + 1.2, y - 3.0, x + 3.6, y - 5.6);
    return vertical ? '<g transform="rotate(90 ' + x + ' ' + y + ')">' + g + '</g>' : g;
  }
  // surge protective device tapped from a horizontal wire at (x,y) down to earth
  function spd(x, y, label, compact) {
    if (compact) {
      return dot(x, y) + ln(x, y, x, y + 2.5) + rc(x - 1.8, y + 2.5, 3.6, 5, { w: 0.4 })
        + '<path d="M' + (x - 1.1) + ' ' + (y + 3.5) + ' L' + (x + 1.1) + ' ' + (y + 3.5) + ' L' + x + ' ' + (y + 6.6) + ' Z" fill="none" stroke="' + INK + '" stroke-width="0.35"/>'
        + ln(x, y + 7.5, x, y + 8.6) + ln(x - 2, y + 8.6, x + 2, y + 8.6) + ln(x - 1.2, y + 9.7, x + 1.2, y + 9.7) + (label ? tx(x + 3, y + 6.2, label, { s: 1.9 }) : '');
    }
    return dot(x, y) + ln(x, y, x, y + 4) + rc(x - 2.2, y + 4, 4.4, 7, { w: 0.4 })
      + '<path d="M' + (x - 1.4) + ' ' + (y + 5.2) + ' L' + (x + 1.4) + ' ' + (y + 5.2) + ' L' + x + ' ' + (y + 9.4) + ' Z" fill="none" stroke="' + INK + '" stroke-width="0.4"/>'
      + ln(x, y + 11, x, y + 13) + earth(x, y + 13) + (label ? tx(x + 3.6, y + 8.4, label, { s: 2 }) : '');
  }
  function sun(x, y, r) { r = r || 2.2; var s = '<circle cx="' + x + '" cy="' + y + '" r="' + r + '" fill="none" stroke="' + INK + '" stroke-width="0.4"/>'; for (var i = 0; i < 8; i++) { var a = i * Math.PI / 4; s += ln(x + Math.cos(a) * r * 1.45, y + Math.sin(a) * r * 1.45, x + Math.cos(a) * r * 2, y + Math.sin(a) * r * 2, { w: 0.35 }); } return s; }
  function module(x, y, w, h) { return rc(x, y, w, h, { fill: '#eef2ff', w: 0.35 }) + ln(x, y + h, x + w, y, { w: 0.25, c: GREY }) + ln(x + w * 0.5, y, x + w * 0.5, y + h, { w: 0.15, c: GREY }); }
  function batt(x, y) { var s = ''; for (var b = 0; b < 3; b++) { var bx = x + b * 3.4; s += ln(bx, y - 3.2, bx, y + 3.2, { w: 0.7 }) + ln(bx + 1.4, y - 1.8, bx + 1.4, y + 1.8, { w: 0.4 }); } return s; }
  // conductor tag (rounded flag) centred on a wire
  function wtag(x, y, t) { var w = Math.max(6.4, t.length * 1.25 + 2); return rc(x - w / 2, y - 2, w, 4, { fill: '#fff', w: 0.35, rx: 1.6 }) + tx(x, y + 0.85, t, { s: 1.9, b: 1, a: 'middle' }); }
  function ticks(x, y, n) { var s = ''; for (var i = 0; i < n; i++) s += ln(x - 1 + i * 1.3, y + 1.4, x + 0.6 + i * 1.3, y - 1.4, { w: 0.35 }); return s; }
  function inverterBox(x, y, w, h) { return rc(x, y, w, h, { fill: LIGHT, w: 0.8 }) + ln(x, y + h, x + w, y, { w: 0.25, c: GREY }) + tx(x + 3, y + 7.5, '=', { s: 7, b: 1 }) + tx(x + w - 7.5, y + h - 2.5, '~', { s: 7, b: 1 }); }
  function statusText(st) { return st === 'pass' ? 'PASS' : st === 'review' ? 'REVIEW' : st === 'input' ? 'INPUT REQ.' : st === 'info' ? 'INFO' : '—'; }
  function statusColour(st) { return st === 'pass' ? GREEN : st === 'review' ? AMBER : st === 'input' ? BLUE : GREY; }

  /* table: cols = widths; rows = arrays of strings or {t, c, b}; returns {svg, h} */
  function table(x, y, cols, head, rows, o) {
    o = o || {};
    var fs = o.fs || 2, rh = o.rh || 4.4, hh = o.hh || 5, w = 0, s = '', i;
    for (i = 0; i < cols.length; i++) w += cols[i];
    s += rc(x, y, w, hh, { fill: '#e5e7eb', w: 0.35 });
    var cx = x;
    head.forEach(function (h, i) { s += tx(cx + 1.1, y + hh - 1.6, fitW(h, cols[i] - 1.2, fs * 0.92), { s: fs * 0.92, b: 1 }); cx += cols[i]; });
    rows.forEach(function (r, ri) {
      var yy = y + hh + ri * rh, xx = x;
      s += rc(x, yy, w, rh, { w: 0.2, fill: (o.zebra && ri % 2) ? '#f9fafb' : 'none' });
      r.forEach(function (cell, ci) {
        var cobj = (cell && typeof cell === 'object') ? cell : { t: cell };
        s += tx(xx + 1.1, yy + rh - 1.3, fitW(cobj.t, cols[ci] - 1.4, fs), { s: fs, b: cobj.b, c: cobj.c });
        xx += cols[ci];
      });
    });
    var bottom = y + hh + rows.length * rh; cx = x;
    for (i = 0; i < cols.length - 1; i++) { cx += cols[i]; s += ln(cx, y, cx, bottom, { w: 0.2 }); }
    s += rc(x, y, w, bottom - y, { w: 0.4 });
    return { svg: s, h: bottom - y };
  }
  function heading(x, y, t, sub) { return tx(x, y, t, { s: 3, b: 1 }) + ln(x, y + 1.2, x + Math.min(150, t.length * 1.85 + 4), y + 1.2, { w: 0.6 }) + (sub ? tx(x, y + 4.6, sub, { s: 1.9, c: GREY }) : ''); }

  /* ── model: everything the sheets draw, computed once ───────── */
  function model(cfg, opts) {
    opts = opts || {};
    var c = Object.assign({}, cfg);
    var inp = opts.inputs || loadInputs();
    var doc = (typeof document !== 'undefined') ? document : null;
    c.address = inp.project.address || ((doc && doc.getElementById('cli-address')) ? doc.getElementById('cli-address').value : '') || '';
    c.refNo = opts.refNo || ((typeof currentQuoteRef !== 'undefined' && currentQuoteRef) ? currentQuoteRef : 'DRAFT');
    c.sInvKwN = +c.sInvKw || 0;
    var mpptOv = opts.mpptOverride != null ? opts.mpptOverride : (parseInt((doc && doc.getElementById('sys-mppt-override') || {}).value) || 0);
    var E = FDGElec.design({ sInvKw: c.sInvKwN, invQty: c.invQ, panels: c.panels, phase: c.phase, V_AC: c.V_AC, V_DC_BAT: c.V_DC_BAT, batQ: c.batQ, mpptOverride: mpptOv,
      vocColdModule: FDGElec.vocColdPerModule(inp.module.voc, inp.module.bVoc, inp.site.tMin) });
    var sets = (c.panelsByMppt && c.panelsByMppt.length) ? c.panelsByMppt : E.panelsPerSet;
    // PV DC device voltage on the strings actually drawn (same as E.panelsPerSet in the app)
    if (sets.length) { E.stringVocCold = Math.max.apply(null, sets) * E.vocColdModule; E.vdcPvRating = FDGElec.PV_DC_V_STEPS.filter(function (v) { return v >= E.stringVocCold - 1e-9; })[0] || FDGElec.PV_DC_V_STEPS[FDGElec.PV_DC_V_STEPS.length - 1]; }

    var mod = Object.assign({}, inp.module);
    mod.impDerived = false;
    if (FDGElec.num(mod.imp) == null && FDGElec.num(mod.vmp)) { mod.imp = c.panelW / FDGElec.num(mod.vmp); mod.impDerived = true; }
    var strings = sets.map(function (n) { return FDGElec.stringCheck(n, mod, inp.inverter, inp.site); });

    var hyb = c.isHybrid, gt = c.isGridTie, off = c.isOffGrid;
    var acSys = c.phase === 3 ? 'ac3' : 'ac1';
    var acComb = E.acA * c.invQ;
    var circuits = [];
    // Conductor selection (FDGElec.sizeConductor, PEC tables): OCPD of the circuit, ambient, conductors in the raceway,
    // voltage-drop minimum. An entered size is checked against the selection instead of replacing it.
    var cond = inp.cond, ccAc = c.phase === 3 ? 3 : 2;
    function addC(o) {
      o.vd0 = FDGElec.vdrop({ I: o.I, L: o.L, V: o.V, A: null, sys: o.sys, limitPct: o.lim });
      o.sel = FDGElec.sizeConductor({ ocpd: o.ocpd, iReq: o.iReq, ambient: o.amb, ccc: o.ccc, vdMin: o.vd0.aMin });
      o.Asel = o.sel.size != null ? o.sel.size * (o.sel.sets || 1) : null;
      o.useA = o.A || o.Asel;
      o.vd = FDGElec.vdrop({ I: o.I, L: o.L, V: o.V, A: o.useA, sys: o.sys, limitPct: o.lim });
      o.ampOk = o.Asel != null && (!o.A || o.A >= o.Asel - 1e-9);
      o.egc = FDGElec.egcSize(o.ocpd, o.A || o.sel.size);
      o.status = !o.ampOk ? 'review' : o.vd.status;
      circuits.push(o);
    }
    var pvA = FDGElec.num(inp.sizes.pv);
    strings.forEach(function (s, i) {
      addC({ tag: 'W1.' + (i + 1), from: 'PV string S' + (i + 1), to: 'JB-1 → INV-1 PV input ' + (i + 1), sys: 'dc', sysL: 'DC',
        V: s.vmpStc, I: FDGElec.num(mod.imp) || 0, iReq: s.iReq, L: +inp.runs.pv, A: pvA, lim: +inp.vd.dc,
        ocpd: E.dcPvBr, amb: cond.ambRoof, ccc: cond.pvShared ? 2 * strings.length : 2,
        cable: pvA ? '2 × ' + pvA + ' mm² PV wire' : 'TBS', src: (pvA === 6 ? 'BOM: PV Wire 6 mm²' : (pvA ? 'entered' : '')) });
    });
    if (c.batQ > 0) addC({ tag: 'W2', from: 'Battery bank' + (E.needBusbar ? ' busbar' : ''), to: 'CB-BAT → INV-1 battery port', sys: 'dc', sysL: 'DC',
      V: c.V_DC_BAT, I: E.dcBatA, iReq: E.dcBatA * 1.25, L: +inp.runs.bat, A: FDGElec.num(inp.sizes.bat), lim: +inp.vd.dc,
      ocpd: E.dcBatMain, amb: cond.ambIn, ccc: 2 });
    var invOutTo = hyb ? 'ATS-1 normal (N)' : 'MDP';
    addC({ tag: 'W3', from: 'INV-1 AC ' + (hyb ? 'load' : 'output') + (c.invQ > 1 ? ' (combined, ' + c.invQ + ' units)' : ''), to: invOutTo, sys: acSys, sysL: c.phase === 3 ? 'AC 3Ø' : 'AC 1Ø',
      V: c.V_AC, I: acComb, iReq: acComb * 1.25, L: +inp.runs.inv, A: FDGElec.num(inp.sizes.inv), lim: +inp.vd.ac,
      ocpd: c.invQ > 1 ? E.mainAcBr : E.acBr, amb: cond.ambIn, ccc: ccAc });
    if (!off) addC({ tag: 'W4', from: 'Utility service (CB-GRID)', to: hyb ? 'ATS-1 reserve (R) + INV-1 AC line' : 'MDP', sys: acSys, sysL: c.phase === 3 ? 'AC 3Ø' : 'AC 1Ø',
      V: c.V_AC, I: acComb, iReq: acComb * 1.25, L: +inp.runs.grid, A: FDGElec.num(inp.sizes.grid), lim: +inp.vd.ac,
      ocpd: E.gridIso, amb: cond.ambIn, ccc: ccAc });
    if (hyb) addC({ tag: 'W5', from: 'ATS-1 output', to: 'MDP', sys: acSys, sysL: c.phase === 3 ? 'AC 3Ø' : 'AC 1Ø',
      V: c.V_AC, I: acComb, iReq: acComb * 1.25, L: +inp.runs.mdp, A: FDGElec.num(inp.sizes.mdp), lim: +inp.vd.ac,
      ocpd: E.gridIso, amb: cond.ambIn, ccc: ccAc });
    circuits.forEach(function (k) {
      if (k.A) { if (!k.cable) k.cable = k.A + ' mm² Cu (entered)'; }
      else if (k.sel.size != null) k.cable = (k.sel.sets > 1 ? k.sel.sets + ' sets × ' : '') + k.sel.size + ' mm² Cu THHN/THWN-2';
      else k.cable = 'TBS — above table';
    });
    var cOf = function (tag) { for (var i = 0; i < circuits.length; i++) if (circuits[i].tag === tag) return circuits[i]; return null; };

    // available fault current and breaking capacity (FDGElec.faultKa / kaRating)
    var fi = inp.fault, w4 = cOf('W4'), fault = { confirmed: !!fi.confirmed, kva: fi.kva, z: fi.z };
    fault.gridKa = off ? null : FDGElec.faultKa({ kva: fi.kva, zPct: fi.z, V: c.V_AC, phase: c.phase });
    fault.mdpKa = off ? null : FDGElec.faultKa({ kva: fi.kva, zPct: fi.z, V: c.V_AC, phase: c.phase, runs: w4 ? [{ L: w4.L, A: w4.useA }] : [] });
    fault.acSel = off ? FDGElec.KA_STD[0] : FDGElec.kaRating(fault.mdpKa);
    fault.gridSel = off ? null : FDGElec.kaRating(fault.gridKa);
    fault.batKa = c.batQ > 0 && FDGElec.num(fi.batKa) != null ? FDGElec.num(fi.batKa) * c.batQ : null;
    fault.batSel = fault.batKa != null ? FDGElec.kaRating(fault.batKa) : null;
    fault.pvKa = (FDGElec.num(mod.isc) || E.pvIscA) * 1.25 / 1000;     // one string per PV input: fault limited to 1.25 × Isc
    fault.pvSel = FDGElec.KA_STD[0];

    // grounding: equipment grounding (Table 2.50.6.13) and grounding electrode conductor (Table 2.50.3.17, rod ≤ 14 mm²)
    var svc = off ? cOf('W3') : w4;
    var grd = { svcA: svc ? svc.useA : null, pvEgc: FDGElec.egcSize(E.dcPvBr, null), bomCu: 14 };
    grd.gec = FDGElec.gecSize(grd.svcA, true);
    grd.egcMax = circuits.reduce(function (t, k) { return k.egc != null && k.egc > t ? k.egc : t; }, 0);

    var roof = opts.roof !== undefined ? opts.roof : ((typeof window !== 'undefined' && window.FDGRoof && window.FDGRoof.layout) ? safe(function () { return window.FDGRoof.layout(); }) : null);
    var railField = (typeof document !== 'undefined' && document.getElementById) ? document.getElementById('sys-rail-rows') : null;
    var rrSel = +(opts.railsPerRun || (railField ? railField.value : 2)) === 3 ? 3 : 2;
    var lay = roofAnalysis(roof, sets, rrSel);
    // same run basis as the quotation BOM (entered runs → roof layout → estimate)
    var runField = (typeof document !== 'undefined' && document.getElementById) ? document.getElementById('sys-mount-runs') : null;
    var mr = opts.mountRuns !== undefined ? opts.mountRuns
      : FDGElec.mountRuns(c.panels, { override: runField ? runField.value : '', layoutRuns: lay.has ? lay.segList : null });
    var mount = FDGElec.mounting(c.panels, mr.runs, rrSel);
    mount.source = mr.source; mount.note = mr.note;
    var bom = opts.bom !== undefined ? opts.bom : ((typeof getBOMSystemState === 'function') ? safe(getBOMSystemState) : null);

    var m = { c: c, E: E, inp: inp, mod: mod, sets: sets, strings: strings, circuits: circuits, fault: fault, grd: grd, roof: roof, lay: lay, mount: mount, bom: bom,
      hyb: hyb, gt: gt, off: off, acComb: acComb };
    m.checks = designChecks(m);
    m.counts = { pass: 0, review: 0, input: 0 };
    m.checks.forEach(function (k) { if (m.counts[k.status] != null) m.counts[k.status]++; });
    m.sheets = SHEETS;
    return m;
  }
  function safe(fn) { try { return fn(); } catch (e) { return null; } }

  /* roof layout → string assignment, rows/segments for mounting estimate */
  function roofAnalysis(roof, sets, rr) {
    rr = rr === 3 ? 3 : 2;
    if (!roof || !roof.panels || !roof.panels.length) return { has: false, n: 0, rows: 0, segs: 0, segList: [], railM: 0, endClamps: 0, midClamps: 0, assign: [], multiFace: [] };
    var LR = FDGElec.layoutRows(roof), rows = LR.rows, segList = LR.segList, segLen = LR.segLen, segs = segList.length;
    // proposed stringing: row order (top→bottom per plane), left→right
    var order = []; rows.forEach(function (r) { r.items.forEach(function (q) { order.push(q); }); });
    var assign = new Array(roof.panels.length), si = 0, used = 0, spans = {};
    order.forEach(function (q, k) {
      while (si < sets.length && used >= sets[si]) { si++; used = 0; }
      if (si < sets.length) { assign[q.i] = { s: si, k: used + 1 }; used++; (spans[si] = spans[si] || {})[q.pi] = 1; }
    });
    var multiFace = Object.keys(spans).filter(function (s) { return Object.keys(spans[s]).length > 1; }).map(function (s) { return +s; });
    return { has: true, n: roof.panels.length, rows: rows.length, segs: segs, segList: segList, railM: segLen * rr, endClamps: segs * 2 * rr, railsPerRun: rr,
      midClamps: segList.reduce(function (t, k) { return t + rr * Math.max(0, k - 1); }, 0), assign: assign, multiFace: multiFace };
  }

  /* ── design checks (one list for E-0 summary and E-4) ───────── */
  function designChecks(m) {
    var c = m.c, inp = m.inp, out = [];
    function add(area, text, status, ref) { out.push({ area: area, text: text, status: status, ref: ref || '' }); }
    add('Data', inp.module.confirmed ? 'Module electrical data confirmed against the purchased module datasheet' : 'Module electrical data are reference values for a 600 W class module — confirm against the purchased module datasheet', inp.module.confirmed ? 'pass' : 'review', 'E-2');
    var invMissing = ['vdcMax', 'mpptMin', 'mpptMax', 'iscMax'].filter(function (k) { return FDGElec.num(inp.inverter[k]) == null; });
    add('Data', invMissing.length ? 'Inverter DC input data not entered (' + invMissing.length + ' of 4 values) — enter from the inverter datasheet' : 'Inverter DC input data entered' + (inp.inverter.confirmed ? ' and confirmed' : ''), invMissing.length ? 'input' : (inp.inverter.confirmed ? 'pass' : 'review'), 'E-2');
    add('Data', inp.site.confirmed ? 'Design temperatures confirmed for the site (Tmin ' + inp.site.tMin + ' °C, Tcell max ' + inp.site.tCellMax + ' °C)' : 'Design temperatures are assumed (Tmin ' + inp.site.tMin + ' °C, Tcell max ' + inp.site.tCellMax + ' °C) — confirm for the site', inp.site.confirmed ? 'pass' : 'review', 'E-2');
    // string checks: worst status per check type
    var labels = {};
    m.strings.forEach(function (s, i) { s.checks.forEach(function (k) { var L = labels[k.id] = labels[k.id] || { label: k.label, worst: 'pass', bad: [] }; var rank = { pass: 0, input: 1, review: 2 }; if (rank[k.status] > rank[L.worst]) L.worst = k.status; if (k.status === 'review') L.bad.push('S' + (i + 1)); }); });
    Object.keys(labels).forEach(function (id) { var L = labels[id]; add('Strings', L.label + (L.bad.length ? ' — fails: ' + L.bad.join(', ') : ''), m.strings.length ? L.worst : 'input', 'E-2'); });
    // conductors
    m.circuits.forEach(function (k) {
      var sl = k.sel, selTxt = sl.size != null ? (sl.sets > 1 ? sl.sets + ' × ' : '') + sl.size + ' mm²' : 'above table';
      add('Conductors', k.tag + ' ' + k.from + ': ' + (sl.size != null ? 'needs ' + selTxt + ' by ' + sl.by + ' (OCPD ' + f(k.ocpd, 0) + ' A; 75 °C ' + f(sl.a75, 0) + ' A; 90 °C corrected ' + f(sl.aCorr, 1) + ' A)' : 'no single or 2–4 parallel size ≤ 150 mm² in the table — EE to select')
        + (k.A ? '; entered ' + k.A + ' mm²' + (k.ampOk ? '' : ' is smaller') : '; selected'), k.ampOk ? 'pass' : 'review', 'E-4');
      add('Conductors', k.tag + ' voltage drop ' + f(k.vd.pct, 2) + ' % (limit ' + f(k.lim, 1) + ' %) on ' + f(k.useA, 1) + ' mm²', k.useA ? k.vd.status : 'input', 'E-4');
    });
    add('Conductors', 'Conductor conditions ' + (inp.cond.confirmed ? 'confirmed' : 'assumed') + ': ambient roof ' + inp.cond.ambRoof + ' °C, indoor ' + inp.cond.ambIn + ' °C; PV strings ' + (inp.cond.pvShared ? 'share one raceway' : 'in separate raceways') + '; THHN/THWN-2 90 °C, terminals 75 °C', inp.cond.confirmed ? 'pass' : 'review', 'E-4');
    add('Conductors', 'Tables used: ' + FDGElec.PEC_SOURCE, 'review', 'E-4');
    add('Conductors', inp.runs.measured ? 'Cable run lengths measured on site' : 'Cable run lengths are assumed (PV ' + inp.runs.pv + ' m, battery ' + inp.runs.bat + ' m, inverter ' + inp.runs.inv + ' m, utility ' + inp.runs.grid + ' m) — measure on site', inp.runs.measured ? 'pass' : 'review', 'E-4');
    // DC/AC and inverter PV limit
    var acKw = c.sInvKwN * c.invQ, ratio = acKw > 0 ? c.pvKwp / acKw : null;
    var bm = m.bom;
    if (bm && bm.hasManufacturerMaxPv) add('Sizing', 'PV ' + f(c.pvKwp, 2) + ' kWp vs inverter max PV input ' + f(bm.manufacturerMaxPvTotalKw, 2) + ' kW' + (bm.hasVerifiedManufacturerMaxPv ? ' (verified register)' : ' (unverified register)'), c.pvKwp <= bm.manufacturerMaxPvTotalKw + 1e-9 ? (bm.hasVerifiedManufacturerMaxPv ? 'pass' : 'review') : 'review', 'E-3');
    else add('Sizing', 'DC/AC ratio ' + f(ratio, 2) + ' — no manufacturer max PV input on record for this inverter', 'input', 'E-3');
    // quoted devices vs topology
    if (m.gt) add('BOM', 'ATS is quoted on a grid-tie system — confirm it is needed or remove it from the BOM', 'review', 'E-4');
    if (m.off) add('BOM', 'Anti-islanding relay is quoted on an off-grid system — confirm it is needed or remove it from the BOM', 'review', 'E-4');
    var usedAc = m.hyb ? 4 : (m.gt ? 1 : 2);
    if (usedAc < 4) add('BOM', '4 AC breakers per inverter are quoted; this topology uses ' + usedAc + ' — ' + (4 - usedAc) + ' spare per inverter', 'review', 'E-4');
    // PV DC protection (PEC Art. 6.90 / 2.40): OCPD ≥ 1.25 × 1.25 × Isc, ≤ module max series fuse; voltage ≥ max PV voltage
    var iscM = FDGElec.num(inp.module.isc), fuse = FDGElec.num(inp.module.maxFuse);
    if (iscM != null) add('Protection', 'PV breaker ' + m.E.dcPvBr + ' A vs required ≥ ' + f(iscM * 1.5625, 1) + ' A (module Isc ' + f(iscM, 2) + ' A × 1.25 × 1.25)', m.E.dcPvBr >= iscM * 1.5625 - 1e-9 ? 'pass' : 'review', 'E-4');
    add('Protection', fuse != null ? 'PV breaker ' + m.E.dcPvBr + ' A vs module maximum series fuse rating ' + f(fuse, 0) + ' A' : 'Module maximum series fuse rating not entered — the PV breaker (' + m.E.dcPvBr + ' A) must not exceed it', fuse != null ? (m.E.dcPvBr <= fuse ? 'pass' : 'review') : 'input', 'E-4');
    var vocMax = m.strings.reduce(function (t, k) { return k.vocCold != null && k.vocCold > t ? k.vocCold : t; }, 0);
    add('Protection', vocMax > 0 ? 'PV DC devices rated ' + m.E.vdcPvRating + ' V DC vs highest string Voc at lowest temperature ' + f(vocMax, 0) + ' V' : 'PV DC device voltage rating (' + m.E.vdcPvRating + ' V DC) not checked — string Voc at lowest temperature not available', vocMax > 0 ? (vocMax <= m.E.vdcPvRating ? 'pass' : 'review') : 'input', 'E-2');
    var F = m.fault;
    if (!m.off) add('Protection', 'Available fault current: ' + f(F.gridKa, 1) + ' kA at the service, ' + f(F.mdpKa, 1) + ' kA at the MDP (transformer ' + F.kva + ' kVA, ' + F.z + ' % Z — ' + (F.confirmed ? 'confirmed' : 'assumed, confirm with the utility') + ')', F.gridKa == null ? 'input' : (F.confirmed ? 'pass' : 'review'), 'E-4');
    add('Protection', 'Breaking capacity selected: AC ' + f(F.acSel, 0) + ' kA' + (m.off ? ' (inverter-limited)' : '') + (F.gridSel ? ', CB-GRID ' + F.gridSel + ' kA' : '') + (c.batQ > 0 ? ', battery DC ' + (F.batSel ? F.batSel + ' kA (' + f(F.batKa, 1) + ' kA from ' + c.batQ + ' string' + (c.batQ > 1 ? 's' : '') + ')' : 'INPUT') : '') + ', PV DC ' + F.pvSel + ' kA (PV fault ≈ ' + f(F.pvKa * 1000, 1) + ' A)', (F.acSel && (!c.batQ || F.batSel)) ? (F.confirmed ? 'pass' : 'review') : 'input', 'E-4');
    if (c.batQ > 0) add('Protection', 'Battery short-circuit current ' + (F.confirmed ? '' : 'assumed ') + m.inp.fault.batKa + ' kA per string — confirm from the battery datasheet', F.confirmed ? 'pass' : 'review', 'E-4');
    var G = m.grd;
    add('Grounding', 'Grounding electrode conductor ≥ ' + f(G.gec, 1) + ' mm² Cu (Table 2.50.3.17 on ' + f(G.svcA, 1) + ' mm² service conductor; rod connection ≤ 14 mm², 2.50.3.17(a)); BOM ' + G.bomCu + ' mm² bare Cu', G.gec != null && G.bomCu >= G.gec ? 'pass' : 'review', 'E-4');
    add('Grounding', 'Equipment grounding conductors per Table 2.50.6.13 on each circuit OCPD (largest ' + f(G.egcMax, 1) + ' mm²; PV array ' + f(G.pvEgc, 1) + ' mm²) — EGC column, E-4', 'pass', 'E-4');
    // roof / mounting
    var L = m.lay;
    if (!L.has) add('Layout', 'No Rooftop Designer layout saved — S-1 shows no array layout; mounting is counted on ' + m.mount.runCount + ' run(s) (' + m.mount.note + ')', m.mount.source === 'entered' ? 'review' : 'input', 'S-1');
    else {
      add('Layout', 'Roof layout ' + L.n + ' panels vs quotation ' + c.panels + ' panels', L.n === c.panels ? 'pass' : 'review', 'S-1');
      if (L.multiFace.length) add('Layout', 'Proposed string(s) ' + L.multiFace.map(function (s) { return 'S' + (s + 1); }).join(', ') + ' span more than one roof face — check orientation mismatch', 'review', 'S-1');
      add('Mounting', 'End clamps: layout needs ' + L.endClamps + ' (' + L.segs + ' continuous runs × ' + (2 * L.railsPerRun) + '); quoted ' + m.mount.endClamps + ' (' + m.mount.note + ')', L.endClamps <= m.mount.endClamps ? 'pass' : 'review', 'S-1');
      add('Mounting', 'Mid clamps: layout needs ' + L.midClamps + '; quoted ' + m.mount.midClamps, L.midClamps <= m.mount.midClamps ? 'pass' : 'review', 'S-1');
      add('Mounting', 'Rail: layout needs about ' + f(L.railM, 1) + ' m (' + L.railsPerRun + ' rails per run, before cutting waste); quoted ' + m.mount.rails + ' × ' + m.mount.railLenM + ' m = ' + f(m.mount.rails * m.mount.railLenM, 1) + ' m', L.railM <= m.mount.rails * m.mount.railLenM ? 'pass' : 'review', 'S-1');
    }
    add('Approval', 'Design reviewed, signed and sealed by a licensed electrical engineer', 'review', 'All');
    return out;
  }

  /* ── frame, zones, title block ──────────────────────────────── */
  function frame() {
    var s = rc(5, 5, W - 10, H - 10, { w: 0.25 }) + rc(10, 10, W - 20, H - 20, { w: 0.9 });
    var zx = (W - 20) / 8, zy = (H - 20) / 6, i;
    for (i = 0; i < 8; i++) {
      var cx = 10 + zx * (i + 0.5);
      if (i) { s += ln(10 + zx * i, 5, 10 + zx * i, 10, { w: 0.25 }) + ln(10 + zx * i, H - 10, 10 + zx * i, H - 5, { w: 0.25 }); }
      s += tx(cx, 8.6, String(i + 1), { s: 2.2, a: 'middle', c: GREY }) + tx(cx, H - 6.4, String(i + 1), { s: 2.2, a: 'middle', c: GREY });
    }
    for (i = 0; i < 6; i++) {
      var cy = 10 + zy * (i + 0.5) + 0.8, L = 'ABCDEF'[i];
      if (i) { s += ln(5, 10 + zy * i, 10, 10 + zy * i, { w: 0.25 }) + ln(W - 10, 10 + zy * i, W - 5, 10 + zy * i, { w: 0.25 }); }
      s += tx(7.5, cy, L, { s: 2.2, a: 'middle', c: GREY }) + tx(W - 7.5, cy, L, { s: 2.2, a: 'middle', c: GREY });
    }
    return s + ln(TB, 10, TB, H - 10, { w: 0.9 });
  }
  function dwgNo(m, sheet) { return 'FDG-' + String(m.c.refNo).replace(/\s+/g, '') + '-' + sheet.no; }
  function titleBlock(m, sheet, idx, total) {
    var c = m.c, x = TB, w = W - 10 - TB, y = 10, s = '', inp = m.inp;
    function hline(yy) { s += ln(x, yy, x + w, yy, { w: 0.35 }); }
    function lab(xx, yy, t) { s += tx(xx, yy, t, { s: 1.7, c: GREY }); }
    s += tx(x + w / 2, y + 8.5, 'FDG SOLAR VISAYAS', { s: 4.6, b: 1, a: 'middle' }) + tx(x + w / 2, y + 12.6, 'SOLAR PV ENGINEERING · DESIGN · INSTALLATION', { s: 1.8, a: 'middle', c: GREY });
    y += 16; hline(y);
    lab(x + 1.6, y + 3, 'PROJECT');
    var proj = 'PROPOSED ' + f(c.pvKwp, 2) + ' kWp ' + (m.hyb ? 'HYBRID' : m.gt ? 'GRID-TIE' : 'OFF-GRID') + ' SOLAR PV SYSTEM' + (c.batQ > 0 ? ' WITH BATTERY STORAGE' : '');
    wrapW(proj, w - 3, 2.3, 0.72).slice(0, 3).forEach(function (t, i) { s += tx(x + 1.6, y + 6.6 + i * 3, t, { s: 2.3, b: 1 }); });
    y += 16; hline(y);
    lab(x + 1.6, y + 3, 'CLIENT'); s += tx(x + 1.6, y + 6.4, fitW(c.clientName, w - 3, 2.4), { s: 2.4 });
    lab(x + 1.6, y + 9.6, 'LOCATION');
    var loc = wrapW(c.address || 'Site address to be confirmed', w - 3, 2.1).slice(0, 2);
    loc.forEach(function (t, i) { s += tx(x + 1.6, y + 12.8 + i * 2.9, t, { s: 2.1, c: c.address ? INK : GREY }); });
    y += 19; hline(y);
    lab(x + 1.6, y + 3, 'SHEET TITLE');
    wrapW(sheet.title.toUpperCase(), w - 3, 3, 0.72).slice(0, 3).forEach(function (t, i) { s += tx(x + 1.6, y + 7.4 + i * 3.8, t, { s: 3, b: 1 }); });
    y += 19; hline(y);
    // sheet number + drawing number
    s += ln(x + w * 0.42, y, x + w * 0.42, y + 22, { w: 0.35 });
    lab(x + 1.6, y + 3, 'SHEET'); s += tx(x + w * 0.21, y + 15, sheet.no, { s: 8.5, b: 1, a: 'middle' });
    lab(x + w * 0.42 + 1.6, y + 3, 'SHEET'); s += tx(x + w * 0.42 + 1.6, y + 7.6, idx + ' OF ' + total, { s: 3, b: 1 });
    lab(x + w * 0.42 + 1.6, y + 11.4, 'SIZE / SCALE'); s += tx(x + w * 0.42 + 1.6, y + 15.4, 'A3 · ' + (sheet.scale || 'NTS'), { s: 2.2 });
    lab(x + w * 0.42 + 1.6, y + 18.6, 'REV.'); s += tx(x + w * 0.42 + 9, y + 18.8, c.revision || 'R1.0', { s: 2.2, b: 1 });
    y += 22; hline(y);
    lab(x + 1.6, y + 3, 'DRAWING NO.'); s += tx(x + 1.6, y + 6.8, fitW(dwgNo(m, sheet), w - 3, 2.4), { s: 2.4, b: 1 });
    y += 9; hline(y);
    // designed / drawn / checked / date
    [['DESIGNED', inp.project.preparedBy || '—'], ['DRAWN', 'FDG Solar plan set ' + VERSION], ['CHECKED', inp.project.checkedBy || ''], ['DATE', c.projDate || '']].forEach(function (r, i) {
      lab(x + 1.6, y + 3 + i * 4.4, r[0]); s += tx(x + 17, y + 3.1 + i * 4.4, fitW(r[1], w - 18.5, 2), { s: 2 });
    });
    y += 18; hline(y);
    // revision table
    var rt = table(x + 1, y + 1.5, [9, 13, 33, 9.5 + (w - 66.5)], ['REV', 'DATE', 'DESCRIPTION', 'BY'], [
      [c.revision || 'R1.0', fitW(c.projDate || '', 12, 1.7), 'Issued for engineer review', 'FDG'], ['', '', '', ''], ['', '', '', '']
    ], { fs: 1.7, rh: 3.6, hh: 3.8 });
    s += rt.svg; y += rt.h + 3; hline(y);
    // status stamp
    s += rc(x + 2.5, y + 2.5, w - 5, 17, { c: RED, w: 0.9 }) + rc(x + 3.6, y + 3.6, w - 7.2, 14.8, { c: RED, w: 0.3 });
    s += tx(x + w / 2, y + 9.6, STATUS_1, { s: 2.75, b: 1, c: RED, a: 'middle' }) + tx(x + w / 2, y + 15, STATUS_2, { s: 2.75, b: 1, c: RED, a: 'middle' });
    y += 22; hline(y);
    // engineer review block (blank on purpose)
    s += tx(x + 1.6, y + 3.6, 'ELECTRICAL ENGINEER REVIEW', { s: 2.1, b: 1 });
    var boxes = [['NAME', 7.5], ['PRC LICENSE NO. / PTR NO.', 7.5], ['SIGNATURE AND SEAL', 27], ['DATE', 7.5]], by = y + 5.5;
    boxes.forEach(function (b) { s += rc(x + 2, by, w - 4, b[1], { w: 0.3 }) + tx(x + 3, by + 2.6, b[0], { s: 1.6, c: GREY }); by += b[1] + 1.2; });
    // footer
    s += tx(x + 1.6, H - 15.6, 'Generated by FDG Solar ' + ((typeof window !== 'undefined' && window.fdgRev) ? safe(window.fdgRev) || '' : ''), { s: 1.6, c: GREY });
    s += tx(x + 1.6, H - 13.2, 'from quotation ' + clip(c.refNo, 30) + '. Design aid only:', { s: 1.6, c: GREY });
    s += tx(x + 1.6, H - 10.9, 'ratings, sizes and quantities need EE verification.', { s: 1.6, c: GREY });
    return s;
  }
  function sheetHead(t, sub) { return tx(14, 17, t, { s: 3.6, b: 1 }) + (sub ? tx(14, 21, sub, { s: 2, c: GREY }) : ''); }

  /* ══ E-0 COVER ════════════════════════════════════════════════ */
  function sheetE0(m) {
    var c = m.c, s = '', inp = m.inp;
    var typeName = m.hyb ? 'HYBRID (GRID-CONNECTED WITH BATTERY BACKUP)' : m.gt ? 'GRID-TIE' : 'OFF-GRID';
    s += tx(14, 26, 'ELECTRICAL PLANS', { s: 9, b: 1 });
    s += tx(14, 34, 'PROPOSED ' + f(c.pvKwp, 2) + ' kWp ' + (m.hyb ? 'HYBRID' : m.gt ? 'GRID-TIE' : 'OFF-GRID') + ' SOLAR PHOTOVOLTAIC SYSTEM', { s: 4.4, b: 1 });
    s += tx(14, 40, fitW(c.clientName + (c.address ? ' · ' + c.address : ''), 310, 3), { s: 3, c: GREY });
    s += ln(14, 44, 330, 44, { w: 0.8 });

    // project data
    s += heading(14, 52, 'PROJECT DATA');
    var rows = [
      ['Client', c.clientName], ['Location', c.address || 'To be confirmed'], ['Quotation reference', c.refNo], ['Date of issue', c.projDate],
      ['System type', typeName], ['PV array', c.panels + ' × ' + c.panelW + ' W = ' + f(c.pvKwp, 2) + ' kWp, ' + m.sets.length + ' PV input' + (m.sets.length > 1 ? 's' : '')],
      ['Inverter', (c.invQ > 1 ? c.invQ + ' × ' : '') + c.sInvKw + ' kW ' + c.invType], ['Inverter model', c.invClientDesc || 'Per quotation'],
      ['Energy storage', c.batQ > 0 ? c.batQ + ' × ' + (c.batSizeAh ? c.batSizeAh + ' Ah ' : '') + c.V_DC_BAT + ' V' + (c.batSizeAh ? ' = ' + f(c.batQ * c.batSizeAh * c.V_DC_BAT / 1000, 1) + ' kWh nominal' : '') : 'None'],
      ['Battery model', c.batQ > 0 ? (c.batClientDesc || 'Per quotation') : '—'],
      ['Supply / connection', (c.phase === 3 ? '3-phase, 4-wire' : '1-phase, 2-wire') + ', ' + c.V_AC + ' V, 60 Hz' + (m.off ? ' (no utility connection)' : ' — utility interconnection')],
      ['PV module', c.panelClientDesc || (c.panelW + ' W module, per quotation')],
      ['Rooftop layout', m.lay.has ? m.lay.n + ' panels on ' + (m.roof.planes.length) + ' roof face' + (m.roof.planes.length > 1 ? 's' : '') + (m.roof.site ? ' · ' + m.roof.site : '') : 'Not drawn in Rooftop Designer']
    ];
    var t = table(14, 56, [40, 120], ['ITEM', 'DATA'], rows.map(function (r) { return [{ t: r[0], b: 1 }, r[1]]; }), { fs: 2.1, rh: 5, hh: 5, zebra: 1 });
    s += t.svg;

    // codes and standards
    var y2 = 56 + t.h + 9;
    s += heading(14, y2, 'APPLICABLE CODES AND STANDARDS');
    var codes = [
      'Philippine Electrical Code (PEC) Part 1 — including Art. 2.40 overcurrent protection, Art. 2.50 grounding and bonding, Art. 3.10 conductors, Art. 4.80 storage batteries, Art. 6.90 solar photovoltaic systems and Art. 7.5 interconnected power production sources (confirm edition adopted by the local building official).',
      'Requirements of the distribution utility for interconnection and metering; ERC net-metering rules where applicable.',
      'IEC 62446-1 — PV systems: testing, documentation and maintenance (commissioning records).',
      'Equipment manufacturers\' installation manuals and datasheets.'
    ];
    var yy = y2 + 5;
    codes.forEach(function (cd, i) { wrapW((i + 1) + '. ' + cd, 158, 2.1).forEach(function (l, li) { s += tx(14 + (li ? 3 : 0), yy, l, { s: 2.1 }); yy += 3.2; }); yy += 0.8; });

    // sheet index
    s += heading(182, 52, 'SHEET INDEX');
    var idx = table(182, 56, [14, 44, 76, 14], ['SHEET', 'DRAWING NO.', 'TITLE', 'REV'], m.sheets.map(function (sh) { return [{ t: sh.no, b: 1 }, dwgNo(m, sh), sh.title, c.revision || 'R1.0']; }), { fs: 2.1, rh: 5, hh: 5 });
    s += idx.svg;

    // check summary
    var y3 = 56 + idx.h + 9;
    s += heading(182, y3, 'DESIGN CHECK SUMMARY', 'Full list on E-4. Generated from the quotation and the design inputs.');
    var chips = [['pass', 'PASS'], ['review', 'REVIEW BY EE'], ['input', 'INPUT REQUIRED']], cx = 182;
    chips.forEach(function (ch) {
      var n = m.counts[ch[0]]; s += rc(cx, y3 + 7, 47, 14, { c: statusColour(ch[0]), w: 0.7, rx: 1.2 }) + tx(cx + 23.5, y3 + 15.4, String(n), { s: 6, b: 1, a: 'middle', c: statusColour(ch[0]) }) + tx(cx + 23.5, y3 + 19.4, ch[1], { s: 1.9, a: 'middle', c: statusColour(ch[0]), b: 1 });
      cx += 50.5;
    });
    var open = m.checks.filter(function (k) { return k.status !== 'pass'; }).slice(0, 9), y4 = y3 + 26;
    open.forEach(function (k) { s += tx(182, y4, '•', { s: 2, c: statusColour(k.status), b: 1 }) + tx(185, y4, fitW(k.text, 145, 1.95), { s: 1.95 }); y4 += 3.4; });

    // important note box
    var nb = 236;
    s += rc(14, nb, 316, 47, { c: RED, w: 0.6 });
    s += tx(18, nb + 6, 'IMPORTANT', { s: 3, b: 1, c: RED });
    var note = 'These drawings were generated by FDG Solar from quotation ' + c.refNo + ' and the design inputs shown on E-2 and E-4. They are FOR ELECTRICAL ENGINEER REVIEW and are NOT AN APPROVED DESIGN. They are not for permit, construction or energization until reviewed, completed, signed and sealed by a licensed electrical engineer, who is responsible for the final selection of conductors, protective device ratings (including breaking capacity), grounding, and compliance with the Philippine Electrical Code and utility requirements. Items marked REVIEW or INPUT REQUIRED must be resolved before issue.';
    var ny = nb + 11;
    wrapW(note, 305, 2.3).forEach(function (l) { s += tx(18, ny, l, { s: 2.3 }); ny += 3.5; });
    return s;
  }

  /* ══ E-1 NOTES, LEGEND, ABBREVIATIONS ═════════════════════════ */
  var NOTES = [
    ['GENERAL', [
      'All work shall comply with the Philippine Electrical Code (PEC) Part 1, the distribution utility\'s requirements, the local building official, and the equipment manufacturers\' installation instructions.',
      'These drawings are generated from the FDG quotation and the design inputs on E-2 and E-4. They are FOR ELECTRICAL ENGINEER REVIEW and NOT AN APPROVED DESIGN until signed and sealed by a licensed electrical engineer.',
      'Verify existing site conditions, dimensions, equipment ratings and quantities before installation. Report discrepancies to the engineer before proceeding.',
      'All equipment shall be new, listed or certified for its use, and rated for the voltage, current and environment (outdoor, rooftop, temperature) of its location.'
    ]],
    ['PV ARRAY AND DC SYSTEM', [
      'Module, string and inverter data used in the calculations are listed on E-2. Confirm them against the datasheets of the equipment actually supplied and recalculate if they differ.',
      'String open-circuit voltage at the lowest expected temperature shall not exceed the inverter maximum DC input voltage (E-2).',
      'PV source conductors shall be PV-rated, UV-resistant, double-insulated cable, supported along their length and protected from mechanical damage and sharp edges.',
      'Use connectors of the same manufacturer and type at each mated PV connection. Do not intermate different brands.',
      'Each PV input shall have the DC circuit breaker and Type 2 DC surge protective device shown, in an enclosure rated for the location. Identify polarity (+/−) at every termination.',
      'Label PV DC enclosures, disconnects and the inverter with a warning that PV conductors remain energized in daylight.'
    ]],
    ['ENERGY STORAGE', [
      'Install, ventilate and protect batteries per the battery manufacturer\'s manual and PEC requirements for storage batteries. Keep battery DC conductors as short as practicable.',
      'Battery DC breakers shall be DC-rated with breaking capacity not less than the battery\'s available short-circuit current (confirm with the battery manufacturer).'
    ]],
    ['AC SYSTEM AND INTERCONNECTION', [
      'Interconnection with the utility shall follow the distribution utility\'s requirements, including the net-metering application where applicable. Utility metering is by the utility.',
      'The inverter shall stop energizing the utility on loss of utility supply (anti-islanding).',
      'Breaking capacity (kA) of every protective device shall be not less than the available fault current at its point of installation. Selected ratings and the fault-current basis are on E-4; the utility transformer data and the battery short-circuit current shall be confirmed.',
      'Where an ATS is used, it shall prevent paralleling of the inverter output and the utility supply.'
    ]],
    ['GROUNDING AND BONDING', [
      'Bond module frames, mounting rails, metallic enclosures, inverter and battery enclosures and SPD earth terminals to the equipment grounding system and the grounding electrode (PEC Art. 2.50).',
      'Measure and record the grounding electrode resistance at commissioning.'
    ]],
    ['CONDUCTORS', [
      'Conductors are copper THHN/THWN-2 (PV strings: PV wire). Sizes on E-4 are selected for ampacity with temperature and grouping correction, overcurrent protection and voltage drop from the PEC tables; equipment grounding and grounding electrode conductors per Art. 2.50. Short-circuit withstand of conductors shall be verified by the electrical engineer.'
    ]],
    ['TESTING AND HANDOVER', [
      'Before energizing: verify polarity, measure each string\'s open-circuit voltage and short-circuit current, insulation resistance and continuity of protective conductors, and record results (IEC 62446-1 forms).',
      'Commission the inverter, battery and ATS per the manufacturers\' procedures. Hand over warning labels, test records and as-built drawings.'
    ]]
  ];
  function sheetE1(m) {
    var s = sheetHead('GENERAL NOTES, SYMBOLS LEGEND AND ABBREVIATIONS');
    var colX = [14, 122], colW = 102, x = colX[0], y = 28, col = 0, n = 1, fs = 2.05, lh = 3.05;
    NOTES.forEach(function (sec) {
      var need = 6 + sec[1].reduce(function (t, nt) { return t + wrapW(nt, colW - 6, fs).length * lh + 1; }, 0);
      if (y + Math.min(need, 30) > 280 && col === 0) { col = 1; x = colX[1]; y = 28; }
      s += tx(x, y, sec[0], { s: 2.4, b: 1 }); y += 4.2;
      sec[1].forEach(function (nt) {
        var lines = wrapW(nt, colW - 6, fs);
        s += tx(x, y, n + '.', { s: fs, b: 1 });
        lines.forEach(function (l) { s += tx(x + 5, y, l, { s: fs }); y += lh; });
        y += 1; n++;
        if (y > 281 && col === 0) { col = 1; x = colX[1]; y = 28; }
      });
      y += 2.2;
    });
    // legend
    var lx = 232, ly = 28;
    s += rc(lx - 2, 22, 100, 160, { w: 0.4 });
    s += tx(lx, ly, 'SYMBOLS LEGEND', { s: 2.6, b: 1 }); ly += 6;
    var items = [
      [function (x, y) { return module(x - 6, y - 3, 12, 6); }, 'PV module / PV array'],
      [function (x, y) { return cb(x, y); }, 'Circuit breaker (AC or DC as noted)'],
      [function (x, y) { return ln(x - 6, y, x + 6, y) + spd(x, y, '', true); }, 'Surge protective device (SPD), Type 2'],
      [function (x, y) { return inverterBox(x - 6, y - 4.5, 12, 9); }, 'Inverter (DC/AC)'],
      [function (x, y) { return batt(x - 3.4, y); }, 'Battery / battery bank'],
      [function (x, y) { return circ(x, y, 3.6) + tx(x, y + 1, 'kWh', { s: 1.8, b: 1, a: 'middle' }); }, 'Utility kWh meter (by utility)'],
      [function (x, y) { return rc(x - 6, y - 3.5, 12, 7, { fill: LIGHT }) + tx(x, y + 1, 'ATS', { s: 2, b: 1, a: 'middle' }); }, 'Automatic transfer switch'],
      [function (x, y) { return rc(x - 6, y - 3.5, 12, 7, { fill: LIGHT }) + ln(x - 4, y - 2.5, x - 4, y + 2.5, { w: 0.9 }); }, 'Distribution panel / panelboard'],
      [function (x, y) { return earth(x, y - 2.5); }, 'Grounding electrode / earth'],
      [function (x, y) { return ln(x - 6, y, x + 6, y, { c: GREEN, w: 0.6, d: '2 1' }); }, 'Equipment grounding / bonding conductor'],
      [function (x, y) { return ln(x - 6, y, x + 6, y, { w: 0.6 }) + ticks(x - 1, y, 2); }, 'Power conductor (ticks = no. of conductors)'],
      [function (x, y) { return ln(x - 6, y, x + 6, y) + wtag(x, y, 'W3'); }, 'Conductor tag — see schedule E-4'],
      [function (x, y) { return rc(x - 6, y - 3.5, 12, 7, { d: '1.4 0.9', w: 0.4 }); }, 'Enclosure / by others (dashed)'],
      [function (x, y) { return dot(x, y) + ln(x - 6, y, x + 6, y) + ln(x, y, x, y + 3); }, 'Junction (dot) — crossing without dot is not connected']
    ];
    items.forEach(function (it) { s += it[0](lx + 8, ly) + tx(lx + 19, ly + 0.8, it[1], { s: 2 }); ly += 10.2; });
    // abbreviations
    var ab = [['AC', 'Alternating current'], ['ATS', 'Automatic transfer switch'], ['CB', 'Circuit breaker'], ['DC', 'Direct current'], ['EE', 'Electrical engineer'],
      ['EGC', 'Equipment grounding conductor'], ['Imp / Isc', 'Module current at max power / short circuit'], ['INV', 'Inverter'], ['JB', 'Junction / protection box'],
      ['kWp', 'Kilowatt peak (STC)'], ['MDP', 'Main distribution panel'], ['MPPT', 'Maximum power point tracker'], ['NTS', 'Not to scale'], ['PEC', 'Philippine Electrical Code'],
      ['SPD', 'Surge protective device'], ['STC', 'Standard test conditions (1000 W/m², 25 °C)'], ['TBS', 'To be selected (by EE)'], ['VD', 'Voltage drop'],
      ['Voc / Vmp', 'Module voltage open circuit / at max power']];
    var ay = 190;
    s += tx(lx, ay, 'ABBREVIATIONS', { s: 2.6, b: 1 }); ay += 4.5;
    ab.forEach(function (a, i) { var xx = lx + (i >= 10 ? 50 : 0), yy = ay + (i % 10) * 4.2; s += tx(xx, yy, a[0], { s: 1.95, b: 1 }) + tx(xx + 14, yy, fitW(a[1], 35, 1.85), { s: 1.85 }); });
    return s;
  }

  /* ══ E-2 PV STRING WIRING + STRING CALCULATION ═══════════════ */
  function sheetE2(m) {
    var c = m.c, E = m.E, inp = m.inp, s = sheetHead('PV STRING WIRING DIAGRAM AND STRING CALCULATION', 'One string per PV input (BOM: one DC breaker and one DC SPD per input). Module chain not to scale.');
    var n = Math.max(1, m.sets.length), top = 30, bottom = 270, pitch = Math.min(46, (bottom - top) / n), invX = 196, invW = 26;
    var jbX = 132, jbW = 50;
    s += rc(jbX, top - 4, jbW, n * pitch + 2, { d: '1.6 1', w: 0.45 }) + tx(jbX + jbW / 2, top - 5.4, 'JB-1 PV DC PROTECTION BOX', { s: 1.9, b: 1, a: 'middle' });
    s += inverterBox(invX, top - 4, invW, n * pitch + 2) + tx(invX + invW / 2, top - 5.4, 'INV-1', { s: 2.2, b: 1, a: 'middle' });
    s += tx(invX + invW / 2, top + n * pitch + 2.6, fitW(c.invClientDesc || c.invType, 60, 1.8), { s: 1.8, a: 'middle', c: GREY });
    for (var i = 0; i < n; i++) {
      var cy = top + pitch * (i + 0.5), k = m.sets[i] || 0, st = m.strings[i];
      // module chain
      var shown = k <= 8 ? k : 6, mw = 8.4, mh = 5.6, gap = 2.6, x0 = 18;
      s += tx(16, cy - mh / 2 - 2.6, 'STRING S' + (i + 1) + ' → PV INPUT ' + (i + 1) + ' · ' + k + ' × ' + c.panelW + ' W IN SERIES · ' + f(k * c.panelW / 1000, 2) + ' kWp', { s: 1.95, b: 1 });
      var xs = [];
      for (var j = 0; j < shown; j++) {
        var mx = x0 + j * (mw + gap);
        if (k > 8 && j === 4) { s += tx(mx + mw / 2, cy + 0.9, '· · ·', { s: 2.4, a: 'middle', b: 1 }); xs.push(null); continue; }
        s += module(mx, cy - mh / 2, mw, mh);
        var label = (k > 8 && j === 5) ? String(k) : String(j + 1 + (k > 8 && j > 4 ? k - 6 : 0));
        s += tx(mx + mw / 2, cy + mh / 2 + 2.4, label, { s: 1.6, a: 'middle', c: GREY });
        xs.push(mx);
      }
      // series links
      for (j = 0; j < shown - 1; j++) { var a = x0 + j * (mw + gap) + mw, b = a + gap; s += ln(a, cy, b, cy, { w: 0.4 }); }
      var chainEnd = x0 + (shown - 1) * (mw + gap) + mw, chainStart = x0;
      // + from chain end, − from chain start (routed below)
      var yP = cy - 1.2, yN = cy + 1.2, yLow = cy + mh / 2 + 4;
      s += pl([[chainEnd, yP], [jbX + 4, yP]], { w: 0.5 }) + tx(chainEnd + 1, yP - 0.8, '+', { s: 2, b: 1, c: RED });
      s += pl([[chainStart, cy], [chainStart - 1.6, cy], [chainStart - 1.6, yLow], [jbX + 1.5, yLow], [jbX + 1.5, yN], [jbX + 4, yN]], { w: 0.5 }) + tx(chainStart - 3.6, cy - 0.8, '−', { s: 2.2, b: 1 });
      // conductor tag on + run
      s += wtag(118, yP, 'W1.' + (i + 1));
      // inside JB: 2P DC breaker and SPD
      s += ln(jbX + 4, yP, jbX + 18, yP) + ln(jbX + 4, yN, jbX + 18, yN);
      s += cb(jbX + 24, yP) + ln(jbX + 18, yN, jbX + 30, yN, { w: 0.5 }) + ln(jbX + 24.6, yP - 2.4, jbX + 24.6, yN, { w: 0.25, d: '0.8 0.6' });
      s += tx(jbX + 24, yP - 6.2, 'CB-PV' + (i + 1) + ' · ' + E.dcPvBr + ' A 2P ' + E.vdcPvRating + ' V DC', { s: 1.75, a: 'middle' });
      s += ln(jbX + 30, yP, invX, yP) + ln(jbX + 30, yN, invX, yN);
      var compact = pitch < 24;
      s += spd(jbX + 38, yN, 'SPD-DC' + (i + 1), compact);
      s += tx(invX + 2, yP + 0.7, '+', { s: 1.8, b: 1, c: RED }) + tx(invX + 2, yN + 1.6, '−', { s: 1.9, b: 1 }) + tx(invX + 5, cy + 0.6, 'PV' + (i + 1), { s: 1.9, b: 1 });
      // per-string data line
      if (st) s += tx(16, cy + mh / 2 + 7.4 + (pitch >= 26 ? 0 : -1), 'Voc ' + f(st.vocStc, 0) + ' V (STC) · ' + f(st.vocCold, 0) + ' V at ' + inp.site.tMin + ' °C · Vmp ' + f(st.vmpHot, 0) + '–' + f(st.vmpCold, 0) + ' V · Isc ' + f(st.isc, 2) + ' A', { s: 1.7, c: GREY });
    }
    // right column: data tables
    var x = 228, y = 28, fs = 1.95, tw = [44, 58];
    function kv(title, rows, note) {
      s += tx(x, y, title, { s: 2.4, b: 1 });
      var t = table(x, y + 1.6, tw, ['PARAMETER', 'VALUE'], rows, { fs: fs, rh: 4.1, hh: 4.4 }); s += t.svg; y += t.h + 2.4;
      if (note) { wrapW(note, 100, 1.7).forEach(function (l) { s += tx(x, y + 1.4, l, { s: 1.7, c: GREY, i: 1 }); y += 2.6; }); }
      y += 3.6;
    }
    function v(val, unit, d) { var nv = FDGElec.num(val); return nv == null ? { t: 'INPUT REQUIRED', c: BLUE, b: 1 } : f(nv, d == null ? 2 : d) + (unit ? ' ' + unit : ''); }
    var md = inp.module;
    kv('MODULE DATA (STC)', [
      ['Model', fitW(md.model, 56, fs)], ['Pmax', c.panelW + ' W'], ['Voc', v(md.voc, 'V')], ['Vmp', v(md.vmp, 'V')], ['Isc', v(md.isc, 'A')],
      ['Imp', m.mod.impDerived ? f(m.mod.imp, 2) + ' A (Pmax ÷ Vmp)' : v(md.imp, 'A')], ['Temp. coeff. Voc', v(md.bVoc, '%/°C')], ['Temp. coeff. Vmp', md.gVmp !== '' ? f(+md.gVmp, 2) + ' %/°C (≈ Pmax coeff.)' : { t: 'INPUT REQUIRED', c: BLUE, b: 1 }]
    ], md.confirmed ? 'Confirmed against the purchased module datasheet.' : 'Reference values for a 600 W class module (Voc, Isc and Voc coefficient from published datasheets; Vmp not confirmed). Confirm against the module actually supplied.');
    var iv = inp.inverter;
    kv('INVERTER DC INPUT DATA', [
      ['Model', fitW(iv.model || c.invClientDesc || '—', 56, fs)], ['Max DC input voltage', v(iv.vdcMax, 'V', 0)], ['MPPT voltage range', (FDGElec.num(iv.mpptMin) != null && FDGElec.num(iv.mpptMax) != null) ? f(+iv.mpptMin, 0) + ' – ' + f(+iv.mpptMax, 0) + ' V' : { t: 'INPUT REQUIRED', c: BLUE, b: 1 }],
      ['Max input Isc per MPPT', v(iv.iscMax, 'A', 1)], ['PV inputs used', String(m.sets.length) + ' (BOM)']
    ], 'Enter from the inverter datasheet in Design inputs. Without them the string checks cannot pass.');
    kv('SITE DESIGN TEMPERATURES', [['Lowest ambient (cold Voc)', inp.site.tMin + ' °C'], ['Highest cell temperature (hot Vmp)', inp.site.tCellMax + ' °C']],
      inp.site.confirmed ? 'Confirmed for the site.' : 'Assumed values — confirm for the site.');
    // string table
    s += tx(x, y, 'STRING CALCULATION', { s: 2.4, b: 1 });
    var rows = m.strings.map(function (st, i) {
      var worst = st.checks.reduce(function (w, k) { var r = { pass: 0, input: 1, review: 2 }; return r[k.status] > r[w] ? k.status : w; }, 'pass');
      return [{ t: 'S' + (i + 1), b: 1 }, String(st.n), f(st.vocStc, 0), f(st.vocCold, 0), f(st.vmpHot, 0), f(st.vmpCold, 0), f(st.iMax, 1), { t: statusText(worst), c: statusColour(worst), b: 1 }];
    });
    var t = table(x, y + 1.6, [8, 7, 12, 13, 13, 13, 13, 23], ['STR', 'N', 'Voc STC', 'Voc cold', 'Vmp hot', 'Vmp cold', '1.25 Isc', 'CHECK'], rows, { fs: 1.85, rh: 4, hh: 4.4 });
    s += t.svg; y += t.h + 4;
    ['Voc,cold = N · Voc · [1 + βVoc (Tmin − 25)];  Vmp,hot/cold = N · Vmp · [1 + γVmp (T − 25)]', 'Max circuit current = 1.25 · Isc; conductor ampacity ≥ 1.25 · 1.25 · Isc', 'Checks: Voc,cold ≤ inverter max DC V; Vmp,hot ≥ MPPT min; Vmp,cold ≤ MPPT max; Isc ≤ inverter max Isc per MPPT']
      .forEach(function (l) { wrapW(l, 102, 1.7).forEach(function (q) { if (y < 282) s += tx(x, y, q, { s: 1.7, c: GREY }); y += 2.6; }); });
    return s;
  }

  /* ══ E-3 SINGLE-LINE DIAGRAM ═════════════════════════════════ */
  function sheetE3(m) {
    var c = m.c, E = m.E, s = sheetHead('SINGLE-LINE DIAGRAM', 'Normal operation shown. Conductor tags W# → schedule on E-4. PV string details → E-2.');
    var n = Math.max(1, m.sets.length), rowTop = 32, rowBot = 176;
    var pitch = Math.min(30, (rowBot - rowTop) / n), compact = pitch < 22, boxH = Math.min(pitch - 4, 20);
    var cys = []; for (var i = 0; i < n; i++) cys.push(rowTop + pitch * (i + 0.5));
    var invX = 118, invW = 52, invTop = Math.min(62, cys[0] - 6), invBot = Math.max(132, cys[n - 1] + 6), yLine = 72, yLoad = 96, yGen = 120;
    var polesAC = c.phase === 3 ? '3P' : '2P', phaseLbl = (c.phase === 3 ? '3Ø 4W + PE ' : '1Ø 2W + PE ') + c.V_AC + ' V 60 Hz';
    // PV inputs
    for (i = 0; i < n; i++) {
      var cy = cys[i], k = m.sets[i] || 0;
      s += rc(16, cy - boxH / 2, 38, boxH, { fill: LIGHT }) + sun(22, cy - (boxH > 14 ? 1.5 : 0), boxH > 12 ? 2 : 1.4);
      s += tx(28, cy - boxH / 2 + 4.2, 'PV STRING S' + (i + 1), { s: 2.1, b: 1 });
      s += tx(28, cy - boxH / 2 + 7.8, k + ' × ' + c.panelW + ' W', { s: 1.9 });
      if (boxH >= 14) s += tx(28, cy - boxH / 2 + 11.2, f(k * c.panelW / 1000, 2) + ' kWp', { s: 1.9 });
      s += ln(54, cy, invX, cy) + ticks(60, cy, 2) + cb(86, cy) + spd(72, cy, compact ? '' : 'SPD-DC' + (i + 1), compact);
      s += tx(86, cy - 9.4, 'CB-PV' + (i + 1), { s: 1.95, b: 1, a: 'middle' }) + tx(86, cy - 6.6, E.dcPvBr + ' A 2P ' + E.vdcPvRating + ' V DC', { s: 1.7, a: 'middle' });
      s += wtag(104, cy, 'W1.' + (i + 1));
    }
    s += rc(66, rowTop - 6, 30, n * pitch + 4, { d: '1.6 1', w: 0.35 }) + tx(81, rowTop - 7.2, 'JB-1', { s: 1.9, b: 1, a: 'middle' });
    // inverter
    s += inverterBox(invX, invTop, invW, invBot - invTop);
    s += tx(invX + invW / 2, invTop - 5.6, (c.invQ > 1 ? c.invQ + ' × ' : '') + c.invType.toUpperCase(), { s: 2.1, b: 1, a: 'middle' });
    s += tx(invX + invW / 2, invTop - 2.2, 'INV-1' + (c.invQ > 1 ? '…' + c.invQ + ' (PARALLEL)' : '') + ' · ' + c.sInvKw + ' kW' + (c.invQ > 1 ? ' EACH' : ''), { s: 1.85, a: 'middle' });
    s += tx(invX + 2, invBot - 2.2, fitW(c.invClientDesc, invW - 4, 1.7), { s: 1.7, c: GREY });
    var ports = m.hyb ? [[yLine, 'AC LINE'], [yLoad, 'AC LOAD'], [yGen, 'GEN']] : m.gt ? [[yLoad, 'AC OUT']] : [[yLoad, 'AC OUT'], [yGen, 'GEN']];
    ports.forEach(function (p) { s += tx(invX + invW - 1.6, p[0] - 1, p[1], { s: 1.7, a: 'end', b: 1 }); });
    if (c.batQ > 0) s += tx(invX + invW / 2, invBot - 5.6, 'BATTERY', { s: 1.7, a: 'middle', b: 1 });
    s += tx(invX + invW + 2, invBot + 4, phaseLbl, { s: 1.7, c: GREY });

    // AC side
    var acRating = E.acBr + ' A ' + polesAC;
    function acBreaker(x, y, tag) { return cb(x, y) + tx(x, y - 9.2, tag, { s: 1.95, b: 1, a: 'middle' }) + tx(x, y - 6.4, acRating, { s: 1.7, a: 'middle' }); }
    var mdpX, mdpW = 34, mdpY;
    if (m.hyb) {
      var utX = 249;
      // utility column
      s += rc(utX - 20, 13, 40, 11, { fill: LIGHT }) + tx(utX, 17.8, 'UTILITY SERVICE', { s: 2.1, b: 1, a: 'middle' }) + tx(utX, 21.6, (c.phase === 3 ? '3Ø 4W ' : '1Ø 2W ') + c.V_AC + ' V 60 Hz', { s: 1.7, a: 'middle' });
      s += ln(utX, 24, utX, 28.6) + circ(utX, 33, 4.4) + tx(utX, 34, 'kWh', { s: 1.9, b: 1, a: 'middle' }) + tx(utX + 6, 32.4, 'UTILITY METER', { s: 1.7 }) + tx(utX + 6, 35, '(by utility)', { s: 1.6, c: GREY });
      s += ln(utX, 37.4, utX, 40) + cb(utX, 46, true) + tx(utX + 7.5, 45, 'CB-GRID ' + E.gridIso + ' A ' + polesAC, { s: 1.8, b: 1 }) + tx(utX + 7.5, 47.8, 'existing / by others — verify', { s: 1.6, c: GREY });
      s += ln(utX, 52, utX, yLoad - 12) + dot(utX, 56) + ln(206, 56, utX, 56) + wtag(228, 56, 'W4');
      // LINE
      s += ln(invX + invW, yLine, 206, yLine) + acBreaker(188, yLine, 'CB-LINE') + ln(206, 56, 206, yLine) + dot(206, yLine);
      // LOAD → ATS N
      s += ln(invX + invW, yLoad, 234, yLoad) + acBreaker(188, yLoad, 'CB-LOAD') + spd(201, yLoad, 'SPD-AC', true) + wtag(219, yLoad, 'W3');
      // ATS
      s += rc(234, yLoad - 12, 30, 24, { fill: LIGHT, w: 0.8 }) + tx(249, yLoad + 1.5, 'ATS-1', { s: 2.6, b: 1, a: 'middle' }) + tx(236, yLoad - 1.2, 'N', { s: 1.9, b: 1 }) + tx(250.6, yLoad - 8.2, 'R', { s: 1.9, b: 1 });
      s += tx(249, yLoad + 8.6, E.gridIso + ' A ' + polesAC, { s: 1.7, a: 'middle' }) + tx(249, yLoad + 16.2, 'N = INVERTER · R = UTILITY', { s: 1.6, a: 'middle', c: GREY });
      // ATS → CB-MAIN → MDP
      s += ln(264, yLoad, 296, yLoad) + cb(276, yLoad) + tx(276, yLoad - 9.2, c.invQ > 1 ? 'CB-PAR' : 'CB-MAIN', { s: 1.95, b: 1, a: 'middle' }) + tx(276, yLoad - 6.4, (c.invQ > 1 ? E.mainAcBr : E.acBr) + ' A ' + polesAC, { s: 1.7, a: 'middle' });
      s += wtag(288.5, yLoad, 'W5');
      mdpX = 296; mdpY = yLoad;
      // GEN provision
      s += ln(invX + invW, yGen, 204, yGen) + acBreaker(188, yGen, 'CB-GEN') + rc(204, yGen - 6, 29, 12, { d: '1.4 0.9', w: 0.4 }) + tx(218.5, yGen - 1, 'GENERATOR INPUT', { s: 1.7, b: 1, a: 'middle' }) + tx(218.5, yGen + 2.4, 'provision · by others', { s: 1.5, a: 'middle', c: GREY });
    } else if (m.gt) {
      var gx = 305;
      s += ln(invX + invW, yLoad, 280, yLoad) + acBreaker(188, yLoad, 'CB-AC') + spd(201, yLoad, 'SPD-AC', true) + wtag(214, yLoad, 'W3');
      s += rc(222, yLoad - 7, 30, 14, { fill: LIGHT }) + tx(237, yLoad - 1.4, 'ANTI-ISLANDING', { s: 1.8, b: 1, a: 'middle' }) + tx(237, yLoad + 2, 'RELAY (V/f)', { s: 1.8, a: 'middle' }) + tx(237, yLoad + 10, 'RLY-1', { s: 1.9, b: 1, a: 'middle' });
      s += rc(gx - 20, 13, 40, 11, { fill: LIGHT }) + tx(gx, 17.8, 'UTILITY SERVICE', { s: 2.1, b: 1, a: 'middle' }) + tx(gx, 21.6, (c.phase === 3 ? '3Ø 4W ' : '1Ø 2W ') + c.V_AC + ' V 60 Hz', { s: 1.7, a: 'middle' });
      s += ln(gx, 24, gx, 28.6) + circ(gx, 33, 4.4) + tx(gx, 34, 'kWh', { s: 1.9, b: 1, a: 'middle' }) + tx(gx - 6, 32.4, 'NET METER', { s: 1.7, a: 'end' }) + tx(gx - 6, 35, '(by utility)', { s: 1.6, c: GREY, a: 'end' });
      s += ln(gx, 37.4, gx, 40) + cb(gx, 46, true) + tx(gx - 6, 45, 'CB-GRID ' + E.gridIso + ' A', { s: 1.8, b: 1, a: 'end' }) + tx(gx - 6, 47.8, 'existing / by others', { s: 1.6, c: GREY, a: 'end' });
      s += ln(gx, 52, gx, yLoad - 16) + wtag(gx, 60, 'W4');
      mdpX = 280; mdpW = 50; mdpY = yLoad;
    } else {
      s += ln(invX + invW, yLoad, 280, yLoad) + acBreaker(188, yLoad, 'CB-LOAD') + spd(201, yLoad, 'SPD-AC', true) + wtag(230, yLoad, 'W3');
      s += ln(invX + invW, yGen, 204, yGen) + acBreaker(188, yGen, 'CB-GEN') + rc(204, yGen - 6, 29, 12, { d: '1.4 0.9', w: 0.4 }) + tx(218.5, yGen - 1, 'GENERATOR INPUT', { s: 1.7, b: 1, a: 'middle' }) + tx(218.5, yGen + 2.4, 'provision · by others', { s: 1.5, a: 'middle', c: GREY });
      mdpX = 280; mdpW = 50; mdpY = yLoad;
      s += tx(305, yLoad + 22, 'OFF-GRID — NO UTILITY CONNECTION', { s: 1.8, a: 'middle', c: GREY });
    }
    // MDP
    s += rc(mdpX, mdpY - 16, mdpW, 32, { fill: LIGHT, w: 0.8 }) + ln(mdpX + 4, mdpY - 11, mdpX + 4, mdpY + 11, { w: 1.1 });
    s += tx(mdpX + mdpW / 2 + 2, mdpY - 6, 'MDP', { s: 2.6, b: 1, a: 'middle' }) + tx(mdpX + mdpW / 2 + 2, mdpY - 2.2, 'MAIN DISTRIBUTION', { s: 1.65, a: 'middle' }) + tx(mdpX + mdpW / 2 + 2, mdpY + 0.6, 'PANEL', { s: 1.65, a: 'middle' }) + tx(mdpX + mdpW / 2 + 2, mdpY + 5.6, 'LOADS', { s: 1.8, a: 'middle', c: GREY }) + tx(mdpX + mdpW / 2 + 2, mdpY + 9.2, 'existing / by others', { s: 1.5, a: 'middle', c: GREY });

    // battery branch
    if (c.batQ > 0) {
      var bx = invX + invW / 2, yB1 = invBot + 10;
      s += ln(bx, invBot, bx, yB1 - 6) + cb(bx, yB1, true) + tx(bx + 7.5, yB1 + 0.6, 'CB-BAT ' + E.dcBatMain + ' A 2P ' + c.V_DC_BAT + ' V DC', { s: 1.8, b: 1 });
      s += wtag(bx, invBot + 3.4, 'W2');
      var yBus = yB1 + 10, nb = c.batQ, shown = Math.min(nb, 4), span = 16;
      if (nb > 1) {
        var x1 = bx - (shown - 1) * span / 2, x2 = bx + (shown - 1) * span / 2;
        s += ln(bx, yB1 + 6, bx, yBus) + ln(x1 - 3, yBus, x2 + 3, yBus, { w: E.needBusbar ? 1.3 : 0.5 }) + (E.needBusbar ? tx(x2 + 5, yBus + 0.7, '+/− BUSBAR', { s: 1.6, b: 1 }) : '');
        for (var b = 0; b < shown; b++) {
          var xx = x1 + b * span, lbl = (nb > 4 && b === 2) ? '…' : (nb > 4 && b === 3) ? String(nb) : String(b + 1);
          if (nb > 4 && b === 2) { s += tx(xx, yBus + 12, '· · ·', { s: 2.2, a: 'middle', b: 1 }); continue; }
          s += ln(xx, yBus, xx, yBus + 3) + cb(xx, yBus + 9, true) + ln(xx, yBus + 15, xx, yBus + 17) + rc(xx - 6, yBus + 17, 12, 9, { fill: LIGHT }) + batt(xx - 3.4, yBus + 21.5) + tx(xx, yBus + 29, 'BAT-' + lbl, { s: 1.7, b: 1, a: 'middle' });
        }
        s += tx(x1 - 10, yBus + 9, 'CB-BS · ' + E.perStringBr + ' A', { s: 1.7, a: 'end', b: 1 });
        s += tx(bx, yBus + 32.4, nb + ' × ' + (c.batSizeAh ? c.batSizeAh + ' Ah ' : '') + c.V_DC_BAT + ' V · ' + clip(c.batClientDesc, 40), { s: 1.7, a: 'middle', c: GREY });
      } else {
        s += ln(bx, yB1 + 6, bx, yBus + 2) + rc(bx - 7, yBus + 2, 14, 10, { fill: LIGHT }) + batt(bx - 3.4, yBus + 7) + tx(bx + 9, yBus + 8, 'BAT-1', { s: 1.8, b: 1 });
        s += tx(bx, yBus + 16, (c.batSizeAh ? c.batSizeAh + ' Ah ' : '') + c.V_DC_BAT + ' V · ' + clip(c.batClientDesc, 40), { s: 1.7, a: 'middle', c: GREY });
      }
    }
    // earthing
    var yE = 230;
    s += ln(16, yE, 330, yE, { c: GREEN, w: 0.8 }) + tx(16, yE - 1.4, 'MAIN EARTH BAR (PE) — module frames, rails, enclosures, inverter, battery and SPD earth terminals bonded', { s: 1.75, c: GREEN });
    [[20, rowTop + n * pitch - pitch / 2 + boxH / 2], [invX + 4, invBot], [mdpX + 6, mdpY + 16]].forEach(function (p) { s += ln(p[0], p[1], p[0], yE, { c: GREEN, w: 0.45, d: '2 1' }); });
    if (m.hyb) s += ln(262, yLoad + 12, 262, yE, { c: GREEN, w: 0.45, d: '2 1' });
    s += ln(326, yE, 326, yE + 2) + earth(326, yE + 2, GREEN) + tx(322, yE + 6.2, 'GROUNDING ELECTRODE — Cu rod 2.5 m (BOM)', { s: 1.7, a: 'end', c: GREEN });
    s += tx(326, yE - 1.4, 'G1', { s: 1.8, b: 1, a: 'end', c: GREEN });

    // SLD notes
    var ny = 238;
    s += rc(14, ny, 316, 45, { w: 0.35 }) + tx(17, ny + 4.6, 'SLD NOTES', { s: 2.3, b: 1 });
    var notes = [
      'Breaker ratings are the quotation BOM ratings: 125 % of calculated current rounded up to the next standard size (AC at PF 0.9; battery on inverter kW ÷ bus voltage; PV on 125 % × 125 % of module Isc 14.5 A). PV DC devices rated ' + E.vdcPvRating + ' V DC. Breaking capacities (kA) on E-4.',
      m.hyb ? 'ATS-1: normal source = inverter AC load output, reserve source = utility. Utility also feeds the inverter AC line input for charging/bypass. ATS shall not parallel the two sources.' : m.gt ? 'Grid-tie inverter output connects to the MDP through RLY-1 and stops on loss of utility (anti-islanding). Utility metering (net meter) by the utility.' : 'Off-grid system: the inverter is the only source; the generator input is a provision only.',
      'CB-GRID and the MDP are shown as existing / by others and are not in the quotation BOM — verify their ratings on site.',
      'Conductor tags W1–W5 and grounding G1–G2 refer to the conductor schedule on E-4, where the conductor, EGC and GEC sizes are selected.',
      'Generator input and its breaker are a provision only; the generator is not included.' + (c.invQ > 1 ? ' Parallel inverters are connected per the manufacturer\'s parallel-operation instructions; CB-PAR protects the combined output.' : '')
    ];
    var yy = ny + 9.6;
    notes.forEach(function (nt, i) { wrapW((i + 1) + '. ' + nt, 306, 2).forEach(function (l, li) { if (yy < ny + 44) s += tx(17 + (li ? 3 : 0), yy, l, { s: 2 }); yy += 3.1; }); yy += 0.6; });
    return s;
  }

  /* ══ E-4 SCHEDULES AND CALCULATIONS ═══════════════════════════ */
  function sheetE4(m) {
    var c = m.c, E = m.E, s = sheetHead('SCHEDULES AND CALCULATIONS'), polesAC = c.phase === 3 ? '3P' : '2P', vac = c.V_AC + ' V AC', q = E.qty;
    var pr = [];
    var F = m.fault, kaT = function (v, dc) { return v ? v + ' kA' + (dc ? ' DC' : '') : { t: 'INPUT', c: BLUE, b: 1 }; };
    pr.push(['CB-PV1…' + E.dcSets, 'DC circuit breaker, PV input', 'JB-1', E.dcPvBr + ' A', '2P', E.vdcPvRating + ' V DC', kaT(F.pvSel, 1), String(q.dcBreakers), 'Isc 14.5 A × 1.25 × 1.25 → next std; V ≥ string Voc cold ' + f(E.stringVocCold, 0) + ' V']);
    pr.push(['SPD-DC1…' + E.dcSets, 'Surge protective device DC, Type 2', 'JB-1', '—', '—', E.vdcPvRating + ' V DC', '—', String(q.dcSpd), 'One per PV input (BOM)']);
    if (c.batQ > 0) pr.push(['CB-BAT', 'Main battery DC breaker', 'Battery / inverter', E.dcBatMain + ' A', '2P', c.V_DC_BAT + ' V DC', kaT(F.batSel, 1), String(q.batMain), f(E.dcBatA, 1) + ' A × 1.25; fault ' + f(F.batKa, 1) + ' kA']);
    if (c.batQ > 1) pr.push(['CB-BS', 'Per-string battery DC breaker', 'Battery rack', E.perStringBr + ' A', '2P', c.V_DC_BAT + ' V DC', kaT(F.batSel, 1), String(q.batPerString), f(E.perStringA, 1) + ' A × 1.25; fault ' + f(F.batKa, 1) + ' kA']);
    if (q.busbar) pr.push(['BUS', 'DC terminal busbar pair (+/−)', 'Battery rack', E.dcBatMain + ' A', '—', c.V_DC_BAT + ' V DC', kaT(F.batSel, 1), String(q.busbar), 'Parallel > 2 strings; withstand ≥ fault']);
    var acTags = m.hyb ? 'CB-MAIN, CB-LINE, CB-LOAD, CB-GEN' : m.gt ? 'CB-AC (+3 spare)' : 'CB-LOAD, CB-GEN (+2 spare)';
    pr.push([m.hyb ? 'CB-MAIN/LINE/LOAD/GEN' : m.gt ? 'CB-AC' : 'CB-LOAD/GEN', 'AC breakers per inverter: ' + acTags, 'Inverter AC panel', E.acBr + ' A', polesAC, vac, kaT(F.acSel), String(q.acBreakers), f(E.acA, 1) + ' A × 1.25; fault ' + (m.off ? 'inverter-limited' : f(F.mdpKa, 1) + ' kA')]);
    if (q.mainAcOut) pr.push(['CB-PAR', 'Main AC out, parallel inverters combined', 'Inverter AC panel', E.mainAcBr + ' A', polesAC, vac, kaT(F.acSel), String(q.mainAcOut), f(E.acA * c.invQ, 1) + ' A × 1.25 (BOM)']);
    pr.push(['SPD-AC', 'Surge protective device AC, Type 2', 'Inverter AC panel', '—', '—', vac, '—', String(q.acSpd), 'One per inverter (BOM)']);
    pr.push(['ATS-1', 'Automatic transfer switch' + (m.hyb ? '' : ' — quoted, not used by this topology'), m.hyb ? 'Between inverter and MDP' : '—', E.gridIso + ' A', polesAC, vac, kaT(F.acSel), String(q.ats), 'AC current × 1.25 × 1.1 (FDG rule); withstand ≥ fault']);
    pr.push(['RLY-1', 'Anti-islanding relay, V/f monitoring' + (m.off ? ' — quoted, not used off-grid' : ''), m.gt ? 'Inverter output' : 'Utility interface', '—', polesAC, vac, '—', String(q.relay), 'BOM']);
    if (!m.off) pr.push(['CB-GRID', 'Utility-side main / isolator', 'Service entrance', E.gridIso + ' A', polesAC, vac, kaT(F.gridSel), '—', 'NOT IN BOM — by others; fault ' + f(F.gridKa, 1) + ' kA']);
    var y = 26;
    s += tx(14, y, 'PROTECTIVE DEVICE SCHEDULE', { s: 2.6, b: 1 });
    var t = table(14, y + 1.8, [30, 72, 36, 18, 12, 22, 18, 10, 98], ['TAG', 'DESCRIPTION', 'LOCATION', 'RATING', 'POLES', 'VOLTAGE', 'BREAK kA', 'QTY', 'BASIS / SOURCE'], pr, { fs: 1.9, rh: 4.2, hh: 4.6, zebra: 1 });
    s += t.svg; y += t.h + 4.6;
    s += tx(14, y, fitW('BREAK kA: next standard breaking capacity ≥ available fault current. AC: transformer ' + F.kva + ' kVA, ' + F.z + ' % Z' + (F.confirmed ? '' : ' (assumed)') + ', |Z| = √(Ztr² + Rcable²). Battery: ' + m.inp.fault.batKa + ' kA per string' + (F.confirmed ? '' : ' (assumed)') + ' × strings. DC devices shall be DC-rated.', 316, 1.75), { s: 1.75, c: GREY, i: 1 }); y += 6.4;

    // conductor schedule
    s += tx(14, y, 'CONDUCTOR AND VOLTAGE-DROP SCHEDULE', { s: 2.6, b: 1 });
    var cr = m.circuits.map(function (k) {
      return [{ t: k.tag, b: 1 }, k.from + ' → ' + k.to, k.sysL, f(k.V, 0), f(k.I, 1), f(k.ocpd, 0), f(k.L, 0) + (m.inp.runs.measured ? '' : '*'), f(k.sel.tcf, 2) + ' × ' + f(k.sel.adj, 2),
        k.sel.size != null || k.A ? k.cable : { t: k.cable, c: BLUE, b: 1 }, k.egc != null ? f(k.egc, 1) + ' mm²' : '—', f(k.vd.pct, 2), f(k.lim, 1), f(k.vd0.aStd, 1), { t: statusText(k.status), c: statusColour(k.status), b: 1 }];
    });
    var G = m.grd, gOk = G.gec != null && G.bomCu >= G.gec;
    cr.push([{ t: 'G1', b: 1 }, 'Equipment grounding / bonding: module frames, rails, enclosures → earth bar', 'PE', '—', '—', f(E.dcPvBr, 0), '—', '—', '14 mm² bare Cu (BOM)', f(G.pvEgc, 1) + ' mm²', '—', '—', '—', { t: 'PASS', c: GREEN, b: 1 }]);
    cr.push([{ t: 'G2', b: 1 }, 'Grounding electrode conductor: earth bar → Cu rod 2.5 m', 'GEC', '—', '—', '—', '—', '—', '14 mm² bare Cu (BOM)', '≥ ' + f(G.gec, 1) + ' mm²', '—', '—', '—', { t: statusText(gOk ? 'pass' : 'review'), c: statusColour(gOk ? 'pass' : 'review'), b: 1 }]);
    t = table(14, y + 1.8, [12, 94, 12, 11, 12, 12, 10, 14, 48, 18, 12, 11, 16, 34], ['TAG', 'FROM → TO', 'SYSTEM', 'V', 'I op (A)', 'OCPD (A)', 'L (m)', 'CORR.', 'CONDUCTOR', 'EGC', 'VD (%)', 'LIMIT %', 'MIN mm² VD', 'STATUS'], cr, { fs: 1.85, rh: 4.2, hh: 4.6, zebra: 1 });
    s += t.svg; y += t.h + 4;
    ['VD = k · L · I · ρ / A — k = 2 (DC and 1-phase), √3 (3-phase); ρ = ' + f(FDGElec.RHO75, 4) + ' Ω·mm²/m (copper at 75 °C); resistive approximation (reactance neglected). L = one-way length.',
      'Selection (Cu THHN/THWN-2, 75 °C terminals): smallest Table 3.10.1.16 size with 75 °C ampacity ≥ OCPD and 90 °C ampacity × CORR. (ambient × grouping 3.10.1.15(b)(2)(a)) ≥ OCPD, meeting the VD limit; parallel sets above 150 mm². EGC: Table 2.50.6.13. GEC: Table 2.50.3.17.',
      'Tables transcribed from PEC 2009 Part 1 (unofficial transcription) — verify against the adopted edition. Ambient ' + (m.inp.cond.confirmed ? '' : 'assumed: ') + 'roof ' + m.inp.cond.ambRoof + ' °C, indoor ' + m.inp.cond.ambIn + ' °C. ' + (m.inp.runs.measured ? 'Lengths measured on site.' : '* Lengths assumed — measure on site.')]
      .forEach(function (l) { s += tx(14, y, fitW(l, 316, 1.75), { s: 1.75, c: GREY }); y += 2.9; });
    y += 4;

    // equipment schedule (left) and design checks (right)
    var y0 = y;
    s += tx(14, y, 'MAJOR EQUIPMENT SCHEDULE', { s: 2.6, b: 1 });
    var eq = [['PV', 'PV modules', fitW(c.panelClientDesc || c.panelW + ' W module', 50, 1.85), c.panelW + ' W · ' + f(c.pvKwp, 2) + ' kWp total', String(c.panels)],
      ['INV-1', 'Inverter', fitW(c.invClientDesc || c.invType, 50, 1.85), c.sInvKw + ' kW · ' + c.V_AC + ' V ' + (c.phase === 3 ? '3Ø' : '1Ø'), String(c.invQ)]];
    if (c.batQ > 0) eq.push(['BAT', 'Battery', fitW(c.batClientDesc || 'Battery', 50, 1.85), (c.batSizeAh ? c.batSizeAh + ' Ah · ' : '') + c.V_DC_BAT + ' V', String(c.batQ)]);
    eq.push(['JB-1', 'PV DC protection box', 'Enclosure for CB-PV and SPD-DC', 'Outdoor rated — size per devices', '1']);
    t = table(14, y + 1.8, [12, 26, 54, 40, 10], ['TAG', 'EQUIPMENT', 'DESCRIPTION', 'RATING', 'QTY'], eq, { fs: 1.85, rh: 4.2, hh: 4.6 });
    s += t.svg;
    // checks
    var cx = 162, cw = [8, 128, 18, 16];
    s += tx(cx, y0, 'DESIGN CHECKS', { s: 2.6, b: 1 }) + tx(cx + 40, y0, m.counts.pass + ' pass · ' + m.counts.review + ' review by EE · ' + m.counts.input + ' input required', { s: 1.8, c: GREY });
    var room = Math.floor((283 - (y0 + 1.8 + 4.6)) / 3.7);
    var list = m.checks.slice(0, room);
    t = table(cx, y0 + 1.8, cw, ['#', 'CHECK', 'STATUS', 'SHEET'], list.map(function (k, i) { return [String(i + 1), k.text, { t: statusText(k.status), c: statusColour(k.status), b: 1 }, k.ref]; }), { fs: 1.7, rh: 3.7, hh: 4.4 });
    s += t.svg;
    if (m.checks.length > room) s += tx(cx, 285.5, '+ ' + (m.checks.length - room) + ' more checks — see the plan-set window list', { s: 1.6, c: GREY });
    return s;
  }

  /* ══ S-1 PV ARRAY LAYOUT ═══════════════════════════════════════ */
  function sheetS1(m) {
    var c = m.c, s = sheetHead('PV ARRAY LAYOUT, PROPOSED STRINGING AND MOUNTING', m.lay.has ? 'From the Rooftop Designer layout. Plan view, north up.' : '');
    var ax = 14, ay = 26, aw = 226, ah = 250, sheet = this;
    s += rc(ax, ay, aw, ah, { w: 0.35 });
    if (!m.lay.has) {
      s += tx(ax + aw / 2, ay + ah / 2 - 4, 'NO ROOFTOP LAYOUT SAVED', { s: 4, b: 1, a: 'middle', c: GREY });
      s += tx(ax + aw / 2, ay + ah / 2 + 3, 'Draw the roof and lay out panels in the Rooftop Designer, then reopen the plan set.', { s: 2.2, a: 'middle', c: GREY });
      SHEET_SCALE.S1 = 'NTS';
    } else {
      var r = m.roof, pts = [];
      r.planes.forEach(function (p) { p.pts.forEach(function (q) { pts.push(q); }); });
      r.panels.forEach(function (p) { p.pts.forEach(function (q) { pts.push(q); }); });
      var minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
      pts.forEach(function (q) { minX = Math.min(minX, q[0]); maxX = Math.max(maxX, q[0]); minY = Math.min(minY, q[1]); maxY = Math.max(maxY, q[1]); });
      var bw = Math.max(1, maxX - minX), bh = Math.max(1, maxY - minY);
      var raw = Math.min((aw - 30) / bw, (ah - 40) / bh);     // mm per metre
      var ratios = [20, 25, 50, 75, 100, 125, 150, 200, 250, 300, 400, 500, 750, 1000, 1500, 2000], ratio = ratios[ratios.length - 1];
      for (var i = 0; i < ratios.length; i++) if (1000 / ratios[i] <= raw) { ratio = ratios[i]; break; }
      var sc = 1000 / ratio;
      SHEET_SCALE.S1 = '1:' + ratio;
      var ox = ax + aw / 2 - (minX + bw / 2) * sc, oy = ay + ah / 2 + 6 + (minY + bh / 2) * sc;
      var P = function (q) { return [ox + q[0] * sc, oy - q[1] * sc]; };
      r.planes.forEach(function (p, pi) {
        var pp = p.pts.map(P);
        s += poly(pp, { fill: '#f1f5f9', c: INK, w: 0.5 });
        var lx = Math.min.apply(null, pp.map(function (q) { return q[0]; })), ly = Math.min.apply(null, pp.map(function (q) { return q[1]; }));
        p._lbl = [lx + 14.5, ly + 11];
      });
      r.obs.forEach(function (o) { s += poly(o.pts.map(P), { fill: '#9ca3af', op: 0.45, c: '#4b5563', w: 0.3 }); });
      r.panels.forEach(function (p, i) {
        var a = m.lay.assign[i], col = a ? STRING_COLOURS[a.s % STRING_COLOURS.length] : '#9ca3af';
        var pp = p.pts.map(P);
        s += poly(pp, { fill: col, op: 0.22, c: col, w: 0.35 });
        var cxp = ox + p.x * sc, cyp = oy - p.y * sc, sz = Math.min(2, Math.max(1.1, Math.min(p.du, p.dv) * sc * 0.28));
        if (a) s += tx(cxp, cyp + sz * 0.35, 'S' + (a.s + 1) + '.' + a.k, { s: sz, a: 'middle', c: col, b: 1 });
      });
      r.planes.forEach(function (p, pi) {
        var L = p._lbl; s += rc(L[0] - 13, L[1] - 9.4, 26, 7.4, { fill: '#fff', w: 0.3, rx: 0.8 }) + tx(L[0], L[1] - 6, fitW(p.name || ('Face ' + (pi + 1)), 24, 1.8), { s: 1.8, b: 1, a: 'middle' }) + tx(L[0], L[1] - 3.1, f(p.tilt, 0) + '° tilt · az ' + f(p.az, 0) + '°', { s: 1.5, a: 'middle', c: GREY });
      });
      // north arrow + scale bar
      var nx = ax + aw - 14, ny = ay + 14;
      s += '<path d="M' + nx + ' ' + (ny - 7) + ' L' + (nx + 3.4) + ' ' + (ny + 4) + ' L' + nx + ' ' + (ny + 1.6) + ' L' + (nx - 3.4) + ' ' + (ny + 4) + ' Z" fill="' + INK + '"/>' + tx(nx, ny - 8.6, 'N', { s: 3, b: 1, a: 'middle' });
      var nice = [1, 2, 5, 10, 20, 50], len = 1;
      for (i = 0; i < nice.length; i++) if (nice[i] * sc <= 60) len = nice[i];
      var sx = ax + 8, sy = ay + ah - 8;
      for (i = 0; i < 4; i++) s += rc(sx + i * len * sc / 4, sy - 1.2, len * sc / 4, 1.6, { fill: i % 2 ? '#fff' : INK, w: 0.3 });
      s += tx(sx, sy - 2.6, '0', { s: 1.8, a: 'middle' }) + tx(sx + len * sc, sy - 2.6, len + ' m', { s: 1.8, a: 'middle' }) + tx(sx + len * sc + 6, sy + 0.6, 'SCALE 1:' + ratio + ' ON A3', { s: 1.8, b: 1 });
    }
    // right column
    var x = 246, y = 28;
    if (m.lay.has) {
      var counts = {}; m.roof.panels.forEach(function (p) { counts[p.pl] = (counts[p.pl] || 0) + 1; });
      s += tx(x, y, 'ROOF FACES', { s: 2.4, b: 1 });
      var rows = m.roof.planes.map(function (p, i) { return [fitW(p.name || 'Face ' + (i + 1), 26, 1.85), f(p.tilt, 0) + '°', f(p.az, 0) + '°', p.mount || '—', String(counts[p.id] || 0)]; });
      var t = table(x, y + 1.6, [28, 12, 14, 16, 14], ['FACE', 'TILT', 'AZIMUTH', 'MOUNT', 'PANELS'], rows.slice(0, 8), { fs: 1.85, rh: 4, hh: 4.4 });
      s += t.svg; y += t.h + 6;
    }
    s += tx(x, y, 'PROPOSED STRINGING', { s: 2.4, b: 1 });
    var sr = m.sets.map(function (k, i) { return [{ t: 'S' + (i + 1), b: 1, c: STRING_COLOURS[i % STRING_COLOURS.length] }, String(k), f(k * c.panelW / 1000, 2), 'PV input ' + (i + 1), (m.lay.multiFace.indexOf(i) >= 0) ? { t: 'SPANS FACES', c: AMBER, b: 1 } : '—']; });
    var t2 = table(x, y + 1.6, [10, 12, 14, 24, 24], ['STR', 'MODULES', 'kWp', 'TO', 'NOTE'], sr, { fs: 1.85, rh: 4, hh: 4.4 });
    s += t2.svg; y += t2.h + 2.6;
    wrapW('Strings are assigned in row order on each face for illustration. Final stringing by the installer per E-2: keep each string on one face and one orientation where possible.', 84, 1.7).forEach(function (l) { s += tx(x, y + 1.2, l, { s: 1.7, c: GREY, i: 1 }); y += 2.6; });
    y += 5;
    s += tx(x, y, 'MOUNTING QUANTITIES', { s: 2.4, b: 1 });
    var mt = m.mount, L = m.lay;
    var mrow = [['Rails 2.4 m', String(mt.rails), L.has ? f(L.railM / 2.4, 1) + ' (' + f(L.railM, 1) + ' m)' : '—'],
      ['L-feet / roof hooks', String(mt.lFeet), '—'], ['Mid clamps', String(mt.midClamps), L.has ? String(L.midClamps) : '—'],
      ['End clamps', String(mt.endClamps), L.has ? String(L.endClamps) : '—'], ['Splice kits', String(mt.splices), '—'], ['Grounding lugs', String(mt.lugs), '—']];
    var t3 = table(x, y + 1.6, [32, 20, 32], ['ITEM', 'QUOTED (BOM)', 'LAYOUT ESTIMATE'], mrow, { fs: 1.85, rh: 4, hh: 4.4 });
    s += t3.svg; y += t3.h + 2.6;
    var mn = 'Quoted on ' + mt.runCount + ' run(s): ' + mt.note + '. ' + (L.has ? 'Layout estimate: ' + L.segs + ' continuous run(s) in ' + L.rows + ' row(s); ' + mt.railsPerRun + ' rails, ' + (2 * mt.railsPerRun) + ' end clamps and ' + mt.railsPerRun + ' bonding lugs per run, ' + mt.railsPerRun + ' mid clamps between adjacent modules. Rail spacing, L-foot spacing and roof attachment per the mounting manufacturer and a structural check of the roof.' : 'No layout: quantities are the quotation BOM only.');
    wrapW(mn, 84, 1.7).forEach(function (l) { s += tx(x, y + 1.2, l, { s: 1.7, c: GREY, i: 1 }); y += 2.6; });
    y += 5;
    s += tx(x, y, 'LAYOUT NOTES', { s: 2.4, b: 1 }); y += 4;
    ['Maintain roof-edge setbacks and access pathways required by the local building and fire officials.', 'Roof structure, attachment and wind loading to be verified by a qualified engineer before installation.', 'Route DC string conductors in UV-resistant conduit or cable tray; keep + and − of each string together.', 'Grey hatched areas are obstructions recorded in the Rooftop Designer.']
      .forEach(function (nt, i) { wrapW((i + 1) + '. ' + nt, 84, 1.8).forEach(function (l, li) { if (y < 283) s += tx(x + (li ? 3 : 0), y, l, { s: 1.8 }); y += 2.8; }); y += 0.6; });
    return s;
  }


  /* ══ S-2 SYSTEM ISOMETRIC AND MOUNTING DETAIL ═════════════════ */
  var C30 = Math.cos(Math.PI / 6);
  function isoRaw(p) { return [(p[0] - p[1]) * C30, (p[0] + p[1]) * 0.5 - p[2]]; }
  // projection that fits the given 3-D points into box {x, y, w, h}
  function isoFit(pts, box) {
    var a = pts.map(isoRaw), mnX = Infinity, mxX = -Infinity, mnY = Infinity, mxY = -Infinity;
    a.forEach(function (q) { mnX = Math.min(mnX, q[0]); mxX = Math.max(mxX, q[0]); mnY = Math.min(mnY, q[1]); mxY = Math.max(mxY, q[1]); });
    var sc = Math.min(box.w / Math.max(1e-6, mxX - mnX), box.h / Math.max(1e-6, mxY - mnY));
    var ox = box.x + (box.w - (mxX - mnX) * sc) / 2 - mnX * sc, oy = box.y + (box.h - (mxY - mnY) * sc) / 2 - mnY * sc;
    var P = function (p) { var r = isoRaw(p); return [+(ox + r[0] * sc).toFixed(2), +(oy + r[1] * sc).toFixed(2)]; };
    P.sc = sc; return P;
  }
  // box with its three visible faces (top, front y = max, right x = max)
  function box3(P, x0, y0, z0, dx, dy, dz, o) {
    o = o || {}; var x1 = x0 + dx, y1 = y0 + dy, z1 = z0 + dz, w = o.w == null ? 0.3 : o.w, c = o.c || INK;
    return poly([[x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]].map(P), { fill: o.top || '#f3f4f6', c: c, w: w, op: o.op })
      + poly([[x0, y1, z0], [x1, y1, z0], [x1, y1, z1], [x0, y1, z1]].map(P), { fill: o.front || '#e5e7eb', c: c, w: w, op: o.op })
      + poly([[x1, y0, z0], [x1, y1, z0], [x1, y1, z1], [x1, y0, z1]].map(P), { fill: o.side || '#d1d5db', c: c, w: w, op: o.op });
  }
  function pl3(P, pts, o) { return pl(pts.map(P), o); }
  function viewTitle(x, y, no, t, sub) {
    return circ(x + 3.2, y - 1.2, 3.2, { w: 0.5 }) + tx(x + 3.2, y, no, { s: 2.8, b: 1, a: 'middle' }) + tx(x + 8.6, y - 0.4, t, { s: 2.8, b: 1 })
      + ln(x + 8.6, y + 0.9, x + 8.6 + Math.min(120, t.length * 1.75), y + 0.9, { w: 0.5 }) + (sub ? tx(x + 8.6, y + 3.6, sub, { s: 1.8, c: GREY }) : '');
  }
  // leader callouts in two label columns; items {p:[X,Y], t, d}
  function callouts(items, colL, colR, wl, yMin, yMax) {
    var s = '', mid = (colL + wl + colR) / 2;
    ['L', 'R'].forEach(function (side) {
      var list = items.filter(function (it) { return (it.side || (it.p[0] < mid ? 'L' : 'R')) === side; }).sort(function (a, b) { return a.p[1] - b.p[1]; });
      var lines = list.map(function (it) { return wrapW(it.d || '', wl, 1.65).slice(0, 2); });
      var hgt = lines.map(function (l) { return 4.2 + l.length * 2.5; }), ys = [], i;
      for (i = 0; i < list.length; i++) ys.push(Math.max(list[i].p[1], i ? ys[i - 1] + hgt[i - 1] : yMin));
      for (i = list.length - 1; i >= 0; i--) ys[i] = Math.min(ys[i], i === list.length - 1 ? yMax - hgt[i] + 3 : ys[i + 1] - hgt[i]);
      list.forEach(function (it, k) {
        var y = ys[k], x0 = side === 'L' ? colL : colR, ax = side === 'L' ? colL + wl : colR;
        s += tx(x0, y - 0.9, fitW(it.t, wl, 2), { s: 2, b: 1 }) + ln(x0, y, x0 + wl, y, { w: 0.35 });
        lines[k].forEach(function (l, li) { s += tx(x0, y + 2.6 + li * 2.5, l, { s: 1.65, c: GREY }); });
        s += pl([[ax, y], [ax + (side === 'L' ? 3 : -3), y], it.p], { w: 0.3 }) + '<circle cx="' + it.p[0] + '" cy="' + it.p[1] + '" r="0.7" fill="' + INK + '"/>';
      });
    });
    return s;
  }

  function sheetS2(m) {
    var c = m.c, E = m.E, mt = m.mount, rr = mt.railsPerRun === 3 ? 3 : 2, q = E.qty, F = m.fault, G = m.grd, s = '';
    s += sheetHead('SYSTEM ISOMETRIC AND MOUNTING DETAIL', 'Isometric views, not to scale. Equipment positions and conduit routes are indicative — fix them on site with the installer and the electrical engineer.');
    var cOf = function (tag) { for (var i = 0; i < m.circuits.length; i++) if (m.circuits[i].tag === tag) return m.circuits[i]; return null; };
    var w1 = m.circuits.filter(function (k) { return /^W1/.test(k.tag); })[0], w2 = cOf('W2'), w3 = cOf('W3'), w4 = cOf('W4'), w5 = cOf('W5');
    var cab = function (k) { return k ? k.cable : '—'; };
    var DCR = '#dc2626', BAT = '#b45309', ACB = '#1d4ed8', GND = '#15803d';

    // design basis (top left)
    var basis = [
      ['CODE', 'PEC 2017 Part 1 (edition adopted by the building official): Art. 6.90 PV, 2.40 OCPD, 2.50 grounding, 3.10 conductors'],
      ['PV ARRAY', c.panels + ' × ' + c.panelW + ' Wp = ' + f(c.pvKwp, 2) + ' kWp on ' + mt.runCount + ' run(s): ' + mt.runs.join(' + ')],
      ['MPPT / STRINGS', m.sets.length + ' PV input(s), balanced: ' + m.sets.join(' + ') + ' modules'],
      ['PV DC DEVICES', E.vdcPvRating + ' V DC class (FDG: 400 / 600 / 1000 V); longest string Voc at ' + m.inp.site.tMin + ' °C = ' + f(E.stringVocCold, 0) + ' V'],
      ['PV OCPD', E.dcSets + ' × CB-PV ' + E.dcPvBr + ' A 2P = Isc × 1.25 × 1.25 → next standard; SPD-DC Type 2 per input'],
      ['CONDUCTORS', 'Cu; W1 ' + cab(w1) + (w3 ? '; W3 ' + cab(w3) : '') + (w2 ? '; W2 ' + cab(w2) : '') + ' (E-4)'],
      ['BREAKING kA', 'AC ' + F.acSel + ' kA' + (F.gridSel ? ', service ' + F.gridSel + ' kA' : '') + (F.batSel ? ', battery ' + F.batSel + ' kA DC' : '') + ', PV ' + F.pvSel + ' kA DC' + (F.confirmed ? '' : ' (fault data assumed)')],
      ['GROUNDING', 'G1 bonding 14 mm² bare Cu; G2 grounding electrode conductor ≥ ' + f(G.gec, 1) + ' mm² Cu to rod'],
      ['MOUNTING', rr + ' rails per run' + (rr === 3 ? ' — HIGH WIND (mountain top / coastal)' : ' — standard') + '; ' + (2 * rr) + ' end clamps, ' + rr + ' lugs per run']
    ];
    var bx = 14, by = 26, bw = 226, bh = 259;
    s += rc(bx, by, bw, bh, { w: 0.35 });
    var bt = table(bx + 3, by + 3, [26, 130], ['ITEM', 'DESIGN BASIS (FROM THE QUOTATION AND E-4)'], basis.map(function (r) { return [{ t: r[0], b: 1 }, r[1]]; }), { fs: 1.8, rh: 4, hh: 4.4 });
    s += bt.svg;
    // legend
    var lx = bx + bw - 61, ly = by + 4;
    s += rc(lx, ly - 1, 60, 41, { w: 0.35 }) + tx(lx + 2, ly + 3, 'LEGEND', { s: 2.2, b: 1 });
    [['PV DC string conductors (W1)', DCR, ''], ['Battery DC (W2)', BAT, ''], ['AC conductors (W3–W5)', ACB, ''], ['Bonding / grounding (G1, G2)', GND, ''], ['Below grade', GND, '1.2 0.9'], ['Utility service (by others)', GREY, '2 1']]
      .forEach(function (r, i) { var yy = ly + 8 + i * 5; s += ln(lx + 3, yy, lx + 15, yy, { c: r[1], w: 0.9, d: r[2] || null }) + tx(lx + 18, yy + 0.7, r[0], { s: 1.75 }); });

    /* ── view 1: system isometric ── */
    var runs = (mt.runs && mt.runs.length ? mt.runs : [Math.max(1, c.panels)]).slice(0, 8);
    var MW = 1.134, ML = 2.278, GAP = 0.02, ROWG = 0.45;
    var tiltDeg = (m.roof && m.roof.planes && m.roof.planes[0] && isFinite(+m.roof.planes[0].tilt)) ? Math.min(30, Math.max(5, +m.roof.planes[0].tilt)) : 12;
    var tl = tiltDeg * Math.PI / 180, ct = Math.cos(tl), st = Math.sin(tl);
    var maxK = Math.max.apply(null, runs);
    var nBat = Math.min(c.batQ || 0, 3), invN = Math.min(c.invQ || 1, 2);
    var wallNeed = 0.4 + invN * 0.95 + (nBat ? nBat * 0.62 + 0.3 : 0) + 0.85 + (m.hyb ? 0.8 : 0) + 1.2;
    var L = Math.max(wallNeed, maxK * (MW + GAP) + 1.6, 6.5), Sl = 0.6 + runs.length * (ML + ROWG) + 0.2, Hw = 3.0, D = Sl * ct, Hb = Hw + Sl * st;
    var R = function (u, v, h) { return [u, D - v * ct, Hw + v * st + (h || 0)]; };
    var rodX = Math.max(1, L - 1.6), rodY = D + 1.5;
    var gnd = [[-0.3, -0.3, 0], [L + 1.2, -0.3, 0], [L + 1.2, D + 1.9, 0], [-0.3, D + 1.9, 0]];
    var fitPts = gnd.concat([[0, 0, Hb + 0.2], [L, 0, Hb + 0.2], [L - 0.5, D + 1.5, -2.5], [L + 1.6, D - 0.55, Hw + 1]]);
    var P = isoFit(fitPts, { x: bx + 45, y: by + bt.h + 9, w: bw - 90, h: bh - bt.h - 22 });
    s += poly(gnd.map(P), { fill: '#f3f4f6', c: '#d1d5db', w: 0.3 });
    s += poly([[L, D, 0], [L, 0, 0], [L, 0, Hb], [L, D, Hw]].map(P), { fill: '#e5e7eb', w: 0.45 });
    s += poly([[0, D, 0], [L, D, 0], [L, D, Hw], [0, D, Hw]].map(P), { fill: '#f8fafc', w: 0.45 });
    s += poly([R(0, 0), R(L, 0), R(L, Sl), R(0, Sl)].map(P), { fill: '#cbd5e1', w: 0.5 });
    for (var u = 0.4; u < L; u += 0.4) s += ln(P(R(u, 0))[0], P(R(u, 0))[1], P(R(u, Sl))[0], P(R(u, Sl))[1], { w: 0.12, c: '#94a3b8' });
    // runs: rails then modules
    var railPos = []; for (var j = 0; j < rr; j++) railPos.push(ML * (2 * j + 1) / (2 * rr));
    var firstRun = null, lastModC = null, railEnd = null;
    runs.forEach(function (k, i) {
      var v0 = 0.6 + i * (ML + ROWG), Lr = k * MW + (k - 1) * GAP, u0 = (L - Lr) / 2;
      if (!firstRun) firstRun = { u0: u0, v0: v0, Lr: Lr };
      railPos.forEach(function (vr) { var a = P(R(u0 - 0.14, v0 + vr, 0.06)), b = P(R(u0 + Lr + 0.14, v0 + vr, 0.06)); s += ln(a[0], a[1], b[0], b[1], { w: 0.6, c: '#475569' }); if (!railEnd && i === 0) railEnd = b; });
      for (var n = 0; n < k; n++) {
        var uu = u0 + n * (MW + GAP);
        s += poly([R(uu, v0, 0.1), R(uu + MW, v0, 0.1), R(uu + MW, v0 + ML, 0.1), R(uu, v0 + ML, 0.1)].map(P), { fill: '#1e3a8a', op: 0.82, c: '#0f172a', w: 0.25 });
        [1 / 3, 2 / 3].forEach(function (fr) { var a = P(R(uu + MW * fr, v0, 0.1)), b = P(R(uu + MW * fr, v0 + ML, 0.1)); s += ln(a[0], a[1], b[0], b[1], { w: 0.1, c: '#93c5fd' }); });
        [0.25, 0.5, 0.75].forEach(function (fr) { var a = P(R(uu, v0 + ML * fr, 0.1)), b = P(R(uu + MW, v0 + ML * fr, 0.1)); s += ln(a[0], a[1], b[0], b[1], { w: 0.1, c: '#93c5fd' }); });
      }
      var lab = P(R(u0 - 0.35, v0 + ML / 2, 0.1)); s += tx(lab[0], lab[1], 'R' + (i + 1), { s: 1.6, b: 1, a: 'end', c: GREY });
      if (i === runs.length - 1) lastModC = P(R(u0 + MW * 1.5, v0 + ML * 0.55, 0.1));
    });
    if (mt.runs.length > runs.length) { var nt = P(R(L / 2, Sl, 0.2)); s += tx(nt[0], nt[1] - 2, '+ ' + (mt.runs.length - runs.length) + ' more run(s) not drawn', { s: 1.7, a: 'middle', c: GREY, i: 1 }); }

    // equipment on the front wall (y = D)
    var Y = D, xs = 0.4, eq = {};
    eq.inv = { x: xs, z: 0.95, w: 0.75, h: 1.0 };
    eq.jb = { x: xs + 0.12, z: Hw - 0.9, w: 0.5, h: 0.5 };
    xs += invN * 0.95;
    if (nBat) { eq.bat = { x: xs, w: nBat * 0.62 - 0.07 }; eq.cbb = { x: xs + 0.1, z: 1.55, w: 0.36, h: 0.42 }; xs += nBat * 0.62 + 0.3; }
    eq.acdb = { x: xs, z: 1.25, w: 0.55, h: 0.62 }; xs += 0.85;
    if (m.hyb) { eq.ats = { x: xs, z: 1.25, w: 0.48, h: 0.62 }; xs += 0.8; }
    eq.mdp = { x: xs, z: 1.1, w: 0.62, h: 0.82 };
    eq.eb = { x: xs + 0.06, z: 0.35, w: 0.5, h: 0.08 };
    var cen = function (e, dy) { return P([e.x + e.w / 2, Y + (dy || 0.2), e.z + e.h / 2]); };
    var top = function (e, fx) { return [e.x + e.w * (fx == null ? 0.5 : fx), Y + 0.1, e.z + e.h]; };
    for (var iv = 0; iv < invN; iv++) s += box3(P, eq.inv.x + iv * 0.95, Y, eq.inv.z, eq.inv.w, 0.24, eq.inv.h, { front: '#dbeafe', top: '#eff6ff', side: '#bfdbfe' });
    s += box3(P, eq.jb.x, Y, eq.jb.z, eq.jb.w, 0.16, eq.jb.h, {});
    if (nBat) for (var bi = 0; bi < nBat; bi++) s += box3(P, eq.bat.x + bi * 0.62, Y, 0, 0.55, 0.46, 1.05, { front: '#dcfce7', top: '#f0fdf4', side: '#bbf7d0' });
    if (eq.cbb) s += box3(P, eq.cbb.x, Y, eq.cbb.z, eq.cbb.w, 0.14, eq.cbb.h, {});
    s += box3(P, eq.acdb.x, Y, eq.acdb.z, eq.acdb.w, 0.16, eq.acdb.h, {});
    if (eq.ats) s += box3(P, eq.ats.x, Y, eq.ats.z, eq.ats.w, 0.18, eq.ats.h, {});
    s += box3(P, eq.mdp.x, Y, eq.mdp.z, eq.mdp.w, 0.16, eq.mdp.h, { front: '#f1f5f9' });
    s += box3(P, eq.eb.x, Y, eq.eb.z, eq.eb.w, 0.05, eq.eb.h, { front: '#d97706', top: '#f59e0b', side: '#b45309' });
    // meter on the right wall
    var mY = D - 0.75;
    if (!m.off) s += box3(P, L, mY, 1.45, 0.16, 0.36, 0.5, {});

    // conductors
    var fr = firstRun, ux = eq.jb.x + eq.jb.w / 2;
    s += pl3(P, [R(fr.u0 + 0.3, fr.v0, 0.12), R(ux, 0.05, 0.08), [ux, Y + 0.08, Hw], [ux, Y + 0.08, eq.jb.z + eq.jb.h]], { c: DCR, w: 0.9 });
    s += pl3(P, [[ux, Y + 0.1, eq.jb.z], [ux, Y + 0.12, eq.inv.z + eq.inv.h]], { c: DCR, w: 0.9 });
    s += pl3(P, [R(fr.u0 - 0.14, fr.v0 + railPos[0], 0.06), R(0.15, 0.05, 0.05), [0.15, Y + 0.03, Hw], [0.15, Y + 0.03, eq.eb.z + 0.04], [eq.eb.x, Y + 0.03, eq.eb.z + 0.04]], { c: GND, w: 0.6 });
    if (nBat) {
      var bt0 = [eq.bat.x + 0.27, Y + 0.23, 1.05];
      s += pl3(P, [bt0, [eq.bat.x + 0.27, Y + 0.08, 1.05], [eq.cbb.x + eq.cbb.w / 2, Y + 0.08, eq.cbb.z]], { c: BAT, w: 0.9 });
      s += pl3(P, [[eq.cbb.x, Y + 0.08, eq.cbb.z + eq.cbb.h / 2], [eq.inv.x + eq.inv.w, Y + 0.12, eq.cbb.z + eq.cbb.h / 2]], { c: BAT, w: 0.9 });
    }
    var zAc = 2.45, invTop = [eq.inv.x + eq.inv.w * 0.75, Y + 0.12, eq.inv.z + eq.inv.h];
    var acdbTop = top(eq.acdb), downTo = eq.ats ? eq.ats : eq.mdp;
    s += pl3(P, [invTop, [invTop[0], Y + 0.1, zAc], [acdbTop[0], Y + 0.1, zAc], acdbTop], { c: ACB, w: 0.9 });
    s += pl3(P, [top(eq.acdb, 0.8), [eq.acdb.x + eq.acdb.w * 0.8, Y + 0.1, zAc - 0.15], [downTo.x + downTo.w * 0.3, Y + 0.1, zAc - 0.15], top(downTo, 0.3)], { c: ACB, w: 0.9 });
    if (eq.ats) s += pl3(P, [top(eq.ats, 0.7), [eq.ats.x + eq.ats.w * 0.7, Y + 0.1, zAc - 0.3], [eq.mdp.x + eq.mdp.w * 0.3, Y + 0.1, zAc - 0.3], top(eq.mdp, 0.3)], { c: ACB, w: 0.9 });
    var w4pt = null;
    if (!m.off) {
      var to4 = eq.ats ? top(eq.ats, 0.5) : top(eq.mdp, 0.6);
      var pathW4 = [[L + 0.08, mY + 0.18, 1.95], [L + 0.05, mY + 0.18, zAc + 0.1], [L + 0.05, Y + 0.05, zAc + 0.1], [to4[0], Y + 0.05, zAc + 0.1], to4];
      s += pl3(P, pathW4, { c: ACB, w: 0.9 });
      w4pt = P([L + 0.05, (mY + Y) / 2, zAc + 0.1]);
      s += pl3(P, [[L + 0.1, mY + 0.18, 1.95], [L + 0.1, mY + 0.18, Hw + 0.9], [L + 1.6, mY + 0.18, Hw + 0.9]], { c: GREY, w: 0.6, d: '2 1' });
      var se = P([L + 1.6, mY + 0.18, Hw + 0.9]); s += tx(se[0] + 1, se[1] + 0.6, 'FROM UTILITY', { s: 1.6, b: 1, c: GREY });
    }
    // G2: earth bar → rod
    var ebc = [eq.eb.x + eq.eb.w / 2, Y + 0.05, eq.eb.z];
    rodX = ebc[0]; rodY = D + 1.3;
    s += pl3(P, [ebc, [ebc[0], Y + 0.05, 0.02], [rodX, rodY, 0.02]], { c: GND, w: 0.6 });
    s += pl3(P, [[rodX, rodY, 0], [rodX, rodY, -2.4]], { c: GND, w: 0.6, d: '1.2 0.9' }) + pl3(P, [[rodX, rodY, -0.05], [rodX, rodY, -2.4]], { c: BAT, w: 1.1, d: '1.2 0.9' });
    var rh0 = P([rodX, rodY, 0]); s += circ(rh0[0], rh0[1], 0.9, { fill: '#f59e0b', w: 0.3 });

    // callouts
    var co = [];
    co.push({ p: lastModC, t: 'PV MODULES', d: c.panels + ' × ' + c.panelW + ' Wp on ' + mt.runCount + ' run(s): ' + mt.runs.join(' + ') });
    if (railEnd) co.push({ p: railEnd, t: 'MOUNTING RAILS', d: rr + ' per run' + (rr === 3 ? ' (high wind)' : '') + ' · ' + mt.rails + ' × 2.4 m · detail 2' });
    co.push({ p: P(R(ux, 0.05, 0.08)), t: 'W1 PV STRINGS', d: m.sets.length + ' string(s) · ' + cab(w1) + ' in UV-rated conduit' });
    co.push({ p: P([0.15, Y + 0.03, Hw * 0.55]), t: 'G1 BONDING', d: '14 mm² bare Cu: rails (' + mt.lugs + ' lugs), frames, boxes → earth bar', side: 'L' });
    co.push({ p: cen(eq.jb, 0.16), t: 'JB-1 PV DC BOX', d: E.dcSets + ' × CB-PV ' + E.dcPvBr + ' A + SPD-DC · ' + E.vdcPvRating + ' V DC · ' + F.pvSel + ' kA' });
    co.push({ p: cen(eq.inv, 0.24), t: 'INV-1' + (c.invQ > 1 ? ' (× ' + c.invQ + ')' : ''), d: (c.sInvKw || '') + ' kW ' + (c.invType || '') });
    if (nBat) {
      co.push({ p: P([eq.bat.x + 0.3, Y + 0.46, 0.55]), t: 'BATTERY BANK', d: c.batQ + ' × ' + c.V_DC_BAT + ' V · W2 ' + cab(w2) });
      co.push({ p: cen(eq.cbb, 0.14), t: 'CB-BAT', d: E.dcBatMain + ' A 2P ' + c.V_DC_BAT + ' V DC · ' + (F.batSel ? F.batSel + ' kA' : 'kA INPUT') });
    }
    co.push({ p: cen(eq.acdb, 0.16), t: 'ACDB (INVERTER AC)', d: q.acBreakers + ' × ' + E.acBr + ' A · ' + F.acSel + ' kA + SPD-AC · W3 ' + cab(w3) });
    if (eq.ats) co.push({ p: cen(eq.ats, 0.18), side: 'R', t: 'ATS-1', d: E.gridIso + ' A · ' + F.acSel + ' kA · W5 ' + cab(w5) + ' to MDP' });
    co.push({ p: cen(eq.mdp, 0.16), side: 'R', t: 'MDP', d: 'Main distribution panel (existing / by others) — verify' });
    if (!m.off) co.push({ p: w4pt, t: 'W4 UTILITY SERVICE', d: cab(w4) + ' · kWh meter · CB-GRID ' + (F.gridSel ? F.gridSel + ' kA' : '') + ' by others' });
    co.push({ p: P([ebc[0], Y + 0.05, 0.15]), side: 'R', t: 'G2 GROUNDING ELECTRODE COND.', d: '≥ ' + f(G.gec, 1) + ' mm² Cu (BOM 14 mm² bare Cu) · earth bar' });
    co.push({ p: P([rodX, rodY, -1.2]), side: 'R', t: 'GROUND ROD', d: 'Cu-clad 2.5 m × 5/8" with clamp (BOM)' });
    s += callouts(co.filter(function (k) { return k.p; }), bx + 3, bx + bw - 3 - 40, 40, by + bt.h + 12, by + bh - 12);
    s += viewTitle(bx + 4, by + bh - 4, '1', 'SYSTEM ISOMETRIC', 'NTS · roof tilt ' + f(tiltDeg, 0) + '° illustrative · ' + (m.hyb ? 'hybrid' : m.gt ? 'grid-tie' : 'off-grid') + ' topology per E-3');

    /* ── view 2: mounting detail ── */
    var dx = 246, dy = 26, dw = 84, dh = 112;
    s += rc(dx, dy, dw, dh, { w: 0.35 });
    var g = 0.02, rx0 = -0.16, rx1 = 2.75;
    var dpts = [[-0.45, -0.25, 0], [2.95, -0.25, 0], [2.95, ML + 0.25, 0], [-0.45, ML + 0.25, 0], [-0.45, -0.25, 0.25], [2.95, ML + 0.25, 0.25]];
    var Q = isoFit(dpts, { x: dx + 4, y: dy + 5, w: dw - 8, h: dh - 22 });
    s += poly([[-0.45, -0.25, 0], [2.95, -0.25, 0], [2.95, ML + 0.25, 0], [-0.45, ML + 0.25, 0]].map(Q), { fill: '#e2e8f0', w: 0.35 });
    for (var cu = -0.35; cu < 2.95; cu += 0.18) { var a1 = Q([cu, -0.25, 0]), b1 = Q([cu, ML + 0.25, 0]); s += ln(a1[0], a1[1], b1[0], b1[1], { w: 0.1, c: '#94a3b8' }); }
    var dRail = railPos, lfX = [0.25, 1.4, 2.5];
    dRail.forEach(function (yr) { lfX.forEach(function (xx) { s += box3(Q, xx, yr - 0.03, 0, 0.06, 0.06, 0.07, { front: '#9ca3af', top: '#d1d5db', side: '#6b7280', w: 0.2 }); }); });
    dRail.forEach(function (yr) { s += box3(Q, rx0, yr - 0.02, 0.07, rx1 - rx0, 0.04, 0.04, { front: '#cbd5e1', top: '#e5e7eb', side: '#94a3b8', w: 0.2 }); s += box3(Q, 2.25, yr - 0.03, 0.065, 0.16, 0.06, 0.05, { front: '#64748b', top: '#94a3b8', side: '#475569', w: 0.2 }); });
    [0, MW + g].forEach(function (x0) { s += box3(Q, x0, 0, 0.11, MW, ML, 0.035, { top: '#1e3a8a', front: '#334155', side: '#1e293b', op: 0.62, w: 0.25 }); });
    dRail.forEach(function (yr) {
      s += box3(Q, -0.05, yr - 0.03, 0.11, 0.05, 0.06, 0.06, { front: '#475569', top: '#64748b', side: '#334155', w: 0.2 });
      s += box3(Q, MW - 0.01, yr - 0.03, 0.145, g + 0.02, 0.06, 0.02, { front: '#475569', top: '#64748b', side: '#334155', w: 0.2 });
      var le = Q([rx0, yr, 0.09]); s += circ(le[0], le[1], 0.55, { fill: '#f59e0b', w: 0.25 });
    });
    s += pl3(Q, [[rx0, dRail[0], 0.09], [rx0 - 0.15, dRail[0] + 0.25, 0.02], [rx0 - 0.15, dRail[dRail.length - 1], 0.02], [rx0, dRail[dRail.length - 1], 0.09]], { c: GND, w: 0.5 });
    var bal = [[1, Q([MW * 0.5, ML * 0.45, 0.15]), 'PV module (portrait), frame bonded through listed clamps'],
      [2, Q([2.7, dRail[dRail.length - 1], 0.11]), rr + ' aluminium rails per run' + (rr === 3 ? ' — high wind' : '')],
      [3, Q([2.53, dRail[0] + 0.03, 0.03]), 'L-foot / roof hook with EPDM, fixed to purlin'],
      [4, Q([MW + 0.01, dRail[0], 0.165]), 'Mid clamp between adjacent modules'],
      [5, Q([-0.03, dRail[dRail.length - 1], 0.17]), 'End clamp, 2 per rail per run'],
      [6, Q([2.33, dRail[0], 0.115]), 'Splice kit at rail joints'],
      [7, Q([rx0, dRail[0], 0.09]), 'Grounding lug per rail + G1 bonding jumper']];
    var bpos = [[dx + 10, dy + 10], [dx + dw - 8, dy + 12], [dx + dw - 8, dy + 50], [dx + 40, dy + 12], [dx + 8, dy + 46], [dx + dw - 10, dy + 76], [dx + 8, dy + 72]];
    bal.forEach(function (b, i) { var bp = bpos[i]; s += ln(bp[0], bp[1], b[1][0], b[1][1], { w: 0.3 }) + '<circle cx="' + b[1][0] + '" cy="' + b[1][1] + '" r="0.6" fill="' + INK + '"/>' + circ(bp[0], bp[1], 2.3, { w: 0.4 }) + tx(bp[0], bp[1] + 0.8, String(b[0]), { s: 2.1, b: 1, a: 'middle' }); });
    s += viewTitle(dx + 3, dy + dh - 4, '2', 'MOUNTING DETAIL — ' + rr + ' RAILS', 'NTS · one run end shown');
    var ky = dy + dh + 3;
    var kt = table(dx, ky, [8, 76], ['NO.', 'COMPONENT (DETAIL 2)'], bal.map(function (b) { return [{ t: String(b[0]), b: 1 }, b[2]]; }), { fs: 1.75, rh: 3.7, hh: 4 });
    s += kt.svg; ky += kt.h + 4;
    s += tx(dx, ky, 'QUANTITIES PER RUN OF k MODULES', { s: 2.1, b: 1 }); ky += 1.5;
    var qrow = [['Rails 2.4 m', rr + ' × ⌈k/2⌉', String(mt.rails)], ['L-feet', '3 per rail', String(mt.lFeet)], ['Mid clamps', rr + ' × (k − 1)', String(mt.midClamps)],
      ['End clamps', String(2 * rr), String(mt.endClamps)], ['Splice kits', rr + ' × (⌈k/2⌉ − 1)', String(mt.splices)], ['Grounding lugs', String(rr), String(mt.lugs)]];
    var qt = table(dx, ky, [26, 32, 26], ['ITEM', 'PER RUN', 'PROJECT (BOM)'], qrow, { fs: 1.75, rh: 3.7, hh: 4 });
    s += qt.svg; ky += qt.h + 5;
    s += tx(dx, ky, 'NOTES', { s: 2.1, b: 1 }); ky += 3.6;
    ['Use 3 rails per run on windy sites (mountain top, near the sea). Rail span, L-foot spacing and roof fixing per the mounting manufacturer and a structural check of the roof.',
      'Bond every rail of every run (one lug per rail) to G1; keep DC string + and − together in UV-rated conduit and label PV DC boxes and conduits per PEC Art. 6.90.',
      'Diagrammatic only: conduit sizes, routes and equipment positions are fixed on site; ratings and sizes are on E-3 and E-4.']
      .forEach(function (nt, i) { wrapW((i + 1) + '. ' + nt, 84, 1.7).forEach(function (l, li) { if (ky < 284) s += tx(dx + (li ? 3 : 0), ky, l, { s: 1.7 }); ky += 2.6; }); ky += 0.5; });
    return s;
  }

  /* ── registry + document ────────────────────────────────────── */
  var VERSION = 'v1.3.1';
  var SHEET_SCALE = { S1: 'NTS' };
  var SHEETS = [
    { no: 'E-0', title: 'Cover sheet, project data and sheet index', draw: sheetE0 },
    { no: 'E-1', title: 'General notes, symbols legend and abbreviations', draw: sheetE1 },
    { no: 'E-2', title: 'PV string wiring diagram and string calculation', draw: sheetE2 },
    { no: 'E-3', title: 'Single-line diagram', draw: sheetE3 },
    { no: 'E-4', title: 'Schedules and calculations', draw: sheetE4 },
    { no: 'S-1', title: 'PV array layout, stringing and mounting', draw: sheetS1, scaleKey: 'S1' },
    { no: 'S-2', title: 'System isometric and mounting detail', draw: sheetS2 }
  ];

  function sheetSvg(m, sheet, idx, total) {
    var body = sheet.draw(m);
    var sh = Object.assign({}, sheet, { scale: sheet.scaleKey ? SHEET_SCALE[sheet.scaleKey] : 'NTS' });
    return '<section class="sheet" id="sheet-' + sheet.no + '"><svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + W + ' ' + H + '" font-family="Arial, Helvetica, sans-serif">'
      + '<rect width="' + W + '" height="' + H + '" fill="#fff"/>' + frame() + body + titleBlock(m, sh, idx, total) + '</svg></section>';
  }

  function inputsForm(inp) {
    function fld(g, k, label, hint, type) {
      var v = inp[g][k]; type = type || 'number';
      if (type === 'check') return '<label class="ck"><input type="checkbox" data-g="' + g + '" data-k="' + k + '"' + (v ? ' checked' : '') + '> ' + esc(label) + '</label>';
      return '<label><span>' + esc(label) + (hint ? ' <i>' + esc(hint) + '</i>' : '') + '</span><input type="' + (type === 'text' ? 'text' : 'number') + '" step="any" data-g="' + g + '" data-k="' + k + '" value="' + esc(v) + '"></label>';
    }
    return '<aside id="drawer"><h2>Design inputs</h2><p class="hint">Saved on this device and used by every sheet. Leave blank when unknown — the sheet shows INPUT REQUIRED instead of guessing.</p>'
      + '<h3>Project</h3>' + fld('project', 'address', 'Site address', '', 'text') + fld('project', 'preparedBy', 'Designed by', '', 'text') + fld('project', 'checkedBy', 'Checked by', '', 'text')
      + '<h3>PV module (STC datasheet)</h3>' + fld('module', 'model', 'Model', '', 'text') + fld('module', 'voc', 'Voc', 'V') + fld('module', 'vmp', 'Vmp', 'V') + fld('module', 'isc', 'Isc', 'A') + fld('module', 'imp', 'Imp', 'A · blank = Pmax ÷ Vmp')
      + fld('module', 'bVoc', 'Temp. coeff. Voc', '%/°C') + fld('module', 'gVmp', 'Temp. coeff. Vmp', '%/°C · use Pmax coeff. if not given') + fld('module', 'maxFuse', 'Max series fuse rating', 'A') + fld('module', 'confirmed', 'Values checked against the purchased module datasheet', '', 'check')
      + '<h3>Inverter DC input (datasheet)</h3>' + fld('inverter', 'model', 'Model', '', 'text') + fld('inverter', 'vdcMax', 'Max DC input voltage', 'V') + fld('inverter', 'mpptMin', 'MPPT range min', 'V') + fld('inverter', 'mpptMax', 'MPPT range max', 'V') + fld('inverter', 'iscMax', 'Max input Isc per MPPT', 'A') + fld('inverter', 'confirmed', 'Values checked against the inverter datasheet', '', 'check')
      + '<h3>Site temperatures</h3>' + fld('site', 'tMin', 'Lowest ambient', '°C') + fld('site', 'tCellMax', 'Highest cell temperature', '°C') + fld('site', 'confirmed', 'Confirmed for this site', '', 'check')
      + '<h3>Cable runs (one way)</h3>' + fld('runs', 'pv', 'PV strings → inverter', 'm') + fld('runs', 'bat', 'Battery → inverter', 'm') + fld('runs', 'inv', 'Inverter → ATS / MDP', 'm') + fld('runs', 'grid', 'Utility service → ATS / MDP', 'm') + fld('runs', 'mdp', 'ATS → MDP', 'm') + fld('runs', 'measured', 'Lengths measured on site', '', 'check')
      + '<h3>Voltage-drop limits</h3>' + fld('vd', 'dc', 'DC circuits', '%') + fld('vd', 'ac', 'AC circuits', '%')
      + '<h3>Conductor conditions</h3>' + fld('cond', 'ambRoof', 'Ambient, roof / outdoor runs', '°C') + fld('cond', 'ambIn', 'Ambient, indoor runs', '°C') + fld('cond', 'pvShared', 'PV strings share one raceway', '', 'check') + fld('cond', 'confirmed', 'Conditions confirmed for this site', '', 'check')
      + '<h3>Fault current</h3>' + fld('fault', 'kva', 'Utility transformer', 'kVA') + fld('fault', 'z', 'Transformer impedance', '% Z') + fld('fault', 'batKa', 'Battery short-circuit current per string', 'kA · datasheet') + fld('fault', 'confirmed', 'Values confirmed (utility / datasheet)', '', 'check')
      + '<h3>Conductor sizes (mm², blank = auto-selected per PEC tables)</h3>' + fld('sizes', 'pv', 'W1 PV strings', 'BOM quotes 6 mm² PV wire') + fld('sizes', 'bat', 'W2 Battery') + fld('sizes', 'inv', 'W3 Inverter AC') + fld('sizes', 'grid', 'W4 Utility') + fld('sizes', 'mdp', 'W5 ATS → MDP')
      + '<div class="btns"><button id="apply">Apply and redraw</button><button id="reset" class="s">Reset to defaults</button></div></aside>';
  }


  /* A3 PDF file written in the page itself (no print dialog): each sheet is rendered to a 200 dpi JPEG
     and placed on an A3 landscape page. Used where the print path cannot select A3 (Android app shells
     before 3.11) and offered as a direct download everywhere. Inserted into the plan-set page as source. */
  function planSetA3Pdf(btn) {
    var DPI = 200, PW = Math.round(420 / 25.4 * DPI), PH = Math.round(297 / 25.4 * DPI);
    var svgs = [].slice.call(document.querySelectorAll('.sheet svg')), jpgs = [], i = 0, label = btn ? btn.textContent : '';
    if (btn) { btn.disabled = true; }
    function done(err) { if (btn) { btn.disabled = false; btn.textContent = label; } if (err) alert('Could not make the PDF: ' + err); }
    function pdf() {
      var pw = '1190.55', ph = '841.89', obj = [], kids = [];
      jpgs.forEach(function (d, k) {
        var im = 3 + 3 * k, ct = im + 1, pg = im + 2, cs = 'q ' + pw + ' 0 0 ' + ph + ' 0 0 cm /Im0 Do Q';
        obj[im] = '<< /Type /XObject /Subtype /Image /Width ' + PW + ' /Height ' + PH + ' /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ' + d.length + ' >>\nstream\n' + d + '\nendstream';
        obj[ct] = '<< /Length ' + cs.length + ' >>\nstream\n' + cs + '\nendstream';
        obj[pg] = '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ' + pw + ' ' + ph + '] /Resources << /XObject << /Im0 ' + im + ' 0 R >> >> /Contents ' + ct + ' 0 R >>';
        kids.push(pg + ' 0 R');
      });
      obj[1] = '<< /Type /Catalog /Pages 2 0 R >>';
      obj[2] = '<< /Type /Pages /Kids [' + kids.join(' ') + '] /Count ' + kids.length + ' >>';
      var out = '%PDF-1.4\n%âãÏÓ\n', off = [];
      for (var n = 1; n < obj.length; n++) { off[n] = out.length; out += n + ' 0 obj\n' + obj[n] + '\nendobj\n'; }
      var xr = out.length, x = 'xref\n0 ' + obj.length + '\n0000000000 65535 f \n';
      for (n = 1; n < obj.length; n++) x += ('000000000' + off[n]).slice(-10) + ' 00000 n \n';
      out += x + 'trailer\n<< /Size ' + obj.length + ' /Root 1 0 R >>\nstartxref\n' + xr + '\n%%EOF\n';
      var b = new Uint8Array(out.length); for (n = 0; n < out.length; n++) b[n] = out.charCodeAt(n) & 255;
      return b;
    }
    function save() {
      var blob = new Blob([pdf()], { type: 'application/pdf' }), a = document.createElement('a');
      a.href = URL.createObjectURL(blob); a.download = (document.title || 'Electrical plan set').replace(/[\\/:*?"<>|]+/g, '-') + ' (A3).pdf';
      document.body.appendChild(a); a.click(); setTimeout(function () { a.remove(); }, 1000); done();
    }
    function next() {
      if (i >= svgs.length) return save();
      if (btn) btn.textContent = 'Preparing PDF ' + (i + 1) + '/' + svgs.length + '…';
      var c0 = svgs[i++].cloneNode(true); c0.setAttribute('width', PW); c0.setAttribute('height', PH);
      var img = new Image();
      img.onload = function () {
        var c = document.createElement('canvas'); c.width = PW; c.height = PH;
        var g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, PW, PH); g.drawImage(img, 0, 0, PW, PH);
        var u = c.toDataURL('image/jpeg', 0.9); jpgs.push(atob(u.slice(u.indexOf(',') + 1))); c.width = c.height = 0;
        setTimeout(next, 0);
      };
      img.onerror = function () { done('sheet ' + i + ' could not be rendered'); };
      img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(new XMLSerializer().serializeToString(c0));
    }
    try { next(); } catch (e) { done(e.message); }
  }

  function build(cfg, opts) {
    var m = model(cfg, opts);
    var total = SHEETS.length;
    var sheets = SHEETS.map(function (sh, i) { return sheetSvg(m, sh, i + 1, total); }).join('\n');
    var chip = function (k, l) { return '<span class="chip" style="border-color:' + statusColour(k) + ';color:' + statusColour(k) + '">' + m.counts[k] + ' ' + l + '</span>'; };
    var checksHtml = m.checks.map(function (k, i) { return '<li><b style="color:' + statusColour(k.status) + '">' + statusText(k.status) + '</b> ' + esc(k.text) + ' <i>(' + esc(k.ref) + ')</i></li>'; }).join('');
    var html = '<!doctype html><html><head><meta charset="utf-8"><meta name="fdg-print-size" content="A3L"><title>Electrical plan set — ' + esc(m.c.clientName) + '</title><meta name="viewport" content="width=device-width,initial-scale=1">'
      + '<style>@page{size:420mm 297mm;margin:0}html,body{margin:0;background:#cbd5e1;font-family:Arial,Helvetica,sans-serif}'
      + '.toolbar{position:sticky;top:0;z-index:10;background:#1e293b;color:#fff;padding:9px 16px;display:flex;gap:8px;align-items:center;flex-wrap:wrap}'
      + '.toolbar h1{font-size:14px;margin:0 6px 0 0;font-weight:600}.toolbar .sp{flex:1}.st{background:#fef2f2;color:#b91c1c;border:1px solid #b91c1c;border-radius:4px;padding:3px 8px;font-size:11px;font-weight:700}'
      + '.chip{background:#fff;border:1.5px solid;border-radius:12px;padding:2px 9px;font-size:11px;font-weight:700}'
      + '.toolbar button{background:#3b82f6;color:#fff;border:0;padding:8px 13px;border-radius:5px;font-weight:600;cursor:pointer;font-size:12px}.toolbar button.s,#drawer button.s{background:#64748b}'
      + '.sheet{width:420mm;height:297mm;background:#fff;margin:14px auto;box-shadow:0 4px 20px rgba(0,0,0,.25);overflow:hidden;page-break-after:always;break-after:page}'
      + '.sheet:last-of-type{page-break-after:auto;break-after:auto}.sheet svg{width:420mm;height:297mm;display:block}'
      + '#drawer{position:fixed;top:0;right:0;bottom:0;width:min(380px,100vw);background:#fff;z-index:20;overflow:auto;padding:14px 16px 24px;box-shadow:-6px 0 24px rgba(0,0,0,.3);display:none;font-size:13px;color:#0f172a;box-sizing:border-box}'
      + '#drawer.open{display:block}#drawer h2{margin:0 0 4px;font-size:17px}#drawer h3{margin:14px 0 6px;font-size:13px;border-bottom:1px solid #e2e8f0;padding-bottom:3px}#drawer .hint{color:#64748b;font-size:12px;margin:0 0 6px}'
      + '#drawer label{display:flex;justify-content:space-between;gap:8px;align-items:center;margin:5px 0}#drawer label span{flex:1}#drawer label i{color:#64748b;font-style:normal;font-size:11px}#drawer input[type=number],#drawer input[type=text]{width:150px;padding:5px 6px;border:1px solid #cbd5e1;border-radius:4px;font-size:13px}'
      + '#drawer label.ck{justify-content:flex-start}#drawer .btns{display:flex;gap:8px;margin-top:16px}#drawer button{background:#2563eb;color:#fff;border:0;padding:9px 12px;border-radius:5px;font-weight:600;cursor:pointer}'
      + '#checks{max-width:1100px;margin:10px auto;background:#fff;padding:10px 16px;border-radius:6px;font-size:12px;display:none}#checks.open{display:block}#checks li{margin:3px 0}#checks i{color:#64748b}'
      + '@media print{html,body{background:#fff}.toolbar,#drawer,#checks{display:none!important}.sheet{margin:0;box-shadow:none;zoom:1!important}}</style></head><body>'
      + '<div class="toolbar"><h1>Electrical plan set · A3 · ' + total + ' sheets</h1><span class="st">' + STATUS_1 + ' — ' + STATUS_2 + '</span>'
      + chip('pass', 'pass') + chip('review', 'review') + chip('input', 'input req.') + '<span class="sp"></span>'
      + '<button class="s" id="tglChecks">☑ Checks</button><button class="s" id="tglInputs">⚙ Design inputs</button><button id="print">🖨 Print / Save PDF (A3)</button><button class="s" id="pdfA3">⬇ A3 PDF file</button><button class="s" id="close">✕ Close</button></div>'
      + '<ol id="checks">' + checksHtml + '</ol>'
      + inputsForm(m.inp)
      + sheets
      + '<script>(function(){var STORE=' + JSON.stringify(STORE) + ',DEF=' + JSON.stringify(DEFAULTS) + ';'
      + 'function fit(){var w=Math.max(320,document.documentElement.clientWidth-24),full=420*96/25.4,z=Math.min(1,w/full);[].forEach.call(document.querySelectorAll(".sheet"),function(s){s.style.zoom=z;});}'
      + 'window.addEventListener("resize",fit);window.addEventListener("beforeprint",function(){[].forEach.call(document.querySelectorAll(".sheet"),function(s){s.style.zoom=1;});});window.addEventListener("afterprint",fit);fit();'
      + planSetA3Pdf.toString() + ';var $=function(i){return document.getElementById(i);};'
      // Android shells before 3.11 force every print to A4: save the A3 PDF file instead of printing there
      + '$("print").onclick=function(){var B=window.FDGAndroid;if(B&&!B.printAs){planSetA3Pdf($("print"));return;}window.print();};$("pdfA3").onclick=function(){planSetA3Pdf($("pdfA3"));};'
      + '$("close").onclick=function(){window.close();};'
      + '$("tglInputs").onclick=function(){$("drawer").classList.toggle("open");};$("tglChecks").onclick=function(){$("checks").classList.toggle("open");};'
      + 'function redraw(){try{if(window.opener&&window.opener.FDGPlanSet){window.opener.FDGPlanSet.render(window);return;}}catch(e){}alert("Saved. Reopen the plan set from the quotation to redraw.");}'
      + '$("apply").onclick=function(){var o={};try{o=JSON.parse(localStorage.getItem(STORE)||"{}")||{};}catch(e){o={};}Object.keys(DEF).forEach(function(g){o[g]=o[g]||{};});'
      + '[].forEach.call(document.querySelectorAll("#drawer input"),function(el){var g=el.dataset.g,k=el.dataset.k;o[g][k]=el.type==="checkbox"?el.checked:(el.type==="number"?(el.value===""?"":parseFloat(el.value)):el.value);});'
      + 'localStorage.setItem(STORE,JSON.stringify(o));redraw();};'
      + '$("reset").onclick=function(){if(confirm("Reset all design inputs to the defaults?")){localStorage.removeItem(STORE);redraw();}};'
      + '})();<\/script></body></html>';
    return html;
  }

  function render(win) {
    var html = build(readSLDConfig());
    var w = win || window.open('', 'fdgPlanSet', 'width=1300,height=900');
    if (!w) { alert('Popup blocked — allow popups to view the plan set'); return null; }
    w.document.open(); w.document.write(html); w.document.close();
    return w;
  }
  async function open() {
    if (typeof requirePassword === 'function' && !(await requirePassword('open Electrical Plan Set'))) return;
    render();
  }

  window.FDGPlanSet = { version: '1.3.1', build: build, model: model, open: open, render: render, sheets: SHEETS, loadInputs: loadInputs, saveInputs: saveInputs, DEFAULTS: DEFAULTS,
    STATUS: STATUS_1 + ' — ' + STATUS_2 };
})();
