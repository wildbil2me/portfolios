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
                                 { studentId, assignmentId, pages, name, folderId, at }, `at` when it was about to
                                 start (WO-5.7 waits a little before it believes no file was made). One entry a
                                 section: a second for the same pages replaces the first
    recordFiling(block, runId, filing)
                                 the filing appended to `filings`, and the section's `open` entry removed:
                                 ONE update, so on disk an upload that may have landed is in one or the other.
                                 `restored` (WO-5.7) when it is written from Drive's list, and `folderId` left
                                 out when Drive did not say. A `not_uploaded` entry for its pages goes too: it did
                                 land after all. The totals of a run that has ended follow
    refuseUpload(block, runId, refusal)
                                 { studentId, assignmentId, pages, why, status? } appended to the run's
                                 `refused`, and its `open` entry removed. ONLY FOR AN UPLOAD THAT CERTAINLY MADE
                                 NO FILE (file-job.js says which those are)
    closeUpload(block, runId, pages)
                                 the `open` entry removed, for an upload that never started
    resumeRun(block, runId, at)  a run cut short gone on with (WO-5.8): `at` appended to its `resumed`
    finishRun(block, runId, { unresolved, keepOpen })
                                 the run's end: its unresolved ranges, and its totals, counted from its filings.
                                 `open` keeps only the
                                 entries whose pages are in `keepOpen`, the uploads nobody can answer for.
                                 "done" when none is left; "filing" when one is, for WO-5.7 to settle.
                                 Each page goes in ONE list, the last thing that happened to it: a section refused
                                 before the run was cut short, and filed once it went on, is in `filings` alone
    endTakenOver(block, runId)   run `runId`, resumed, has ended: every OTHER run of its scan that was cut short ends
                                 with it, its pages in no list 'taken_over', since `runId` now says what became of
                                 them. One with an upload in doubt keeps it, and stays "filing" until it is settled

  Checking against Drive (WO-5.7, core/logic/reconcile-drive.js) does three more:

    notUploaded(block, runId, entry)
                                 an `open` entry Drive has no file for: out of `open`, into the run's
                                 `unresolved` as 'not_uploaded', so its pages stay in one place
    settleRun(block, runId)      a run left "filing" whose last open upload has been settled: "done" when it had
                                 reached its end, or when every page is filed. A run CUT SHORT with pages in no list
                                 STAYS "filing": it is still shown as cut short, and can be gone on with (WO-5.8)
    restoreRun(block, { id, at })
                                 a run the record lost, for the filings restored to it: "restored", with `at`
                                 when its first file reached Drive. No scan and no page totals: Drive does not know
                                 them, and nothing here makes them up

  Filings and runs are history: appended, never edited, but for the run's own completion in place, which settling
  its open uploads is part of (data-model.md § Conventions, § Runs). A run's `refused`, `unresolved` and `open` are absent while they hold
  nothing (§ Conventions, "Absent is the default"). A write to a run the block does not hold throws: the
  file job looks first (hasRun()), because that block is another year's, or an older backup's.

  ── EVERY PAGE IS IN ONE PLACE ──

  Once a run has ended, each section of its scan is in exactly one of: `filings`, `unresolved`, `refused`,
  `open`. `pagesFiled` is the first's pages, `pagesUnresolved` the other three's, and they add up to
  `pagesScanned`.

  ── READING IT BACK ──

    hasRun(block, runId)       is the run in this block?
    isGoing(block, runId)      is it there and not ended? The file job writes to no other: a run settled from
                               another window while this one was paused has ended (WO-5.7)
    resumeMark(block, runId)   which resumption of the run this is, as a string. A job writes only while it is the
                               one it began under, so a window whose paused run another window went on with can
                               never go on with it too (WO-5.8)
    hasTotals(run)             has the run reached its end? One cut short has not
    blockProblem(block)        '' or 'record_unreadable': `runs` or `filings` is there and is not a list, so
                               nothing may be written over it (as print-record.js does)
    filingsOfRun(block, runId) the run's filings, in the order they landed
    openUploads(block, but)    every run's `open` entries: the uploads that may or may not be in a folder, which
                               count toward (2) (naming.js suffixFor()). `but` is { runId, pages }, the one
                               entry left out: the upload being named
    recordedAs(block, section, ownRuns, goingRun)
                               what the record already calls a section of this scan: { name, landed: true }
                               for its newest filing by one of `ownRuns` (a Set of run ids), { name, landed: false }
                               for its entry in the `open` of `goingRun`, the run going on now, or null
    interruptedRuns(block)     every run left "filing": [{ run, filings, others, doubtful, scanned, filed, unfiled,
                               elsewhere, unknown, ended }], the page counts from its filings, since a run cut short never
                               wrote its totals. `others` is what OTHER runs of the same scan (the same SHA-256)
                               filed of the pages this one did not, a refused section filed again among them
                               (WO-5.6), and `elsewhere` their pages, which are in `unfiled` too: whoever is told
                               to file the rest must be told these are not in it. `doubtful` is the uploads
                               those runs left in `open`, filed by no run since: not safe to file again either.
                               `unknown`: a page of this scan may be filed and no filing says so. `ended`: the run
                               reached its end, and only its uploads in doubt keep it here (WO-5.8).
                               The caller leaves out the runs it is showing already

  What the record says of a scan chosen again, by its pages, is scan-record.js's (WO-5.8).

  Pure: no DOM, storage, network or library. Tested through the file job (tools/tests/file-job.test.mjs).
