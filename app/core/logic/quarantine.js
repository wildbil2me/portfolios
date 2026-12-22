/*
  Quarantine, don't refuse (WO-4.5): each section of a split judged READY to file or held as
  UNRESOLVED, with the reason by name. The run always finishes (phase 4's rule 3; DESIGN.md § Splitting
  rules): every clean section is ready, every unsure one is held and shown by its page range, and nothing
  held is filed until a person says whose it is (WO-4.8). One absent student holds nothing back: an absent
  student is Tuesday, not a defect.

  It reads the sections split.js made and changes none of their pages. It writes nothing and decides
  nothing for the teacher: a split is a proposal (rubricPrint §6, core-contract.md § 3).

  WHERE THIS COMES FROM. The work order cites "rubricPrint §28"; rubricPrint's docs/decisions.md has no
  §28 (it runs §1–§12). What rubricPrint actually does is in tools/lib/packets.mjs, lifted here:
  `leading_pages`, `unreadable_payload` and `unknown_student` as named issues; `duplicate_code` held and
  never merged, "because one of them may be a misread of someone else's code"; and the swallowed-neighbour
  test on length (below). What rubricPrint did NOT do is quarantine: on a missing student it wrote nothing
  at all (decisions.md §6 corollary, README "When a student is missing, nothing is written"). This file is
  the reversal the work order's "Why it exists" records, and is decided here, not lifted.

  ── THE CALL ──

    classify(sections, roster, assignments, prints)

  sections     splitPages()'s answer (split.js): [{ from, to, code: { studentId, assignmentId } | null,
               issue? }], in page order, or the same labelled by blank.js's labelBlanks() (WO-4.4),
               which adds `perPage`.
  roster       the roster snapshot (core-contract.md § 2a): { classes, students: [{ id, first, last,
               folderId }] }. `students` INCLUDES DROPPED STUDENTS, so only `students` is read: a student
               is unknown when their id is in it nowhere, never when they are on no current class.
               `classes` is not read. `folderId` null, absent or '' is "no folder".
  assignments  the assignments the shell knows: [{ id, title }] (core-contract.md § 2b's shape, a list of
               them). Only `id` is read. A code naming none of them is `unknown_assignment`.
  prints       the block's `prints` (data-model.md § The block): [{ id, at, assignmentId, classId, pages,
               padded?, copies: [{ studentId }], reprintOf? }]. Read for the printed page count and for
               who was printed and is missing from the scan. [] when nothing was printed.

    → one entry per section, in the same order, each a new plain object:
        { from, to, pages, code, status, reasons, flags, printed, norm, reason?, swallowed?, perPage? }

        from, to, code  as split.js gave them (code copied, never the same object)
        pages           to - from + 1, every page, blank or not
        perPage         only when the section had it (labelBlanks()): copied, one entry per page with
                        `blank: true` where the page looks blank. Carried for the review to show, and
                        read by nothing here: a blank page counts as a page in every rule below, and
                        no judgement changes with blank detection on or off (WO-4.4).
        status          'ready' | 'unresolved'; ready exactly when `reasons` is empty
        reasons         every reason that holds, in REASONS order below; [] on a ready section
        reason          only on an unresolved section: reasons[0], the one the run record keeps
                        (data-model.md § Runs, `unresolved: [{ pages, reason }]`)
        flags           soft flags, which never hold a section: [], ['longer_than_norm'], or
                        ['longer_than_norm', 'may_hold_missing']
        printed         the printed minimum this section is held to (below), or null when the student
                        and assignment have no print record
        norm            the class norm for this section's assignment in this scan, or null (below)
        swallowed       only with `may_hold_missing`: the ids of the printed students who may be inside
                        it, in print order

  ── THE REASONS, AND WHICH WINS ──

  All that hold are kept, so the review shows every fix at once; `reason` is the first of them in this
  order. Who the pages belong to comes first (nothing else can be fixed until it is known), then whether
  they are all there, then where they go:

    leading_pages        the pages before the first code (split.js)
    unknown_format       `from` carries PF + a format this build does not know (split.js)
    unreadable_payload   `from` carries a PF1|… that breaks qr-spec.md § 1 (split.js)
    cover_unread         `from` is a page the reader saw a QR code's finder squares on but could not
                         decode: a cover whose code was defaced (WO-4.12, split.js). Held as
                         unreadable_payload is; its own name because the review shows that page's name
                         block for the teacher to confirm whose it is (WO-4.8)
    unknown_student      the code's student is not in roster.students at all, dropped included. A
                         student from another year's document is simply not in this year's `students`;
                         there is no separate other-year check and no year in the code.
    unknown_assignment   the code's assignment is not in `assignments`
    duplicate_code       the same student AND assignment start more than one section in this scan: every
                         one of them is held, none merged (rubricPrint packets.mjs). The same student on
                         two different assignments is two sheets, not a duplicate.
    suspicious_length    short: fewer pages than printed. Long is never held (below)
    no_folder            the student has no folder now (phase 2's decisions: "a missing folder asks
                         before printing; it never blocks"). Held, with "set their folder" as the fix, not
                         left to fail at upload. Judged only for a student in the roster.

  The first four come from split.js and leave `code` null, so nothing after them can be judged.

  ── LENGTH ──

  SHORT IS FIRM. data-model.md § Prints: `pages` is a minimum, not an expectation. A section with fewer
  pages than `printed` has lost a page, or its next page is a cover whose student's work went elsewhere,
  so it is held.
    - `printed` is the `pages` of the NEWEST print job with this assignment and a copy for this student,
      reprints included (data-model.md § Derived, "pages of the newest such job"): newest by `at` read as
      a moment (Date.parse, so two offsets compare rightly), a tie or an unreadable `at` going to the job
      later in the list, which is the order they were written.
    - A padded copy's minimum is `pages`, NOT pages + 1. The padding blank carries nothing (qr-spec.md
      § 6), and a scanner that skips blank sides, or a student who leaves the blank half-sheet behind,
      loses no work. A firm flag must be certain, so the blank is not counted on.
    - A student with no print record for the assignment has `printed` null and no short check: there is
      no reason for "never printed" in the list, and none is invented here.

  LONG IS SOFT. Students add lined paper, so more than the norm is usually that. `longer_than_norm` is
  put on the section as a flag; it does not hold it.
    - THE CLASS NORM is the median page count of the coded sections for the same assignment in this scan
      (all of them, held ones included), the upper middle one when the count is even: rubricPrint's own
      (packets.mjs, `lengths[floor(n / 2)]`). The median, because a few long sections (lined paper, one
      swallowed neighbour) do not move it, and a mode has ties and no answer for 7, 8, 9. It needs at
      least 3 sections of that assignment (rubricPrint: `packets.length > 2`); with fewer, `norm` is null
      and nothing is long.
    - A section is long when pages > norm.

  SWALLOWED IS SOFT TOO (revised 2026-12-16, owner's call). A cover whose code was never found joins its
  pages to the section before it, which comes back about twice the usual length. A long section also gets
  `may_hold_missing` when both hold:
    1. it is long enough: pages >= 2 × norm and pages > norm + 2 (rubricPrint packets.mjs, lifted as it
       is: "A packet about twice the usual length has usually swallowed the next student, whose code went
       unread"); and
    2. there is a neighbour to swallow: a student printed this assignment in the same class (a print job
       with this assignmentId and a classId shared with a job that printed this section's student) with
       no section of their own for it in this scan. Those are named in `swallowed`.
  It is a flag, not a hold, because from length alone a missed cover and an absent student next to a
  long writer look the same, and an absent student is Tuesday: holding would make the common case cost a
  click on every such run. The review shows the flag and the names, so a real missed cover is split
  there (WO-4.8). The direct signal, a cover recognised without its code being read, is the reader's
  (WO-4.12): such a page starts its own `cover_unread` section, held above, so its pages never reach
  the section before. This guess remains for a cover the reader neither read nor saw. Scoped to the class so that a scan of one block
  is not judged against students of another block who have not handed in yet.

  Anything not in these shapes (sections not an array, a section without page numbers, an `issue` split.js
  never gives, a roster without `students`, assignments or prints not arrays) is a bug and throws a
  TypeError (core-contract.md § 4). The inputs are not changed.

  Pure: no DOM, storage, network or library (tools/check-core.mjs). Tested in tools/tests/quarantine.test.mjs.
*/

