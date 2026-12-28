// Buttons that fix a problem: each change is tried on a copy of the plan, offered only if it works, and can be undone.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { loadPlanner, root } from './load.mjs';
const F = [...fs.readFileSync(path.join(root, 'index.html'), 'utf8').matchAll(/<script src="js\/([\w-]+)\.js"><\/script>/g)].map(m => m[1]).filter(f => f !== 'boot');
const same = (a, b) => assert.deepEqual(JSON.parse(JSON.stringify(a)), b);
const V = (id, net, f, o = {}) => ({ id, net, band: 'vhf', f, p: 50, g: 0, s: -116, h: 8, az: 0, aim: 0, bw: 360, fb: 20, ...o });
const on = (nid, sn) => ({ nid, sn }), km = v => v * 1000;
// Flat ground. Control A and rebro R on X Main (50); C is on X SN 1 (55), which only a rebro joins to Main.
const base = () => [
  { id: 1, name: 'A', role: 'hq', x: km(10), y: km(20), radios: [V(1, 'X', 50, on(1, 'main'))] },
  { id: 2, name: 'R', role: 'rebro', x: km(13), y: km(20), up: 1, radios: [V(2, 'X', 50, on(1, 'main')), V(3, 'X', 55, on(1, 's1'))] },
  { id: 3, name: 'C', role: 'unit', x: km(16), y: km(20), up: 1, radios: [V(4, 'X', 55, on(1, 's1'))] },
];
function check(p) { p.PC.memo.clear(); p.PC.steps = [0, 1].map(i => p.pcEval(p.pbD() + i * 300e3)); p.PC.gaps = p.pcGaps(); return p.prAll(); }
function setup(st, o = {}) {
  const p = loadPlanner(F);
  p.apply({ v: 4, set: { areaKm: 50, model: 'std', pbTz: 0, ...o.set }, phases: [{ id: 1, name: 'P1', t: 0 }], ph: 1, AO: { lat: 51.22, lon: -1.85 }, netPlan: [{ id: 1, name: 'X', band: 'vhf', f: { main: 50, s1: 55 } }, { id: 2, name: 'Y', band: 'vhf', f: { main: 51, ...o.y } }], nnid: 3, st });
  p.setConsts(50); p.elev.fill(0); p.clut.fill(0); p.cellCl.fill(0); p.cellSl.fill(0); p.itmSync(); p.terrainReady = true; p.syncPos();
  p.PC.a = p.pbD(); p.PC.dt = 300e3; p.PC.sig = 'x';
  check(p);
  return p;
}
const run = G => { let v; do v = G.next(); while (!v.done); return v.value; };
const find = (p, q) => p.prAll().find(x => x.q === q);

test('a second rebro is offered for a weak point, clears it, and can be undone', () => {
  const p = setup(base()), before = p.ngSnap(), w = find(p, 3), L = run(p.pfSearch(w));
  same(L.map(f => [f.n, f.does]), [['Add R Rebro', 'Clears it.']]);
  assert.equal(p.ngSnap(), before, 'looking leaves the plan as it was');
  p.ngDo(L[0].mut);
  assert.equal(p.st.length, 4);
  same(p.st[3].radios.map(r => r.f), [50, 55]);
  assert.equal(new Set(p.st.flatMap(s => s.radios.map(r => r.id))).size, 6, 'its radios have ids of their own');
  assert.ok(Math.hypot(p.st[3].x - km(13), p.st[3].y - km(20)) >= 500, 'not beside the first');
  same(check(p), []);
  p.ngUndo();
  assert.equal(p.ngSnap(), before);
});

test('nets that clash: the one with an Alt that works is moved, all of it', () => {
  const S = base(); S.push({ id: 4, name: 'D', role: 'unit', x: km(11), y: km(21), up: 1, radios: [V(6, 'Y', 51, on(2, 'main'))] }); S[0].radios.push(V(7, 'Y', 51, on(2, 'main')));
  const p = setup(S, { y: { alt: 60 } }), c = find(p, 2), L = run(p.pfSearch(c));
  same(L.map(f => [f.n, f.does]), [['Move Y to Alt', 'Clears it.']]);
  p.ngDo(L[0].mut);
  same(p.st.flatMap(s => s.radios).filter(r => r.net === 'Y').map(r => r.f), [60, 60]);
  assert.equal(check(p).filter(x => x.q === 2).length, 0);
});

test('an Alt that causes another clash is not offered, and the reason is given', () => {
  const S = base(); S[0].radios.push(V(7, 'Y', 51, on(2, 'main')));
  const p = setup(S, { y: { alt: 49 } }), c = find(p, 2);
  same(run(p.pfSearch(c)), []);
  assert.match(p.pfNone(c), /or causes another problem/);
  const q = setup(S);
  assert.match(q.pfNone(find(q, 2)), /no Alt to move to/);
});

test('a station that is out of reach gets more power if that is enough', () => {
  const S = base().slice(0, 1); S[0].radios[0].p = 50; S.push({ id: 5, name: 'E', role: 'unit', x: km(24), y: km(20), up: 1, radios: [V(8, 'X', 50, { ...on(1, 'main'), p: .001 })] });
  const p = setup(S), g = p.prAll().find(x => x.q < 2);
  assert.ok(g);
  const L = run(p.pfSearch(g));
  same(L.map(f => [f.n, f.does]), [['Raise E to 50 W on X', 'Clears it.']]);
  p.ngDo(L[0].mut);
  same(check(p), []);
});

test('a station on another sub-net from control gets a rebro', () => {
  const S = base().filter(s => s.id !== 2), p = setup(S), g = p.prAll().find(x => x.q < 2), L = run(p.pfSearch(g));
  same(L.map(f => [f.n, f.does]), [['Add X Rebro', 'Clears it.']]);
  p.ngDo(L[0].mut);
  assert.equal(p.st[2].role, 'rebro');
  assert.equal(check(p).filter(x => x.q < 2).length, 0);
});

test('trunk frequencies: assigned from the lists, or a word on filling them in', () => {
  const T = (id, f, lk, o = {}) => ({ id, net: 'T', band: 'tb4', f, p: 1, g: 30, s: -90, h: 15, az: 0, bw: 5, fb: 30, lk, ...o });
  const S = [{ id: 1, name: 'A', role: 'hq', x: km(10), y: km(20), radios: [T(1, 4500, 2, { lo: 1, aim: 2 })] }, { id: 2, name: 'B', role: 'trunk', x: km(13), y: km(20), radios: [T(2, 4510, 1, { aim: 1 })] }];
  const p = setup(S), c = find(p, 2);
  assert.equal(c.kind, 'trk');
  same(run(p.pfSearch(c)), []);
  assert.match(p.pfNone(c), /Enter the frequencies/);
  const q = setup(S, { set: { trf: { tb4: [4500, 4600] } } }), L = run(q.pfSearch(find(q, 2)));
  same(L.map(f => f.n), ['Assign trunk frequencies']);
});

test('buttons and the undo line are escaped', () => {
  const p = setup(base()), w = find(p, 3);
  p.PF.key = w.k + '\n' + p.PC.sig; p.PF.list = [{ n: 'Add <img src=x>', does: '', say: '<b>' }];
  assert.ok(!/<img|<b>/.test(p.pfHtml(w)));
});
