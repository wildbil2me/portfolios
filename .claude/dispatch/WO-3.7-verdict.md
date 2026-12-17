**Verdict: PASS WITH MANUAL CHECKS**

There are no failures. Two Acceptance lines depend on what a real Google Doc returns, and nobody has seen that yet. The code is correct against the hand-made fixture and against my own stand-ins in the browser. But the shape the fixture assumes (tabs listed in tab-bar order, and a page size on each nested tab) was never observed. `docs/spike-tab-export.md:76-77` lists "the Docs API's page size per tab … a one-tab Doc and a nested tab" under "Not measured".

## Owner's checklist (one sitting, laptop in Chrome, signed in to Google)
You have 2 things to run. Both are covered by the "At the desk" steps under `### WO-3.7` in TESTING.md (around line 2515), using your own multi-tab Doc that has a nested tab and your own Doc with one tab set to A4 ("this tab only"):
- [ ] Choose the multi-tab Doc. The rows come in the same order as Google Docs' left-hand tab list, and the nested tab is indented under its parent with "Inside "…"" on its line.
- [ ] Choose the A4 Doc. The A4 tab shows ✕ Not Letter, its line says A4, and it has no Choose button. If it shows as choosable with "Google did not say its page size", then the real API does not give a page size per tab the way the fixture assumes. That is the finding to bring back.

## Acceptance
1. **A multi-tab Doc lists every tab, nested ones indented under their parents, in the Doc's order: 🙋 needs a human.**
   - What I established here: in Chromium at http://localhost:5178, I gave the real `listTabs()` a 7-tab, 3-level answer through a patched `window.fetch`.
     - The rows came in order t.0, t.a1, t.a1x, t.a2, t.b, t.c, t.c1.
     - Their `.row-main` padding-left was 0/20/40/20/0/0/20 px.
     - Each nested row's line read "Inside "<parent>"", and the parent names were correct.
     - The status read "This Doc has 7 tabs. Choose the one this class gets."
   - The flattening is a depth-first walk in array order (`app/google/list-tabs.js:75-94`).
   - What remains physical: whether Google's real `tabs`/`childTabs` arrays come in tab-bar order. This has never been observed.
2. **A one-tab Doc skips the choice: ✅ verified.**
   - In the browser, a one-tab Letter Doc gave one row with class `row selected`, the ✓ Chosen badge and no button.
   - The status read "This Doc has one tab, so it is the one printed. There is nothing to choose.", and `chosenPromptTab()` returned that tab.
   - A one-tab A4 Doc gave ✕ Not Letter, no button, and `chosenPromptTab()` returned null.
   - The logic is at `app/shell/print-tabs.js` `readTabs()`.
3. **An A4 tab is refused with the reason, and cannot be chosen: 🙋 needs a human.**
   - What I established here: in the browser, the A4 row and the landscape-Letter row each had the ✕ Not Letter badge, no button, and the line "This tab is set to A4, and cover sheets print on US Letter only, so it cannot be chosen…".
     - `choosePromptTab()` with 't.a2' and with 't.b' both returned false, and nothing was chosen.
     - 611.9999 × 792.0001 pt was accepted.
     - The rule reuses the stamper's `LETTER` (`app/core/pdf/stamp.js:107`), so there is one copy of it.
   - What remains physical: whether a real A4 tab reports its own `documentTab.documentStyle.pageSize`. If it reports none, the tab is shown as choosable by design, and only WO-3.3's check on the exported PDF would catch it.
4. **`node tools/test.mjs` passes, including the flattening test: ✅ verified.** The run exited 0 with "all passed", and `tools/tests/print-tabs.test.mjs` is among the `ok` lines.

