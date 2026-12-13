# Result: WO-1.1 — `TESTING.md`, `CHANGELOG.md` and the work-order spine

Implementer, 2026-12-13. Nothing committed or pushed. The work order's Status, `ROADMAP.md` and the dashboard are untouched.

## 1. Acceptance lines

- **`TESTING.md` exists with an environment section naming the laptop browser and iPad Safari.** Met.
  `TESTING.md` line 21 is `## Environment`. Its table names **Laptop browser** as the primary device (line 27),
  citing DESIGN.md § Lessons from hwg-rubricPrint ("Memory is the real limit": filing is a laptop job). It names
  **iPad Safari** 👤 as the second device (line 28), for the roster and the make-up list, installed to the home
  screen and served over HTTPS. A per-pass table records the device, browser and date. Ticked in `TESTING.md`.
- **`CHANGELOG.md` exists with `## [Unreleased]` and a real Phase 0 entry.** Met. `CHANGELOG.md` line 10 is
  `## [Unreleased]`, followed by `### Phase 0: the architecture decided, the spikes run — 2026-12-13`. The entry
  summarises the direction, both spikes' outcomes, the contract and data model, the frozen QR spec, the vendored
  libraries and the four decisions, each linking its doc. Sources: ROADMAP § Phase 0, the six docs and `git log`.
  Ticked in `TESTING.md`.
- **No dependency manifest exists anywhere in the repo: no `package.json`, no `node_modules`.** Met.
  `find . \( -name package.json -o -name package-lock.json -o -name node_modules \) -not -path './.git/*'`, run from
  `c:/dev/portfolios` after the files were written, printed nothing (exit 0). Ticked in `TESTING.md`.
- **`.claude/dispatch/` holds `WO-1.1-brief.md`, `WO-1.1-result.md` and `WO-1.1-verdict.md`.** **Not met when I
  reported. Left `[ ]`.** `ls .claude/dispatch` printed only `WO-1.1-brief.md` before I wrote this file, which is
  the second. The verdict is the orchestrator's to write after the verifier returns.

### Standing checks

- `node tools/test.mjs`: **could not be met by running it.** The file does not exist yet; it is WO-1.2's
  deliverable. Running it printed `Error: Cannot find module 'C:\dev\portfolios\tools\test.mjs'` and exited 1. As
  the brief instructs, I did not create it.
- Conformance: `node c:/dev/edu-style-guide/tools/conformance.mjs c:/dev/portfolios --skip design/` printed
  `0 violations · 3 warnings` and `PASS — 0 violations across 1 app`. The three warnings come from files that were
  already there (TOUCH-04 in `app/index.html:53` and `app/spike/tab-export/index.html:65`, and SHAPE-01 in
  `mockups/interface.html:96`). This work order touched none of them.
- No student data, no `.env` touched, no app code.

## 2. Files changed

- `c:\dev\portfolios\TESTING.md` (new)
- `c:\dev\portfolios\CHANGELOG.md` (new)
- `c:\dev\portfolios\.claude\dispatch\WO-1.1-result.md` (this report)

## 3. Decisions the work order did not settle

- **Only § Phase 1 exists in `TESTING.md`.** Later phases are not stubbed out. They get a section when they open,
  the same rule the work orders follow (a section written two phases early describes nothing). The deliverable says
  "one section per phase, filled as work orders land", and I read that as one section added as each phase opens.
  If the owner wants empty headings for Phases 2 to 8 now, that is a small edit.
- **Laptop browser named as "a current Chromium browser (Chrome or Edge)".** The docs never name the owner's
  browser. The exact browser and version go in the per-pass table, not in the environment definition.
- **The pipeline's own check is a paragraph, not a checkbox.** It sits at the top of § Phase 1, and the checkbox for
  it is WO-1.1's fourth Acceptance line. Writing a second, duplicate checkbox would mean two ticks for one fact.
- **Ticks in `TESTING.md`.** I ticked lines 1 to 3 because I checked them myself (the evidence is in the italic
  note there). Line 4 is not ticked. I did not tick anything in the work-order file; the orchestrator does that
  after the verdict.
- **CHANGELOG shape.** I followed Planbook's own form, not Keep-a-Changelog's Added/Changed subheadings. That
  means `## [Unreleased]`, then one `### <what changed> — <date>` per entry, with bulleted bold lead-ins and the
  work order cited. Keep-a-Changelog is linked in the intro.

## 4. Out-of-scope temptations declined; conventions set

- Declined: creating `tools/test.mjs` (WO-1.2), fixing the three pre-existing conformance warnings, and updating
  `CLAUDE.md`'s layout table to list the two new files. The maintenance protocol's step 5 covers `CLAUDE.md`,
  and that is the orchestrator's call.
- **Conventions set:**
  - `TESTING.md` has a legend at the top (`[x]`/`[ ]`, 👤, dated italic notes, failures kept beside their
    retests), lifted from Planbook.
  - Each `### WO-x.y` section has the Acceptance lines copied verbatim, followed by one italic paragraph
    beginning `*<date>, <who>, on <device>*` that gives the evidence line by line.
  - Changelog entries are `### <title> — <date>`.

## 5. Draft `CHANGELOG.md` entry (for the orchestrator, after the verdict)

```
### `TESTING.md` and `CHANGELOG.md` started; the first `/wo` run — 2026-12-13

WO-1.1. No app code.

- **`TESTING.md`**: the hand-run checklist, Planbook's shape. The laptop browser is the primary device,
  because filing is a laptop job. iPad Safari, installed to the home screen, is the second device, for the
  roster and the make-up list. Each phase gets a section and each work order a `### WO-x.y` with its
  Acceptance lines and the evidence for them.
- **`CHANGELOG.md`**: this file, with Phase 0's outcome as its first entry.
- **The pipeline's first run**: `.claude/dispatch/` holds WO-1.1's brief, result and verdict.
```
