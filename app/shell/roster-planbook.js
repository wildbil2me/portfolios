/*
  A class list from a Planbook year backup (WO-1.12), the second way in to the Roster screen: what the
  file is, which of its classes are offered, every reason a chosen class cannot be imported, and, once the
  teacher confirms, the one write. Pure functions over plain objects and strings, with no DOM, storage,
  clock or random number, so every rule here is proved in bare Node (tools/tests/roster-planbook.test.mjs).
  app/shell/roster.js is the screen that shows it; store.update() is the one write.

  Shaped like roster-csv.js beside roster.js, and for its reason. Lifted from rubricPrint's app/year.js
  planbookStudents(), planbookPlan() and seedFromPlanbook(), and its app/app.js looksLikePlanbook() and
  planbookClasses() (rubricPrint §18, §26, §27), with their rules and their reasons.

  ── WHAT IS READ, AND NOTHING ELSE (rubricPrint §18; DESIGN.md § The standalone's roster) ──

  A Planbook backup carries IEP/504 plans, medical notes, guardians, phone numbers, grades and
  attendance. None of it may enter this app's store. readPlanbookBackup() below is THE ONLY FUNCTION THAT
  TOUCHES A PLANBOOK RECORD, and it copies field by field: a class's id, name, `archived` and `roster`
  (the list of student ids it points at), and a student's id, first and last name. Nothing is spread,
  cloned or kept whole, so the rest of this file, the screen and the store never hold anything else: a
  field this function does not name cannot reach them. The parsed file itself is dropped as soon as it
  returns. tools/tests/roster-planbook.test.mjs searches the SAVED year for every sensitive field.

  ── RECOGNITION, AND THE ORDER IT RUNS IN (rubricPrint §26's lesson, a third time) ──

  A Planbook backup is also a year document, with `schemaVersion`, `docId`, `year`, `classes` and
  `students`, so a loose check for this app's own backup says yes to both. So OURS IS ASKED FIRST, by
  backup-file.js's isPortfoliosDocument() (a `docId` and none of Planbook's own keys), and only then
  Planbook's, by backup-file.js's looksLikePlanbookBackup(). One rule for "which file is this", shared with
  the restore, never a second copy. A Portfolios backup chosen here is sent to Settings, where a backup is
  restored; anything else in JSON is refused as not a class list.

  ── IDS ARE KEPT, BOTH OF THEM (rubricPrint §27) ──

  Planbook's STUDENT ids (`s_…`) come across unchanged, with `idFrom: "planbook"`: that is what makes a
  later move of the class to the module reconcile instead of starting over (DESIGN.md). Each must still
  pass qr-spec.md § 1 (checkStudentId()); one that does not is refused by name, never trimmed or changed to
  fit (WO-1.8).

  Planbook's CLASS id is kept as this app's: ours are `c_` and ten base36 characters too (ids.js newId()),
  so nothing downstream can tell them apart, and choosing the same backup again FINDS the class it made
  and reconciles it instead of making a second one beside it. A name is not a key: a class of the same
  name that this app made from a CSV is a different class, so it is refused by name, never merged, and
  never given a twin (class-name.js's rule: one name, one class).

  ── THROUGH WO-1.11'S RECONCILE, NEVER A SECOND ONE ──

  Every chosen class, new or already here, goes through roster-reconcile.js's planReconcile() and
  applyReconcile(), with `idFrom: 'planbook'`. A new class is an empty class first, which the reconcile
  fills; a class already here is matched on ids: the same id is the same student, a name that changed is
  shown, a student no longer on the Planbook roster is taken off this one and kept in the year. The classes
  are planned in turn against the year as each earlier one would leave it, so a student in two chosen
  classes is added once and JOINS the second.

  ── REFUSALS, BY NAME, AND NOTHING SAVED ON ANY OF THEM (rubricPrint §27) ──

  Every chosen class is read and checked before any of them is written: one refusal blocks the import
  and nothing is saved. A dangling roster id (a class listing a student the backup does not contain) is
  refused with the id named: Planbook's screens resolve a stale id to something that exists, but a cover
  sheet printed for nobody is one nobody hands in (rubricPrint §18). A backup that gives two classes one
  id (`class_id_twice`, WO-1.15) is refused whole, naming the classes: a class is chosen, found and
  reconciled by its id, so one would be filled with the other's students. Planbook never writes one; a
  hand-edited or damaged file can.

  A student id here that is already a student's in the year, under another name, still JOINS and is
  renamed (WO-1.15 left it so): the id is Planbook's own, and a different name on it is a rename made in
  Planbook. The CSV import refuses the same row (roster-csv.js, joins_other_name).
*/

