// Bulk edit radios: one band at a time, only the ticked values, never enemy stations, with Undo.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { loadPlanner, root } from './load.mjs';

const F = [...fs.readFileSync(path.join(root, 'index.html'), 'utf8').matchAll(/<script src="js\/([\w-]+)\.js"><\/script>/g)].map(m => m[1]);
const radio = (id, extra) => ({ id, net: 'Bde cmd', band: 'vhf', f: 50, p: 50, g: 0, s: -116, h: 4, az: 0, bw: 360, fb: 20, ...extra });
function setup() {
  const p = loadPlanner(F);
  p.apply({ v: 4, set: {}, phases: [{ id: 1, name: 'P1' }], ph: 1, AO: { lat: 51.22, lon: -1.85 }, st: [
    { id: 1, name: 'Main', role: 'hq', x: 20000, y: 20000, radios: [radio(1, { p: 20 }), radio(2, { net: 'HCDR', band: 'hcdr', f: 300, p: 20, g: 3, s: -100, h: 6 })] },
    { id: 2, name: 'Recce', role: 'unit', x: 30000, y: 20000, radios: [radio(3, { net: 'Recce net' })] },
    { id: 3, name: 'Relay', role: 'rebro', x: 25000, y: 25000, radios: [radio(4)] },
    { id: 4, name: 'DF', role: 'df', x: 40000, y: 40000, radios: [radio(5)] },
  ] });
  return p;
}
const val = (p, sid, rid, k) => p.byId(sid).radios.find(r => r.id === rid)[k];

test('only friendly radios on the chosen band change, and only the ticked values', () => {
  const p = setup();
  assert.equal(p.bkBands().join(','), 'vhf,hcdr', 'bands in the plan, enemy left out');
  p.bk.band = 'vhf'; p.bk.on = { h: true }; p.bk.v = { h: 8, p: 99 };
  assert.equal(p.bkPick().length, 3, 'three friendly VHF radios');
  assert.equal(p.bkChanges().length, 3);
  p.bkApply();
  for (const [s, r] of [[1, 1], [2, 3], [3, 4]]) assert.equal(val(p, s, r, 'h'), 8);
  assert.equal(val(p, 1, 1, 'p'), 20, 'power not ticked, so kept');
  assert.equal(val(p, 1, 2, 'h'), 6, 'HCDR radio untouched');
  assert.equal(val(p, 4, 5, 'h'), 4, 'enemy DF untouched');
  p.bkUndoIt();
  for (const [s, r] of [[1, 1], [2, 3], [3, 4]]) assert.equal(val(p, s, r, 'h'), 4, 'undo puts masts back');
});

test('net and station-type filters narrow it, and radios already at the value are not counted', () => {
  const p = setup();
  p.bk.band = 'vhf'; p.bk.on = { p: true }; p.bk.v = { p: 50 };
  assert.equal(p.bkChanges().length, 1, 'only Main is not already 50 W');
  p.bk.net = 'Recce net'; p.bk.v = { p: 5 };
  assert.equal(p.bkChanges().map(x => x.s.name).join(), 'Recce');
  p.bk.net = ''; p.bk.roles = new p.sandbox.Set(['hq', 'unit']);
  assert.equal(p.bkChanges().map(x => x.s.name).join(), 'Main,Recce', 'rebro left out');
  p.bk.on = { p: true, s: true }; p.bk.v = { p: '', s: -110 };
  assert.equal(p.bkVal('p'), null, 'an empty box changes nothing'); assert.equal(p.bkVal('s'), -110);
});

test('band defaults fill every value from the band preset', () => {
  const p = setup();
  p.bk.band = 'hcdr'; p.bk.on = {}; p.bkDefaults();
  assert.equal(`${p.bk.v.p},${p.bk.v.h},${p.bk.v.g},${p.bk.v.s}`, '20,6,3,-100');
  assert.ok(p.bk.on.p && p.bk.on.h && p.bk.on.g && p.bk.on.s);
});

test('duplicating a radio: new id, below the original on the same station; trunk copies lose their link', () => {
  const p = setup();
  const main = p.byId(1), recce = p.byId(2);
  const n0 = main.radios.length, c = p.dupRadio(main.radios[0], main, main);
  assert.equal(main.radios.length, n0 + 1); assert.equal(main.radios[1].id, c.id, 'placed straight below');
  assert.notEqual(c.id, main.radios[0].id); assert.equal(c.p, 20); assert.equal(c.net, 'Bde cmd');
  c.p = 5; assert.equal(main.radios[0].p, 20, 'a real copy, not the same object');
  const t = { id: 99, net: 'T', band: 'tb4', f: 4700, p: 5, g: 30, s: -90, h: 15, az: 80, bw: 20, fb: 30, lk: 77, lo: 1, fl: 1, aim: 2 };
  main.radios.push(t);
  const ct = p.dupRadio(t, main, recce);
  assert.equal(recce.radios.at(-1).id, ct.id, 'added to the other station');
  assert.equal(ct.lk, undefined); assert.equal(ct.lo, undefined); assert.equal(ct.fl, undefined);
  assert.equal(ct.f, p.BANDS.tb4.f, 'band default until Assign frequencies');
  assert.equal(ct.aim, undefined, 'a station cannot point at itself');
  assert.equal(t.lk, 77, 'original link untouched');
});

test('duplicating a station: new ids, unique name, moved by the tap in every phase, trunk radios unlinked', () => {
  const p = setup();
  const s = p.byId(1);
  s.pos = { 1: [20000, 20000] };
  s.radios.push({ id: 50, net: 'T', band: 'tb4', f: 4700, p: 5, g: 30, s: -90, h: 15, az: 80, bw: 20, fb: 30, lk: 77, lo: 1 });
  const n0 = p.st.length, c = p.dupStation(s, 21000, 19500);
  assert.equal(p.st.length, n0 + 1);
  assert.equal(c.name, 'Main copy'); assert.equal(p.dupStation(s, 22000, 19000).name, 'Main copy 2');
  assert.notEqual(c.id, s.id); assert.equal(c.role, 'hq');
  assert.equal(c.x, 21000); assert.equal(c.pos[1].join(), '21000,19500');
  assert.equal(c.radios.length, s.radios.length);
  assert.ok(c.radios.every(r => !s.radios.some(q => q.id === r.id)), 'every radio has a new id');
  const t = c.radios.find(r => r.band === 'tb4');
  assert.equal(t.lk, undefined); assert.equal(s.radios.find(r => r.id === 50).lk, 77, 'original untouched');
});
