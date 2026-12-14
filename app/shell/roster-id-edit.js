/*
  An id typed by hand, and the lock that ends it (WO-1.10), as data: whether a student's id can still
  be changed and why not, what a typed id is refused for, and the one write that changes it. Pure
  functions over plain objects and strings, with no DOM, storage or clock, so every rule here is proved
  in bare Node (tools/tests/roster-id-edit.test.mjs). app/shell/roster.js draws the dialog; store.update()
  is the one write. Shaped like roster-csv.js beside roster.js, for its reason.

  ── THE OWNER'S RULE (2026-12-13) ──

  Planbook or the CSV first, then a random code, and the teacher may override any of them by hand,
  UNTIL THE FIRST PRINT. After that the id is in the QR on a sheet in a stack on a desk, and a changed
  id would turn that sheet into `unknown_student` when it is scanned (rubricPrint §21). So:

    - ON PAPER IS LOCKED. A student is on paper when the core's block holds any print copy with their
      id (data-model.md § The block, `prints[].copies[].studentId`), or any filing with it: a filing is
      a scanned sheet that carried the id, so it is on paper whether or not its print record survived
      (a restore from an older backup, a document moved across from Planbook). Prints and filings are
      append-only history, so once a student is on paper they stay on paper.
    - CHECKED BY THE SAME RULES AS THE IMPORT. checkStudentId() (the core's qr-spec.md § 1 check) and
      findCollisions() (WO-1.8's clash check) are called here, never copied; the refusal wording for a
      bad id is roster-csv.js's whyNotAnId(). An id is checked exactly as typed: never trimmed or
      upper-cased to make it pass (WO-1.8's Trap), so ` K7M3QX` is refused for its space.
    - AGAINST EVERY ID IN THE YEAR: every student's, and every id on any class roster, archived classes
      included, whether or not it has a student record. Compared exactly and case-sensitively, as the
      core compares ids (qr-spec.md § 1).
    - SAVED WITH `idFrom: "manual"` in ONE store.update(): the student's id, and the id in place on every
      class roster that holds it, in the same position. Nothing else in the document can hold an
      unprinted student's id: prints and filings are what lock it.
    - A PLANBOOK ID WARNS. Overriding a Planbook `s_…` id (idFrom "planbook") means the student no longer
      reconciles with Planbook if the class later moves to the module (core-contract.md decision 3;
      data-model.md). describeIdEdit() returns the warning, and the dialog shows it from the moment it
      opens, before anything can be saved.

  Every refusal writes nothing: editStudentId() plans against the year as it is at the moment of the
  save and calls store.update() only when the plan is clean.
*/

import { checkStudentId } from '../core/logic/ids.js';
import { findCollisions } from './ids.js';
import { displayName, whyNotAnId, ID_RULE_WORDS } from './roster-csv.js';
import { displayDate } from './backup-file.js';

function quoted(value) { return '“' + value + '”'; }

function studentsOf(doc) { return doc && Array.isArray(doc.students) ? doc.students : []; }
function classesOf(doc) { return doc && Array.isArray(doc.classes) ? doc.classes : []; }

function blockOf(doc) {
  return doc && doc.portfolios && typeof doc.portfolios === 'object' ? doc.portfolios : null;
}

/*
  Every student id that is on paper in this year: in a print copy or a filing. A Set, so the Roster
  screen asks once per paint rather than once per row.
*/
export function idsOnPaper(doc) {
  const out = new Set();
  const block = blockOf(doc);
  if (!block) return out;
  for (const job of Array.isArray(block.prints) ? block.prints : []) {
    for (const copy of job && Array.isArray(job.copies) ? job.copies : []) {
      if (copy && typeof copy.studentId === 'string') out.add(copy.studentId);
    }
  }
  for (const f of Array.isArray(block.filings) ? block.filings : []) {
    if (f && typeof f.studentId === 'string') out.add(f.studentId);
  }
  return out;
}

/* When a student was first put on paper: the earliest print job holding them, as its `at`, or '' when
   only a filing holds them (or the job has no date). */
function firstPrintAt(doc, studentId) {
  const block = blockOf(doc);
  let first = '';
  for (const job of block && Array.isArray(block.prints) ? block.prints : []) {
    const holds = job && Array.isArray(job.copies) && job.copies.some((c) => c && c.studentId === studentId);
    if (!holds || typeof job.at !== 'string') continue;
    if (!first || Date.parse(job.at) < Date.parse(first)) first = job.at;
  }
  return first;
}

/* The sentence the locked field says, naming the student, the id and, when it is known, the date. */
function onPaperWords(doc, student) {
  const name = displayName(student) || 'This student';
  const at = firstPrintAt(doc, student.id);
  return 'Already on paper: ' + name + '’s id ' + quoted(student.id) + ' was printed in the code on a '
    + 'cover sheet' + (at ? ' on ' + displayDate(at) : '') + '. A changed id would make that sheet '
    + 'unreadable when it is scanned, so this id can no longer be changed.';
}

/* The warning for a Planbook id (core-contract.md decision 3). */
export const PLANBOOK_WARNING = 'This id came from Planbook. If you change it, this student will no '
  + 'longer be matched with their Planbook record if the class is moved to Planbook later: Planbook will '
  + 'see them as a different student. Change it only if you have to.';

