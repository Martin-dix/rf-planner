// Export: ZIP/KMZ writer, GeoTIFF writer, outlines, lat/long re-fitting and KML text.
import test from 'node:test';
import assert from 'node:assert/strict';
import zlib from 'node:zlib';
import { loadPlanner } from './load.mjs';

const F = ['core', 'engine', 'geo', 'terrain', 'state', 'trunk', 'export'];
const near = (a, b, tol, msg) => assert.ok(Math.abs(a - b) <= tol, `${msg ?? ''} expected ${b} ± ${tol}, got ${a}`);

// Minimal ZIP reader: walks the central directory and returns name → bytes, checking each CRC.
function unzip(buf) {
  const dv = new DataView(buf.buffer, buf.byteOffset, buf.byteLength);
  let e = buf.length - 22; while (dv.getUint32(e, true) !== 0x06054b50) e--;
  const n = dv.getUint16(e + 10, true); let p = dv.getUint32(e + 16, true); const out = {};
  for (let i = 0; i < n; i++) {
    assert.equal(dv.getUint32(p, true), 0x02014b50, 'central header');
    const crc = dv.getUint32(p + 16, true), size = dv.getUint32(p + 20, true), nl = dv.getUint16(p + 28, true), off = dv.getUint32(p + 42, true);
    const name = Buffer.from(buf.subarray(p + 46, p + 46 + nl)).toString('utf8');
    assert.equal(dv.getUint32(off, true), 0x04034b50, 'local header');
    const ln = dv.getUint16(off + 26, true), data = buf.subarray(off + 30 + ln, off + 30 + ln + size);
    assert.equal(zlib.crc32(data), crc, `CRC of ${name}`);
    out[name] = data; p += 46 + nl;
  }
  return out;
}

test('CRC-32 matches Node’s zlib', () => {
  const p = loadPlanner(F);
  for (const s of ['', 'a', 'RF coverage planner', 'x'.repeat(10000)]) assert.equal(p.crc32(new TextEncoder().encode(s)), zlib.crc32(s));
});

test('KMZ archive: files come back intact, doc.kml first, UTF-8 names', () => {
  const p = loadPlanner(F);
  const png = new Uint8Array(3000).map((_, i) => i * 7);
  const z = p.zipStore([{ name: 'doc.kml', data: '<kml>Grid ↔ ok</kml>' }, { name: 'layers/0.png', data: png }, { name: 'icons/hq-HQ.png', data: new Uint8Array([1, 2, 3]) }]);
  const f = unzip(z);
  assert.deepEqual(Object.keys(f), ['doc.kml', 'layers/0.png', 'icons/hq-HQ.png']);
  assert.equal(Buffer.from(f['doc.kml']).toString('utf8'), '<kml>Grid ↔ ok</kml>');
  assert.deepEqual([...f['layers/0.png']], [...png]);
});

test('GeoTIFF: size, data, WGS84 georeferencing and nodata tags', () => {
  const p = loadPlanner(F);
  const w = 4, h = 3, vals = Float32Array.from({ length: w * h }, (_, i) => i - 5.5), b = { n: 51.5, s: 51.2, e: -1.4, w: -2.0 };
  const t = p.tiffF32(w, h, vals, b, -9999), dv = new DataView(t.buffer, t.byteOffset, t.byteLength);
  assert.equal(dv.getUint16(0, true), 0x4949); assert.equal(dv.getUint16(2, true), 42);
  const ifd = dv.getUint32(4, true), n = dv.getUint16(ifd, true), tags = {};
  for (let i = 0; i < n; i++) { const o = ifd + 2 + 12 * i; tags[dv.getUint16(o, true)] = { type: dv.getUint16(o + 2, true), count: dv.getUint32(o + 4, true), v: dv.getUint32(o + 8, true), o: o + 8 }; }
  assert.equal(tags[256].v, w); assert.equal(tags[257].v, h); assert.equal(tags[258].v & 0xffff, 32); assert.equal(tags[339].v & 0xffff, 3, 'float samples');
  const data = new Float32Array(t.buffer.slice(t.byteOffset + tags[273].v, t.byteOffset + tags[273].v + w * h * 4));
  assert.deepEqual([...data], [...vals]);
  const scale = [0, 1].map(i => dv.getFloat64(tags[33550].v + 8 * i, true));
  near(scale[0], 0.15, 1e-12, 'pixel width'); near(scale[1], 0.1, 1e-12, 'pixel height');
  const tie = [3, 4].map(i => dv.getFloat64(tags[33922].v + 8 * i, true));
  assert.deepEqual(tie, [-2.0, 51.5], 'top-left corner');
  const keys = Array.from({ length: tags[34735].count }, (_, i) => dv.getUint16(tags[34735].v + 2 * i, true));
  const key = id => { for (let i = 4; i < keys.length; i += 4) if (keys[i] === id) return keys[i + 3]; };
  assert.equal(key(1024), 2, 'geographic model'); assert.equal(key(2048), 4326, 'WGS 84');
  const nd = Buffer.from(t.subarray(tags[42113].v, tags[42113].v + tags[42113].count - 1)).toString();
  assert.equal(nd, '-9999');
});

