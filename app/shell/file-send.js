/*
  File N confirmed sections (WO-5.2): the review's last step. Each confirmed section becomes its own PDF
  and goes into the folder its student has NOW, one at a time, under a name numbered from the record as it is
  uploaded (WO-5.5), and each is recorded as it lands (WO-5.4). THE ONE
  FILE ON THE FILE SCREEN THAT SENDS ANYTHING: file.js and file-review.js read and review in the page and
  send nothing; this file asks for a token, reads the scan's bytes again, and hands the core's file job
  (core/logic/file-job.js) the adapter's upload (google/upload-pdf.js). tools/tests/file-review.test.mjs
  holds that file.js reaches Google only through here.

  ── A TEST, ON LOCALHOST ONLY ──

  Every filing is tagged (WO-5.3) and recorded (WO-5.4) now, but a run cut short cannot be checked against
  Drive yet (WO-5.7), and switching filing on is the owner's call. So it is on only at http://localhost
  (filingAllowed(), the one place that decides), the screen says it is a test and asks for test folders set
  for made-up students, and on the live site the button is there, disabled, with the reason (BTN-03: a
  control that vanishes is one the teacher hunts for).

  ── THE TAP ── (runFiling(), called straight from shell.js's click listener, through file.js)

    1. A token, asked for FIRST, before any await (auth.js ensureToken()), so a lapsed hour opens the
       sign-in window inside the tap. A refusal stops here: nothing is read or sent.
       The open year is remembered here: the run is recorded in it or not at all.
    2. The scan's bytes, read again from the file the teacher chose (file.js keeps the File, not its
       bytes: see its header, MEMORY). A file gone, changed in size, or now of another page count is
       refused by name, before anything is uploaded: the pages filed must be the pages reviewed. Their
       SHA-256 is taken now, for the run's record, and the bytes are let go.
    3. The scan parsed once (core/pdf/section-pdf.js openScan()), then the core's fileSections(), handed
       the roster snapshot AS A FUNCTION (rosterSnapshot() of the year as it is when it is called, so
       each upload reads the student's folder at that moment: a folder changed after the review is the
       one used), the assignment titles, the store and whether it may still be written (recordStore()),
       the scan's facts, the adapter, the clock, ids.js newId(), and each section's PDF. Every upload
       carries the run's id in its tags (WO-5.3).
    4. One answer per section: filed, or refused by name; said in a callout and aloud, with the run's page
       totals, "57 pages filed + 3 not filed = 60 scanned". A file whose name is not the one its row
       showed at the tap (an earlier copy was not filed, so no (2)) says so on its line (WO-5.5).

  A 401 drops the session (auth.js refused(), handed to the adapter as onTokenRefused), so the next tap
  asks for a sign-in. Pausing and going on (WO-5.6), progress per file and resume (WO-5.8) are not here:
  a run that stops says which sections were not tried, and the line says how far it got while it runs.

  ── THE RECORD ── (WO-5.4)

  The core writes it (file-job.js, THE RECORD), through recordStore(), this file's one store write. So the
  button is on edit-strip.js's WRITE_CONTROLS, and a read-only window starts no run.
    - EACH OF THE RUN'S SAVES IS FLUSHED, not left to the store's 800 ms debounce: the core awaits two a
      section, which would add about a minute to a class of thirty. The promise is the store's own,
      unchanged (core-contract.md § 2c); only the wait is shorter, and only here.
    - canRecord() is false once another window edits, or the year open is not the one the tap was made in:
      the run then stops before its next write or upload, and never writes into another year.
  A RUN LEFT "filing" is shown over the review, scan or no scan (paintInterrupted()): what it filed, and
  each upload that may or may not have landed. It is shown, not settled: WO-5.7 asks Drive. Only the
  editing window shows it, since in a read-only one the run may be going on in the other.

  NO STUDENT DATA IN ANY ADDRESS: the only address sent to is google/upload-pdf.js's constant UPLOAD_URL;
  the file's name, folder and tags go in the request body (tools/tests/addresses.test.mjs lists the call).
*/

