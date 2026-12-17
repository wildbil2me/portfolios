# Handoff — 2026-12-17

A note for picking this up on another machine. Delete or rewrite it once it has been read; the
work orders and [ROADMAP.md](ROADMAP.md) stay the record.

## Where things stand

- **WO-3.6** (choose the prompt Doc): committed as `b3a86f7`, verdict **PASS WITH MANUAL CHECKS**, Status
  still `🔍 AWAITING VERDICT`. Lines 2, 3 and 5 were verified; nothing is ticked yet. **The owner's hand
  run is owed**: the 👤 steps in `.claude/dispatch/WO-3.6-verdict.md` (and `TESTING.md` § WO-3.6), at
  localhost:5178 and then on the live site. It covers lines 1 and 4 (Google's real Picker lists Docs
  only; a real Doc's name shows).
- **The maintenance step for WO-3.6 has not been applied.** After the hand run passes, apply it all at
  once:
  - tick all five Acceptance lines in `plans/work-orders/phase-3-print.md` and set `✅ DONE — <date>`;
  - tick lines 1 and 4 in `TESTING.md` § WO-3.6 (2, 3 and 5 are already ticked there);
  - tick the roadmap box "🚩 **Choose the prompt Doc in the Picker.**" and recount the dashboard
    (Phase 3 to 4/10, Overall to 44/94);
  - add this changelog entry under `## [Unreleased]`, drafted by the orchestrator:

    ```
    ### Choose the prompt — 2026-12-17

    - The Print screen of a class starts with its first step (WO-3.6): Choose the prompt… opens Google's
      picker on Google Docs only (folders can be opened, never chosen), and the chosen Doc's name shows with
      Change… to pick another. Cancelling changes nothing. There is no box to paste a link: under
      `drive.file` only a picked Doc can be read. The choice is held for the session, per class, and nothing
      is saved; the rest of the screen says what comes next. The no-folder callout stays above it.
      `pickDoc()` in app/shell/picker.js, app/shell/print.js. Shell cache v35.
    ```
- **Next after that:** WO-3.7 (the Doc's tabs) and WO-3.8 (the assignment), rows 18 and 19 of
  `plans/work-orders/run-order.md`. Each depends only on WO-3.6, so neither can start until it is done.
- **WO-2.2** stays `🔨 IN PROGRESS`; its owed line 4 (a real revoke) now runs with WO-5.6's 🙋 line, so
  `/wo next` passes over it.

## Before anything else on the new machine

1. **Pull**, and **serve on port 5178** (`node tools/serve.mjs`). The OAuth origins and browser storage
   are keyed to it.
2. **Browser storage does not travel.** The year (classes, students, folders) lives in that browser's
   IndexedDB. Restore it from a Settings backup, or start a fresh year from the fictional sample in
   `c:\dev\hwg-rubricPrint\data\planbook-sample-backup.json`. Nothing real goes in the repo.
3. **A stale page means the service worker.** The cache should read `portfolios-shell-v35` (DevTools →
   Application → Cache storage). If not: Service workers → Update on reload (or Unregister), and reload.
   A reload signs you out of Google, so do this before signing in.
4. **`node tools/test.mjs`** before every push.

## Working agreements that live outside the repo

Claude's memory does not travel between machines:

- **Each `/wo` is started by the owner from a fresh chat.** Claude doesn't dispatch the next work order
  unasked.
- **The 👤 checklist opens by saying whether there is work**: "You have N things to run" or "Nothing for
  you to run".
- Nothing is ticked, committed or pushed without the owner's say-so (also in `CLAUDE.md`).
- `c:\dev\hwg-rubricPrint` (its `docs/decisions.md`) is the field-tested source cited as "rubricPrint §n".
  Clone it beside this repo.
