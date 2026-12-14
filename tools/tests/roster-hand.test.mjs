/* A class made by hand, and filled by import or by hand (WO-1.13): app/shell/roster-hand.js and the
   import fixed to one class in app/shell/roster-csv.js, in bare Node, over the fictional fixtures in
   data/samples/ and the real store (app/shell/store.js) on an in-memory backend.

     - the + makes an empty class with the typed name; a name already in the year, in any letter case,
       is refused by name, by class-name.js's one rule, and nothing is saved;
     - a CSV imported into a class is fixed to it: a class column in the file is not imported, and every
       row lands in that class, with the column check made before anything is saved; into an empty class
       it is a first import (codes made, on confirm only), into a class with students it is WO-1.11's
       re-import;
     - a student added by hand with no id gets one random code on save; a typed id is checked by WO-1.8's
       rules and against the year, and a bad or clashing one is refused by name with nothing saved; two
       students with one name are two students;
     - import and add mix in one class before its first print, and a later import names the hand-added
       student in WO-1.11's proposal before saving, also taken the way a click takes it (correction 2):
       the buttons as app/index.html has them, nav.js resolve() and import-route.js, so the Roster
       screen's import stays fixed to its class with a file whose class column names other classes, and
       All classes' import plans a file of several classes into several;
     - with a print record for a student of the class, adding is refused and the class says why;
     - an empty class can be deleted; a class with a student, or one printed for, cannot.

   Run:  node tools/tests/roster-hand.test.mjs */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  planNewClass, createClass, classPrinted, describeClass, planAddStudent, addStudent, deleteClass,
} from '../../app/shell/roster-hand.js';
import { readCsvFile, matchHeaders, planImport, importRoster } from '../../app/shell/roster-csv.js';
import { createStore } from '../../app/shell/store.js';
import { parseBackup } from '../../app/shell/backup-file.js';
import { CODE_ALPHABET } from '../../app/shell/ids.js';
import { IMPORT_BUTTONS, importClassFor, planTarget } from '../../app/shell/import-route.js';
import { resolve, screensFor, ALL_CLASSES } from '../../app/shell/nav.js';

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

/* ── fakes: store.test.mjs's backend ─────────────────────────────────────── */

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

/* The 2026-2027 sample year: Sample Block A (K7M3QX, P4R8TW, both printed for, by a print job naming
   the class) and Sample Block B (H2N5ZC, D9F6GJ, never printed). */
async function sampleYear() {
  const backend = memoryBackend();
  const store = makeStore(backend);
  await store.boot();
  await store.restore(parseBackup(sample('portfolios-2026-2027-sample-backup.json'), 'sample.json').doc);
  await store.flush();
  return { store, backend };
}

/* Every refusal must leave the store untouched: the document (by content), rev, the stored record and
   the number of writes (roster-csv.test.mjs's check). */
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

/* A code drawer that counts its draws (randomStudentCode()'s contract: a code not in `taken`). */
function countingCodes(codes) {
  const drawer = (taken) => {
    drawer.calls++;
    const code = codes.shift();
    assert.ok(!taken.has(code), 'the drawer was handed a taken code');
    return code;
  };
  drawer.calls = 0;
  return drawer;
}

const classOf = (doc, id) => doc.classes.find((c) => c.id === id);
const studentOf = (doc, id) => doc.students.find((s) => s.id === id);
const fixedTo = (classId) => ({ classId });
const importInto = (store, file, classId, deps) => importRoster(store, file, matchHeaders(file.headers), fixedTo(classId), deps);

/* ── Acceptance 1: the + ─────────────────────────────────────────────────── */

await check('the + makes an empty class with the typed name, in one save, and no student', async () => {
  const { store, backend } = await sampleYear();
  const before = structuredClone(store.getDoc());
  const puts = backend.puts;
  const out = createClass(store, '  Block C  ', { recordId: () => 'c_handmade01' });
  assert.deepEqual(out, { ok: true, classId: 'c_handmade01', name: 'Block C' });
  await store.flush();
  const doc = store.getDoc();
  assert.deepEqual(doc.classes.at(-1), { id: 'c_handmade01', name: 'Block C', archived: false, roster: [] });
  assert.equal(doc.classes.length, before.classes.length + 1);
  assert.deepEqual(doc.students, before.students, 'the + makes no one: never a default roster');
  assert.equal(doc.rev, before.rev + 1, 'one save');
  assert.equal(backend.puts, puts + 1);
  assert.deepEqual(backend.records.get(doc.year), doc);
});

await check('the + draws its class id with newId("c"), clear of every class id in the year', async () => {
  const { store } = await sampleYear();
  const out = createClass(store, 'Block D');
  assert.match(out.classId, /^c_[0-9a-z]{10}$/);
  assert.ok(!['c_samplea1', 'c_sampleb2'].includes(out.classId));
});

await check('a name already in the year, in any letter case, is refused by name, and nothing is saved', async () => {
  const { store, backend } = await sampleYear();
  for (const typed of ['Sample Block A', 'sample block a', 'SAMPLE BLOCK B', '  sample block b ']) {
    const out = await assertUnchanged(store, backend, () => createClass(store, typed));
    assert.equal(out.ok, false, typed);
    assert.equal(out.code, 'class_name_taken', typed);
    const named = /block a/i.test(typed) ? '“Sample Block A”' : '“Sample Block B”';
    assert.ok(out.message.includes('already has a class called ' + named), out.message);
    assert.ok(out.message.endsWith('Nothing has been saved.'), out.message);
  }
});

