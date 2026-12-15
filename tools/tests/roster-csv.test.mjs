/* A class list from a CSV (WO-1.9): app/shell/roster-csv.js, in bare Node, over the fixtures in
   data/samples/ (all fictional) and the real store (app/shell/store.js) on an in-memory backend.

     - every header variant in the fixtures is matched to what it should be read as;
     - a file is read with the mapping on screen, and changing the mapping changes what is read;
     - a file with no id column COUNTS its codes when it is read, and draws them only on the import;
     - every refusal (an id that breaks qr-spec.md § 1, ids that clash in the file or with the year, a
       row with no name, and the two this work order adds: a row with no class, and a class already in
       the year, which WO-1.11 turned from a refusal into a reconcile, refused only when the file has no
       ids to match on) names the row and the id, and leaves the year document, its rev and what is
       stored exactly as they were;
     - a folder link is stored as its folder id, and a malformed one is named and not stored.

   Run:  node tools/tests/roster-csv.test.mjs */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  readCsvFile, matchHeaders, checkMapping, planImport, buildImport, importRoster, splitFullName,
  folderFrom, displayName, FIELDS, MAX_FILE_BYTES,
} from '../../app/shell/roster-csv.js';
import { createStore } from '../../app/shell/store.js';
import { createClass } from '../../app/shell/roster-hand.js';
import { parseBackup } from '../../app/shell/backup-file.js';
import { checkStudentId } from '../../app/core/logic/ids.js';
import { CODE_ALPHABET } from '../../app/shell/ids.js';

const REPO = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const sample = (name) => readFileSync(join(REPO, 'data', 'samples', name), 'utf8');
const fileOf = (name) => {
  const f = readCsvFile(sample(name));
  assert.ok(f.ok, name + ': ' + f.message);
  return f;
};

let failures = 0;
const results = [];
const check = async (label, fn) => {
  try { await fn(); results.push(`  ok    ${label}`); }
  catch (e) { failures++; results.push(`  FAIL  ${label}  — ${e.stack || e.message}`); }
};

/* ── fakes: store.test.mjs's backend, and a counter on crypto ───────────── */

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

/* A store with the 2026-2027 sample year restored: 2 classes (Sample Block A, Sample Block B) and 4
   students, among them K7M3QX (Sample, Ivy). */
async function sampleYear() {
  const backend = memoryBackend();
  const store = makeStore(backend);
  await store.boot();
  await store.restore(parseBackup(sample('portfolios-2026-2027-sample-backup.json'), 'sample.json').doc);
  await store.flush();
  return { store, backend };
}

/* Counts every call to crypto.getRandomValues while fn runs (the real one still answers). */
async function countingDraws(fn) {
  const real = globalThis.crypto.getRandomValues.bind(globalThis.crypto);
  let calls = 0;
  const desc = Object.getOwnPropertyDescriptor(globalThis, 'crypto');
  const fake = { getRandomValues(a) { calls++; return real(a); }, randomUUID: () => 'x' };
  Object.defineProperty(globalThis, 'crypto', { value: fake, configurable: true, writable: true });
  try { const out = await fn(); return { out, calls }; }
  finally { Object.defineProperty(globalThis, 'crypto', desc); }
}

/* Every refusal must leave the store untouched: the document (by content), rev, the stored record and
   the number of writes. */
async function assertUnchanged(store, backend, act) {
  const doc = structuredClone(store.getDoc());
  const stored = structuredClone(backend.records.get(doc.year));
  const puts = backend.puts;
  const out = await act();
  await store.flush();
  assert.deepEqual(store.getDoc(), doc, 'the open document changed');
  assert.deepEqual(backend.records.get(doc.year), stored, 'the stored record changed');
  assert.equal(backend.puts, puts, 'something was written');
  assert.equal(store.hasUnsaved(), false);
  return out;
}

const mapped = (file) => Object.fromEntries(file.headers.map((h, i) => [h, matchHeaders(file.headers)[i]]));

/* ── the header variants ─────────────────────────────────────────────────── */

await check('every header variant in the fixtures is matched to what it should be read as', () => {
  assert.deepEqual(mapped(fileOf('roster-block-c-no-ids.csv')),
    { 'Student Name': 'name', Section: 'class', Portfolio: 'folder', Email: 'skip' });
  assert.deepEqual(mapped(fileOf('roster-two-periods-with-ids.csv')),
    { 'First Name': 'first', 'Last Name': 'last', 'Student ID': 'id', Period: 'class', 'Folder ID': 'folder' });
  assert.deepEqual(mapped(fileOf('roster-last-first-header.csv')),
    { 'Last, First': 'name', ID: 'id', Class: 'class' });
  assert.deepEqual(mapped(fileOf('roster-given-surname.csv')),
    { 'Given name': 'first', Surname: 'last', 'Student number': 'id', Block: 'class', 'Drive folder': 'folder' });
  assert.deepEqual(mapped(fileOf('roster-name-only.csv')), { Name: 'name' });
  assert.deepEqual(mapped(fileOf('roster-refused-bad-id.csv')),
    { 'Last, First': 'name', 'Student ID': 'id', Class: 'class' });
});

