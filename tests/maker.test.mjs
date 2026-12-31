// The scenario maker: a made scenario is all data, can be saved and read back, and a file from someone else is checked.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { loadPlanner, root } from './load.mjs';

const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const scripts = [...html.matchAll(/<script src="js\/([\w-]+)\.js"><\/script>/g)].map(m => m[1]).filter(n => n !== 'boot');
const fresh = () => { const p = loadPlanner(scripts); p.sandbox.performance = performance; return p; };

// a draft made from a built-in scenario, turned into a scenario
function made(from, change) {
  const p = fresh(), S = p.trBy(from), o = p.trStart(S);
  for (const d of S.st) if (d.asset) o.st.push(p.trSite(S, d));
  p.apply(o);
  const m = p.mkBlank();
  Object.assign(m, { name: 'My exercise', author: 'A maker', level: S.level, rebros: 2, marks: JSON.parse(JSON.stringify(S.copyMarks || S.marks)) });
  if (change) change(m, p);
  p.MK = m;
  return { p, S: p.mkBuild() };
}
const file = S => JSON.parse(JSON.stringify({ ...S, custom: undefined }));

test('every built-in scenario can be copied, saved and read back', () => {
  for (const id of fresh().TR_LIST.map(s => s.id)) {
    const { p, S } = made(id, m => { if (id.startsWith('trunk') || id === 'deep' || id === 'losenode' || id === 'reserve') m.rebros = 0; });
    const back = p.mkClean(file(S));
    assert.equal(JSON.stringify(back.st), JSON.stringify(S.st), id);
    assert.equal(back.marks.reduce((a, x) => a + x.max, 0), 90, id);
    p.apply(p.trStart(back));
    assert.ok(p.trMark(false, back).score <= 10, `${id} left alone`);
  }
});

test('a made scenario marks what the trainee does', () => {
  const { p, S } = made('loudhq');
  p.apply(p.trStart(S));
  const before = p.trMark(false, S).score;
  p.st.find(s => s.id === 1).radios[0].p = 2;
  assert.ok(p.trMark(false, S).score > before);
});

test('a file from someone else is rebuilt, so it cannot put markup on the page', () => {
  const { p, S } = made('deadground');
  const q = file(S);
  q.name = '<img src=x onerror=alert(1)>';
  q.st[0].name = '"><script>';
  q.extra = { run: 'this' };
  const back = p.mkClean(q);
  assert.doesNotMatch(back.name + back.st[0].name, /[<>"]/);
  assert.equal(back.extra, undefined);
});

test('files that are not scenarios are turned away', () => {
  const { p, S } = made('deadground');
  assert.throws(() => p.mkClean({ v: 4, st: [] }), /isn.t a scenario/);
  assert.throws(() => p.mkClean({ ...file(S), st: [] }), /no stations/);
  assert.throws(() => p.mkClean({ ...file(S), marks: [{ t: 'links', max: 5, sets: [] }] }), /add up to 90/);
});

test('the maker says what is missing', () => {
  assert.throws(() => made('deadground', m => { m.name = ''; }), /name/);
  assert.throws(() => made('deadground', m => { m.marks.pop(); }), /need to make 90/);
});