import { checkStudentId } from '../core/logic/ids.js';
import { isPortfoliosDocument, looksLikePlanbookBackup, MAX_FILE_BYTES as BACKUP_MAX_BYTES } from './backup-file.js';
import { classesNamed, classNameKey } from './class-name.js';
import { planReconcile, applyReconcile } from './roster-reconcile.js';
import { whyNotAnId, ID_RULE_WORDS, displayName, plural } from './roster-csv.js';

/* A Planbook year is 3–6 MB at its largest (data-model.md § Size); the restore's ceiling serves. */
export const MAX_FILE_BYTES = BACKUP_MAX_BYTES;

/* Every refusal of the file ends with this, as the CSV import's do. */
const NOTHING = ' Nothing has been imported.';

function quoted(value) { return '“' + value + '”'; }
function isObject(v) { return v !== null && typeof v === 'object' && !Array.isArray(v); }
function words(v) { return typeof v === 'string' ? v.trim() : ''; }

/* An id as the backup holds it, for a message: a string as it is, anything else as JSON, so `null` and
   `42` are named as what they are rather than as the text "null". */
function idText(v) { return typeof v === 'string' ? v : JSON.stringify(v); }

/* ── the file ────────────────────────────────────────────────────────────── */

/*
  Does this text start like a JSON file? The import dialog asks before it reads a file as a CSV, so a
  backup is never read as a spreadsheet whose header row is a brace.
*/
export function looksLikeJson(text) {
  const head = String(text == null ? '' : text).replace(/^﻿/, '').trim().charAt(0);
  return head === '{' || head === '[';
}

/*
  The one place a Planbook record is read. `raw` is the parsed backup; the answer holds only what the
  work order names, each field copied on its own:

    year       the backup's school year, as text
    classes    [{ id, name, archived, roster }] in the backup's order. `id` is the value as the backup
               holds it (checked when the class is chosen); `name` trimmed text; `archived` true only for
               `true`; `roster` a new list of the backup's entries (checked when the class is chosen)
    students   a Map from each student id to { id, first, last }, first and last trimmed text. Only a
               student whose id is a string is kept: anything else has no id a class could point at, and a
               class that points at one is refused as a dangling id.
*/
export function readPlanbookBackup(raw) {
  const classes = (Array.isArray(raw && raw.classes) ? raw.classes : []).map((c) => (isObject(c)
    ? { id: c.id, name: words(c.name), archived: c.archived === true, roster: Array.isArray(c.roster) ? c.roster.slice() : [] }
    : { id: undefined, name: '', archived: false, roster: [] }));
  const students = new Map();
  for (const s of Array.isArray(raw && raw.students) ? raw.students : []) {
    if (!isObject(s) || typeof s.id !== 'string' || s.id === '' || students.has(s.id)) continue;
    /* Field by field, never a spread or a copy of the record (the work order's rule). */
    students.set(s.id, { id: s.id, first: words(s.first), last: words(s.last) });
  }
  return { year: raw && raw.year != null ? String(raw.year) : '', classes, students };
}

