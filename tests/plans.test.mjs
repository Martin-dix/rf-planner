// Example plans: they must load cleanly and survive a save/load round trip.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { loadPlanner, exampleFiles } from './load.mjs';

const files = exampleFiles();

test('there is at least one example plan', () => assert.ok(files.length > 0));

for (const file of files) {
  const name = path.basename(file);
  const raw = JSON.parse(fs.readFileSync(file, 'utf8'));

  test(`${name}: format and contents are valid`, () => {
    const p = loadPlanner(['core', 'engine', 'mydata', 'geo', 'terrain', 'state', 'tools']);
    assert.ok(raw.v === 3 || raw.v === 4, 'plan version');
    assert.ok(Array.isArray(raw.st) && raw.st.length, 'has stations');
    const km = +raw.set?.areaKm || 50;
    assert.ok([50, 100, 200, 300].includes(km), `area size ${km}`);
    const ids = new Set();
    for (const s of raw.st) {
      assert.ok(p.ROLES[s.role], `${s.name}: unknown type ${s.role}`);
      assert.ok(!ids.has(s.id), `${s.name}: duplicate id ${s.id}`); ids.add(s.id);
      assert.ok(s.x >= 0 && s.x <= km * 1000 && s.y >= 0 && s.y <= km * 1000, `${s.name}: outside the area`);
      assert.ok(Array.isArray(s.radios) && s.radios.length, `${s.name}: no radios`);
      for (const r of s.radios) {
        assert.ok(p.BANDS[r.band], `${s.name}: unknown band ${r.band}`);
        for (const k of ['f', 'p', 'g', 's', 'h']) assert.ok(Number.isFinite(+r[k]), `${s.name}/${r.net}: ${k} is not a number`);
        assert.ok(r.f > 0 && r.p > 0 && r.h >= 0, `${s.name}/${r.net}: frequency, power or height out of range`);
      }
      for (const [ph, xy] of Object.entries(s.pos || {})) {
        assert.ok(raw.phases.some(q => String(q.id) === ph), `${s.name}: position in unknown phase ${ph}`);
        assert.ok(xy[0] >= 0 && xy[0] <= km * 1000 && xy[1] >= 0 && xy[1] <= km * 1000, `${s.name}: phase position outside the area`);
      }
    }
    for (const s of raw.st) if (s.up) assert.ok(ids.has(s.up), `${s.name}: reports to missing station ${s.up}`);
  });

  test(`${name}: loads without dropping anything and saves back the same`, () => {
    const p = loadPlanner(['core', 'engine', 'mydata', 'geo', 'terrain', 'state', 'tools']);
    p.apply(raw);
    assert.equal(p.st.length, raw.st.length, 'stations dropped on load');
    assert.equal(p.st.reduce((n, s) => n + s.radios.length, 0), raw.st.reduce((n, s) => n + s.radios.length, 0), 'radios dropped on load');
    const saved = JSON.stringify(p.plan());
    const p2 = loadPlanner(['core', 'engine', 'mydata', 'geo', 'terrain', 'state', 'tools']);
    p2.apply(JSON.parse(saved));
    assert.equal(JSON.stringify(p2.plan()), saved, 'second save differs');
  });
}
