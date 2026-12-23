/* The file job (WO-5.2): app/core/logic/file-job.js fileSections(sections, ctx), with a stand-in adapter, a
   stand-in section PDF and a store that can only be read, in bare Node.

   The sections are the review's own: the 30-student fixture year and its scan plan
   (tools/make-review-scan.mjs, data/samples/portfolios-2024-2025-review-30-backup.json), judged by
   app/shell/file-review.js reviewOf() exactly as the File screen judges them, so the names the job files
   under can be held to the names the review's rows show.

     - ONLY CONFIRMED SECTIONS: an unresolved section and a ready one not confirmed are each answered
       refused, by page range (`unresolved` with the review's reason, `not_confirmed`), and NOTHING is made
       or uploaded for either: no section PDF, no adapter call.
     - THE FOLDER IS THE STUDENT'S NOW: a student whose folder was changed after the review is filed into
       the new one; one whose folder changes between two uploads of the same run gets the new one for the
       later upload; a folder removed after the review is no_folder, not attempted.
     - NAMED AS THE REVIEW SHOWED: every filed name is its row's file name, (2) from the record's filings
       included (the -filed- fixture), and the second of a kept duplicate numbered after the first.
     - ONE AT A TIME: never two uploads in flight; uploads in page order.
     - REFUSALS: upload_refused goes on to the next section; not_signed_in, network and a thrown adapter
       stop the run, every confirmed section after it not_attempted; a section PDF that cannot be made is
       pdf_failed and nothing is uploaded for it.
     - TAGGED (WO-5.3): every upload carries filed-tags.js's five, the run's id made once a run and the same on
       every file; the longest legal ids stay inside Drive's 124 bytes a tag.
     - NOTHING WRITTEN: the store has read() only, and the year document is frozen and unchanged.

   Every name and id is made up. Run:  node tools/tests/file-job.test.mjs */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { fileSections, FILE_REFUSALS } from '../../app/core/logic/file-job.js';
import { reviewOf, pageOf, rosterSnapshot, assignmentsOf } from '../../app/shell/file-review.js';
import { filedTags } from '../../app/core/logic/filed-tags.js';
import { newId } from '../../app/shell/ids.js';
import { keepBoth } from '../../app/core/logic/review.js';
import { reviewBackup, reviewScanPlan, SHORT, DUPLICATE } from '../make-review-scan.mjs';

const REPO = join(dirname(fileURLToPath(import.meta.url)), '..', '..');

let failures = 0;
const check = async (label, fn) => {
  try { await fn(); console.log(`  ok    ${label}`); }
  catch (e) { failures++; console.log(`  FAIL  ${label}  — ${e.message}`); }
};

const clone = (o) => JSON.parse(JSON.stringify(o));
function deepFreeze(o) {
  if (o && typeof o === 'object' && !Object.isFrozen(o)) { Object.freeze(o); for (const v of Object.values(o)) deepFreeze(v); }
  return o;
}

/* What readScan() answers for the plan's pages (as file-review.test.mjs reads them). */
function histogram(ink) { const h = new Array(256).fill(0); h[250] = 10000 - ink; h[20] = ink; return h; }
function pagesOf(plan) {
  return plan.map((p, i) => pageOf({ page: i + 1, text: p.kind === 'cover' ? p.text : null, path: p.kind === 'cover' ? 'crop' : 'none',
    histogram: histogram(p.kind === 'work' ? 10 : 200) }));
}

/* The review as the File screen has it, and its sections with every ready one confirmed but `skip`. */
function reviewed(doc, plan, split = null) {
  return reviewOf(pagesOf(plan), doc, split);
}
const confirmAll = (sections, skip = []) => sections.map((s) => ({ ...s, confirmed: s.status === 'ready' && !skip.includes(s.from) }));

/* A stand-in adapter: records every call and how many are in flight; `answer(call, n)` may refuse. */
function fakeAdapter(answer = () => null) {
  const calls = [];
  let inFlight = 0;
  let most = 0;
  return {
    calls,
    most: () => most,
    uploadPdf: async (args) => {
      inFlight++; most = Math.max(most, inFlight);
      calls.push(args);
      await new Promise((r) => setTimeout(r, 2));
      inFlight--;
      const forced = answer(args, calls.length);
      if (forced instanceof Error) throw forced;
      return forced || { ok: true, fileId: 'fakeFileId' + calls.length };
    },
  };
}

