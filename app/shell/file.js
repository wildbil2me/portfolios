/*
  The File screen (WO-4.7): drop a scanned PDF, or choose it; every page is read, with the page being read
  said as it goes; then the review (file-review.js), where every section shows whose it is, what it will be
  called and what the app was unsure of, and each ready one is confirmed; then File N confirmed sections
  (WO-5.2, file-send.js, which says on which hosts it works). Each filing is recorded as it lands
  (WO-5.4), and a run cut short is shown here on the next load, scan or no scan. At the foot of the screen, Check
  against Drive (WO-5.7, file-check.js) compares the record with the files themselves. Before it, Filing reports
  (WO-5.9, file-report.js): every run on record, scan or no scan, with what it did; the one just ended opens by itself.

  ── READING ──

  The scan is read in this browser with the vendored libraries (libs.js loadPdfLibs(), which only the
  Print and File screens call) by core/pdf/read-scan.js readScan(): every page through the code's corner,
  then, only when fewer covers were found than expected, the pages with no code whole (WO-4.2). Its
  `expected` is file-review.js expectedCovers(): the covers printed and not yet filed for the assignment
  printed most recently (for the class open on the tabs, or on All classes for the year), from the record.
  While it reads, the screen's line says which page of how many, on which pass.

  MEMORY IS THE REAL LIMIT (the phase's rule). Nothing is rendered here: the thumbnails are copied, small,
  from the drawing readScan() already makes of each page for its grey levels (its onThumbnail, WO-4.7),
  into one small canvas a page, THUMB_PX wide (about 40 KB each, 8 MB for a 200-page stack). Of each
  page only that canvas and pageOf()'s two facts are kept; the scan's bytes and every page's histogram
  are let go when the read ends, after the name blocks of any covers seen but not read are cut out of
  them (WO-4.8). A second scan replaces the first, thumbnails, crops, changes and all.
  FILING NEEDS THE PAGES AGAIN (WO-5.2), and they are NOT kept: what is kept is the File the teacher
  chose (scan.file), with its size and date. A File from a file input or a drop is the browser's handle
  on the file on disk, not a copy of its bytes in memory, so keeping it costs nothing here; file-send.js
  reads the bytes again on the tap of File, once, and lets them go when the run ends. A file moved,
  changed or of another page count by then is refused by name before anything is sent. (Keeping the
  bytes instead would hold a 50 MB stack for as long as the review is open; asking the teacher to choose
  the file again would be a second step that could pick the wrong scan.)

  ── WRITES AND SENDS NOTHING BUT THE FILING ──

  Reading and reviewing never write the year document, the store or anything else (core-contract.md § 3:
  a split and a review write nothing): this file reads the store (getDoc(), editState()) and never writes it. The
  scan is a file the teacher chose, read in the page; reading and reviewing send nothing to Google or
  anywhere else. The one way out of this page is File N confirmed sections (WO-5.2): this file imports
  nothing from app/google/, auth.js or picker.js itself, and reaches Google only through file-send.js,
  which asks for the token, opens the Picker and uploads, and file-check.js, which lists what was filed; its only other loads are the vendored libraries, from this site
  (tools/tests/file-review.test.mjs holds both). Filing (WO-5.4) and recording what a check found (WO-5.7) are the
  screen's two writes, made by the core through those two files, and both are on edit-strip.js's WRITE_CONTROLS.
  Confirm and Confirm all ready are held in this page,
  as the Print screen's ticks are: not written, so not on edit-strip.js's WRITE_CONTROLS, and a read-only
  window may use them. A reload forgets the scan and every confirmation.

  ── WHERE THE SCAN IS KEPT: IN THIS PAGE, PER YEAR ──

  One scan per open year document (its docId), whatever class is on the tabs: a scan may hold any mix of
  classes. It is judged afresh against the year on every paint (file-review.js judgeScan(), pure and
  cheap), so a folder set on the Roster screen meanwhile takes a no_folder hold away without reading the
  scan again. A confirmation is kept by the section's first page, and counts only while that section is
  ready.
  CONFIRM ALL READY LEAVES THE ⚠ LONG ONES (WO-4.16): another student's pages may be inside one, so each takes its own
  Confirm. A section's norm is worked out afresh too, so a split, an assign or an exclude elsewhere can turn a section
  long after the sweep ticked it. scan.swept says which ticks were the sweep's, and paintFile() takes such a one back;
  a tick made by hand stays. FILE ALL N REFUSED SECTIONS AGAIN LEAVES THEM TOO (WO-5.12), swept or not the first time:
  file-review.js inAgain() picks what it sends and counts the number on it, and each long one takes its own File again.

  ── THE ARITHMETIC, ON EVERY PAINT (WO-4.6) ──

  Every paint takes its rows and its sum from one call, file-review.js reviewOf(), so the line over the
  tiles, "64 pages ready + 6 unresolved = 70 scanned", is always the sum of the sections drawn under it,
  recomputed every time anything is drawn: a folder set meanwhile, a confirmation, and every change to a
  section WO-4.8 will add, since each ends in paintFile(). The scanned figure is the PDF's own page count.
  Should the pages ever not add up (tally() throws: a bug), the review is not drawn at all; the danger
  callout says so in its place, and the read's announcement says it too.

  ── THE REVIEW'S CHANGES (WO-4.8) ──

  Split a section at a page, assign a held one to a student, exclude one, and Not a cover: each is
  core/logic/review.js's, done on the sections as the teacher has them (scan.split, null until the first
  change), held in this page and never written, then judged again by WO-4.5's rules and summed on the
  paint that ends it. A cover seen but not read has its name block cut out of the scan while it is read
  (core/pdf/name-crop.js, only those pages, into one canvas), so the review can show whose it is. The
  section below says more.

  The hooks (shell.js's listeners): data-scan-file (the file input, `change`), data-scan-drop (the drop
  target), data-review-confirm="<first page>" (a section's Confirm, a toggle), data-review-confirm-all
  (Confirm all ready), and WO-4.8's data-review-split-open, data-review-split, data-review-assign-open,
  data-review-pick with data-review-choice, data-review-exclude, data-review-not-cover, WO-4.14's
  data-review-keep-both and data-review-hold-both, WO-4.15's data-review-assignment with
  data-review-assignment-choice (clicks) and data-review-search (the search's `input`), and WO-5.2's
  data-file-send (File N confirmed sections, fileConfirmed() below, straight from the listener: it may
  ask for a sign-in), and WO-5.6's, straight from the listener for the same reason: data-file-again="<first
  page>" or "all" (fileAgain()), data-file-pick-folder="<first page>" (pickRefusedFolder()), data-file-resume
  (resumeFiling()) and data-file-stop (stopFiling()); WO-5.8's data-file-twice-open="<first page>" (toggleTwice()) and
  data-file-twice (fileTwice(), straight from the listener too); and WO-5.7's data-drive-check (checkDrive(), straight from the
  listener too), data-drive-record (recordDriveCheck()) and data-drive-close (closeDriveCheck()); and WO-5.9's data-report-open="<run id>"
  (toggleRunReport()), data-report-download (downloadRunReport()) and data-report-all (showAllRunReports()).

  WHAT FILING LEFT (WO-5.6). scan.outcomes holds, by first page, what became of each section sent (core/logic/
  after-filing.js), and every paint lays it over the review. A section filed, or that may be, is locked and never
  sent again by File N confirmed sections; one refused is held and can be. While a run is going on or paused the
  whole review is locked, so the sections it was handed stay the ones on the screen; ending it unlocks them, and
  File N confirmed sections then files whatever is confirmed and not filed yet.

  THE SAME SCAN CHOSEN AGAIN (WO-5.8). Its SHA-256 is taken as it is read, before the bytes go, and every paint asks the
  record what this scan's runs did with its pages (file-review.js reviewOf(), core/logic/scan-record.js). So what any
  run filed is locked whether the run ended or was cut short, whatever the file is called now, and the lock follows the
  record when a check, a restore or another window changes it. The sections cut to fit the record are kept as
  scan.split, so one a check then unlocks stays as it was cut. File N confirmed sections goes on with a run cut short
  (file-send.js); a filed section goes out a second time only from its own row (fileTwice()).

  WHICH ASSIGNMENT, IN A MIXED SCAN (WO-4.15). A held section with no code of its own, in a scan whose
  codes name two or more assignments, is filed under the assignment the teacher chooses in its panel
  (file-review.js assignChoices()), never its neighbour's. The choice is kept by the section's first page
  in scan.chosen, in this page only, like everything else here, and is forgotten when that section
  changes (a split, an assign, an exclusion: changed() below), so a section is never assigned under a
  choice made for other pages.
*/

