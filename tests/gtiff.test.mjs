// The GeoTIFF reader, against small files written by tifffile (tests/fixtures/make.py), and its decoders.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { loadPlanner, root } from './load.mjs';

function setup() {
  const p = loadPlanner(['core', 'engine', 'mydata', 'geo', 'terrain', 'state', 'gtiff']), S = p.sandbox;
  Object.assign(S, { Blob, Response, DecompressionStream });
  return p;
}
const file = n => new Blob([fs.readFileSync(path.join(root, 'tests', 'fixtures', n))]);
const near = (a, b, tol, msg) => assert.ok(Math.abs(a - b) <= tol, `${msg}: ${a} vs ${b}`);

test('elevation in UTM 30N, Deflate with predictor, tiled, with an overview', async () => {
  const p = setup(), g = await p.gtOpen(file('dem_utm30n_deflate.tif'));
  assert.equal(g.crs.name, 'UTM zone 30N'); assert.equal(g.levels.length, 2); assert.equal(g.L0.w, 200);
  near(p.gtRes(g), 30, 1e-6, 'pixel size');
  // Pixel centres: height = 100 + 2*col + row.
  const px = [10.5, 150.5, 199.5, 0.5], py = [20.5, 99.5, 149.5, 0.5];
  const v = await p.gtSample(g, g.L0, px, py);
  assert.deepEqual([...v].slice(0, 3), [100 + 2 * 10 + 20, 100 + 2 * 150 + 99, 100 + 2 * 199 + 149]);
  assert.ok(isNaN(v[3]), 'the nodata value reads as missing');
  // Round trip through lat/long: a point's pixel comes back where it started.
  const [X, Y] = g.aff.fwd(50.5, 60.5), [la, lo] = g.crs.inv(X, Y), [i, j] = p.gtPix(g, la, lo);
  near(i, 50.5, 1e-3, 'col'); near(j, 60.5, 1e-3, 'row');
  // The overview is picked for coarse resolutions and gives the same heights at its own pixel centres.
  const L = p.gtLevel(g, 60); assert.equal(L.w, 100);
  const o = await p.gtSample(g, L, [21], [41]); assert.equal(o[0], 100 + 2 * 20 + 40);
});

test('clutter in British National Grid, striped', async () => {
  const p = setup(), g = await p.gtOpen(file('clut_bng_strips.tif'));
  assert.equal(g.crs.name, 'British National Grid'); assert.equal(g.L0.tiled, false);
  const v = await p.gtSample(g, g.L0, [5.5, 45.5, 85.5, 125.5], [5.5, 60.5, 119.5, 30.5]);
  assert.deepEqual([...v], [0, 10, 50, 80]);
  const b = p.gtBox(g); assert.ok(b[0] > 51.2 && b[2] < 51.26 && b[1] > -2.01 && b[3] < -1.94, `box ${b}`);
});

test('elevation in WGS84 lat/long, float32, big-endian BigTIFF', async () => {
  const p = setup(), g = await p.gtOpen(file('dem_ll_float_bigtiff.tif'));
  assert.equal(g.crs.name, 'WGS84 lat/long');
  const [i, j] = p.gtPix(g, 51.4705, -1.9405); near(i, 59.5, 1e-6, 'col'); near(j, 29.5, 1e-6, 'row');
  const v = await p.gtSample(g, g.L0, [i, 0.2], [j, 0.2], { bilinear: true });
  near(v[0], 50.5 + 59, 1e-4, 'height'); near(v[1], 50.5, 1e-4, 'edge');
  near(p.gtRes(g), Math.sqrt(0.001 * p.mLon(51.47) * 0.001 * p.mLat(51.47)), 0.5, 'pixel size in metres');
});

test('map: RGB pixels come out as RGBA', async () => {
  const p = setup(), g = await p.gtOpen(file('map_ll_rgb.tif'));
  const t = await p.gtTileRGBA(g, g.L0, 0), t2 = await p.gtTileRGBA(g, g.L0, 1);
  assert.deepEqual([...t.rgba.slice(0, 4)], [200, 30, 30, 255]); assert.deepEqual([...t2.rgba.slice(0, 4)], [30, 30, 200, 255]);
});

test('LZW and PackBits strips made by libtiff decode exactly', () => {
  const p = setup(), ref = [...Array(20000)].map((_, i) => ((i * 7 + (i >> 5)) % 251) & (i % 300 < 150 ? 255 : 3));
  const lzw = p.gtLZW(new Uint8Array(fs.readFileSync(path.join(root, 'tests', 'fixtures', 'strip_lzw.bin'))), 20000);
  assert.deepEqual([...lzw], ref);
  const pb = p.gtPackBits(new Uint8Array(fs.readFileSync(path.join(root, 'tests', 'fixtures', 'strip_packbits.bin'))));
  assert.deepEqual([...pb], ref);
  assert.deepEqual([...p.gtPackBits(new Uint8Array([2, 1, 2, 3, 0xfd, 9, 0x80, 7]))], [1, 2, 3, 9, 9, 9, 9]);
});

test('files that are not GeoTIFFs, or use an unknown coordinate system, are refused clearly', async () => {
  const p = setup();
  await assert.rejects(p.gtOpen(new Blob(['hello world, not a tiff'])), /not a TIFF/);
  const plain = fs.readFileSync(path.join(root, 'icons', 'icon-192.png'));
  await assert.rejects(p.gtOpen(new Blob([plain])), /not a TIFF/);
  assert.throws(() => p.gtCRS({ 34735: [1, 1, 0, 2, 1024, 0, 1, 1, 3072, 0, 1, 2154] }), /EPSG 2154/);
});
