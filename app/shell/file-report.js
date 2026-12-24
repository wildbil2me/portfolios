/*
  The run report (WO-5.9), on the File screen: what each filing of a scan did, for the one just ended and every past
  one, read back from the record, and the same as a plain text file. file.js owns the screen and calls this file; the
  facts are the core's (core/logic/run-report.js), the words are here. On the screen a run is "a filing", as in
  "Filing Block B.pdf was cut short".

  ── FROM THE RECORD, AND NOTHING ELSE ──

  A run's own page knows things the record does not keep: Google's word for a refusal, the name a row showed. The
  callout under File says those (file-send.js resultWords()). The report never does, so a filing's report as it ends
  and the same one's next month say the same, unless the record itself has changed: a check against Drive settled an
  upload, or another filing of the scan filed its pages. Nothing here writes, asks Google or stores anything, so none
  of its buttons is on edit-strip.js's WRITE_CONTROLS: a read-only window reads and downloads reports.

  NAMES, TITLES AND FOLDERS ARE THE YEAR'S AS IT IS NOW, joined by id; the report says so. A student or an assignment
  that has left the year is said by its id. A FOLDER'S NAME IS ONLY EVER SAID OF THE FOLDER WITH THAT ID: a filing keeps
  the id alone, and the name is on the student, for the folder they have now. When the two differ the report says NOT
  the folder they have now, and what that is. A folder set by a link has no name; the Roster screen shows its id, and
  so does this.

  ── ONE REPORT, DRAWN TWICE ──

  reportOf() is every word of it, and both the screen (panel()) and the file (reportText()) are drawn from that, so
  they cannot disagree.

  ── THE FILE ──

  2026-12-24.txt: the run's own date, read from its `at` as written there, never converted. NOTHING ELSE IS IN THE NAME,
  so it can sit in Downloads: not the scan's name, which a teacher may have called anything. Two of one day get the same
  name and the browser numbers them; inside, the start to the second and the run's id tell them apart. THE INSIDE HOLDS
  STUDENTS' NAMES, which is what it is for; its first lines and the line by the button say so.
  A byte order mark and CRLF line ends, so any Windows program reads the accents and the lines.
  EVERY VALUE FROM THE RECORD IS ONE LINE (oneLine()): a scan's name is free text, and one with a line break in it
  must not be able to write a line of the report.

  The hooks (shell.js's listeners): data-report-open="<run id>" (toggleReport()), data-report-download="<run id>"
  (downloadReport()) and data-report-all (showAllReports()). The run's id is in the page, never in an address.
*/

import { runsOnRecord, runReport } from '../core/logic/run-report.js';
import { blockProblem } from '../core/logic/run-record.js';
import { handToBrowser } from './hand-to-browser.js';
import { localStamp } from './year-document.js';
import { displayDate } from './backup-file.js';
import { announce } from './live-region.js';
import { rosterSnapshot, assignmentsOf, rangeWords } from './file-review.js';
import { filedSumWords } from './file-send.js';

const plural = (n, one, many) => n + ' ' + (n === 1 ? one : many);

/* How many of the newest filings are listed before Show all: a year may hold some 200. */
export const RUNS_SHOWN = 10;

/* The desk rule, in every report (ROADMAP § The risk). */
export const KEEP_WORDS = 'Keep the paper and the scan until the filed copies are checked.';

/* ── words ─────────────────────────────────────────────────────────────────────────────────── */

/* A value from the record as one line of plain text: line breaks, other control characters and the marks that turn
   the direction of text become a space. */
export function oneLine(v) {
  return String(v == null ? '' : v).replace(/[\u0000-\u001f\u007f-\u009f\u200e\u200f\u2028-\u202e\u2066-\u2069]+/g, ' ').replace(/ {2,}/g, ' ').trim();
}

/* The file's name: the run's date and nothing else. A run with no date that can be read takes today's. */
export function reportFileName(at, today = localStamp()) {
  const m = /^\d{4}-\d{2}-\d{2}(?=T)/.exec(String(at || '')) || /^\d{4}-\d{2}-\d{2}/.exec(today);
  return m[0] + '.txt';
}

/* Why a section reached no upload (data-model.md § Runs, reasons), in the past tense, since it is history, and of one page
   or several alike. */
