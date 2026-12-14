/* An id typed by hand, locked at first print (WO-1.10): app/shell/roster-id-edit.js, in bare Node, over
   the fictional sample years in data/samples/ and the real store (app/shell/store.js) on an in-memory
   backend.

     - an edited id that passes the rules is saved with `idFrom: "manual"`, and every roster entry for
       the student changes with it, in place, in one save;
     - an invalid id (empty, a space, a bad character, too long, a space typed before it) and an id that
       clashes with another student or a roster id in the year are refused by name, and the document,
       its rev, what is stored and the write count are exactly as they were;
     - with a print record holding the student, written through the store's core door as the core will
       write it, the id cannot be edited and the refusal says it is already on paper (a filing locks it
       too);
     - a Planbook id carries the warning before anything is saved, and can still be overridden.

   Run:  node tools/tests/roster-id-edit.test.mjs */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  idsOnPaper, describeIdEdit, planIdEdit, editStudentId, PLANBOOK_WARNING,
} from '../../app/shell/roster-id-edit.js';
import { createStore } from '../../app/shell/store.js';
import { parseBackup } from '../../app/shell/backup-file.js';

const REPO = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const sample = (name) => readFileSync(join(REPO, 'data', 'samples', name), 'utf8');

let failures = 0;
const results = [];
const check = async (label, fn) => {
  try { await fn(); results.push(`  ok    ${label}`); }
  catch (e) { failures++; results.push(`  FAIL  ${label}  — ${e.stack || e.message}`); }
};

/* ── fakes: roster-csv.test.mjs's backend and store ─────────────────────── */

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

/* A store with a sample year restored. 2026-2027: Sample Block A (K7M3QX, P4R8TW, both printed and
   filed) and Sample Block B (H2N5ZC, D9F6GJ, neither printed). 2025-2026: Sample Block P with a
   Planbook id (s_samplepb01), an unprinted code (R4TM9P) and a printed one (W3XK8N). */
async function yearFrom(file) {
  const backend = memoryBackend();
  const store = makeStore(backend);
  await store.boot();
  await store.restore(parseBackup(sample(file), file).doc);
  await store.flush();
  return { store, backend };
}
const sampleYear = () => yearFrom('portfolios-2026-2027-sample-backup.json');
const idEditYear = () => yearFrom('portfolios-2025-2026-id-edit-backup.json');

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

const rosterOf = (doc, name) => doc.classes.find((c) => c.name === name).roster;
const studentOf = (doc, id) => doc.students.find((s) => s.id === id);

/* ── Acceptance 1: an id that passes is saved, with idFrom "manual" ───────── */

await check('an edited id that passes the rules is saved with idFrom "manual", in place on its roster, in one save', async () => {
  const { store, backend } = await sampleYear();
  const before = structuredClone(store.getDoc());
  const puts = backend.puts;
  const out = editStudentId(store, 'H2N5ZC', 'Lena-2026.b_1');
  assert.deepEqual(out, { ok: true, from: 'H2N5ZC', to: 'Lena-2026.b_1', name: 'Fixture, Lena' });
  await store.flush();
  const doc = store.getDoc();
  assert.deepEqual(studentOf(doc, 'Lena-2026.b_1'), {
    id: 'Lena-2026.b_1', idFrom: 'manual', first: 'Lena', last: 'Fixture',
    folderId: 'fakeFolderId0003', folderName: 'Fixture, Lena – Portfolio',
  });
  assert.deepEqual(rosterOf(doc, 'Sample Block B'), ['Lena-2026.b_1', 'D9F6GJ'], 'same place on the roster');
  assert.deepEqual(rosterOf(doc, 'Sample Block A'), rosterOf(before, 'Sample Block A'));
  assert.ok(!JSON.stringify(doc).includes('H2N5ZC'), 'the old id is gone from the document');
  assert.equal(doc.rev, before.rev + 1, 'one save');
  assert.equal(backend.puts, puts + 1);
  assert.deepEqual(backend.records.get(doc.year), doc, 'what is stored is what is in memory');
  /* Everything else in the year is as it was. */
  const strip = (d) => ({ ...d, rev: 0, updatedAt: '', students: d.students.filter((s) => s.last !== 'Fixture'),
    classes: d.classes.filter((c) => c.name !== 'Sample Block B') });
  assert.deepEqual(strip(doc), strip(before));
});

