// Overlays: KML and KMZ from C2 systems and GIS are read into folders and features with their styles.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { loadPlanner, root } from './load.mjs';

const F = [...fs.readFileSync(path.join(root, 'index.html'), 'utf8').matchAll(/<script src="js\/([\w-]+)\.js"><\/script>/g)].map(m => m[1]);
const fx = n => { const b = fs.readFileSync(path.join(root, 'tests/fixtures', n)); return b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength); };

for (const file of ['overlay.kml', 'overlay.kmz']) test(`${file}: folders, features, styles, symbols and skipped network links`, async () => {
  const p = loadPlanner(F);
  const D = await p.olParse(file, fx(file));
  assert.equal(D.folders.map(f => f.n).join('|'), 'Control measures|Phase lines|Units');
  assert.equal(D.folders[1].p, 0, 'Phase lines sits inside Control measures');
  assert.equal(D.feats.length, 5);
  const by = n => D.feats.find(f => f.n === n);
  const pl = by('PL APPLE');
  assert.equal(pl.g[0].t, 'ln'); assert.equal(pl.g[0].c.length, 3); assert.equal(pl.f, 1);
  assert.equal(`${pl.s.lc.r},${pl.s.lc.g},${pl.s.lc.b}`, '255,0,0', 'KML aabbggrr colour read as red'); assert.equal(pl.s.lw, 3);
  const bd = by('Bde boundary & AO');
  assert.equal(bd.g[0].t, 'pg'); assert.equal(bd.g[0].c.length, 2, 'outer ring and one hole');
  assert.ok(Math.abs(bd.s.pc.a - 64 / 255) < 1e-6, 'StyleMap normal style used for the fill');
  assert.match(bd.d, /Valid from H-hr/);
  assert.equal(by('EN Coy').af, 'h', 'hostile from the SIDC'); assert.equal(by('EN Coy').x.Strength, '~120');
  assert.equal(by('Recce sct').af, 'f', 'friend from the CoT type');
  assert.equal(D.skip.net, 1);
  const hq = by('1 RIFLES HQ');
  if (file.endsWith('kmz')) assert.match(D.icons[hq.s.ik], /^data:image\/png;base64,/, 'packed icon kept');
  else assert.equal(hq.s.ik, '', 'a plain KML cannot carry the icon file');
  const b = p.olBox(D);
  assert.equal(b.map(v => +v.toFixed(2)).join(','), '-1.95,51.18,-1.75,51.27');
});

test('XML reader copes with entities, CDATA, comments and prefixes; bad files give a clear reason', async () => {
  const p = loadPlanner(F);
  const X = p.olXml('<?xml version="1.0"?><!-- c --><kml:a x="1 &amp; 2"><b>A &lt; B &#65;</b><c><![CDATA[<i>raw</i>]]></c><d/></kml:a>');
  const a = X.c[0];
  assert.equal(a.n, 'a'); assert.equal(a.a.x, '1 & 2'); assert.equal(a.c[0].t, 'A < B A'); assert.equal(a.c[1].t, '<i>raw</i>'); assert.equal(a.c[2].n, 'd');
  const enc = s => new TextEncoder().encode(s).buffer;
  await assert.rejects(p.olParse('x.kml', enc('<kml><Document><NetworkLink/></Document></kml>')), /network links/);
  await assert.rejects(p.olParse('x.kml', enc('<kml><Document/></kml>')), /no points, lines or areas/);
});
