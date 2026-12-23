/*
  The file job (WO-5.2): each confirmed section of a reviewed scan uploaded, one at a time, into the
  folder its student has NOW, under the name the review showed. Core, so both shells file the same way
  (core-contract.md § 3, File; § 4, "the core never files an unconfirmed section").

  ── THE CALL ──

    await fileSections(sections, ctx)

  sections   the review's sections, judged (review.js judge()), IN PAGE ORDER, every one of them: ready
             and held, confirmed and not. Each is { from, to, pages, status, code, reason?, excluded? },
             with `confirmed: true` on the ones the teacher confirmed. Every section is handed in, not
             only the confirmed ones, for two reasons: each is answered, so a held one is REFUSED BY PAGE
             RANGE, never skipped silently (§ 4); and a file's (2) counts the sections of the same
             student and assignment before it in the scan, held ones included, exactly as the review
             counted them (naming.js suffixesFor()), so the name filed is the name shown.
  ctx        what the core is handed (core-contract.md § 2), never imported:
               roster      the roster snapshot (§ 2a), or a function giving it. READ AGAIN BEFORE EACH
                           UPLOAD: the student's folderId is the one they have at that moment, never one
                           remembered from the review or from printing (rubricPrint §15; the work
                           order's trap). The shell hands a function that builds the snapshot from the
                           year as it is when it is called
               titleOf     (assignmentId) → the assignment's title, or null (§ 2b)
               store       the record store (§ 2c). Only read() is called, for the block's `filings`,
                           which number a resubmission (2) or (3). NOTHING IS WRITTEN: the run and
                           filing records are WO-5.4's
               newId       (prefix) → a new id (§ 2f). Called ONCE a run, newId('rn'), before anything is
                           tried: the run's id, on every file it uploads and in its answer
               google      the adapter (§ 2e): { uploadPdf({ folderId, name, bytes, appProperties }) },
                           answering { ok: true, fileId } or { ok: false, reason, status? }
               sectionPdf  (from, to) → Promise<Uint8Array>: the section's own PDF. THE LIBRARIES REACH
                           THE JOB THIS WAY: core/logic/ may touch no library (tools/check-core.mjs), so
                           the shell binds core/pdf/section-pdf.js to the libraries it loaded and to the
                           scan, and hands in the function
               onProgress  optional, ({ n, of, from, to }) before each upload: the n-th upload of `of`

    → { runId, sections: [ … one per section handed in, in the same order … ], filed, refused, stopped }

      runId     this run's id, `rn_…`: the one its files are tagged with. WO-5.4 records the run under it

      filed     { status: 'filed', from, to, pages: [from, to], studentId, assignmentId, folderId,
                  fileId, name }
      refused   { status: 'refused', from, to, pages: [from, to], why, … } with studentId and
                assignmentId when the section has a code, `reason` (the review's) on an unresolved one,
                `status` (Google's) on upload_refused, and `name` and `folderId` once they were known
      filed, refused   the two counts
      stopped   '' when every confirmed section was tried; else the why that stopped the run

  ── WHY A SECTION IS REFUSED ── (FILE_REFUSALS; each a name, never a thrown error)

    unresolved          held by the review (its `reason` says why): nothing uploaded
    not_confirmed       ready, but the teacher did not confirm it: nothing uploaded
    unknown_student     its student is not in the snapshot at upload time: nothing uploaded
    unknown_assignment  its assignment has no title at upload time: nothing uploaded
    no_folder           its student has no folder at upload time: nothing uploaded, not attempted
    pdf_failed          its pages could not be copied into a PDF of their own: nothing uploaded
    upload_refused      Google answered and made no file (403, 404, 5xx…): `status` says which
    not_signed_in       the sign-in was refused (401) or is gone: the run STOPS here
    network             no answer, or one cut off: this upload MAY OR MAY NOT HAVE LANDED, and the run
                        STOPS here
    upload_error        the adapter threw (a bug): the upload's outcome is unknown, and the run STOPS
    not_attempted       a confirmed section after the run stopped: nothing uploaded

  A run stops on the three that will fail for everyone or leave an upload unknown, so a refused sign-in
  is one line and not thirty. Pausing, signing in and going on is WO-5.6; retries and resume are WO-5.6
  and WO-5.8.

  ── EVERY UPLOAD IS TAGGED ── (WO-5.3)

  With filed-tags.js filedTags(): the app-wide `pf`, the student, the assignment, the run and the section's
  pages, as Drive `appProperties`, which the adapter sends in the request body.

  ── ONE AT A TIME ── (the work order's trap)

  Each upload is awaited before the next starts. Thirty uploads of a few hundred KB each is not slow, and
  one at a time is what lets a refusal or a dropped connection be said plainly, of one section.

  Pure: no DOM, storage, network or library (tools/check-core.mjs). Tested in tools/tests/file-job.test.mjs
  with a stand-in adapter.
*/

import { fileName, suffixesFor } from './naming.js';
import { filedTags } from './filed-tags.js';

/* data-model.md § Conventions: a run's ids are `rn_…`. */
export const RUN_ID_PREFIX = 'rn';