await check('an archived class keeps its name: it is refused too, and the message says it is archived', async () => {
  const { store, backend } = await sampleYear();
  store.update((d) => { d.classes.push({ id: 'c_oldclass01', name: 'Period 9', archived: true, roster: [] }); });
  await store.flush();
  const out = await assertUnchanged(store, backend, () => createClass(store, 'period 9'));
  assert.equal(out.code, 'class_name_taken');
  assert.ok(out.message.includes('“Period 9” (archived)'), out.message);
});

await check('the + compares by class-name.js\'s rule and nothing looser: only case and the ends fold', async () => {
  const { store } = await sampleYear();
  /* An inner space or another character is another name, as class-name.js says. */
  assert.equal(planNewClass(store.getDoc(), 'Sample  Block A').ok, true);
  assert.equal(planNewClass(store.getDoc(), 'Sample Block A2').ok, true);
  /* And a class just made is in the year at once, so its own name is taken. */
  createClass(store, 'Block C');
  assert.equal(planNewClass(store.getDoc(), 'block c').code, 'class_name_taken');
});

await check('a blank name, or no year, is refused, and nothing is saved', async () => {
  const { store, backend } = await sampleYear();
  for (const typed of ['', '   ', null, undefined]) {
    const out = await assertUnchanged(store, backend, () => createClass(store, typed));
    assert.equal(out.code, 'class_name_missing');
  }
  assert.equal(planNewClass(null, 'Block C').code, 'no_year');
});

/* ── Acceptance 2: a CSV imported into a class is fixed to it ────────────── */

await check('a CSV with a class column, imported into an empty class, lands every row in that class', async () => {
  const { store, backend } = await sampleYear();
  const { classId } = createClass(store, 'My Class', { recordId: () => 'c_handmade01' });
  await store.flush();
  /* roster-demo-three-periods.csv names Period 3, Period 4 and Period 5 in its `Period` column. */
  const file = fileOf('roster-demo-three-periods.csv');
  const mapping = matchHeaders(file.headers);
  assert.equal(mapping[file.headers.indexOf('Period')], 'class', 'the guess reads it as the class');

  /* The column check, before anything is saved: planning writes nothing, draws nothing. */
  const plan = await assertUnchanged(store, backend, () => planImport(store.getDoc(), file, mapping, fixedTo(classId)));
  assert.equal(plan.ready, true);
  assert.equal(plan.classColumnIgnored, 'Period', 'the class column is named as not imported');
  assert.deepEqual(plan.fixed, { classId, name: 'My Class' });
  assert.deepEqual(plan.classes.map((c) => [c.name, c.count, c.existing, c.classId]), [['My Class', 26, true, classId]]);
  assert.ok(plan.rows.every((r) => r.className === 'My Class'));
  assert.equal(plan.codesToMake, 26, 'an empty class is a first import: a code for each row with no id');
  assert.equal(plan.classes[0].reconcile.canMint, true);
  assert.deepEqual(plan.classes[0].reconcile.removed, []);
  assert.deepEqual(mapping.filter((m) => m === 'class').length, 1, 'the teacher\'s mapping is not changed by planning');

  const codes = countingCodes(Array.from({ length: 26 }, (_, i) => 'HAND' + CODE_ALPHABET[i] + CODE_ALPHABET[i]));
  const out = importInto(store, file, classId, { studentCode: codes });
  assert.equal(out.ok, true);
  assert.equal(codes.calls, 26, 'the codes are drawn on the import, and only then');
  await store.flush();
  const doc = store.getDoc();
  assert.equal(doc.classes.length, 3, 'no Period 3, 4 or 5 is made');
  assert.equal(classOf(doc, classId).roster.length, 26);
  assert.ok(classOf(doc, classId).roster.every((id) => studentOf(doc, id).idFrom === 'random'));
  assert.deepEqual(out.added, { classes: [], students: [] });
  assert.equal(out.updated.length, 1);
  assert.equal(out.updated[0].classId, classId);
  assert.equal(out.updated[0].added.length, 26);
});

await check('the import into a class finds it by id, never by name, and a file naming it differently changes nothing', async () => {
  const { store } = await sampleYear();
  const { classId } = createClass(store, 'Block C Second Semester');
  /* The file's own class is "Block C": not a class in the year, and not this one's name. */
  const file = fileOf('roster-block-c-no-ids.csv');
  const plan = planImport(store.getDoc(), file, matchHeaders(file.headers), fixedTo(classId));
  assert.equal(plan.ready, true, JSON.stringify(plan.refusals));
  assert.equal(plan.classColumnIgnored, 'Section');
  assert.deepEqual(plan.classes.map((c) => c.classId), [classId]);
  assert.equal(plan.codesToMake, 5);
  importInto(store, file, classId);
  assert.equal(classOf(store.getDoc(), classId).roster.length, 5);
  assert.ok(!store.getDoc().classes.some((c) => c.name === 'Block C'), 'no class named by the file is made');
});

