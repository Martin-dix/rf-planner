// Training: the scenario plans, how they are marked, and that they never touch your own plan. The ground here is flat, so these check
// the marking rules and that every scenario is well formed, not the example answers, which depend on the real terrain.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { loadPlanner, root } from './load.mjs';

const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const scripts = [...html.matchAll(/<script src="js\/([\w-]+)\.js"><\/script>/g)].map(m => m[1]).filter(n => n !== 'boot');
const fresh = () => { const p = loadPlanner(scripts); p.sandbox.performance = performance; return p; };
const ids = fresh().TR_LIST.map(s => s.id);

// a plan in scenario id with an answer filled in, and its marks
function load(id, answer) {
  const p = fresh(), S = p.trBy(id);
  p.apply(p.trAnswer(S, answer || {}));
  return { p, S, mark: hint => p.trMark(hint, S) };
}
const part = (m, name) => m.parts.find(x => x[0] === name)[1];
const good = dep => ({ asset: { 100: [22000, 29000] }, move: { 1: [27000, 33000] }, dep: { 1: { 3: dep ?? 2.9 * 3600e3 } } });

test('there are six battlegroup, four brigade and four division scenarios', () => {
  const n = l => fresh().TR_LIST.filter(s => s.level === l).length;
  assert.deepEqual([n('bg'), n('bde'), n('div')], [6, 4, 4]);
});

for (const id of ids) test(`${id}: well formed, and earns only the limit marks if left alone`, () => {
  const { p, S, mark } = load(id);
  assert.equal(S.marks.reduce((a, x) => a + x.max, 0), 90, 'the marks and the 10 for limits make 100');
  const all = p.st.map(s => s.id), radios = p.st.flatMap(s => s.radios.map(r => r.id));
  assert.equal(new Set(all).size, all.length);
  assert.equal(new Set(radios).size, radios.length);
  const before = JSON.stringify(p.plan()), m = mark(false);
  assert.equal(JSON.stringify(p.plan()), before, 'marking leaves the plan alone');
  assert.deepEqual([...m.parts.slice(0, -1).map(x => x[2])], [...S.marks.map(x => x.max)]);
  assert.ok(m.score <= 10, `left alone scored ${m.score}`);
  assert.ok(m.notes.some(n => n.k !== 'good'));
  // the example answer marks without trouble, and only names stations and nets the scenario has
  const eg = load(id, S.example);
  assert.ok(eg.mark(false).score >= m.score);
});

test('main hq step-up: a handover with no gap needs Main to leave after Alternate is ready', () => {
  const run = dep => part(load('stepup', good(dep)).mark(false), 'One of the two always on the air');
  assert.equal(run(2.9 * 3600e3), 20);
  assert.equal(run(2 * 3600e3), 0);
});

test('a mast or power over the limit is marked at the limit and costs limit marks', () => {
  const ok = load('stepup', good()).mark(false);
  const { p, mark } = load('stepup', good());
  p.st.find(s => s.id === 1).radios[0].p = 50;
  const m = mark(false);
  assert.equal(part(m, 'Limits'), part(ok, 'Limits') - 4);
});

test('marking ignores changes to what the scenario holds fixed', () => {
  const { p, mark } = load('stepup', good()), ok = mark(false);
  p.st.find(s => s.role === 'df').radios[0].s = -30; // a deaf enemy
  p.st.find(s => s.id === 3).pos[3] = [26000, 35000]; // an HQ dragged next to Main
  p.set.dfSig = 9;
  assert.deepEqual(mark(false).parts, ok.parts);
});

test('a lost station stops counting from the phase it is lost, even if it is hidden on screen then', () => {
  const eg = fresh().trBy('loserebro').example, a = load('loserebro', eg), before = a.mark(false);
  const b = load('loserebro', eg);
  b.p.st.find(s => s.id === 5).off = true;
  assert.equal(JSON.stringify(b.mark(false).parts), JSON.stringify(before.parts));
});

test('a hint costs 5 marks, and is noted', () => {
  const { mark } = load('stepup', good()), a = mark(false), b = mark(true);
  assert.equal(b.score, a.score - 5);
  assert.ok(b.notes.some(n => /hint/.test(n.t)));
});

test('an exercise is saved apart from your own plan', () => {
  const { p } = load('stepup'), ls = p.sandbox.localStorage;
  ls.setItem('rfplanner.v5', 'mine');
  p.PLAN_KEY = p.TR_PLAN;
  p.save();
  assert.equal(ls.getItem('rfplanner.v5'), 'mine');
  assert.ok(ls.getItem(p.TR_PLAN));
  p.backupNow('test');
  assert.equal(ls.getItem('rfplanner.backups'), null);
});
