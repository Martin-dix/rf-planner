// Station siting: works for any friendly station, only counts links the station can really make, and prefers ground enemy DF can't hear.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { loadPlanner, root } from './load.mjs';

const F = [...fs.readFileSync(path.join(root, 'index.html'), 'utf8').matchAll(/<script src="js\/([\w-]+)\.js"><\/script>/g)].map(m => m[1]);
const vhf = (id, net, f, o = {}) => ({ id, net, band: 'vhf', f, p: 5, g: 0, s: -110, h: 4, az: 0, bw: 360, fb: 20, ...o });

// 50 km area. The BG HQ is on Main, A Coy on Main, B Coy on SN 1, and the rebro joins the two. A 400 m ridge runs east-west
// at y = 20 km, between the friendly stations (south) and an enemy DF site (north).
function setup({ df = true, ridge = true } = {}) {
  const p = loadPlanner(F);
  p.apply({ v: 4, set: { areaKm: 50, model: 'auto', noise: 0 }, phases: [{ id: 1, name: 'P1' }], ph: 1, AO: { lat: 51.22, lon: -1.85 }, st: [
    { id: 1, name: 'BG HQ', role: 'hq', x: 25000, y: 30000, up: 0, radios: [vhf(1, 'BG', 50)] },
    { id: 2, name: 'A Coy', role: 'unit', x: 24000, y: 15000, up: 1, radios: [vhf(2, 'BG', 50)] },
    { id: 3, name: 'B Coy', role: 'unit', x: 29000, y: 27000, up: 1, radios: [vhf(3, 'BG', 53)] },
    { id: 4, name: 'Rebro 1', role: 'rebro', x: 27000, y: 26000, up: 1, radios: [vhf(4, 'BG', 50), vhf(5, 'BG', 53)] },
    ...(df ? [{ id: 5, name: 'DF 1', role: 'df', x: 25000, y: 5000, up: 0, radios: [vhf(6, 'DF', 50, { h: 10, s: -110 })] }] : []),
  ] });
  p.setConsts(50); p.MSET = 'auto'; p.elev.fill(0); p.clut.fill(0); p.cellCl.fill(0); p.cellSl.fill(0);
  if (ridge) for (let r = 390; r < 410; r++) for (let c = 0; c < p.T; c++) p.elev[r * p.T + c] = 400;
  // the page's workers aren't there: work the coverage maps out directly, and catch the results panel
  const maps = new Map();
  p.getR = async (s, rh, f = s.f) => { const k = [s.x, s.y, s.h, rh, f].join(); if (!maps.has(k)) maps.set(k, p.raster(s.x, s.y, +s.h, +rh, +f, +p.set.k)); return maps.get(k); };
  let html = ''; p.out = h => { html = h; }; p.commit = v => { p.ovVal = v; };
  const run = async (h, sa = { x: 25000, y: 25000, r: 15 }) => {
    const [lat, lon] = p.xy2ll(sa.x, sa.y);
    p.pick.h = h; p.pick.sa = { [h]: { lat, lon, r: sa.r } }; p.lines = []; p.picks = [];
    await p.MODES.site.run(p.gen);
    return html;
  };
  return { p, run };
}
const ids = (p, id) => [...p.siteCand(p.byId(id)).sel].sort();

test('every kind of friendly station can be chosen, and no enemy one', () => {
  const { p } = setup();
  p.pick.h = 3;
  const ctl = p.MODES.site.ctl();
  for (const n of ['BG HQ', 'A Coy', 'B Coy', 'Rebro 1']) assert.ok(ctl.includes(`>${n}</option>`), n);
  assert.ok(!ctl.includes('>DF 1</option>'));
  assert.equal(p.pick.h, 3, 'the chosen sub-unit is kept');
});

test('the links ticked to start with are ones the station can really make', () => {
  const { p } = setup();
  assert.deepEqual(ids(p, 1), [2, 4], 'HQ on Main: A Coy and the rebro, but not B Coy on SN 1');
  assert.deepEqual(ids(p, 2), [1], 'A Coy: its HQ, on the same frequency');
  assert.deepEqual(ids(p, 3), [4], 'B Coy is on SN 1, so the rebro and not the HQ on Main');
  assert.deepEqual(ids(p, 4), [1, 2, 3], 'rebro: everyone on both of its nets');
});

test('an HQ gets no credit for a company on a sub-net it has no radio on, however close', async () => {
  const { p, run } = setup();
  p.byId(3).x = 25200; p.byId(3).y = 30000; // B Coy beside the HQ, still on SN 1
  p.pick.req = { 1: [2, 3, 4] }; // ticked in a plan saved before this was fixed
  p.pick.h = 1;
  assert.match(p.MODES.site.ctl(), /Not listed[^<]*<b>B Coy<\/b>/);
  const html = await run(1);
  assert.match(html, /2 stations to reach/);
  assert.ok(!html.includes('/3 '), 'B Coy was still counted');
  p.byId(1).radios.push(vhf(9, 'BG', 53)); // a second radio, on SN 1
  assert.ok(p.siteCand(p.byId(1)).c.includes(p.byId(3)));
  assert.equal(p.siteCand(p.byId(1)).far.length, 0);
});

test('a sub-unit north of the ridge is advised to go where DF cannot hear it and its link holds', async () => {
  const { p, run } = setup();
  const html = await run(2);
  assert.match(html, /Where it is now:[^<]*1 DF, bearing only/);
  assert.ok(p.picks.length > 0);
  for (const k of p.picks) assert.ok(k.y > 20000, `site at y=${k.y} is on the enemy side of the ridge`);
  assert.match(html, /links 1\/1 · no DF hears it/);
  assert.match(html, /Move A Coy here/);
});

test('a rebro is only sited where it reaches stations on two of its nets', async () => {
  const { p, run } = setup();
  p.byId(3).y = 41000; // outside the search area, so no site can be right beside it
  assert.match(await run(4), /use the Rebro tool/);
  assert.ok(p.picks.length > 0, 'both nets are in reach');
  p.byId(3).radios[0].p = 1e-6; // now nobody can hear B Coy, the only station on SN 1
  const html = await run(4);
  assert.equal(p.picks.length, 0, 'a site that reaches only Main was offered');
  assert.match(html, /No site in the search area joins its nets/);
});

test('without enemy DF in the plan the results say the ranking ignores it', async () => {
  const { run } = setup({ df: false });
  assert.match(await run(2), /No enemy DF sites are in the plan/);
});

test('directional antennas that point at a station follow it as sites are tried', async () => {
  const { p, run } = setup({ df: false, ridge: false });
  const beam = { band: 'tb3', f: 2000, p: 5, g: 18, s: -90, h: 15, bw: 20, fb: 30 };
  p.st.push({ id: 7, name: 'TN 1', role: 'trunk', x: 25000, y: 25000, up: 0, pos: {}, route: {}, radios: [{ ...beam, id: 20, net: 'T', lk: 21, lo: 1, aim: 8 }] },
    { id: 8, name: 'TN 2', role: 'trunk', x: 32000, y: 25000, up: 0, pos: {}, route: {}, radios: [{ ...beam, id: 21, net: 'T', lk: 20, aim: 7 }] });
  p.aimAll();
  await run(7, { x: 32000, y: 25000, r: 9 });
  // flat ground: a site north of TN 2 works as well as one to the west, although the dishes now point east and west
  const at = (x, y) => p.ovVal[p.ci(x, y)];
  assert.ok(at(25000, 25000) > 0);
  assert.ok(at(32000, 18000) > 0, 'the dishes were left pointing at the old site');
});