test('outlines: a square region gives one closed ring with four corners', () => {
  const p = loadPlanner(F);
  const n = 10, cat = new Int32Array(n * n).fill(-1);
  for (let y = 2; y < 6; y++) for (let x = 3; x < 8; x++) cat[y * n + x] = 0;
  const o = p.outlines(cat, n).get(0);
  assert.equal(o.length, 1, 'one ring');
  const ring = o[0];
  assert.deepEqual(ring[0], ring[ring.length - 1], 'closed');
  const corners = new Set(ring.map(q => q.join(',')));
  for (const c of ['3,2', '8,2', '8,6', '3,6']) assert.ok(corners.has(c), `corner ${c}`);
  assert.equal(ring.length, 5, 'straight sides simplified away');
});

test('outlines: two separate regions and a hole give three rings', () => {
  const p = loadPlanner(F);
  const n = 12, cat = new Int32Array(n * n).fill(-1);
  for (let y = 1; y < 6; y++) for (let x = 1; x < 6; x++) cat[y * n + x] = 0;
  for (const [x, y] of [[3, 3], [4, 3], [3, 4], [4, 4]]) cat[y * n + x] = -1; // 2 × 2 hole
  for (let y = 8; y < 10; y++) for (let x = 8; x < 11; x++) cat[y * n + x] = 0;
  assert.equal(p.outlines(cat, n).get(0).length, 3);
});

test('lat/long box contains the whole area, and re-fitted cells land on the right area cells', () => {
  const p = loadPlanner(F);
  for (const km of [50, 300]) {
    p.setConsts(km);
    const b = p.llBox();
    for (const [x, y] of [[0, 0], [p.AREA, 0], [0, p.AREA], [p.AREA, p.AREA], [p.AREA / 2, p.AREA / 2]]) {
      const [la, lo] = p.xy2ll(x, y);
      assert.ok(la <= b.n + 1e-9 && la >= b.s - 1e-9 && lo <= b.e + 1e-9 && lo >= b.w - 1e-9, `corner ${x},${y} outside box at ${km} km`);
    }
    const w = 300, h = 200, ix = p.refit(b, w, h);
    let inside = 0;
    for (let j = 0; j < h; j += 17) for (let i = 0; i < w; i += 13) {
      const k = ix[j * w + i]; if (k < 0) continue; inside++;
      const lat = b.n - (j + 0.5) * (b.n - b.s) / h, lon = b.w + (i + 0.5) * (b.e - b.w) / w, [x, y] = p.ll2xy(lat, lon);
      assert.equal(k, Math.floor(y / p.RCS) * p.R + Math.floor(x / p.RCS));
    }
    assert.ok(inside > 50);
  }
});

test('KML text: names are escaped, colours are aabbggrr, points are lon,lat', () => {
  const p = loadPlanner(F);
  assert.equal(p.kx('1 Bde <Main> & "Rear"'), '1 Bde &lt;Main&gt; &amp; &quot;Rear&quot;');
  assert.equal(p.kcd('a]]>b'), '<![CDATA[a]]]]><![CDATA[>b]]>');
  assert.equal(p.kcol(29, 138, 67), 'ff438a1d');
  p.setConsts(50);
  const [lo, la] = p.kpt(25000, 25000).split(',').map(Number);
  near(la, p.AO.lat, 1e-5); near(lo, p.AO.lon, 1e-5);
});

test('outlines: single-cell specks are dropped', () => {
  const p = loadPlanner(F);
  const n = 8, cat = new Int32Array(n * n).fill(-1);
  cat[1 * n + 1] = 0; cat[5 * n + 5] = 0;
  for (let y = 3; y < 6; y++) for (let x = 0; x < 3; x++) cat[y * n + x] = 1;
  const o = p.outlines(cat, n);
  assert.equal(o.get(0).length, 0, 'specks gone');
  assert.equal(o.get(1).length, 1, 'real area kept');
});
