/*
  The file job (WO-5.2, WO-5.4): each confirmed section of a reviewed scan uploaded, one at a time, into
  the folder its student has NOW, under a name numbered from the record NOW, each filing recorded as it lands.
  Core, so both shells file the same way (core-contract.md § 3, File; § 4, "the core never files an
  unconfirmed section").

  ── THE CALL ──

    await fileSections(sections, ctx)

  sections   the review's sections, judged (review.js judge()), IN PAGE ORDER, every one of them: ready
             and held, confirmed and not. Each is { from, to, pages, status, code, reason?, excluded? },
             with `confirmed: true` on the ones the teacher confirmed. `again: true` on ONE of them files it
             a second time (below). Every section is handed in, not
             only the confirmed ones: each is answered, so a held one is REFUSED BY PAGE RANGE, never
             skipped silently (§ 4), and every page of the scan is in the run's totals.
  ctx        what the core is handed (core-contract.md § 2), never imported:
               roster      the roster snapshot (§ 2a), or a function giving it. READ AGAIN BEFORE EACH
                           UPLOAD: the student's folderId is the one they have at that moment, never one
                           remembered from the review or from printing (rubricPrint §15; the work
                           order's trap). The shell hands a function that builds the snapshot from the
                           year as it is when it is called
               titleOf     (assignmentId) → the assignment's title, or null (§ 2b)
               store       the record store (§ 2c), { read, update }. read() gives the block's `filings` and
                           open uploads, which number a resubmission (2) or (3); the run and its filings
                           are written with update(), each write awaited (THE RECORD, below)
               canRecord   () → may this run still write where it began? false once another window edits,
                           or another year's document is open. Asked, with no await between, before each
                           write and before each upload: the store alone would throw for the first and
                           write into the wrong year for the second
               scan        { name, bytes, sha256, pages }: the scan's name, size, SHA-256 and page count, for
                           the run's record, and what finds the scan's earlier runs (WO-5.8, below). The scan
                           itself is not kept
               now         () → a local timestamp (§ 2f): the run's `at`
               newId       (prefix) → a new id (§ 2f): newId('rn') ONCE a new run, before anything is tried
                           (the run's id, on every file it uploads, in its record and in its answer), and
                           newId('fl') for each filing
               google      the adapter (§ 2e): { uploadPdf({ folderId, name, bytes, appProperties }) },
                           answering { ok: true, fileId } or { ok: false, reason, status? }
               sectionPdf  (from, to) → Promise<Uint8Array>: the section's own PDF. THE LIBRARIES REACH
                           THE JOB THIS WAY: core/logic/ may touch no library (tools/check-core.mjs), so
                           the shell binds core/pdf/section-pdf.js to the libraries it loaded and to the
                           scan, and hands in the function
               onProgress  optional, ({ n, of, before, from, to, answers }) before each upload: the n-th upload of
                           `of`, `before` how many this run had filed before it was resumed, `answers` what became
                           of every section so far
               onRun       optional, (runId) once the run's id is known, before anything is recorded
               onPause     optional, ({ why, runId, from, to, left, answers }) → Promise<boolean>: the run has
                           PAUSED (below). true goes on, anything else ends the run. Without it a pause is a
                           stop. `left` is how many confirmed sections are still to be sent, `answers` what
                           became of every section so far, as in the final answer
               resume      optional, true to go on with this scan's run that was cut short, when there is one (WO-5.8)

    → { runId, resumed, sections: [ … one per section handed in, in the same order … ], filed, refused, stopped,
        recorded, totals }

      runId     this run's id, `rn_…`: the one its files are tagged with and its record is kept under
      resumed   true when it went on with a run cut short

      filed     { status: 'filed', from, to, pages: [from, to], studentId, assignmentId, folderId,
                  fileId, name, recorded }: `recorded` false when the file is in the folder and its
                  filing is not on disk
      refused   { status: 'refused', from, to, pages: [from, to], why, … } with studentId and
                assignmentId when the section has a code, `reason` (the review's) on an unresolved one,
                `googleStatus` (403, 404, 503…) on upload_refused, with `googleReason`, Google's own word for
                it, when it gave one, `unsure: true` when the file may be in the folder
                all the same, and `name` and `folderId` once they were known. `again: true` on the section filed a
                second time, filed or refused: refused, its first file is still where it was
      filed, refused   the two counts
      stopped   '' when every confirmed section was tried; else what stopped the run: one of the whys
                below, or one of RECORD_STOPS
      recorded  the run's last save landed: its totals and all it did are on disk
      totals    { scanned, filed, unfiled }, in pages: filed + unfiled = scanned, on every run

  ── WHY A SECTION IS REFUSED ── (FILE_REFUSALS; each a name, never a thrown error)

    unresolved          held by the review (its `reason` says why): nothing uploaded
    not_confirmed       ready, but the teacher did not confirm it: nothing uploaded
    unknown_student     its student is not in the snapshot at upload time: nothing uploaded
    unknown_assignment  its assignment has no title at upload time: nothing uploaded
    no_folder           its student has no folder at upload time: nothing uploaded, not attempted
    pdf_failed          its pages could not be copied into a PDF of their own: nothing uploaded
    upload_refused      Google answered and did not take the file: `googleStatus` says which. A 4xx (403, 404…)
                        made no file. ANY OTHER STATUS (a 5xx) IS UNSURE: Google may have kept the file
                        and failed afterwards
    not_signed_in       the sign-in was refused (401) or is gone: the run STOPS here
    network             no answer, or one cut off: this upload MAY OR MAY NOT HAVE LANDED, and the run
                        STOPS here
    upload_error        the adapter threw (a bug): the upload's outcome is unknown, and the run STOPS
    not_attempted       a confirmed section after the run stopped: nothing uploaded
    already_filed       a run of this scan filed it, or any page of it: nothing uploaded
    may_be_filed        an upload of these pages by a run of this scan may have landed: nothing uploaded

  ── GOING ON, PAUSING, STOPPING ── (WO-5.6)

  The run GOES ON after every refusal that is one section's own: upload_refused, no_folder, pdf_failed. It
  PAUSES on the two that will fail for everyone, so a refused sign-in is one line and not thirty, and waits for
  ctx.onPause(), for as long as that takes (nothing here is on a timer). It is the SAME RUN when it goes on.
    not_signed_in   Google made no file, so the section's `open` entry is removed before the pause, and it is
                    THE FIRST ONE SENT when the run goes on. If the run is ended instead, it is in `refused`
    network         that upload may have landed, so the section stays in `open` and is NOT SENT AGAIN: the run
                    goes on with the next one. WO-5.7 asks Drive about it. With no section left there is
                    nothing to pause for, and the run ends
  A run paused and never answered (the page closed) is on disk as any run cut short is: "filing", its filings,
  and in `open` only what may have landed. After a pause everything is read afresh, as before each upload: the
  folder, the name, and whether this run may still write.
  It STOPS on upload_error, and on the record's own stops, below.

  A SECTION FILED AGAIN LATER is a NEW RUN of the whole scan with that section alone confirmed, never an edit to
  a run that has ended (data-model.md § Runs).

  ── FILED ONCE, WHATEVER WAS CONFIRMED ── (WO-5.8)

  The record is asked, by the scan's SHA-256 and by page (scan-record.js onRecord()), what this scan's runs have done
  with a section's pages: at the start, and AGAIN BEFORE EACH UPLOAD, since another window may have filed some while
  this run was paused. A section with a page filed, or that may be, is refused, never sent. It does not matter that
  the scan was chosen again, that its sections were cut otherwise, or what the screen let through.
  THE ONE WAY PAST IT is `again: true`, on one section: filed a second time because the teacher asked for that, as the
  next number. It is a run of its own, that section alone is sent whatever else is confirmed, and an upload in doubt
  still stops it. Two such sections, or one with `resume`, is a caller's bug.

  ── A RUN CUT SHORT, GONE ON WITH ── (WO-5.8, ctx.resume)

  The page closed, or the window stopped being the one that edits: the run is on disk as "filing", with no end. It is
  gone on with as THE SAME RUN: its id, its filings, then the sections confirmed now. The first save stamps the run's
  `resumed`, and a job writes only while the run holds the resumption it began under (run-record.js resumeMark()), so
  a window whose paused run was gone on with elsewhere sends nothing more. Its uploads in doubt stay in `open` and are
  not sent; the others need not wait for them. When it ends, the scan's other runs cut short end with it.
  A run that reached its end is never resumed, though an upload in doubt keeps it "filing". With no run to resume, a
  new one is started.

  ── THE RECORD ── (WO-5.4; what each write holds is run-record.js's)

    1. the run, "filing", with the scan's facts (or, resumed, when it was): before anything is made or uploaded;
    2. before EACH upload, its entry in the run's `open`: an upload never starts unless a trace of it is on
       disk, so a crash leaves something to check against Drive;
    3. as each upload LANDS, its filing, with the `open` entry removed in the same save. One Google
       certainly refused (a 4xx, a 401): into the run's `refused`, its entry removed in the same save. One
       whose outcome is UNSURE (network, upload_error, a 5xx) is left in `open`, which is the truth;
    4. the end: the totals and every unresolved range, on a run that filed nothing too. "done", unless an
       unsure upload is left in `open`: that run stays "filing", interrupted, until WO-5.7 asks Drive.

  Each is awaited. A SAVE THAT FAILS STOPS THE RUN BEFORE THE NEXT UPLOAD: a file whose record cannot be kept
  must not be followed by another. `stopped` is then one of RECORD_STOPS:
    save_failed         the store answered that a save did not land
    record_closed       this run may write no more: another window took over editing (or did, and ended this run
                        by a check against Drive, WO-5.7, or went on with it, WO-5.8), another year was opened, or a backup without this
                        run was restored over it
    record_unreadable   the block's `runs` or `filings` is not a list. Nothing was written or uploaded
  After save_failed the end is still tried once, so a store that has recovered holds the whole run.

  WRITTEN INTO THE YEAR IT BEGAN IN, OR NOT AT ALL. Beside canRecord(), every write after the first looks for
  this run in the block first, and none is made to a block without it.

  ── (2) AND (3), COUNTED AT EACH UPLOAD ── (WO-5.5)

  Each name is made just before its upload, from the record as it stands then (naming.js suffixFor()): one more
  than the filings of that student and assignment, THIS RUN'S OWN INCLUDED, plus the uploads that may or may not
  have landed, in this run or an earlier one (run-record.js openUploads()), less this section's own entry. So
  two sections of one student in one run are none and (2), and the next run goes on from (3).

  THE REVIEW'S ROW IS A FORECAST. It counts on every earlier section of the pair being filed, and when one is
  not (refused, not confirmed, no PDF, its folder gone) the file is numbered without it. Numbered as the row
  had it, the folder would hold a (2) with no first, and the first, filed later, would be a second (2). The
  row then shows the name the file got, and the result says the name changed (shell/file-send.js).

  NEVER AN OVERWRITE. A resubmission is a new file: this file hands the adapter no file id to write to, and
  the adapter has no call that updates one (tools/tests/never-overwrite.test.mjs).

  ── EVERY UPLOAD IS TAGGED ── (WO-5.3)

  With filed-tags.js filedTags(): the app-wide `pf`, the student, the assignment, the run and the section's
  pages, as Drive `appProperties`, which the adapter sends in the request body.

  ── ONE AT A TIME ── (the work order's trap)

  Each upload is awaited before the next starts. Thirty uploads of a few hundred KB each is not slow, and
  one at a time is what lets a refusal or a dropped connection be said plainly, of one section.

  Pure: no DOM, storage, network or library (tools/check-core.mjs). Tested in tools/tests/file-job.test.mjs
  with a stand-in adapter.
*/

