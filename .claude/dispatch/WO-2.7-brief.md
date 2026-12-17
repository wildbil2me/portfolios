# Brief — WO-2.7 Who has no folder yet

Dispatched 2026-12-17 by the wo-orchestrator (`/wo next`, row 14 of `plans/work-orders/run-order.md`).
Rows 1-13 are done except row 8 (WO-2.2), which is `🔨 IN PROGRESS` with only a hand-run line owed (the real
revoke), so it is not a `⬜ NOT STARTED` row and `next` passed over it. No row was skipped as blocked.

## 1. The work order, quoted in full from `plans/work-orders/phase-2-signin-folders.md`

## WO-2.7 — Who has no folder yet

**Ship** 1 · **Status** ⬜ NOT STARTED · **Size** S · 🚩 · **Depends on** WO-1.18
**Closes roadmap** Phase 2 → "🚩 "Who has no folder yet", per class — shown before printing, and on the
Roster screen."

**Why it exists.** A sheet printed for a student with no folder is work that cannot be filed when it comes
back (the roadmap's "Folders before printing"). The Roster screen already counts "No folder yet" (WO-1.9);
what is missing is the list a teacher can act on, and the same warning where printing starts, so it is seen
before paper is spent rather than after the scan.

**Reference.** `app/shell/roster.js` (the counts and the per-row badge it already draws); the Print panel in
`app/index.html`, which today is a "Not built yet" placeholder.

**Deliverables**
- **`folderGaps(doc, classId)`** in the shell: the students on that class's current roster with no
  `folderId`, in roster order. One function, used by both places below, so they cannot disagree.
- **On the Roster screen**, when a class has gaps: a caution callout (`.pf-callout`) naming how many and who,
  with **Set up folders** (WO-2.4) and each name's **Set folder** (WO-2.5) as the ways to fix it.
- **On the Print panel**, for the selected class, the same callout above the placeholder, so the warning is
  in place before Phase 3 builds printing behind it. Phase 3's print work order keeps it and **asks, never
  blocks**, before printing for a student in the list (this phase's decisions).
- **All classes** shows each class's gap count beside its name.
- Shell cache version bumped.

**Out of scope**
- The question asked at print time. There is no print yet; Phase 3 builds it, and it asks, never blocks.
- Dropped students: a student off every roster is not asked to have a folder.

**Acceptance**
- [ ] A class with three students missing a folder shows a callout naming the three, on the Roster screen
      and on the Print panel.
- [ ] A class where everyone has a folder shows no callout in either place.
- [ ] Setting a folder (by any route) removes that student from both lists without a reload.
- [ ] All classes shows each class's count, and it matches the class's own list.
- [ ] `folderGaps()` is tested in bare Node: roster order, dropped students left out, a class with none.
- [ ] `node tools/test.mjs` passes, and the conformance check shows no new violation.

## 2. What to read first

- `CLAUDE.md` (the repo root).
- `plans/work-orders/phase-2-signin-folders.md`, from the top down to the end of "Owner decisions, settled
  2026-12-15", in particular the note under the Running order table: *"WO-2.7 needs no Google code and can
  run at any point in the phase; it is last only because its fix buttons are better once WO-2.4 and WO-2.5
  exist to point at. If it runs first, its 'set up folders' action says the feature is coming, as the Print
  and File placeholders do today."* and the decision "A missing folder asks before printing; it never
  blocks".
- `plans/ROADMAP.md` Phase 2 (the box this closes) and "Folders before printing".
- `docs/core-contract.md` § 2a (`folderId`) and § 5 (what belongs in `app/shell/`).
- `docs/data-model.md` (classes, rosters and their order, dropped students, `folderId` / `folderName`).
- `app/shell/roster.js`: the header comment, the stats and table drawing near lines 198-270 (the existing
  "With a folder" / "No folder yet" counts and the per-row `badge-warn` "No folder yet"), and the
  "Set up folders" section from line ~1284 (WO-2.3/WO-2.4) for how that flow is opened.
- `app/shell/roster-folders.js` (WO-2.4's plan and its one write), `app/shell/roster-hand.js` (the
  add-student dialog takes a folder link, WO-1.13), `app/shell/roster-csv.js` (`folderFrom()`): these are
  the routes by which a folder is set today.
- `app/index.html`: the Print panel (`data-screen-panel="print"`, its `data-with-roster` "Not built yet"
  placeholder) and the class tabs; `app/shell/nav.js` (the tabs, `ALL_CLASSES`, which screens each tab
  carries) and `app/shell/class-fill.js`.
- `app/shell/shell.css` § "THE IN-DIALOG CALLOUT (WO-1.18)" — `.pf-callout` was built for dialogs; read
  its comment before using it on a panel (it may need a panel-level rule, kept within the style book).
- `design/RULES.md` (start here for any visible element), `design/tokens.json`.
- `app/sw.js` header rules 1-2 (the hand-maintained `SHELL` list, the hand-bumped `CACHE`).
- `tools/tests/` for the house test style (`node:assert`, plain functions, bare Node).
- Nothing to lift from Planbook or rubricPrint for this one.

## 3. The state it starts from

- Last commit: `3d9fe78` "WO-5.1: done — a save the core can wait for, verified (line 4 reworded)". The
  tree is clean.
- **WO-2.4 is done** (Set up folders… on the Roster screen: Picker, then the confirm dialog). **WO-2.5 is
  NOT built**, so there is no per-student "Set folder" action yet. The phase note above says what to do
  when a fix button points at work not yet built: it says the feature is coming, as the placeholders do.
  Decide how each name's **Set folder** behaves until WO-2.5 lands (for example, saying it is coming, or
  routing to an existing route such as Set up folders…), keep it honest, and say in the report which you
  chose and why. Do not build WO-2.5's paste-a-link / one-pick flow: that is WO-2.5's.
- **WO-2.2 is `🔨 IN PROGRESS`** with only a hand-run line owed; its code is in the tree. Do not touch it.
- **"All classes shows each class's gap count beside its name"**: All classes is a tab (`ALL_CLASSES`,
  `''`) that carries Assignments and File, not Roster; the class names appear on the tabs and possibly on
  the All classes screens. Decide where "beside its name" is drawn, keep it consistent with the class's
  own list (Acceptance line 4), and say in the report where you put it and why.
- "Without a reload" (Acceptance line 3): find how the Roster screen redraws after the store changes today
  (WO-2.4's Save, the add-student dialog, a re-import) and make both lists, and the All classes counts,
  follow the same path.
- `app/sw.js`: the shell cache is `portfolios-shell-v31`. Bump it (the work order asks), and add any new
  shell file to `SHELL` (`tools/tests/sw.test.mjs` checks it).
- `TESTING.md` has `## Phase 2 — Google sign-in & portfolio folders`; its last entry is
  `### WO-2.4 — The app proposes, the teacher confirms` (before `## Phase 3`).
- The conformance check, as previous verdicts ran it:
  `node c:/dev/edu-style-guide/tools/conformance.mjs c:/dev/portfolios --skip design/` — the last run
  printed `0 violations · 1 warning` (the existing `mockups/interface.html:96 [SHAPE-01]` warning).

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

(Out of scope here, literally: the question asked at print time (no print exists; Phase 3 builds it), and
dropped students (a student off every roster is not asked to have a folder). `folderGaps()` is a shell
function, as the work order says, not core.)

## 5. Where to report

- Your report: `.claude/dispatch/WO-2.7-result.md`.
- `TESTING.md`: under `## Phase 2 — Google sign-in & portfolio folders`, after the WO-2.4 entry, add
  `### WO-2.7 — Who has no folder yet`.
- Do not edit `CHANGELOG.md`, `plans/ROADMAP.md` or the phase file: the orchestrator drafts those for the owner.
