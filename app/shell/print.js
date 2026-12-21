/*
  The Print screen of a class (WO-3.6 onwards). Its first step: Choose the prompt, the Google Doc the
  class's cover sheets will be printed on. Its second, the Doc's tab (WO-3.7), is print-tabs.js's: the
  tabs are read as soon as a Doc is chosen, and drawn under this step. Its third, the assignment
  (WO-3.8), is print-assignment.js's: the year's assignment for the Doc, reused, or a new one proposed,
  drawn under the tab step. Once a tab is chosen, it is exported as a PDF (WO-3.9): print-export.js's,
  drawn in the tab step under the list, with page 1's stamp areas checked as soon as it is ready
  (WO-3.10, print-stamp-areas.js's callouts). Its fourth, the students (WO-3.11), is print-students.js's:
  the class's current roster, all ticked, each with +1, the count of sheets and pages, and the question
  about a ticked student with no folder. It is shown with or without a Doc, since who gets a sheet does
  not depend on it; its page count waits for the export. Its last, Print (WO-3.12), is print-confirm.js's:
  Make the PDF (the class PDF, read back by the preflight), Open to print, and I printed it, which keeps
  the exported tab in Drive as the print's snapshot and records the print, the screen's one record.

  ── WHY THE PICKER AND NOT A LINK ──

  Under `drive.file` a Doc the teacher made is invisible to the app until it is picked in Google's
  Picker: picking is what grants it, and a pasted link grants nothing (docs/spike-folder-access.md, test
  C's refused read). So the step is a button that opens the Picker on Google Docs only (picker.js
  pickDoc()), and there is no box to paste a link into.

  ── WHERE THE CHOICE IS KEPT: IN THIS PAGE, FOR THE SESSION ──

  The chosen Doc is held in this module's memory, one per class, keyed by the open year document's
  `docId` and the class id, so a class switch shows that class's own prompt and another year's classes
  never see it. It is NOT written to the year document, IndexedDB, localStorage or any address: the
  record that keeps a Doc is the assignment, WO-3.8's, written when printing is confirmed (WO-3.12's I
  printed it, print-confirm.js).
  A reload forgets it, and choosing it again is one tap. Choosing a Doc is therefore not a write, and it
  is not on edit-strip.js's WRITE_CONTROLS: a read-only window may choose one (it can print nothing yet).

  ── WHAT EACH ANSWER DOES ──

    a Doc          its name shown in the step, and the button becomes Change…, which picks another
    cancelled      nothing at all: the screen is left as it was, and focus goes back to the button, since
                   Google's frame, gone, cannot give it back itself (A11Y-07)
    anything else  said in a caution callout under the step (no key, not signed in, Google out of reach,
                   nothing chosen was a Doc), in the folder screens' words; the Doc chosen before, if any,
                   stays chosen

  Nothing is read from the Doc in this file: its tabs are print-tabs.js's. The Doc's name is drawn as text
  (textContent), never markup, and cut with an ellipsis with the whole of it in the title (LIST-04).
*/

import { pickDoc } from './picker.js';
import { announce } from './live-region.js';
import { readTabs, paintTabs, pickTab, chosenTab, focusChosenTab, tabsFor, tabReadAnnouncement } from './print-tabs.js';
import {
  runExport, retryExport, forgetExport, paintExport, chosenSnapshot, announceExport, focusExportStatus, exportFor,
} from './print-export.js';
import {
  paintAssignment, assignmentForPrint, typeAssignmentTitle, leaveAssignmentTitle, renameFromStep, afterRename,
} from './print-assignment.js';
import {
  paintStudents, toggleStudent, toggleExtra, answerQuestion, studentsForPrint, studentsFor,
  focusStudentControl, focusStudentsStatus,
} from './print-students.js';
import {
  paintConfirm, makePdf, openPdf, confirmPrinted, announceConfirm, focusConfirmStatus, focusOpen, POPUP_WORDS,
} from './print-confirm.js';

const NAME_ID = 'printDocName';
const SUB_ID = 'printDocSub';
const BUTTON_ID = 'printDocBtn';
const NOTE_ID = 'printDocNote';