/* The ctx the shell hands in, over a document that can be changed between calls (`doc.current`). */
function ctxFor(holder, adapter, made = []) {
  return {
    roster: () => rosterSnapshot(holder.current),
    titleOf: (id) => { const a = assignmentsOf(holder.current).find((x) => x.id === id); return a ? a.title : null; },
    store: { read: () => (holder.current.portfolios ? clone(holder.current.portfolios) : null) },
    google: { uploadPdf: adapter.uploadPdf },
    newId,
    sectionPdf: async (from, to) => { made.push([from, to]); return new TextEncoder().encode('%PDF- pages ' + from + '-' + to); },
  };
}

const backup = reviewBackup();
const order = backup.portfolios.prints[0].copies.map((c) => c.studentId);
const plan = reviewScanPlan(backup);

await check('the fixture review: 28 ready sections, 2 held (pages before the first cover; an unreadable code)', () => {
  const r = reviewed(deepFreeze(reviewBackup()), plan);
  assert.equal(r.sections.filter((s) => s.status === 'ready').length, 28);
  assert.deepEqual(r.sections.filter((s) => s.status !== 'ready').map((s) => s.reason), ['leading_pages', 'unreadable_payload']);
});

await check('ONLY CONFIRMED: unresolved and unconfirmed sections are refused by page range, and nothing is made or uploaded for them', async () => {
  const doc = deepFreeze(reviewBackup());
  const before = JSON.stringify(doc);
  const r = reviewed(doc, plan);
  const ready = r.sections.filter((s) => s.status === 'ready');
  const notTicked = [ready[3].from, ready[10].from];
  const adapter = fakeAdapter();
  const made = [];
  const out = await fileSections(confirmAll(r.sections, notTicked), ctxFor({ current: doc }, adapter, made));

  assert.equal(out.sections.length, r.sections.length, 'one answer per section handed in');
  const held = r.sections.filter((s) => s.status !== 'ready');
  for (const s of held) {
    const a = out.sections.find((x) => x.from === s.from);
    assert.deepEqual([a.status, a.why, a.reason, a.pages], ['refused', 'unresolved', s.reason, [s.from, s.to]]);
  }
  for (const from of notTicked) {
    const a = out.sections.find((x) => x.from === from);
    assert.deepEqual([a.status, a.why], ['refused', 'not_confirmed']);
    assert.deepEqual(a.pages, [a.from, a.to]);
  }
  const untouched = new Set([...held.map((s) => s.from), ...notTicked]);
  assert.ok(made.every(([from]) => !untouched.has(from)), 'no PDF made for a refused section');
  const uploadedNames = new Set(adapter.calls.map((c) => c.name));
  for (const from of notTicked) assert.ok(!uploadedNames.has(r.rows.find((x) => x.key === from).file), 'nothing uploaded under an unconfirmed section\'s name');
  assert.equal(made.length, 26);
  assert.equal(adapter.calls.length, 26, 'only the 26 confirmed are uploaded');
  assert.deepEqual([out.filed, out.refused, out.stopped], [26, 4, '']);
  assert.equal(JSON.stringify(doc), before, 'nothing written');
});

await check('a section handed in unjudged, or ready with no code, or excluded, is refused too, never uploaded', async () => {
  const adapter = fakeAdapter();
  const doc = deepFreeze(reviewBackup());
  const out = await fileSections([
    { from: 1, to: 2, pages: 2, status: 'unresolved', reason: 'split_off', code: null, confirmed: true },
    { from: 3, to: 4, pages: 2, code: { studentId: order[1], assignmentId: 'a_review30' }, confirmed: true },
    { from: 5, to: 6, pages: 2, status: 'ready', code: { studentId: order[2], assignmentId: 'a_review30' }, excluded: true, confirmed: true },
  ], ctxFor({ current: doc }, adapter));
  assert.deepEqual(out.sections.map((a) => [a.pages, a.why]), [[[1, 2], 'unresolved'], [[3, 4], 'unresolved'], [[5, 6], 'unresolved']]);
  assert.equal(adapter.calls.length, 0);
});