import { fileSections } from '../core/logic/file-job.js';
import { RUN_ID_PREFIX, interruptedRuns } from '../core/logic/run-record.js';
import { openScan, sectionPdf } from '../core/pdf/section-pdf.js';
import { createUploadPdf } from '../google/upload-pdf.js';
import { sha256Hex } from '../google/snapshots.js';
import { accessToken, ensureToken, refused } from './auth.js';
import { CLIENT_ID } from './google-config.js';
import { loadPdfLibs } from './libs.js';
import { newId } from './ids.js';
import { localStamp } from './year-document.js';
import { displayDate } from './backup-file.js';
import { rosterSnapshot, assignmentsOf, rangeWords } from './file-review.js';

const plural = (n, one, many) => n + ' ' + (n === 1 ? one : many);

/* Filing is switched on only here (the header). Pure. */
export function filingAllowed(hostname) {
  return hostname === 'localhost';
}
export function hereAllowsFiling() {
  return typeof location !== 'undefined' && !!location && filingAllowed(location.hostname);
}

/* ── words ─────────────────────────────────────────────────────────────────────────────────── */

/* The button: 'File 12 confirmed sections', 'File 1 confirmed section'; with none, 'File confirmed sections'. */
export function sendWords(n) {
  return n > 0 ? 'File ' + plural(n, 'confirmed section', 'confirmed sections') : 'File confirmed sections';
}

/* The test callout's words (localhost), and the line in its place on the live site. */
export const TEST_WORDS = 'Test only. Filing uploads each confirmed section to its student’s Drive folder and '
  + 'records it in this school year. If filing is cut short, Portfolios cannot check yet which file landed. '
  + 'Use test folders set for made-up students, never a real student’s folder.';
export const OFF_WORDS = 'Filing to Drive is not switched on here yet: it is being tested. Confirming '
  + 'sections now changes nothing in Drive.';

/* What failed before any section was tried, by what failed. */
export function startProblemWords(reason) {
  switch (reason) {
    case 'scan_gone': return 'The scan could not be read again from this computer, so nothing was filed. It may have been moved, renamed or deleted since it was read. Choose it again, review it, and file.';
    case 'scan_changed': return 'The scan file has changed since it was read (its size or its page count is not the same), so nothing was filed: the pages filed must be the pages you reviewed. Choose it again, review it, and file.';
    case 'scan_unreadable': return 'The scan could not be opened again to copy its pages, so nothing was filed. Choose it again; if this comes back, report it with these words.';
    case 'read_only': return 'Portfolios is open in another window, and only one window can make changes at a time, so nothing was filed. Choose Edit here instead, then tap File again.';
    case 'year_changed': return 'Another school year was opened before filing began, so nothing was filed. Open the year this scan belongs to, and tap File again.';
    case 'libraries': return 'The PDF tools did not load, so nothing was filed. Reload the page and try again.';
    case 'popup_blocked': return 'The sign-in window was blocked, so nothing was filed. Allow pop-ups for this site and tap File again.';
    default: return 'You are not signed in to Google, so nothing was filed. Sign in when asked, or from Settings, and tap File again.';
  }
}

/* One line per refused section that was confirmed, naming it. `who(from)` is its row's title. */
export function refusalLine(a, who) {
  const where = rangeWords(a.from, a.to) + ' (' + (who(a.from) || 'this section') + ')';
  switch (a.why) {
    case 'no_folder': return where + ': no folder now, so it was not sent. Set the folder on the Roster screen.';
    case 'unknown_student': return where + ': the student is no longer in this year, so it was not sent.';
    case 'unknown_assignment': return where + ': the assignment is no longer in this year, so it was not sent.';
    case 'pdf_failed': return where + ': its pages could not be copied into a PDF, so it was not sent.';
    case 'upload_refused': if (a.unsure) return where + ': Google failed while taking the file' + (a.googleStatus ? ' (' + a.googleStatus + ')' : '') + '. It may or may not be in the folder: look before filing again.';
      return where + ': Google refused the file' + (a.googleStatus ? ' (' + a.googleStatus + ')' : '') + '. Check that the folder is still there and that you can add files to it.';
    case 'not_signed_in': return where + ': Google turned down the sign-in, so filing stopped here. Sign in and file again.';
    case 'network': return where + ': no answer from Google, so filing stopped here. This file may or may not be in the folder: look before filing again.';
    case 'upload_error': return where + ': the upload failed in a way Portfolios did not expect, so filing stopped here. This file may or may not be in the folder: look before filing again.';
    case 'not_attempted': return where + ': not tried, because filing stopped.';
    default: return where + ': not filed.';
  }
}

