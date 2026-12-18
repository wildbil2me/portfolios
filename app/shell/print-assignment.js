/*
  The Print screen's third step (WO-3.8): the assignment. Shown once a Doc is chosen (print.js), under
  the Doc's tab (print-tabs.js). The assignment id is half of every code, so this step decides it before
  anything is made: the PDF that WO-3.12 builds carries it, and the print record names it.

  ── WHAT IT SHOWS ──

    the Doc has an assignment in this year   it is reused, id and all, and the line says which classes it
                                             was printed for. Its title is in the field; changing it shows
                                             Rename, which renames it everywhere (one write, below)
    it has none                              a new one is proposed, its title the Doc's name, editable in
                                             the field. Nothing is written: it is kept when printing is
                                             confirmed (WO-3.12), in the save that records the print

  ── WHERE A PROPOSAL IS KEPT: IN THIS PAGE, FOR THE SESSION ──

  A proposal is held in this module's memory, one per prompt Doc in the open year (`key` is print.js's
  year key and the Doc's id), NOT one per class: Block B and Block C choosing the same new Doc in one
  session see one proposal, one id and one title, so the second class's print reuses the first's id even
  before either is confirmed. Its id is minted when it is first shown (assignments.js createAssignment(),
  checked against every assignment in the year and every other proposal), because the PDF made before
  printing is confirmed has to carry it. It is never written to the year document, IndexedDB,
  localStorage or any address from here: WO-3.12's confirm writes it (assignments.js addAssignment()). A
  Doc chosen and abandoned leaves nothing; a reload forgets the proposal, and choosing the Doc again
  proposes a fresh one.

  Once the year has an assignment for the Doc (WO-3.12 wrote it, or a restore brought one), that one is
  shown and the proposal is not used again.

  ── RENAMING AN ASSIGNMENT THAT EXISTS: A WRITE, ON RENAME ──

  Typing in the field writes nothing. The title of an assignment the year already has is saved when
  Rename is tapped (or Enter is pressed in the field), as one save, through assignments.js
  renameAssignment(). Not held for the print: a rename is about the assignment, not this class's print,
  and a rename that waited for a print the teacher never made would be lost without a word. Not saved on
  every keystroke either: one save per rename, never one per letter. Rename is `data-print-assignment-
  rename`, on edit-strip.js's WRITE_CONTROLS, so a read-only window cannot make it. What is typed and not
  renamed yet is kept for the session per assignment, so a repaint does not throw it away.

  The title of a NEW assignment is not a write at all, so its field works in a read-only window as the
  Doc and tab choices do (that window can print nothing anyway).

  ── THE FIELD ──

  FORM-01's stack (label, control, hint or error), FORM-06's required mark, FORM-04's error with ✕. An
  empty title is said on blur and on Rename (FORM-08), and an error shown clears as soon as the field
  holds a title again. Every word is drawn as text, never markup.
*/

import { announce } from './live-region.js';
import {
  assignmentsOf, findByDocId, titleFromDocName, checkTitle, createAssignment, renameAssignment,
} from './assignments.js';

const STEP_ID = 'printAssignStep';
const STATUS_ID = 'printAssignStatus';
const FIELD_ID = 'printAssignField';
const INPUT_ID = 'printAssignTitle';
const HINT_ID = 'printAssignHint';
const ERROR_ID = 'printAssignError';
const RENAME_ID = 'printAssignRenameBtn';

const $ = (id) => document.getElementById(id);

/* New assignments proposed and not written, { id, title, docId, created }, by proposalKey(). */
const proposals = new Map();
/* A title typed for an assignment the year has, not renamed yet, by year key and assignment id. */
const typedTitles = new Map();

const proposalKey = (yearKey, docId) => yearKey + '\n' + docId;
const typedKey = (yearKey, id) => yearKey + '\n' + id;

/* Every id taken in this year: its assignments and the proposals not yet written. */
function takenIds(yearKey, doc) {
  const taken = new Set(assignmentsOf(doc).map((a) => a.id));
  for (const [k, p] of proposals) if (k.startsWith(yearKey + '\n')) taken.add(p.id);
  return taken;
}