const $ = (id) => document.getElementById(id);

/* The chosen Doc per class, { id, name }, by choiceKey(). Memory only: see the header. */
const chosen = new Map();
/* True from Choose the prompt…'s tap until the Picker answers: a second tap meanwhile opens nothing more. */
let picking = false;
/* The class and year the screen was last painted for, so a Picker answer for another one draws nothing. */
let shownKey = '';

/* The open year document's key: its docId (its year label for one made before docIds). '' with none. */
const yearDoc = (store) => (store && typeof store.getDoc === 'function' ? store.getDoc() : null);

function yearKeyOf(store) {
  const doc = yearDoc(store);
  return doc ? String(doc.docId || doc.year || '') : '';
}

function choiceKey(store, classId) {
  const year = yearKeyOf(store);
  if (!year || !classId) return '';
  return year + '\n' + classId;
}

/* The Doc chosen for this class in this year, { id, name }, or null. For the steps that follow. */
export function chosenPrompt(store, classId) {
  const key = choiceKey(store, classId);
  return (key && chosen.get(key)) || null;
}

/* What the step says, for a Doc chosen or none. Pure, so the tests can read it. */
export function promptStepWords(doc) {
  if (!doc) {
    return {
      name: 'No prompt chosen yet',
      sub: 'The Google Doc your students will get, on US Letter. Choose it from your Drive: Portfolios can '
        + 'open only a Doc you choose there, so there is no box to paste a link into.',
      button: 'Choose the prompt…',
      label: 'Choose the prompt',
      primary: true,
    };
  }
  return {
    name: doc.name || 'A Google Doc with no name',
    sub: 'Chosen from your Drive. Nothing has been printed from it yet.',
    button: 'Change…',
    label: 'Change the prompt',
    primary: false,
  };
}

/* What the callout says for a Picker answer that is neither a Doc nor a cancel, or null. `button` is the
   button's words as the teacher sees them, so "tap … again" names it. Pure, so the tests can read it. */
export function promptPickWords(out, button) {
  if (!out || out.ok || out.reason === 'cancelled') return null;
  const again = button || 'Choose the prompt…';
  if (out.reason === 'no_key') {
    return 'Choosing the prompt uses Google’s file picker, and this copy of Portfolios does not have the Google '
      + 'key it needs yet. Whoever runs this copy adds it once. Nothing was opened.';
  }
  if (out.reason === 'network') {
    return 'Choosing the prompt needs Google, and it could not be reached. Check the network: some school '
      + 'networks block Google.';
  }
  if (out.reason === 'not_a_doc') {
    return 'Nothing you chose was a Google Doc, so nothing came back. Choose the prompt’s Google Doc itself: a '
      + 'folder, a PDF or a shortcut cannot be printed from.';
  }
  if (out.signIn === 'popup_blocked') {
    return 'The browser blocked Google’s sign-in window. Tap ' + again + ' again: Google’s sign-in is ready now, '
      + 'so it opens. If it is blocked again, allow pop-ups for Portfolios.';
  }
  return 'Choosing the prompt needs you signed in to Google, and the sign-in did not finish. Tap ' + again
    + ' again to sign in, or sign in from Settings first.';
}

/* The callout under the step: hidden with no message. */
function note(message) {
  const box = $(NOTE_ID);
  if (!box) return;
  box.textContent = '';
  box.classList.toggle('hidden', !message);
  if (!message) return;
  const sign = document.createElement('span');
  sign.className = 'pf-callout-glyph';
  sign.setAttribute('aria-hidden', 'true');
  sign.textContent = '⚠';
  const line = document.createElement('p');
  line.textContent = message;
  box.append(sign, line);
}

/* The step, for the class open on the tabs. Called on every paint of shell.js. A class switch clears the
   callout, which was about the other class's tap. */
