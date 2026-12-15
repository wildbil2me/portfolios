/* A class list from a Planbook year backup (WO-1.12): app/shell/roster-planbook.js, in bare Node, over
   the fictional fixtures in data/samples/ and the real store (app/shell/store.js) on an in-memory backend.

     - RECOGNITION, IN ORDER: a Portfolios backup is recognised as ours first and sent to Settings; a
       Planbook backup is offered; other JSON is refused; the restore's Planbook refusal now points here;
     - THE SAMPLE IMPORTS: its three classes that are not archived are offered (the archived one is not),
       and after the import they are in the year with Planbook's class ids, and their students with their
       `s_…` ids and `idFrom: "planbook"`;
     - NOTHING SENSITIVE IS SAVED: the year as the store wrote it, searched as JSON, holds none of the
       sample's `supports`, `guardians`, `medical`, `email`, `phone` or `notes`, nor any of their values;
     - A DANGLING ROSTER ID is refused with the id named, and nothing is saved;
     - RE-IMPORTING THE SAME BACKUP reconciles (WO-1.11) and changes nothing; a changed backup reconciles
       on ids: a rename shown and applied, a student dropped kept in the year;
     - the other refusals: an id that breaks qr-spec.md § 1, a class whose name the year already has,
       an archived class here.

   Run:  node tools/tests/roster-planbook.test.mjs */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  looksLikeJson, readPlanbookText, readPlanbookBackup, offeredClasses, planPlanbookImport, importPlanbook,
} from '../../app/shell/roster-planbook.js';
import { readCsvFile, matchHeaders, importRoster } from '../../app/shell/roster-csv.js';
import { createStore } from '../../app/shell/store.js';
import { parseBackup, backupText } from '../../app/shell/backup-file.js';

const REPO = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const sample = (name) => readFileSync(join(REPO, 'data', 'samples', name), 'utf8');

let failures = 0;
const results = [];
const check = async (label, fn) => {
  try { await fn(); results.push(`  ok    ${label}`); }
  catch (e) { failures++; results.push(`  FAIL  ${label}  — ${e.stack || e.message}`); }
};

/* ── fakes: roster-reconcile.test.mjs's ───────────────────────────────────── */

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

