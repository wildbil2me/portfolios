/*
  The Print screen's last step (WO-3.12): Make the PDF, Open to print, I printed it. It is where the steps
  above come together (the exported tab, the assignment, the students) and the one place on the screen
  that records anything.

  ── WHAT IT DOES, IN ORDER ──

    Make the PDF   builds the class PDF from the exported tab's bytes (core/pdf/class-pdf.js
                   buildClassPdf(), WO-3.5), handed the students step's copies list as it is, then reads
                   every page back the way the splitter will (core/pdf/preflight.js, WO-3.4). WRITES
                   NOTHING: no year document, no Drive. Offered only when there is something to print
                   from: a tab exported, its stamp-area verdict not 'block' (WO-3.10), an assignment with a
                   title, at least one student ticked and the no-folder question answered. The button is
                   disabled, never hidden, with the line saying what it waits for (BTN-03)
    a failure      a stamping refusal (an id that cannot be encoded, a name the font cannot draw) or a
                   failed preflight is a DANGER callout naming each student and, for the preflight, the
                   page (qr-spec.md § 7). Nothing is offered to print: no Open to print, no I printed it
    passed         Open to print opens the PDF in a new tab from a `blob:` address (a random id for bytes
                   already in this page, never sent anywhere, and carrying no name or id), then I printed it
    I printed it   asks for a sign-in first if one is needed (auth.js ensureToken(), before any await, so
                   the window may open inside the tap), keeps the exported tab's PDF in Drive as the
                   print's snapshot (google/snapshots.js put(): the same bytes already there are reused,
                   not uploaded again), and only then records the print: core/logic/print-record.js
                   recordPrint(), and, for a Doc with no assignment yet, assignments.js addAssignment(), IN
                   THE SAME store.update() (one save). IF THE UPLOAD FAILS, NOTHING IS RECORDED: the
                   callout says so with Try again, so a record never names a snapshot that is not there
    recorded       a positive callout (✓) says what was recorded; the ids of every student printed are now
                   on paper, so WO-1.10's lock holds them on the Roster screen

  ── WHERE IT IS KEPT: IN THIS PAGE, PER CLASS ──

  In this module's memory, under print.js's key (the year document's docId and the class id), for the
  session: the class PDF's bytes and its `blob:` address, and what it was made from. Never in the year
  document, IndexedDB, localStorage or any address. A choice changed above after the PDF was made (another
  tab, a student ticked or not, a name edited) puts the PDF away, its address revoked, and Make the PDF is
  offered again: a PDF is offered to print only while it is what the steps above say. What is RECORDED is
  what was made, not what the steps say at the moment of the tap.

  ── WRITES ──

  I printed it and Try again are year-document writes, so they are on edit-strip.js's WRITE_CONTROLS and a
  read-only window cannot make them. Make the PDF and Open to print write nothing anywhere, and are not.

  Every word is drawn as text (textContent), never markup; a student is named as the Roster names them.
*/

import { buildClassPdf } from '../core/pdf/class-pdf.js';
import { preflight } from '../core/pdf/preflight.js';
import { recordPrint } from '../core/logic/print-record.js';
import { createSnapshots, FOLDER_NAME } from '../google/snapshots.js';
import { loadPdfLibs } from './libs.js';
import { accessToken, ensureToken, refused } from './auth.js';
import { CLIENT_ID } from './google-config.js';
import { addAssignment } from './assignments.js';
import { newId } from './ids.js';
import { localStamp } from './year-document.js';
import { gapName } from './folder-gaps.js';
import { plural } from './roster-csv.js';
import { announce } from './live-region.js';

const STEP_ID = 'printConfirmStep';
const STATUS_ID = 'printConfirmStatus';
const MAKE_ID = 'printMakeBtn';
const OPEN_ID = 'printOpenBtn';
const DONE_ID = 'printDoneBtn';
const PROBLEM_ID = 'printConfirmProblem';
const NOTE_ID = 'printConfirmNote';
const RECORDED_ID = 'printConfirmDone';