await check('more variants: a bare `Student`, `lastname`, `Folder ID` is a folder not an id, `Class ID` is not an id', () => {
  assert.deepEqual(matchHeaders(['Student', 'Hour']), ['name', 'class']);
  assert.deepEqual(matchHeaders(['lastname', 'first_name', 'Course']), ['last', 'first', 'class']);
  assert.deepEqual(matchHeaders(['Folder ID', 'Student Number']), ['folder', 'id']);
  assert.deepEqual(matchHeaders(['Class ID', 'Name']), ['class', 'name']);
  assert.deepEqual(matchHeaders(['Phone', 'Email', 'Notes']), ['skip', 'skip', 'skip']);
});

await check('a row-number column (`No.`, `Number`) is not proposed as the id; `ID`, `Student ID`, `Student Number`, `Code` still are (WO-1.15)', () => {
  /* The review's file: its `No.` column is a list's row numbers, 1, 2, 3. */
  assert.deepEqual(matchHeaders(readCsvFile('No.,Last Name,First Name\n1,Smith,Bob\n').headers), ['skip', 'last', 'first']);
  for (const h of ['No.', 'No', 'Number', ' number ', 'NO.']) assert.deepEqual(matchHeaders([h, 'Name']), ['skip', 'name'], h);
  for (const h of ['ID', 'Student ID', 'Student Number', 'Student number', 'Student No.', 'Code', 'student code', 'StudentID']) {
    assert.deepEqual(matchHeaders([h, 'Name']), ['id', 'name'], h);
  }
  /* The fixture headers that are ids, from the check above, are unchanged by the narrower rule. */
  assert.equal(mapped(fileOf('roster-given-surname.csv'))['Student number'], 'id');
  assert.equal(mapped(fileOf('roster-two-periods-with-ids.csv'))['Student ID'], 'id');
  assert.equal(mapped(fileOf('roster-last-first-header.csv')).ID, 'id');
});

await check('one column is one field: a second match is left Not imported, and first+last beat a full name', () => {
  assert.deepEqual(matchHeaders(['ID', 'Student ID', 'Name']), ['id', 'skip', 'name']);
  assert.deepEqual(matchHeaders(['Name', 'Last Name', 'First Name']), ['skip', 'last', 'first']);
});

await check('the menu offers every field, Not imported first', () => {
  assert.deepEqual(FIELDS.map((f) => f.id), ['skip', 'name', 'last', 'first', 'class', 'id', 'folder']);
});

/* ── the file ────────────────────────────────────────────────────────────── */

await check('a file that is not a class list is named, before any column is matched', () => {
  assert.match(readCsvFile('').message, /empty/);
  assert.match(readCsvFile('﻿  \r\n').message, /empty/);
  assert.match(readCsvFile(',,,\n,,\n').message, /only separators/);
  assert.match(readCsvFile(sample('portfolios-2026-2027-sample-backup.json')).message, /JSON file.*Settings/);
  assert.match(readCsvFile('Name,Class\n').message, /header row but no students/);
  assert.equal(MAX_FILE_BYTES, 2 * 1024 * 1024);
});

await check('row numbers are the spreadsheet\'s: blank rows are skipped and keep everyone else\'s number', () => {
  const f = readCsvFile('\n"Last, First",Class\n"Adeyemi, Joy",B\n\n,\n"Chen, Alex",B\n');
  assert.deepEqual(f.headers, ['Last, First', 'Class']);
  assert.deepEqual(f.rows.map((r) => r.row), [3, 6]);
});

await check('a column with no heading is shown as "Column n"', () => {
  assert.deepEqual(readCsvFile('Name,,Class\nJoy Adeyemi,x,B\n').headers, ['Name', 'Column 2', 'Class']);
});

/* ── reading the rows ────────────────────────────────────────────────────── */

await check('Excel\'s CSV (BOM, CRLF, quoted Last, First, a doubled quote, an empty last line) reads whole', () => {
  const file = fileOf('roster-block-c-no-ids.csv');
  const plan = planImport({ year: '2026-2027', classes: [], students: [] }, file, matchHeaders(file.headers), '');
  assert.equal(plan.ready, true, JSON.stringify(plan.refusals.concat(plan.problems)));
  assert.deepEqual(plan.rows.map((r) => [r.row, r.last, r.first]), [
    [2, 'Adeyemi', 'Joy'], [3, 'Brennan', 'Mason'], [4, 'Chen', 'Alex'], [5, 'Okafor', 'Sam "Sammy"'],
    [6, 'Rivera Jr.', 'Jordan'],
  ]);
  assert.deepEqual(plan.classes, [{ name: 'Block C', count: 5, existing: false }]);
  assert.equal(plan.idHeader, '');
  assert.equal(plan.codesToMake, 5);
});

