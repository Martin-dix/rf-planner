// Map tools: distances, bearings, ring lists and coordinate formats.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { loadPlanner, root } from './load.mjs';

const F = [...fs.readFileSync(path.join(root, 'index.html'), 'utf8').matchAll(/<script src="js\/([\w-]+)\.js"><\/script>/g)].map(m => m[1]);
const near = (a, b, tol, msg) => assert.ok(Math.abs(a - b) <= tol, `${msg ?? ''} expected ${b} ± ${tol}, got ${a}`);

test('great-circle distance: 10 km due north, and a long diagonal against the haversine formula', () => {
  const p = loadPlanner(F); p.setConsts(300);
  near(p.gcDist(150000, 150000, 150000, 140000), 10000, 15, '10 km north');
  const [la1, lo1] = p.xy2ll(20000, 280000), [la2, lo2] = p.xy2ll(270000, 30000), r = Math.PI / 180;
  const h = Math.sin((la2 - la1) * r / 2) ** 2 + Math.cos(la1 * r) * Math.cos(la2 * r) * Math.sin((lo2 - lo1) * r / 2) ** 2;
  near(p.gcDist(20000, 280000, 270000, 30000), 2 * 6371008.8 * Math.asin(Math.sqrt(h)), 0.01, 'diagonal');
});

test('distance text switches from metres to kilometres', () => {
  const p = loadPlanner(F);
  assert.equal(p.kmTxt(850), '850 m');
  assert.equal(p.kmTxt(6021), '6.02 km');
  assert.equal(p.kmTxt(41234), '41.2 km');
});

test('ring distances: parsed, sorted, de-duplicated and limited', () => {
  const p = loadPlanner(F);
  assert.equal(JSON.stringify(p.ringList('20, 5;10 5 x -3 0')), '[5,10,20]');
  assert.equal(p.ringList('1 2 3 4 5 6 7 8 9 10').length, 8);
  assert.equal(p.ringList('').length, 0);
});

test('degrees, minutes and seconds round up into the next minute', () => {
  const p = loadPlanner(F);
  assert.equal(p.dms(-1.85, 'E', 'W'), '1°51′00.0″W');
  assert.equal(p.dms(51.22, 'N', 'S'), '51°13′12.0″N');
  assert.equal(p.dms(0.5, 'N', 'S'), '0°30′00.0″N');
});

test('converter: OS grid only in Great Britain, easting/northing agree with the reference', () => {
  const p = loadPlanner(F);
  const gb = Object.fromEntries(p.convRows(51.22, -1.85));
  assert.equal(gb['OS grid'], 'SU 10572 46766');
  assert.equal(gb['OS easting, northing'], '410572 E, 146766 N');
  assert.equal(gb['MGRS'], p.mgrs(51.22, -1.85));
  const abroad = Object.fromEntries(p.convRows(48.85, 2.35));
  assert.equal(abroad['OS grid'], undefined);
  assert.ok(abroad['MGRS'].startsWith('31U'));
});

test('station range rings are saved with the plan, and absent when off', () => {
  const p = loadPlanner(F);
  p.apply({ v: 4, st: [{ id: 1, name: 'A', role: 'hq', x: 1000, y: 1000, rings: [10, 5, 5, 'x'], radios: [{ id: 1, net: 'N', band: 'vhf', f: 50, p: 50, g: 0, s: -116, h: 4 }] },
    { id: 2, name: 'B', role: 'unit', x: 2000, y: 2000, radios: [{ id: 2, net: 'N', band: 'vhf', f: 50, p: 50, g: 0, s: -116, h: 4 }] }] });
  const saved = JSON.parse(JSON.stringify(p.plan()));
  assert.equal(JSON.stringify(saved.st[0].rings), '[5,10]');
  assert.equal(saved.st[1].rings, undefined);
});
