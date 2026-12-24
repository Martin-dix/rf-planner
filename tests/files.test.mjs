// Plan files and backups: names are safe, backups skip duplicates, keep the newest 10 and give way when storage is full.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { loadPlanner, root } from './load.mjs';

const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const scripts = [...html.matchAll(/<script src="js\/([\w-]+)\.js"><\/script>/g)].map(m => m[1]);
const page = () => { const p = loadPlanner(scripts); p.sample(); return p; };

test('the plan name is saved with the plan, and file names keep only safe characters', () => {
  const p = page();
  const o = JSON.parse(JSON.stringify(p.plan()));
  assert.equal(o.name, 'Example plan');
  o.name = 'Ex Iron/Hawk: "Phase 2"';
  p.apply(o);
  assert.equal(p.plan().name, 'Ex Iron/Hawk: "Phase 2"');
  const n = p.planFileName(o.name, Date.UTC(2026, 11, 15, 8, 14));
  assert.match(n, /^Ex Iron Hawk Phase 2 2026-12-15 \d{4}\.json$/);
  assert.match(p.planFileName('', 0), /^RF plan /);
});

test('a saved file reads back as the same plan; other text is refused', () => {
  const p = page();
  const txt = p.planText();
  const o = p.planFrom(txt);
  assert.ok(o && o.app === 'rfplanner.uk' && o.saved);
  assert.equal(o.st.length, p.st.length);
  assert.equal(p.planFrom('{"hello":1}'), null);
  assert.equal(p.planFrom('not json'), null);
});

test('backups: one per change, newest first, at most 10, and oldest dropped when storage is full', () => {
  const p = page();
  p.backupNow('first'); p.backupNow('same again');
  assert.equal(p.bkList().length, 1, 'an unchanged plan is not backed up twice');
  for (let i = 0; i < 12; i++) { p.st[0].name = 'HQ ' + i; p.backupNow('edit ' + i); }
  const L = p.bkList();
  assert.equal(L.length, 10);
  assert.equal(L[0].why, 'edit 11'); assert.equal(L[0].p.st[0].name, 'HQ 11');
  // Storage that only takes three backups: the list is trimmed to fit instead of failing.
  const big = p.bkList();
  let room = 3;
  const ls = p.sandbox.localStorage, set0 = ls.setItem;
  ls.setItem = (k, v) => { if (k === 'rfplanner.backups' && JSON.parse(v).length > room) throw new Error('full'); set0(k, v); };
  assert.ok(p.bkStore(big));
  assert.equal(p.bkList().length, 3);
  ls.setItem = set0;
});