await check('the id is used exactly as typed: lower case stays lower case, and 24 characters is allowed', async () => {
  const { store } = await sampleYear();
  assert.equal(editStudentId(store, 'D9F6GJ', 'theo').ok, true);
  assert.equal(studentOf(store.getDoc(), 'theo').idFrom, 'manual');
  const longest = 'ABCDEFGHIJKLMNOPQRSTUVWX';
  assert.equal(longest.length, 24);
  assert.equal(editStudentId(store, 'theo', longest).ok, true);
  assert.deepEqual(rosterOf(store.getDoc(), 'Sample Block B'), ['H2N5ZC', longest]);
});

await check('a student on two class rosters has the id changed on both', async () => {
  const { store } = await sampleYear();
  store.update((d) => { d.classes.push({ id: 'c_samplex9', name: 'Sample Club', archived: true, roster: ['D9F6GJ'] }); });
  await store.flush();
  assert.equal(editStudentId(store, 'D9F6GJ', 'THEO01').ok, true);
  assert.deepEqual(rosterOf(store.getDoc(), 'Sample Block B'), ['H2N5ZC', 'THEO01']);
  assert.deepEqual(rosterOf(store.getDoc(), 'Sample Club'), ['THEO01']);
});

/* ── Acceptance 2: an invalid or clashing id is refused by name, nothing saved ── */

await check('an invalid id is refused by name, and nothing is saved', async () => {
  const { store, backend } = await sampleYear();
  const cases = [
    ['', /The new id is empty/],
    ['Lena Fixture', /The id “Lena Fixture” has a space \(U\+0020\) in it/],
    [' H2N5ZC', /The id “ H2N5ZC” has a space \(U\+0020\)/],
    ['2026|0042', /The id “2026\|0042” has “\|” \(U\+007C\) in it/],
    ['Zoë1', /The id “Zoë1” has “ë” \(U\+00EB\) in it/],
    ['ABCDEFGHIJKLMNOPQRSTUVWXY', /The id “ABCDEFGHIJKLMNOPQRSTUVWXY” is 25 characters long, and an id can be at most 24/],
  ];
  for (const [typed, words] of cases) {
    const out = await assertUnchanged(store, backend, () => editStudentId(store, 'H2N5ZC', typed));
    assert.equal(out.ok, false, typed);
    assert.equal(out.code, 'id_not_encodable', typed);
    assert.match(out.message, words);
    assert.match(out.message, /Nothing has been saved\.$/);
  }
});

await check('an id that clashes with another student in the year is refused, naming the id and who has it', async () => {
  const { store, backend } = await sampleYear();
  const out = await assertUnchanged(store, backend, () => editStudentId(store, 'H2N5ZC', 'K7M3QX'));
  assert.equal(out.code, 'roster_id_collision');
  assert.match(out.message, /^The id “K7M3QX” already belongs to Sample, Ivy in 2026-2027\. Two students cannot share an id/);
  assert.match(out.message, /Nothing has been saved\.$/);
  /* In another class too: D9F6GJ is in the same class, K7M3QX in the other. */
  const same = await assertUnchanged(store, backend, () => editStudentId(store, 'H2N5ZC', 'D9F6GJ'));
  assert.equal(same.code, 'roster_id_collision');
  assert.match(same.message, /already belongs to Placeholder, Theo/);
});

