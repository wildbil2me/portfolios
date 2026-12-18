**PASS WITH MANUAL CHECKS**

Nothing failed. All three Acceptance lines are met by everything I can test from here, and the test suite and conformance check are both clean. One thing still needs a person: a real Google Doc export, run through the Print screen.

## Owner checklist (one sitting: laptop, Chrome, signed in to Google, live site after deploy or localhost:5178; reload once so the page runs the v39 shell)
- [ ] Make three test Docs on US Letter: a clean one (top margin 1.25 in), one with a "Name: ____ Date: ____" header at the left, and one with a picture at the right-hand end of the header. Choose each in turn on Print cover sheets.
  - Clean: no callout.
  - Name line: the gold ⚠ callout, saying you can still print.
  - Corner picture: the red ✕ callout naming the top-right corner.
- [ ] Delete the picture, then Change… and choose the Doc again. The red callout should go away.
- [ ] Try a default Doc (1 in top margin) whose first line runs the full width, and note which callout it shows. See the product risk below.

These are TESTING.md § WO-3.10 "At the desk" steps 1–5.

## Acceptance
1. **The clean sample shows no warning; the "Name:" sample warns and allows printing; the top-right image blocks, naming the corner.** Marked 🙋 needs a human.
   - **What I established:** I drove http://localhost:5178/spike/pdf-check/ with Playwright. `#result` was `pass`, 24 of 24 checks, with 0 console errors (one old warning about the deprecated `apple-mobile-web-app-capable` tag).
     - `stamp-areas-clean`: "verdict clear … danger callout: none; caution callout: none".
     - `stamp-areas-name-line`: "name block NOT clear (1856 px, x 0.753–4.673, y 0.587–0.733 in); footprint clear; … verdict warn (printing allowed)".
     - `stamp-areas-corner-image`: "footprint NOT clear (12600 px, x 7.247–8.047, y 0.3–1 in) … verdict block (printing BLOCKED); danger callout: 'Page 1 of this tab has something in its top-right corner …'".
     - A screenshot of `canvas#areasRender` (1275×182, 150 dpi) shows only the top band, with the grey square at the right.
   - **On the real Print screen markup:** I loaded `/`, imported the real `libs.js`, `stamp-areas.js` and `print-stamp-areas.js`, rendered my own pdf-lib prompts with `checkStampAreas` and painted them with `paintStampAreas`. The real `#printAreasFootprint` and `#printAreasName` showed:
     - clean: neither callout
     - name line: the ⚠ caution only
     - a corner rectangle: the ✕ danger, naming the top-right corner
     - a 0.04 in mark at x 8.15, y 0.25: block
     - a heading at 1.4 in: clear
     - status `exporting`: both hidden
   - **What remains physical:** a real Google Doc export (the bytes Google actually produces) through the signed-in Print screen.
   - **"Blocks" is a verdict only, for now.** No print button exists until WO-3.12. The block is the danger callout plus `chosenSnapshot().stampAreas.verdict === 'block'` (`app/shell/print-export.js`, `chosenSnapshot`). WO-3.12's text in `plans/work-orders/phase-3-print.md` does not yet say it must refuse to print on that verdict. Worth adding when WO-3.12 is briefed.
2. **The check renders page 1 only.** ✅ verified.
   - `app/core/pdf/stamp-areas.js:119` holds the only `getPage` call, `getPage(1)`, with no loop.
   - The spike's `stamp-areas-page-1-only`, run by me, printed: "the PDF has 3 pages; getPage() asked for [1]; rendered [1]". In that sample, pages 2 and 3 hold the Name line and the image, and the result was clear.
3. **`node tools/test.mjs` passes.** ✅ verified. Exit 0, "all passed", including `ok tools/tests/stamp-areas.test.mjs` and `ok tools/tests/print-export.test.mjs`.

## Mechanical pass
- `node tools/test.mjs`:
  - "ok check-core.mjs: 12 file(s) under app/core/"
  - "ok no dependency manifest outside .git/ (ARCH-10)"
  - 48 test files ok, "all passed", EXIT=0
