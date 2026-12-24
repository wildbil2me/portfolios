/* The file job (WO-5.2, WO-5.4): app/core/logic/file-job.js fileSections(sections, ctx), and what it writes
   (core/logic/run-record.js), with a stand-in adapter, a stand-in section PDF and a stand-in store whose
   saves a test may fail or hold, in bare Node. The last checks run it on the real store
   (app/shell/store.js, over lib/fake-store.mjs), as file-send.js hands it in.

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
     - NUMBERED FROM THE RECORD AT EACH UPLOAD (WO-5.5): (2), (3), (4) over three runs; one of a pair that is
       not filed does not count, one that may have landed does; a file deleted in Drive still counts; the
       rows show what was filed.
     - ONE AT A TIME: never two uploads in flight; uploads in page order.
     - REFUSALS: upload_refused goes on to the next section; not_signed_in, network and a thrown adapter
       stop the run, every confirmed section after it not_attempted; a section PDF that cannot be made is
       pdf_failed and nothing is uploaded for it.
     - A PAUSE (WO-5.6): with onPause, a 401 waits and sends that section first on going on, and no answer goes on
       with the next; nothing is filed twice, the pages balance however it ends, and a pause never answered is on
       disk as a run cut short. A section filed again later is a run of its own.
     - THE SAME SCAN AGAIN (WO-5.8): what any run of the scan filed, or may have, is refused, by page, at the start and before
       each upload; a run cut short is gone on with as the same run, and by one window only; one section is filed a
       second time when it is asked for, alone.
     - TAGGED (WO-5.3): every upload carries filed-tags.js's five, the run's id made once a run and the same on
       every file; the longest legal ids stay inside Drive's 124 bytes a tag.
     - THE RECORD (WO-5.4): the order of the writes, each on disk before the next upload; every field of a
       filing; a run that files nothing; the totals on every way a run can end; a crash between upload and
       record leaves the entry in `open`; a failed save, a closed window, another year, a stolen lock and an
       older backup restored each stop the run before the next upload, and nothing goes in another year.
       Nothing outside the block is written.

   Every name and id is made up. Run:  node tools/tests/file-job.test.mjs */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { fileSections, FILE_REFUSALS, RECORD_STOPS } from '../../app/core/logic/file-job.js';
import { interruptedRuns } from '../../app/core/logic/run-record.js';
import { reviewOf, splitScan, pageOf, rosterSnapshot, assignmentsOf } from '../../app/shell/file-review.js';
import { filedTags } from '../../app/core/logic/filed-tags.js';
import { newId } from '../../app/shell/ids.js';
import { keepBoth } from '../../app/core/logic/review.js';
import { reviewBackup, reviewScanPlan, SHORT, DUPLICATE } from '../make-review-scan.mjs';
import { recordStore } from '../../app/shell/file-send.js';
import { settleAll, openWindow, windows } from './lib/fake-store.mjs';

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

/* A stand-in record store over `holder.current`: update() puts the change in memory at once, then "saves" it,
   `disk` being the block as storage holds it. `answer(n)` is the n-th save's: true (or nothing) lands, false
   fails, an Error is thrown by update() itself. The document is replaced, never changed, so a frozen one
   proves nothing outside the block is written. */
function fakeStore(holder, answer = () => true, log = []) {
  const at = {
    saves: 0,
    disk: null,
    read: () => (holder.current.portfolios ? clone(holder.current.portfolios) : null),
    update(fn) {
      const n = ++at.saves;
      const says = answer(n);
      if (says instanceof Error) throw says;
      const block = clone(holder.current.portfolios || {});
      fn(block);
      holder.current = { ...holder.current, portfolios: block };
      const copy = clone(block);
      return new Promise((r) => setTimeout(() => {
        if (says !== false) { at.disk = copy; log.push({ save: n, block: copy }); }
        r(says !== false);
      }, 1));
    },
  };
  return at;
}
const SCAN = { name: 'Block B scan.pdf', bytes: 48213775, sha256: 'a'.repeat(64) };
const AT = '2026-12-23T15:30:02-05:00';
/* Another scan: the same scan again is locked where it is filed (WO-5.8), so a resubmission is other bytes. */
let scansMade = 0;
const anotherScan = (pages) => ({ ...SCAN, sha256: String(++scansMade).padStart(64, '0'), pages });

/* The ctx the shell hands in, over a document that can be changed between calls (`doc.current`). */
function ctxFor(holder, adapter, made = [], pages = plan.length, store = fakeStore(holder)) {
  return {
    canRecord: () => true,
    now: () => AT,
    scan: { ...SCAN, pages },
    roster: () => rosterSnapshot(holder.current),
    titleOf: (id) => { const a = assignmentsOf(holder.current).find((x) => x.id === id); return a ? a.title : null; },
    store,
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
  ], ctxFor({ current: doc }, adapter, [], 6));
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
  const out = await fileSections(confirmAll(r.sections), ctxFor({ current: doc }, adapter, [], dupPlan.length));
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
  assert.deepEqual(asked, ['rn', ...new Array(28).fill('fl')], 'the run\'s made once, then one a filing');
  assert.ok(/^rn_[0-9a-z]{10}$/.test(out.runId), out.runId);
  const filed = out.sections.filter((a) => a.status === 'filed');
  assert.deepEqual(adapter.calls.map((c) => c.appProperties), filed.map((a) => ({
    pf: '1', studentId: a.studentId, assignmentId: a.assignmentId, runId: out.runId, pages: a.from + '-' + a.to,
  })));
  assert.equal(adapter.calls.length, 28);
  const again = await fileSections(confirmAll(r.sections), { ...ctx, scan: anotherScan(plan.length) });
  assert.notEqual(again.runId, out.runId, 'another run is another id');
  const none = await fileSections(r.sections, ctx);
  assert.ok(none.filed === 0 && /^rn_/.test(none.runId), 'a run that files nothing has one too');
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
  /* WO-5.4: Google's 403 was in `status`, over 'refused', so the screen counted the section as nothing at all. */
  assert.deepEqual([refused[0].status, refused[0].googleStatus], ['refused', 403]);
  assert.ok(a.sections.every((x) => x.status === 'filed' || x.status === 'refused'));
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

/* ── a pause, and filing again (WO-5.6) ── */

