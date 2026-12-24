// HF skywave: VOACAP compiled to WebAssembly, run through the planner's in-memory WASI, against the real (gfortran) VOACAP,
// then the antenna patterns and how the engine adds skywave to the ground wave.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { loadPlanner, root } from './load.mjs';
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const F = [...html.matchAll(/<script src="js\/([\w-]+)\.js"><\/script>/g)].map(m => m[1]).filter(f => f !== 'boot');
const V = path.join(root, 'vendor', 'voacap');
function files() {
  const m = new Map();
  for (const f of fs.readdirSync(V)) if (/\.(bin|daw)$/.test(f)) m.set('/v/coeffs/' + f, new Uint8Array(fs.readFileSync(path.join(V, f))));
  m.set('/v/antennas/default/isotrope', new Uint8Array(fs.readFileSync(path.join(V, 'isotrope'))));
  return m;
}
function ready() {
  const p = loadPlanner(F);
  p.NV.mod = new p.sandbox.WebAssembly.Module(fs.readFileSync(path.join(V, 'voacap.wasm')));
  p.NV.files = files();
  return p;
}

test('VOACAP in WebAssembly matches the compiled Fortran VOACAP on 16 circuits × 24 hours', () => {
  const p = ready();
  const cases = JSON.parse(fs.readFileSync(path.join(root, 'tests', 'fixtures', 'voacap-cases.json'), 'utf8'));
  let n = 0, same = 0, lastDigit = 0, other = 0;
  for (const c of cases) {
    const got = p.nvParse(p.nvRun(c.deck));
    assert.equal(got.length, c.hours.length);
    c.hours.forEach((h, i) => {
      const g = got[i];
      assert.equal(g.hour, h.hour % 24);
      for (const k of ['MODE', 'TANGLE', 'MUFday', 'LOSS', 'SNR']) {
        const want = h[k] || [], have = (g.r[k] || []).filter(x => x !== '-');
        want.forEach((w, j) => {
          n++;
          const x = have[j];
          if (x === w || +x === +w) { same++; return }
          const d = Math.abs(+x - +w), step = /\./.test(w) ? (w.split('.')[1].length === 2 ? 0.01 : 0.1) : 1;
          if (d <= step + 1e-9) lastDigit++; else other++;
        });
      }
    });
  }
  assert.ok(n > 5000);
  assert.ok(same / n > 0.98, `identical ${same} of ${n}`);
  assert.ok(other / n < 0.002, `${other} of ${n} differ by more than the last printed digit`);
});

test('a skywave curve for 5 MHz: loss rises with distance beyond NVIS range, angles fall from near vertical', () => {
  const p = ready();
  p.setConsts(50); p.AO.lat = 51.2; p.AO.lon = -1.8; p.set.hfMon = 6; p.set.hfHour = 12; p.set.hfSSN = 100; p.set.noise = 2;
  const c = p.nvCurve(5);
  assert.ok(c && c.d.length >= 10);
  assert.ok(c.a[0] > 85, `angle at ${c.d[0]} km: ${c.a[0]}`);
  assert.ok(c.a[c.a.length - 1] < c.a[0] - 30);
  assert.ok(c.L.every(L => L > 90 && L < 200));
  assert.strictEqual(p.nvCurve(5), c, 'cached');
  p.set.hfHour = 0;
  assert.notStrictEqual(p.nvCurve(5), c, 'another hour is another run');
});

test('antenna patterns: a low dipole radiates upwards, a vertical whip does not, tying a whip back helps', () => {
  const p = loadPlanner(F);
  p.set.hfLand = 1; p.itmSync();
  const dip = p.hfElevG({ ha: 'dip', f: 5, hh: 15, g: 0 }, 85, 5); // about a quarter wavelength up
  assert.ok(dip > 4 && dip < 8, `dipole overhead ${dip}`);
  const whip = p.hfElevG({ ha: 'w4', f: 5, g: 0 }, 80, 5), tied = p.hfElevG({ ha: 'w4', f: 5, ht: 1, g: 0 }, 80, 5);
  assert.ok(whip < dip - 15, `whip ${whip}`);
  assert.ok(tied > whip + 3, `tied ${tied} vs ${whip}`);
  const low = p.hfElevG({ ha: 'w37', f: 5, g: 0 }, 10, 5), high = p.hfElevG({ ha: 'w37', f: 5, g: 0 }, 80, 5);
  assert.ok(low > high + 8, 'a whip favours low angles');
  assert.equal(p.hfElevG({ ha: 'cust', hg: 1, hs: 6 }, 70, 5), 6);
});

test('the engine adds the skywave to the ground wave and takes its spread where it dominates', () => {
  const p = loadPlanner(F);
  p.elev.fill(0); p.clut.fill(0); p.MSET = 'auto'; p.itmSync();
  const o0 = {}, Lg = p.ploss(2000, 25000, 2, 42000, 25000, 2, 5, 1.333, o0);
  p.ITMO.sky = { d: [1, 10, 100], L: [110, 112, 120], a: [89, 85, 60], sg: [9, 9, 10], mday: [1, 1, .9], muf: [7, 7, 7.5] };
  const o = {}, L = p.ploss(2000, 25000, 2, 42000, 25000, 2, 5, 1.333, o);
  assert.ok(o.sky && Math.abs(o.sky.Li - (112 + 8 * Math.log(4) / Math.log(10))) < 0.01, `interpolated ${o.sky.Li}`);
  assert.ok(L <= Math.min(Lg, o.sky.L) + 1e-9 && L >= Math.min(Lg, o.sky.L) - 3.02);
  if (o.sky.L < o0.gw.L - 3) assert.equal(p.PSG, o.sky.sg);
});
