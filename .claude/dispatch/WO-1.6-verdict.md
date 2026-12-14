**PASS WITH MANUAL CHECKS**

WO-1.6 (the year document store) has no failed line. Four of its five Acceptance lines are fully verified. Line 1 is verified for the reload half; its force-quit half needs the owner on the iPad. The tests and the conformance check pass, and nothing was committed.

## Manual check for the owner (one sitting, iPad, Safari, app installed to the home screen, live site after the deploy)
- [ ] TESTING.md § WO-1.6, steps 6 to 9:
  1. Open the app from the home-screen icon.
  2. Press the year in the header and press *Start 2027-2028*. The chip should say ✓ Saved.
  3. Wait 2 seconds, swipe the app away in the app switcher, and relaunch it from the icon.
  4. The header should still show 2027-2028, and the year dialog should list both years.
  5. While the dialog is open, check its buttons are comfortable to tap.
  6. Record the date, the iPadOS version and the result.

  This leaves a permanent empty 2027-2028 year on the iPad, because there is no way to delete a year. It is harmless.

## Acceptance
1. **A change persists across a reload, and on the iPad across a force-quit and relaunch: 🙋 needs a human (reload half ✅).**
   - In headless Chrome 158, which I drove myself at localhost:5178 with a fresh profile and the security policy in force, `store.update(d => d.verProbe='v-reload')` gave `rev 2, ✓ Saved`.
   - After a reload: `{"mem":"v-reload","memRev":2,"stored":"v-reload","storedRev":2}`. `stored` was read directly from `indexedDB.open('portfolios')`, store `years`. Opening the year did not count as a save.
   - The things the iPad half depends on are in place: the flush on `visibilitychange` and `pagehide` (`app/shell/store.js:307-312`), and the service worker never caches the document (`app/sw.js`).
   - Only the physical force-quit and relaunch remains.
2. **rev rises by exactly one per save, and two edits inside the debounce window are one save: ✅**
   - Browser: two edits 500 ms apart gave `{"before":2,"after":3}`; three edits 1.3 s apart gave `{"before":3,"after":6}`.
   - Node: the `store.test.mjs` checks "rev rises by exactly one per save" and "two edits inside the debounce window are one save and one rev" print `ok`.
   - Code: `store.js:142-185` bumps rev once, before the write. A retry does not bump it again.
3. **A save failure shows the error state and is never silently swallowed: ✅**
   - I put a function into the document, which makes the save fail for real with a `DataCloneError`.
   - The chip went `["⏳ Saving…","↻ Retrying…","✕ Save failed"]` and was still red 3 s later.
   - The screen-reader announcement said `"Save failed. Your last change may not be stored."` and rev stayed at 6.
   - The console printed `store: the year document for 2026-2027 could not be saved… Cause: DataCloneError…`.
   - After I removed the function, the next save landed: `rev 7, ✓ Saved`.
4. **`store.read()` returns null on a fresh year, and one `store.update()` adds a `portfolios` block and changes nothing else: ✅**
   - On a fresh year, `core.read()` returned `null`.
   - After `store.core.update(b => b.verBlock=1)`: `{"readBefore":null,"newKeys":["portfolios"],"lostKeys":[],"same":true,"revDelta":1,"readAfter":{"verBlock":1},"isCopy":true}`.
   - A new year has exactly the eight keys in data-model.md and no `portfolios` key, seen both at first launch and in the year-creation step below. The code is `year-document.js:50-61`.
5. **Two school years coexist, and switching shows the right one: ✅**
   - Through the screen: pressed the year button, then *Start 2027-2028*. That opened an empty 2027-2028 (`rev 1`), the header showed 2027-2028 and the dialog closed.
   - Switching between the years showed each one's own marker. A reload reopened the remembered year, 2027-2028.
   - IndexedDB holds both records under different `docId`s.
   - With both years present, the dialog offered nothing more to start.