export const FILE_REFUSALS = Object.freeze(['unresolved', 'not_confirmed', 'unknown_student', 'unknown_assignment',
  'no_folder', 'pdf_failed', 'upload_refused', 'not_signed_in', 'network', 'upload_error', 'not_attempted']);

/* The adapter's answers that stop the run. */
const STOPS = new Set(['not_signed_in', 'network', 'upload_error']);

const isObject = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);

/* The section's place, and whose it is, as every answer carries it. */
function base(s) {
  const out = { from: s.from, to: s.to, pages: [s.from, s.to] };
  if (isObject(s.code)) { out.studentId = s.code.studentId; out.assignmentId = s.code.assignmentId; }
  return out;
}
const refusal = (s, why, more = {}) => ({ status: 'refused', ...base(s), why, ...more });

/* The roster snapshot as it is now: the object, or what the function gives. */
function snapshotNow(ctx) {
  const r = typeof ctx.roster === 'function' ? ctx.roster() : ctx.roster;
  return isObject(r) && Array.isArray(r.students) ? r : { classes: [], students: [] };
}

/* The record's filings as they are now, for (2) and (3). */
function filingsNow(ctx) {
  const block = ctx.store && typeof ctx.store.read === 'function' ? ctx.store.read() : null;
  return isObject(block) && Array.isArray(block.filings) ? block.filings : [];
}

export async function fileSections(sections, ctx) {
  if (!Array.isArray(sections)) throw new TypeError('fileSections: sections are an array, in page order');
  if (!isObject(ctx) || !isObject(ctx.google) || typeof ctx.google.uploadPdf !== 'function') {
    throw new TypeError('fileSections: ctx.google.uploadPdf is the adapter (core-contract.md § 2e)');
  }
  if (typeof ctx.sectionPdf !== 'function') throw new TypeError('fileSections: ctx.sectionPdf makes a section\'s PDF');
  if (typeof ctx.titleOf !== 'function') throw new TypeError('fileSections: ctx.titleOf is the assignment lookup (§ 2b)');
  if (typeof ctx.newId !== 'function') throw new TypeError('fileSections: ctx.newId makes the run\'s id (§ 2f)');
  sections.forEach((s, i) => {
    if (!isObject(s) || !Number.isInteger(s.from) || !Number.isInteger(s.to)) throw new TypeError(`fileSections: section ${i + 1} has no page range`);
  });

  /* Only a section the review judged ready, with a code, and the teacher confirmed, is filed. */
  const willFile = (s) => s.status === 'ready' && s.confirmed === true && isObject(s.code) && s.excluded !== true;
  const of = sections.filter(willFile).length;

  const runId = ctx.newId(RUN_ID_PREFIX);
  if (typeof runId !== 'string' || !runId) throw new TypeError('fileSections: ctx.newId gave no id');

  const answers = [];
  let stopped = '';
  let n = 0;
  for (let i = 0; i < sections.length; i++) {
    const s = sections[i];
    if (!willFile(s)) {
      answers.push(s.status === 'ready' && s.excluded !== true && isObject(s.code)
        ? refusal(s, 'not_confirmed')
        : refusal(s, 'unresolved', typeof s.reason === 'string' ? { reason: s.reason } : {}));
      continue;
    }
    if (stopped) { answers.push(refusal(s, 'not_attempted')); continue; }

    /* Everything about where it goes and what it is called is read NOW, at upload time. */
    const { studentId, assignmentId } = s.code;
    const student = snapshotNow(ctx).students.find((x) => isObject(x) && x.id === studentId);
    if (!student) { answers.push(refusal(s, 'unknown_student')); continue; }
    const title = ctx.titleOf(assignmentId);
    if (typeof title !== 'string' || !title.trim()) { answers.push(refusal(s, 'unknown_assignment')); continue; }
    let name;
    try {
      const number = suffixesFor(filingsNow(ctx), sections)[i];
      name = fileName(student, { title }, number ? number.suffix : '');
    } catch {
      answers.push(refusal(s, 'unknown_student'));
      continue;
    }
    const folderId = typeof student.folderId === 'string' && student.folderId ? student.folderId : null;
    if (!folderId) { answers.push(refusal(s, 'no_folder', { name })); continue; }

    let bytes;
    try {
      bytes = await ctx.sectionPdf(s.from, s.to);
    } catch {
      bytes = null;
    }
    if (!(bytes instanceof Uint8Array) || !bytes.length) { answers.push(refusal(s, 'pdf_failed', { name, folderId })); continue; }

    n++;
    if (typeof ctx.onProgress === 'function') ctx.onProgress({ n, of, from: s.from, to: s.to });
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
      answers.push({ status: 'filed', ...base(s), folderId, fileId: up.fileId, name });
      continue;
    }
    /* A yes with no file id says the upload happened and not which file: as uncertain as no answer. */
    const why = up && up.ok ? 'network' : up && FILE_REFUSALS.includes(up.reason) ? up.reason : 'upload_refused';
    answers.push(refusal(s, why, { name, folderId, ...(why === 'upload_refused' && up && Number.isInteger(up.status) ? { status: up.status } : {}) }));
    if (STOPS.has(why)) stopped = why;
  }

  const filed = answers.filter((a) => a.status === 'filed').length;
  return { runId, sections: answers, filed, refused: answers.length - filed, stopped };
}
