/*
  The review's changes (WO-4.8): split a section at a page, merge a section into the one before it,
  assign a section to a student, exclude a section. Each takes sections and gives back NEW ones, never
  changing what it was handed, and each keeps every page in exactly one section, so the arithmetic
  (tally.js, WO-4.6) balances after every one. WO-4.13 adds movePages() to this file.

  WHY THEY EXIST. An unresolved range must be assignable by hand, or a late student's unreadable sheet can
  never be filed. And a cover the reader missed outright joins the student before it (read-scan.js step 4)
  under a soft ⚠ Long flag that does not hold it: without a split, two students' pages would be filed as
  one. A split is a proposal and the review is where a person accepts it (rubricPrint docs/decisions.md
  §6), so these are the person's moves; the core only does them exactly, and judges the result by the
  same rules as the scan (quarantine.js, WO-4.5). Nothing here writes anything (core-contract.md § 3:
  "Review … Core writes to the block: Nothing").

  ── THE SECTIONS THESE TAKE ──

  split.js's sections, labelled or not by blank.js (WO-4.4), in page order, each running on from the
  one before:
    { from, to, code: { studentId, assignmentId } | null, issue?, perPage?, assigned?, excluded? }
  with two more issues and three marks that only a person's move puts on a section:
    issue 'split_off'  pages split off by splitAt(), whose they are not said yet. No code
    assigned: true     the code was given by assign(), not read off the page
    excluded: true     exclude(): held, counted as unresolved, never filed. Code and issue are kept
    keptBoth: true     keepBoth() (WO-4.14): the teacher says every copy of this student and assignment
                       in the scan is theirs, so the duplicate hold is lifted (judge() below)
  A section with no code always carries an issue, as split.js's do.

  ── THE CALLS ──

    splitAt(sections, i, page)   → sections: section i cut before `page`. The first part keeps what it
                                   was (its code, issue and marks) and ends at page - 1; the second runs
                                   from `page` to the old end, with no code and the issue 'split_off',
                                   held until it is assigned. `page` is after the section's first page
                                   and no later than its last, so neither part is empty.
    merge(sections, i)           → sections: section i joined to the one before it (i ≥ 1), which keeps
                                   its code, issue and marks and runs on to section i's last page.
                                   "Not a cover" (a cover_unread section that was not a cover) is this.
    assign(section, studentId, assignmentId?)
                                 → ONE section: the same pages, given the code { studentId, assignmentId }
                                   and marked assigned; its issue and an exclusion are gone. The
                                   assignment is `assignmentId`, else the one the section's own code
                                   names; a section with neither is the caller's bug (assignmentFor()
                                   below says which assignment a code-less section is likely for). The
                                   caller puts it back in its place.
    exclude(section)             → ONE section: the same, marked excluded.
    keepBoth(sections, i)        → sections (WO-4.14): "Both are theirs". Every section of section i's
                                   pair (the same student AND assignment) that is not excluded is marked
                                   keptBoth. Section i must be one of two or more such sections, not
                                   excluded, else a RangeError: there is no pair to keep.
    holdBoth(sections, i)        → sections: "Hold again". The mark taken off every section of section
                                   i's pair, excluded ones too, so keepBoth() then holdBoth() gives back
                                   the sections exactly as they were. Section i must have a code.

  WHY KEEP BOTH (WO-4.14). Two sections for one student and assignment are both held duplicate_code
  (WO-4.5), because a reprint, a double-feed and two real submissions look the same to the app
  (rubricPrint §28: the app never picks). A person may decide; this is that decision, and only that: the
  mark is put on by the teacher and never guessed. The mark lives on the sections only: a review writes
  nothing (core-contract.md § 3). splitAt()'s first part and merge()'s joined section keep it, as they
  keep every mark; assign() gives a NEW section and drops it, so a section assigned into or out of a
  pair has to be kept again.

    judge(sections, roster, assignments, prints)
                                 → classify()'s answer for every section (quarantine.js; its arguments
                                   are classify()'s), in the same order. AN ASSIGNED SECTION IS JUDGED BY
                                   WO-4.5'S RULES like any code read off a page: an unknown student
                                   (assign() takes any id) is held, and a known one is still checked for a
                                   folder, for the printed length and for a second section of theirs.
                                   The two hand-made states are held here, each with its own reason,
                                   and are not handed to classify():
                                     'split_off'  split off and not yet assigned
                                     'excluded'   excluded by the teacher; the code, if any, is kept so
                                                  the row can say whose it was
                                   so an excluded section counts in no class norm and is no duplicate of
                                   anyone. An entry carries `assigned: true` or `excluded: true` when its
                                   section did.
                                   KEPT BOTH (WO-4.14): duplicate_code is dropped from a section only when
                                   EVERY non-excluded section of its pair carries keptBoth. A third section
                                   for the pair (a split and an assign) carries no mark, so all of them are
                                   held again until the teacher decides again. Only that reason goes: no
                                   folder, Short or an unknown assignment still holds the section. An entry
                                   whose duplicate hold was lifted carries `keptBoth: true`; one whose
                                   section has the mark and is held as a duplicate anyway does not.
    assignmentFor(sections, i)   → the assignment a section is likely for: its own code's, else the
                                   nearest coded section's before it, else after it, else null. Only
                                   used to say which assignment a hand assignment files under; it is on
                                   the screen in the row's line and file name once assigned. In a scan of
                                   one assignment that is always right; in a scan of more than one, the
                                   neighbour of a section with no code may be the other assignment's, so
                                   there the screen asks (WO-4.15, assignmentsIn() below) and uses this
                                   only for a section with its own code.
    assignmentsIn(sections)      → the assignments the sections' codes name (read off a page, or given by
                                   assign()), each once, in page order of its first section; excluded
                                   sections' codes count, since they are kept. Two or more is a mixed scan
                                   (WO-4.9), where a section with no code of its own is filed under the
                                   assignment the teacher chooses, never one guessed from where it lies
                                   (WO-4.15; rubricPrint §3: a code starts a section, nothing else is
                                   inferred).
    missingFrom(sections, prints, filings, assignmentId)
                                 → the ids of the students printed this assignment (any class), not yet
                                   filed for it, and with no section of theirs for it in these sections,
                                   in print order. The students a cover seen but not read is most
                                   likely to be (WO-4.8: "the students missing from this scan first").

  Anything not in these shapes (sections not an array, not contiguous, an index or page out of range, an
  empty student id) is a bug and throws a TypeError or a RangeError (core-contract.md § 4). The inputs are
  never changed: every section handed back is a new object.

  Pure: no DOM, storage, network or library (tools/check-core.mjs). Tested in tools/tests/review.test.mjs.
*/

