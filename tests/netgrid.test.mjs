// The stations and nets grid: the figures match the Network tool's routes, say when they depend on a relay, and edits can be undone.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { loadPlanner, root } from './load.mjs';
const F = [...fs.readFileSync(path.join(root, 'index.html'), 'utf8').matchAll(/<script src="js\/([\w-]+)\.js"><\/script>/g)].map(m => m[1]).filter(f => f !== 'boot');
const V = (id, net, f, o = {}) => ({ id, net, band: 'vhf', f, p: 50, g: 0, s: -116, h: 8, az: 0, aim: 0, bw: 360, fb: 20, ...o });
const T = (id, lk, o = {}) => ({ id, net: 'Trunk', band: 'tb4', f: 4500 + id, p: 1, g: 20, s: -85, h: 15, az: 0, bw: 20, fb: 20, lk, ...o });
const km = v => v * 1000;
// Flat 100 km area. A is control of X. B is near A. C is 70 km away with a satcom link to A. R is a rebro beside C joining Main and SN 1.
// D is beyond R on SN 1. E is far from everyone. F is hidden. Z is an enemy on the same frequency.
function setup() {
  const p = loadPlanner(F);
  p.apply({ v: 4, set: { areaKm: 100, model: 'std' }, phases: [{ id: 1, name: 'P1', t: 0 }], ph: 1, AO: { lat: 51.22, lon: -1.85 },
    netPlan: [{ id: 1, name: 'X', band: 'vhf', f: { main: 50, alt: 52, s1: 55 } }, { id: 2, name: 'Spare', band: 'vhf', f: { main: 70 } }], nnid: 3, st: [
      { id: 4, name: 'D', role: 'unit', x: km(93), y: km(50), up: 3, radios: [V(5, 'X', 55, { nid: 1, sn: 's1', p: 25 })] },
      { id: 1, name: 'A', role: 'hq', x: km(10), y: km(50), radios: [V(1, 'X', 50, { nid: 1, sn: 'main' }), T(20, 21, { lo: 1 })], sc: { nets: [1], to: [3] } },
      { id: 2, name: 'B', role: 'unit', x: km(16), y: km(50), up: 1, radios: [V(2, 'X', 50, { nid: 1, sn: 'main' }), T(21, 20), V(9, 'Typed', 40)] },
      { id: 3, name: 'C', role: 'hq', x: km(80), y: km(50), up: 1, radios: [V(3, 'X', 50, { nid: 1, sn: 'main' })], sc: { nets: [3], to: [1] } },
      { id: 5, name: 'R', role: 'rebro', x: km(86), y: km(50), up: 3, radios: [V(6, 'X', 50, { nid: 1, sn: 'main' }), V(7, 'X', 55, { nid: 1, sn: 's1' })] },
      { id: 6, name: 'E', role: 'unit', x: km(50), y: km(2), up: 1, radios: [V(8, 'X', 50, { nid: 1, sn: 'main', p: 0.1 })] },
      { id: 7, name: 'F', role: 'unit', x: km(12), y: km(50), up: 1, off: true, radios: [V(10, 'X', 50, { nid: 1, sn: 'main' })] },
      { id: 8, name: 'Z', role: 'df', x: km(20), y: km(50), radios: [V(11, 'X', 50)] },
    ] });
  p.setConsts(100); p.elev.fill(0); p.clut.fill(0); p.itmSync(); p.aimAll();
  return p;
}
const cell = (D, net, id) => D.nets.find(n => n.name === net).cells.get(id);

test('rows follow the chain of command, without enemies or hidden stations', () => {
  const p = setup();
  assert.equal(p.ngRows().map(r => r.d + r.s.name).join(' '), '0A 1C 2R 2D 1B 1E');
  p.byId(1).up = 3; // A and C now report to each other
  assert.equal(p.ngRows().length, 6, 'nobody is lost in a loop');
});

