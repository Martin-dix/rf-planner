// Feature data: the planner's own GeoPackage, GeoJSON and Shapefile readers against files written by GDAL (make_features.py),
// what each layer is taken to be, a folder of mixed files, and EM IPB and place search using your layers.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { loadPlanner, root } from './load.mjs';
const F = [...fs.readFileSync(path.join(root, 'index.html'), 'utf8').matchAll(/<script src="js\/([\w-]+)\.js"><\/script>/g)].map(m => m[1]).filter(f => f !== 'boot');
const fx = n => fs.readFileSync(path.join(root, 'tests/fixtures', n));
const file = (n, name) => { const b = new Blob([fx(n)]); b.name = name || n; return b; };
const near = (a, b, tol = 1e-6) => assert.ok(Math.abs(a - b) <= tol, `${a} vs ${b}`);
function setup() {
  const p = loadPlanner(F), S = p.sandbox, asked = [];
  S.navigator = {}; S.Blob = Blob; S.setTimeout = f => { queueMicrotask(f); return 0; };
  S.fetch = u => { asked.push(String(u)); return Promise.reject(new Error('offline')); };
  p.setConsts(50); p.AO = { lat: 51.22, lon: -1.85, name: 'Salisbury Plain' };
  for (const f of ['ftRender', 'impRender', 'olRender', 'draw', 'ipbPanel', 'ftChanged', 'openTab']) p[f] = () => {};
  return { p, S, asked };
}
const quiet = () => {};

test('GeoPackage: every layer, in lat/long, UTM and British National Grid', async () => {
  const { p } = setup(), { layers, bad } = await p.frGpkg(file('features.gpkg')), L = Object.fromEntries(layers.map(l => [l.name, l]));
  assert.equal(bad.length, 0);
  assert.equal(Object.keys(L).sort().join('|'), 'airfields|comms_masts|named_places|transmission lines');
  assert.equal(L.comms_masts.feats[3].x.SITE_NAME, 'Café Mast'); assert.equal(L.comms_masts.feats[0].x.HEIGHT_M, '30.5');
  assert.equal(L.named_places.feats.length, 3003); assert.equal(L.named_places.feats[3002].x.NAME1, 'Place 2999');
  assert.equal(L.named_places.feats[0].x.LOCAL_TYPE, 'Town', 'a row whose text spills over several pages');
  assert.equal(L['transmission lines'].crs, 'British National Grid');
  const c = L['transmission lines'].feats[0].g[0].c; near(c[0][0], -2.1, 1e-4); near(c[1][1], 51.22, 1e-4);
  assert.equal(L['transmission lines'].feats[1].g.length, 2, 'both parts of a multi-line');
  assert.equal(L.airfields.feats[0].g[0].c.length, 2, 'an outline and its hole'); near(L.airfields.feats[0].g[0].c[0][0][1], 51.24, 1e-5);
  const cut = new Blob([fx('features.gpkg').subarray(0, 200000)]); await assert.rejects(p.frGpkg(cut).then(r => { if (r.bad.length) throw new Error(r.bad.join()); }), /damaged or cut short/);
});

test('Shapefiles in a zip: projection, fields, accents, holes', async () => {
  const { p } = setup();
  for (const [z, crs, n] of [['masts_bng', 'British National Grid', 4], ['power_utm', 'UTM zone 30N', 3], ['airfields', 'WGS84 lat/long', 1]]) {
    const { items, bad } = await p.ftScan([{ file: file(z + '.shp.zip'), path: z + '.shp.zip' }], quiet);
    assert.equal(bad.length, 0, JSON.stringify(bad)); assert.equal(items.length, 1); assert.equal(items[0].warn, '');
    const { layers: [L] } = await p.ftRead(items[0], quiet); assert.equal(L.crs, crs); assert.equal(L.feats.length, n);
    if (z === 'masts_bng') { near(L.feats[0].g[0].c[0], -1.9, 1e-4); assert.equal(L.feats[3].x.SITE_NAME, 'Café Mast'); assert.equal(L.feats[1].x.HEIGHT_M, '45'); }
    if (z === 'airfields') assert.equal(L.feats[0].g[0].c.length, 2);
  }
});

