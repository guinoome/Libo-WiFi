/* ═══════════════════════════════════════════════════════════════════
   FDG Solar Visayas — shared electrical design basis (FDGElec)
   v1.4.1

   ONE place for the protection ratings and quantities that the BOM, the
   Job Order, the single-line diagram and the electrical plan set show,
   so a drawing can never disagree with what is quoted and bought.

   Basis (identical to the BOM rules in index.html — nothing new here):
     • AC current per inverter  I = kW·1000 / (V · √3 if 3-phase · PF 0.9)
     • Breaker = 125 % of the calculated current, rounded UP to the next
       standard size (STD_BREAKERS)
     • PV string breaker on module Isc 14.5 A × 1.25  (600 W class module,
       Isc 13.6 A + margin → 20 A breaker)
     • Battery DC current  I = inverter kW·1000 / battery bus voltage

   v1.1 adds calculations that need no code-book table:
     • string voltage at the design temperatures (from module datasheet
       values the user confirms)
     • conductor voltage drop and the minimum cross-section that meets a
       voltage-drop limit (copper resistivity at 75 °C)
   v1.2 (PEC review of the quoted basis — article-level citations, confirm
   the PEC edition adopted by the local building official):
     • PV source-circuit OCPD on 125 % × 125 % of module Isc (maximum circuit
       current = 1.25 × Isc, device rated ≥ 1.25 × that; PEC Art. 6.90 and
       Art. 2.40). The former basis took 125 % only once.
     • PV DC devices (breaker, SPD, terminal block) rated 1000 V DC: their
       voltage rating must cover the maximum PV system voltage (Voc at the
       lowest temperature, PEC Art. 6.90), not the battery bus voltage.
     • Mounting counted per continuous panel run: 2 rails, 4 end clamps and
       2 bonding lugs per run (PEC Art. 2.50 / 6.90 bonding of each rail).
       The former basis assumed one run for every array.
   v1.4 (founder, 2026-12-15):
     • PV DC devices are 400, 600 or 1000 V DC (the classes FDG stocks):
       the lowest class ≥ the longest string's Voc at the lowest temperature.
     • Panels are spread over the available MPPT inputs balanced — strings
       differ by at most one module (was: last input took the remainder).
   v1.3:
     • PV DC device voltage: FDG minimum 400 V DC (locally available), stepped
       up to the next rating when the longest string's Voc at the lowest
       temperature exceeds it (PEC Art. 6.90).
     • Mounting: 2 rails per run (standard) or 3 (high-wind: mountain top,
       coastal); end clamps 2 per rail per run.
     • Conductor, grounding and fault-current selection from transcribed PEC
       tables (PEC_SOURCE below): ampacity Table 3.10.1.16 with Table
       3.10.1.16 temperature correction and Table 3.10.1.15(b)(2)(a)
       grouping adjustment; equipment grounding conductor Table 2.50.6.13;
       grounding electrode conductor Table 2.50.3.17 and 2.50.3.17(a);
       available fault current by the transformer-impedance method.
   Earlier note kept for history — v1.1/v1.2 did NOT select conductor sizes by ampacity. Ampacity depends on the
   PEC ampacity table, insulation, ambient and grouping corrections; the
   electrical engineer does that. Results say so instead of guessing.
   ═══════════════════════════════════════════════════════════════════ */
