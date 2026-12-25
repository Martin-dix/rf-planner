// Net plan: radios linked to a net and sub-net take their name, band and frequency from the plan.
import test from 'node:test';
import assert from 'node:assert/strict';
import { loadPlanner } from './load.mjs';

const F = ['core', 'engine', 'geo', 'terrain', 'state', 'trunk', 'tools'];
const radio = (id, extra) => ({ id, net: 'typed', band: 'vhf', f: 50, p: 50, g: 0, s: -116, h: 4, az: 0, bw: 360, fb: 20, ...extra });
const plan = (radios2) => ({
  v: 4, set: {}, phases: [{ id: 1, name: 'P1' }], ph: 1, AO: { lat: 51.22, lon: -1.85 },
  netPlan: [{ id: 3, name: 'Div comd', band: 'vhf', f: { main: 44.15, alt: 46.25, s1: 41.875 } }], nnid: 4,
  st: [
    { id: 1, name: 'Main', role: 'hq', x: 20000, y: 20000, radios: [radio(1, { nid: 3, sn: 'main' })] },
    { id: 2, name: 'Recce', role: 'unit', x: 30000, y: 20000, radios: radios2 || [radio(2, { nid: 3, sn: 'alt' }), radio(3, { net: 'HCDR net', band: 'hcdr', f: 300 })] },
  ],
});

test('linked radios take net name and sub-net frequency from the plan', () => {
  const p = loadPlanner(F);
  p.apply(plan());
  const [a] = p.byId(1).radios, [b, c] = p.byId(2).radios;
  assert.equal(a.net, 'Div comd'); assert.equal(a.f, 44.15);
  assert.equal(b.f, 46.25); assert.equal(p.rk(b), 'Div comd · Alt');
  assert.equal(c.net, 'HCDR net'); assert.equal(c.f, 300); assert.equal(p.rk(c), 'HCDR net');
});

test('changing the plan moves every linked radio; a missing sub-net falls back to one that is set', () => {
  const p = loadPlanner(F);
  p.apply(plan());
  p.netPlan[0].f.main = 45.5; p.netPlan[0].name = 'Div command'; delete p.netPlan[0].f.alt;
  p.syncNets();
  const a = p.byId(1).radios[0], b = p.byId(2).radios[0];
  assert.equal(a.f, 45.5); assert.equal(a.net, 'Div command');
  assert.equal(b.sn, 'main'); assert.equal(b.f, 45.5);
});

test('the plan survives a save and load, and a radio on a deleted net keeps its last values', () => {
  const p = loadPlanner(F);
  p.apply(plan());
  const o = JSON.parse(JSON.stringify(p.plan()));
  assert.equal(o.netPlan.length, 1); assert.equal(o.st[1].radios[0].sn, 'alt');
  o.netPlan = [];
  p.apply(o);
  const b = p.byId(2).radios[0];
  assert.equal(b.nid, undefined); assert.equal(b.net, 'Div comd'); assert.equal(b.f, 46.25);
});

test('HF nets: Main and Alt only; changing a net to HF drops its sub-nets and moves their radios', () => {
  const p = loadPlanner(F);
  p.apply({ ...plan(), netPlan: [{ id: 3, name: 'Div comd', band: 'vhf', f: { main: 44.15, alt: 46.25, s1: 41.875 } }, { id: 4, name: 'Bde HF', band: 'hf', f: { main: 5.2, alt: 3.4, s1: 7.1 } }], nnid: 5 });
  assert.deepEqual(Object.keys(p.netPlan[1].f), ['main', 'alt'], 'loading an HF net keeps only Main and Alt');
  const r = p.byId(2).radios[0]; r.sn = 's1';
  p.netPlan[0].f.s1 = 41.875;
  const d = p.netSetBand(p.netPlan[0], 'hf');
  assert.equal(d, 3, 'the VHF frequencies are outside HF, and SN 1 is not an HF slot');
  assert.equal(p.netPlan[0].band, 'hf');
  assert.ok(['main', 'alt'].includes(r.sn));
  p.netPlan[0].f.main = 6.5; p.syncNets();
  assert.equal(r.band, 'hf'); assert.equal(r.f, 6.5);
  assert.deepEqual([...p.netKeys({ band: 'vhf' })], ['main', 'alt', 's1', 's2', 's3', 's4', 's5', 's6']);
});
