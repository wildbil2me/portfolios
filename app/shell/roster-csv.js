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
  qr-spec.md § 1), `roster_id_collision` (two rows with one id, or a row whose id is already a student's
  in the year), `row_no_name`, `row_no_class`, and `class_exists` (re-importing over a class that exists
  is WO-1.11's reconcile, not built yet, so it is refused rather than half-done). One refusal blocks the
  whole file: importRoster() writes nothing unless planImport() found nothing to refuse. A partial
  import is a class with students missing that nobody notices until a sheet will not print.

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
   id; the id rule is anchored so `Student Name` and `Class ID` are not ids. */
const RULES = [
  ['folder', /folder|portfolio|drive/i],
  ['id', /^\s*(student\s*)?(id|number|no\.?|code)\s*$/i],
  ['name', /^\s*last\s*,\s*first\s*$|^\s*(full|student)\s*name\s*$|^\s*name\s*$|^\s*student\s*$/i],
  ['last', /^\s*(last|surname|family)[\s_-]*(name)?\s*$/i],
  ['first', /^\s*(first|given)[\s_-]*(name)?\s*$/i],
  ['class', /class|period|section|hour|block|course/i],
];

/* A Drive id, as it appears in a folder link: letters, digits, `-` and `_`. Drive's ids run from 19
   characters (a shared drive) to 33 (a folder made today) and 28 (an older one); the floor keeps a
   word typed in the column ("Portfolio", "pending") from being taken for one. */
const DRIVE_ID = /^[A-Za-z0-9_-]{19,100}$/;

/* ── small words ─────────────────────────────────────────────────────────── */

export function plural(n, one, many) { return n + ' ' + (n === 1 ? one : many); }

/* "Row 4", "Rows 3 and 9", "Rows 3, 9 and 12". */
export function rowWords(rows) {
  const list = rows.slice();
  if (list.length === 1) return 'Row ' + list[0];
  return 'Rows ' + list.slice(0, -1).join(', ') + ' and ' + list[list.length - 1];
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

function classKey(name) { return String(name || '').trim().toLowerCase(); }

/* ── the file ────────────────────────────────────────────────────────────── */

/*
  The file, before any column is matched. Returns { ok: true, headers, rows } with `rows` the
  non-blank rows under the header as { row, cells } (`row` is the spreadsheet's row number), or
  { ok: false, message }. A blank row is decoration and is skipped, keeping every other row's number.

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
                  will be made
    classes       the classes the file makes, in order of first appearance: { name, count }
    refusals      { code, rows, id, message }: the file cannot be imported until each is fixed in it
    folderNotes   { row, value, message }: a folder value that is not a Drive folder, named and not stored
    idHeader      the header of the column read as the id, or ''
    codesToMake   how many rows get a random code
    ready         true when there is nothing to choose and nothing to refuse

  `className` is the class the teacher named, used only when no column is read as the class.
*/
export function planImport(doc, file, mapping, className) {
  const year = doc && doc.year ? doc.year : 'this school year';
  const headers = file.headers;
  const problems = checkMapping(mapping, headers);
  const col = (f) => mapping.indexOf(f);
  const classCol = col('class');
  const typedClass = String(className == null ? '' : className).trim();
  if (classCol < 0 && !typedClass) {
    problems.push({
      code: 'class_name_missing',
      message: 'This file has no class column, so name the class it is for.',
    });
  }

  const plan = {
    problems, rows: [], classes: [], refusals: [], folderNotes: [],
    idHeader: col('id') >= 0 ? headers[col('id')] : '', codesToMake: 0, ready: false,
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

  /* An id that cannot go in a code (qr-spec.md § 1), checked exactly as the cell holds it. */
  for (const r of plan.rows) {
    if (!r.id) continue;
    const check = checkStudentId(r.id);
    if (check.ok) continue;
    refuse('id_not_encodable', [r.row], r.id, 'Row ' + r.row + ': the id ' + quoted(r.id) + ' ' + whyNotAnId(check)
      + '. ' + ID_RULE_WORDS + '. Fix the id in '
      + 'the spreadsheet, or leave the cell empty for a new code; Portfolios never changes an id to make it fit.');
  }

  /* Two rows with one id, and a row whose id is already a student's in the year (roster_id_collision).
     Compared exactly, as the core compares ids. */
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
    const there = inYear.get(r.id);
    if (!there) continue;
    refuse('roster_id_collision', [r.row], r.id, 'Row ' + r.row + ': the id ' + quoted(r.id)
      + ' already belongs to ' + (displayName(there) || 'a student') + ' in ' + year + '. Two students '
      + 'cannot share an id. Give this row a different id, or leave it empty for a new code.');
  }

  /* The classes the file makes, and any that is already in the year. Adding to a class that exists is
     WO-1.11's reconcile, so it is refused here, not half-done. */
  const yearClasses = doc && Array.isArray(doc.classes) ? doc.classes : [];
  const byName = new Map();
  for (const r of plan.rows) {
    if (!r.className) continue;
    if (!byName.has(r.className)) byName.set(r.className, { name: r.className, count: 0, rows: [] });
    const c = byName.get(r.className);
    c.count++;
    c.rows.push(r.row);
  }
  for (const c of byName.values()) {
    if (yearClasses.some((y) => y && classKey(y.name) === classKey(c.name))) {
      refuse('class_exists', c.rows, '', quoted(c.name) + ' is already a class in ' + year + ', and '
        + plural(c.count, 'row', 'rows') + ' of this file would go into it. Adding students to a class that '
        + 'already exists is not built yet, so this file cannot be imported as it is. Use a class name '
        + 'that is not in the year yet.');
    }
  }
  plan.classes = [...byName.values()].map(({ name, count }) => ({ name, count }));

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
  plan.codesToMake = plan.rows.filter((r) => !r.id).length;
  plan.ready = !plan.problems.length && !plan.refusals.length && plan.rows.length > 0;
  return plan;
}

/* ── the confirmed act ───────────────────────────────────────────────────── */

/*
  The classes and students a ready plan adds, with every random code DRAWN HERE and nowhere earlier.
  Writes nothing: importRoster() hands the answer to store.update(). Each code is checked against every
  id in the year and in the file, and against the codes drawn before it (randomStudentCode() redraws on
  a clash). `deps` lets a test count the draws; the app passes nothing.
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

  const classes = plan.classes.map((c) => {
    const id = recordId('c', takenClasses);
    takenClasses.add(id);
    return { id, name: c.name, archived: false, roster: [] };
  });
  const classByName = new Map(classes.map((c) => [c.name, c]));

  const added = plan.rows.map((r) => {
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
    classByName.get(r.className).roster.push(id);
    return student;
  });
  return { classes, students: added };
}

/*
  The import: the plan made again against the year as it is NOW (the dialog's copy may be minutes old,
  and a restore or a year switch may have happened under it), and, only if it is ready, the codes drawn
  and the classes and students added in ONE store.update(), so the whole file is one save. On any
  refusal or open problem nothing is called on the store at all: the document, its rev and what is
  stored are exactly as they were.

  Returns { ok: true, plan, added } or { ok: false, plan } (plan null when no year is open).
*/
export function importRoster(store, file, mapping, className, deps) {
  const doc = store.getDoc();
  if (!doc) return { ok: false, plan: null };
  const plan = planImport(doc, file, mapping, className);
  if (!plan.ready) return { ok: false, plan };
  const added = buildImport(plan, doc, deps);
  store.update((d) => {
    if (!Array.isArray(d.classes)) d.classes = [];
    if (!Array.isArray(d.students)) d.students = [];
    d.classes.push(...added.classes);
    d.students.push(...added.students);
  });
  return { ok: true, plan, added };
}
