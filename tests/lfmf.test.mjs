// Ground wave (ITU-R P.368): the JavaScript port of NTIA's LFMF against NTIA's own examples and the C++ code, then the HF layer.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { loadPlanner, root } from './load.mjs';
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const F = [...html.matchAll(/<script src="js\/([\w-]+)\.js"><\/script>/g)].map(m => m[1]).filter(f => f !== 'boot');
const csv = n => fs.readFileSync(path.join(root, 'tests', 'fixtures', n), 'utf8').trim().split('\n').slice(1).map(l => l.split(',').map(Number));

test("NTIA's LFMF examples: same loss where valid, refused where not", () => {
  const p = loadPlanner(F);
  let n = 0;
  for (const r of csv('lfmf-examples.csv')) {
    const [htx, hrx, f, P, Ns, d, eps, sig, pol, rtn, A] = r;
    const v = p.lfmf(htx, hrx, f, d, eps, sig, pol, Ns);
    if (rtn === 0) { assert.ok(Math.abs(v - A) < 0.051, `${r.join(',')}: ${v} vs ${A}`); n++ }
    else if (rtn !== 35) assert.equal(v, null, `should refuse ${r.join(',')}`); // 35: transmit power, which this port doesn't take
  }
  assert.equal(n, 5);
});

test('matches the C++ LFMF on 300 random paths (10 kHz–30 MHz, 10 m–2,000 km) to 1e-6 dB', () => {
  const p = loadPlanner(F);
  let worst = 0;
  for (const r of csv('lfmf-random.csv')) {
    const [htx, hrx, f, , Ns, d, eps, sig, pol, rtn, A] = r;
    const v = p.lfmf(htx, hrx, f, d, eps, sig, pol, Ns);
    if (rtn) { assert.equal(v, null); continue }
    worst = Math.max(worst, Math.abs(v - A));
  }
  assert.ok(worst < 1e-6, `worst ${worst} dB`);
});

test('ground wave reaches further over sea than land, and a mixed path lies between (Millington)', () => {
  const p = loadPlanner(F);
  p.set.hfLand = 1; p.set.hfWater = 0; p.itmSync();
  const O = p.ITMO, d = 60, f = 5;
  const land = p.gwMill([{ w: false, d }], f, 2, 2, 1, O), sea = p.gwMill([{ w: true, d }], f, 2, 2, 1, O);
  const mix = p.gwMill([{ w: false, d: 20 }, { w: true, d: 40 }], f, 2, 2, 1, O), rev = p.gwMill([{ w: true, d: 40 }, { w: false, d: 20 }], f, 2, 2, 1, O);
  assert.ok(sea < land - 10, `sea ${sea} land ${land}`);
  assert.ok(mix > sea && mix < land);
  assert.ok(Math.abs(mix - rev) < 1e-9, 'same both ways');
  assert.ok(p.gwMill([{ w: false, d }], f, 2, 2, 0, O) > land + 20, 'horizontal ground wave dies out');
});

test('the engine picks ground wave below 30 MHz and follows the water in the land cover', () => {
  const p = loadPlanner(F);
  p.elev.fill(0); p.clut.fill(0); p.MSET = 'auto'; p.itmSync();
  const o = {}, L = p.ploss(2000, 25000, 2, 32000, 25000, 2, 5, 1.333, o);
  assert.equal(o.M, 'gw');
  assert.ok(Math.abs(o.gw.land - 30) < 0.01 && o.gw.wat === 0);
  p.clut.fill(3);
  const Lw = p.ploss(2000, 25000, 2, 32000, 25000, 2, 5, 1.333, {});
  assert.ok(Lw < L - 5);
  const o2 = {}; p.ploss(2000, 25000, 2, 32000, 25000, 2, 50, 1.333, o2);
  assert.equal(o2.M, 'std');
});

test('HF antennas: whips get more efficient with length and frequency; the gain follows the antenna', () => {
  const p = loadPlanner(F);
  assert.ok(p.hfWhipEff(2, 2, 10) < 0.02);
  assert.ok(p.hfWhipEff(2, 2, 10) < p.hfWhipEff(4, 2, 10));
  assert.ok(p.hfWhipEff(2, 5, 10) < p.hfWhipEff(2, 20, 10));
  const r = { id: 1, f: 5, g: 0, ha: 'w2' };
  const a = p.hfAnt(r);
  assert.ok(a.est && a.pol === 1 && Math.abs(a.g - (4.77 + 10 * Math.log10(a.eff))) < 1e-9);
  r.ht = 1; assert.ok(Math.abs(p.hfAnt(r).g - (a.g - 3)) < 1e-9);
  r.he = 20; assert.equal(p.hfAnt(r).est, false);
  assert.equal(p.hfAnt({ f: 5, ha: 'dip' }).pol, 0);
  p.st = [{ id: 1, name: 'A', x: 0, y: 0, radios: [{ id: 1, f: 5, g: 0, ha: 'w4' }, { id: 2, f: 50, g: 3, ha: 'w4' }] }];
  p.hfSync();
  assert.ok(p.st[0].radios[0].g < 0);
  assert.equal(p.st[0].radios[1].g, 3); // not HF: left alone
});