await check('THE FOLDER NOW: a folder changed after the review is the one filed into; one removed is no_folder, not attempted', async () => {
  const original = deepFreeze(reviewBackup());
  const r = reviewed(original, plan);
  const changed = order[5];
  const removed = order[8];
  const holder = { current: clone(original) };
  holder.current.students.find((s) => s.id === changed).folderId = 'fakeFolderIdNEW5';
  delete holder.current.students.find((s) => s.id === removed).folderId;
  const adapter = fakeAdapter();
  const out = await fileSections(confirmAll(r.sections), ctxFor(holder, adapter));
  const mine = out.sections.find((a) => a.studentId === changed);
  assert.equal(mine.status, 'filed');
  assert.equal(mine.folderId, 'fakeFolderIdNEW5', 'the answer says where it went');
  assert.equal(adapter.calls.find((c) => c.name === mine.name).folderId, 'fakeFolderIdNEW5', 'uploaded into the new folder');
  assert.ok(!adapter.calls.some((c) => c.folderId === original.students.find((s) => s.id === changed).folderId), 'never the old one');
  const gone = out.sections.find((a) => a.studentId === removed);
  assert.deepEqual([gone.status, gone.why], ['refused', 'no_folder']);
  assert.ok(!adapter.calls.some((c) => c.name === gone.name), 'not attempted');
});

await check('THE FOLDER AT THAT MOMENT: changed between two uploads of one run, the later upload goes to the new folder', async () => {
  const holder = { current: clone(reviewBackup()) };
  const r = reviewed(holder.current, plan);
  const sections = confirmAll(r.sections);
  const first = sections.find((s) => s.status === 'ready');
  const later = sections.filter((s) => s.status === 'ready').at(-1);
  const laterId = later.code.studentId;
  const adapter = fakeAdapter((args, n) => {
    /* After the first upload lands, the teacher sets a new folder for the student filed last. */
    if (n === 1) holder.current.students.find((s) => s.id === laterId).folderId = 'fakeFolderIdMIDRUN';
    return null;
  });
  const out = await fileSections(sections, ctxFor(holder, adapter));
  assert.equal(out.sections.find((a) => a.from === first.from).status, 'filed');
  assert.equal(out.sections.find((a) => a.from === later.from).folderId, 'fakeFolderIdMIDRUN');
});

await check('NAMED AS THE REVIEW SHOWED: every filed name is its row\'s file name, (2) and (3) from the record included', async () => {
  const filedDoc = deepFreeze(JSON.parse(readFileSync(join(REPO, 'data', 'samples', 'portfolios-2024-2025-review-30-filed-backup.json'), 'utf8')));
  for (const doc of [deepFreeze(reviewBackup()), filedDoc]) {
    const r = reviewed(doc, plan);
    const adapter = fakeAdapter();
    const out = await fileSections(confirmAll(r.sections), ctxFor({ current: doc }, adapter));
    const filed = out.sections.filter((a) => a.status === 'filed');
    assert.equal(filed.length, r.rows.filter((x) => x.ready).length);
    for (const a of filed) assert.equal(a.name, r.rows.find((x) => x.key === a.from).file, 'pages ' + a.from);
    assert.deepEqual(adapter.calls.map((c) => c.name), filed.map((a) => a.name));
  }
  /* The filed year really numbers some: the test is not passing on names with no suffix. */
  const r = reviewed(filedDoc, plan);
  assert.ok(r.rows.some((x) => x.ready && / \(2\)\.pdf$/.test(x.file)) && r.rows.some((x) => x.ready && / \(3\)\.pdf$/.test(x.file)));
});

