**PASS WITH MANUAL CHECKS**

WO-1.3 (the frame) has no failed lines. The mechanical pass is clean. Four Acceptance lines are verified, and one line (👤 the iPad) needs the owner.

## Owner's checklist (iPad Safari, one sitting)
The steps are already in `c:\dev\portfolios\TESTING.md` § WO-1.3, "The 👤 iPad sitting". In short:
- [ ] Tap the gear, *All classes* and each switcher segment. Each should be at least 44px in both directions and work on one tap.
- [ ] Open Settings. Close it with ✕, then with Close, then by tapping the dark area outside the panel. Check each one is easy to hit.
- [ ] Choose *File a scan*, fully close Safari and reopen. It should still be on *File a scan*.
- The class tabs cannot be tapped on the device until WO-1.9 brings in a roster, so their 44px is re-checked at that sitting.

## Acceptance
1. **The style-book conformance check passes with 0 violations: verified.** I ran `node c:/dev/edu-style-guide/tools/conformance.mjs c:/dev/portfolios --skip design/` and it printed `0 violations · 2 warnings`, `PASS — 0 violations across 1 app`, exit 0. Both warnings are in files this work order did not touch: `app/spike/tab-export/index.html:65` TOUCH-04 and `mockups/interface.html:96` SHAPE-01. `app/index.html` and `app/shell/shell.css` have no warnings. One note: `shell.css:127` silences SHAPE-01 on the 9px `.screen-nav` radius with a conformance-ignore comment. That radius is copied unchanged from the mockup (line 96) and from Planbook, so it fits "Lift, don't redesign". Whether to move it onto the ladder is the owner's call.
2. **Every screen is reachable from `.screen-nav` by keyboard, and the selected screen and class tab survive a reload: verified**, in Playwright against `node tools/serve.mjs`.
   - With storage cleared and no roster, real Tab presses and Enter on *File a scan* showed the `file` panel. Focus landed on the active segment of the new panel, the live region read "File a scan.", and storage held `{portfolios_openScreen:"file", portfolios_openClassId:""}`. After a reload, `file` was still showing.
   - I then passed two made-up classes to `setClasses()` from the console; nothing was added to `app/`. Pressing Tab ×4 and Enter selected *Test block 2*, and its switcher showed four segments. Tab and Space opened `print`; Tab ×3 and Enter opened `roster`.
   - On reload, `assignments` showed and storage was untouched until the classes arrived. After `setClasses()`, the active tab was *Test block 2* and `roster` was showing.
   - Caveat for the owner: with no roster, *Print* and *Roster* cannot be reached at all. The All classes tab carries only Assignments and File a scan. This matches the mockup's `NAV` table (`mockups/interface.html:1007-1010`) and is not a defect.
3. **A modal traps focus, closes on Escape and on backdrop click, and returns focus to its opener: verified.**
   - Focusing the gear and pressing Enter put focus on ✕. Tab ×2 came back to ✕, and Shift+Tab ×2 came back to ✕ with focus still inside the modal. Escape hid the modal with focus back on the gear.
   - I opened it with a Playwright click. A mousedown on the body followed by a click on the overlay left it open (the drag guard works). A mousedown and click both on the overlay closed it, with focus on the gear. These were synthetic events: I had no way to click a real point on the backdrop.
   - The code matches: `app/shell/modal.js:84-92` and `130-158`.
4. **No `portfolios_` key holds anything but a UI preference: verified.**
   - `app/shell/prefs.js:33-50` allows two keys, each with a value check, and `setPref` refuses anything else (`:68-79`).
   - `tools/tests/prefs.test.mjs` checks the refusals. It also fails if any `app/` file other than `prefs.js` names `localStorage` or `portfolios_`.
   - My grep found `localStorage` only in `prefs.js` and in the Phase 0 spikes (prefix `pfspike:`, already there before this work order).
   - In the browser, storage only ever held the two keys.
5. **👤 On the iPad, no control is under 44px: needs a human.** From here I confirmed that the `(pointer: coarse)` block (`shell.css:206-216`) sets all five control classes to 44px: `.hdr-icon-btn`, `.cls-tab`, `.screen-nav-btn`, `.class-action-btn` and `.modal-close`. These are the same five as the `touch-action` group at `:39`. What remains is measuring them on the real device. The line is correctly unticked in the phase file.

## Mechanical pass
- `node tools/test.mjs` printed six `ok` lines (check-core, the manifest check, check-core/manifests/nav/prefs tests), then `all passed`. Exit 0.
- Conformance: as in line 1.
- `git status --short`: TESTING.md, app/index.html and the phase file are modified. The new files are the seven in `app/shell/`, two tests and the dispatch brief and result. `git log -1` is still `bb7b547`, so nothing was committed.
- The phase-file diff is only the Status line (orchestrator). The TESTING.md ticks on lines 1-4 are true (README line 41 allows them), and line 5 is open.
- Standing sweep found nothing:
  - no manifest or lockfile
  - no `prefers-color-scheme`, `data-theme`, custom property or `rem` in `app/` outside vendor
  - no `location`, `history` or URL building in the shell
  - `app/core/` still holds only its READMEs
  - nothing in `data/samples/`
- Console: 0 errors. One warning, that `apple-mobile-web-app-capable` is deprecated, comes from a meta tag that was already there (WO-1.4's area).
- `.playwright-mcp/` is gitignored. The server is stopped and the test storage is cleared.

## Out of scope and Why
- No data, sign-in or real screen content was added.
- The Settings modal is a placeholder so the modal has a real instance to test. The `window.portfoliosStub.saveCycle()` console stub is what the deliverable asks for. Both are fine.
- The Why holds: header class tabs plus a per-panel `.screen-nav` with `aria-current`, the same pattern as Planbook and the mockup.

## Fixture assumptions
- **Tab persistence was only tried with ids that pass `^c_[A-Za-z0-9_-]{1,60}$` (`prefs.js:30`).** An id in any other shape is refused silently, so the tab would just never survive a reload. data-model.md:171 says `c_…`, so this holds today. But WO-1.6 and WO-1.12 (Planbook import keeping Planbook's class ids) must mint `c_` ids, or the test data will hide the break.
- **The tests hand over the classes right after boot.** With WO-1.6's async load, a teacher who taps a segment before the classes arrive will save `openClassId=""`, because `remember()` writes both keys. The saved tab is then lost. Worth a test in WO-1.6.

## Files inspected
- `c:\dev\portfolios\plans\work-orders\phase-1-shell-store-roster.md`
- `c:\dev\portfolios\.claude\dispatch\WO-1.3-brief.md`, `c:\dev\portfolios\.claude\dispatch\WO-1.3-result.md`
- `c:\dev\portfolios\app\index.html`
- `c:\dev\portfolios\app\shell\shell.js`, `shell.css`, `nav.js`, `prefs.js`, `modal.js`, `live-region.js`, `save-indicator.js` (all in `c:\dev\portfolios\app\shell\`)
- `c:\dev\portfolios\tools\tests\prefs.test.mjs`
- `c:\dev\portfolios\TESTING.md`
- `c:\dev\portfolios\docs\data-model.md`
- `c:\dev\portfolios\mockups\interface.html` (the NAV table and the gear icon)

## What comes next
The next row is **WO-1.4: PWA shell, install detection and the eviction warning** (M, 🚩), which depends on WO-1.3. Its dependency is met only once the owner accepts this verdict and WO-1.3 is marked done. The 👤 iPad line can stay open, since that sitting fits naturally after WO-1.4 makes the app installable. WO-1.8 (the id rules in code) depends only on WO-1.2, so it can start now.