import { classify } from './quarantine.js';

/* The reasons only a person's move gives, held here rather than by classify(). */
export const HAND_REASONS = Object.freeze(['split_off', 'excluded']);

const isArray = Array.isArray;

/* A section, copied: never the same object, nor the same code or perPage. */
function copy(s) {
  const out = { from: s.from, to: s.to, code: s.code ? { studentId: s.code.studentId, assignmentId: s.code.assignmentId } : null };
  if ('issue' in s) out.issue = s.issue;
  if (s.assigned === true) out.assigned = true;
  if (s.excluded === true) out.excluded = true;
  if (s.keptBoth === true) out.keptBoth = true;
  if (isArray(s.perPage)) out.perPage = s.perPage.map((p) => ({ ...p }));
  return out;
}

function checkSection(s, label) {
  if (!s || typeof s !== 'object' || !Number.isInteger(s.from) || !Number.isInteger(s.to) || s.from > s.to) {
    throw new TypeError(`${label}: from and to are page numbers, from <= to`);
  }
  if (s.code !== null && (typeof s.code !== 'object' || typeof s.code.studentId !== 'string'
    || typeof s.code.assignmentId !== 'string')) {
    throw new TypeError(`${label}: code is { studentId, assignmentId } or null`);
  }
  if (s.code === null && typeof s.issue !== 'string') {
    throw new TypeError(`${label}: a section with no code carries an issue`);
  }
  if ('perPage' in s && (!isArray(s.perPage) || s.perPage.length !== s.to - s.from + 1)) {
    throw new TypeError(`${label}: perPage has one entry per page, from ${s.from} to ${s.to}`);
  }
}