/*
  What the dialog needs before anything is typed: { found: false } when there is no student with that
  id, else { found: true, student, name, classNames, locked, lockedWhy, planbook, warning }. `locked`
  is the on-paper lock; `warning` is PLANBOOK_WARNING for an editable Planbook id, else ''.
*/
export function describeIdEdit(doc, studentId) {
  const student = studentsOf(doc).find((s) => s && s.id === studentId) || null;
  if (!student) return { found: false };
  const locked = idsOnPaper(doc).has(studentId);
  const planbook = student.idFrom === 'planbook';
  return {
    found: true,
    student,
    name: displayName(student),
    classNames: classesOf(doc)
      .filter((c) => c && Array.isArray(c.roster) && c.roster.includes(studentId))
      .map((c) => String(c.name)),
    locked,
    lockedWhy: locked ? onPaperWords(doc, student) : '',
    planbook,
    warning: planbook && !locked ? PLANBOOK_WARNING : '',
  };
}

/*
  The typed id, checked against the year. Draws nothing and writes nothing. Returns { ok: true,
  student } or { ok: false, code, message } with `code` one of:

    no_student           no student has the id being edited (a year switch or restore under the dialog)
    on_paper             the student is on paper, so the id is locked
    unchanged            the typed id is the student's id already
    id_not_encodable     the typed id breaks qr-spec.md § 1 (empty, a bad character, too long)
    roster_id_collision  the typed id is another student's, or on a class roster, in this year

  Each message names the id (and, for a clash, who has it) and ends "Nothing has been saved."
*/
export function planIdEdit(doc, studentId, typed) {
  const year = doc && doc.year ? doc.year : 'this school year';
  const saved = ' Nothing has been saved.';
  const about = describeIdEdit(doc, studentId);
  if (!about.found) {
    return { ok: false, code: 'no_student', message: 'There is no student with the id ' + quoted(studentId)
      + ' in ' + year + ' any more, so there is no id to change. Close this and check the roster.' + saved };
  }
  if (about.locked) return { ok: false, code: 'on_paper', message: about.lockedWhy + saved };

  const value = typed == null ? '' : String(typed);
  const check = checkStudentId(value);
  if (!check.ok) {
    const what = value === '' ? 'The new id' : 'The id ' + quoted(value);
    return { ok: false, code: 'id_not_encodable', message: what + ' ' + whyNotAnId(check) + '. '
      + ID_RULE_WORDS + '. Type it again; Portfolios never changes an id to make it fit.' + saved };
  }
  if (value === studentId) {
    return { ok: false, code: 'unchanged', message: quoted(value) + ' is already ' + (about.name || 'this student')
      + '’s id, so there is nothing to change. Type a different id, or press Cancel.' + saved };
  }

  /* Every other id in the year, and the typed one last: findCollisions() names it if it is among them. */
  const others = [];
  for (const s of studentsOf(doc)) if (s && s.id !== studentId) others.push(s.id);
  for (const c of classesOf(doc)) {
    for (const id of Array.isArray(c && c.roster) ? c.roster : []) if (id !== studentId) others.push(id);
  }
  const at = others.length;
  const clash = findCollisions([...others, value]).find((x) => x.indexes.includes(at));
  if (clash) {
    const owner = studentsOf(doc).find((s) => s && s.id === value);
    const where = owner
      ? 'already belongs to ' + (displayName(owner) || 'another student') + ' in ' + year
      : 'is already on the ' + classesOf(doc).filter((c) => c && Array.isArray(c.roster) && c.roster.includes(value))
        .map((c) => quoted(c.name)).join(' and ') + ' roster in ' + year;
    return { ok: false, code: 'roster_id_collision', message: 'The id ' + quoted(value) + ' ' + where
      + '. Two students cannot share an id, because the id is what files each student’s work. Type a '
      + 'different id.' + saved };
  }
  return { ok: true, student: about.student };
}

/*
  The save: the plan made again against the year as it is NOW, and, only if it is clean, the student's
  id and every roster entry for it changed in ONE store.update(), with `idFrom: "manual"`. On any
  refusal nothing is called on the store at all. Returns { ok: true, from, to, name } or the plan's
  { ok: false, code, message } (code 'no_year' when no year is open).
*/
export function editStudentId(store, studentId, typed) {
  const doc = store.getDoc();
  if (!doc) {
    return { ok: false, code: 'no_year', message: 'No school year is open, so there is no id to change. '
      + 'Nothing has been saved.' };
  }
  const plan = planIdEdit(doc, studentId, typed);
  if (!plan.ok) return plan;
  const to = String(typed);
  store.update((d) => {
    const student = d.students.find((s) => s && s.id === studentId);
    student.id = to;
    student.idFrom = 'manual';
    for (const c of Array.isArray(d.classes) ? d.classes : []) {
      if (!c || !Array.isArray(c.roster)) continue;
      c.roster = c.roster.map((id) => (id === studentId ? to : id));
    }
  });
  return { ok: true, from: studentId, to, name: displayName(plan.student) };
}