import { loadPdfLibs } from './libs.js';
import { readScan } from '../core/pdf/read-scan.js';
import { cropNameBlocks } from '../core/pdf/name-crop.js';
import { splitAt, merge, assign, exclude, keepBoth, holdBoth } from '../core/logic/review.js';
import { outcomeOf, settleOutcomes } from '../core/logic/after-filing.js';
import { filingsOfRun } from '../core/logic/run-record.js';
import { scanRuns, cutShortRun } from '../core/logic/scan-record.js';
import { announce } from './live-region.js';
import {
  pageOf, reviewOf, reviewCounts, sumWords, sumProblemWords, expectedCovers, paintReview, rangeWords, inSweep, longLeft, longLeftWords,
  inAgain, longRefused, longRefusedWords, assignChoices, paintChoices,
} from './file-review.js';
import {
  runFiling, resumeCheck, pickOne, paintFiling, paintInterrupted, resultWords, startProblemWords, sendWords,
  hereAllowsFiling, hereIsTest, pausedWords, resumeProblemWords, pickProblemWords, scanSha256,
} from './file-send.js';
import { askDrive, recordCheck, closeCheck, paintCheck, checkBtn } from './file-check.js';
import { paintReports, openReport, toggleReport, showAllReports, downloadReport } from './file-report.js';

const IDS = Object.freeze({
  body: 'fileBody',
  drop: 'scanDrop',
  input: 'scanFile',
  line: 'scanStatus',
  problem: 'scanProblem',
  review: 'scanReview',
  sum: 'scanSum',
  stats: 'scanStats',
  status: 'reviewStatus',
  all: 'reviewConfirmAll',
  list: 'reviewList',
});

/* The filing block under the review (WO-5.2), drawn by file-send.js paintFiling(). */
const SEND_IDS = Object.freeze({
  button: 'fileSendBtn',
  test: 'fileSendTest',
  line: 'fileSendStatus',
  result: 'fileSendResult',
});

/* The runs cut short (WO-5.4), drawn by file-send.js paintInterrupted(). */
const INTERRUPTED_ID = 'fileInterrupted';

/* Check against Drive (WO-5.7), drawn by file-check.js paintCheck(). */
const CHECK_IDS = Object.freeze({ button: 'driveCheckBtn', line: 'driveCheckStatus', result: 'driveCheckResult' });

/* Filing reports (WO-5.9), drawn by file-report.js paintReports(). */
const REPORT_IDS = Object.freeze({ list: 'reportList', line: 'reportStatus', all: 'reportAll' });

/* A thumbnail's width in canvas pixels: twice the 40 px it is shown at, for a sharp screen. */
export const THUMB_PX = 80;

const $ = (id) => document.getElementById(id);

/* The scan per year, by yearKeyOf(). Memory only: see the header. */
const scans = new Map();

function yearKeyOf(store) {
  const doc = store && typeof store.getDoc === 'function' ? store.getDoc() : null;
  return doc ? String(doc.docId || doc.year || '') : '';
}

/* The scan this year holds, or null. */
export function scanFor(store) {
  const key = yearKeyOf(store);
  return (key && scans.get(key)) || null;
}

/* ── words ─────────────────────────────────────────────────────────────────────────────────── */

const seconds = (ms) => Math.max(1, Math.round(ms / 1000));
const plural = (n, one, many) => n + ' ' + (n === 1 ? one : many);

/* The line while reading, from readScan()'s onProgress: { pass, page, n, of }. */
export function progressWords(name, p) {
  if (!p) return 'Opening ' + name + '…';
  if (p.pass === 'names') {
    return 'Cutting out the name on ' + plural(p.of, 'cover sheet', 'cover sheets') + ' whose code could not be read…';
  }
  if (p.pass === 'deep') {
    return 'Fewer cover sheets were found than were printed, so each page with no code is read whole: page '
      + p.page + ', ' + p.n + ' of ' + p.of + '…';
  }
  return 'Reading page ' + p.n + ' of ' + p.of + '…';
}

/* What the scan was read against: the covers expected, and for what. */
export function expectedWords(info) {
  if (!info || !info.expected) {
    return 'No cover sheet printed and not yet filed is on record here, so only the corner of each page, where the code is, is read.';
  }
  return 'Expecting up to ' + plural(info.expected, 'cover sheet', 'cover sheets')
    + (info.title ? ' for ' + info.title : '') + ', printed and not yet filed.';
}

/* The line once the scan is read. */
export function doneWords(scan) {
  return 'Read ' + scan.name + ': ' + plural(scan.pages.length, 'page', 'pages') + ' in '
    + plural(seconds(scan.ms), 'second', 'seconds') + '. ' + expectedWords(scan.expected);
}

/* What a failure says, by what failed. */
export function problemWords(reason, detail) {
  if (reason === 'not_pdf') return 'That file is not a PDF, so nothing was read. Choose the PDF the copier saved the scan as.';
  if (reason === 'several') return detail + ' files were dropped. Drop one scanned PDF at a time.';
  if (reason === 'libraries') return 'The PDF reader did not load, so nothing was read. ' + (detail || '') + ' Reload the page and try again.';
  return 'The scan could not be read: ' + (detail || 'the PDF may be damaged') + '. Nothing was saved. Choose the file again, or ask the copier for a new scan.';
}

/* ── the screen ────────────────────────────────────────────────────────────────────────────── */

function callout(message) {
  const box = $(IDS.problem);
  if (!box) return;
  box.textContent = '';
  box.classList.toggle('hidden', !message);
  if (!message) return;
  const sign = document.createElement('span');
  sign.className = 'pf-callout-glyph';
  sign.setAttribute('aria-hidden', 'true');
  sign.textContent = '✕';
  const p = document.createElement('p');
  p.textContent = message;
  box.append(sign, p);
}

/* The review of a read scan, judged against the year as it is now: its rows and its sum (reviewOf()).
   `outcomes` is what filing left on it: all of it, unless a section is being filed again.
   When the record had a section cut otherwise than it was (WO-5.8), the cut is kept, and what was confirmed or chosen for a
   section that changed is forgotten, as after any change (changed()). */
function reviewFor(store, scan, outcomes = scan.outcomes) {
  const review = reviewOf(scan.pages, store.getDoc(), scan.split, runsNow(store, scan), busyFiling(scan) ? scan.filing.runId : '', outcomes, scan.sha256);
  if (scan.split !== review.split) {
    const was = new Map((scan.split || []).map((s) => [s.from, s]));
    for (const s of review.split) if (was.get(s.from) === s) was.delete(s.from);
    for (const k of was.keys()) forgetSection(scan, k);
    scan.split = review.split;
  }
  return review;
}
/* What was said of section `k` before it changed. A refusal was of the section as it was; what is filed, or may be, stays
   so whatever its copies do. */
