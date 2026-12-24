/*
  Check against Drive (WO-5.7), on the File screen: this year's record of filings beside the PDFs Portfolios has filed
  in Drive, listed by their tag (google/find-filed.js), and what disagrees, worked out by the core
  (core/logic/reconcile-drive.js). file.js owns the screen and calls this file; it is the second of the two that
  file.js reaches Google through (file-send.js, which uploads, is the other). This one only lists.

  ── THE TAP ── (askDrive(), straight from shell.js's click listener, through file.js)

    1. A token, asked for FIRST, before any await (auth.js ensureToken()), so a lapsed hour opens the sign-in window
       inside the tap. NOTHING HERE RUNS ON ITS OWN: a run cut short has the button in its callout, and that is all.
    2. The list, whole or not at all, and the core's compare() with the year as it is then. A year switched, a filing
       started or anything recorded while Google was answering: that list is not used, and the screen says to ask again.
    3. The lists on the screen, each file by its student and name. NOTHING IS WRITTEN. Each refusal (no sign-in, no
       answer, a list refused) says so, and changes nothing.

  ── THE CONFIRMATION ── (recordCheck())

  The record's one write here, so its button is on edit-strip.js's WRITE_CONTROLS. compare() runs again on the block as
  it is at that moment, with the same list, and unless it would do exactly what the screen shows, nothing is written.
  Then applyCheck() in one update, flushed. What is left is compared and drawn again, so a second tap has nothing to
  add. The lists are in the page and the button is under them, so there is no dialog over them (MODAL-06's reason).

  Files in the trash or not listed are shown and never written. goneFilings() gives their filings' ids to whoever
  counts what is turned in (Phase 6), or null when no check has run in this page. A reload forgets it.

  WHERE IT WORKS: where filing does (file-send.js filingAllowed()), since there is nothing to check where nothing files.

  NO STUDENT DATA IN ANY ADDRESS: the search is find-filed.js's constant. Names are drawn as text; nothing is logged.
*/

import { compare, signatureOf, applyCheck } from '../core/logic/reconcile-drive.js';
import { blockProblem } from '../core/logic/run-record.js';
import { createFindFiledFiles } from '../google/find-filed.js';
import { ensureToken } from './auth.js';
import { CLIENT_ID } from './google-config.js';
import { newId } from './ids.js';
import { localStamp } from './year-document.js';
import { displayDate } from './backup-file.js';
import { announce } from './live-region.js';
import { rosterSnapshot, assignmentsOf, rangeWords } from './file-review.js';
import { recordStore, googleOpts } from './file-send.js';

const plural = (n, one, many) => n + ' ' + (n === 1 ? one : many);

/* The most lines one list draws: a year rebuilt from nothing is thousands of files. The count is always whole. */
export const LINES_MAX = 60;

/* ── words ─────────────────────────────────────────────────────────────────────────────────── */

/* Why a check, or its confirmation, came to nothing. Each says that nothing changed. */
export function checkProblemWords(reason, status) {
  switch (reason) {
    case 'network': return 'Google could not be reached, so nothing was checked and nothing has changed. Check the network, then try again.';
    case 'list_refused': return 'Google did not give the whole list of filed PDFs' + (status ? ' (its answer: ' + status + ')' : '')
      + ', so nothing was checked and nothing has changed. Try again in a few minutes.';
    case 'popup_blocked': return 'The sign-in window was blocked, so nothing was checked and nothing has changed. Allow pop-ups for this site, then try again.';
    case 'popup_closed': return 'The sign-in window closed before it finished, so nothing was checked and nothing has changed. Try again when you are ready.';
    case 'record_unreadable': return 'This year’s record of filings could not be read, so it was not checked and nothing has changed. Report it with these words.';
    case 'changed': return 'The record has changed since Google was asked, so nothing from that check was recorded. Check against Drive again.';
    case 'year_changed': return 'Another school year was opened while Google was answering, so nothing was checked and nothing has changed. Check again in the year you want.';
    case 'read_only': return 'Portfolios is open in another window, and only one window can make changes at a time, so nothing was recorded. Choose Edit here instead, then try again.';
    case 'save_failed': return 'These changes could not be saved to this computer. Storage may be full: free up space, then reload the page and check again.';
    default: return 'You are not signed in to Google, so nothing was checked and nothing has changed. Sign in when asked, or from Settings, then try again.';
  }
}

