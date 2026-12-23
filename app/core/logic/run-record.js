/*
  The run record and its filings (WO-5.4): what filing a scan writes into the block (docs/data-model.md
  § Filings, § Runs), and how it is read back. Core, so the two shells cannot record a filing differently
  (core-contract.md § 3, the File row). core/logic/file-job.js decides WHEN each is written and awaits it;
  this file is what each write does, and nothing here waits, saves or reads a clock.

  ── THE WRITES ── (each is done to the block handed to store.update(fn), in one update)

    startRun(block, { id, at, scan, pagesScanned })
                                 the run, "filing", appended; the block's `v` and lists when it has none
    openUpload(block, runId, entry)
                                 an upload about to start, in the run's `open`:
                                 { studentId, assignmentId, pages, name, folderId }. One entry a section: a
                                 second for the same pages replaces the first
    recordFiling(block, runId, filing)
                                 the filing appended to `filings`, and the section's `open` entry removed:
                                 ONE update, so on disk an upload that may have landed is in one or the other
    refuseUpload(block, runId, refusal)
                                 { studentId, assignmentId, pages, why, status? } appended to the run's
                                 `refused`, and its `open` entry removed. ONLY FOR AN UPLOAD THAT CERTAINLY MADE
                                 NO FILE (file-job.js says which those are)
    closeUpload(block, runId, pages)
                                 the `open` entry removed, for an upload that never started
    finishRun(block, runId, { unresolved, pagesFiled, pagesUnresolved, keepOpen })
                                 the run's end: its totals and unresolved ranges. `open` keeps only the
                                 entries whose pages are in `keepOpen`, the uploads nobody can answer for.
                                 "done" when none is left; "filing" when one is, for WO-5.7 to settle

  Filings and runs are history: appended, never edited, but for the run's own completion in place
  (data-model.md § Conventions). A run's `refused`, `unresolved` and `open` are absent while they hold
  nothing (§ Conventions, "Absent is the default"). A write to a run the block does not hold throws: the
  file job looks first (hasRun()), because that block is another year's, or an older backup's.

  ── EVERY PAGE IS IN ONE PLACE ──

  Once a run has ended, each section of its scan is in exactly one of: `filings`, `unresolved`, `refused`,
  `open`. `pagesFiled` is the first's pages, `pagesUnresolved` the other three's, and they add up to
  `pagesScanned`.

  ── READING IT BACK ──

    hasRun(block, runId)       is the run in this block?
    blockProblem(block)        '' or 'record_unreadable': `runs` or `filings` is there and is not a list, so
                               nothing may be written over it (as print-record.js does)
    filingsOfRun(block, runId) the run's filings, in the order they landed
    openUploads(block, but)    every run's `open` entries: the uploads that may or may not be in a folder, which
                               count toward (2) (naming.js suffixFor()). `but` is { runId, pages }, the one
                               entry left out: the upload being named
    recordedAs(block, section, ownRuns, goingRun)
                               what the record already calls a section of this scan: { name, landed: true }
                               for its filing by one of `ownRuns` (a Set of run ids), { name, landed: false }
                               for its entry in the `open` of `goingRun`, the run going on now, or null
    interruptedRuns(block)     every run left "filing": [{ run, filings, scanned, filed, unfiled }], the page
                               counts from its filings, since a run cut short never wrote its totals. The
                               caller leaves out the run it is filing now

  Pure: no DOM, storage, network or library. Tested through the file job (tools/tests/file-job.test.mjs).
*/

import { BLOCK_VERSION } from './print-record.js';

export const RUN_ID_PREFIX = 'rn';
export const FILING_ID_PREFIX = 'fl';

const isObject = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
const samePages = (a, b) => Array.isArray(a) && Array.isArray(b) && a[0] === b[0] && a[1] === b[1];

function runIn(block, runId) {
  return isObject(block) && Array.isArray(block.runs) ? block.runs.find((r) => isObject(r) && r.id === runId) || null : null;
}
function theRun(block, runId) {
  const run = runIn(block, runId);
  if (!run) throw new Error('run-record: the block does not hold this run');
  return run;
}

export const hasRun = (block, runId) => runIn(block, runId) !== null;

export function blockProblem(block) {
  if (!isObject(block)) return '';
  const bad = (list) => list !== undefined && !Array.isArray(list);
  return bad(block.runs) || bad(block.filings) ? 'record_unreadable' : '';
}

