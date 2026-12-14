/*
  A class made by hand, and filled by hand (WO-1.13), as data: the + that names a new, empty class; a
  student added one at a time; whether a class has been printed for, which is the line after which
  adding by hand stops; and deleting a class that is still empty. Pure functions over plain objects and
  strings, with no DOM, storage or clock, so every rule here is proved in bare Node
  (tools/tests/roster-hand.test.mjs). app/shell/class-fill.js draws it; store.update() is the one write.
  Shaped like roster-csv.js and roster-id-edit.js beside roster.js, for their reason.

  Why it exists (the work order, the owner's call): a teacher starting the year makes the class and then
  fills it, as Planbook has her do, rather than having a class exist only because a CSV named it. Filling
  by hand also covers a small class, or one with no spreadsheet to export.

  ── EVERY CHECK IS AN EARLIER WORK ORDER'S, CALLED, NEVER COPIED ──

    - A NEW CLASS'S NAME is compared with the year's by class-name.js's one rule (WO-1.11): `period 1`
      is `Period 1`, archived classes included. A second copy of that rule is the bug WO-1.9's verifier
      found, so this file only ever calls classesNamed().
    - A TYPED ID is checked by the core's checkStudentId() (qr-spec.md § 1) exactly as typed, never
      trimmed or upper-cased to make it pass (WO-1.8's Trap), worded by roster-csv.js's whyNotAnId(), and
      checked against every id in the year (every student's, and every id on any roster, archived classes
      included) by findCollisions(), as roster-id-edit.js does for an id changed by hand (WO-1.10).
    - A BLANK ID is a random code from randomStudentCode(), drawn on save and not before (WO-1.9's
      "generated as a confirmed act"), with `idFrom: "random"`; a typed one is `idFrom: "manual"`.
    - A FOLDER is read by roster-csv.js's folderFrom(), so a link is reduced to its folder id the same way.
    - ON PAPER is roster-id-edit.js's idsOnPaper(): the one reading of "this student has been printed".

  ── ADDING BY HAND NEVER MATCHES BY NAME ──

  Two students with the same name are two students (the work order's Trap). A student added here is
  always a new student with a new id; nothing looks for a student of the same name, in this class or the
  year. An id typed that is already in the year is REFUSED, not taken as "the same student joining": a
  student joins a class through an import, whose proposal shows it (WO-1.11).

  ── THE LINE IS THE CLASS'S FIRST PRINT ──

  Until then a class may be filled by import, by hand, or both. Once it has been printed for, a student
  added late has to fit around sheets already out, and that is Phase 6's work ("Add a student to a class
  already printed for"). A class has been printed for when a print job names it (`prints[].classId`,
  data-model.md § The block) or when any student on its roster is on paper (idsOnPaper(): a print copy or
  a filing holds their id). The second half is the work order's words ("any student of the class is in
  the portfolios block's prints"); the first covers a class whose printed students have since left it.

  ── NEVER A DEFAULT ROSTER (rubricPrint §16) ──

  The + makes a class with `roster: []` and no one in it. Nothing here invents a student.
*/

import { checkStudentId } from '../core/logic/ids.js';
import { findCollisions, randomStudentCode, newId } from './ids.js';
import { classesNamed } from './class-name.js';
import { displayName, whyNotAnId, ID_RULE_WORDS, folderFrom } from './roster-csv.js';
import { idsOnPaper } from './roster-id-edit.js';

function quoted(value) { return '“' + value + '”'; }
function studentsOf(doc) { return doc && Array.isArray(doc.students) ? doc.students : []; }
function classesOf(doc) { return doc && Array.isArray(doc.classes) ? doc.classes : []; }
function yearOf(doc) { return doc && doc.year ? String(doc.year) : 'this school year'; }

const SAVED = ' Nothing has been saved.';

/* ── a new class: the + ─────────────────────────────────────────────────── */