/* Every page of the scan in exactly one of the run's four lists, and its totals the sums of them. */
function balanced(block, run) {
  const lists = [block.filings.filter((f) => f.run === run.id), run.unresolved || [], run.refused || [], run.open || []];
  const pages = lists.map((l) => l.flatMap((e) => Array.from({ length: e.pages[1] - e.pages[0] + 1 }, (_, k) => e.pages[0] + k)));
  assert.deepEqual(pages.flat().sort((a, b) => a - b), Array.from({ length: run.pagesScanned }, (_, k) => k + 1), 'each page in one place');
  assert.deepEqual([run.pagesFiled, run.pagesUnresolved], [pages[0].length, pages.slice(1).flat().length]);
}
/* A run whose adapter answers `answer` and whose pauses are answered by `says`. */
async function pausing(answer, says, more = {}) {
  const holder = { current: reviewBackup() };
  const r = reviewed(holder.current, plan);
  const adapter = fakeAdapter(answer);
  const store = more.store || fakeStore(holder);
  const pauses = [];
  const ctx = { ...ctxFor(holder, adapter, [], plan.length, store), ...more.ctx,
    onPause: async (p) => { pauses.push({ ...p, block: clone(store.disk), sent: adapter.calls.length }); return says(p, pauses.length, holder); } };
  const out = await fileSections(confirmAll(r.sections), ctx);
  const block = holder.current.portfolios;
  return { out, block, run: block.runs.at(-1), adapter, pauses, holder, r, names: adapter.calls.map((c) => c.name) };
}

await check('WO-5.6: A 401 MID-RUN pauses; on going on, the section Google turned away is sent first, then the rest, in the same run, nothing twice', async () => {
  const p = await pausing((a, n) => (n === 3 ? { ok: false, reason: 'not_signed_in' } : null), () => true);
  assert.equal(p.pauses.length, 1);
  const [{ why, left, answers, block, sent }] = p.pauses;
  assert.deepEqual([why, left, answers.filter((a) => a.status === 'filed').length, sent], ['not_signed_in', 26, 2, 3], 'nothing is sent while it waits');
  const was = block.runs.at(-1);
  assert.deepEqual([was.status, was.open, was.refused, block.filings.length], ['filing', undefined, undefined, 2], 'on disk while paused: nothing in doubt');
  assert.deepEqual([p.out.filed, p.out.stopped, p.run.status, p.block.runs.length], [28, '', 'done', 1]);
  assert.equal(p.names[2], p.names[3], 'the one turned away, first');
  assert.equal(new Set(p.names).size, 28);
  assert.equal(p.adapter.calls.length, 29);
  assert.equal(new Set(p.block.filings.map((f) => f.pages.join())).size, 28);
  assert.equal(p.run.refused, undefined);
  balanced(p.block, p.run);
});

await check('WO-5.6: a 401 again straight after going on pauses again; the LAST section\'s 401 pauses too, since it is still to be sent', async () => {
  const p = await pausing((a, n) => (n === 3 || n === 4 ? { ok: false, reason: 'not_signed_in' } : null), () => true);
  assert.deepEqual([p.pauses.length, p.out.filed], [2, 28]);
  const last = await pausing((a, n) => (n === 28 ? { ok: false, reason: 'not_signed_in' } : null), () => true);
  assert.deepEqual([last.pauses[0].left, last.out.filed, last.run.status], [1, 28, 'done']);
});

await check('WO-5.6: NO ANSWER pauses; on going on, that section is not sent again but left open, and the rest file; as the last one it ends the run', async () => {
  const p = await pausing((a, n) => (n === 3 ? { ok: false, reason: 'network' } : null), () => true);
  assert.deepEqual([p.pauses[0].why, p.pauses[0].left], ['network', 25]);
  assert.equal(p.pauses[0].block.runs.at(-1).open.length, 1);
  assert.deepEqual([p.out.filed, p.out.stopped, p.adapter.calls.length, new Set(p.names).size], [27, '', 28, 28]);
  assert.deepEqual([p.run.status, p.run.open.length], ['filing', 1]);
  balanced(p.block, p.run);
  const last = await pausing((a, n) => (n === 28 ? { ok: false, reason: 'network' } : null), () => { throw new Error('asked'); });
  assert.deepEqual([last.pauses.length, last.out.stopped, last.out.filed], [0, 'network', 27]);
});

await check('WO-5.6: A PAUSE ENDED INSTEAD: the turned-away section is in `refused`, the rest not_attempted, and the pages balance', async () => {
  for (const why of ['not_signed_in', 'network']) {
    const p = await pausing((a, n) => (n === 3 ? { ok: false, reason: why } : null), () => false);
    assert.deepEqual([p.out.stopped, p.out.filed, p.adapter.calls.length], [why, 2, 3]);
    assert.equal(p.out.sections.filter((a) => a.why === 'not_attempted').length, 25);
    assert.deepEqual((p.run.refused || []).map((x) => x.why), why === 'network' ? [] : ['not_signed_in']);
    assert.equal(p.run.status, why === 'network' ? 'filing' : 'done');
    balanced(p.block, p.run);
  }
});

await check('WO-5.6: THE WORLD MOVES WHILE PAUSED: a new folder is the one used; a run that may no longer write sends nothing more', async () => {
  let who = '';
  const p = await pausing((a, n) => (n === 3 ? { ok: false, reason: 'not_signed_in' } : null), (pause, n, holder) => {
    const next = clone(holder.current);
    who = plan[pause.from - 1].text;
    const s = next.students.find((x) => who.includes(x.id));
    s.folderId = 'fakeFolderIdPAUSED';
    holder.current = next;
    return true;
  });
  assert.deepEqual([p.adapter.calls[3].folderId, p.out.filed], ['fakeFolderIdPAUSED', 28]);

  let open = true;
  const shut = await pausing((a, n) => (n === 3 ? { ok: false, reason: 'not_signed_in' } : null), () => { open = false; return true; }, { ctx: { canRecord: () => open } });
  assert.deepEqual([shut.out.stopped, shut.adapter.calls.length, shut.out.recorded], ['record_closed', 3, false]);
  assert.equal(shut.run.status, 'filing');
  assert.equal(interruptedRuns(shut.block).length, 1, 'and it is shown as cut short');
});