const $ = (id) => document.getElementById(id);

/* Per class (print.js's key): { status, fp, seq, … }. status is 'making' | 'refused' | 'blocked' | 'ready'
   | 'saving' | 'save_failed' | 'recorded'. */
const entries = new Map();
let seq = 0;
/* The page's one snapshot store, made on first use. */
let snapshotStore = null;

/* ── the gate: is there something to print from? ──────────────────────────────────────────── */

/*
  Whether Make the PDF may run, for print.js's `input`:
    { classId, className, prompt, tab, exportStatus, snapshot, assignment, students }
  (snapshot: print-export.js chosenSnapshot(); assignment: print.js chosenAssignment(); students: print.js
  chosenStudents()). → { ok: true, fp, copies, sheets, pages } or { ok: false, reason }. Pure.
*/
export function printGate(input) {
  const i = input || {};
  if (!i.prompt || !i.prompt.id) return { ok: false, reason: 'no_prompt' };
  if (!i.tab || !i.tab.id) return { ok: false, reason: 'no_tab' };
  if (!i.snapshot) {
    if (i.exportStatus === 'refused') return { ok: false, reason: 'export_refused' };
    return { ok: false, reason: 'exporting' };
  }
  if (i.snapshot.stampAreas && i.snapshot.stampAreas.verdict === 'block') return { ok: false, reason: 'block' };
  const a = i.assignment;
  if (!a || !a.ok) return { ok: false, reason: a && a.reason === 'empty_title' ? 'empty_title' : 'no_assignment' };
  const s = i.students;
  if (!s || !s.ok) return { ok: false, reason: s && s.reason ? s.reason : 'no_students' };
  const fp = JSON.stringify([i.classId, i.className || '', i.prompt.id, i.tab.id, i.snapshot.sha256, a.assignment.id,
    s.copies.map((c) => [c.id, c.first, c.last])]);
  return { ok: true, fp, copies: s.copies, sheets: s.sheets, pages: s.pages };
}

/* What the step's line says while Make the PDF waits for something. Pure. */
export function gateWords(gate) {
  switch (gate.reason) {
    case 'no_tab': return 'Choose the tab above first.';
    case 'exporting': return 'The tab is still being made into a PDF. Make the PDF is ready once it is.';
    case 'export_refused': return 'The tab could not be made into a PDF (said above), so there is nothing to print from yet.';
    case 'block': return 'Cover sheets cannot be printed from this tab: page 1’s top-right corner has to be emptied first, as the red callout above says.';
    case 'empty_title': return 'Give the assignment a title first.';
    case 'nobody_ticked': return 'Nobody is ticked. Tick at least one student first.';
    case 'folder_question': return 'Answer the question about students with no folder first, under the list.';
    case 'no_students': return 'Nobody on this class’s roster can be printed for yet.';
    default: return '';
  }
}

/* ── the words ────────────────────────────────────────────────────────────────────────────── */

const quoted = (t) => '“' + t + '”';
const sheetsText = (n) => plural(n, 'cover sheet', 'cover sheets');
const pagesText = (n) => plural(n, 'page', 'pages');

/* The name of a student in the copies list, as the Roster names them; never their id. */
function nameOf(copies, studentId) {
  const c = (copies || []).find((k) => k && k.id === studentId);
  return c ? gapName(c) : 'A student';
}

/* One line per preflight failure, naming the student and the page (qr-spec.md § 7). Pure. */
export function preflightLine(f, copies) {
  const who = nameOf(copies, f.studentId) + ', page ' + f.page + ': ';
  if (f.reason === 'preflight_decode') {
    return who + (f.found ? 'the code read back as another code.' : 'the code did not read back.');
  }
  if (f.reason === 'preflight_position') return who + 'the code is not where the scanner looks for it.';
  if (f.reason === 'preflight_extra_code') return who + 'a page after the cover holds a code the scanner would take for another sheet.';
  if (f.reason === 'not_letter') return who + 'the page is not US Letter.';
  return who + 'it did not pass the check.';
}

