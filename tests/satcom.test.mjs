// Satcom bearer (Scytale) with SVB: nets on the SVB at both ends of a satcom link are joined, others are not,
// rebroadcast joins nets at a station, links drop while a station moves, and the bearer is saved and loaded.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { loadPlanner, root } from './load.mjs';
const F = [...fs.readFileSync(path.join(root, 'index.html'), 'utf8').matchAll(/<script src="js\/([\w-]+)\.js"><\/script>/g)].map(m => m[1]).filter(f => f !== 'boot');
const R = (id, net, f, h = 8) => ({ id, net, band: 'vhf', f, p: 25, g: 0, s: -110, h, az: 0, aim: 0, bw: 360, fb: 20 });

// 100 km flat area. Bn HQ and 1 Coy are close together in the west, Bde HQ and 3 Coy in the east, 70 km apart:
// far beyond VHF range, so each pair is a separate puddle of Bn cmd.
function setup(sc = {}) {
  const p = loadPlanner(F);
  p.apply({ v: 4, set: { areaKm: 100, model: 'std' }, phases: [{ id: 1, name: 'P1' }], ph: 1, AO: { lat: 51.22, lon: -1.85 }, st: [
    { id: 1, name: 'Bn HQ', role: 'hq', x: 15000, y: 50000, radios: [R(1, 'Bn cmd', 52.5), R(2, 'Bde cmd', 46.25)], ...(sc[1] ? { sc: sc[1] } : {}) },
    { id: 2, name: '1 Coy', role: 'unit', x: 18000, y: 50000, up: 1, radios: [R(3, 'Bn cmd', 52.5)] },
    { id: 3, name: 'Bde HQ', role: 'hq', x: 85000, y: 50000, radios: [R(4, 'Bn cmd', 52.5), R(5, 'Bde cmd', 46.25)], ...(sc[3] ? { sc: sc[3] } : {}) },
    { id: 4, name: '3 Coy', role: 'unit', x: 82000, y: 50000, up: 1, radios: [R(6, 'Bn cmd', 52.5)] },
    { id: 5, name: 'Bde rear', role: 'unit', x: 88000, y: 50000, up: 3, radios: [R(7, 'Bde cmd', 46.25)] },
  ] });
  p.setConsts(100); p.elev.fill(0); p.clut.fill(0);
  let html = ''; p.out = h => { html = h; };
  const run = async (fn, ...a) => { await fn(p.gen, ...a); return html; };
  return { p, run, S: () => p.st.filter(p.fr) };
}
const both = { nets: [1], to: [3] }, far = { nets: [4], to: [1] };

test('satcom joins the two puddles of a net that is on the SVB at both ends', async () => {
  const { p, run, S } = setup({ 1: both, 3: far });
  const L = p.scLinks();
  assert.equal(L.length, 1);
  assert.deepEqual([...L[0].keys], ['Bn cmd']);
  const h = await run(p.netOne, 'Bn cmd', p.byId(1), S());
  assert.match(h, /3 Coy<\/b> · via Bde HQ ⇄ Bn HQ by satcom/);
  assert.match(h, /Bde HQ<\/b> · by satcom to Bn HQ/);
  assert.match(h, /into 2 groups; satcom joins them into 1/);
  assert.doesNotMatch(h, /Still cut off/);
});

test('without satcom, the far puddle is cut off', async () => {
  const { p, run, S } = setup();
  const h = await run(p.netOne, 'Bn cmd', p.byId(1), S());
  assert.doesNotMatch(h, /satcom/);
  assert.match(h, /different frequency|Fails/);
});

test('a net on only one SVB is not extended, and a warning says so', async () => {
  const { p, run, S } = setup({ 1: { nets: [1, 2], to: [3] }, 3: far });
  assert.deepEqual([...p.scLinks()[0].onlyA], ['Bde cmd']);
  assert.ok(p.scWarn().some(w => /Bde cmd<\/b> is on Bn HQ's SVB but not Bde HQ's/.test(w)));
  const h = await run(p.netOne, 'Bde cmd', p.byId(1), S());
  assert.doesNotMatch(h, /Bde rear<\/b> · (via|by) /);
});

test('different nets are not joined over satcom, unless the station rebroadcasts connected nets', async () => {
  // Bn HQ puts Bn cmd on its SVB; Bde HQ puts both its nets on. Bde rear is only on Bde cmd.
  let { p, run, S } = setup({ 1: both, 3: { nets: [4, 5], to: [1] } });
  let h = await run(p.netWhole, 'Bn cmd', p.byId(1), S());
  assert.match(h, /3 Coy<\/b> · Bn cmd · via Bde HQ ⇄ Bn HQ by satcom/);
  h = await run(p.netWhole, 'Bde cmd', p.byId(1), S());
  assert.match(h, /Bde rear<\/b> · Bde cmd<\/span><span class="bad">No route/);
  ({ p, run, S } = setup({ 1: { nets: [1, 2], to: [3] }, 3: { nets: [4, 5], to: [1], rb: 1 } }));
  h = await run(p.netWhole, 'Bn cmd', p.byId(1), S());
  assert.match(h, /3 Coy<\/b> · Bn cmd · via Bde HQ ⇄ Bn HQ by satcom/);
  // Bn cmd heard at Bn HQ goes over satcom to Bde HQ (4), is rebroadcast there on Bde cmd (5), and Bde cmd goes back
  // over satcom to Bn HQ's Bde cmd radio (2). Without rebroadcast at Bde HQ it only reaches 4.
  const send = p.scSend(p.byId(1), p.byId(1).radios[0]);
  assert.deepEqual([...send.map(o => o.r.id)].sort(), [2, 4, 5]);
  assert.match(send.find(o => o.r.id === 5).txt, /Bn HQ ⇄ Bde HQ by satcom, Bde HQ SVB rebroadcast \(Bn cmd › Bde cmd\)/);
  delete p.byId(3).sc.rb;
  assert.deepEqual([...p.scSend(p.byId(1), p.byId(1).radios[0]).map(o => o.r.id)], [4]);
});

test('the whole network counts a satcom link as a good link between the two stations', async () => {
  const { p, run } = setup({ 1: both, 3: far });
  p.pick.top = 1; p.pick.nnet = '';
  const h = await run(p.MODES.netw.run.bind(p.MODES.netw));
  assert.match(h, /3 Coy<\/b> · 2 hops via Bde HQ ⇄ Bn HQ/);
  assert.match(h, /Lose <b>Bde HQ<\/b>/);
});

test('satcom is down while either station moves in playback', () => {
  const { p } = setup({ 1: both, 3: far });
  p.pbAt = s => ({ x: s.x, y: s.y, state: s.id === 3 ? 'move' : 'static' });
  p.PB.on = true;
  assert.equal(p.scLinks()[0].up, false);
  assert.equal(p.scSend(p.byId(1), p.byId(1).radios[0]).length, 0);
  p.PB.on = false;
  assert.equal(p.scLinks()[0].up, true);
});

test('the bearer is saved in the plan and loaded back, dropping unknown radios and stations', () => {
  const { p } = setup({ 1: { nets: [1, 99], to: [3, 42], rb: 1 }, 3: far });
  const o = JSON.parse(JSON.stringify(p.plan()));
  const q = loadPlanner(F); q.apply(o);
  assert.deepEqual(JSON.parse(JSON.stringify(q.byId(1).sc)), { nets: [1], to: [3], rb: 1 });
  assert.equal(q.scLinks().length, 1);
  assert.match(q.scSumHtml(), /Bn HQ ⇄ Bde HQ<\/td><td>Bn cmd/);
});
