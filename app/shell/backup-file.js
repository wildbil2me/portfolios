/*
  The backup file, as data: what it is called, what is in it, how a file is recognised and checked
  before anything is replaced, what the restore confirmation counts, and when the backup nag is due.
  Pure functions over plain objects and strings, with no DOM, storage, clock or network, so every rule
  here is proved in bare Node (tools/tests/backup.test.mjs). app/shell/backup.js is the screen that
  uses them; app/shell/store.js does the one write a restore makes.

  Lifted from Planbook's src/backup.js (Apache 2.0, same owner): parseBackup()'s order and refusals,
  describe(), hasSomethingToLose(), fileFor() and the nag rule are Planbook's, cut down to this app's
  document. Planbook keeps them in the same file as its DOM; they are split out here for the reason
  year-document.js gives: a file with no DOM in it is one the tests can import whole.

  ── WHY THIS IS THE GATE ──

  Everything Portfolios knows that cannot be rebuilt (which Drive folder is each student's, every
  cover sheet printed, every scan filed) lives in one browser's IndexedDB. iOS evicts that after about
  a week unless the app is installed, and a wiped browser or a dead laptop takes it with no warning. A
  file the teacher holds is the only recovery path that survives all three (WO-1.7, "Why it exists").

  ── BUILD, VALIDATE, THEN SWAP ──

  parseBackup() reads a file into a NEW document, walks it up the migration ladder and checks its
  shape. It never touches the open document or storage, so a refusal at any step leaves this computer
  untouched by construction, and every refusal says so: " Nothing on this computer has been changed."
  (rubricPrint §26). The swap is store.restore(), which writes the new record before it lets go of the
  old one.

  ── RECOGNITION, AND THE ORDER IT RUNS IN ──

  A Planbook year backup is also a JSON year document with `schemaVersion`, `docId`, `year`,
  `classes` and `students`, so a test for "a year document" says yes to both. rubricPrint §26 (and
  §18 before it) learned the order the hard way: check for OUR format first, then for Planbook's, and
  only then call a file unknown. Ours is recognised by its `docId` and by its shape: a `docId`, and
  none of the keys Planbook's newYearDocument() always seeds and this app's never has (PLANBOOK_ONLY).
  A Planbook backup is refused by name, because bringing a Planbook class across is WO-1.12's import,
  a different act from replacing a year. That import (roster-planbook.js) asks the same two questions
  below in the same order, so "which file is this" has one answer in both places.

  Recognition is deliberately loose and validation deliberately precise (rubricPrint §26): a damaged
  Portfolios backup is recognised as ours and then told exactly what is wrong with it, rather than
  sent down a branch that calls it some other app's file.
*/

import { SCHEMA_VERSION, newYearDocument, normalizeYear, migrateDocument } from './year-document.js';
import { checkStudentId } from '../core/logic/ids.js';
import { whyNotAnId, ID_RULE_WORDS } from './roster-csv.js';

/* Every refusal ends with this (rubricPrint §26's words). A teacher who has just been told her backup
   file is no good is one sentence away from believing she has broken the copy she still has. */
export const UNCHANGED = ' Nothing on this computer has been changed.';

/* Seven days, the work order's number, and the same seven as iOS's eviction window: a backup older
   than the window that erases the browser can already be behind what was lost (Planbook). */
export const NAG_AFTER_MS = 7 * 24 * 60 * 60 * 1000;

/* A year here is kilobytes. This is not a limit on Portfolios' own files: it keeps a 2 GB video
   dropped on the target by accident from being read into a string, which on an iPad looks like the app
   freezing (Planbook's number and reason). */
export const MAX_FILE_BYTES = 64 * 1024 * 1024;

/* The keys Planbook's newYearDocument() always writes and this app's never does. One of them present
   means the file is Planbook's, whatever else it holds: Planbook's document will one day carry a
   `portfolios` block too (data-model.md § In Planbook), and it is still Planbook's then. */
export const PLANBOOK_ONLY = ['deviceId', 'letterScale', 'teacher', 'scores', 'attendance'];

/* ── the file ───────────────────────────────────────────────────────────── */

function pad(n) { return String(n).padStart(2, '0'); }

/*
  The name the file is saved under: the year and the date, because a Downloads folder holds a dozen of
  these by June and "which one is October's" is the only question ever asked of it (Planbook).

  NOTHING ELSE GOES IN IT. A file name ends up in the Downloads list, in a Files sheet and, if the file
  is ever attached or uploaded, in somebody else's logs; a year label and a date are not about any
  student (CLAUDE.md § No student data in any web address, which this name is the nearest thing to).

  `note` is a fixed phrase from the code, never data: "before restore" names the copy the restore
  confirmation offers of the year it is about to replace, so it cannot share a name with the backup
  that replaces it.
*/
export function backupFileName(year, now, note) {
  const d = now || new Date();
  return 'Portfolios ' + year + ' backup ' + d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-'
    + pad(d.getDate()) + (note ? ' ' + note : '') + '.json';
}

