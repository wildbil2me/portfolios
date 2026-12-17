**PASS WITH MANUAL CHECKS**

No acceptance line fails. The tests and conformance pass. Two lines are left for the owner: whether Google's real Picker shows Docs only, and the live-site pick.

## Manual checks for the owner (one sitting, laptop with Chrome, signed in to Google, on https://portfolios.hwgteach.com; reload once first so the page runs the v35 shell)
- [ ] Click **Choose the prompt…**. Google's picker opens with the title "Choose the prompt" and lists Google Docs only. A folder can be opened but not selected, and no PDF or Sheet is offered. (This is step 2 of the "At the desk" steps under `### WO-3.6` in TESTING.md.)
- [ ] Pick a real prompt Doc and press **Select**. Its name shows in the step and the button reads **Change…**. Then use Change… and Cancel: nothing changes. Use Change… and pick another Doc: the new name replaces the old one. (Steps 3 to 6.)

## Acceptance
1. **Choose the prompt opens the Picker on Google Docs only; a folder or PDF cannot be chosen.** 🙋 needs a human.
   - **Established from here:** "cannot be chosen" is enforced by the app's own code, whatever Google sends back.
     - `app/shell/picker.js` sets up the view as `DocsView(ViewId.DOCUMENTS)` with `setMimeTypes(DOC_MIME)` and `setSelectFolderEnabled(false)`. Multi-select is off and `setSelectableMimeTypes(DOC_MIME)` is set (`DOC_SPEC`, about lines 222-235).
     - `docFrom()` then drops anything that is not a Doc (about line 179).
     - In the browser I replaced Google's sign-in and Picker with a stand-in and clicked the real button. It recorded exactly those builder calls, with no `MULTISELECT_ENABLED` and the title "Choose the prompt".
     - A pick of a folder, a PDF, a shortcut and a Doc kept only the Doc.
     - A pick of only a folder showed the `not_a_doc` caution callout and kept the Doc chosen earlier.
   - **Remains physical:** whether Google's real Picker *lists* only Docs under these settings.
2. **After picking, the Print screen shows the Doc's name; Change picks another.** ✅ verified in the browser at localhost:5178.
   - After a pick, the name shows as text: the markup-like test name `<b>…</b>` was shown as plain text, not as markup.
   - The button became `<button class="class-action-btn" … aria-label="Change the prompt">Change…</button>`.
   - A second pick replaced the name with "Fictional Prompt Two".
   - `tools/tests/print-prompt.test.mjs` also covers it, per class and per year.
3. **Cancelling leaves the screen as it was.** ✅ verified in the browser.
   - I compared the whole Print panel's HTML before and after a cancel: identical (`cancel1Same: true`, `cancel2Same: true`).
   - This held both with no Doc chosen and after one was chosen. Focus returned to `#printDocBtn`.
4. **🙋 On the live site, the owner picks a real prompt Doc and its name shows.** 🙋 needs a human: it needs a real Google sign-in and a real Doc. The code path up to Google was exercised here with the stand-in.
5. **`node tools/test.mjs` passes.** ✅ I ran it: exit 0, it printed "all passed", and `print-prompt.test.mjs` was among the `ok` lines.

## Mechanical pass
- `node tools/test.mjs`: every test file `ok`, "all passed", EXIT=0.
- `node tools/check-core.mjs`: "check-core: ok, 11 file(s) under app/core/, nothing reaches outside the core".
- `node c:/dev/edu-style-guide/tools/conformance.mjs c:/dev/portfolios --skip design/`: "0 violations · 1 warning". The warning is the old `mockups/interface.html:96 [SHAPE-01]` one. It ended with "PASS — 0 violations across 1 app", EXIT=0.
- `git status --short`: only the files the work order touches.
  - Changed: TESTING.md, app/index.html, app/shell/picker.js, shell.css, shell.js, app/sw.js, plans/work-orders/phase-3-print.md, tools/tests/folder-gaps.test.mjs.
  - New: app/shell/print.js, tools/tests/print-prompt.test.mjs, and the two dispatch files.
  - The phase file's only change is its Status line, set to "AWAITING VERDICT". Its acceptance boxes are not ticked.
