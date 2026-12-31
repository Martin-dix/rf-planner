// Training: the scenario plan, how it is marked, and that it never touches your own plan. The ground here is flat, so these check the
// marking rules rather than the scenario's example answer, which depends on the real terrain.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { loadPlanner, root } from './load.mjs';

const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const scripts = [...html.matchAll(/<script src="js\/([\w-]+)\.js"><\/script>/g)].map(m => m[1]).filter(n => n !== 'boot');

function load(answer) {
  const p = loadPlanner(scripts);
  p.sandbox.performance = performance;
  p.apply(p.trAnswer(answer));
  return p;
}
const good = a => ({ alt: [22000, 29000], main: [27000, 33000], dep: a ?? 2.9 * 3600e3 });

test('doing nothing earns only the marks for masts, power and speed', () => {
  const m = load({}).trMark(false);
  assert.deepEqual([m.links, m.hidden, m.handover, m.limits, m.score, m.pass], [0, 0, 0, 4, 4, false]);
});

test('Main leaving after Alternate has set up keeps an HQ on the air; leaving at once does not', () => {
  const late = load(good()).trMark(false), early = load(good(2 * 3600e3)).trMark(false);
  assert.equal(late.gap, 0);
  assert.equal(late.handover, 20);
  assert.ok(early.gap > 15);
  assert.equal(early.handover, 0);
});

test('power and masts over the limit are marked at the limit and cost marks', () => {
  const p = load(good()), ok = p.trMark(false);
  for (const r of p.st.find(s => s.id === 1).radios) { r.p = 50; r.h = 30; }
  const m = p.trMark(false);
  assert.ok(m.lim.power && m.lim.mast);
  assert.equal(m.links, ok.links);
  assert.equal(m.hidden, ok.hidden);
  assert.equal(m.limits, ok.limits - 4);
});

test('marking ignores changes to what the scenario holds fixed, and leaves the plan alone', () => {
  const p = load(good()), ok = p.trMark(false);
  p.st.find(s => s.role === 'df').radios[0].s = -30; // a deaf enemy
  p.set.dfSig = 9;
  const before = JSON.stringify(p.plan());
  assert.equal(p.trMark(false).hidden, ok.hidden);
  assert.equal(JSON.stringify(p.plan()), before);
});

test('a hint costs 5 marks, and every mark that is lost is explained', () => {
  const p = load(good()), a = p.trMark(false), b = p.trMark(true);
  assert.equal(b.score, a.score - 5);
  assert.ok(p.trNotes(b).some(n => /hint/.test(n.t)));
  assert.ok(load({}).trNotes(load({}).trMark(false)).filter(n => n.k !== 'good').length >= 2);
});

test('an exercise is saved apart from your own plan', () => {
  const p = load({}), ls = p.sandbox.localStorage;
  ls.setItem('rfplanner.v5', 'mine');
  p.PLAN_KEY = p.TR_PLAN;
  p.save();
  assert.equal(ls.getItem('rfplanner.v5'), 'mine');
  assert.ok(ls.getItem(p.TR_PLAN));
  p.backupNow('test');
  assert.equal(ls.getItem('rfplanner.backups'), null);
});