function forgetSection(scan, k) {
  scan.confirmed.delete(k);
  scan.swept.delete(k);
  scan.chosen.delete(k);
  if (scan.outcomes.has(k) && scan.outcomes.get(k).kind === 'refused') scan.outcomes.delete(k);
}
const rowsOf = (store, scan) => reviewFor(store, scan).rows;
const blockNow = (store) => { const doc = store.getDoc(); return (doc && doc.portfolios) || null; };
/* The ids of this scan's runs: this page's, and every one on record with its SHA-256. */
const runsNow = (store, scan) => new Set([...scan.runs, ...scanRuns(blockNow(store), scan.sha256)]);
/* The run of this scan that File N confirmed sections would go on with, or null. */
const cutShortNow = (store, scan) => cutShortRun(blockNow(store), scan.sha256, scan.pages.length);

/*
  The screen, for the open year. Called on every paint of shell.js. `classId` is not needed to draw: the
  scan is the year's, whatever class is on the tabs.
*/
export function paintFile(store) {
  const scan = scanFor(store);
  const reading = !!(scan && scan.status === 'reading');
  const input = $(IDS.input);
  /* No other scan is read while one is read, or while one is being filed (WO-5.2). */
  if (input) input.disabled = reading || busyFiling(scan);
  paintCheck(CHECK_IDS, store, { allowed: filingHere(), editing: editingHere(store), busy: busyFiling(scan) });
  paintReports(REPORT_IDS, store, reportOpts(store));
  /* A section held as "may be filed" follows the record once a check has settled it (WO-5.7). */
  if (scan && scan.outcomes) scan.outcomes = settleOutcomes(scan.outcomes, blockNow(store), runsNow(store, scan));
  paintInterrupted(INTERRUPTED_ID, store, (scan && scan.runs) || undefined,
    () => checkBtn('Check against Drive', 'data-drive-check', !($(CHECK_IDS.button) || {}).disabled),
    scan && scan.status === 'done' ? { name: scan.name, sha256: scan.sha256, pages: scan.pages.length } : null);
  const body = $(IDS.body);
  if (body) body.setAttribute('aria-busy', reading ? 'true' : 'false');
  const box = $(IDS.review);

  const line = $(IDS.line);
  if (line) {
    line.textContent = !scan ? 'Nothing read yet. A scan is read on this computer, page by page; nothing is sent anywhere.'
      : reading ? progressWords(scan.name, scan.progress)
        : scan.status === 'done' ? doneWords(scan) : '';
  }
  const done = !!(scan && scan.status === 'done');
  const review = done ? reviewFor(store, scan) : null;
  /* The pages do not add up (tally() threw): the review is not drawn, and the callout says why. */
  const lost = !!(review && review.problem);
  callout(scan && scan.status === 'failed' ? scan.problem : lost ? sumProblemWords(review.problem) : '');
  if (box) box.classList.toggle('hidden', !done || lost);
  if (!done || lost) return null;

  const rows = review.rows;
  /* A confirmation counts only while its section is ready and not filed: one that is held now, or in its folder,
     is forgotten, so scan.confirmed is what File N confirmed sections would send. So is one that only Confirm all ready
     ticked and that has turned long since (WO-4.16, in the header). */
  const ready = new Map(rows.filter((r) => r.ready && !r.filed).map((r) => [r.key, r]));
  for (const key of [...scan.confirmed]) {
    const row = ready.get(key);
    if (row && !(row.long && scan.swept.has(key))) continue;
    scan.confirmed.delete(key);
    scan.swept.delete(key);
  }
  paintReview(IDS, rows, reviewCounts(rows, review.sum), scan.confirmed, scan.thumbs, uiFor(store, scan, review));
  paintSend(store, scan, rows);
  return rows;
}

/*
  The filing block (WO-5.2), and which button is the panel's one .primary (BTN-04): Confirm all ready
  while there is a section it would tick; File N confirmed sections once there is none and it can be tapped, long
  sections still waiting for their own Confirm or not (WO-4.16: a button that is off cannot lead, and File sends only
  what is confirmed); neither when neither can be.
*/
function paintSend(store, scan, rows = rowsOf(store, scan)) {
  const f = scan.filing || null;
  const state = f && { ...f, again: f.status === 'filing' ? 0 : rows.filter(inAgain).length,
    paused: f.paused ? { ...pausedWords(f.paused, f.who), asking: f.paused.asking } : null };
  const cut = busyFiling(scan) ? null : cutShortNow(store, scan);
  const held = { filedAny: rows.some((r) => r.filed), ready: rows.filter((r) => r.ready && !r.filed).length,
    resumes: cut ? filingsOfRun(blockNow(store), cut.id).length : -1, longRefused: busyFiling(scan) ? 0 : longRefused(rows) };
  const fileFirst = paintFiling(SEND_IDS, scan.confirmed.size, state, filingHere(), editingHere(store), testingHere(), held);
  const all = $(IDS.all);
  const send = $(SEND_IDS.button);
  const allOpen = !!(all && !all.disabled);
  if (all) all.classList.toggle('primary', allOpen);
  if (send) send.classList.toggle('primary', fileFirst && !allOpen);
}

/* Whether filing works here, and whether it is a try-out that asks for test folders (file-send.js filingAllowed() and
   filingIsTest(), by the page's host), unless a test says so. */
let filingOverride = null;
const editingHere = (store) => (typeof store.editState === 'function' ? store.editState().editing : true);
const filingHere = () => (filingOverride === null ? hereAllowsFiling() : filingOverride);
const testingHere = () => (filingOverride === null ? hereIsTest() : filingOverride);
/* For the tests: true as on localhost, false as on a host where filing does not work, null to ask the page's own host,
   which is how a test is on the live site. */
export function setFilingAllowedForTests(on) {
  filingOverride = on === null ? null : !!on;
}

/*
  What the review's changes draw (WO-4.8), from the scan as it is now: the row whose Split… or Assign… is
  open, if it still can be (a section gone, or one now ready, closes it), what is typed in the search, the
  name-block crops, and each held row's choices. The ids of the students drawn as buttons are kept, by
  row, in scan.choices, so a button carries only its place in the list.
*/
function uiFor(store, scan, review) {
  const doc = store.getDoc();
  const open = scan.open;
  const openRow = open ? review.rows.find((r) => r.key === open.key) : null;
  if (open && (!openRow || (open.mode === 'split' && (openRow.pages < 2 || openRow.locked)) || (open.mode === 'assign' && (openRow.ready || openRow.locked))
    || (open.mode === 'twice' && !openRow.twice))) {
    scan.open = null;
    scan.query = '';
  }
  const panels = new Map();
  scan.choices = new Map();
  for (const r of review.rows) {
    const searching = !!(scan.open && scan.open.key === r.key && scan.open.mode === 'assign');
    if (!r.coverUnread && !searching) continue;
    const c = choicesFor(scan, review.split, r.index, r.key, doc, searching ? scan.query : '');
    panels.set(r.key, c);
  }
  return { open: scan.open, query: scan.query, crops: scan.crops, panels,
    locked: busyFiling(scan), progress: progressOf(scan), readOnly: !editingHere(store) || !filingHere(), notice: scan.notice };
}

/* Where a run going on has got (WO-5.8): { now, waiting }, by first page; null when none is. While it is paused nothing is
   being sent. */
function progressOf(scan) {
  if (!busyFiling(scan)) return null;
  const f = scan.filing;
  const now = f.paused || !f.progress ? null : f.progress.from;
  return { now, waiting: new Set(f.sending.filter((k) => k !== now && !f.answered.has(k))) };
}

