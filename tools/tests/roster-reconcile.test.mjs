/* A class list brought in again (WO-1.11): app/shell/roster-reconcile.js, and roster-csv.js's import
   through it, in bare Node, over the fictional fixtures in data/samples/ and the real store
   (app/shell/store.js) on an in-memory backend.

     - THE FIXTURE PAIR: roster-reimport-before.csv makes Sample Block R; roster-reimport-after.csv,
       brought in again, shows an added, a removed and a renamed student before anything is saved, and
       after the import the added one is on the roster, the renamed one has the new name and the same
       id, and the removed one is off the roster and still in `students` with their id and folder;
     - no existing student's id or idFrom changes on any re-import: random codes, an id typed by hand,
       ids from a CSV;
     - a file with no id column (or a row with no id) over a class with students is refused, draws no
       code at all, and saves nothing: never a second set of codes for the same children;
     - `Period 1` and `period 1` in one file make one class, and a re-import naming either (from a
       column, or typed) finds it;
     - a file naming a class the year has and one it does not: both, in one save;
     - a file that matches its class exactly writes nothing.

   Run:  node tools/tests/roster-reconcile.test.mjs */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { readCsvFile, matchHeaders, planImport, importRoster } from '../../app/shell/roster-csv.js';
import { planReconcile, applyReconcile, probableIdEdits } from '../../app/shell/roster-reconcile.js';
import { editStudentId } from '../../app/shell/roster-id-edit.js';
import { createStore } from '../../app/shell/store.js';
import { parseBackup } from '../../app/shell/backup-file.js';

const REPO = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const sample = (name) => readFileSync(join(REPO, 'data', 'samples', name), 'utf8');
const fileOf = (name) => {
  const f = readCsvFile(sample(name));
  assert.ok(f.ok, name + ': ' + f.message);
  return f;
};
const csv = (text) => {
  const f = readCsvFile(text);
  assert.ok(f.ok, f.message);
  return f;
};

let failures = 0;
const results = [];
const check = async (label, fn) => {
  try { await fn(); results.push(`  ok    ${label}`); }
  catch (e) { failures++; results.push(`  FAIL  ${label}  — ${e.stack || e.message}`); }
};

/* ── fakes: roster-csv.test.mjs's ─────────────────────────────────────────── */

function memoryBackend() {
  const records = new Map();
  const b = {
    records, puts: 0,
    async get(year) { const r = records.get(year); return r ? structuredClone(r) : undefined; },
    async keys() { return [...records.keys()]; },
    put(doc) { b.puts++; records.set(doc.year, structuredClone(doc)); return Promise.resolve(); },
  };
  return b;
}

function makeStore(backend) {
  let seq = 0;
  const prefs = { year: '' };
  return createStore({
    backend,
    rememberYear: (y) => { prefs.year = y; },
    rememberedYear: () => prefs.year,
    setTimer: (fn) => setImmediate(fn),
    clearTimer: (t) => clearImmediate(t),
    now: () => new Date(2026, 11, 14, 8, 40, 0),
    uuid: () => 'test-doc-' + (++seq),
    log: { error: () => {}, info: () => {} },
  });
}

/* The 2026-2027 sample year: Sample Block A (K7M3QX, P4R8TW, both printed) and Sample Block B (H2N5ZC,
   D9F6GJ), all four random codes. */
async function sampleYear() {
  const backend = memoryBackend();
  const store = makeStore(backend);
  await store.boot();
  await store.restore(parseBackup(sample('portfolios-2026-2027-sample-backup.json'), 'sample.json').doc);
  await store.flush();
  return { store, backend };
}

async function countingDraws(fn) {
  const real = globalThis.crypto.getRandomValues.bind(globalThis.crypto);
  let calls = 0;
  const desc = Object.getOwnPropertyDescriptor(globalThis, 'crypto');
  const fake = { getRandomValues(a) { calls++; return real(a); }, randomUUID: () => 'x' };
  Object.defineProperty(globalThis, 'crypto', { value: fake, configurable: true, writable: true });
  try { const out = await fn(); return { out, calls }; }
  finally { Object.defineProperty(globalThis, 'crypto', desc); }
}

