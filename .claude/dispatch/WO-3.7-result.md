# Result: WO-3.7, the Doc's tabs

Built by the implementer on 2026-12-17. Nothing is committed or pushed. The roadmap, the dashboard, the work order's Status and CHANGELOG.md are untouched.

## 1. Acceptance

1. **A multi-tab Doc lists every tab, nested ones indented under their parents, in the Doc's order.** Ticked in TESTING.md.
   - **What I built:**
     - `listTabs()` in `app/google/list-tabs.js` makes the spike's own call: `documents.get` with `?includeTabsContent=true`, with the token only in the `Authorization` header.
     - `flattenTabs()` walks `tabs` and `childTabs` depth-first. It returns `{ id, title, depth, pageSize }`, with `pageSize` as `{ width, height }` in points, or null.
     - The tab step (`app/shell/print-tabs.js`) draws one `.row` for each tab. Depth 1 to 3 adds the class `tab-depth-N`, which indents the name and its line by 20px a level (14px below 640px). A nested tab's line starts "Inside “<parent>”."
   - **Node test:** `node tools/tests/print-tabs.test.mjs` printed 31 `ok` and "all passed".
     - The hand-made fixture `data/samples/docs-tabs-nested.json` (7 tabs, three levels) flattens to `t.0 0, t.a1 1, t.a1x 2, t.a2 1, t.b 0, t.c 0, t.c1 1`.
     - On the stand-in page, the rows come in that order, with the matching depth classes and the "Inside …" lines.
     - A tab with no id, at any depth, makes the whole answer null rather than a shorter list.
   - **Browser run:** I drove headless Chromium with Playwright from a scratch script outside the repo, against http://localhost:5178 served by my own `serve.mjs`, which I have since stopped.
     - Setup: a fresh profile, the fictional `roster-two-periods-with-ids.csv` imported through the UI, a stand-in for Google's Picker, the Docs API answered from the fixture by route interception, and a fake token passed through `acceptTokenResponse`.
     - The step said "This Doc has 7 tabs. Choose the one this class gets."
     - Computed `padding-left` on the rows was 0, 20, 40, 20, 0, 0, 20 px.
     - Each request was `GET https://docs.googleapis.com/v1/documents/<fakeId>?includeTabsContent=true` with `Authorization: Bearer …`.
     - The page address stayed `http://localhost:5178/`. `localStorage` held only the three existing `portfolios_open…` keys. The console was empty.
   - **Not shown:** a real Doc's answer from Google. That is the "At the desk" run.

2. **A one-tab Doc skips the choice.** Ticked.
   - If the Doc has exactly one tab and it is on Letter, that tab is chosen with no tap. Its row is `.selected` with `aria-current`, shows a ✓ Chosen badge, and has no button. The line reads "This Doc has one tab, so it is the one printed. There is nothing to choose."
   - Node tests:
     - "a one-tab Doc skips the choice" passes, and `chosenPromptTab()` returns that tab.
     - "a one-tab Doc on A4 is refused" passes: nothing is chosen, and the line says nothing in it can be printed yet.
   - The browser run showed the same row and line.

3. **An A4 tab is refused with the reason, and cannot be chosen.** Ticked.
   - `tabRefusal(pageSize)` checks against the stamper's own `LETTER` (`core/pdf/stamp.js`: 612 × 792 pt, 1 pt either way), so there is still only one copy of the rule.
     - A4, Letter turned sideways, Legal and any other size are refused as `{ reason: 'not_letter', width, height, paper }`, and the paper is named in words.
     - A refused row shows `✕ Not Letter` (`badge-bad`), has **no Choose button**, and its line says why and what to do.
   - `pickTab()` refuses the tab a second time, so a refused id cannot be chosen even if it is passed in directly. The test checks that `choosePromptTab()` with `t.a2` or `t.b` returns false.
   - The browser run showed the same.

4. **`node tools/test.mjs` passes, including the flattening test.** Ticked.
   - The last run exited 0 and printed "all passed", with 46 `ok` lines: the seam check, the manifest check and 44 test files, `print-tabs.test.mjs` among them.
   - Conformance (`node c:/dev/edu-style-guide/tools/conformance.mjs c:/dev/portfolios --skip design/`): "0 violations · 1 warning", the existing `mockups/interface.html:96 [SHAPE-01]`, and "PASS".

**Touch (coarse) check:** Chromium with `isMobile` and `hasTouch` at 1024px, where `matchMedia('(pointer: coarse)')` was true. Every Choose button was 44px tall and every row at least 61.5px. The step adds no new control class, so nothing new was needed in the coarse block beyond the 13px text line.

## 2. Files changed

- New:
  - `app/google/list-tabs.js` (the first file in the adapter)
  - `app/shell/print-tabs.js`
  - `data/samples/docs-tabs-nested.json`
  - `tools/tests/print-tabs.test.mjs`