/* The document as the file's text. Pretty-printed, and worth the bytes: a backup is what a teacher
   opens when everything else has gone wrong, sometimes in a text editor to prove her students are
   still in there, and one long line proves nothing to anybody (Planbook). Nothing is filtered out:
   a backup that left a field behind would restore a record that had quietly lost it. */
export function backupText(doc) {
  return JSON.stringify(doc, null, 2);
}

/* ── recognising and checking a file ────────────────────────────────────── */

function kindOf(value) {
  if (Array.isArray(value)) return 'list';
  if (value === null || value === undefined) return 'nothing';
  return typeof value === 'object' ? 'group' : typeof value;
}

const KIND_WORDS = {
  list: 'a list', group: 'a group of values', string: 'text', number: 'a number',
  boolean: 'a yes/no', nothing: 'nothing at all',
};
function kindWord(kind) { return KIND_WORDS[kind] || 'something unreadable'; }

function isPlainObject(v) { return kindOf(v) === 'group'; }

/* Ours: a `docId`, and none of Planbook's own keys. Asked FIRST (see the header). */
export function isPortfoliosDocument(raw) {
  return isPlainObject(raw) && typeof raw.docId === 'string' && raw.docId !== ''
    && !PLANBOOK_ONLY.some((key) => key in raw);
}

/* Planbook's year backup, by the fingerprint rubricPrint's year.js uses for the same refusal: a
   `docId` and both rosters' arrays. Asked only once isPortfoliosDocument() has said no, so it never
   admits anything; it only lets the refusal name the file correctly. */
export function looksLikePlanbookBackup(raw) {
  return isPlainObject(raw) && typeof raw.docId === 'string'
    && Array.isArray(raw.classes) && Array.isArray(raw.students);
}

/* A refusal, with a `kind` the tests and the screen can tell apart, and the sentence that ends every
   one of them. */
function refuse(kind, message) {
  const e = new Error(message + UNCHANGED);
  e.kind = kind;
  return e;
}