/* Sections in page order, each starting where the one before ended. */
function checkSections(sections) {
  if (!isArray(sections)) throw new TypeError(`sections are an array, not ${typeof sections}`);
  sections.forEach((s, k) => {
    checkSection(s, `section ${k + 1}`);
    if (k > 0 && s.from !== sections[k - 1].to + 1) {
      throw new TypeError(`section ${k + 1}: starts at page ${s.from}, not ${sections[k - 1].to + 1}, where the one before ended`);
    }
  });
}

function checkIndex(sections, i, least) {
  if (!Number.isInteger(i) || i < least || i >= sections.length) {
    throw new RangeError(`no section ${i} to change among ${sections.length}${least ? ' (the first has none before it)' : ''}`);
  }
}

/* Section i cut before `page`: the first part as it was, the rest split off, held until assigned. */
export function splitAt(sections, i, page) {
  checkSections(sections);
  checkIndex(sections, i, 0);
  const s = sections[i];
  if (!Number.isInteger(page) || page <= s.from || page > s.to) {
    throw new RangeError(`page ${page} cannot start a new section inside pages ${s.from}–${s.to}: it must be after the first and no later than the last`);
  }
  const head = copy(s);
  head.to = page - 1;
  const tail = { from: page, to: s.to, code: null, issue: 'split_off' };
  if (head.perPage) {
    tail.perPage = head.perPage.slice(page - s.from);
    head.perPage = head.perPage.slice(0, page - s.from);
  }
  return [...sections.slice(0, i).map(copy), head, tail, ...sections.slice(i + 1).map(copy)];
}

/* Section i joined to the one before it, which keeps what it was and runs on to section i's last page. */
export function merge(sections, i) {
  checkSections(sections);
  checkIndex(sections, i, 1);
  const before = sections[i - 1];
  const s = sections[i];
  if (isArray(before.perPage) !== isArray(s.perPage)) {
    throw new TypeError(`sections ${i} and ${i + 1}: both are labelled page by page, or neither is`);
  }
  const joined = copy(before);
  joined.to = s.to;
  if (joined.perPage) joined.perPage = joined.perPage.concat(s.perPage.map((p) => ({ ...p })));
  return [...sections.slice(0, i - 1).map(copy), joined, ...sections.slice(i + 1).map(copy)];
}

/* The same pages, given to a student. */
export function assign(section, studentId, assignmentId) {
  checkSection(section, 'the section');
  if (typeof studentId !== 'string' || studentId === '') throw new TypeError('a section is assigned to a student id, a non-empty string');
  const a = assignmentId === undefined || assignmentId === null ? (section.code ? section.code.assignmentId : null) : assignmentId;
  if (typeof a !== 'string' || a === '') {
    throw new TypeError(`pages ${section.from}–${section.to}: no assignment to assign them under; hand one in`);
  }
  const out = { from: section.from, to: section.to, code: { studentId, assignmentId: a }, assigned: true };
  if (isArray(section.perPage)) out.perPage = section.perPage.map((p) => ({ ...p }));
  return out;
}

/* The same pages, held and never filed. */
export function exclude(section) {
  checkSection(section, 'the section');
  const out = copy(section);
  out.excluded = true;
  return out;
}

/* The places of the sections judged as one pair with section i: the same student and assignment, not
   excluded, not split off (a split-off section has no code). Excluded ones too when `withExcluded`. */
const pairOf = (sections, i, withExcluded) => {
  const c = sections[i].code;
  const out = [];
  sections.forEach((s, k) => {
    if (!s.code || s.code.studentId !== c.studentId || s.code.assignmentId !== c.assignmentId) return;
    if (s.excluded === true && !withExcluded) return;
    out.push(k);
  });
  return out;
};

/* "Both are theirs": every non-excluded section of section i's pair marked keptBoth. */
export function keepBoth(sections, i) {
  checkSections(sections);
  checkIndex(sections, i, 0);
  const s = sections[i];
  if (!s.code || s.excluded === true) {
    throw new RangeError(`section ${i}: ${s.code ? 'excluded' : 'nobody\'s yet'}, so it is one of no pair to keep`);
  }
  const pair = new Set(pairOf(sections, i, false));
  if (pair.size < 2) throw new RangeError(`section ${i}: the only section of its student and assignment here, so there is no pair to keep`);
  return sections.map((x, k) => {
    const out = copy(x);
    if (pair.has(k)) out.keptBoth = true;
    return out;
  });
}