## Mechanical pass
- `node tools/test.mjs`: every line `ok`, then `all passed`, exit 0. The new `store.test.mjs` printed 26 `ok` lines, including the check that nothing under `app/` except `shell/store.js` uses `indexedDB`.
- The style-book conformance check: `0 violations · 1 warning`, `PASS`. The one warning was there before this work order: `mockups/interface.html:96 [SHAPE-01]`.
- `git status --short`: only the files the result report lists, plus the orchestrator's Status edit in the phase file. `git log -1` is `da7a98d`, the brief's starting commit, so nothing was committed or pushed.
- Standing sweep:
  - No dependency manifest.
  - No `prefers-color-scheme` or `data-theme`.
  - No CSS custom property.
  - The only new `localStorage` key is `portfolios_openYear`, which only accepts a year pair such as `2026-2027`. The browser showed `{"portfolios_openYear":"\"2027-2028\""}` and nothing else.
  - `app/core/` holds no code.
  - No student data, and no new place that sends or navigates to an address.
  - Nothing is put on `window`, and the old console stub is gone (`typeof window.portfoliosStub` is `"undefined"`).
  - No `.env` file appears in the status.
- Browser console: only the known `apple-mobile-web-app-capable` deprecation warning, which is WO-1.4's follow-up, and the deliberate error from line 3. No security-policy refusals and no exceptions.

The Playwright browser was already in use by another session, so I drove headless Chrome myself over its DevTools protocol, with a script in the scratchpad (`C:\Users\wtoomey\AppData\Local\Temp\claude\f7bce4167c6933ca\c1eccf17-f53f-4b94-9675-3d9f3c7b689c\scratchpad\drv\verify.mjs`). I stopped the server afterwards.

## Fixture assumption
- **Two years:** a write going to the wrong year cannot show if both years hold the same data, or if every edit has already saved before a switch. I broke that: I made an edit in 2027-2028 and switched to 2026-2027 within 200 ms, inside the 800 ms save delay. IndexedDB then held `next-only` in 2027-2028 only, with 2026-2027 still at `s2`. The pending save went to the year it belonged to.
- **Saves:** Node's fake clock could hide timing bugs. Real timers in Chrome gave the same rev counts.
- **The year offer:** today is in December, so the browser only exercised "offer the next year". The case where the current year is missing (July to August) is proved only in Node, with a pinned clock (`yearToOffer` and the 30 June / 1 July boundary checks).

## Boundaries
- **Out of scope:** no Drive, sync or backup code; the result report says what was left out of the lift. The added CSS (rows, badge, error line, the solid button) and the `openYear` preference serve the year screen, which is a deliverable. The year can be stored in `localStorage` because the brief allows it as a UI preference.
- **Ticks:**
  - The phase file has no ticks; its only change is the orchestrator's Status edit.
  - In TESTING.md the implementer ticked lines 2 to 5, which that sheet's own convention allows ("tick only what you actually ran"). I independently confirmed each one above.
  - Line 1 (the 👤 iPad line) is correctly left unticked.
- **Why it exists:**
  - The store's shape matches data-model.md, and it is one object store, `years`, keyed by the year, with no index (`store.js:340`).
  - `core.read()`/`core.update(fn)` match core-contract.md § 2c.
  - `update` refuses a function that returns a promise, which enforces the work order's trap about holding the block across an `await`.

## Files inspected
- `c:\dev\portfolios\plans\work-orders\phase-1-shell-store-roster.md`
- `c:\dev\portfolios\.claude\dispatch\WO-1.6-brief.md`
- `c:\dev\portfolios\.claude\dispatch\WO-1.6-result.md`
- `c:\dev\portfolios\app\shell\store.js`
- `c:\dev\portfolios\app\shell\year-document.js`
- `c:\dev\portfolios\app\shell\year-picker.js`
- `c:\dev\portfolios\app\shell\shell.js`
- `c:\dev\portfolios\app\shell\save-indicator.js`
- `c:\dev\portfolios\app\shell\prefs.js`
- `c:\dev\portfolios\app\shell\shell.css`
- `c:\dev\portfolios\app\index.html`
- `c:\dev\portfolios\app\sw.js`
- `c:\dev\portfolios\tools\tests\prefs.test.mjs`
- `c:\dev\portfolios\tools\tests\store.test.mjs` (its output)
- `c:\dev\portfolios\TESTING.md`
- `c:\dev\portfolios\docs\data-model.md`
- `c:\dev\portfolios\docs\core-contract.md`

## What comes next
The next row of the running order is **#7, WO-1.7 (backup and restore)**. It depends only on WO-1.6, which is met once the owner accepts this verdict; the iPad check can follow at the next sitting. WO-1.7 is the gate for WO-1.9 and everything after it. WO-1.8 (the id rules) depends only on WO-1.2 and is also unblocked.
