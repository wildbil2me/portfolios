/*
  A class list from a CSV file, as data (WO-1.9): which column is which, what each row reads as, every
  reason the file cannot be imported, and, once the teacher confirms, the classes and students it adds
  to the year. Pure functions over plain objects and strings, with no DOM, storage or clock, so every
  rule here is proved in bare Node (tools/tests/roster-csv.test.mjs). app/shell/roster.js is the screen
  that shows it; csv.js finds the cells; store.update() is the one write.

  Shaped like backup-file.js beside backup.js, and for its reason: a file with no DOM in it is one the
  tests can import whole. Shell code, not core (docs/core-contract.md § 5): the core never sees a roster
  source, only the roster snapshot the shell hands it.

  Lifted in shape from rubricPrint's app/app.js parseRosterCsv() and COLUMN_RULES (the matching rules,
  the name split, "blank stays blank") and Planbook's src/roster-import.js (the file checks before any
  parsing, and "every refusal writes nothing").

  ── THE APP PROPOSES, A PERSON CONFIRMS (rubricPrint §6, §8) ──

  matchHeaders() is a GUESS, and it is only ever shown, never acted on: the import dialog lists every
  column in the file beside what it was read as, the teacher can change any of them, and planImport()
  reads the file with whatever mapping is on screen. A wrong guess (a "Class" column that holds the
  teacher's name, an "ID" column that holds the school's lunch number) is then visible before a name
  lands on the wrong sheet. There is no column this file is "certain" of.

  ── IDS: FROM THE FILE, ELSE A CODE, AND NEVER A NUMBER IN SEQUENCE ──

  data-model.md's order: the file's id column when it has one, checked by the core's checkStudentId()
  (qr-spec.md § 1) exactly as the cell holds it, never trimmed or upper-cased to make it pass (WO-1.8's
  Trap); otherwise a random code from randomStudentCode(). A row whose id cell is empty (or holds only
  spaces, which is no id at all) gets a code too.

  The codes are not drawn here when the file is read. planImport() only COUNTS them, so the dialog can
  say how many will be made and why; buildImport() draws them, and it runs only from the teacher's
  press of the import button. rubricPrint's importer once wrote `String(1001 + i)` here, silently, and
  two sections both numbered themselves from 1001 (rubricPrint §15, §21). Nothing in this file counts.

  ── REFUSALS, BY NAME, AND NOTHING SAVED ON ANY OF THEM ──

  Every refusal names the row and the id (or says there is none): `id_not_encodable` (an id that breaks
  qr-spec.md § 1), `roster_id_collision` (two rows with one id, or a row for a NEW class whose id is
  already a student's in the year), `row_no_name`, `row_no_class`, WO-1.11's four below, and WO-1.15's
  `joins_other_name` (a row whose id is a student's in another class, under another name: see
  planImport()) and `name_line_break` (a name with a line break in it). One refusal
  blocks the whole file: importRoster() writes nothing unless planImport() found nothing to refuse. A
  partial import is a class with students missing that nobody notices until a sheet will not print.

  ── A CLASS ALREADY IN THE YEAR IS RECONCILED, NEVER REPLACED (WO-1.11) ──

  Rows naming a class the year already has (by class-name.js's one rule: `period 1` is `Period 1`) are
  brought into it through roster-reconcile.js, matched on the id: same id, same student, a name change
  shown; a new id added; an id missing from the file named, taken off the roster and kept in the year.
  The plan shows all of it before anything is saved. A file may name classes the year has and classes
  it does not: each existing one is reconciled, each new one is made as before, all in one save.

  Refused, naming the rows: `reimport_no_id_column` (a file with no id column, over a class that has
  students: nothing to match on, and new codes would be a second set for the same children, rubricPrint
  §21) and `reimport_row_no_id` (a row with an empty id cell, over a class that has students). Names are
  never matched instead, silently or with a confirmation (WO-1.11's decision, recorded in the work
  order). Also refused: `class_name_twice` (a name that matches two classes already in the year, which
  only a year made before the rule can hold) and `class_archived` (a name that matches an archived
  class, whose students the screens no longer show).

  ── THE FOLDER COLUMN ──

  Optional, and only stored, never opened: a Drive folder link has its folder id taken out of it, and a
  bare id is kept as it is. Anything else (a link to a file, a Doc, another site, a note) is NAMED in the
  dialog and not stored, and that student shows "no folder yet". It is not a refusal: a folder is set
  again in Phase 2 by the Picker, and a class should not wait on one bad cell for it.

  Nothing here makes or follows an address: a folder link is read as text (URL is a parser here) and only
  the folder id is kept (CLAUDE.md § No student data in any web address).
*/

import { parseCsv } from './csv.js';
import { checkStudentId, STUDENT_ID_MAX_BYTES } from '../core/logic/ids.js';
import { findCollisions, randomStudentCode, newId } from './ids.js';
import { classNameKey, classesNamed } from './class-name.js';
import { planReconcile, applyReconcile, probableIdEdits } from './roster-reconcile.js';