await check('in a year made before the one-name rule, the import goes into the class it was opened from, by id', async () => {
  const { store } = await sampleYear();
  /* WO-1.9 could make "Period 1" and "period 1" side by side; by name the import could not tell them
     apart (class_name_twice), by id it can. */
  store.update((d) => {
    d.classes.push({ id: 'c_twinupper', name: 'Period 1', archived: false, roster: [] });
    d.classes.push({ id: 'c_twinlower', name: 'period 1', archived: false, roster: [] });
  });
  const file = fileOf('roster-name-only.csv');
  const plan = planImport(store.getDoc(), file, matchHeaders(file.headers), fixedTo('c_twinlower'));
  assert.deepEqual(plan.refusals, []);
  assert.deepEqual(plan.classes.map((c) => c.classId), ['c_twinlower']);
  assert.equal(importInto(store, file, 'c_twinlower').ok, true);
  assert.equal(classOf(store.getDoc(), 'c_twinlower').roster.length, 3);
  assert.deepEqual(classOf(store.getDoc(), 'c_twinupper').roster, []);
});

await check('a file with no class column goes into the class with no name asked for', async () => {
  const { store } = await sampleYear();
  const { classId } = createClass(store, 'Small Class');
  const file = fileOf('roster-name-only.csv');
  const plan = planImport(store.getDoc(), file, matchHeaders(file.headers), fixedTo(classId));
  assert.ok(!plan.problems.some((p) => p.code === 'class_name_missing'));
  assert.equal(plan.classColumnIgnored, '');
  assert.equal(plan.ready, true);
});

await check('every refusal of the file still applies into a fixed class, and nothing is saved', async () => {
  const { store, backend } = await sampleYear();
  const { classId } = createClass(store, 'Block C');
  await store.flush();
  for (const name of ['roster-refused-bad-id.csv', 'roster-refused-id-clash.csv', 'roster-refused-no-name.csv']) {
    const file = fileOf(name);
    const out = await assertUnchanged(store, backend, () => importInto(store, file, classId));
    assert.equal(out.ok, false, name);
    assert.ok(out.plan.refusals.length > 0, name);
  }
});

await check('a class that is gone by the import is a problem, and nothing is saved', async () => {
  const { store, backend } = await sampleYear();
  const file = fileOf('roster-name-only.csv');
  const out = await assertUnchanged(store, backend, () => importInto(store, file, 'c_notthere01'));
  assert.equal(out.ok, false);
  assert.equal(out.plan.problems[0].code, 'class_gone');
});

await check('a no-id file into a class that has students is WO-1.11\'s refusal, whatever class the file names', async () => {
  const { store, backend } = await sampleYear();
  /* Sample Block B has two students. The file names "Block C", which a fixed import does not read. */
  const file = fileOf('roster-block-c-no-ids.csv');
  const out = await assertUnchanged(store, backend, () => importInto(store, file, 'c_sampleb2'));
  assert.equal(out.ok, false);
  assert.deepEqual([...new Set(out.plan.refusals.map((r) => r.code))], ['reimport_no_id_column']);
  assert.equal(out.plan.codesToMake, 0, 'no second set of codes');
});

/* ── Acceptance 3: a student added by hand ───────────────────────────────── */

await check('a student added with no id gets one random code, drawn on save, at the end of the roster, in one save', async () => {
  const { store, backend } = await sampleYear();
  const before = structuredClone(store.getDoc());
  const puts = backend.puts;
  const codes = countingCodes(['N3WCQD']);
  /* Planning draws nothing. */
  const plan = planAddStudent(store.getDoc(), 'c_sampleb2', { first: ' Ana ', last: 'Lee', id: '', folder: '' });
  assert.deepEqual(plan, { ok: true, problems: [], row: { first: 'Ana', last: 'Lee', id: '', idFrom: 'random', folderId: '' } });
  assert.equal(codes.calls, 0);
  const out = addStudent(store, 'c_sampleb2', { first: ' Ana ', last: 'Lee', id: '', folder: '' }, { studentCode: codes });
  assert.equal(codes.calls, 1, 'one code');
  assert.deepEqual(out, { ok: true, student: { id: 'N3WCQD', idFrom: 'random', first: 'Ana', last: 'Lee' }, classId: 'c_sampleb2', name: 'Lee, Ana' });
  await store.flush();
  const doc = store.getDoc();
  assert.deepEqual(studentOf(doc, 'N3WCQD'), { id: 'N3WCQD', idFrom: 'random', first: 'Ana', last: 'Lee' });
  assert.deepEqual(classOf(doc, 'c_sampleb2').roster, ['H2N5ZC', 'D9F6GJ', 'N3WCQD']);
  assert.deepEqual(classOf(doc, 'c_samplea1'), classOf(before, 'c_samplea1'));
  assert.equal(doc.rev, before.rev + 1, 'one save per student');
  assert.equal(backend.puts, puts + 1);
});

await check('the real code drawer: 6 characters from the code alphabet, clear of every id in the year', async () => {
  const { store } = await sampleYear();
  const out = addStudent(store, 'c_sampleb2', { first: 'Ana', last: 'Lee' });
  assert.equal(out.ok, true);
  assert.match(out.student.id, new RegExp('^[' + CODE_ALPHABET + ']{6}$'));
  assert.ok(!['K7M3QX', 'P4R8TW', 'H2N5ZC', 'D9F6GJ'].includes(out.student.id));
});

