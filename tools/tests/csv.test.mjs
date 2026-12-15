/* The CSV reader (WO-1.9): app/shell/csv.js, in bare Node. Quotes, commas in names, doubled quotes, line
   breaks inside a cell, CRLF, LF and a lone CR, a byte-order mark, an empty trailing line, and a row
   that is missing a column. The names are fictional (the mockup's).

   Run:  node tools/tests/csv.test.mjs */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseCsv } from '../../app/shell/csv.js';

const REPO = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const sample = (name) => readFileSync(join(REPO, 'data', 'samples', name), 'utf8');

let failures = 0;
const check = (label, fn) => {
  try { fn(); console.log(`  ok    ${label}`); }
  catch (e) { failures++; console.log(`  FAIL  ${label}  — ${e.message}`); }
};

check('plain cells split on commas, rows on line breaks', () => {
  assert.deepEqual(parseCsv('a,b,c\n1,2,3'), [['a', 'b', 'c'], ['1', '2', '3']]);
});

check('a quoted cell is one cell: "Adeyemi, Joy" keeps its comma', () => {
  assert.deepEqual(parseCsv('"Last, First",Class\n"Adeyemi, Joy",Block C\n'), [
    ['Last, First', 'Class'],
    ['Adeyemi, Joy', 'Block C'],
  ]);
});

check('commas in names: several in one cell, and a suffix', () => {
  assert.deepEqual(parseCsv('"Rivera Jr., Jordan, Lee",x'), [['Rivera Jr., Jordan, Lee', 'x']]);
});

check('a doubled quote inside a quoted cell is one literal quote', () => {
  assert.deepEqual(parseCsv('"Okafor, Sam ""Sammy""",B'), [['Okafor, Sam "Sammy"', 'B']]);
  assert.deepEqual(parseCsv('""""'), [['"']]);
  assert.deepEqual(parseCsv('"",x'), [['', 'x']]);
});

check('a line break inside quotes stays in the cell, so one spreadsheet row is one row', () => {
  assert.deepEqual(parseCsv('"two\nlines",b\nc,d'), [['two\nlines', 'b'], ['c', 'd']]);
  assert.deepEqual(parseCsv('"two\r\nlines",b'), [['two\r\nlines', 'b']]);
});

check('CRLF is one ending, not two, and leaves no \\r in the last cell', () => {
  assert.deepEqual(parseCsv('a,b\r\n1,2\r\n'), [['a', 'b'], ['1', '2']]);
});

check('LF and a lone CR each end a row', () => {
  assert.deepEqual(parseCsv('a\nb\rc'), [['a'], ['b'], ['c']]);
});

check('a UTF-8 byte-order mark is dropped, so the first header is itself', () => {
  const rows = parseCsv('﻿Student Name,Section\r\n"Adeyemi, Joy",Block C\r\n');
  assert.equal(rows[0][0], 'Student Name');
  assert.equal(rows[0][0].length, 'Student Name'.length);
});

check('an empty trailing line adds no row; a blank line inside is kept, so row numbers hold', () => {
  assert.deepEqual(parseCsv('a,b\n1,2\n'), [['a', 'b'], ['1', '2']]);
  assert.deepEqual(parseCsv('a,b\n1,2\n\n'), [['a', 'b'], ['1', '2'], ['']]);
  assert.deepEqual(parseCsv('a\n\nb'), [['a'], [''], ['b']]);
});

check('a missing column: a short row is short, and a trailing empty cell is kept', () => {
  assert.deepEqual(parseCsv('a,b,c\n1,2\n1,2,'), [['a', 'b', 'c'], ['1', '2'], ['1', '2', '']]);
});

check('cells are not trimmed here: what is trimmed (a name) and what never is (an id) is the caller\'s', () => {
  assert.deepEqual(parseCsv(' K7M3QX , Joy '), [[' K7M3QX ', ' Joy ']]);
});

check('empty and missing input give no rows', () => {
  assert.deepEqual(parseCsv(''), []);
  assert.deepEqual(parseCsv(null), []);
  assert.deepEqual(parseCsv('﻿'), []);
});

check('a quote opening part way through a cell is read the forgiving way (quoting starts there)', () => {
  assert.deepEqual(parseCsv('Bo "Jr, X" Smith,b'), [['Bo Jr, X Smith', 'b']]);
});

check('a quote never closed is reported with the row it opened on (WO-1.15); a closed one is not', () => {
  /* The review's example: read as one row whose name holds a line break, A2 swallowed. */
  const rows = parseCsv('ID,Name\nA1,"Smith, Bob\nA2,"Jones, Ann"\n');
  assert.deepEqual(rows.unclosedQuote, { row: 2 });
  assert.equal(rows.length, 2, 'A2 was read as its own row');
  /* Counted as every row number is, blank rows included, and after a quoted cell that holds a line break. */
  assert.deepEqual(parseCsv('a\n\n"two\nlines",b\nc,"d\ne\n').unclosedQuote, { row: 4 });
  assert.deepEqual(parseCsv('"').unclosedQuote, { row: 1 });
  for (const ok of ['"Adeyemi, Joy",B\n', '"two\nlines",b', '""""', 'a,b\n', '']) {
    assert.equal(parseCsv(ok).unclosedQuote, undefined, ok);
  }
});

check('the Excel-style fixture (BOM, CRLF, quoted names, a doubled quote, an empty last line)', () => {
  const text = sample('roster-block-c-no-ids.csv');
  assert.ok(text.startsWith('﻿') && text.includes('\r\n'), 'the fixture keeps its BOM and CRLF (.gitattributes)');
  const rows = parseCsv(text);
  assert.equal(rows.length, 7);
  assert.deepEqual(rows[0], ['Student Name', 'Section', 'Portfolio', 'Email']);
  assert.equal(rows[1][0], 'Adeyemi, Joy');
  assert.equal(rows[4][0], 'Okafor, Sam "Sammy"');
  assert.equal(rows[5][0], 'Rivera Jr., Jordan');
  assert.deepEqual(rows[6], ['']);
  assert.ok(rows.every((r) => r.every((c) => !c.includes('\r'))));
});

console.log(failures ? `\n${failures} failed` : '\nall passed');
process.exitCode = failures ? 1 : 0;
