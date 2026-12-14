/*
  The standalone's year document, as data: its shape, its school-year labels and its migration
  ladder. Pure functions over plain objects, with no IndexedDB, DOM, timer or storage in sight, so
  every rule here is proved in bare Node (tools/tests/store.test.mjs). app/shell/store.js keeps the
  document and saves it; this file only says what one is.

  Lifted from Planbook's src/store.js (Apache 2.0, same owner): newYearDocument(), currentSchoolYear(),
  normalizeYear(), MIGRATIONS and migrateDocument() are Planbook's, cut down to this app's document,
  and localStamp() is Planbook's src/log.js. Planbook keeps them in store.js; they are split out here
  only because Node has no IndexedDB, and a file with none of it is one the tests can import whole.

  This is shell code, not core (docs/core-contract.md § 5). The core never sees this document: it is
  handed a roster snapshot and a two-function store (§ 2a, § 2c), and the `portfolios` block inside the
  document is the core's, absent until its first write.
*/

/* The document's own shape version (data-model.md: `schemaVersion: 1`). Not the IndexedDB version,
   which only changes when the object stores do, and not the core block's `v`, which the core migrates
   itself (data-model.md § In Planbook). */
export const SCHEMA_VERSION = 1;

/* Planbook's localStamp() (src/log.js): local ISO with its offset, `2026-12-14T08:40:00-05:00`,
   never a `Z` (data-model.md § Conventions). Planbook's store stamps `updatedAt` with toISOString();
   this one does not, because this app's data model says every timestamp is local. */
export function localStamp(now) {
  const d = now || new Date();
  const pad = (n) => String(n).padStart(2, '0');
  const offset = -d.getTimezoneOffset();
  const sign = offset < 0 ? '-' : '+';
  const abs = Math.abs(offset);
  return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate())
    + 'T' + pad(d.getHours()) + ':' + pad(d.getMinutes()) + ':' + pad(d.getSeconds())
    + sign + pad(Math.floor(abs / 60)) + ':' + pad(abs % 60);
}

/*
  A valid, empty year document: exactly data-model.md § The standalone's year document, and nothing
  Planbook's has that this one does not need (no deviceId, no teacher, no grades).

  THE THREE COLLECTIONS ARE PRESENT AND EMPTY; THE BLOCK IS ABSENT. Planbook's rule for collections
  (a screen that has to check whether `students` exists will one day forget) and its "never seeded"
  rule for a block that belongs to someone else (data-model.md: "the block itself is absent until its
  first write"). `portfolios` is the core's; the store's update(fn) creates it on the core's first
  write, and not a moment before.

  `rev: 0` means "never written": the first save makes the stored document rev 1, so a document's rev
  is the number of saves behind it (Planbook). `docId` is a uuid, stable for the year, handed in so
  the tests can pin it; so is the clock.
*/
export function newYearDocument(year, { uuid, now } = {}) {
  return {
    schemaVersion: SCHEMA_VERSION,
    docId: uuid ? uuid() : randomUuid(),
    year: year,
    rev: 0,
    updatedAt: localStamp(now ? now() : new Date()),
    classes: [],
    students: [],
    assignments: [],
  };
}

/* Planbook's fallback for a context without randomUUID (a mis-served copy fails at the store, not at
   boot). Portfolios is always served over https or localhost, where randomUUID exists. */
