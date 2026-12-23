# Brief: WO-4.11 — Already filed, shown as `(2)`

Dispatched 2026-12-22 by the wo-orchestrator (`/wo next`). Run order row 30: rows 1–29 are DONE or in
progress (WO-2.2, WO-4.6 and WO-4.8 are `🔨 IN PROGRESS` with owed 👤 lines only), and WO-4.11's one
dependency, WO-4.7, is `✅ DONE — 2026-12-22`.

## 1. The work order, quoted in full from `plans/work-orders/phase-4-split-review.md`

## WO-4.11 — Already filed, shown as `(2)`

**Ship** 1 · **Status** ⬜ NOT STARTED · **Size** S · **Depends on** WO-4.7
**Closes roadmap** Phase 4 → "Students already filed for this assignment marked `(2)` from the record."

**Why it exists.** A resubmission, or a make-up after a first attempt, is filed beside the first, never over
it. The teacher should see that before confirming, and the count must come from the app's own record, because
the app cannot list the folder (DESIGN.md § Direction; data-model.md § Filings).

**Reference.** data-model.md § Derived, never stored (the suffix rule: 0 earlier filings → none, 1 → `(2)`,
2 → `(3)`).

**Deliverables**
- `suffixFor(filings, studentId, assignmentId)` in `app/core/logic/naming.js`, from the record, Node-tested;
  the review's file name uses it, and the section shows "Already filed once: this will be (2)".
- Two sections for the same student and assignment in one scan are both held as `duplicate_code` (WO-4.5);
  if the teacher confirms both, the second is numbered after the first.

**Acceptance**
- [ ] With one earlier filing in the record, the section's file name ends `(2)` and says why.
- [ ] With none, there is no suffix.
- [ ] The suffix is computed from the record only; no request goes to Drive (the network panel).
- [ ] `node tools/test.mjs` passes.


## 2. Read first

- `CLAUDE.md` (the project's rules: the seam, no student data in addresses, the CSP, the style book).
- `plans/work-orders/phase-4-split-review.md`: the phase header (its four rules, and "Nothing in this phase
  writes to the record or reaches Drive"), and WO-4.5, WO-4.7 and WO-4.8, which built what this extends.
- `docs/data-model.md` § Filings (the `filings` entry's shape, and line ~102 on the suffix) and
  § Derived, never stored (the suffix rule: 0 earlier filings → none, 1 → `(2)`, 2 → `(3)`).
- `docs/core-contract.md` (§ 3, a split and a review write nothing; § 4, filing takes what was confirmed;
  § 5, what belongs in each code folder).
- `docs/DESIGN.md` § Direction (the app cannot list a student's folder; the record is the count's only source).
- `design/RULES.md` for any visible element you add; `design/tokens.json` for every value.
- rubricPrint, if useful: `c:\dev\hwg-rubricPrint\docs\decisions.md` (its duplicate-code rule, which WO-4.5 lifted).

## 3. The state it starts from

- Last commit: `f3b345e` (2026-12-22), "WO-4.8: in progress — assign, split, confirm a cover". Tree clean.
- `app/core/logic/naming.js` already exists (WO-4.7): `fileName(student, assignment, suffix)` takes the suffix
  as a string such as `'(2)'`, or none, and its header names WO-4.11's `suffixFor()` as the source. Tests in
  `tools/tests/naming.test.mjs`. Add `suffixFor` beside it; do not change `fileName`'s contract.
- `app/shell/file-review.js` (WO-4.7, extended by WO-4.8) builds the review screen; around line 52 it notes
  the file name is shown "with no suffix yet: the `(2)` for a student already filed is WO-4.11's". It already
  explains `duplicate_code` (around line 215).
- `app/core/logic/quarantine.js` (WO-4.5) already holds two sections for the same student and assignment as
  `duplicate_code` (line ~250). Check that this deliverable is already met rather than rebuilding it; what
  this work order adds is that if the teacher confirms both, the second is numbered after the first.
- `app/core/logic/review.js` (WO-4.8): splitAt, merge, assign, exclude; an assigned section is judged again by
  WO-4.5's rules. A suffix must follow a section after an assign.
- The record's `filings` are written only by Phase 5 (WO-5.4, not started), so there is no filing in any real
  record yet: test with fixture filings, and for the hand check, a fictional backup in `data/samples/` (or a
  test fixture) that carries one.
- `app/sw.js` cache is `portfolios-shell-v47`; bump it if you change any file it caches.
- `TESTING.md` has `### WO-4.8 — Assign, split, confirm a cover` as the last section under
  `## Phase 4 — Split & review a scan` (line ~3693), before `## Phase 5`.

## 4. Standing constraints

- Buildless: no `package.json`, no dependency, no bundler, no framework. Libraries only as `ARCH-10`
  allows, recorded in `docs/libraries.md` in the same change.
- The core never imports a shell, a roster source, a store or a library path (`docs/core-contract.md`).
  `node tools/test.mjs` passes before you report.
- Every visible element from the style book in `design/`, and the conformance check passes with 0 violations.
- No student data in the repo, `localStorage` or any web address. Fictional fixtures in `data/samples/` only.
- Never read, create or check for a `.env` file.
- Honor **Out of scope** literally. (This work order has no Out of scope section: build its Deliverables and nothing else; moving pages, merging and undo are WO-4.13, uploading is Phase 5.)
- No `git commit` or `git push`.

## 5. Where to report

- Your report: `.claude/dispatch/WO-4.11-result.md`.
- `TESTING.md`: add `### WO-4.11 — Already filed, shown as \`(2)\`` under `## Phase 4 — Split & review a scan`,
  after the WO-4.8 section, with the hand-run steps (the network-panel check is one) naming device and browser.
- Tick in the phase file only the Acceptance lines you genuinely checked by command; never a 👤 line.
