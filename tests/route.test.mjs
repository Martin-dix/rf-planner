// Route tool: only checks a link the moving station can really make, and points to the rebro when its HQ is on another sub-net.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { loadPlanner, root } from './load.mjs';

const F = [...fs.readFileSync(path.join(root, 'index.html'), 'utf8').matchAll(/<script src="js\/([\w-]+)\.js"><\/script>/g)].map(m => m[1]);
const vhf = (id, f) => ({ id, net: 'BG', band: 'vhf', f, p: 50, g: 0, s: -110, h: 4, az: 0, bw: 360, fb: 20 });

// The HQ is on Main, the company on SN 1 and the rebro on both. The company moves 4 km between the phases.
function setup() {
  const p = loadPlanner(F);
  p.apply({ v: 4, set: { areaKm: 50, model: 'auto', noise: 0 }, phases: [{ id: 1, name: 'P1' }, { id: 2, name: 'P2' }], ph: 2, AO: { lat: 51.22, lon: -1.85 }, st: [
    { id: 1, name: 'BG HQ', role: 'hq', x: 25000, y: 25000, radios: [vhf(1, 50)] },
    { id: 2, name: 'C Coy', role: 'unit', x: 24000, y: 24000, up: 1, pos: { 1: [24000, 28000], 2: [24000, 24000] }, radios: [vhf(2, 53)] },
    { id: 3, name: 'Rebro 1', role: 'rebro', x: 26000, y: 26000, up: 1, radios: [vhf(3, 50), vhf(4, 53)] },
  ] });
  p.setConsts(50); p.MSET = 'auto'; p.elev.fill(0); p.clut.fill(0);
  let html = ''; p.out = h => { html = h; };
  const run = async to => { p.pick.rs = 2; p.pick.rt = to; p.lines = []; await p.MODES.route.run(p.gen); return html; };
  return { p, run };
}

test('a company on SN 1 is not shown in comms with an HQ on Main', async () => {
  const { p, run } = setup();
  const html = await run(1);
  assert.match(html, /no radio on the same frequency/);
  assert.match(html, /can talk to: Rebro 1/);
  assert.equal(p.lines.length, 0, 'the route was still coloured');
});

test('the same company is checked against the rebro on its own sub-net', async () => {
  const { run } = setup();
  assert.match(await run(3), /53 MHz\) to Rebro 1/);
});

test('Route starts with the HQ when they share a frequency, and otherwise the rebro', () => {
  const { p } = setup();
  p.pick = { rs: 2, rsUser: 1 }; p.MODES.route.ctl();
  assert.equal(p.pick.rt, 3);
  p.byId(2).radios[0].f = 50;
  p.pick = { rs: 2, rsUser: 1 }; p.MODES.route.ctl();
  assert.equal(p.pick.rt, 1);
});
