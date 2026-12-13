PASS WITH MANUAL CHECKS

There are no failures. Three of the four Acceptance lines are verified. The fourth can only become true once you write the verdict file from this report. That step is yours, not the implementer's, and nothing about it is wrong. `node tools/test.mjs` could not run. That is not a pass, but the file is WO-1.2's deliverable, as the brief says.

## Checklist (one sitting, on the laptop)
- [ ] Write `c:\dev\portfolios\.claude\dispatch\WO-1.1-verdict.md` from this report. Then run `ls .claude/dispatch` and confirm it lists all three files: `WO-1.1-brief.md`, `WO-1.1-result.md` and `WO-1.1-verdict.md`. Only then tick line 4 in `TESTING.md` and in the work order.

## Acceptance (read fresh from `plans/work-orders/phase-1-shell-store-roster.md` lines 46-75)

- ✅ **`TESTING.md` exists with an environment section naming the laptop browser and iPad Safari.**
  - `c:\dev\portfolios\TESTING.md` § Environment has a table with two rows. "Laptop browser — the primary device" gives the reason "Filing is a laptop job", citing DESIGN.md § Lessons. I checked that against `docs/DESIGN.md:382-385`, which says "Memory is the real limit… Filing is a laptop job".
  - "iPad Safari 👤 — the second device" is limited to the roster and the make-up list, as the Deliverable asks.
  - There is also a table for recording each pass, and § Phase 1 opens with the pipeline-check paragraph the Deliverable asks for.
- ✅ **`CHANGELOG.md` exists with `## [Unreleased]` and a real Phase 0 entry.**
  - `c:\dev\portfolios\CHANGELOG.md` line 10 is `## [Unreleased]`. Under it is a Phase 0 entry covering the spikes, the contract, the data model, the QR spec and the libraries.
  - I checked its facts against the sources:
    - The 15/15 count matches the ROADMAP Phase 0 section: 15 `[x]` and 0 `[ ]`.
    - The Shift-click range selection matches `docs/spike-folder-access.md:8`.
    - The Bearer-header export succeeding, and the predicted CORS block being wrong, match `docs/spike-tab-export.md:60,72`.
    - `PF1|…`, version 3 and US Letter match `docs/qr-spec.md:17,77,86`.
    - "Student ids are the app's own, never school-issued" matches `qr-spec.md:32`.
    - All five library versions match `docs/libraries.md:12-16`.
    - Apache 2.0, Node test scripts plus `TESTING.md`, and Planbook's Google project match `ROADMAP.md:207-213`.
  - One observation, not a finding: entries use `### <title> — <date>` rather than Keep-a-Changelog's Added/Changed subheadings. The implementer says this follows Planbook's own form. The work order asks only for "Keep-a-Changelog shape, `## [Unreleased]` at the top", and this meets it.
- ✅ **No dependency manifest anywhere in the repo.**
  - I ran `find . \( -name package.json -o -name package-lock.json -o -name node_modules -o -name yarn.lock -o -name pnpm-lock.yaml -o -name deno.json \) -not -path './.git/*'` from the repo root. It printed nothing (exit 0).
- 🙋 **`.claude/dispatch/` holds the brief, result and verdict.**
  - What I established: `ls` shows `WO-1.1-brief.md` and `WO-1.1-result.md` present, and no verdict yet.
  - What remains: you write the verdict and confirm the listing (the checklist above). The brief, §3, planned for this line to be open when the implementer reported. It is correctly left `[ ]` in `TESTING.md` and in the work order.

## Mechanical pass
- `node tools/test.mjs` printed `Error: Cannot find module 'c:\dev\portfolios\tools\test.mjs'` (MODULE_NOT_FOUND) and exited 1. This is not a pass. It was expected: `tools/` holds only `serve.mjs`, and the brief forbids creating the runner (WO-1.2). Nothing in this work order is code it would test.
- `node c:/dev/edu-style-guide/tools/conformance.mjs c:/dev/portfolios --skip design/` printed "4 files checked", "0 violations · 3 warnings" and "PASS — 0 violations across 1 app", exit 0. The warnings were already there and are in files untouched since HEAD:
  - TOUCH-04 at `app/index.html:53`
  - TOUCH-04 at `app/spike/tab-export/index.html:65`
  - SHAPE-01 at `mockups/interface.html:96`
- `git status --short` printed:
  - ` M plans/work-orders/phase-1-shell-store-roster.md`
  - `?? .claude/dispatch/`
  - `?? CHANGELOG.md`
  - `?? TESTING.md`
- `git diff --stat HEAD` shows one line changed. It is the work order's Status set to `🔍 AWAITING VERDICT`, which is your edit under README line 50.
- `git log -1` is `80e2abf`, the brief's starting commit, so nothing was committed or pushed.

**Standing sweep:**
- No `prefers-color-scheme` or `data-theme` outside vendor (grep exit 1).
- No CSS custom property outside vendor.
- `localStorage` is used only in the existing Phase 0 spikes (`app/spike/`, prefix `pfspike:`), holding typed Google config values. This work order did not touch them, but the prefix is not `portfolios_`. That is worth carrying into WO-1.5 or WO-1.6 if the spikes stay published.
- No core imports, because no `app/core/` exists yet.
- No student data added.
- No `.env` touched.
- No screen to serve, because the work order has no UI.

## Boundaries
- **Out of scope ("any app code") was honoured.** The only new files are `TESTING.md`, `CHANGELOG.md` and the result. The implementer also declined to create `tools/test.mjs`, fix the warnings or edit `CLAUDE.md`.
- **Ticks:** lines 1-3 are ticked in `TESTING.md` by the implementer, which README line 41 allows for lines it checked itself. None is a 👤 line, and I found evidence for each above. Line 4 is correctly unticked. Nothing is ticked in the work order or the ROADMAP.
- **Why it exists survived:** both files now exist before any box is ticked. The WO-1.1 changelog entry itself is drafted in the result (§5) for you to add after the verdict, not written early.

## Fixture assumption
This work order adds no data surface. The one claim that could hold only by circumstance is "no dependency manifest". It is true of today's tree, and nothing enforces it later. A `package.json` added in a later work order would go unnoticed unless WO-1.2's runner or seam check looks for one. Worth a line in WO-1.2's acceptance.

## Files inspected
- `c:\dev\portfolios\plans\work-orders\phase-1-shell-store-roster.md`
- `c:\dev\portfolios\plans\work-orders\README.md`
- `c:\dev\portfolios\plans\ROADMAP.md`
- `c:\dev\portfolios\.claude\dispatch\WO-1.1-brief.md`
- `c:\dev\portfolios\.claude\dispatch\WO-1.1-result.md`
- `c:\dev\portfolios\TESTING.md`
- `c:\dev\portfolios\CHANGELOG.md`
- `c:\dev\portfolios\docs\qr-spec.md`
- `c:\dev\portfolios\docs\libraries.md`
- `c:\dev\portfolios\docs\spike-folder-access.md`
- `c:\dev\portfolios\docs\spike-tab-export.md`
- `c:\dev\portfolios\docs\DESIGN.md`
- `c:\dev\portfolios\docs\data-model.md`

## What comes next
Running order row 2 is **WO-1.2, Core and shell folders, the seam check, and the test runner** (S, 🚩), which depends on WO-1.1. That dependency is met once the verdict file is written and you accept this verdict and tick WO-1.1. WO-1.2 also delivers the `tools/test.mjs` whose absence is noted above.
