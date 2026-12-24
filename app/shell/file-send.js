/*
  File N confirmed sections (WO-5.2): the review's last step. Each confirmed section becomes its own PDF
  and goes into the folder its student has NOW, one at a time, under a name numbered from the record as it is
  uploaded (WO-5.5), and each is recorded as it lands (WO-5.4). THE ONE
  FILE ON THE FILE SCREEN THAT UPLOADS ANYTHING: file.js and file-review.js read and review in the page and
  send nothing, and file-check.js (WO-5.7) only asks Google for a list; this file asks for a token, reads the scan's bytes again, and hands the core's file job
  (core/logic/file-job.js) the adapter's upload (google/upload-pdf.js). tools/tests/file-review.test.mjs
  holds that file.js reaches Google only through these two.

  ── WHERE FILING WORKS ── (WO-5.11)

  filingAllowed() is the one place that decides, by the page's exact host name:
    portfolios.hwgteach.com   the live site: filing, with nothing over the button
    localhost                 filing, under a caution callout (TEST_WORDS) asking for test folders set for
                              made-up students, since this is where the app is worked on. filingIsTest() picks
                              the callout and nothing else
    any other host            a Pages preview, a LAN address: the button is there, disabled, and OFF_WORDS says
                              where filing works (BTN-03: a control that vanishes is one the teacher hunts for)
  Every filing is tagged (WO-5.3) and recorded (WO-5.4), a refusal names its student (WO-5.6), and a run cut
  short can be checked against Drive (WO-5.7, file-check.js), which is what the live site waited for.

  ── THE TAP ── (runFiling(), called straight from shell.js's click listener, through file.js)

    1. A token, asked for FIRST, before any await (auth.js ensureToken()), so a lapsed hour opens the
       sign-in window inside the tap. A refusal stops here: nothing is read or sent.
       The open year is remembered here: the run is recorded in it or not at all.
    2. The scan's bytes, read again from the file the teacher chose (file.js keeps the File, not its
       bytes: see its header, MEMORY). A file gone, changed in size, or now of another page count is
       refused by name, before anything is uploaded: the pages filed must be the pages reviewed. Their
       SHA-256, for the run's record, must be the one taken when the scan was read (WO-5.8), and the bytes
       are let go.
    3. The scan parsed once (core/pdf/section-pdf.js openScan()), then the core's fileSections(), handed
       the roster snapshot AS A FUNCTION (rosterSnapshot() of the year as it is when it is called, so
       each upload reads the student's folder at that moment: a folder changed after the review is the
       one used), the assignment titles, the store and whether it may still be written (recordStore()),
       the scan's facts, the adapter, the clock, ids.js newId(), and each section's PDF. Every upload
       carries the run's id in its tags (WO-5.3).
    4. One answer per section: filed, or refused by name; said in a callout and aloud, with the run's page
       totals, "57 pages filed + 3 not filed = 60 scanned". A file whose name is not the one its row
       showed at the tap (an earlier copy was not filed, so no (2)) says so on its line (WO-5.5).

  ── THE SAME SCAN AGAIN, AND A RUN CUT SHORT ── (WO-5.8)

  scanSha256() is taken as a scan is read (file.js), so the review can lock what this scan's runs have filed from the
  first drawing. The core asks the record again, by the bytes read at the tap, before each upload (file-job.js).
  File N confirmed sections goes on with this scan's run that was cut short, when there is one: the same run, and the
  line under the button says so before the tap. File again, on a refused row or a filed one, is always a new run.
  A DIFFERENT SCAN GOES ON WITH NOTHING: the callout of the run cut short names both files and says so, and the scan is
  reviewed and filed as its own. While a run goes on the line counts what is filed, "12 of 30 filed", with a resumed
  run's earlier files in it, and each row says where it is (file-review.js).

  ── A REFUSAL, AND A PAUSE ── (WO-5.6)

  A folder that refuses its file is that section's own trouble: it is named, and the run goes on. The review
  holds the section with Google's answer, Pick this folder… and File again (file-review.js, AFTER FILING), and
  either is a NEW RUN of that section alone, through runFiling() like any other. File all N refused sections again, in the
  callout, sends the rest of them at once but the ⚠ Long ones, which the callout counts (WO-5.12).

  A 401 and no answer will fail for everyone, so the run PAUSES (file-job.js) and this page holds it, scan and
  all, until a tap: there is no timer. The callout says why, whose file it was and what a tap will do with it:
    Sign in and go on   after a 401, which drops the session (auth.js refused(), handed to the adapter as
                        onTokenRefused), or a sign-in that lapsed. The section Google turned away is sent first
    Try again           after no answer. The section that got none MAY BE in its folder, so it is not sent
                        again, and the words say so; the run goes on with the next
    Stop filing         ends the run, recorded, so the review can be changed and the rest filed later
  resumeCheck() runs before either goes on. It asks for a sign-in first, inside the tap, and after no answer it
  then asks Google a question that changes nothing (google/reach.js), so a tap made with the network still down
  sends no file and leaves no second section unknown. A check that fails leaves the run paused, saying why.
  A page closed while paused leaves a run cut short, as below.

  ── THE RECORD ── (WO-5.4)

  The core writes it (file-job.js, THE RECORD), through recordStore(), this file's one store write. So the
  button is on edit-strip.js's WRITE_CONTROLS, and a read-only window starts no run.
    - EACH OF THE RUN'S SAVES IS FLUSHED, not left to the store's 800 ms debounce: the core awaits two a
      section, which would add about a minute to a class of thirty. The promise is the store's own,
      unchanged (core-contract.md § 2c); only the wait is shorter, and only here.
    - canRecord() is false once another window edits, or the year open is not the one the tap was made in:
      the run then stops before its next write or upload, and never writes into another year.
  A RUN LEFT "filing" is shown over the review, scan or no scan (paintInterrupted()): what it filed, and
  each upload that may or may not have landed, with Check against Drive in it when there is one (WO-5.7,
  file-check.js): offered, never run without a tap. Only the
  editing window shows it, since in a read-only one the run may be going on in the other.

  NO STUDENT DATA IN ANY ADDRESS: the only address sent to is google/upload-pdf.js's constant UPLOAD_URL;
  the file's name, folder and tags go in the request body (tools/tests/addresses.test.mjs lists the call); and reach.js's constant REACH_URL.
*/