await check('WO-5.6: A REFUSAL GOES ON, and that section FILED AGAIN is a run of its own: its pages in `filings` of the second, and nothing the first filed is sent again', async () => {
  const holder = { current: reviewBackup() };
  const r = reviewed(holder.current, plan);
  const adapter = fakeAdapter((a, n) => (n === 2 ? { ok: false, reason: 'upload_refused', status: 403, detail: 'insufficientFilePermissions' } : null));
  const store = fakeStore(holder);
  const one = await fileSections(confirmAll(r.sections), ctxFor(holder, adapter, [], plan.length, store));
  const no = one.sections.find((a) => a.why === 'upload_refused');
  assert.deepEqual([one.filed, one.stopped, no.googleReason], [27, '', 'insufficientFilePermissions']);
  const first = clone(holder.current.portfolios.runs.at(-1));

  /* Every section confirmed again: the core itself refuses all but the refused one. */
  const two = await fileSections(confirmAll(r.sections), ctxFor(holder, adapter, [], plan.length, store));
  assert.deepEqual([two.filed, adapter.calls.length, adapter.calls.at(-1).name], [1, 29, no.name]);
  assert.equal(two.sections.filter((a) => a.why === 'already_filed').length, 27);
  const block = holder.current.portfolios;
  assert.equal(block.runs.length, 2);
  assert.deepEqual(block.runs[0], first, 'the ended run is not edited');
  for (const run of block.runs) balanced(block, run);

  const lost = await pausing((a, n) => (n === 1 ? { ok: false, reason: 'network' } : null), () => false);
  const more = fakeAdapter();
  const rest = await fileSections(confirmAll(lost.r.sections), ctxFor(lost.holder, more));
  assert.deepEqual([rest.filed, rest.sections.filter((a) => a.why === 'may_be_filed').length], [27, 1], 'one that may have landed is not sent again');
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

await check('every why is a named refusal; a caller\'s bug throws, before anything is written or sent', async () => {
  assert.deepEqual([...FILE_REFUSALS].sort(), ['already_filed', 'may_be_filed', 'network', 'no_folder', 'not_attempted', 'not_confirmed', 'not_signed_in',
    'pdf_failed', 'unknown_assignment', 'unknown_student', 'unresolved', 'upload_error', 'upload_refused']);
  const doc = deepFreeze(reviewBackup());
  const r = reviewed(doc, plan);
  const adapter = fakeAdapter();
  const ctx = ctxFor({ current: doc }, adapter);
  assert.deepEqual([...RECORD_STOPS], ['save_failed', 'record_closed', 'record_unreadable']);
  for (const missing of ['store', 'canRecord', 'now', 'scan']) await assert.rejects(() => fileSections([], { ...ctx, [missing]: undefined }), TypeError, missing);
  await assert.rejects(() => fileSections([], { ...ctx, store: { read: ctx.store.read } }), TypeError, 'a store that cannot be written');
  /* A page in no section: the sum that must balance on every run is checked before the first write. */
  await assert.rejects(() => fileSections(confirmAll(r.sections).slice(1), ctx), /pages do not add up/);
  await assert.rejects(() => fileSections('no', ctx), TypeError);
  await assert.rejects(() => fileSections([], { ...ctx, google: {} }), TypeError);
  await assert.rejects(() => fileSections([{ from: 'x' }], ctx), TypeError);
  await assert.rejects(() => fileSections([], { ...ctx, newId: undefined }), TypeError);
  await assert.rejects(() => fileSections([], { ...ctx, newId: () => '' }), TypeError);
  assert.deepEqual([ctx.store.saves, adapter.calls.length], [0, 0]);
});

/* ── the record (WO-5.4) ───────────────────────────────────────────────────────────────────── */

const pagesOfList = (list) => (list || []).reduce((n, e) => n + e.pages[1] - e.pages[0] + 1, 0);

/* The run on disk balances: its totals, and every page of its scan in exactly one of the four lists. */
function assertBalances(block, runId, scanned = plan.length) {
  const run = block.runs.find((x) => x.id === runId);
  const filings = block.filings.filter((f) => f.run === runId);
  assert.equal(run.pagesScanned, scanned);
  assert.equal(run.pagesFiled + run.pagesUnresolved, scanned, 'filed + unresolved = scanned');
  assert.equal(pagesOfList(filings), run.pagesFiled, 'the filings\' pages');
  assert.equal(pagesOfList(run.unresolved) + pagesOfList(run.refused) + pagesOfList(run.open), run.pagesUnresolved, 'the rest');
  const seen = new Set();
  for (const e of [...filings, ...(run.unresolved || []), ...(run.refused || []), ...(run.open || [])]) {
    for (let p = e.pages[0]; p <= e.pages[1]; p++) { assert.ok(!seen.has(p), 'page ' + p + ' twice'); seen.add(p); }
  }
  assert.equal(seen.size, scanned);
  return run;
}

/* A run over the fixture with the first `n` ready sections confirmed: { out, holder, store, adapter, log, r }. */
async function runOf({ n = 3, answer, save, ctx = {}, doc = reviewBackup() } = {}) {
  const holder = { current: deepFreeze(clone(doc)) };
  const r = reviewed(holder.current, plan);
  const ready = r.sections.filter((s) => s.status === 'ready').slice(0, n).map((s) => s.from);
  const sections = r.sections.map((s) => ({ ...s, confirmed: ready.includes(s.from) }));
  const log = [];
  const store = fakeStore(holder, save, log);
  const adapter = fakeAdapter((args, k) => { log.push({ upload: k, args }); return answer ? answer(args, k, holder) : null; });
  const base = ctxFor(holder, adapter, [], plan.length, store);
  const out = await fileSections(sections, { ...base, ...(typeof ctx === 'function' ? ctx(holder, adapter) : ctx) });
  return { out, holder, store, adapter, log, r };
}

await check('THE ORDER: the run on disk first; each upload\'s intent on disk before it starts; its filing on disk, and the intent gone in the same save, before the next; the end last', async () => {
  const { out, log, holder } = await runOf({ n: 3 });
  assert.deepEqual(log.map((e) => (e.save ? 'save' : 'upload')), ['save', 'save', 'upload', 'save', 'save', 'upload', 'save', 'save', 'upload', 'save', 'save']);
  const run = (e) => e.block.runs.find((x) => x.id === out.runId);
  const mine = (e) => e.block.filings.filter((f) => f.run === out.runId);
  assert.deepEqual(run(log[0]), { id: out.runId, at: AT, status: 'filing', scan: SCAN, pagesScanned: plan.length });
  assert.equal(log[0].block.v, 1);
  for (let k = 0; k < 3; k++) {
    const [intent, upload, landed] = log.slice(1 + 3 * k, 4 + 3 * k);
    const a = out.sections.filter((x) => x.status === 'filed')[k];
    assert.deepEqual(run(intent).open, [{ studentId: a.studentId, assignmentId: a.assignmentId, pages: a.pages, name: a.name, folderId: a.folderId, at: AT }]);
    assert.equal(mine(intent).length, k, 'and not filed yet');
    assert.equal(upload.args.name, a.name);
    assert.equal('open' in run(landed), false, 'the intent is gone');
    assert.equal(mine(landed).length, k + 1, 'in the save that holds the filing');
    assert.equal(run(landed).status, 'filing');
  }
  assert.equal(run(log.at(-1)).status, 'done');
  assert.deepEqual([out.recorded, out.stopped], [true, '']);
  assert.deepEqual(holder.current.portfolios.prints, reviewBackup().portfolios.prints, 'the prints are untouched');
});

await check('EACH FILING HOLDS EVERY FIELD data-model.md § Filings names, and nothing else', async () => {
  const { out, store } = await runOf({ n: 28 });
  assert.equal(store.disk.filings.length, 28);
  const filed = out.sections.filter((a) => a.status === 'filed');
  store.disk.filings.forEach((f, k) => {
    const a = filed[k];
    assert.ok(/^fl_[0-9a-z]{10}$/.test(f.id));
    assert.deepEqual(f, { id: f.id, run: out.runId, studentId: a.studentId, assignmentId: a.assignmentId, folderId: a.folderId,
      fileId: 'fakeFileId' + (k + 1), name: a.name, pages: [a.from, a.to] });
    assert.equal(a.recorded, true);
  });
  assert.equal(new Set(store.disk.filings.map((f) => f.id)).size, 28);
  const run = assertBalances(store.disk, out.runId);
  assert.deepEqual([run.status, run.pagesFiled, run.pagesUnresolved], ['done', 57, 3]);
  assert.deepEqual(run.unresolved, [{ pages: [1, 1], reason: 'leading_pages' }, { ...run.unresolved[1], reason: 'unreadable_payload' }]);
  assert.deepEqual(out.totals, { scanned: 60, filed: 57, unfiled: 3 });
});

await check('A RUN THAT FILES NOTHING is recorded, done, with every range and its reason', async () => {
  const { out, store, adapter } = await runOf({ n: 0 });
  assert.equal(adapter.calls.length, 0);
  const run = assertBalances(store.disk, out.runId);
  assert.deepEqual([run.status, run.pagesFiled, run.pagesUnresolved, store.disk.filings.length], ['done', 0, 60, 0]);
  assert.equal(run.unresolved.length, 30);
  assert.deepEqual(run.unresolved.map((u) => u.reason).sort().filter((x, i, l) => l.indexOf(x) === i), ['leading_pages', 'not_confirmed', 'unreadable_payload']);
  const one = run.unresolved.find((u) => u.reason === 'not_confirmed');
  assert.ok(one.studentId && one.assignmentId === 'a_review30', 'whose, when the code says');
  assert.ok(!('refused' in run) && !('open' in run), 'absent while they hold nothing');
});

await check('THE TOTALS BALANCE however a run ends: refused by Google, by the app, a 401, a lost connection, a 503, a bug, a PDF that cannot be made', async () => {
  const kinds = [
    ['a 403: refused, its intent removed, and the run goes on', { answer: (a, k) => (k === 2 ? { ok: false, reason: 'upload_refused', status: 403 } : null) }, 'done', { refused: ['upload_refused'], filed: 2 }],
    ['a 401: no file made, so refused; the run ends there', { answer: (a, k) => (k === 2 ? { ok: false, reason: 'not_signed_in' } : null) }, 'done', { refused: ['not_signed_in'], filed: 1, reasons: ['not_attempted'] }],
    ['no answer: left in open, the run left filing', { answer: (a, k) => (k === 2 ? { ok: false, reason: 'network' } : null) }, 'filing', { open: 1, filed: 1, reasons: ['not_attempted'] }],
    ['a yes with no file id: as no answer', { answer: (a, k) => (k === 2 ? { ok: true } : null) }, 'filing', { open: 1, filed: 1, reasons: ['not_attempted'] }],
    ['the adapter throwing: left in open', { answer: (a, k) => (k === 2 ? new Error('a bug') : null) }, 'filing', { open: 1, filed: 1, reasons: ['not_attempted'] }],
    ['a 503: Google may have kept it, so left in open, and the run goes on', { answer: (a, k) => (k === 2 ? { ok: false, reason: 'upload_refused', status: 503 } : null) }, 'filing', { open: 1, filed: 2 }],
    ['no folder now', { ctx: (h) => ({ roster: () => { const s = rosterSnapshot(h.current); s.students.find((x) => x.id === order[1]).folderId = null; return s; } }) }, 'done', { filed: 2, reasons: ['no_folder'] }],
    ['no PDF', { ctx: () => ({ sectionPdf: async (from) => { if (from === 2) throw new Error('no'); return new Uint8Array([1]); } }) }, 'done', { filed: 2, reasons: ['pdf_failed'] }],
  ];
  for (const [label, how, status, want] of kinds) {
    const { out, store } = await runOf({ n: 3, ...how });
    const run = assertBalances(store.disk, out.runId);
    assert.equal(run.status, status, label);
    assert.deepEqual((run.refused || []).map((x) => x.why), want.refused || [], label);
    assert.equal((run.open || []).length, want.open || 0, label);
    assert.equal(out.filed, want.filed, label);
    for (const reason of want.reasons || []) assert.ok(run.unresolved.some((u) => u.reason === reason), label + ': ' + reason);
    assert.equal(out.totals.filed + out.totals.unfiled, out.totals.scanned, label);
    assert.equal(out.sections.filter((a) => a.unsure).length, want.open || 0, label);
    if (want.refused && want.refused[0] === 'upload_refused') {
      assert.deepEqual(Object.keys(run.refused[0]), ['studentId', 'assignmentId', 'pages', 'why', 'status']);
      assert.equal(run.refused[0].status, 403);
    }
  }
});

await check('A CRASH BETWEEN UPLOAD AND RECORD leaves the entry in `open`, the filings before it intact, and reads back as an interrupted run', async () => {
  /* The page dies as the second upload is answered: its filing's save never happens. The run hangs there. */
  let died;
  const dead = new Promise((r) => { died = r; });
  const holder = { current: deepFreeze(reviewBackup()) };
  const r = reviewed(holder.current, plan);
  const store = fakeStore(holder);
  const real = store.update;
  /* Saves 1 to 4: the run, the first intent and filing, the second intent. */
  store.update = (fn) => (store.saves === 4 ? (died(), new Promise(() => {})) : real(fn));
  const adapter = fakeAdapter();
  fileSections(confirmAll(r.sections), ctxFor(holder, adapter, [], plan.length, store));
  await dead;
  assert.equal(adapter.calls.length, 2, 'the second had been uploaded');
  const run = store.disk.runs[0];
  assert.equal(run.status, 'filing');
  assert.equal(store.disk.filings.length, 1);
  assert.deepEqual(run.open.map((e) => e.name), [adapter.calls[1].name]);
  const [cut] = interruptedRuns(store.disk);
  assert.equal(cut.run.id, run.id);
  assert.deepEqual(cut.filings, store.disk.filings, 'its filings intact');
  assert.deepEqual([cut.filed + cut.unfiled, cut.scanned, cut.filed], [60, 60, 2], 'the totals from its filings');
  assert.deepEqual(interruptedRuns((await runOf({ n: 1 })).store.disk), [], 'a run that ended is not one');
  /* WO-5.6: two runs of one scan cut short. Each says what the OTHER left in doubt, until a run files it. */
  const later = { ...structuredClone(run), id: 'later' };
  delete later.open;
  const both = { ...store.disk, runs: [...store.disk.runs, later] };
  assert.deepEqual(interruptedRuns(both).map((c) => c.doubtful), [[], run.open], 'the later run names the upload the first left unknown');
  both.filings = [...both.filings, { ...both.filings[0], run: 'later', pages: run.open[0].pages }];
  assert.deepEqual(interruptedRuns(both)[1].doubtful, [], 'and not once it is filed');
  assert.deepEqual([interruptedRuns(null), interruptedRuns({}), interruptedRuns({ runs: 'x' })], [[], [], []]);
});

await check('A SAVE THAT FAILS STOPS THE RUN BEFORE THE NEXT UPLOAD, whichever save it is; a store that recovers holds the whole run', async () => {
  /* save 1 the run, 2 the first intent, 3 the first filing, 4 the second intent … */
  for (const [failing, uploads, filed] of [[1, 0, 0], [2, 0, 0], [3, 1, 1], [4, 1, 1], [5, 2, 2]]) {
    const back = await runOf({ n: 3, save: (n) => n !== failing });
    assert.equal(back.out.stopped, 'save_failed', 'save ' + failing);
    assert.equal(back.adapter.calls.length, uploads, 'save ' + failing + ': nothing uploaded after it');
    assert.equal(back.out.filed, filed);
    assert.equal(back.out.recorded, true, 'the end landed');
    const run = assertBalances(back.store.disk, back.out.runId);
    assert.equal(run.status, 'done', 'nothing unknown: an intent whose upload never started is not left open');
    assert.ok(back.out.sections.every((a) => a.status !== 'filed' || a.recorded));

    const dead = await runOf({ n: 3, save: (n) => n < failing });
    assert.equal(dead.adapter.calls.length, uploads);
    assert.deepEqual([dead.out.stopped, dead.out.recorded], ['save_failed', false]);
    if (failing === 3) {
      assert.equal(dead.out.sections.find((a) => a.status === 'filed').recorded, false, 'said to be in the folder and not recorded');
      assert.equal(dead.store.disk.runs[0].open.length, 1, 'and on disk its intent is still there');
    }
  }
  /* The refusal's save failing stops it too. */
  const refused = await runOf({ n: 3, save: (n) => n !== 3, answer: (a, k) => (k === 1 ? { ok: false, reason: 'upload_refused', status: 404 } : null) });
  assert.deepEqual([refused.out.stopped, refused.adapter.calls.length], ['save_failed', 1]);
});

await check('A RECORD CLOSED TO THE RUN (read-only, a year being switched, canRecord() false) stops it before the next upload, and no save is tried', async () => {
  const thrown = await runOf({ n: 3, save: (n) => (n >= 4 ? Object.assign(new Error('read-only'), { name: 'ReadOnlyError' }) : true) });
  assert.deepEqual([thrown.out.stopped, thrown.out.recorded, thrown.adapter.calls.length], ['record_closed', false, 1]);
  /* Closed while the intent was being saved, though that save landed: the upload does not start. */
  let open = true;
  const between = await runOf({ n: 3, save: (n) => { if (n === 4) open = false; return true; }, ctx: () => ({ canRecord: () => open }) });
  assert.deepEqual([between.out.stopped, between.adapter.calls.length, between.store.saves], ['record_closed', 1, 4]);
  assert.equal(between.store.disk.runs[0].open.length, 1, 'its intent is on disk, for WO-5.7 to find no file for');
  const never = await runOf({ n: 3, ctx: () => ({ canRecord: () => false }) });
  assert.deepEqual([never.out.stopped, never.adapter.calls.length, never.store.saves], ['record_closed', 0, 0]);
});

await check('ANOTHER YEAR, or an older backup restored, under the run: it stops, and nothing is written there', async () => {
  for (const block of [undefined, { v: 1, prints: [], filings: [], runs: [] }]) {
    const other = deepFreeze({ ...reviewBackup(), docId: 'another-year', ...(block ? { portfolios: block } : { portfolios: undefined }) });
    const { out, holder, adapter } = await runOf({ n: 3, answer: (a, k, h) => { if (k === 2) h.current = other; return null; } });
    assert.equal(adapter.calls.length, 2);
    assert.equal(holder.current, other, 'the very same document: no update reached it');
    assert.deepEqual([out.stopped, out.recorded, out.filed], ['record_closed', false, 2]);
    assert.deepEqual(out.sections.filter((a) => a.status === 'filed').map((a) => a.recorded), [true, false]);
  }
});

await check('A RECORD THAT CANNOT BE READ (runs or filings not a list) is never written over, and nothing is filed', async () => {
  for (const key of ['runs', 'filings']) {
    const doc = reviewBackup();
    doc.portfolios[key] = { not: 'a list' };
    const holder = { current: deepFreeze(doc) };
    const adapter = fakeAdapter();
    const store = fakeStore(holder);
    const sections = confirmAll(reviewed(deepFreeze(reviewBackup()), plan).sections);
    const out = await fileSections(sections, ctxFor(holder, adapter, [], plan.length, store));
    assert.deepEqual([out.stopped, out.filed, adapter.calls.length, store.saves], ['record_unreadable', 0, 0, 0]);
  }
});

await check('THE NAME DOES NOT MOVE as filings land: a kept duplicate stays (2), and its row, drawn again during and after the run, still says what was filed; a later run counts on', async () => {
  const dupPlan = reviewScanPlan(backup, { duplicate: true });
  const holder = { current: deepFreeze(reviewBackup()) };
  const first = reviewed(holder.current, dupPlan);
  const split = keepBoth(first.split, first.split.findIndex((s) => s.code && s.code.studentId === order[DUPLICATE]));
  const shown = reviewed(holder.current, dupPlan, split).rows;
  const nameAt = (rows) => new Map(rows.map((x) => [x.key, x.file]));
  const mine = new Set();
  let going = '';
  const during = [];
  const adapter = fakeAdapter(() => { during.push(nameAt(reviewOf(pagesOf(dupPlan), holder.current, split, mine, going).rows)); return null; });
  const ctx = ctxFor(holder, adapter, [], dupPlan.length);
  const out = await fileSections(confirmAll(reviewed(holder.current, dupPlan, split).sections), { ...ctx, newId: (p) => { const id = newId(p); if (p === 'rn') { mine.add(id); going = id; } return id; } });
  const theirs = out.sections.filter((a) => a.studentId === order[DUPLICATE]);
  assert.deepEqual(theirs.map((a) => (/ \((\d)\)\.pdf$/.exec(a.name) || [])[1]), [undefined, '2'], 'none, then (2), never (3)');
  for (const a of out.sections.filter((x) => x.status === 'filed')) assert.equal(a.name, nameAt(shown).get(a.from));
  for (const names of [...during, nameAt(reviewOf(pagesOf(dupPlan), holder.current, split, mine).rows)]) assert.deepEqual(names, nameAt(shown));
  const again = reviewOf(pagesOf(dupPlan), holder.current, split).rows.filter((x) => theirs.some((a) => a.from === x.key)).sort((a, b) => a.from - b.from);
  assert.deepEqual(again.map((x) => (/ \((\d)\)\.pdf$/.exec(x.file) || [])[1]), ['3', '4'], 'the same scan chosen again is another run');
});

await check('A FOLDER CHANGED WHILE ITS INTENT WAS SAVED: the entry on disk and the upload both have the new one', async () => {
  const { log, adapter } = await runOf({ n: 1, ctx: (h) => {
    let reads = 0;
    return { roster: () => { const s = rosterSnapshot(h.current); if (++reads > 1) s.students.find((x) => x.id === order[1]).folderId = 'fakeFolderIdLATE'; return s; } };
  } });
  assert.equal(adapter.calls[0].folderId, 'fakeFolderIdLATE');
  const before = log.slice(0, log.findIndex((e) => e.upload)).at(-1);
  assert.deepEqual(before.block.runs[0].open.map((e) => e.folderId), ['fakeFolderIdLATE'], 'one entry, corrected before the upload');
});

/* ── (2) and (3), from the record as it stands at each upload (WO-5.5) ─────────────────────── */

/* The duplicate scan, Dina's two sections kept as hers, everyone else left out: her two are what is filed.
   `not` is the first pages not confirmed. → { out, adapter, holder, names, rows }, `rows` before the run. */
const dupPlan = reviewScanPlan(backup, { duplicate: true });
const TWICE = order[DUPLICATE];
const endOf = (name) => (/ \((\d+)\)\.pdf$/.exec(name) || [, ''])[1];
function dupReview(doc, mine = null, going = '') {
  const first = splitScan(pagesOf(dupPlan));
  const split = keepBoth(first, first.findIndex((s) => s.code && s.code.studentId === TWICE));
  return reviewOf(pagesOf(dupPlan), doc, split, mine, going);
}
const theirRows = (r) => r.rows.filter((x) => x.group && r.sections[x.index].code.studentId === TWICE).sort((a, b) => a.from - b.from);
async function pairRun(holder, { answer, only, ctx = {}, scan = anotherScan(dupPlan.length) } = {}) {
  const r = dupReview(holder.current);
  const rows = theirRows(r);
  const sections = r.sections.map((s) => ({ ...s, confirmed: rows.some((x, k) => x.key === s.from && (!only || only.includes(k))) }));
  const adapter = fakeAdapter(answer);
  const out = await fileSections(sections, { ...ctxFor(holder, adapter, [], dupPlan.length), scan, ...ctx });
  return { out, adapter, rows, names: adapter.calls.map((c) => endOf(c.name)) };
}
const refuse403 = (a, k) => (k === 1 ? { ok: false, reason: 'upload_refused', status: 403 } : null);

await check('WO-5.5: AN EARLIER SECTION OF THE PAIR THAT DOES NOT FILE does not count: refused, not confirmed, no PDF; the other is the first filing, and the first, filed later, is (2)', async () => {
  const kinds = [
    ['refused by Google', { answer: refuse403 }, ['', '']],
    ['not confirmed', { only: [1] }, ['']],
    ['no PDF', { ctx: { sectionPdf: async (from) => { if (from === theirRows(dupReview(reviewBackup()))[0].from) throw new Error('no'); return new Uint8Array([1]); } } }, ['']],
  ];
  for (const [label, how, sent] of kinds) {
    const holder = { current: deepFreeze(reviewBackup()) };
    const one = await pairRun(holder, how);
    assert.equal(one.out.filed, 1, label);
    assert.deepEqual(one.names, sent, label + ': nothing of hers was filed, so no (2)');
    const two = await pairRun(holder, { only: [0] });
    assert.deepEqual(two.names, ['2'], label + ': her second filing');
    assert.equal(new Set(holder.current.portfolios.filings.map((f) => f.name)).size, 2, label + ': two names');
  }
});

await check('WO-5.5: THREE RUNS OF ONE STUDENT\'S PAIR: none and (2), (3) and (4), (5) and (6), each a name of its own', async () => {
  const holder = { current: deepFreeze(reviewBackup()) };
  const sent = [];
  for (let k = 0; k < 3; k++) {
    const one = await pairRun(holder);
    /* What the rows showed is what was sent, when every section files. */
    assert.deepEqual(one.adapter.calls.map((c) => c.name), one.rows.map((x) => x.file));
    sent.push(one.names);
    /* The first run's two filings are in the record the next run counts from. */
    if (k === 0) assert.equal(holder.current.portfolios.filings.length, 2);
  }
  assert.deepEqual(sent, [['', '2'], ['3', '4'], ['5', '6']]);
});

await check('WO-5.5: ONE AT A TIME, a second submission is (2) and a third (3), each its row\'s name', async () => {
  const holder = { current: deepFreeze(reviewBackup()) };
  for (const want of ['', '2', '3']) {
    const { adapter, r } = await (async () => {
      const at = reviewed(holder.current, plan);
      const ada = fakeAdapter();
      const first = at.sections.find((s) => s.status === 'ready').from;
      await fileSections(at.sections.map((s) => ({ ...s, confirmed: s.from === first })), { ...ctxFor(holder, ada), scan: anotherScan(plan.length) });
      return { adapter: ada, r: at.rows.find((x) => x.key === first) };
    })();
    assert.deepEqual([adapter.calls.length, endOf(adapter.calls[0].name), adapter.calls[0].name], [1, want, r.file]);
  }
});

await check('WO-5.5: AN UPLOAD THAT MAY HAVE LANDED COUNTS: after a 503 the other is (2), and a later run, whose rows say why, is (3)', async () => {
  const holder = { current: deepFreeze(reviewBackup()) };
  const one = await pairRun(holder, { answer: (a, k) => (k === 1 ? { ok: false, reason: 'upload_refused', status: 503 } : null) });
  assert.deepEqual([one.out.filed, one.names], [1, ['', '2']], 'never two files that may both have the plain name');
  assert.equal(holder.current.portfolios.runs[0].open.length, 1);
  const next = await pairRun(holder, { only: [0] });
  assert.deepEqual(next.names, ['3']);
  assert.equal(next.rows[0].fileWhy, 'Already filed once, and an earlier upload of theirs may be in the folder: this will be (3)');
  assert.equal(next.adapter.calls[0].name, next.rows[0].file);
  /* A lost connection stops the run; the next run is (2), and says why. */
  const lost = { current: deepFreeze(reviewBackup()) };
  await pairRun(lost, { only: [0], answer: () => ({ ok: false, reason: 'network' }) });
  const after = await pairRun(lost, { only: [0] });
  assert.deepEqual([after.names, after.rows[0].fileWhy], [['2'], 'An earlier upload of theirs may be in the folder: this will be (2)']);
});

await check('WO-5.5: THE ROWS SAY WHAT WAS FILED: the first refused, the second\'s row loses its (2) and the first\'s gains it; the page\'s own upload is not counted before itself', async () => {
  const holder = { current: deepFreeze(reviewBackup()) };
  const mine = new Set();
  let going = '';
  const during = [];
  const ends = (g) => theirRows(dupReview(holder.current, mine, g)).map((x) => endOf(x.file));
  const one = await pairRun(holder, {
    answer: (a, k) => { during.push(ends(going)); return refuse403(a, k); },
    ctx: { newId: (p) => { const id = newId(p); if (p === 'rn') { mine.add(id); going = id; } return id; } },
  });
  assert.deepEqual(one.rows.map((x) => [endOf(x.file), x.fileWhy]), [['', ''],
    ['2', 'Another section of theirs for this assignment comes earlier in this scan: this will be (2) if that one is filed too']]);
  assert.deepEqual(during[0], ['', '2'], 'while the first is sent');
  assert.equal(during[1][1], '', 'while the second is sent, the name it is sent under');
  const after = theirRows(dupReview(holder.current, mine));
  assert.deepEqual(after.map((x) => [endOf(x.file), x.fileWhy]), [['2', 'Already filed once: this will be (2)'], ['', 'Filed under this name']]);
  assert.equal(after[1].file, one.out.sections.find((a) => a.status === 'filed').name);
});

/* ── on the real store ── */

/* The real store in an editing window over the fixture year, its core handed on as file-send.js does it. */
async function realWindow(env, name) {
  const w = openWindow(name, env);
  await w.store.boot();
  return w;
}
async function realRun(answer) {
  const env = windows();
  const year = reviewBackup();
  env.prefs.year = year.year;
  env.backend.records.set(year.year, clone(year));
  const a = await realWindow(env, 'A');
  const adapter = fakeAdapter(answer(env, a));
  const record = recordStore(a.store);
  const holder = { get current() { return a.store.getDoc(); } };
  const sections = confirmAll(reviewed(a.store.getDoc(), plan).sections);
  const run = fileSections(sections, { ...ctxFor(holder, adapter, [], plan.length, record.store), canRecord: record.canRecord });
  return { env, a, year, adapter, run, stored: () => env.backend.records.get(year.year) };
}
const never = (ms) => new Promise((_, no) => { setTimeout(() => no(new Error('the run hangs')), ms).unref(); });

await check('ON THE REAL STORE: no save waits for the debounce (the clock never moves), and the run is in storage', async () => {
  const { a, year, adapter, run, stored } = await realRun(() => () => null);
  const out = await Promise.race([run, never(5000)]);
  assert.deepEqual([out.filed, out.recorded, adapter.calls.length], [28, true, 28]);
  assertBalances(stored().portfolios, out.runId);
  assert.equal(stored().rev, year.rev + 58, 'one save for the run, two a section, one for the end');
  assert.equal(a.store.hasUnsaved(), false);
});

await check('A LOCK STOLEN MID-RUN, with a save in the air: the run stops at once, before the next upload, and does not hang', async () => {
  for (const inAir of ['the filing of upload 2', 'the intent of upload 3']) {
    let steal;
    const stealing = new Promise((r) => { steal = r; });
    const { env, a, adapter, run, stored } = await realRun((e) => (args, k) => {
      if (k === 2 && inAir.startsWith('the filing')) e.backend.holdPuts = 1;
      if (k === 2) setTimeout(steal, 5);
      return null;
    });
    if (inAir.startsWith('the intent')) {
      /* Hold the third upload's intent: the run's own save has gone already, then two for each of two uploads. */
      const put = env.backend.put;
      let n = 0;
      env.backend.put = (doc, expect) => { if (++n === 5) env.backend.holdPuts = 1; return put(doc, expect); };
    }
    await stealing;
    await settleAll();
    assert.equal(env.backend.heldPuts.length, 1, inAir + ' is in the air');
    const b = await realWindow(env, 'B');
    a.channel.deaf = true;
    await b.store.editAnyway();
    const out = await Promise.race([run, never(3000)]);
    assert.equal(env.backend.heldPuts.length, 1, 'it did not wait for that write to end');
    assert.deepEqual([out.stopped, out.recorded, adapter.calls.length], ['record_closed', false, 2], inAir);
    assert.equal(out.sections.filter((x) => x.why === 'not_attempted').length, 26);
    assert.equal(stored().portfolios.runs[0].status, 'filing', 'left as an interrupted run');
    const known = stored().portfolios;
    assert.equal(known.filings.length + (known.runs[0].open || []).length, 2, 'both uploads are on disk, filed or open');
    env.backend.releasePut();
  }
});

await check('HANDED OVER MID-RUN (Edit here instead in the other window), and ANOTHER YEAR OPENED mid-run: stopped before the next upload; the other year is untouched', async () => {
  const handed = await realRun((env) => (args, k) => { if (k === 2) env.ask(); return null; });
  const b = await realWindow(handed.env, 'B');
  handed.env.ask = () => { b.store.askToEdit(); };
  const out = await Promise.race([handed.run, never(3000)]);
  assert.equal(out.stopped, 'record_closed');
  assert.ok(handed.adapter.calls.length < 5, 'not on to the end');
  const known = handed.stored().portfolios;
  assert.equal(known.filings.length + (known.runs[0].open || []).length >= handed.adapter.calls.length, true, 'every upload made is on disk, filed or open');

  let switched;
  const moved = await realRun((env, a) => (args, k) => {
    if (k === 2) switched = a.store.createYear('2027-2028');
    return null;
  });
  const end = await Promise.race([moved.run, never(3000)]);
  await switched;
  assert.equal(end.stopped, 'record_closed');
  assert.ok(moved.adapter.calls.length <= 3);
  assert.equal(moved.a.store.getDoc().year, '2027-2028');
  assert.equal('portfolios' in moved.a.store.getDoc(), false, 'the year opened has no block: nothing was written into it');
  assert.equal(moved.env.backend.records.get('2027-2028').rev, 1);
  assert.equal(moved.stored().portfolios.runs[0].status, 'filing');
});

/* ── a run cut short gone on with, and a section filed twice (WO-5.8) ── */

/* A run whose page dies as upload `at` is answered, on a record that is then what the disk had. */
async function cutAt(at, doc = reviewBackup()) {
  let died;
  const dead = new Promise((r) => { died = r; });
  const holder = { current: deepFreeze(clone(doc)) };
  const store = fakeStore(holder);
  const adapter = fakeAdapter();
  const real = adapter.uploadPdf;
  adapter.uploadPdf = (a) => (adapter.calls.length === at - 1 ? (died(), new Promise(() => {})) : real(a));
  fileSections(confirmAll(reviewed(holder.current, plan).sections), ctxFor(holder, adapter, [], plan.length, store));
  await dead;
  return { holder: { current: deepFreeze({ ...holder.current, portfolios: clone(store.disk) }) }, sent: adapter.calls.map((c) => c.name) };
}
/* The same scan read again and every ready section confirmed, whatever the record says: the core must hold by itself. */
async function onceMore(holder, more = {}, adapter = fakeAdapter()) {
  const out = await fileSections(confirmAll(reviewed(holder.current, plan).sections, more.skip), { ...ctxFor(holder, adapter), now: () => '2026-12-24T08:00:00-05:00', ...more.ctx });
  return { out, adapter, block: holder.current.portfolios };
}

await check('WO-5.8: CUT SHORT AFTER 10, GONE ON WITH: one run, its 10 filings kept, the one in doubt not sent, the other 17 filed once each, dated when they were filed', async () => {
  const { holder, sent } = await cutAt(11);
  const id = holder.current.portfolios.runs[0].id;
  const progress = [];
  const { out, adapter, block } = await onceMore(holder, { ctx: { resume: true, onProgress: (p) => progress.push([p.before, p.n, p.of, p.answers.length > 0]) } });
  assert.deepEqual([out.runId, out.resumed, out.filed, out.stopped, adapter.calls.length], [id, true, 17, '', 17]);
  assert.deepEqual([block.runs.length, block.filings.length, new Set([...sent, ...adapter.calls.map((c) => c.name)]).size], [1, 27, 27]);
  assert.deepEqual([progress[0].slice(0, 3), progress.at(-1).slice(0, 3)], [[10, 1, 17], [10, 17, 17]]);
  const run = assertBalances(block, id);
  assert.deepEqual([run.status, run.open.length, run.resumed, run.at], ['filing', 1, ['2026-12-24T08:00:00-05:00'], AT]);
  assert.deepEqual(block.filings.map((f) => f.at), [...new Array(10).fill(undefined), ...new Array(17).fill('2026-12-24T08:00:00-05:00')]);
  assert.deepEqual([out.sections.filter((a) => a.why === 'already_filed').length, out.sections.filter((a) => a.why === 'may_be_filed').length], [10, 1]);
  /* It has ended: what is left is a new run's, and there is nothing to send but by a check. */
  const third = await onceMore(holder, { ctx: { resume: true } });
  assert.deepEqual([third.out.resumed, third.adapter.calls.length], [false, 0]);
});

await check('WO-5.8: WITHOUT `resume` the same scan again is a new run, and still files nothing twice, after a run cut short and after one that ended', async () => {
  const cut = await onceMore((await cutAt(11)).holder);
  assert.deepEqual([cut.out.resumed, cut.adapter.calls.length, cut.block.runs.length], [false, 17, 2]);
  const holder = { current: deepFreeze(reviewBackup()) };
  assert.equal((await onceMore(holder)).adapter.calls.length, 28);
  assert.equal((await onceMore(holder)).adapter.calls.length, 0);
  assert.equal((await onceMore(holder, { ctx: { scan: anotherScan(plan.length) } })).adapter.calls.length, 28, 'another scan of the same pages is a resubmission');
});

await check('WO-5.8: FILE AGAIN: that section alone, whatever else is confirmed, as (2), in a run of its own; then (3); an upload in doubt stops it', async () => {
  const { holder } = await cutAt(11);
  const first = holder.current.portfolios.filings[0];
  const again = async (answer) => {
    const adapter = fakeAdapter(answer);
    const sections = confirmAll(reviewed(holder.current, plan).sections).map((s) => (s.from === first.pages[0] ? { ...s, again: true } : s));
    return { out: await fileSections(sections, ctxFor(holder, adapter)), adapter };
  };
  for (const n of ['2', '3']) {
    const { out, adapter } = await again();
    assert.deepEqual([out.filed, adapter.calls.length, endOf(adapter.calls[0].name), out.resumed], [1, 1, n, false]);
    assertBalances(holder.current.portfolios, out.runId);
  }
  assert.deepEqual(holder.current.portfolios.runs.map((r) => r.status), ['filing', 'done', 'done'], 'the run cut short can still be gone on with');
  const no = await again(() => ({ ok: false, reason: 'upload_refused', status: 503 }));
  assert.equal(no.out.sections.find((a) => a.again).unsure, true);
  assert.equal((await again()).adapter.calls.length, 0, 'one of these may have landed: not again until a check');
  const ctx = ctxFor(holder, fakeAdapter());
  const both = confirmAll(reviewed(holder.current, plan).sections).map((s) => ({ ...s, again: true }));
  await assert.rejects(() => fileSections(both, ctx), TypeError);
  await assert.rejects(() => fileSections([{ ...both[0] }], { ...ctx, resume: true }), TypeError);
});

await check('WO-5.8: TWO WINDOWS, ONE RUN: paused in A, gone on with in B, handed back to A: A sends nothing more, by the resumption and by the record', async () => {
  for (const finishes of [true, false]) {
    const env = windows();
    const year = reviewBackup();
    env.prefs.year = year.year;
    env.backend.records.set(year.year, clone(year));
    const sent = [];
    const start = (w, answer, more) => {
      const adapter = fakeAdapter((args, k) => { const a = answer(k); if (!a) sent.push(args.name); return a; });
      const record = recordStore(w.store);
      const holder = { get current() { return w.store.getDoc(); } };
      let paused;
      const atPause = new Promise((r) => { paused = r; });
      const run = fileSections(confirmAll(reviewed(w.store.getDoc(), plan).sections), { ...ctxFor(holder, adapter, [], plan.length, record.store), canRecord: record.canRecord,
        onPause: () => new Promise((go) => paused(go)), ...more });
      return { run, adapter, atPause };
    };
    const a = await realWindow(env, 'A');
    const one = start(a, (k) => (k === 4 ? { ok: false, reason: 'not_signed_in' } : null));
    const goOn = await one.atPause;
    const b = await realWindow(env, 'B');
    await b.store.askToEdit();
    await settleAll(40);
    assert.equal(b.store.editState().editing, true);
    /* B goes on with it: to its end, or as far as a pause of its own. */
    const two = start(b, (k) => (!finishes && k === 3 ? { ok: false, reason: 'not_signed_in' } : null), { resume: true });
    if (finishes) assert.equal((await two.run).filed, 25); else await two.atPause;
    await a.store.askToEdit();
    await settleAll(40);
    assert.equal(a.store.editState().editing, true, 'handed back');
    goOn(true);
    const out = await Promise.race([one.run, never(3000)]);
    assert.deepEqual([out.stopped, one.adapter.calls.length], ['record_closed', 4], 'nothing more from A');
    assert.equal(sent.length, finishes ? 28 : 5);
    assert.equal(new Set(sent).size, sent.length, 'and nothing twice');
    /* A chooses the scan again and goes on. */
    if (!finishes) {
      const last = start(a, () => null, { resume: true });
      assert.equal((await last.run).filed, 23);
      assert.deepEqual([sent.length, new Set(sent).size], [28, 28]);
      assert.equal(assertBalances(env.backend.records.get(year.year).portfolios, out.runId).status, 'done');
    }
  }
});

await check('WO-5.8: FILED ELSEWHERE WHILE PAUSED, in a run of its own: the record is asked before each upload, so those pages are not sent', async () => {
  const p = await pausing((a, n) => (n === 3 ? { ok: false, reason: 'not_signed_in' } : null), (pause, n, holder) => {
    const next = clone(holder.current);
    const s = reviewed(holder.current, plan).sections.find((x) => x.from === pause.from);
    next.portfolios.runs.push({ id: 'rn_other', at: AT, status: 'done', scan: SCAN, pagesScanned: plan.length });
    next.portfolios.filings.push({ id: 'fl_other', run: 'rn_other', ...s.code, fileId: 'x', name: 'x.pdf', pages: [s.from, s.to] });
    holder.current = next;
    return true;
  });
  assert.deepEqual([p.out.filed, p.adapter.calls.length, p.out.sections.filter((a) => a.why === 'already_filed').length], [27, 28, 1]);
});

console.log(failures ? `\n${failures} failed` : '\nall passed');
process.exitCode = failures ? 1 : 0;
