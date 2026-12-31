// Training result files: what a trainee sends in, read back safely and marked again.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { loadPlanner, root } from './load.mjs';

const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const scripts = [...html.matchAll(/<script src="js\/([\w-]+)\.js"><\/script>/g)].map(m => m[1]).filter(n => n !== 'boot');
const fresh = () => { const p = loadPlanner(scripts); p.sandbox.performance = performance; return p; };
const file = (p, over = {}) => ({ rfResult: 1, scenario: { id: 'loudhq', name: 'Loud HQ' }, who: 'A trainee', saved: '2026-01-01T10:00:00', minutes: 12, score: 55, pass: false, parts: [['BG HQ not fixed by DF', 0, 45], ['Limits', 10, 10]], plan: p.trStart(p.trBy('loudhq')), ...over });

test('a result file is rebuilt, so it cannot put markup on the page', () => {
  const p = fresh(), r = p.rsClean(file(p, { who: '<img src=x onerror=alert(1)>', score: 5000, extra: 1 }));
  assert.doesNotMatch(r.who, /[<>"]/);
  assert.equal(r.score, 100);
  assert.equal(r.extra, undefined);
  assert.throws(() => p.rsClean({ v: 4, st: [] }), /isn.t a result file/);
  assert.throws(() => p.rsClean(file(p, { plan: null })), /no answer/);
});

test('the same result is kept once, and the group is summed up', () => {
  const p = fresh(), r = p.rsClean(file(p));
  assert.equal(p.rsAdd([r, r]), 1);
  assert.equal(p.rsAdd([p.rsClean(file(p, { who: 'Another', score: 100, parts: [['BG HQ not fixed by DF', 45, 45], ['Limits', 10, 10]] }))]), 1);
  const L = p.rsAll();
  assert.equal(L.length, 2);
  assert.match(p.rsSummary(L), /2 answers · average 78 · 1 passed · hardest: BG HQ not fixed by DF \(50%\)/);
});

test('the answer in a result file is marked by the reviewer’s own planner', () => {
  const p = fresh(), r = p.rsClean(file(p, { score: 100, pass: true }));
  p.apply({ ...r.plan, set: p.trSet(p.trBy('loudhq')) });
  assert.ok(p.trMark(false, p.trBy('loudhq')).score < 100);
});