import { fileSections } from '../core/logic/file-job.js';
import { interruptedRuns } from '../core/logic/run-record.js';
import { cutShortRun } from '../core/logic/scan-record.js';
import { openScan, sectionPdf } from '../core/pdf/section-pdf.js';
import { createUploadPdf } from '../google/upload-pdf.js';
import { createReachGoogle } from '../google/reach.js';
import { sha256Hex } from '../google/snapshots.js';
import { accessToken, ensureToken, refused } from './auth.js';
import { CLIENT_ID } from './google-config.js';
import { pickFolders } from './picker.js';
import { loadPdfLibs } from './libs.js';
import { newId } from './ids.js';
import { localStamp } from './year-document.js';
import { displayDate } from './backup-file.js';
import { rosterSnapshot, assignmentsOf, rangeWords, refusedWords, longRefusedWords } from './file-review.js';

const plural = (n, one, many) => n + ' ' + (n === 1 ? one : many);

/*
  Does filing work on this host (WHERE FILING WORKS, in the header). EXACT STRINGS, NEVER A SUFFIX OR A PATTERN, as
  auth.js hostAllowsSignIn() has them: a preview address or a lookalike is refused. Pure, so the tests can ask about
  hosts no test is served from.
*/
export function filingAllowed(hostname) {
  return hostname === 'portfolios.hwgteach.com' || hostname === 'localhost';
}
/* Is filing there a try-out, which asks for test folders? It picks the callout and never whether filing works. Pure. */
export function filingIsTest(hostname) {
  return hostname === 'localhost';
}
const hostHere = () => (typeof location !== 'undefined' && location ? location.hostname : '');
export const hereAllowsFiling = () => filingAllowed(hostHere());
export const hereIsTest = () => filingIsTest(hostHere());