import { fileName, suffixFor } from './naming.js';
import { filedTags } from './filed-tags.js';
import { tally } from './tally.js';
import {
  RUN_ID_PREFIX, FILING_ID_PREFIX, hasRun, isGoing, blockProblem, startRun, openUpload, recordFiling, refuseUpload,
  closeUpload, finishRun, openUploads, resumeRun, resumeMark, endTakenOver, filingsOfRun,
} from './run-record.js';
import { onRecord, cutShortRun } from './scan-record.js';

export const FILE_REFUSALS = Object.freeze(['unresolved', 'not_confirmed', 'unknown_student', 'unknown_assignment',
  'no_folder', 'pdf_failed', 'upload_refused', 'not_signed_in', 'network', 'upload_error', 'not_attempted',
  'already_filed', 'may_be_filed']);

/* What stops a run that is the record's doing, not an upload's. */
export const RECORD_STOPS = Object.freeze(['save_failed', 'record_closed', 'record_unreadable']);

/* The adapter's answers that stop the run, and the two of them that pause it when the shell can answer a pause. */
const STOPS = new Set(['not_signed_in', 'network', 'upload_error']);
const PAUSES = new Set(['not_signed_in', 'network']);

const isObject = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);

/* The section's place, and whose it is, as every answer carries it. */
function base(s) {
  const out = { from: s.from, to: s.to, pages: [s.from, s.to] };
  if (isObject(s.code)) { out.studentId = s.code.studentId; out.assignmentId = s.code.assignmentId; }
  if (s.again === true) out.again = true;
  return out;
}
const refusal = (s, why, more = {}) => ({ status: 'refused', ...base(s), why, ...more });