/* Every reason, in the order the first one wins. */
export const REASONS = Object.freeze([
  'leading_pages', 'unknown_format', 'unreadable_payload', 'cover_unread',
  'unknown_student', 'unknown_assignment', 'duplicate_code',
  'suspicious_length', 'no_folder',
]);

/* The issues split.js marks a section with. */
const SPLIT_ISSUES = new Set(['leading_pages', 'unknown_format', 'unreadable_payload', 'cover_unread']);

const isArray = Array.isArray;
const pairKey = (studentId, assignmentId) => JSON.stringify([studentId, assignmentId]);

function checkInputs(sections, roster, assignments, prints) {
  if (!isArray(sections)) throw new TypeError(`sections are an array, not ${typeof sections}`);
  sections.forEach((s, i) => {
    if (!s || !Number.isInteger(s.from) || !Number.isInteger(s.to) || s.from > s.to) {
      throw new TypeError(`section ${i + 1}: from and to are page numbers, from <= to`);
    }
    if ('issue' in s && !SPLIT_ISSUES.has(s.issue)) {
      throw new TypeError(`section ${i + 1}: ${JSON.stringify(s.issue)} is not an issue split.js gives`);
    }
    if (s.code !== null && (typeof s.code !== 'object' || typeof s.code.studentId !== 'string'
      || typeof s.code.assignmentId !== 'string')) {
      throw new TypeError(`section ${i + 1}: code is { studentId, assignmentId } or null`);
    }
    if (s.code === null && !('issue' in s)) {
      throw new TypeError(`section ${i + 1}: a section with no code carries split.js's issue`);
    }
    if ('perPage' in s && (!isArray(s.perPage) || s.perPage.length !== s.to - s.from + 1
      || s.perPage.some((p, k) => !p || p.page !== s.from + k))) {
      throw new TypeError(`section ${i + 1}: perPage has one entry per page, from ${s.from} to ${s.to}, in order`);
    }
  });
  if (!roster || !isArray(roster.students)) throw new TypeError('the roster snapshot has a students array');
  if (!isArray(assignments)) throw new TypeError(`assignments are an array, not ${typeof assignments}`);
  if (!isArray(prints)) throw new TypeError(`prints are an array, not ${typeof prints}`);
}