- Changed:
  - `app/shell/print.js`: imports print-tabs. Reads the tabs when a Doc is picked, via `readPromptTabs()`. Adds `choosePromptTab()` and `chosenPromptTab()`. The chosen-Doc line now reads "Nothing has been printed from it yet".
  - `app/shell/shell.js`: the `data-print-tab` click route and its entry in the header table.
  - `app/index.html`: the `#printTabStep` markup. The "Next, not built yet" line drops "the Doc's tab".
  - `app/shell/shell.css`: the step's rules, the 13px text in the coarse block, and the indent steps below 640px.
  - `app/sw.js`: cache name `v35` → `v36`, plus the two new files in SHELL.
  - `app/google/README.md`: names `listTabs`.
  - `data/samples/README.md`: the fixture's table.
  - `tools/tests/addresses.test.mjs`: the adapter's fetch is listed, with the reason it is safe.
  - `tools/tests/print-prompt.test.mjs`: print.js's import list now includes `./print-tabs.js`.
  - `TESTING.md`: the `### WO-3.7` section and its "At the desk" steps.
- Untouched by me: `plans/work-orders/phase-3-print.md` was already modified (the orchestrator's Status line).

## 3. Decisions the work order did not settle

- **`listTabs(docId, { token, fetch })`.** The shell passes in the token. `fetch` can be injected so the tests can run. A failure comes back as a named value and is never thrown. The names are `no_token`, `token_refused` (401), `no_access` (403), `not_found` (404), `network`, `google_error` and `no_tabs`. The adapter imports nothing. On a 401 the shell, not the adapter, calls `auth.js refused()`, as the adapter README requires.
- **Who decides Letter: the shell, against the stamper's `LETTER`.** The adapter reports sizes as Google gives them. I used `core/pdf/stamp.js` (already in the service-worker cache) rather than make a second copy. The cost is that print.js now loads stamp.js, payload.js and qr-encode.js when the page starts. They are small and cached.
- **Landscape Letter is refused.** qr-spec.md § 4 places the stamp on a portrait page, and the stamper refuses a rotated one.
- **A tab whose size Google does not report is allowed.** Its line says the size is checked again at print time. The stamper's `not_letter` check on the exported PDF (WO-3.3) still catches it.
- **Pageless tabs are not refused, and are judged by their reported page size.** Whether a pageless tab exports at that size is unknown. It is worth looking at in WO-3.9's export, and the stamper's check stands behind it.
- **No `fields=` mask on the request.** I kept the spike's proven call. A mask cannot follow `childTabs` recursively, and an untested mask risks a 400 on a real Doc. The cost is that the whole Doc's content is downloaded once per pick.
- **The tab choice is kept for the session only,** like the Doc: in module memory, under print.js's per-year, per-class key. I found no reason against this. Picking the same Doc again keeps the chosen tab if it still exists and is on Letter. A read that a newer read overtook is dropped when it lands.
- **The tabs are read automatically right after a pick.** The pick has just produced a fresh token. Any failure shows in a caution callout that ends with **Change…**, which re-opens the Picker (and signs in again if needed). I added no separate "Try again" button.
- **Focus after Choose goes to the step's status line** (`#printTabStatus`, `tabindex="-1"`), which now names the chosen tab. It does not go to the row, because `.pick-list` has `overflow: hidden` and would clip the focus ring. A second `:focus-visible` rule would have stretched STATE-03.
- **A multi-tab Doc is never chosen for the teacher,** even when only one of its tabs is on Letter. The work order says the teacher chooses.

## 4. Out of scope, and conventions set

- **Declined:**
  - Exporting the tab and route D: WO-3.9's.
  - The assignment: WO-3.8's.
  - Correcting DESIGN.md's per-tab-URL paragraph: WO-3.9's, as the brief says.
  - A "Try again" button.
  - A `fields=` mask.
  - Remembering the chosen tab in the store.
- **Conventions set:**
  - The first `app/google/` file: an injectable `fetch`, the token handed in, named refusal values, no imports.
  - A fixture of a Google API answer lives in `data/samples/`, is fictional, and uses `fake…` ids.
  - The tree indent: `tab-depth-N` classes on `.row` that pad `.row-main`, so the row's own padding and the selected row's inset bar stay put.

## 5. Draft CHANGELOG entry

```
### Added
- Print: the Doc's tabs (WO-3.7). Once a prompt Doc is chosen, its tabs are read with the Docs API
  (`app/google/list-tabs.js`, the Google adapter's first file) and listed in the Doc's order, nested tabs
  indented under their parents. A one-tab Doc's tab is chosen with nothing to choose; a tab not on US
  Letter (A4, landscape, Legal) is shown refused, with why, and cannot be chosen. The choice is held for
  the session, per class, and never saved. Service worker cache `portfolios-shell-v36`.
```

## For the owner

There is one hand run, the "At the desk" steps under `### WO-3.7` in TESTING.md. It needs three of your own test Docs: one with several tabs including a nested one, one with a single tab, and one with a tab set to A4. It checks that Google's real answer comes back in the tab bar's order, and that the A4 tab is refused.
