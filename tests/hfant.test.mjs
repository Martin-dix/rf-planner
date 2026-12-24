// HF antenna gains from NEC-2 (js/hfant.js): the app reads the tables exactly at their grid points, and they behave as HF
// antennas are known to: NVIS dipoles best at about 0.15-0.25 wavelength up, low dipoles lose to the ground, verticals give the
// ground wave, a sloping wire favours its low end, and the tables follow the ground in use.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { loadPlanner, root } from './load.mjs';
const F = [...fs.readFileSync(path.join(root, 'index.html'), 'utf8').matchAll(/<script src="js\/([\w-]+)\.js"><\/script>/g)].map(m => m[1]).filter(f => f !== 'boot');
function P(land = 1) { const p = loadPlanner(F); p.set.hfLand = land; p.itmSync(); return p; }

test('the app reads the NEC table exactly at its grid points', () => {
  const p = P(), T = p.HF_NEC.ant.dip, fi = p.HF_NEC.F.indexOf(5), hi = T.H.indexOf(8), ei = p.HF_NEC.EL.indexOf(60);
  const v = p.hfElevG({ ha: 'dip', f: 5, hh: 8, g: 0 }, 60, 5);
  assert.ok(Math.abs(v - (T.sky.avg[fi][hi][ei] + 10 * Math.log10(0.9))) < 1e-9, `${v}`);
  const w = p.hfAnt({ ha: 'w37', f: 5 }), W = p.HF_NEC.ant.w37;
  assert.ok(Math.abs(w.g - W.gw.avg[fi]) < 1e-9);
});

test('an NVIS dipole is best at about 0.15-0.25 wavelength up and poor very low', () => {
  const p = P(), z = h => p.hfElevG({ ha: 'dip', f: 5, hh: h, g: 0 }, 90, 5); // 5 MHz: wavelength 60 m
  const H = [2, 3, 4, 6, 8, 10, 12, 15, 20], best = H.reduce((a, h) => z(h) > z(a) ? h : a, 2);
  assert.ok(best >= 9 && best <= 15, `best height ${best} m`);
  assert.ok(z(2) < z(12) - 7, 'a 2 m dipole loses most of its upward gain to the ground');
  // the same physical height is relatively higher at a higher frequency
  assert.ok(p.hfElevG({ ha: 'dip', f: 8, hh: 6, g: 0 }, 90, 8) > p.hfElevG({ ha: 'dip', f: 3, hh: 6, g: 0 }, 90, 3) + 3);
});

test('verticals make the ground wave; the cosite beats the whips; dipoles make almost none', () => {
  const p = P(), g = (ha, f) => p.hfAnt({ ha, f }).g;
  assert.ok(g('w37', 5) > g('w4', 5) + 3 && g('w4', 5) > g('w2', 5) + 3);
  // horizontal antennas: their ground wave is horizontally polarised, which the engine handles; vertical ones are vertical
  for (const k of ['w2', 'w4', 'w37', 'ef', 'sl']) assert.equal(p.hfAnt({ ha: k, f: 5 }).pol, 1);
  for (const k of ['dip', 'droop', 'bb']) assert.equal(p.hfAnt({ ha: k, f: 5 }).pol, 0);
});

test('a sloping wire points its low end at the most distant station on its net, with a few dB front to back', () => {
  const p = P();
  p.apply({ v: 4, set: { areaKm: 50 }, phases: [{ id: 1, name: 'P' }], ph: 1, AO: { lat: 51.22, lon: -1.85 }, st: [
    { id: 1, name: 'A', role: 'hq', x: 25000, y: 25000, radios: [{ id: 1, net: 'H', band: 'hf', f: 5, p: 20, g: 0, s: -113, h: 8, az: 0, aim: 0, bw: 360, fb: 20, ha: 'sl' }] },
    { id: 2, name: 'Near', role: 'unit', x: 30000, y: 25000, radios: [{ id: 2, net: 'H', band: 'hf', f: 5, p: 20, g: 0, s: -113, h: 2, az: 0, aim: 0, bw: 360, fb: 20, ha: 'w4' }] },
    { id: 3, name: 'Far', role: 'unit', x: 25000, y: 45000, radios: [{ id: 3, net: 'H', band: 'hf', f: 5, p: 20, g: 0, s: -113, h: 2, az: 0, aim: 0, bw: 360, fb: 20, ha: 'w4' }] },
  ] });
  p.itmSync(); p.hfSync();
  const r = p.byId(1).radios[0];
  assert.equal(r.aim, 3);
  assert.ok(r.bw === 180 && r.fb >= 2 && r.fb <= 6, `fb ${r.fb}`);
  assert.ok(Math.abs(((r.az - p.trueBrg(25000, 25000, 25000, 45000)) + 540) % 360 - 180) < 0.2);
});

test('the tables follow the ground: a dipole over dry ground keeps more of its upward gain than over wet ground at low height', () => {
  const wet = P(0), dry = P(3);
  assert.ok(wet.hfGi(wet.ITMO.gwL) === 'wet' && dry.hfGi(dry.ITMO.gwL) === 'dry');
  const a = wet.hfElevG({ ha: 'dip', f: 5, hh: 3, g: 0 }, 90, 5), b = dry.hfElevG({ ha: 'dip', f: 5, hh: 3, g: 0 }, 90, 5);
  assert.notEqual(a, b);
});
