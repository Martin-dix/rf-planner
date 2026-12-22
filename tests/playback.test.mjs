// Playback: DTGs, move schedules with speed, halts and mast set-up, positions over time, and loading the times back.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { loadPlanner, root } from './load.mjs';
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const F = [...html.matchAll(/<script src="js\/([\w-]+)\.js"><\/script>/g)].map(m => m[1]).filter(f => f !== 'boot');
const T0 = Date.UTC(2026, 11, 23, 6, 0), H = 3600e3; // D-day 23 Dec 2026, 0600Z; stored times are offsets from 0000Z on D-day
function plan(p) {
  p.set.pbTz = 0; p.set.pbDday = '2026-12-23'; p.set.pbRel = 0; p.set.pbSpd = 40; p.set.pbU = 0; p.set.pbSet = 15;
  p.phases = [{ id: 1, name: 'Occupy', t: 6 * H }, { id: 2, name: 'Advance', t: 8 * H }]; p.ph = 1;
  const s = { id: 1, name: '2C', role: 'unit', x: 1000, y: 1000, up: 0, pos: { 1: [1000, 1000], 2: [1000 + 16093.44, 1000] }, route: {}, radios: [{ id: 1, net: 'A', band: 'vhf', f: 50, p: 10, g: 0, s: -110, h: 8, az: 0, aim: 0, bw: 360, fb: 20 }] };
  p.st = [s];
  return s;
}

test('DTGs are written and read in the chosen zone suffix', () => {
  const p = loadPlanner(F);
  p.set.pbTz = 0; p.set.pbDday = '2026-12-23'; p.set.pbRel = 0;
  assert.equal(p.pbFmt(T0), '230600Z DEC 26');
  p.set.pbTz = 1;
  assert.equal(p.pbFmt(T0), '230700A DEC 26');
  assert.equal(p.pbParse('230700A DEC 26'), T0);
  assert.equal(p.pbParse('0600Z', T0), T0);
  assert.equal(p.pbParse('07:30', T0), T0 + 30 * 60e3); // no letter: the chosen zone (A)
  assert.equal(p.pbParse('2026-12-23 06:00 Z'), T0);
  assert.equal(p.pbParse(''), null);
  assert.ok(Number.isNaN(p.pbParse('2575Z', T0)));
  assert.ok(Number.isNaN(p.pbParse('nonsense')));
});

test('without a D-day date, times are shown and typed as D-4, D+1 and so on', () => {
  const p = loadPlanner(F);
  p.set.pbTz = 0; p.set.pbDday = '';
  const D = p.pbD();
  assert.equal(p.pbFmt(D + 6 * H), 'D 0600Z');
  assert.equal(p.pbFmt(D - 4 * 24 * H + 14.5 * H), 'D-4 1430Z');
  assert.equal(p.pbParse('D+1 0600Z'), D + 30 * H);
  assert.equal(p.pbParse('d-4 1430'), D - 4 * 24 * H + 14.5 * H);
  p.set.pbTz = 1; // A: D+1 0100A is D 0000Z
  assert.equal(p.pbFmt(D), 'D 0100A');
  assert.equal(p.pbParse('D+1 0030A'), D + 23.5 * H);
  assert.ok(Number.isNaN(p.pbParse('230600Z DEC 26'))); // a real date needs D-day's date
});

test('setting D-day\'s date moves every time with it', () => {
  const p = loadPlanner(F);
  const s = plan(p);
  s.mv = { 2: { dep: 7 * H } };
  p.set.pbDday = '';
  assert.equal(p.pbFmt(p.phT(1)), 'D 0800Z');
  p.set.pbDday = '2026-12-23'; p.set.pbRel = 0;
  assert.equal(p.pbFmt(p.phT(1)), '230800Z DEC 26');
  assert.equal(p.pbFmt(p.pbSched(s, 1).dep), '230700Z DEC 26');
  p.set.pbDday = '2027-01-10';
  assert.equal(p.pbFmt(p.pbSched(s, 1).dep), '100700Z JAN 27');
  p.set.pbRel = 1; // date known, but shown relative
  assert.equal(p.pbFmt(p.pbSched(s, 1).dep), 'D 0700Z');
});

