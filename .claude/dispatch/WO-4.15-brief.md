# Brief — WO-4.15 Choose the assignment when a scan holds more than one

Dispatched 2026-12-23 by the wo-orchestrator (`/wo next`). Row 33a of `plans/work-orders/run-order.md`.
Rows 32 (WO-4.10) and 34 (WO-4.13) are `⏳ DEFERRED` to Ship 2 and were skipped; row 35 (WO-5.2) is blocked
on WO-2.2 (`🔨 IN PROGRESS`, owed a real revoke). Both dependencies, WO-4.8 (`✅ DONE — 2026-12-22`) and
WO-4.9 (`✅ DONE — 2026-12-23`), are done.

## 1. The work order, quoted in full from `plans/work-orders/phase-4-split-review.md`

> ## WO-4.15 — Choose the assignment when a scan holds more than one
>
> **Ship** 1 · **Status** ⬜ NOT STARTED · **Size** S · ✂ · **Depends on** WO-4.8, WO-4.9 · *opened 2026-12-23,
> from WO-4.9's verdict and its desk check*
> **Closes roadmap** (no box): it makes Phase 4's "Mixed classes and mixed assignments in one scan" safe for
> the held sections that "Split a section, assign an unresolved range…" hands to a student.
>
> **Why it exists.** A held section with no code of its own (`cover_unread`, `split_off`, leading pages) is
> assigned under the assignment `assignmentFor()` (WO-4.8, `app/core/logic/review.js`) finds: its own code's,
> else the nearest coded section before it, else after it. In a one-assignment scan that is always right. In a
> mixed scan (WO-4.9), a section at the boundary between two assignments is offered the wrong one, and the
> Assign panel's missing list is that assignment's students. Once assigned, the row's line and file name show
> the assignment, so the teacher sees it before confirming, but nothing lets them change it: the only way out
> is Exclude and a rescan. The boundary rule infers nothing beyond a code starting a section (rubricPrint §3),
> and a guess at the assignment is an inference.
>
> **Reference.** WO-4.8 (`assignmentFor()`, `assign(section, studentId, assignmentId?)`, which already takes an
> assignment; `file-review.js` `assignChoices()`); WO-4.9 (`reviewGroups()`, the mixed fixture and
> `make-review-scan.mjs --mixed`); rubricPrint `docs/decisions.md` §3.
>
> **Deliverables**
> - **When the scan holds more than one assignment** (codes read for two or more), the Assign panel of a held
>   section with no code of its own asks **which assignment** first, with none chosen: the scan's assignments
>   first, then the year's others. Once one is chosen, the missing list and the search are that assignment's,
>   as today, and `assign()` is handed it.
> - A held section that has its own code (an excluded one, an unknown student) keeps its code's assignment, as
>   today; so does every section of a one-assignment scan, whose panel is unchanged.
> - The panel says which assignment the pages will be filed under, by title, before a student is picked.
> - **Tests** (`tools/tests/file-review.test.mjs`, on the mixed fixture): a section split off at the boundary
>   between the two assignments offers no assignment until one is chosen, then the chosen one's missing
>   students; the assigned row's line and file name carry the chosen assignment; a one-assignment scan's panel
>   is as before; `tally()` balances after each step. Extend `make-review-scan.mjs --mixed` or split the
>   fixture in the test, whichever is smaller.
>
> **Out of scope**
> - Changing the assignment of a section already assigned: Exclude, then Assign again (WO-4.8), as today.
> - Guessing the assignment from the cover's name crop or the page count.
> - Any change to the record: a review writes nothing (core-contract.md § 3).
>
> **Acceptance**
> - [ ] In a mixed scan, a held section with no code of its own can be assigned only after an assignment is
>       chosen, and the row's line and file name then carry that assignment.
> - [ ] A section with its own code, and every section of a one-assignment scan, is assigned as before.
> - [ ] `node tools/test.mjs` passes.

## 2. Read first

- `CLAUDE.md` (the repo's), all of it, especially "Student data stays out of the repo", the Content Security
  Policy, Layout, and Design.
- `plans/work-orders/phase-4-split-review.md`: the phase header (its four rules), then WO-4.8 and WO-4.9,
  which this corrects, and WO-4.7, WO-4.11, WO-4.12, WO-4.14 (the review screen and the rows it acts on).
- `.claude/dispatch/WO-4.9-verdict.md`: the verdict this work order was opened from.
- `docs/DESIGN.md` § QR payload and § Part 2 (splitting rules and the review screen).
- `docs/core-contract.md` § 3 (a split and a review write nothing) and § 5 (what belongs in each folder).
- `design/RULES.md` for every control and line you add; `design/tokens.json` for every value.
- rubricPrint, `c:\dev\hwg-rubricPrint\docs\decisions.md` §3 (a code starts a section; nothing else is
  inferred).

## 3. The state it starts from

- Last commit: `59f6fb3 Plan: WO-4.15, choose the assignment in a mixed scan; Phase 4 done`. The tree was
  clean apart from `.claude/dispatch/`.
- **Core.** `app/core/logic/review.js`: `assign(section, studentId, assignmentId)` (line ~185) already takes
  an assignment; `assignmentFor(sections, i)` (line ~294) is the own-code / nearest-before / nearest-after
  rule this work order stops relying on in a mixed scan. Any "how many assignments does this scan hold"
  helper that is pure belongs in the core; anything that reads the year document belongs in the shell.
- **Shell.** `app/shell/file-review.js`: `assignChoices(split, index, doc, query, fallback)` (line ~460)
  picks the assignment via `assignmentFor()` or the fallback, then `missingFrom()`; `paintChoices` (doc
  comment near line 604) draws the panel; `reviewRows`, `reviewGroups` (WO-4.9) build and group rows.
  `app/shell/file.js` calls `assignChoices` at lines ~226 and ~535, with `scan.expected.assignmentId` as the
  fallback. The chosen assignment is per held section and lives in the screen's state only; a review writes
  nothing to the record.
- **Fixtures.** `tools/make-review-scan.mjs --mixed` (WO-4.9) and its use in
  `tools/tests/file-review.test.mjs`. Fictional data only.
- `app/sw.js` holds `const CACHE = 'portfolios-shell-v50'`: bump it if any shell file changes, and add any
  new file to the shell list (its header explains both rules).
- `TESTING.md` § "Phase 4 — Split & review a scan" ends with WO-4.9's section (line ~3970), before
  `## Phase 5`. `CHANGELOG.md` entries go under `## [Unreleased]` (the orchestrator drafts this one).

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

The conformance check runs from the style book repo: `node tools/conformance.mjs c:\dev\portfolios`
(find the style book repo's path from `design/` or the docs, as earlier work orders did; say in your report
how you ran it).

## 5. Where to report

- Write your report to `.claude/dispatch/WO-4.15-result.md`: what you changed and why, each Acceptance line
  with the evidence you have for it (a command and its output, or a file and line), what you could not
  check, and anything you found that the work order did not foresee.
- Add the `TESTING.md` section
  `### WO-4.15 — Choose the assignment when a scan holds more than one` under
  `## Phase 4 — Split & review a scan`, after WO-4.9's section, with an "At the desk" hand-run step that
  loads the mixed fixture, splits a section off at the boundary, and chooses its assignment before assigning.
- Tick only Acceptance lines you genuinely checked. Never tick a 🙋/👤 line.