/* ── words ─────────────────────────────────────────────────────────────────────────────────── */

/* The button: 'File 12 confirmed sections', 'File 1 confirmed section'; with none, 'File confirmed sections'. */
export function sendWords(n) {
  return n > 0 ? 'File ' + plural(n, 'confirmed section', 'confirmed sections') : 'File confirmed sections';
}

/* The test callout's words (localhost), and the line in its place on a host where filing does not work. The live
   site shows neither. */
export const TEST_WORDS = 'Test only. Filing uploads each confirmed section to its student’s Drive folder and '
  + 'records it in this school year. If filing is cut short, Check against Drive finds out which files landed. '
  + 'Use test folders set for made-up students, never a real student’s folder.';
export const OFF_WORDS = 'Filing to Drive works only at portfolios.hwgteach.com, and at localhost on the computer '
  + 'serving Portfolios. This address is neither, so confirming sections here changes nothing in Drive.';

/* What failed before any section was tried, by what failed. */
export function startProblemWords(reason) {
  switch (reason) {
    case 'scan_gone': return 'The scan could not be read again from this computer, so nothing was filed. It may have been moved, renamed or deleted since it was read. Choose it again, review it, and file.';
    case 'scan_changed': return 'The scan file has changed since it was read (its contents are not the same), so nothing was filed: the pages filed must be the pages you reviewed. Choose it again, review it, and file.';
    case 'scan_unreadable': return 'The scan could not be opened again to copy its pages, so nothing was filed. Choose it again; if this comes back, report it with these words.';
    case 'read_only': return 'Portfolios is open in another window, and only one window can make changes at a time, so nothing was filed. Choose Edit here instead, then tap File again.';
    case 'year_changed': return 'Another school year was opened before filing began, so nothing was filed. Open the year this scan belongs to, and tap File again.';
    case 'libraries': return 'The PDF tools did not load, so nothing was filed. Reload the page and try again.';
    case 'popup_blocked': return 'The sign-in window was blocked, so nothing was filed. Allow pop-ups for this site and tap File again.';
    default: return 'You are not signed in to Google, so nothing was filed. Sign in when asked, or from Settings, and tap File again.';
  }
}

/* One line per refused section that was confirmed, naming it. `who(from)` is its row's title, `person(from)` the
   student's name as a sentence says it. */
export function refusalLine(a, who, person = who) {
  if (a.again) return refusalLine({ ...a, again: false }, who, person) + ' The file already there is as it was.';
  const where = rangeWords(a.from, a.to) + ' (' + (who(a.from) || 'this section') + ')';
  switch (a.why) {
    case 'no_folder': return where + ': no folder now, so it was not sent. Set the folder on the Roster screen.';
    case 'unknown_student': return where + ': the student is no longer in this year, so it was not sent.';
    case 'unknown_assignment': return where + ': the assignment is no longer in this year, so it was not sent.';
    case 'pdf_failed': return rangeWords(a.from, a.to) + ': ' + refusedWords(a, person(a.from));
    case 'upload_refused': if (a.unsure) return where + ': Google failed while taking the file' + (a.googleStatus ? ' (' + a.googleStatus + ')' : '') + '. It may or may not be in the folder: Check against Drive finds out, and its pages stay locked until then.';
      return rangeWords(a.from, a.to) + ': ' + refusedWords(a, person(a.from));
    case 'not_signed_in': return where + ': not sent, because the Google sign-in had ended, and filing stopped here.';
    case 'network': return where + ': no answer from Google. This file may or may not be in the folder: Check against Drive finds out, and its pages stay locked until then.';
    case 'upload_error': return where + ': the upload failed in a way Portfolios did not expect, so filing stopped here. This file may or may not be in the folder: Check against Drive finds out, and its pages stay locked until then.';
    case 'not_attempted': return where + ': not tried, because filing stopped.';
    default: return where + ': not filed.';
  }
}