async function assertUnchanged(store, backend, act) {
  const doc = structuredClone(store.getDoc());
  const stored = structuredClone(backend.records.get(doc.year));
  const puts = backend.puts;
  const out = await act();
  await store.flush();
  assert.deepEqual(store.getDoc(), doc, 'the open document changed');
  assert.deepEqual(backend.records.get(doc.year), stored, 'the stored record changed');
  assert.equal(backend.puts, puts, 'something was written');
  return out;
}

const importFile = (store, file, className = '') => importRoster(store, file, matchHeaders(file.headers), className);
const classNamed = (doc, name) => doc.classes.find((c) => c.name === name);
const student = (doc, id) => doc.students.find((s) => s.id === id);
/* Every student's id and idFrom, by id: what no re-import may change. */
const idsOf = (doc) => Object.fromEntries(doc.students.map((s) => [s.id, s.idFrom]));

/* ── the fixture pair ──────────────────────────────────────────────────────── */

await check('the fixture pair, BEFORE saving: an added, a removed and a renamed student are each shown', async () => {
  const { store } = await sampleYear();
  assert.equal(importFile(store, fileOf('roster-reimport-before.csv')).ok, true);
  await store.flush();
  const doc = store.getDoc();

  const after = fileOf('roster-reimport-after.csv');
  const plan = planImport(doc, after, matchHeaders(after.headers), '');
  assert.equal(plan.ready, true, JSON.stringify(plan.refusals));
  /* `sample block r` in the file is the year's Sample Block R, named as the year names it. */
  assert.equal(plan.classes.length, 1);
  const [c] = plan.classes;
  assert.equal(c.existing, true);
  assert.equal(c.name, 'Sample Block R');
  assert.equal(c.classId, classNamed(doc, 'Sample Block R').id);
  assert.ok(plan.rows.every((r) => r.className === 'Sample Block R'));

  assert.deepEqual(plan.rows.map((r) => [r.id, r.status, !!r.rename]), [
    ['RB2026A', 'same', false], ['RB2026C', 'same', true], ['RB2026D', 'same', false], ['RB2026E', 'new', false],
  ]);
  assert.deepEqual(plan.rows[1].rename, {
    from: { first: 'Rosa', last: 'Lindqvist' }, to: { first: 'Rosa', last: 'Lindqvist-Hale' },
  });
  assert.deepEqual(c.reconcile.removed.map((r) => [r.id, r.student.first, r.student.last]),
    [['RB2026B', 'Felix', 'Marchetti']]);
  assert.deepEqual(c.reconcile.counts, { added: 1, joined: 0, renamed: 1, folders: 0, removed: 1, unchanged: 2 });
  assert.equal(plan.changes, 3);
  assert.equal(plan.codesToMake, 0);
  /* A blank folder cell (Tomas) is not a folder change. */
  assert.equal(plan.rows[2].folderChange, undefined);
  /* And planning wrote nothing. */
  assert.equal(classNamed(store.getDoc(), 'Sample Block R').roster.length, 4);
});

await check('the fixture pair, AFTER saving: added on the roster, renamed in place, removed off the roster and kept', async () => {
  const { store, backend } = await sampleYear();
  importFile(store, fileOf('roster-reimport-before.csv'));
  await store.flush();
  const before = structuredClone(store.getDoc());
  const classesBefore = before.classes.length;

  const out = importFile(store, fileOf('roster-reimport-after.csv'));
  assert.equal(out.ok, true);
  assert.equal(out.unchanged, false);
  assert.deepEqual(out.added, { classes: [], students: [] }, 'a class already in the year was made again');
  assert.equal(out.updated.length, 1);
  assert.deepEqual(out.updated[0].added, ['RB2026E']);
  assert.deepEqual(out.updated[0].renamed, ['RB2026C']);
  assert.deepEqual(out.updated[0].removed, ['RB2026B']);
  await store.flush();
  const doc = store.getDoc();

  assert.equal(doc.rev, before.rev + 1, 'the whole re-import is one save');
  assert.equal(doc.classes.length, classesBefore, 'no second Sample Block R');
  const r = classNamed(doc, 'Sample Block R');
  assert.deepEqual(r.roster, ['RB2026A', 'RB2026C', 'RB2026D', 'RB2026E']);
  assert.equal(r.id, classNamed(before, 'Sample Block R').id);

  /* Added: a new student, idFrom csv, with the folder the file gave. */
  assert.deepEqual(student(doc, 'RB2026E'),
    { id: 'RB2026E', idFrom: 'csv', first: 'Wren', last: 'Castellano', folderId: 'fakeFolderIdForReimportWC05' });
  /* Renamed: the same record, the same id, the new name. */
  assert.deepEqual(student(doc, 'RB2026C'), { id: 'RB2026C', idFrom: 'csv', first: 'Rosa', last: 'Lindqvist-Hale' });
  /* Removed: off every roster, and still in `students`, with their id and folder exactly as before. */
  assert.deepEqual(student(doc, 'RB2026B'), student(before, 'RB2026B'));
  assert.deepEqual(student(doc, 'RB2026B'),
    { id: 'RB2026B', idFrom: 'csv', first: 'Felix', last: 'Marchetti', folderId: 'fakeFolderIdForReimportFM02' });
  assert.ok(!doc.classes.some((c) => c.roster.includes('RB2026B')));
  /* Tomas's blank folder cell kept his folder. */
  assert.equal(student(doc, 'RB2026D').folderId, 'fakeFolderIdForReimportTA04');
  /* No student was deleted, and no id changed. */
  for (const s of before.students) assert.equal(idsOf(doc)[s.id], s.idFrom, s.id);
  assert.equal(doc.students.length, before.students.length + 1);
  assert.deepEqual(backend.records.get('2026-2027'), doc, 'and it is what is stored');
});

