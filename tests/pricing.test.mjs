// Unit tests: FDG pricing engine + item-registry rules (resources/fdg-core.js).
// Run: node --test tests/
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { FDGPricing: P, FDGRegistry: R } = require('../resources/fdg-core.js');

// REV 3.6.1 reference implementation, copied verbatim from index.html @ aad534a
function legacyApplyCeiling(raw) { if (raw === 0) return 0; let upper = (raw % 1000 === 0) ? raw + 1000 : Math.ceil(raw / 1000) * 1000; return upper + 500; }
function legacyGrand(raw, vatMode) {
  const anchor = raw === 0 ? 0 : Math.ceil(raw / 1000) * 1000; const disc = 5000; const base = anchor === 0 ? 0 : anchor - disc;
  return vatMode === 'in' && base > 0 ? base + base * 0.12 + base * 0.10 : base;
}
const L = (o) => ({ lines: [], extras: [], discount: 5000, vatMode: 'ex', ...o });

test('centavo conversion is exact for float-noisy input', () => {
  assert.equal(P.toC(0.1 + 0.2), 30);
  assert.equal(P.toC('₱389,178.01'), 38917801);
  assert.equal(P.lineC(3, 0.1), 30);
  assert.equal(P.lineC(19, 6500), 12350000);
  assert.equal(P.lineC(2.5, 65.13), 16283); // 162.825 → half-up to 162.83
});

test('half-up rounding helper', () => {
  assert.equal(P.divHalfUp(5, 10), 1);
  assert.equal(P.divHalfUp(4, 10), 0);
  assert.equal(P.divHalfUp(15, 10), 2);
});

test('legacy component ceiling is byte-identical to REV 3.6.1 applyCeiling', () => {
  for (const raw of [0, 1, 499, 1000, 1001, 7350, 12000, 18999, 20500.5, 123456]) {
    assert.equal(P.componentCost(raw, 'legacy-rev361'), legacyApplyCeiling(raw), 'raw ' + raw);
  }
});

test('exact component cost keeps the take-off amount (no padding)', () => {
  assert.equal(P.componentCost(18990, 'exact'), 18990);
  assert.equal(P.componentCost(12000, 'exact'), 12000);
  assert.equal(P.componentCost(0, 'exact'), 0);
});

test('legacy grand total reproduces REV 3.6.1 for VAT-ex and VAT-in', () => {
  for (const raw of [389178.01, 585000, 584999.99, 102345, 1]) {
    for (const vm of ['ex', 'in']) {
      const r = P.compute(L({ rule: 'legacy-rev361', vatMode: vm, lines: [{ key: 'x', qty: 1, unitPrice: raw }] }));
      assert.equal(r.finalC, P.toC(legacyGrand(raw, vm)), `raw ${raw} ${vm}`);
    }
  }
});

test('exact rule: final = sum of charges − discount, to the centavo (directive example)', () => {
  const r = P.compute(L({ rule: 'exact', discount: 0, lines: [{ key: 'a', qty: 1, unitPrice: 389178.01 }] }));
  assert.equal(r.finalC, 38917801);
  assert.equal(P.formatPeso(r.finalC), '₱389,178.01');
  assert.equal(r.roundingC, 0);
});

test('exact rule with discount and VAT-in rounds VAT and fee half-up per centavo', () => {
  const r = P.compute(L({ rule: 'exact', discount: 5000, vatMode: 'in', lines: [{ key: 'a', qty: 1, unitPrice: 100000.05 }] }));
  assert.equal(r.baseC, 9500005);           // 95,000.05
  assert.equal(r.vatC, 1140001);            // 11,400.006 → 11,400.01
  assert.equal(r.profFeeC, 950001);         // 9,500.005 → 9,500.01 (half-up)
  assert.equal(r.finalC, r.baseC + r.vatC + r.profFeeC);
});

test('sum identity: raw = BOM lines + ticked services; unticked services never charged', () => {
  const r = P.compute(L({
    rule: 'exact',
    lines: [{ key: 'panels', qty: 19, unitPrice: 6500 }, { key: 'labor', qty: 1, unitPrice: 76150 }],
    extras: [{ key: 'svc-blueprint', amount: 25000, on: true }, { key: 'svc-permit', amount: 50000, on: false }, { key: 'svc-net-metering', amount: 75000, on: false }]
  }));
  assert.equal(r.bomC, P.toC(19 * 6500 + 76150));
  assert.equal(r.extrasC, P.toC(25000));
  assert.equal(r.rawC, r.bomC + r.extrasC);
  assert.equal(r.extras.find(e => e.key === 'svc-permit').chargedC, 0);
});

test('zero project costs nothing, discount never makes a negative quote', () => {
  const r = P.compute(L({ rule: 'exact', lines: [] }));
  assert.equal(r.finalC, 0); assert.equal(r.discountC, 0);
});

test('unknown rule falls back to the default, never silently to rounding', () => {
  const r = P.compute(L({ rule: 'nope', lines: [{ key: 'a', qty: 1, unitPrice: 389183.01 }] }));
  assert.equal(r.rule, P.DEFAULT_RULE);
  assert.equal(r.roundingC, 0);
});