await check('an id on a class roster with no student record is a clash too', async () => {
  const { store, backend } = await sampleYear();
  store.update((d) => { d.classes[1].roster.push('ORPHAN1'); });
  await store.flush();
  const out = await assertUnchanged(store, backend, () => editStudentId(store, 'H2N5ZC', 'ORPHAN1'));
  assert.equal(out.code, 'roster_id_collision');
  assert.match(out.message, /^The id “ORPHAN1” is already on the “Sample Block B” roster in 2026-2027/);
});

await check('the clash check is findCollisions(): exact and case-sensitive, as the core compares ids', async () => {
  const { store } = await sampleYear();
  /* qr-spec.md § 1: k7m3qx and K7M3QX are two ids, so this is not a clash. */
  assert.equal(planIdEdit(store.getDoc(), 'H2N5ZC', 'k7m3qx').ok, true);
  assert.equal(planIdEdit(store.getDoc(), 'H2N5ZC', 'K7M3QX').ok, false);
});

await check('the id the student already has is refused as unchanged, and nothing is saved', async () => {
  const { store, backend } = await sampleYear();
  const out = await assertUnchanged(store, backend, () => editStudentId(store, 'H2N5ZC', 'H2N5ZC'));
  assert.equal(out.code, 'unchanged');
  assert.match(out.message, /^“H2N5ZC” is already Fixture, Lena’s id/);
  /* idFrom is not quietly turned to "manual" by a save that changes nothing. */
  assert.equal(studentOf(store.getDoc(), 'H2N5ZC').idFrom, 'random');
});

await check('a student who is not in the open year is refused, and nothing is saved', async () => {
  const { store, backend } = await sampleYear();
  const out = await assertUnchanged(store, backend, () => editStudentId(store, 'NOBODY', 'NEW001'));
  assert.equal(out.code, 'no_student');
  assert.match(out.message, /no student with the id “NOBODY” in 2026-2027/);
  const none = editStudentId({ getDoc: () => null, update: () => { throw new Error('written'); } }, 'H2N5ZC', 'X');
  assert.equal(none.code, 'no_year');
});

/* ── Acceptance 3: locked once printed ────────────────────────────────────── */

await check('with a print record holding the student, written through the store, the id cannot be edited and says it is on paper', async () => {
  const { store, backend } = await sampleYear();
  /* Before the print, D9F6GJ (never printed) can be edited. */
  assert.equal(describeIdEdit(store.getDoc(), 'D9F6GJ').locked, false);
  assert.equal(planIdEdit(store.getDoc(), 'D9F6GJ', 'THEO01').ok, true);

  /* The print, as the core will write one (data-model.md § The block): appended, through store.core. */
  store.core.update((block) => {
    block.prints.push({
      id: 'pj_test0001', at: '2026-12-14T07:52:10-05:00', assignmentId: 'a_sample01', classId: 'c_sampleb2',
      docId: 'fakeDocId0001', tabs: [{ id: 't.sampletab01', title: 'Prompt 1' }], pages: 2,
      snapshot: 'fakeSnapshotId0002', sha256: '3'.repeat(64), copies: [{ studentId: 'D9F6GJ' }],
    });
  });
  await store.flush();

  const about = describeIdEdit(store.getDoc(), 'D9F6GJ');
  assert.equal(about.locked, true);
  assert.match(about.lockedWhy, /^Already on paper: Placeholder, Theo’s id “D9F6GJ” was printed in the code on a cover sheet on Dec 1[34], 2026, \d+:52 [ap]m\. A changed id would make that sheet unreadable when it is scanned/);
  assert.equal(about.warning, '');

  const out = await assertUnchanged(store, backend, () => editStudentId(store, 'D9F6GJ', 'THEO01'));
  assert.equal(out.code, 'on_paper');
  assert.match(out.message, /Already on paper/);
  assert.match(out.message, /Nothing has been saved\.$/);
  /* The lock is checked before the id: even a valid, free id is refused. */
  assert.equal(planIdEdit(store.getDoc(), 'D9F6GJ', 'ANYTHING').code, 'on_paper');
  /* H2N5ZC, in the same class and not in the print, can still be edited. */
  assert.equal(describeIdEdit(store.getDoc(), 'H2N5ZC').locked, false);
});

