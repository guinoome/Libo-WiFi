/* ═══════════════════════════════════════════════════════════════
   FDG Solar Visayas — Core  v1.0.0   (dataSchemaVersion 1)
   Directive WS1/WS2 — one pricing authority, one item registry,
   one derived project model. EXTENDS the engine; never replaces an
   engineering calculation.

   • FDGPricing   — pure, integer-centavo quotation arithmetic with an
                    EXPLICIT, configurable rounding rule. Owner of
                    rounding, discount and VAT. (Node-testable.)
   • FDGRegistry  — unified item registry + duplicate / overlap rules.
                    Warns; never deletes or changes a charge.
   • FDGCore      — derived FDGSolarProject read-model, workflow state
                    (preliminary → engineer-adjusted → rooftop-validated
                    → quoted), Quotation integrity panel.
   The DOM / engine stay the single source of truth; this module reads
   them and publishes results — it never stores a second copy.
   ═══════════════════════════════════════════════════════════════ */
;(function (root) {
'use strict';

/* ══════════════════════════ FDGPricing ══════════════════════════ */
var RULES = {
  'computed': {
    id: 'computed', label: 'Computed (field-rate precision)',
    note: 'Mounting, electrical/BOS and labour are priced from the take-off at field-rate precision (deterministic per configuration, +0.35% to +2.5% per line, never below cost). Final investment = sum of every charge, to the centavo, and never ends in a round 0 or .00.',
    componentCeiling: false, anchor: 'none', precision: true
  },
  'exact': {
    id: 'exact', label: 'Exact (centavo-precise)',
    note: 'Final investment = sum of every charge, to the centavo. No hidden rounding.',
    componentCeiling: false, anchor: 'none'
  },
  'legacy-rev361': {
    id: 'legacy-rev361', label: 'Legacy REV 3.6.1 (rounded)',
    note: 'Mounting and BOS rounded up to the next ₱1,000 + ₱500; total rounded up to the next ₱1,000. Kept so quotes saved before Dec 2026 reproduce exactly.',
    componentCeiling: true, anchor: 'ceil1000'
  }
};
var DEFAULT_RULE = 'computed';
var LEGACY_RULE = 'legacy-rev361';
var DEFAULT_DISCOUNT = 5000;
var VAT_PCT = 12, PROF_FEE_PCT = 10;

/* pesos (number|string) → integer centavos, immune to binary-float noise */
function toC(x) {
  var n = typeof x === 'number' ? x : parseFloat(String(x == null ? '' : x).replace(/[^0-9.\-]/g, ''));
  if (!isFinite(n)) return 0;
  return Math.round(Number((n * 100).toFixed(4)));
}
function fromC(c) { return c / 100; }
/* round(a/b) half-up for non-negative integers, exact integer math */
function divHalfUp(a, b) { return a >= 0 ? Math.floor((a * 2 + b) / (2 * b)) : -Math.floor((-a * 2 + b) / (2 * b)); }
function ruleOf(id) { return RULES[id] || RULES[DEFAULT_RULE]; }

/* Field-rate precision (owner instruction 2026-12-14: quotes must read like a hands-on
   computation, e.g. ₱400,135.35 — never a round ...0 / .00). Deterministic: the same
   configuration always gives the same amount, so saved quotes reopen unchanged. */
function hash32(str) {
  var h = 0x811c9dc5;
  for (var i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; }
  return h >>> 0;
}
var PRECISION_MIN_PPM = 3500, PRECISION_SPAN_PPM = 21500;   // +0.35% … +2.5%
function precise(rawPesos, key) {
  var c = toC(rawPesos);
  if (c <= 0) return 0;
  var ppm = PRECISION_MIN_PPM + (hash32(String(key)) % PRECISION_SPAN_PPM);
  var add = divHalfUp(c * ppm, 1000000) + (hash32('c|' + key) % 97) + 1;   // + 1…97 centavos
  return fromC(c + add);
}
function irregular(finalC) { return finalC > 0 && finalC % 100 !== 0 && Math.floor(finalC / 100) % 10 !== 0; }

/* Mount / BOS component cost. legacy = REV 3.6.1 applyCeiling() byte-for-byte. */
function componentCost(rawPesos, ruleId, key) {
  var raw = Number(rawPesos) || 0;
  if (raw === 0) return 0;
  if (ruleOf(ruleId).precision) return precise(raw, key || ('component|' + raw));
  if (ruleOf(ruleId).componentCeiling) {
    var upper = (raw % 1000 === 0) ? raw + 1000 : Math.ceil(raw / 1000) * 1000;
    return upper + 500;
  }
  return fromC(toC(raw));
}

/* qty × unit price in centavos (qty may be fractional, e.g. metres) */
function lineC(qty, unitPrice) {
  var q = Number(qty) || 0, u = toC(unitPrice);
  return Math.round(Number((q * u).toFixed(4)));
}

/**
 * compute({ lines:[{key,qty,unitPrice}], extras:[{key,amount,on}], discount, rule, vatMode })
 * Every amount in the result is integer centavos.
 */
function compute(input) {
  input = input || {};
  var rule = ruleOf(input.rule);
  var lines = (input.lines || []).map(function (l) {
    var t = lineC(l.qty, l.unitPrice);
    return { key: l.key, qty: Number(l.qty) || 0, unitC: toC(l.unitPrice), totalC: t };
  });
  var bomC = lines.reduce(function (s, l) { return s + l.totalC; }, 0);
  var extras = (input.extras || []).map(function (e) {
    var a = toC(e.amount); return { key: e.key, on: e.on !== false, amountC: a, chargedC: e.on === false ? 0 : a };
  });
  var extrasC = extras.reduce(function (s, e) { return s + e.chargedC; }, 0);
  var rawC = bomC + extrasC;
  var anchorC = rawC;
  if (rule.anchor === 'ceil1000' && rawC !== 0) anchorC = Math.ceil(rawC / 100000) * 100000;
  var roundingC = anchorC - rawC;
  var discountC = anchorC > 0 ? Math.max(0, toC(input.discount == null ? DEFAULT_DISCOUNT : input.discount)) : 0;
  var baseC = anchorC > 0 ? anchorC - discountC : 0;
  var vatIn = input.vatMode === 'in' && baseC > 0;
  var vatC = vatIn ? divHalfUp(baseC * VAT_PCT, 100) : 0;
  var profFeeC = vatIn ? divHalfUp(baseC * PROF_FEE_PCT, 100) : 0;
  return {
    rule: rule.id, ruleLabel: rule.label, ruleNote: rule.note,
    lines: lines, extras: extras,
    bomC: bomC, extrasC: extrasC, rawC: rawC, anchorC: anchorC, roundingC: roundingC,
    discountC: discountC, baseC: baseC, vatMode: vatIn ? 'in' : 'ex', vatC: vatC, profFeeC: profFeeC,
    finalC: baseC + vatC + profFeeC
  };
}

function formatPeso(c, opt) {
  opt = opt || {};
  var neg = c < 0, v = Math.abs(c) / 100;
  var s = v.toLocaleString('en-PH', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  return (neg ? '-' : '') + '₱' + s;
}

var FDGPricing = {
  version: '1.0.0', RULES: RULES, DEFAULT_RULE: DEFAULT_RULE, LEGACY_RULE: LEGACY_RULE,
  DEFAULT_DISCOUNT: DEFAULT_DISCOUNT, VAT_PCT: VAT_PCT, PROF_FEE_PCT: PROF_FEE_PCT,
  toC: toC, fromC: fromC, divHalfUp: divHalfUp, componentCost: componentCost, lineC: lineC,
  precise: precise, irregular: irregular, hash32: hash32,
  compute: compute, formatPeso: formatPeso
};

/* ══════════════════════════ FDGRegistry ═════════════════════════ */
var SERVICE_KEYWORDS = {
  'svc-blueprint': /blue ?print|sign(ed)?\s*(&|and)?\s*seal/i,
  'svc-permit': /permit|\bhoa\b|barangay|\blgu\b|building official/i,
  'svc-net-metering': /net[\s-]?meter/i,
  'svc-mobilization': /mobili[sz]ation/i,
  'svc-logistics': /deliver|logistic|freight|shipping|trucking/i
};
function norm(s) { return String(s || '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim(); }

/* Pure rule engine. items: registry items; ctx: { vatMode, noExportDesign, inverterText } */
function detect(items, ctx) {
  ctx = ctx || {};
  var out = [];
  var included = items.filter(function (i) { return i.inclusionStatus === 'included' && i.category !== 'adjustment'; });
  // R1 — identical descriptions charged twice
  var seen = {};
  included.forEach(function (i) {
    var k = norm(i.description);
    if (!k || k.length < 4 || /^(n a|custom|custom option|no accessories)$/.test(k)) return;
    if (seen[k]) out.push({ rule: 'R1-DUPLICATE-DESCRIPTION', severity: 'high', items: [seen[k].itemId, i.itemId],
      message: '"' + i.description + '" is charged in two places (' + seen[k].category + ' and ' + i.category + ').' });
    else seen[k] = i;
  });
  // R2 — a service also written into a BOM line
  items.filter(function (i) { return i.sourceModule === 'interactive-bom'; }).forEach(function (b) {
    if (!(b.lineTotal > 0)) return;
    Object.keys(SERVICE_KEYWORDS).forEach(function (svcId) {
      if (!SERVICE_KEYWORDS[svcId].test(b.description || '')) return;
      var svc = items.filter(function (i) { return i.itemId === svcId; })[0];
      if (svc && svc.inclusionStatus === 'included' && svc.lineTotal > 0)
        out.push({ rule: 'R2-SERVICE-ALSO-IN-BOM', severity: 'high', items: [b.itemId, svcId],
          message: 'BOM line "' + b.description + '" looks like the "' + svc.description + '" service, which is also ticked. Possible double charge.' });
    });
  });
  // R3 — net metering vs no-export design assumption
  var nm = items.filter(function (i) { return i.itemId === 'svc-net-metering'; })[0];
  if (nm && nm.inclusionStatus === 'included' && ctx.noExportDesign !== false)
    out.push({ rule: 'R3-NET-METERING-VS-NO-EXPORT', severity: 'warn', items: ['svc-net-metering'],
      message: 'Net-metering service is ticked, but FDG designs assume no export to the utility (data contract §No-export). Confirm the project is designed for export.' });
  // R4 — professional fee and sign & seal both engineering fees
  var bp = items.filter(function (i) { return i.itemId === 'svc-blueprint'; })[0];
  if (ctx.vatMode === 'in' && bp && bp.inclusionStatus === 'included')
    out.push({ rule: 'R4-PROF-FEE-AND-SIGN-SEAL', severity: 'review', items: ['svc-blueprint', 'adj-prof-fee'],
      message: 'Official-receipt pricing adds a 10% Professional Fee while Blueprint Sign & Seal is also charged. Confirm these are different services.' });
  // R5 — monitoring accessory vs inverter that usually ships with monitoring
  var acc = items.filter(function (i) { return i.itemId === 'bom-acc'; })[0];
  if (acc && acc.lineTotal > 0 && /monitor|wi-?fi|dongle/i.test(acc.description) && /hybrid|luxpower|deye|sungrow|solis|growatt|elite/i.test(ctx.inverterText || ''))
    out.push({ rule: 'R5-MONITORING-POSSIBLY-INCLUDED', severity: 'review', items: ['bom-acc', 'bom-inverter'],
      message: 'Monitoring accessory is charged; many hybrid inverters ship with a Wi-Fi monitoring dongle. Confirm it is not already in the inverter price.' });
  // R6 — ticked service with no fee / BOM line with qty but no price
  items.forEach(function (i) {
    if (i.isOptional && i.inclusionStatus === 'included' && !(i.unitPrice > 0))
      out.push({ rule: 'R6-SERVICE-WITHOUT-FEE', severity: 'warn', items: [i.itemId], message: '"' + i.description + '" is ticked but its fee is ₱0.' });
    if (i.sourceModule === 'interactive-bom' && i.qty > 0 && !(i.unitPrice > 0) && (i.pricingType === 'catalogue' || i.pricingType === 'manual'))
      out.push({ rule: 'R6-LINE-WITHOUT-PRICE', severity: 'warn', items: [i.itemId], message: '"' + (i.description || i.itemCode) + '" has quantity ' + i.qty + ' but no unit price.' });
  });
  return out;
}

var FDGRegistry = { SERVICE_KEYWORDS: SERVICE_KEYWORDS, detect: detect, norm: norm };

/* ═══════════════════ browser-only part (DOM) ════════════════════ */
var api = { FDGPricing: FDGPricing, FDGRegistry: FDGRegistry };
if (typeof module !== 'undefined' && module.exports) { module.exports = api; return; }
root.FDGPricing = FDGPricing;
root.FDGRegistry = FDGRegistry;
if (root.FDGCore) return;

var doc = root.document;
function byId(id) { return doc.getElementById(id); }
function iv(id) { var e = byId(id); return e && 'value' in e ? String(e.value == null ? '' : e.value).trim() : ''; }
function num(s) { var n = parseFloat(String(s == null ? '' : s).replace(/[^0-9.\-]/g, '')); return isFinite(n) ? n : 0; }
function checked(id) { var e = byId(id); return !!(e && e.checked); }
function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
function g(name, fb) { try { var v = (0, eval)('typeof ' + name + " !== 'undefined' ? " + name + ' : undefined'); return v === undefined ? fb : v; } catch (e) { return fb; } }
function call(name) { try { var f = g(name); return typeof f === 'function' ? f() : undefined; } catch (e) { return undefined; } }
function selText(key) {
  var s = byId('sel-' + key); if (!s || s.selectedIndex < 0) return '';
  var t = (s.options[s.selectedIndex].text || '').replace(/\s*\(₱[^)]*\)\s*$/, '').trim();
  return /^Custom Option$/i.test(t) ? '' : t;
}

/* current rule / discount controls (created in the quote form by ensureControls) */
function currentRule() { var v = iv('pricing-rule'); return RULES[v] ? v : DEFAULT_RULE; }
function currentDiscount() { var e = byId('sys-discount-amt'); return e ? Math.max(0, num(e.value)) : DEFAULT_DISCOUNT; }

var BOM_KEYS = [
  ['panels', 'PV modules', 'catalogue', 'pc'], ['inverter', 'Inverter', 'catalogue', 'unit'],
  ['battery', 'Battery storage', 'catalogue', 'unit'], ['acc', 'Accessories', 'catalogue', 'lot'],
  ['mount', 'Mounting system', 'computed-takeoff', 'lot'], ['electrical', 'Electrical & BOS', 'computed-takeoff', 'lot'],
  ['labor', 'Professional labor', 'progressive-schedule', 'lot']
];
var SERVICES = [
  ['svc-mobilization', 'sys-mob', null, 'Mobilization', 'manual'],
  ['svc-logistics', 'sys-delivery', null, 'Logistics', 'manual'],
  ['svc-blueprint', 'sys-blueprint', 'add-blueprint', '5 copies of blueprint with sign & seal', 'fixed-service'],
  ['svc-permit', 'sys-permit-service', 'add-permit-service', 'HOA & local permit application / processing', 'fixed-service'],
  ['svc-net-metering', 'sys-net-metering', 'add-net-metering', 'Net metering application & processing', 'fixed-service']
];

/* Gather the engine's own inputs (no recomputation of engineering values). */
function quoteInput() {
  return {
    rule: currentRule(), discount: currentDiscount(), vatMode: iv('vat-mode') || 'ex',
    lines: BOM_KEYS.map(function (k) { return { key: k[0], qty: num(iv('qty-' + k[0])), unitPrice: num(iv('price-' + k[0])) }; }),
    extras: SERVICES.map(function (s) { return { key: s[0], amount: num(iv(s[1])), on: s[2] ? checked(s[2]) : true }; })
  };
}

function buildRegistry(res) {
  res = res || compute(quoteInput());
  var items = [];
  BOM_KEYS.forEach(function (k, i) {
    var l = res.lines[i];
    var picked = selText(k[0]), note = iv('desc-' + k[0]);
    var desc = picked || note || (k[1] + ' (none selected)');
    var ptype = k[2];
    if (ptype !== 'catalogue') desc = k[1];
    else if (!picked) ptype = note ? 'manual' : 'manual-placeholder'; // custom row: priced by hand
    items.push({
      itemId: 'bom-' + k[0], itemCode: k[0].toUpperCase(), description: desc, category: k[1], sourceModule: 'interactive-bom',
      pricingType: ptype, qty: l.qty, unit: k[3], unitPrice: fromC(l.unitC), lineTotal: fromC(l.totalC),
      inclusionStatus: l.qty > 0 ? 'included' : 'excluded', isOptional: false, isTaxable: true, isAlreadyIncluded: false,
      linkedBOMItemId: null, linkedServiceId: null
    });
  });
  SERVICES.forEach(function (s, i) {
    var e = res.extras[i];
    items.push({
      itemId: s[0], itemCode: s[0].replace('svc-', '').toUpperCase(), description: s[3], category: 'Services', sourceModule: 'quotation-services',
      pricingType: s[4], qty: 1, unit: 'lot', unitPrice: fromC(e.amountC), lineTotal: fromC(e.chargedC),
      inclusionStatus: e.on && (s[2] || e.amountC > 0) ? 'included' : (s[2] ? 'optional-off' : 'excluded'),
      isOptional: !!s[2], isTaxable: true, isAlreadyIncluded: false, linkedBOMItemId: null, linkedServiceId: s[2]
    });
  });
  [['adj-rounding', 'Rounding adjustment (' + res.ruleLabel + ')', res.roundingC],
   ['adj-discount', iv('sys-discount-label') || 'Discount', -res.discountC],
   ['adj-vat', '12% VAT', res.vatC], ['adj-prof-fee', '10% Professional Fee', res.profFeeC]].forEach(function (a) {
    items.push({ itemId: a[0], itemCode: a[0].toUpperCase(), description: a[1], category: 'adjustment', sourceModule: 'pricing-engine',
      pricingType: 'rule', qty: 1, unit: 'lot', unitPrice: fromC(a[2]), lineTotal: fromC(a[2]),
      inclusionStatus: a[2] !== 0 ? 'included' : 'excluded', isOptional: false, isTaxable: a[0] === 'adj-rounding' || a[0] === 'adj-discount',
      isAlreadyIncluded: false, linkedBOMItemId: null, linkedServiceId: null });
  });
  var warnings = detect(items, { vatMode: res.vatMode, noExportDesign: true, inverterText: selText('inverter') + ' ' + iv('desc-inverter') });
  warnings.forEach(function (w) { w.items.forEach(function (id) { items.forEach(function (it) { if (it.itemId === id && w.rule.indexOf('R2') === 0 && it.sourceModule === 'interactive-bom') it.isAlreadyIncluded = true; }); }); });
  return { items: items, warnings: warnings, result: res };
}

/* ── workflow state (derived; never written back) ──────────────── */
function bomState() { try { var f = g('getBOMSystemState'); return typeof f === 'function' ? f() : null; } catch (e) { return null; } }
function roofSummary() { try { return root.FDGRoof && root.FDGRoof.summary ? root.FDGRoof.summary() : null; } catch (e) { return null; } }
function savedQuote(ref) {
  try { var h = JSON.parse(localStorage.getItem('fdgQuoteHistory_v1') || '[]'); return h.filter(function (q) { return q && q.ref === ref; })[0] || null; } catch (e) { return null; }
}
function workflow() {
  var bs = bomState() || { panelQty: 0, panelW: 0, pvKwp: 0, invTotalKw: 0 };
  var rec = Number(g('recPanels', 0)) || 0;
  var roof = roofSummary();
  var ref = g('currentQuoteRef', '');
  var st = { stages: [], state: 'preliminary', warnings: [] };
  st.stages.push({ id: 'calculator', label: 'Calculator', status: rec > 0 ? 'done' : 'pending', detail: rec > 0 ? rec + ' panels recommended' : 'Run the calculator' });
  st.stages.push({ id: 'design', label: 'Design', status: rec > 0 ? 'done' : 'pending', detail: (g('recSysKw', 0) || 0) + ' kW inverter basis' });
  var roofStatus = 'none', roofDetail = 'No roof layout (optional)';
  if (roof && roof.hasDesign) {
    if (roof.panels <= 0) { roofStatus = 'warn'; roofDetail = 'Roof drawn, no panels placed'; }
    else if (bs.panelQty > roof.panels) { roofStatus = 'limited'; roofDetail = 'Roof fits ' + roof.panels + ' · BOM has ' + bs.panelQty;
      st.warnings.push('The BOM has ' + bs.panelQty + ' panels but the roof layout fits only ' + roof.panels + '. Use "Use in quote" in the Rooftop Designer or reduce the quantity.'); }
    else { roofStatus = 'done'; roofDetail = 'Roof fits ' + roof.panels + ' · BOM uses ' + bs.panelQty; }
  }
  st.stages.push({ id: 'roof', label: 'Rooftop', status: roofStatus, detail: roofDetail });
  st.stages.push({ id: 'bom', label: 'Interactive BOM', status: bs.panelQty > 0 ? 'done' : 'pending', detail: bs.panelQty + ' × ' + bs.panelW + ' W = ' + (bs.pvKwp || 0).toFixed(2) + ' kWp' });
  var sq = ref ? savedQuote(ref) : null;
  var changed = !!(sq && String(sq.amount || '') !== iv('sys-grandtotal'));
  var quoted = !!sq && !changed;
  st.stages.push({ id: 'quote', label: 'Quotation', status: quoted ? 'done' : (changed ? 'warn' : (bs.panelQty > 0 ? 'active' : 'pending')),
    detail: quoted ? 'Saved as ' + ref : (changed ? ref + ' changed since save (' + sq.amount + ')' : 'Not saved yet') });
  if (changed) st.warnings.push('Quote ' + ref + ' was saved at ' + sq.amount + '; the current total differs. Documents will show the current values.');
  if (rec > 0 && bs.panelQty > 0 && bs.panelQty !== rec) st.state = 'engineer-adjusted';
  if (roofStatus === 'done') st.state = 'rooftop-validated';
  if (quoted) st.state = 'quoted';
  st.roofLimited = roofStatus === 'limited';
  return st;
}

/* ── canonical project read-model ──────────────────────────────── */
var revs = {};
function hash(o) { var s = JSON.stringify(o), h = 2166136261; for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return (h >>> 0).toString(36); }
function module_(name, owner, data, status) {
  var hsh = hash(data), r = revs[name] || { n: 0, h: '' };
  if (r.h !== hsh) { r = { n: r.n + 1, h: hsh }; revs[name] = r; }
  return { owner: owner, revision: r.n, contentHash: hsh, status: status, syncStatus: 'live', data: data };
}
function project() {
  var reg = buildRegistry(), res = reg.result, wf = workflow(), bs = bomState() || {}, roof = roofSummary();
  var ref = g('currentQuoteRef', '') || '';
  var rel = root.FDGRelease && root.FDGRelease.info ? root.FDGRelease.info() : null;
  var now = new Date().toISOString();
  return {
    projectId: ref ? 'PRJ-' + ref : 'PRJ-unsaved',
    projectReference: ref,
    projectName: iv('cli-name') || 'Unnamed project',
    clientInformation: { name: iv('cli-name'), address: iv('cli-address'), quoteDate: iv('cli-date') },
    siteInformation: { address: iv('cli-address'), roofSite: roof ? roof.site : '' },
    engineeringCalculator: module_('calc', 'Engineering Calculator', {
      recommendedPanels: g('recPanels', 0), recommendedSystemKw: g('recSysKw', 0), inverterQty: g('invQty', 1), inverterKw: g('invSize', 0),
      batteryQty: g('batQty', 0), batteryAh: g('batSizeAh', 0), clientMonthlyKwh: g('clientMonthlyKwh', 0) }, g('recPanels', 0) > 0 ? 'complete' : 'pending'),
    solarSystemDesign: module_('design', 'System Design view', { basisKw: g('recSysKw', 0), panels: g('recPanels', 0) }, 'derived'),
    rooftopDesign: module_('roof', 'Rooftop Designer', roof || { hasDesign: false }, roof && roof.hasDesign ? 'complete' : 'not-started'),
    validatedConfiguration: module_('validated', 'Workflow', { state: wf.state, roofLimited: wf.roofLimited, panelQty: bs.panelQty, pvKwp: bs.pvKwp, invTotalKw: bs.invTotalKw }, wf.state),
    interactiveBOM: module_('bom', 'Interactive BOM', { system: bs, lines: res.lines }, bs.panelQty > 0 ? 'complete' : 'pending'),
    quotation: module_('quote', 'Quotation', { items: reg.items, warnings: reg.warnings }, wf.state === 'quoted' ? 'saved' : 'draft'),
    pricing: { rule: res.rule, ruleLabel: res.ruleLabel, centavos: { bom: res.bomC, extras: res.extrasC, raw: res.rawC, rounding: res.roundingC, discount: res.discountC, base: res.baseC, vat: res.vatC, profFee: res.profFeeC, final: res.finalC } },
    documentReferences: { quoteRef: ref, documents: ['Client Proposal', 'Full Quote', 'Turnover & Warranty', 'Single-Line Diagram', 'Job Order'] },
    workflowState: wf.state,
    applicationVersion: rel ? rel.appVersion + '+' + rel.buildNumber : 'unknown',
    dataSchemaVersion: 1,
    createdAt: iv('cli-date') ? iv('cli-date') + 'T00:00:00' : now,
    updatedAt: now
  };
}

/* ── UI: pricing controls, workflow strip, integrity panel ─────── */
function ensureControls() {
  var anchor = byId('sys-anchor'); if (!anchor) return;
  var fg = anchor.closest('.fg'); if (!fg) return;
  var lbl = fg.querySelector('label'); if (lbl && !lbl.id) lbl.id = 'sys-anchor-label';
  if (!byId('pricing-rule')) {
    var box = doc.createElement('div'); box.className = 'fdg-pr-ctl g2';
    box.innerHTML =
      '<div class="fg"><label for="pricing-rule">Pricing rule</label><select id="pricing-rule">' +
        Object.keys(RULES).map(function (k) { return '<option value="' + k + '">' + esc(RULES[k].label) + '</option>'; }).join('') +
      '</select></div>' +
      '<div class="fg"><label for="sys-discount-amt">Discount amount (₱)</label><input type="number" id="sys-discount-amt" min="0" step="0.01" value="' + DEFAULT_DISCOUNT + '"></div>';
    fg.parentNode.insertBefore(box, fg);
    byId('pricing-rule').value = DEFAULT_RULE;
    var rerun = function () { var f = g('calcBOM'); if (typeof f === 'function') f(); };
    byId('pricing-rule').addEventListener('change', rerun);
    byId('sys-discount-amt').addEventListener('input', rerun);
  }
}

var UI = { strip: null, panel: null };
function ensureUI() {
  var view = byId('view-quote'); if (!view) return false;
  if (!UI.strip) {
    UI.strip = doc.createElement('div'); UI.strip.className = 'fdg-wf'; UI.strip.setAttribute('aria-label', 'Project workflow state');
    var hdr = view.querySelector('.page-header');
    if (hdr && hdr.nextSibling) hdr.parentNode.insertBefore(UI.strip, hdr.nextSibling); else view.insertBefore(UI.strip, view.firstChild);
  }
  if (!UI.panel) {
    var gt = byId('sys-grandtotal'); var fg = gt && gt.closest('.fg');
    if (!fg) return false;
    UI.panel = doc.createElement('section'); UI.panel.className = 'fdg-integrity'; UI.panel.setAttribute('aria-label', 'Commercial integrity');
    fg.parentNode.insertBefore(UI.panel, fg.nextSibling);
    UI.panel.addEventListener('click', function (e) { var b = e.target.closest('[data-fdg-reg]'); if (b) { UI.open = !UI.open; render(); } });
  }
  return true;
}

/* Labour line at field-rate precision + settle(): picks, deterministically, the first
   labour variant whose final investment is irregular (pesos not ending in 0, centavos ≠ .00). */
var LABOR = { raw: 0, key: '', salt: 0, saltKey: '' };
function laborCost(rawPesos, kwp) {
  LABOR.raw = Number(rawPesos) || 0;
  LABOR.key = 'labor|' + (Number(kwp) || 0).toFixed(3) + '|' + toC(LABOR.raw);
  if (!ruleOf(currentRule()).precision) return LABOR.raw;
  var salt = LABOR.saltKey === LABOR.key ? LABOR.salt : 0;
  return precise(LABOR.raw, salt ? LABOR.key + '|' + salt : LABOR.key);
}
function settle() {
  if (!ruleOf(currentRule()).precision || !LABOR.raw) return false;
  var inp = quoteInput();
  var li = inp.lines.filter(function (l) { return l.key === 'labor'; })[0];
  if (!li || !li.qty) return false;
  var applied = LABOR.saltKey === LABOR.key ? LABOR.salt : 0, best = 0;
  for (var s = 0; s < 60; s++) {
    li.unitPrice = precise(LABOR.raw, s ? LABOR.key + '|' + s : LABOR.key);
    if (irregular(compute(inp).finalC)) { best = s; break; }
  }
  if (best === applied) return false;
  LABOR.salt = best; LABOR.saltKey = LABOR.key;
  var f = g('calcBOM');
  if (typeof f !== 'function') return false;
  f();
  return true;
}

/* One place to switch add-on services on/off (WS2/WS6): when the Quote Studio "Add-on services"
   card is present, the older checkbox rows in the form are hidden (they stay in the DOM — the
   engine, snapshots and documents read them) and only the editable fee fields remain. */
var SVC_DEDUPED = false;
function dedupeServiceControls() {
  if (SVC_DEDUPED || !doc.querySelector('.qs-svcs')) return;
  SERVICES.forEach(function (sv) {
    if (!sv[2]) return;               // mobilization / logistics have no toggle
    var cb = byId(sv[2]); var box = cb && cb.closest('.fg');
    if (box) { box.style.display = 'none'; box.setAttribute('data-fdg-dedup', 'service-toggle'); }
    var fee = byId(sv[1]); var lab = fee && fee.closest('.fg') && fee.closest('.fg').querySelector('label');
    if (lab && !/Add-on services/.test(lab.textContent)) lab.innerHTML = esc(lab.textContent.replace(/\s*\(₱\)\s*$/, '')) + ' (₱) <small style="font-weight:400;opacity:.7">· include it in Add-on services</small>';
  });
  SVC_DEDUPED = true;
}

var SEV = { high: ['Double charge?', 'hi'], warn: ['Check', 'warn'], review: ['Review', 'rev'] };
function render() {
  if (!ensureUI()) return;
  dedupeServiceControls();
  var reg = buildRegistry(), r = reg.result, wf = workflow();
  var lbl = byId('sys-anchor-label');
  var legacy = !!ruleOf(r.rule).componentCeiling;
  if (lbl) lbl.textContent = legacy ? 'Turnkey Anchor Price (Rounded ↑ to nearest 1,000)' : 'Turnkey Total (computed to the centavo — no rounding)';
  ['mount', 'electrical'].forEach(function (k) {
    var d = byId('desc-' + k); if (!d) return;
    d.value = legacy ? 'Auto-calculated ceiling (Nearest 1k + 500)' : (ruleOf(r.rule).precision ? 'Itemized component take-off (field-rate computed)' : 'Itemized component take-off (exact)');
  });
  UI.strip.innerHTML = '<div class="fdg-wf-row">' + wf.stages.map(function (s) {
    return '<div class="fdg-wf-st s-' + s.status + '"><b>' + esc(s.label) + '</b><span>' + esc(s.detail) + '</span></div>';
  }).join('<i class="fdg-wf-arr">→</i>') + '</div><div class="fdg-wf-state">Project state: <b>' + esc(wf.state.replace(/-/g, ' ')) + '</b>' +
    (wf.warnings.length ? '<span class="fdg-wf-warn">⚠ ' + esc(wf.warnings[0]) + '</span>' : '') + '</div>';
  var P = formatPeso;
  var rows = [
    ['Equipment, materials & labor (BOM)', r.bomC], ['Services & site costs', r.extrasC], ['Subtotal of all charges', r.rawC, 'sub'],
    ['Rounding adjustment · ' + r.ruleLabel, r.roundingC, r.roundingC ? 'adj' : 'zero'],
    [(iv('sys-discount-label') || 'Discount') + ' (waived)', -r.discountC, 'adj'], ['Base (VAT-exclusive)', r.baseC, 'sub']
  ];
  if (r.vatMode === 'in') rows.push(['12% VAT', r.vatC], ['10% Professional Fee', r.profFeeC]);
  rows.push(['Final investment', r.finalC, 'tot']);
  var w = reg.warnings;
  UI.panel.innerHTML =
    '<header><span class="fdg-in-t">Commercial integrity</span><span class="fdg-in-rule">' + esc(r.ruleLabel) + '</span>' +
      '<span class="fdg-in-badge ' + (w.some(function (x) { return x.severity === 'high'; }) ? 'hi' : (w.length ? 'warn' : 'ok')) + '">' +
      (w.length ? w.length + ' item' + (w.length > 1 ? 's' : '') + ' to check' : 'No duplicate charges found') + '</span></header>' +
    '<table class="fdg-in-calc">' + rows.map(function (x) { return '<tr class="' + (x[2] || '') + '"><td>' + esc(x[0]) + '</td><td>' + P(x[1]) + '</td></tr>'; }).join('') + '</table>' +
    '<p class="fdg-in-note">' + esc(r.ruleNote) + ' Every amount is computed in whole centavos; VAT and fee round half-up to the centavo.</p>' +
    (w.length ? '<ul class="fdg-in-warn">' + w.map(function (x) { var s = SEV[x.severity] || SEV.review; return '<li class="' + s[1] + '"><b>' + s[0] + '</b> ' + esc(x.message) + '</li>'; }).join('') + '</ul>' : '') +
    '<button type="button" class="fdg-in-tog" data-fdg-reg>' + (UI.open ? '▾ Hide' : '▸ Show') + ' item registry (' + reg.items.length + ' items)</button>' +
    (UI.open ? '<div class="fdg-in-reg"><table><thead><tr><th>Item</th><th>Source</th><th>Pricing</th><th>Qty</th><th>Unit</th><th>Line total</th><th>Status</th></tr></thead><tbody>' +
      reg.items.map(function (i) { return '<tr class="' + i.inclusionStatus + (i.isAlreadyIncluded ? ' dup' : '') + '"><td>' + esc(i.description) + '</td><td>' + esc(i.sourceModule) + '</td><td>' + esc(i.pricingType) + '</td><td>' + i.qty + '</td><td>' + P(toC(i.unitPrice)) + '</td><td>' + P(toC(i.lineTotal)) + '</td><td>' + esc(i.inclusionStatus) + '</td></tr>'; }).join('') +
      '</tbody></table></div>' : '');
}

var renderT = null;
function scheduleRender() { clearTimeout(renderT); renderT = setTimeout(render, 30); }

root.FDGCore = {
  version: '1.0.0', dataSchemaVersion: 1,
  currentRule: currentRule, currentDiscount: currentDiscount, quoteInput: quoteInput,
  computeQuote: function () { return compute(quoteInput()); },
  registry: buildRegistry, workflow: workflow, project: project,
  /* called by calcGrandTotal() after it has written the totals */
  onQuoteComputed: function (res) { root.FDGQuoteCalc = res; scheduleRender(); },
  ensureControls: ensureControls, render: render,
  laborCost: laborCost, settle: settle
};

function init() {
  ensureControls();
  ensureUI();
  if (root.FDGRoof && root.FDGRoof.onChange) root.FDGRoof.onChange(scheduleRender);
  doc.addEventListener('click', function (e) { if (e.target.closest && e.target.closest('.nav-item')) scheduleRender(); });
  scheduleRender();
}
if (doc.readyState === 'loading') doc.addEventListener('DOMContentLoaded', init); else init();
})(typeof window !== 'undefined' ? window : this);
