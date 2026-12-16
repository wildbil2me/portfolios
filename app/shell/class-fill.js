/*
  A class made by hand, and filled by import or by hand (WO-1.13), on screen: the + dialog at the end of
  the class tabs, what every screen of a class with no students says and offers, the Roster screen's
  class actions, the add-student dialog and the delete confirmation. Every rule, every refusal and each
  write is roster-hand.js's; this file draws them and routes the teacher's choices back. Shaped like
  roster.js beside roster-csv.js: the store handed in on every call (shell.js makes the one instance), and
  rendering with textContent, never innerHTML, because a class name and a student's name are typed by a
  teacher.

  NO STUDENT DATA IN ANY ADDRESS (CLAUDE.md, WO-1.5). The class being added to or deleted is held here by
  its id, in the module, and the open class is the class tab's preference; nothing here sets a hash, a
  query, a path or a link. A folder typed in the add dialog is read as text by folderFrom() and only its
  folder id is kept; nothing navigates to it.

  ── WHAT A CLASS WITH NO STUDENTS SAYS (EMPTY-01; rubricPrint §16, never a default roster) ──

  Each screen's panel has three states, and exactly one is shown once the year is open:

    [data-no-roster]    no class is open and the year has no student in any class on the tabs: on
                        All classes, or with no class at all. WO-1.9's "no class list yet", with its
                        import (which reads the classes from the file)
    [data-class-empty]  a class is open and it has no students yet: what is missing, and both ways to fill
                        it, Import a class list… (fixed to this class) and Add a student…. Once it has
                        students, its Roster screen offers Add a student… beside its own Import a class
                        list…, still fixed to this class, which is WO-1.11's re-import of it. A file of
                        several classes comes in from All classes (#allImportBtn, Assignments)
    [data-with-roster]  anything else: the screen itself

  A year with only empty classes is still a year with no students, so All classes says "no class list yet"
  and each empty class says it has no students: the + makes a class and nobody in it.

  ── THE LINE IS THE FIRST PRINT ──

  Once the class has been printed for (roster-hand.js, classPrinted()), Add a student… is not drawn (not
  disabled in place: it is not a thing that will be possible later in this class, here, so BTN-03's "keep
  it in place" does not apply) and the screen says why, in the words roster-hand.js gives. An import still
  updates the class (WO-1.11's re-import has no such line).
*/

import { openModal, closeModal } from './modal.js';
import { announce } from './live-region.js';
import {
  planNewClass, createClass, describeClass, printedWords, planAddStudent, addStudent, deleteClass,
} from './roster-hand.js';
import { setRosterStatus } from './roster.js';
import { plural } from './roster-csv.js';

const NEW_MODAL_ID = 'classNewModal';
const NEW_FIELD_ID = 'classNewField';
const NEW_INPUT_ID = 'classNewName';
const NEW_ERROR_ID = 'classNewError';

const ADD_MODAL_ID = 'rosterAddModal';
const ADD_TITLE_ID = 'rosterAddTitle';
const ADD_LEAD_ID = 'rosterAddLead';
const ADD_ERROR_ID = 'rosterAddError';
/* The add dialog's four fields, in its order: [field key, input id, .field id, error line id]. */
const ADD_FIELDS = [
  ['first', 'rosterAddFirst', 'rosterAddFirstField', 'rosterAddFirstError'],
  ['last', 'rosterAddLast', 'rosterAddLastField', 'rosterAddLastError'],
  ['id', 'rosterAddId', 'rosterAddIdField', 'rosterAddIdError'],
  ['folder', 'rosterAddFolder', 'rosterAddFolderField', 'rosterAddFolderError'],
];

const DELETE_MODAL_ID = 'classDeleteModal';
const DELETE_LEAD_ID = 'classDeleteLead';
const DELETE_BTN_ID = 'classDeleteBtn';
const DELETE_CANCEL_ID = 'classDeleteCancelBtn';
const DELETE_ERROR_ID = 'classDeleteError';

/* The class the add dialog adds to, and the class the delete confirmation deletes, by id, from the
   moment each opens; '' when none is open. A year switch or restore forgets both (forgetClassFill()). */