/*
  The name typed in the + dialog, checked against the year. Writes nothing. Returns { ok: true, name }
  (the name with the spaces at its ends taken off, as an imported class name is) or { ok: false, code,
  message } with `code`:

    no_year             no year is open
    class_name_missing  the name is empty, or only spaces
    class_name_taken    the year already has a class of that name, by class-name.js's rule (in any
                        letter case, archived classes included); the message names it
*/
export function planNewClass(doc, typed) {
  if (!doc) {
    return { ok: false, code: 'no_year', message: 'No school year is open, so there is nowhere to make a class. '
      + 'Open one from the year in the header first.' + SAVED };
  }
  const name = String(typed == null ? '' : typed).trim();
  if (!name) {
    return { ok: false, code: 'class_name_missing', message: 'Name the class. Its name is printed on each of its '
      + 'cover sheets.' };
  }
  const named = classesNamed(classesOf(doc), name);
  if (named.length) {
    const which = named.map((c) => quoted(String(c.name)) + (c.archived ? ' (archived)' : '')).join(' and ');
    return { ok: false, code: 'class_name_taken', message: yearOf(doc) + ' already has a class called ' + which
      + '. A class name is the same class whatever its capital letters, so ' + quoted(name) + ' would be '
      + (named.length === 1 ? 'that class' : 'one of those') + ' again. Choose a different name.' + SAVED };
  }
  return { ok: true, name };
}

/*
  The + saved: the name checked again against the year as it is NOW, and, only if it passes, one empty
  class added in ONE store.update(): `{ id: c_…, name, archived: false, roster: [] }`, field by field.
  On a refusal nothing is called on the store. Returns { ok: true, classId, name } or the plan's refusal.
  `deps.recordId` lets a test fix the class id; the app passes nothing.
*/
export function createClass(store, typed, deps = {}) {
  const doc = store.getDoc();
  const plan = planNewClass(doc, typed);
  if (!plan.ok) return plan;
  const recordId = deps.recordId || newId;
  const id = recordId('c', new Set(classesOf(doc).map((c) => c && c.id)));
  store.update((d) => {
    if (!Array.isArray(d.classes)) d.classes = [];
    d.classes.push({ id, name: plan.name, archived: false, roster: [] });
  });
  return { ok: true, classId: id, name: plan.name };
}

/* ── a class: printed for, and what may be done to it ───────────────────── */

/* True when the class has been printed for: a print job names it, or a student on its roster is on
   paper (see the header). */
export function classPrinted(doc, classId) {
  const cls = classesOf(doc).find((c) => c && c.id === classId);
  if (!cls) return false;
  const block = doc && doc.portfolios && typeof doc.portfolios === 'object' ? doc.portfolios : null;
  const jobs = block && Array.isArray(block.prints) ? block.prints : [];
  if (jobs.some((job) => job && job.classId === classId)) return true;
  const onPaper = idsOnPaper(doc);
  return (Array.isArray(cls.roster) ? cls.roster : []).some((id) => onPaper.has(id));
}

/* The sentence a class already printed for shows where "Add a student…" would be. */
export function printedWords(name) {
  return 'Cover sheets have been printed for ' + name + ', so students can no longer be added to it one at a '
    + 'time here: a student who joins after the first print has to fit around sheets already handed out, and '
    + 'adding one is coming in a later version of Portfolios. A class list imported into it still updates it.';
}

/*
  What the screens need to know about one class: { found: false } when the year has no such class, else
  { found: true, cls, name, count, printed, canAdd, canDelete }. `count` is how many ids its roster holds;
  `canAdd` is false once it has been printed for (and for an archived class); `canDelete` is true only for
  a class with no students and no prints.
*/
export function describeClass(doc, classId) {
  const cls = classesOf(doc).find((c) => c && c.id === classId) || null;
  if (!cls) return { found: false };
  const count = Array.isArray(cls.roster) ? cls.roster.length : 0;
  const printed = classPrinted(doc, classId);
  return {
    found: true, cls, name: String(cls.name), count, printed,
    canAdd: !cls.archived && !printed,
    canDelete: count === 0 && !printed,
  };
}

/* ── a student added by hand ────────────────────────────────────────────── */

