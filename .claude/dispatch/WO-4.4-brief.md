# Brief — WO-4.4 Every page kept, blanks labelled

Dispatched 2026-12-22 by the wo-orchestrator, from `/wo next` (row 26 of `plans/work-orders/run-order.md`;
rows 1–25 are done, except WO-2.2, which is in progress for an owed hand check and does not gate this one).

## 1. The work order, quoted in full from `plans/work-orders/phase-4-split-review.md`

> ## WO-4.4 — Every page kept, blanks labelled
>
> **Ship** 1 · **Status** ⬜ NOT STARTED · **Size** S · 🚩 · **Depends on** WO-4.2, WO-4.3
> **Closes roadmap** Phase 4 → "🚩 Every page kept, blanks labelled, never dropped (rubricPrint §5)."
>
> **Why it exists.** A blank side is evidence: the scanner caught it, and it really was empty. rubricPrint
> first dropped blanks and later deleted that whole subsystem, because a "blank" that held faint pencil was
> work thrown away (§5). Here a blank is labelled so the review is easier to read, and it is filed with the
> rest.
>
> **Reference.** rubricPrint `docs/decisions.md` §5.
>
> **Deliverables**
> - `app/core/logic/blank.js`: `looksBlank(histogram)` from a page's grey levels (ink fraction under a
>   threshold), pure and Node-tested; the threshold chosen from the field-test scan's real blanks and marked
>   pages, and recorded in the file.
> - `read-scan.js` reports each page's grey histogram from the thumbnail it already renders, so no page is
>   rendered twice.
> - Sections carry, per page, `blank: true` where it looks blank. **No function removes a page.**
>
> **Acceptance**
> - [ ] On the field-test scan, the duplex backs are labelled blank and the marked pages are not; misses are
>       recorded with the threshold in `TESTING.md`.
> - [ ] The page count of every section is the same with blank detection on or off (a test).
> - [ ] No code path drops or skips a blank page (a grep for any filter on `blank`).
> - [ ] `node tools/test.mjs` passes.

The phase file's four rules (top of `phase-4-split-review.md`) apply, in particular rule 1 (**nothing is
inferred from blank pages**: a blank never starts or ends a section) and rule 2 (every page kept). Its
memory note applies too: render the smallest thing, into one reused canvas, and release each page. The
deliverable says it outright: the histogram comes from the thumbnail `read-scan.js` already renders.

## 2. Read first

- `CLAUDE.md` (the repo root), all of it, especially the seam rules and the student-data rules.
- `docs/core-contract.md` (§ 3: a split and a review write nothing; § 5: what belongs in each code folder).
- `docs/qr-spec.md` § 2 (reading a code) and § 8 (the field test).
- `docs/DESIGN.md` § Part 2 (splitting rules and the review screen).
- rubricPrint `c:\dev\hwg-rubricPrint\docs\decisions.md` **§5** (the reference: why blank-dropping was deleted),
  and §3, §28 and § Known limits for context.
- `plans/work-orders/phase-4-split-review.md`: the phase header, WO-4.2, WO-4.3, WO-4.5 and WO-4.12 (what
  this builds on), and WO-4.6 / WO-4.7 (what will consume `blank`, so the shape you choose suits them; do
  not build them).
- `TESTING.md` § Phase 4, especially `### WO-4.1` (the field test: what the scans hold) and `### WO-4.2` /
  `### WO-4.12` (how the field-test scans were run through the PDF check page).
- `design/RULES.md`, if you touch anything visible (e.g. the PDF check page's report).

## 3. The state it starts from

- Last commit: `c6526a0 WO-4.12: done — a cover seen but not read`, on `main`. Tree clean.
- `app/core/pdf/read-scan.js` (WO-4.2, extended by WO-4.12): reads every page, crop first then the deep
  pass, and reports `seen` for a cover seen but not read. It already renders each page once; the histogram
  must come from that render.
- `app/core/logic/otsu.js` exists (grey-level thresholding used by the reader); look at it before writing a
  second histogram routine.
- `app/core/logic/split.js` (WO-4.3, WO-4.12): the boundary rule, `splitPages`, including `cover_unread`
  sections. `app/core/logic/quarantine.js` (WO-4.5, WO-4.12): `classify()`. `tally()` does **not** exist
  yet (it is WO-4.6's); do not build it.
- The PDF check page `app/spike/pdf-check/` (`index.html`, `pdf-check.js`, `scan-report.js`) is where
  earlier work orders ran the field-test scans in a browser; localhost only. Later work orders add their
  rendering checks to it.
- **The field-test scans** are on disk, gitignored, real student work:
  `data/scan_wtoomey_2026-12-16-08-11-54.pdf` and `data/scan_wtoomey_2026-12-16-08-31-22.pdf` (62 pages
  each; 30 covers read). Read them locally to choose and check the threshold. **Never copy them, or any
  page, crop or histogram dump that could identify a student, into the repo or a fixture.** Record only
  counts, page numbers and ink fractions in `TESTING.md`. Fixtures for Node tests are synthetic histograms,
  or drawn pages, in `tools/tests/`.
- Every work order bumps the cache version in `app/sw.js` if it changes anything `app/` serves, and edits
  `TESTING.md` and `CHANGELOG.md` only as the maintenance step allows (the implementer writes its
  `TESTING.md` section; `CHANGELOG.md` is the orchestrator's, on the owner's say-so).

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

(WO-4.4 has no **Out of scope** list. Read its scope as the three deliverables: no review-screen label, no
`tally()`, no arithmetic on screen. Those are WO-4.7 and WO-4.6.)

## 5. Where to report

- Your report: `.claude/dispatch/WO-4.4-result.md`. Give each Acceptance line its evidence (the command
  run and what it printed, or the file and line), say plainly what you could not check, and list the files
  changed.
- `TESTING.md`: add `### WO-4.4 — Every page kept, blanks labelled` under `## Phase 4 — Split & review a scan`,
  in running order (after `### WO-4.3`, before `### WO-4.5`). It holds the threshold, the field-test
  result per scan (blanks labelled, marked pages labelled, misses by page number), and any hand-run steps
  for the owner ("At the desk"), written so they can be run cold.