await check('an id of only spaces is no id: a random code, as an empty CSV cell is', async () => {
  const { store } = await sampleYear();
  const out = addStudent(store, 'c_sampleb2', { first: 'Ana', last: 'Lee', id: '   ' }, { studentCode: countingCodes(['SPACE2']) });
  assert.equal(out.student.id, 'SPACE2');
  assert.equal(out.student.idFrom, 'random');
});

await check('a typed id is used exactly as typed, with idFrom "manual", and no code is drawn', async () => {
  const { store } = await sampleYear();
  const codes = countingCodes([]);
  /* Ids are case-sensitive: k7m3qx is not K7M3QX (qr-spec.md § 1). */
  const out = addStudent(store, 'c_sampleb2', { first: 'Ana', last: 'Lee', id: 'k7m3qx' }, { studentCode: codes });
  assert.equal(out.ok, true);
  assert.deepEqual(out.student, { id: 'k7m3qx', idFrom: 'manual', first: 'Ana', last: 'Lee' });
  assert.equal(codes.calls, 0);
  assert.equal(addStudent(store, 'c_sampleb2', { first: 'B', last: 'C', id: 'ABCDEFGHIJKLMNOPQRSTUVWX' }).student.idFrom, 'manual');
});

await check('a bad id is refused by name with WO-1.8\'s rules, never trimmed to fit, and nothing is saved', async () => {
  const { store, backend } = await sampleYear();
  const cases = [
    [' K7M3QX', 'a space (U+0020)'],
    ['2026|0042', '“|” (U+007C)'],
    ['ABCDEFGHIJKLMNOPQRSTUVWXY', 'is 25 characters long, and an id can be at most 24'],
  ];
  for (const [id, why] of cases) {
    const codes = countingCodes([]);
    const out = await assertUnchanged(store, backend, () => addStudent(store, 'c_sampleb2', { first: 'Ana', last: 'Lee', id }, { studentCode: codes }));
    assert.equal(out.ok, false, id);
    assert.deepEqual(out.problems.map((p) => [p.field, p.code]), [['id', 'id_not_encodable']], id);
    assert.ok(out.problems[0].message.includes('The id “' + id + '”'), out.problems[0].message);
    assert.ok(out.problems[0].message.includes(why), out.problems[0].message);
    assert.equal(codes.calls, 0);
  }
});

await check('a clashing id is refused by name, naming who has it, and nothing is saved', async () => {
  const { store, backend } = await sampleYear();
  /* K7M3QX is Sample, Ivy's, in another class: a hand-added student never joins by a typed id. */
  let out = await assertUnchanged(store, backend, () => addStudent(store, 'c_sampleb2', { first: 'Ana', last: 'Lee', id: 'K7M3QX' }));
  assert.deepEqual(out.problems.map((p) => p.code), ['roster_id_collision']);
  assert.ok(out.problems[0].message.includes('The id “K7M3QX” already belongs to Sample, Ivy in 2026-2027'), out.problems[0].message);
  /* An id on a roster with no student record is in the year too. */
  store.update((d) => { d.classes[1].roster.push('GHOST1'); });
  await store.flush();
  out = await assertUnchanged(store, backend, () => addStudent(store, 'c_sampleb2', { first: 'Ana', last: 'Lee', id: 'GHOST1' }));
  assert.ok(out.problems[0].message.includes('is already on the “Sample Block B” roster'), out.problems[0].message);
});

await check('both names are required, and every refusal is listed by its field at once', async () => {
  const { store, backend } = await sampleYear();
  const out = await assertUnchanged(store, backend, () => addStudent(store, 'c_sampleb2', { first: '  ', last: '', id: 'a|b', folder: 'not a folder' }));
  assert.deepEqual(out.problems.map((p) => [p.field, p.code]), [
    ['first', 'first_missing'], ['last', 'last_missing'], ['id', 'id_not_encodable'], ['folder', 'folder_not_a_folder'],
  ]);
});

await check('a folder link is stored as its folder id; a malformed one is named and not stored', async () => {
  const { store, backend } = await sampleYear();
  const link = 'https://drive.google.com/drive/folders/fakeFolderIdForHandAdded01?usp=sharing';
  const ok = addStudent(store, 'c_sampleb2', { first: 'Ana', last: 'Lee', folder: link }, { studentCode: countingCodes(['FOLDR2']) });
  assert.deepEqual(ok.student, { id: 'FOLDR2', idFrom: 'random', first: 'Ana', last: 'Lee', folderId: 'fakeFolderIdForHandAdded01' });
  await store.flush();
  const bad = 'https://drive.google.com/file/d/fakeFileIdNotAFolder0000001/view';
  const out = await assertUnchanged(store, backend, () => addStudent(store, 'c_sampleb2', { first: 'Bo', last: 'Ray', folder: bad }));
  assert.deepEqual(out.problems.map((p) => [p.field, p.code]), [['folder', 'folder_not_a_folder']]);
  assert.ok(out.problems[0].message.startsWith('“' + bad + '” is not a Drive folder link or folder id'), out.problems[0].message);
});

