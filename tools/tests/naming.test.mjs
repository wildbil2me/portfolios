/* File naming (WO-4.7): app/core/logic/naming.js.

   fileName(student, assignment, suffix) is the default pattern, '{assignment} - {last}, {first}', with
   the resubmission suffix (WO-4.11) and '.pdf', and the characters a file on a disk cannot hold replaced.
   Checked here: the pattern; the suffix and its absence; a name and a title with `/` and `:` (the work
   order's own case) and every other character Windows refuses; control characters, runs of spaces and a
   trailing dot; a part left empty; and a caller's bug thrown, not named around. Pure: the names are
   fictional.

   Run:  node tools/tests/naming.test.mjs */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { fileName, cleanPart } from '../../app/core/logic/naming.js';

const REPO = join(dirname(fileURLToPath(import.meta.url)), '..', '..');

let failures = 0;
const check = (label, fn) => {
  try { fn(); console.log(`  ok    ${label}`); }
  catch (e) { failures++; console.log(`  FAIL  ${label}  — ${e.message}`); }
};

const ivy = { id: 'K7M3QX', first: 'Ivy', last: 'Sample' };
const essay = { id: 'a_sample01', title: 'Sample essay' };

check('the default pattern: {assignment} - {last}, {first}.pdf', () => {
  assert.equal(fileName(ivy, essay), 'Sample essay - Sample, Ivy.pdf');
  /* data-model.md § Filings' own example, suffix and all. */
  assert.equal(fileName({ first: 'Joy', last: 'Adeyemi' }, { title: 'Crucible essay' }, '(2)'),
    'Crucible essay - Adeyemi, Joy (2).pdf');
});

check('no suffix: undefined, null and \'\' all give none; a suffix goes before .pdf after a space', () => {
  for (const none of [undefined, null, '']) assert.equal(fileName(ivy, essay, none), 'Sample essay - Sample, Ivy.pdf');
  assert.equal(fileName(ivy, essay, '(3)'), 'Sample essay - Sample, Ivy (3).pdf');
});

check('a name and a title with / and : are written with neither (the work order\'s case)', () => {
  const name = fileName({ first: 'Ana/Maria', last: 'Ex:ample' }, { title: 'Unit 3/4: Sample essay' });
  assert.equal(name, 'Unit 3-4 - Sample essay - Ex -ample, Ana-Maria.pdf');
  assert.ok(!/[/:]/.test(name), name);
  assert.equal(fileName(ivy, { title: 'Act 2: Reading check' }), 'Act 2 - Reading check - Sample, Ivy.pdf');
  assert.equal(fileName(ivy, { title: 'Unit 3/4 essay' }), 'Unit 3-4 essay - Sample, Ivy.pdf');
});

check('every character Windows refuses in a file name is replaced: \\ / : * ? " < > |', () => {
  const name = fileName({ first: 'Ivy', last: 'Sample' }, { title: 'A\\B/C:D*E?F"G<H>I|J' });
  assert.equal(name, "A-B-C -DEF'GHI-J - Sample, Ivy.pdf");
  assert.ok(!/[\\/:*?"<>|]/.test(name), name);
  assert.equal(fileName(ivy, { title: 'Why? essay' }), 'Why essay - Sample, Ivy.pdf');
  assert.equal(fileName(ivy, { title: 'The "Crucible" essay' }), "The 'Crucible' essay - Sample, Ivy.pdf");
});

check('control characters become spaces, runs of spaces one, and each part is trimmed of spaces and a trailing dot', () => {
  assert.equal(fileName({ first: '  Ivy\t', last: 'Sample\n' }, { title: 'Sample\u0000  essay.' }), 'Sample essay - Sample, Ivy.pdf');
  assert.equal(cleanPart('Prompt 3. '), 'Prompt 3');
  assert.equal(cleanPart('a\u007fb\u0085c'), 'a b c');
});

check('letters, accents, apostrophes, commas, brackets and hyphens are kept as they are', () => {
  assert.equal(fileName({ first: 'Zoë', last: "O'Brien-Núñez" }, { title: 'Essay (draft 2), revised' }),
    "Essay (draft 2), revised - O'Brien-Núñez, Zoë.pdf");
});

check('a part that is empty is left out with its separator', () => {
  assert.equal(fileName({ first: 'Ivy', last: '' }, essay), 'Sample essay - Ivy.pdf');
  assert.equal(fileName({ first: '', last: 'Sample' }, essay), 'Sample essay - Sample.pdf');
  assert.equal(fileName({ first: 'Ivy', last: 'Sample' }, { title: '' }), 'Sample, Ivy.pdf');
  assert.equal(fileName({ first: 'Ivy', last: 'Sample' }, { title: '?*' }), 'Sample, Ivy.pdf');
});

check('only the names go in: never the student id, the assignment id or any other field', () => {
  const name = fileName({ id: 'K7M3QX', first: 'Ivy', last: 'Sample', folderId: 'fakeFolderId0001' },
    { id: 'a_sample01', title: 'Sample essay', docId: 'fakeDocId0001' });
  for (const leak of ['K7M3QX', 'a_sample01', 'fakeFolderId0001', 'fakeDocId0001']) assert.ok(!name.includes(leak), leak);
});

check('a caller\'s bug throws a TypeError: not objects, a suffix that is not a string, nothing to name by', () => {
  assert.throws(() => fileName(null, essay), TypeError);
  assert.throws(() => fileName('Ivy Sample', essay), TypeError);
  assert.throws(() => fileName(ivy, 'Sample essay'), TypeError);
  assert.throws(() => fileName(ivy, essay, 2), TypeError);
  assert.throws(() => fileName({ first: '', last: '' }, { title: '' }), TypeError);
});

check('naming.js imports nothing: pure core logic', () => {
  const src = readFileSync(join(REPO, 'app', 'core', 'logic', 'naming.js'), 'utf8');
  assert.ok(!/^\s*import\b/m.test(src.replace(/\/\*[\s\S]*?\*\//g, '')), 'naming.js has an import');
});

if (failures) { console.log(`\n${failures} failed`); process.exitCode = 1; }