test('GeoJSON, line by line too, and clear errors', () => {
  const { p } = setup(), t = fx('masts.geojson').toString(), [L] = p.frGeoJSON(t, 'masts'); assert.equal(L.feats.length, 4); near(L.feats[1].g[0].c[1], 51.25);
  const seq = JSON.parse(t).features.map(f => JSON.stringify(f)).join('\n'); assert.equal(p.frGeoJSON(seq, 'm')[0].feats.length, 4);
  assert.throws(() => p.frGeoJSON('{"a":1}', 'x'), /not GeoJSON/); assert.throws(() => p.frGeoJSON('nope', 'x'), /not valid/);
  assert.throws(() => p.frWkt('PROJCS["Belge_Lambert_1972",GEOGCS["x"]]'), /does not support \(Belge_Lambert_1972\)/);
  assert.equal(p.frWkt('PROJCS["WGS_1984_UTM_Zone_34N",GEOGCS["GCS_WGS_1984"]]').name, 'UTM zone 34N');
  assert.equal(p.frWkt('PROJCS["British_National_Grid",GEOGCS["GCS_OSGB_1936"]]').code, 27700);
  assert.throws(() => p.frFinish('x', [{ x: {}, g: [{ t: 'pt', c: [400000, 150000] }] }], null), /needs its \.prj/);
});

test('layers are recognised, and a mixed folder is sorted out', async () => {
  const { p } = setup(), { layers } = await p.frGpkg(file('features.gpkg')), k = Object.fromEntries(layers.map(l => [l.name, p.ftGuess(l)]));
  assert.equal(k.comms_masts.kind, 'mast'); assert.equal(k.comms_masts.map.name, 'SITE_NAME'); assert.equal(k.comms_masts.map.type, 'TOWER_TYPE');
  assert.equal(k['transmission lines'].kind, 'power'); assert.equal(k['transmission lines'].map.kv, 'VOLTAGE');
  assert.equal(k.airfields.kind, 'air'); assert.equal(k.named_places.kind, 'place'); assert.equal(k.named_places.map.name, 'NAME1');
  const e = n => { const b = new Blob(['x']); b.name = n; return b; }, E = n => ({ file: e(n.split('/').pop()), path: n });
  const r = await p.ftScan([{ file: file('dem_utm30n_deflate.tif'), path: 'h/dem.tif' }, { file: file('features.gpkg'), path: 'f/features.gpkg' }, { file: file('overlay.kml'), path: 'overlay.kml' },
    E('h/n51.dt2'), E('x.gdb/a01.gdbtable'), E('x.gdb/a02.gdbtable'), E('old/roads.dbf'), E('readme.txt'), E('h/dem.tfw')], quiet);
  assert.equal(r.items.map(i => i.t).join(), 'tif,gpkg,kml'); assert.match(r.items[1].d, /4 layers: comms_masts/);
  assert.equal(r.bad.length, 3); assert.match(r.bad.map(b => b.w).join('|'), /Geodatabase.*DTED.*\.shp is missing/);
});

