// Hidden stations: left off the map and out of every analysis, but kept in the plan.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { loadPlanner, root } from './load.mjs';

const F = ['core', 'engine', 'geo', 'terrain', 'state', 'trunk', 'helpers', 'tools'];
const div = () => JSON.parse(fs.readFileSync(path.join(root, 'examples', 'divisional-plan.json'), 'utf8'));

test('a hidden station has no radios in any analysis and is not friendly', () => {
  const p = loadPlanner(F);
  p.apply(div());
  const s = p.st.find(q => q.role === 'trunk');
  const before = p.ents().length;
  s.off = true;
  assert.equal(p.ents().length, before - s.radios.length);
  assert.ok(!p.ents().some(e => e.site === s));
  assert.equal(p.fr(s), false);
  assert.ok(!p.trunkLinks().some(l => l.A.site === s || l.B.site === s), 'its trunk links should be gone');
});

test('tool choices move off a hidden station', () => {
  const p = loadPlanner(F);
  p.apply(div());
  const [a, b] = p.st.filter(q => q.role === 'hq');
  p.pick.h = a.id; a.off = true;
  p.ensureS('h', b, q => q.role === 'hq');
  assert.equal(p.pick.h, b.id);
  p.pick.r = a.radios[0].id;
  p.ensureE('r', p.ents()[0]);
  assert.notEqual(p.pick.r, a.radios[0].id);
});

test('hidden is saved with the plan, and ticking it back restores everything', () => {
  const p = loadPlanner(F);
  p.apply(div());
  const s = p.st[3], n = p.ents().length;
  s.off = true;
  const saved = JSON.parse(JSON.stringify(p.plan()));
  assert.equal(saved.st.find(q => q.id === s.id).off, true);
  const p2 = loadPlanner(F);
  p2.apply(saved);
  const s2 = p2.st.find(q => q.id === s.id);
  assert.equal(s2.off, true);
  assert.equal(s2.radios.length, s.radios.length, 'radios kept while hidden');
  delete s2.off;
  assert.equal(p2.ents().length, n);
});

test('plans saved before this change load with every station shown', () => {
  const p = loadPlanner(F);
  p.apply(div());
  assert.ok(p.st.every(s => !s.off));
  assert.ok(!JSON.stringify(p.plan()).includes('"off"'), 'shown stations add nothing to the saved plan');
});