export function paintPrint(store, classId) {
  const key = choiceKey(store, classId);
  if (key !== shownKey) note('');
  shownKey = key;
  const words = promptStepWords(chosenPrompt(store, classId));
  const name = $(NAME_ID);
  if (name) { name.textContent = words.name; name.title = words.name; }
  const sub = $(SUB_ID);
  if (sub) sub.textContent = words.sub;
  const button = $(BUTTON_ID);
  if (button) {
    button.textContent = words.button;
    /* The visible words first, so a voice-control user who says them is understood (WCAG 2.5.3). */
    button.setAttribute('aria-label', words.label);
    button.classList.toggle('primary', words.primary);
  }
  /* The second step, the Doc's tab (WO-3.7): hidden until a Doc is chosen. */
  paintTabs(key, !!chosenPrompt(store, classId));
  /* In it, under the list, the chosen tab's export and snapshot (WO-3.9): hidden until a tab is chosen. */
  paintExport(key, !!chosenPrompt(store, classId) && !!chosenTab(key));
  /* The third, the assignment (WO-3.8): hidden until a Doc is chosen. */
  paintAssignment(yearKeyOf(store), key, yearDoc(store), chosenPrompt(store, classId));
  /* The fourth, the students (WO-3.11): shown for any class on the tabs; its pages once the export is ready. */
  paintStudents(key, yearDoc(store), classId, classOnTabs(store, classId), pagesOf(key));
  /* The last, Print (WO-3.12): Make the PDF, Open to print, I printed it. Hidden until a Doc is chosen. */
  paintConfirm(key, !!chosenPrompt(store, classId), printInput(store, classId));
}

/*
  Everything the Print step reads from the steps above, for print-confirm.js: the class, its Doc and tab,
  the export (its state and, once ready, chosenSnapshot()), the assignment and the students. Writes
  nothing (chosenAssignment() and chosenStudents() write nothing).
*/
function printInput(store, classId) {
  const key = choiceKey(store, classId);
  const cls = classOnTabs(store, classId);
  const entry = key ? exportFor(key) : null;
  return {
    classId,
    className: cls ? String(cls.name || '') : '',
    prompt: chosenPrompt(store, classId),
    tab: chosenTab(key),
    exportStatus: entry ? entry.status : '',
    snapshot: key ? chosenSnapshot(key) : null,
    assignment: chosenAssignment(store, classId),
    students: chosenStudents(store, classId),
  };
}

/*
  Make the PDF (`data-print-make`), from shell.js's click listener: builds the class PDF and reads every
  code back (print-confirm.js makePdf()). Writes nothing. Focus goes to the step's line while it runs (the
  button is disabled), then to Open to print once it passes; what came back is said. `deps` is for the tests.
*/
export async function makeClassPdf(store, classId, deps) {
  const key = choiceKey(store, classId);
  if (!key) return null;
  const run = makePdf(key, printInput(store, classId), deps);
  if (key === shownKey) {
    paintPrint(store, classId);
    focusConfirmStatus();
  }
  const out = await run;
  if (out && key === shownKey) {
    paintPrint(store, classId);
    announceConfirm(out);
    if (out.status === 'ready') focusOpen();
  }
  return out;
}

/*
  Open to print (`data-print-open`), from shell.js's click listener, with no await before the open (or the
  browser takes it for a pop-up): the PDF in a new tab from its blob: address. Not a write.
*/
export function openClassPdf(store, classId, deps) {
  const key = choiceKey(store, classId);
  if (!key) return null;
  const out = openPdf(key, deps);
  if (out === null) return null;
  if (key === shownKey) paintPrint(store, classId);
  if (out === false) announce(POPUP_WORDS);
  return out;
}

/*
  I printed it (`data-print-done`) and its Try again (`data-print-record-retry`), from shell.js's click
  listener. CALLED STRAIGHT FROM THE LISTENER: confirmPrinted() asks for the token before any await. Keeps
  the snapshot, then records the print and, for a new Doc, its assignment, in one save. The buttons go
  while it runs, so focus goes to the step's line (A11Y-07); what came back is said.
*/
export async function confirmClassPrinted(store, classId, deps) {
  const key = choiceKey(store, classId);
  if (!key) return null;
  const out = await confirmPrinted(key, printInput(store, classId), store, deps, () => {
    if (key !== shownKey) return;
    paintPrint(store, classId);
    focusConfirmStatus();
  });
  if (out && key === shownKey) {
    paintPrint(store, classId);
    announceConfirm(out);
    focusConfirmStatus();
  }
  return out;
}

