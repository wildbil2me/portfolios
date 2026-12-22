# Brief — WO-4.7 The review screen

Dispatched 2026-12-22 by the wo-orchestrator (`/wo next`: row 27 of `plans/work-orders/run-order.md`; rows
before it are all done, WO-2.2 is in progress only for a hand-run line owed to WO-5.6).

## 1. The work order, quoted in full from `plans/work-orders/phase-4-split-review.md`

> ## WO-4.7 — The review screen
>
> **Ship** 1 · **Status** ⬜ NOT STARTED · **Size** M · **Depends on** WO-4.2, WO-4.5
> **Closes roadmap** Phase 4 → "Review screen: thumbnails, target file name, flags (short count is firm, long
> count is soft)."
>
> **Why it exists.** Nothing is filed without this screen (ROADMAP § The risk, the first of three load-bearing
> rules). It is where the teacher sees, for every section, whose it is, what it will be called, and what the
> app was unsure of, and confirms it.
>
> **Reference.** DESIGN.md § Review screen; the File panel in `app/index.html` (a placeholder today).
>
> **Deliverables**
> - **The File screen**: drop a scanned PDF (or choose it); progress per page while reading; then the review.
> - **Per section**: student and class, assignment, page range and count, a strip of small thumbnails (blanks
>   labelled), the target file name, and its flags. Unresolved sections first, then ready ones by class and
>   name. Each ready section has a **Confirm** tick; **Confirm all ready** ticks them together.
> - `fileName(student, assignment, suffix)` in `app/core/logic/naming.js`: the default pattern
>   `{assignment} - {last}, {first}` and characters Drive cannot hold replaced. The suffix comes from WO-4.11.
> - **Nothing is written** to the record or sent anywhere from this screen.
>
> **Out of scope**
> - Changing a section (WO-4.8). Uploading (Phase 5). Custom naming patterns (later, if asked for).
>
> **Acceptance**
> - [ ] A 30-student scan with one leading page and one unreadable code shows 28 ready sections, 2 unresolved
>       ones first, each with its page range and reason.
> - [ ] Each section shows its thumbnails, file name and flags; a short section's flag reads as firm, a long
>       one's as soft.
> - [ ] Reviewing writes nothing (`rev` unchanged) and makes no request to Google (the network panel).
> - [ ] `naming.js` is Node-tested, including a name with `/` and `:`.
> - [ ] `node tools/test.mjs` passes, and the conformance check shows no new violation.

The phase file's preamble (lines 1–33) also binds this work order: a split is a proposal and nothing in
Phase 4 writes the record or reaches Drive; every page kept, blanks labelled; the run always finishes and
quarantines what it is unsure of; and **memory is the real limit**: render the smallest thing you can, into
one reused canvas, and release each page.

## 2. Read first

- `CLAUDE.md` (root), in full: the seam rules, no student data in addresses, the CSP, the `ARCH-10` fence.
- `docs/DESIGN.md` § Direction, and § Part 2: splitting rules and **§ Review screen** (the flags list).
- `docs/core-contract.md`, especially § 3 (a split and a review write nothing), § 4 (what filing takes), § 5
  (which folder each piece belongs in).
- `docs/qr-spec.md` § 2 (reading a code).
- `docs/data-model.md` (the student, assignment and print records, the `rev`).
- `plans/work-orders/phase-4-split-review.md`: the preamble, and WO-4.2, WO-4.4, WO-4.5, WO-4.6, WO-4.8,
  WO-4.10, WO-4.11, WO-4.12 so you know what is theirs and leave it to them (WO-4.6 owns the
  "ready + unresolved = scanned" line on screen; WO-4.8 owns every change to a section; WO-4.11 owns the
  `(2)` suffix; WO-4.10 owns the memory measurement).
- rubricPrint, `c:\dev\hwg-rubricPrint\docs\decisions.md` §3, §5, §6, §12, §28 and § Known limits, and its
  review UI if it has one, before re-deciding anything it decided.
- The style book: `design/RULES.md`, `design/tokens.json`, `design/style-guide.html`.
- The previous briefs/results/verdicts in `.claude/dispatch/` for WO-4.2, WO-4.4, WO-4.5 and WO-4.12, for
  the shapes they return.

## 3. The state it starts from

- Last commit: `b4a3bf1 WO-4.4: done — every page kept, blanks labelled`. Tree clean.
- What earlier work orders left that this one stands on:
  - `app/core/pdf/read-scan.js` — `readScan(libs, scanBytes, canvas, { expected, onProgress })` (WO-4.2,
    WO-4.12): reads every page, crop then deep pass, with a progress callback; `coversFound`, `DEEP_DPI`.
  - `app/core/pdf/read-code.js` — `readCode`, `CROP`, `DPI`, `cropRect`.
  - `app/core/logic/split.js` — `splitPages(results)` (WO-4.3): sections, with `issue` for
    `leading_pages`, `unknown_format`, `unreadable_payload`, `cover_unread`.
  - `app/core/logic/blank.js` — `looksBlank`, `labelBlanks(sections, blank)` (WO-4.4).
  - `app/core/logic/quarantine.js` — `classify(sections, roster, assignments, prints)` and `REASONS`
    (WO-4.5), including `suspicious_length` (short / long against the print and the class norm).
  - `app/shell/libs.js` hands the vendored libraries in; `app/spike/pdf-check/` is the localhost check page.
  - The File panel in `app/index.html` (`data-screen-panel="file"`) is a placeholder ("Not built yet…").
  - `app/sw.js` `CACHE` is `portfolios-shell-v44`, and its SHELL list is hand-maintained: a new shell file
    goes in the list and the cache version goes up (see the rules at the top of `sw.js`).
  - `tools/tests/addresses.test.mjs` lists every place in `app/` that sends or navigates to an address; this
    work order should add none.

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

## 5. Where to report

- Your report: `.claude/dispatch/WO-4.7-result.md` — what you built, each Acceptance line with the command or
  file that proves it, what you could not prove (hand-run lines), and anything you deviated on and why.
- `TESTING.md`: add `### WO-4.7 — The review screen` under `## Phase 4 — Split & review a scan`, with
  the automated checks and the hand-run steps ("At the desk") the owner must run, naming the device. The
  30-student scan with one leading page and one unreadable code should be a fictional fixture the owner (or
  a check page) can produce without real student data.
- A `CHANGELOG.md` entry is the orchestrator's to draft; do not tick roadmap boxes.
