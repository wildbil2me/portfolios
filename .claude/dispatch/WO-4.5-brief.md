# Brief — WO-4.5 Quarantine, don't refuse

Dispatched 2026-12-16 by the wo-orchestrator (`/wo next`, row 12 of `plans/work-orders/run-order.md`).
Rows 1-11 are done except row 8 (WO-2.2), which is `🔨 IN PROGRESS` with only a hand-run line owed, so it is
not a `⬜ NOT STARTED` row and `next` passed over it.

## 1. The work order, quoted in full from `plans/work-orders/phase-4-split-review.md`

## WO-4.5 — Quarantine, don't refuse

**Ship** 1 · **Status** ⬜ NOT STARTED · **Size** M · 🚩 · **Depends on** WO-4.3
**Closes roadmap** Phase 4 → "🚩 **Quarantine, don't refuse**: unreadable code, unknown or other-year student,
pages before the first code, suspicious length → unresolved, shown by page range, never filed until resolved
(rubricPrint §28)."

**Why it exists.** rubricPrint once wrote nothing when one student was missing; the common cause turned out
to be an absent student, which is Tuesday, not a defect (§28). So the run finishes: every clean section is
ready, every unsure one is held as unresolved, shown by its page range, and never filed until a person says
whose it is.

**Reference.** rubricPrint `docs/decisions.md` §28; data-model.md § Runs (the reasons are the core's error
names); DESIGN.md § Review screen (the flags); Phase 2's decisions (`no_folder`).