test('each cell: direct, through relays, or failing, with the same chance as the Network tool route', () => {
  const p = setup(), D = p.ngBuild(), X = D.nets.find(n => n.name === 'X');
  assert.equal(X.ctl, 1); assert.equal(X.n, 6);
  const b = cell(D, 'X', 2), c = cell(D, 'X', 3), d = cell(D, 'X', 4), e = cell(D, 'X', 6);
  assert.equal(b.q, 2); assert.equal(b.via, '');
  assert.equal(c.q, 2); assert.equal(c.via, 'satcom');
  assert.equal(d.q, 2); assert.equal(d.via, 'rebro + satcom');
  assert.equal(e.q, 0); assert.ok(e.p < 0.5); assert.equal(e.same, true);
  const lk = (x, y) => { const P = p.ent(x.s, x.r), Q = p.ent(y.s, y.r), m = p.linkM(P, Q), sg = p.LSG; return { p: p.prob(m, P.f, sg), m, sg }; };
  const R = p.netReach('X', p.byId(1), p.st.filter(p.fr), lk).rows;
  assert.ok(Math.abs(R.find(r => r.s.id === 4).p - d.p) < 1e-9);
  assert.deepEqual([...p.ngCount(D)], [1, 0, 4]);
});

test('without satcom the far stations fail, and one on another channel says so', () => {
  const p = setup();
  for (const s of p.st) delete s.sc;
  const D = p.ngBuild();
  assert.equal(cell(D, 'X', 3).q, 0);
  assert.equal(cell(D, 'X', 4).q, 0); assert.equal(cell(D, 'X', 4).same, false);
});

test('nets with nobody or one station, and trunk links, are shown', () => {
  const p = setup(), D = p.ngBuild();
  assert.equal(D.nets.map(n => n.name + n.n).join(), "X6,Spare0,Typed1");
  assert.equal(D.trunk.get(1).L[0].to, 'B'); assert.equal(D.trunk.get(2).L[0].to, 'A');
  const h = p.ngTable(D);
  assert.match(h, /Control/); assert.match(h, /Alone/); assert.match(h, /via rebro \+ satcom/);
});

test('a changed radio or position is worked out again, not taken from the store', () => {
  const p = setup();
  assert.equal(cell(p.ngBuild(), 'X', 6).q, 0);
  p.byId(6).x = km(11); p.byId(6).y = km(50); p.byId(6).radios[0].p = 50;
  assert.equal(cell(p.ngBuild(), 'X', 6).q, 2);
  const before = cell(p.ngBuild(), 'X', 2).p; p.set.sys = 40;
  assert.ok(cell(p.ngBuild(), 'X', 2).p < before, 'a setting counts too');
});

test('adding to and taking off a net; the last radio stays', () => {
  const p = setup(), E = p.byId(6);
  const r = p.ngJoin(E, 'Spare');
  assert.equal(r.nid, 2); assert.equal(r.f, 70); assert.equal(E.radios.length, 2);
  assert.equal(p.ngJoin(E, 'Typed').f, 40, 'a net outside the plan uses its control frequency');
  assert.equal(p.ngLeave(r.id), true); assert.equal(E.radios.length, 2);
  assert.equal(p.ngLeave(5), false, 'D has one radio');
});

test('undo steps back over grid changes, and is dropped once the plan changes elsewhere', () => {
  const p = setup();
  p.ngDo(() => p.ngPower('X', 5)); p.ngDo(() => p.netMoveAll(1, 'alt'));
  assert.equal(p.byId(2).radios[0].f, 52); assert.equal(p.byId(2).radios[0].p, 5);
  assert.equal(p.byId(8).radios[0].p, 50, 'the enemy radio is left alone');
  p.ngUndo(); assert.equal(p.byId(2).radios[0].f, 50); assert.equal(p.byId(2).radios[0].p, 5);
  p.ngUndo(); assert.equal(p.byId(2).radios[0].p, 50); assert.equal(p.ngCanUndo(), false);
  p.ngDo(() => p.ngPower('X', 5)); p.byId(2).name = 'Renamed';
  assert.equal(p.ngCanUndo(), false); p.ngUndo(); assert.equal(p.byId(2).name, 'Renamed');
});

test('names are escaped in the grid', () => {
  const p = setup(); p.byId(2).name = '<img src=x>"'; p.netPlan[0].name = 'X"><b>'; p.syncNets();
  const h = p.ngTable(p.ngBuild());
  assert.ok(!h.includes('<img')); assert.ok(!h.includes('X"><b>'));
});