/* The class open on the tabs, not archived, or null. */
function classOnTabs(store, classId) {
  const doc = yearDoc(store);
  const classes = doc && Array.isArray(doc.classes) ? doc.classes : [];
  return classes.find((c) => c && c.id === classId && !c.archived) || null;
}

/* The exported tab's page count for a class's key, or null before the export (print-export.js). */
function pagesOf(key) {
  const snap = key ? chosenSnapshot(key) : null;
  return snap && Number.isInteger(snap.pages) ? snap.pages : null;
}

/*
  The students this class's print is for (WO-3.12 reads it): print-students.js studentsForPrint()'s
  answer. `copies` is buildClassPdf()'s own `copies` ([{ id, first, last }] in print order, a +1 next to
  the first), handed to it as it is; { ok: false, reason: 'folder_question' } while a ticked student with
  no folder has not been answered for. Writes nothing.
*/
export function chosenStudents(store, classId) {
  const key = choiceKey(store, classId);
  if (!key) return { ok: false, reason: 'no_students' };
  return studentsForPrint(key, yearDoc(store), classId, pagesOf(key));
}

/* What is said after a tick or a +1: the student, what changed, the count, and the question if it opened. */
function tickAnnouncement(row, what, step) {
  const sheets = step.sheets === 1 ? '1 cover sheet' : step.sheets + ' cover sheets';
  let said = row.name + (what === 'extra'
    ? (row.extra ? ': 2 copies.' : ': 1 copy.')
    : (row.ticked ? ' gets a cover sheet.' : ' left out.'));
  said += ' ' + sheets + ' in all.';
  if (row.ticked && row.noFolder && !row.anyway) said += ' They have no folder yet: the question is under the list.';
  return said;
}

/*
  Print / ✓ Print (`data-print-student`), from shell.js's click listener: ticks or unticks a student. Not
  a write: held in the page, as the Doc is. Repaints, puts focus back on the same toggle, and says what
  changed (A11Y-05, A11Y-07).
*/
export function togglePrintStudent(store, classId, studentId) {
  const key = choiceKey(store, classId);
  const row = toggleStudent(key, yearDoc(store), classId, studentId);
  if (!row) return null;
  paintPrint(store, classId);
  focusStudentControl('data-print-student', studentId);
  announce(tickAnnouncement(row, 'tick', studentsFor(key, yearDoc(store), classId)));
  return row;
}

/* +1 / ✓ +1 (`data-print-extra`), from shell.js: a second copy for a ticked student, or not. Not a write. */
export function togglePrintExtra(store, classId, studentId) {
  const key = choiceKey(store, classId);
  const row = toggleExtra(key, yearDoc(store), classId, studentId);
  if (!row) return null;
  paintPrint(store, classId);
  focusStudentControl('data-print-extra', studentId);
  announce(tickAnnouncement(row, 'extra', studentsFor(key, yearDoc(store), classId)));
  return row;
}

/*
  Print anyway (`data-print-gaps-anyway`) or Leave them out (`data-print-gaps-leave`), from shell.js: the
  question's answer for every student it named. Not a write. The callout goes with the button that was
  tapped, so focus goes to the step's line, and the answer is said.
*/
export function answerPrintQuestion(store, classId, answer) {
  const key = choiceKey(store, classId);
  const rows = answerQuestion(key, yearDoc(store), classId, answer);
  if (!rows.length) return rows;
  paintPrint(store, classId);
  focusStudentsStatus();
  const who = rows.length === 1 ? rows[0].name : rows.length + ' students with no folder';
  const step = studentsFor(key, yearDoc(store), classId);
  announce((answer === 'anyway' ? 'Printing anyway for ' + who + '.' : 'Left out: ' + who + '.')
    + ' ' + (step.sheets === 1 ? '1 cover sheet' : step.sheets + ' cover sheets') + ' in all.');
  return rows;
}