/* The run's page totals as the screen says them: '57 pages filed + 3 not filed = 60 scanned'. With an upload
   whose outcome is unknown, 'not known to be filed', which is all that can be said of its pages. `before` is the
   pages earlier runs of this scan filed (WO-5.6), which this run's own totals count as unfiled:
   '2 pages filed + 55 filed before + 3 not filed = 60 scanned'. */
export function filedSumWords(t, unsure, before = 0, when = 'filed before') {
  return plural(t.filed, 'page', 'pages') + ' filed + ' + (before ? before + ' ' + when + ' + ' : '')
    + (t.unfiled - before) + (unsure ? ' not known to be filed' : ' not filed') + ' = ' + t.scanned + ' scanned';
}

/* A pause's callout: { head, lines, resume } (WO-5.6). `p` is file-job.js's onPause()'s, with `filed` and `of`, the
   run's count so far, and `problem`, why the last tap did not go on. `resume` is the button that goes on. */
export function pausedWords(p, who) {
  const where = rangeWords(p.from, p.to) + ' (' + (who(p.from) || 'this section') + ')';
  const signIn = p.why === 'not_signed_in';
  const lines = p.problem ? [p.problem] : [];
  if (p.unsent) lines.push(where + ': may or may not be in the folder, since Google gave no answer. It is not sent again here. Once filing ends, Check against Drive finds out.');
  if (signIn) {
    lines.push(p.unsent ? plural(p.left, 'section is', 'sections are') + ' still to be filed.'
      : where + ': not sent. Sign in, and filing goes on from there: ' + plural(p.left, 'section', 'sections') + ' to go.');
  } else lines.push('Try again goes on with the ' + (p.left === 1 ? 'one section' : p.left + ' sections') + ' after it, once Google answers.');
  return {
    head: 'Filing is paused: ' + (signIn ? 'the Google sign-in has ended.' : 'Google gave no answer.') + ' '
      + p.filed + ' of ' + p.of + ' filed so far.',
    lines,
    resume: signIn ? 'Sign in and go on' : 'Try again',
  };
}

/* Why a tap of Sign in and go on, or Try again, left the run paused. */
export function resumeProblemWords(reason) {
  switch (reason) {
    case 'network': return 'Google still cannot be reached, so nothing more was sent. Check the network, then try again.';
    case 'popup_blocked': return 'The sign-in window was blocked. Allow pop-ups for this site, then tap again.';
    case 'popup_closed': return 'The sign-in window closed before it finished. Tap again when you are ready.';
    case 'not_signed_in': return 'Google answered, and the sign-in has ended.';
    default: return 'The sign-in did not finish. Tap again when you are ready.';
  }
}

