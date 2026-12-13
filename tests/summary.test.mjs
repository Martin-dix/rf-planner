// Plan summary options: defaults, and choices saved with the plan.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { loadPlanner, root } from './load.mjs';

const F = [...fs.readFileSync(path.join(root, 'index.html'), 'utf8').matchAll(/<script src="js\/([\w-]+)\.js"><\/script>/g)].map(m => m[1]);

test('every section is ticked by default, enemy included, this phase only', () => {
  const p = loadPlanner(F);
  const o = p.sumOpts();
  assert.equal(o.ph, 'cur');
  assert.equal(o.enemy, true);
  for (const [k] of p.SUM_SECS) assert.equal(o.sec[k], true, k);
});

test('section choices are kept with the plan and new sections default to ticked', () => {
  const p = loadPlanner(F);
  p.set.sum = { title: 'Ex PLAIN', mark: 'OFFICIAL', enemy: false, ph: 'all', sec: { netmaps: false, alt: false } };
  const saved = JSON.parse(JSON.stringify(p.plan()));
  const p2 = loadPlanner(F);
  p2.apply(saved);
  const o = p2.sumOpts();
  assert.equal(o.title, 'Ex PLAIN'); assert.equal(o.mark, 'OFFICIAL'); assert.equal(o.enemy, false); assert.equal(o.ph, 'all');
  assert.equal(o.sec.netmaps, false); assert.equal(o.sec.alt, false);
  assert.equal(o.sec.trunk, true, 'sections not mentioned stay ticked');
});

test('phase-dependent and enemy-only sections are real section keys', () => {
  const p = loadPlanner(F);
  const keys = new Set(p.SUM_SECS.map(([k]) => k));
  for (const k of [...p.SUM_PHASED, ...p.SUM_ENEMY]) assert.ok(keys.has(k), k);
});