/* The 2026-2027 sample Portfolios year: Sample Block A and Sample Block B, four random codes. */
async function sampleYear() {
  const backend = memoryBackend();
  const store = makeStore(backend);
  await store.boot();
  await store.restore(parseBackup(sample('portfolios-2026-2027-sample-backup.json'), 'sample.json').doc);
  await store.flush();
  return { store, backend };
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

const bookOf = (name) => {
  const read = readPlanbookText(sample(name), name);
  assert.ok(read.ok, name + ': ' + read.message);
  return read.book;
};
const SAMPLE = 'planbook-sample-backup.json';
const RAW = JSON.parse(sample(SAMPLE));
const OFFERED = ['c_pz5gh95p21', 'c_g11ycmvjm7', 'c_5m578gzv46'];
const ARCHIVED = 'c_ggxl3sikjw';

/* ── recognition ───────────────────────────────────────────────────────────── */

await check('recognition: ours first, then Planbook, then refused; a CSV is not JSON', () => {
  assert.equal(looksLikeJson(sample(SAMPLE)), true);
  assert.equal(looksLikeJson('﻿  {"a":1}'), true);
  assert.equal(looksLikeJson(sample('roster-two-periods-with-ids.csv')), false);

  /* A Portfolios backup is a year document with every field a Planbook backup has: asked first. */
  const ours = readPlanbookText(sample('portfolios-2026-2027-sample-backup.json'), 'mine.json');
  assert.equal(ours.ok, false);
  assert.equal(ours.kind, 'portfolios');
  assert.match(ours.message, /is a Portfolios backup, not a class list.*Settings/);
  assert.match(ours.message, /Nothing has been imported\.$/);

  const other = readPlanbookText(sample('not-a-portfolios-backup.json'), 'other.json');
  assert.equal(other.kind, 'not-planbook');
  assert.match(other.message, /not a Planbook year backup/);

  const broken = readPlanbookText(sample('malformed-backup.json'), 'broken.json');
  assert.equal(broken.kind, 'malformed');

  /* Planbook's, by both shapes: the full sample and the restore's small hand-made one. */
  assert.equal(readPlanbookText(sample(SAMPLE)).ok, true);
  assert.equal(readPlanbookText(sample('planbook-shaped-backup.json')).ok, true);
});

await check('the restore refuses a Planbook backup and now points at this import', () => {
  assert.throws(() => parseBackup(sample(SAMPLE), SAMPLE), (e) => {
    assert.equal(e.kind, 'planbook');
    assert.doesNotMatch(e.message, /not built yet/);
    assert.match(e.message, /Import a class list.*Roster screen/);
    return true;
  });
});

await check('only the named fields are read: class id, name, archived, roster; student id, first, last', () => {
  const book = readPlanbookBackup(RAW);
  assert.equal(book.year, '2026-2027');
  for (const c of book.classes) assert.deepEqual(Object.keys(c).sort(), ['archived', 'id', 'name', 'roster']);
  assert.equal(book.students.size, RAW.students.length);
  for (const s of book.students.values()) assert.deepEqual(Object.keys(s).sort(), ['first', 'id', 'last']);
  /* A copy, not the record: changing the file's object afterwards changes nothing read. */
  const raw = structuredClone(RAW);
  const again = readPlanbookBackup(raw);
  raw.students[0].first = 'Changed';
  raw.classes[0].roster.push('s_added');
  assert.notEqual(again.students.get(RAW.students[0].id).first, 'Changed');
  assert.equal(again.classes[0].roster.includes('s_added'), false);
});

await check('the classes offered are the ones not archived, in the backup’s order', () => {
  const book = bookOf(SAMPLE);
  assert.deepEqual(offeredClasses(book).map((c) => c.id), OFFERED);
  const plan = planPlanbookImport({ year: '2026-2027', classes: [], students: [] }, book, []);
  assert.deepEqual(plan.offered.map((o) => o.id), OFFERED);
  assert.equal(plan.archived, 1);
  assert.equal(plan.ready, false, 'nothing chosen is nothing to import');
  /* An archived class cannot be chosen, even by id. */
  const sneaky = planPlanbookImport({ year: '2026-2027', classes: [], students: [] }, book, [ARCHIVED]);
  assert.equal(sneaky.classes.length, 0);
  assert.equal(sneaky.ready, false);
});

/* ── Acceptance 1 and 2: the sample imports, and nothing sensitive is saved ─── */

await check('ACCEPTANCE: the fictional sample imports, its classes and students with their s_ ids', async () => {
  const { store, backend } = await sampleYear();
  const before = structuredClone(store.getDoc());
  const book = bookOf(SAMPLE);

  const plan = planPlanbookImport(store.getDoc(), book, OFFERED);
  assert.equal(plan.ready, true, JSON.stringify(plan.refusals));
  assert.equal(plan.added, 54, 'the three classes hold 54 different students');

  const out = importPlanbook(store, book, OFFERED);
  assert.equal(out.ok, true);
  await store.flush();
  const doc = store.getDoc();
  const stored = backend.records.get('2026-2027');
  assert.deepEqual(stored, doc, 'the store wrote the year as it is open');

  /* The classes, with Planbook's class ids, its names, and its rosters in order. */
  for (const id of OFFERED) {
    const pb = RAW.classes.find((c) => c.id === id);
    const cls = doc.classes.find((c) => c.id === id);
    assert.ok(cls, id + ' was not made');
    assert.deepEqual(cls, { id, name: pb.name, archived: false, roster: pb.roster });
  }
  assert.equal(doc.classes.some((c) => c.id === ARCHIVED), false, 'the archived class came across');
  assert.deepEqual(doc.classes.slice(0, before.classes.length), before.classes, 'the classes already here changed');

  /* Every student, with Planbook's s_ id, their name, idFrom planbook, and nothing else. */
  const offeredIds = new Set(RAW.classes.filter((c) => !c.archived).flatMap((c) => c.roster));
  const added = doc.students.slice(before.students.length);
  assert.equal(added.length, offeredIds.size);
  for (const s of added) {
    const pb = RAW.students.find((x) => x.id === s.id);
    assert.match(s.id, /^s_[a-z0-9]{10}$/);
    assert.deepEqual(s, { id: pb.id, idFrom: 'planbook', first: pb.first, last: pb.last });
  }
  /* A student only on the archived class's roster is not brought in. */
  const archivedOnly = RAW.classes.find((c) => c.archived).roster.filter((id) => !offeredIds.has(id));
  assert.ok(archivedOnly.length > 0);
  for (const id of archivedOnly) assert.equal(doc.students.some((s) => s.id === id), false, id + ' came across');
  assert.deepEqual(doc.students.slice(0, before.students.length), before.students, 'a student already here changed');
});

await check('ACCEPTANCE: after import, the saved year holds none of the sample’s sensitive fields', async () => {
  /* The fixture really has them, filled in, so this search is a search for something. */
  const file = sample(SAMPLE);
  for (const key of ['supports', 'guardians', 'medical', 'email', 'phone', 'notes']) {
    assert.match(file, new RegExp('"' + key + '"\\s*:'), 'the fixture has no ' + key + ' to leave behind');
  }
  for (const value of ['SAMPLE MEDICAL', 'SAMPLE GUARDIAN', 'SAMPLE NOTE', 'SAMPLE ACCOMMODATION', 'example.invalid', '555-01']) {
    assert.ok(file.includes(value), 'the fixture has no ' + value);
  }

  const { store, backend } = await sampleYear();
  const out = importPlanbook(store, bookOf(SAMPLE), OFFERED);
  assert.equal(out.ok, true);
  await store.flush();

  /* The year AS SAVED: the record the store wrote, and the backup file it would download. */
  for (const [what, text] of [
    ['the stored record', JSON.stringify(backend.records.get('2026-2027'))],
    ['the backup file', backupText(store.getDoc())],
  ]) {
    for (const key of ['supports', 'guardians', 'medical', 'email', 'phone', 'phone2', 'notes', 'counselor',
      'caseManager', 'accommodations', 'nickname', 'gradYear', 'scores', 'attendance', 'letterScale',
      'terms', 'categories', 'teacher']) {
      assert.doesNotMatch(text, new RegExp('"' + key + '"\\s*:'), what + ' holds "' + key + '"');
    }
    for (const value of ['SAMPLE MEDICAL', 'SAMPLE GUARDIAN', 'SAMPLE NOTE', 'SAMPLE ACCOMMODATION',
      'SAMPLE COUNSELOR', 'SAMPLE CASE MANAGER', 'example.invalid', '555-01', 'IEP', '504', 'Sample Teacher']) {
      assert.equal(text.includes(value), false, what + ' holds ' + JSON.stringify(value));
    }
  }
  /* And by shape: every class and student record holds only this app's fields. */
  const doc = store.getDoc();
  for (const c of doc.classes) {
    for (const k of Object.keys(c)) assert.ok(['id', 'name', 'archived', 'roster'].includes(k), 'a class holds ' + k);
  }
  for (const s of doc.students) {
    for (const k of Object.keys(s)) {
      assert.ok(['id', 'idFrom', 'first', 'last', 'folderId', 'folderName'].includes(k), 'a student holds ' + k);
    }
  }
});

/* ── Acceptance 3: a roster id with no student ────────────────────────────── */

await check('ACCEPTANCE: a roster id with no student is refused with the id named, and nothing is saved', async () => {
  const { store, backend } = await sampleYear();
  const book = bookOf('planbook-dangling-roster-backup.json');
  const both = ['c_samplepbd1', 'c_samplepbd2'];

  const plan = planPlanbookImport(store.getDoc(), book, both);
  assert.equal(plan.ready, false);
  assert.equal(plan.refusals.length, 1);
  const [r] = plan.refusals;
  assert.equal(r.code, 'roster_id_missing');
  assert.equal(r.classId, 'c_samplepbd2');
  assert.equal(r.id, 's_samplegone');
  assert.match(r.message, /“Sample Period D2” lists 1 student id with no student in this backup: “s_samplegone”/);
  assert.equal(plan.offered.find((o) => o.id === 'c_samplepbd2').refused, true);
  assert.equal(plan.offered.find((o) => o.id === 'c_samplepbd1').refused, false);

  /* All or nothing: the good class is not made either while the bad one is chosen. */
  const out = await assertUnchanged(store, backend, () => importPlanbook(store, book, both));
  assert.equal(out.ok, false);
  assert.equal(store.getDoc().classes.some((c) => c.id === 'c_samplepbd1'), false);

  /* Leave the class out, and the rest imports. */
  assert.equal(importPlanbook(store, book, ['c_samplepbd1']).ok, true);
  await store.flush();
  assert.deepEqual(store.getDoc().classes.find((c) => c.id === 'c_samplepbd1').roster, ['s_samplepbd1', 's_samplepbd2']);
});

/* ── Acceptance 4: re-importing reconciles ──────────────────────────────────── */

await check('ACCEPTANCE: re-importing the same backup reconciles (WO-1.11) and changes nothing', async () => {
  const { store, backend } = await sampleYear();
  const book = bookOf(SAMPLE);
  assert.equal(importPlanbook(store, book, OFFERED).ok, true);
  await store.flush();

  const again = bookOf(SAMPLE);
  const plan = planPlanbookImport(store.getDoc(), again, OFFERED);
  assert.equal(plan.ready, true);
  assert.equal(plan.changes, 0);
  assert.ok(plan.offered.every((o) => o.existing));
  for (const c of plan.classes) {
    assert.equal(c.existing, true);
    assert.equal(c.reconcile.changes, 0);
    assert.ok(c.reconcile.entries.every((e) => e.status === 'same' && !e.rename));
  }
  const out = await assertUnchanged(store, backend, () => importPlanbook(store, again, OFFERED));
  assert.equal(out.ok, true);
  assert.equal(out.unchanged, true);
});

await check('a changed backup reconciles on ids: a rename shown and applied, a dropped student kept in the year', async () => {
  const { store } = await sampleYear();
  assert.equal(importPlanbook(store, bookOf(SAMPLE), OFFERED).ok, true);
  await store.flush();

  const raw = structuredClone(RAW);
  const p1 = raw.classes.find((c) => c.id === OFFERED[0]);
  const renamed = p1.roster[0];
  const dropped = p1.roster[1];
  raw.students.find((s) => s.id === renamed).last = 'Renamed-Sample';
  p1.roster.splice(1, 1);
  raw.students.push({ id: 's_samplenew1', first: 'Newly', last: 'Arrived', supports: { medical: 'SAMPLE MEDICAL X' } });
  p1.roster.push('s_samplenew1');
  const book = readPlanbookBackup(raw);

  const plan = planPlanbookImport(store.getDoc(), book, [OFFERED[0]]);
  assert.equal(plan.ready, true);
  const rec = plan.classes[0].reconcile;
  assert.deepEqual([rec.counts.added, rec.counts.renamed, rec.counts.removed], [1, 1, 1]);
  assert.equal(rec.removed[0].id, dropped);

  const ids = Object.fromEntries(store.getDoc().students.map((s) => [s.id, s.idFrom]));
  assert.equal(importPlanbook(store, book, [OFFERED[0]]).ok, true);
  await store.flush();
  const doc = store.getDoc();
  const cls = doc.classes.find((c) => c.id === OFFERED[0]);
  assert.equal(cls.roster.includes(dropped), false);
  assert.ok(doc.students.some((s) => s.id === dropped), 'the dropped student left the year');
  assert.equal(doc.students.find((s) => s.id === renamed).last, 'Renamed-Sample');
  assert.deepEqual(doc.students.find((s) => s.id === 's_samplenew1'),
    { id: 's_samplenew1', idFrom: 'planbook', first: 'Newly', last: 'Arrived' });
  for (const [id, from] of Object.entries(ids)) {
    assert.equal(doc.students.find((s) => s.id === id).idFrom, from, 'an id’s idFrom changed');
  }
});

await check('a student in two chosen classes is added once and joins the second', async () => {
  const raw = structuredClone(RAW);
  const shared = raw.classes[0].roster[0];
  raw.classes[1].roster.push(shared);
  const book = readPlanbookBackup(raw);
  const { store } = await sampleYear();
  const plan = planPlanbookImport(store.getDoc(), book, OFFERED.slice(0, 2));
  assert.equal(plan.ready, true);
  assert.equal(plan.classes[1].reconcile.entries.find((e) => e.id === shared).status, 'joins');
  assert.equal(importPlanbook(store, book, OFFERED.slice(0, 2)).ok, true);
  assert.equal(store.getDoc().students.filter((s) => s.id === shared).length, 1);
});

/* ── the other refusals ─────────────────────────────────────────────────────── */

await check('an id that breaks qr-spec.md § 1 is refused by name, never changed to fit', async () => {
  const raw = structuredClone(RAW);
  const bad = 's_has space';
  const at = raw.students.findIndex((s) => s.id === raw.classes[0].roster[0]);
  raw.students[at].id = bad;
  raw.classes[0].roster[0] = bad;
  const { store, backend } = await sampleYear();
  const book = readPlanbookBackup(raw);
  const plan = planPlanbookImport(store.getDoc(), book, [OFFERED[0]]);
  const r = plan.refusals.find((x) => x.code === 'id_not_encodable');
  assert.ok(r);
  assert.equal(r.id, bad);
  assert.match(r.message, /“s_has space” has a space \(U\+0020\) in it/);
  await assertUnchanged(store, backend, () => importPlanbook(store, book, [OFFERED[0]]));
});

await check('a class whose name the year already has, not from this backup, is refused by name and not merged', async () => {
  const { store, backend } = await sampleYear();
  /* A CSV class called "period 1 — english 10" (class-name.js's rule: the same name). */
  const csv = readCsvFile('Name,ID,Class\n"Sample, Csv",CSV001,period 1 — english 10\n');
  assert.equal(importRoster(store, csv, matchHeaders(csv.headers), '').ok, true);
  await store.flush();
  const plan = planPlanbookImport(store.getDoc(), bookOf(SAMPLE), OFFERED);
  assert.equal(plan.ready, false);
  const r = plan.refusals.find((x) => x.code === 'class_name_taken');
  assert.equal(r.classId, OFFERED[0]);
  assert.match(r.message, /already has a class called “period 1 — english 10”, which was not made from this backup/);
  await assertUnchanged(store, backend, () => importPlanbook(store, bookOf(SAMPLE), OFFERED));
  /* The other two still can. */
  assert.equal(planPlanbookImport(store.getDoc(), bookOf(SAMPLE), OFFERED.slice(1)).ready, true);
});

await check('a class from this backup that is archived here is refused', async () => {
  const { store, backend } = await sampleYear();
  assert.equal(importPlanbook(store, bookOf(SAMPLE), [OFFERED[2]]).ok, true);
  store.update((d) => { d.classes.find((c) => c.id === OFFERED[2]).archived = true; });
  await store.flush();
  const plan = planPlanbookImport(store.getDoc(), bookOf(SAMPLE), [OFFERED[2]]);
  assert.equal(plan.refusals[0].code, 'class_archived');
  await assertUnchanged(store, backend, () => importPlanbook(store, bookOf(SAMPLE), [OFFERED[2]]));
});

/* ── WO-1.15 ───────────────────────────────────────────────────────────────── */

await check('a backup giving one class id to two classes is refused (class_id_twice), naming the classes; nothing saved', async () => {
  const raw = structuredClone(RAW);
  const one = raw.classes.find((c) => c.id === OFFERED[0]);
  const two = raw.classes.find((c) => c.id === OFFERED[1]);
  two.id = one.id;
  const read = readPlanbookText(JSON.stringify(raw), 'edited.json');
  assert.equal(read.ok, false);
  assert.equal(read.kind, 'class_id_twice');
  assert.ok(read.message.includes('2 classes share the class id “' + one.id + '” (“' + one.name + '”, “' + two.name + '”)'),
    read.message);
  assert.match(read.message, /Nothing has been imported\.$/);
  /* A book that reaches the planner another way is refused there too, and nothing is saved. */
  const book = readPlanbookBackup(raw);
  const { store, backend } = await sampleYear();
  const plan = planPlanbookImport(store.getDoc(), book, [one.id]);
  assert.equal(plan.ready, false);
  assert.deepEqual(plan.refusals.map((x) => x.code), ['class_id_twice']);
  await assertUnchanged(store, backend, () => importPlanbook(store, book, [one.id]));
  /* An archived class sharing an offered class's id counts too. */
  const arch = structuredClone(RAW);
  arch.classes.find((c) => c.id === ARCHIVED).id = OFFERED[2];
  assert.equal(readPlanbookText(JSON.stringify(arch), 'edited.json').kind, 'class_id_twice');
});

await check('Planbook joins keep today\'s behaviour: a Planbook id already in the year under ANOTHER name joins, and is renamed', async () => {
  const { store } = await sampleYear();
  const book = bookOf(SAMPLE);
  const shared = book.classes.find((c) => c.id === OFFERED[0]).roster[0];
  const s = book.students.get(shared);
  /* The student is in the year already (a class made from this backup before), under a name since changed
     in Planbook. */
  store.update((d) => {
    d.students.push({ id: shared, idFrom: 'planbook', first: s.first, last: s.last + '-Old' });
    d.classes.push({ id: 'c_elsewhere', name: 'Elsewhere', archived: false, roster: [shared] });
  });
  await store.flush();
  const plan = planPlanbookImport(store.getDoc(), book, [OFFERED[0]]);
  assert.equal(plan.ready, true, JSON.stringify(plan.refusals));
  const e = plan.classes[0].reconcile.entries.find((x) => x.id === shared);
  assert.equal(e.status, 'joins');
  assert.ok(e.rename, 'the different name is a rename');
  assert.equal(importPlanbook(store, book, [OFFERED[0]]).ok, true);
  await store.flush();
  assert.equal(store.getDoc().students.find((x) => x.id === shared).last, s.last);
});

await check('a backup with no class to offer is refused', () => {
  const raw = structuredClone(RAW);
  raw.classes.forEach((c) => { c.archived = true; });
  const read = readPlanbookText(JSON.stringify(raw), 'all-archived.json');
  assert.equal(read.ok, false);
  assert.equal(read.kind, 'empty');
});

results.forEach((l) => console.log(l));
console.log(failures ? `\n${failures} failed` : '\nall passed');
process.exitCode = failures ? 1 : 0;