/* The line under the button. */
export function checkLineWords({ allowed, editing, busy, asking }) {
  if (!allowed) return 'This works where filing does: at portfolios.hwgteach.com, and at localhost on the computer serving Portfolios.';
  if (asking) return 'Asking Google for the PDFs Portfolios has filed…';
  if (!editing) return 'Portfolios is open in another window, so this one cannot check.';
  if (busy) return 'Wait until filing ends: a file on its way cannot be checked yet.';
  return 'Compares this year’s record of filings with the PDFs Portfolios has filed in your Drive. It shows what it finds, and records nothing until you say so.';
}

const UNPLACED = {
  bad_tags: 'its labels are not ones Portfolios can read',
  other_year: 'filed for an assignment this year does not have, so probably another school year’s',
  unknown_assignment: 'its assignment is not in this year',
  unknown_student: 'its student is not in this year',
  trashed: 'in Drive’s trash, and not on record. Put it back in Drive and check again to add it',
  second_copy: 'a second file for pages that already have one',
  no_date: 'the run that filed it is not on record, and Google gave no date for it',
};

/*
  What a check found: { tone, head, groups: [{ head, lines }], changes }, from compare()'s result. `changes` is how many
  things the confirmation would record.
*/
export function checkWords(result, doc) {
  const students = new Map(rosterSnapshot(doc).students.map((s) => [s.id, s]));
  const who = (id) => {
    const s = students.get(id);
    return (s && [s.last, s.first].map((v) => v.trim()).filter(Boolean).join(', ')) || 'a student no longer in this year';
  };
  const upload = (e) => rangeWords(e.pages[0], e.pages[1]) + ' (' + who(e.studentId) + '): ' + e.name;
  const { settled, missing, gone, waiting, unplaced, unseen } = result;
  const landed = settled.filter((s) => s.landed);
  const not = settled.filter((s) => !s.landed);
  const groups = [];
  const add = (list, head, line) => { if (list.length) groups.push({ head, lines: list.map(line) }); };

  add(landed, plural(landed.length, 'upload', 'uploads') + ' cut short did land. To record as filed:',
    (s) => upload(s.entry) + (s.trashed ? '. It is in Drive’s trash now' : ''));
  add(not, plural(not.length, 'upload', 'uploads') + ' cut short ' + (not.length === 1 ? 'is' : 'are') + ' not in Drive. To record as not uploaded, so '
    + (not.length === 1 ? 'its' : 'their') + ' pages can be filed again:', (s) => upload(s.entry));
  add(missing, plural(missing.length, 'filed PDF is', 'filed PDFs are') + ' in Drive and not on this year’s record. To add to it:',
    (m) => who(m.studentId) + ': ' + m.file.name);
  add(waiting, plural(waiting.length, 'upload', 'uploads') + ' cannot be settled yet:',
    (w) => upload(w.entry) + (w.why === 'recent' ? '. It started only a few minutes ago, and Google’s list may not have it yet. Check again in five minutes'
      : w.why === 'ahead' ? '. Its start time' + (w.entry.at ? ', ' + displayDate(w.entry.at) + ',' : '') + ' is ahead of this computer’s clock, so how long ago it started is not known. Make sure the clock is right, and check again once it is more than five minutes past that time'
      : '. This Google account has no other file from that run to compare with. If you filed it from another account, sign in to that one and check again; or look in the folder'));
  add(gone, plural(gone.length, 'file', 'files') + ' on record ' + (gone.length === 1 ? 'is' : 'are') + ' not in place in Drive. The record keeps '
    + (gone.length === 1 ? 'it' : 'them') + ', and nothing is changed:',
  (g) => who(g.filing.studentId) + ': ' + g.filing.name + (g.why === 'trashed' ? ', in Drive’s trash'
    : ', no longer listed: deleted for good, filed from another Google account, or filed in the last few minutes'));
  if (unseen) {
    groups.push({ head: (unseen === 1 ? 'The one file' : 'None of the ' + unseen + ' files') + ' on this year’s record is ' + (unseen === 1 ? 'not ' : '') + 'in Google’s list.', lines: ['You may be signed in to another Google account than the one that filed ' + (unseen === 1 ? 'it' : 'them')
      + ', or ' + (unseen === 1 ? 'it was' : 'all were') + ' deleted for good. Nothing is taken as gone.'] });
  }
  add(unplaced, plural(unplaced.length, 'other PDF', 'other PDFs') + ' filed by Portfolios, left alone:', (u) => (u.file.name || 'A file with no name') + ': ' + UNPLACED[u.why]);

  const changes = settled.length + missing.length;
  const wrong = changes + waiting.length + gone.length + unseen;
  return {
    tone: wrong ? 'caution' : 'positive',
    head: wrong ? 'The record and Drive do not agree.' : 'The record and Drive agree.',
    groups, changes,
  };
}

