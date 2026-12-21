// Military symbols: default codes per station type, and building codes from the picker's choices.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { loadPlanner, root } from './load.mjs';
const F = [...fs.readFileSync(path.join(root, 'index.html'), 'utf8').matchAll(/<script src="js\/([\w-]+)\.js"><\/script>/g)].map(m => m[1]);

test('every station type has a valid 20-digit APP-6 D default; enemy types are hostile', () => {
  const p = loadPlanner(F);
  for (const r of Object.keys(p.ROLES)) {
    const c = p.MIL_DEF[r]; assert.match(c, /^10\d{18}$/, r);
    assert.equal(c[3], p.ROLES[r].e ? '6' : '3', `${r} affiliation`);
  }
  assert.equal(p.milSidc({ role: 'hq' }), p.MIL_DEF.hq);
  assert.equal(p.milSidc({ role: 'hq', sym: { c: '10031000181211000000' } }), '10031000181211000000');
  assert.equal(p.milSidc({ role: 'hq', sym: { c: 'bad' } }), p.MIL_DEF.hq, 'a bad code falls back to the default');
});

test('changing affiliation, echelon, unit type and HQ / task force / dummy builds the right code', () => {
  const p = loadPlanner(F);
  const c = '10031002161100000000';
  const q = p.milParse(c);
  assert.equal(`${q.aff}${q.hq}${q.tf}${q.dm}${q.ech}${q.ent}`, '310016110000');
  assert.equal(p.milMake(c, { ech: '21' }), '10031002211100000000', 'division');
  assert.equal(p.milMake(c, { aff: '6' }), '10061002161100000000', 'hostile');
  assert.equal(p.milMake(c, { ent: '111000' }), '10031002161110000000', 'signal');
  assert.equal(p.milMake(c, { tf: 1 }), '10031006161100000000', 'task force HQ = 6');
  assert.equal(p.milMake(c, { hq: 0, dm: 1 }), '10031001161100000000', 'dummy = 1');
  assert.equal(p.milMake(c, { hq: 1, tf: 1, dm: 1 }).slice(7, 8), '7');
  for (const [k] of p.MIL_ENT) assert.match(k, /^\d{6}$/);
});

test('the bundled library is present with its MIT notice', () => {
  const lib = fs.readFileSync(path.join(root, 'lib/milsymbol.js'), 'utf8').slice(0, 2000);
  assert.match(lib, /Måns Beckman/); assert.match(lib, /Permission is hereby granted/);
  assert.ok(fs.existsSync(path.join(root, 'lib/milsymbol-LICENSE.txt')));
});