/* ── registry rules ───────────────────────────────────────────── */
const item = (o) => ({ itemId: 'x', description: '', category: 'c', sourceModule: 'interactive-bom', pricingType: 'catalogue', qty: 1, unitPrice: 1, lineTotal: 1, inclusionStatus: 'included', isOptional: false, ...o });
const svc = (id, desc, on, fee = 25000) => item({ itemId: id, description: desc, category: 'Services', sourceModule: 'quotation-services', pricingType: 'fixed-service', isOptional: true, unitPrice: fee, lineTotal: on ? fee : 0, inclusionStatus: on ? 'included' : 'optional-off' });
const rules = (ws) => ws.map(w => w.rule);

test('R2: service written into a BOM line while the service is ticked → double-charge warning', () => {
  const ws = R.detect([item({ itemId: 'bom-acc', description: 'Blueprint sign & seal (5 copies)', lineTotal: 25000 }), svc('svc-blueprint', '5 copies of blueprint with sign & seal', true)]);
  assert.ok(rules(ws).includes('R2-SERVICE-ALSO-IN-BOM'));
  assert.equal(ws.find(w => w.rule === 'R2-SERVICE-ALSO-IN-BOM').severity, 'high');
});

test('R2: same BOM line with the service unticked → no warning (single charge)', () => {
  const ws = R.detect([item({ itemId: 'bom-acc', description: 'Blueprint sign & seal', lineTotal: 25000 }), svc('svc-blueprint', 'Blueprint', false)]);
  assert.ok(!rules(ws).includes('R2-SERVICE-ALSO-IN-BOM'));
});

test('R1: identical description charged twice', () => {
  const ws = R.detect([item({ itemId: 'bom-acc', description: 'Smart Meter CT', category: 'Accessories' }), item({ itemId: 'bom-x', description: 'Smart meter CT', category: 'Electrical' })]);
  assert.ok(rules(ws).includes('R1-DUPLICATE-DESCRIPTION'));
});

test('R3: net metering ticked under the no-export assumption', () => {
  assert.ok(rules(R.detect([svc('svc-net-metering', 'Net metering', true, 75000)], { noExportDesign: true })).includes('R3-NET-METERING-VS-NO-EXPORT'));
  assert.ok(!rules(R.detect([svc('svc-net-metering', 'Net metering', false, 75000)], { noExportDesign: true })).includes('R3-NET-METERING-VS-NO-EXPORT'));
});

test('R4: professional fee + sign & seal only in VAT-in mode', () => {
  assert.ok(rules(R.detect([svc('svc-blueprint', 'Blueprint', true)], { vatMode: 'in' })).includes('R4-PROF-FEE-AND-SIGN-SEAL'));
  assert.ok(!rules(R.detect([svc('svc-blueprint', 'Blueprint', true)], { vatMode: 'ex' })).includes('R4-PROF-FEE-AND-SIGN-SEAL'));
});

test('R5: monitoring accessory with a hybrid inverter', () => {
  assert.ok(rules(R.detect([item({ itemId: 'bom-acc', description: '24/7 Mobile Monitoring Module', lineTotal: 1500 })], { inverterText: 'LuxPower 12kW Hybrid' })).includes('R5-MONITORING-POSSIBLY-INCLUDED'));
});

test('R6: ticked service with zero fee', () => {
  assert.ok(rules(R.detect([svc('svc-permit', 'Permit', true, 0)])).includes('R6-SERVICE-WITHOUT-FEE'));
});

test('detect() never mutates or removes items', () => {
  const items = [item({ itemId: 'bom-acc', description: 'Blueprint sign & seal', lineTotal: 25000 }), svc('svc-blueprint', 'Blueprint', true)];
  const before = JSON.stringify(items);
  R.detect(items, { vatMode: 'in' });
  assert.equal(JSON.stringify(items), before);
});

// ---- "computed" rule: field-rate precision (owner instruction 2026-12-14) ----
test('computed rule is the default for new quotes; legacy and exact still available', () => {
  assert.equal(P.DEFAULT_RULE, 'computed');
  assert.ok(P.RULES.exact && P.RULES['legacy-rev361']);
});

test('precise(): deterministic, never below cost, +0.35%…+2.5% (+≤97 centavos)', () => {
  for (const raw of [16620, 22800, 77700, 1770, 114000, 30000]) {
    const a = P.precise(raw, 'k|' + raw), b = P.precise(raw, 'k|' + raw);
    assert.equal(a, b, 'same key → same amount');
    assert.ok(a > raw * 1.0035 - 0.01 && a <= raw * 1.025 + 0.98, `${raw} → ${a}`);
  }
  assert.notEqual(P.precise(77700, 'labor|10.450|7770000'), P.precise(77700, 'labor|12.650|7770000'));
});

test('computed component cost is not a round number; legacy stays byte-identical', () => {
  const c = P.componentCost(16620, 'computed', 'mount|16620');
  assert.ok(c > 16620 && Math.round(c * 100) % 100 !== 0, String(c));
  assert.equal(P.componentCost(16620, 'legacy-rev361'), legacyApplyCeiling(16620));
  assert.equal(P.componentCost(16620, 'exact'), 16620);
});

test('irregular(): rejects totals ending in 0 pesos or .00', () => {
  assert.equal(P.irregular(40013535), true);    // ₱400,135.35
  assert.equal(P.irregular(30864279), true);    // ₱308,642.79
  assert.equal(P.irregular(40013500), false);   // .00
  assert.equal(P.irregular(40013035), false);   // ends in 0 pesos
  assert.equal(P.irregular(0), false);
});
