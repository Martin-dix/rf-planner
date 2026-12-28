// The Settings screen: every setting sits in one of five sections, says what it does, and is marked when it differs from its default.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { loadPlanner, root } from './load.mjs';

const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const scripts = [...html.matchAll(/<script src="js\/([\w-]+)\.js"><\/script>/g)].map(m => m[1]).filter(f => f !== 'boot');
const pane = html.slice(html.indexOf('id="p-set"'), html.indexOf('id="p-ter"'));
const fields = pane.split('<div class="sf').slice(1);

test('Settings has five sections, and only one can be open at a time', () => {
  assert.deepEqual([...pane.matchAll(/<details class="setsec" name="setsec" id="set-(\w+)">/g)].map(m => m[1]), ['plan', 'disp', 'link', 'enemy', 'adv']);
});

test('every control in Settings has an explanation and a default to go back to', () => {
  const p = loadPlanner(scripts);
  assert.equal((pane.match(/data-s="/g) || []).length, fields.filter(f => f.includes('data-s="')).length);
  for (const f of fields) {
    const k = f.match(/data-k="(\w+)"/)[1];
    assert.match(f, new RegExp(`aria-describedby="sh-${k}"[\\s\\S]*<p class="note" id="sh-${k}">[^<]{10,}</p>`), k);
    if (f.includes('data-s="')) assert.ok(f.includes(`data-s="${k}"`), k);
    assert.notEqual(p.setDef(k), undefined, `${k} has no default`);
  }
});

test('a new plan has nothing marked as changed; a changed setting is marked until it is put back', () => {
  const p = loadPlanner(scripts), keys = fields.map(f => f.match(/data-k="(\w+)"/)[1]);
  p.sandbox.document = { documentElement: { dataset: {} } };
  assert.deepEqual(keys.filter(k => p.setChanged(k)), []);
  p.set.pGood = 95; p.set.syms = 'app6'; p.set.k = '1.333'; p.set.pbDday = '2026-12-23';
  p.sandbox.document.documentElement.dataset.theme = 'light';
  assert.deepEqual(keys.filter(k => p.setChanged(k)).sort(), ['pGood', 'syms', 'theme']);
  p.set.pGood = 90;
  assert.equal(p.setChanged('pGood'), false);
});

test('each closed section sums itself up in one line', () => {
  const p = loadPlanner(scripts);
  p.sandbox.document = { documentElement: { dataset: {} } };
  assert.equal(p.setSummary('plan'), 'Untitled plan, not saved to a file yet');
  assert.equal(p.setSummary('disp'), 'Dark, automatic grid, simple symbols');
  assert.equal(p.setSummary('link'), 'Good 90%, possible 50%, 3 dB loss, rural noise');
  assert.equal(p.setSummary('enemy'), 'Hears down to −120 dBm, DF ±2°, jams above 0 dB');
  assert.equal(p.setSummary('adv'), 'Automatic model, HF skywave on, moves at 40 mph');
  p.set.model = 'itm'; p.set.hfSky = 0; p.set.pbU = 1;
  assert.equal(p.setSummary('adv'), 'Longley-Rice model, HF skywave off, moves at 40 km/h');
});