*/

import { BLOCK_VERSION } from './print-record.js';

export const RUN_ID_PREFIX = 'rn';
export const FILING_ID_PREFIX = 'fl';

const isObject = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
const overlap = (a, b) => Array.isArray(a.pages) && a.pages[0] <= b.pages[1] && a.pages[1] >= b.pages[0];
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
export function isGoing(block, runId) {
  const run = runIn(block, runId);
  return run !== null && run.status === 'filing';
}

/* Which resumption of this run the block holds. */
export function resumeMark(block, runId) {
  const run = runIn(block, runId);
  return run ? JSON.stringify(run.resumed || []) : '';
}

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

export function openUpload(block, runId, { studentId, assignmentId, pages, name, folderId, at }) {
  const run = theRun(block, runId);
  dropOpen(run, pages);
  if (!Array.isArray(run.open)) run.open = [];
  run.open.push({ studentId, assignmentId, pages: [...pages], name, folderId, ...(at ? { at } : {}) });
}

const isNotUploaded = (u) => isObject(u) && u.reason === 'not_uploaded';
/* Has the run reached its end, and written its totals? One cut short has not. */
export const hasTotals = (run) => Number.isInteger(run.pagesFiled) && Number.isInteger(run.pagesUnresolved);

export function recordFiling(block, runId, { id, studentId, assignmentId, folderId, fileId, name, pages, at, restored }) {
  const run = theRun(block, runId);
  if (!Array.isArray(block.filings)) block.filings = [];
  block.filings.push({ id, run: runId, studentId, assignmentId, ...(folderId ? { folderId } : {}), fileId, name, pages: [...pages],
    ...(at ? { at } : {}), ...(restored ? { restored } : {}) });
  const isIt = (e) => isObject(e) && samePages(e.pages, pages);
  const unfiled = (Array.isArray(run.open) && run.open.some(isIt))
    || (Array.isArray(run.unresolved) && run.unresolved.some((u) => isNotUploaded(u) && isIt(u)));
  dropOpen(run, pages);
  if (Array.isArray(run.unresolved)) {
    run.unresolved = run.unresolved.filter((u) => !(isNotUploaded(u) && isIt(u)));
    if (!run.unresolved.length) delete run.unresolved;
  }
  /* Refused before the run was cut short, and filed now it goes on. A run that has ended is never edited so. */
  if (!hasTotals(run) && Array.isArray(run.refused)) {
    run.refused = run.refused.filter((e) => !overlap(e, { pages }));
    if (!run.refused.length) delete run.refused;
  }
  if (unfiled && hasTotals(run)) {
    const n = pages[1] - pages[0] + 1;
    run.pagesFiled += n;
    run.pagesUnresolved -= n;
  }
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

export function notUploaded(block, runId, { studentId, assignmentId, pages }) {
  const run = theRun(block, runId);
  dropOpen(run, pages);
  if (!Array.isArray(run.unresolved)) run.unresolved = [];
  run.unresolved.push({ pages: [...pages], reason: 'not_uploaded', studentId, assignmentId });
}

export function settleRun(block, runId) {
  const run = theRun(block, runId);
  if (run.status !== 'filing' || run.open) return;
  if (!hasTotals(run)) {
    if (pagesIn(filingsOfRun(block, runId)) !== run.pagesScanned) return;
    run.pagesFiled = run.pagesScanned;
    run.pagesUnresolved = 0;
  }
  run.status = 'done';
}

export function restoreRun(block, { id, at }) {
  if (block.v === undefined) block.v = BLOCK_VERSION;
  if (!Array.isArray(block.filings)) block.filings = [];
  if (!Array.isArray(block.runs)) block.runs = [];
  block.runs.push({ id, at, status: 'restored' });
}

export function resumeRun(block, runId, at) {
  const run = theRun(block, runId);
  run.resumed = (Array.isArray(run.resumed) ? run.resumed : []).concat(at);
}

export function finishRun(block, runId, { unresolved, keepOpen }) {
  const run = theRun(block, runId);
  if (Array.isArray(run.open)) run.open = run.open.filter((e) => isObject(e) && keepOpen.some((p) => samePages(e.pages, p)));
  complete(block, run, unresolved);
}

export function endTakenOver(block, runId) {
  const by = theRun(block, runId);
  for (const run of block.runs) {
    if (!isObject(run) || run === by || run.status !== 'filing' || hasTotals(run) || !Number.isInteger(run.pagesScanned)) continue;
    if (!run.scan || !by.scan || run.scan.sha256 !== by.scan.sha256) continue;
    complete(block, run, run.pagesScanned ? [{ pages: [1, run.pagesScanned], reason: 'taken_over' }] : []);
  }
}

/* The run's lists and totals at its end, every page in one of them. From the record, not the job's own count: an upload
   settled from another window while this run was paused is in `filings` or 'not_uploaded' already (WO-5.7). `rest` is
   what became of the sections that reached no upload: of each, the pages no other list has. */
function complete(block, run, rest) {
  const taken = new Set(filingsOfRun(block, run.id).concat(Array.isArray(run.open) ? run.open : []).flatMap(pagesOf));
  /* The newest entry for a page is the one that counts, so each list is read from its end. */
  const still = (list) => (Array.isArray(list) ? list : []).filter(isObject).reverse().filter((e) => {
    if (pagesOf(e).some((p) => taken.has(p))) return false;
    for (const p of pagesOf(e)) taken.add(p);
    return true;
  }).reverse();
  const refused = still(run.refused);
  const unresolved = still(run.unresolved);
  for (const u of rest) {
    let from = 0;
    for (let p = u.pages[0]; p <= u.pages[1] + 1; p++) {
      const free = p <= u.pages[1] && !taken.has(p);
      if (free) { taken.add(p); if (!from) from = p; }
      else if (from) { unresolved.push({ ...u, pages: [from, p - 1] }); from = 0; }
    }
  }
  for (const [key, list] of [['unresolved', unresolved], ['refused', refused], ['open', run.open || []]]) {
    if (list.length) run[key] = list; else delete run[key];
  }
  run.pagesFiled = pagesIn(filingsOfRun(block, run.id));
  run.pagesUnresolved = run.pagesScanned - run.pagesFiled;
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
  const filing = ownRuns && Array.isArray(block.filings) ? block.filings.filter((f) => isIt(f) && ownRuns.has(f.run)).pop() : null;
  if (filing) return { name: filing.name, landed: true };
  const going = goingRun ? runIn(block, goingRun) : null;
  const entry = going && Array.isArray(going.open) ? going.open.find(isIt) : null;
  return entry ? { name: entry.name, landed: false } : null;
}

const pagesOf = (e) => (Array.isArray(e.pages) ? Array.from({ length: e.pages[1] - e.pages[0] + 1 }, (_, k) => e.pages[0] + k) : []);
const pagesIn = (list) => list.reduce((n, e) => n + (Array.isArray(e.pages) ? e.pages[1] - e.pages[0] + 1 : 0), 0);

export function interruptedRuns(block) {
  if (!isObject(block) || !Array.isArray(block.runs)) return [];
  return block.runs.filter((r) => isObject(r) && r.status === 'filing').map((run) => {
    const filings = filingsOfRun(block, run.id);
    const filed = pagesIn(filings);
    const same = new Set(block.runs.filter((r) => isObject(r) && r !== run && r.scan && run.scan && r.scan.sha256 === run.scan.sha256).map((r) => r.id));
    const seen = new Set(filings.flatMap(pagesOf));
    const mine = seen.size;
    const others = (Array.isArray(block.filings) ? block.filings : []).filter((f) => {
      if (!isObject(f) || !same.has(f.run) || pagesOf(f).every((p) => seen.has(p))) return false;
      for (const p of pagesOf(f)) seen.add(p);
      return true;
    });
    /* Uploads other runs of this scan left in doubt: not this run's own, and not filed since. */
    const held = new Set((Array.isArray(run.open) ? run.open : []).filter(isObject).flatMap(pagesOf));
    const doubtful = block.runs.filter((r) => isObject(r) && same.has(r.id)).flatMap((r) => (Array.isArray(r.open) ? r.open : []))
      .filter((e) => isObject(e) && pagesOf(e).some((p) => !seen.has(p) && !held.has(p)));
    return { run, filings, others, doubtful, scanned: run.pagesScanned, filed, unfiled: run.pagesScanned - filed, elsewhere: seen.size - mine,
      unknown: doubtful.length > 0 || [...held].some((p) => !seen.has(p)), ended: hasTotals(run) };
  });
}