/*
  Read a backup file into a document, or refuse it by name. Returns { doc, applied, dropped }: the
  document, new and never the open one, the migration steps it climbed (empty while the ladder is),
  and how many fields were dropped from inside student records (WO-1.16).

  THE ORDER IS THE DECISION, and each step is Planbook's or rubricPrint's:
    1. empty, then not JSON at all;
    2. not one object (a list, a number);
    3. ours? If not: Planbook's, refused by name; else nobody's we know, refused as not a backup;
    4. its year, which must read as a school year (it is the record's key);
    5. the migration ladder, year-document.js's migrateDocument(), which is the ONE place a newer
       schemaVersion is refused, for a file exactly as for a document already on this computer;
    6. the shape, against what newYearDocument() makes, so this check cannot drift from the document
       it checks. AFTER the ladder, because an older document is legitimately missing what its step
       adds, and checking first would refuse exactly the files migration exists to accept.
    7. the student ids, by the id rules, and no two alike (WO-1.16).

  Unknown extra keys at the top of the document are kept, not stripped: anything extra came from a
  later field or a hand edit, and silently editing a file on the way in is not what "restore" means
  (Planbook). Inside a STUDENT record they are dropped and counted (WO-1.16, below): `dropped` in the
  answer, which the confirmation says.
*/
export function parseBackup(text, fileName) {
  const what = fileName ? '“' + fileName + '”' : 'That file';

  if (typeof text !== 'string' || !text.trim()) {
    throw refuse('empty', what + ' is empty, so there is nothing in it to restore. Choose the backup '
      + 'file Portfolios downloaded: its name starts with “Portfolios”.');
  }

  let raw;
  try {
    raw = JSON.parse(text);
  } catch (e) {
    throw refuse('malformed', what + ' could not be read: it is not a JSON file, or it is a damaged '
      + 'one (' + String(e && e.message ? e.message : e) + '). A Portfolios backup is a JSON file. If '
      + 'this one was edited or cut short, try the original download instead.');
  }

  if (!isPlainObject(raw)) {
    throw refuse('not-portfolios', what + ' holds ' + kindWord(kindOf(raw)) + ', not a Portfolios '
      + 'school year. A Portfolios backup holds one year document.');
  }

  if (!isPortfoliosDocument(raw)) {
    if (looksLikePlanbookBackup(raw)) {
      throw refuse('planbook', what + ' is a Planbook backup, not a Portfolios one. Restoring it '
        + 'here would replace a Portfolios school year with a gradebook. To bring its classes and students '
        + 'across, use Import a class list on the Roster screen and choose this file there: it reads only '
        + 'their names and ids.');
    }
    throw refuse('not-portfolios', what + ' is JSON, but it is not a Portfolios backup: it has no '
      + 'document id (`docId`), which every Portfolios school year carries. Choose the file '
      + 'Portfolios downloaded: its name starts with “Portfolios” and ends in “backup” and a date.');
  }

  if (raw.year === undefined || raw.year === null || raw.year === '') {
    throw refuse('shape', what + ' has no school year in it, so Portfolios cannot tell which year it '
      + 'would replace. Every Portfolios backup names its year, like “2026-2027”.');
  }
  /* Tolerant on the way in, strict on the way out, as the year picker is: the year is the record's
     key, and two spellings of one year would be two records (year-document.js). */
  const year = normalizeYear(raw.year);
  if (!year) {
    throw refuse('shape', what + ' says its school year is “' + String(raw.year) + '”, which is not '
      + 'a school year. It should look like “2026-2027”.');
  }

  /* The ladder refuses a newer schemaVersion, a missing one and a gap, and its words are already the
     teacher's; only the console's `store:` prefix comes off. */
  let migrated;
  try {
    migrated = migrateDocument(raw);
  } catch (e) {
    const newer = typeof raw.schemaVersion === 'number' && raw.schemaVersion > SCHEMA_VERSION;
    throw refuse(newer ? 'newer' : 'shape', what + ': '
      + String(e && e.message ? e.message : e).replace(/^store:\s*/, ''));
  }
  const doc = migrated.doc;
  doc.year = year;

  const template = newYearDocument(year, { uuid: () => 'template', now: () => new Date(0) });
  const missing = [];
  const wrong = [];
  Object.keys(template).forEach((key) => {
    const want = kindOf(template[key]);
    const got = kindOf(doc[key]);
    if (got === 'nothing') missing.push(key);
    else if (got !== want) wrong.push(key + ' holds ' + kindWord(got) + ' where Portfolios expects '
      + kindWord(want));
  });
  /* The block is absent until the core's first write, so it is checked only if it is there. What is
     inside it is the core's shape, which the core migrates itself (data-model.md § In Planbook); the
     shell holds it to being a group and no further. */
  if ('portfolios' in doc && !isPlainObject(doc.portfolios)) {
    wrong.push('portfolios holds ' + kindWord(kindOf(doc.portfolios)) + ' where Portfolios expects '
      + kindWord('group'));
  }
  if (missing.length) {
    throw refuse('shape', what + ' is missing ' + missing.join(', ') + ', so Portfolios cannot treat '
      + 'it as a whole school year. It may be a partial copy, or a file from another app.');
  }
  if (wrong.length) {
    throw refuse('shape', what + ' is not shaped like a Portfolios school year: ' + wrong.join('; ')
      + '.');
  }

  /* Records are objects, never bare values (data-model.md § Conventions), and each has an id: a
     class, student or assignment without one is a record nothing can point at. */
  const bad = [];
  ['classes', 'students', 'assignments'].forEach((key) => {
    const n = doc[key].filter((r) => !isPlainObject(r) || typeof r.id !== 'string' || r.id === '').length;
    if (n) bad.push(n + ' in ' + key);
  });
  if (bad.length) {
    throw refuse('shape', what + ' has entries with no id (' + bad.join(', ') + '), so it is not a '
      + 'whole Portfolios school year. It may have been edited by hand.');
  }

  /* THE ID RULES, ON THE THIRD WAY IN (WO-1.16). data-model.md checks every student id "on import and
     on manual entry", and a restore puts a whole roster in at once: an id that fails qr-spec.md § 1
     could never be printed in a code, and two students sharing one would be filed into each other's
     folders. The first id at fault is named, in the import's words (roster-csv.js, whyNotAnId()). */
  const seen = new Set();
  for (const s of doc.students) {
    const verdict = checkStudentId(s.id);
    if (!verdict.ok) {
      throw refuse('shape', what + ' has a student whose id “' + s.id + '” ' + whyNotAnId(verdict)
        + '. ' + ID_RULE_WORDS + '. It may have been edited by hand.');
    }
    if (seen.has(s.id)) {
      throw refuse('shape', what + ' has 2 students with the id “' + s.id + '”, and an id belongs to '
        + 'one student only: their scans would be filed into one folder. It may have been edited by hand.');
    }
    seen.add(s.id);
  }

  /* FIELDS INSIDE A STUDENT that data-model.md does not name are dropped, and counted for the
     confirmation (WO-1.16). Unlike an unknown key at the top of the document (kept, above): a student
     record is where a hand-edited or foreign file carries what this app must never hold (Planbook's
     student carries accommodations, medical notes and guardians), and nothing reads an unnamed field
     there, so keeping it would only keep it. */
  let dropped = 0;
  for (const s of doc.students) {
    for (const key of Object.keys(s)) {
      if (!STUDENT_FIELDS.includes(key)) { delete s[key]; dropped++; }
    }
  }

  return { doc, applied: migrated.applied, dropped };
}

