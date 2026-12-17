**PASS**

WO-4.3 (the boundary rule) passes. Every Acceptance line is verified, the mechanical pass is clean, and no line needs a human. The five boxes in `plans/work-orders/phase-4-split-review.md` are still unticked, as they should be: ticking them is the owner's call. The implementer ticked the five matching lines in `TESTING.md`. `plans/work-orders/README.md:44` allows that for lines it genuinely checked, there is no 👤 line, and I reproduced the evidence for each one.

## Acceptance

1. **Every section starts at a page with a code, or is the leading section.** ✅ verified.
   - In `app/core/logic/split.js:70-76`, a section opens only for `ours`, for one of the two quarantine kinds (the set at line 53), or when no section exists yet (`leading_pages`).
   - The test's `holds()` (`tools/tests/split.test.mjs:74-94`) checks this on every case, and the exact `deepEqual` cases check it independently of that helper.
   - `node tools/tests/split.test.mjs` printed 18 `ok` lines and no `FAIL`, exit 0.
2. **`not_ours` never starts a section; `unknown_format` and `unreadable_payload` always do, marked.** ✅ verified.
   - The test cases are at lines 164-217.
   - I ran my own mutation check on a copy in the scratchpad, not on the repo:
     - letting `not_ours` start a section made 4 checks fail;
     - dropping the quarantine branch made 6 fail;
     - marking every quarantine section with the same issue made 5 fail.
3. **No page in two sections or in none (the test sums them).** ✅ verified.
   - `holds()` at lines 52-65 counts each page's sections, sums `to - from + 1` against the scan's length, and checks the sections are contiguous from page 1.
   - It runs on the 210-page case (line 235) and on 2,000 seeded random scans.
   - My mutation that silently dropped every 50th page made 2 checks fail. A mutation that removed the leading section made 8 fail.
4. **`split.js` imports only inside `app/core/logic/`, and the seam check passes.** ✅ verified.
   - `split.js:50` imports only `./payload.js`.
   - `node tools/check-core.mjs` printed `check-core: ok, 10 file(s) under app/core/, nothing reaches outside the core`, exit 0.
5. **`node tools/test.mjs` passes.** ✅ verified. Output below.

## Mechanical pass

- **`node tools/test.mjs`**: printed `ok check-core.mjs: 10 file(s) under app/core/` and `ok no dependency manifest outside .git/ (ARCH-10)`, then all 38 test files `ok` (`split.test.mjs` and `sw.test.mjs` among them), then `all passed`. Exit 0, no SKIP.
- **Conformance** (`node c:/dev/edu-style-guide/tools/conformance.mjs c:/dev/portfolios --skip design/`): printed `0 violations · 1 warning` and `PASS`, exit 0.
  - The one warning is old and not from this work order: `mockups/interface.html:96 [SHAPE-01] border-radius: 9px`.
- **`git status --short`**:
  - modified: `TESTING.md`, `app/sw.js`, `plans/work-orders/phase-4-split-review.md`
  - new: `.claude/dispatch/WO-4.3-brief.md`, `.claude/dispatch/WO-4.3-result.md`, `app/core/logic/split.js`, `tools/tests/split.test.mjs`
- **Nothing committed or pushed**: `git log -1` is still `d297d80`, the brief's starting commit.
- **Standing sweep** (all clean):
  - No `package.json`, `deno.json` or `node_modules`.
  - `split.js` has no DOM, storage, network, URL, theme or custom-property use (grep exit 1).
  - No student data: the fixture ids are fictional (`K7M3QX`, `ST0000…`).
  - No `.env` was touched.
- **No screen** in this work order, so I did not serve the app.

## Boundaries

- **Scope**: within it.
  - The diff to `phase-4-split-review.md` is only the orchestrator's Status line.
  - The `app/sw.js` change (`split.js` added to `SHELL`, cache v28 to v29, a history note) was asked for in brief § 5 and follows the header's rule 2.
  - The `TESTING.md` section was asked for.
  - No screen, no record write, and no quarantine logic beyond marking the issue.
- **Why it exists still holds**:
  - Nothing is inferred: `splitPages` takes one argument, and the test checks that.
  - Two codes for the same student stay two sections and are never merged; naming that as `duplicate_code` is left to WO-4.5, which is the right owner.
  - The one place it departs from rubricPrint `packets.mjs` (an unreadable code starts a marked section instead of joining the previous packet) is what the work order and `docs/qr-spec.md` § 2 require, and it is documented at `split.js:33-35`.
- **Open decision**: the work order left the shape of `results` open. It is one entry per page, the decoded text or `null`, and is documented at `split.js:17-20`. That is reasonable, but WO-4.2's `readScan()` will have to produce it with `pages.map((p) => p.text)`.

## Fixture assumption

A bug here would be invisible if every scan the tests use began with a cover, or if every section had the same length.
- The fixtures do break both: there are leading pages, a quarantine code before the first cover, a scan with no codes, an empty scan, sections of 1 and 9 pages, and random scans with codes in random places.
- What they share with the code is `readPayload()`: the test's oracle and `split.js` both use it to decide what a page's text means. If `readPayload()` misclassified something, the two would agree and nothing here would catch it. That is acceptable only because `payload.test.mjs` (WO-3.1) tests `readPayload()` on its own.
- The exact `deepEqual` cases do not rely on that shared helper.

## Files inspected

- `c:\dev\portfolios\plans\work-orders\phase-4-split-review.md`
- `c:\dev\portfolios\plans\work-orders\run-order.md`
- `c:\dev\portfolios\plans\work-orders\README.md`
- `c:\dev\portfolios\.claude\dispatch\WO-4.3-brief.md`
- `c:\dev\portfolios\.claude\dispatch\WO-4.3-result.md`
- `c:\dev\portfolios\app\core\logic\split.js`
- `c:\dev\portfolios\tools\tests\split.test.mjs`
- `c:\dev\portfolios\app\sw.js` (diff and header)
- `c:\dev\portfolios\TESTING.md` (diff, and § WO-3.1 to compare conventions)

## What comes next

The next row is 12 of `plans/work-orders/run-order.md`: **WO-4.5, Quarantine, don't refuse** (M, 🚩). It depends only on WO-4.3. This verdict meets that dependency once the owner accepts it and ticks WO-4.3; nothing else blocks it.