/* One line per stamping refusal (buildClassPdf()'s `refused`), naming the student. Pure. */
export function refusalLine(r, copies) {
  if (r.reason === 'id_not_encodable') {
    return nameOf(copies, r.studentId) + ': their id cannot be put in a code (ids use only A–Z, a–z, 0–9, - _ and '
      + 'the full stop, up to 24 characters). Change it on the Roster screen.';
  }
  if (r.reason === 'name_not_drawable') {
    const what = r.field === 'label' ? 'the class’s name' : 'their name';
    return nameOf(copies, r.studentId) + ': ' + what + ' has a character the cover sheet’s font cannot print'
      + (r.character ? ' (' + quoted(r.character) + ')' : '') + '.';
  }
  if (r.reason === 'not_letter') return 'The prompt’s page ' + r.page + ' is not US Letter.';
  return 'The PDF could not be made.';
}

/* The danger callout's words for an entry, or null: { head, lines, body, retry }. Pure. */
export function problemWords(entry) {
  if (!entry) return null;
  const copies = entry.copies;
  if (entry.status === 'refused') {
    if (entry.why === 'libraries') {
      return { head: 'The PDF tools did not load, so nothing was made.', lines: [], body: 'Reload the page, then tap Make the PDF.', retry: false };
    }
    const lines = (entry.refused || []).map((r) => refusalLine(r, copies));
    return {
      head: 'The PDF could not be made, so nothing can be printed yet.',
      lines,
      body: 'Nothing was printed or recorded. Fix what is named, then tap Make the PDF.',
      retry: false,
    };
  }
  if (entry.status === 'blocked') {
    const fails = entry.failures || [];
    const lines = fails.length ? fails.map((f) => preflightLine(f, copies)) : ['The check itself could not run.'];
    return {
      head: 'Nothing can be printed: ' + (fails.length === 1 ? '1 problem was' : (fails.length || 'a') + ' problems were')
        + ' found when every code was read back, the way the scanner will read it.',
      lines,
      body: 'Nothing was printed or recorded. Look at page 1 of the tab in the Doc, near its top-right corner, then '
        + 'tap Change… and choose the Doc again. Or tap Make the PDF to try once more.',
      retry: false,
    };
  }
  if (entry.status === 'save_failed') return { head: saveFailWords(entry.problem), lines: [], body: '', retry: entry.problem && entry.problem.reason !== 'changed' };
  return null;
}

/* What I printed it's failure says. Nothing is recorded in any of these. Pure. */
export function saveFailWords(r) {
  const nothing = ' Nothing was recorded yet.';
  const again = ' Tap Try again.';
  const reason = r && r.reason;
  if (reason === 'changed') {
    return 'The assignment changed since this PDF was made, so it was not recorded. Tap Make the PDF, print the new one, and tap I printed it.';
  }
  if (reason === 'read_only') {
    return 'This window is read-only while another window edits, so the print could not be recorded.' + nothing
      + ' Edit here (the strip at the top), then tap Try again.';
  }
  if (reason === 'no_token' || reason === 'signed_out' || reason === 'popup_blocked' || reason === 'cancelled') {
    return 'Recording the print keeps a copy of the tab’s PDF in your Google Drive first, and that needs you signed in '
      + 'to Google. The sign-in did not finish.' + nothing + again;
  }
  if (reason === 'token_refused') return 'Google turned down the sign-in, so the PDF’s copy was not kept.' + nothing + again;
  if (reason === 'network') {
    return 'Keeping the PDF’s copy in your Google Drive needs Google, and it could not be reached.' + nothing
      + ' Check the network, then tap Try again.';
  }
  if (reason === 'not_saved') return 'The print could not be recorded just now.' + nothing + again;
  return 'Keeping the PDF’s copy in your Google Drive failed, so nothing was recorded yet: a print is recorded only '
    + 'once its copy is kept, so a reprint matches it exactly.' + again;
}