/* The run's page totals as the screen says them: '57 pages filed + 3 not filed = 60 scanned'. With an upload
   whose outcome is unknown, 'not known to be filed', which is all that can be said of its pages. */
export function filedSumWords(t, unsure) {
  return plural(t.filed, 'page', 'pages') + ' filed + ' + t.unfiled + (unsure ? ' not known to be filed' : ' not filed')
    + ' = ' + t.scanned + ' scanned';
}

/* Why the record stopped the run (file-job.js RECORD_STOPS), or that its end was not saved; '' otherwise. */
export function recordStopWords(out) {
  switch (out.stopped) {
    case 'save_failed': return 'A save to this computer failed, so filing stopped: a file is not uploaded unless its record can be kept. '
      + (out.recorded ? 'What was filed is recorded now.' : 'Storage may be full. Free up space before filing again.');
    case 'record_closed': return 'This window can no longer save to the school year this scan was filed from, because another window took over editing or another year was opened. So filing stopped: a file is not uploaded unless its record can be kept.';
    case 'record_unreadable': return 'This year’s record of earlier filings could not be read, so nothing was filed. Report it with these words.';
    default: return '';
  }
}

/*
  What a run says when it ends: { tone, head, sum, lines, after }. `out` is fileSections()'s answer; `shown(from)`
  the name a section's row had at the tap; `sum` the page totals. When the record stopped it, the first line says so.
    positive  every confirmed section filed
    caution   some confirmed sections not sent, the run not stopped (no folder, refused by Google…)
    danger    the run stopped
  Held and unconfirmed sections are one line, by page range: they were never going to be filed.
*/
export function resultWords(out, who, shown = () => '') {
  const filed = out.sections.filter((a) => a.status === 'filed');
  const tried = out.sections.filter((a) => a.status === 'refused' && a.why !== 'unresolved' && a.why !== 'not_confirmed');
  const skipped = out.sections.filter((a) => a.why === 'unresolved' || a.why === 'not_confirmed');
  const all = filed.length + tried.length;
  const tone = out.stopped ? 'danger' : tried.length ? 'caution' : 'positive';
  const head = 'Filed ' + filed.length + ' of ' + plural(all, 'confirmed section', 'confirmed sections')
    + (out.stopped ? ', then filing stopped.' : '.');
  const why = recordStopWords(out);
  const lines = why ? [why] : [];
  for (const a of tried) lines.push(refusalLine(a, who));
  for (const a of filed) {
    const was = shown(a.from);
    lines.push((who(a.from) || rangeWords(a.from, a.to)) + ': ' + a.name
      + (was && was !== a.name ? ' (its row said ' + was + '; the name is made from what is on record when the file is sent)' : '')
      + (a.recorded === false ? '. It is in the folder, but Portfolios could not record it: look before filing these pages again.' : ''));
  }
  const after = skipped.length
    ? 'Not filed, as the review left them: ' + skipped.map((a) => rangeWords(a.from, a.to).toLowerCase()).join(', ') + ' (held or not confirmed).'
    : '';
  const sum = out.totals ? filedSumWords(out.totals, out.sections.some((a) => a.unsure)) : '';
  return { tone, head, sum, lines, after };
}

const isEditing = (store) => (typeof store.editState === 'function' ? store.editState().editing : true);
const studentName = (s) => (s ? [s.last, s.first].map((v) => v.trim()).filter(Boolean).join(', ') : '');
const pagesWords = (pages) => (Array.isArray(pages) ? rangeWords(pages[0], pages[1]) : 'Its pages');

/*
  What an interrupted run says: { head, sum, lines, after }, from one of run-record.js interruptedRuns().
  Each upload that may or may not have landed first, then every file it filed.
*/
export function interruptedWords(item, doc) {
  const { run, filings } = item;
  const students = new Map(rosterSnapshot(doc).students.map((s) => [s.id, s]));
  const who = (id) => studentName(students.get(id)) || 'a student no longer in this year';
  const open = Array.isArray(run.open) ? run.open : [];
  const name = run.scan && run.scan.name ? run.scan.name : 'a scan';
  return {
    head: 'Filing ' + name + ' was cut short (started ' + displayDate(run.at) + '). '
      + (filings.length ? plural(filings.length, 'file was', 'files were') + ' filed and recorded.' : 'No file is recorded from it.'),
    sum: filedSumWords(item, true),
    lines: open.map((e) => pagesWords(e.pages) + ' (' + who(e.studentId) + '): the upload had started, so the file may or may not be in the folder.')
      .concat(filings.map((f) => who(f.studentId) + ': ' + f.name)),
    after: (open.length ? 'Portfolios cannot check Drive for this yet, so look in the folder first. ' : '')
      + 'To file the rest, choose the scan again and confirm only the sections not listed here: every section you confirm is uploaded, even one filed already.',
  };
}

