/* ═══════════════════════════════════════════════════════════════════
   FDG Solar Visayas — shared electrical design basis (FDGElec)
   v1.1.0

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
   It does NOT select conductor sizes by ampacity. Ampacity depends on the
   PEC ampacity table, insulation, ambient and grouping corrections; the
   electrical engineer does that. Results say so instead of guessing.
   ═══════════════════════════════════════════════════════════════════ */
(function () {
  'use strict';

  var STD = [10, 15, 20, 30, 40, 50, 60, 75, 100, 125, 150, 200, 225, 250, 300, 400, 500, 630, 800, 1000];
  var PV_ISC_A = 14.5;     // design Isc of the default 600 W class module, with margin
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
  function num(v) { if (v === '' || v == null) return null; var n = parseFloat(v); return isFinite(n) ? n : null; }

  /* input: { sInvKw, invQty, panels, phase, V_AC, V_DC_BAT, batQ, mpptOverride } */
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
    var dcPvBr = next(PV_ISC_A * SAFETY);

    // distribute panels over the PV input sets (last set takes the remainder)
    var sets = Math.min(dcSets, Math.max(panels, 0)) || 0;
    var per = [];
    if (sets > 0) {
      var base = Math.floor(panels / sets), rem = panels - base * sets;
      for (var i = 0; i < sets; i++) per.push(i === sets - 1 ? base + rem : base);
    }

    return {
      pvIscA: PV_ISC_A, dcSets: dcSets, panelsPerSet: per,
      acA: acA, acBr: acBr, mainAcBr: mainAcBr, gridIso: gridIso,
      dcBatA: dcBatA, dcBatMain: dcBatMain, perStringA: perStringA, perStringBr: perStringBr,
      needBusbar: batQ > 2, dcPvBr: dcPvBr,
      vdcPvRating: V_DC_BAT >= 48 ? 400 : 150,     // voltage class written on the BOM's DC devices
      // quantities exactly as the BOM rows count them
      qty: {
        acBreakers: 4 * invQty, mainAcOut: invQty > 1 ? 1 : 0, dcBreakers: dcSets, dcSpd: dcSets, acSpd: invQty,
        ats: 1, relay: 1, batPerString: batQ > 1 ? batQ : 0, batMain: batQ > 0 ? 1 : 0, busbar: batQ > 2 ? 1 : 0
      }
    };
  }

  /* Mounting quantities exactly as the BOM rows count them. */
  function mounting(panels) {
    var rails = Math.ceil(panels / 2) * 2;
    return { rails: rails, railLenM: 2.4, lFeet: rails * 3, midClamps: panels > 1 ? (panels - 1) * 2 : 0, endClamps: 4, splices: Math.max(0, rails - 2), lugs: 2 };
  }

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

  var api = { version: '1.1.0', STD: STD, SIZES: SIZES, RHO75: RHO75, PV_ISC_A: PV_ISC_A, PF: PF, SAFETY: SAFETY,
    next: next, design: design, mounting: mounting, stringCheck: stringCheck, vdrop: vdrop, num: num };
  if (typeof window !== 'undefined') window.FDGElec = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})();