- Conformance: "0 violations · 1 warning" (the old `mockups/interface.html:96 [SHAPE-01]`), "PASS", EXIT=0.
- `git status --short`: the 10 modified and 5 untracked files listed in the result, and nothing else. `git log -1` is `be5d17b`, the brief's starting commit, so nothing was committed or pushed.
- The phase file's only change is the orchestrator's status line, `🔍 AWAITING VERDICT`. No acceptance boxes are ticked there. The TESTING.md ticks are on agent-checkable lines, not 👤 lines.
- Standing sweep, run as greps over the changed files:
  - no `prefers-color-scheme`, `data-theme`, CSS custom property, `localStorage`, `fetch` or URL, and no `.env` touched
  - the core file imports only `./stamp.js` and `./preflight.js`
  - the only import from `shell/` is in the spike page, which is not core
  - the samples are made in the browser and are fictional
- Server: port 5178 was already being served by a process I did not start. My `serve.mjs` exited with EADDRINUSE. I confirmed the running server returns the current tree (`stamp-areas.js`, `sw.js` `portfolios-shell-v39`) and left it running.

## Spec and reasoning
- The rectangles match `docs/qr-spec.md:97-98`:
  - `AREAS.nameBlock` is derived from `stamp.js:113` `NAME_BLOCK`
  - `footprint` is `preflight.js:68` `FOOTPRINT` (7.19–8.21, 0.19–1.21)
- The check runs on the exported bytes before the snapshot upload (`print-export.js` `runExport`), so it sees the prompt before stamping. The upload is untouched, as the brief required.
- **Why it exists** survived: a Name line warns and does not block; a corner object blocks.
- Small additions nobody wrote acceptance lines for. I judge them reasonable, but they are the owner's to accept:
  - an `unchecked` verdict, meaning the check threw: a caution callout that does not block
  - comment-only edits to `preflight.js` and `print.js`, correcting a comment that had become false

## Fixture assumption
For a bug here to stay invisible, the test prompts must keep their own text well below the 1.21 in band. Every sample is made with pdf-lib, and in the spike's clean sample the body starts at 1.75 in. That is the one case where the most likely real-world problem cannot show.

The problem: a default Google Doc has a 1 in top margin, so its first line lands inside the name block (0.30–1.21 in) and warns. If that line runs past x 7.19 in (the default right margin ends at 7.5 in), it reaches the footprint and **blocks**. This is correct by qr-spec § 4, but on real prompts it may warn almost always and block often. The implementer flagged it, and desk step 5 is there to observe it. No fixture checks a real Google export's page box either (MediaBox/CropBox origin). The desk run covers that.

## Files inspected
- c:\dev\portfolios\plans\work-orders\phase-3-print.md (header, WO-3.10, WO-3.12)
- c:\dev\portfolios\.claude\dispatch\WO-3.10-brief.md
- c:\dev\portfolios\.claude\dispatch\WO-3.10-result.md
- c:\dev\portfolios\app\core\pdf\stamp-areas.js
- c:\dev\portfolios\app\shell\print-stamp-areas.js
- c:\dev\portfolios\app\shell\print-export.js (diff)
- c:\dev\portfolios\app\index.html (diff)
- c:\dev\portfolios\app\shell\print.js (diff)
- c:\dev\portfolios\app\core\pdf\preflight.js (diff)
- c:\dev\portfolios\app\sw.js (diff)
- c:\dev\portfolios\app\spike\pdf-check\index.html (diff)
- c:\dev\portfolios\app\spike\pdf-check\pdf-check.js (diff)
- c:\dev\portfolios\tools\tests\print-export.test.mjs (WO-3.10 section names)
- c:\dev\portfolios\TESTING.md (diff)
- c:\dev\portfolios\docs\qr-spec.md (§ 4, § 7)
- c:\dev\portfolios\app\core\pdf\stamp.js:113
- c:\dev\portfolios\plans\work-orders\run-order.md

## What comes next
Row 22 of `plans/work-orders/run-order.md`: **WO-3.11 Choose the students** (S). It depends on WO-3.5 (✅ DONE 2026-12-15) and WO-2.7 (✅ DONE 2026-12-17), so both dependencies are met and it is not blocked by this verdict.

Row 23, WO-3.12, needs WO-3.10 to be DONE (this verdict, plus the owner's desk run) and WO-3.11. When WO-3.12 is briefed, it should be told to refuse printing while `stampAreas.verdict === 'block'`.