const REASONS = {
  leading_pages: 'before the first cover sheet in the scan, so nobody’s',
  unknown_format: 'the code was from a newer version of Portfolios',
  unreadable_payload: 'the code was found but was not a whole Portfolios code',
  cover_unread: 'what looked like a cover sheet had a code that could not be read',
  split_off: 'split off in the review, and not assigned to a student',
  excluded: 'excluded in the review',
  unknown_student: 'the student was not in this year’s class lists',
  unknown_assignment: 'the assignment was not in this year',
  duplicate_code: 'the student had more than one cover for this assignment in the scan',
  suspicious_length: 'there were fewer pages than were printed',
  no_folder: 'the student had no portfolio folder',
  not_confirmed: 'the section was ready, and was not confirmed',
  pdf_failed: 'the pages could not be copied into a PDF',
  not_attempted: 'filing stopped before this section',
  not_uploaded: 'the upload was cut short, and a check against Drive found no file',
  taken_over: 'this filing was cut short, and a later filing of the same scan went on with it',
  already_filed: 'filed already, by another filing of this scan',
  may_be_filed: 'an upload in another filing of this scan may have landed already',
  unresolved: 'the section was held in the review',
};
export function reasonLine(reason) {
  return 'Not sent: ' + (Object.hasOwn(REASONS, reason) ? REASONS[reason] : 'the reason on record is “' + oneLine(reason) + '”') + '.';
}

/* Why Google's answer meant no file (run-record.js refuseUpload()). */
function refusedLine(e) {
  if (e.why === 'not_signed_in') return 'Refused: the Google sign-in had ended, so no file was made.';
  return 'Refused: Google did not take the file' + (Number.isInteger(e.status) ? ' (its answer: ' + e.status + ')' : '') + ', so no file was made.';
}

