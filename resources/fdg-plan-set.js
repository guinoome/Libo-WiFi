/* ═══════════════════════════════════════════════════════════════════
   FDG Solar Visayas — Electrical Plan Set (A3)                 v1.0.0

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
    module: { model: '600 W class — reference values (LONGi Hi-MO 7 LR7-72HGD-600M)', voc: 52.22, vmp: 44.12, isc: 13.60, imp: '', bVoc: -0.23, gVmp: -0.28, confirmed: false },
    inverter: { model: '', vdcMax: '', mpptMin: '', mpptMax: '', iscMax: '', confirmed: false },
    site: { tMin: 15, tCellMax: 70, confirmed: false },
    runs: { pv: 25, bat: 3, inv: 10, grid: 15, mdp: 3, measured: false },
    vd: { dc: 3, ac: 3 },
    sizes: { pv: 6, bat: '', inv: '', grid: '', mdp: '' },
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
    var E = FDGElec.design({ sInvKw: c.sInvKwN, invQty: c.invQ, panels: c.panels, phase: c.phase, V_AC: c.V_AC, V_DC_BAT: c.V_DC_BAT, batQ: c.batQ, mpptOverride: mpptOv });
    var sets = (c.panelsByMppt && c.panelsByMppt.length) ? c.panelsByMppt : E.panelsPerSet;

    var mod = Object.assign({}, inp.module);
    mod.impDerived = false;
    if (FDGElec.num(mod.imp) == null && FDGElec.num(mod.vmp)) { mod.imp = c.panelW / FDGElec.num(mod.vmp); mod.impDerived = true; }
    var strings = sets.map(function (n) { return FDGElec.stringCheck(n, mod, inp.inverter, inp.site); });

    var hyb = c.isHybrid, gt = c.isGridTie, off = c.isOffGrid;
    var acSys = c.phase === 3 ? 'ac3' : 'ac1';
    var acComb = E.acA * c.invQ;
    var circuits = [];
    function addC(o) { o.vd = FDGElec.vdrop({ I: o.I, L: o.L, V: o.V, A: o.A, sys: o.sys, limitPct: o.lim }); circuits.push(o); }
    var pvA = FDGElec.num(inp.sizes.pv);
    strings.forEach(function (s, i) {
      addC({ tag: 'W1.' + (i + 1), from: 'PV string S' + (i + 1), to: 'JB-1 → INV-1 PV input ' + (i + 1), sys: 'dc', sysL: 'DC',
        V: s.vmpStc, I: FDGElec.num(mod.imp) || 0, iReq: s.iReq, L: +inp.runs.pv, A: pvA, lim: +inp.vd.dc,
        cable: pvA ? '2 × ' + pvA + ' mm² PV wire' : 'TBS', src: (pvA === 6 ? 'BOM: PV Wire 6 mm²' : (pvA ? 'entered' : '')) });
    });
    if (c.batQ > 0) addC({ tag: 'W2', from: 'Battery bank' + (E.needBusbar ? ' busbar' : ''), to: 'CB-BAT → INV-1 battery port', sys: 'dc', sysL: 'DC',
      V: c.V_DC_BAT, I: E.dcBatA, iReq: E.dcBatA * 1.25, L: +inp.runs.bat, A: FDGElec.num(inp.sizes.bat), lim: +inp.vd.dc });
    var invOutTo = hyb ? 'ATS-1 normal (N)' : 'MDP';
    addC({ tag: 'W3', from: 'INV-1 AC ' + (hyb ? 'load' : 'output') + (c.invQ > 1 ? ' (combined, ' + c.invQ + ' units)' : ''), to: invOutTo, sys: acSys, sysL: c.phase === 3 ? 'AC 3Ø' : 'AC 1Ø',
      V: c.V_AC, I: acComb, iReq: acComb * 1.25, L: +inp.runs.inv, A: FDGElec.num(inp.sizes.inv), lim: +inp.vd.ac });
    if (!off) addC({ tag: 'W4', from: 'Utility service (CB-GRID)', to: hyb ? 'ATS-1 reserve (R) + INV-1 AC line' : 'MDP', sys: acSys, sysL: c.phase === 3 ? 'AC 3Ø' : 'AC 1Ø',
      V: c.V_AC, I: acComb, iReq: acComb * 1.25, L: +inp.runs.grid, A: FDGElec.num(inp.sizes.grid), lim: +inp.vd.ac });
    if (hyb) addC({ tag: 'W5', from: 'ATS-1 output', to: 'MDP', sys: acSys, sysL: c.phase === 3 ? 'AC 3Ø' : 'AC 1Ø',
      V: c.V_AC, I: acComb, iReq: acComb * 1.25, L: +inp.runs.mdp, A: FDGElec.num(inp.sizes.mdp), lim: +inp.vd.ac });
    circuits.forEach(function (k) { if (!k.cable) k.cable = k.A ? k.A + ' mm² Cu' : 'TBS'; });

    var roof = opts.roof !== undefined ? opts.roof : ((typeof window !== 'undefined' && window.FDGRoof && window.FDGRoof.layout) ? safe(function () { return window.FDGRoof.layout(); }) : null);
    var lay = roofAnalysis(roof, sets);
    var mount = FDGElec.mounting(c.panels);
    var bom = opts.bom !== undefined ? opts.bom : ((typeof getBOMSystemState === 'function') ? safe(getBOMSystemState) : null);

    var m = { c: c, E: E, inp: inp, mod: mod, sets: sets, strings: strings, circuits: circuits, roof: roof, lay: lay, mount: mount, bom: bom,
      hyb: hyb, gt: gt, off: off, acComb: acComb };
    m.checks = designChecks(m);
    m.counts = { pass: 0, review: 0, input: 0 };
    m.checks.forEach(function (k) { if (m.counts[k.status] != null) m.counts[k.status]++; });
    m.sheets = SHEETS;
    return m;
  }
  function safe(fn) { try { return fn(); } catch (e) { return null; } }

  /* roof layout → string assignment, rows/segments for mounting estimate */
  function roofAnalysis(roof, sets) {
    if (!roof || !roof.panels || !roof.panels.length) return { has: false, n: 0, rows: 0, segs: 0, segList: [], railM: 0, endClamps: 0, midClamps: 0, assign: [], multiFace: [] };
    var planeIdx = {}; roof.planes.forEach(function (p, i) { planeIdx[p.id] = i; });
    var ps = roof.panels.map(function (p, i) {
      var a = p.a || 0, u = p.x * Math.cos(a) + p.y * Math.sin(a), v = -p.x * Math.sin(a) + p.y * Math.cos(a);
      return { i: i, p: p, pi: planeIdx[p.pl] != null ? planeIdx[p.pl] : 999, u: u, v: v };
    });
    // rows per plane: cluster on v
    var rows = [], segs = 0, segLen = 0, segList = [];
    var byPlane = {};
    ps.forEach(function (q) { (byPlane[q.pi] = byPlane[q.pi] || []).push(q); });
    Object.keys(byPlane).sort(function (a, b) { return a - b; }).forEach(function (k) {
      var list = byPlane[k].sort(function (a, b) { return b.v - a.v; }), cur = null;
      list.forEach(function (q) {
        if (!cur || Math.abs(cur.v - q.v) > q.p.dv * 0.5) { cur = { v: q.v, items: [], pi: q.pi }; rows.push(cur); }
        cur.items.push(q);
      });
    });
    rows.forEach(function (r) {
      r.items.sort(function (a, b) { return a.u - b.u; });
      var start = 0;
      for (var i = 1; i <= r.items.length; i++) {
        var gap = i < r.items.length ? (r.items[i].u - r.items[i - 1].u) : Infinity;
        if (gap > r.items[i - 1].p.du * 1.5) { var cnt = i - start; segs++; segLen += cnt * r.items[start].p.du; segList.push(cnt); start = i; }
      }
    });
    // proposed stringing: row order (top→bottom per plane), left→right
    var order = []; rows.forEach(function (r) { r.items.forEach(function (q) { order.push(q); }); });
    var assign = new Array(roof.panels.length), si = 0, used = 0, spans = {};
    order.forEach(function (q, k) {
      while (si < sets.length && used >= sets[si]) { si++; used = 0; }
      if (si < sets.length) { assign[q.i] = { s: si, k: used + 1 }; used++; (spans[si] = spans[si] || {})[q.pi] = 1; }
    });
    var multiFace = Object.keys(spans).filter(function (s) { return Object.keys(spans[s]).length > 1; }).map(function (s) { return +s; });
    return { has: true, n: roof.panels.length, rows: rows.length, segs: segs, segList: segList, railM: segLen * 2, endClamps: segs * 4,
      midClamps: segList.reduce(function (t, k) { return t + 2 * Math.max(0, k - 1); }, 0), assign: assign, multiFace: multiFace };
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
      if (!k.A) add('Conductors', k.tag + ' ' + k.from + ': size to be selected — required ampacity ≥ ' + f(k.iReq, 1) + ' A; ≥ ' + f(k.vd.aStd, 1) + ' mm² for ' + f(k.lim, 1) + ' % voltage drop', 'input', 'E-4');
      else add('Conductors', k.tag + ' voltage drop ' + f(k.vd.pct, 2) + ' % (limit ' + f(k.lim, 1) + ' %) on ' + k.A + ' mm²', k.vd.status, 'E-4');
    });
    add('Conductors', 'Conductor ampacity with temperature and grouping correction, and short-circuit withstand — electrical engineer to verify against PEC Article 3.10', 'review', 'E-4');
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
    add('Protection', 'Breaker breaking capacity (kA) vs available fault current, and DC rating of battery and PV breakers — electrical engineer to confirm', 'review', 'E-4');
    // roof / mounting
    var L = m.lay;
    if (!L.has) add('Layout', 'No Rooftop Designer layout saved — S-1 shows no array layout and mounting is not checked against a layout', 'input', 'S-1');
    else {
      add('Layout', 'Roof layout ' + L.n + ' panels vs quotation ' + c.panels + ' panels', L.n === c.panels ? 'pass' : 'review', 'S-1');
      if (L.multiFace.length) add('Layout', 'Proposed string(s) ' + L.multiFace.map(function (s) { return 'S' + (s + 1); }).join(', ') + ' span more than one roof face — check orientation mismatch', 'review', 'S-1');
      add('Mounting', 'End clamps: layout needs ' + L.endClamps + ' (' + L.segs + ' continuous runs × 4); quoted ' + m.mount.endClamps, L.endClamps <= m.mount.endClamps ? 'pass' : 'review', 'S-1');
      add('Mounting', 'Mid clamps: layout needs ' + L.midClamps + '; quoted ' + m.mount.midClamps, L.midClamps <= m.mount.midClamps ? 'pass' : 'review', 'S-1');
      add('Mounting', 'Rail: layout needs about ' + f(L.railM, 1) + ' m (2 rails per run, before cutting waste); quoted ' + m.mount.rails + ' × ' + m.mount.railLenM + ' m = ' + f(m.mount.rails * m.mount.railLenM, 1) + ' m', L.railM <= m.mount.rails * m.mount.railLenM ? 'pass' : 'review', 'S-1');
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
      'Breaking capacity (kA) of every protective device shall be not less than the available fault current at its point of installation — electrical engineer to confirm.',
      'Where an ATS is used, it shall prevent paralleling of the inverter output and the utility supply.'
    ]],
    ['GROUNDING AND BONDING', [
      'Bond module frames, mounting rails, metallic enclosures, inverter and battery enclosures and SPD earth terminals to the equipment grounding system and the grounding electrode (PEC Art. 2.50).',
      'Measure and record the grounding electrode resistance at commissioning.'
    ]],
    ['CONDUCTORS', [
      'Conductors are copper. Sizes marked TBS are to be selected by the electrical engineer for ampacity (with temperature and grouping correction), voltage drop and short-circuit withstand. Voltage-drop calculations are on E-4.'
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
      'Breaker ratings are the quotation BOM ratings: 125 % of calculated current rounded up to the next standard size (AC at PF 0.9; PV on module Isc 14.5 A; battery on inverter kW ÷ bus voltage). Breaking capacity (kA) is to be confirmed by the electrical engineer.',
      m.hyb ? 'ATS-1: normal source = inverter AC load output, reserve source = utility. Utility also feeds the inverter AC line input for charging/bypass. ATS shall not parallel the two sources.' : m.gt ? 'Grid-tie inverter output connects to the MDP through RLY-1 and stops on loss of utility (anti-islanding). Utility metering (net meter) by the utility.' : 'Off-grid system: the inverter is the only source; the generator input is a provision only.',
      'CB-GRID and the MDP are shown as existing / by others and are not in the quotation BOM — verify their ratings on site.',
      'Conductor tags W1–W5 and grounding G1 refer to the conductor schedule on E-4. Sizes marked TBS are selected by the electrical engineer.',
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
    pr.push(['CB-PV1…' + E.dcSets, 'DC circuit breaker, PV input', 'JB-1', E.dcPvBr + ' A', '2P', E.vdcPvRating + ' V DC', String(q.dcBreakers), 'Isc 14.5 A × 1.25 → next std (BOM)']);
    pr.push(['SPD-DC1…' + E.dcSets, 'Surge protective device DC, Type 2', 'JB-1', '—', '—', E.vdcPvRating + ' V DC', String(q.dcSpd), 'One per PV input (BOM)']);
    if (c.batQ > 0) pr.push(['CB-BAT', 'Main battery DC breaker', 'Battery / inverter', E.dcBatMain + ' A', '2P', c.V_DC_BAT + ' V DC', String(q.batMain), f(E.dcBatA, 1) + ' A × 1.25 (BOM)']);
    if (c.batQ > 1) pr.push(['CB-BS', 'Per-string battery DC breaker', 'Battery rack', E.perStringBr + ' A', '2P', c.V_DC_BAT + ' V DC', String(q.batPerString), f(E.perStringA, 1) + ' A × 1.25 (BOM)']);
    if (q.busbar) pr.push(['BUS', 'DC terminal busbar pair (+/−)', 'Battery rack', E.dcBatMain + ' A', '—', c.V_DC_BAT + ' V DC', String(q.busbar), 'Parallel > 2 strings (BOM)']);
    var acTags = m.hyb ? 'CB-MAIN, CB-LINE, CB-LOAD, CB-GEN' : m.gt ? 'CB-AC (+3 spare)' : 'CB-LOAD, CB-GEN (+2 spare)';
    pr.push([m.hyb ? 'CB-MAIN/LINE/LOAD/GEN' : m.gt ? 'CB-AC' : 'CB-LOAD/GEN', 'AC breakers per inverter: ' + acTags, 'Inverter AC panel', E.acBr + ' A', polesAC, vac, String(q.acBreakers), f(E.acA, 1) + ' A × 1.25 (BOM: 4 per inverter)']);
    if (q.mainAcOut) pr.push(['CB-PAR', 'Main AC out, parallel inverters combined', 'Inverter AC panel', E.mainAcBr + ' A', polesAC, vac, String(q.mainAcOut), f(E.acA * c.invQ, 1) + ' A × 1.25 (BOM)']);
    pr.push(['SPD-AC', 'Surge protective device AC, Type 2', 'Inverter AC panel', '—', '—', vac, String(q.acSpd), 'One per inverter (BOM)']);
    pr.push(['ATS-1', 'Automatic transfer switch' + (m.hyb ? '' : ' — quoted, not used by this topology'), m.hyb ? 'Between inverter and MDP' : '—', E.gridIso + ' A', polesAC, vac, String(q.ats), 'AC current × 1.25 × 1.1 (FDG rule); BOM line has no rating']);
    pr.push(['RLY-1', 'Anti-islanding relay, V/f monitoring' + (m.off ? ' — quoted, not used off-grid' : ''), m.gt ? 'Inverter output' : 'Utility interface', '—', polesAC, vac, String(q.relay), 'BOM']);
    if (!m.off) pr.push(['CB-GRID', 'Utility-side main / isolator', 'Service entrance', E.gridIso + ' A', polesAC, vac, '—', 'NOT IN BOM — existing or by others; verify']);
    var y = 26;
    s += tx(14, y, 'PROTECTIVE DEVICE SCHEDULE', { s: 2.6, b: 1 });
    var t = table(14, y + 1.8, [30, 74, 40, 18, 12, 22, 10, 110], ['TAG', 'DESCRIPTION', 'LOCATION', 'RATING', 'POLES', 'VOLTAGE', 'QTY', 'BASIS / SOURCE'], pr, { fs: 1.9, rh: 4.2, hh: 4.6, zebra: 1 });
    s += t.svg; y += t.h + 4.6;
    s += tx(14, y, 'Breaking capacity (kA) of all devices: by the electrical engineer from the available fault current. DC devices shall be DC-rated.', { s: 1.75, c: GREY, i: 1 }); y += 6.4;

    // conductor schedule
    s += tx(14, y, 'CONDUCTOR AND VOLTAGE-DROP SCHEDULE', { s: 2.6, b: 1 });
    var cr = m.circuits.map(function (k) {
      return [{ t: k.tag, b: 1 }, k.from + ' → ' + k.to, k.sysL, f(k.V, 0), f(k.I, 1), f(k.iReq, 1), f(k.L, 0) + (m.inp.runs.measured ? '' : '*'), k.A ? k.cable : { t: 'TBS', c: BLUE, b: 1 },
        f(k.vd.volts, 2), f(k.vd.pct, 2), f(k.lim, 1), f(k.vd.aStd, 1), { t: statusText(k.A ? k.vd.status : 'input'), c: statusColour(k.A ? k.vd.status : 'input'), b: 1 }];
    });
    cr.push([{ t: 'G1', b: 1 }, 'Equipment grounding / bonding: frames, rails, enclosures → earth bar → electrode', 'PE', '—', '—', '—', '—', 'Bare Cu #6 AWG (16 mm²) (BOM)', '—', '—', '—', '—', { t: 'REVIEW', c: AMBER, b: 1 }]);
    t = table(14, y + 1.8, [12, 86, 14, 12, 13, 18, 12, 44, 13, 13, 12, 22, 45], ['TAG', 'FROM → TO', 'SYSTEM', 'V', 'I op (A)', 'REQ. AMP. (A)', 'L (m)', 'CONDUCTOR', 'VD (V)', 'VD (%)', 'LIMIT %', 'MIN mm² (VD)', 'STATUS'], cr, { fs: 1.85, rh: 4.2, hh: 4.6, zebra: 1 });
    s += t.svg; y += t.h + 4;
    ['VD = k · L · I · ρ / A — k = 2 (DC and 1-phase), √3 (3-phase); ρ = ' + f(FDGElec.RHO75, 4) + ' Ω·mm²/m (copper at 75 °C); resistive approximation (reactance neglected). L = one-way length.',
      'I op: PV = module Imp; battery = inverter kW ÷ bus V; AC = inverter kW ÷ (V · √3 if 3Ø · 0.9). Required ampacity: PV = 1.25 · 1.25 · Isc; others = 1.25 · I op — before temperature and grouping correction.',
      'MIN mm² (VD) is the smallest standard size meeting the voltage-drop limit only. It is NOT an ampacity selection. ' + (m.inp.runs.measured ? 'Lengths measured on site.' : '* Lengths assumed — measure on site.')]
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
    var mn = L.has ? 'Layout estimate: ' + L.segs + ' continuous run(s) in ' + L.rows + ' row(s); 2 rails per run, 4 end clamps per run, 2 mid clamps between adjacent modules. Rail spacing, L-foot spacing and roof attachment per the mounting manufacturer and a structural check of the roof.' : 'No layout: quantities are the quotation BOM only.';
    wrapW(mn, 84, 1.7).forEach(function (l) { s += tx(x, y + 1.2, l, { s: 1.7, c: GREY, i: 1 }); y += 2.6; });
    y += 5;
    s += tx(x, y, 'LAYOUT NOTES', { s: 2.4, b: 1 }); y += 4;
    ['Maintain roof-edge setbacks and access pathways required by the local building and fire officials.', 'Roof structure, attachment and wind loading to be verified by a qualified engineer before installation.', 'Route DC string conductors in UV-resistant conduit or cable tray; keep + and − of each string together.', 'Grey hatched areas are obstructions recorded in the Rooftop Designer.']
      .forEach(function (nt, i) { wrapW((i + 1) + '. ' + nt, 84, 1.8).forEach(function (l, li) { if (y < 283) s += tx(x + (li ? 3 : 0), y, l, { s: 1.8 }); y += 2.8; }); y += 0.6; });
    return s;
  }

  /* ── registry + document ────────────────────────────────────── */
  var VERSION = 'v1.0.0';
  var SHEET_SCALE = { S1: 'NTS' };
  var SHEETS = [
    { no: 'E-0', title: 'Cover sheet, project data and sheet index', draw: sheetE0 },
    { no: 'E-1', title: 'General notes, symbols legend and abbreviations', draw: sheetE1 },
    { no: 'E-2', title: 'PV string wiring diagram and string calculation', draw: sheetE2 },
    { no: 'E-3', title: 'Single-line diagram', draw: sheetE3 },
    { no: 'E-4', title: 'Schedules and calculations', draw: sheetE4 },
    { no: 'S-1', title: 'PV array layout, stringing and mounting', draw: sheetS1, scaleKey: 'S1' }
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
      + fld('module', 'bVoc', 'Temp. coeff. Voc', '%/°C') + fld('module', 'gVmp', 'Temp. coeff. Vmp', '%/°C · use Pmax coeff. if not given') + fld('module', 'confirmed', 'Values checked against the purchased module datasheet', '', 'check')
      + '<h3>Inverter DC input (datasheet)</h3>' + fld('inverter', 'model', 'Model', '', 'text') + fld('inverter', 'vdcMax', 'Max DC input voltage', 'V') + fld('inverter', 'mpptMin', 'MPPT range min', 'V') + fld('inverter', 'mpptMax', 'MPPT range max', 'V') + fld('inverter', 'iscMax', 'Max input Isc per MPPT', 'A') + fld('inverter', 'confirmed', 'Values checked against the inverter datasheet', '', 'check')
      + '<h3>Site temperatures</h3>' + fld('site', 'tMin', 'Lowest ambient', '°C') + fld('site', 'tCellMax', 'Highest cell temperature', '°C') + fld('site', 'confirmed', 'Confirmed for this site', '', 'check')
      + '<h3>Cable runs (one way)</h3>' + fld('runs', 'pv', 'PV strings → inverter', 'm') + fld('runs', 'bat', 'Battery → inverter', 'm') + fld('runs', 'inv', 'Inverter → ATS / MDP', 'm') + fld('runs', 'grid', 'Utility service → ATS / MDP', 'm') + fld('runs', 'mdp', 'ATS → MDP', 'm') + fld('runs', 'measured', 'Lengths measured on site', '', 'check')
      + '<h3>Voltage-drop limits</h3>' + fld('vd', 'dc', 'DC circuits', '%') + fld('vd', 'ac', 'AC circuits', '%')
      + '<h3>Conductor sizes (mm², blank = TBS by EE)</h3>' + fld('sizes', 'pv', 'W1 PV strings', 'BOM quotes 6 mm² PV wire') + fld('sizes', 'bat', 'W2 Battery') + fld('sizes', 'inv', 'W3 Inverter AC') + fld('sizes', 'grid', 'W4 Utility') + fld('sizes', 'mdp', 'W5 ATS → MDP')
      + '<div class="btns"><button id="apply">Apply and redraw</button><button id="reset" class="s">Reset to defaults</button></div></aside>';
  }

  function build(cfg, opts) {
    var m = model(cfg, opts);
    var total = SHEETS.length;
    var sheets = SHEETS.map(function (sh, i) { return sheetSvg(m, sh, i + 1, total); }).join('\n');
    var chip = function (k, l) { return '<span class="chip" style="border-color:' + statusColour(k) + ';color:' + statusColour(k) + '">' + m.counts[k] + ' ' + l + '</span>'; };
    var checksHtml = m.checks.map(function (k, i) { return '<li><b style="color:' + statusColour(k.status) + '">' + statusText(k.status) + '</b> ' + esc(k.text) + ' <i>(' + esc(k.ref) + ')</i></li>'; }).join('');
    var html = '<!doctype html><html><head><meta charset="utf-8"><title>Electrical plan set — ' + esc(m.c.clientName) + '</title><meta name="viewport" content="width=device-width,initial-scale=1">'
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
      + '<button class="s" id="tglChecks">☑ Checks</button><button class="s" id="tglInputs">⚙ Design inputs</button><button id="print">🖨 Print / Save PDF (A3)</button><button class="s" id="close">✕ Close</button></div>'
      + '<ol id="checks">' + checksHtml + '</ol>'
      + inputsForm(m.inp)
      + sheets
      + '<script>(function(){var STORE=' + JSON.stringify(STORE) + ',DEF=' + JSON.stringify(DEFAULTS) + ';'
      + 'function fit(){var w=Math.max(320,document.documentElement.clientWidth-24),full=420*96/25.4,z=Math.min(1,w/full);[].forEach.call(document.querySelectorAll(".sheet"),function(s){s.style.zoom=z;});}'
      + 'window.addEventListener("resize",fit);window.addEventListener("beforeprint",function(){[].forEach.call(document.querySelectorAll(".sheet"),function(s){s.style.zoom=1;});});window.addEventListener("afterprint",fit);fit();'
      + 'var $=function(i){return document.getElementById(i);};$("print").onclick=function(){window.print();};$("close").onclick=function(){window.close();};'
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

  window.FDGPlanSet = { version: '1.0.0', build: build, model: model, open: open, render: render, sheets: SHEETS, loadInputs: loadInputs, saveInputs: saveInputs, DEFAULTS: DEFAULTS,
    STATUS: STATUS_1 + ' — ' + STATUS_2 };
})();