(function () {
  'use strict';

  var STD = [10, 15, 20, 30, 40, 50, 60, 75, 100, 125, 150, 200, 225, 250, 300, 400, 500, 630, 800, 1000];
  var PV_ISC_A = 14.5;     // design Isc of the default 600 W class module, with margin
  // PV source circuit: max current = 1.25 × Isc, OCPD ≥ 1.25 × max current (PEC Art. 6.90)
  var PV_OCPD_FACTOR = 1.25 * 1.25;
  // 25 A is a standard ampere rating and a common DC PV breaker size; the general list above skips it
  var PV_STD = [10, 15, 20, 25, 30, 40, 50, 60, 75, 100];
  // PV DC device voltage ratings: FDG minimum 400 V DC (locally available), next steps when the
  // string Voc at the lowest temperature needs more (PEC Art. 6.90 maximum PV system voltage)
  var PV_DC_V_STEPS = [400, 600, 1000];   // DC classes FDG stocks (founder, 2026-12-15)
  var PV_DC_V = PV_DC_V_STEPS[0];
  // reference 600 W class module (same values as the plan-set defaults) — used only when no module data is given
  var REF_MODULE = { voc: 52.22, bVoc: -0.23, tMin: 15 };
  function vocColdPerModule(voc, bVoc, tMin) {
    voc = num(voc); bVoc = num(bVoc); tMin = num(tMin);
    if (voc == null) voc = REF_MODULE.voc; if (bVoc == null) bVoc = REF_MODULE.bVoc; if (tMin == null) tMin = REF_MODULE.tMin;
    return voc * (1 + bVoc / 100 * (tMin - 25));
  }
  // No-layout estimate: at most this many modules in one continuous run (≈ 9–10 m in portrait).
  // An assumption, shown as such; a Rooftop Designer layout or an entered run count replaces it.
  var MAX_RUN_MODULES = 8;
  var PF = 0.9;            // assumed inverter power factor (same as the BOM)
  var SAFETY = 1.25;       // continuous-load factor (same as the BOM)
  // Copper resistivity at 75 °C conductor temperature: ρ20 0.017241 Ω·mm²/m × (1 + 0.00393 × 55)
  var RHO75 = 0.017241 * (1 + 0.00393 * 55);
  // Standard Philippine building-wire cross-sections, mm²
  var SIZES = [2.0, 3.5, 5.5, 8.0, 14, 22, 30, 38, 50, 60, 80, 100, 125, 150, 200, 250, 325, 400, 500];

  function next(a) {
    var list = (typeof window !== 'undefined' && window.STD_BREAKERS && window.STD_BREAKERS.length) ? window.STD_BREAKERS : STD;
    for (var i = 0; i < list.length; i++) if (list[i] >= a) return list[i];
    return list[list.length - 1];
  }
  function nextIn(list, a) { for (var i = 0; i < list.length; i++) if (list[i] >= a) return list[i]; return list[list.length - 1]; }
  function num(v) { if (v === '' || v == null) return null; var n = parseFloat(v); return isFinite(n) ? n : null; }

  /* input: { sInvKw, invQty, panels, phase, V_AC, V_DC_BAT, batQ, mpptOverride, vocColdModule (V, optional) } */
  function design(inp) {
    var sInvKw = +inp.sInvKw || 0, invQty = Math.max(1, +inp.invQty || 1), panels = +inp.panels || 0;
    var phase = +inp.phase === 3 ? 3 : 1, V_AC = +inp.V_AC || 220, V_DC_BAT = +inp.V_DC_BAT || 48, batQ = Math.max(0, +inp.batQ || 0);
    var totalKw = sInvKw * invQty;

    // number of independent PV input sets (DC breaker + SPD each): 1 per 4 kW unless overridden
    var autoSets = Math.max(1, Math.ceil(totalKw / 4));
    var ov = +inp.mpptOverride || 0;
    var dcSets = (ov > 0 && ov <= panels) ? ov : autoSets;

    // the BOM uses 1.732 for √3; keep that exact constant so ratings match to the digit
    var acDiv = (phase === 3 ? 1.732 : 1) * V_AC * PF;
    var acA = sInvKw > 0 ? (sInvKw * 1000) / acDiv : 0;
    var acBr = next(acA * SAFETY);
    var mainAcBr = invQty > 1 ? next(acA * invQty * SAFETY) : 0;
    var gridIso = next(acA * SAFETY * 1.1);
    var dcBatA = batQ > 0 && sInvKw > 0 ? (sInvKw * 1000) / V_DC_BAT : 0;
    var dcBatMain = batQ > 0 ? next(dcBatA * SAFETY) : 0;
    var perStringA = batQ > 1 ? dcBatA / batQ : 0;
    var perStringBr = batQ > 1 ? next(perStringA * SAFETY) : 0;
    var dcPvReqA = PV_ISC_A * PV_OCPD_FACTOR;
    var dcPvBr = dcPvReqA > PV_STD[PV_STD.length - 1] ? next(dcPvReqA) : nextIn(PV_STD, dcPvReqA);

    // distribute panels over the available MPPT inputs, balanced: strings differ by at most one module
    // (v1.4: was "last input takes the whole remainder", e.g. 11 on 3 inputs was 3+3+5, now 4+4+3)
    var sets = Math.min(dcSets, Math.max(panels, 0)) || 0;
    var per = sets > 0 ? splitEven(panels, sets) : [];

    // PV DC device voltage: longest string × module Voc at the lowest temperature → 400 / 600 / 1000 V
    var vocCold1 = num(inp.vocColdModule) != null ? num(inp.vocColdModule) : vocColdPerModule();
    var strVoc = (per.length ? Math.max.apply(null, per) : 0) * vocCold1;
    var vRating = nextIn(PV_DC_V_STEPS, strVoc);   // above 1000 V nextIn returns 1000: the plan-set check flags it
    return {
      pvIscA: PV_ISC_A, dcSets: dcSets, panelsPerSet: per,
      acA: acA, acBr: acBr, mainAcBr: mainAcBr, gridIso: gridIso,
      dcBatA: dcBatA, dcBatMain: dcBatMain, perStringA: perStringA, perStringBr: perStringBr,
      needBusbar: batQ > 2, dcPvBr: dcPvBr, dcPvReqA: dcPvReqA,
      vocColdModule: vocCold1, stringVocCold: strVoc,
      vdcPvRating: vRating,                        // voltage class written on the BOM's PV DC devices
      // quantities exactly as the BOM rows count them
      qty: {
        acBreakers: 4 * invQty, mainAcOut: invQty > 1 ? 1 : 0, dcBreakers: dcSets, dcSpd: dcSets, acSpd: invQty,
        ats: 1, relay: 1, batPerString: batQ > 1 ? batQ : 0, batMain: batQ > 0 ? 1 : 0, busbar: batQ > 2 ? 1 : 0
      }
    };
  }

  /* ── mounting: continuous panel runs ───────────────────────────
     A run is one unbroken row of modules on one pair of rails. Each run
     needs its own 2 rails (3 on high-wind sites), 2 end clamps and 1 bonding
     lug per rail; per rail also 1 mid clamp between adjacent modules,
     3 L-feet per 2.4 m rail length and a splice at each rail joint. */

  // n runs, panels spread as evenly as possible (first runs take the remainder)
  function splitEven(panels, n) {
    var p = Math.max(0, Math.floor(+panels || 0)); n = Math.max(1, Math.min(p, Math.floor(+n || 1)));
    if (!p) return [];
    var base = Math.floor(p / n), rem = p - base * n, out = [];
    for (var i = 0; i < n; i++) out.push(base + (i < rem ? 1 : 0));
    return out;
  }
  // "2" → { count: 2 };  "5+3" / "5,3" / "5 3" → { list: [5, 3] };  blank → null
  function parseRuns(v) {
    if (v == null) return null;
    if (typeof v === 'number') return v >= 1 ? { count: Math.floor(v) } : null;
    if (Array.isArray(v)) { var a = v.map(function (x) { return Math.floor(+x); }).filter(function (x) { return x > 0; }); return a.length ? { list: a } : null; }
    var t = String(v).trim(); if (!t) return null;
    var parts = t.split(/[+,;\s]+/).filter(Boolean).map(function (x) { return Math.floor(+x); });
    if (!parts.length || parts.some(function (x) { return !(x > 0); })) return null;
    return parts.length === 1 ? { count: parts[0] } : { list: parts };
  }
  function sum(a) { return a.reduce(function (t, k) { return t + k; }, 0); }

  /* Which runs the BOM counts.
     o: { override: field text / number / array, layoutRuns: [modules per run] from the roof layout }
     Priority: entered runs → Rooftop Designer layout (when its module count matches) → estimate. */
  function mountRuns(panels, o) {
    o = o || {};
    var p = Math.max(0, Math.floor(+panels || 0));
    if (!p) return { runs: [], source: 'none', note: '' };
    var ov = parseRuns(o.override);
    if (ov && ov.list && sum(ov.list) === p) return { runs: ov.list.slice(), source: 'entered', note: 'entered runs ' + ov.list.join(' + ') };
    if (ov) {
      var n = ov.list ? ov.list.length : ov.count;
      var r = splitEven(p, n);
      return { runs: r, source: 'entered', note: r.length + ' entered run' + (r.length > 1 ? 's' : '') + (ov.list ? ' (entered modules ' + sum(ov.list) + ' ≠ ' + p + ', spread evenly)' : '') };
    }
    var lr = Array.isArray(o.layoutRuns) ? o.layoutRuns.filter(function (k) { return k > 0; }) : null;
    if (lr && lr.length && sum(lr) === p) return { runs: lr.slice(), source: 'layout', note: 'roof layout, ' + lr.length + ' run' + (lr.length > 1 ? 's' : '') };
    var est = splitEven(p, Math.ceil(p / MAX_RUN_MODULES));
    return { runs: est, source: 'estimate', note: 'estimate, ≤ ' + MAX_RUN_MODULES + ' modules per run' + (lr && lr.length ? ' (roof layout has ' + sum(lr) + ' modules, quote ' + p + ')' : '') };
  }

  /* Mounting quantities. runs: [modules per run] | run count | omitted (= estimate).
     One run gives exactly the former single-run BOM figures. */
  function mounting(panels, runs, railsPerRun) {
    var rr = +railsPerRun === 3 ? 3 : 2;   // 3 = high-wind option (mountain top, coastal)
    var p = Math.max(0, Math.floor(+panels || 0)), list;
    if (Array.isArray(runs)) list = runs.filter(function (k) { return k > 0; });
    else if (typeof runs === 'number' && runs >= 1) list = splitEven(p, runs);
    else list = mountRuns(p).runs;
    if (sum(list) !== p) list = splitEven(p, list.length || 1);
    var rails = 0, mid = 0, spl = 0;
    list.forEach(function (k) { var pcs = Math.ceil(k / 2); rails += rr * pcs; spl += rr * Math.max(0, pcs - 1); mid += rr * Math.max(0, k - 1); });
    var R = list.length;
    return { runs: list, runCount: R, railsPerRun: rr, rails: rails, railLenM: 2.4, lFeet: rails * 3, midClamps: mid, endClamps: 2 * rr * R, splices: spl, lugs: rr * R };
  }

  /* Continuous runs in a Rooftop Designer layout ({ planes, panels:[{x,y,a,du,dv,pl}] }).
     Rows are clustered per roof face; a gap of more than half a module breaks a run. */
  function layoutRows(roof) {
    if (!roof || !roof.panels || !roof.panels.length) return { rows: [], segList: [], segLen: 0 };
    var planeIdx = {}; (roof.planes || []).forEach(function (p, i) { planeIdx[p.id] = i; });
    var ps = roof.panels.map(function (p, i) {
      var a = p.a || 0, u = p.x * Math.cos(a) + p.y * Math.sin(a), v = -p.x * Math.sin(a) + p.y * Math.cos(a);
      return { i: i, p: p, pi: planeIdx[p.pl] != null ? planeIdx[p.pl] : 999, u: u, v: v };
    });
    var rows = [], segLen = 0, segList = [], byPlane = {};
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
        if (gap > r.items[i - 1].p.du * 1.5) { var cnt = i - start; segLen += cnt * r.items[start].p.du; segList.push(cnt); start = i; }
      }
    });
    return { rows: rows, segList: segList, segLen: segLen };
  }

  /* ── PEC tables (copper) ───────────────────────────────────────
     Transcribed from the Philippine Electrical Code 2009 Part 1 as published on the Filipino
     Engineer wiki (Articles 2.50 and 3.10), read 2026-12-15. Unofficial transcription: verify
     against the printed PEC edition adopted by the local building official. Rows that looked
     irregular in the transcription (175 and 375 mm² ampacity; EGC above 3000 A) are left out. */
  var PEC_SOURCE = 'PEC 2009 Part 1 — Tables 3.10.1.16, 3.10.1.15(b)(2)(a), 2.50.6.13, 2.50.3.17 (transcription, filipinoengineer.com wiki; verify against the adopted edition)';
  // Table 3.10.1.16 — copper, ≤ 3 current-carrying conductors, 30 °C ambient: [mm², 60 °C, 75 °C, 90 °C]
  var PEC_AMP = [[2.0, 20, 20, 25], [3.5, 25, 25, 30], [5.5, 30, 35, 40], [8.0, 40, 50, 55], [14, 55, 65, 70], [22, 70, 85, 90],
    [30, 90, 110, 115], [38, 100, 125, 130], [50, 120, 145, 150], [60, 135, 160, 170], [80, 160, 195, 205], [100, 185, 220, 225],
    [125, 210, 255, 265], [150, 240, 280, 295], [200, 280, 330, 355], [250, 315, 375, 400], [325, 370, 435, 470], [400, 405, 485, 515], [500, 445, 540, 580]];
  // ambient correction (under Table 3.10.1.16): [max ambient °C, 60, 75, 90]; null = not permitted
  var PEC_TCF = [[25, 1.08, 1.05, 1.04], [30, 1, 1, 1], [35, 0.91, 0.94, 0.96], [40, 0.82, 0.88, 0.91], [45, 0.71, 0.82, 0.87], [50, 0.58, 0.75, 0.82],
    [55, 0.41, 0.67, 0.76], [60, null, 0.58, 0.71], [70, null, 0.33, 0.58], [80, null, null, 0.41]];
  // Table 3.10.1.15(b)(2)(a): [max current-carrying conductors, factor]
  var PEC_ADJ = [[3, 1], [6, 0.8], [9, 0.7], [20, 0.5], [30, 0.45], [40, 0.4], [Infinity, 0.35]];
  // Table 2.50.6.13 — equipment grounding conductor: [OCPD A not exceeding, copper mm²]
  var PEC_EGC = [[15, 2.0], [20, 3.5], [30, 5.5], [40, 5.5], [60, 5.5], [100, 8.0], [200, 14], [300, 22], [400, 30], [500, 30], [600, 38],
    [800, 50], [1000, 60], [1200, 80], [1600, 100], [2000, 125], [2500, 175], [3000, 200]];
  // Table 2.50.3.17 — grounding electrode conductor: [largest ungrounded copper conductor mm² up to, GEC copper mm²]
  var PEC_GEC = [[30, 8.0], [50, 14], [80, 22], [175, 30], [600, 50], [1100, 60], [Infinity, 80]];
  var GEC_ROD_MAX = 14;    // 2.50.3.17(a): sole connection to a rod/pipe/plate electrode need not exceed 14 mm² Cu
  // small conductors: OCPD limit (2.40.1.4(d), referenced by Table 3.10.1.16; text not verified — conservative)
  var SMALL_OCPD = { 2.0: 15, 3.5: 20, 5.5: 30 };
  // standard breaking capacities, kA (IEC Icn/Icu series)
  var KA_STD = [6, 10, 15, 18, 25, 35, 50, 65, 85, 100];

  function tcf(ambient, col) {   // col: 0 = 60 °C, 1 = 75 °C, 2 = 90 °C
    var a = num(ambient); if (a == null) a = 30;
    for (var i = 0; i < PEC_TCF.length; i++) if (a <= PEC_TCF[i][0]) return PEC_TCF[i][col + 1];
    return null;
  }
  function adjFactor(n) { n = Math.max(1, +n || 1); for (var i = 0; i < PEC_ADJ.length; i++) if (n <= PEC_ADJ[i][0]) return PEC_ADJ[i][1]; return 0.35; }
  function rowOf(size) { for (var i = 0; i < PEC_AMP.length; i++) if (PEC_AMP[i][0] >= size - 1e-9) return PEC_AMP[i]; return null; }

  /* Conductor selection (copper, THHN/THWN-2 90 °C insulation, terminals rated 75 °C).
     o: { ocpd (A), iReq (A), ambient (°C), ccc (current-carrying conductors in the raceway), vdMin (mm², from vdrop), minSize }
     Smallest Table 3.10.1.16 size with
       75 °C ampacity ≥ max(OCPD, required)                     (termination limit)
       90 °C ampacity × temperature × grouping ≥ max(OCPD, required)  (conditions of use)
       small-conductor OCPD limit, voltage-drop minimum, minimum size. */
  // Up to 150 mm² as one conductor; above that, 2–4 parallel sets of ≥ 50 mm² each in its own raceway
  // (parallel conductors PEC Art. 3.10, each set carries an equal share).
  function sizeConductor(o) {
    var one = sizeOne(o), maxSingle = o.maxSingle || 150;
    one.sets = 1;
    if (one.size != null && one.size <= maxSingle) return one;
    for (var n = 2; n <= 4; n++) {
      var q = sizeOne({ ocpd: (+o.ocpd || 0) / n, iReq: (+o.iReq || 0) / n, ambient: o.ambient, ccc: o.ccc, vdMin: (num(o.vdMin) || 0) / n, minSize: Math.max(50, num(o.minSize) || 0) });
      if (q.size != null && q.size <= maxSingle) { q.sets = n; q.need = Math.max(+o.ocpd || 0, +o.iReq || 0); q.aCorr *= n; q.a75 *= n; return q; }
    }
    return one;
  }
  function sizeOne(o) {
    var need = Math.max(+o.ocpd || 0, +o.iReq || 0);
    var t90 = tcf(o.ambient, 2), k = adjFactor(o.ccc);
    var vmin = num(o.vdMin) || 0, smin = num(o.minSize) || 2.0;
    var res = { need: need, tcf: t90, adj: k, factor: t90 != null ? t90 * k : null, size: null, a75: null, aCorr: null, by: '' };
    if (!(need > 0) || t90 == null) return res;
    for (var i = 0; i < PEC_AMP.length; i++) {
      var r = PEC_AMP[i], sz = r[0];
      if (sz < smin - 1e-9 || sz < vmin - 1e-9) continue;
      if (r[2] < need) continue;
      if (r[3] * t90 * k < need) continue;
      if (SMALL_OCPD[sz] && (+o.ocpd || 0) > SMALL_OCPD[sz]) continue;
      res.size = sz; res.a75 = r[2]; res.aCorr = r[3] * t90 * k;
      var byAmp = null;   // which rule set the size
      for (var j = 0; j < PEC_AMP.length; j++) { var q = PEC_AMP[j]; if (q[0] < smin - 1e-9) continue; if (q[2] >= need && q[3] * t90 * k >= need && !(SMALL_OCPD[q[0]] && (+o.ocpd || 0) > SMALL_OCPD[q[0]])) { byAmp = q[0]; break; } }
      res.by = (vmin > 0 && byAmp != null && sz > byAmp) ? 'voltage drop' : 'ampacity';
      return res;
    }
    return res;   // larger than the table: size === null
  }
  function egcSize(ocpd, circuitSize) {
    var a = +ocpd || 0, sz = null;
    for (var i = 0; i < PEC_EGC.length; i++) if (a <= PEC_EGC[i][0]) { sz = PEC_EGC[i][1]; break; }
    if (sz != null && num(circuitSize) != null && sz > circuitSize) sz = circuitSize;   // not required larger than the circuit conductors
    return sz;
  }
  function gecSize(largestCu, rodOnly) {
    var a = num(largestCu) || 0, sz = null;
    for (var i = 0; i < PEC_GEC.length; i++) if (a <= PEC_GEC[i][0]) { sz = PEC_GEC[i][1]; break; }
    if (rodOnly && sz > GEC_ROD_MAX) sz = GEC_ROD_MAX;
    return sz;
  }

  /* Available fault current (kA), transformer impedance plus resistive conductor runs.
     Transformer taken as pure reactance and added in quadrature with conductor resistance:
     |Z| = √(Ztr² + Rc²), which never exceeds the true impedance, so the current is not underestimated.
     o: { kva, zPct, V (L-L for 3Ø), phase, runs: [{ L (m one way), A (mm²) }] } */
  function faultKa(o) {
    var kva = num(o.kva), z = num(o.zPct), V = +o.V || 0, three = +o.phase === 3;
    if (!(kva > 0) || !(z > 0) || !(V > 0)) return null;
    var Ztr = (V * V) / (kva * 1000) * (z / 100);              // per phase (1Ø: loop) ohms
    var Rc = 0; (o.runs || []).forEach(function (r) { var A = num(r.A), L = +r.L || 0; if (A && L) Rc += (three ? 1 : 2) * L * RHO75 / A; });
    var Z = Math.sqrt(Ztr * Ztr + Rc * Rc);
    return (three ? V / (Math.sqrt(3) * Z) : V / Z) / 1000;
  }
  function kaRating(ka) { var a = num(ka); if (a == null) return null; return nextIn(KA_STD, a); }

  /* ── string voltage at the design temperatures ──────────────────────
     mod:  { voc, vmp, isc, imp, bVoc (%/°C), gVmp (%/°C) }
     inv:  { vdcMax, mpptMin, mpptMax, iscMax }   (any may be null = not entered)
     site: { tMin (°C, lowest expected ambient ≈ cell temp at dawn), tCellMax (°C) }  */
  function stringCheck(n, mod, inv, site) {
    mod = mod || {}; inv = inv || {}; site = site || {};
    var voc = num(mod.voc), vmp = num(mod.vmp), isc = num(mod.isc), imp = num(mod.imp);
    var bV = num(mod.bVoc), gV = num(mod.gVmp), tMin = num(site.tMin), tMax = num(site.tCellMax);
    var r = { n: n, vocStc: null, vocCold: null, vmpStc: null, vmpHot: null, vmpCold: null, isc: isc, imp: imp, iMax: null, iReq: null, checks: [] };
    if (voc != null) r.vocStc = n * voc;
    if (voc != null && bV != null && tMin != null) r.vocCold = n * voc * (1 + bV / 100 * (tMin - 25));
    if (vmp != null) r.vmpStc = n * vmp;
    if (vmp != null && gV != null && tMax != null) r.vmpHot = n * vmp * (1 + gV / 100 * (tMax - 25));
    if (vmp != null && gV != null && tMin != null) r.vmpCold = n * vmp * (1 + gV / 100 * (tMin - 25));
    if (isc != null) { r.iMax = isc * 1.25; r.iReq = isc * 1.25 * 1.25; }

    function chk(id, label, value, limit, ok, unit) {
      var st = (value == null || limit == null) ? 'input' : (ok ? 'pass' : 'review');
      r.checks.push({ id: id, label: label, value: value, limit: limit, unit: unit || 'V', status: st });
    }
    var vdc = num(inv.vdcMax), mn = num(inv.mpptMin), mx = num(inv.mpptMax), im = num(inv.iscMax);
    chk('voc', 'Voc at lowest temperature ≤ inverter max DC input voltage', r.vocCold, vdc, r.vocCold != null && vdc != null && r.vocCold <= vdc);
    chk('vmpHot', 'Vmp at highest cell temperature ≥ MPPT minimum voltage', r.vmpHot, mn, r.vmpHot != null && mn != null && r.vmpHot >= mn);
    chk('vmpCold', 'Vmp at lowest temperature ≤ MPPT maximum voltage', r.vmpCold, mx, r.vmpCold != null && mx != null && r.vmpCold <= mx);
    chk('isc', 'String Isc ≤ inverter max input short-circuit current per MPPT', isc, im, isc != null && im != null && isc <= im, 'A');
    return r;
  }

  /* ── voltage drop ──────────────────────────────────────────────────
     o: { I (A), L (m, one way), V (V), A (mm², may be null), sys: 'dc'|'ac1'|'ac3', limitPct }  */
  function vdrop(o) {
    var k = o.sys === 'ac3' ? Math.sqrt(3) : 2;
    var I = +o.I || 0, L = +o.L || 0, V = +o.V || 0, A = num(o.A), lim = num(o.limitPct);
    var res = { k: k, rho: RHO75, I: I, L: L, V: V, A: A, volts: null, pct: null, aMin: null, aStd: null, limitPct: lim, status: 'input' };
    if (I > 0 && L > 0 && V > 0 && lim) {
      res.aMin = k * L * I * RHO75 / (lim / 100 * V);
      for (var i = 0; i < SIZES.length; i++) if (SIZES[i] >= res.aMin) { res.aStd = SIZES[i]; break; }
      if (res.aStd == null) res.aStd = SIZES[SIZES.length - 1];
    }
    if (A && I > 0 && L > 0 && V > 0) {
      res.volts = k * L * I * RHO75 / A;
      res.pct = res.volts / V * 100;
      res.status = lim ? (res.pct <= lim ? 'pass' : 'review') : 'input';
    }
    return res;
  }

  var api = { version: '1.4.1', STD: STD, SIZES: SIZES, RHO75: RHO75, PV_ISC_A: PV_ISC_A, PF: PF, SAFETY: SAFETY,
    PV_OCPD_FACTOR: PV_OCPD_FACTOR, PV_STD: PV_STD, PV_DC_V: PV_DC_V, PV_DC_V_STEPS: PV_DC_V_STEPS, REF_MODULE: REF_MODULE, MAX_RUN_MODULES: MAX_RUN_MODULES,
    PEC_SOURCE: PEC_SOURCE, PEC_AMP: PEC_AMP, PEC_TCF: PEC_TCF, PEC_ADJ: PEC_ADJ, PEC_EGC: PEC_EGC, PEC_GEC: PEC_GEC, GEC_ROD_MAX: GEC_ROD_MAX, KA_STD: KA_STD,
    vocColdPerModule: vocColdPerModule, tcf: tcf, adjFactor: adjFactor, sizeConductor: sizeConductor, egcSize: egcSize, gecSize: gecSize, faultKa: faultKa, kaRating: kaRating,
    next: next, design: design, mounting: mounting, mountRuns: mountRuns, parseRuns: parseRuns, splitEven: splitEven,
    layoutRows: layoutRows, stringCheck: stringCheck, vdrop: vdrop, num: num };
  if (typeof window !== 'undefined') window.FDGElec = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})();
