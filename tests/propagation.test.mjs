// Propagation maths: free space, diffraction, clutter, empirical models and probability.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { loadPlanner, root } from './load.mjs';

const near = (a, b, tol, msg) => assert.ok(Math.abs(a - b) <= tol, `${msg ?? ''} expected ${b} ± ${tol}, got ${a}`);
const fspl = (fMHz, dKm) => 32.45 + 20 * Math.log10(fMHz * dKm);

function flat() {
  const p = loadPlanner();
  p.elev.fill(0); p.clut.fill(0);
  return p;
}

test('knife-edge loss J(v) matches ITU-R P.526', () => {
  const p = loadPlanner();
  near(p.J(0), 6.03, 0.05, 'J(0)');
  assert.equal(p.J(-1), 0, 'no loss well below the line of sight');
  near(p.J(1), 13.96, 0.1, 'J(1)');
  near(p.J(2.4), 20.6, 0.5, 'J(2.4) (approx. 6.9+20log(2v))');
});

test('line-of-sight model gives free-space loss when the Fresnel zone is clear', () => {
  const p = flat(); p.MSET = 'los';
  // 200 m masts keep the first Fresnel zone well clear of flat ground on these paths
  for (const [f, d] of [[50, 5], [300, 10], [2400, 3]]) {
    const L = p.ploss(5000, 25000, 200, 5000 + d * 1000, 25000, 200, f, 1.333);
    near(L, fspl(f, d), 0.01, `${f} MHz over ${d} km`);
  }
});

test('standard model is never below free space and grows with distance', () => {
  const p = flat(); p.MSET = 'std';
  let last = 0;
  for (const d of [1, 2, 5, 10, 20, 40]) {
    const L = p.ploss(2000, 25000, 4, 2000 + d * 1000, 25000, 2, 50, 1.333);
    assert.ok(L >= fspl(50, d) - 1e-9, `below free space at ${d} km`);
    assert.ok(L > last, `loss did not grow at ${d} km`);
    last = L;
  }
});

test('a ridge between the ends adds the expected diffraction loss', () => {
  const p = flat(); p.MSET = 'std';
  const open = p.ploss(5000, 25000, 4, 25000, 25000, 2, 50, 1.333);
  // 150 m ridge running north–south across the middle of a 20 km path at 50 MHz.
  // Hand calculation: h = 150 m + 5.9 m earth bulge, v = h·√(2d/(λ·d1·d2)) ≈ 1.27
  for (let r = 0; r < p.T; r++) for (let c = 295; c < 305; c++) p.elev[r * p.T + c] = 150;
  const o = {};
  const ridge = p.ploss(5000, 25000, 4, 25000, 25000, 2, 50, 1.333, o);
  near(o.v, 1.27, 0.05, 'Fresnel–Kirchhoff v');
  near(o.Ld, p.J(1.27), 0.5, 'diffraction loss');
  assert.ok(ridge > open + 8, 'ridge should add about 9 dB');
});

test('clutter at the ends adds the documented losses', () => {
  const p = flat(); p.MSET = 'los';
  const base = p.ploss(5000, 25000, 4, 15000, 25000, 4, 100, 1.333);
  const at = (x, y) => (y / p.CS | 0) * p.T + (x / p.CS | 0);
  p.clut[at(15000, 25000)] = 2; // built-up at the receive end
  near(p.ploss(5000, 25000, 4, 15000, 25000, 4, 100, 1.333) - base, 8, 1e-9, 'built-up VHF');
  p.clut[at(15000, 25000)] = 1; // woods, below 230 MHz
  near(p.ploss(5000, 25000, 4, 15000, 25000, 4, 100, 1.333) - base, 6, 1e-9, 'woods VHF');
  p.clut[at(15000, 25000)] = 0;
  const uhf = p.ploss(5000, 25000, 4, 15000, 25000, 4, 400, 1.333);
  p.clut[at(15000, 25000)] = 4; // shrub
  near(p.ploss(5000, 25000, 4, 15000, 25000, 4, 400, 1.333) - uhf, 4, 1e-9, 'shrub UHF');
});

