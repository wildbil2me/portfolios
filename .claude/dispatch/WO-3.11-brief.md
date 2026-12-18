# Brief: WO-3.11 — Choose the students

Dispatched 2026-12-18 by the wo-orchestrator, `/wo next` (row 22 of `plans/work-orders/run-order.md`;
rows 1–21 are done or, for WO-2.2, in progress with an owed live-site step that does not block this row).
Dependencies WO-3.5 ✅ DONE 2026-12-15 and WO-2.7 ✅ DONE 2026-12-17.

## 1. The work order, quoted in full from `plans/work-orders/phase-3-print.md`

## WO-3.11 — Choose the students

**Ship** 1 · **Status** ⬜ NOT STARTED · **Size** S · **Depends on** WO-3.5, WO-2.7
**Closes roadmap** Phase 3 → "Choose students (leave someone out; one extra copy)."

**Why it exists.** Every student gets a sheet by default, the absent included (their sheet goes in the make-up
folder; DESIGN.md § How it works). Sometimes one is left out on purpose, and sometimes one sheet is needed
twice. And a student with no folder yet is asked about here, not discovered at filing (Phase 2's decisions).

**Reference.** DESIGN.md § How it works; Phase 2's decisions (ask, never block); `folderGaps()` (WO-2.7).

**Deliverables**
- **The students step**: the class's current roster in roster order, all ticked; untick to leave out;
  **+1** on a student adds an extra copy of their sheet. The count of sheets and pages is shown.
- **If any ticked student has no folder**, the step asks before going on: print anyway, leave them out, or
  set up their folders first. It never blocks.
- Dropped students are not listed.

**Acceptance**
- [ ] All current students are ticked by default, in roster order; unticking one removes their copy.
- [ ] +1 adds a second identical copy for that student, next to the first.
- [ ] With a student missing a folder, the question appears with its three choices, and each does what it
      says.
- [ ] `node tools/test.mjs` passes.

*(End of the quote. The status line above is as it stood when quoted; the orchestrator owns that field.)*

## 2. Read first

- `CLAUDE.md` (all of it: the seam rules, no student data in any address, the CSP, `ARCH-10`, the style book).
- `plans/work-orders/phase-3-print.md`, the header: the two ordering rules (rule 2: nothing is recorded as
  printed until preflight passes and the teacher confirms; that is WO-3.12's, not this one's) and "A student
  with no folder is asked about at print time, never blocked".
- `docs/DESIGN.md` § How it works (every student by default, the absent included) and Phase 2's decisions
  in `plans/work-orders/phase-2-signin-folders.md` (ask, never block).
- `docs/data-model.md` (§ Students: what "current" and "dropped" mean on the record, and roster order;
  § Prints, for the shape WO-3.12 will record, so the list this step hands on fits it).
- `docs/qr-spec.md` § 6 (padding: an odd-page prompt gets a blank after every copy, which the sheet/page
  count must reflect) and `docs/core-contract.md` § 2a (the roster snapshot's `[{ id, first, last }]`).
- `plans/ROADMAP.md` Phase 3: the box `- [ ] Choose students (leave someone out; one extra copy).` (line 326).
- The code this builds on:
  - `app/shell/folder-gaps.js` — `folderGaps(doc, classId)`, the one answer to "who in this class has no
    folder" (WO-2.7). Use it; do not write a second rule.
  - `app/shell/roster-folders.js` (WO-2.4's range setup) and `app/shell/folder-one.js` (WO-2.5's one
    student's folder): where "set up their folders first" leads.
  - `app/core/pdf/class-pdf.js` — `buildClassPdf(libs, promptBytes, copies, …)`: `copies` is the print
    order, duplicates allowed; its `pages`/`padded` give the page arithmetic.
  - `app/shell/print.js` (the Print screen and its steps), `print-export.js` (`chosenSnapshot(key)` gives
    `{ …, pages, … }`), `print-assignment.js`, `print-stamp-areas.js`, `app/index.html` (the Print
    screen markup, and its "Next, not built yet" line), `app/shell/shell.css`, `app/shell/edit-strip.js`
    (read-only windows), `app/shell/live-region.js`, `app/sw.js`.
  - `app/shell/roster.js` for how roster order and current/dropped students are drawn elsewhere.
- `.claude/dispatch/WO-3.8-result.md`, `WO-3.9-result.md` and `WO-3.10-result.md` for how Print screen
  steps were built and tested (Node for pure parts; Playwright on localhost with Google calls intercepted).
- The style book: `design/RULES.md` (checkboxes, counts, callouts, buttons, `A11Y-*`), `design/tokens.json`.

## 3. The state it starts from

- Last commit: `3ea43a7 WO-3.10: done — warn when the stamp areas hold something` (2026-12-18). The tree
  is clean.
- The Print screen has three built steps: the prompt Doc (WO-3.6), its tab with the export and the
  stamp-area callouts (WO-3.7, 3.9, 3.10), and the assignment (WO-3.8). `app/index.html` line ~237 says
  "Next, not built yet: the students, then printing." After this work order the students are built:
  update that line so it stays true (printing is still to come, WO-3.12).
- **Making the class PDF, preflight, the "I printed it" confirmation and the print record are WO-3.12's.**
  This step produces the chosen list of copies (and the folder answer) for WO-3.12 to use; it does not print,
  record or upload anything. Export the list in a form WO-3.12 can hand straight to `buildClassPdf` as
  `copies`.
- Per print.js's header, Print-screen choices are held in module memory, per year document and class, not
  written to the year document, IndexedDB, localStorage or any address. Follow the same rule for the ticks
  and +1s unless the work order says otherwise (it does not).
- `app/sw.js` cache is `portfolios-shell-v39`. Any new or changed shell file means bumping it and listing
  new files in `SHELL`.
- WO-2.2 is `🔨 IN PROGRESS` only for an owed live-site revoke step; it does not touch this work.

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

- Your report: `.claude/dispatch/WO-3.11-result.md`. Mark each Acceptance line with what you ran and what it
  printed: the test file and assertions for the pure parts (default ticks in roster order, dropped excluded,
  untick removes, +1 adjacent and identical, the sheet/page count with and without padding, each of the
  three folder answers), and how you saw the step on the Print screen itself (Playwright with Google
  intercepted, or not at all). Include the conformance check's output.
- `TESTING.md`: add `### WO-3.11 — Choose the students` under `## Phase 3 — Print cover sheets`, after
  `### WO-3.10 — Warn when the stamp areas hold something` (before `## Phase 4`), with any "At the desk"
  or "On the iPad" steps a person must run, device and browser named.
