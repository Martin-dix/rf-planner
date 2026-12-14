// Auto-pointing: a directional radio set to "Point at" a station always points at it.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { loadPlanner, root } from './load.mjs';

// Angles compare round the circle, so 359.9° is 0.1° from 0°.
const near = (a, b, tol, msg) => assert.ok(Math.abs(((a - b) % 360 + 540) % 360 - 180) <= tol, `${msg ?? ''} expected ${b} ± ${tol}, got ${a}`);
const F = ['core', 'engine', 'geo', 'terrain', 'state', 'tools'];

function twoNodes(p, ax, ay, bx, by) {
  p.apply({ v: 4, set: { areaKm: 100 }, phases: [{ id: 1, name: 'P1' }], ph: 1, AO: { lat: 51.22, lon: -1.85 }, st: [
    { id: 1, name: 'TN A', role: 'trunk', x: ax, y: ay, radios: [{ id: 1, net: 'A-B', band: 'trunk', f: 4500, p: 10, g: 30, s: -90, h: 20, az: 0, bw: 20, fb: 30, aim: 2 }] },
    { id: 2, name: 'TN B', role: 'trunk', x: bx, y: by, radios: [{ id: 2, net: 'A-B', band: 'trunk', f: 4500, p: 10, g: 30, s: -90, h: 20, az: 0, bw: 20, fb: 30, aim: 1 }] },
  ] });
  p.setConsts(100);
  p.aimAll();
  return [p.st[0].radios[0], p.st[1].radios[0]];
}

test('simple bearings: due east, north, south-west', () => {
  const p = loadPlanner(F);
  let [a, b] = twoNodes(p, 20000, 50000, 80000, 50000); // B 60 km east of A on the centre line
  near(a.az, 90, 0.5, 'A to B'); near(b.az, 270, 0.5, 'B to A');
  [a, b] = twoNodes(p, 50000, 80000, 50000, 20000);      // B due north (y runs south)
  near(a.az, 0, 0.1, 'north'); near(b.az, 180, 0.1, 'south'); // on the centre line, so no convergence
  [a] = twoNodes(p, 60000, 40000, 40000, 60000);
  near(a.az, 225, 0.5, 'south-west');
});

test('bearing matches the great-circle bearing from the two positions', () => {
  const p = loadPlanner(F);
  const [a] = twoNodes(p, 12000, 81000, 77000, 23000);
  const [p1, l1] = p.xy2ll(12000, 81000), [p2, l2] = p.xy2ll(77000, 23000), r = Math.PI / 180;
  const want = (Math.atan2(Math.sin((l2 - l1) * r) * Math.cos(p2 * r),
    Math.cos(p1 * r) * Math.sin(p2 * r) - Math.sin(p1 * r) * Math.cos(p2 * r) * Math.cos((l2 - l1) * r)) / r + 360) % 360;
  near(a.az, want, 0.05);
});

test('pointing follows when a station moves', () => {
  const p = loadPlanner(F);
  const [a, b] = twoNodes(p, 20000, 50000, 80000, 50000);
  p.st[1].x = 20000; p.st[1].y = 10000; // B moves due north of A
  p.aimAll();
  // 30 km west of the area centre, grid-north on the map is a fraction of a degree off true north
  near(a.az, 0, 0.5, 'A follows B'); near(b.az, 180, 0.5, 'B follows its own move');
});

test('both ends see each other on boresight, so the pattern costs nothing', () => {
  const p = loadPlanner(F);
  twoNodes(p, 15000, 70000, 85000, 30000);
  const A = p.ents().find(e => e.rid === 1), B = p.ents().find(e => e.rid === 2);
  near(p.pat(A, B.x, B.y), 0, 0.05, 'A pattern loss');
  near(p.pat(B, A.x, A.y), 0, 0.05, 'B pattern loss');
});

test('pointing at a deleted station falls back to manual and keeps the last bearing', () => {
  const p = loadPlanner(F);
  const [a] = twoNodes(p, 20000, 50000, 80000, 50000);
  const az = a.az;
  p.st = p.st.filter(s => s.id !== 2);
  p.aimAll();
  assert.equal(a.aim, 0); assert.equal(a.az, az);
});

test('grid bearing is given in OS grid in Great Britain', () => {
  const p = loadPlanner(F);
  twoNodes(p, 20000, 50000, 20000, 10000);
  const g = p.gridBrg(20000, 50000, 20000, 10000);
  assert.equal(g.n, 'OS grid');
  near(g.b, 0, 3, 'grid north is within a few degrees of true north here');
});