/*
  The assignment this class's print uses (WO-3.12 reads it): print-assignment.js assignmentForPrint()'s
  answer, { ok: true, assignment: { id, title }, isNew, record, unsavedRename } or { ok: false, reason }.
  When `isNew`, WO-3.12's confirm writes `record` with assignments.js addAssignment(), inside the same
  store.update() as the print record. Writes nothing itself.
*/
export function chosenAssignment(store, classId) {
  if (!choiceKey(store, classId)) return { ok: false, reason: 'no_prompt' };
  return assignmentForPrint(yearKeyOf(store), yearDoc(store), chosenPrompt(store, classId));
}

/* The assignment title typed (`data-print-assignment-title`'s input), from shell.js. Not a write. */
export function typePromptAssignmentTitle(store, classId, input) {
  const key = choiceKey(store, classId);
  if (!key) return;
  const prompt = chosenPrompt(store, classId);
  typeAssignmentTitle(yearKeyOf(store), yearDoc(store), prompt, input ? input.value : '');
  paintAssignment(yearKeyOf(store), key, yearDoc(store), prompt);
}

/* The title field left (focusout), from shell.js: an empty title is said (FORM-08). Not a write. */
export function leavePromptAssignmentTitle(store, classId) {
  if (!choiceKey(store, classId)) return;
  leaveAssignmentTitle(yearKeyOf(store), yearDoc(store), chosenPrompt(store, classId));
}

/*
  Rename (`data-print-assignment-rename`), from shell.js: the one write of the step, for an assignment the
  year already has (print-assignment.js's header). Repaints the screen and says what happened.
*/
export function renamePromptAssignment(store, classId) {
  if (!choiceKey(store, classId)) return null;
  const out = renameFromStep(store, yearKeyOf(store), chosenPrompt(store, classId));
  if (out && (out.ok || out.reason === 'unchanged')) paintPrint(store, classId);
  afterRename(out);
  return out;
}

/* The tab chosen for this class in this year, { id, title, depth, pageSize }, or null. For the steps that
   follow (WO-3.9 exports it). */
export function chosenPromptTab(store, classId) {
  return chosenTab(choiceKey(store, classId));
}

/* The chosen tab's PDF, { docId, tabId, title, bytes, pages, sha256, name, stampAreas }, or null until the
   export is ready (print-export.js chosenSnapshot()). `stampAreas.verdict` is WO-3.10's check of page 1:
   'block' when the code's corner holds something, and then Make the PDF offers nothing to print; 'warn' or
   'unchecked' allow it. print-confirm.js stamps it, keeps it in Drive on I printed it, and records the
   snapshot's ref and `sha256` on the print. */
export function chosenPromptSnapshot(store, classId) {
  return chosenSnapshot(choiceKey(store, classId));
}

/*
  Exports the class's chosen tab (print-export.js runExport()) unless it is already exported, then, if
  that class is still on screen, draws and says what came back. Called when a tab is chosen, by Choose or
  by itself (a one-tab Doc). `deps` is for the tests (runExport()'s). Answers when the export settles.
*/
export async function exportPromptTab(store, classId, deps) {
  const key = choiceKey(store, classId);
  const doc = chosenPrompt(store, classId);
  const tab = chosenTab(key);
  if (!key || !doc || !tab) return null;
  const entry = tabsFor(key);
  const run = runExport(key, doc, tab, entry ? entry.tabs : [], deps);
  if (key === shownKey) paintPrint(store, classId);
  const out = await run;
  if (out && key === shownKey) {
    paintPrint(store, classId);
    announceExport(out);
  }
  return out;
}

/*
  Try again (`data-print-export-retry`), from shell.js's click listener. CALLED STRAIGHT FROM THE
  LISTENER: retryExport() asks auth.js ensureToken() before any await, so a sign-in window may open
  inside the tap. Focus goes to the step's line once the export starts, since the button goes (A11Y-07).
*/
export async function retryPromptExport(store, classId, deps) {
  const key = choiceKey(store, classId);
  const doc = chosenPrompt(store, classId);
  const tab = chosenTab(key);
  if (!key || !doc || !tab) return null;
  const entry = tabsFor(key);
  const out = await retryExport(key, doc, tab, entry ? entry.tabs : [], deps, () => {
    if (key !== shownKey) return;
    paintPrint(store, classId);
    focusExportStatus();
  });
  if (out && key === shownKey) {
    paintPrint(store, classId);
    announceExport(out);
  }
  return out;
}