await check('NAMED AS THE REVIEW SHOWED: a kept duplicate\'s second copy is filed as (2), after the first', async () => {
  const doc = deepFreeze(reviewBackup());
  const dupPlan = reviewScanPlan(backup, { duplicate: true });
  const first = reviewed(doc, dupPlan);
  const i = first.split.findIndex((s) => s.code && s.code.studentId === order[DUPLICATE]);
  const r = reviewed(doc, dupPlan, keepBoth(first.split, i));
  const copies = r.rows.filter((x) => x.ready && x.group && r.sections[x.index].code.studentId === order[DUPLICATE]);
  assert.equal(copies.length, 2);
  const adapter = fakeAdapter();
  const out = await fileSections(confirmAll(r.sections), ctxFor({ current: doc }, adapter));
  const names = out.sections.filter((a) => a.studentId === order[DUPLICATE]).map((a) => a.name);
  assert.deepEqual(names, copies.sort((a, b) => a.from - b.from).map((x) => x.file));
  assert.ok(/ \(2\)\.pdf$/.test(names[1]) && !/\(\d\)/.test(names[0]));
});

await check('TAGGED: every upload carries the five tags, its own student, assignment and pages, and one run id for the run', async () => {
  const doc = deepFreeze(reviewBackup());
  const r = reviewed(doc, plan);
  const adapter = fakeAdapter();
  const asked = [];
  const ctx = { ...ctxFor({ current: doc }, adapter), newId: (prefix) => { asked.push(prefix); return newId(prefix); } };
  const out = await fileSections(confirmAll(r.sections), ctx);
  assert.deepEqual(asked, ['rn'], 'made once');
  assert.ok(/^rn_[0-9a-z]{10}$/.test(out.runId), out.runId);
  const filed = out.sections.filter((a) => a.status === 'filed');
  assert.deepEqual(adapter.calls.map((c) => c.appProperties), filed.map((a) => ({
    pf: '1', studentId: a.studentId, assignmentId: a.assignmentId, runId: out.runId, pages: a.from + '-' + a.to,
  })));
  assert.equal(adapter.calls.length, 28);
  const again = await fileSections(confirmAll(r.sections), ctx);
  assert.notEqual(again.runId, out.runId, 'another run is another id');
  const none = await fileSections(r.sections, ctx);
  assert.ok(none.filed === 0 && /^rn_/.test(none.runId), 'a run that files nothing has one too, for WO-5.4 to record');
});

await check('TAGGED: the longest ids a code may carry (qr-spec.md § 1) stay inside Drive\'s 124 bytes for a key and its value; all strings', () => {
  const tags = filedTags({ studentId: 'S'.repeat(24), assignmentId: 'A'.repeat(12), runId: newId('rn'), from: 1000, to: 1200 });
  assert.deepEqual(Object.keys(tags), ['pf', 'studentId', 'assignmentId', 'runId', 'pages']);
  for (const [k, v] of Object.entries(tags)) assert.ok(typeof v === 'string' && Buffer.byteLength(k + v) <= 124, k);
  assert.equal(filedTags({ from: 7, to: 7 }).pages, '7-7');
});

await check('ONE AT A TIME, in page order', async () => {
  const doc = deepFreeze(reviewBackup());
  const r = reviewed(doc, plan);
  const adapter = fakeAdapter();
  const progress = [];
  const out = await fileSections(confirmAll(r.sections), { ...ctxFor({ current: doc }, adapter), onProgress: (p) => progress.push(p) });
  assert.equal(adapter.most(), 1, 'never two uploads in flight');
  const froms = out.sections.filter((a) => a.status === 'filed').map((a) => a.from);
  assert.deepEqual(froms, [...froms].sort((a, b) => a - b));
  assert.deepEqual(progress.map((p) => p.n), Array.from({ length: 28 }, (_, k) => k + 1));
  assert.ok(progress.every((p) => p.of === 28));
});