/* The roster snapshot as it is now: the object, or what the function gives. */
function snapshotNow(ctx) {
  const r = typeof ctx.roster === 'function' ? ctx.roster() : ctx.roster;
  return isObject(r) && Array.isArray(r.students) ? r : { classes: [], students: [] };
}

/* The number section `s` files under, from the record as it is now ((2) AND (3), in the header). */
function suffixNow(ctx, runId, s) {
  const block = ctx.store.read();
  const filings = isObject(block) && Array.isArray(block.filings) ? block.filings : [];
  return suffixFor(filings, s.code.studentId, s.code.assignmentId, openUploads(block, { runId, pages: [s.from, s.to] }));
}

/* Might the file be in the folder, though the upload did not say so? */
function isUnsure(why, status) {
  if (why === 'network' || why === 'upload_error') return true;
  return why === 'upload_refused' && !(status >= 400 && status < 500);
}

/* Why a section that reached no upload is unresolved, as the run records it (data-model.md § Runs, reasons). */
const reasonOf = (a) => (a.why === 'unresolved' ? a.reason || 'unresolved' : a.why);

/*
  This run's writes, one at a time. save(fn) does fn(block) in one update and awaits it
    → { landed, held, stop }   landed: on disk. held: made in memory, at least. stop: '' or a RECORD_STOPS
  isOpen() says, at once, whether this run may still write: into its own year, and while it has not been ended by a
  check against Drive in another window (WO-5.7), nor gone on with from one (WO-5.8). `started`: the run is on record
  already.
*/
function recorder(ctx, runId, started) {
  let mark = null;
  function isOpen(there = isGoing) {
    if (!ctx.canRecord()) return false;
    try {
      if (!started) return true;
      const block = ctx.store.read();
      return there(block, runId) && (mark === null || resumeMark(block, runId) === mark);
    } catch { return false; }
  }
  async function save(fn) {
    if (!isOpen()) return { landed: false, held: false, stop: 'record_closed' };
    let bug = null;
    let landing;
    try {
      landing = ctx.store.update((block) => {
        try { fn(block); } catch (e) { bug = e; throw e; }
        if (mark === null) mark = resumeMark(block, runId);
      });
    } catch (e) {
      /* A bug in fn is thrown on. The store's own refusal (read-only, a year being switched) is an answer. */
      if (bug) throw bug;
      return { landed: false, held: false, stop: 'record_closed' };
    }
    started = true;
    const landed = (await landing) === true;
    /* hasRun(): the save that ends the run has ended it. */
    return { landed, held: true, stop: !isOpen(hasRun) ? 'record_closed' : landed ? '' : 'save_failed' };
  }
  return { isOpen, save };
}