/* ── no existing id changes ────────────────────────────────────────────────── */

await check('no existing student\'s id changes on any re-import: random codes, a hand-typed id and CSV ids keep theirs', async () => {
  const { store } = await sampleYear();
  importFile(store, fileOf('roster-block-c-no-ids.csv'));            // 5 random codes, Block C
  await store.flush();
  const blockC = classNamed(store.getDoc(), 'Block C');
  const [first, ...rest] = blockC.roster;
  /* One of them typed by hand (WO-1.10). */
  const edited = editStudentId(store, first, 'HAND01');
  assert.equal(edited.ok, true, edited.message);
  await store.flush();
  const before = structuredClone(store.getDoc());
  assert.equal(student(before, 'HAND01').idFrom, 'manual');

  /* The teacher's spreadsheet, now with the ids the Roster screen shows, in another order, one name
     corrected, and a new student with a school id. */
  const lines = ['Name,ID,Section'];
  const kept = ['HAND01', ...rest];
  for (const id of kept.slice().reverse()) {
    const s = student(before, id);
    const first = (id === rest[0] ? s.first + 'ie' : s.first).replace(/"/g, '""');
    lines.push(`"${s.last}, ${first}",${id},block c`);
  }
  lines.push('"Newcomer, Pat",SCH-0099,BLOCK C');
  const out = importFile(store, csv(lines.join('\n')));
  assert.equal(out.ok, true, JSON.stringify(out.plan && out.plan.refusals));
  await store.flush();
  const doc = store.getDoc();
  for (const s of before.students) {
    const now = student(doc, s.id);
    assert.ok(now, s.id + ' is gone');
    assert.equal(now.idFrom, s.idFrom, s.id + ' changed how its id was set');
  }
  assert.equal(student(doc, 'HAND01').idFrom, 'manual');
  assert.equal(student(doc, rest[0]).idFrom, 'random');
  assert.equal(student(doc, 'SCH-0099').idFrom, 'csv');
  /* Kept in the order the roster had them; the newcomer at the end. */
  assert.deepEqual(classNamed(doc, 'Block C').roster, [...kept, 'SCH-0099']);

  /* And the same file again changes nothing at all: no write. */
  const again = await countingDraws(() => importFile(store, csv(lines.join('\n'))));
  assert.equal(again.out.ok, true);
  assert.equal(again.out.unchanged, true);
  assert.equal(again.calls, 0);
});

await check('the same file imported twice: the second is "nothing to change", and nothing is written', async () => {
  const { store, backend } = await sampleYear();
  importFile(store, fileOf('roster-reimport-before.csv'));
  await store.flush();
  const out = await assertUnchanged(store, backend, () => importFile(store, fileOf('roster-reimport-before.csv')));
  assert.equal(out.ok, true);
  assert.equal(out.unchanged, true);
  assert.equal(out.plan.changes, 0);
  assert.equal(out.plan.classes[0].reconcile.counts.unchanged, 4);
});

/* ── no id, no reconcile, no second set ────────────────────────────────────── */

await check('a no-id-column re-import over a class with generated ids is refused: no code drawn, nothing saved', async () => {
  const { store, backend } = await sampleYear();
  importFile(store, fileOf('roster-block-c-no-ids.csv'));
  await store.flush();
  const codes = classNamed(store.getDoc(), 'Block C').roster.slice();
  const studentsBefore = store.getDoc().students.length;

  /* The same blank-id file, unchanged: rubricPrint §21's trap. */
  const file = fileOf('roster-block-c-no-ids.csv');
  const read = await countingDraws(() => planImport(store.getDoc(), file, matchHeaders(file.headers), ''));
  assert.equal(read.out.codesToMake, 0, 'the dialog would offer to make codes');
  assert.equal(read.out.ready, false);
  const done = await countingDraws(() => assertUnchanged(store, backend, () => importFile(store, file)));
  assert.equal(done.calls, 0, 'a random number was drawn');
  assert.equal(done.out.ok, false);
  assert.deepEqual(done.out.plan.refusals.map((r) => [r.code, r.rows]), [['reimport_no_id_column', [2, 3, 4, 5, 6]]]);
  assert.match(done.out.plan.refusals[0].message,
    /^“Block C” is already a class in 2026-2027, with 5 students, and this file has no id column, so its 5 rows for it cannot be matched to them\./);
  assert.match(done.out.plan.refusals[0].message, /will not guess from the names/);
  assert.match(done.out.plan.refusals[0].message, /will not make new codes/);
  assert.equal(store.getDoc().students.length, studentsBefore);
  assert.deepEqual(classNamed(store.getDoc(), 'Block C').roster, codes);

  /* A typed class name (no class column) naming the class in another case: the same refusal. */
  const nameOnly = fileOf('roster-name-only.csv');
  const typed = await countingDraws(() => assertUnchanged(store, backend, () => importFile(store, nameOnly, ' BLOCK c ')));
  assert.equal(typed.calls, 0);
  assert.deepEqual(typed.out.plan.refusals.map((r) => r.code), ['reimport_no_id_column']);
});

await check('a row with no id over a class with students is refused by row; names are never matched', async () => {
  const { store, backend } = await sampleYear();
  /* Ivy Sample is K7M3QX in Sample Block A. A row with her exact name and no id is still not her. */
  const file = csv('Name,ID,Class\n"Example, Omar",P4R8TW,Sample Block A\n"Sample, Ivy",,Sample Block A\n');
  const out = await countingDraws(() => assertUnchanged(store, backend, () => importFile(store, file)));
  assert.equal(out.calls, 0);
  assert.deepEqual(out.out.plan.refusals.map((r) => [r.code, r.rows]), [['reimport_row_no_id', [3]]]);
  assert.match(out.out.plan.refusals[0].message, /^Row 3 has no id, and “Sample Block A” is already a class in 2026-2027, with 2 students\./);
  assert.equal(out.out.plan.rows[1].status, 'no_id');
  assert.equal(out.out.plan.codesToMake, 0);
});

/* ── one rule for class names ──────────────────────────────────────────────── */

await check('`Period 1` and `period 1` in one file make one class, and a re-import naming either finds it', async () => {
  const { store } = await sampleYear();
  const file = fileOf('roster-class-name-case.csv');
  const plan = planImport(store.getDoc(), file, matchHeaders(file.headers), '');
  assert.deepEqual(plan.classes.map((c) => [c.name, c.count, c.existing]), [['Period 1', 3, false]]);
  assert.equal(importFile(store, file).ok, true);
  await store.flush();
  let doc = store.getDoc();
  const p1 = doc.classes.filter((c) => c.name.toLowerCase() === 'period 1');
  assert.equal(p1.length, 1, 'two classes were made');
  assert.deepEqual(p1[0].roster, ['CN2026A', 'CN2026B', 'CN2026C']);
  const classCount = doc.classes.length;

  /* A re-import naming `period 1`, from a column: found, and Mira is taken off. */
  const lower = csv('Name,ID,Class\n"Vance, Iris",CN2026A,period 1\n"Oduya, Ben",CN2026B,period 1\n');
  const lowerPlan = planImport(doc, lower, matchHeaders(lower.headers), '');
  assert.deepEqual(lowerPlan.classes.map((c) => [c.name, c.existing, c.classId]), [['Period 1', true, p1[0].id]]);
  assert.deepEqual(lowerPlan.classes[0].reconcile.removed.map((r) => r.id), ['CN2026C']);

  /* A re-import naming `Period 1`, typed, with no class column: found too, and imported into it. */
  const typed = csv('Name,ID\n"Vance, Iris",CN2026A\n"Oduya, Ben",CN2026B\n"Haldor, Mira",CN2026C\n"Quill, Ada",CN2026D\n');
  const out = importFile(store, typed, 'Period 1');
  assert.equal(out.ok, true, JSON.stringify(out.plan.refusals));
  await store.flush();
  doc = store.getDoc();
  assert.equal(doc.classes.length, classCount);
  assert.deepEqual(classNamed(doc, 'Period 1').roster, ['CN2026A', 'CN2026B', 'CN2026C', 'CN2026D']);
});

await check('a name matching two classes already in the year is refused, not guessed; an archived class is refused', async () => {
  const year = {
    year: '2026-2027',
    classes: [
      { id: 'c_x1', name: 'Period 1', archived: false, roster: ['AA1'] },
      { id: 'c_x2', name: 'period 1', archived: false, roster: ['BB2'] },
      { id: 'c_x3', name: 'Old Block', archived: true, roster: ['CC3'] },
    ],
    students: [{ id: 'AA1', first: 'A', last: 'A' }, { id: 'BB2', first: 'B', last: 'B' }, { id: 'CC3', first: 'C', last: 'C' }],
  };
  const file = csv('Name,ID,Class\nA A,AA1,PERIOD 1\nC C,CC3,old block\n');
  const plan = planImport(year, file, matchHeaders(file.headers), '');
  assert.equal(plan.ready, false);
  assert.deepEqual(plan.refusals.map((r) => [r.code, r.rows]), [['class_name_twice', [2]], ['class_archived', [3]]]);
  assert.match(plan.refusals[0].message, /^“PERIOD 1” matches 2 classes already in 2026-2027: “Period 1” and “period 1”\./);
  assert.match(plan.refusals[1].message, /^“Old Block” is an archived class in 2026-2027/);
});

/* ── a file naming old and new classes ─────────────────────────────────────── */

await check('a file naming a class the year has and one it does not: reconciled and made, in one save', async () => {
  const { store } = await sampleYear();
  const rev = store.getDoc().rev;
  /* Sample Block B keeps H2N5ZC, loses D9F6GJ, gains K7M3QX (Ivy, from Sample Block A: she joins, she is
     not a clash). Block N is new, with one code to make. */
  const file = csv('Name,ID,Class\n"Fixture, Lena",H2N5ZC,sample block b\n"Sample, Ivy",K7M3QX,Sample Block B\n'
    + '"Newman, Jo",,Block N\n');
  const plan = planImport(store.getDoc(), file, matchHeaders(file.headers), '');
  assert.equal(plan.ready, true, JSON.stringify(plan.refusals));
  assert.deepEqual(plan.classes.map((c) => [c.name, c.existing]), [['Sample Block B', true], ['Block N', false]]);
  assert.equal(plan.rows[1].status, 'joins');
  assert.deepEqual(plan.rows[1].joinsFrom, ['Sample Block A']);
  assert.equal(plan.codesToMake, 1);
  const out = importFile(store, file);
  assert.equal(out.ok, true);
  await store.flush();
  const doc = store.getDoc();
  assert.equal(doc.rev, rev + 1);
  assert.deepEqual(classNamed(doc, 'Sample Block B').roster, ['H2N5ZC', 'K7M3QX']);
  assert.deepEqual(classNamed(doc, 'Sample Block A').roster, ['K7M3QX', 'P4R8TW'], 'Ivy was taken off her other class');
  assert.ok(student(doc, 'D9F6GJ'), 'Theo was deleted');
  const n = classNamed(doc, 'Block N');
  assert.equal(n.roster.length, 1);
  assert.equal(student(doc, n.roster[0]).idFrom, 'random');

  /* An id already in the year in a row for a NEW class is still WO-1.9's clash. */
  const clash = csv('Name,ID,Class\n"Sample, Ivy",K7M3QX,Block Z\n');
  assert.deepEqual(planImport(doc, clash, matchHeaders(clash.headers), '').refusals.map((r) => r.code), ['roster_id_collision']);
});

await check('a folder the file brings is shown and stored; the Picker\'s old folder name is dropped with the old folder', async () => {
  const { store } = await sampleYear();
  const file = csv('Name,ID,Class,Folder\n"Sample, Ivy",K7M3QX,Sample Block A,fakeFolderIdChangedForIvy01\n'
    + '"Example, Omar",P4R8TW,Sample Block A,\n');
  const plan = planImport(store.getDoc(), file, matchHeaders(file.headers), '');
  assert.deepEqual(plan.rows[0].folderChange, { from: 'fakeFolderId0001', to: 'fakeFolderIdChangedForIvy01' });
  assert.equal(plan.classes[0].reconcile.counts.folders, 1);
  importFile(store, file);
  await store.flush();
  const ivy = student(store.getDoc(), 'K7M3QX');
  assert.equal(ivy.folderId, 'fakeFolderIdChangedForIvy01');
  assert.equal('folderName' in ivy, false);
  assert.equal(student(store.getDoc(), 'P4R8TW').folderId, 'fakeFolderId0002', 'a blank cell cleared a folder');
});

/* ── WO-1.15: an id typed by hand, met by the file it replaced ─────────────── */

await check('re-importing the original CSV after a hand id edit warns, naming both ids, before anything is saved', async () => {
  const { store, backend } = await sampleYear();
  assert.equal(importFile(store, fileOf('roster-reimport-before.csv')).ok, true);
  await store.flush();
  /* Nadia's CSV id RB2026A typed over by hand (WO-1.10). */
  const edited = editStudentId(store, 'RB2026A', 'HAND7Q');
  assert.equal(edited.ok, true, edited.message);
  await store.flush();

  const original = fileOf('roster-reimport-before.csv');
  const plan = planImport(store.getDoc(), original, matchHeaders(original.headers), '');
  /* A warning, not a refusal: the teacher may mean it. */
  assert.equal(plan.ready, true, JSON.stringify(plan.refusals));
  const [c] = plan.classes;
  assert.deepEqual(c.reconcile.removed.map((r) => r.id), ['HAND7Q']);
  assert.deepEqual(c.reconcile.entries.filter((e) => e.status === 'new').map((e) => e.id), ['RB2026A']);
  assert.deepEqual(c.idEdits.map((p) => [p.editedId, p.fileId, p.row.row]), [['HAND7Q', 'RB2026A', 2]]);
  assert.match(c.idEdits[0].message, /^Okonkwo, Nadia’s id was changed by hand to “HAND7Q”\. This file has Okonkwo, Nadia under “RB2026A” \(row 2\)/);
  assert.match(c.idEdits[0].message, /“RB2026A” is added as a new student with no folder and “HAND7Q” is taken off the Sample Block R roster/);

  /* Warned and still imported if she presses the button: nothing was saved by the warning. */
  const rev = store.getDoc().rev;
  const puts = backend.puts;
  planImport(store.getDoc(), original, matchHeaders(original.headers), '');
  await store.flush();
  assert.equal(store.getDoc().rev, rev);
  assert.equal(backend.puts, puts);
});

await check('no warning without a hand-typed id, or without the same name, or once the file carries the edited id', async () => {
  const { store } = await sampleYear();
  importFile(store, fileOf('roster-reimport-before.csv'));
  await store.flush();
  /* A CSV id dropped and a new id with the same name: no hand edit, no warning. */
  const swapped = csv('First Name,Last Name,Student ID,Class\nNadia,Okonkwo,RB2026Z,Sample Block R\n'
    + 'Felix,Marchetti,RB2026B,Sample Block R\nRosa,Lindqvist,RB2026C,Sample Block R\nTomas,Achebe,RB2026D,Sample Block R\n');
  assert.equal(planImport(store.getDoc(), swapped, matchHeaders(swapped.headers), '').classes[0].idEdits, undefined);

  editStudentId(store, 'RB2026A', 'HAND7Q');
  await store.flush();
  /* Hand-typed, but the new row is someone else: no pair is claimed on a different name. */
  const other = csv('First Name,Last Name,Student ID,Class\nNadine,Okonkwo,RB2026A,Sample Block R\n'
    + 'Felix,Marchetti,RB2026B,Sample Block R\nRosa,Lindqvist,RB2026C,Sample Block R\nTomas,Achebe,RB2026D,Sample Block R\n');
  assert.equal(planImport(store.getDoc(), other, matchHeaders(other.headers), '').classes[0].idEdits, undefined);
  /* The file updated with the edited id: nothing removed, nothing to warn of. */
  const updated = csv('First Name,Last Name,Student ID,Class\nNadia,Okonkwo,HAND7Q,Sample Block R\n'
    + 'Felix,Marchetti,RB2026B,Sample Block R\nRosa,Lindqvist,RB2026C,Sample Block R\nTomas,Achebe,RB2026D,Sample Block R\n');
  assert.equal(planImport(store.getDoc(), updated, matchHeaders(updated.headers), '').classes[0].idEdits, undefined);
});

await check('probableIdEdits: pairs each removed hand-typed id with one new row of the same name, at most once', () => {
  const doc = {
    classes: [{ id: 'c_1', name: 'B', roster: ['H1', 'H2', 'C1'] }],
    students: [
      { id: 'H1', idFrom: 'manual', first: 'Sam', last: 'Lee' },
      { id: 'H2', idFrom: 'manual', first: 'Sam', last: 'Lee' },
      { id: 'C1', idFrom: 'csv', first: 'Ana', last: 'Cruz' },
    ],
  };
  const plan = planReconcile(doc, 'c_1', [
    { id: 'N1', first: 'Sam', last: 'Lee' }, { id: 'N2', first: 'Ana', last: 'Cruz' },
  ]);
  assert.deepEqual(probableIdEdits(plan).map((p) => [p.editedId, p.fileId]), [['H1', 'N1']]);
});

/* ── the reconcile on its own (what WO-1.12 will call) ─────────────────────── */

await check('planReconcile / applyReconcile: an empty class takes rows with no id, as new students with drawn codes', () => {
  const doc = { classes: [{ id: 'c_e', name: 'Empty', roster: [] }], students: [{ id: 'X1', first: 'X', last: 'One' }] };
  const plan = planReconcile(doc, 'c_e', [{ id: '', first: 'New', last: 'Kid' }, { id: 'X1', first: 'X', last: 'One' }]);
  assert.equal(plan.canMint, true);
  assert.deepEqual(plan.entries.map((e) => e.status), ['new', 'joins']);
  assert.throws(() => applyReconcile(structuredClone(doc), plan), /no id and no code/);
  const done = applyReconcile(doc, plan, { codes: new Map([[plan.entries[0], 'ZZZZZZ']]) });
  assert.deepEqual(done.added, ['ZZZZZZ']);
  assert.deepEqual(doc.classes[0].roster, ['ZZZZZZ', 'X1']);
  assert.deepEqual(doc.students[1], { id: 'ZZZZZZ', idFrom: 'random', first: 'New', last: 'Kid' });
});

await check('applyReconcile refuses a plan with unmatched rows BEFORE changing anything; idFrom planbook for WO-1.12', () => {
  const doc = { classes: [{ id: 'c_1', name: 'B', roster: ['S1'] }], students: [{ id: 'S1', idFrom: 'planbook', first: 'A', last: 'B' }] };
  const bad = planReconcile(doc, 'c_1', [{ id: '', first: 'No', last: 'Id' }]);
  assert.equal(bad.noId.length, 1);
  const snapshot = structuredClone(doc);
  assert.throws(() => applyReconcile(doc, bad), /cannot be matched/);
  assert.deepEqual(doc, snapshot, 'a refused apply changed the document');
  const good = planReconcile(doc, 'c_1', [{ id: 's_new01', first: 'C', last: 'D' }]);
  applyReconcile(doc, good, { idFrom: 'planbook' });
  assert.deepEqual(doc.classes[0].roster, ['s_new01']);
  assert.equal(doc.students.find((s) => s.id === 's_new01').idFrom, 'planbook');
  assert.equal(doc.students.find((s) => s.id === 'S1').idFrom, 'planbook', 'the removed student is kept as they were');
  assert.throws(() => planReconcile(doc, 'c_gone', []), /no class with that id/);
});

results.forEach((l) => console.log(l));
console.log(failures ? `\n${failures} failed` : '\nall passed');
process.exitCode = failures ? 1 : 0;