/* A class list is a few kilobytes. Past this it is a whole spreadsheet exported by mistake, or not a
   spreadsheet at all, and reading it into a preview would freeze an iPad tab (Planbook's number). */
export const MAX_FILE_BYTES = 2 * 1024 * 1024;

/* What a column can be read as, in the order the dialog's menus list them. `skip` is a choice like
   the others, so a column the app does not use (an email, a phone) is shown as "Not imported" rather
   than left out of the list. */
export const FIELDS = [
  { id: 'skip', label: 'Not imported' },
  { id: 'name', label: 'Full name (Last, First)' },
  { id: 'last', label: 'Last name' },
  { id: 'first', label: 'First name' },
  { id: 'class', label: 'Class' },
  { id: 'id', label: 'Student id' },
  { id: 'folder', label: 'Folder (link or id)' },
];

export function fieldLabel(id) {
  const hit = FIELDS.find((f) => f.id === id);
  return hit ? hit.label : '';
}

/* rubricPrint's COLUMN_RULES, in its priority order, with the headers a class list from a school system
   or a colleague's spreadsheet uses. The folder rule comes first so `Folder ID` is a folder and not an
   id; the id rule is anchored so `Student Name` and `Class ID` are not ids.

   A bare `No.` or `Number` is NOT an id (WO-1.15): it is a list's row-number column, 1, 2, 3 down the
   page, and proposed as the id it gave every class's first student the id `1`, which is how a file put
   one student on another's record. `Student Number` (and `Student No.`) still is one. */
const RULES = [
  ['folder', /folder|portfolio|drive/i],
  ['id', /^\s*(student\s*)?(id|code)\s*$|^\s*student\s*(number|no\.?)\s*$/i],
  ['name', /^\s*last\s*,\s*first\s*$|^\s*(full|student)\s*name\s*$|^\s*name\s*$|^\s*student\s*$/i],
  ['last', /^\s*(last|surname|family)[\s_-]*(name)?\s*$/i],
  ['first', /^\s*(first|given)[\s_-]*(name)?\s*$/i],
  ['class', /class|period|section|hour|block|course/i],
];

/* A Drive id, as it appears in a folder link: letters, digits, `-` and `_`. Drive's ids run from 19
   characters (a shared drive) to 33 (a folder made today) and 28 (an older one); the floor keeps a
   word typed in the column ("Portfolio", "pending") from being taken for one. */
const DRIVE_ID = /^[A-Za-z0-9_-]{19,100}$/;

/* A line break of any kind, inside a name (WO-1.15's name_line_break). */
const LINE_BREAK = /[\r\n\u2028\u2029]/;

/* ── small words ─────────────────────────────────────────────────────────── */

export function plural(n, one, many) { return n + ' ' + (n === 1 ? one : many); }

/* "Row 4", "Rows 3 and 9", "Rows 3, 9 and 12". */
export function rowWords(rows) {
  const list = rows.slice();
  if (list.length === 1) return 'Row ' + list[0];
  return 'Rows ' + list.slice(0, -1).join(', ') + ' and ' + list[list.length - 1];
}

/* 'Block A', 'Block A and Block B', 'A, B and C' (roster.js's own words for a list). */
function listWords(items) {
  if (items.length < 2) return items.join('');
  return items.slice(0, -1).join(', ') + ' and ' + items[items.length - 1];
}

/* A student's name as the roster shows it: `Last, First` (the mockup's), or whichever half exists. */
export function displayName(s) {
  const first = s && s.first ? String(s.first) : '';
  const last = s && s.last ? String(s.last) : '';
  if (first && last) return last + ', ' + first;
  return last || first;
}

/* An id, quoted, and an invisible character named by its code point (checkStudentId() gives it). */
function quoted(value) { return '“' + value + '”'; }

function characterWords(check) {
  if (check.character === ' ') return 'a space (U+0020)';
  if (/^\s$/.test(check.character) || /[​-‍⁠﻿]/.test(check.character)) {
    return 'an invisible character (' + check.codePoint + ')';
  }
  return quoted(check.character) + ' (' + check.codePoint + ')';
}

/* Why checkStudentId() refused an id, as the middle of a sentence that starts with the id: “…” is 25
   characters long, and an id can be at most 24. One wording for the import and for an id typed by hand
   (WO-1.10, app/shell/roster-id-edit.js), so the two never describe one rule two ways. */
export function whyNotAnId(check) {
  if (check.reason === 'empty') return 'is empty, and an id needs at least 1 character';
  if (check.reason === 'too_long') {
    return 'is ' + check.bytes + ' characters long, and an id can be at most ' + STUDENT_ID_MAX_BYTES;
  }
  return 'has ' + characterWords(check) + ' in it, which an id cannot hold';
}

/* What an id may hold, said the same way wherever an id is refused. */
export const ID_RULE_WORDS = 'Ids use only A–Z, a–z, 0–9, - _ and . (at most ' + STUDENT_ID_MAX_BYTES + ')';

