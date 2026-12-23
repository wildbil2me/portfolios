# Brief — WO-4.14 Keep both copies

Dispatched 2026-12-22 by the wo-orchestrator (`/wo next`: run-order row 31; its one dependency, WO-4.11, is
✅ DONE). Rows 1–30 are all ✅ DONE except WO-2.2 and WO-4.6, which are `🔨 IN PROGRESS` with owed hand
checks, not `⬜ NOT STARTED`, so `next` does not pick them.

## 1. The work order, quoted in full from `plans/work-orders/phase-4-split-review.md`

## WO-4.14 — Keep both copies

**Ship** 1 · **Status** ⬜ NOT STARTED · **Size** S · **Depends on** WO-4.11 · *opened 2026-12-22,
from WO-4.11's verdict. It builds on WO-4.8's code (`judge()`, `splitAt()`, `assign()`, the held rows), all of
it in; it does not wait for WO-4.8's paper check.*
**Closes roadmap** (no box): it makes WO-4.11's second Deliverable reachable ("if the teacher confirms both,
the second is numbered after the first").

**Why it exists.** Two sections for one student and assignment in one scan are both held as `duplicate_code`
(WO-4.5), because a reprint, a double-feed and two real submissions look the same to the app (rubricPrint
§28). Today the teacher can say which one is the real copy by excluding the other or assigning it to someone
else, but cannot say that **both** belong to this student. An excluded section is never filed. So a student
who really handed in two, such as a draft and a final or a make-up stapled behind the first attempt, loses
the second until it is scanned again. §28 forbids the app from picking one; it does not stop a person from
deciding. This control is the person deciding. It is not a deferral candidate, because the only workaround
is a rescan.

**Reference.** rubricPrint `docs/decisions.md` §28 (the `duplicate_code` row); WO-4.5 (`quarantine.js`);
WO-4.8 (`review.js`: `judge()` and the hand-made marks `assigned` and `excluded`); WO-4.11 (`suffixesFor`
numbers a pair in page order, excluded sections never counted); data-model.md § Derived, never stored.

**Deliverables**
- In `app/core/logic/review.js`, pure and never mutating:
  - `keepBoth(sections, i)` marks `keptBoth: true` on every section of section *i*'s student-and-assignment
    pair that is not excluded. It throws if section *i* is not one of such a pair.
  - `holdBoth(sections, i)` takes that mark off the same sections.
- `judge()` drops `duplicate_code` from a section only when **every** non-excluded section of its pair
  carries `keptBoth`. A third section for the pair that appears later, from a split and an assign, therefore
  holds all of them again until the teacher decides again.
- Keeping both clears only the duplicate hold. No folder, Short or an unknown assignment still holds a
  section for its own reason.
- **On the review screen:**
  - A `duplicate_code` row gets **"Both are theirs"**, next to the existing exclude and assign.
  - Its held line names all three choices instead of "Neither is filed until you say which is which".
  - Once kept, the rows show their file names in page order, using WO-4.11's numbering and reason lines.
    With nothing filed before, the first has no suffix and the second ends `(2)`.
  - Each kept row offers **"Hold again"**, which calls `holdBoth()`. It is there because WO-4.13's undo may
    be deferred.
  - Each change ends in `paintFile()`.
- **Tests:**
  - `tools/tests/review.test.mjs`: `keepBoth` and `holdBoth` keep `tally()` balanced and mutate nothing;
    `holdBoth` restores the sections exactly; the other holds survive; a third section of the pair holds
    all of them again.
  - `tools/tests/file-review.test.mjs`: the kept pair's file names and reason lines, both against the plain
    review-30 year and against the filed year, where Rowan, Cleo is filed twice and a kept pair becomes
    `(3)` and `(4)`.
- **A scan to test it on:** `node tools/make-review-scan.mjs --duplicate` writes
  `data/review-30-scan-duplicate.pdf` (not committed). In it, one student's cover and pages appear twice,
  each copy whole. Record the new option in `data/samples/README.md` and in the script's header.

**Out of scope**
- Merging the two copies into one file. That is WO-4.13's merge.
- Guessing that a pair is a double-feed, for example from identical pages. §28: the app does not pick.
- Anything at upload time. WO-5.4 and WO-5.5 number from the record as each filing lands.
- Any change to the record. A review writes nothing (core-contract.md § 3), so `keptBoth` lives on the
  sections only.