let addingTo = '';
let deleting = '';

const $ = (id) => document.getElementById(id);

/* FORM-04 on one field: the .invalid border and wash, aria-invalid, and the ✕ line. */
function setInvalid(fieldId, inputId, errorId, message) {
  const field = $(fieldId);
  const input = $(inputId);
  const error = $(errorId);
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

/* An error line that belongs to no one field. */
function setLine(id, message) {
  const node = $(id);
  if (!node) return;
  node.textContent = message ? '✕ ' + message : '';
  node.classList.toggle('hidden', !message);
}

/* ── the + ─────────────────────────────────────────────────────────────────── */

export function openNewClass(store, opener) {
  const input = $(NEW_INPUT_ID);
  if (input) input.value = '';
  setInvalid(NEW_FIELD_ID, NEW_INPUT_ID, NEW_ERROR_ID, '');
  openModal(NEW_MODAL_ID, opener);
  /* To the field, not the ✕ that modal.js would focus first: the dialog is one field. */
  if (input) input.focus({ preventScroll: true });
}

/* As the name is typed: an error already shown clears the moment the name would be made (FORM-08). */
export function changeNewClassName(store, input) {
  const field = $(NEW_FIELD_ID);
  if (!field || !field.classList.contains('invalid')) return;
  if (planNewClass(store.getDoc(), input.value).ok) setInvalid(NEW_FIELD_ID, NEW_INPUT_ID, NEW_ERROR_ID, '');
}

/*
  "Make the class": the one write the dialog makes, through roster-hand.js's createClass(), which checks
  the name again against the year as it is now. Returns { classId } for shell.js to open the new class's
  Roster screen, or null when nothing was made: the field then says why, focused, and the live region
  says it (FORM-09).
*/
export function commitNewClass(store) {
  const input = $(NEW_INPUT_ID);
  const out = createClass(store, input ? input.value : '');
  if (!out.ok) {
    setInvalid(NEW_FIELD_ID, NEW_INPUT_ID, NEW_ERROR_ID, out.message);
    if (input) input.focus({ preventScroll: true });
    announce(out.message);
    return null;
  }
  closeModal(NEW_MODAL_ID);
  announce('Made the class ' + out.name + '. It has no students yet: import a class list into it, or add its '
    + 'students one at a time.');
  return { classId: out.classId };
}

/* ── the screens of a class ───────────────────────────────────────────────── */

/* What each screen's empty class says before "Import… or add…", by the panel's data-class-empty value. */
const EMPTY_LEAD = {
  print: (name) => 'No students in ' + name + ' yet, so there is nobody to print a cover sheet for.',
  file: (name) => 'No students in ' + name + ' yet, so a scanned page of this class has nobody to be matched to.',
  assignments: (name) => 'No students in ' + name + ' yet.',
  roster: (name) => 'No students in ' + name + ' yet.',
};

/*
  The three states of every screen, the Roster screen's class actions and its printed-for note, from the
  open year and the open class tab. `classId` is '' on All classes. `known` is false until the store has
  opened a year: until then nothing is known, the screens' own content shows, and no "no students" is
  painted over a teacher who has five classes (roster.js, paintNoRoster()'s rule).
*/
export function paintClassFill(store, classId, known) {
  const doc = store.getDoc();
  const classes = doc && Array.isArray(doc.classes) ? doc.classes.filter((c) => c && !c.archived) : [];
  const about = classId && doc ? describeClass(doc, classId) : { found: false };
  let state = 'with';
  if (known) {
    if (about.found && !about.cls.archived) state = about.count ? 'with' : 'empty';
    else state = classes.some((c) => Array.isArray(c.roster) && c.roster.length) ? 'with' : 'none';
  }
  document.querySelectorAll('[data-no-roster]').forEach((node) => node.classList.toggle('hidden', state !== 'none'));
  document.querySelectorAll('[data-class-empty]').forEach((node) => node.classList.toggle('hidden', state !== 'empty'));
  document.querySelectorAll('[data-with-roster]').forEach((node) => node.classList.toggle('hidden', state !== 'with'));

  const name = about.found ? about.name : '';
  if (state === 'empty') {
    document.querySelectorAll('[data-class-empty]').forEach((box) => {
      const lead = box.querySelector('[data-class-empty-text]');
      const words = EMPTY_LEAD[box.getAttribute('data-class-empty')] || EMPTY_LEAD.roster;
      if (lead) {
        lead.textContent = words(name) + (about.canAdd
          ? ' Import a class list into it, or add its students one at a time.'
          : ' ' + printedWords(name));
      }
      box.querySelectorAll('[data-roster-add]').forEach((b) => b.classList.toggle('hidden', !about.canAdd));
    });
  }

  /* The Roster screen's own actions (a class always has one open there: All classes has no Roster). */
  const has = state === 'with' && about.found;
  const show = (id, on) => { const b = $(id); if (b) b.classList.toggle('hidden', !on); };
  show('rosterImportBtn', has);
  /* Set up folders… (WO-2.3): a class with students, as its import. A class with none has no one to
     give a folder to. */
  show('rosterFoldersBtn', has);
  /* All classes' import, not fixed (Assignments, the screen All classes opens on): once a class has
     students it is the one way in for a file of several classes. A class's tab has its own, fixed to it.
     Hidden while the year has no students (state 'none'): the empty state's own import, also unfixed, is
     already on that screen, and two buttons for one thing is one too many (owner's call, 2026-12-14). */
  show('allImportBtn', !!known && !classId && !!doc && state !== 'none');
  show('rosterAddBtn', has && about.canAdd);
  show('rosterDeleteBtn', state === 'empty' && about.canDelete);
  const del = $('rosterDeleteBtn');
  /* The visible words first, then the class (WCAG 2.5.3). */
  if (del) del.setAttribute('aria-label', 'Delete class ' + (name || ''));
  const note = $('rosterPrintedNote');
  if (note) {
    const printed = has && about.printed;
    note.textContent = printed ? printedWords(name) : '';
    note.classList.toggle('hidden', !printed);
  }
}

/* ── a student added by hand ───────────────────────────────────────────────── */

function addValues() {
  const out = {};
  for (const [key, inputId] of ADD_FIELDS) {
    const input = $(inputId);
    out[key] = input ? input.value : '';
  }
  return out;
}

function clearAddErrors() {
  for (const [, inputId, fieldId, errorId] of ADD_FIELDS) setInvalid(fieldId, inputId, errorId, '');
  setLine(ADD_ERROR_ID, '');
}

/* "Add a student…", on the Roster screen or a screen's empty state, for the class open on the tabs. */
export function openAddStudent(store, opener, classId) {
  const about = describeClass(store.getDoc(), classId);
  if (!about.found || !about.canAdd) return false;
  addingTo = classId;
  const title = $(ADD_TITLE_ID);
  if (title) title.textContent = 'Add a student to ' + about.name;
  const lead = $(ADD_LEAD_ID);
  if (lead) {
    lead.textContent = about.name + ' has ' + plural(about.count, 'student', 'students') + '. The student is added '
      + 'at the end of its roster when you press Add student, and not before.';
  }
  for (const [, inputId] of ADD_FIELDS) { const input = $(inputId); if (input) input.value = ''; }
  clearAddErrors();
  openModal(ADD_MODAL_ID, opener);
  const first = $(ADD_FIELDS[0][1]);
  if (first) first.focus({ preventScroll: true });
  return true;
}

/* A field, as it is typed: an error already shown on it clears the moment that field would pass
   (FORM-08). The other fields' errors are left for the next Save. */
export function changeAddInput(store, input) {
  if (!addingTo || !input) return;
  const hit = ADD_FIELDS.find(([, inputId]) => inputId === input.id);
  if (!hit) return;
  const [key, inputId, fieldId, errorId] = hit;
  const field = $(fieldId);
  if (!field || !field.classList.contains('invalid')) return;
  const plan = planAddStudent(store.getDoc(), addingTo, addValues());
  if (!plan.problems.some((p) => p.field === key)) setInvalid(fieldId, inputId, errorId, '');
}

/*
  "Add student": the one write the dialog makes, through roster-hand.js's addStudent(), which checks
  every field again against the year as it is now, draws the code (when the id was left empty) and saves
  once. Returns { classId, studentId } for shell.js to show the student on the Roster screen, or null
  when nothing was saved: each field says why, the first of them is focused, and the live region says
  how many (FORM-09).
*/
export function commitAddStudent(store) {
  if (!addingTo) {
    const message = 'The school year this was opened in is no longer open, so there is no class to add to. '
      + 'Close this and choose the class again. Nothing has been saved.';
    setLine(ADD_ERROR_ID, message);
    announce(message);
    return null;
  }
  const out = addStudent(store, addingTo, addValues());
  clearAddErrors();
  if (!out.ok) {
    let focusId = '';
    for (const p of out.problems) {
      const hit = ADD_FIELDS.find(([key]) => key === p.field);
      if (hit) {
        setInvalid(hit[2], hit[1], hit[3], p.message);
        if (!focusId) focusId = hit[1];
      } else {
        setLine(ADD_ERROR_ID, p.message);
      }
    }
    const focus = focusId ? $(focusId) : null;
    if (focus) focus.focus({ preventScroll: true });
    announce(out.problems.length === 1 ? out.problems[0].message
      : plural(out.problems.length, 'thing', 'things') + ' to fix before the student can be added: '
        + out.problems.map((p) => p.message).join(' ') + ' Nothing has been saved.');
    return null;
  }
  const doc = store.getDoc();
  const cls = doc.classes.find((c) => c && c.id === addingTo);
  const message = 'Added ' + (out.name || 'the student') + ' to ' + (cls ? cls.name : 'the class') + ' with '
    + (out.student.idFrom === 'random' ? 'the new code ' : 'the id ') + '“' + out.student.id + '”'
    + (out.student.folderId ? ' and a folder' : '') + '.';
  setRosterStatus([out.classId], message);
  const classId = addingTo;
  addingTo = '';
  closeModal(ADD_MODAL_ID);
  announce(message);
  return { classId, studentId: out.student.id };
}

/* ── deleting a class that is still empty ─────────────────────────────────── */

/* "Delete class…" on an empty class's Roster screen: the confirmation, naming the class, with Cancel
   focused (the restore confirmation's posture, WO-1.7) and the red button saying what it does (VOICE-07). */
export function openDeleteClass(store, opener, classId) {
  const doc = store.getDoc();
  const about = describeClass(doc, classId);
  if (!about.found || !about.canDelete) return false;
  deleting = classId;
  const lead = $(DELETE_LEAD_ID);
  if (lead) {
    lead.textContent = about.name + ' has no students and has never been printed for. Deleting it takes it out of '
      + (doc && doc.year ? doc.year : 'this school year') + ' and off the class tabs. There is nothing in it to lose, '
      + 'and a class can be made again with the + at the end of the tabs.';
  }
  const button = $(DELETE_BTN_ID);
  if (button) button.textContent = 'Delete ' + about.name;
  setLine(DELETE_ERROR_ID, '');
  openModal(DELETE_MODAL_ID, opener);
  const cancel = $(DELETE_CANCEL_ID);
  if (cancel) cancel.focus({ preventScroll: true });
  return true;
}

/* The red button: roster-hand.js's deleteClass(), which checks again that the class is empty and never
   printed for. Returns { classId } or null (the dialog then says why). */
export function commitDeleteClass(store) {
  const out = deleting ? deleteClass(store, deleting)
    : { ok: false, message: 'The school year this was opened in is no longer open. Nothing has been deleted.' };
  if (!out.ok) {
    setLine(DELETE_ERROR_ID, out.message);
    announce(out.message);
    return null;
  }
  deleting = '';
  closeModal(DELETE_MODAL_ID);
  announce('Deleted the class ' + out.name + '.');
  return { classId: out.classId };
}

/* A year switch or a restore: the class being added to or deleted may not be in the year open now. */
export function forgetClassFill() {
  addingTo = '';
  deleting = '';
}