/*
  The step's state for a chosen prompt Doc, { id, name }, in the open year. `yearKey` is print.js's
  (the year document's docId); `doc` is the open year document. Answers null with no Doc, else
    { kind: 'existing', assignment, typed }   the year's assignment for this Doc, and the title typed
                                              for it and not renamed yet (null when none)
    { kind: 'new', proposal }                 the proposal, minted here the first time (memory only)
  `deps` is for the tests: { recordId, now } handed to createAssignment().
*/
export function assignmentStep(yearKey, doc, prompt, deps = {}) {
  if (!yearKey || !prompt || !prompt.id) return null;
  const existing = findByDocId(doc, prompt.id);
  if (existing) {
    const k = typedKey(yearKey, existing.id);
    return { kind: 'existing', assignment: existing, typed: typedTitles.has(k) ? typedTitles.get(k) : null };
  }
  const key = proposalKey(yearKey, prompt.id);
  let proposal = proposals.get(key);
  if (!proposal) {
    proposal = createAssignment({ title: titleFromDocName(prompt.name), docId: prompt.id },
      { taken: takenIds(yearKey, doc), now: deps.now, recordId: deps.recordId });
    proposals.set(key, proposal);
  }
  return { kind: 'new', proposal };
}

/*
  What the print uses (WO-3.12): { ok: true, assignment: { id, title }, isNew, record } where `record` is
  the proposal for addAssignment() when isNew, and `unsavedRename` is true when a title was typed for an
  existing assignment and not renamed (the saved title is the one used); or { ok: false, reason } with
  'no_prompt' or 'empty_title'. Writes nothing.
*/
export function assignmentForPrint(yearKey, doc, prompt, deps) {
  const step = assignmentStep(yearKey, doc, prompt, deps);
  if (!step) return { ok: false, reason: 'no_prompt' };
  if (step.kind === 'existing') {
    const a = step.assignment;
    const unsavedRename = step.typed !== null && (checkTitle(step.typed).title || '') !== a.title;
    return { ok: true, assignment: { id: a.id, title: a.title }, isNew: false, record: null, unsavedRename };
  }
  const t = checkTitle(step.proposal.title);
  if (!t.ok) return { ok: false, reason: 'empty_title' };
  return {
    ok: true, assignment: { id: step.proposal.id, title: t.title }, isNew: true,
    record: { ...step.proposal, title: t.title }, unsavedRename: false,
  };
}

/* The names of the classes a print job for this assignment names, in the year's class order. */
function classesPrintedFor(doc, assignmentId) {
  const block = doc && doc.portfolios && typeof doc.portfolios === 'object' ? doc.portfolios : null;
  const jobs = block && Array.isArray(block.prints) ? block.prints : [];
  const ids = new Set(jobs.filter((j) => j && j.assignmentId === assignmentId).map((j) => j.classId));
  const classes = doc && Array.isArray(doc.classes) ? doc.classes : [];
  return classes.filter((c) => c && ids.has(c.id)).map((c) => c.name || 'a class with no name');
}

function listWords(names) {
  if (names.length <= 1) return names.join('');
  return names.slice(0, -1).join(', ') + ' and ' + names[names.length - 1];
}

/* What the step says, for a state from assignmentStep(). Pure, so the tests can read it. */
export function assignmentStepWords(step, doc) {
  if (!step) return null;
  if (step.kind === 'existing') {
    const names = classesPrintedFor(doc, step.assignment.id);
    return {
      status: (names.length
        ? 'This Doc was printed before, for ' + listWords(names) + ', so this class gets the same assignment: '
        : 'This Doc already has an assignment this year, so this class gets the same one: ')
        + 'its sheets are counted and filed together with the others.',
      hint: 'Renaming it changes its name everywhere in Portfolios, for every class it was printed for. Scans '
        + 'already filed in Drive keep the names they were filed with.',
    };
  }
  return {
    status: 'A new assignment for this Doc. It is saved when you confirm this class’s sheets were printed; '
      + 'until then nothing is kept.',
    hint: 'Taken from the Doc’s name. Change it here if you like: it names the assignment on the Assignments '
      + 'screen and every scan filed under it.',
  };
}

/* The error an empty title shows. Pure. */
export function titleErrorWords(step) {
  if (step && step.kind === 'existing') return 'An assignment needs a title. Type one, then Rename.';
  return 'An assignment needs a title. Type one before printing.';
}

/* What the field holds for a state: the typed title, or the saved or proposed one. */
function fieldValue(step) {
  if (step.kind === 'existing') return step.typed !== null ? step.typed : step.assignment.title;
  return step.proposal.title;
}