/* The upper median, rubricPrint's: lengths[floor(n / 2)] of the sorted lengths. */
function median(lengths) {
  const sorted = [...lengths].sort((a, b) => a - b);
  return sorted[Math.floor(sorted.length / 2)];
}

/* The newest print job for a student and an assignment, by `at` as a moment; ties to the later in the list. */
function newestPrint(prints, studentId, assignmentId) {
  let best = null;
  let bestAt = -Infinity;
  for (const job of prints) {
    if (job.assignmentId !== assignmentId) continue;
    if (!isArray(job.copies) || !job.copies.some((c) => c && c.studentId === studentId)) continue;
    const t = Date.parse(job.at);
    const at = Number.isNaN(t) ? -Infinity : t;
    if (best === null || at >= bestAt) { best = job; bestAt = at; }
  }
  return best;
}

/* Judge each section: ready, or unresolved with every reason that holds. */
export function classify(sections, roster, assignments, prints) {
  checkInputs(sections, roster, assignments, prints);

  const students = new Map(roster.students.map((s) => [s.id, s]));
  const assignmentIds = new Set(assignments.map((a) => a.id));

  // How many sections start with each student + assignment, and every pair present in the scan.
  const starts = new Map();
  for (const s of sections) {
    if (!s.code) continue;
    const k = pairKey(s.code.studentId, s.code.assignmentId);
    starts.set(k, (starts.get(k) || 0) + 1);
  }

  // The class norm, per assignment: the median of its coded sections' lengths, with 3 or more of them.
  const lengthsOf = new Map();
  for (const s of sections) {
    if (!s.code) continue;
    const list = lengthsOf.get(s.code.assignmentId) || [];
    list.push(s.to - s.from + 1);
    lengthsOf.set(s.code.assignmentId, list);
  }
  const norms = new Map();
  for (const [a, lengths] of lengthsOf) norms.set(a, lengths.length >= 3 ? median(lengths) : null);

  // The printed classmates of a student on an assignment, in print order, who have no section in this scan.
  const missingNeighbours = (studentId, assignmentId) => {
    const jobs = prints.filter((j) => j.assignmentId === assignmentId && isArray(j.copies));
    const classes = new Set(jobs.filter((j) => j.copies.some((c) => c && c.studentId === studentId))
      .map((j) => j.classId));
    const found = [];
    for (const j of jobs) {
      if (!classes.has(j.classId)) continue;
      for (const c of j.copies) {
        if (!c || typeof c.studentId !== 'string' || found.includes(c.studentId)) continue;
        if (!starts.has(pairKey(c.studentId, assignmentId))) found.push(c.studentId);
      }
    }
    return found;
  };

  return sections.map((s) => {
    const pages = s.to - s.from + 1;
    const out = {
      from: s.from, to: s.to, pages,
      code: s.code ? { studentId: s.code.studentId, assignmentId: s.code.assignmentId } : null,
      status: 'ready', reasons: [], flags: [], printed: null, norm: null,
    };
    const held = new Set();

    if (s.issue) {
      held.add(s.issue);
    } else {
      const { studentId, assignmentId } = s.code;
      const student = students.get(studentId);
      if (!student) held.add('unknown_student');
      if (!assignmentIds.has(assignmentId)) held.add('unknown_assignment');
      if (starts.get(pairKey(studentId, assignmentId)) > 1) held.add('duplicate_code');

      const job = newestPrint(prints, studentId, assignmentId);
      if (job && Number.isInteger(job.pages)) out.printed = job.pages;
      if (out.printed !== null && pages < out.printed) held.add('suspicious_length');

      out.norm = norms.get(assignmentId) ?? null;
      if (out.norm !== null && pages > out.norm) {
        out.flags.push('longer_than_norm');
        const longEnough = pages >= 2 * out.norm && pages > out.norm + 2;
        const swallowed = longEnough ? missingNeighbours(studentId, assignmentId) : [];
        if (swallowed.length) {
          out.flags.push('may_hold_missing');
          out.swallowed = swallowed;
        }
      }

      if (student && (typeof student.folderId !== 'string' || student.folderId === '')) held.add('no_folder');
    }

    out.reasons = REASONS.filter((r) => held.has(r));
    if (out.reasons.length) {
      out.status = 'unresolved';
      out.reason = out.reasons[0];
    }
    if (s.perPage) out.perPage = s.perPage.map((p) => ({ ...p }));
    return out;
  });
}