/* A held section's choices (assignChoices()), with the assignment chosen for it (WO-4.15), and the ids drawn
   as buttons, students and assignments, kept by row in scan.choices, so a button carries only its place. */
function choicesFor(scan, split, index, key, doc, query) {
  const c = assignChoices(split, index, doc, query, scan.expected && scan.expected.assignmentId, scan.chosen.get(key) || null);
  scan.choices.set(key, { assignmentId: c.assignmentId, ids: c.missing.concat(c.found.list).map((x) => x.id), options: c.options.map((o) => o.id) });
  return c;
}

/* Only the line, while reading: a page at a time, without drawing the rest. */
function paintLine(store) {
  const scan = scanFor(store);
  const line = $(IDS.line);
  if (scan && line && scan.status === 'reading') line.textContent = progressWords(scan.name, scan.progress);
}

/* A small copy of the page just drawn (readScan()'s onThumbnail): one canvas, THUMB_PX wide. */
function makeThumb(source) {
  const c = document.createElement('canvas');
  c.className = 'scan-thumb-img';
  c.width = THUMB_PX;
  c.height = Math.max(1, Math.round(THUMB_PX * source.height / source.width));
  const ctx = c.getContext('2d');
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(source, 0, 0, c.width, c.height);
  return c;
}

/* A copy of a name block just cut out (name-crop.js's onCrop): one canvas, the crop's own size, shown at
   half that so it is sharp on a sharp screen. */
function makeCrop(source) {
  const c = document.createElement('canvas');
  c.className = 'review-crop-img';
  c.width = source.width;
  c.height = source.height;
  c.getContext('2d').drawImage(source, 0, 0);
  return c;
}

const startsPdf = (b) => b.length >= 5 && b[0] === 0x25 && b[1] === 0x50 && b[2] === 0x44 && b[3] === 0x46 && b[4] === 0x2d;

/*
  Reads a chosen or dropped file. One read at a time: a file chosen while one is being read is ignored.
  `deps` is for the tests: { loadLibs, readScan, makeThumb, now }. Writes nothing (the header).
  → the scan, or null when nothing was started.
*/
export async function readScanFile(store, classId, file, deps = {}) {
  const key = yearKeyOf(store);
  if (!key || !file) return null;
  const current = scans.get(key);
  if (current && (current.status === 'reading' || busyFiling(current))) return null;

  const now = deps.now || (() => Date.now());
  const scan = {
    status: 'reading', name: String(file.name || 'the scan'), progress: null, started: now(),
    pages: [], thumbs: new Map(), confirmed: new Set(), expected: null, ms: 0, problem: '',
    /* WO-4.16: which of the confirmed only Confirm all ready ticked, by first page. */
    swept: new Set(),
    /* WO-4.8: the sections as the teacher has changed them (null: as read), the row whose Split… or Assign…
       is open, what is typed in its search, the name-block crops by page, and the students drawn as
       buttons, by row. */
    split: null, open: null, query: '', crops: new Map(), choices: new Map(),
    /* WO-4.15: the assignment the teacher chose for a held section with no code, by its first page. */
    chosen: new Map(),
    /* WO-5.2: the File chosen (the browser's handle on it, not its bytes: see MEMORY in the header), its
       size and date, so filing can read the pages again and refuse a file that changed; and the
       filing's state, null until File is tapped. */
    file, size: typeof file.size === 'number' ? file.size : null,
    modified: typeof file.lastModified === 'number' ? file.lastModified : null, filing: null,
    /* WO-5.8: the scan's SHA-256, taken as it is read: what finds this scan's runs on record. */
    sha256: '',
    /* WO-5.4: the ids of the runs this page filed it in: a row they filed shows its file's own name (WO-5.5). */
    runs: new Set(),
    /* WO-5.6: what became of each section sent, by its first page; and what the last Pick this folder… came to,
       { key, words }, shown on its row. */
    outcomes: new Map(), notice: null, picking: false,
  };
  scans.set(key, scan);   // replaces the last scan, its thumbnails and confirmations with it
  paintFile(store);
  announce('Reading ' + scan.name + '.');

  const fail = (reason, detail) => {
    scan.status = 'failed';
    scan.problem = problemWords(reason, detail);
    scan.thumbs = new Map();
    if (yearKeyOf(store) === key) paintFile(store);
    announce(scan.problem);
    return scan;
  };

  let bytes;
  try {
    bytes = new Uint8Array(await file.arrayBuffer());
  } catch (e) {
    return fail('unreadable', e && e.message);
  }
  if (!startsPdf(bytes)) return fail('not_pdf');
  /* Before the reader has the bytes, which may take them over. */
  scan.sha256 = await scanSha256(bytes);

  let libs;
  try {
    libs = await (deps.loadLibs || loadPdfLibs)();
  } catch (e) {
    return fail('libraries', e && e.message);
  }

  scan.expected = expectedCovers(store.getDoc(), classId);
  const thumb = deps.makeThumb || makeThumb;
  let results;
  try {
    results = await (deps.readScan || readScan)(libs, bytes, null, {
      expected: scan.expected.expected,
      onProgress: (p) => { scan.progress = p; if (yearKeyOf(store) === key) paintLine(store); },
      onThumbnail: ({ page, canvas }) => { scan.thumbs.set(page, thumb(canvas)); },
    });
  } catch (e) {
    return fail('unreadable', e && e.message);
  }

  /* WO-4.8: the name block of every cover seen but not read, cut out while the scan's bytes are still here,
     so the review can show whose it is. Only those pages are opened again, into one canvas; a crop that
     cannot be made leaves the panel saying so, and the review goes on without it. */
  const seenPages = results.filter((r) => r && r.path === 'seen').map((r) => r.page);
  if (seenPages.length) {
    scan.progress = { pass: 'names', n: 0, of: seenPages.length };
    if (yearKeyOf(store) === key) paintLine(store);
    const crop = deps.makeCrop || makeCrop;
    try {
      await (deps.cropNameBlocks || cropNameBlocks)(libs, bytes, seenPages, null, ({ page, canvas }) => { scan.crops.set(page, crop(canvas)); });
    } catch {
      scan.crops = new Map();
    }
  }
  /* The bytes go; the File stays, for filing to read again (MEMORY, in the header). */
  bytes = null;

  scan.pages = results.map(pageOf);
  scan.ms = now() - scan.started;
  scan.status = 'done';
  if (yearKeyOf(store) === key) paintFile(store);
  const review = reviewFor(store, scan);
  if (review.problem) {
    announce(sumProblemWords(review.problem));
    return scan;
  }
  const counts = reviewCounts(review.rows, review.sum);
  announce('Read ' + plural(counts.scanned, 'page', 'pages') + ': ' + sumWords(counts) + '. '
    + plural(counts.ready, 'section', 'sections') + ' ready, ' + counts.held + ' held' + (counts.filed ? ', ' + counts.filed + ' filed already and locked' : '') + '. '
    + (editingHere(store) && cutShortNow(store, scan) ? 'This scan’s filing was cut short: confirm the rest, and File goes on with it. ' : '') + 'The review is below.');
  return scan;
}

/* A file chosen in the input (`data-scan-file`'s change), from shell.js. The input is cleared, so the
   same file can be chosen again. */
export function chooseScanFile(store, classId, input) {
  const file = input && input.files && input.files[0];
  if (input) input.value = '';
  return readScanFile(store, classId, file);
}

