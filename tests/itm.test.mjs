// Longley-Rice (ITM) point-to-point: the port against NTIA's own test data, the engine wiring and ITM's own spread.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { loadPlanner, root } from './load.mjs';

const near = (a, b, tol, msg) => assert.ok(Math.abs(a - b) <= tol, `${msg ?? ''} expected ${b} ± ${tol}, got ${a}`);
const FILES = ['core', 'engine', 'itm', 'mydata', 'geo', 'terrain', 'state'];
const csv = f => fs.readFileSync(path.join(root, 'tests', 'fixtures', f), 'utf8').trim().split('\n');
const fspl = (fMHz, dKm) => 32.45 + 20 * Math.log10(fMHz * dKm);

test('matches the NTIA reference results (p2p.csv) to 0.01 dB in all three modes', () => {
  const p = loadPlanner(FILES);
  const rows = csv('itm-p2p.csv').slice(1).map(l => l.split(',').map(Number)), pf = csv('itm-pfls.csv').map(l => l.split(',').map(Number));
  assert.equal(rows.length, pf.length);
  const modes = new Set();
  rows.forEach((r, i) => {
    const [htx, hrx, eps, sig, N0, f, pol, clim, t, l, s, md, want] = r;
    const v = p.itmP2P(new Float64Array(pf[i]), htx, hrx, f, { clim, N0, pol, eps, sig }, t, l, s, md);
    near(v.A, want, 0.01, `case ${i + 1}`);
    modes.add(v.mode);
  });
  assert.deepEqual([...modes].sort().join(), '1,2,3', 'line of sight, diffraction and troposcatter all covered');
});

test('inverse normal and terrain irregularity behave like the reference', () => {
  const p = loadPlanner(FILES);
  near(p.itmICCDF(0.5), 0, 1e-3);
  near(p.itmICCDF(0.1), 1.2816, 1e-3);
  near(p.itmICCDF(0.9), -1.2816, 1e-3);
  const flat = new Float64Array([100, 100, ...new Array(101).fill(50)]);
  assert.equal(p.itmDeltaH(flat, 0, 10000), 0, 'flat ground has no roughness');
  const rough = new Float64Array([100, 100, ...Array.from({ length: 101 }, (_, i) => 50 + 40 * Math.sin(i / 3))]);
  assert.ok(p.itmDeltaH(rough, 0, 10000) > 40, 'hilly profile has a large Δh');
});

test('the engine uses ITM when chosen, and falls back outside 20 MHz – 20 GHz', () => {
  const p = loadPlanner(FILES);
  p.elev.fill(0); p.clut.fill(0); p.MSET = 'itm';
  let last = 0;
  for (const d of [1, 5, 10, 20, 40]) {
    const o = {}, L = p.ploss(2000, 25000, 4, 2000 + d * 1000, 25000, 2, 60, 1.333, o);
    assert.equal(o.M, 'itm');
    assert.ok(o.itm && o.itm.A > 0, 'ITM result kept for the report');
    near(L, o.fs + o.Ld + o.cc, 1e-9, 'loss is free space + ITM excess + clutter');
    assert.ok(L > last, `loss grows at ${d} km`);
    last = L;
  }
  const o = {};
  p.ploss(2000, 25000, 4, 12000, 25000, 2, 10, 1.333, o);
  assert.equal(o.M, 'std', '10 MHz is below ITM, so the standard model is used');
});

test('a ridge adds loss, and horizontal polarisation sits near plane earth on flat ground', () => {
  const p = loadPlanner(FILES);
  p.elev.fill(0); p.clut.fill(0); p.MSET = 'itm';
  const flat = p.ploss(2000, 25000, 4, 22000, 25000, 2, 50, 1.333);
  for (let y = 0; y < 1000; y++) for (let x = 200; x < 210; x++) p.elev[y * 1000 + x] = 150;
  const ridge = p.ploss(2000, 25000, 4, 22000, 25000, 2, 50, 1.333);
  assert.ok(ridge > flat + 15, `ridge ${ridge} vs flat ${flat}`);
  p.elev.fill(0); p.ITMO = { ...p.ITMO, pol: 0 }; p.MSET = 'itm';
  const h = p.ploss(2000, 25000, 4, 12000, 25000, 2, 50, 1.333);
  const pe = 40 * Math.log10(10000) - 20 * Math.log10(8);
  near(h, pe, 6, 'horizontal, 10 km, 4 m and 2 m');
  assert.ok(h > fspl(50, 10));
});

