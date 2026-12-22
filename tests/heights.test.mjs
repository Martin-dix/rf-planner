// Object heights: the surface minus the ground, kept between 0 and 300 m, and read back at a point.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { loadPlanner, root } from './load.mjs';
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const F = [...html.matchAll(/<script src="js\/([\w-]+)\.js"><\/script>/g)].map(m => m[1]).filter(f => f !== 'boot');

test('object height is the surface above the ground, never below 0 or above 300 m', () => {
  const p = loadPlanner(F);
  const out = p.ohCombine(Float64Array.from([12, 10, 5, NaN, 900]), Float64Array.from([10, 10, 9, 3, 100]));
  assert.equal(out[0], 2);
  assert.equal(out[1], 0);
  assert.equal(out[2], 0);
  assert.ok(Number.isNaN(out[3]));
  assert.equal(out[4], 300);
});

test('a point reads the object height of its grid cell, or null where there is none', () => {
  const p = loadPlanner(F);
  assert.equal(p.ohAt(10, 10), null);
  p.ohH = new Float32Array(p.T * p.T).fill(NaN);
  p.ohH[2 * p.T + 3] = 14; // row 2 (y), column 3 (x)
  assert.equal(p.ohAt(3 * p.CS + 1, 2 * p.CS + 1), 14);
  assert.equal(p.ohAt(0, 0), null);
});

test('EM IPB uses a measured height where there is one, and the fixed guess elsewhere', () => {
  const p = loadPlanner(F);
  p.ohH = new Float32Array(p.T * p.T).fill(NaN);
  p.ohH[0] = 22;
  p.ohH[1] = 1; // under 2 m counts as no obstruction
  assert.equal(p.ipbOb(1, 1), 22);
  assert.equal(p.ipbOb(p.CS + 1, 1), 0);
  p.ohH = null;
  assert.equal(p.ipbOb(1, 1), p.IPB_CH[p.ct(1, 1)]);
});

test('a building or tree on the path adds loss when measured heights are on, and nothing when off', () => {
  const p = loadPlanner(F);
  p.elev.fill(0); // flat ground
  p.clut.fill(0);
  p.MSET = 'std';
  const ax = 100, ay = 100, bx = 100 + 4000, by = 100; // a 4 km path
  const base = p.ploss(ax, ay, 10, bx, by, 10, 150, 4 / 3, null);
  // a 30 m object halfway along, in the cells the path crosses
  const oh = new Float32Array(p.T * p.T).fill(NaN);
  const mid = Math.floor((ax + bx) / 2 / p.CS), row = Math.floor(ay / p.CS);
  for (let c = mid - 3; c <= mid + 3; c++) oh[row * p.T + c] = 30;
  p.OBJ = oh;
  const withObj = p.ploss(ax, ay, 10, bx, by, 10, 150, 4 / 3, null);
  assert.ok(withObj > base + 3, `expected extra loss, got ${withObj} vs ${base}`);
  // off again: back to the same number as before
  p.OBJ = null;
  assert.equal(p.ploss(ax, ay, 10, bx, by, 10, 150, 4 / 3, null), base);
});

test('a height file named as a surface model starts as Surface, other height files as Elevation', () => {
  const p = loadPlanner(F);
  assert.equal(p.impKindFor('dem', 'Area_DSM_1m.tif'), 'surf');
  assert.equal(p.impKindFor('dem', 'lidar-surface.tif'), 'surf');
  assert.equal(p.impKindFor('dem', 'Area_DTM_1m.tif'), 'dem');
  assert.equal(p.impKindFor('clut', 'dsm_clutter.tif'), 'clut');
});
