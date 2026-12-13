// Radio noise: background noise raises a receiver's real threshold, mostly at low VHF.
import test from 'node:test';
import assert from 'node:assert/strict';
import { loadPlanner } from './load.mjs';

const F = ['core', 'engine', 'geo', 'terrain', 'state', 'trunk', 'tools'];
const plan = (noise) => ({ v: 4, set: noise === undefined ? {} : { noise }, phases: [{ id: 1, name: 'P1' }], ph: 1, AO: { lat: 51.22, lon: -1.85 }, st: [] });

test('rural is the default, and adds about 16 dB at 44 MHz but almost nothing at UHF or SHF', () => {
  const p = loadPlanner(F);
  p.apply(plan());
  const d44 = p.noiseD(44);
  assert.ok(d44 > 15 && d44 < 18, `44 MHz: ${d44}`);
  assert.ok(p.noiseD(300) < 1, `300 MHz: ${p.noiseD(300)}`);
  assert.equal(p.noiseD(4500), 0);
});

test('noisier environments add more; Off adds nothing', () => {
  const p = loadPlanner(F);
  const at = n => { p.apply(plan(n)); return p.noiseD(44); };
  const v = [0, 1, 2, 3, 4].map(at);
  assert.equal(v[0], 0);
  for (let i = 1; i < v.length; i++) assert.ok(v[i] > v[i - 1], `environment ${i} should be noisier than ${i - 1}: ${v}`);
});

test('link margin drops by exactly the noise allowance', () => {
  const p = loadPlanner(F);
  const A = { x: 0, y: 0, p: 50, g: 2, s: -116, f: 44, bw: 360 }, B = { x: 10000, y: 0, p: 50, g: 2, s: -116, f: 44, bw: 360 };
  p.apply(plan(0)); const off = p.dirM(A, B, 140);
  p.apply(plan(2)); const rural = p.dirM(A, B, 140);
  assert.ok(Math.abs(off - rural - p.noiseD(44)) < 1e-9, `${off} - ${rural}`);
});
