// Weak points and frequency clashes in Problems: a relay others depend on, and radios or nets that would interfere.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { loadPlanner, root } from './load.mjs';
const F = [...fs.readFileSync(path.join(root, 'index.html'), 'utf8').matchAll(/<script src="js\/([\w-]+)\.js"><\/script>/g)].map(m => m[1]).filter(f => f !== 'boot');
const same = (a, b) => assert.deepEqual(JSON.parse(JSON.stringify(a)), b);
const V = (id, net, f, o = {}) => ({ id, net, band: 'vhf', f, p: 50, g: 0, s: -116, h: 8, az: 0, aim: 0, bw: 360, fb: 20, ...o });
const sub = sn => ({ nid: 1, sn }), km = v => v * 1000;
// Flat ground. Control A and rebro R on X Main (50); members C and D on X SN 1 (55), which only a rebro joins to Main.
const base = () => [
  { id: 1, name: 'A', role: 'hq', x: km(10), y: km(20), radios: [V(1, 'X', 50, sub('main'))] },
  { id: 2, name: 'R', role: 'rebro', x: km(13), y: km(20), up: 1, radios: [V(2, 'X', 50, sub('main')), V(3, 'X', 55, sub('s1'))] },
  { id: 3, name: 'C', role: 'unit', x: km(16), y: km(20), up: 1, radios: [V(4, 'X', 55, sub('s1'))] },
  { id: 4, name: 'D', role: 'unit', x: km(16), y: km(22), up: 1, radios: [V(5, 'X', 55, sub('s1'))] },
];
function setup(st, set = {}) {
  const p = loadPlanner(F);
  p.apply({ v: 4, set: { areaKm: 50, model: 'std', pbTz: 0, ...set }, phases: [{ id: 1, name: 'P1', t: 0 }], ph: 1, AO: { lat: 51.22, lon: -1.85 }, netPlan: [{ id: 1, name: 'X', band: 'vhf', f: { main: 50, s1: 55 } }], nnid: 2, st });
  p.setConsts(50); p.elev.fill(0); p.clut.fill(0); p.itmSync(); p.terrainReady = true;
  p.PC.a = p.pbD(); p.PC.dt = 300e3; p.PC.sig = 'x';
  p.PC.steps = [0, 1].map(i => p.pcEval(p.pbD() + i * 300e3));
  p.PC.gaps = p.pcGaps();
  return p;
}
const T = L => L.map(x => x.title);

test('a rebro that members have no way round is one weak point', () => {
  const p = setup(base()), before = p.pcSigNow(), W = p.pkWeakList();
  same(T(W), ['2 stations depend on R for X']);
  assert.equal(W[0].why, 'If R goes down, C and D lose X');
  assert.equal(p.tlWhen(W[0]), 'The whole plan');
  p.PC.memo.clear(); p.pcEval(p.pbD());
  assert.equal(p.pcSigNow(), before, 'checking leaves the plan as it was');
  assert.equal(p.tlProblems().length, 0, 'it is not a gap');
});

test('a second rebro clears it', () => {
  const p = setup([...base(), { id: 5, name: 'R2', role: 'rebro', x: km(13), y: km(21), up: 1, radios: [V(6, 'X', 50, sub('main')), V(7, 'X', 55, sub('s1'))] }]);
  same(T(p.pkWeakList()), []);
});

test('a satcom bridge that others depend on is a weak point', () => {
  const S = base().slice(0, 1); S[0].sc = { nets: [1], to: [5] };
  S.push({ id: 5, name: 'S', role: 'unit', x: km(48), y: km(48), up: 1, radios: [V(6, 'X', 50, { ...sub('main'), p: 1, h: 2 })], sc: { nets: [6], to: [1] } }, { id: 6, name: 'E', role: 'unit', x: km(48), y: km(47.5), up: 1, radios: [V(7, 'X', 50, { ...sub('main'), p: 1, h: 2 })] });
  same(T(setup(S).pkWeakList()), ['E depends on S for X']);
});

test('nets too close at a station are one clash, however many stations have both', () => {
  const S = base(); S[2].radios.push(V(8, 'Y', 56)); S[3].radios.push(V(9, 'Y', 56));
  const L = setup(S).pkClashList();
  same(T(L), ['X · SN 1 and Y are too close at 2 stations']);
  assert.match(L[0].why, /55 and 56 MHz are 1\.8% apart, and radios at one station need 5%\. At C and D/);
  assert.equal(L[0].t, null, 'it does not depend on the time');
  same(T(setup(S, { coSep: 1 }).pkClashList()), []);
});

test('harmonics and intermod are clashes; a spare radio on the same net is not', () => {
  const S = base().slice(0, 1); S[0].radios = [V(1, 'P', 35), V(2, 'Q', 70), V(3, 'Q', 70)];
  same(T(setup(S).pkClashList()), ['P interferes with Q at A']);
  S[0].radios = [V(1, 'P', 40), V(2, 'Q', 50), V(3, 'Z', 60)];
  same(T(setup(S).pkClashList()), ['P and Q together interfere with Z at A', 'Q and Z together interfere with P at A']);
});

test('two nets on one frequency clash only where they can hear each other', () => {
  const far = y => { const S = base().slice(0, 1); S.push({ id: 7, name: 'O', role: 'unit', x: km(12), y: km(y), radios: [V(8, 'Y', 50, { p: 5 })] }); S[0].radios[0].p = 5; return setup(S).pkClashList(); };
  const [c] = far(21);
  assert.equal(c.title, 'X and Y are both on 50 MHz');
  assert.match(c.why, /can be heard by .*, on the other net/);
  assert.equal(c.r, 0);
  same(far(300), []);
});

test('a rebro on one frequency can not retransmit', () => {
  const S = base(); S[1].radios[1] = V(3, 'X', 50, sub('main'));
  assert.ok(T(setup(S).pkClashList()).includes("R can't retransmit on 50 MHz"));
});

test('the list has gaps first, then clashes, then weak points, with names escaped', () => {
  const S = base(); S[1].name = '<img src=x>'; S[2].radios.push(V(8, 'Y', 56)); S.push({ id: 9, name: 'Far', role: 'unit', x: km(12), y: km(300), up: 1, radios: [V(10, 'X', 50, sub('main'))] });
  const p = setup(S), P = p.prAll(), h = p.prHtml(P);
  same(P.map(x => x.q), [0, 2, 3]);
  assert.ok(!/<img/.test(h) && /&lt;img/.test(h));
  assert.ok(h.indexOf('>Lost</h3>') < h.indexOf('>Frequency clashes</h3>') && h.indexOf('>Frequency clashes</h3>') < h.indexOf('>Weak points</h3>'));
  same(p.tlCount(p.tlProblems()), [1, 0]);
  p.PC.gaps = [];
  assert.equal(p.prHead(p.prAll()), 'No gaps in comms, but 2 things to check');
});

test('a station taken out of the plan takes its clashes and weak points with it', () => {
  const p = setup(base());
  p.st = p.st.filter(s => s.id !== 2);
  assert.equal(p.pkWeakList().length, 0);
});