await check('a missing column: a short row reads its missing cells as empty, and still imports', () => {
  const file = fileOf('roster-given-surname.csv');
  const plan = planImport({ year: '2026-2027', classes: [], students: [] }, file, matchHeaders(file.headers), '');
  assert.equal(plan.ready, true);
  assert.deepEqual(plan.rows[1], {
    row: 3, first: 'Alex', last: 'Chen', className: 'Block E', id: 'AC.27', idFrom: 'csv',
    folderId: '', folderValue: '', folderBad: false,
  });
});

await check('a missing column the import needs: no name column is a problem, and no row is read', () => {
  const file = readCsvFile('Student ID,Class\nJA2026,B\n');
  const plan = planImport({ year: '2026-2027', classes: [], students: [] }, file, matchHeaders(file.headers), '');
  assert.equal(plan.ready, false);
  assert.deepEqual(plan.problems.map((p) => p.code), ['no_name_column']);
  assert.deepEqual(plan.rows, []);
});

await check('the mapping on screen is what is read: changing a column changes the plan', () => {
  const file = fileOf('roster-two-periods-with-ids.csv');
  const year = { year: '2026-2027', classes: [], students: [] };
  const proposed = matchHeaders(file.headers);
  assert.equal(planImport(year, file, proposed, '').codesToMake, 0);
  /* The id column set to Not imported: every row gets a code instead. */
  const noIds = proposed.map((m) => (m === 'id' ? 'skip' : m));
  const plan = planImport(year, file, noIds, '');
  assert.equal(plan.codesToMake, 4);
  assert.equal(plan.idHeader, '');
  /* The class column set to Not imported: the teacher names the class, and it is one class. */
  const noClass = proposed.map((m) => (m === 'class' ? 'skip' : m));
  assert.deepEqual(planImport(year, file, noClass, '').problems.map((p) => p.code), ['class_name_missing']);
  assert.deepEqual(planImport(year, file, noClass, '  Block J ').classes, [{ name: 'Block J', count: 4, existing: false }]);
});

await check('the mapping\'s own problems: a field on two columns, two name sources, a first name alone', () => {
  const h = ['A', 'B', 'C'];
  assert.deepEqual(checkMapping(['name', 'id', 'id'], h).map((p) => p.code), ['column_twice']);
  assert.match(checkMapping(['name', 'id', 'id'], h)[0].message, /“B” and “C”/);
  assert.deepEqual(checkMapping(['name', 'last', 'skip'], h).map((p) => p.code), ['name_twice']);
  assert.deepEqual(checkMapping(['first', 'skip', 'skip'], h).map((p) => p.code), ['no_name_column']);
  assert.deepEqual(checkMapping(['last', 'skip', 'skip'], h), []);
});

await check('one class per file: with no class column the teacher names it, and an empty name is not a class', () => {
  const file = fileOf('roster-name-only.csv');
  const year = { year: '2026-2027', classes: [], students: [] };
  const plan = planImport(year, file, matchHeaders(file.headers), '   ');
  assert.equal(plan.ready, false);
  assert.deepEqual(plan.problems.map((p) => p.code), ['class_name_missing']);
  const named = planImport(year, file, matchHeaders(file.headers), 'Block K');
  assert.equal(named.ready, true);
  assert.deepEqual(named.rows.map((r) => [r.last, r.first, r.className]),
    [['Adeyemi', 'Joy', 'Block K'], ['Brennan', 'Mason', 'Block K'], ['Cher', '', 'Block K']]);
});

await check('a full name: Last, First at the first comma; otherwise First Last at the last space', () => {
  assert.deepEqual(splitFullName(' Adeyemi ,  Joy '), { last: 'Adeyemi', first: 'Joy' });
  assert.deepEqual(splitFullName('Rivera Jr., Jordan'), { last: 'Rivera Jr.', first: 'Jordan' });
  assert.deepEqual(splitFullName('Mary Jo Smith'), { last: 'Smith', first: 'Mary Jo' });
  assert.deepEqual(splitFullName('Cher'), { last: 'Cher', first: '' });
  assert.equal(displayName({ first: 'Joy', last: 'Adeyemi' }), 'Adeyemi, Joy');
  assert.equal(displayName({ first: '', last: 'Cher' }), 'Cher');
});

/* ── codes: counted when read, drawn only on the import ─────────────────── */

