/*
  The File screen (WO-4.7): drop a scanned PDF, or choose it; every page is read, with the page being read
  said as it goes; then the review (file-review.js), where every section shows whose it is, what it will be
  called and what the app was unsure of, and each ready one is confirmed. Filing it to Drive is Phase 5's.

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
  are let go when the read ends. A second scan replaces the first, thumbnails and all.

  ── WRITES NOTHING, SENDS NOTHING ──

  Reading and reviewing never write the year document, the store or anything else (core-contract.md § 3:
  a split and a review write nothing): this file calls store.getDoc() and nothing else on the store. The
  scan is a file the teacher chose, read in the page; nothing goes to Google or anywhere else: it imports
  nothing from app/google/, auth.js or picker.js, and its only loads are the vendored libraries, from this
  site (tools/tests/file-review.test.mjs holds both). Confirm and Confirm all ready are held in this page,
  as the Print screen's ticks are: not written, so not on edit-strip.js's WRITE_CONTROLS, and a read-only
  window may use them. A reload forgets the scan and every confirmation.

  ── WHERE THE SCAN IS KEPT: IN THIS PAGE, PER YEAR ──

  One scan per open year document (its docId), whatever class is on the tabs: a scan may hold any mix of
  classes. It is judged afresh against the year on every paint (file-review.js judgeScan(), pure and
  cheap), so a folder set on the Roster screen meanwhile takes a no_folder hold away without reading the
  scan again. A confirmation is kept by the section's first page, and counts only while that section is
  ready.

  ── THE ARITHMETIC, ON EVERY PAINT (WO-4.6) ──

  Every paint takes its rows and its sum from one call, file-review.js reviewOf(), so the line over the
  tiles, "64 pages ready + 6 unresolved = 70 scanned", is always the sum of the sections drawn under it,
  recomputed every time anything is drawn: a folder set meanwhile, a confirmation, and every change to a
  section WO-4.8 will add, since each ends in paintFile(). The scanned figure is the PDF's own page count.
  Should the pages ever not add up (tally() throws: a bug), the review is not drawn at all; the danger
  callout says so in its place, and the read's announcement says it too.

  The hooks (shell.js's listeners): data-scan-file (the file input, `change`), data-scan-drop (the drop
  target), data-review-confirm="<first page>" (a section's Confirm, a toggle) and data-review-confirm-all
  (Confirm all ready).
*/

import { loadPdfLibs } from './libs.js';
import { readScan } from '../core/pdf/read-scan.js';
import { announce } from './live-region.js';
import {
  pageOf, reviewOf, reviewCounts, sumWords, sumProblemWords, expectedCovers, paintReview, rangeWords,
} from './file-review.js';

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

/* The review of a read scan, judged against the year as it is now: its rows and its sum (reviewOf()). */
function reviewFor(store, scan) {
  return reviewOf(scan.pages, store.getDoc());
}
const rowsOf = (store, scan) => reviewFor(store, scan).rows;

/*
  The screen, for the open year. Called on every paint of shell.js. `classId` is not needed to draw: the
  scan is the year's, whatever class is on the tabs.
*/
export function paintFile(store) {
  const scan = scanFor(store);
  const reading = !!(scan && scan.status === 'reading');
  const input = $(IDS.input);
  if (input) input.disabled = reading;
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
  /* A confirmation counts only while its section is ready: one that is held now is forgotten. */
  const ready = new Set(rows.filter((r) => r.ready).map((r) => r.key));
  for (const key of [...scan.confirmed]) if (!ready.has(key)) scan.confirmed.delete(key);
  paintReview(IDS, rows, reviewCounts(rows, review.sum), scan.confirmed, scan.thumbs);
  return rows;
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
  if (current && current.status === 'reading') return null;

  const now = deps.now || (() => Date.now());
  const scan = {
    status: 'reading', name: String(file.name || 'the scan'), progress: null, started: now(),
    pages: [], thumbs: new Map(), confirmed: new Set(), expected: null, ms: 0, problem: '',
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
    + plural(counts.ready, 'section', 'sections') + ' ready, ' + counts.held + ' held. The review is below.');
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
    if (key && !(scans.get(key) && scans.get(key).status === 'reading')) {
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
  if (!scan || scan.status !== 'done') return null;
  const k = Number(key);
  const rows = rowsOf(store, scan);
  const row = rows.find((r) => r.key === k);
  if (!row || !row.ready) return null;
  if (scan.confirmed.has(k)) scan.confirmed.delete(k); else scan.confirmed.add(k);
  const on = scan.confirmed.has(k);
  paintFile(store);
  focusConfirm(k);
  const ready = rows.filter((r) => r.ready).length;
  announce(row.title + ', ' + rangeWords(row.from, row.to).toLowerCase() + (on ? ': confirmed. ' : ': not confirmed. ')
    + scan.confirmed.size + ' of ' + ready + ' ready sections confirmed.');
  return on;
}

/* Confirm all ready (`data-review-confirm-all`), from shell.js: every ready section ticked. The button is
   disabled once they all are, so focus goes to the review's line (A11Y-07). */
export function confirmAllReady(store) {
  const scan = scanFor(store);
  if (!scan || scan.status !== 'done') return 0;
  const rows = rowsOf(store, scan).filter((r) => r.ready);
  for (const r of rows) scan.confirmed.add(r.key);
  paintFile(store);
  const status = $(IDS.status);
  if (status && typeof status.focus === 'function') status.focus({ preventScroll: true });
  announce('All ' + plural(rows.length, 'ready section', 'ready sections') + ' confirmed.');
  return rows.length;
}

/* For the tests: forget every scan. */
export function forgetScans() {
  scans.clear();
}