/* The positive callout's words once recorded. Pure. */
export function recordedWords(r) {
  return 'Recorded: ' + sheetsText(r.sheets) + ' of ' + quoted(r.title) + ' for ' + (r.className || 'this class')
    + '. ' + (r.students === 1 ? 'That student’s id is' : 'Those students’ ids are') + ' locked now, since '
    + (r.students === 1 ? 'it is' : 'they are') + ' on paper, and the tab’s PDF is kept in ' + quoted(FOLDER_NAME)
    + ' in your Google Drive, so a reprint matches it exactly.';
}

/* The step's line for the gate and the entry. Pure. */
export function confirmStatusWords(gate, entry, className) {
  if (entry) {
    const m = entry.made;
    if (entry.status === 'making') {
      return 'Making one PDF of ' + sheetsText(entry.sheets) + ' and reading every code back, as the scanner will. '
        + 'This can take a little while.';
    }
    if (entry.status === 'ready') {
      return 'PDF ready and checked: every code reads back. ' + sheetsText(m.sheets) + ', ' + pagesText(m.pagesTotal)
        + '. Tap Open to print and print it two-sided on US Letter, then come back and tap I printed it.';
    }
    if (entry.status === 'saving') return 'Keeping a copy of the tab’s PDF in your Google Drive, then recording the print…';
    if (entry.status === 'save_failed') return 'The PDF is still here to open. The print is not recorded yet.';
    if (entry.status === 'blocked' || entry.status === 'refused') return 'Nothing to print.';
    if (entry.status === 'recorded') return 'Printed and recorded.';
  }
  if (!gate.ok) return gateWords(gate);
  return 'One PDF of ' + sheetsText(gate.sheets) + (Number.isInteger(gate.pages) ? ' (' + pagesText(gate.pages) + ')' : '')
    + ' for ' + (className || 'this class') + '. Every code is read back before anything is offered to print.';
}

/* ── the state ────────────────────────────────────────────────────────────────────────────── */

/* The class's entry, or null. For print.js and the tests. */
export function confirmFor(key) {
  return (key && entries.get(key)) || null;
}

/* The PDF's blob: address let go, by the revoker it was made with (the page's URL.revokeObjectURL, or a
   test's stand-in handed to makePdf()). */
function revoke(entry) {
  const m = entry && entry.made;
  if (!m || !m.url) return;
  try { (typeof m.revoke === 'function' ? m.revoke : (u) => URL.revokeObjectURL(u))(m.url); } catch (e) { /* gone already */ }
}

/* Puts the class's PDF away, its address revoked. A recording under way is left to finish. */
export function forgetConfirm(key) {
  const e = confirmFor(key);
  if (!e || e.status === 'saving') return;
  revoke(e);
  entries.delete(key);
}

/* An entry made from other choices than the steps now say is put away (see the header). */
function dropIfStale(key, gate) {
  const e = confirmFor(key);
  if (!e || e.status === 'saving' || e.status === 'making') return;
  if (!gate.ok || gate.fp !== e.fp) forgetConfirm(key);
}