/* The fields a student record holds (data-model.md § The standalone's year document). */
export const STUDENT_FIELDS = ['id', 'idFrom', 'first', 'last', 'folderId', 'folderName'];

/* ── what a document holds ──────────────────────────────────────────────── */

function count(list) { return Array.isArray(list) ? list.length : 0; }

function blockList(doc, key) {
  const block = doc && isPlainObject(doc.portfolios) ? doc.portfolios : null;
  return block ? count(block[key]) : 0;
}

function foldersIn(doc) {
  return Array.isArray(doc && doc.students)
    ? doc.students.filter((s) => isPlainObject(s) && typeof s.folderId === 'string' && s.folderId).length
    : 0;
}

/*
  The facts the restore confirmation names, for either side, from a document that may never have been
  opened (the stored side is read raw, so it can be one this build would refuse to open). The work
  order's list, exactly: the year, the class and student counts, prints and filings, and the date;
  plus how many students have a Drive folder, because the folder mapping is the one thing on this list
  the teacher could not rebuild from a roster (WO-1.7, "Why it exists"). Counts only, never a name:
  the confirmation may be on a projector.
*/
export function describe(doc) {
  return {
    year: doc && doc.year ? String(doc.year) : '',
    classes: count(doc && doc.classes),
    students: count(doc && doc.students),
    folders: foldersIn(doc),
    assignments: count(doc && doc.assignments),
    prints: blockList(doc, 'prints'),
    filings: blockList(doc, 'filings'),
    updatedAt: doc && typeof doc.updatedAt === 'string' ? doc.updatedAt : '',
    rev: Number(doc && doc.rev) || 0,
  };
}

/*
  "Something to lose", data-model.md's rule word for word: any student, any `folderId`, any print, any
  filing. A new year holds none of them, and nagging about it on day one is how a warning becomes
  wallpaper before there is anything to warn about (Planbook).

  NOT CLASSES OR ASSIGNMENTS ALONE, which is a choice the data model made and this keeps: a class with
  no students and an assignment never printed are each a line typed again in a minute. Any folder
  implies a student, and is listed anyway because the rule lists it.
*/
export function hasSomethingToLose(doc) {
  if (!doc) return false;
  const d = describe(doc);
  return d.students > 0 || d.folders > 0 || d.prints > 0 || d.filings > 0;
}

/*
  Is the nag due? `lastAt` is when a backup of this year was last downloaded from this browser, in ms
  (0 for never). Due when the year holds something to lose AND it has never been downloaded or the
  last download is more than seven days old. A time in the future (a clock set wrong, then put right)
  counts as stale, not as fresh, for the reason install-banner.js gives: the silent failure is the one
  to avoid.
*/
export function nagDue({ doc, lastAt, now }) {
  if (!hasSomethingToLose(doc)) return false;
  if (!lastAt) return true;
  const age = now - lastAt;
  return age < 0 || age > NAG_AFTER_MS;
}

/* ── words ──────────────────────────────────────────────────────────────── */

export function plural(n, one, many) { return n + ' ' + (n === 1 ? one : many); }

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/* A date the teacher can hold against her memory of the week, in the style book's form (VOICE-06:
   `Mar 4, 2026`, `11:48 am`), in this computer's time zone. Written out rather than left to
   toLocaleString, whose form changes with the browser's language and could print `3/4`. */
export function displayDate(value) {
  const t = typeof value === 'number' ? value : Date.parse(value);
  if (!Number.isFinite(t)) return 'an unknown date';
  const d = new Date(t);
  const h = d.getHours();
  return MONTHS[d.getMonth()] + ' ' + d.getDate() + ', ' + d.getFullYear() + ', '
    + (h % 12 || 12) + ':' + pad(d.getMinutes()) + ' ' + (h < 12 ? 'am' : 'pm');
}