function blank(cell) { return String(cell == null ? '' : cell).trim() === ''; }

/* ── the file ────────────────────────────────────────────────────────────── */

/*
  The file, before any column is matched. Returns { ok: true, headers, rows } with `rows` the
  non-blank rows under the header as { row, cells } (`row` is the spreadsheet's row number), or
  { ok: false, message }. A blank row is decoration and is skipped, keeping every other row's number.
  A quote never closed refuses the file, naming the row it opened on (`row` in the answer too, WO-1.15).

  The first non-blank row is the header. A file with no header row at all shows its first student as
  the column names, matched to nothing, and the dialog says no column is read as a name: visible, and
  fixed by adding the header, rather than a first student silently eaten.
*/
export function readCsvFile(text) {
  const raw = String(text == null ? '' : text).replace(/^﻿/, '');
  if (!raw.trim()) {
    return { ok: false, message: 'That file is empty, so there is nothing to import. Nothing has been imported.' };
  }
  /* The file most likely to be chosen here by mistake is the other one this app hands a teacher, and
     "no name column" would send her looking for a fault in a good file (Planbook's reason). */
  const head = raw.trim().charAt(0);
  if (head === '{' || head === '[') {
    return { ok: false, message: 'That is a JSON file, such as a Portfolios backup, not a CSV. A backup '
      + 'is restored from Settings (the gear in the header). Nothing has been imported.' };
  }
  const all = parseCsv(raw);
  /* A quote never closed took every row after it into one cell (csv.js, WO-1.15): what is left to read
     is not the file, so none of it is offered. */
  if (all.unclosedQuote) {
    const at = all.unclosedQuote.row;
    return { ok: false, row: at, message: 'Row ' + at + ' of that file opens a quote mark (") that is never '
      + 'closed, so everything after it reads as one cell and the rows below it would be lost. Close the quote '
      + 'in the spreadsheet, or take it out, save it as CSV again and choose it again. Nothing has been imported.' };
  }
  const first = all.findIndex((cells) => !cells.every(blank));
  if (first < 0) {
    return { ok: false, message: 'That file has no words in it, only separators, so there is nothing to '
      + 'import. Nothing has been imported.' };
  }
  const headers = all[first].map((h, i) => {
    const t = String(h).trim();
    return t || 'Column ' + (i + 1);
  });
  const rows = [];
  for (let i = first + 1; i < all.length; i++) {
    if (all[i].every(blank)) continue;
    rows.push({ row: i + 1, cells: all[i] });
  }
  if (!rows.length) {
    return { ok: false, message: 'That file has a header row but no students under it. Nothing has been '
      + 'imported.' };
  }
  return { ok: true, headers, rows };
}

/* ── the columns ─────────────────────────────────────────────────────────── */

/*
  The proposal: one field id per column, `skip` for a column nothing matched. Each rule takes the first
  column, left to right, that it matches and no earlier rule has taken, so one column is one field and
  one field is one column (rubricPrint's loop).

  A file with both a full-name column and first and last columns gets the first and last proposed and
  the full name set to "Not imported": two name sources would be a conflict, and the split columns say
  exactly which half is which. Shown either way, and the teacher can choose otherwise.
*/
export function matchHeaders(headers) {
  const mapping = headers.map(() => 'skip');
  for (const [field, rule] of RULES) {
    const at = headers.findIndex((h, i) => mapping[i] === 'skip' && rule.test(h));
    if (at >= 0) mapping[at] = field;
  }
  if (mapping.includes('name') && mapping.includes('last')) {
    mapping[mapping.indexOf('name')] = 'skip';
  }
  return mapping;
}

/* The mapping's own problems, before any row is read: each one blocks the import, and each says what
   to choose. [] when the mapping can be read. */
export function checkMapping(mapping, headers) {
  const problems = [];
  for (const f of FIELDS) {
    if (f.id === 'skip') continue;
    const at = mapping.map((m, i) => (m === f.id ? i : -1)).filter((i) => i >= 0);
    if (at.length > 1) {
      problems.push({
        code: 'column_twice',
        message: plural(at.length, 'column is', 'columns are') + ' read as ' + f.label + ': '
          + at.map((i) => quoted(headers[i])).join(' and ') + '. Choose one, and set the other to Not imported.',
      });
    }
  }
  const has = (f) => mapping.includes(f);
  if (has('name') && (has('first') || has('last'))) {
    problems.push({
      code: 'name_twice',
      message: 'A full name column and a first or last name column are both chosen. Choose one or the '
        + 'other, and set the rest to Not imported.',
    });
  } else if (!has('name') && !has('last')) {
    problems.push({
      code: 'no_name_column',
      message: has('first')
        ? 'Only a first name column is chosen. Choose the last name column too, or a full name column.'
        : 'No column is read as a name. Choose the column that holds each student’s name.',
    });
  }
  return problems;
}

/* ── one cell at a time ──────────────────────────────────────────────────── */

