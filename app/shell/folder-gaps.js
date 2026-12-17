/*
  Who has no folder yet (WO-2.7): the students on a class's roster with no portfolio folder, and the words
  the screens say about them. Pure functions over the year document, with no DOM, storage or network, so
  every rule is proved in bare Node (tools/tests/folder-gaps.test.mjs). roster.js draws what this answers,
  in three places: a caution callout on the Roster screen of a class, the same callout on its Print screen,
  and a row per class, with its count, on All classes.

  ONE FUNCTION, SO THE PLACES CANNOT DISAGREE. folderGaps() is the only answer to "who in this class has
  no folder". The Roster screen's callout and its "No folder yet" tile, the Print screen's callout and All
  classes' count all ask it, so a class whose Roster callout names three students cannot show 2 on All
  classes. Phase 3's print asks it too, before printing for anyone in the list: it ASKS, it never blocks
  (phase 2's owner decisions, 2026-12-15). A sheet printed for a student with no folder cannot be
  mis-filed, only not filed yet.

  WHO IS IN THE LIST, AND WHO IS NOT:

    - Every student on the class's CURRENT roster (data-model.md, `classes[].roster`), in roster order,
      whose record has no `folderId` (absent or empty: data-model.md, "absent = no folder yet").
    - A DROPPED student is not: one taken off every roster stays in `students` (rubricPrint §20) and is
      not asked to have a folder, because nobody prints for them (WO-2.7, out of scope). Taken off THIS
      class's roster, they are not on the list this class's screens read, whatever other class they are in.
    - A roster id with NO STUDENT RECORD is not: there is nobody to give a folder to, and the Roster table
      already shows that row as "No student record for this id".
    - An id listed twice on one roster is listed once.

  The function reads the class by id whether or not it is archived; the screens only ever ask about a
  class on the tabs, and All classes' counts are for the classes on the tabs (nav.js visibleClasses()).
*/

import { visibleClasses } from './nav.js';
import { displayName, plural } from './roster-csv.js';

/* The class of that id in the year document, or null. */
function classOf(doc, classId) {
  const classes = doc && Array.isArray(doc.classes) ? doc.classes : [];
  return classes.find((c) => c && c.id === classId) || null;
}

/*
  The students on that class's roster with no folder, in roster order: their student records, as the year
  document holds them (read, never copied or changed). An empty array for a class with none, a class that
  is not in the year, and no year at all.
*/
export function folderGaps(doc, classId) {
  const cls = classOf(doc, classId);
  if (!cls || !Array.isArray(cls.roster)) return [];
  const byId = new Map((Array.isArray(doc.students) ? doc.students : [])
    .filter((s) => s && typeof s.id === 'string').map((s) => [s.id, s]));
  const seen = new Set();
  const out = [];
  for (const id of cls.roster) {
    if (seen.has(id)) continue;
    seen.add(id);
    const s = byId.get(id);
    if (s && !s.folderId) out.push(s);
  }
  return out;
}

/*
  Every class on the tabs (not archived), in tab order, with how many students its roster holds and how
  many of them have no folder: { classId, name, students, gaps }. `gaps` is folderGaps(doc, classId).length,
  so All classes' count is the length of the class's own list. `students` counts the roster's ids once each.
*/
export function classGapCounts(doc) {
  const classes = visibleClasses(doc && Array.isArray(doc.classes) ? doc.classes : []);
  return classes.map((c) => ({
    classId: c.id,
    name: c.name == null ? '' : String(c.name),
    students: Array.isArray(c.roster) ? new Set(c.roster).size : 0,
    gaps: folderGaps(doc, c.id).length,
  }));
}

/* The callout's heading: how many, and where. "1 student in Block A has no folder yet". */
export function gapHeading(count, className) {
  return plural(count, 'student', 'students') + ' in ' + (className || 'this class') + ' '
    + (count === 1 ? 'has' : 'have') + ' no folder yet';
}

/* What the callout's names are: "Last, First" as the Roster table shows them, or "No name". */
export function gapName(student) {
  return displayName(student) || 'No name';
}

/* An All classes row's second line and its badge: { sub, tone, words, symbol }. */
export function gapRowWords(row) {
  if (!row.students) {
    return { sub: 'No students yet', tone: 'badge-neutral', words: 'No students', symbol: '' };
  }
  const n = plural(row.students, 'student', 'students');
  if (!row.gaps) {
    return {
      sub: n + (row.students === 1 ? ', with a folder' : ', each with a folder'),
      tone: 'badge-ok', words: 'All have folders', symbol: '✓',
    };
  }
  return {
    sub: n + ' · ' + row.gaps + ' with no folder yet',
    tone: 'badge-warn', words: row.gaps + ' with no folder', symbol: '⚠',
  };
}