**Deliverables**
- `app/core/logic/quarantine.js`: `classify(sections, roster, assignments, prints)` → each section `ready` or
  `unresolved` with a reason:
  - `leading_pages`, `unknown_format`, `unreadable_payload` (from WO-4.3);
  - `unknown_student` (not in the roster snapshot's `students` at all, dropped students included, so a
    dropped student's late work is **not** unknown), `unknown_assignment`;
  - `duplicate_code` (the same student and assignment twice in one scan: both held);
  - `suspicious_length`: **fewer pages than printed** (the newest print record's `pages`) is firm; **more
    than the class norm in this scan** is soft, shown as a flag on a ready section, not a quarantine,
    unless it is long enough to have swallowed a neighbour whose code is missing from the scan, in which
    case both are held (rubricPrint §28);
  - `no_folder`: the student has no folder now (Phase 2's decisions). Held, with "set their folder" as the
    fix, not left to fail at upload.
- data-model.md § Runs gains `no_folder` and `unknown_format` in its list of reasons.
- `tools/tests/quarantine.test.mjs`: each reason, a dropped student's late work resolving, the soft and firm
  length cases, and a class of 30 with one absent student giving 29 ready sections and no unresolved one.

**Acceptance**
- [ ] Each reason has a test, and the tests pass.
- [ ] A dropped student's sheet is `ready`, not `unknown_student`.
- [ ] An absent student (no code in the scan) holds nothing back: every other section is ready.
- [ ] A section short of its printed page count is unresolved; one longer than the class norm is ready with
      a soft flag, unless it swallowed a missing neighbour.
- [ ] `quarantine.js` imports only inside `app/core/logic/`, and `node tools/test.mjs` passes.

**Traps**
- **"Other-year student" has no separate check.** A student from another year's document is simply not in
  this year's `students`, so it is `unknown_student`. Do not add a year field to the code.
- **Quarantining a soft flag.** More pages than the norm is usually lined paper. Flag it; do not hold it.

---

## 2. What to read first

- `CLAUDE.md` (the repo root).
- `plans/work-orders/phase-4-split-review.md`, from the top down to "## Running order": the phase's four rules,
  "A split is a proposal", and rule 3 (the run always finishes, and quarantines what it is unsure of).
- `app/core/logic/split.js` (WO-4.3): `splitPages(results)` and the section shape you classify,
  `{ from, to, code: { studentId, assignmentId } | null, issue? }`. Read its whole header comment.
  `tools/tests/split.test.mjs` for the house test style and the `duplicate_code` case it set up for you.
- `docs/core-contract.md` § 2 / 2a (the roster snapshot: `students` includes dropped students; "unknown
  student" means "not in `students`"; `folderId` sits on the student, `null` or absent = no folder),
  § 4 (errors are values, by name; a bug throws) and § 5 (what belongs in `app/core/logic/`).
- `docs/data-model.md` § The block (`prints[]`: `assignmentId`, `classId`, `pages`, `padded`, `copies`,
  `reprintOf`, `at`), § Prints ("`pages` is a minimum, not an expectation"), and § Runs (the list of reasons
  you add `no_folder` and `unknown_format` to).
- `docs/DESIGN.md` § Review screen (the flags) and § Part 2 splitting rules.
- `docs/qr-spec.md` § 2 (what each kind of code does).
- `plans/work-orders/phase-2-signin-folders.md`, the decisions block near line 60-80 ("A missing folder asks
  before printing; it never blocks"... "Phase 5 holds such a section as unresolved with the reason
  `no_folder`").
- rubricPrint, to lift from: `c:\dev\hwg-rubricPrint\docs\decisions.md` and
  `c:\dev\hwg-rubricPrint\tools\lib\packets.mjs` (with `tools\packets-test.mjs` and `README.md`).
  **Note:** the work order cites "rubricPrint §28", but `decisions.md` as it stands has sections §1-§12 plus
  "Deliberately not built" and "Known limits"; there is no §28 heading in it, and the word "quarantine"
  appears in none of its docs. Find what rubricPrint actually does about absent students, unknown ids and
  unusual lengths (packets.mjs and README.md mention them), lift what applies, and **say in your report what
  the §28 citation turned out to point at**. Do not invent a rubricPrint rule to fill the gap; where you
  have to decide something rubricPrint does not, say so and record the reason in `quarantine.js`.

## 3. The state it starts from

- Last commit: `77a07a6` "WO-4.3: done — the boundary rule, verified PASS". The tree is clean.
- `app/core/logic/` holds `folder-match.js`, `ids.js`, `otsu.js`, `payload.js`, `qr-encode.js`, `split.js`
  and a `README.md`. No `quarantine.js` exists yet.
- `split.js` already marks `leading_pages`, `unknown_format` and `unreadable_payload` as a section's `issue`.
  Two back-to-back codes for the same student give two sections; `split.js` leaves judging them to you.
  Do not change `split.js`'s behaviour; if you find you need to, stop and say so in the report.
- WO-4.2 (reading every page) is not built, so `classify` is tested on hand-made section lists, with no scan.
- `data-model.md` § Runs lists reasons `leading_pages`, `unreadable_payload`, `unknown_student`,
  `unknown_assignment`, `duplicate_code`, `suspicious_length`, `upload_refused`; this work order adds
  `no_folder` and `unknown_format`.
- **Decide and document** in `quarantine.js`: the exact shapes of `roster` (core-contract.md § 2a's snapshot),
  `assignments` and `prints` as handed in, and what `classify` returns (e.g. each section with `status:
  'ready' | 'unresolved'`, `reason?`, `flags?`). Say in the report what "the class norm in this scan" is
  computed as (median, mode, ...) and why, how "swallowed a missing neighbour" is judged, and how
  "the newest print record's `pages`" is chosen when a student has several prints (reprints included).
  Fewer than printed means fewer than `pages` per copy, and account for `padded` (a padding blank after an
  odd-paged copy) explicitly: say whether a padded copy's expected count is `pages` or `pages + 1`, and why.
- When a section has more than one reason (say, `unknown_student` and short), say which reason wins or whether
  all are kept, and test it.
- WO-4.7 (the review screen) and WO-4.6 (the arithmetic) will read what `classify` returns; WO-4.8 resolves
  unresolved sections by hand. Keep the result plain data those can render.
- `TESTING.md` has `## Phase 4 — Split & review a scan` with `### WO-4.1` and `### WO-4.3` under it.
- `app/sw.js`: the shell cache is `portfolios-shell-v29` with a hand-maintained `SHELL` list. WO-4.3 put
  `core/logic/split.js` on the list before any screen used it, and bumped the cache (read the header's rules
  1-2 and the v29 note). Follow the same rule for `quarantine.js`, and bump the cache if the list changes.

## 4. Standing constraints

- Buildless: no `package.json`, no dependency, no bundler, no framework. Libraries only as `ARCH-10`
  allows, recorded in `docs/libraries.md` in the same change.
- The core never imports a shell, a roster source, a store or a library path (`docs/core-contract.md`).
  `node tools/test.mjs` passes before you report.
- Every visible element from the style book in `design/`, and the conformance check passes with 0 violations.
- No student data in the repo, `localStorage` or any web address. Fictional fixtures in `data/samples/` only.
- Never read, create or check for a `.env` file.
- Honor **Out of scope** literally.
- No `git commit` or `git push`.

(This work order has no **Out of scope** list; read it as: the classifier, its tests and the data-model.md
reason list only. No screen, no rendering, no reading of pages, no resolving a section by hand (WO-4.8), no
arithmetic display (WO-4.6), and nothing that writes the record. Fixtures are made-up names and ids inside
the test file, as the other tests do.)

## 5. Where to report

- Your report: `.claude/dispatch/WO-4.5-result.md`.
- `TESTING.md`: add `### WO-4.5 — Quarantine, don't refuse` under `## Phase 4 — Split & review a scan`,
  after `### WO-4.3`.
- Do not edit `CHANGELOG.md`, `plans/ROADMAP.md` or the phase file: the orchestrator drafts those for the owner.