/* ── the writes ────────────────────────────────────────────────────────────────────────────── */

export function startRun(block, { id, at, scan, pagesScanned }) {
  if (block.v === undefined) block.v = BLOCK_VERSION;
  if (!Array.isArray(block.filings)) block.filings = [];
  if (!Array.isArray(block.runs)) block.runs = [];
  block.runs.push({ id, at, status: 'filing', scan: { name: scan.name, bytes: scan.bytes, sha256: scan.sha256 }, pagesScanned });
}

function dropOpen(run, pages) {
  if (!Array.isArray(run.open)) return;
  run.open = run.open.filter((e) => !(isObject(e) && samePages(e.pages, pages)));
  if (!run.open.length) delete run.open;
}

export function openUpload(block, runId, { studentId, assignmentId, pages, name, folderId }) {
  const run = theRun(block, runId);
  dropOpen(run, pages);
  if (!Array.isArray(run.open)) run.open = [];
  run.open.push({ studentId, assignmentId, pages: [...pages], name, folderId });
}

export function recordFiling(block, runId, { id, studentId, assignmentId, folderId, fileId, name, pages }) {
  const run = theRun(block, runId);
  if (!Array.isArray(block.filings)) block.filings = [];
  block.filings.push({ id, run: runId, studentId, assignmentId, folderId, fileId, name, pages: [...pages] });
  dropOpen(run, pages);
}

export function refuseUpload(block, runId, { studentId, assignmentId, pages, why, status }) {
  const run = theRun(block, runId);
  if (!Array.isArray(run.refused)) run.refused = [];
  run.refused.push({ studentId, assignmentId, pages: [...pages], why, ...(Number.isInteger(status) ? { status } : {}) });
  dropOpen(run, pages);
}

export function closeUpload(block, runId, pages) {
  dropOpen(theRun(block, runId), pages);
}

export function finishRun(block, runId, { unresolved, pagesFiled, pagesUnresolved, keepOpen }) {
  const run = theRun(block, runId);
  if (Array.isArray(run.open)) {
    run.open = run.open.filter((e) => isObject(e) && keepOpen.some((p) => samePages(e.pages, p)));
    if (!run.open.length) delete run.open;
  }
  run.pagesFiled = pagesFiled;
  run.pagesUnresolved = pagesUnresolved;
  if (unresolved.length) run.unresolved = unresolved.map((u) => ({ ...u, pages: [...u.pages] }));
  run.status = run.open ? 'filing' : 'done';
}

/* ── reading it back ───────────────────────────────────────────────────────────────────────── */

export function filingsOfRun(block, runId) {
  return isObject(block) && Array.isArray(block.filings) ? block.filings.filter((f) => isObject(f) && f.run === runId) : [];
}

export function openUploads(block, but = {}) {
  if (!isObject(block) || !Array.isArray(block.runs)) return [];
  return block.runs.filter((r) => isObject(r) && Array.isArray(r.open)).flatMap((r) => r.open.filter((e) => isObject(e)
    && !(r.id === but.runId && samePages(e.pages, but.pages))));
}

export function recordedAs(block, section, ownRuns, goingRun = '') {
  if (!isObject(block) || !isObject(section) || !isObject(section.code)) return null;
  const isIt = (e) => isObject(e) && samePages(e.pages, [section.from, section.to])
    && e.studentId === section.code.studentId && e.assignmentId === section.code.assignmentId;
  const filing = ownRuns && Array.isArray(block.filings) ? block.filings.find((f) => isIt(f) && ownRuns.has(f.run)) : null;
  if (filing) return { name: filing.name, landed: true };
  const going = goingRun ? runIn(block, goingRun) : null;
  const entry = going && Array.isArray(going.open) ? going.open.find(isIt) : null;
  return entry ? { name: entry.name, landed: false } : null;
}

const pagesIn = (list) => list.reduce((n, e) => n + (Array.isArray(e.pages) ? e.pages[1] - e.pages[0] + 1 : 0), 0);

export function interruptedRuns(block) {
  if (!isObject(block) || !Array.isArray(block.runs)) return [];
  return block.runs.filter((r) => isObject(r) && r.status === 'filing').map((run) => {
    const filings = filingsOfRun(block, run.id);
    const filed = pagesIn(filings);
    return { run, filings, scanned: run.pagesScanned, filed, unfiled: run.pagesScanned - filed };
  });
}