await check('a file without an id column COUNTS its codes when read and draws none; the import draws them', async () => {
  const { store, backend } = await sampleYear();
  const file = fileOf('roster-block-c-no-ids.csv');
  const mapping = matchHeaders(file.headers);

  const read = await countingDraws(() => planImport(store.getDoc(), file, mapping, ''));
  assert.equal(read.out.codesToMake, 5);
  assert.equal(read.calls, 0, 'reading the file drew a random number');
  assert.equal(store.getDoc().students.length, 4, 'reading the file added a student');

  const rev = store.getDoc().rev;
  const done = await countingDraws(() => importRoster(store, file, mapping, ''));
  assert.equal(done.out.ok, true);
  assert.ok(done.calls >= 6, `the import drew ${done.calls} times (5 codes and a class id)`);
  await store.flush();

  const doc = store.getDoc();
  assert.equal(doc.rev, rev + 1, 'the whole file is one save');
  const added = doc.students.slice(4);
  assert.equal(added.length, 5);
  for (const s of added) {
    assert.equal(s.idFrom, 'random');
    assert.equal(s.id.length, 6);
    assert.ok([...s.id].every((c) => CODE_ALPHABET.includes(c)), s.id);
    assert.deepEqual(checkStudentId(s.id), { ok: true });
  }
  const all = doc.students.map((s) => s.id);
  assert.equal(new Set(all).size, all.length, 'every id in the year is unique');
  assert.deepEqual(backend.records.get('2026-2027').students, doc.students, 'and it is what is stored');
});