/* What a Pick this folder… that brought no folder back says, or '' for one she closed. */
export function pickProblemWords(out) {
  if (out.ok) return out.folders.length ? '' : 'Nothing you chose was a folder. Pick the student’s folder itself.';
  if (out.reason === 'cancelled') return '';
  if (out.reason === 'no_key') return 'This copy of Portfolios does not have the Google key its file picker needs. Change folder… on the Roster screen takes a pasted link.';
  if (out.reason === 'network') return 'Google could not be reached, so its file picker did not open. Check the network, then try again.';
  if (out.signIn === 'popup_blocked') return 'The sign-in window was blocked. Allow pop-ups for this site, then tap Pick this folder… again.';
  return 'Picking a folder needs you signed in to Google, and the sign-in did not finish. Tap Pick this folder… again.';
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

/* The whys of a section this run was never going to send: as the review left it, or an earlier run's. */
const NOT_SENT = ['unresolved', 'not_confirmed', 'already_filed', 'may_be_filed'];

/*
  What a run says when it ends: { tone, head, sum, lines, after }. `out` is fileSections()'s answer; `shown(from)`
  the name a section's row had at the tap; `person(from)` as refusalLine()'s; `sum` the page totals. When the record stopped it, the first line says so.
    positive  every confirmed section filed
    caution   some confirmed sections not sent, the run not stopped (no folder, refused by Google…)
    danger    the run stopped
  Held and unconfirmed sections are one line, by page range: they were never going to be filed.
*/
export function resultWords(out, who, shown = () => '', person = who) {
  const again = out.sections.some((a) => a.again);
  const filed = out.sections.filter((a) => a.status === 'filed');
  const tried = out.sections.filter((a) => a.status === 'refused' && !NOT_SENT.includes(a.why));
  const skipped = out.sections.filter((a) => a.why === 'unresolved' || a.why === 'not_confirmed');
  const all = filed.length + tried.length;
  const tone = out.stopped ? 'danger' : tried.length ? 'caution' : 'positive';
  const head = again ? (filed.length ? 'Filed again, as a file of its own.' : 'Not filed again.') : 'Filed ' + filed.length + ' of ' + plural(all, 'confirmed section', 'confirmed sections')
    + (out.stopped ? ', then filing stopped.' : '.');
  const why = recordStopWords(out);
  const lines = why ? [why] : [];
  for (const a of tried) lines.push(refusalLine(a, who, person));
  /* An earlier upload still in doubt (WO-5.8): not this run's failure, and not to be missed under a ✓. */
  for (const a of out.sections.filter((x) => x.why === 'may_be_filed')) {
    lines.push(rangeWords(a.from, a.to) + (who(a.from) ? ' (' + who(a.from) + ')' : '')
      + ': not sent, since an upload cut short earlier may have put it in the folder. Check against Drive finds out.');
  }
  for (const a of filed) {
    const was = shown(a.from);
    lines.push((who(a.from) || rangeWords(a.from, a.to)) + ': ' + a.name
      + (was && was !== a.name ? ' (its row said ' + was + '; the name is made from what is on record when the file is sent)' : '')
      + (a.recorded === false ? '. It is in the folder, but Portfolios could not record it. If this page is reloaded, Check against Drive finds it.' : ''));
  }
  const after = skipped.length
    ? 'Not filed, as the review left them: ' + skipped.map((a) => rangeWords(a.from, a.to).toLowerCase()).join(', ') + ' (held or not confirmed).'
    : '';
  /* A section filed again and refused was filed before all the same, so its pages are too. */
  const wasFiled = (a) => a.why === 'already_filed' || (a.again && a.status === 'refused');
  const before = out.sections.reduce((n, a) => n + (wasFiled(a) ? a.to - a.from + 1 : 0), 0);
  const sum = out.totals ? filedSumWords(out.totals, out.sections.some((a) => !wasFiled(a) && (a.unsure || a.why === 'may_be_filed')), before) : '';
  return { tone, head, sum, lines, after };
}

const isEditing = (store) => (typeof store.editState === 'function' ? store.editState().editing : true);
const studentName = (s) => (s ? [s.last, s.first].map((v) => v.trim()).filter(Boolean).join(', ') : '');
const pagesWords = (pages) => (Array.isArray(pages) ? rangeWords(pages[0], pages[1]) : 'Its pages');

/*
  What an interrupted run says: { head, sum, lines, after }, from one of run-record.js interruptedRuns().
  Each upload that may or may not have landed first, then every file it filed. `here` is the scan open in the review, or
  null: { name, same, resumes }, whether it is this run's scan, and whether File goes on with this very run (WO-5.8).
*/
export function interruptedWords(item, doc, here = null) {
  const { run, filings } = item;
  const students = new Map(rosterSnapshot(doc).students.map((s) => [s.id, s]));
  const who = (id) => studentName(students.get(id)) || 'a student no longer in this year';
  const open = (Array.isArray(run.open) ? run.open : []).concat(item.doubtful);
  const name = run.scan && run.scan.name ? run.scan.name : 'a scan';
  let next;
  if (here && here.same) {
    next = item.ended ? 'This is that scan: what is filed, or may be, is locked below.'
      : here.resumes ? 'This is that scan. What is filed, or may be, is locked below. Confirm the rest, and File goes on from there.'
        : 'This is that scan. File goes on with its latest filing cut short, and this one ends with it.';
  } else {
    next = (item.ended ? 'To file what was left, choose ' + name + ' again' : 'To go on with it, choose ' + name + ' again')
      + ': what is filed, or may be, is locked, and only what you confirm of the rest is uploaded.';
    if (here) next = here.name + ' is a different scan, so it does not go on with this filing. You can review it and file it as its own. ' + next;
  }
  return {
    head: 'Filing ' + name + (item.ended ? ' ended with an upload in doubt' : ' was cut short') + ' (started ' + displayDate(run.at) + '). '
      + (filings.length ? plural(filings.length, 'file was', 'files were') + ' filed and recorded.' : 'No file is recorded from it.'),
    /* `doubtful` is what another run of the same scan left unknown: unlisted, it would read as safe to file again.
       With none of either (a run closed while paused for a sign-in) nothing is in doubt. */
    sum: filedSumWords(item, item.unknown, item.elsewhere, 'filed separately'),
    lines: open.map((e) => pagesWords(e.pages) + ' (' + who(e.studentId) + '): the upload had started, so the file may or may not be in the folder.')
      .concat(filings.map((f) => who(f.studentId) + ': ' + f.name))
      .concat(item.others.map((f) => who(f.studentId) + ': ' + f.name + ', filed separately from the same scan')),
    after: (open.length ? 'Check against Drive finds out what landed: do that first. ' : '')
      + next,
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
  the run's id, before anything is recorded. `onPause` is file-job.js's: the scan's pages are held until it answers.
  `resume` goes on with this scan's run that was cut short, when there is one (WO-5.8).
  → { ok: true, out } (fileSections()'s answer) or { ok: false, reason } with nothing sent.
  `deps` is for the tests: { ensure, loadLibs, uploadPdf, fetch, refused }.
*/
export function runFiling(store, scan, sections, deps = {}, onProgress, onRun, onPause, resume = false) {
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
    if (scan.sha256 && facts.sha256 !== scan.sha256) return { ok: false, reason: 'scan_changed' };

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

    const uploadPdf = deps.uploadPdf || createUploadPdf(googleOpts(deps));
    const out = await fileSections(sections, {
      roster: () => rosterSnapshot(store.getDoc()),
      titleOf: (id) => { const a = assignmentsOf(store.getDoc()).find((x) => x.id === id); return a ? a.title : null; },
      store: record.store,
      canRecord: record.canRecord,
      scan: { ...facts, pages: opened.pageCount },
      now: () => localStamp(),
      google: { uploadPdf },
      sectionPdf: (from, to) => sectionPdf(libs, opened, from, to),
      newId,
      onRun,
      onProgress,
      onPause,
      resume,
    });
    return { ok: true, out };
  });
}

/* A scan's SHA-256 as it is read (WO-5.8), or '' where the browser will not make one: an address that is neither https nor
   localhost, where filing does not work either. */
export async function scanSha256(bytes) {
  try { return await sha256Hex(bytes); } catch { return ''; }
}

/* What each adapter call is made with: the token read as it is sent, and a 401 dropping the session. */
export function googleOpts(deps) {
  return {
    token: typeof deps.token === 'string' ? deps.token : () => accessToken(),
    fetch: deps.fetch,
    onTokenRefused: typeof deps.refused === 'function' ? deps.refused : refused,
  };
}

/*
  May a paused run go on? (The header, A REFUSAL, AND A PAUSE.) CALLED STRAIGHT FROM THE TAP: ensureToken() is the
  first thing it does, before any await. `why` is what paused it. → { ok: true } or { ok: false, reason }: one of
  auth.js's, or 'network' or 'not_signed_in' from asking Google. `deps` as runFiling()'s.
*/
export function resumeCheck(why, deps = {}) {
  const asked = typeof deps.ensure === 'function' ? deps.ensure() : ensureToken(CLIENT_ID);
  return Promise.resolve(asked).then((t) => {
    if (!t || !t.ok) return { ok: false, reason: (t && t.reason) || 'signed_out' };
    return why === 'network' ? createReachGoogle(googleOpts(deps))() : { ok: true };
  });
}

/* One folder from Google's Picker, for a student whose folder refused a file: WO-2.5's single pick. CALLED STRAIGHT
   FROM THE TAP. → pickFolders()'s answer. */
export function pickOne(deps = {}) {
  return (deps.pickFolders || pickFolders)({ single: true });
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

/* The line under the button, for the filing state. `scan` is what the review holds: { filedAny, ready, resumes }, whether a
   section of it is filed, how many are ready and not, and how many files the run File would go on with has filed, or -1
   when it would start a new one. Pure. */
export function filingLineWords(state, n, allowed, editing = true, { filedAny = false, ready = 0, resumes = -1 } = {}) {
  if (!allowed) return '';
  if (state && state.paused) {
    return state.paused.asking ? 'Waiting for Google…'
      : 'Filing is paused. The review can be changed again once filing ends: go on, or stop filing.';
  }
  if (state && state.status === 'filing') {
    const p = state.progress;
    return p ? 'Filing ' + (p.before + p.n) + ' of ' + (p.before + p.of) + ': ' + rangeWords(p.from, p.to).toLowerCase() + (p.who ? ', ' + p.who : '') + '… '
      + (p.before + p.filed) + ' of ' + (p.before + p.of) + ' filed.'
      : 'Getting the scan’s pages ready to file…';
  }
  if (!editing) return 'Portfolios is open in another window, so this one cannot file.';
  if (!n && filedAny) {
    return (ready ? 'Confirm a section to file it. What is filed from this scan is locked, and is not sent again.' : 'Everything ready in this scan is filed, and is not sent again.')
      + ' To file a section a second time, use File again… on its row.';
  }
  if (!n) return 'Confirm a section to file it.';
  if (resumes >= 0) {
    return 'This goes on with the filing that was cut short, with ' + plural(resumes, 'file', 'files') + ' filed so far. Only the sections confirmed now are sent, one at a time, each into its student’s folder as it is now.';
  }
  return 'Each confirmed section becomes its own PDF and goes into its student’s folder as it is now, one at a time, under the name on its row. A (2) or (3) counts what has been filed by then.';
}

/*
  The filing block, under the review. `ids` names its elements (file.js owns them); `n` is how many ready
  sections are confirmed and not filed yet; `state` is the scan's filing state, or null: { status: 'filing' | 'done' |
  'failed', progress, paused, result: resultWords()'s, problem, again }: `paused` is pausedWords()'s words,
  with `asking` while a tap is being answered, and `again` how many File all … refused sections again would send;
  `allowed` is filingAllowed() here; `editing` false in a read-only window, which starts no run; `testing` is
  filingIsTest() here, for the test callout; `scan` filingLineWords()'s, with `longRefused`, how many refused ⚠
  Long sections wait for their own File again (WO-5.12), said in the callout, or in one of its own when no result is shown.
  The button drops its “all” while any wait: File 3 refused sections again.
  With filing allowed and no test, that element is hidden, not left empty.
  → whether the button is the panel's primary (BTN-04: file.js gives it to Confirm all ready while that has a section to tick).
*/
export function paintFiling(ids, n, state, allowed, editing = true, testing = false, scan = {}) {
  const $ = (id) => document.getElementById(id);
  const filing = !!(state && state.status === 'filing');
  const btn = $(ids.button);
  const ready = allowed && editing && n > 0 && !filing;
  if (btn) {
    btn.textContent = sendWords(n);
    btn.disabled = !ready;
  }
  const test = $(ids.test);
  if (test) {
    test.textContent = '';
    test.className = !allowed ? 'pf-tab-status' : testing ? 'pf-callout pf-callout-caution' : 'hidden';
    if (!allowed) test.textContent = OFF_WORDS;
    else if (testing) test.append(glyph('⚠'), el('p', '', TEST_WORDS));
  }
  const line = $(ids.line);
  if (line) line.textContent = filingLineWords(state, n, allowed, editing, scan);
  const box = $(ids.result);
  if (box) {
    box.textContent = '';
    const paused = filing && state.paused ? state.paused : null;
    const words = paused ? { tone: 'caution', head: paused.head, lines: paused.lines, after: '' }
      : state && state.status === 'failed' ? { tone: 'danger', head: state.problem, lines: [], after: '' }
      : state && state.status === 'done' ? state.result : null;
    const left = longRefusedWords(scan.longRefused);
    box.className = 'pf-callout ' + (words ? 'pf-callout-' + words.tone : left ? 'pf-callout-caution' : 'hidden');
    if (words) {
      box.append(glyph(words.tone === 'positive' ? '✓' : words.tone === 'caution' ? '⚠' : '✕'), el('p', 'pf-callout-head', words.head));
      calloutBody(box, words);
    }
    if (left) box.append(...(words ? [] : [glyph('⚠')]), el('p', '', left));
    const actions = [];
    if (paused) {
      actions.push(actionBtn(paused.resume, 'data-file-resume', editing && !paused.asking, true));
      actions.push(actionBtn('Stop filing', 'data-file-stop', editing && !paused.asking));
    } else if (words && state.again > 1) {
      actions.push(actionBtn('File ' + (left ? '' : 'all ') + state.again + ' refused sections again', 'data-file-again', editing));
      actions[0].setAttribute('data-file-again', 'all');
    }
    if (actions.length) {
      const bar = el('div', 'pf-callout-actions pf-confirm-actions');
      bar.append(...actions);
      box.append(bar);
    }
  }
  return ready;
}

function actionBtn(words, hook, on, primary) {
  const b = el('button', 'class-action-btn' + (primary && on ? ' primary' : ''), words);
  b.type = 'button';
  b.setAttribute(hook, '');
  b.disabled = !on;
  return b;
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
  when there is none, and in a read-only window (the header). `shown` is the ids of the runs of the scan this page
  is reviewing, a Set: the one going on or paused, and any whose sections its rows show. Those are not said twice.
  `checkBtn()` makes the Check against Drive button (WO-5.7) for one with an upload nobody can answer for. `open` is the
  scan in the review, { name, sha256, pages }, or null: each callout says whether it is the one that was cut short.
*/
export function paintInterrupted(id, store, shown = new Set(), checkBtn = null, open = null) {
  const box = document.getElementById(id);
  if (!box) return;
  const doc = store.getDoc();
  const runs = doc && isEditing(store) ? interruptedRuns(doc.portfolios).filter((r) => !shown.has(r.run.id)) : [];
  const goesOn = open && doc ? cutShortRun(doc.portfolios, open.sha256, open.pages) : null;
  box.textContent = '';
  box.classList.toggle('hidden', !runs.length);
  for (const item of runs) {
    const same = !!(open && item.run.scan && item.run.scan.sha256 === open.sha256);
    const words = interruptedWords(item, doc, open && { name: open.name, same, resumes: goesOn === item.run });
    const one = el('div', 'pf-callout pf-callout-caution');
    one.append(glyph('⚠'), el('p', 'pf-callout-head', words.head));
    calloutBody(one, words);
    if (checkBtn && ((item.run.open || []).length || item.doubtful.length)) {
      const bar = el('div', 'pf-callout-actions pf-confirm-actions');
      bar.append(checkBtn());
      one.append(bar);
    }
    box.append(one);
  }
}