export async function fileSections(sections, ctx) {
  if (!Array.isArray(sections)) throw new TypeError('fileSections: sections are an array, in page order');
  if (!isObject(ctx) || !isObject(ctx.google) || typeof ctx.google.uploadPdf !== 'function') {
    throw new TypeError('fileSections: ctx.google.uploadPdf is the adapter (core-contract.md § 2e)');
  }
  if (typeof ctx.sectionPdf !== 'function') throw new TypeError('fileSections: ctx.sectionPdf makes a section\'s PDF');
  if (typeof ctx.titleOf !== 'function') throw new TypeError('fileSections: ctx.titleOf is the assignment lookup (§ 2b)');
  if (typeof ctx.newId !== 'function') throw new TypeError('fileSections: ctx.newId makes the run\'s id (§ 2f)');
  if (!isObject(ctx.store) || typeof ctx.store.read !== 'function' || typeof ctx.store.update !== 'function') {
    throw new TypeError('fileSections: ctx.store is { read, update } (§ 2c)');
  }
  if (typeof ctx.canRecord !== 'function') throw new TypeError('fileSections: ctx.canRecord says whether the run may still write');
  if (typeof ctx.now !== 'function') throw new TypeError('fileSections: ctx.now is the clock (§ 2f)');
  const scan = ctx.scan;
  if (!isObject(scan) || typeof scan.name !== 'string' || !Number.isInteger(scan.bytes) || typeof scan.sha256 !== 'string' || !scan.sha256
    || !Number.isInteger(scan.pages)) {
    throw new TypeError('fileSections: ctx.scan is { name, bytes, sha256, pages }');
  }
  sections.forEach((s, i) => {
    if (!isObject(s) || !Number.isInteger(s.from) || !Number.isInteger(s.to)) throw new TypeError(`fileSections: section ${i + 1} has no page range`);
  });

  /* The one section filed a second time, or undefined: then it is the only one sent. */
  const [once, ...more] = sections.filter((s) => s.again === true);
  if (more.length) throw new TypeError('fileSections: one section at a time is filed again');
  if (once && ctx.resume === true) throw new TypeError('fileSections: a section filed again is a run of its own, not a run resumed');

  /* The record as this run finds it: what it says of each section ('already_filed', 'may_be_filed' or ''), and the run to
     go on with. */
  let block = null;
  try { block = ctx.canRecord() ? ctx.store.read() : null; } catch { /* no year open: the first save below answers */ }
  const earlier = new Map(sections.map((s) => [s, onRecord(block, scan.sha256, s, { again: s === once })]));
  const cut = ctx.resume === true && !blockProblem(block) ? cutShortRun(block, scan.sha256, scan.pages) : null;
  const before = cut ? filingsOfRun(block, cut.id).length : 0;
  /* Its uploads in doubt: they stay in `open` however this ends. */
  const doubtful = cut ? openUploads({ runs: [cut] }).map((e) => e.pages) : [];

  /* Only a section the review judged ready, with a code, and the teacher confirmed, is filed, and only once. */
  const willFile = (s) => s.status === 'ready' && s.confirmed === true && isObject(s.code) && s.excluded !== true && !earlier.get(s)
    && (!once || s === once);
  const of = sections.filter(willFile).length;

  const runId = cut ? cut.id : ctx.newId(RUN_ID_PREFIX);
  if (typeof runId !== 'string' || !runId) throw new TypeError('fileSections: ctx.newId gave no id');

  /* Every page of the scan in one section, before anything is written or sent; and at the end the same sum
     over what became of them. tally() throws when it does not add up, which is a bug (§ 4). */
  const sums = (isFiled) => tally(sections.map((s, i) => ({ from: s.from, to: s.to, status: isFiled(i) ? 'ready' : 'unresolved' })), scan.pages);
  sums(() => false);

  if (typeof ctx.onRun === 'function') ctx.onRun(runId);
  const record = recorder(ctx, runId, !!cut);
  const answers = [];
  const tried = new Set();   // the sections whose upload was started, by index
  const copies = () => answers.map((a) => ({ ...a }));
  let stopped = '';
  let n = 0;

  /* Where section i goes and what it is called, read NOW: { name, folderId }, or { why } (and the name). `opened`: its
     own entry is in `open` already. */
  function destination(i, opened = false) {
    const taken = onRecord(ctx.store.read(), scan.sha256, sections[i], { runId, opened, again: sections[i] === once });
    if (taken) return { why: taken };
    const { studentId, assignmentId } = sections[i].code;
    const student = snapshotNow(ctx).students.find((x) => isObject(x) && x.id === studentId);
    if (!student) return { why: 'unknown_student' };
    const title = ctx.titleOf(assignmentId);
    if (typeof title !== 'string' || !title.trim()) return { why: 'unknown_assignment' };
    let name;
    try {
      name = fileName(student, { title }, suffixNow(ctx, runId, sections[i]));
    } catch {
      return { why: 'unknown_student' };
    }
    const folderId = typeof student.folderId === 'string' && student.folderId ? student.folderId : null;
    return folderId ? { name, folderId } : { why: 'no_folder', name };
  }
  const leftFrom = (i) => sections.slice(i).filter(willFile).length;
  /* The run paused at section i: does it go on? */
  async function goesOn(why, i) {
    if (typeof ctx.onPause !== 'function') return false;
    const { from, to } = sections[i];
    const left = leftFrom(why === 'network' ? i + 1 : i);
    return (await ctx.onPause({ why, runId, from, to, left, answers: copies() })) === true;
  }
  const refusedAt = (s, to) => refusal(s, to.why, to.name ? { name: to.name } : {});

  /* 1. The run, before anything else. */
  if (blockProblem(block)) stopped = 'record_unreadable';
  else {
    stopped = (await record.save((b) => (cut ? resumeRun(b, runId, ctx.now())
      : startRun(b, { id: runId, at: ctx.now(), scan, pagesScanned: scan.pages })))).stop;
  }

  /* 2 and 3. Each section, in page order. */
  for (let i = 0; i < sections.length; i++) {
    const s = sections[i];
    if (!willFile(s)) {
      answers.push(earlier.get(s) ? refusal(s, earlier.get(s)) : s.status === 'ready' && s.excluded !== true && isObject(s.code)
        ? refusal(s, 'not_confirmed')
        : refusal(s, 'unresolved', typeof s.reason === 'string' ? { reason: s.reason } : s.excluded === true ? { reason: 'excluded' } : {}));
      continue;
    }
    /* Another year open by now is another year's students and folders: looked at before they are. */
    if (!stopped && !record.isOpen()) stopped = 'record_closed';
    if (stopped) { answers.push(refusal(s, 'not_attempted')); continue; }

    let to = destination(i);
    if (to.why) { answers.push(refusedAt(s, to)); continue; }

    let bytes;
    try {
      bytes = await ctx.sectionPdf(s.from, s.to);
    } catch {
      bytes = null;
    }
    if (!(bytes instanceof Uint8Array) || !bytes.length) { answers.push(refusal(s, 'pdf_failed', to)); continue; }

    /* The intent, on disk. Then the destination read again: a folder changed while that was saved is the
       one used, and the entry says so before the upload starts. */
    const { studentId, assignmentId } = s.code;
    const pages = [s.from, s.to];
    for (;;) {
      const at = to;
      stopped = (await record.save((b) => openUpload(b, runId, { studentId, assignmentId, pages, ...at, at: ctx.now() }))).stop;
      if (stopped) break;
      to = destination(i, true);
      if (to.why || (to.folderId === at.folderId && to.name === at.name)) break;
    }
    if (stopped) { answers.push(refusal(s, 'not_attempted')); continue; }
    if (to.why) {
      answers.push(refusedAt(s, to));
      stopped = (await record.save((b) => closeUpload(b, runId, pages))).stop;
      continue;
    }
    const { name, folderId } = to;

    n++;
    tried.add(i);
    if (typeof ctx.onProgress === 'function') ctx.onProgress({ n, of, before, from: s.from, to: s.to, answers: copies() });
    let up;
    try {
      up = await ctx.google.uploadPdf({
        folderId, name, bytes, appProperties: filedTags({ studentId, assignmentId, runId, from: s.from, to: s.to }),
      });
    } catch {
      up = { ok: false, reason: 'upload_error' };
    }
    bytes = null;
    if (up && up.ok && typeof up.fileId === 'string' && up.fileId) {
      const fileId = up.fileId;
      const kept = await record.save((b) => recordFiling(b, runId, { id: ctx.newId(FILING_ID_PREFIX), studentId, assignmentId, folderId, fileId, name, pages, ...(cut ? { at: ctx.now() } : {}) }));
      answers.push({ status: 'filed', ...base(s), folderId, fileId, name, recorded: kept.landed, held: kept.held });
      stopped = kept.stop;
      continue;
    }
    /* A yes with no file id says the upload happened and not which file: as uncertain as no answer. */
    const why = up && up.ok ? 'network' : up && FILE_REFUSALS.includes(up.reason) ? up.reason : 'upload_refused';
    const status = why === 'upload_refused' && up && Number.isInteger(up.status) ? up.status : undefined;
    const said = why === 'upload_refused' && up && typeof up.detail === 'string' && up.detail ? { googleReason: up.detail } : {};
    const unsure = isUnsure(why, status);
    const answer = refusal(s, why, { name, folderId, ...(status === undefined ? {} : { googleStatus: status }), ...said, ...(unsure ? { unsure } : {}) });
    if (why === 'not_signed_in' && typeof ctx.onPause === 'function') {
      /* Certainly no file: its entry goes before the wait, so a page closed while paused leaves nothing unknown. */
      stopped = (await record.save((b) => closeUpload(b, runId, pages))).stop;
      if (!stopped && await goesOn(why, i)) { tried.delete(i); n--; i--; continue; }   // the same section, first
      answers.push(answer);
      stopped = stopped || why;
    } else {
      answers.push(answer);
      if (unsure && PAUSES.has(why) && leftFrom(i + 1) && await goesOn(why, i)) continue;
      if (STOPS.has(why)) stopped = why;
    }
    if (unsure) continue;   // its entry stays in `open`: nobody can say yet that no file was made
    const kept = await record.save((b) => refuseUpload(b, runId, { studentId, assignmentId, pages, why, status }));
    stopped = stopped || kept.stop;
  }

  /* 4. The end. An upload whose filing could not even be made in memory is still in `open`, so it is counted
     there. The section's own answer says it is in the folder. */
  const isHeld = (i) => answers[i].status === 'filed' && answers[i].held;
  let recorded = false;
  if (stopped !== 'record_unreadable') {
    sums(isHeld);
    const end = await record.save((b) => {
      finishRun(b, runId, {
        unresolved: answers.filter((a, i) => !tried.has(i)).map((a) => ({
          pages: a.pages, reason: reasonOf(a), ...(a.studentId ? { studentId: a.studentId, assignmentId: a.assignmentId } : {}),
        })),
        keepOpen: doubtful.concat(answers.filter((a) => a.unsure || (a.status === 'filed' && !a.held)).map((a) => a.pages)),
      });
      if (cut) endTakenOver(b, runId);
    });
    recorded = end.landed;
    if (!recorded) stopped = stopped || end.stop;
  }
  for (const a of answers) {
    if (a.status !== 'filed') continue;
    if (recorded && a.held) a.recorded = true;
    delete a.held;
  }

  const filed = answers.filter((a) => a.status === 'filed').length;
  const all = sums((i) => answers[i].status === 'filed');
  return {
    runId, resumed: !!cut, sections: answers, filed, refused: answers.length - filed, stopped, recorded,
    totals: { scanned: all.scanned, filed: all.ready, unfiled: all.unresolved },
  };
}