/*
  A JSON file chosen in the import dialog, recognised. Returns { ok: true, book } for a Planbook backup
  (`book` is readPlanbookBackup()'s answer; the parsed file goes no further), or { ok: false, kind,
  message }: 'malformed' (not JSON), 'portfolios' (this app's own backup), 'not-planbook' (JSON from
  somewhere else), 'empty' (a backup with no class to offer).
*/
export function readPlanbookText(text, fileName) {
  const what = fileName ? quoted(fileName) : 'That file';
  let raw;
  try {
    raw = JSON.parse(String(text == null ? '' : text).replace(/^﻿/, ''));
  } catch (e) {
    return { ok: false, kind: 'malformed', message: what + ' could not be read: it is not a CSV, and it is not a '
      + 'whole JSON file either (' + String(e && e.message ? e.message : e) + '). If it was edited or cut short, '
      + 'try the original download.' + NOTHING };
  }
  /* Ours first (the header's ordering rule): a Portfolios backup satisfies every field Planbook's has. */
  if (isPortfoliosDocument(raw)) {
    return { ok: false, kind: 'portfolios', message: what + ' is a Portfolios backup, not a class list. A backup '
      + 'is restored from Settings (the gear in the header), which replaces a whole school year and asks first.'
      + NOTHING };
  }
  if (!looksLikePlanbookBackup(raw)) {
    return { ok: false, kind: 'not-planbook', message: what + ' is a JSON file, but not a Planbook year backup: '
      + 'it has no document id and no lists of classes and students. Choose a class list saved as CSV, or the '
      + 'backup file Planbook downloads.' + NOTHING };
  }
  const book = readPlanbookBackup(raw);
  const twice = classIdsTwice(book);
  if (twice.length) {
    return { ok: false, kind: 'class_id_twice', message: what + ' is a Planbook backup, but ' + classIdTwiceWords(twice)
      + ' Planbook never writes a backup like this: it may have been edited by hand or damaged. Download a new '
      + 'backup from Planbook and choose that.' + NOTHING };
  }
  if (!offeredClasses(book).length) {
    return { ok: false, kind: 'empty', message: what + ' is a Planbook backup' + (book.year ? ' of ' + book.year : '')
      + ', but it has no class that is not archived, so there is no class to import.' + NOTHING };
  }
  return { ok: true, book };
}

/* Every class id the backup gives more than one class, archived ones included (WO-1.15), as
   [{ id, names }] in the backup's order. A class is chosen, found and reconciled by its id, so two classes
   with one id would fill one with the other's students. */
export function classIdsTwice(book) {
  const byId = new Map();
  for (const c of book.classes) {
    if (typeof c.id !== 'string' || c.id === '') continue;
    if (!byId.has(c.id)) byId.set(c.id, []);
    byId.get(c.id).push(c.name);
  }
  return [...byId].filter(([, names]) => names.length > 1).map(([id, names]) => ({ id, names }));
}

/* class_id_twice, in words: every repeated id, with the classes that share it. */
function classIdTwiceWords(twice) {
  return twice.map((t) => plural(t.names.length, 'class', 'classes') + ' share the class id ' + quoted(t.id) + ' ('
    + t.names.map((n) => (n ? quoted(n) : 'one with no name')).join(', ') + ')').join('; ')
    + '. A class is found by its id, so Portfolios cannot tell them apart, and would fill one with the other’s '
    + 'students.';
}

/* The classes offered: every class that is not archived, in the backup's order (rubricPrint §18).
   An archived class has left Planbook's tab bar, and is not brought into a year it has left. */
export function offeredClasses(book) {
  return book.classes.filter((c) => !c.archived);
}

/* ── the plan ────────────────────────────────────────────────────────────── */

/* A class's rows, as the reconcile reads them ({ id, first, last }), and every reason the class cannot
   be imported. Reads only `book`, which holds only what readPlanbookBackup() copied. */
function readClass(book, pb) {
  const refusals = [];
  const refuse = (code, id, message) => refusals.push({ code, classId: typeof pb.id === 'string' ? pb.id : '', id, message });
  const label = pb.name ? quoted(pb.name) : 'A class with no name';
  const rows = [];

  const dangling = [];
  const notIds = [];
  const seen = new Set();
  const twice = [];
  for (const entry of pb.roster) {
    if (typeof entry !== 'string' || entry === '') { notIds.push(entry); continue; }
    if (seen.has(entry)) { if (!twice.includes(entry)) twice.push(entry); continue; }
    seen.add(entry);
    const s = book.students.get(entry);
    if (!s) { dangling.push(entry); continue; }
    rows.push({ id: s.id, first: s.first, last: s.last });
  }

  if (dangling.length) {
    refuse('roster_id_missing', dangling[0], label + ' lists ' + plural(dangling.length, 'student id', 'student ids')
      + ' with no student in this backup: ' + dangling.map(quoted).join(', ') + '. A cover sheet printed for an id '
      + 'with no student would be for nobody, so Portfolios will not make up a student for '
      + (dangling.length === 1 ? 'it' : 'them') + ' or skip ' + (dangling.length === 1 ? 'it' : 'them')
      + '. Download a new backup from Planbook and choose that, or leave this class out.');
  }
  if (notIds.length) {
    refuse('roster_not_an_id', '', label + '’s roster holds ' + plural(notIds.length, 'entry', 'entries')
      + ' that ' + (notIds.length === 1 ? 'is' : 'are') + ' not a student id (' + notIds.map(idText).join(', ')
      + '). The file may have been edited by hand. Download a new backup from Planbook, or leave this class out.');
  }
  if (twice.length) {
    refuse('roster_id_twice', twice[0], label + ' lists ' + twice.map(quoted).join(', ') + ' more than once. '
      + 'Download a new backup from Planbook, or leave this class out.');
  }
  for (const r of rows) {
    const check = checkStudentId(r.id);
    if (!check.ok) {
      refuse('id_not_encodable', r.id, label + ': ' + (displayName(r) || 'a student') + '’s Planbook id ' + quoted(r.id)
        + ' ' + whyNotAnId(check) + '. ' + ID_RULE_WORDS + '. Portfolios never changes an id to make it fit, and '
        + 'this one has to go into the code on every cover sheet. Leave this class out.');
    }
    if (!r.first && !r.last) {
      refuse('row_no_name', r.id, label + ': the student ' + quoted(r.id) + ' has no name in this backup, and every '
        + 'student needs one on their cover sheet. Give them a name in Planbook and download a new backup, or leave '
        + 'this class out.');
    }
  }
  return { rows, refusals };
}

