// Coverage: which stations hear a radio.
import test from 'node:test';
import assert from 'node:assert/strict';
import { loadPlanner } from './load.mjs';

const F = ['core', 'engine', 'geo', 'terrain', 'state', 'trunk', 'tools'];
const r = (id, net, f, h = 4) => ({ id, net, band: 'vhf', f, p: 50, g: 0, s: -116, h });

test('lists every other station on the same net and frequency, strongest first', () => {
  const p = loadPlanner(F);
  p.apply({ v: 4, set: { areaKm: 50 }, st: [
    { id: 1, name: 'HQ', role: 'hq', x: 25000, y: 25000, radios: [r(1, 'Cmd', 50)] },
    { id: 2, name: 'Near', role: 'unit', x: 27000, y: 25000, radios: [r(2, 'Cmd', 50)] },
    { id: 3, name: 'Far', role: 'unit', x: 45000, y: 25000, radios: [r(3, 'Cmd', 50)] },
    { id: 4, name: 'Other net', role: 'unit', x: 26000, y: 25000, radios: [r(4, 'Log', 60)] },
    { id: 5, name: 'Enemy DF', role: 'df', x: 26000, y: 26000, radios: [r(5, 'Cmd', 50)] },
    { id: 6, name: 'Same name, wrong freq', role: 'unit', x: 26000, y: 24000, radios: [r(6, 'Cmd', 51)] },
  ] });
  p.setConsts(50); p.MSET = 'std'; p.elev.fill(0); p.clut.fill(0);
  const e = p.ents().find(q => q.rid === 1);
  const H = p.coverHears(e);
  assert.equal(JSON.stringify(H.map(h => h.q.site.name)), JSON.stringify(['Near', 'Far']));
  assert.ok(H[0].m > H[1].m, 'strongest first');
  for (const h of H) { assert.ok(h.p >= 0 && h.p <= 1); assert.equal(h.k, p.cls(h.m, 50)); }
  assert.ok(Math.abs(H[0].d - 2000) < 1e-6);
});

test('a hidden station is left out', () => {
  const p = loadPlanner(F);
  p.apply({ v: 4, set: { areaKm: 50 }, st: [
    { id: 1, name: 'HQ', role: 'hq', x: 25000, y: 25000, radios: [r(1, 'Cmd', 50)] },
    { id: 2, name: 'Hidden', role: 'unit', x: 27000, y: 25000, off: true, radios: [r(2, 'Cmd', 50)] },
  ] });
  p.setConsts(50); p.elev.fill(0); p.clut.fill(0);
  assert.equal(p.coverHears(p.ents().find(q => q.rid === 1)).length, 0);
});