/* What a confirmation recorded: 'Recorded: 1 upload as filed, 28 files added.' */
export function recordedCheckWords({ filed, closed, restored }) {
  return 'Recorded: ' + [filed && plural(filed, 'upload', 'uploads') + ' as filed', closed && plural(closed, 'upload', 'uploads') + ' as not uploaded',
    restored && plural(restored, 'file', 'files') + ' added to the record'].filter(Boolean).join(', ') + '.'
    + (closed ? ' Pages not uploaded can be filed again: confirm their section, choosing the scan again if it is not open here.' : '');
}

/* ── the check ─────────────────────────────────────────────────────────────────────────────── */

/* The last check per year, by its document's id. In this page only.
   { status: 'asking' | 'shown' | 'failed' | 'closed', at, files, mark, result, problem, done, gone } */
const checks = new Map();
const keyOf = (store) => { const doc = store.getDoc(); return doc ? String(doc.docId || doc.year || '') : ''; };
const blockOf = (store) => { const doc = store.getDoc(); return (doc && doc.portfolios) || null; };

/* What the record says of its filings and runs, in short: another one since the list was asked for, and the list is old. */
function markOf(block) {
  if (!block || blockProblem(block)) return '';
  return JSON.stringify([(block.filings || []).map((f) => f && f.id), (block.runs || []).map((r) => r && [r.id, r.status, r.open])]);
}
function compareNow(store, check) {
  const doc = store.getDoc();
  return compare(blockOf(store), check.files, {
    now: check.at, students: rosterSnapshot(doc).students.map((s) => s.id), assignments: assignmentsOf(doc).map((a) => a.id),
  });
}
function keep(check, result) {
  check.result = result;
  check.gone = new Set(result.gone.map((g) => g.filing.id));
}

/*
  The tap (the header's steps). `isBusy()` says a filing is going on or paused here. `deps` is for the tests:
  { ensure, token, fetch, refused, now }. → the check, or null when nothing was asked.
*/
export function askDrive(store, isBusy, paint, deps = {}) {
  const key = keyOf(store);
  const record = recordStore(store);
  const before = checks.get(key);
  if (!key || !record.canRecord() || isBusy() || (before && before.status === 'asking')) return Promise.resolve(null);
  const asked = typeof deps.ensure === 'function' ? deps.ensure() : ensureToken(CLIENT_ID);
  /* `gone` is the last check's until this one answers. */
  const check = { status: 'asking', at: '', files: null, mark: '', result: null, problem: '', done: '', gone: before ? before.gone : null };
  checks.set(key, check);
  paint();
  const end = (reason, status) => {
    const elsewhere = keyOf(store) !== key;
    if (reason) { check.status = 'failed'; check.problem = checkProblemWords(reason, status); } else check.status = 'shown';
    if (elsewhere) checks.delete(key);
    paint();
    announce(reason ? check.problem : spoken(checkWords(check.result, store.getDoc())));
    return check;
  };
  return Promise.resolve(asked).then(async (t) => {
    if (!t || !t.ok) return end((t && t.reason) || 'signed_out');
    if (keyOf(store) !== key) return end('year_changed');
    if (blockProblem(blockOf(store))) return end('record_unreadable');
    check.at = (deps.now || localStamp)();
    check.mark = markOf(blockOf(store));
    const out = await createFindFiledFiles(googleOpts(deps))();
    if (!out.ok) return end(out.reason, out.status);
    if (keyOf(store) !== key) return end('year_changed');
    if (isBusy() || markOf(blockOf(store)) !== check.mark) return end('changed');
    check.files = out.files;
    keep(check, compareNow(store, check));
    return end('');
  });
}

const spoken = (words) => [words.head, ...words.groups.map((g) => g.head.replace(/:$/, '.'))].join(' ');