/*
  The report's every word, or null when the block has no such run:
    { title, facts: [{ label, value }], status, sum, groups: [{ head, none, items: [{ head, lines }] }], notes }
  `going` is the run being filed from this page now, '' for none; `editing` false in a window that may only read, where
  a run left "filing" may be going on in the other one. `now` is a local stamp.
*/
export function reportOf(doc, runId, { going = '', editing = true, now = localStamp() } = {}) {
  const r = runReport(doc && doc.portfolios, runId);
  if (!r) return null;
  const { run } = r;
  const students = new Map((doc && Array.isArray(doc.students) ? doc.students : []).filter((s) => s && typeof s.id === 'string').map((s) => [s.id, s]));
  const inYear = new Set(rosterSnapshot(doc).students.map((s) => s.id));
  const titles = new Map(assignmentsOf(doc).map((a) => [a.id, oneLine(a.title)]));
  const who = (id) => {
    const s = inYear.has(id) ? students.get(id) : null;
    const name = s ? [s.last, s.first].map(oneLine).filter(Boolean).join(', ') : '';
    return name || (s ? 'A student with no name (id ' : 'A student not in this year now (id ') + oneLine(id) + ')';
  };
  const what = (id) => titles.get(id) || (titles.has(id) ? 'an assignment with no title' : 'an assignment not in this year now');
  const isGoing = !!going && going === runId;
  const pages = (e) => (Array.isArray(e.pages) ? rangeWords(e.pages[0], e.pages[1]) : 'Pages not on record');
  const count = (list) => list.reduce((n, e) => n + (Array.isArray(e.pages) ? e.pages[1] - e.pages[0] + 1 : 0), 0);

  /* What other filings of this scan did with these pages, or ''s place in a list. */
  const elsewhere = (e) => e.elsewhere.map((x) => {
    const size = e.pages[1] - e.pages[0] + 1;
    const those = x.pages === size ? (size === 1 ? 'This page' : 'These pages') : x.pages + ' of these ' + size + ' pages';
    const by = ' another filing of this scan, started ' + displayDate(x.run.at) + (x.name ? ', as ' + oneLine(x.name) : '') + '.';
    return x.kind === 'filed' ? those + (x.pages === 1 ? ' was' : ' were') + ' filed by' + by : those + ' may have been filed by' + by;
  });
  const folder = (f) => {
    const id = oneLine(f.folderId);
    if (!id) return 'Folder: not on record. Drive did not say which when this file was added to the record.';
    const s = inYear.has(f.studentId) ? students.get(f.studentId) : null;
    if (!s) return 'Folder: id ' + id + '.';
    const nowId = oneLine(s.folderId);
    const named = (words) => (oneLine(s.folderName) ? oneLine(s.folderName) + ' (id ' + words + ')' : 'id ' + words);
    if (nowId === id) return 'Folder: ' + named(id) + ', the folder they have now.';
    return 'Folder: id ' + id + '. This is NOT the folder they have now' + (nowId ? ', which is ' + named(nowId) : ': they have none') + '.';
  };
  const whose = (e) => pages(e) + (e.studentId ? ': ' + who(e.studentId) + (e.assignmentId ? ', ' + what(e.assignmentId) : '') : '');

  const groups = [];
  const group = (words, list, item, none = 'None.', bySection = true) => {
    groups.push({ head: words + (list.length ? ': ' + (bySection ? plural(list.length, 'section', 'sections') + ', ' : '') + plural(count(list), 'page', 'pages') : ''), none: list.length ? '' : none, items: list.map(item) });
  };
  const restored = r.state === 'restored';
  const unknown = 'Not known: this filing was put back on the record from Drive, which has only the files.';
  group('Filed', r.filed, (f) => ({
    head: who(f.studentId),
    lines: [pages(f) + ': ' + (oneLine(f.name) || 'a file with no name'), folder(f),
      ...(f.at ? ['Filed ' + displayDate(f.at) + ', after this filing was cut short and gone on with.'] : []),
      ...(f.restored ? ['Added to the record from Drive ' + displayDate(f.restored) + '; the name and folder are Drive’s then.'] : [])],
  }), 'None. No file was filed.');
  if (r.open.length) {
    group(isGoing ? 'Upload started, no answer yet' : 'In doubt', r.open, (e) => ({
      head: whose(e), lines: [oneLine(e.name), 'The upload had started, and its end is not on record, so the file may or may not be in the folder.', ...elsewhere(e)].filter(Boolean),
    }));
  }
  group('Refused by Google', r.refused, (e) => ({ head: whose(e), lines: [refusedLine(e), ...elsewhere(e)] }), restored ? unknown : 'None.');
  group('Unresolved', r.unresolved, (e) => ({ head: whose(e), lines: [reasonLine(e.reason), ...elsewhere(e)] }), restored ? unknown : r.state === 'cut_short' ? 'None on record.' : 'None.');
  if (r.unlisted.length) {
    group(isGoing ? 'Not reached yet' : 'With nothing on record', r.unlisted, (e) => ({
      head: pages(e), lines: [isGoing ? 'This filing has not ended.' : r.state === 'cut_short' ? 'This filing did not reach its end, so what became of these pages in it was not recorded.' : 'The record does not say what became of these pages.', ...elsewhere(e)],
    }), '', false);
  }

  const doubts = plural(r.open.length, 'upload', 'uploads') + ' in doubt';
  const status = isGoing ? 'This filing is going on now, or paused, so this report is not finished.'
    : restored ? 'The record of this filing was lost, and its files were put back on the record from Drive. The scan, and what was not filed, are not known.'
      : r.state === 'in_doubt' ? 'This filing ended with ' + doubts + '. Check against Drive finds out what landed.'
        : r.state !== 'cut_short' ? 'This filing ended.'
          : !editing ? 'This filing has not ended. It may be going on in the other Portfolios window, or it was cut short.'
            : 'This filing was cut short before its end' + (r.open.length ? ', with ' + doubts + '. Check against Drive finds out what landed.' : '.') + ' It can be gone on with: choose the same scan again.';

  const scan = run.scan && typeof run.scan === 'object' ? run.scan : {};
  const none = 'not on record';
  const stamp = (at) => displayDate(at) + ' (' + oneLine(at) + ')';
  return {
    title: 'Filing started ' + displayDate(run.at),
    facts: [
      { label: 'Started', value: run.at ? stamp(run.at) : none },
      ...(Array.isArray(run.resumed) ? run.resumed : []).map((at) => ({ label: 'Gone on with', value: stamp(at) })),
      { label: 'Scan', value: oneLine(scan.name) || none },
      { label: 'SHA-256 of the scan', value: oneLine(scan.sha256) || none },
      { label: 'Pages scanned', value: r.scanned === null ? none : String(r.scanned) },
      { label: 'School year', value: oneLine(doc.year) || none },
      { label: 'Filing id', value: oneLine(run.id) },
    ],
    status,
    sum: r.scanned === null ? plural(r.pagesFiled, 'page', 'pages') + ' filed. The scan’s page count is not on record, so there is nothing to add up to.'
      : filedSumWords({ filed: r.pagesFiled, unfiled: r.pagesUnfiled, scanned: r.scanned }, r.doubt, r.pagesElsewhere, 'filed separately'),
    groups,
    notes: [KEEP_WORDS, 'From Portfolios’ own record, read ' + displayDate(now) + '. Names, titles and folders are this year’s as they are now. Check against Drive compares the record with the files themselves.'],
  };
}

/* The report as a plain text file: a byte order mark, CRLF, and nothing in it that is not on the screen but its first
   two lines. */