## Mechanical pass
- **`node tools/test.mjs`**: `ok check-core.mjs: 11 file(s) under app/core/`, `ok no dependency manifest outside .git/ (ARCH-10)`, then 44 test files all `ok` (including print-tabs, print-prompt, addresses, headers and sw), then "all passed", exit 0.
- **Conformance**: "9 files checked, 1 excluded by --skip … 0 violations · 1 warning". The warning is `mockups/interface.html:96 [SHAPE-01]`, which was already there. Result: "PASS".
- **`git status --short`**: shows only the files the result lists, plus the orchestrator's Status line in `phase-3-print.md` and the dispatch files. `git log -1` is `fb0e959`, the brief's starting commit, so nothing was committed or pushed.
- **Standing sweep** (all clean):
  - No `package.json`, `deno.json` or `node_modules`.
  - No `prefers-color-scheme`, `data-theme` or CSS custom property in the changed files.
  - `localStorage` held only `portfolios_openScreen`, `portfolios_openClassId` and `portfolios_openYear` after the run. Every mention in the new code is in a comment or a test.
  - `app/google/list-tabs.js` imports nothing, and check-core passes.
  - The fixture is fictional, with `fake…` ids.
  - The one new fetch sends the Doc id in Google's own path and the token only in `Authorization` (I saw "Bearer fakeToken" in the request). It is listed in `addresses.test.mjs`, and the page address stayed `http://localhost:5178/`.
  - No `.env` was touched.
- **Console**: 0 errors. The 2 warnings are the existing `apple-mobile-web-app-capable` deprecation.
- **Browser setup**: I unregistered the old v35 service worker first. I started `node tools/serve.mjs` myself and stopped it afterwards.

## Fixture assumption
`data/samples/docs-tabs-nested.json` assumes two things:
- The arrays come in tab-bar order. Its `index` fields agree with array order, so a real answer out of order would not show up in the test.
- Every tab carries its own `documentStyle.pageSize`.

Neither has been seen on a real Docs API response (spike-tab-export.md:76-77). A real A4 tab that reports no size would be allowed, with "checked again when it is printed". That is why lines 1 and 3 are 🙋 and not ✅.

## Boundaries
- **Out of scope was honoured.** There is no export, route D or assignment, and DESIGN.md is untouched. The WO-3.6 sub-line change ("Nothing has been printed from it yet") was needed because the Doc is now read.
- **Ticks.** The work order's four boxes are still unticked; only TESTING.md is ticked, with evidence, which matches WO-3.6's practice. There are no 👤 lines.
- **The "Why it exists" reasoning is kept.** A Doc with several tabs is never chosen for the teacher.
- **Nit, not a failure.** The comment at `app/google/list-tabs.js:72` cites `tools/tests/list-tabs.test.mjs`, but the test is `tools/tests/print-tabs.test.mjs`.

## Files inspected
- c:/dev/portfolios/plans/work-orders/phase-3-print.md
- c:/dev/portfolios/.claude/dispatch/WO-3.7-brief.md
- c:/dev/portfolios/.claude/dispatch/WO-3.7-result.md
- c:/dev/portfolios/app/google/list-tabs.js
- c:/dev/portfolios/app/shell/print-tabs.js
- c:/dev/portfolios/app/shell/print.js
- c:/dev/portfolios/app/shell/shell.js
- c:/dev/portfolios/app/shell/shell.css
- c:/dev/portfolios/app/index.html
- c:/dev/portfolios/app/sw.js
- c:/dev/portfolios/app/google/README.md
- c:/dev/portfolios/app/core/pdf/stamp.js
- c:/dev/portfolios/data/samples/docs-tabs-nested.json
- c:/dev/portfolios/data/samples/README.md
- c:/dev/portfolios/tools/tests/addresses.test.mjs
- c:/dev/portfolios/tools/tests/print-prompt.test.mjs
- c:/dev/portfolios/tools/tests/print-tabs.test.mjs
- c:/dev/portfolios/TESTING.md (§ WO-3.7)
- c:/dev/portfolios/docs/spike-tab-export.md
- c:/dev/portfolios/plans/work-orders/run-order.md

## What comes next
- **Row 19 of run-order.md is WO-3.8, The assignment.** It depends on WO-3.6, which is done, so its dependencies are met.
- **WO-3.9** (row 20, export the chosen tab) depends on WO-3.7. It is unblocked once the owner accepts this verdict, though its real-Doc export would benefit from the hand run above first.

Nothing has been dispatched.