/* Files dropped on the target (`data-scan-drop`), from shell.js. More than one is refused, not guessed at. */
export function dropScanFiles(store, classId, files) {
  setScanDropActive(false);
  const list = Array.from(files || []);
  if (list.length > 1) {
    const key = yearKeyOf(store);
    const now = key ? scans.get(key) : null;
    /* Not while a scan is read, nor while one is being filed: its run would go on with no screen (WO-5.4). */
    if (key && !(now && (now.status === 'reading' || busyFiling(now)))) {
      scans.set(key, { status: 'failed', problem: problemWords('several', list.length), name: '', pages: [], thumbs: new Map(), confirmed: new Set() });
      paintFile(store);
      announce(problemWords('several', list.length));
    }
    return Promise.resolve(null);
  }
  return readScanFile(store, classId, list[0]);
}

/* The drop target's indigo wash while a file is dragged over it. */
export function setScanDropActive(on) {
  const zone = $(IDS.drop);
  if (zone) zone.classList.toggle('active', !!on);
}

/* After a toggle, the same toggle again, found by its attribute, never a selector built from it (A11Y-07);
   else the review's line. */
function focusConfirm(key) {
  const list = $(IDS.list);
  const again = list ? Array.from(list.querySelectorAll('[data-review-confirm]'))
    .find((b) => b.getAttribute('data-review-confirm') === String(key)) : null;
  const target = again || $(IDS.status);
  if (target && typeof target.focus === 'function') target.focus({ preventScroll: true });
}

/*
  A section's Confirm (`data-review-confirm`), from shell.js: ticks or unticks it. Held in the page, never
  saved. Only a ready section has one, and only a ready section's key is kept. Says what changed.
*/
export function toggleConfirm(store, key) {
  const scan = scanFor(store);
  if (!scan || scan.status !== 'done' || busyFiling(scan)) return null;
  const k = Number(key);
  const rows = rowsOf(store, scan);
  const row = rows.find((r) => r.key === k);
  if (!row || !row.ready || row.filed) return null;
  if (scan.confirmed.has(k)) scan.confirmed.delete(k); else scan.confirmed.add(k);
  scan.swept.delete(k);
  const on = scan.confirmed.has(k);
  paintFile(store);
  focusConfirm(k);
  const ready = rows.filter((r) => r.ready && !r.filed).length;
  announce(row.title + ', ' + rangeWords(row.from, row.to).toLowerCase() + (on ? ': confirmed. ' : ': not confirmed. ')
    + scan.confirmed.size + ' of ' + ready + ' ready sections confirmed.');
  return on;
}

/* Confirm all ready (`data-review-confirm-all`), from shell.js: every ready section ticked but the ⚠ Long ones, which are
   left to their own Confirm (WO-4.16); one of those confirmed by hand stays so. The button is disabled once there is
   nothing left for it to tick, so focus goes to the review's line (A11Y-07), which says what is left, as the
   announcement does. → how many sections it has ticked or found ticked. */
export function confirmAllReady(store) {
  const scan = scanFor(store);
  if (!scan || scan.status !== 'done' || busyFiling(scan)) return 0;
  const ready = rowsOf(store, scan).filter((r) => r.ready && !r.filed);
  const rows = ready.filter(inSweep);
  for (const r of rows) {
    if (scan.confirmed.has(r.key)) continue;
    scan.confirmed.add(r.key);
    scan.swept.add(r.key);
  }
  paintFile(store);
  const status = $(IDS.status);
  if (status && typeof status.focus === 'function') status.focus({ preventScroll: true });
  const left = longLeft(ready, scan.confirmed);
  announce(left ? scan.confirmed.size + ' of ' + plural(ready.length, 'ready section', 'ready sections') + ' confirmed. ' + longLeftWords(left)
    : 'All ' + plural(ready.length, 'ready section', 'ready sections') + ' confirmed.');
  return rows.length;
}

/* ── filing (WO-5.2) ──────────────────────────────────────────────────────────────────────────── */

const busyFiling = (scan) => !!(scan && scan.filing && scan.filing.status === 'filing');

/*
  File N confirmed sections (`data-file-send`), from shell.js, STRAIGHT FROM THE CLICK LISTENER: file-send.js
  runFiling() asks for the token before any await, so a sign-in window may open inside the tap. Hands it
  every section of the review as it is now, judged, in page order, the confirmed ready ones marked
  `confirmed: true`: the core files those, records each as it lands, and refuses the rest by page range
  (file-job.js). Only where filing works (file-send.js filingAllowed()); never in a read-only window (it
  writes, WO-5.4); never twice at once; and never a section this scan's filing has filed already, or may have (WO-5.6).
  `deps` is for the tests, handed on to runFiling(). → the filing state when it ends, or null when
  nothing was started.
*/
export function fileConfirmed(store, deps = {}) {
  const scan = canFile(store);
  /* On with this scan's run that was cut short, when there is one (WO-5.8). */
  return scan ? startFiling(store, scan, reviewFor(store, scan), scan.confirmed, deps, { resume: true }) : Promise.resolve(null);
}

/* The scan, when a filing may start here now; else null. */
function canFile(store) {
  const scan = scanFor(store);
  return scan && scan.status === 'done' && filingHere() && editingHere(store) && !busyFiling(scan) ? scan : null;
}

/* File again… (`data-file-twice-open`, WO-5.8) on a filed row, and the Cancel under it: the panel that says what a second
   file will be called, opened or closed. Writes and sends nothing. */
export function toggleTwice(store, key) {
  const scan = scanFor(store);
  const k = Number(key);
  if (!scan || scan.status !== 'done' || busyFiling(scan)) return false;
  const row = rowsOf(store, scan).find((r) => r.key === k);
  if (!row || !row.twice) return false;
  const on = !(scan.open && scan.open.key === k && scan.open.mode === 'twice');
  scan.open = on ? { key: k, mode: 'twice' } : null;
  scan.query = '';
  paintFile(store);
  const go = byHook('data-file-twice', k);
  focusOn(on && go && !go.disabled ? go : byHook('data-file-twice-open', k));
  announce(on ? row.title + ', ' + rangeWords(row.from, row.to).toLowerCase() + ': filing again makes a second file, ' + row.twice.file + '.' : 'Not filing it again.');
  return on;
}

/* File again as (2) (`data-file-twice`, WO-5.8), straight from the listener: that filed section alone, as a second file, in
   a run of its own. Only from its open panel, which says the name it will get. */
export function fileTwice(store, key, deps = {}) {
  const scan = canFile(store);
  const k = Number(key);
  if (!scan || !scan.open || scan.open.mode !== 'twice' || scan.open.key !== k) return Promise.resolve(null);
  const review = reviewFor(store, scan);
  const row = review.rows.find((r) => r.key === k);
  if (!row || !row.twice) return Promise.resolve(null);
  if (scan.outcomes.has(k) && scan.outcomes.get(k).kind === 'refused') scan.outcomes.delete(k);
  return startFiling(store, scan, review, new Set([k]), deps, { fromRow: true, twice: row });
}

/* What File all N refused sections again sends, by first page: the refused sections with nothing else holding them, but
   the ⚠ Long ones (WO-5.12). The rule is the one paintSend() counts its number by. */
const againKeys = (store, scan) => (scan.outcomes.size ? rowsOf(store, scan).filter(inAgain).map((r) => r.key) : []);

/*
  File again (`data-file-again`, WO-5.6), straight from the listener: the refused section `which` (its first page), or
  'all' of them but the ⚠ Long ones, in a run of its own. The tap is the confirmation: she confirmed it once,
  and its row says what is sent where. Only what is asked for is sent, whatever else is confirmed.
*/
export function fileAgain(store, which, deps = {}) {
  const scan = canFile(store);
  if (!scan) return Promise.resolve(null);
  const keys = new Set(which === 'all' ? againKeys(store, scan) : [Number(which)]);
  const rest = new Map([...scan.outcomes].filter(([k, o]) => !(keys.has(k) && o.kind === 'refused')));
  return startFiling(store, scan, reviewFor(store, scan, rest), keys, deps, { fromRow: true });
}

