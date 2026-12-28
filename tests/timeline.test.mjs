// The timeline and Problems: gaps from pbcomms.js gathered into one problem per station and net, worst first, and kept up to date.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { loadPlanner, root } from './load.mjs';
const F = [...fs.readFileSync(path.join(root, 'index.html'), 'utf8').matchAll(/<script src="js\/([\w-]+)\.js"><\/script>/g)].map(m => m[1]).filter(f => f !== 'boot');
// Arrays made in the sandbox have another realm's prototype, so compare plain copies.
const same = (a, b) => assert.deepEqual(JSON.parse(JSON.stringify(a)), b);
const M = 60e3, st = (id, name) => ({ id, name, role: 'unit', x: 1000 * id, y: 1000, radios: [{ id, net: 'X', band: 'vhf', f: 50, p: 10, g: 0, s: -110, h: 4, az: 0, bw: 360, fb: 20 }] });
// Results as pcEval would give them: q by step for each station on net X (2 good, 1 weak, 0 lost).
function setup(Q) {
  const p = loadPlanner(F);
  p.apply({ v: 4, set: { pbTz: 0 }, phases: [{ id: 1, name: 'P1', t: 0 }], ph: 1, st: [st(1, 'HQ'), st(2, 'A'), st(3, 'B'), st(4, 'C')] });
  const n = Object.values(Q)[0].length;
  Object.assign(p.PC, { a: p.pbD(), dt: 5 * M, steps: Array.from({ length: n }, (_, i) => ({ t: p.pbD() + i * 5 * M, trunk: [], state: {}, nets: { X: { ctl: 1, rows: Object.entries(Q).map(([id, q]) => ({ id: +id, q: q[i], via: [] })) } } })) });
  p.PC.gaps = p.pcGaps();
  return p;
}

test('one problem per station and net: lost before weak, then the longest at its worst', () => {
  const p = setup({ 2: [2, 1, 1, 1, 1, 1, 1, 2], 3: [2, 0, 2, 2, 0, 2, 2, 2], 4: [2, 1, 1, 0, 0, 0, 1, 2] });
  const P = p.tlProblems();
  same(P.map(x => p.tlTitle(x)), ['C loses X', 'B loses X', 'A is weak on X']);
  same(P.map(x => x.dur / M), [15, 10, 30]);
  same(p.tlCount(P), [2, 1]);
});

test('the time given is when it is lost, not the weak spells either side', () => {
  const p = setup({ 2: [2, 1, 1, 0, 0, 0, 1, 2] }), [x] = p.tlProblems();
  assert.equal(p.tlWhen(x), 'D 0015Z to 0030Z (15 min)');
  same(x.G[0].R.map(r => r.q), [1, 0, 1]);
});

test('a gap that comes and goes is one problem that says how often', () => {
  const p = setup({ 2: [2, 0, 2, 0, 0, 2, 0, 2] }), P = p.tlProblems();
  assert.equal(P.length, 1);
  assert.equal(p.tlWhen(P[0]), 'D 0015Z to 0025Z (10 min), and 2 other times');
});

test('a gap that never clears is for the whole plan; one lost only at the start is not', () => {
  const p = setup({ 2: [0, 0, 0, 0], 3: [0, 0, 1, 1] }), [a, b] = p.tlProblems();
  assert.equal(p.tlTitle(a) + ', ' + p.tlWhen(a), 'A has no X, The whole plan');
  assert.equal(p.tlTitle(b), 'B loses X');
  assert.equal(b.all, false);
});

test('no gaps, no problems; and a deleted station takes its problems with it', () => {
  assert.equal(setup({ 2: [2, 2, 2] }).tlProblems().length, 0);
  const p = setup({ 2: [0, 0, 0] });
  p.st = p.st.filter(s => s.id !== 2);
  assert.equal(p.tlProblems().length, 0);
});

test('on the timeline, overlapping stretches join up and weak ones stop where lost ones start', () => {
  const p = setup({ 2: [1, 1, 1, 1, 1, 2], 3: [2, 2, 0, 0, 2, 2], 4: [2, 2, 2, 0, 0, 2] }), P = p.tlProblems(), D = p.pbD(), m = r => [(r.t0 - D) / M, (r.t1 - D) / M];
  const lost = p.tlOf(P, 0), weak = p.tlLess(p.tlOf(P, 1), lost);
  same(lost.map(m), [[10, 25]]);
  assert.equal(lost[0].P.length, 2);
  same(weak.map(m), [[0, 10]]);
});

test('names are escaped in the list and on the timeline', () => {
  const p = setup({ 2: [0, 0, 2] });
  p.terrainReady = true; p.PC.sig = 'x'; p.byId(2).name = '<img src=x>';
  const P = p.tlProblems();
  assert.ok(!/<img/.test(p.prHtml(P)) && /&lt;img/.test(p.prHtml(P)));
  assert.ok(!/<img/.test(p.tlNets(P, () => '0%')) && !/<img/.test(p.tlMoves(P, () => '0%')));
});

test('changing phase does not make the plan look changed, but moving a station or changing a radio does', () => {
  const p = setup({ 2: [2, 2] });
  p.phases.push({ id: 2, name: 'P2', t: 3600e3 });
  for (const s of p.st) s.pos[2] = [s.x + 500, s.y];
  const a = p.pcSigNow();
  p.setPhase(2);
  assert.equal(p.pcSigNow(), a);
  p.byId(2).x += 100;
  const b = p.pcSigNow();
  assert.notEqual(b, a);
  p.byId(3).radios[0].p = 25;
  assert.notEqual(p.pcSigNow(), b);
});

test('a changed radio is worked out afresh, without throwing away the other links', () => {
  const p = setup({ 2: [2, 2] });
  p.setConsts(50); p.elev.fill(0); p.clut.fill(0); p.itmSync(); p.PC.cache.clear();
  const t = p.pbD(), q = id => p.pcEval(t).nets.X.rows.find(r => r.id === id).p, a2 = q(2), a3 = q(3), n = p.PC.cache.size;
  assert.ok(a2 > .9 && n > 0);
  p.byId(3).radios[0].s = 60; // deaf
  assert.ok(q(3) < a3);
  assert.equal(q(2), a2);
  assert.ok(p.PC.cache.size > n && p.PC.cache.size < 2 * n, 'only links to the changed radio are added');
});
