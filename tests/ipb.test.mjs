// EM IPB: finds commanding ground, ground screened from the threat, and keeps to the analysis area.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { loadPlanner, root } from './load.mjs';

const F = [...fs.readFileSync(path.join(root, 'index.html'), 'utf8').matchAll(/<script src="js\/([\w-]+)\.js"><\/script>/g)].map(m => m[1]);

// 100 km area of flat ground at 0 m with a rounded 250 m hill at (30 km, 30 km) and a 150 m north-south ridge at x = 70 km.
function setup(ipb = {}) {
  const p = loadPlanner(F);
  p.apply({ v: 4, set: { areaKm: 100 }, phases: [{ id: 1, name: 'P1' }], ph: 1, AO: { lat: 51.22, lon: -1.85 }, st: [], ipb });
  p.setConsts(100); p.elev.fill(0); p.clut.fill(0);
  const T = p.T, cell = 100;
  for (let r = 0; r < T; r++) for (let c = 0; c < T; c++) {
    const x = c * cell + 50, y = r * cell + 50, d = Math.hypot(x - 30000, y - 30000);
    let z = d < 3000 ? 250 * (1 - (d / 3000) ** 2) : 0; // a rounded hill
    const dr = Math.abs(x - 70000); if (dr < 1500) z = Math.max(z, 150 * (1 - dr / 1500));
    p.elev[r * T + c] = z;
  }
  p.terrainReady = true;
  p.sandbox.setTimeout = f => { queueMicrotask(f); return 0; };
  return p;
}
const near = (a, b, tol, msg) => assert.ok(Math.abs(a - b) <= tol, `${msg}: ${a} vs ${b}`);

test('the hill is the top commanding site', async () => {
  const p = setup();
  await p.ipbRun();
  const R = p.ipbRes;
  assert.ok(R && R.sites.length >= 1, 'sites found');
  near(R.sites[0].x, 30000, 2500, 'site 1 x'); near(R.sites[0].y, 30000, 2500, 'site 1 y');
  assert.ok(R.sites[0].v > 0.3, `site 1 sees a lot (${R.sites[0].v})`);
  assert.equal(p.ipb.ran, true);
});

test('with an east threat, the ground just west of the ridge is screened and the ground east of it is not', async () => {
  const p = setup({ thr: 'E', shape: { t: 'rect', pts: [[55000, 40000], [85000, 40000], [85000, 60000], [55000, 60000]] } });
  p.ipb.ao = p.aoSig();
  await p.ipbRun();
  const R = p.ipbRes, at = (x, y) => R.areas.some(a => Math.abs(a.x - x) < 8000 && Math.abs(a.y - y) < 12000);
  assert.ok(R.areas.length >= 1, 'a screened area is found');
  assert.ok(R.areas.every(a => a.x < 70000), `screened areas are west of the ridge: ${R.areas.map(a => Math.round(a.x)).join(', ')}`);
  assert.ok(at(64000, 50000), 'the strip behind the ridge is listed');
  assert.ok(R.areas[0].hz > 0, 'the horizon to the east is raised');
});

test('the analysis area limits the results, and a tap on the map sets the threat to the nearest of 8 points', async () => {
  const p = setup({ shape: { t: 'circ', r: 8000, pts: [...Array(64).keys()].map(i => [80000 + 8000 * Math.cos(i * Math.PI / 32), 80000 + 8000 * Math.sin(i * Math.PI / 32)]) } });
  p.ipb.ao = p.aoSig();
  assert.ok(p.ipbIn(80000, 80000) && !p.ipbIn(60000, 80000));
  await p.ipbRun();
  for (const s of p.ipbRes.sites) assert.ok(Math.hypot(s.x - 80000, s.y - 80000) <= 8000, 'sites inside the circle');
  p.ipbTool = 'thr';
  p.ipbDown(80000 + 10000, 80000 - 9000); // up and to the right of the centre: about 048°
  assert.equal(p.ipb.thr, 'NE'); assert.equal(p.ipb.fromMap, true); near(p.ipb.thrB, 48, 1, 'bearing');
  assert.equal(p.ipbTool, null);
});

test('EM IPB settings are saved with the plan; moving the area drops the shape', () => {
  const p = setup({ thr: 'W', band: 'tb4', mast: 15, show: 'both', shape: { t: 'rect', pts: [[1000, 1000], [9000, 1000], [9000, 9000], [1000, 9000]] } });
  p.ipb.ao = p.aoSig();
  const o = JSON.parse(JSON.stringify(p.plan()));
  assert.equal(o.ipb.thr, 'W'); assert.equal(o.ipb.band, 'tb4'); assert.equal(o.ipb.mast, 15); assert.equal(o.ipb.show, 'both');
  p.AO = { lat: 52, lon: -1, name: 'x' };
  assert.equal(p.ipbShape(), null);
});

test('woods screen the ground behind them from the threat, and only when woods are included', async () => {
  const run = async clut => {
    const p = setup({ thr: 'E', clut, shape: { t: 'rect', pts: [[45000, 40000], [58000, 40000], [58000, 60000], [45000, 60000]] } });
    p.ipb.ao = p.aoSig();
    p.elev.fill(0);
    const T = p.T; // a 2 km belt of woods running north-south at x = 60-62 km, on flat ground
    for (let r = 0; r < T; r++) for (let c = 600; c < 620; c++) p.clut[r * T + c] = 1;
    await p.ipbRun();
    return p.ipbRes;
  };
  const withW = await run(true), without = await run(false);
  assert.ok(withW.areas.length >= 1, 'screened areas found behind the woods');
  assert.equal(without.areas.length, 0, 'flat open ground hides nothing from the threat');
});