function randomUuid() {
  if (globalThis.crypto && globalThis.crypto.randomUUID) return globalThis.crypto.randomUUID();
  const bytes = new Uint8Array(16);
  globalThis.crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

/* ── school years ─────────────────────────────────────────────────────────── */

/*
  THE CURRENT SCHOOL YEAR, AND THE RULE IS PLANBOOK'S: IT ROLLS OVER ON 1 JULY. From 1 July to 30 June
  the school year is the one that starts in that autumn: on 30 June 2027 it is still 2026-2027, on
  1 July 2027 it is 2027-2028. A US school year ends in June and the next one is prepared over the
  summer, so July is the first month in which "this year" means the coming one.

  It is a guess, and a cheap one to get wrong: it only decides which year a first launch creates and
  which year the picker offers to start. The teacher can start the next one any time from the year
  picker, and a year is never opened behind her back once she has one.
*/
export function currentSchoolYear(now = new Date()) {
  const start = now.getMonth() >= 6 ? now.getFullYear() : now.getFullYear() - 1;
  return start + '-' + (start + 1);
}

/* Planbook's normalizeYear(), strict on the way out because the label is the object store's key and
   two spellings of one year would be two documents. Tolerant on the way in (`2026-27`, `2026/2027`,
   an en dash, a bare `2026`). Returns null when it cannot tell what was meant. */
export function normalizeYear(input) {
  const raw = String(input == null ? '' : input).trim();
  const pair = raw.match(/^(\d{4})\s*[-–—/ ]\s*(\d{2}|\d{4})$/);
  if (pair) {
    const start = Number(pair[1]);
    const end = pair[2].length === 2 ? Number(String(start).slice(0, 2) + pair[2]) : Number(pair[2]);
    if (end !== start + 1) return null;
    return start + '-' + end;
  }
  const single = raw.match(/^(\d{4})$/);
  if (single) return Number(single[1]) + '-' + (Number(single[1]) + 1);
  return null;
}

/* `2026-2027` → `2027-2028`. Null for anything normalizeYear() cannot read. */
export function nextSchoolYear(year) {
  const label = normalizeYear(year);
  if (!label) return null;
  const start = Number(label.slice(0, 4)) + 1;
  return start + '-' + (start + 1);
}

/*
  WHICH YEAR THE PICKER OFFERS TO START, given the years already on this device. The work order's
  words are "open the current school year, create the next one", and the picker offers one button,
  never a free-text field:

    - the CURRENT school year, if it is not on the device yet: the August after a year on the iPad,
      before anyone has started the new one, the year she needs is this one, not the one after it;
    - otherwise the NEXT one, so it can be set up over the summer;
    - otherwise nothing: both are already here, and a year further ahead is not something a teacher
      prepares for.

  Pure, so the rule is tested without a clock or a database.
*/
export function yearToOffer(years, now = new Date()) {
  const have = new Set(Array.isArray(years) ? years : []);
  const current = currentSchoolYear(now);
  if (!have.has(current)) return current;
  const next = nextSchoolYear(current);
  return have.has(next) ? null : next;
}

/*
  WHICH YEAR A LAUNCH OPENS. The one the teacher last had open on this browser, if it is still here;
  else the current school year, if it is here; else the newest year on the device. `null` means the
  device holds no year at all, and the store creates the current one (the first launch).

  A year the teacher did not choose is never opened in place of one she did: in August 2027 a teacher
  still finishing 2026-2027's grades reopens 2026-2027 until she switches. The remembered year is a UI
  preference (app/shell/prefs.js, `openYear`), a fact about this browser, not about a student.
*/
export function yearToOpen(years, remembered, now = new Date()) {
  const list = Array.isArray(years) ? years.slice().sort() : [];
  if (!list.length) return null;
  if (remembered && list.includes(remembered)) return remembered;
  const current = currentSchoolYear(now);
  if (list.includes(current)) return current;
  return list[list.length - 1];
}

/* ── migration ────────────────────────────────────────────────────────────── */

/*
  THE LADDER, EMPTY, AND PRESENT SO THAT THE FIRST MIGRATION IS ONE ENTRY AND NOT A REFACTOR (Planbook's
  MIGRATIONS, whose first two entries each changed nothing in the walk below). Keyed by the
  schemaVersion a step upgrades FROM: `MIGRATIONS[1]` turns a version-1 document into a version-2 one.
  A step receives the document, mutates or replaces it, and returns it. It never touches
  schemaVersion; the walk owns that. When the first step lands, SCHEMA_VERSION goes to 2 with it.

  The core's block is not migrated here: its `v` is the core's to climb (data-model.md § In Planbook),
  so a core change never needs a bump of this document.
*/
export const MIGRATIONS = {};

/*
  Walks a document up to `target`. Planbook's three refusals, each because the alternative loses data
  without a word:

    - a document with no schemaVersion is refused: this app will not guess at the shape of a record;
    - a document from a NEWER build is refused, not downgraded: saving it back would drop whatever the
      newer build added;
    - a gap in the ladder is refused, not skipped.

  A document already at `target` is returned untouched. `ladder` and `target` are parameters only so
  the tests can prove a step runs while the real ladder is still empty.
*/
export function migrateDocument(doc, ladder = MIGRATIONS, target = SCHEMA_VERSION) {
  const from = doc && doc.schemaVersion;
  if (typeof from !== 'number' || !Number.isFinite(from)) {
    throw new Error('store: this document has no schemaVersion, so it cannot be placed. '
      + 'Portfolios will not guess at the shape of a record.');
  }
  if (from > target) {
    throw new Error('store: the document for ' + doc.year + ' was written by a newer version of '
      + 'Portfolios (schema ' + from + ', this build reads ' + target + '). Update Portfolios and '
      + 'open it again: loading it here would drop whatever the newer version added.');
  }
  const applied = [];
  let out = doc;
  let v = from;
  while (v < target) {
    const step = ladder[v];
    if (typeof step !== 'function') {
      throw new Error('store: no migration from schema ' + v + ' to ' + (v + 1)
        + '. The document has not been changed.');
    }
    out = step(out) || out;
    v += 1;
    out.schemaVersion = v;
    applied.push((v - 1) + '→' + v);
  }
  return { doc: out, applied };
}