/* ── the run ───────────────────────────────────────────────────────────────────────────────── */

/*
  The run's store and its canRecord() (THE RECORD, in the header), for the year open now. `why()` is what
  closed it, as startProblemWords() takes it, or ''.
*/
export function recordStore(store) {
  const yearNow = () => { const doc = store.getDoc(); return doc ? String(doc.docId || doc.year || '') : ''; };
  const began = yearNow();
  const why = () => (!began || yearNow() !== began ? 'year_changed' : isEditing(store) ? '' : 'read_only');
  return {
    why,
    canRecord: () => why() === '',
    store: {
      read: () => store.core.read(),
      update(fn) {
        const saved = store.core.update(fn);
        store.flush();
        return saved;
      },
    },
  };
}

/*
  The tap (the header's four steps). `scan` is file.js's: its `file` (the File chosen), `size`,
  `modified` and `pages`. `sections` are the review's, judged, in page order, each confirmed one marked
  `confirmed: true`. `onProgress` is called before each upload with { n, of, from, to }, `onRun` once with
  the run's id, before anything is recorded.
  → { ok: true, out } (fileSections()'s answer) or { ok: false, reason } with nothing sent.
  `deps` is for the tests: { ensure, loadLibs, uploadPdf, fetch, refused }.
*/
export function runFiling(store, scan, sections, deps = {}, onProgress, onRun) {
  const record = recordStore(store);
  const asked = typeof deps.ensure === 'function' ? deps.ensure() : ensureToken(CLIENT_ID);
  return Promise.resolve(asked).then(async (t) => {
    if (!t || !t.ok) return { ok: false, reason: (t && t.reason) || 'signed_out' };

    let bytes;
    try {
      bytes = new Uint8Array(await scan.file.arrayBuffer());
    } catch {
      return { ok: false, reason: 'scan_gone' };
    }
    if (typeof scan.size === 'number' && bytes.length !== scan.size) return { ok: false, reason: 'scan_changed' };

    const facts = { name: scan.name, bytes: bytes.length, sha256: await sha256Hex(bytes) };

    let libs;
    try {
      libs = await (deps.loadLibs || loadPdfLibs)();
    } catch {
      return { ok: false, reason: 'libraries' };
    }
    let opened;
    try {
      opened = await openScan(libs, bytes);
    } catch {
      return { ok: false, reason: 'scan_unreadable' };
    }
    bytes = null;
    if (opened.pageCount !== scan.pages.length) return { ok: false, reason: 'scan_changed' };

    /* The year may have been switched, or editing taken over, while the scan was read. */
    if (!record.canRecord()) return { ok: false, reason: record.why() };

    const uploadPdf = deps.uploadPdf || createUploadPdf({
      token: typeof deps.token === 'string' ? deps.token : () => accessToken(),
      fetch: deps.fetch,
      onTokenRefused: typeof deps.refused === 'function' ? deps.refused : refused,
    });
    const out = await fileSections(sections, {
      roster: () => rosterSnapshot(store.getDoc()),
      titleOf: (id) => { const a = assignmentsOf(store.getDoc()).find((x) => x.id === id); return a ? a.title : null; },
      store: record.store,
      canRecord: record.canRecord,
      scan: { ...facts, pages: opened.pageCount },
      now: () => localStamp(),
      google: { uploadPdf },
      sectionPdf: (from, to) => sectionPdf(libs, opened, from, to),
      newId: (prefix) => {
        const id = newId(prefix);
        if (prefix === RUN_ID_PREFIX && onRun) onRun(id);
        return id;
      },
      onProgress,
    });
    return { ok: true, out };
  });
}

/* ── the screen ────────────────────────────────────────────────────────────────────────────── */

