// Offline areas: the tiles an area needs, and packing an area into a file and back.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { loadPlanner, root } from './load.mjs';

const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const scripts = [...html.matchAll(/<script src="js\/([\w-]+)\.js"><\/script>/g)].map(m => m[1]);

function setup() {
  const p = loadPlanner(scripts), S = p.sandbox, stores = new Map();
  // A small stand-in for the browser's Cache Storage.
  S.caches = { open: async n => { if (!stores.has(n)) stores.set(n, new Map()); const m = stores.get(n);
    return { put: async (u, r) => { m.set(typeof u === 'string' ? u : u.url, new Uint8Array(await r.arrayBuffer())); },
      match: async u => { const b = m.get(typeof u === 'string' ? u : u.url); return b ? new Response(b, { headers: { 'Content-Type': 'image/png' } }) : undefined; },
      delete: async u => m.delete(u), keys: async () => [...m.keys()].map(url => ({ url })) }; } };
  S.Response = Response; S.Blob = Blob; S.location = { origin: 'https://rfplanner.uk' }; S.window = S;
  return { p, stores };
}

test('an area asks for the same terrain and land-cover tiles as loading it does', () => {
  const { p } = setup();
  for (const km of [50, 100, 300]) {
    p.setConsts(km); p.AO = { lat: 51.22, lon: -1.85, name: '' };
    const { urls, box } = p.areaTiles(51.22, -1.85, km), b2 = p.aoBox();
    box.forEach((v, i) => assert.ok(Math.abs(v - b2[i]) < 1e-9, `box ${i} at ${km} km`));
    const zt = Math.max(8, Math.min(12, 12 - Math.round(Math.log2(km * 1000 / 50000))));
    assert.ok(urls.some(u => u.includes(`/terrarium/${zt}/`)), `terrain zoom ${zt} at ${km} km`);
    assert.ok(urls.some(u => u.startsWith('https://mapproxy.terrascope.be/mapproxy/wmts/esa-worldcover-map-10m-2021-v2_map/webmercator/')), 'land cover tiles from the current Terrascope address');
    const lc = urls.find(u => u.includes('worldcover')); assert.match(lc, /\/webmercator\/\d\d\/\d+\/\d+\.png$/, 'two-digit zoom, then column and row');
    assert.ok(urls.length > 4 && urls.length < 400, `${urls.length} tiles at ${km} km`);
  }
});

test('map tiles are matched to an area by position', () => {
  const { p } = setup();
  const box = [51.0, -2.2, 51.45, -1.5], z = 12, n = 2 ** z;
  const x = Math.floor((-1.85 + 180) / 360 * n), y = Math.floor((1 - Math.log(Math.tan(51.22 * Math.PI / 180) + 1 / Math.cos(51.22 * Math.PI / 180)) / Math.PI) / 2 * n);
  assert.ok(p.areaMapTileIn(`https://a.tile.opentopomap.org/${z}/${x}/${y}.png`, box));
  assert.ok(!p.areaMapTileIn(`https://a.tile.opentopomap.org/${z}/${x + 200}/${y}.png`, box));
  assert.ok(p.areaMapTileIn(`https://tiles.maps.eox.at/wmts/1.0.0/s2cloudless_3857/default/g/${z}/${y}/${x}.jpg`, box), 'EOX puts y before x');
});

test('an area packs into a file and imports back on another device', async () => {
  const { p, stores } = setup();
  const urls = ['https://s3.amazonaws.com/elevation-tiles-prod/terrarium/11/1012/681.png', 'https://services.terrascope.be/wmts/v2?TileCol=1&TileRow=2'];
  const c = await p.sandbox.caches.open('rf-areas');
  await c.put(urls[0], new Response(new Uint8Array([1, 2, 3, 4, 5])));
  await c.put(urls[1], new Response(new Uint8Array([9, 8, 7])));
  await c.put('https://rfplanner.uk/_area/abc1/osm.json', new Response('{"elements":[{"type":"node","id":1}]}'));
  const box = [51.0, -2.2, 51.45, -1.5];
  p.areasStore([{ id: 'abc1', name: 'Salisbury Plain', lat: 51.22, lon: -1.85, km: 50, box, at: 1, urls, osm: true, fail: 0, bytes: 8 }]);
  let saved = null; p.areaSaveBlob = async (b, fn) => { saved = { b, fn }; return fn; };
  await p.areaExport('abc1');
  assert.equal(saved.fn, 'Salisbury Plain area.rfarea');
  // Another device: nothing stored yet.
  stores.clear(); p.areasStore([]);
  const a = await p.areaImport({ name: saved.fn, arrayBuffer: () => saved.b.arrayBuffer() });
  assert.ok(a, 'imported');
  assert.equal(a.name, 'Salisbury Plain'); assert.equal(a.km, 50); assert.equal(a.osm, true); assert.deepEqual([...a.urls], urls);
  const c2 = await p.sandbox.caches.open('rf-areas');
  assert.deepEqual([...new Uint8Array(await (await c2.match(urls[0])).arrayBuffer())], [1, 2, 3, 4, 5]);
  const o = await p.areaOsmFor([51.1, -2.0, 51.3, -1.7]);
  assert.equal(o.name, 'Salisbury Plain'); assert.equal(o.elements.length, 1);
  assert.equal(await p.areaOsmFor([52.1, -2.0, 52.3, -1.7]), null, 'a box outside the area has no saved infrastructure');
});

test('a file that is not a pack is refused', async () => {
  const { p } = setup();
  const bad = new Blob(['{"not":"a pack"}']);
  assert.equal(await p.areaImport({ name: 'plan.rfarea', arrayBuffer: () => bad.arrayBuffer() }), null);
  assert.equal(p.areasList().length, 0);
});
