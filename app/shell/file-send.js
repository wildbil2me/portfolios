/*
  File N confirmed sections (WO-5.2): the review's last step. Each confirmed section becomes its own PDF
  and goes into the folder its student has NOW, under the name its row showed, one at a time. THE ONE
  FILE ON THE FILE SCREEN THAT SENDS ANYTHING: file.js and file-review.js read and review in the page and
  send nothing; this file asks for a token, reads the scan's bytes again, and hands the core's file job
  (core/logic/file-job.js) the adapter's upload (google/upload-pdf.js). tools/tests/file-review.test.mjs
  holds that file.js reaches Google only through here.

  ── A TEST, ON LOCALHOST ONLY ──

  Until each filing is recorded (WO-5.4), the app does not know what it filed: filing the same scan twice
  uploads every section twice. Every upload is tagged (WO-5.3), so the files can be found again
  (google/find-filed.js), but no screen looks yet. So filing is switched on only at http://localhost (filingAllowed()), the screen says it is
  a test and asks for test folders set for made-up students, and on the live site the button is there,
  disabled, with the reason (BTN-03: a control that vanishes is one the teacher hunts for). The work
  order's Out of scope; phase-5-file-to-drive.md: "Until WO-5.4 lands, nothing uploads into a real
  student's folder".

  ── THE TAP ── (runFiling(), called straight from shell.js's click listener, through file.js)

    1. A token, asked for FIRST, before any await (auth.js ensureToken()), so a lapsed hour opens the
       sign-in window inside the tap. A refusal stops here: nothing is read or sent.
    2. The scan's bytes, read again from the file the teacher chose (file.js keeps the File, not its
       bytes: see its header, MEMORY). A file gone, changed in size, or now of another page count is
       refused by name, before anything is uploaded: the pages filed must be the pages reviewed.
    3. The scan parsed once (core/pdf/section-pdf.js openScan()), then the core's fileSections(), handed
       the roster snapshot AS A FUNCTION (rosterSnapshot() of the year as it is when it is called, so
       each upload reads the student's folder at that moment: a folder changed after the review is the
       one used), the assignment titles, the store (read only), the adapter, ids.js newId() for
       the run's id, and each section's PDF. Every upload carries that id in its tags (WO-5.3).
    4. One answer per section: filed, or refused by name; said in a callout and aloud.

  A 401 drops the session (auth.js refused(), handed to the adapter as onTokenRefused), so the next tap
  asks for a sign-in. Pausing and going on (WO-5.6), progress per file and resume (WO-5.8) are not here:
  a run that stops says which sections were not tried, and the line says how far it got while it runs.

  WRITES NOTHING to the year document or the store: the run and filing records are WO-5.4's. So it is
  not on edit-strip.js's WRITE_CONTROLS yet; WO-5.4, which makes filing a write, puts it there.

  NO STUDENT DATA IN ANY ADDRESS: the only address sent to is google/upload-pdf.js's constant UPLOAD_URL;
  the file's name, folder and tags go in the request body (tools/tests/addresses.test.mjs lists the call).
*/

import { fileSections } from '../core/logic/file-job.js';
import { openScan, sectionPdf } from '../core/pdf/section-pdf.js';
import { createUploadPdf } from '../google/upload-pdf.js';
import { accessToken, ensureToken, refused } from './auth.js';
import { CLIENT_ID } from './google-config.js';
import { loadPdfLibs } from './libs.js';
import { newId } from './ids.js';
import { rosterSnapshot, assignmentsOf, rangeWords } from './file-review.js';

const plural = (n, one, many) => n + ' ' + (n === 1 ? one : many);

/* Filing is switched on only here, until it is recorded (the header). Pure. */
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
export const TEST_WORDS = 'Test only. Filing uploads each confirmed section to its student’s Drive folder, but '
  + 'Portfolios does not record yet what it filed, so it will not know a file is there, and filing again '
  + 'uploads it again. Use test folders set for made-up students, never a real student’s folder.';
export const OFF_WORDS = 'Filing to Drive is not switched on here yet: it is being tested. Confirming '
  + 'sections now changes nothing in Drive.';

/* What failed before any section was tried, by what failed. */
export function startProblemWords(reason) {
  switch (reason) {
    case 'scan_gone': return 'The scan could not be read again from this computer, so nothing was filed. It may have been moved, renamed or deleted since it was read. Choose it again, review it, and file.';
    case 'scan_changed': return 'The scan file has changed since it was read (its size or its page count is not the same), so nothing was filed: the pages filed must be the pages you reviewed. Choose it again, review it, and file.';
    case 'scan_unreadable': return 'The scan could not be opened again to copy its pages, so nothing was filed. Choose it again; if this comes back, report it with these words.';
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
    case 'upload_refused': return where + ': Google refused the file' + (a.status ? ' (' + a.status + ')' : '') + '. Check that the folder is still there and that you can add files to it.';
    case 'not_signed_in': return where + ': Google turned down the sign-in, so filing stopped here. Sign in and file again.';
    case 'network': return where + ': no answer from Google, so filing stopped here. This file may or may not be in the folder: look before filing again.';
    case 'upload_error': return where + ': the upload failed in a way Portfolios did not expect, so filing stopped here. This file may or may not be in the folder: look before filing again.';
    case 'not_attempted': return where + ': not tried, because filing stopped.';
    default: return where + ': not filed.';
  }
}

