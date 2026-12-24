// Comms through the moves: net routes go through rebros and satcom bridges in any order; a satcom bridge is down while
// either end moves, and the gap report says who loses which net, when, and why.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { loadPlanner, root } from './load.mjs';
const F = [...fs.readFileSync(path.join(root, 'index.html'), 'utf8').matchAll(/<script src="js\/([\w-]+)\.js"><\/script>/g)].map(m => m[1]).filter(f => f !== 'boot');
const V = (id, net, f, o = {}) => ({ id, net, band: 'vhf', f, p: 50, g: 0, s: -116, h: 8, az: 0, aim: 0, bw: 360, fb: 20, ...o });
const km = v => v * 1000;
// 100 km flat area. West: control A, and a rebro R2 joining Y SN 1 to Y Main beside satcom station S1. East (70 km away, far
// beyond VHF): satcom station B / S2, a rebro R joining X Main to X SN 1, and members C (X SN 1) and E (Y Main).
function setup(extra = {}) {
  const p = loadPlanner(F);
  p.apply({ v: 4, set: { areaKm: 100, model: 'std' }, phases: [{ id: 1, name: 'P1', t: 0 }, { id: 2, name: 'P2', t: 6 * 3600e3 }], ph: 1, AO: { lat: 51.22, lon: -1.85 },
    netPlan: [{ id: 1, name: 'X', band: 'vhf', f: { main: 50, s1: 55 } }, { id: 2, name: 'Y', band: 'vhf', f: { main: 60, s1: 66 } }], nnid: 3, st: [
      { id: 1, name: 'A', role: 'hq', x: km(10), y: km(50), radios: [V(1, 'X', 50, { nid: 1, sn: 'main' }), V(2, 'Y', 66, { nid: 2, sn: 's1' })], sc: { nets: [1], to: [2] } },
      { id: 2, name: 'B', role: 'hq', x: km(80), y: km(50), up: 1, radios: [V(3, 'X', 50, { nid: 1, sn: 'main' })], sc: { nets: [3], to: [1] }, ...(extra.bMoves ? { pos: { 1: [km(80), km(50)], 2: [km(80), km(42)] }, mv: { 2: { dep: 5 * 3600e3, spd: 20, su: 1 } } } : {}) },
      { id: 3, name: 'R', role: 'rebro', x: km(86), y: km(50), up: 2, radios: [V(4, 'X', 50, { nid: 1, sn: 'main' }), V(5, 'X', 55, { nid: 1, sn: 's1' })] },
      { id: 4, name: 'C', role: 'unit', x: km(93), y: km(50), up: 2, radios: [V(6, 'X', 55, { nid: 1, sn: 's1', p: 25 })] },
      { id: 5, name: 'R2', role: 'rebro', x: km(16), y: km(50), up: 1, radios: [V(7, 'Y', 66, { nid: 2, sn: 's1' }), V(8, 'Y', 60, { nid: 2, sn: 'main' })] },
      { id: 6, name: 'S1', role: 'hq', x: km(22), y: km(50), up: 1, radios: [V(9, 'Y', 60, { nid: 2, sn: 'main' })], sc: { nets: [9], to: [7] } },
      { id: 7, name: 'S2', role: 'hq', x: km(80), y: km(58), up: 1, radios: [V(10, 'Y', 60, { nid: 2, sn: 'main' })], sc: { nets: [10], to: [6] } },
      { id: 8, name: 'E', role: 'unit', x: km(86), y: km(60), up: 7, radios: [V(11, 'Y', 60, { nid: 2, sn: 'main', p: 25 })] },
    ] });
  p.setConsts(100); p.elev.fill(0); p.clut.fill(0); p.itmSync();
  const lk = (x, y) => { const A = p.ent(x.s, x.r), B = p.ent(y.s, y.r), m = p.linkM(A, B), sg = p.LSG; return { p: p.prob(m, A.f, sg), m, sg }; };
  return { p, lk, S: () => p.st.filter(p.fr) };
}
const row = (R, id) => R.rows.find(r => r.s.id === id);

test('satcom then rebro: a member beyond a rebro at the far end of a satcom link is on the net', () => {
  const { p, lk, S } = setup(), R = p.netReach('X', p.byId(1), S(), lk);
  const c = row(R, 4);
  assert.ok(c.ok, 'C reaches A');
  assert.ok(c.hops.some(h => /satcom/.test(h)) && c.hops.some(h => /^R /.test(h)), c.hops.join(' | '));
  assert.ok(row(R, 2).ok, 'the far satcom station itself is on the net');
});

test('rebro then satcom: control on a sub-net, through a rebro, then over satcom to a far member', () => {
  const { p, lk, S } = setup(), R = p.netReach('Y', p.byId(1), S(), lk);
  const e = row(R, 8);
  assert.ok(e.ok, 'E reaches A');
  assert.ok(e.hops.some(h => /satcom/.test(h)) && e.hops.some(h => /^R2 /.test(h)), e.hops.join(' | '));
});

test('without the satcom bridge the far members are cut off', () => {
  const { p, lk, S } = setup();
  for (const s of p.st) delete s.sc;
  assert.equal(row(p.netReach('X', p.byId(1), S(), lk), 4).ok, false);
  assert.equal(row(p.netReach('Y', p.byId(1), S(), lk), 8).ok, false);
});

test('the gap report: the satcom bridge is down while its far end moves, and the report says so', () => {
  const { p } = setup({ bMoves: true });
  const [a, z] = p.pbRange(); p.PC.a = a; p.PC.dt = 10 * 60e3; p.PC.steps = [];
  for (let t = a; t <= z; t += p.PC.dt) p.PC.steps.push(p.pcEval(t));
  const G = p.pcGaps(), g = G.find(x => x.net === 'X' && x.id === 4);
  assert.ok(g, G.map(x => `${x.net} ${x.id} ${x.why}`).join(' | '));
  assert.equal(g.q, 0);
  assert.equal(g.atHalt, false);
  assert.match(g.why, /B moving/);
  assert.match(g.why, /satcom bridge down/);
  const dep = p.phT(0) + 5 * 3600e3;
  assert.ok(g.t0 >= dep - p.PC.dt && g.t0 <= dep + p.PC.dt, 'starts when B leaves');
  // before B leaves and after it arrives, C is on the net
  const at = t => p.PC.steps.find(x => x.t >= t).nets.X.rows.find(r => r.id === 4).q;
  assert.equal(at(a), 2);
  assert.equal(at(z - p.PC.dt), 2);
});

test('the map at the time shown: links in use, and no stray state left on the plan', () => {
  const { p } = setup({ bMoves: true });
  const x0 = p.byId(2).x, [a, z] = p.pbRange(); p.PC.a = a; p.PC.dt = 10 * 60e3; p.PC.steps = [];
  for (let t = a; t <= z; t += p.PC.dt) p.PC.steps.push(p.pcEval(t));
  assert.equal(p.byId(2).x, x0, 'positions restored');
  assert.equal(p.PB.on, false);
  p.PB.t = a;
  const L = p.pcLines(p.st.map(s => p.pbAt(s, a)));
  assert.ok(L.length >= 4 && L.every(l => /^#/.test(l.c)));
});