/*
  A full name. `Last, First` at the first comma (rubricPrint §8: the column is usually headed exactly
  that), so `Rivera Jr., Jordan` is Rivera Jr. and Jordan. With no comma it is read `First Last`, split
  at the last space; the dialog shows each row as Last, First before anything is saved, so the guess is
  in front of the teacher, not behind her.
*/
export function splitFullName(cell) {
  const whole = String(cell == null ? '' : cell).trim();
  const comma = whole.indexOf(',');
  if (comma !== -1) {
    return { last: whole.slice(0, comma).trim(), first: whole.slice(comma + 1).trim() };
  }
  const space = whole.lastIndexOf(' ');
  if (space === -1) return { last: whole, first: '' };
  return { last: whole.slice(space + 1).trim(), first: whole.slice(0, space).trim() };
}

/*
  A folder cell. { kind: 'none' } for an empty one, { kind: 'id', folderId } for a Drive folder link or
  a bare folder id, { kind: 'bad' } for anything else. A link is a Drive folder link only when it is on
  drive.google.com and its path ends /folders/<id> (with or without /drive/ and /u/<n>/), whatever
  query follows (`?usp=sharing`). An /open?id= link is refused: it may be a file as easily as a folder,
  and a file id stored as a folder would only be found out when filing failed.
*/
export function folderFrom(cell) {
  const v = String(cell == null ? '' : cell).trim();
  if (!v) return { kind: 'none' };
  const looksLikeLink = /^[a-z][a-z0-9+.-]*:\/\//i.test(v) || /^[\w-]+(\.[\w-]+)+\//.test(v);
  if (looksLikeLink) {
    let url;
    try { url = new URL(/^[a-z][a-z0-9+.-]*:\/\//i.test(v) ? v : 'https://' + v); } catch (e) { return { kind: 'bad' }; }
    if (url.protocol !== 'https:' && url.protocol !== 'http:') return { kind: 'bad' };
    if (url.hostname.toLowerCase() !== 'drive.google.com') return { kind: 'bad' };
    const m = url.pathname.match(/^\/(?:drive\/)?(?:u\/\d+\/)?folders\/([^/]+)\/?$/);
    if (m && DRIVE_ID.test(m[1])) return { kind: 'id', folderId: m[1] };
    return { kind: 'bad' };
  }
  if (DRIVE_ID.test(v)) return { kind: 'id', folderId: v };
  return { kind: 'bad' };
}

/* ── the plan ────────────────────────────────────────────────────────────── */

/*
  The whole file read with the mapping on screen, against the open year. Draws nothing and writes
  nothing, so the dialog calls it on every change. Returns:

    problems      the mapping's, and a missing class name: the import cannot run until each is chosen
    rows          one per non-blank row under the header: { row, first, last, className, id, idFrom,
                  folderId, folderValue, folderBad }. `id` is '' and `idFrom` 'random' where a code
                  will be made. `className` is the class the row goes into, as the year names it when
                  the year has it. A row for a class already in the year also has `status` ('new',
                  'same', 'joins' or 'no_id', roster-reconcile.js's) and, where they apply, `rename`
                  ({ from, to }), `folderChange` ({ from, to }) and `joinsFrom` (the classes a student
                  joining this one is in now)
    classes       the classes the file names, in order of first appearance, one per name by
                  class-name.js's rule: { name, count, existing, classId, reconcile }. `existing` is
                  true for a class already in the year, and `reconcile` is then roster-reconcile.js's
                  plan for it (its `removed` are the students the file takes off the roster), and
                  `idEdits` when the file probably meets an id typed by hand (WO-1.15): { editedId,
                  fileId, student, row, message }, a warning shown on the class, never a refusal
    refusals      { code, rows, id, message }: the file cannot be imported until each is fixed in it
    folderNotes   { row, value, message }: a folder value that is not a Drive folder, named and not stored
    idHeader      the header of the column read as the id, or ''
    codesToMake   how many rows get a random code
    changes       how many things the import would change: 0 when every class it names is already in
                  the year exactly as the file has it
    ready         true when there is nothing to choose and nothing to refuse

  `className` is the class the teacher named, used only when no column is read as the class.

  ── INTO ONE CLASS ALREADY IN THE YEAR (WO-1.13) ──

  `className` may instead be `{ classId }`: the import is FIXED to that class, the one the teacher is
  in. A column read as the class is then not read at all (it is treated as Not imported, and the plan
  says which it was in `classColumnIgnored`), every row goes into that class, and the class is found by
  its id, never by its name, so no name rule is asked. From there it is the same plan as a file naming
  that class: through roster-reconcile.js, so a class with no students yet is a first import (a code for
  each empty id cell, the reconcile's `canMint`) and a class with students is WO-1.11's re-import, whose
  proposal names every student the file leaves out. Also in the plan: `fixed`, { classId, name }.
*/
export function planImport(doc, file, mapping, className) {
  const year = doc && doc.year ? doc.year : 'this school year';
  const headers = file.headers;
  const yearClasses = doc && Array.isArray(doc.classes) ? doc.classes : [];
  const fixedId = className && typeof className === 'object' ? String(className.classId || '') : '';
  const fixed = fixedId ? yearClasses.find((c) => c && c.id === fixedId) || null : null;
  const classColumnIgnored = fixedId && mapping.includes('class') ? headers[mapping.indexOf('class')] : '';
  if (fixedId) mapping = mapping.map((m) => (m === 'class' ? 'skip' : m));
  const problems = checkMapping(mapping, headers);
  const col = (f) => mapping.indexOf(f);
  const classCol = col('class');
  const typedClass = fixedId ? (fixed ? String(fixed.name) : '')
    : String(className == null ? '' : className).trim();
  if (fixedId && !fixed) {
    problems.push({
      code: 'class_gone',
      message: 'The class this list was being imported into is no longer in ' + year + '. Close this and choose '
        + 'the class again.',
    });
  } else if (classCol < 0 && !typedClass) {
    problems.push({
      code: 'class_name_missing',
      message: 'This file has no class column, so name the class it is for.',
    });
  }

  const plan = {
    problems, rows: [], classes: [], refusals: [], folderNotes: [],
    idHeader: col('id') >= 0 ? headers[col('id')] : '', codesToMake: 0, changes: 0, ready: false,
    fixed: fixed ? { classId: fixed.id, name: String(fixed.name) } : null, classColumnIgnored,
  };
  /* With no way to read a name, every row would be refused for having none: noise over the one problem
     that matters. The rows are read once the mapping can be. */
  if (problems.some((p) => p.code !== 'class_name_missing')) return plan;

  const cell = (cells, f) => (col(f) >= 0 && cells[col(f)] != null ? String(cells[col(f)]) : '');

  for (const { row, cells } of file.rows) {
    let first = '';
    let last = '';
    if (col('name') >= 0) ({ first, last } = splitFullName(cell(cells, 'name')));
    else { first = cell(cells, 'first').trim(); last = cell(cells, 'last').trim(); }
    const rawId = cell(cells, 'id');
    const id = blank(rawId) ? '' : rawId;
    const folderValue = cell(cells, 'folder').trim();
    const folder = folderFrom(folderValue);
    plan.rows.push({
      row, first, last,
      className: classCol >= 0 ? cell(cells, 'class').trim() : typedClass,
      id, idFrom: id ? 'csv' : 'random',
      folderId: folder.kind === 'id' ? folder.folderId : '',
      folderValue, folderBad: folder.kind === 'bad',
    });
  }

  const refuse = (code, rows, id, message) => plan.refusals.push({ code, rows, id, message });
  const idWords = (id) => (id ? 'the id ' + quoted(id) : 'no id');

  /* A row with no name. Named with its id, so a teacher can find it whichever column she looks in. */
  for (const r of plan.rows) {
    if (!r.first && !r.last) {
      refuse('row_no_name', [r.row], r.id, 'Row ' + r.row + ' has no name (it has ' + idWords(r.id) + '). '
        + 'Every student needs a name to go on the cover sheet: add it in the spreadsheet, or delete the row.');
    }
  }

  /* A name holding a line break (WO-1.15). A quoted cell may hold one (csv.js), and a quote closed late
     can sweep the next row into a name: either way it is not a name a cover sheet can carry. */
  for (const r of plan.rows) {
    if (LINE_BREAK.test(r.first) || LINE_BREAK.test(r.last)) {
      refuse('name_line_break', [r.row], r.id, 'Row ' + r.row + ': the name has a line break in it (it has '
        + idWords(r.id) + '), so it is not one name, and part of the next row may be in it. A name goes on a '
        + 'cover sheet as one line: check the row and the quotes around it in the spreadsheet.');
    }
  }

  /* A row with no class, when the class comes from a column. */
  if (classCol >= 0) {
    for (const r of plan.rows) {
      if (!r.className) {
        refuse('row_no_class', [r.row], r.id, 'Row ' + r.row + ' has nothing in the ' + quoted(headers[classCol])
          + ' column (it has ' + idWords(r.id) + '), so it belongs to no class. Fill in its class in the '
          + 'spreadsheet.');
      }
    }
  }

  /* The classes the file names, one per name by class-name.js's rule, so `Period 1` and `period 1` in
     one file are one class, named as it first appears. A name the year already has is that class: its
     rows are reconciled into it on their ids (roster-reconcile.js), never made into a second class. */
  const groups = new Map();
  for (const r of plan.rows) {
    if (!r.className) continue;
    const key = classNameKey(r.className);
    if (!groups.has(key)) groups.set(key, { key, name: r.className, members: [], existing: false });
    groups.get(key).members.push(r);
  }
  const groupOf = (r) => (r.className ? groups.get(classNameKey(r.className)) : null);
  const rowsOf = (g) => g.members.map((r) => r.row);

  for (const g of groups.values()) {
    /* Fixed to one class, it is that class, by id: the only group there is. */
    const matches = fixed ? [fixed] : classesNamed(yearClasses, g.name);
    if (!matches.length) continue;
    g.existing = true;
    if (matches.length > 1) {
      refuse('class_name_twice', rowsOf(g), '', quoted(g.name) + ' matches ' + matches.length + ' classes already in '
        + year + ': ' + matches.map((c) => quoted(c.name)).join(' and ') + '. A class name is the same class '
        + 'whatever its capital letters, so Portfolios cannot tell which one ' + plural(g.members.length, 'row', 'rows')
        + ' of this file ' + (g.members.length === 1 ? 'is' : 'are') + ' for, and will not choose. Give '
        + (g.members.length === 1 ? 'it' : 'them') + ' a class name that is not in the year yet.');
      g.blocked = true;
      continue;
    }
    const cls = matches[0];
    g.classId = cls.id;
    g.name = String(cls.name);
    if (cls.archived) {
      refuse('class_archived', rowsOf(g), '', quoted(g.name) + ' is an archived class in ' + year + '. Its students '
        + 'are not shown on any screen, so a class list brought into it could not be checked there. Give '
        + (g.members.length === 1 ? 'this row' : 'these rows') + ' a class name that is not in the year yet.');
      g.blocked = true;
      continue;
    }
    /* The rows themselves are the reconcile's rows ({ id, first, last, folderId }), so each entry's
       `row` is the plan's row and its answer is written back onto it for the dialog. */
    g.reconcile = planReconcile(doc, cls.id, g.members);
    for (const e of g.reconcile.entries) {
      e.row.status = e.status;
      if (e.rename) e.row.rename = e.rename;
      if (e.folder) e.row.folderChange = e.folder;
      if (e.classNames) e.row.joinsFrom = e.classNames;
    }
    const onRoster = Array.isArray(cls.roster) ? cls.roster.length : 0;
    const has = quoted(g.name) + ' is already a class in ' + year + ', with ' + plural(onRoster, 'student', 'students');
    if (g.reconcile.noId.length && col('id') < 0) {
      refuse('reimport_no_id_column', rowsOf(g), '', has + ', and this file has no id column, so its '
        + plural(g.members.length, 'row', 'rows') + ' for it cannot be matched to them. A class list brought in '
        + 'again is matched on each student’s id. Without ids, Portfolios cannot tell a student already in the '
        + 'class from a new one: it will not guess from the names, because two students can share a name, and '
        + 'it will not make new codes, because a student already in the class would get a second id while '
        + 'their sheets carry the first. Add a column with each student’s id (the Roster screen shows them) '
        + 'and choose the file again.');
    } else if (g.reconcile.noId.length) {
      const rows = g.reconcile.noId.map((e) => e.row.row);
      refuse('reimport_row_no_id', rows, '', rowWords(rows) + (rows.length === 1 ? ' has' : ' have') + ' no id, and '
        + has + '. A row with no id cannot be matched to them: Portfolios will not guess from the name, and will '
        + 'not make a new code, because a student already in the class would get a second id. Fill in '
        + (rows.length === 1 ? 'its id' : 'each row’s id') + ': a student already in the class has theirs on the '
        + 'Roster screen, and a new student needs an id of their own.');
    }
  }
  for (const r of plan.rows) {
    const g = groupOf(r);
    if (g) r.className = g.name;
  }

  /* Would this row, with its id cell empty, be given a new code? Yes for a new class, or a class the
     year has with no students yet (the reconcile's `canMint`); no for a class with students, where an
     empty cell is refused (reimport_row_no_id), or a class refused above. One question, asked by the
     id_not_encodable advice below and by codesToMake, so the two cannot disagree (WO-1.14). */
  const emptyCellMints = (r) => {
    const g = groupOf(r);
    return !g || !g.existing || !!(g.reconcile && g.reconcile.canMint);
  };

  /* A row joining a class whose id is already a student's in the year, under ANOTHER name
     (joins_other_name, WO-1.15). The reconcile reads it as that student joining and being renamed, so
     the row's student would take over the other's record, folder and all, and sit on both rosters: the
     id a list numbers its rows with (`1`, `2`, ...) does exactly that. Refused here and not in
     roster-reconcile.js, because a Planbook backup's ids are Planbook's own, and a different name on
     one of them is a rename made in Planbook (roster-planbook.js keeps joining). "Another name" is the
     reconcile's own test, the one that gives the Name change badge (`rename`), so a refusal and a badge
     never disagree about one row. The same name joins: one student, two classes. A rename of a student
     already on this class's roster (`same`) is WO-1.11's, and still allowed. */
  for (const g of groups.values()) {
    if (!g.reconcile) continue;
    for (const e of g.reconcile.entries) {
      if (e.status !== 'joins' || !e.rename) continue;
      const r = e.row;
      const theirs = displayName(e.student) || 'a student with no name';
      const where = e.classNames && e.classNames.length ? ', in ' + listWords(e.classNames.map(quoted)) : ', in no class now';
      refuse('joins_other_name', [r.row], r.id, 'Row ' + r.row + ': the id ' + quoted(r.id) + ' already belongs to '
        + theirs + where + ', but this row names ' + (displayName(r) || 'someone with no name') + '. One id is one '
        + 'student: imported as it is, this row would rename ' + theirs + ', add them to ' + quoted(g.name)
        + ' and file this row’s work into their folder. If this is a different student, give this row its own id'
        + (emptyCellMints(r) ? ', or leave the cell empty for a new code.'
          : '. ' + quoted(g.name) + ' already has students and is matched on each student’s id, so an empty id '
            + 'cell there would be refused.')
        + ' If it is ' + theirs + ' under a new name, change the name in the list for their class first.');
    }
  }

  /* An id that cannot go in a code (qr-spec.md § 1), checked exactly as the cell holds it. Leaving the
     cell empty is offered only where that would make a new code; anywhere else it would be refused too. */
  for (const r of plan.rows) {
    if (!r.id) continue;
    const check = checkStudentId(r.id);
    if (check.ok) continue;
    refuse('id_not_encodable', [r.row], r.id, 'Row ' + r.row + ': the id ' + quoted(r.id) + ' ' + whyNotAnId(check)
      + '. ' + ID_RULE_WORDS + '. ' + (emptyCellMints(r)
        ? 'Fix the id in the spreadsheet, or leave the cell empty for a new code'
        : 'Fix the id in the spreadsheet. ' + quoted(r.className) + ' is already in ' + year + ' and is matched on '
          + 'each student’s id, so an empty id cell there would be refused')
      + '; Portfolios never changes an id to make it fit.');
  }

  /* Two rows with one id, and a row for a NEW class whose id is already a student's in the year
     (roster_id_collision). Compared exactly, as the core compares ids. A row for a class the year
     already has is not a clash: the same id there is the same student (roster-reconcile.js). */
  const withId = plan.rows.filter((r) => r.id);
  for (const clash of findCollisions(withId.map((r) => r.id))) {
    const rows = clash.indexes.map((i) => withId[i].row);
    refuse('roster_id_collision', rows, clash.id, rowWords(rows) + (rows.length === 2 ? ' both' : ' all')
      + ' have the id ' + quoted(clash.id) + '. Two students cannot share an id, because the id is what files each '
      + 'student’s work. Give each row its own id, or leave them empty for new codes.');
  }
  const yearStudents = doc && Array.isArray(doc.students) ? doc.students : [];
  const inYear = new Map(yearStudents.map((s) => [s && s.id, s]));
  for (const r of withId) {
    const g = groupOf(r);
    if (g && g.existing) continue;
    const there = inYear.get(r.id);
    if (!there) continue;
    refuse('roster_id_collision', [r.row], r.id, 'Row ' + r.row + ': the id ' + quoted(r.id)
      + ' already belongs to ' + (displayName(there) || 'a student') + ' in ' + year + '. Two students '
      + 'cannot share an id. Give this row a different id, or leave it empty for a new code.');
  }

  /* A probable id typed by hand, met by the file it replaced (WO-1.15, roster-reconcile.js
     probableIdEdits()): a warning on the class, naming both ids, before anything is saved. */
  for (const g of groups.values()) {
    if (!g.reconcile) continue;
    g.idEdits = probableIdEdits(g.reconcile).map((p) => {
      const who = displayName(p.student) || 'A student with no name';
      return {
        ...p,
        message: who + '’s id was changed by hand to ' + quoted(p.editedId) + '. This file has ' + who + ' under '
          + quoted(p.fileId) + ' (row ' + p.row.row + '), so imported as it is, ' + quoted(p.fileId) + ' is added as a '
          + 'new student with no folder and ' + quoted(p.editedId) + ' is taken off the ' + g.name + ' roster: one '
          + 'student with two records. If ' + quoted(p.fileId) + ' is their old id, put ' + quoted(p.editedId)
          + ' in its place in the file and choose it again. If they are two students with one name, import it.',
      };
    });
  }

  plan.classes = [...groups.values()].map((g) => {
    const c = { name: g.name, count: g.members.length, existing: g.existing };
    if (g.classId) c.classId = g.classId;
    if (g.reconcile) c.reconcile = g.reconcile;
    if (g.idEdits && g.idEdits.length) c.idEdits = g.idEdits;
    return c;
  });

  /* A folder value that is not a Drive folder: named, and not stored. */
  for (const r of plan.rows) {
    if (!r.folderBad) continue;
    plan.folderNotes.push({
      row: r.row, value: r.folderValue,
      message: 'Row ' + r.row + ': ' + quoted(r.folderValue) + ' is not a Drive folder link or folder id, so '
        + 'no folder is stored for ' + (displayName(r) || 'this row') + '. They will show “no folder yet”.',
    });
  }

  plan.refusals.sort((a, b) => a.rows[0] - b.rows[0]);
  /* A code is made only for a row with no id going into a NEW class, or into a class with no students
     yet. A row with no id for a class that has students is refused above, never given a code. */
  plan.codesToMake = plan.rows.filter((r) => !r.id && emptyCellMints(r)).length;
  plan.changes = plan.rows.filter((r) => { const g = groupOf(r); return !g || !g.existing; }).length
    + [...groups.values()].reduce((n, g) => n + (g.reconcile ? g.reconcile.changes : 0), 0);
  plan.ready = !plan.problems.length && !plan.refusals.length && plan.rows.length > 0;
  return plan;
}

/* ── the confirmed act ───────────────────────────────────────────────────── */

/*
  The classes and students a ready plan adds, with every random code DRAWN HERE and nowhere earlier.
  Writes nothing: importRoster() hands the answer to store.update(). Each code is checked against every
  id in the year and in the file, and against the codes drawn before it (randomStudentCode() redraws on
  a clash). `deps` lets a test count the draws; the app passes nothing.

  Returns { classes, students, updates }: the new classes and the new students in them, and, for each
  class already in the year, { plan, codes } for roster-reconcile.js's applyReconcile(). A code is drawn
  for a class already in the year only when it has no students yet (the reconcile's `canMint`); for any
  other, a row with no id was refused by planImport() and never reaches here.
*/
export function buildImport(plan, doc, deps = {}) {
  if (!plan || !plan.ready) throw new Error('buildImport: the plan is not ready to import');
  const studentCode = deps.studentCode || randomStudentCode;
  const recordId = deps.recordId || newId;
  const students = doc && Array.isArray(doc.students) ? doc.students : [];
  const yearClasses = doc && Array.isArray(doc.classes) ? doc.classes : [];

  const taken = new Set(students.map((s) => s && s.id));
  for (const r of plan.rows) if (r.id) taken.add(r.id);
  const takenClasses = new Set(yearClasses.map((c) => c && c.id));

  const byKey = new Map(plan.classes.map((c) => [classNameKey(c.name), c]));
  const classes = [];
  const newByKey = new Map();
  const updates = [];
  const entryOf = new Map();
  for (const c of plan.classes) {
    if (c.existing) {
      const update = { plan: c.reconcile, codes: new Map() };
      updates.push(update);
      for (const e of c.reconcile.entries) entryOf.set(e.row, { entry: e, update });
      continue;
    }
    const id = recordId('c', takenClasses);
    takenClasses.add(id);
    const made = { id, name: c.name, archived: false, roster: [] };
    classes.push(made);
    newByKey.set(classNameKey(c.name), made);
  }

  const added = [];
  for (const r of plan.rows) {
    const target = byKey.get(classNameKey(r.className));
    if (target && target.existing) {
      if (!r.id) {
        const { entry, update } = entryOf.get(r);
        const code = studentCode(taken);
        taken.add(code);
        update.codes.set(entry, code);
      }
      continue;
    }
    let id = r.id;
    let idFrom = 'csv';
    if (!id) {
      id = studentCode(taken);
      taken.add(id);
      idFrom = 'random';
    }
    /* Field by field, never a spread of the row: a student record holds what data-model.md says and
       nothing the reader happened to keep. */
    const student = { id, idFrom, first: r.first, last: r.last };
    if (r.folderId) student.folderId = r.folderId;
    newByKey.get(classNameKey(r.className)).roster.push(id);
    added.push(student);
  }
  return { classes, students: added, updates };
}

/*
  The import: the plan made again against the year as it is NOW (the dialog's copy may be minutes old,
  and a restore or a year switch may have happened under it), and, only if it is ready, the codes drawn,
  the new classes and students added and every class already in the year reconciled, in ONE
  store.update(), so the whole file is one save. On any refusal or open problem nothing is called on the
  store at all: the document, its rev and what is stored are exactly as they were. A file that changes
  nothing (every class it names already matches it exactly) writes nothing either.

  Returns { ok: true, plan, added, updated, unchanged } or { ok: false, plan } (plan null when no year is
  open). `added` is { classes, students } (the new classes and their new students); `updated` is
  applyReconcile()'s answer for each class already in the year; `unchanged` is true when nothing was
  written because there was nothing to change.
*/
export function importRoster(store, file, mapping, className, deps) {
  const doc = store.getDoc();
  if (!doc) return { ok: false, plan: null };
  const plan = planImport(doc, file, mapping, className);
  if (!plan.ready) return { ok: false, plan };
  if (!plan.changes) {
    return { ok: true, plan, added: { classes: [], students: [] }, updated: [], unchanged: true };
  }
  const built = buildImport(plan, doc, deps);
  let updated = [];
  store.update((d) => {
    if (!Array.isArray(d.classes)) d.classes = [];
    if (!Array.isArray(d.students)) d.students = [];
    updated = built.updates.map((u) => applyReconcile(d, u.plan, { idFrom: 'csv', codes: u.codes }));
    d.classes.push(...built.classes);
    d.students.push(...built.students);
  });
  return { ok: true, plan, added: { classes: built.classes, students: built.students }, updated, unchanged: false };
}