/*
  What a run says when it ends: { tone, head, lines, after }. `out` is fileSections()'s answer.
    positive  every confirmed section filed
    caution   some confirmed sections not sent, the run not stopped (no folder, refused by Google…)
    danger    the run stopped
  Held and unconfirmed sections are one line, by page range: they were never going to be filed.
*/
export function resultWords(out, who) {
  const filed = out.sections.filter((a) => a.status === 'filed');
  const tried = out.sections.filter((a) => a.status === 'refused' && a.why !== 'unresolved' && a.why !== 'not_confirmed');
  const skipped = out.sections.filter((a) => a.why === 'unresolved' || a.why === 'not_confirmed');
  const all = filed.length + tried.length;
  const tone = out.stopped ? 'danger' : tried.length ? 'caution' : 'positive';
  const head = 'Filed ' + filed.length + ' of ' + plural(all, 'confirmed section', 'confirmed sections')
    + (out.stopped ? ', then filing stopped.' : '.');
  const lines = [];
  for (const a of tried) lines.push(refusalLine(a, who));
  for (const a of filed) lines.push((who(a.from) || rangeWords(a.from, a.to)) + ': ' + a.name);
  const after = skipped.length
    ? 'Not filed, as the review left them: ' + skipped.map((a) => rangeWords(a.from, a.to).toLowerCase()).join(', ') + ' (held or not confirmed).'
    : '';
  return { tone, head, lines, after };
}

/* ── the run ───────────────────────────────────────────────────────────────────────────────── */

/* The record store, read only: the shell's store.core, or the block from the document a test hands in. */
function readerOf(store) {
  if (store && store.core && typeof store.core.read === 'function') return store.core;
  return { read: () => { const doc = store.getDoc(); return doc && doc.portfolios ? doc.portfolios : null; } };
}

/*
  The tap (the header's four steps). `scan` is file.js's: its `file` (the File chosen), `size`,
  `modified` and `pages`. `sections` are the review's, judged, in page order, each confirmed one marked
  `confirmed: true`. `onProgress` is called before each upload with { n, of, from, to }.
  → { ok: true, out } (fileSections()'s answer) or { ok: false, reason } with nothing sent.
  `deps` is for the tests: { ensure, loadLibs, uploadPdf, fetch, refused }.
*/
export function runFiling(store, scan, sections, deps = {}, onProgress) {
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

    const uploadPdf = deps.uploadPdf || createUploadPdf({
      token: typeof deps.token === 'string' ? deps.token : () => accessToken(),
      fetch: deps.fetch,
      onTokenRefused: typeof deps.refused === 'function' ? deps.refused : refused,
    });
    const out = await fileSections(sections, {
      roster: () => rosterSnapshot(store.getDoc()),
      titleOf: (id) => { const a = assignmentsOf(store.getDoc()).find((x) => x.id === id); return a ? a.title : null; },
      store: readerOf(store),
      google: { uploadPdf },
      sectionPdf: (from, to) => sectionPdf(libs, opened, from, to),
      newId: (prefix) => newId(prefix),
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
export function filingLineWords(state, n, allowed) {
  if (!allowed) return '';
  if (state && state.status === 'filing') {
    const p = state.progress;
    return p ? 'Filing ' + p.n + ' of ' + p.of + ': ' + rangeWords(p.from, p.to).toLowerCase() + (p.who ? ', ' + p.who : '') + '…'
      : 'Getting the scan’s pages ready to file…';
  }
  if (state && state.status === 'done' && state.filedAny) {
    return 'Filed from this scan. To file it again, choose it again: nothing is recorded yet, so every section would be uploaded again.';
  }
  if (!n) return 'Confirm a section to file it.';
  return 'Each confirmed section becomes its own PDF and goes into its student’s folder as it is now, under the name on its row, one at a time.';
}

/*
  The filing block, under the review. `ids` names its elements (file.js owns them); `n` is how many ready
  sections are confirmed; `state` is the scan's filing state, or null: { status: 'filing' | 'done' |
  'failed', progress, result: resultWords()'s, problem, filedAny }; `allowed` is filingAllowed() here.
  → whether the button is the panel's primary (BTN-04: file.js gives Confirm all ready the other turn).
*/
export function paintFiling(ids, n, state, allowed) {
  const $ = (id) => document.getElementById(id);
  const filing = !!(state && state.status === 'filing');
  const spent = !!(state && state.status === 'done' && state.filedAny);
  const btn = $(ids.button);
  const ready = allowed && n > 0 && !filing && !spent;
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
  if (line) line.textContent = filingLineWords(state, n, allowed);
  const box = $(ids.result);
  if (box) {
    box.textContent = '';
    const words = state && state.status === 'failed' ? { tone: 'danger', head: state.problem, lines: [], after: '' }
      : state && state.status === 'done' ? state.result : null;
    box.className = 'pf-callout ' + (words ? 'pf-callout-' + words.tone : 'hidden');
    if (words) {
      box.append(glyph(words.tone === 'positive' ? '✓' : words.tone === 'caution' ? '⚠' : '✕'), el('p', 'pf-callout-head', words.head));
      if (words.lines.length) {
        const list = el('ul', 'pf-callout-list');
        for (const line of words.lines) list.append(el('li', '', line));
        box.append(list);
      }
      if (words.after) box.append(el('p', '', words.after));
    }
  }
  return ready;
}