test('Clear resets the analysis but keeps band, mast and the woods setting', async () => {
  const p = setup({ thr: 'E', band: 'hcdr', mast: 15, clut: false, shape: { t: 'circ', r: 5000, pts: [[80000, 75000], [85000, 80000], [80000, 85000], [75000, 80000]] } });
  p.ipb.ao = p.aoSig();
  await p.ipbRun();
  assert.ok(p.ipbRes);
  p.ipbClear();
  assert.equal(p.ipbRes, null);
  assert.equal(p.ipb.shape, null); assert.equal(p.ipb.thr, 'none'); assert.equal(p.ipb.show, 'plan'); assert.equal(p.ipb.ran, false);
  assert.equal(p.ipb.band, 'hcdr'); assert.equal(p.ipb.mast, 15); assert.equal(p.ipb.clut, false);
});

test('built-up land cover shows as a busy EM area, only with real land cover', async () => {
  const p = setup();
  const T = p.T; // a 4 x 3 km town at (50-54 km, 20-23 km)
  for (let r = 200; r < 230; r++) for (let c = 500; c < 540; c++) p.clut[r * T + c] = 2;
  p.set.clut = -1;
  p.lcState = 'ok';
  await p.ipbRun();
  const R = p.ipbRes;
  assert.equal(R.towns.length, 1, 'one built-up area');
  near(R.towns[0].x, 52000, 2000, 'town x'); near(R.towns[0].y, 21500, 2000, 'town y');
  near(R.towns[0].km2, 12, 6, 'town size');
  p.lcState = 'failed';
  await p.ipbRun();
  assert.equal(p.ipbRes.towns.length, 0, 'no land cover, no towns');
});

test('OpenStreetMap infrastructure is sorted into masts, broadcast, radar, airfields and power lines inside the area', () => {
  const p = setup();
  const ll = (x, y) => { const [lat, lon] = p.xy2ll(x, y); return { lat, lon }; };
  const o = p.ipbOsmParse([
    { type: 'node', id: 1, ...ll(10000, 10000), tags: { man_made: 'mast', 'tower:type': 'communication', 'communication:mobile_phone': 'yes' } },
    { type: 'node', id: 2, ...ll(20000, 20000), tags: { man_made: 'mast', 'tower:type': 'broadcast', name: 'Hill TX', height: '250' } },
    { type: 'way', id: 3, center: ll(30000, 30000), tags: { man_made: 'radome', name: 'Radar head' } },
    { type: 'way', id: 4, center: ll(40000, 40000), tags: { aeroway: 'aerodrome', name: 'RAF Somewhere', 'aerodrome:type': 'military' } },
    { type: 'node', id: 5, ...ll(-5000, 10000), tags: { man_made: 'mast', 'tower:type': 'communication' } }, // outside the area
    { type: 'way', id: 6, tags: { power: 'line', voltage: '400000' }, geometry: [ll(50000, 10000), ll(50000, 20000)] },
  ]);
  assert.equal(o.tx.length, 1); assert.equal(o.bc.length, 1); assert.equal(o.rd.length, 1); assert.equal(o.af.length, 1);
  assert.equal(o.bc[0].name, 'Hill TX'); assert.equal(o.af[0].mil, true);
  near(o.plKm, 10, 0.2, 'power line length'); assert.equal(o.pl[0].kv, 400);
});

test('built-up areas are named after the main town near them, not a council district, and a far place is not used', () => {
  const p = setup();
  const ll = (x, y) => { const [lat, lon] = p.xy2ll(x, y); return { lat, lon }; };
  const o = p.ipbOsmParse([
    { type: 'node', id: 1, ...ll(52500, 21000), tags: { place: 'suburb', name: 'Brighton Hill' } },   // nearer, but only a suburb
    { type: 'node', id: 2, ...ll(53500, 22500), tags: { place: 'town', name: 'Basingstoke' } },
    { type: 'node', id: 3, ...ll(51000, 20000), tags: { place: 'village', name: 'Kempshott' } },
    { type: 'node', id: 4, ...ll(80000, 80000), tags: { place: 'town', name: 'Far Town' } },
    { type: 'node', id: 5, ...ll(80500, 80000), tags: { place: 'hamlet', name: 'Tiny' } },             // hamlets are not used
  ]);
  assert.equal(o.pc.map(q => q.name).sort().join('|'), 'Basingstoke|Brighton Hill|Far Town|Kempshott');
  assert.equal(o.tx.length + o.bc.length + o.rd.length + o.af.length, 0, 'places are not infrastructure');
  assert.equal(p.ipbPlaceName({ x: 52000, y: 21500, km2: 12 }, o.pc), 'Basingstoke');
  assert.equal(p.ipbPlaceName({ x: 30000, y: 60000, km2: 2 }, o.pc), '', 'nothing near: left for the fallback');
  const R = { osm: o, towns: [{ x: 52000, y: 21500, km2: 12, name: 'Basingstoke and Deane' }, { x: 30000, y: 60000, km2: 2, name: '' }] };
  p.ipbOsmNames(R);
  assert.equal(R.towns[0].name, 'Basingstoke'); assert.equal(R.towns[1].name, '');
  assert.match(p.ipbOsmQuery('1,2,3,4'), /node\["place"~"\^\(city\|town\|village\|suburb\)\$"\]\["name"\]\(1,2,3,4\)/);
});