**Acceptance**
- [ ] "Both are theirs" on either of two `duplicate_code` sections makes both ready when nothing else holds
      them. They are numbered in page order: no suffix and `(2)` when nothing was filed before, and `(3)`
      and `(4)` for a student already filed twice.
- [ ] A section that also fails another check (no folder, Short) is still held for that reason after
      "Both are theirs".
- [ ] A third section for the same pair, made later by a split and an assign, holds all three again.
- [ ] "Hold again" puts both sections back to `duplicate_code` exactly. `tally()` balances after every step,
      and nothing is mutated.
- [ ] `node tools/test.mjs` passes.

## 2. Read first

- `CLAUDE.md` (the seam, no student data in addresses, the CSP, the style book).
- `plans/work-orders/phase-4-split-review.md`: the phase header (its four rules; "Nothing in this phase writes
  to the record or reaches Drive"), and WO-4.5, WO-4.8 and WO-4.11, which built what this extends. WO-4.11's
  closing note says its second Deliverable is built (`suffixesFor`) but unreachable until this work order.
- `.claude/dispatch/WO-4.11-verdict.md`, the verdict this work order was opened from.
- `docs/core-contract.md` § 3 (a review writes nothing), § 5 (what belongs in each code folder).
- `docs/data-model.md` § Derived, never stored (the suffix rule).
- rubricPrint `c:\dev\hwg-rubricPrint\docs\decisions.md` §28 (the `duplicate_code` row: the app never picks).
- `design/RULES.md` for the two new buttons and any visible change; `design/tokens.json` for every value.
  Match the existing exclude and assign controls on the held rows rather than inventing a new style.

## 3. The state it starts from

- Last commit: `414faf8` (2026-12-22), "Plan: close WO-4.8 with its paper check deferred to WO-5.10; WO-4.14
  depends on WO-4.11 only". Tree clean.
- `app/core/logic/review.js` (WO-4.8): `splitAt` (l.127), `merge` (l.145), `assign` (l.160), `exclude`
  (l.173), `judge` (l.192), `assignmentFor`, `missingFrom`. `judge()` re-runs WO-4.5's `classify()`
  (`app/core/logic/quarantine.js`, l.193), which is where `duplicate_code` is set. `keepBoth`/`holdBoth` go
  in `review.js`; decide where the `keptBoth` check lives so that `judge()` (and so every split, assign,
  exclude and merge) applies it.
- `app/core/logic/naming.js` (WO-4.11): `suffixFor` (l.140) and `suffixesFor(filings, sections)` (l.148),
  which already numbers a pair in page order and skips excluded sections. Reuse it; do not change its
  contract.
- `app/shell/file-review.js`: the `duplicate_code` held line is at l.219–220 ("Neither is filed until you say
  which is which."); the suffix and its reason lines come from `suffixesFor` (l.245, l.280).
- `data/samples/portfolios-2024-2025-review-30-filed-backup.json` (WO-4.11) is the filed year, where Rowan,
  Cleo is filed twice; `tools/tests/file-review.test.mjs` already loads it.
- `tools/make-review-scan.mjs` already has `--short` and `--covers` (header l.19–35); add `--duplicate` the
  same way.
- `app/sw.js` cache is `portfolios-shell-v48`; bump it if you change any file it caches.
- WO-4.13 (move pages, merge, undo) is not started; "Hold again" is the only way back until it lands.
- `TESTING.md`: `### WO-4.11 — Already filed, shown as \`(2)\`` (l.~3818) is the last section under
  `## Phase 4 — Split & review a scan`, before `## Phase 5` (l.~3886).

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

## 5. Where to report

- Your report: `.claude/dispatch/WO-4.14-result.md`.
- `TESTING.md`: add `### WO-4.14 — Keep both copies` under `## Phase 4 — Split & review a scan`, after the
  WO-4.11 section, with the hand-run steps (on `data/review-30-scan-duplicate.pdf`, at the desk) naming the
  device and browser.
- Tick in the phase file only the Acceptance lines you genuinely checked by command; never a 👤 line.
