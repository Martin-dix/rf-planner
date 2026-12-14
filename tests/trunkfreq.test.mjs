// Trunk frequency assignment: every link gets a Tx/Rx pair that meets the band's separation rules.
import test from 'node:test';
import assert from 'node:assert/strict';
import { loadPlanner } from './load.mjs';

const F = ['core', 'engine', 'geo', 'terrain', 'state', 'trunk', 'tools'];
const R = (id, band, extra) => ({ id, net: 'x', band, f: 4700, p: 1, g: 20, s: -85, h: 15, az: 0, bw: 20, fb: 20, ...extra });
const S = (id, name, x, y, radios) => ({ id, name, role: 'trunk', x, y, radios });
function plan(st, set = {}) {
  const p = loadPlanner(F);
  p.apply({ v: 4, set: { areaKm: 100, ...set }, phases: [{ id: 1, name: 'P1' }], ph: 1, AO: { lat: 51.22, lon: -1.85 }, st });
  p.setConsts(100);
  return p;
}
const link = (p, a, ra, rb) => { const s = p.st.find(q => q.name === a); p.linkR(s, s.radios.find(r => r.id === ra), rb); };
const B4 = [4410, 4425, 4470, 4505, 4560, 4590, 4650, 4700, 4740, 4810, 4880, 4950];

// A chain W - M - E along y = 50 km: M has two Band IV links.
function chain(set) {
  const p = plan([S(1, 'W', 20000, 50000, [R(1, 'tb4')]), S(2, 'M', 50000, 50000, [R(2, 'tb4'), R(3, 'tb4')]), S(3, 'E', 80000, 50000, [R(4, 'tb4')])], { trf: { tb4: B4 }, ...set });
  link(p, 'W', 1, 2); link(p, 'M', 3, 4); p.aimAll();
  return p;
}

test('every link gets a pair that meets Tx/Rx, co-site Tx/Tx and Tx/Rx-at-the-node rules', () => {
  const p = chain();
  const fail = p.trAssign();
  assert.equal(fail.size, 0, [...fail.values()].join('; '));
  const rows = p.trCheck();
  assert.equal(rows.length, 2);
  for (const r of rows) { assert.equal(r.why, '', `${r.id}: ${r.why}`); assert.ok(Math.abs(r.fa - r.fb) >= 80); assert.ok(B4.includes(r.fa) && B4.includes(r.fb)); }
  const m = p.st[1].radios, other = id => p.radioOf(p.radioOf(id).r.lk).r.f;
  const tx = m.map(r => r.f), rx = m.map(r => other(r.id));
  assert.ok(Math.abs(tx[0] - tx[1]) >= 60, `M Tx/Tx ${tx}`);
  for (const t of tx) for (const r of rx) assert.ok(Math.abs(t - r) >= 80, `M Tx ${t} vs Rx ${r}`);
});

test('a short list fails with a reason, and a locked link keeps its frequencies', () => {
  let p = chain({ trf: { tb4: [4410, 4500] } });
  const fail = p.trAssign();
  assert.equal(fail.size, 1, 'one link fits, the second cannot');
  assert.match([...fail.values()][0], /MHz/);
  p = chain();
  const w = p.st[0].radios[0], mid = p.radioOf(w.lk).r;
  w.f = 4950; mid.f = 4410; w.fl = 1;
  p.trAssign();
  assert.equal(w.f, 4950); assert.equal(mid.f, 4410);
});

test('a pair is reused on a link that points away, but not on one it points at', () => {
  // Two parallel links far apart, all dishes east-west: they don't point at each other, so they can share.
  let p = plan([S(1, 'A', 10000, 20000, [R(1, 'tb4')]), S(2, 'B', 40000, 20000, [R(2, 'tb4')]), S(3, 'C', 10000, 80000, [R(3, 'tb4')]), S(4, 'D', 40000, 80000, [R(4, 'tb4')])], { trf: { tb4: [4410, 4505] } });
  link(p, 'A', 1, 2); link(p, 'C', 3, 4); p.aimAll();
  assert.equal(p.trAssign().size, 0, 'both links get the only pair');
  assert.ok(p.trCheck().every(r => r.reuse.length === 1 && !r.why));
  // Now C-D lies straight on from A-B, so B's dish points at C: no reuse, and the second link can't be assigned.
  p = plan([S(1, 'A', 10000, 50000, [R(1, 'tb4')]), S(2, 'B', 30000, 50000, [R(2, 'tb4')]), S(3, 'C', 60000, 50000, [R(3, 'tb4')]), S(4, 'D', 90000, 50000, [R(4, 'tb4')])], { trf: { tb4: [4410, 4505] } });
  link(p, 'A', 1, 2); link(p, 'C', 3, 4); p.aimAll();
  const fail = p.trAssign();
  assert.equal(fail.size, 1);
  assert.match([...fail.values()][0], /points at/);
});

test('Band I keeps clear of HCDR at the same station and anywhere in the plan', () => {
  const p = plan([S(1, 'A', 20000, 50000, [R(1, 'tb1', { f: 300 }), { id: 9, net: 'h', band: 'hcdr', f: 310, p: 20, g: 3, s: -100, h: 6, az: 0, bw: 360, fb: 20 }]), S(2, 'B', 60000, 50000, [R(2, 'tb1', { f: 300 })])], { trf: { tb1: [240, 270, 300, 312, 340, 380] } });
  link(p, 'A', 1, 2); p.aimAll();
  assert.equal(p.trAssign().size, 0);
  const [a] = p.st[0].radios, b = p.st[1].radios[0];
  for (const f of [a.f, b.f]) assert.ok(Math.abs(f - 310) >= 25, `Band I ${f} is too close to HCDR 310`);
  assert.ok(Math.abs(a.f - b.f) >= 25);
});
