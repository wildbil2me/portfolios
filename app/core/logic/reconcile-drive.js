/*
  The record checked against Drive (WO-5.7): the filings and open uploads in the block, beside the filed PDFs Drive
  lists by their tags (app/google/find-filed.js). Core, so both shells read a disagreement the same way. It says what
  disagrees, and writes only when asked to, what the teacher confirmed.

  ── WHAT DISAGREES ──

    compare(block, files, { now, students, assignments })
      block    the core's block as it is now, or null
      files    findFiledFiles()'s list, WHOLE (it refuses rather than give a part of one)
      now      a timestamp, when the list was asked for; students, assignments   the open year's ids, arrays
      → { settled, missing, gone, waiting, unplaced, unseen }

    settled    an entry of a run's `open` whose answer is known: { runId, entry, file, landed, trashed }
                 landed: a file carries its run, student, assignment and pages. It becomes the entry's filing, in the
                   trash or not: a trashed file did land (`trashed`, and once it is a filing it is in `gone`)
                 not landed (`file` null): Drive has none, and the list can be believed (below). Closed as not uploaded
    missing    a file with no filing, to restore as one: { file, runId, studentId, assignmentId, pages }
    gone       a filing whose file is out of the folder: { filing, why }, 'trashed' or 'not_listed'. SHOWN, NEVER
               WRITTEN: a file put back from the trash would need a marker taken off again (data-model.md § Filings)
    waiting    an open entry nothing can be said of yet: { runId, entry, why }, 'recent', 'ahead' or 'account' (below)
    unplaced   a file that is shown and left alone: { file, why }
                 bad_tags            its tags are not five this app writes, or name pages its scan did not have
                 other_year          neither its run nor its assignment is this year's
                 unknown_assignment  its run is this year's and its assignment is not in this year
                 unknown_student     its assignment is this year's and its student is not in this year
                 trashed             in Drive's trash with no filing. Put back, it is offered as missing
                 second_copy         another file for pages already filed, or offered. One section is one filing
                 no_date             its run is not on record, and Drive gave no date to put it under
    unseen     how many filings are on record, when Drive lists NOTHING of this record's. Then `gone` is empty

  ── NO FILE IN THE LIST IS NOT ALWAYS NO FILE ──

  The app sees only what it made, under the Google account signed in. Signed in to another, every file is missing.
  And Google does not say how soon a new file is in its list. Closing an upload that did land would let its pages be
  filed twice, so an entry with no file is closed only when
    - THE LIST IS THIS RECORD'S: it has a file of the entry's own run; or, when that run filed nothing else, of any
      run or filing on record. Otherwise it waits, 'account'. (Not proof when one year was filed from two accounts:
      the record does not say which, and the screen says what account the list is for.)
    - THE UPLOAD IS NOT NEW: started LAG_MS or more before the list was asked for. Otherwise it waits, 'recent'.
      Stamped later than that (the computer's clock was set back since), it waits too, 'ahead', until the clock is
      LAG_MS past its stamp: how old it is cannot be known. A stamp that cannot be read waits as 'recent'.
  For the same reason a filing is called not listed, never deleted, and only when the list is this record's.

  ── WHICH YEAR ──

  The tags carry no year and the list is every file the app ever filed. A file is this year's when its run is on
  record, or its assignment is one of the year's: assignment ids are made at random, one year at a time, so another
  year's file has neither. To be restored it needs both a student and an assignment the year has.

  ── THE WRITE ──

    signatureOf(result)        what applying it would do, as a string: the same again, or the record has changed
    applyCheck(block, result, { newId, stampOf, now })
                               the settled entries and the missing files, in the block handed to store.update(fn). ONE
                               save. The caller compares again first and applies only a result with the same signature
                               (shell/file-check.js). `stampOf` turns Drive's date into a local timestamp
      → { filed, closed, restored }, counts

  A restored filing is dated `restored`: its name and folder are as Drive had them then. One whose run the record lost
  is filed under that run's id again, in a run with status "restored" (run-record.js restoreRun()).

  Pure: no DOM, storage, network or library. Tested in tools/tests/reconcile-drive.test.mjs.
*/

import { checkStudentId, checkAssignmentId } from './ids.js';
import { FILING_ID_PREFIX, hasRun, recordFiling, notUploaded, settleRun, restoreRun } from './run-record.js';

/* How old an upload must be before a list without it is believed. Google gives no figure; five minutes is ours. */
export const LAG_MS = 5 * 60 * 1000;

const isObject = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
const objects = (v) => (Array.isArray(v) ? v.filter(isObject) : []);
const isRange = (p) => Array.isArray(p) && p.length === 2 && p.every(Number.isInteger) && p[0] >= 1 && p[0] <= p[1];
const keyOf = (runId, pages) => JSON.stringify([runId, pages[0], pages[1]]);

/* A file's tags, checked (they are strings anyone's copy may carry), or null. */
function tagsOf(file) {
  const p = isObject(file.appProperties) ? file.appProperties : {};
  const legal = (check, id) => typeof id === 'string' && check(id).ok;
  /* A run's id is one of newId()'s: the student id's rule is its alphabet, with room to spare. */
  if (!legal(checkStudentId, p.studentId) || !legal(checkAssignmentId, p.assignmentId) || !legal(checkStudentId, p.runId)) return null;
  const m = /^([1-9]\d{0,4})-([1-9]\d{0,4})$/.exec(typeof p.pages === 'string' ? p.pages : '');
  const pages = m ? [Number(m[1]), Number(m[2])] : null;
  return isRange(pages) ? { runId: p.runId, studentId: p.studentId, assignmentId: p.assignmentId, pages } : null;
}