test('EM IPB uses your layers, fills only the gaps from OpenStreetMap, and says what it has no data for', async () => {
  const { p, asked } = setup(); p.ipb = { ...p.IPB0(), osm: true };
  const scan = await p.ftScan([{ file: file('features.gpkg'), path: 'features.gpkg' }], quiet), r = await p.ftImport(scan.items, quiet);
  assert.equal(r.done.length, 4); assert.equal(r.bad.length, 0);
  const o = await p.ftOwn();
  assert.equal(o.tx.length, 2); assert.equal(o.bc[0].name, 'Charlie TV'); assert.equal(o.rd[0].name, 'Café Mast', 'split by the type field');
  assert.equal(o.af[0].mil, true); assert.equal(o.pl.map(l => l.kv).join(), '400,132,132'); assert.equal(o.low, 1, 'the 33 kV line is left out');
  await p.ftImport((await p.ftScan([{ file: file('power_utm.shp.zip'), path: 'power_utm.shp.zip' }], quiet)).items, quiet);
  assert.equal((await p.ftOwn()).pl.length, 3, 'the same lines from a second file count once'); await p.ftRemove(p.ftList().find(f => f.name === 'power_utm').id, true);
  assert.equal(p.ftNeed(o), false);
  const R = { towns: [], sites: [], areas: [] }; await p.ipbOsmLoad(R); assert.equal(R.osm.st, 'ok'); assert.equal(asked.length, 0, 'nothing left to ask for');
  assert.match(p.ipbOsmHtml(R), /from your own data/); assert.ok(!/OpenStreetMap/.test(p.ipbOsmHtml(R)));
  // Without the power lines layer, and with the switch on: no request, and power lines are "no data", not zero.
  await p.ftSet(p.ftList().find(f => f.kind === 'power').id, { kind: 'off' }); p.MYDATA = true;
  const Q = { towns: [], sites: [], areas: [] }; await p.ipbOsmLoad(Q); assert.equal(asked.length, 0); assert.match(p.ipbOsmHtml(Q), /<b>No data<\/b> for power lines/);
  p.MYDATA = false; const S = { towns: [], sites: [], areas: [] }; await p.ipbOsmLoad(S); assert.ok(asked.length > 0 && asked.every(u => u.includes('overpass'))); assert.equal(S.osm.tx.length, 2, 'yours still show if OpenStreetMap fails'); assert.match(p.ipbOsmHtml(S), /Try again/);
});

test('place search looks in your place names; choices are remembered; importing again replaces', async () => {
  const { p } = setup(), imp = async () => p.ftImport((await p.ftScan([{ file: file('features.gpkg'), path: 'features.gpkg' }], quiet)).items, quiet); await imp();
  assert.equal((await p.ftFind('amesbury'))[0].n, 'Amesbury'); assert.equal((await p.ftFind('lark'))[0].n, 'Larkhill');
  assert.equal((await p.ftFind('Place 2999')).length, 1); assert.equal((await p.ftFind('Place 2999', p.aoBox())).length, 0, 'outside the area'); assert.equal((await p.ftFind('zzz')).length, 0);
  await p.ftSet(p.ftList().find(f => f.name === 'comms_masts').id, { kind: 'radar' });
  const r = await imp(); assert.equal(p.ftList().length, 4); assert.ok(r.done.every(f => f.re)); assert.equal(p.ftList().find(f => f.name === 'comms_masts').kind, 'radar');
  for (const f of p.ftList()) await p.ftRemove(f.id, true); await imp(); assert.equal(p.ftList().find(f => f.name === 'comms_masts').kind, 'radar', 'remembered for the same layout');
});

test('voltages in the usual styles, and an overlay layer goes to the Overlays panel and back', async () => {
  const { p } = setup(); for (const [v, k] of [['400kV', 400], ['132000', 132], ['275;132', 275], ['33 kV', 33], ['400,000 V', 400], ['', 0], ['unknown', 0]]) assert.equal(p.ftKv(v), k, v);
  const s = await p.ftScan([{ file: file('overlay.kmz'), path: 'overlay.kmz' }], quiet), r = await p.ftImport(s.items, quiet);
  assert.equal(r.done[0].kind, 'overlay'); assert.equal(p.olList().length, 1); assert.equal((await p.olData(p.olList()[0].id)).feats.length, 5);
  await p.olRemove(p.olList()[0].id); assert.equal(p.ftList()[0].kind, 'off');
  await p.ftSet(r.done[0].id, { kind: 'overlay' }); assert.equal(p.olList().length, 1); await p.ftRemove(r.done[0].id, true); assert.equal(p.olList().length, 0); assert.equal(p.ftList().length, 0);
});