/*
  What importing the classes `chosenIds` from `book` into the open year `doc` would do. Draws nothing and
  writes nothing, so the dialog calls it on every change. Returns:

    year          the open year; backupYear, the backup's
    offered       one per class offered, in the backup's order: { id, name, count, chosen, existing,
                  existingName, refused, noId }. `existing` is true when the year already has a class with
                  this id (made from this backup before); `existingName` is its name here; `noId` is true
                  for a class the backup gives no id, which cannot be chosen
    archived      how many classes the backup has that are archived, and so are not offered
    classes       one per chosen class: { id, name, existing, rows, reconcile } with `reconcile`
                  roster-reconcile.js's plan for it, made against the year as the classes before it would
                  leave it (absent for a refused class)
    refusals      { code, classId, id, message }: the chosen classes cannot be imported until each is
                  fixed or its class left out
    added         how many students would be new to the year
    changes       how many things would change: 0 when every chosen class is here exactly as the backup has it
    ready         true when a class is chosen and nothing is refused
*/
export function planPlanbookImport(doc, book, chosenIds) {
  const year = doc && doc.year ? String(doc.year) : 'this school year';
  const chosen = new Set(Array.isArray(chosenIds) ? chosenIds : []);
  const yearClasses = doc && Array.isArray(doc.classes) ? doc.classes : [];
  const plan = {
    year, backupYear: book.year, offered: [], archived: book.classes.length - offeredClasses(book).length,
    classes: [], refusals: [], added: 0, changes: 0, ready: false,
  };
  /* readPlanbookText() refuses such a file before it is offered; a book that reaches here another way is
     refused too, before any class is planned (WO-1.15). */
  const twice = classIdsTwice(book);
  if (twice.length) {
    plan.refusals.push({ code: 'class_id_twice', classId: twice[0].id, id: '', message: 'This backup is not '
      + 'importable: ' + classIdTwiceWords(twice) + ' Download a new backup from Planbook and choose that.' });
    return plan;
  }

  /* A copy of the year's classes and students, each record copied, that the plan applies each chosen
     class to in turn, so the next is planned against what the last would leave. The year itself is not
     touched. */
  const work = {
    year: doc && doc.year,
    classes: yearClasses.map((c) => ({ ...c, roster: Array.isArray(c.roster) ? c.roster.slice() : [] })),
    students: (doc && Array.isArray(doc.students) ? doc.students : []).map((s) => ({ ...s })),
  };

  const offered = offeredClasses(book);
  const chosenKeys = new Map();
  for (const pb of offered) {
    if (chosen.has(pb.id) && pb.name) chosenKeys.set(classNameKey(pb.name), (chosenKeys.get(classNameKey(pb.name)) || 0) + 1);
  }

  for (const pb of offered) {
    const hasId = typeof pb.id === 'string' && pb.id !== '';
    const here = hasId ? yearClasses.find((c) => c && c.id === pb.id) : null;
    const offer = {
      id: pb.id, name: pb.name, count: pb.roster.length, chosen: hasId && chosen.has(pb.id),
      existing: !!here, existingName: here ? String(here.name) : '', refused: false, noId: !hasId,
    };
    plan.offered.push(offer);
    /* A class with no id cannot be chosen: there would be nothing to find it by next time. */
    if (!offer.chosen) continue;

    const { rows, refusals } = readClass(book, pb);
    const label = pb.name ? quoted(pb.name) : 'A class with no name';
    if (!pb.name) {
      refusals.push({ code: 'class_no_name', classId: pb.id, id: '', message: 'A class in this backup ('
        + quoted(pb.id) + ') has no name, and a class’s name is printed on its cover sheets. Name it in Planbook '
        + 'and download a new backup, or leave it out.' });
    }
    if (here && here.archived) {
      refusals.push({ code: 'class_archived', classId: pb.id, id: '', message: label + ' was imported into ' + year
        + ' before, and that class is archived here. Its students are not shown on any screen, so it could not be '
        + 'checked there. Leave it out.' });
    }
    if (!here && pb.name) {
      /* Not from this backup (its id is not here), but its name is: a different class, by class-name.js's
         one rule. Named, not merged, and not given a twin. */
      const named = classesNamed(yearClasses, pb.name);
      if (named.length) {
        refusals.push({ code: 'class_name_taken', classId: pb.id, id: '', message: label + ': ' + year + ' already has '
          + 'a class called ' + named.map((c) => quoted(c.name)).join(' and ') + ', which was not made from this '
          + 'backup. Portfolios will not merge two classes because their names match, and will not make a second '
          + 'class with the same name. Leave it out, or rename the class in Planbook and download a new backup.' });
      } else if (chosenKeys.get(classNameKey(pb.name)) > 1) {
        refusals.push({ code: 'class_name_twice', classId: pb.id, id: '', message: label + ' is the name of more than '
          + 'one class chosen from this backup, and one name is one class here. Choose only one of them, or rename '
          + 'one in Planbook and download a new backup.' });
      }
    }

    const entry = { id: pb.id, name: here ? String(here.name) : pb.name, existing: !!here, rows };
    plan.classes.push(entry);
    if (refusals.length) {
      offer.refused = true;
      plan.refusals.push(...refusals);
      continue;
    }

    /* The reconcile, against the working copy: a new class is an empty class first. */
    if (!here) work.classes.push({ id: pb.id, name: pb.name, archived: false, roster: [] });
    entry.reconcile = planReconcile(work, pb.id, rows);
    applyReconcile(work, entry.reconcile, { idFrom: 'planbook' });
    plan.added += entry.reconcile.counts.added;
    plan.changes += entry.reconcile.changes + (here ? 0 : 1);
  }

  plan.ready = plan.classes.length > 0 && !plan.refusals.length;
  return plan;
}