/*
  Reads the chosen Doc's tabs for `classId` (print-tabs.js readTabs()), then, if that class is still the
  one on screen, draws them and says what came back. `deps` is for the tests (print-tabs.js readTabs()).
  Answers when the read has landed.
*/
export async function readPromptTabs(store, classId, doc, deps) {
  const key = choiceKey(store, classId);
  if (!key) return null;
  const read = readTabs(key, doc, deps);
  if (key === shownKey) paintPrint(store, classId);
  const out = await read;
  if (out && key === shownKey) {
    paintPrint(store, classId);
    const said = tabReadAnnouncement(tabsFor(key));
    if (said) announce(said);
  }
  /* A one-tab Doc's tab, or the tab kept from the same Doc picked again, is chosen with no tap: export it.
     A test that hands in its own tab read hands in its own export too (deps.export), or none runs. */
  if (out && chosenTab(key) && (!deps || deps.export)) exportPromptTab(store, classId, deps ? deps.export : undefined);
  return out;
}

/*
  A tab's Choose (`data-print-tab`), from shell.js's click listener. Not a write: the choice is held in
  the page, as the Doc is. A refused tab has no button, and pickTab() refuses it again here.
*/
export function choosePromptTab(store, classId, tabId, deps) {
  const key = choiceKey(store, classId);
  if (!pickTab(key, tabId)) return false;
  if (key === shownKey) {
    paintPrint(store, classId);
    focusChosenTab();
    const tab = chosenTab(key);
    announce('Tab chosen: ' + (tab.title || 'Untitled tab') + '.');
  }
  /* The export starts on the choice (WO-3.9). */
  exportPromptTab(store, classId, deps);
  return true;
}

/*
  Choose the prompt…'s (or Change…'s) tap. CALLED STRAIGHT FROM shell.js's CLICK LISTENER, and pickDoc()
  is the first thing it calls, before any await: that is what lets a sign-in window open inside the tap
  (picker.js, step 2). `classId` is the class whose Print screen it is on. Returns pickDoc()'s answer, or
  null for a tap while the Picker is already out.
*/
export async function choosePrompt(opener, store, classId) {
  if (picking) return null;
  picking = true;
  let out;
  try {
    out = await pickDoc();
  } finally {
    picking = false;
  }
  showPromptPick(out, store, classId, opener);
  return out;
}

/*
  The Picker's answer, on the screen. A Doc is kept for `classId` and drawn; a cancel changes nothing;
  anything else is said in the callout. Focus goes back to the step's button in every case (A11Y-07).
  An answer for a class or year no longer on screen is kept for its class but draws nothing. A Doc starts
  the read of its tabs (readPromptTabs(), WO-3.7), which draws them when it lands. Exported for the tests,
  which hand `deps` on to that read. Writes nothing to the store.
*/
export function showPromptPick(out, store, classId, opener, deps) {
  const key = choiceKey(store, classId);
  const here = key && key === shownKey;
  const back = () => {
    const button = $(BUTTON_ID) || opener;
    if (here && button && typeof button.focus === 'function') button.focus({ preventScroll: true });
  };
  if (!out || (!out.ok && out.reason === 'cancelled')) { back(); return false; }
  if (out.ok && out.doc && key) {
    chosen.set(key, { id: out.doc.id, name: out.doc.name || '' });
    /* A Doc picked, even the same one again, is exported afresh: it may have been edited (WO-3.9). */
    forgetExport(key);
    readPromptTabs(store, classId, out.doc, deps);
    if (here) {
      note('');
      paintPrint(store, classId);
      announce('Prompt chosen: ' + promptStepWords(out.doc).name + '.');
    }
    back();
    return true;
  }
  if (here) {
    const button = $(BUTTON_ID);
    const message = promptPickWords(out, button ? button.textContent : '');
    note(message);
    if (message) announce(message);
  }
  back();
  return false;
}