/*
  The add-student dialog's four fields, checked against the class and the year. Draws nothing and writes
  nothing. `input` is { first, last, id, folder }, each as typed. Returns { ok, problems, row }:

    problems  [{ field, code, message }], `field` the dialog field to mark ('first', 'last', 'id',
              'folder', or '' for the class itself), in the dialog's order. `code` is one of:
                no_year, no_class, class_archived, class_printed      the class cannot take a student
                first_missing, last_missing                            a name is required, both halves
                id_not_encodable                                       a typed id breaks qr-spec.md § 1
                roster_id_collision                                    a typed id is already in the year
                folder_not_a_folder                                    the folder is not a Drive folder
    row       { first, last, id, idFrom, folderId }: the names with the spaces at their ends taken off; `id`
              exactly as typed, or '' with `idFrom: "random"` when the field was left blank (or holds only
              spaces, which is no id at all, as an empty CSV cell is); `folderId` '' for none

  A folder that is not a Drive folder link or folder id is a refusal here, where in a CSV it is a note
  and the row imports without it: in a file one bad cell should not hold up a class, but in this dialog
  the teacher is at the field, and saving the student without the folder she just typed would be a
  quieter version of the same mistake. Clearing the field saves the student with no folder yet.
*/
export function planAddStudent(doc, classId, input) {
  const v = input || {};
  const text = (x) => (x == null ? '' : String(x));
  const first = text(v.first).trim();
  const last = text(v.last).trim();
  const typedId = text(v.id);
  const blankId = typedId.trim() === '';
  const folderValue = text(v.folder).trim();
  const folder = folderFrom(folderValue);
  const row = {
    first, last, id: blankId ? '' : typedId, idFrom: blankId ? 'random' : 'manual',
    folderId: folder.kind === 'id' ? folder.folderId : '',
  };
  const problems = [];
  const refuse = (field, code, message) => problems.push({ field, code, message });

  if (!doc) {
    refuse('', 'no_year', 'No school year is open, so there is no class to add a student to.' + SAVED);
    return { ok: false, problems, row };
  }
  const year = yearOf(doc);
  const about = describeClass(doc, classId);
  if (!about.found) {
    refuse('', 'no_class', 'That class is no longer in ' + year + ', so there is nowhere to add the student. Close '
      + 'this and choose a class.' + SAVED);
    return { ok: false, problems, row };
  }
  if (about.cls.archived) {
    refuse('', 'class_archived', quoted(about.name) + ' is archived, so a student cannot be added to it.' + SAVED);
    return { ok: false, problems, row };
  }
  if (about.printed) {
    refuse('', 'class_printed', printedWords(quoted(about.name)) + SAVED);
    return { ok: false, problems, row };
  }

  if (!first) refuse('first', 'first_missing', 'Type the student’s first name. It is printed on their cover sheet.');
  if (!last) refuse('last', 'last_missing', 'Type the student’s last name. It is printed on their cover sheet.');

  if (!blankId) {
    const check = checkStudentId(typedId);
    if (!check.ok) {
      refuse('id', 'id_not_encodable', 'The id ' + quoted(typedId) + ' ' + whyNotAnId(check) + '. ' + ID_RULE_WORDS
        + '. Type it again, or leave the field empty for a random code; Portfolios never changes an id to make it fit.');
    } else {
      /* Every id in the year, and the typed one last: findCollisions() names it if it is among them. */
      const others = studentsOf(doc).map((s) => s && s.id);
      for (const c of classesOf(doc)) for (const id of Array.isArray(c && c.roster) ? c.roster : []) others.push(id);
      const at = others.length;
      if (findCollisions([...others, typedId]).some((x) => x.indexes.includes(at))) {
        const owner = studentsOf(doc).find((s) => s && s.id === typedId);
        const where = owner
          ? 'already belongs to ' + (displayName(owner) || 'another student') + ' in ' + year
          : 'is already on the ' + classesOf(doc).filter((c) => c && Array.isArray(c.roster) && c.roster.includes(typedId))
            .map((c) => quoted(String(c.name))).join(' and ') + ' roster in ' + year;
        refuse('id', 'roster_id_collision', 'The id ' + quoted(typedId) + ' ' + where + '. Two students cannot share '
          + 'an id, because the id is what files each student’s work. Type a different id, or leave the field empty '
          + 'for a random code.');
      }
    }
  }

  if (folder.kind === 'bad') {
    refuse('folder', 'folder_not_a_folder', quoted(folderValue) + ' is not a Drive folder link or folder id, so it '
      + 'cannot be stored as this student’s folder. Paste the link to the folder itself (it has /folders/ in it), or '
      + 'clear the field: the folder can be set later.');
  }
  return { ok: problems.length === 0, problems, row };
}