test('the Divisional example points every trunk link at its far end', () => {
  const p = loadPlanner(F);
  p.apply(JSON.parse(fs.readFileSync(path.join(root, 'examples', 'divisional-plan.json'), 'utf8')));
  p.setConsts(100); p.aimAll();
  const trunks = p.ents(e => p.isTr(e.band) && e.bw < 360);
  assert.ok(trunks.length >= 10);
  for (const e of trunks) {
    assert.ok(e.aim, `${e.name} is not auto-pointed`);
    const t = p.st.find(s => s.id === e.aim), far = p.farRadio(e, t);
    assert.equal(far.aim, e.site.id, `${e.name}: far end does not point back`);
    near(p.pat(e, t.x, t.y), 0, 0.05, `${e.name} off boresight`);
  }
});

test('trunk radios link in pairs: both ends point at each other and share a Link ID', () => {
  const p = loadPlanner(F);
  const R = (id, band) => ({ id, net: 'x', band, f: 4500, p: 1, g: 20, s: -85, h: 15, az: 0, bw: 20, fb: 20 });
  p.apply({ v: 4, set: { areaKm: 100 }, phases: [{ id: 1, name: 'P1' }], ph: 1, AO: { lat: 51.22, lon: -1.85 }, st: [
    { id: 1, name: 'TRUNK1', role: 'trunk', x: 20000, y: 50000, radios: [R(1, 'tb4'), R(2, 'tb3')] },
    { id: 2, name: 'TRUNK5', role: 'trunk', x: 80000, y: 50000, radios: [R(3, 'tb4')] },
    { id: 3, name: 'TRUNK3', role: 'trunk', x: 50000, y: 20000, radios: [R(4, 'tb4')] },
  ] });
  p.setConsts(100);
  const [s1, s5, s3] = p.st;
  p.linkR(s1, s1.radios[0], 3); p.aimAll();
  assert.equal(p.linkId(s1, s1.radios[0]), 'TRUNK1-TRUNK5');
  assert.equal(p.linkId(s5, s5.radios[0]), 'TRUNK1-TRUNK5');
  near(s1.radios[0].az, 90, 0.5, 'TRUNK1 points east'); near(s5.radios[0].az, 270, 0.5, 'TRUNK5 points back');
  assert.ok(p.lnk(s1.radios[0], s5.radios[0]) && !p.lnk(s1.radios[0], s3.radios[0]), 'only the pair links');
  s1.name = 'HQ TRUNK'; assert.equal(p.linkId(s5, s5.radios[0]), 'HQ TRUNK-TRUNK5', 'renames follow');
  p.linkR(s3, s3.radios[0], 3); p.aimAll();
  assert.equal(s1.radios[0].lk, undefined, 'relinking TRUNK5 frees TRUNK1');
  assert.equal(p.linkId(s5, s5.radios[0]), 'TRUNK3-TRUNK5');
  s5.radios[0].band = 'tb3'; p.aimAll();
  assert.equal(s3.radios[0].lk, undefined, 'a band change breaks the link');
});

test('older plans: the single trunk band is mapped by frequency and net-and-frequency pairs are linked', () => {
  const p = loadPlanner(F);
  const R = (id, f, aim) => ({ id, net: 'L1', band: 'trunk', f, p: 1, g: 20, s: -85, h: 15, az: 0, bw: 20, fb: 20, aim });
  p.apply({ v: 4, set: {}, phases: [{ id: 1, name: 'P1' }], ph: 1, AO: { lat: 51.22, lon: -1.85 }, st: [
    { id: 1, name: 'A', role: 'trunk', x: 20000, y: 25000, radios: [R(1, 4500, 2), { ...R(2, 300), net: 'L2' }] },
    { id: 2, name: 'B', role: 'trunk', x: 30000, y: 25000, radios: [R(3, 4500, 1), { ...R(4, 300), net: 'L2' }] },
  ] });
  const [a, b] = p.st;
  assert.deepEqual(a.radios.map(r => r.band), ['tb4', 'tb1']);
  assert.equal(a.radios[0].lk, 3); assert.equal(b.radios[0].lk, 1);
  assert.equal(a.radios[1].lk, 4, 'the only pair on L2 is linked too');
});
