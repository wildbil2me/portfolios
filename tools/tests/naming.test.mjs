/* File naming (WO-4.7): app/core/logic/naming.js.

   fileName(student, assignment, suffix) is the default pattern, '{assignment} - {last}, {first}', with
   the resubmission suffix (WO-4.11) and '.pdf', and the characters a file on a disk cannot hold replaced.
   Checked here: the pattern; the suffix and its absence; a name and a title with `/` and `:` (the work
   order's own case) and every other character Windows refuses; control characters, runs of spaces and a
   trailing dot; a part left empty; and a caller's bug thrown, not named around. Pure: the names are
   fictional.

   suffixFor() and suffixesFor() (WO-4.11): 0 earlier filings give no suffix, 1 gives (2), 2 give (3)
   (data-model.md § Derived); only the same student AND assignment count; the record is the only source
   (the functions are handed a list and reach for nothing else); and two sections of one student and
   assignment in one scan are numbered in page order, an excluded one not counted.

   Run:  node tools/tests/naming.test.mjs */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { fileName, cleanPart, suffixFor, suffixesFor } from '../../app/core/logic/naming.js';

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

/* ── the suffix, from the record (WO-4.11) ─────────────────────────────────────────────────────── */

const filing = (studentId, assignmentId, n) => ({ id: 'fl_sample' + n, run: 'rn_sample01', studentId, assignmentId,
  folderId: 'fakeFolderId0001', fileId: 'fakeFileId000' + n, name: 'Sample essay - Sample, Ivy.pdf', pages: [1, 2] });

check('suffixFor: 0 earlier filings give no suffix, 1 gives (2), 2 give (3), 9 give (10) (data-model.md § Derived)', () => {
  assert.equal(suffixFor([], 'K7M3QX', 'a_sample01'), '');
  assert.equal(suffixFor([filing('K7M3QX', 'a_sample01', 1)], 'K7M3QX', 'a_sample01'), '(2)');
  assert.equal(suffixFor([filing('K7M3QX', 'a_sample01', 1), filing('K7M3QX', 'a_sample01', 2)], 'K7M3QX', 'a_sample01'), '(3)');
  const nine = Array.from({ length: 9 }, (_, k) => filing('K7M3QX', 'a_sample01', k));
  assert.equal(suffixFor(nine, 'K7M3QX', 'a_sample01'), '(10)');
});

check('suffixFor: only the same student AND the same assignment count; an entry that is not an object is skipped', () => {
  const record = [filing('K7M3QX', 'a_other02', 1), filing('P4R8TW', 'a_sample01', 2), null, 'junk',
    filing('K7M3QX', 'a_sample01', 3)];
  assert.equal(suffixFor(record, 'K7M3QX', 'a_sample01'), '(2)', 'one of five is the pair');
  assert.equal(suffixFor(record, 'H2N5ZC', 'a_sample01'), '', 'a student never filed');
  /* Ids are compared as given: no case folding, no trimming. */
  assert.equal(suffixFor(record, 'k7m3qx', 'a_sample01'), '');
});

check('suffixFor feeds fileName: "Sample essay - Sample, Ivy (2).pdf" with one filing, no suffix with none', () => {
  assert.equal(fileName(ivy, essay, suffixFor([filing('K7M3QX', 'a_sample01', 1)], ivy.id, essay.id)), 'Sample essay - Sample, Ivy (2).pdf');
  assert.equal(fileName(ivy, essay, suffixFor([], ivy.id, essay.id)), 'Sample essay - Sample, Ivy.pdf');
});

check('suffixFor and suffixesFor read only what they are handed and change none of it', () => {
  const record = Object.freeze([Object.freeze(filing('K7M3QX', 'a_sample01', 1))]);
  const sections = Object.freeze([Object.freeze({ from: 1, to: 2, code: Object.freeze({ studentId: 'K7M3QX', assignmentId: 'a_sample01' }) })]);
  assert.equal(suffixFor(record, 'K7M3QX', 'a_sample01'), '(2)');
  assert.deepEqual(suffixesFor(record, sections), [{ filed: 1, unsure: 0, before: 0, suffix: '(2)' }]);
});