/*
  The import: the plan made again against the year as it is NOW, and, only if it is ready, every chosen
  class made or reconciled in ONE store.update(), so the whole choice is one save. On any refusal nothing
  is called on the store at all, and a choice that changes nothing writes nothing.

  Inside the update each class is planned again against the document as the class before it left it, the
  same order the plan used, so what is written is what the dialog showed (roster.js checks that before it
  calls this). A class record is written field by field: the id and name from the backup, `archived:
  false` and the roster the reconcile fills; a student record is applyReconcile()'s, field by field too.

  Returns { ok: true, plan, made, updated, unchanged } or { ok: false, plan } (plan null when no year is
  open). `made` lists the classes made, `updated` the classes reconciled; each is applyReconcile()'s answer.
*/
export function importPlanbook(store, book, chosenIds) {
  const doc = store.getDoc();
  if (!doc) return { ok: false, plan: null };
  const plan = planPlanbookImport(doc, book, chosenIds);
  if (!plan.ready) return { ok: false, plan };
  if (!plan.changes) return { ok: true, plan, made: [], updated: [], unchanged: true };
  const made = [];
  const updated = [];
  store.update((d) => {
    if (!Array.isArray(d.classes)) d.classes = [];
    if (!Array.isArray(d.students)) d.students = [];
    for (const c of plan.classes) {
      if (!c.existing) d.classes.push({ id: c.id, name: c.name, archived: false, roster: [] });
      const done = applyReconcile(d, planReconcile(d, c.id, c.rows), { idFrom: 'planbook' });
      (c.existing ? updated : made).push(done);
    }
  });
  return { ok: true, plan, made, updated, unchanged: false };
}
