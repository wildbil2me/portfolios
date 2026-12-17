# Result — WO-4.5 Quarantine, don't refuse

Implementer, 2026-12-16. No commit, no push. Status, ROADMAP, CHANGELOG and the phase file are untouched.

## 1. Acceptance

- **Each reason has a test, and the tests pass.** `tools/tests/quarantine.test.mjs`: `node tools/tests/quarantine.test.mjs` printed 21 `ok` lines, no `FAIL`, exit 0 (read after it exited). There is one check per reason: `leading_pages`, `unknown_format` and `unreadable_payload` (hand-made sections, plus a real scan list put through `splitPages()`), `unknown_student` (with the other-year case), `unknown_assignment`, `duplicate_code`, `suspicious_length` (short, padded, newest print, swallowed) and `no_folder` (`null`, absent and `''`). I also ran mutation checks by hand and restored the file afterwards (diff against the backup is empty, and 0 FAIL after). Reading "unknown" off class rosters failed 5 checks. Holding the soft flag failed 4. Padded counted as `pages + 1` failed 2. Holding a long section with no missing neighbour failed 3. Choosing the oldest print failed 1. Never marking a duplicate failed 2. One mutation failed nothing: replacing `REASONS.filter` with insertion order. That mutation is equivalent, because the checks are added in `REASONS` order already. Ticked in TESTING.md.
- **A dropped student's sheet is `ready`, not `unknown_student`.** Covered by the test "a dropped student's late work is ready…". `D6E2FG` is in `students` and on no class `roster`, and the result is `ready` with `reasons: []`. Only `roster.students` is read, never `classes`. Ticked.
- **An absent student holds nothing back.** Covered by the test "a class of 30 with one absent student…". 30 students are printed a 7-page padded assignment and `ST0012` has no cover. Nine sections carry one extra page and `ST0020` carries three. Through `splitPages()` and `classify()` the result is 29 sections: 29 `ready`, 0 `unresolved`. The 10 long ones carry `longer_than_norm`, and the pages sum to the scan. Ticked.
- **Short is unresolved; long is ready with a soft flag unless it swallowed a missing neighbour.** Checks "suspicious_length, firm: fewer pages…", "suspicious_length, soft…", "…swallowed a missing neighbour is held…" and "a long section with no missing neighbour…". The figures are in TESTING.md § WO-4.5. Ticked.
- **`quarantine.js` imports only inside `app/core/logic/`, and `node tools/test.mjs` passes.** `quarantine.js` imports nothing, which a test asserts. `node tools/check-core.mjs` printed `check-core: ok, 11 file(s) under app/core/, nothing reaches outside the core`. `node tools/test.mjs` printed every file `ok` and `all passed`, exit 0. Conformance (`--skip design/`) printed `0 violations · 1 warning` (the existing mockup SHAPE-01 warning) and `PASS`. Ticked.

There are no 👤 lines in this work order.

## 2. Files changed

- `app/core/logic/quarantine.js` (new): `classify()` and `REASONS`.
- `tools/tests/quarantine.test.mjs` (new).
- `docs/data-model.md` § Runs: the reason list gains `unknown_format` and `no_folder`, plus one sentence pointing to quarantine.js and saying that the first reason in order is the run's `reason`.
- `app/sw.js`: `./core/logic/quarantine.js` is added to `SHELL` after split.js, the cache goes to `portfolios-shell-v30`, and a v30 note is added to the header.
- `TESTING.md`: `### WO-4.5 — Quarantine, don't refuse` is appended after `### WO-4.3`.

One line-ending slip, fixed: a Python edit wrote CRLF into `sw.js`, and that broke `sw.test.mjs`'s fixture. I converted the touched files back to LF and the full suite then passed. All touched files are LF.

## 3. Decisions the work order did not settle

- **What "rubricPrint §28" points at.** It points at nothing. `docs/decisions.md` has §1–§12, "Deliberately not built" and "Known limits", and its git history has no §28. §20 and §21, cited elsewhere in this repo, do not exist either. What rubricPrint actually does is in `tools/lib/packets.mjs`:
  - issues named `leading_pages`, `unreadable_payload`, `unknown_student`, `duplicate_code` ("never merged… may be a misdecode"), `suspicious_length` (`>= median*2 && > median+2`) and `missing_student`.
  - It did not quarantine. §6's corollary and the README say "When a student is missing, nothing is written".

  So the work order's "Why it exists" describes reversing §6's corollary. I lifted the names and the length test, and wrote the quarantine itself as this repo's decision, recorded as such in the header of quarantine.js. The orchestrator may want to correct the §28 citation (and §20 and §21) in DESIGN.md, data-model.md and ROADMAP. I did not touch them.