- `git log -1`: `da061b8`, the brief's starting commit, so nothing was committed.
- **Standing sweep: all clean.**
  - No dependency manifest (the test runner's ARCH-10 check passed).
  - No `prefers-color-scheme`, `data-theme` or CSS custom property in the changes.
  - `localStorage` keys after the browser run: `portfolios_openScreen`, `portfolios_openClassId`, `portfolios_openYear`. All are prefixed preferences that were already there; the chosen Doc is not stored.
  - `print.js` builds no address. The page address stayed `http://localhost:5178/`. `addresses.test.mjs` passes, and the Picker loader's entry is unchanged.
  - Nothing under `app/core/` was touched.
  - No student data was added, and no `.env` was touched.
- **Browser console:** 0 errors. One warning, the old `apple-mobile-web-app-capable` deprecation notice.
- **Server:** port 5178 was already being served by a process I did not start, and it served the v35 shell. My own `serve.mjs` exited with EADDRINUSE, so there was nothing of mine to stop. I left the other process alone. My browser screenshots went to `.playwright-mcp/`, which git ignores.

## Boundaries
- **Out of scope was honoured.**
  - Nothing reads the Doc.
  - There is no link field: the panel has 0 `input` or `textarea` elements.
  - No assignment is recorded, and no schema field was added.
- **Extras, judged within the deliverables:**
  - The `not_a_doc` reason falls under the work order's "or a named reason".
  - Remembering one choice per class serves "for the selected class".
  - Not adding the button to WRITE_CONTROLS is correct, since choosing a Doc writes nothing.
- **The reasoning survived.** The Print screen starts with the Picker, not a link box, as "Why it exists" asks.
- **Ticks:**
  - The implementer ticked three non-🙋 lines in TESTING.md, each with evidence I could reproduce. This follows WO-3.5's convention.
  - The 🙋 lines are not ticked, and neither is the Docs-only line.

## Fixture assumption
- For a bug in remembering one Doc per class to stay hidden, the test data would need one class and one year. The test suite breaks that: it switches between Block A and Block B, uses another year's document, and sends a Picker answer that arrives after the class was switched.
- My browser profile had only one class ("Repro Block"), so my live run did not test class switching. The owner's step 6 covers it.
- For Docs-only filtering to look right while being wrong, Google would have to send back only Docs. Both the stand-in and the unit tests send a folder, a PDF and a shortcut mixed in.

## Files inspected
- c:\dev\portfolios\plans\work-orders\phase-3-print.md
- c:\dev\portfolios\.claude\dispatch\WO-3.6-brief.md
- c:\dev\portfolios\.claude\dispatch\WO-3.6-result.md
- c:\dev\portfolios\app\shell\print.js
- c:\dev\portfolios\app\shell\picker.js
- c:\dev\portfolios\app\shell\shell.js
- c:\dev\portfolios\app\shell\shell.css
- c:\dev\portfolios\app\shell\auth.js (token path only)
- c:\dev\portfolios\app\index.html
- c:\dev\portfolios\app\sw.js
- c:\dev\portfolios\TESTING.md
- c:\dev\portfolios\tools\tests\print-prompt.test.mjs (its checks)
- c:\dev\portfolios\tools\tests\folder-gaps.test.mjs
- c:\dev\portfolios\tools\tests\addresses.test.mjs
- c:\dev\portfolios\plans\work-orders\run-order.md

## What comes next
Row 18 of `plans/work-orders/run-order.md` is WO-3.7, The Doc's tabs. Its only dependency is WO-3.6, and row 19 (WO-3.8, The assignment) also depends only on WO-3.6. Neither is met yet: both can start once the owner accepts this verdict and marks WO-3.6 done. The live-site hand run above can be the owner's next sitting. I have not dispatched anything.