await check('codes are never a sequence: a drawn code is checked against the year, the file and the codes before it', () => {
  const file = fileOf('roster-last-first-header.csv');   // one row with an empty id cell
  const year = { year: '2026-2027', classes: [], students: [{ id: 'AAAAAA', first: 'A', last: 'B' }] };
  const plan = planImport(year, file, matchHeaders(file.headers), '');
  assert.equal(plan.codesToMake, 1);
  const seen = [];
  const built = buildImport(plan, year, {
    studentCode: (taken) => { seen.push(new Set(taken)); return 'BBBBBB'; },
    recordId: (prefix) => prefix + '_testclass01',
  });
  assert.ok(seen[0].has('AAAAAA') && seen[0].has('SD-0107') && seen[0].has('KL-0108'));
  assert.deepEqual(built.students.map((s) => [s.id, s.idFrom]),
    [['SD-0107', 'csv'], ['KL-0108', 'csv'], ['BBBBBB', 'random']]);
  const src = readFileSync(join(REPO, 'app', 'shell', 'roster-csv.js'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
  assert.ok(!/Math\.random/.test(src), 'roster-csv.js uses Math.random');
  assert.ok(!/1001|\+\s*i\b|String\(\s*\w+\s*\+/.test(src), 'roster-csv.js builds an id from a counter');
});

await check('a file with ids: idFrom "csv" on every student, two classes from the Period column, roster in file order', async () => {
  const { store } = await sampleYear();
  const file = fileOf('roster-two-periods-with-ids.csv');
  const out = importRoster(store, file, matchHeaders(file.headers), '');
  assert.equal(out.ok, true);
  await store.flush();
  const doc = store.getDoc();
  const [p1, p2] = doc.classes.slice(2);
  assert.match(p1.id, /^c_[0-9a-z]{10}$/);
  assert.deepEqual({ ...p1, id: 'x' }, { id: 'x', name: 'Period 1', archived: false, roster: ['MB2026', 'H8WC3D'] });
  assert.deepEqual({ ...p2, id: 'x' }, { id: 'x', name: 'Period 2', archived: false, roster: ['T9BX4M', 'Q2NV7K'] });
  assert.deepEqual(doc.students.slice(4), [
    { id: 'MB2026', idFrom: 'csv', first: 'Mason', last: 'Brennan' },
    { id: 'H8WC3D', idFrom: 'csv', first: 'Sofia', last: 'Delgado', folderId: 'fakeFolderIdForSampleRosterSD03' },
    { id: 'T9BX4M', idFrom: 'csv', first: 'Priya', last: 'Nguyen' },
    { id: 'Q2NV7K', idFrom: 'csv', first: 'Eamon', last: 'Fitzgerald' },
  ]);
});

/* ── refusals: by name, and nothing saved ───────────────────────────────── */

await check('an id that breaks qr-spec.md § 1 is refused, naming the row, the id and the character; nothing saved', async () => {
  const { store, backend } = await sampleYear();
  const file = fileOf('roster-refused-bad-id.csv');
  const out = await assertUnchanged(store, backend, () => importRoster(store, file, matchHeaders(file.headers), ''));
  assert.equal(out.ok, false);
  const r = out.plan.refusals;
  assert.deepEqual(r.map((x) => [x.code, x.rows, x.id]), [
    ['id_not_encodable', [2], '2026|0042'],
    ['id_not_encodable', [3], 'Mason Brennan'],
    ['id_not_encodable', [4], 'ABCDEFGHIJKLMNOPQRSTUVWXY'],
  ]);
  assert.match(r[0].message, /^Row 2: the id “2026\|0042” has “\|” \(U\+007C\)/);
  assert.match(r[1].message, /^Row 3: the id “Mason Brennan” has a space \(U\+0020\)/);
  assert.match(r[2].message, /^Row 4: the id “ABCDEFGHIJKLMNOPQRSTUVWXY” is 25 characters long, and an id can be at most 24/);
});

await check('a bad id offers "leave the cell empty" only where an empty cell would get a new code (WO-1.14)', async () => {
  const { store, backend } = await sampleYear();
  const EMPTY = 'leave the cell empty';
  /* Sample Block A has students: it matches on ids, and an empty cell there is refused. */
  const file = readCsvFile('Name,ID,Class\nJoy Adeyemi,2026|0042,Sample Block A\n');
  const out = await assertUnchanged(store, backend, () => importRoster(store, file, matchHeaders(file.headers), ''));
  assert.equal(out.ok, false);
  assert.deepEqual(out.plan.refusals.map((x) => [x.code, x.rows, x.id]), [['id_not_encodable', [2], '2026|0042']]);
  const said = out.plan.refusals[0].message;
  assert.ok(!said.includes(EMPTY), said);
  assert.match(said, /Fix the id in the spreadsheet\. “Sample Block A” is already in 2026-2027 and is matched on each student’s id, so an empty id cell there would be refused/);
  /* What it warns of is so: the same row with the cell empty is refused, and gets no code. */
  const empty = readCsvFile('Name,ID,Class\nJoy Adeyemi,,Sample Block A\n');
  const emptyPlan = planImport(store.getDoc(), empty, matchHeaders(empty.headers), '');
  assert.deepEqual(emptyPlan.refusals.map((x) => x.code), ['reimport_row_no_id']);
  assert.equal(emptyPlan.codesToMake, 0);

  /* The same bad id for a new class still offers it, and that empty cell would get a code. */
  const fresh = readCsvFile('Name,ID,Class\nJoy Adeyemi,2026|0042,Block Z\n');
  const freshPlan = planImport(store.getDoc(), fresh, matchHeaders(fresh.headers), '');
  assert.deepEqual(freshPlan.refusals.map((x) => x.code), ['id_not_encodable']);
  assert.ok(freshPlan.refusals[0].message.includes(EMPTY + ' for a new code'), freshPlan.refusals[0].message);
  const freshEmpty = readCsvFile('Name,ID,Class\nJoy Adeyemi,,Block Z\n');
  assert.equal(planImport(store.getDoc(), freshEmpty, matchHeaders(freshEmpty.headers), '').codesToMake, 1);

  /* A class the year has with no students yet mints, so it offers it too (the reconcile's canMint). */
  const doc = structuredClone(store.getDoc());
  doc.classes.push({ id: 'c_emptytest', name: 'Empty Block', archived: false, roster: [] });
  const intoEmpty = readCsvFile('Name,ID,Class\nJoy Adeyemi,2026|0042,Empty Block\n');
  const emptyClassPlan = planImport(doc, intoEmpty, matchHeaders(intoEmpty.headers), '');
  assert.equal(emptyClassPlan.classes[0].reconcile.canMint, true);
  assert.ok(emptyClassPlan.refusals[0].message.includes(EMPTY + ' for a new code'), emptyClassPlan.refusals[0].message);

  /* One file, both kinds of row: each told what is true for its own class. */
  const both = readCsvFile('Name,ID,Class\nJoy Adeyemi,2026|0042,Sample Block A\nAlex Chen,AC 01,Block Z\n');
  const bothPlan = planImport(store.getDoc(), both, matchHeaders(both.headers), '');
  assert.deepEqual(bothPlan.refusals.map((x) => [x.rows[0], x.message.includes(EMPTY)]), [[2, false], [3, true]]);
});

await check('an id is never cleaned up: a padded id is refused for its space, not trimmed to pass', () => {
  const file = readCsvFile('Name,ID,Class\nJoy Adeyemi, K7M3QX,B\nAlex Chen,   ,B\n');
  const plan = planImport({ year: '2026-2027', classes: [], students: [] }, file, matchHeaders(file.headers), '');
  assert.deepEqual(plan.refusals.map((x) => [x.code, x.id]), [['id_not_encodable', ' K7M3QX']]);
  /* A cell of spaces holds no id at all: that row gets a code. */
  assert.equal(plan.rows[1].idFrom, 'random');
});

await check('ids that clash in the file, and with the year, are refused (roster_id_collision), naming rows and id; nothing saved', async () => {
  const { store, backend } = await sampleYear();
  const file = fileOf('roster-refused-id-clash.csv');
  const out = await assertUnchanged(store, backend, () => importRoster(store, file, matchHeaders(file.headers), ''));
  assert.equal(out.ok, false);
  const r = out.plan.refusals;
  assert.deepEqual(r.map((x) => [x.code, x.rows, x.id]), [
    ['roster_id_collision', [3, 4], 'MB2026'],
    ['roster_id_collision', [5], 'K7M3QX'],
  ]);
  assert.match(r[0].message, /^Rows 3 and 4 both have the id “MB2026”/);
  assert.match(r[1].message, /^Row 5: the id “K7M3QX” already belongs to Sample, Ivy in 2026-2027/);
});

await check('ids clash exactly: MB2026 and mb2026 are two ids', () => {
  const file = readCsvFile('Name,ID,Class\nA B,MB2026,X\nC D,mb2026,X\n');
  assert.equal(planImport({ year: 'y', classes: [], students: [] }, file, matchHeaders(file.headers), '').ready, true);
});

/* ── WO-1.15: the review's corrections ───────────────────────────────────── */

/* The review's year: the sample year, plus Period 1 holding Joy Adeyemi, id `1`, folder F_JOY, and an
   empty Period 2 made with the + (roster-hand.js createClass(), as the screen makes it). */
async function reviewYear() {
  const { store, backend } = await sampleYear();
  store.update((d) => {
    d.students.push({ id: '1', idFrom: 'csv', first: 'Joy', last: 'Adeyemi', folderId: 'F_JOY' });
    d.classes.push({ id: 'c_period1', name: 'Period 1', archived: false, roster: ['1'] });
  });
  const made = createClass(store, 'Period 2', { recordId: () => 'c_period2' });
  assert.equal(made.ok, true);
  await store.flush();
  return { store, backend };
}
const joyOf = (doc) => ({
  joy: doc.students.filter((s) => s.id === '1'),
  rosters: doc.classes.filter((c) => c.roster.includes('1')).map((c) => c.name),
});

await check('the review\'s example: Joy\'s id with Bob\'s name, into an EMPTY Period 2 made with +, is refused (joins_other_name); Joy unchanged', async () => {
  const { store, backend } = await reviewYear();
  const before = joyOf(store.getDoc());
  /* `No.` is no longer proposed as the id, so the teacher would have to choose it: chosen here, by hand. */
  const file = readCsvFile('No.,Last Name,First Name\n1,Smith,Bob\n');
  const mapping = ['id', 'last', 'first'];
  const out = await assertUnchanged(store, backend, () => importRoster(store, file, mapping, { classId: 'c_period2' }));
  assert.equal(out.ok, false);
  assert.equal(out.plan.ready, false);
  assert.deepEqual(out.plan.refusals.map((x) => [x.code, x.rows, x.id]), [['joins_other_name', [2], '1']]);
  const said = out.plan.refusals[0].message;
  /* Both people, the other's classes, and what to do; an empty Period 2 makes a code, so that is offered. */
  assert.match(said, /^Row 2: the id “1” already belongs to Adeyemi, Joy, in “Period 1”, but this row names Smith, Bob\./);
  assert.match(said, /give this row its own id, or leave the cell empty for a new code\./);
  assert.deepEqual(joyOf(store.getDoc()), before);
  assert.deepEqual(before.joy, [{ id: '1', idFrom: 'csv', first: 'Joy', last: 'Adeyemi', folderId: 'F_JOY' }]);
  assert.deepEqual(before.rosters, ['Period 1']);
});

await check('the same with Period 2 holding students, and from All classes by its name: refused, Joy unchanged', async () => {
  const { store, backend } = await reviewYear();
  store.update((d) => {
    d.students.push({ id: 'P2X01', idFrom: 'csv', first: 'Lena', last: 'Fixture' });
    d.classes.find((c) => c.id === 'c_period2').roster.push('P2X01');
  });
  await store.flush();
  const before = joyOf(store.getDoc());
  const file = readCsvFile('ID,Last Name,First Name\nP2X01,Fixture,Lena\n1,Smith,Bob\n');
  const fixed = await assertUnchanged(store, backend,
    () => importRoster(store, file, matchHeaders(file.headers), { classId: 'c_period2' }));
  assert.deepEqual(fixed.plan.refusals.map((x) => [x.code, x.rows, x.id]), [['joins_other_name', [3], '1']]);
  /* A class with students would refuse an empty cell, so that is not offered (WO-1.14's rule). */
  const said = fixed.plan.refusals[0].message;
  assert.ok(!said.includes('leave the cell empty'), said);
  assert.match(said, /give this row its own id\. “Period 2” already has students/);

  /* From All classes, the class named in a column. */
  const named = readCsvFile('ID,Last Name,First Name,Class\nP2X01,Fixture,Lena,Period 2\n1,Smith,Bob,period 2\n');
  const all = await assertUnchanged(store, backend, () => importRoster(store, named, matchHeaders(named.headers), ''));
  assert.deepEqual(all.plan.refusals.map((x) => [x.code, x.rows]), [['joins_other_name', [3]]]);
  assert.deepEqual(joyOf(store.getDoc()), before);
});

await check('a row with an existing student\'s id AND name still joins that student to the class', async () => {
  const { store } = await reviewYear();
  const file = readCsvFile('ID,Last Name,First Name\n1,Adeyemi,Joy\n');
  const out = importRoster(store, file, matchHeaders(file.headers), { classId: 'c_period2' });
  assert.equal(out.ok, true, JSON.stringify(out.plan.refusals));
  assert.equal(out.plan.rows[0].status, 'joins');
  await store.flush();
  const doc = store.getDoc();
  assert.deepEqual(joyOf(doc).rosters, ['Period 1', 'Period 2']);
  assert.deepEqual(joyOf(doc).joy, [{ id: '1', idFrom: 'csv', first: 'Joy', last: 'Adeyemi', folderId: 'F_JOY' }]);
});

await check('a rename of a student already on THIS class\'s roster is still a rename (WO-1.11), not a refusal', async () => {
  const { store } = await reviewYear();
  const file = readCsvFile('ID,Last Name,First Name\n1,Adeyemi-Cole,Joy\n');
  const out = importRoster(store, file, matchHeaders(file.headers), { classId: 'c_period1' });
  assert.equal(out.ok, true, JSON.stringify(out.plan.refusals));
  assert.equal(out.plan.rows[0].status, 'same');
  assert.ok(out.plan.rows[0].rename);
  await store.flush();
  assert.equal(store.getDoc().students.find((s) => s.id === '1').last, 'Adeyemi-Cole');
});

await check('the same file into a NEW class is still roster_id_collision, as before', async () => {
  const { store } = await reviewYear();
  const file = readCsvFile('ID,Last Name,First Name\n1,Smith,Bob\n');
  const plan = planImport(store.getDoc(), file, matchHeaders(file.headers), 'Period 9');
  assert.deepEqual(plan.refusals.map((x) => x.code), ['roster_id_collision']);
});

await check('a quote never closed: the file is refused, naming the row it opened on, and nothing is imported', async () => {
  /* The review's example: A2 and every row after it would vanish into Bob's name. */
  const read = readCsvFile('ID,Name\nA1,"Smith, Bob\nA2,"Jones, Ann"\n');
  assert.equal(read.ok, false);
  assert.equal(read.row, 2);
  assert.match(read.message, /^Row 2 of that file opens a quote mark \(“?"”?\) that is never closed/);
  assert.match(read.message, /Nothing has been imported\.$/);
  /* Further down, past a blank row and a good quoted name: still the row the quote opened on. */
  const later = readCsvFile('Name,Class\n"Adeyemi, Joy",B\n\n"Chen, Alex,B\n"Brennan, Mason",B\n');
  assert.equal(later.ok, false);
  assert.equal(later.row, 4);
  /* The dialog takes readCsvFile()'s answer: with ok false there is no file to plan, so nothing to import. */
  const { store, backend } = await sampleYear();
  await assertUnchanged(store, backend, () => readCsvFile('ID,Name\nA1,"Smith, Bob\n'));
});

await check('a name holding a line break is refused (name_line_break), naming the row; nothing saved', async () => {
  const { store, backend } = await sampleYear();
  /* Quotes closed properly: the parser lets it through, the import does not. */
  const full = readCsvFile('Name,ID,Class\n"Adeyemi, Joy",JA1,Block Q\n"Smith, Bob\nJones",SB1,Block Q\n');
  assert.equal(full.ok, true);
  const out = await assertUnchanged(store, backend, () => importRoster(store, full, matchHeaders(full.headers), ''));
  assert.deepEqual(out.plan.refusals.map((x) => [x.code, x.rows, x.id]), [['name_line_break', [3], 'SB1']]);
  assert.match(out.plan.refusals[0].message, /^Row 3: the name has a line break in it \(it has the id “SB1”\)/);
  /* First and last columns, and a CR alone. */
  const split = readCsvFile('First,Last,Class\nJoy,"Ade\ryemi",Block Q\n');
  const plan = planImport(store.getDoc(), split, matchHeaders(split.headers), '');
  assert.deepEqual(plan.refusals.map((x) => [x.code, x.rows]), [['name_line_break', [2]]]);
});

await check('a row with no name is refused, naming the row and its id; nothing saved', async () => {
  const { store, backend } = await sampleYear();
  const file = fileOf('roster-refused-no-name.csv');
  const out = await assertUnchanged(store, backend, () => importRoster(store, file, matchHeaders(file.headers), ''));
  assert.deepEqual(out.plan.refusals.map((x) => [x.code, x.rows, x.id]), [['row_no_name', [3], 'NN2026']]);
  assert.match(out.plan.refusals[0].message, /^Row 3 has no name \(it has the id “NN2026”\)/);
  const plan = planImport({ year: 'y', classes: [], students: [] }, readCsvFile('Name,Class\nJ A,B\n ,B\n'), ['name', 'class'], '');
  assert.match(plan.refusals[0].message, /^Row 3 has no name \(it has no id\)/);
});

await check('a row with no class, and a no-id file over a class with students (WO-1.11), are refused too; nothing saved', async () => {
  const { store, backend } = await sampleYear();
  const noClass = readCsvFile('Name,ID,Class\nJoy Adeyemi,JA2026,Block L\nAlex Chen,AC2026,\n');
  let out = await assertUnchanged(store, backend, () => importRoster(store, noClass, matchHeaders(noClass.headers), ''));
  assert.deepEqual(out.plan.refusals.map((x) => [x.code, x.rows, x.id]), [['row_no_class', [3], 'AC2026']]);
  assert.match(out.plan.refusals[0].message, /^Row 3 has nothing in the “Class” column \(it has the id “AC2026”\)/);

  const again = fileOf('roster-name-only.csv');
  out = await assertUnchanged(store, backend, () => importRoster(store, again, matchHeaders(again.headers), ' sample block a '));
  /* WO-1.9 refused this as `class_exists`; WO-1.11 reconciles a class already in the year, and a file
     with no id column cannot be reconciled. The class is named as the year names it. */
  assert.deepEqual(out.plan.refusals.map((x) => x.code), ['reimport_no_id_column']);
  assert.match(out.plan.refusals[0].message, /^“Sample Block A” is already a class in 2026-2027, with 2 students, and this file has no id column/);
});

await check('one refusal blocks the whole file: the good rows are not imported either', async () => {
  const { store } = await sampleYear();
  const file = fileOf('roster-refused-no-name.csv');   // rows 2 and 4 are good
  const out = importRoster(store, file, matchHeaders(file.headers), '');
  assert.equal(out.ok, false);
  assert.equal(store.getDoc().students.length, 4);
  assert.equal(store.getDoc().classes.length, 2);
});

await check('the plan is made again at the import, against the year as it is then', async () => {
  const { store, backend } = await sampleYear();
  const file = fileOf('roster-two-periods-with-ids.csv');
  const mapping = matchHeaders(file.headers);
  assert.equal(planImport(store.getDoc(), file, mapping, '').ready, true);
  /* Between reading the file and pressing Import, MB2026 becomes a student in the year. */
  store.update((d) => { d.students.push({ id: 'MB2026', idFrom: 'manual', first: 'Other', last: 'Student' }); });
  await store.flush();
  const out = await assertUnchanged(store, backend, () => importRoster(store, file, mapping, ''));
  assert.deepEqual(out.plan.refusals.map((x) => [x.code, x.id]), [['roster_id_collision', 'MB2026']]);
});

await check('with no year open, nothing is read and nothing is written', () => {
  const out = importRoster({ getDoc: () => null, update: () => { throw new Error('written'); } },
    fileOf('roster-name-only.csv'), ['name'], 'B');
  assert.deepEqual(out, { ok: false, plan: null });
});

/* ── the folder column ───────────────────────────────────────────────────── */

await check('a folder link is stored as its folder id; a malformed one is named and not stored', async () => {
  const { store } = await sampleYear();
  const file = fileOf('roster-block-c-no-ids.csv');
  const plan = planImport(store.getDoc(), file, matchHeaders(file.headers), '');
  assert.deepEqual(plan.folderNotes.map((n) => [n.row, n.value]),
    [[4, 'https://drive.google.com/file/d/fakeFileIdNotAFolder0000001/view']]);
  assert.match(plan.folderNotes[0].message,
    /^Row 4: “https:\/\/drive\.google\.com\/file\/d\/fakeFileIdNotAFolder0000001\/view” is not a Drive folder link or folder id, so no folder is stored for Chen, Alex/);
  const out = importRoster(store, file, matchHeaders(file.headers), '');
  assert.equal(out.ok, true);
  const byName = Object.fromEntries(store.getDoc().students.slice(4).map((s) => [s.last, s]));
  assert.equal(byName.Adeyemi.folderId, 'fakeFolderIdForSampleRosterJA01');   // a link with ?usp=sharing
  assert.equal(byName.Brennan.folderId, 'fakeFolderIdForSampleRosterMB02');   // a /drive/u/0/ link
  assert.equal(byName['Rivera Jr.'].folderId, 'fakeFolderIdForSampleRosterJR05');   // a bare id
  assert.equal('folderId' in byName.Chen, false, 'the malformed link stored something');
  assert.equal('folderId' in byName.Okafor, false);
  assert.ok(!JSON.stringify(store.getDoc()).includes('drive.google.com'), 'a link was stored, not its id');
});

await check('folderFrom: the shapes of a Drive folder link, and what is not one', () => {
  const id = '1AbCdEfGhIjKlMnOpQrStUvWxYz012345';
  const ok = (v) => assert.deepEqual(folderFrom(v), { kind: 'id', folderId: id }, v);
  ok(`https://drive.google.com/drive/folders/${id}`);
  ok(`https://drive.google.com/drive/folders/${id}?usp=sharing`);
  ok(`https://drive.google.com/drive/u/1/folders/${id}/`);
  ok(`drive.google.com/drive/folders/${id}`);
  ok(`  ${id}  `);
  assert.deepEqual(folderFrom(''), { kind: 'none' });
  assert.deepEqual(folderFrom('   '), { kind: 'none' });
  for (const bad of [
    `https://drive.google.com/file/d/${id}/view`,
    `https://docs.google.com/document/d/${id}/edit`,
    `https://drive.google.com/open?id=${id}`,
    `https://example.com/drive/folders/${id}`,
    `ftp://drive.google.com/drive/folders/${id}`,
    'Portfolio', 'see teacher', 'https://', `${id} extra`,
  ]) assert.deepEqual(folderFrom(bad), { kind: 'bad' }, bad);
});

results.forEach((l) => console.log(l));
console.log(failures ? `\n${failures} failed` : '\nall passed');
process.exitCode = failures ? 1 : 0;