/*
  Make the PDF: builds the class PDF and reads it back. Writes nothing. → the entry when it settles, or
  null when there was nothing to do or a newer one overtook it. Never throws.
  `deps` is for the tests: { loadLibs, buildClassPdf, preflight, createUrl, revokeUrl }.
*/
export async function makePdf(key, input, deps = {}) {
  const gate = printGate(input);
  if (!key || !gate.ok) return null;
  const before = confirmFor(key);
  if (before && (before.status === 'making' || before.status === 'saving')) return null;
  forgetConfirm(key);
  const mine = ++seq;
  const base = { fp: gate.fp, seq: mine, sheets: gate.sheets, copies: gate.copies.map((c) => ({ ...c })) };
  entries.set(key, { ...base, status: 'making' });
  const current = () => { const e = entries.get(key); return !!e && e.seq === mine; };
  const settle = (status, more) => {
    if (!current()) return null;
    const done = { ...base, status, ...more };
    entries.set(key, done);
    return done;
  };

  let libs;
  try {
    libs = await (typeof deps.loadLibs === 'function' ? deps.loadLibs : loadPdfLibs)();
  } catch (e) {
    return settle('refused', { why: 'libraries', refused: [] });
  }
  if (!current()) return null;

  const snap = input.snapshot;
  const label = input.className || '';
  const assignmentId = input.assignment.assignment.id;
  let built;
  try {
    built = await (typeof deps.buildClassPdf === 'function' ? deps.buildClassPdf : buildClassPdf)(
      libs, snap.bytes, base.copies, label, assignmentId);
  } catch (e) {
    built = { ok: false, refused: [{ reason: 'build_failed' }] };
  }
  if (!current()) return null;
  if (!built || !built.ok) return settle('refused', { refused: (built && built.refused) || [] });

  let check;
  try {
    check = await (typeof deps.preflight === 'function' ? deps.preflight : preflight)(libs, built.bytes, built.expected);
  } catch (e) {
    check = { ok: false, failures: [] };
  }
  if (!current()) return null;
  if (!check || !check.ok) return settle('blocked', { failures: (check && check.failures) || [] });

  let url = '';
  try {
    const blob = new Blob([built.bytes], { type: 'application/pdf' });
    url = (typeof deps.createUrl === 'function' ? deps.createUrl : (b) => URL.createObjectURL(b))(blob);
  } catch (e) {
    return settle('refused', { refused: [{ reason: 'build_failed' }] });
  }
  return settle('ready', {
    opened: false,
    made: {
      url, revoke: typeof deps.revokeUrl === 'function' ? deps.revokeUrl : null,
      bytes: built.bytes, pages: built.pages, padded: built.padded, sheets: gate.sheets,
      pagesTotal: built.expected.reduce((n, c) => n + c.pages, 0),
      classId: input.classId, className: label, docId: input.prompt.id,
      tab: { id: input.tab.id, title: input.tab.title || snap.title || '' },
      assignmentId, promptBytes: snap.bytes, sha256: snap.sha256, name: snap.name,
    },
  });
}

/*
  Open to print: the PDF in a new tab, from its blob: address. CALLED STRAIGHT FROM THE CLICK LISTENER, with
  no await before the open, or the browser takes it for a pop-up. → true when a tab opened, false when the
  browser blocked it (said in the caution callout), null with no PDF. `deps.open` stands in for window.open.
*/
export function openPdf(key, deps = {}) {
  const e = confirmFor(key);
  if (!e || !e.made || !e.made.url || (e.status !== 'ready' && e.status !== 'save_failed')) return null;
  const url = e.made.url;
  const tab = typeof deps.open === 'function' ? deps.open(url) : window.open(url, '_blank');
  if (!tab) {
    entries.set(key, { ...e, popup: true });
    return false;
  }
  try { tab.opener = null; } catch (err) { /* a browser that refuses it has cut the link already */ }
  entries.set(key, { ...e, opened: true, popup: false });
  return true;
}

/* The store the core is handed for this print: the year's own (store.core), whose one update also writes the
   new assignment, so the record and the assignment land in ONE save (the work order; WO-3.8's TESTING). The
   assignment goes in FIRST: addAssignment() refuses an empty title by a throw (the step offers no print
   without one), and a throw then leaves no print record naming an assignment the year does not have. */
function storeWithAssignment(store, assignmentRecord, now) {
  return {
    read: () => store.core.read(),
    update: (fn) => store.core.update((block) => {
      if (assignmentRecord) addAssignment(store.getDoc(), assignmentRecord, now);
      fn(block);
    }),
  };
}

/* The print ids the year already holds, so a new one never repeats one. */
function printIdsOf(doc) {
  const block = doc && doc.portfolios && typeof doc.portfolios === 'object' ? doc.portfolios : null;
  const jobs = block && Array.isArray(block.prints) ? block.prints : [];
  return new Set(jobs.map((j) => j && j.id).filter(Boolean));
}

