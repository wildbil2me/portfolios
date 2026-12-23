# Brief — WO-4.9 Mixed classes and assignments in one scan

Dispatched 2026-12-22 by the wo-orchestrator (`/wo next`). Row 33 of `plans/work-orders/run-order.md`.
Rows 32 (WO-4.10) and 34 (WO-4.13) are `⏳ DEFERRED` to Ship 2 by the owner and were skipped.

## 1. The work order, quoted in full from `plans/work-orders/phase-4-split-review.md`

> ## WO-4.9 — Mixed classes and assignments in one scan
>
> **Ship** 1 · **Status** ⬜ NOT STARTED · **Size** S · **Depends on** WO-4.7
> **Closes roadmap** Phase 4 → "Mixed classes and mixed assignments in one scan."
>
> **Why it exists.** The code carries the assignment and the student, not the class, so one scan can hold a
> stack of make-ups from three classes and two assignments (DESIGN.md § QR payload). The logic already allows
> it; the screen has to make it readable.
>
> **Deliverables**
> - The review groups sections by assignment, then class, with a heading for each, when a scan holds more than
>   one; the class of each student is looked up from the roster (a student in two classes is shown under the
>   class whose print job printed this assignment for them).
> - The "class norm" for WO-4.5's soft length flag is computed per assignment, not across the whole scan.
> - Tests: a scan of two assignments across three classes.
>
> **Acceptance**
> - [ ] A mixed scan shows each assignment and class as its own group, with the right counts.
> - [ ] The soft length flag compares a section only with others of the same assignment.
> - [ ] `node tools/test.mjs` passes.

The phase file's notes on it: WO-4.9 is the roadmap's named deferral candidate for the Dec 23 review (one
class per scan is the normal case), but the owner kept it open on 2026-12-22. Its dependency, WO-4.7, is
`✅ DONE — 2026-12-22`.

## 2. Read first

- `CLAUDE.md` (the repo's), all of it, especially "Student data stays out of the repo", the Content Security
  Policy, Layout, and Design.
- `plans/work-orders/phase-4-split-review.md`: the phase header (its four rules, and the memory note), then
  WO-4.5, WO-4.7, WO-4.8, WO-4.11 and WO-4.14, which built the review screen this changes.
- `docs/DESIGN.md` § QR payload (why the code carries no class) and § Part 2 (splitting rules and the review
  screen).
- `docs/core-contract.md` § 3 (a split and a review write nothing) and § 5 (what belongs in each folder).
- `docs/qr-spec.md` § 2.
- `design/RULES.md` for every heading, group and count you add; `design/tokens.json` for every value.
- rubricPrint, `c:\dev\hwg-rubricPrint\docs\decisions.md` §3, §5, §12, §28 (read before re-deciding anything
  it decided), and its `packets.mjs` if you need the norm's origin.

## 3. The state it starts from

- Last commit: `7b67ea1 Plan: defer WO-4.10 and WO-4.13 to Ship 2; close WO-4.6`. The tree was clean apart
  from `.claude/dispatch/`.
- **The norm.** `app/core/logic/quarantine.js` (`classify`, from WO-4.5) already documents and computes
  "the class norm" as the median of the coded sections' lengths **for the same assignment in this scan**
  (`norms` keyed by assignment, around lines 99–112 and 207–216). Check it rather than assume it: if the
  per-assignment rule already holds, this deliverable is a test that proves it on a mixed scan (two
  assignments, three classes, lengths chosen so a whole-scan norm and a per-assignment norm give different
  flags), not a rewrite. Say in your report which it was.
- **The class of a student.** `app/shell/file-review.js` `classNameFor(doc, studentId, assignmentId)`
  (WO-4.7) already returns the class of the newest print job that printed that student this assignment,
  else the first class whose roster holds them, else none. Its header comment (around line 70) says
  "Grouping a mixed scan by assignment and class is WO-4.9's; this is only the word on the row." Reuse
  this rule; do not invent a second one.
- **The review rows.** `reviewRows(sections, doc)` in `app/shell/file-review.js` builds the rows and sorts
  ready rows by class, then last, then first name; `reviewCounts`, `sumWords`, `paintReview` count and
  paint them. WO-4.6 put the arithmetic on screen (pages ready + pages unresolved = pages scanned): the
  groups' counts must not break that sum, and the whole-scan arithmetic stays. WO-4.8 (split, assign,
  confirm), WO-4.11 (`(2)` from the record) and WO-4.14 (keep both copies) act on rows: a section moving
  between groups after an assign or a split must land in its new group.
- **When a scan holds only one assignment and one class**, the screen should look as it does today (the
  work order says "when a scan holds more than one").
- Tests for these live in `tools/tests/file-review.test.mjs`, `quarantine.test.mjs`, `review.test.mjs`.
  Fixtures are fictional only.
- `app/sw.js` holds `const CACHE = 'portfolios-shell-v49'`: bump it if any shell file changes, and add any
  new file to the shell list (its header explains both rules).
- `TESTING.md` § "Phase 4 — Split & review a scan" has sections for WO-4.1 through WO-4.14; add yours
  there. `CHANGELOG.md` entries go under `## [Unreleased]` (the orchestrator drafts this one; you may leave it).

## 4. Standing constraints (verbatim)

- Buildless: no `package.json`, no dependency, no bundler, no framework. Libraries only as `ARCH-10`
  allows, recorded in `docs/libraries.md` in the same change.
- The core never imports a shell, a roster source, a store or a library path (`docs/core-contract.md`).
  `node tools/test.mjs` passes before you report.
- Every visible element from the style book in `design/`, and the conformance check passes with 0 violations.
- No student data in the repo, `localStorage` or any web address. Fictional fixtures in `data/samples/` only.
- Never read, create or check for a `.env` file.
- Honor **Out of scope** literally.
- No `git commit` or `git push`.

(WO-4.9 has no **Out of scope** list; treat everything not under its Deliverables as out of scope, in
particular WO-4.10's memory work and WO-4.13's move/merge/undo, both deferred to Ship 2.)

The conformance check runs from the style book repo: `node tools/conformance.mjs c:\dev\portfolios`
(find the style book repo's path from `design/` or the docs if it is not obvious; say in your report how
you ran it).

## 5. Where to report

- Write your report to `.claude/dispatch/WO-4.9-result.md`: what you changed and why, each Acceptance line
  with the evidence you have for it (a command and its output, or a file and line), what you could not
  check, and anything you found that the work order did not foresee.
- Add the `TESTING.md` section `### WO-4.9 — Mixed classes and assignments in one scan` under
  `## Phase 4 — Split & review a scan`, after WO-4.14's section, with an "At the desk" hand-run step that
  loads a mixed scan (or the fixture) and looks at the groups.
- Tick only Acceptance lines you genuinely checked. Never tick a 🙋/👤 line.