export function reportText(report) {
  const out = ['PORTFOLIOS FILING REPORT', 'This file holds students’ names. Keep it somewhere only you can reach.', ''];
  for (const f of report.facts) out.push(f.label + ': ' + f.value);
  out.push('', report.status, report.sum);
  for (const g of report.groups) {
    out.push('', g.head.toUpperCase());
    if (g.none) out.push(g.none);
    for (const item of g.items) {
      out.push('- ' + item.head);
      for (const l of item.lines) out.push('    ' + l);
    }
  }
  out.push('', ...report.notes);
  return '\uFEFF' + out.join('\r\n') + '\r\n';
}

/* A listed filing's line: its scan, and how much was filed. */
export function runLine({ run, files, pagesFiled }) {
  const name = run.scan && oneLine(run.scan.name);
  return (name || 'Scan not on record') + ' · ' + plural(files, 'file', 'files') + ' filed · '
    + (Number.isInteger(run.pagesScanned) ? pagesFiled + ' of ' + plural(run.pagesScanned, 'page', 'pages') : plural(pagesFiled, 'page', 'pages'));
}

/* ── the screen ────────────────────────────────────────────────────────────────────────────── */

/* What is open, per year, by its document's id: { open: a run's id or '', all, done }. In this page only. */
const views = new Map();
const keyOf = (store) => { const doc = store.getDoc(); return doc ? String(doc.docId || doc.year || '') : ''; };
function viewOf(store) {
  const key = keyOf(store);
  if (!views.has(key)) views.set(key, { open: '', all: false, done: '' });
  return views.get(key);
}
const blockOf = (store) => { const doc = store.getDoc(); return (doc && doc.portfolios) || null; };

/* For the tests: forget what is open. */
export function forgetReports() { views.clear(); }

function el(tag, className, words) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (words != null) node.textContent = words;
  return node;
}
function button(words, hook, value, label) {
  const b = el('button', 'class-action-btn', words);
  b.type = 'button';
  b.setAttribute(hook, value);
  /* The visible words first (WCAG 2.5.3). */
  if (label) b.setAttribute('aria-label', words + ', ' + label);
  return b;
}
function badge(tone, symbol, word) {
  const b = el('span', 'badge badge-' + tone);
  const g = el('span', '', symbol);
  g.setAttribute('aria-hidden', 'true');
  b.append(g, el('span', '', word));
  return b;
}

function panel(report, run, done) {
  const box = el('div', 'review-panel report');
  box.append(el('p', 'report-status', report.status), el('p', 'report-sum', report.sum), el('p', '', KEEP_WORDS));
  /* Over the lists, not under them: a class is thirty sections long. */
  const bar = el('div', 'review-panel-actions');
  bar.append(button('Download this report', 'data-report-download', run.id, displayDate(run.at)));
  box.append(bar, el('p', 'report-note', done || 'A plain text file, named by the filing’s date alone. Inside it are students’ names, so keep it somewhere only you can reach.'));
  const facts = el('dl', 'report-facts');
  for (const f of report.facts) facts.append(el('dt', '', f.label), el('dd', '', f.value));
  box.append(facts);
  for (const g of report.groups) {
    box.append(el('p', 'report-head', g.head));
    if (g.none) { box.append(el('p', '', g.none)); continue; }
    const list = el('ul', 'report-list');
    for (const item of g.items) {
      const li = el('li');
      li.append(el('div', 'report-who', item.head));
      for (const l of item.lines) li.append(el('div', '', l));
      list.append(li);
    }
    box.append(list);
  }
  for (const n of report.notes) if (n !== KEEP_WORDS) box.append(el('p', 'report-note', n));
  return box;
}