/*
  Pick this folder… (`data-file-pick-folder`, WO-5.6), straight from the listener: the Picker opens before any await.
  → { key, studentId, folder: { id, name }, same } for shell.js, which files into the folder at once when it is the one
  the student has (`same`: nothing to change, and picking it is what gives the app access: DESIGN.md § Direction, the
  caution), and otherwise shows old → new first (roster.js openPickedFolder()). null when no folder came back, said
  on the row. Writes nothing.
*/
export function pickRefusedFolder(store, key, deps = {}) {
  const scan = canFile(store);
  const k = Number(key);
  const rowNow = () => rowsOf(store, scan).find((r) => r.key === k && r.pickFolder);
  if (!scan || scan.picking || !rowNow()) return Promise.resolve(null);
  const { studentId } = scan.outcomes.get(k);
  scan.picking = true;
  scan.notice = null;
  return pickOne(deps).then((out) => {
    scan.picking = false;
    /* The year, the scan or the row may have gone while the Picker was open. */
    if (canFile(store) !== scan || !rowNow()) return null;
    const words = pickProblemWords(out);
    scan.notice = words ? { key: k, words } : null;
    paintFile(store);
    focusOn(byHook('data-file-pick-folder', k));
    if (words) announce(words);
    if (!out.ok || !out.folders.length) return null;
    const folder = out.folders[0];
    const student = store.getDoc().students.find((s) => s.id === studentId);
    return { key: k, studentId, folder, same: student.folderId === folder.id };
  });
}

/* Sign in and go on, or Try again (`data-file-resume`, WO-5.6), on a paused run, straight from the listener:
   file-send.js resumeCheck() asks for a sign-in before any await. The run goes on, or stays paused saying why. */
export function resumeFiling(store, deps = {}) {
  const scan = scanFor(store);
  const p = scan && scan.filing && scan.filing.paused;
  if (!p || p.asking || !editingHere(store)) return Promise.resolve(null);
  const asked = resumeCheck(p.why, deps);
  p.asking = true;
  p.problem = '';
  paintSend(store, scan);
  focusSend();
  return asked.then((r) => {
    p.asking = false;
    if (scan.filing.paused !== p) return null;
    if (r.ok && scanFor(store) === scan) {
      scan.filing.paused = null;
      paintFile(store);
      announce('Filing goes on.');
      p.go(true);
      return scan.filing;
    }
    if (!r.ok) {
      p.problem = resumeProblemWords(r.reason);
      if (r.reason === 'not_signed_in') p.why = r.reason;
    }
    if (scanFor(store) === scan) { paintSend(store, scan); announce(p.problem + ' Filing is still paused.'); }
    return scan.filing;
  });
}

/* Stop filing (`data-file-stop`, WO-5.6): the paused run ends, recorded, and the review can be changed again. */
export function stopFiling(store) {
  const scan = scanFor(store);
  const p = scan && scan.filing && scan.filing.paused;
  if (!p || p.asking || !editingHere(store)) return false;
  scan.filing.paused = null;
  paintSend(store, scan);
  focusSend();
  p.go(false);
  return true;
}

/* The line under the button: where focus goes when a tap has disabled or replaced the button (A11Y-07). */
function focusSend(scroll = false) {
  const line = $(SEND_IDS.line);
  if (line && typeof line.focus === 'function') line.focus({ preventScroll: !scroll });
}

/* One run: `review`'s ready sections whose first page is in `keys`. `fromRow` when the button was on a row, which may
   be a screen away from the block that says how the run is going. `twice` the filed row to file a second time, alone;
   `resume` when a run cut short is to be gone on with (WO-5.8). */
function startFiling(store, scan, review, keys, deps, { fromRow = false, twice = null, resume = false } = {}) {
  if (review.problem) return Promise.resolve(null);
  const sections = review.sections.map((s) => {
    const again = !!twice && s.from === twice.key;
    return { ...s, confirmed: s.status === 'ready' && keys.has(s.from) && (twice ? again : !s.outcome), ...(again ? { again } : {}) };
  });
  const n = sections.filter((s) => s.confirmed).length;
  if (!n) return Promise.resolve(null);
  const titles = new Map(review.rows.map((r) => [r.key, r.title]));
  const who = (from) => titles.get(from) || '';
  const people = new Map(review.rows.map((r) => [r.key, r.person]));
  const person = (from) => people.get(from) || '';
  const keep = (answers) => {
    for (const a of answers) { const o = outcomeOf(a); if (o) scan.outcomes.set(a.from, o); }
    if (busyFiling(scan)) scan.filing.answered = new Set(answers.map((a) => a.from));
  };
  /* What is in doubt before the run starts: its own entries in `open` are not read as doubts while it goes on. */
  for (const s of review.sections) {
    if (s.outcome && (s.outcome.kind === 'may_be_filed' || s.outcome.doubt)) scan.outcomes.set(s.from, { ...s.outcome, kind: 'may_be_filed' });
  }
  /* The names the rows show at the tap: a file numbered otherwise is said in the result (WO-5.5). */
  const names = new Map(review.rows.map((r) => [r.key, (r === twice ? twice.twice.file : r.file) || '']));
  const key = yearKeyOf(store);
  const here = () => yearKeyOf(store) === key && scanFor(store) === scan;

  let ran = '';   // this run's id, once it has one: its report opens when it ends (WO-5.9)
  scan.open = null;
  scan.query = '';
  scan.notice = null;
  scan.filing = { status: 'filing', progress: null, paused: null, who, sending: sections.filter((s) => s.confirmed).map((s) => s.from), answered: new Set() };
  const filedOf = (answers) => answers.filter((a) => a.status === 'filed').length;
  const run = runFiling(store, scan, sections, deps, (p) => {
    keep(p.answers);
    scan.filing.progress = { n: p.n, of: p.of, before: p.before, from: p.from, to: p.to, filed: filedOf(p.answers), who: who(p.from) };
    if (here()) paintFile(store);
  }, (runId) => {
    ran = runId;
    scan.filing.runId = runId;
    scan.runs.add(runId);
  }, (p) => new Promise((go) => {
    keep(p.answers);
    /* A resumed run's earlier files count too: "12 of 30 filed". */
    const { before } = scan.filing.progress;
    scan.filing.paused = { ...p, unsent: p.why === 'network', filed: before + filedOf(p.answers), of: before + n, asking: false, problem: '', go };
    if (here()) paintFile(store);
    const words = pausedWords(scan.filing.paused, who);
    announce(words.head + ' ' + words.lines.join(' '));
  }), resume);
  paintFile(store);
  focusSend(fromRow);
  announce(twice ? 'Filing again, as ' + twice.twice.file + '.' : sendWords(n).replace(/^File/, 'Filing') + '.');

  return run.then((res) => {
    if (res.ok) keep(res.out.sections);
    scan.filing = res.ok
      ? { status: 'done', result: resultWords(res.out, who, (from) => names.get(from) || '', person), out: res.out, runId: res.out.runId }
      : { status: 'failed', problem: startProblemWords(res.reason) };
    const reported = here() && openReport(store, ran);
    if (here()) paintFile(store);
    const said = res.ok ? scan.filing.result : null;
    const left = said ? longRefusedWords(longRefused(rowsOf(store, scan))) : '';
    announce(said ? said.head + ' ' + said.sum + '.' + (said.lines.length && said.tone !== 'positive' ? ' ' + said.lines[0] : '')
      + (left ? ' ' + left : '')
      + (reported ? ' This filing’s report is below.' : '') : scan.filing.problem);
    return scan.filing;
  }, () => {
    /* A bug, not a Google answer (every answer is a value): said, never left spinning. */
    scan.filing = { status: 'failed', problem: 'Filing stopped on an error Portfolios did not expect. Some sections may be in their folders: Check against Drive before filing again, and report it.' };
    if (here()) { openReport(store, ran); paintFile(store); }
    announce(scan.filing.problem);
    return scan.filing;
  });
}