await check('adding by hand never matches by name: two students called the same are two students', async () => {
  const { store } = await sampleYear();
  /* Sample, Ivy is already in the year (in Block A); a second Ivy Sample in Block B is a new student. */
  const out = addStudent(store, 'c_sampleb2', { first: 'Ivy', last: 'Sample' }, { studentCode: countingCodes(['TWIN22']) });
  assert.equal(out.ok, true);
  const again = addStudent(store, 'c_sampleb2', { first: 'Ivy', last: 'Sample' }, { studentCode: countingCodes(['TWIN33']) });
  assert.equal(again.ok, true);
  const ivies = store.getDoc().students.filter((s) => s.first === 'Ivy' && s.last === 'Sample').map((s) => s.id);
  assert.deepEqual(ivies, ['K7M3QX', 'TWIN22', 'TWIN33']);
  assert.deepEqual(classOf(store.getDoc(), 'c_sampleb2').roster, ['H2N5ZC', 'D9F6GJ', 'TWIN22', 'TWIN33']);
});

await check('an empty class made by the + takes a student by hand', async () => {
  const { store } = await sampleYear();
  const { classId } = createClass(store, 'Block C');
  const out = addStudent(store, classId, { first: 'Ana', last: 'Lee', id: 'ANA001' });
  assert.equal(out.ok, true);
  assert.deepEqual(classOf(store.getDoc(), classId).roster, ['ANA001']);
});

/* ── Acceptance 4: import and add, mixed, before the first print ─────────── */

await check('a student added by hand to an imported class is kept, and a later import names them before saving', async () => {
  const { store, backend } = await sampleYear();
  const { classId } = createClass(store, 'Sample Block R');
  /* 1. Import into the empty class: 4 students with ids from the file. */
  const first = fileOf('roster-reimport-before.csv');
  assert.equal(importInto(store, first, classId).ok, true);
  assert.deepEqual(classOf(store.getDoc(), classId).roster, ['RB2026A', 'RB2026B', 'RB2026C', 'RB2026D']);
  /* 2. A student added by hand, kept beside them. */
  const hand = addStudent(store, classId, { first: 'Hana', last: 'Byhand', id: 'HAND01' });
  assert.equal(hand.ok, true);
  await store.flush();
  assert.deepEqual(classOf(store.getDoc(), classId).roster, ['RB2026A', 'RB2026B', 'RB2026C', 'RB2026D', 'HAND01']);

  /* 3. The same file again: WO-1.11's re-import. The proposal names the hand-added student as taken off
     the roster, and planning it saves nothing. */
  const plan = await assertUnchanged(store, backend, () => planImport(store.getDoc(), first, matchHeaders(first.headers), fixedTo(classId)));
  assert.equal(plan.ready, true);
  const rec = plan.classes[0].reconcile;
  assert.equal(rec.canMint, false, 'a class with students is a re-import');
  assert.deepEqual(rec.removed.map((r) => [r.id, r.student.first, r.student.last]), [['HAND01', 'Hana', 'Byhand']]);
  assert.equal(plan.changes, 1);

  /* 4. Confirmed: off the roster, and kept in the year with the same id. */
  const out = importInto(store, first, classId);
  assert.deepEqual(out.updated[0].removed, ['HAND01']);
  await store.flush();
  assert.deepEqual(classOf(store.getDoc(), classId).roster, ['RB2026A', 'RB2026B', 'RB2026C', 'RB2026D']);
  assert.deepEqual(studentOf(store.getDoc(), 'HAND01'), { id: 'HAND01', idFrom: 'manual', first: 'Hana', last: 'Byhand' });
});

await check('a file that includes the hand-added student keeps them, and no id changes', async () => {
  const { store } = await sampleYear();
  const { classId } = createClass(store, 'Mixed');
  addStudent(store, classId, { first: 'Hana', last: 'Byhand' }, { studentCode: countingCodes(['HANDQ2']) });
  const csv = readCsvFile('First Name,Last Name,Student ID\nHana,Byhand,HANDQ2\nNew,Person,NEWP01\n');
  const plan = planImport(store.getDoc(), csv, matchHeaders(csv.headers), fixedTo(classId));
  assert.deepEqual(plan.classes[0].reconcile.entries.map((e) => [e.id, e.status]), [['HANDQ2', 'same'], ['NEWP01', 'new']]);
  assert.deepEqual(plan.classes[0].reconcile.removed, []);
  importInto(store, csv, classId);
  assert.deepEqual(classOf(store.getDoc(), classId).roster, ['HANDQ2', 'NEWP01']);
  assert.equal(studentOf(store.getDoc(), 'HANDQ2').idFrom, 'random', 'the code made by hand stays a random code');
});

await check('a hand-added class refuses a later no-id file rather than mint a second set of codes', async () => {
  const { store, backend } = await sampleYear();
  const { classId } = createClass(store, 'Block C');
  addStudent(store, classId, { first: 'Joy', last: 'Adeyemi' });
  await store.flush();
  const file = fileOf('roster-block-c-no-ids.csv');
  const out = await assertUnchanged(store, backend, () => importInto(store, file, classId));
  assert.equal(out.ok, false);
  assert.ok(out.plan.refusals.some((r) => r.code === 'reimport_no_id_column'));
});

/* ── Acceptance 4, through the buttons themselves (WO-1.13, correction 2) ── */

/* The first pass's tests handed planImport() a class id directly, a path the Roster screen's button never
   took: it opened the import unfixed, so a file whose class column named another class made new classes
   and never named the hand-added student (the FAIL). These take the route a click takes: the button as it
   is in app/index.html, nav.js resolve() for what is on screen, import-route.js importClassFor() for the
   class the import is fixed to, and planTarget() for what the plan is handed, the same three calls
   shell.js and roster.js make. A button that drifts back to the unfixed hook, or a click route that stops
   asking importClassFor(), fails here. */