/* True when Rename has something to do: an existing assignment whose typed title differs from its own. */
function renameWanted(step) {
  return !!step && step.kind === 'existing' && step.typed !== null && step.typed.trim() !== step.assignment.title;
}

/* FORM-04 on the field: the .invalid border and wash, aria-invalid, and the ✕ line. */
function setInvalid(message) {
  const field = $(FIELD_ID);
  const input = $(INPUT_ID);
  const error = $(ERROR_ID);
  if (field) field.classList.toggle('invalid', !!message);
  if (input) {
    if (message) input.setAttribute('aria-invalid', 'true');
    else input.removeAttribute('aria-invalid');
  }
  if (error) {
    error.textContent = message ? '✕ ' + message : '';
    error.classList.toggle('hidden', !message);
  }
}

/* The key the field was last painted for, so a different Doc, class or year starts with no error shown. */
let paintedFor = '';

/* The step. Hidden with no Doc chosen. `choice` is print.js's per-class key (year and class). */
export function paintAssignment(yearKey, choice, doc, prompt, deps) {
  const step = assignmentStep(yearKey, doc, prompt, deps);
  const box = $(STEP_ID);
  if (box) box.classList.toggle('hidden', !step);
  const forKey = step ? choice + '\n' + prompt.id : '';
  if (forKey !== paintedFor) setInvalid('');
  paintedFor = forKey;
  if (!step) return null;

  const words = assignmentStepWords(step, doc);
  const status = $(STATUS_ID);
  if (status) status.textContent = words.status;
  const hint = $(HINT_ID);
  if (hint) hint.textContent = words.hint;
  const input = $(INPUT_ID);
  if (input) {
    const want = fieldValue(step);
    if (input.value !== want) input.value = want;
  }
  const rename = $(RENAME_ID);
  if (rename) rename.classList.toggle('hidden', !renameWanted(step));
  /* An error shown clears the moment the field holds a title (FORM-08). */
  const field = $(FIELD_ID);
  if (field && field.classList.contains('invalid') && checkTitle(fieldValue(step)).ok) setInvalid('');
  return step;
}

/* Typing in the field: kept in memory, never written. A proposal's title is the proposal's; an existing
   assignment's is held until Rename. */
export function typeAssignmentTitle(yearKey, doc, prompt, value) {
  const step = assignmentStep(yearKey, doc, prompt);
  if (!step) return null;
  const text = String(value == null ? '' : value);
  if (step.kind === 'new') step.proposal.title = text;
  else if (text.trim() === step.assignment.title) typedTitles.delete(typedKey(yearKey, step.assignment.id));
  else typedTitles.set(typedKey(yearKey, step.assignment.id), text);
  return step;
}

/* Leaving the field (FORM-08): an empty title is said. Writes nothing. */
export function leaveAssignmentTitle(yearKey, doc, prompt) {
  const step = assignmentStep(yearKey, doc, prompt);
  if (!step) return false;
  if (checkTitle(fieldValue(step)).ok) return true;
  setInvalid(titleErrorWords(step));
  return false;
}

/*
  Rename: the one write this step makes, for an assignment the year already has. Answers
  assignments.js planRename()'s answer. An empty title is said on the field, focused, and aloud
  (FORM-09); nothing to change does nothing. After a rename, focus goes to the step's line (the button
  it was on is hidden now, A11Y-07) and the new title is said.
*/
export function renameFromStep(store, yearKey, prompt) {
  const doc = store.getDoc();
  const step = assignmentStep(yearKey, doc, prompt);
  if (!step || step.kind !== 'existing') return { ok: false, reason: 'not_found' };
  const out = renameAssignment(store, step.assignment.id, fieldValue(step));
  if (!out.ok) {
    if (out.reason === 'empty') {
      const message = titleErrorWords(step);
      setInvalid(message);
      const input = $(INPUT_ID);
      if (input && typeof input.focus === 'function') input.focus({ preventScroll: true });
      announce(message);
    }
    if (out.reason === 'unchanged') typedTitles.delete(typedKey(yearKey, step.assignment.id));
    return out;
  }
  typedTitles.delete(typedKey(yearKey, step.assignment.id));
  setInvalid('');
  return out;
}

/* After a rename: focus to the line, and the new title said. */
export function afterRename(out) {
  if (!out || !out.ok) return;
  const status = $(STATUS_ID);
  if (status && typeof status.focus === 'function') status.focus({ preventScroll: true });
  announce('Renamed the assignment to “' + out.title + '”.');
}