test('Okumura-Hata matches the textbook urban value', () => {
  const p = loadPlanner();
  // 900 MHz, 30 m base, 1.5 m mobile, 1 km, urban: 126.4 dB
  near(p.hata(900, 1, 30, 1.5, 2), 126.4, 0.1, 'urban');
  assert.ok(p.hata(900, 1, 30, 1.5, 1) < p.hata(900, 1, 30, 1.5, 2), 'suburban below urban');
  assert.ok(p.hata(900, 1, 30, 1.5, 0) < p.hata(900, 1, 30, 1.5, 1), 'open below suburban');
});

test('Hata and Egli are never below free space', () => {
  const p = flat();
  for (const M of ['hata', 'egli']) {
    p.MSET = M;
    for (const d of [0.5, 2, 10, 30]) {
      const L = p.ploss(5000, 25000, 30, 5000 + d * 1000, 25000, 2, 150, 1.333);
      assert.ok(L >= fspl(150, d) - 1e-9, `${M} below free space at ${d} km`);
    }
  }
});

test('auto model uses LOS at 1 GHz and above and the standard model below', () => {
  const p = flat();
  const run = (m, f) => { p.MSET = m; const o = {}; p.ploss(2000, 25000, 4, 30000, 25000, 2, f, 1.333, o); return o.M; };
  assert.equal(run('auto', 999), 'std');
  assert.equal(run('auto', 1000), 'los');
});

test('location variability follows ITU-R P.1406', () => {
  const p = loadPlanner();
  near(p.sigL(100), 5.25, 1e-9, 'σ at 100 MHz');
  near(p.sigL(1000), 6.68, 1e-9, 'σ at 1 GHz');
  near(p.sigL(30), 5.25, 1e-9, 'clamped below 100 MHz');
  near(p.sigL(10000), p.sigL(3000), 1e-9, 'clamped above 3 GHz');
});

test('probability, thresholds and good/possible classes agree', () => {
  const p = loadPlanner();
  near(p.Phi(0), 0.5, 1e-6);
  near(p.Phi(1.2816), 0.9, 1e-4);
  near(p.zq(0.9), 1.2816, 1e-3);
  const g = p.needG(100), m = p.needP(100);
  near(g, 1.2816 * 5.25, 0.01, 'margin for 90%');
  near(m, 0, 1e-6, 'margin for 50%');
  assert.equal(p.cls(g + 0.01, 100), 2);
  assert.equal(p.cls(g - 0.01, 100), 1);
  assert.equal(p.cls(-0.01, 100), 0);
  assert.equal(p.cls(NaN, 100), 0);
  near(p.prob(g, 100), 0.9, 1e-3);
});

test('coverage raster has one value per cell', () => {
  const p = flat(); p.MSET = 'std';
  const r = p.raster(25000, 25000, 10, 2, 50, 1.333);
  assert.equal(r.length, p.R * p.R);
  assert.ok(r.every(Number.isFinite));
});

test('the engine still runs on its own, as it does inside a Web Worker', async () => {
  // Rebuild the worker source the same way js/workers.js does and run it in a clean sandbox.
  const vm = await import('node:vm');
  const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8'), all = [...html.matchAll(/<script src="js\/([\w-]+)\.js"><\/script>/g)].map(m => m[1]).filter(f => f !== 'boot');
  const p = loadPlanner(all); p.elev.fill(0); p.clut.fill(0); p.itmSync();
  const fns = [p.el, p.ct, p.endL, p.J, p.objAdd, p.ploss, p.deyg, p.hata, p.egli, p.raster, ...p.ITM_FNS].map(f => f.toString()).join('\n') + '\n' + p.GW_SRC();
  for (const M of ['std', 'itm', 'gw']) {
    const f = M === 'gw' ? 5 : 50;
    p.MSET = M;
    const src = `let T=${p.T},CS=${p.CS},STEP=${p.STEP},R=${p.R},RCS=${p.RCS},elev,clut,OBJ=null,MSET='${M}',ITMO=${JSON.stringify(p.ITMO)},PSG=0;const buf=new Float64Array(8192),pfb=new Float64Array(8194);\n${fns}\n` +
      `elev=new Float32Array(T*T);clut=new Uint8Array(T*T);globalThis.out=ploss(2000,25000,4,30000,25000,2,${f},1.333);`;
    const ctx = { Math, Float32Array, Float64Array, Uint8Array, Map, JSON };
    vm.createContext(ctx);
    vm.runInContext(src, ctx);
    near(ctx.out, p.ploss(2000, 25000, 4, 30000, 25000, 2, f, 1.333), 1e-9, `worker result, ${M}`);
  }
});