/*
  I printed it, and Try again: keeps the snapshot, then records the print. CALLED STRAIGHT FROM THE CLICK
  LISTENER: the token is asked for first, before any await (auth.js ensureToken()), so a sign-in window may
  open inside the tap. `input` is print.js's, read at the tap; `onStart` is called once the entry says
  saving, for the caller to draw it. → the entry when it settles, or null with nothing to record.
  `deps` is for the tests: { ensure, snapshots, now, refused }.
*/
export function confirmPrinted(key, input, store, deps = {}, onStart) {
  const e = confirmFor(key);
  if (!e || !e.made || (e.status !== 'ready' && e.status !== 'save_failed')) return Promise.resolve(null);
  const made = e.made;
  const fail = (problem) => {
    const now = confirmFor(key);
    if (!now || now.seq !== e.seq) return null;
    const out = { ...now, status: 'save_failed', problem };
    entries.set(key, out);
    return out;
  };

  /* The assignment the PDF carries, as the step says it now: its title may have been edited since, and the
     newest title is what is written. Another id means the PDF on paper is not this assignment's. */
  const a = input && input.assignment;
  if (!a || !a.ok || a.assignment.id !== made.assignmentId) return Promise.resolve(fail({ reason: 'changed' }));
  const editState = store && typeof store.editState === 'function' ? store.editState() : { editing: true };
  if (!editState.editing) return Promise.resolve(fail({ reason: 'read_only' }));

  const asked = typeof deps.ensure === 'function' ? deps.ensure() : ensureToken(CLIENT_ID);
  entries.set(key, { ...e, status: 'saving', problem: null });
  if (typeof onStart === 'function') onStart();

  return Promise.resolve(asked).then(async (t) => {
    if (!t || !t.ok) return fail({ reason: (t && t.reason) || 'no_token' });
    const snaps = deps.snapshots || (snapshotStore || (snapshotStore = createSnapshots({ token: () => accessToken() })));
    let kept;
    try {
      kept = await snaps.put(made.promptBytes, { name: made.name });
    } catch (err) {
      kept = { ok: false, reason: 'google_error', step: 'upload' };
    }
    if (!kept || !kept.ok) {
      if (kept && kept.reason === 'token_refused') (typeof deps.refused === 'function' ? deps.refused : refused)();
      return fail(kept || { ok: false, reason: 'google_error', step: 'upload' });
    }
    if (kept.sha256 !== made.sha256) return fail({ ok: false, reason: 'google_error', step: 'upload' });

    const when = typeof deps.now === 'function' ? deps.now() : new Date();
    const taken = printIdsOf(store.getDoc());
    let out;
    try {
      out = recordPrint(storeWithAssignment(store, a.isNew ? a.record : null, when), {
        assignmentId: made.assignmentId, classId: made.classId, docId: made.docId,
        tabs: [{ id: made.tab.id, title: made.tab.title }], pages: made.pages, padded: made.padded,
        snapshot: kept.ref, sha256: made.sha256, copies: e.copies,
      }, { now: () => localStamp(when), newId: (prefix) => newId(prefix, taken) });
    } catch (err) {
      return fail({ reason: err && err.name === 'ReadOnlyError' ? 'read_only' : 'not_saved' });
    }
    if (!out || !out.ok) return fail({ reason: 'not_saved' });

    const now = confirmFor(key);
    if (now && now.seq === e.seq) revoke(now);
    const done = {
      fp: e.fp, seq: e.seq, sheets: e.sheets, copies: e.copies, status: 'recorded',
      recorded: {
        record: out.record, sheets: made.sheets, students: new Set(e.copies.map((c) => c.id)).size,
        title: a.assignment.title, className: made.className, reused: !!kept.reused,
      },
    };
    entries.set(key, done);
    return done;
  });
}

/* ── the screen ───────────────────────────────────────────────────────────────────────────── */

function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text != null) node.textContent = text;
  return node;
}

function glyph(symbol) {
  const g = el('span', 'pf-callout-glyph', symbol);
  g.setAttribute('aria-hidden', 'true');
  return g;
}