/*
  Save: the fields checked again against the year as it is NOW, and, only if nothing is refused, the
  random code drawn (when the id was left blank) and the student added to the year and to the END of the
  class's roster in ONE store.update(). The student record is written field by field: { id, idFrom,
  first, last } and folderId when there is one. On any refusal nothing is called on the store at all.

  Returns { ok: true, student, classId, name } or { ok: false, problems } (planAddStudent()'s). The code
  is drawn against every id in the year, student and roster alike, and redrawn on a clash. `deps.studentCode`
  lets a test count the draws; the app passes nothing.
*/
export function addStudent(store, classId, input, deps = {}) {
  const doc = store.getDoc();
  const plan = planAddStudent(doc, classId, input);
  if (!plan.ok) return { ok: false, problems: plan.problems };
  const studentCode = deps.studentCode || randomStudentCode;
  let id = plan.row.id;
  if (!id) {
    const taken = new Set(studentsOf(doc).map((s) => s && s.id));
    for (const c of classesOf(doc)) for (const r of Array.isArray(c && c.roster) ? c.roster : []) taken.add(r);
    id = studentCode(taken);
  }
  const student = { id, idFrom: plan.row.idFrom, first: plan.row.first, last: plan.row.last };
  if (plan.row.folderId) student.folderId = plan.row.folderId;
  store.update((d) => {
    if (!Array.isArray(d.students)) d.students = [];
    const cls = d.classes.find((c) => c && c.id === classId);
    if (!Array.isArray(cls.roster)) cls.roster = [];
    d.students.push(student);
    cls.roster.push(id);
  });
  return { ok: true, student: { ...student }, classId, name: displayName(student) };
}

/* ── deleting a class that is still empty ───────────────────────────────── */

/*
  Delete: only a class with no students and no prints (describeClass()'s `canDelete`), checked again
  against the year as it is NOW, in ONE store.update() that takes the class record out of `classes`.
  Nothing else in the year can hold it: it has no students, and no print names it. Returns { ok: true,
  classId, name } or { ok: false, code, message } with `code` no_year, no_class, class_has_students or
  class_printed; on a refusal nothing is called on the store. Renaming is not here (WO-1.13 Out of scope).
*/
export function deleteClass(store, classId) {
  const doc = store.getDoc();
  if (!doc) return { ok: false, code: 'no_year', message: 'No school year is open.' + SAVED };
  const about = describeClass(doc, classId);
  if (!about.found) {
    return { ok: false, code: 'no_class', message: 'That class is no longer in ' + yearOf(doc) + '.' + SAVED };
  }
  if (about.count) {
    return { ok: false, code: 'class_has_students', message: quoted(about.name) + ' has '
      + (about.count === 1 ? '1 student' : about.count + ' students') + ', so it cannot be deleted. Only a class '
      + 'with no students can be.' + SAVED };
  }
  if (about.printed) {
    return { ok: false, code: 'class_printed', message: 'Cover sheets have been printed for ' + quoted(about.name)
      + ', so it cannot be deleted: a printed sheet that comes back in a scan has to find its class.' + SAVED };
  }
  store.update((d) => { d.classes = d.classes.filter((c) => !(c && c.id === classId)); });
  return { ok: true, classId, name: about.name };
}
