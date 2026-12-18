// Print map: paper and scale give the right ground size, and the PDF writer makes a well-formed file.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { loadPlanner, root } from './load.mjs';

const F = [...fs.readFileSync(path.join(root, 'index.html'), 'utf8').matchAll(/<script src="js\/([\w-]+)\.js"><\/script>/g)].map(m => m[1]);

test('A4 landscape at 1:50,000 covers 13.25 x 8.3 km; A3 portrait at 1:25,000 is 6.6 x 9.4 km', () => {
  const p = loadPlanner(F);
  const g = p.pmGround({ paper: 'A4', land: true, scale: 50000 });
  assert.equal(g.map(v => Math.round(v)).join(','), '13250,8300');
  const L = p.pmLayout({ paper: 'A3', land: false, scale: 25000 });
  assert.equal(`${L.pw}x${L.ph}`, '297x420');
  assert.equal(p.pmGround({ paper: 'A3', land: false, scale: 25000 }).map(v => Math.round(v)).join(','), '6625,9400');
});

test('PDF text escapes brackets and maps dashes and >= to the built-in font', () => {
  const p = loadPlanner(F);
  assert.equal(p.pdfTxt('a(b)c\\'), 'a\\(b\\)c\\\\');
  assert.equal(p.pdfTxt('A – B ≥ 5 漢'), 'A \x96 B >= 5 ?');
});

test('the PDF writer produces a file whose cross-reference table points at each object', () => {
  const p = loadPlanner(F);
  const img = { w: 2, h: 1, bytes: new Uint8Array([0xff, 0xd8, 0xff, 0xd9]) };
  const pages = [{ pw: 297, ph: 210, ops: ['BT /F1 9 Tf 10 10 Td (Hello) Tj ET'] }, { pw: 297, ph: 210, ops: ['0 0 m 10 10 l S'] }];
  const b = p.pdfBytes(pages, img), s = Buffer.from(b).toString('latin1');
  assert.ok(s.startsWith('%PDF-1.4')); assert.ok(s.trimEnd().endsWith('%%EOF'));
  assert.match(s, /\/Count 2/); assert.match(s, /\/Subtype \/Image \/Width 2 \/Height 1/);
  const xref = +s.match(/startxref\n(\d+)/)[1]; assert.equal(s.slice(xref, xref + 4), 'xref');
  const offs = [...s.slice(xref).matchAll(/^(\d{10}) 00000 n $/gm)].map(m => +m[1]);
  assert.equal(offs.length, 9, 'catalog, pages, two fonts, image, two pages and their contents');
  offs.forEach((o, i) => assert.equal(s.slice(o, o + `${i + 1} 0 obj`.length), `${i + 1} 0 obj`));
  const len = +s.match(/\/Length (\d+) >>\nstream\nBT/)[1]; assert.equal(len, pages[0].ops[0].length);
});
