# Brief — WO-4.8 Assign, split, confirm a cover

Dispatched 2026-12-22 by the wo-orchestrator (`/wo next`: run-order row 29; WO-4.7 and WO-4.12 are both ✅ DONE).

## 1. The work order, quoted in full from `plans/work-orders/phase-4-split-review.md`

## WO-4.8 — Assign, split, confirm a cover

**Ship** 1 · **Status** ⬜ NOT STARTED · **Size** M · **Depends on** WO-4.7, WO-4.12 (for the confirm
step, added 2026-12-21)
**Closes roadmap** Phase 4 → "Move pages between sections, merge, split, assign an unresolved range to a
student", **with WO-4.13** (split 2026-12-22: this half is the one Ship 1 cannot do without; WO-4.13 has
moving pages, merging any two neighbours, and undo).

**Why it exists.** An unresolved range must be assignable by hand, or a late student's unreadable sheet can
never be filed. And a cover the reader missed outright joins the student before it (§ the read path, step 4)
under a soft ⚠ Long flag that does not hold it: without a split, two students' pages would be filed as one.
rubricPrint never closed this gap (DESIGN.md § Lessons); here it is in the review from the start.

**Reference.** DESIGN.md § Review screen; core-contract.md § 1 (review logic is the core's).

**Deliverables**
- `app/core/logic/review.js`, pure: `splitAt(sections, i, page)`, `merge(sections, i)` (a section into the
  one before it, which "Not a cover" needs), `assign(section, studentId)` and `exclude(section)`, each
  returning new sections (never mutating), each keeping every page somewhere. An assigned section is
  re-classified by WO-4.5's rules (an assigned unknown student is still checked for a folder and a length).
  WO-4.13 adds `movePages` to the same file.
- **On the review screen**: split a section at a page (a "New section from here" on a thumbnail; the new
  section starts unresolved, for assigning); assign an unresolved section to a student from the roster
  (searchable by name); exclude a section (kept in the arithmetic as unresolved, never filed). Each change
  ends in `paintFile()`, so WO-4.6's sum is recomputed.
- **Confirm a cover seen but not read** (added 2026-12-21, from WO-4.12; as ZipGrade does). A
  `cover_unread` section is labelled "Cover found, code unreadable" and shows its first page's **name
  block** cropped (qr-spec.md § 5: x 0.50–5.50, y 0.30–1.21 in, padded 0.3 in on every side, because Fit
  to printable area moves the stamp up to 0.3 in). Under it: **the students missing from this scan first**,
  one button each; then the roster search; then **"Not a cover"**, which merges the section into the one
  before it. The student id is in the crop, so two students who share a name can be told apart.
- `tools/tests/review.test.mjs`: every operation keeps `tally()` balanced; assigning re-runs the checks;
  nothing is mutated.

**Acceptance**
- [ ] Each operation is tested, and `tally()` balances after every one.
- [ ] An unresolved range assigned to a student becomes ready only if WO-4.5's checks pass for them.
- [ ] Splitting a ⚠ Long section at the page where a missed cover sits, then assigning the new section,
      leaves two sections with the right counts, names and flags, and the sum unchanged.
- [ ] A `cover_unread` section shows the whole name block, name, class and id, on a cover printed at 92%
      (Fit to printable area), and lists the students missing from the scan before any other.
- [ ] "Not a cover" merges a `cover_unread` section into the one before it, and `tally()` balances.
- [ ] `node tools/test.mjs` passes.

## 2. Read first

- `CLAUDE.md` (the project's rules: the core/shell seam, no student data in any address, the CSP, the style book, `ARCH-10`).
- `plans/work-orders/phase-4-split-review.md`: the phase preamble (its four rules, and memory), WO-4.5, WO-4.6, WO-4.7, WO-4.12 and WO-4.13 (so you build **only** WO-4.8's half: no `movePages`, no general merge offered on every section, no undo).
- `docs/DESIGN.md` § Review screen (line ~304) and § Part 2 (splitting rules).
- `docs/core-contract.md` § 1 (review logic is the core's), § 3 (a split and a review write nothing), § 4 (filing takes only what was confirmed; a broken invariant is a thrown bug), § 5 (what belongs in which folder).
- `docs/qr-spec.md` § 5 (the name block: x 0.50–5.50 in, y 0.30–1.21 in; the brief's crop pads 0.3 in on every side because Fit to printable area moves the stamp up to 0.3 in) and § 4 (the page).
- `docs/data-model.md` for the roster record (student ids, names, classes).
- rubricPrint: `c:\dev\hwg-rubricPrint\docs\decisions.md` §3 (a code starts a section; nothing else inferred), §5 (every page kept), §6 (the split is a proposal; the review is acceptance), §28 (quarantine, don't refuse). Read, don't re-decide.
- `design/RULES.md` and `design/tokens.json` for every visible element; `design/style-guide.html` for the components (buttons, search field, list).

## 3. The state it starts from

- Last commit: `98a0ffa Plan: split WO-4.8 into WO-4.8 (assign, split, confirm a cover) and WO-4.13`. Tree clean.
- **Core already there** (`app/core/logic/`): `split.js` (sections from per-page reads; a `{ seen: true }` page opens a `cover_unread` section, WO-4.12), `quarantine.js` (WO-4.5's classification: ready vs held, issues incl. `cover_unread`, folder and length checks), `tally.js` (`tally(sections, scanned)` → `{ scanned, ready, unresolved }`, throws if the sum breaks; WO-4.6), `blank.js` (WO-4.4's blank labels). `review.js` does not exist yet: you create it.
- **Shell already there**: `app/shell/file.js` (`paintFile(store)` at ~line 158; its header comment at ~line 44 already expects WO-4.8's changes to end in `paintFile()`), `app/shell/file-review.js` (the review list, WO-4.7; it already labels `cover_unread` at ~line 182 and its comment at ~line 124 names WO-4.8), `app/shell/shell.js` (wires the File screen's actions, ~line 211). Thumbnails and the page renderer are WO-4.7's; reuse them, and render the name-block crop the smallest it can be, into the reused canvas, releasing each page (the phase's memory rule).
- **WO-4.6 is 🔨 IN PROGRESS**, owing its line 2 ("After any move, merge, split or assignment … it is recomputed and still balances"), which closes with WO-4.13. Your split, assign, exclude and "Not a cover" merge must each end in `paintFile()` so that line's split/assign half is true when WO-4.13 adds the rest. Do not edit WO-4.6's status or boxes.
- `app/sw.js`: `CACHE = 'portfolios-shell-v46'`. Bump it and add to its history comment if you change any shell file; add any new `app/` file to its SHELL list (`tools/tests/sw.test.mjs` checks).
- `TESTING.md`: Phase 4's section ends with `### WO-4.6 — The arithmetic on screen` (~line 3608) before `## Phase 5`. WO-4.7's TESTING steps use a fixture backup and scan you can reuse for the hand-run steps.
- New fixtures, if any, are fictional and go in `tools/tests/fixtures/` or `data/samples/`.
- If you add any address-sending code (you should not need to), `tools/tests/addresses.test.mjs` must list it.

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

(WO-4.8 has no **Out of scope** heading; treat WO-4.13's Deliverables — `movePages`, merging any two neighbours offered for every section, undo — as out of scope.)

## 5. Where to report

- Write your report to `.claude/dispatch/WO-4.8-result.md`: what you built, file by file; each Acceptance line with the command or file that shows it; what you could not check and why (anything needing a real printed page at 92% is 🙋 for the owner, not a tick); the test and conformance output.
- Add `### WO-4.8 — Assign, split, confirm a cover` to `TESTING.md` under `## Phase 4 — Split & review a scan` (after WO-4.6's section), with the automated checks and the hand-run steps ("At the desk") the owner runs, including the 92%-printed cover's name-block crop.
- You may tick only Acceptance lines you genuinely checked, in the work order. Do not change its Status, the roadmap, the dashboard or `CHANGELOG.md`.
