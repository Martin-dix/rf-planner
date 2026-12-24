// HF link tool: the headline matches the engine, the hourly chart agrees with the headline at the hour in use,
// and the reasons say why a link above the MUF fails and which frequency would work.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { loadPlanner, root } from './load.mjs';
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const F = [...html.matchAll(/<script src="js\/([\w-]+)\.js"><\/script>/g)].map(m => m[1]).filter(f => f !== 'boot');
const V = path.join(root, 'vendor', 'voacap');
const R = (id, f) => ({ id, net: 'HF1', band: 'hf', f, p: 20, g: 0, s: -113, h: 8, az: 0, aim: 0, bw: 360, fb: 20, ha: 'dip' });

function setup(hour, f = 5.2) {
  const p = loadPlanner(F);
  p.apply({ v: 4, set: { areaKm: 50, model: 'auto', hfMon: 12, hfHour: hour, hfSSN: 100, noise: 1 }, phases: [{ id: 1, name: 'P1' }], ph: 1, AO: { lat: 51.22, lon: -1.85 }, st: [
    { id: 1, name: 'Bde HQ', role: 'hq', x: 10000, y: 10000, radios: [R(1, f)] },
    { id: 2, name: 'Recce', role: 'unit', x: 30000, y: 28000, radios: [R(2, f)] },
  ] });
  p.setConsts(50); p.elev.fill(0); p.clut.fill(0);
  p.NV.mod = new p.sandbox.WebAssembly.Module(fs.readFileSync(path.join(V, 'voacap.wasm')));
  const m = new Map();
  for (const n of fs.readdirSync(V)) if (/\.(bin|daw)$/.test(n)) m.set('/v/coeffs/' + n, new Uint8Array(fs.readFileSync(path.join(V, n))));
  m.set('/v/antennas/default/isotrope', new Uint8Array(fs.readFileSync(path.join(V, 'isotrope'))));
  p.NV.files = m;
  p.hfSync(); p.nvSync(); p.itmSync();
  return { p, a: p.byR(1), b: p.byR(2) };
}

test('before dawn in December, 5.2 MHz is above the MUF and the tool says so and offers a lower frequency', () => {
  const { p, a, b } = setup(6);
  const N = p.hlNow(a, b);
  assert.equal(N.c, 0);
  assert.ok(Math.abs(N.m - p.linkM(a, b)) < 1e-9, 'headline is the engine');
  assert.ok(N.sk && N.sk.muf < 5.2 && N.sk.mday < .5);
  const Y = p.hlDay(a, b), w = p.hlWhy(a, b, N, Y, 6);
  assert.ok(w.txt.some(t => /above the MUF/.test(t)), w.txt.join(' | '));
  assert.ok(w.txt.some(t => /dipoles give almost no ground wave/.test(t)));
  const lower = w.txt.find(t => /would work/.test(t));
  assert.ok(lower && +lower.match(/<b>([\d.]+) MHz/)[1] < 5.2, lower);
});

test('at midday the link works by skywave, and the chart agrees with the headline at that hour', () => {
  const { p, a, b } = setup(12, 3.5);
  const N = p.hlNow(a, b);
  assert.ok(N.c >= 1, `margin ${N.m}`);
  assert.ok(N.sk.L < N.Lg - 3, 'skywave carries it');
  const Y = p.hlDay(a, b), cell = Y.P.find(r => r.hour === 12).row.find(c => c.f === 3.5);
  assert.ok(Math.abs(cell.m - N.m) < 3, `chart ${cell.m} vs headline ${N.m}`);
  // the chart leaves the engine as it was
  assert.equal(p.ITMO.sky, null);
  assert.equal(p.NV_FIX, null);
  assert.ok(Math.abs(p.linkM(a, b) - N.m) < 1e-9);
});
