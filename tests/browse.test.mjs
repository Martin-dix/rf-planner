// Choose area on map: world-map position maths and the square that will be loaded.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { loadPlanner, root } from './load.mjs';

const F = [...fs.readFileSync(path.join(root, 'index.html'), 'utf8').matchAll(/<script src="js\/([\w-]+)\.js"><\/script>/g)].map(m => m[1]);
const near = (a, b, tol, msg) => assert.ok(Math.abs(a - b) <= tol, `${msg ?? ''} expected ${b} ± ${tol}, got ${a}`);

test('world-map pixels and lat/long convert both ways', () => {
  const p = loadPlanner(F);
  for (const [lat, lon] of [[51.22, -1.85], [-33.86, 151.21], [64.15, -21.94], [0, 0]]) for (const z of [3, 9.4, 15]) {
    const [x, y] = p.wpx(lat, lon, z), [la, lo] = p.wll(x, y, z);
    near(la, lat, 1e-9); near(lo, lon, 1e-9);
  }
});

test('the square to load is the chosen size, centred where asked, and the current area is untouched', () => {
  const p = loadPlanner(F);
  const before = [p.AO.lat, p.AO.lon, p.AREA];
  for (const km of [50, 100, 300]) {
    const c = p.areaCorners(57.15, -2.1, km);
    near(p.gcDistLL(c[0], c[1]) / 1000, km, km * 0.01, `top edge ${km} km`);
    near(p.gcDistLL(c[1], c[2]) / 1000, km, km * 0.01, `right edge ${km} km`);
    // the average of the four corners is the centre (top and bottom edges differ in longitude, as meridians converge)
    near(c.reduce((a, q) => a + q[0], 0) / 4, 57.15, 0.01, 'centre latitude');
    near(c.reduce((a, q) => a + q[1], 0) / 4, -2.1, 0.01, 'centre longitude');
  }
  assert.deepEqual([p.AO.lat, p.AO.lon, p.AREA], before);
});

test('changing size without loading keeps stations at their real positions', () => {
  const p = loadPlanner(F);
  p.apply({ v: 4, st: [{ id: 1, name: 'A', role: 'hq', x: 20000, y: 30000, radios: [{ id: 1, net: 'N', band: 'vhf', f: 50, p: 50, g: 0, s: -116, h: 4 }] }] });
  p.setConsts(50);
  const ll = p.xy2ll(p.st[0].x, p.st[0].y);
  p.resize(100);
  assert.equal(p.AREA, 100000);
  const ll2 = p.xy2ll(p.st[0].x, p.st[0].y);
  near(ll2[0], ll[0], 1e-7); near(ll2[1], ll[1], 1e-7);
});
