// Relay finder: finds the hill that sees over a ridge, and wires up the new relay node.
import test from 'node:test';
import assert from 'node:assert/strict';
import { loadPlanner } from './load.mjs';

import fs from 'node:fs';
import path from 'node:path';
import { root } from './load.mjs';
// The whole page, in order, because adding a relay uses the station editor's helpers.
const F = [...fs.readFileSync(path.join(root, 'index.html'), 'utf8').matchAll(/<script src="js\/([\w-]+)\.js"><\/script>/g)].map(m => m[1]);
const tr = (id, net, f, h, aim) => ({ id, net, band: 'trunk', f, p: 1, g: 20, s: -85, h, az: 0, bw: 20, fb: 20, aim });

// 100 km area, flat ground at 0 m. A (15 km) and B (85 km) are 70 km apart, far beyond the radio horizon of 18 m masts.
// A flat-ground relay half way still fails (each 35 km leg grazes the horizon). A 200 m hill 8 km north of the
// line sees both ends, so it is the only working relay site.
function setup({ hill = true } = {}) {
  const p = loadPlanner(F);
  p.apply({ v: 4, set: { areaKm: 100, model: 'los' }, phases: [{ id: 1, name: 'P1' }], ph: 1, AO: { lat: 51.22, lon: -1.85 }, st: [
    { id: 1, name: 'TN West', role: 'trunk', x: 15000, y: 50000, radios: [tr(1, 'W-E', 4500, 10, 2)] },
    { id: 2, name: 'TN East', role: 'trunk', x: 85000, y: 50000, radios: [tr(2, 'W-E', 4500, 10, 1)] },
  ] });
  p.setConsts(100); p.MSET = 'los'; p.elev.fill(0); p.clut.fill(0);
  const T = p.T, cell = 100; // m per terrain cell at 100 km
  if (hill) for (let r = 0; r < T; r++) for (let c = 0; c < T; c++) {
    const d = Math.hypot(c * cell + 50 - 50000, r * cell + 50 - 42000);
    if (d < 2000) p.elev[r * T + c] = 200 * (1 - d / 2000) ** 0.5;
  }
  p.aimAll();
  const [L] = p.trunkLinks();
  return { p, A: L.A, B: L.B };
}

test('the direct link is blocked and no mast up to 18 m fixes it', () => {
  const { p, A, B } = setup();
  assert.ok(!p.tlinkEval(A, B, 18, 18).good);
  assert.equal(p.mastFind(A, B, 18), null);
});

test('the relay is found on the hill, and both legs work within 18 m', async () => {
  const { p, A, B } = setup();
  assert.ok(!p.relayEval(A, B, 50000, 50000, 18).ok, 'a flat-ground relay half way should not work');
  const res = await p.relayFind(A, B, 18);
  assert.ok(res.top.length >= 1, 'no relay found');
  for (const t of res.top) assert.ok(Math.hypot(t.x - 50000, t.y - 42000) < 2000, `site at ${t.x}, ${t.y} is off the hill`);
  const t = res.top[0];
  assert.ok(t.f1 && t.f2, 'lowest masts missing');
  for (const f of [t.f1, t.f2]) { assert.ok(f.good); assert.ok(f.hA <= 18 && f.hB <= 18); }
});

test('with no hill, no relay site is offered', async () => {
  const { p, A, B } = setup({ hill: false });
  const res = await p.relayFind(A, B, 18);
  assert.equal(res.top.length, 0);
});

test('adding the relay splits the link into two working, pointed legs on different frequencies', async () => {
  const { p, A, B } = setup();
  const res = await p.relayFind(A, B, 18);
  const t = res.top[0];
  p.addRelay(A, B, t);
  const relay = p.st.find(s => s.name.startsWith('TN Relay'));
  assert.ok(relay, 'relay node not added');
  assert.equal(relay.radios.length, 2);
  const L = p.trunkLinks();
  assert.equal(L.length, 2, 'should now be two links');
  const fs = new Set(L.map(l => l.A.f));
  assert.equal(fs.size, 2, 'the two legs must use different frequencies');
  for (const l of L) {
    assert.ok(l.A.aim === l.B.site.id && l.B.aim === l.A.site.id, `${l.A.net}: dishes not pointed at each other`);
    assert.ok(p.tlinkEval(l.A, l.B, +l.A.h, +l.B.h).good, `${l.A.net} does not work at the masts set`);
    assert.ok(l.A.h <= 18 && l.B.h <= 18);
  }
});