await check('upload_refused names its section and the run goes on; not_signed_in, network and a throw stop it, the rest not_attempted', async () => {
  const doc = deepFreeze(reviewBackup());
  const r = reviewed(doc, plan);
  const refusing = fakeAdapter((args, n) => (n === 2 ? { ok: false, reason: 'upload_refused', status: 403 } : null));
  const a = await fileSections(confirmAll(r.sections), ctxFor({ current: doc }, refusing));
  const refused = a.sections.filter((x) => x.why === 'upload_refused');
  assert.equal(refused.length, 1);
  assert.equal(refused[0].status, 403);
  assert.ok(refused[0].studentId && refused[0].name, 'named');
  assert.deepEqual([a.filed, a.stopped, refusing.calls.length], [27, '', 28]);

  for (const stop of [{ ok: false, reason: 'not_signed_in' }, { ok: false, reason: 'network' }, new Error('a bug'), { ok: true }]) {
    const adapter = fakeAdapter((args, n) => (n === 3 ? stop : null));
    const out = await fileSections(confirmAll(r.sections), ctxFor({ current: doc }, adapter));
    const why = stop instanceof Error ? 'upload_error' : stop.ok ? 'network' : stop.reason;
    assert.equal(out.stopped, why);
    assert.equal(adapter.calls.length, 3, 'nothing uploaded after the stop');
    assert.equal(out.filed, 2);
    assert.equal(out.sections.filter((x) => x.why === why).length, 1);
    assert.equal(out.sections.filter((x) => x.why === 'not_attempted').length, 25);
  }
});

await check('a section PDF that cannot be made is pdf_failed, nothing uploaded for it, and the run goes on', async () => {
  const doc = deepFreeze(reviewBackup());
  const r = reviewed(doc, plan);
  const adapter = fakeAdapter();
  const ctx = ctxFor({ current: doc }, adapter);
  const bad = r.sections.find((s) => s.status === 'ready').from;
  ctx.sectionPdf = async (from) => { if (from === bad) throw new RangeError('no'); return new TextEncoder().encode('%PDF-'); };
  const out = await fileSections(confirmAll(r.sections), ctx);
  assert.equal(out.sections.find((a) => a.from === bad).why, 'pdf_failed');
  assert.equal(adapter.calls.length, 27);
});

await check('a student gone from the year, and an assignment gone, at upload time: refused by name, not uploaded', async () => {
  const holder = { current: clone(reviewBackup()) };
  const r = reviewed(holder.current, plan);
  const goneId = order[SHORT];
  holder.current.students = holder.current.students.filter((s) => s.id !== goneId);
  const adapter = fakeAdapter();
  const out = await fileSections(confirmAll(r.sections), ctxFor(holder, adapter));
  assert.equal(out.sections.find((a) => a.studentId === goneId).why, 'unknown_student');
  assert.equal(adapter.calls.length, 27, 'the other 27 filed, nothing for the student gone');
  holder.current = clone(reviewBackup());
  holder.current.assignments = [];
  const quiet = fakeAdapter();
  const none = await fileSections(confirmAll(r.sections), ctxFor(holder, quiet));
  assert.equal(none.filed, 0);
  assert.equal(none.sections.filter((a) => a.why === 'unknown_assignment').length, 28);
  assert.equal(quiet.calls.length, 0);
});

await check('every why is a named refusal; the store is only read; a caller\'s bug throws', async () => {
  assert.deepEqual([...FILE_REFUSALS].sort(), ['network', 'no_folder', 'not_attempted', 'not_confirmed', 'not_signed_in',
    'pdf_failed', 'unknown_assignment', 'unknown_student', 'unresolved', 'upload_error', 'upload_refused']);
  const doc = deepFreeze(reviewBackup());
  const r = reviewed(doc, plan);
  const ctx = ctxFor({ current: doc }, fakeAdapter());
  ctx.store = { read: ctx.store.read, update: () => { throw new Error('the file job wrote'); } };
  const out = await fileSections(confirmAll(r.sections), ctx);
  assert.equal(out.filed, 28);
  await assert.rejects(() => fileSections('no', ctx), TypeError);
  await assert.rejects(() => fileSections([], { ...ctx, google: {} }), TypeError);
  await assert.rejects(() => fileSections([{ from: 'x' }], ctx), TypeError);
  await assert.rejects(() => fileSections([], { ...ctx, newId: undefined }), TypeError);
  await assert.rejects(() => fileSections([], { ...ctx, newId: () => '' }), TypeError);
});

console.log(failures ? `\n${failures} failed` : '\nall passed');
process.exitCode = failures ? 1 : 0;