/* "Hold again": the mark taken off every section of section i's pair, excluded ones too. */
export function holdBoth(sections, i) {
  checkSections(sections);
  checkIndex(sections, i, 0);
  if (!sections[i].code) throw new RangeError(`section ${i}: nobody's yet, so it is one of no pair`);
  const pair = new Set(pairOf(sections, i, true));
  return sections.map((x, k) => {
    const out = copy(x);
    if (pair.has(k)) delete out.keptBoth;
    return out;
  });
}

/* What a hand-made state is judged as: held, by its own reason, with nothing else to say. */
function held(s, reason) {
  const out = {
    from: s.from, to: s.to, pages: s.to - s.from + 1,
    code: s.code ? { studentId: s.code.studentId, assignmentId: s.code.assignmentId } : null,
    status: 'unresolved', reasons: [reason], flags: [], printed: null, norm: null, reason,
  };
  if (isArray(s.perPage)) out.perPage = s.perPage.map((p) => ({ ...p }));
  return out;
}

/* Every section judged: classify() for those it knows, the hand-made states held by their reason. */
export function judge(sections, roster, assignments, prints) {
  checkSections(sections);
  const hand = (s) => s.excluded === true || s.issue === 'split_off';
  const plain = [];
  for (const s of sections) {
    if (hand(s)) continue;
    const c = copy(s);
    delete c.assigned;
    delete c.keptBoth;
    plain.push(c);
  }
  const judged = classify(plain, roster, assignments, prints);
  /* The pairs every one of whose sections the teacher kept (WO-4.14): judged here, among the sections
     classify() saw, so an excluded or split-off one never counts either way. */
  const key = (c) => JSON.stringify([c.studentId, c.assignmentId]);
  const unkept = new Set();
  for (const s of sections) if (!hand(s) && s.code && s.keptBoth !== true) unkept.add(key(s.code));
  let k = 0;
  return sections.map((s) => {
    if (s.excluded === true) return { ...held(s, 'excluded'), excluded: true };
    if (s.issue === 'split_off') return held(s, 'split_off');
    const out = judged[k++];
    if (s.assigned === true) out.assigned = true;
    if (s.keptBoth === true && out.reasons.includes('duplicate_code') && !unkept.has(key(s.code))) {
      out.reasons = out.reasons.filter((r) => r !== 'duplicate_code');
      if (out.reasons.length) out.reason = out.reasons[0];
      else { out.status = 'ready'; delete out.reason; }
      out.keptBoth = true;
    }
    return out;
  });
}

/* The assignment a section is likely for: its own, else the nearest coded section's before, then after. */
export function assignmentFor(sections, i) {
  checkSections(sections);
  checkIndex(sections, i, 0);
  if (sections[i].code) return sections[i].code.assignmentId;
  for (let k = i - 1; k >= 0; k--) if (sections[k].code) return sections[k].code.assignmentId;
  for (let k = i + 1; k < sections.length; k++) if (sections[k].code) return sections[k].code.assignmentId;
  return null;
}

/* The assignments the sections' codes name, each once, in page order: two or more is a mixed scan (WO-4.15). */
export function assignmentsIn(sections) {
  checkSections(sections);
  const out = [];
  for (const s of sections) if (s.code && !out.includes(s.code.assignmentId)) out.push(s.code.assignmentId);
  return out;
}

/* The students printed this assignment, not filed for it, with no section of theirs for it here. */
export function missingFrom(sections, prints, filings, assignmentId) {
  checkSections(sections);
  if (!isArray(prints)) throw new TypeError(`prints are an array, not ${typeof prints}`);
  if (!isArray(filings)) throw new TypeError(`filings are an array, not ${typeof filings}`);
  if (typeof assignmentId !== 'string') return [];
  const filed = new Set(filings.filter((f) => f && f.assignmentId === assignmentId).map((f) => f.studentId));
  const here = new Set(sections.filter((s) => s.code && s.code.assignmentId === assignmentId).map((s) => s.code.studentId));
  const out = [];
  for (const job of prints) {
    if (!job || job.assignmentId !== assignmentId || !isArray(job.copies)) continue;
    for (const c of job.copies) {
      const id = c && c.studentId;
      if (typeof id !== 'string' || out.includes(id) || filed.has(id) || here.has(id)) continue;
      out.push(id);
    }
  }
  return out;
}
