// "Use only my data": nothing is asked for outside the site, and ground with no height is marked, never treated as sea level.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { loadPlanner, root } from './load.mjs';
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const F = [...html.matchAll(/<script src="js\/([\w-]+)\.js"><\/script>/g)].map(m => m[1]).filter(f => f !== 'boot');

// The page's scripts with a counter on every request, and elevation files stood in for by a function that fills the grid.
function setup({ my = false, dem = null } = {}) {
  const p = loadPlanner(F), S = p.sandbox, asked = [];
  S.fetch = u => { asked.push(String(u)); return Promise.reject(new Error('offline')); };
  S.Image = class { set src(u) { asked.push(u); Promise.resolve().then(() => this.onerror && this.onerror(new Error('offline'))); } };
  p.MYDATA = my;
  if (dem) {
    p.impList = () => [{ id: 'a', name: 'dem.tif', kind: 'dem', box: [-90, -180, 90, 180], res: 30 }];
    p.impCovers = async () => true;
    p.impFill = async kind => { const h = new Uint8Array(p.T * p.T); if (kind === 'dem') for (let k = 0; k < h.length; k++) { const v = dem(k % p.T, Math.floor(k / p.T)); if (v !== null) { p.elev[k] = v; h[k] = 1; } } return h; };
  } else p.impList = () => [];
  return { p, S, asked };
}
const hole = (i, j) => i >= 400 && i < 500 && j >= 400 && j < 500 ? null : 120;

test('a gap inside an elevation file is asked for from the download, and marked if that fails', async () => {
  const { p, asked } = setup({ dem: hole });
  await p.loadTerrain();
  assert.ok(asked.length > 0 && asked.every(u => u.includes('elevation-tiles-prod')), 'the gap is worth a download');
  assert.ok(p.terrainReady);
  assert.equal(p.elev[450 * p.T + 450], 120, 'nearest known height, not sea level');
  assert.equal(p.clut[450 * p.T + 450], 0, 'not water');
  assert.ok(p.missAt(450.5 * p.CS, 450.5 * p.CS)); assert.ok(!p.missAt(300 * p.CS, 300 * p.CS));
  assert.match(p.missWarn(), /No height data for under 1%|No height data for 1%/);
});

test('complete elevation needs no download, and pinholes are closed quietly', async () => {
  const { p, asked } = setup({ dem: (i, j) => i % 50 === 10 && j % 50 === 10 ? null : 80 });
  await p.loadTerrain();
  assert.equal(asked.length, 0); assert.equal(p.elevMiss, null); assert.equal(p.elev[10 * p.T + 10], 80); assert.equal(p.missWarn(), '');
});

test('with the switch on, gaps are marked and nothing is requested', async () => {
  const { p, asked } = setup({ my: true, dem: hole });
  await p.loadTerrain(); await p.loadLandCover();
  assert.ok(p.elevMiss); assert.equal(p.lcArr, null); assert.equal(p.lcState, 'failed');
  assert.equal(await p.areaPlaceName(51, -1), '');
  const R = { towns: [{ x: 1000, y: 1000 }], sites: [], areas: [] };
  await p.ipbNameTowns(R); await p.ipbOsmLoad(R);
  assert.match(p.ipbOsmHtml(R), /does not mean there are none/);
  p.set.layer = 'topo'; assert.equal(p.tileSet(12).length, 0);
  assert.equal(p.bLayer().url, undefined, 'no online map in the area picker');
  assert.equal(asked.length, 0, asked.join());
});

test('with the switch on and no elevation file, terrain fails with the reason', async () => {
  const { p, asked } = setup({ my: true });
  await assert.rejects(p.loadTerrain(), e => /no elevation file has been imported/.test(e.message));
  assert.equal(p.terrainReady, false); assert.equal(asked.length, 0);
});

test('gaps your clutter calls water become level water: sea at 0 m, a lake at its shore', () => {
  const { p } = setup(), T = p.T;
  p.elev.fill(60); p.elevMiss = new Uint8Array(T * T); p.lcArr = new Uint8Array(T * T).fill(30); p.impUsed.clut = 1;
  const box = (i0, j0, n, f) => { for (let j = j0; j < j0 + n; j++) for (let i = i0; i < i0 + n; i++) f(j * T + i, i - i0); };
  box(100, 100, 20, (k, i) => { p.elevMiss[k] = 1; p.lcArr[k] = 80; p.elev[k] = 40 + i; });
  box(300, 300, 20, (k, i) => { p.elevMiss[k] = 1; p.lcArr[k] = 80; p.elev[k] = 1 + i; });
  box(500, 500, 20, k => { p.elevMiss[k] = 1; });
  p.impWater();
  assert.equal(p.elev[110 * T + 110], 40); assert.equal(p.elev[310 * T + 310], 0);
  assert.equal(p.elevMiss[110 * T + 110], 0); assert.equal(p.elevMiss[510 * T + 510], 1, 'dry gaps stay marked');
});

test('reports name your data as the source of the heights', () => {
  const { p } = setup();
  assert.match(p.elevSrcTxt(), /^AWS/);
  p.impUsed.dem = 1; assert.equal(p.elevSrcTxt(), 'your own elevation data');
  p.impUsed.dem = 0.4; assert.match(p.elevSrcTxt(), /40% of the area and AWS/);
});

test('every file that can reach outside checks the switch', () => {
  assert.ok(html.indexOf('Content-Security-Policy') < html.indexOf('fonts.googleapis.com'), 'the block goes in before the fonts');
  for (const f of ['area', 'areas', 'ipb', 'ui', 'mobile', 'geo', 'browse', 'imports'])
    assert.match(fs.readFileSync(path.join(root, 'js', f + '.js'), 'utf8'), /MYDATA|layerOk/, f);
});
