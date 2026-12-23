# Brief — WO-5.5 `(2)` and `(3)`, never an overwrite

Dispatched 2026-12-23 by the wo-orchestrator (`/wo next`). Row 38 of `plans/work-orders/run-order.md`.
Rows 32 (WO-4.10) and 34 (WO-4.13) are `⏳ DEFERRED` to Ship 2 and were skipped; WO-2.2 is `🔨 IN PROGRESS`
(owed only its real revoke) and is not a dependency. WO-5.4 (2026-12-23) and WO-4.11 (2026-12-22) are `✅ DONE`.

## 1. The work order, quoted in full from `plans/work-orders/phase-5-file-to-drive.md`

> ## WO-5.5 — `(2)` and `(3)`, never an overwrite
>
> **Ship** 1 · **Status** ⬜ NOT STARTED · **Size** S · 🚩 · **Depends on** WO-5.4, WO-4.11
> **Closes roadmap** Phase 5 → "🚩 `(2)`, `(3)` for resubmissions, from the filing record. Never overwrite."
>
> **Why it exists.** A resubmission is evidence of its own, and the first attempt may already be graded. Drive
> allows two files with one name, so "never overwrite" means always creating a new file, and the number comes
> from the record, because the folder cannot be listed (DESIGN.md § Upload).
>
> **Reference.** WO-4.11's `suffixFor()`; data-model.md § Derived, never stored.
>
> **Deliverables**
> - Each upload's name is computed **at upload time** from the record as it stands then, so two sections for
>   one student in the same run are `…` and `… (2)`, and a run after an earlier one continues the count.
> - The upload never names an existing file id and never calls an update: every upload is `files.create`.
> - Tests: a third submission is `(3)`; two in one run are numbered in order; a filing deleted in Drive still
>   counts (the record is not edited by deletion; WO-5.7 names it).
>
> **Acceptance**
> - [ ] The second filing for a student and assignment is named `(2)`, the third `(3)`, from the record.
> - [ ] No code path in `app/google/` updates or replaces an existing file (a grep for update and PATCH calls).
> - [ ] Two sections for one student in one run file as two files, numbered.
> - [ ] `node tools/test.mjs` passes.
>

## 2. Read first

- `CLAUDE.md`; `plans/work-orders/phase-5-file-to-drive.md` from the top to § Running order (three rules, and no
  student data in any address).
- `docs/data-model.md` § Filings, § Runs and § Derived, never stored; `docs/DESIGN.md` § Upload;
  `docs/core-contract.md` § 2c, § 2e, § 3 and § 4.
- `app/core/logic/naming.js` (`suffixFor()`, `suffixesFor()`), `app/core/logic/file-job.js` (`destination()`,
  `filingsBefore()`), `app/core/logic/run-record.js`, `app/shell/file-review.js` (the rows' names and reasons),
  `app/shell/file-send.js`, and every file in `app/google/`.
- `plans/work-orders/phase-4-split-review.md` WO-4.11 and WO-4.14 (how a pair in one scan is numbered on the
  review), and WO-5.6 and WO-5.7 in the phase 5 file (what comes next, not yours).
- `.claude/dispatch/WO-5.4-result.md` § 4 and § 6.

## 3. The state it starts from

- Last commit: `4531a42 WO-5.4: done — every filing is recorded, and a run cut short is shown`. Tree clean.
- **Much of this is already built.** `fileSections()` works out each name in `destination()`, just before each
  upload, with `suffixesFor(filingsBefore(ctx, runId), sections)[i]`. `upload-pdf.js` sends one `POST` to
  `files.create`. Do not rebuild what holds: find what the work order asks that is not yet true or not yet held by
  a test, and do that. If a deliverable was already met, say so and give the evidence.
- Tests that touch it now: `naming.test.mjs` (`(2)`, `(3)`, `(10)`); `file-job.test.mjs` "NAMED AS THE REVIEW
  SHOWED" (two) and "THE NAME DOES NOT MOVE". I found none that says a filing deleted in Drive still counts at
  upload time, and none that holds `app/google/` to never updating a file.
- Fixtures: `data/samples/portfolios-2024-2025-review-30-filed-backup.json` (Bram filed once, Cleo twice);
  `data/review-30-scan-duplicate.pdf` (local, made by `node tools/make-review-scan.mjs --duplicate`).
- `app/sw.js` holds `const CACHE = 'portfolios-shell-v54'`: bump it if any shell file changes.

### What the orchestrator found in the tree, for you to check and settle

1. **The number can differ from the record when an earlier section of the pair does not file.** The job counts the
   record's filings WITHOUT this run's own, plus every earlier section of the pair in the scan that is not
   excluded, whatever became of it. By reading (not by running), if the first of two is refused with a 403, or is
   not confirmed, or cannot be made into a PDF, the second is still filed as `(2)`, though the record holds no
   first; and when the first is filed later, the record counts one, so it is named `(2)` as well: two files with
   one name. The Deliverable says "from the record as it stands then", and the first Acceptance line says "the
   second filing". WO-5.4 chose "the name filed is the name the review showed". When everything lands the two
   agree; here they do not. Confirm the case with a test first. Then settle it by the work order's text, and say
   what a teacher sees if a filed name differs from its row's: the row and the result must not contradict the
   file. Correct every header and doc that states the old rule (`file-job.js`, `naming.js`, `file-review.js`,
   `data-model.md` § Filings) if you change it.
2. **An upload whose outcome is unsure.** A 5xx stays in the run's `open` and the run goes on, so an earlier
   section of the pair may be in the folder with no filing. Decide whether it counts toward the next number, and
   why, and write it in `data-model.md`. Consider an `open` entry left by an earlier interrupted run too. WO-5.7
   settles `open` against Drive: do not build that here.
3. **The second Acceptance line's grep will not come back empty.** `app/google/export-tab.js` sends a `DELETE` and
   a Docs `:batchUpdate`, on what looks to be the app's own temporary copy of the prompt; check that. Report every
   hit and why it does or does not touch an existing file of the teacher's or a filed PDF. Do not word the claim
   more widely than what is true. A test that holds the folder to this is better than a grep run once.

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

This work order has no Out of scope list. By the phase file these belong to others: pausing, retry and Pick this
folder (WO-5.6); comparing with Drive and settling `open` (WO-5.7); per-file progress and resume (WO-5.8); the run
report (WO-5.9). Filing on the live site stays off: leave `filingAllowed()` as it is.

Conformance, as earlier work orders ran it:
`node c:/dev/edu-style-guide/tools/conformance.mjs c:/dev/portfolios --skip design/`.

## 5. Where to report

- `.claude/dispatch/WO-5.5-result.md`: what you changed and why, each Acceptance line with its evidence (a
  command and its output, or a file and line), how you settled each point in § 3, what you could not check, and
  anything unforeseen.
- `TESTING.md`: `### WO-5.5 — (2) and (3), never an overwrite` (with the work order's backticks) under
  `## Phase 5 — File to Drive`, after WO-5.4's section.
- Test everything Playwright can reach yourself, on localhost, with Google stood in by a script in the page as
  WO-5.4 did: the duplicate scan filed with both copies kept, and the names in the requests and in IndexedDB; the
  same scan filed again, continuing the count; and the case in § 3 point 1. Any step left for the owner is only
  what that cannot reach. If nothing is, say so.
- Tick only Acceptance lines you genuinely checked; never a 🙋/👤 line. Draft the `CHANGELOG.md` entry in
  your report rather than editing that file. Leave `ROADMAP.md` and the work order's Status alone.