/* ── checking against Drive (WO-5.7) ───────────────────────────────────────────────────────────── */

const busyHere = (store) => () => busyFiling(scanFor(store));
function focusCheck() {
  const line = $(CHECK_IDS.line);
  if (line && typeof line.focus === 'function') line.focus();
}

/* Check against Drive (`data-drive-check`), from shell.js, STRAIGHT FROM THE CLICK LISTENER: file-check.js askDrive()
   asks for the token before any await. Its button is at the foot of the screen, and in the callout of a run cut short,
   so the line there takes the focus and is brought into view. Never while a filing goes on or is paused here. */
export function checkDrive(store, deps = {}) {
  if (!filingHere()) return Promise.resolve(null);
  const asked = askDrive(store, busyHere(store), () => paintFile(store), deps);
  focusCheck();
  return asked;
}

/* Record N changes (`data-drive-record`): what the lists show, in one save, or nothing. A result under File that
   still says one of those uploads may or may not have landed is no longer true, and goes. */
export function recordDriveCheck(store, deps = {}) {
  if (!filingHere()) return Promise.resolve(null);
  const saved = recordCheck(store, busyHere(store), () => paintFile(store), deps);
  focusCheck();
  return saved.then((out) => {
    const scan = scanFor(store);
    if (out && out.runs && scan && scan.filing && !busyFiling(scan) && out.runs.some((id) => runsNow(store, scan).has(id))) {
      scan.filing = null;
      paintFile(store);
    }
    return out;
  });
}

/* Leave the record as it is, or Close this check (`data-drive-close`). */
export function closeDriveCheck(store) {
  if (!closeCheck(store)) return false;
  paintFile(store);
  focusCheck();
  announce('The check is closed. Nothing was recorded by closing it.');
  return true;
}

/* ── filing reports (WO-5.9) ───────────────────────────────────────────────────────────────────── */

/* What the report cannot know from the record: the run going on in this page, and whether this window edits. */
function reportOpts(store) {
  const scan = scanFor(store);
  return { going: busyFiling(scan) ? scan.filing.runId || '' : '', editing: editingHere(store) };
}
/* Open the report or close it (`data-report-open`), Download this report (`data-report-download`) and Show all N filings
   (`data-report-all`). Each reads the record and writes nothing, so a read-only window may use them. */
export const toggleRunReport = (store, runId) => toggleReport(store, runId, reportOpts(store), () => paintFile(store));
export const downloadRunReport = (store, runId) => downloadReport(store, runId, reportOpts(store), () => paintFile(store));
export const showAllRunReports = (store) => showAllReports(store, REPORT_IDS, () => paintFile(store));

/* ── the review's changes (WO-4.8) ────────────────────────────────────────────────────────── */

/*
  Split, assign, exclude, Not a cover, and WO-4.14's Both are theirs and Hold again: each is review.js's (the core's), on the sections as the teacher
  has them, and each is kept in the page as scan.split, never written (core-contract.md § 3: a review
  writes nothing), so none is on edit-strip.js's WRITE_CONTROLS and a read-only window may use them, as
  Confirm. A reload or a new scan forgets them with the rest.

  EACH ENDS IN paintFile(), so the sections are judged again by WO-4.5's rules and the arithmetic (WO-4.6)
  is recomputed and drawn from the same call; the announcement carries the new sum. A confirmation of a
  section that changed is forgotten: what was confirmed is not what is there now. There is no undo yet
  (WO-4.13); an excluded section is brought back by assigning it, and kept copies by Hold again.

  `key` is a section's first page, as the row's buttons carry it; a key no longer on the screen (a stale
  tap) does nothing.
*/

/* The review as it is now, and section `key`'s place in its sections; null when there is nothing to change: no such
   section, a filing going on or paused, or one that is filed or may be (WO-5.6). */
function current(store, key) {
  const scan = scanFor(store);
  if (!scan || scan.status !== 'done' || busyFiling(scan)) return null;
  const review = reviewFor(store, scan);
  if (review.problem) return null;
  const k = Number(key);
  const i = review.split.findIndex((s) => s.from === k);
  const row = review.rows.find((r) => r.key === k);
  if (i < 0 || row.locked) return null;
  return { scan, review, i, key: k, row };
}

/* The element with `attr` equal to `value`, found by its attribute, never a selector built from it (A11Y-07). */
function byHook(attr, value) {
  const list = $(IDS.list);
  if (!list || typeof list.querySelectorAll !== 'function') return null;
  return Array.from(list.querySelectorAll('[' + attr + ']')).find((b) => b.getAttribute(attr) === String(value)) || null;
}
function focusOn(target) {
  const t = target || $(IDS.status);
  if (t && typeof t.focus === 'function') t.focus({ preventScroll: false });
}

/* A change made: kept, the confirmations of the sections it touched forgotten, drawn, said with the sum.
   `words` is what to say, or a function of the review after the change that gives it. A section Confirm all ready had
   ticked, and that the change has turned long, is no longer confirmed (paintFile()), and that is said too (WO-4.16); so
   is a refused one turned long, which File all N refused sections again then leaves (WO-5.12). */
function changed(store, scan, next, touched, words) {
  const longBefore = longRefused(rowsOf(store, scan));
  scan.split = next;
  scan.open = null;
  scan.query = '';
  for (const k of touched) forgetSection(scan, k);
  const swept = new Set(scan.swept);
  paintFile(store);
  const review = reviewFor(store, scan);
  if (review.problem) { announce(sumProblemWords(review.problem)); return review; }
  const said = typeof words === 'function' ? words(review) : words;
  const back = review.rows.filter((r) => r.ready && !r.filed && r.long && swept.has(r.key) && !scan.confirmed.has(r.key)).length;
  const longNow = longRefused(review.rows);
  announce(said + ' ' + sumWords(reviewCounts(review.rows, review.sum)) + '.'
    + (back ? ' ' + plural(back, 'section', 'sections') + ' confirmed by Confirm all ready ' + (back === 1 ? 'is ⚠ Long now, so it is' : 'are ⚠ Long now, so they are') + ' no longer confirmed. '
      + longLeftWords(longLeft(review.rows, scan.confirmed)) : '')
    + (longNow > longBefore ? ' ' + longRefusedWords(longNow) : ''));
  return review;
}

/* Split… (`data-review-split-open`): the row's pages become "New section from here" buttons, or stop being. */
export function toggleSplit(store, key) {
  const at = current(store, key);
  if (!at || at.row.pages < 2) return false;
  const on = !(at.scan.open && at.scan.open.key === at.key && at.scan.open.mode === 'split');
  at.scan.open = on ? { key: at.key, mode: 'split' } : null;
  at.scan.query = '';
  paintFile(store);
  focusOn(on ? byHook('data-review-split', at.key + 1) : byHook('data-review-split-open', at.key));
  announce(on ? 'Choose the page the new section starts at, in ' + at.row.title + '’s pages.' : 'Not splitting.');
  return on;
}