export function compare(block, files, { now, students = [], assignments = [] } = {}) {
  const filings = objects(isObject(block) ? block.filings : null);
  const runs = new Map(objects(isObject(block) ? block.runs : null).map((r) => [r.id, r]));
  const listed = new Map(files.map((f) => [f.id, f]));
  const tags = new Map(files.map((f) => [f.id, tagsOf(f)]));
  const recorded = new Set(filings.map((f) => f.fileId));
  const loose = files.filter((f) => !recorded.has(f.id));

  /* Whose list is it? The runs it has a file of, by the file's tag or by a filing. */
  const seenRuns = new Set([...tags.values()].filter(Boolean).map((t) => t.runId));
  for (const f of filings) if (listed.has(f.fileId)) seenRuns.add(f.run);
  const seen = [...seenRuns].some((id) => runs.has(id)) || filings.some((f) => listed.has(f.fileId));

  const settled = [];
  const waiting = [];
  const used = new Set();                                                       // files given to an open entry
  const taken = new Set(filings.filter((f) => isRange(f.pages)).map((f) => keyOf(f.run, f.pages)));   // sections with a place
  for (const run of runs.values()) {
    for (const entry of objects(run.open)) {
      if (!isRange(entry.pages)) continue;
      const key = keyOf(run.id, entry.pages);
      const its = loose.filter((f) => {
        const t = tags.get(f.id);
        return t && keyOf(t.runId, t.pages) === key && t.studentId === entry.studentId && t.assignmentId === entry.assignmentId;
      });
      const file = its.find((f) => !f.trashed) || its[0] || null;
      taken.add(key);
      if (file) {
        used.add(file.id);
        settled.push({ runId: run.id, entry, file, landed: true, trashed: file.trashed === true });
        continue;
      }
      const mine = filings.some((f) => f.run === run.id);
      const age = Date.parse(now) - Date.parse(entry.at || run.at);
      if (!(mine ? seenRuns.has(run.id) : seen)) waiting.push({ runId: run.id, entry, why: 'account' });
      else if (!(age >= LAG_MS)) waiting.push({ runId: run.id, entry, why: age < 0 ? 'ahead' : 'recent' });
      else settled.push({ runId: run.id, entry, file: null, landed: false, trashed: false });
    }
  }

  const missing = [];
  const unplaced = [];
  const studentIds = new Set(students);
  const assignmentIds = new Set(assignments);
  for (const file of loose) {
    if (used.has(file.id)) continue;
    const t = tags.get(file.id);
    const run = t ? runs.get(t.runId) : null;
    const why = !t || (run && Number.isInteger(run.pagesScanned) && t.pages[1] > run.pagesScanned) ? 'bad_tags'
      : !run && !assignmentIds.has(t.assignmentId) ? 'other_year'
        : !assignmentIds.has(t.assignmentId) ? 'unknown_assignment'
          : !studentIds.has(t.studentId) ? 'unknown_student'
            : file.trashed ? 'trashed'
              : taken.has(keyOf(t.runId, t.pages)) ? 'second_copy'
                : !run && Number.isNaN(Date.parse(file.createdTime)) ? 'no_date' : '';
    if (why) { unplaced.push({ file, why }); continue; }
    taken.add(keyOf(t.runId, t.pages));
    missing.push({ file, ...t });
  }

  const gone = [];
  for (const filing of filings) {
    const file = listed.get(filing.fileId);
    if (file ? file.trashed : seen) gone.push({ filing, why: file ? 'trashed' : 'not_listed' });
  }
  return { settled, missing, gone, waiting, unplaced, unseen: seen ? 0 : filings.length };
}

export function signatureOf({ settled, missing }) {
  return JSON.stringify([settled.map((s) => [s.runId, s.entry.pages, s.file ? s.file.id : null]), missing.map((m) => m.file.id)]);
}

export function applyCheck(block, { settled, missing }, { newId, stampOf, now }) {
  const touched = new Set();
  for (const { runId, entry, file, landed } of settled) {
    const { studentId, assignmentId, folderId, name, pages } = entry;
    if (landed) recordFiling(block, runId, { id: newId(FILING_ID_PREFIX), studentId, assignmentId, folderId, fileId: file.id, name, pages });
    else notUploaded(block, runId, entry);
    touched.add(runId);
  }
  /* A lost run is dated by the first of its files to reach Drive. */
  const first = new Map();
  for (const { runId, file } of missing) {
    const t = Date.parse(file.createdTime);
    if (!(first.has(runId) && first.get(runId) <= t)) first.set(runId, t);
  }
  for (const { file, runId, studentId, assignmentId, pages } of missing) {
    if (!hasRun(block, runId)) restoreRun(block, { id: runId, at: stampOf(first.get(runId)) });
    recordFiling(block, runId, {
      id: newId(FILING_ID_PREFIX), studentId, assignmentId, folderId: (file.parents || [])[0], fileId: file.id, name: file.name, pages, restored: now,
    });
    touched.add(runId);
  }
  for (const id of touched) settleRun(block, id);
  return { filed: settled.filter((s) => s.landed).length, closed: settled.filter((s) => !s.landed).length, restored: missing.length };
}