/*
  Record what the screen shows (the header, THE CONFIRMATION). → { ok: true, runs } with the ids of the runs settled, or
  { ok: false, reason }, or null when there was nothing to record.
*/
export async function recordCheck(store, isBusy, paint, deps = {}) {
  const check = checks.get(keyOf(store));
  if (!check || check.status !== 'shown' || !check.result || isBusy()) return null;
  const shown = check.result;
  if (!shown.settled.length && !shown.missing.length) return null;
  const record = recordStore(store);
  const fail = (reason) => {
    check.status = 'failed';
    check.problem = checkProblemWords(reason);
    paint();
    announce(check.problem);
    return { ok: false, reason };
  };
  if (!record.canRecord()) return fail(record.why());
  if (blockProblem(blockOf(store)) || markOf(blockOf(store)) !== check.mark || signatureOf(compareNow(store, check)) !== signatureOf(shown)) return fail('changed');

  let counts;
  let saved;
  try {
    /* No await since the comparison: the block this changes is the one just read. */
    saved = record.store.update((block) => { counts = applyCheck(block, shown, { newId, stampOf: (ms) => localStamp(new Date(ms)), now: check.at }); });
  } catch {
    return fail(record.why() || 'changed');
  }
  check.mark = markOf(blockOf(store));
  keep(check, compareNow(store, check));
  check.done = recordedCheckWords(counts);
  paint();
  const landed = (await saved) === true;
  if (!landed) { fail('save_failed'); return { ok: false, reason: 'save_failed', runs: shown.settled.map((s) => s.runId) }; }
  announce(check.done);
  return { ok: true, runs: shown.settled.map((s) => s.runId) };
}

/* Leave the record as it is: the lists go. What the check found gone is kept for goneFilings(). */
export function closeCheck(store) {
  const check = checks.get(keyOf(store));
  if (!check || check.status === 'asking') return false;
  check.status = 'closed';
  return true;
}

/* The ids of the filings whose file was not in place at the last check of the open year, a Set; null when none has run. */
export function goneFilings(store) {
  const check = checks.get(keyOf(store));
  return check && check.gone ? new Set(check.gone) : null;
}

/* For the tests: forget every check. */
export function forgetChecks() { checks.clear(); }

/* ── the screen ────────────────────────────────────────────────────────────────────────────── */

function el(tag, className, words) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (words != null) node.textContent = words;
  return node;
}

/* A button of this check's, outline (BTN-01): the panel's one .primary is the review's (BTN-04). */
export function checkBtn(words, hook, on) {
  const b = el('button', 'class-action-btn', words);
  b.type = 'button';
  b.setAttribute(hook, '');
  b.disabled = !on;
  return b;
}

/* The block at the foot of the screen. `ids` names its elements (file.js owns them): button, line, result. */
export function paintCheck(ids, store, { allowed, editing, busy }) {
  const $ = (id) => document.getElementById(id);
  const check = checks.get(keyOf(store)) || null;
  const asking = !!(check && check.status === 'asking');
  const btn = $(ids.button);
  if (btn) btn.disabled = !allowed || !editing || busy || asking;
  const line = $(ids.line);
  if (line) line.textContent = checkLineWords({ allowed, editing, busy, asking });
  const box = $(ids.result);
  if (!box) return;
  box.textContent = '';
  const open = check && (check.status === 'shown' || check.status === 'failed');
  /* A filing since the check, or one going on: its lists are of a record that is no more. */
  const stale = open && check.status === 'shown' && (busy || markOf(blockOf(store)) !== check.mark);
  const words = !open ? null
    : check.status === 'failed' ? { tone: 'danger', head: check.problem, groups: [], changes: 0 }
      : stale ? { tone: 'caution', head: 'The record has changed since this check. Check against Drive again.', groups: [], changes: 0 }
        : checkWords(check.result, store.getDoc());
  box.className = 'pf-callout ' + (words ? 'pf-callout-' + words.tone : 'hidden');
  if (!words) return;
  const sign = el('span', 'pf-callout-glyph', words.tone === 'positive' ? '✓' : words.tone === 'caution' ? '⚠' : '✕');
  sign.setAttribute('aria-hidden', 'true');
  box.append(sign);
  if (check.done && check.status === 'shown' && !stale) box.append(el('p', '', check.done));
  box.append(el('p', 'pf-callout-head', words.head));
  if (check.status === 'shown' && !stale) box.append(el('p', '', 'Checked ' + displayDate(check.at) + ', in the Google account signed in then.'));
  for (const g of words.groups) {
    box.append(el('p', 'file-sum', g.head));
    const list = el('ul', 'pf-callout-list');
    for (const l of g.lines.slice(0, LINES_MAX)) list.append(el('li', '', l));
    if (g.lines.length > LINES_MAX) list.append(el('li', '', 'and ' + (g.lines.length - LINES_MAX) + ' more'));
    box.append(list);
  }
  const bar = el('div', 'pf-callout-actions pf-confirm-actions');
  if (words.changes) bar.append(checkBtn('Record ' + plural(words.changes, 'change', 'changes'), 'data-drive-record', editing && !busy));
  bar.append(checkBtn(words.changes ? 'Leave the record as it is' : 'Close this check', 'data-drive-close', true));
  box.append(bar);
}