/* New section from here (`data-review-split`): the open row's section cut before this page. */
export function splitHere(store, page) {
  const scan = scanFor(store);
  if (!scan || !scan.open || scan.open.mode !== 'split') return null;
  const at = current(store, scan.open.key);
  const p = Number(page);
  if (!at || !Number.isInteger(p) || p <= at.row.from || p > at.row.to) return null;
  const next = splitAt(at.review.split, at.i, p);
  const review = changed(store, scan, next, [at.key], rangeWords(p, at.row.to) + ' of ' + at.row.title
    + ' split off as a section of their own, held until you assign it.');
  focusOn(byHook('data-review-assign-open', p));
  return review;
}

/* Assign… and Someone else… (`data-review-assign-open`): the search under a held row, opened or closed. */
export function toggleAssign(store, key) {
  const at = current(store, key);
  if (!at || at.row.ready) return false;
  const on = !(at.scan.open && at.scan.open.key === at.key && at.scan.open.mode === 'assign');
  at.scan.open = on ? { key: at.key, mode: 'assign' } : null;
  at.scan.query = '';
  paintFile(store);
  /* The search, or in a mixed scan with no assignment chosen yet (WO-4.15), the first assignment's pill. */
  const search = $('reviewSearch');
  focusOn(on && search ? search : on && byHook('data-review-assignment', at.key) || byHook('data-review-assign-open', at.key));
  return on;
}

/*
  An assignment's pill under a held section in a mixed scan (`data-review-assignment` with
  `data-review-assignment-choice`, WO-4.15): the section is for that assignment. Kept in the page, never
  written; the panel then says it by title and lists that assignment's missing students, and the search
  (if open) finds again under it. Focus stays on the pill pressed.
*/
export function chooseAssignment(store, key, choice) {
  const at = current(store, key);
  if (!at || at.row.ready) return null;
  const drawn = at.scan.choices.get(at.key);
  const n = Number(choice);
  const assignmentId = drawn && drawn.options && Number.isInteger(n) ? drawn.options[n] : undefined;
  if (!assignmentId) return null;
  at.scan.chosen.set(at.key, assignmentId);
  paintFile(store);
  const c = choicesFor(at.scan, at.review.split, at.i, at.key, store.getDoc(), at.scan.query);
  const pill = $(IDS.list) && typeof $(IDS.list).querySelectorAll === 'function'
    ? Array.from($(IDS.list).querySelectorAll('[data-review-assignment]')).find((b) => b.getAttribute('data-review-assignment') === String(at.key)
      && b.getAttribute('data-review-assignment-choice') === String(n)) : null;
  focusOn(pill);
  announce(rangeWords(at.row.from, at.row.to) + ' will be filed under ' + (c.title || 'an assignment with no title') + '. '
    + (c.missing.length ? plural(c.missing.length, 'student', 'students') + ' printed it with no section in this scan, listed below.'
      : 'Everyone printed it has a section in this scan or is filed already: find the student by name.'));
  return c;
}

/* The search's field (`data-review-search`), as it is typed: only what it found is drawn again, so the
   field keeps its focus and its caret. */
export function typeReviewSearch(store, input) {
  const scan = scanFor(store);
  if (!scan || !scan.open || scan.open.mode !== 'assign' || !input) return;
  scan.query = String(input.value || '');
  const at = current(store, scan.open.key);
  if (!at) return;
  const c = choicesFor(scan, at.review.split, at.i, at.key, store.getDoc(), scan.query);
  const box = $('reviewFound');
  if (box) paintChoices(box, at.key, c, 'found', scan.query);
}

/* A student's button under a held row (`data-review-pick` and `data-review-choice`): the section is theirs. */
export function pickStudent(store, key, choice) {
  const at = current(store, key);
  if (!at || at.row.ready) return null;
  const drawn = at.scan.choices.get(at.key);
  const n = Number(choice);
  const studentId = drawn && Number.isInteger(n) ? drawn.ids[n] : undefined;
  if (!studentId || !drawn.assignmentId) return null;
  const next = at.review.split.slice();
  next[at.i] = assign(at.review.split[at.i], studentId, drawn.assignmentId);
  const review = changed(store, at.scan, next, [at.key], (after) => {
    const row = after.rows.find((r) => r.key === at.key);
    return rangeWords(at.row.from, at.row.to) + ' assigned to ' + row.title + (row.ready ? ': ready to confirm.'
      : ': still held, ' + row.flags.filter((f) => f.firm).map((f) => f.badge.toLowerCase()).join(', ') + '.');
  });
  focusOn(byHook('data-review-confirm', at.key));
  return review;
}

/* Exclude (`data-review-exclude`): held, counted as unresolved, never filed. */
export function excludeSection(store, key) {
  const at = current(store, key);
  if (!at || at.row.excluded) return null;
  const next = at.review.split.slice();
  next[at.i] = exclude(at.review.split[at.i]);
  const review = changed(store, at.scan, next, [at.key], rangeWords(at.row.from, at.row.to) + ' (' + at.row.title + ') excluded: counted as unresolved, never filed.');
  focusOn(byHook('data-review-assign-open', at.key));
  return review;
}

/* Not a cover (`data-review-not-cover`): a cover seen but not read that was not one; its pages join the
   section before it. */
export function notACover(store, key) {
  const at = current(store, key);
  if (!at || !at.row.coverUnread || !at.row.before) return null;
  const before = at.review.split[at.i - 1];
  const next = merge(at.review.split, at.i);
  const review = changed(store, at.scan, next, [before.from, at.key], 'Page ' + at.row.from + ' is not a cover: '
    + rangeWords(at.row.from, at.row.to).toLowerCase() + ' joined the section before, from page ' + before.from + '.');
  focusOn(null);
  return review;
}

/* The first pages of every section of section i's student and assignment, excluded ones too: the sections
   Both are theirs and Hold again change (WO-4.14). */
function pairKeys(split, i) {
  const c = split[i].code;
  return split.filter((s) => s.code && s.code.studentId === c.studentId && s.code.assignmentId === c.assignmentId).map((s) => s.from);
}

/* Both are theirs (`data-review-keep-both`, WO-4.14): every copy of a duplicate is the student's. The
   duplicate hold is lifted from all of them (review.js keepBoth()); any other hold stays. */
export function keepBothSections(store, key) {
  const at = current(store, key);
  if (!at || !at.row.duplicate) return null;
  const keys = pairKeys(at.review.split, at.i);
  const next = keepBoth(at.review.split, at.i);
  const review = changed(store, at.scan, next, keys, (after) => {
    const rows = after.rows.filter((r) => keys.includes(r.key) && !r.excluded).sort((a, b) => a.from - b.from);
    const held = rows.filter((r) => !r.ready);
    return 'Every copy is ' + at.row.title + '’s: ' + rows.map((r) => r.file || rangeWords(r.from, r.to)).join(', then ')
      + (held.length ? '. Still held: ' + held.map((r) => rangeWords(r.from, r.to).toLowerCase() + ', '
        + r.flags.filter((f) => f.firm).map((f) => f.badge.toLowerCase()).join(', ')).join('; ') + '.' : '.');
  });
  const row = review.rows.find((r) => r.key === at.key);
  focusOn(row && row.ready ? byHook('data-review-confirm', at.key) : byHook('data-review-hold-both', at.key));
  return review;
}

/* Hold again (`data-review-hold-both`, WO-4.14): the copies held as a duplicate again (holdBoth()). */
export function holdBothSections(store, key) {
  const at = current(store, key);
  if (!at || !at.row.keptBoth) return null;
  const keys = pairKeys(at.review.split, at.i);
  const next = holdBoth(at.review.split, at.i);
  const review = changed(store, at.scan, next, keys, at.row.title + '’s copies held again: neither is filed until you say which is theirs.');
  focusOn(byHook('data-review-keep-both', at.key));
  return review;
}

/* For the tests: forget every scan. */
export function forgetScans() {
  scans.clear();
}