await check('the sample year\'s own print locks K7M3QX and P4R8TW, and its earliest print date is named', async () => {
  const { store } = await sampleYear();
  assert.deepEqual([...idsOnPaper(store.getDoc())].sort(), ['K7M3QX', 'P4R8TW']);
  const about = describeIdEdit(store.getDoc(), 'K7M3QX');
  assert.equal(about.locked, true);
  /* The date is the print's `at` in this computer's time zone (backup-file.js displayDate()), so the
     hour is not pinned: the test runs wherever it runs. */
  assert.match(about.lockedWhy, /on Dec [12], 2026, \d+:52 [ap]m\./);
});

await check('a filing locks the id too, even with no print record left for it', async () => {
  const { store, backend } = await sampleYear();
  store.core.update((block) => {
    block.filings.push({ id: 'fl_test0001', run: 'rn_sample01', studentId: 'H2N5ZC', assignmentId: 'a_sample01',
      folderId: 'fakeFolderId0003', fileId: 'fakeFileId0009', name: 'Sample essay - Fixture, Lena.pdf', pages: [5, 6] });
  });
  await store.flush();
  const about = describeIdEdit(store.getDoc(), 'H2N5ZC');
  assert.equal(about.locked, true);
  /* No print, so no date: the sentence still says it is on paper. */
  assert.match(about.lockedWhy, /^Already on paper: Fixture, Lena’s id “H2N5ZC” was printed in the code on a cover sheet\. A changed id/);
  const out = await assertUnchanged(store, backend, () => editStudentId(store, 'H2N5ZC', 'LENA01'));
  assert.equal(out.code, 'on_paper');
});

await check('a year with no block at all locks nobody', () => {
  const doc = { year: '2026-2027', classes: [{ id: 'c_x', name: 'X', roster: ['A1'] }], students: [{ id: 'A1', idFrom: 'csv', first: 'A', last: 'B' }] };
  assert.equal(idsOnPaper(doc).size, 0);
  assert.equal(describeIdEdit(doc, 'A1').locked, false);
});

/* ── Acceptance 4: a Planbook id warns before saving ──────────────────────── */

await check('a Planbook id carries the warning before anything is saved, and can still be overridden', async () => {
  const { store } = await idEditYear();
  const about = describeIdEdit(store.getDoc(), 's_samplepb01');
  assert.equal(about.planbook, true);
  assert.equal(about.locked, false);
  assert.equal(about.warning, PLANBOOK_WARNING);
  assert.match(about.warning, /no longer be matched with their Planbook record/);
  assert.deepEqual(about.classNames, ['Sample Block P']);
  /* Describing it wrote nothing; the override is the teacher's to make. */
  assert.equal(store.hasUnsaved(), false);
  const out = editStudentId(store, 's_samplepb01', 'ROWAN1');
  assert.equal(out.ok, true);
  await store.flush();
  assert.deepEqual(studentOf(store.getDoc(), 'ROWAN1'), { id: 'ROWAN1', idFrom: 'manual', first: 'Rowan', last: 'Specimen' });
  /* Once overridden it is no longer a Planbook id, so it does not warn a second time. */
  assert.equal(describeIdEdit(store.getDoc(), 'ROWAN1').warning, '');
});

await check('no warning for an id that did not come from Planbook, and none for a locked one', async () => {
  const { store } = await idEditYear();
  assert.equal(describeIdEdit(store.getDoc(), 'R4TM9P').warning, '');
  assert.equal(describeIdEdit(store.getDoc(), 'W3XK8N').locked, true);
  assert.equal(describeIdEdit(store.getDoc(), 'W3XK8N').warning, '');
});

results.forEach((l) => console.log(l));
console.log(failures ? `\n${failures} failed` : '\nall passed');
process.exitCode = failures ? 1 : 0;