test('a 10-mile move at the default 40 mph takes 15 minutes from the phase start', () => {
  const p = loadPlanner(F);
  const s = plan(p);
  const c = p.pbSched(s, 1);
  assert.equal(c.dep, T0 + 2 * 3600e3);
  assert.ok(Math.abs(c.arr - c.dep - 15 * 60e3) < 1000);
  const mid = p.pbAt(s, c.dep + 7.5 * 60e3);
  assert.equal(mid.state, 'move');
  assert.ok(Math.abs(mid.x - (1000 + 16093.44 / 2)) < 5);
  assert.equal(p.pbAt(s, c.dep - 60e3).x, 1000); // still where it was
  assert.equal(p.pbAt(s, c.arr + 60e3).state, 'static');
});

test('own speed in km/h, an earlier departure and a fixed arrive time', () => {
  const p = loadPlanner(F);
  const s = plan(p);
  s.mv = { 2: { dep: 7 * H, spd: 32.18688, su: 1 } }; // 20 mph in km/h → 30 min
  let c = p.pbSched(s, 1);
  assert.equal(c.early, 3600e3);
  assert.ok(Math.abs(c.arr - c.dep - 30 * 60e3) < 1000);
  s.mv[2].arr = 8 * H; // arrive after an hour: speed follows
  c = p.pbSched(s, 1);
  assert.ok(Math.abs(c.arr - (T0 + 2 * H)) < 1000);
});

test('halts hold the station, and an on-the-move antenna adds mast set-up time', () => {
  const p = loadPlanner(F);
  const s = plan(p);
  s.route = { 2: [[1000 + 8046.72, 1000]] }; // a waypoint halfway
  s.mv = { 2: { halts: [{ w: 1, d: 20, mast: 1 }] } };
  s.radios[0].om = 1; s.radios[0].omh = 2; s.radios[0].omg = 0;
  const c = p.pbSched(s, 1), dep = c.dep;
  // 7.5 min to the halt, 20 min halt (first 15 putting the mast up), 7.5 min on, then 15 min set-up
  assert.ok(Math.abs(c.arr - dep - 35 * 60e3) < 1000);
  assert.ok(Math.abs(c.end - c.arr - 15 * 60e3) < 1000);
  assert.equal(p.pbAt(s, dep + 10 * 60e3).state, 'setup');
  assert.equal(p.pbAt(s, dep + 25 * 60e3).state, 'mast');
  assert.equal(p.pbAnt(s, s.radios[0], dep + 3 * 60e3).h, 2); // moving: whip
  assert.equal(p.pbAnt(s, s.radios[0], dep + 25 * 60e3).h, 8); // halted, mast up
  assert.equal(p.pbAnt(s, s.radios[0], c.end + 60e3).h, 8);
});

test('a move still running when the next phase starts is flagged', () => {
  const p = loadPlanner(F);
  const s = plan(p);
  p.phases.push({ id: 3, name: 'Hold', t: 8 * H + 10 * 60e3 });
  s.pos[3] = s.pos[2];
  assert.match(p.pbSched(s, 1).warn.join(' '), /Still moving when Hold starts/);
});

test('times, speeds, halts and antennas on the move survive saving and loading a plan', () => {
  const p = loadPlanner(F);
  const s = plan(p);
  s.mv = { 2: { dep: 7 * H, spd: 30, su: 0, halts: [{ w: 1, lv: 8 * H, mast: 1 }] } };
  s.radios[0].om = 1; s.radios[0].omh = 2.5; s.radios[0].omg = 1;
  const saved = JSON.parse(JSON.stringify(p.plan()));
  const q = loadPlanner(F);
  q.apply(saved);
  const s2 = q.st[0];
  assert.equal(q.phases[1].t, 8 * H);
  assert.equal(q.set.pbDday, '2026-12-23');
  assert.equal(JSON.stringify(s2.mv[2]), JSON.stringify(s.mv[2]));
  assert.equal(s2.radios[0].om, 1);
  assert.equal(s2.radios[0].omh, 2.5);
});
