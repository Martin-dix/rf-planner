// Trunk links: link list, Fresnel clearance and the lowest-mast search.
import test from 'node:test';
import assert from 'node:assert/strict';
import { loadPlanner } from './load.mjs';

const F = ['core', 'engine', 'geo', 'terrain', 'state', 'trunk', 'tools'];
const tr = (id, net, f, h, aim) => ({ id, net, band: 'trunk', f, p: 10, g: 30, s: -90, h, az: 0, bw: 20, fb: 30, aim });

// Two trunk nodes 20 km apart on flat ground (100 km area, so 100 m terrain cells).
function setup({ hA = 10, hB = 10, ridge = 0 } = {}) {
  const p = loadPlanner(F);
  p.apply({ v: 4, set: { areaKm: 100, model: 'los' }, phases: [{ id: 1, name: 'P1' }], ph: 1, AO: { lat: 51.22, lon: -1.85 }, st: [
    { id: 1, name: 'TN A', role: 'trunk', x: 40000, y: 50000, radios: [tr(1, 'A-B', 4500, hA, 2), tr(3, 'A-C', 4400, 10, 3)] },
    { id: 2, name: 'TN B', role: 'trunk', x: 60000, y: 50000, radios: [tr(2, 'A-B', 4500, hB, 1)] },
    { id: 3, name: 'TN C', role: 'trunk', x: 40000, y: 30000, radios: [tr(4, 'A-C', 4400, 10, 1), tr(5, 'Other', 4950, 10, 0)] },
  ] });
  p.setConsts(100); p.MSET = 'los'; p.elev.fill(0); p.clut.fill(0);
  if (ridge) for (let r = 0; r < p.T; r++) for (let c = 498; c < 503; c++) p.elev[r * p.T + c] = ridge; // x = 50 km, mid-path
  p.aimAll();
  const L = p.trunkLinks(), AB = L.find(l => l.A.net === 'A-B');
  return { p, L, A: AB.A, B: AB.B };
}

test('links pair trunk radios on the same net at different stations', () => {
  const { L } = setup();
  assert.equal(JSON.stringify(L.map(l => l.A.net).sort()), JSON.stringify(['A-B', 'A-C']));
});

test('Fresnel clearance on flat ground matches a hand calculation', () => {
  const { p, A, B } = setup();
  // 20 km at 4.5 GHz: F1 radius at mid-path = √(λ·d1·d2/D) = 18.3 m; earth bulge with k=4/3 = 5.9 m.
  // With 20 m masts: clearance = (20 − 5.9) / 18.3 = 0.77.
  const fz = p.fresMin(A, B, 20, 20);
  assert.ok(Math.abs(fz.r - 0.77) < 0.02, `got ${fz.r}`);
  assert.ok(Math.abs(fz.at - 0.5) < 0.05, 'worst point is mid-path');
});

test('lowest masts: the smallest pair that gives 60% clearance, and no lower', () => {
  const { p, A, B } = setup();
  const fit = p.mastFind(A, B, 18);
  assert.equal(fit.crit, 'full');
  assert.ok(fit.good && fit.clear);
  // 60% needs 0.6 × 18.3 + 5.9 ≈ 16.9 m at mid-path, so masts around 17 m.
  assert.ok(Math.max(fit.hA, fit.hB) >= 16.5 && Math.max(fit.hA, fit.hB) <= 18, `${fit.hA}/${fit.hB}`);
  // Half a metre lower on the taller end must fail the rule.
  const lower = fit.hA >= fit.hB ? p.tlinkEval(A, B, fit.hA - 0.5, fit.hB) : p.tlinkEval(A, B, fit.hA, fit.hB - 0.5);
  assert.ok(!(lower.good && lower.clear), 'a lower mast also passed');
});

test('never suggests a mast above the limit', () => {
  const { p, A, B } = setup({ ridge: 40 });
  const fit = p.mastFind(A, B, 18);
  if (fit) assert.ok(fit.hA <= 18 && fit.hB <= 18);
  const fit30 = p.mastFind(A, B, 30);
  if (fit30) assert.ok(fit30.hA <= 30 && fit30.hB <= 30);
});

test('a 40 m ridge cannot be cleared with 18 m masts', () => {
  const { p, A, B } = setup({ ridge: 40 });
  const now = p.tlinkEval(A, B, 18, 18);
  assert.ok(now.fz < 0, 'line of sight should be blocked');
  const fit = p.mastFind(A, B, 18);
  assert.ok(!fit || fit.crit === 'good', 'should not claim 60% clearance over the ridge');
});

test('pointing check measures the angle off the far end', () => {
  const p = loadPlanner(F);
  assert.equal(p.offAz(10, 350), 20);
  assert.equal(p.offAz(90, 90), 0);
  assert.equal(p.offAz(0, 180), 180);
});