test("ITM's own spread is off by default, and wider over rough ground when on", () => {
  const p = loadPlanner(FILES);
  p.clut.fill(0); p.MSET = 'itm';
  p.elev.fill(0);
  const o = {};
  p.ploss(2000, 25000, 4, 22000, 25000, 2, 50, 1.333, o);
  assert.equal(o.sg, 0, 'planner σ is used unless the setting is on');
  p.ITMO = { ...p.ITMO, v: true };
  p.ploss(2000, 25000, 4, 22000, 25000, 2, 50, 1.333, o);
  const flatSg = o.sg;
  for (let y = 0; y < 1000; y++) for (let x = 0; x < 1000; x++) p.elev[y * 1000 + x] = 100 + 60 * Math.sin(x / 7) * Math.cos(y / 9);
  p.ploss(2000, 25000, 4, 22000, 25000, 2, 50, 1.333, o);
  assert.ok(o.sg > flatSg + 3, `rough ${o.sg} vs flat ${flatSg}`);
  assert.ok(o.sg < 20);
  // Coverage rasters carry the spread for each cell
  const r = p.raster(25000, 25000, 4, 2, 50, 1.333);
  assert.ok(r.sg && r.sg.length === r.length && r.sg.every(v => v > 0));
});

test('success chance and class use the path spread when given, the planner σ otherwise', () => {
  const p = loadPlanner(FILES);
  p.set = { ...p.S0 };
  const s = p.sigL(100);
  near(p.prob(s, 100), 0.8413, 1e-3, 'one planner σ of margin');
  near(p.prob(4, 100, 2), 0.977, 1e-3, 'two path σ of margin');
  near(p.sigL(100, 3.5), 3.5, 0);
  assert.equal(p.cls(5, 100, 2), 2, 'good with a narrow spread');
  assert.ok(p.cls(5, 100, 12) < 2, 'not good with a wide spread');
  assert.equal(p.cls(5, 100), p.cls(5, 100, 0));
  assert.equal(p.sgAt({ sg: new Float32Array([0, 4]) }, 1), 4);
  assert.equal(p.sgAt(new Float32Array(2), 1), 0);
});

test('the worker source carries everything ITM needs and gives the same answer', () => {
  const p = loadPlanner(FILES);
  const src = p.ITM_FNS.map(f => f.toString()).join('\n') + '\n;globalThis.out=itmP2P';
  const ctx = { Math, Float64Array }; vm.createContext(ctx); vm.runInContext(src, ctx);
  const rows = csv('itm-p2p.csv').slice(1).map(l => l.split(',').map(Number)), pf = csv('itm-pfls.csv').map(l => l.split(',').map(Number));
  const [htx, hrx, eps, sig, N0, f, pol, clim, t, l, s, md, want] = rows[0];
  near(ctx.out(new Float64Array(pf[0]), htx, hrx, f, { clim, N0, pol, eps, sig }, t, l, s, md).A, want, 0.01);
  const names = p.ITM_FNS.map(f => f.name), body = fs.readFileSync(path.join(root, 'js', 'itm.js'), 'utf8');
  for (const m of body.matchAll(/^function (itm\w+)/gm))
    if (!['itmSync', 'itmKey', 'itmDesc', 'itmSgTxt', 'itmShow'].includes(m[1])) assert.ok(names.includes(m[1]), `${m[1]} missing from ITM_FNS`);
});

test('settings map to ITM inputs and change the cache key', () => {
  const p = loadPlanner(FILES);
  p.set = { ...p.S0 };
  p.itmSync();
  assert.deepEqual({ ...p.ITMO }, { clim: 6, N0: 301, pol: 1, eps: 15, sig: 0.005, md: 3, v: false });
  const k0 = p.itmKey();
  p.set.itmGnd = 4; p.set.itmVar = 1; p.set.itmPol = 0; p.itmSync();
  assert.equal(p.ITMO.sig, 5); assert.equal(p.ITMO.pol, 0); assert.equal(p.ITMO.v, true);
  assert.notEqual(p.itmKey(), k0);
  assert.match(p.itmDesc(), /sea water/);
  assert.equal(p.MODELS.itm.n.includes('Longley-Rice'), true);
});
