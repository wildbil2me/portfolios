**PASS**

WO-4.14 (Keep both copies) passes. All five Acceptance lines are verified, and the tests and the style check are clean. I also watched the screen work in a real Chrome in both sample years. One small scope note needs your decision, but it does not fail anything (see Boundaries).

## Acceptance

1. **✅ "Both are theirs" makes both ready, numbered in page order: none and `(2)`, or `(3)` and `(4)`.**
   - **Code:** `keepBoth` and `judge()` in `app/core/logic/review.js`; the button is in `app/shell/file-review.js` `sectionRow`.
   - **My own Chrome run:** headless Chrome over CDP, a fresh profile, `tools/serve.mjs`. I restored the plain review-30 year and dropped `data/review-30-scan-duplicate.pdf`.
     - Before: `55 pages ready + 7 unresolved = 62 scanned`. Both Rowan, Cleo rows (pages 4–5 and 61–62) were ✕ Twice, with buttons Split…/Assign…/Both are theirs/Exclude.
     - I clicked Both are theirs on the **second** row (61). Then: `59 + 3 = 62`. Both rows ✓ Ready, named `…Rowan, Cleo.pdf` (no reason line) and `…Rowan, Cleo (2).pdf` with "Another section of theirs … this will be (2)".
   - **Repeated on the filed year:** before the click, `(3)` "Already filed twice: this will be (3)" and `(4)` "Already filed twice, and another section … this will be (4)". After the click, both were Ready with the same `(3)` and `(4)`.
   - Also covered by `review.test.mjs` l.345 and `file-review.test.mjs` l.822 and l.886.
2. **✅ No folder and Short still hold after "Both are theirs".**
   - In `judge()`, only `duplicate_code` is filtered out; `reason` is reset to `reasons[0]`.
   - `review.test.mjs` l.381: no folder gives `['no_folder']` on both sections. Short gives one ready and one `['suspicious_length']`. `file-review.test.mjs` l.909 checks the same on screen.
3. **✅ A third section for the pair, made by a split and an assign, holds all three again.**
   - `assign()` builds a new section without the mark. `judge()` collects every unmarked pair in `unkept` and keeps the hold for that whole pair.
   - `review.test.mjs` l.399: all three `duplicate_code`, none `keptBoth`, sum 13 = 8 + 5. `file-review.test.mjs` l.934: 55 + 8 = 63.
4. **✅ "Hold again" puts both back exactly; `tally()` balances; nothing is mutated.**
   - `review.test.mjs` l.365: `holdBoth(keepBoth(s, i), j)` deep-equals `s`, and its judgement deep-equals the original's.
   - The inputs are deep-frozen and compared by JSON. The 2,000-scan random run (l.457) now includes keepBoth and holdBoth.
   - **My Chrome run:** Hold again on the first row (key 4) brought back 55 + 7 = 62, both rows ✕ Twice with Both are theirs, in both years.
5. **✅ `node tools/test.mjs` passes.** I ran it: every file printed `ok`, then `all passed`, and it exited 0.

## Mechanical pass

- **`node tools/test.mjs`:** every file `ok`, `all passed`, exit 0 (checked separately with `; echo EXIT=$?`).
- **Conformance** (`conformance.mjs c:/dev/portfolios --skip design/`): `0 violations · 1 warning`, which is the existing `mockups/interface.html:96 [SHAPE-01]`, then `PASS`.
- **`node tools/check-core.mjs`:** `check-core: ok, 20 file(s) under app/core/, nothing reaches outside the core`.
- **`git status --short`:** 11 modified files plus the untracked brief and result. These match the result's file list exactly.
- **`git log -1`:** still `414faf8`, so nothing was committed or pushed.
- **Standing sweep** over the diff found none of the following:
  - a dependency manifest (no `package.json`, lockfile, `deno.json` or `node_modules`);
  - `prefers-color-scheme`, `data-theme` or a CSS custom property;
  - `localStorage` (`keptBoth` lives only on the in-page sections);
  - a new address or fetch (the only URLs are localhost lines in TESTING.md);
  - a `.env` file;
  - student data (`data/review-30-scan-duplicate.pdf` is under the git-ignored `data/`).