- **Input shapes:**
  - `sections` is splitPages' output.
  - `roster` is the core-contract § 2a snapshot. Only `students` is read.
  - `assignments` is `[{ id, title }]`, a list in core-contract § 2b's shape. Only `id` is read.
  - `prints` is the block's `prints[]`.
  - Anything else throws a TypeError. That includes an `issue` split.js never gives, and a code-less section with no issue.
- **Return value:** one new object per section, in order: `{ from, to, pages, code, status: 'ready'|'unresolved', reasons: [], flags: [], printed, norm, reason?, swallowed? }`. `reason` is present only when unresolved and equals `reasons[0]`, which is the single `reason` the run record keeps.
- **Several reasons:** all are kept, in `REASONS` order: `leading_pages, unknown_format, unreadable_payload, unknown_student, unknown_assignment, duplicate_code, suspicious_length, no_folder`. The idea is to settle who the pages belong to first, then whether they are all there, then where they go. A test covers it: four reasons on one section, with `reason` = `unknown_student`, and short + no folder gives `suspicious_length`. `no_folder` is judged only for a student in the roster.
- **The class norm:** the upper median (`sorted[floor(n/2)]`, rubricPrint's) of the page counts of coded sections for the same assignment in this scan. Held sections are included. It needs at least 3 such sections (rubricPrint's `> 2`); otherwise `norm` is null and nothing is long. I chose the median because a few lined-paper sections, or one swallowing section, don't move it. A mode has ties and no answer for spread-out counts. A section is "long" when `pages > norm`.
- **"Swallowed a missing neighbour"** needs both of these:
  - It is long enough by rubricPrint's test: `pages >= 2*norm && pages > norm + 2`.
  - There is a missing neighbour: a student on a print job for the same assignment and a `classId` shared with a job that printed this student, who has no section for this assignment in the scan.

  The class scoping is mine. Without it, a scan of one block would see every other block's printed-not-yet-returned students as "missing". "Both are held" became: the swallowing section is held as `suspicious_length`, and the swallowed students (who have no section) are named on it as `swallowed: [ids]` in print order, for WO-4.8 to split.
- **Newest print:** the newest job with that assignment and a copy for that student, reprints included. "Newest" is by `Date.parse(at)`, so different offsets compare as moments. A tie or an unparseable `at` goes to the later entry in the list.
- **`padded`:** the minimum is `pages`, not `pages + 1`. The padding blank carries nothing (qr-spec § 6). A scanner that skips blank sides, or a student leaving the blank, loses no work, and a firm flag must be certain.
- **No print record:** `printed` is null and there is no short check. "Never printed" is not in the reason list, so I did not invent one.

## 4. Out-of-scope temptations declined; conventions set

- **Declined:**
  - rubricPrint's `odd_page_count` warning.
  - A run-level `missing_student` list (who was printed but has no section). It belongs to WO-4.6 or the make-up list.
  - Any arithmetic.
  - A reason for a code with no print record.
  - Correcting the §28/§20/§21 citations across docs.
  - Any screen.
  - Changing split.js. It was not needed.
- **Conventions set:**
  - Reasons are an ordered array of names with the first copied to `reason`.
  - Soft flags are an array of strings (`'longer_than_norm'`), separate from reasons and present on any section regardless of status.
  - `REASONS` is exported as the single precedence list.

## 5. Draft CHANGELOG entry

```
### Added
- Quarantine, don't refuse (WO-4.5): `app/core/logic/quarantine.js` judges each section of a split
  ready or unresolved, by name: leading pages, an unknown or unreadable code, an unknown student (a
  dropped student's late work still resolves) or assignment, the same student twice, fewer pages than
  printed, a section long enough to have swallowed a missing classmate, and a student with no folder.
  Longer than the class norm is a soft flag, not a hold, and an absent student holds nothing back.
  `docs/data-model.md` lists `unknown_format` and `no_folder` among a run's reasons. Shell cache v30.
```

> **Superseded in part (2026-12-16).** After this result the owner revised WO-4.5: a section long enough to have swallowed a missing classmate is no longer held as `suspicious_length`; it stays ready with the soft flag `may_hold_missing`. Where this report says it is held, read `WO-4.5-verdict.md`, which graded the revised code.
