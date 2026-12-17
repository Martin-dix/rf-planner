// Offline use: the service worker saves every file the page needs, and the install manifest is valid.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { root } from './load.mjs';

const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const sw = fs.readFileSync(path.join(root, 'sw.js'), 'utf8');
const shell = JSON.parse(sw.match(/const SHELL=(\[[\s\S]*?\]);/)[1].replace(/'/g, '"'));

test('the service worker saves every script, stylesheet and icon the page uses', () => {
  const used = [
    ...[...html.matchAll(/<script src="(js\/[\w-]+\.js)"><\/script>/g)].map(m => m[1]),
    ...[...html.matchAll(/<link [^>]*href="((?:css|icons)\/[^"]+)"/g)].map(m => m[1]),
    'help.html', 'manifest.webmanifest', 'index.html',
  ];
  for (const f of used) assert.ok(shell.includes(f), `${f} is used by the page but sw.js does not save it`);
});

test('every file the service worker saves exists', () => {
  for (const f of shell) if (f !== './') assert.ok(fs.existsSync(path.join(root, f)), `${f} is in sw.js but missing`);
});

test('the install manifest is valid and its icons exist', () => {
  const m = JSON.parse(fs.readFileSync(path.join(root, 'manifest.webmanifest'), 'utf8'));
  assert.equal(m.display, 'standalone');
  assert.ok(m.icons.some(i => i.sizes === '512x512' && i.purpose === 'maskable'));
  for (const i of m.icons) {
    assert.ok(fs.existsSync(path.join(root, i.src)), i.src);
    assert.ok(shell.includes(i.src), `${i.src} is not saved for offline use`);
  }
  assert.match(html, /<link rel="manifest" href="manifest\.webmanifest">/);
});

test('place search and OpenStreetMap queries are never stored', () => {
  const kind = new Function(sw.match(/const APP=[^;]*;/)[0].replace('const APP', 'var APP') + 'self={location:{origin:"https://rfplanner.uk"}};' + sw.match(/function kind\(u\)[\s\S]*?\nreturn null\}/)[0] + ';return kind;')();
  const k = u => kind(new URL(u));
  assert.equal(k('https://nominatim.openstreetmap.org/search?q=x'), null);
  assert.equal(k('https://overpass-api.de/api/interpreter'), null);
  assert.equal(k('https://rfplanner.uk/js/ui.js'), 'app');
  assert.equal(k('https://s3.amazonaws.com/elevation-tiles-prod/terrarium/10/1/2.png'), 'rf-terrain');
  assert.equal(k('https://b.tile.opentopomap.org/10/1/2.png'), 'rf-map');
  assert.equal(k('https://mapproxy.terrascope.be/mapproxy/wmts/esa-worldcover-map-10m-2021-v2_map/webmercator/11/1012/681.png'), 'rf-terrain');
});