function paintProblem(words) {
  const box = $(PROBLEM_ID);
  if (!box) return;
  box.textContent = '';
  box.classList.toggle('hidden', !words);
  if (!words) return;
  box.append(glyph('✕'), el('p', 'pf-callout-head', words.head));
  if (words.lines.length) {
    const list = el('ul', 'pf-callout-list');
    for (const line of words.lines) list.append(el('li', '', line));
    box.append(list);
  }
  if (words.body) box.append(el('p', '', words.body));
  if (words.retry) {
    const actions = el('div', 'pf-callout-actions');
    const btn = el('button', 'class-action-btn', 'Try again');
    btn.type = 'button';
    btn.setAttribute('data-print-record-retry', '');
    actions.append(btn);
    box.append(actions);
  }
}

function paintNote(message) {
  const box = $(NOTE_ID);
  if (!box) return;
  box.textContent = '';
  box.classList.toggle('hidden', !message);
  if (message) box.append(glyph('⚠'), el('p', '', message));
}

function paintRecorded(r) {
  const box = $(RECORDED_ID);
  if (!box) return;
  box.textContent = '';
  box.classList.toggle('hidden', !r);
  if (r) box.append(glyph('✓'), el('p', '', recordedWords(r)));
}

function button(id, { show, disabled, primary }) {
  const b = $(id);
  if (!b) return;
  b.classList.toggle('hidden', !show);
  b.disabled = !!disabled;
  b.classList.toggle('primary', !!primary);
}

export const POPUP_WORDS = 'The browser blocked the new tab. Allow pop-ups for Portfolios, then tap Open to print again.';

/*
  The step, for a class's key. `show` false hides it (no Doc chosen). `input` is print.js's. A PDF made from
  other choices than the steps now say is put away first. → { gate, entry }.
*/
export function paintConfirm(key, show, input) {
  const box = $(STEP_ID);
  if (box) box.classList.toggle('hidden', !show);
  const gate = show ? printGate(input) : { ok: false, reason: 'no_prompt' };
  if (!show) return { gate, entry: null };
  dropIfStale(key, gate);
  const entry = confirmFor(key);
  const status = entry ? entry.status : '';

  const line = $(STATUS_ID);
  if (line) line.textContent = confirmStatusWords(gate, entry, input && input.className);
  if (box) box.setAttribute('aria-busy', status === 'making' || status === 'saving' ? 'true' : 'false');

  const ready = status === 'ready';
  const busy = status === 'making' || status === 'saving';
  const offered = ready || status === 'saving' || status === 'save_failed';
  button(MAKE_ID, { show: true, disabled: !gate.ok || busy, primary: !offered });
  button(OPEN_ID, { show: offered, disabled: status === 'saving', primary: offered && !(entry && entry.opened) });
  button(DONE_ID, { show: ready || status === 'saving', disabled: status === 'saving', primary: !!(entry && entry.opened) && ready });

  paintProblem(problemWords(entry));
  paintNote(entry && entry.popup ? POPUP_WORDS : '');
  paintRecorded(status === 'recorded' ? entry.recorded : null);
  return { gate, entry };
}

/* What is said aloud when Make the PDF or I printed it settles. Pure. */
export function confirmAnnouncement(entry) {
  if (!entry) return '';
  if (entry.status === 'ready') return 'PDF ready and checked: every code reads back. Tap Open to print, then I printed it.';
  if (entry.status === 'recorded') return recordedWords(entry.recorded);
  const p = problemWords(entry);
  if (!p) return '';
  return [p.head, ...p.lines].join(' ');
}

export function announceConfirm(entry) {
  const said = confirmAnnouncement(entry);
  if (said) announce(said);
}

/* After a tap whose button is disabled or gone while it runs (A11Y-07): the step's line. */
export function focusConfirmStatus() {
  const line = $(STATUS_ID);
  if (line && typeof line.focus === 'function') line.focus({ preventScroll: true });
}

/* Once the PDF is ready, focus goes to Open to print, the next thing to do. */
export function focusOpen() {
  const b = $(OPEN_ID);
  if (b && !b.classList.contains('hidden') && typeof b.focus === 'function') b.focus({ preventScroll: true });
}