/*
  The list, newest first, and the open one's report under its row. `ids`: { list, line, all }. `going` and `editing` as
  reportOf()'s. Redrawn on every paint of the screen, from the record as it is: a check, a restore or another year
  changes it at once. The focus stays on the button it was on (A11Y-07).
*/
export function paintReports(ids, store, { going = '', editing = true } = {}) {
  const $ = (id) => document.getElementById(id);
  const box = $(ids.list);
  if (!box) return;
  const view = viewOf(store);
  const block = blockOf(store);
  const broken = !!blockProblem(block);
  const runs = broken ? [] : runsOnRecord(block);
  if (!runs.some((r) => r.run.id === view.open)) { view.open = ''; view.done = ''; }
  const listed = view.all ? runs : runs.filter((r, i) => i < RUNS_SHOWN || r.run.id === view.open);

  const line = $(ids.line);
  if (line) {
    line.textContent = broken ? 'This year’s record of filings could not be read, so there is no report to show. Report it with these words.'
      : !runs.length ? 'No scan has been filed in this school year yet. Once one is, its report is here: what was filed where, what was not and why.'
        : 'What each filing of a scan put where, and what it did not file and why. The scan itself is not kept.';
  }
  const all = $(ids.all);
  if (all) {
    all.textContent = 'Show all ' + runs.length + ' filings';
    all.classList.toggle('hidden', listed.length === runs.length);
  }

  const active = document.activeElement;
  const hook = ['data-report-open', 'data-report-download'].find((h) => active && active !== document.body && typeof active.getAttribute === 'function' && active.getAttribute(h) !== null);
  const focused = hook && byHook(box, hook, active.getAttribute(hook)) === active ? active.getAttribute(hook) : null;
  box.textContent = '';
  box.classList.toggle('hidden', !runs.length);
  for (const item of listed) {
    const { run, state } = item;
    const on = run.id === view.open;
    const when = displayDate(run.at);
    const row = el('div', 'row');
    row.setAttribute('role', 'listitem');
    const main = el('div', 'row-main');
    const name = el('div', 'row-name', when);
    const sub = el('div', 'row-sub', runLine(item));
    sub.title = runLine(item);
    main.append(name, sub);
    row.append(main);
    if (run.id === going) row.append(badge('info', '↻', 'Going on'));
    else if (state === 'cut_short') row.append(badge('warn', '⚠', editing ? 'Cut short' : 'Not ended'));
    else if (state === 'in_doubt') row.append(badge('warn', '⚠', 'In doubt'));
    else if (state === 'restored') row.append(badge('neutral', '–', 'From Drive'));
    const actions = el('div', 'row-actions');
    const open = button(on ? 'Close the report' : 'Open the report', 'data-report-open', run.id, when);
    open.setAttribute('aria-expanded', on ? 'true' : 'false');
    actions.append(open);
    row.append(actions);
    if (on) row.append(panel(reportOf(store.getDoc(), run.id, { going, editing }), run, view.done));
    box.append(row);
  }
  if (focused !== null) {
    const again = byHook(box, hook, focused) || line;
    if (again && typeof again.focus === 'function') again.focus({ preventScroll: true });
  }
}

/* The element in `box` with `attr` equal to `value`, found by its attribute, never a selector built from it. */
function byHook(box, attr, value) {
  if (!box || typeof box.querySelectorAll !== 'function') return null;
  return Array.from(box.querySelectorAll('[' + attr + ']')).find((b) => b.getAttribute(attr) === String(value)) || null;
}

/* A filing has ended: its report opens, in place of any other. The caller paints. → whether it is on record. */
export function openReport(store, runId) {
  if (!runId || blockProblem(blockOf(store)) || !runReport(blockOf(store), runId)) return false;
  Object.assign(viewOf(store), { open: runId, done: '' });
  return true;
}

/* Open the report / Close the report (`data-report-open`). `paint` draws the screen. */
export function toggleReport(store, runId, opts, paint) {
  const view = viewOf(store);
  const on = view.open !== runId;
  if (on && !openReport(store, runId)) return false;
  if (!on) Object.assign(view, { open: '', done: '' });
  paint();
  const report = on ? reportOf(store.getDoc(), runId, opts) : null;
  announce(report ? report.title + '. ' + report.status + ' ' + report.sum.replace(/\.$/, '') + '. The report is below the button.' : 'The report is closed.');
  return on;
}

/* Show all N filings (`data-report-all`): the button goes, so the focus goes to the first of those it brought. */
export function showAllReports(store, ids, paint) {
  const box = document.getElementById(ids.list);
  const before = box ? box.querySelectorAll('[data-report-open]').length : 0;
  viewOf(store).all = true;
  paint();
  const buttons = box ? Array.from(box.querySelectorAll('[data-report-open]')) : [];
  const next = buttons[Math.min(before, buttons.length - 1)];
  if (next && typeof next.focus === 'function') next.focus();
  announce('All ' + buttons.length + ' filings are listed.');
}

/* Download this report (`data-report-download`): built from the record as it is at the tap. → the file's name, or ''. */
export function downloadReport(store, runId, opts, paint) {
  const report = blockProblem(blockOf(store)) ? null : reportOf(store.getDoc(), runId, opts);
  if (!report) return '';
  const run = blockOf(store).runs.find((r) => r && r.id === runId);
  const name = reportFileName(run.at);
  handToBrowser(name, reportText(report), 'text/plain;charset=utf-8');
  viewOf(store).done = 'Downloaded ' + name + '. Inside it are students’ names, so keep it somewhere only you can reach.';
  paint();
  announce(viewOf(store).done);
  return name;
}