check('suffixesFor: two sections of one student and assignment in one scan, the second numbered after the first, in page order', () => {
  const code = (studentId, assignmentId = 'a_sample01') => ({ studentId, assignmentId });
  const sections = [
    { from: 1, to: 1, code: null, issue: 'leading_pages' },
    { from: 2, to: 3, code: code('K7M3QX') },
    { from: 4, to: 5, code: code('P4R8TW') },
    { from: 6, to: 7, code: code('K7M3QX') },
    { from: 8, to: 9, code: code('K7M3QX', 'a_other02') },
  ];
  assert.deepEqual(suffixesFor([], sections), [
    null,
    { filed: 0, unsure: 0, before: 0, suffix: '' },
    { filed: 0, unsure: 0, before: 0, suffix: '' },
    { filed: 0, unsure: 0, before: 1, suffix: '(2)' },
    { filed: 0, unsure: 0, before: 0, suffix: '' },
  ]);
  /* Filed once already: the first in the scan is (2), the second (3). */
  const once = suffixesFor([filing('K7M3QX', 'a_sample01', 1)], sections);
  assert.deepEqual([once[1].suffix, once[3].suffix], ['(2)', '(3)']);
  assert.deepEqual(once[3], { filed: 1, unsure: 0, before: 1, suffix: '(3)' });
});

check('suffixesFor: an excluded section is never filed, so it has no number and does not count before another', () => {
  const sections = [
    { from: 1, to: 2, code: { studentId: 'K7M3QX', assignmentId: 'a_sample01' }, excluded: true },
    { from: 3, to: 4, code: { studentId: 'K7M3QX', assignmentId: 'a_sample01' } },
    { from: 5, to: 6, code: null, issue: 'split_off' },
  ];
  assert.deepEqual(suffixesFor([], sections), [null, { filed: 0, unsure: 0, before: 0, suffix: '' }, null]);
});

check('WO-5.5: an open upload counts as a filing does, for its own student and assignment only; a section already recorded is not counted twice', () => {
  const open = [{ studentId: 'K7M3QX', assignmentId: 'a_sample01', pages: [7, 8] }, { studentId: 'H2N5ZC', assignmentId: 'a_sample01', pages: [1, 2] }, null];
  assert.equal(suffixFor([], 'K7M3QX', 'a_sample01', open), '(2)');
  assert.equal(suffixFor([filing('K7M3QX', 'a_sample01', 1)], 'K7M3QX', 'a_sample01', open), '(3)');
  assert.equal(suffixFor([], 'K7M3QX', 'a_other', open), '');
  const hers = { studentId: 'K7M3QX', assignmentId: 'a_sample01' };
  const sections = [{ from: 1, to: 2, code: hers }, { from: 3, to: 4, code: hers }, { from: 5, to: 6, code: hers }];
  assert.deepEqual(suffixesFor([], sections, { unsure: open }).map((n) => n.suffix), ['(2)', '(3)', '(4)']);
  /* The second is filed: it is in the record, and has its name; the first and third come after it. */
  assert.deepEqual(suffixesFor([filing('K7M3QX', 'a_sample01', 1)], sections, { recorded: (s) => s.from === 3 }).map((n) => n && n.suffix), ['(2)', null, '(3)']);
  assert.throws(() => suffixFor([], 'K7M3QX', 'a_sample01', 'open'), TypeError);
});

check('suffixFor and suffixesFor: a caller\'s bug throws a TypeError', () => {
  assert.throws(() => suffixFor(null, 'K7M3QX', 'a_sample01'), TypeError);
  assert.throws(() => suffixFor({}, 'K7M3QX', 'a_sample01'), TypeError);
  assert.throws(() => suffixFor([], '', 'a_sample01'), TypeError);
  assert.throws(() => suffixFor([], 'K7M3QX', undefined), TypeError);
  assert.throws(() => suffixesFor(undefined, []), TypeError);
  assert.throws(() => suffixesFor([], 'sections'), TypeError);
  assert.throws(() => suffixesFor([], [null]), TypeError);
  assert.throws(() => suffixesFor([], [{ from: 1, to: 1, code: { studentId: 7, assignmentId: 'a' } }]), TypeError);
});

check('naming.js imports nothing: pure core logic', () => {
  const src = readFileSync(join(REPO, 'app', 'core', 'logic', 'naming.js'), 'utf8');
  assert.ok(!/^\s*import\b/m.test(src.replace(/\/\*[\s\S]*?\*\//g, '')), 'naming.js has an import');
});

if (failures) { console.log(`\n${failures} failed`); process.exitCode = 1; }