- **Browser:** the console was empty in both runs, and Network saw no request outside `localhost:5178`.
- **Keyboard:** after Both are theirs, focus landed on `BUTTON Confirm data-review-confirm=61`. The announcement read "Every copy is Rowan, Cleo's: …Rowan, Cleo.pdf, then …Rowan, Cleo (2).pdf. 59 pages ready + 3 unresolved = 62 scanned."
- I stopped the server (PID 19264, confirmed as `node tools/serve.mjs`), and the CDP script closed its own Chrome.

## Fixture assumption

**Assumption 1: the sample year has one assignment.** With that fixture, a pair matched on student id alone would look exactly right. I checked it with my own script (scratchpad `twoasg.mjs`): student X with two copies each of assignments A and B, plus a Y. `keepBoth(…, 0)` marked only X/A, `[true,false,true,false,false]`, and `holdBoth` cleared them. The key holds both ids in `pairOf`, in `judge()`'s `key` and in `file.js` `pairKeys`.

**Assumption 2: the second copy sits at the end of the stack,** so numbering by click order could look like page order. I clicked the second copy first, and the earlier copy still had no suffix. So numbering really follows page order.

## Boundaries

- **Out of scope:** no merging, no double-feed guessing, nothing at upload, no record writes.
- **Scope finding, not a fail:** two small visible additions have no acceptance lines:
  - the row line "· every copy kept by you" (`app/shell/file-review.js`, the `line` array in `reviewRows`);
  - an announcement listing the file names (`app/shell/file.js` `keepBothSections`).

  Both match existing conventions ("assigned by you", and WO-4.8's announcements). You decide whether they stay.
- **Ticks:** the five ticks in the phase file are all command- or test-checkable, and none is a 👤 line. The Status line shows 🔍 AWAITING VERDICT, set by the orchestrator.
- **Why it exists survives:** the app never sets the mark itself; only the teacher's click does. The hold comes back whenever the set of copies changes.
- **TESTING.md** has your desk steps for a laptop in Chrome. The one physical item there is the 44px touch size on a real device. It is not an Acceptance line, and the buttons reuse `.class-action-btn`, which the coarse block already sets to `min-height: 44px`.

## Files inspected

- `c:\dev\portfolios\plans\work-orders\phase-4-split-review.md`
- `c:\dev\portfolios\.claude\dispatch\WO-4.14-brief.md` and `WO-4.14-result.md`
- `c:\dev\portfolios\app\core\logic\review.js`, `quarantine.js`, `naming.js`
- `c:\dev\portfolios\app\shell\file-review.js`, `file.js`, `shell.js`
- `c:\dev\portfolios\app\sw.js` (v48 to v49)
- `c:\dev\portfolios\tools\make-review-scan.mjs`
- `c:\dev\portfolios\tools\tests\review.test.mjs` and `file-review.test.mjs`
- `c:\dev\portfolios\data\samples\README.md`
- `c:\dev\portfolios\TESTING.md`
- `c:\dev\portfolios\plans\work-orders\run-order.md`

My browser driver is `C:\Users\wtoomey\AppData\Local\Temp\claude\s\949132688670\scratchpad\cdp\run.mjs`.

## What comes next

Row 32 of the run order is **WO-4.10 Memory, measured and said** (S, ✂). It depends on WO-4.2 and WO-4.7, both ✅ DONE on 2026-12-22, so it is unblocked. Rows 32–34 (WO-4.10, WO-4.9, WO-4.13) are all ✂ deferral candidates; WO-4.13 depends on WO-4.8, which is ✅ DONE. The first row of section F is 35, WO-5.2. It depends on WO-2.2, which is still 🔨 IN PROGRESS, so it is blocked. I have not dispatched anything.
