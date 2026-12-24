// The example plan: laid out in the part of the map in view, centred on it, growing with its size, and using every part of the planner.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { loadPlanner, root } from './load.mjs';
const F = [...fs.readFileSync(path.join(root, 'index.html'), 'utf8').matchAll(/<script src="js\/([\w-]+)\.js"><\/script>/g)].map(m => m[1]).filter(f => f !== 'boot');
function make(km, view) { const p = loadPlanner(F); p.setConsts(km); p.sample(view); return p; }

test('every station sits inside the view, around its centre', () => {
  const v = { cx: 30000, cy: 62000, w: 24000, h: 18000 }, p = make(100, v);
  for (const s of p.st) for (const k in s.pos) {
    const [x, y] = s.pos[k];
    assert.ok(Math.abs(x - v.cx) <= v.w / 2 && Math.abs(y - v.cy) <= v.h / 2, `${s.name} phase ${k} at ${x}, ${y}`);
  }
  const xs = p.st.map(s => s.x), ys = p.st.map(s => s.y);
  assert.ok(Math.abs((Math.min(...xs) + Math.max(...xs)) / 2 - v.cx) < v.w * 0.15);
  assert.ok(Math.abs((Math.min(...ys) + Math.max(...ys)) / 2 - v.cy) < v.h * 0.15);
});

test('a larger view gets more battlegroups and stations', () => {
  const n = km => make(km * 2, { cx: km * 1000, cy: km * 1000, w: km * 1000, h: km * 1000 }).st.length;
  assert.ok(n(20) < n(60) && n(60) < n(120) && n(120) < n(240), `${n(20)} ${n(60)} ${n(120)} ${n(240)}`);
});

test('it uses every part of the planner', () => {
  const p = make(100, { cx: 50000, cy: 50000, w: 100000, h: 100000 }), R = p.st.flatMap(s => s.radios);
  for (const role of Object.keys(p.ROLES)) assert.ok(p.st.some(s => s.role === role), `no ${role}`);
  for (const band of Object.keys(p.BANDS)) assert.ok(R.some(r => r.band === band), `no ${band}`);
  for (const ha of ['w4', 'w37', 'ef', 'sl', 'dip', 'droop', 'bb']) assert.ok(R.some(r => r.ha === ha), `no HF antenna ${ha}`);
  assert.ok(R.some(r => r.ht), 'a tied-back whip');
  assert.ok(p.netPlan.length >= 2 && R.some(r => r.nid && r.sn === 's1'), 'net plan with sub-nets');
  assert.ok(R.filter(r => r.lk).length >= 4, 'trunk links');
  assert.ok(p.scLinks().length >= 1 && p.scLinks()[0].keys.length, 'a satcom bridge that carries a net');
  assert.ok(p.phases.length === 3 && p.phases.every(q => Number.isFinite(q.t)), 'timed phases');
  assert.ok(p.st.some(s => s.mv && Object.values(s.mv).some(m => m.halts)), 'halts');
  assert.ok(p.st.some(s => Object.keys(s.route).length), 'routes');
  assert.ok(R.some(r => r.om), 'antennas on the move');
  assert.ok(p.st.some(s => s.off) && p.st.some(s => s.rings) && p.st.some(s => s.sym), 'hidden station, rings, symbols');
  assert.ok(p.ipb.shape && p.ipb.thr !== 'none', 'an EM IPB area');
  // the network tool joins the far battlegroup to the brigade over satcom
  const far = p.st.find(s => s.sc && s.role === 'hq' && s.name !== 'Bde HQ');
  assert.ok(far && p.scLinked(p.byId(far.sc.to[0]), far));
});

test('it saves and loads back whole', () => {
  const p = make(100, { cx: 50000, cy: 50000, w: 100000, h: 100000 });
  const o = JSON.parse(JSON.stringify(p.plan())), q = loadPlanner(F); q.setConsts(100); q.apply(o);
  assert.equal(q.st.length, p.st.length);
  assert.equal(q.st.filter(s => s.sc).length, p.st.filter(s => s.sc).length);
  assert.equal(q.st.filter(s => s.mv).length, p.st.filter(s => s.mv).length);
  assert.equal(q.netPlan.length, p.netPlan.length);
});
