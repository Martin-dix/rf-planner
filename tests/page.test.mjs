// The page as a whole: every script it lists exists and they load together, in order, without errors.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { loadPlanner, root } from './load.mjs';

const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const scripts = [...html.matchAll(/<script src="js\/([\w-]+)\.js"><\/script>/g)].map(m => m[1]);

test('index.html lists every script in js/ exactly once', () => {
  const onDisk = fs.readdirSync(path.join(root, 'js')).filter(f => f.endsWith('.js')).map(f => f.slice(0, -3)).sort();
  assert.deepEqual([...scripts].sort(), onDisk);
  assert.equal(new Set(scripts).size, scripts.length);
});

test('all scripts load together in page order', () => {
  const p = loadPlanner(scripts);
  for (const m of ['cov', 'net', 'int', 'site', 'rebro', 'jam', 'emcon', 'netw', 'route', 'freq', 'prof'])
    assert.ok(p.MODES[m], `tool ${m} is missing`);
});

test('the page links its stylesheet and help file, and both exist', () => {
  assert.match(html, /href="css\/app\.css"/);
  assert.ok(fs.existsSync(path.join(root, 'css', 'app.css')));
  assert.ok(fs.existsSync(path.join(root, 'help.html')));
});

test('help.html is up to date with docs/user-guide.md', () => {
  // Every second-level heading in the guide must appear in the built help page.
  const guide = fs.readFileSync(path.join(root, 'docs', 'user-guide.md'), 'utf8');
  const help = fs.readFileSync(path.join(root, 'help.html'), 'utf8');
  for (const [, h] of guide.matchAll(/^## (.+)$/gm)) {
    const plain = h.replace(/[*_`]/g, '').replace(/&/g, '&amp;');
    assert.ok(help.includes(plain), `"${h}" is in the guide but not in help.html. Run python3 scripts/build-help.py`);
  }
});

// Gives the page's own code real objects to write into, so a test can read back what it drew.
function withPage(p) {
  const els = {};
  p.sandbox.document = { getElementById: id => (els[id] ??= { innerHTML: '' }) };
  return els;
}

test('Analyse groups Intercept, Jamming and Reduce power under a Threat heading', () => {
  const p = loadPlanner(scripts), els = withPage(p);
  p.renderModes();
  const html = els.modes.innerHTML, at = html.indexOf('>Threat<');
  assert.ok(at > 0, 'no Threat heading');
  const keys = h => [...h.matchAll(/data-m="(\w+)"/g)].map(m => m[1]);
  assert.deepEqual(keys(html.slice(at)), ['int', 'jam', 'emcon']);
  assert.deepEqual(keys(html).sort(), Object.keys(p.MODES).filter(k => k !== 'tlink').sort());
  assert.equal(p.MODES.emcon.n, 'Reduce power');
});

test('the Reduce power map key says what each colour means', () => {
  const p = loadPlanner(scripts), els = withPage(p);
  p.legend('emc');
  assert.match(els.legend.innerHTML, /Detectable at lower power.*No longer detectable/);
});