function el(tag, className, words) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (words != null) node.textContent = words;
  return node;
}
function glyph(symbol) {
  const g = el('span', 'pf-callout-glyph', symbol);
  g.setAttribute('aria-hidden', 'true');
  return g;
}

/* The line under the button, for the filing state. Pure. */
export function filingLineWords(state, n, allowed, editing = true) {
  if (!allowed) return '';
  if (state && state.status === 'filing') {
    const p = state.progress;
    return p ? 'Filing ' + p.n + ' of ' + p.of + ': ' + rangeWords(p.from, p.to).toLowerCase() + (p.who ? ', ' + p.who : '') + '…'
      : 'Getting the scan’s pages ready to file…';
  }
  if (state && state.status === 'done' && state.filedAny) {
    return 'Filed from this scan. To file it again, choose it again: every section you confirm would be uploaded again, as a new file.';
  }
  if (!editing) return 'Portfolios is open in another window, so this one cannot file.';
  if (!n) return 'Confirm a section to file it.';
  return 'Each confirmed section becomes its own PDF and goes into its student’s folder as it is now, one at a time, under the name on its row. A (2) or (3) counts what has been filed by then.';
}

/*
  The filing block, under the review. `ids` names its elements (file.js owns them); `n` is how many ready
  sections are confirmed; `state` is the scan's filing state, or null: { status: 'filing' | 'done' |
  'failed', progress, result: resultWords()'s, problem, filedAny }; `allowed` is filingAllowed() here;
  `editing` false in a read-only window, which starts no run.
  → whether the button is the panel's primary (BTN-04: file.js gives Confirm all ready the other turn).
*/
export function paintFiling(ids, n, state, allowed, editing = true) {
  const $ = (id) => document.getElementById(id);
  const filing = !!(state && state.status === 'filing');
  const spent = !!(state && state.status === 'done' && state.filedAny);
  const btn = $(ids.button);
  const ready = allowed && editing && n > 0 && !filing && !spent;
  if (btn) {
    btn.textContent = sendWords(n);
    btn.disabled = !ready;
  }
  const test = $(ids.test);
  if (test) {
    test.textContent = '';
    test.className = allowed ? 'pf-callout pf-callout-caution' : 'pf-tab-status';
    if (allowed) test.append(glyph('⚠'), el('p', '', TEST_WORDS));
    else test.textContent = OFF_WORDS;
  }
  const line = $(ids.line);
  if (line) line.textContent = filingLineWords(state, n, allowed, editing);
  const box = $(ids.result);
  if (box) {
    box.textContent = '';
    const words = state && state.status === 'failed' ? { tone: 'danger', head: state.problem, lines: [], after: '' }
      : state && state.status === 'done' ? state.result : null;
    box.className = 'pf-callout ' + (words ? 'pf-callout-' + words.tone : 'hidden');
    if (words) {
      box.append(glyph(words.tone === 'positive' ? '✓' : words.tone === 'caution' ? '⚠' : '✕'), el('p', 'pf-callout-head', words.head));
      calloutBody(box, words);
    }
  }
  return ready;
}

/* Under a callout's head: the page totals, the list, and what comes after. */
function calloutBody(box, words) {
  if (words.sum) box.append(el('p', 'file-sum', words.sum));
  if (words.lines.length) {
    const list = el('ul', 'pf-callout-list');
    for (const line of words.lines) list.append(el('li', '', line));
    box.append(list);
  }
  if (words.after) box.append(el('p', '', words.after));
}

/*
  The runs left "filing" in the open year's record, one caution callout each, into the element `id`; hidden
  when there is none, and in a read-only window (the header). `going` is the id of the run this page is
  filing now, or whose result it is showing: that one is not said twice.
*/
export function paintInterrupted(id, store, going) {
  const box = document.getElementById(id);
  if (!box) return;
  const doc = store.getDoc();
  const runs = doc && isEditing(store) ? interruptedRuns(doc.portfolios).filter((r) => r.run.id !== going) : [];
  box.textContent = '';
  box.classList.toggle('hidden', !runs.length);
  for (const item of runs) {
    const words = interruptedWords(item, doc);
    const one = el('div', 'pf-callout pf-callout-caution');
    one.append(glyph('⚠'), el('p', 'pf-callout-head', words.head));
    calloutBody(one, words);
    box.append(one);
  }
}