const HTML_NO_COMMENTS = readFileSync(join(REPO, 'app', 'index.html'), 'utf8').replace(/<!--[\s\S]*?-->/g, '');
const SHELL_JS = readFileSync(join(REPO, 'app', 'shell', 'shell.js'), 'utf8');
const ROSTER_JS = readFileSync(join(REPO, 'app', 'shell', 'roster.js'), 'utf8');

/* A stand-in for the clicked element: the attribute names on its tag, as the markup has them. */
function openerFrom(tag) {
  const names = new Set();
  const attr = /\s([a-zA-Z_:][-a-zA-Z0-9_:.]*)(?:\s*=\s*(?:"[^"]*"|'[^']*'|[^\s"'>]+))?/g;
  let a;
  while ((a = attr.exec(tag.replace(/^<[a-zA-Z0-9-]+/, '').replace(/\/?>$/, '')))) names.add(a[1]);
  return { tag, hasAttribute: (n) => names.has(n) };
}
function buttonById(id) {
  const m = new RegExp(`<button\\b[^>]*\\sid="${id}"[^>]*>`).exec(HTML_NO_COMMENTS);
  assert.ok(m, `app/index.html has no <button id="${id}">`);
  return openerFrom(m[0]);
}
/* The fixed import in the Roster screen's "no students in this class yet" state. */
function emptyStateImportButton() {
  const at = HTML_NO_COMMENTS.indexOf('data-class-empty="roster"');
  assert.ok(at >= 0, 'the Roster panel has a data-class-empty state');
  const re = /<button\b[^>]*data-roster-import-class[^>]*>/g;
  re.lastIndex = at;
  const m = re.exec(HTML_NO_COMMENTS);
  assert.ok(m, 'the Roster empty state has an import button');
  return openerFrom(m[0]);
}
/* A click on `opener` with `stored` on screen: what shell.js's route hands openImport(), then what
   roster.js hands planImport() (no class name typed: a fixed import never asks for one). */
function targetOfClick(opener, stored, classes) {
  const hooks = IMPORT_BUTTONS.match(/data-[a-z-]+/g);
  assert.ok(hooks.some((h) => opener.hasAttribute(h)), 'the click route matches this button: ' + opener.tag);
  return planTarget(importClassFor(opener, resolve(stored, classes)), '');
}
const onRosterOf = (classId) => ({ openClassId: classId, openScreen: 'roster' });

await check('shell.js routes every import click through importClassFor(), and roster.js plans through planTarget()', () => {
  const calls = SHELL_JS.match(/openImport\([^;]*;/g) || [];
  assert.ok(calls.length >= 1, 'shell.js calls openImport()');
  for (const c of calls) {
    assert.match(c, /^openImport\(store, (\w+), importClassFor\(\1, current\(\)\)\);$/, 'an openImport() call that does not ask importClassFor(): ' + c);
  }
  assert.match(SHELL_JS, /target\.closest\(IMPORT_BUTTONS\)/);
  assert.doesNotMatch(SHELL_JS, /closest\('\[data-roster-import/, 'an import hook matched outside IMPORT_BUTTONS');
  assert.match(ROSTER_JS, /planTarget\(pending\.fixed, pending\.className\)/);
  /* Every plan and import of the CSV the dialog holds is handed importTarget(), nothing else. */
  const csvCalls = ROSTER_JS.match(/(?:planImport\(doc|importRoster\(store), pending\.file, pending\.mapping, [^;]*/g) || [];
  assert.ok(csvCalls.length >= 3, 'roster.js plans and imports the pending CSV');
  for (const c of csvCalls) assert.match(c, /pending\.mapping, importTarget\(\)\)/, c);
});

await check('the Roster screen\'s Import a class list… is fixed to the class; All classes\' is not', () => {
  const roster = buttonById('rosterImportBtn');
  assert.equal(roster.hasAttribute('data-roster-import-class'), true, '#rosterImportBtn is fixed to the class open on the tabs');
  assert.equal(roster.hasAttribute('data-roster-import'), false, '#rosterImportBtn must not also carry the unfixed hook');
  const all = buttonById('allImportBtn');
  assert.equal(all.hasAttribute('data-roster-import'), true);
  assert.equal(all.hasAttribute('data-roster-import-class'), false);
  /* It sits on Assignments, the screen All classes opens on (nav.js). */
  const panel = HTML_NO_COMMENTS.indexOf('data-screen-panel="assignments"');
  const next = HTML_NO_COMMENTS.indexOf('data-screen-panel=', panel + 1);
  const at = HTML_NO_COMMENTS.indexOf('id="allImportBtn"');
  assert.ok(panel >= 0 && at > panel && (next < 0 || at < next), '#allImportBtn is in the Assignments panel');
  assert.equal(screensFor(ALL_CLASSES)[0].id, 'assignments', 'All classes opens on Assignments');
  assert.equal(resolve({ openClassId: '', openScreen: '' }, []).screen, 'assignments');
  assert.doesNotMatch(HTML_NO_COMMENTS + SHELL_JS + ROSTER_JS, /rosterUnfixBtn|data-roster-unfix|importAllClasses/,
    'the removed "Import the file’s classes instead" is gone');
});

await check('the Roster button, a no-id file whose class column names other classes: the plan stays in the class, and is WO-1.11\'s refusal', async () => {
  const { store, backend } = await sampleYear();
  const { classId } = createClass(store, 'Block C');
  const file = fileOf('roster-demo-three-periods.csv');
  const yearNames = () => store.getDoc().classes.map((c) => c.name);

  /* 1. Filled from its empty state's button: every row into Block C, the Period column not read. */
  const fill = targetOfClick(emptyStateImportButton(), onRosterOf(classId), store.getDoc().classes);
  assert.deepEqual(fill, { classId });
  const first = importRoster(store, file, matchHeaders(file.headers), fill);
  assert.equal(first.ok, true);
  await store.flush();
  assert.equal(classOf(store.getDoc(), classId).roster.length, 26);
  const namesAfterFill = yearNames();
  assert.ok(!namesAfterFill.some((n) => /^period/i.test(n)), 'no Period class was made');

  /* 2. A student added by hand, kept. */
  assert.equal(addStudent(store, classId, { first: 'Hana', last: 'Byhand', id: 'HAND01' }).ok, true);
  await store.flush();
  assert.equal(classOf(store.getDoc(), classId).roster.at(-1), 'HAND01');

  /* 3. The same file again, from the Roster screen's own button, the way a click plans it. */
  const again = targetOfClick(buttonById('rosterImportBtn'), onRosterOf(classId), store.getDoc().classes);
  assert.deepEqual(again, { classId }, 'the Roster button fixes the import to the class open on the tabs');
  const plan = await assertUnchanged(store, backend, () => planImport(store.getDoc(), file, matchHeaders(file.headers), again));
  assert.deepEqual(plan.classes.map((c) => [c.classId, c.name, c.existing]), [[classId, 'Block C', true]],
    'one class in the plan, Block C, by id: no Period 3, 4 or 5');
  assert.equal(plan.classColumnIgnored, 'Period');
  /* The file has no ids, so over a class with students it is WO-1.11's refusal, not a second set of codes
     and not a proposal: the dialog shows the refusal, and the next check is the proposal naming her. */
  assert.ok(plan.refusals.some((r) => r.code === 'reimport_no_id_column'));
  assert.equal(plan.ready, false);
  const out = await assertUnchanged(store, backend, () => importRoster(store, file, matchHeaders(file.headers), again));
  assert.equal(out.ok, false);
  assert.deepEqual(yearNames(), namesAfterFill, 'no class made');
});

await check('the Roster button, a file with ids whose class column names other classes: the proposal names her, and confirming keeps her in the year', async () => {
  const { store, backend } = await sampleYear();
  const { classId } = createClass(store, 'Block C');
  const file = fileOf('roster-two-periods-with-ids.csv');
  const fill = targetOfClick(emptyStateImportButton(), onRosterOf(classId), store.getDoc().classes);
  assert.equal(importRoster(store, file, matchHeaders(file.headers), fill).ok, true);
  assert.equal(addStudent(store, classId, { first: 'Hana', last: 'Byhand', id: 'HAND01' }).ok, true);
  await store.flush();
  const classesBefore = store.getDoc().classes.length;

  const again = targetOfClick(buttonById('rosterImportBtn'), onRosterOf(classId), store.getDoc().classes);
  const plan = await assertUnchanged(store, backend, () => planImport(store.getDoc(), file, matchHeaders(file.headers), again));
  assert.equal(plan.ready, true);
  assert.deepEqual(plan.classes.map((c) => c.classId), [classId], 'no Period 1 or Period 2');
  assert.deepEqual(plan.classes[0].reconcile.removed.map((r) => [r.id, r.student.first, r.student.last]), [['HAND01', 'Hana', 'Byhand']]);

  const out = importRoster(store, file, matchHeaders(file.headers), again);
  assert.equal(out.ok, true);
  await store.flush();
  assert.equal(store.getDoc().classes.length, classesBefore, 'no class made');
  assert.deepEqual(classOf(store.getDoc(), classId).roster, ['MB2026', 'H8WC3D', 'T9BX4M', 'Q2NV7K']);
  assert.deepEqual(studentOf(store.getDoc(), 'HAND01'), { id: 'HAND01', idFrom: 'manual', first: 'Hana', last: 'Byhand' }, 'kept in the year');
});

await check('All classes\' import plans a file of several classes into several classes, with students in the year or not', async () => {
  for (const withStudents of [true, false]) {
    let store;
    if (withStudents) ({ store } = await sampleYear());
    else {
      store = makeStore(memoryBackend());
      await store.boot();
      createClass(store, 'Block C');
    }
    const file = fileOf('roster-demo-three-periods.csv');
    const target = targetOfClick(buttonById('allImportBtn'), { openClassId: '', openScreen: 'assignments' }, store.getDoc().classes);
    assert.equal(target, '', 'All classes\' import is not fixed to a class');
    const plan = planImport(store.getDoc(), file, matchHeaders(file.headers), target);
    assert.deepEqual(plan.classes.map((c) => [c.name, c.existing]), [['Period 3', false], ['Period 4', false], ['Period 5', false]]);
    assert.equal(plan.fixed, null);
    const before = store.getDoc().classes.length;
    assert.equal(importRoster(store, file, matchHeaders(file.headers), target).ok, true);
    assert.equal(store.getDoc().classes.length, before + 3);
  }
});

await check('a fixed button with no class open fixes nothing, and the unfixed hook never fixes, whatever is selected', () => {
  const fixedBtn = buttonById('rosterImportBtn');
  assert.equal(importClassFor(fixedBtn, { classId: '', screen: 'assignments' }), '');
  assert.equal(importClassFor(buttonById('allImportBtn'), { classId: 'c_samplea1', screen: 'assignments' }), '');
  assert.equal(importClassFor(null, { classId: 'c_samplea1' }), '');
  assert.deepEqual(planTarget('c_x', 'ignored'), { classId: 'c_x' });
  assert.equal(planTarget('', 'Typed'), 'Typed');
});

/* ── Acceptance 5: the first print is the line ───────────────────────────── */

await check('with a print record for a student of the class, adding is refused and says why', async () => {
  const { store, backend } = await sampleYear();
  const { classId } = createClass(store, 'Block C');
  addStudent(store, classId, { first: 'Ana', last: 'Lee', id: 'ANA001' });
  assert.equal(describeClass(store.getDoc(), classId).canAdd, true, 'before the print');
  /* A print, written through the store (no prints exist until Phase 3). It names another class, so it is
     the student on this roster that makes this class printed for. */
  store.update((d) => {
    d.portfolios.prints.push({ id: 'pj_handtest1', at: '2026-12-14T08:00:00-05:00', assignmentId: 'a_sample01',
      classId: 'c_sampleb2', docId: 'fakeDocId0001', tabs: [], pages: 1, snapshot: 'fakeSnapshotId0002',
      sha256: '0'.repeat(64), copies: [{ studentId: 'ANA001' }] });
  });
  await store.flush();
  const about = describeClass(store.getDoc(), classId);
  assert.equal(about.printed, true);
  assert.equal(about.canAdd, false);
  const out = await assertUnchanged(store, backend, () => addStudent(store, classId, { first: 'Bo', last: 'Ray' }));
  assert.deepEqual(out.problems.map((p) => [p.field, p.code]), [['', 'class_printed']]);
  assert.ok(out.problems[0].message.includes('Cover sheets have been printed for “Block C”'), out.problems[0].message);
  assert.ok(out.problems[0].message.includes('later version'), out.problems[0].message);
});

await check('a print job that names the class counts too, and a class never printed for is not', async () => {
  const { store } = await sampleYear();
  /* The sample's print names Sample Block A (and holds K7M3QX and P4R8TW); Block B was never printed. */
  assert.equal(classPrinted(store.getDoc(), 'c_samplea1'), true);
  assert.equal(classPrinted(store.getDoc(), 'c_sampleb2'), false);
  assert.equal(describeClass(store.getDoc(), 'c_samplea1').canAdd, false);
  assert.equal(describeClass(store.getDoc(), 'c_sampleb2').canAdd, true);
  /* Even with its roster emptied, a class a print names stays printed for. */
  store.update((d) => { d.classes[0].roster = []; });
  assert.equal(classPrinted(store.getDoc(), 'c_samplea1'), true);
  assert.equal(describeClass(store.getDoc(), 'c_nothere').found, false);
});

/* ── Acceptance 6: delete an empty class ─────────────────────────────────── */

await check('an empty class can be deleted, in one save; a class with a student cannot, and nothing is saved', async () => {
  const { store, backend } = await sampleYear();
  const { classId } = createClass(store, 'Block C');
  await store.flush();
  assert.equal(describeClass(store.getDoc(), classId).canDelete, true);
  const before = structuredClone(store.getDoc());
  const out = deleteClass(store, classId);
  assert.deepEqual(out, { ok: true, classId, name: 'Block C' });
  await store.flush();
  const doc = store.getDoc();
  assert.deepEqual(doc.classes, before.classes.filter((c) => c.id !== classId));
  assert.deepEqual(doc.students, before.students);
  assert.equal(doc.rev, before.rev + 1);

  assert.equal(describeClass(store.getDoc(), 'c_sampleb2').canDelete, false);
  const refused = await assertUnchanged(store, backend, () => deleteClass(store, 'c_sampleb2'));
  assert.equal(refused.code, 'class_has_students');
  assert.ok(refused.message.includes('“Sample Block B” has 2 students'), refused.message);
});

await check('an empty class a print names cannot be deleted, and nor can a class that is gone', async () => {
  const { store, backend } = await sampleYear();
  store.update((d) => { d.classes[0].roster = []; });
  await store.flush();
  assert.equal(describeClass(store.getDoc(), 'c_samplea1').canDelete, false);
  const out = await assertUnchanged(store, backend, () => deleteClass(store, 'c_samplea1'));
  assert.equal(out.code, 'class_printed');
  assert.equal((await assertUnchanged(store, backend, () => deleteClass(store, 'c_nothere'))).code, 'no_class');
});

await check('a year with only an empty class still has no student in it', async () => {
  const backend = memoryBackend();
  const store = makeStore(backend);
  await store.boot();
  createClass(store, 'Block C');
  assert.deepEqual(store.getDoc().students, []);
  assert.deepEqual(store.getDoc().classes.map((c) => c.roster), [[]]);
});

results.forEach((l) => console.log(l));
console.log(failures ? `\n${failures} failed` : '\nall passed');
process.exitCode = failures ? 1 : 0;
