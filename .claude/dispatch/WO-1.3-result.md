# Result — WO-1.3 The frame

Implementer, 2026-12-13. Nothing committed or pushed. I did not touch the work order's Status, the
phase file's checkboxes, ROADMAP or CHANGELOG.

## What was built and where it was lifted from

| File | What | Lifted from |
|---|---|---|
| `app/index.html` (replaced) | Head block; header (logo, h1, subtitle, save chip, settings gear); `.header-bottom` holding `nav#classTabs.hdr-class-tabs`; four `section[data-screen-panel]` (print, file, assignments, roster), each a `.panel` with its own `nav.screen-nav[data-screen-nav]`, an `h2` and an `.empty-state`; the one `#srLive` live region; one `#settingsModal`; one module script tag carrying `<!-- conformance-ignore ARCH-04 served app, ARCH-10 -->` | `mockups/interface.html` header and section markup; Planbook's modal markup contract (`role="dialog"` on the panel, as `src/modal.js` expects) |
| `app/shell/shell.css` | Base layer, header, class tabs, `.hdr-empty`, panel, `.screen-nav`, `.class-action-btn`, save chip, modal, then coarse → 1024 → 640, reduced motion, print | The mockup's CSS; Planbook `src/shell.css` for `.hdr-empty`, the `.cls-tab` `max-width`/ellipsis and the chip's `opacity: 0` at rest; chip colours from the style book (deep tones, ACCENT-06), not Planbook's strong tones |
| `app/shell/shell.js` | Boot; paints the class tabs and every switcher from one answer; delegated `data-*` click handling; focus kept on keyboard paths; `announce()` on every switch; `export setClasses(list)` as the store's door; the stub hook `window.portfoliosStub.saveCycle()` | Planbook `src/shell.js` (delegation convention, header comment), `src/screen-nav.js` (strip per screen, `aria-current` not `role="tab"`), `src/classes.js` behaviour for the empty strip |
| `app/shell/nav.js` | Pure: the four screens, what each tab offers, resolving stored prefs against the class list, choosing a class or a screen | The mockup's `NAV` table and `go()`; Planbook `src/views.js` for "a name, never an element id" |
| `app/shell/prefs.js` | The only `localStorage` code: prefix `portfolios_`, whitelist `openClassId` and `openScreen`, each with a value check | Planbook `src/prefs.js`, plus value checks (see Decisions) |
| `app/shell/modal.js` | Open, close, focus in, Tab trap, Escape, backdrop (press and release both on the scrim), focus return to the passed opener | Planbook `src/modal.js`, minus its close guard and close hook |
| `app/shell/live-region.js` | `announce()` | Planbook `src/live-region.js`, unchanged but the comment |
| `app/shell/save-indicator.js` | `showSaveState()` with the five states; `demoSaveCycle()` stub | Planbook `src/save-indicator.js`; the stub rebuilt from the one its WO-1.2 had |
| `tools/tests/nav.test.mjs` | 11 checks of nav.js with fictional classes held only in the test | — |
| `tools/tests/prefs.test.mjs` | 10 checks: whitelist, refusals, bad stored values, a throwing `localStorage`, and that no other file in `app/` names `localStorage` or `portfolios_` | — |
| `TESTING.md` | `### WO-1.3 — The frame` after WO-1.2: the five lines, the evidence, the 👤 iPad steps | — |

I read the Planbook work orders before lifting: phase-1 WO-1.2 (App shell & design frame), WO-1.13 (views)
and WO-1.14 (the redirect). The traps I took from them: colours stay inline; no router; `viewport-fit`
and `maximum-scale` are not added (TOUCH-03 withdrew `maximum-scale`); Planbook's `.sr-only`
`!important` was dropped (ARCH-08); Planbook's chip z-index 1050 was not lifted (LAYOUT-06).

## 1. Acceptance

**[x] The style-book conformance check passes with 0 violations.**
`node c:/dev/edu-style-guide/tools/conformance.mjs c:/dev/portfolios --skip design/` (after the last edit)
printed `0 violations · 2 warnings`, `PASS`, exit 0. The two warnings are in files I did not touch:
`app/spike/tab-export/index.html:65` TOUCH-04 and `mockups/interface.html:96` SHAPE-01. The TOUCH-04
warning at `app/index.html:53` that the brief mentions is gone with the rewrite. My first run had two
warnings in `app/shell/shell.css` (SHAPE-01 on the 9px `.screen-nav` radius, TOUCH-04). I fixed both:
the suppression comment now sits on the line above the radius, as the tool requires, with the mockup's
reason; and `input, select, textarea { font-size: 16px; }` is in the coarse block. Note that the checker
reads only `.html` and `.css`, so the JS files are not checked by it.

**[x] Every screen is reachable from `.screen-nav` by keyboard, and the selected screen and class tab
survive a reload.**
Headless Chrome 158, driven over the DevTools protocol by a script in the session scratchpad
(`frame-check.mjs`, not in the repo), against `node tools/serve.mjs`. Keys were sent as real key events
(Tab, Enter, Space). Its log:
- Fresh install, no roster: `tabs ["All classes*(cur)"]`, `"No classes yet."`, `visible ["assignments"]`,
  `segs ["Assignments*","File a scan"]`, `storage {}`.
- Tab to *File a scan*, Enter: visible `file`, focus `seg:File a scan @file` (the same segment in the
  newly shown panel). Reload: still `file`. Tab to *Assignments*, Space: visible `assignments`.
- Two fictional classes handed to `setClasses()` from the page's console
  (`import('/shell/shell.js').then(m => m.setClasses([...]))`). Nothing in `app/` holds a class. Tab to
  *Test block 2*, Enter: tab active, focus stays on it, segs now four, screen `assignments` carried over.
  Then Tab to each segment and Enter: *Print cover sheets* → `print`, *File a scan* → `file`,
  *Assignments* → `assignments`, *Roster* → `roster`. Each panel showed, and focus landed on its own active segment.
- Reload with `c_test2` and `roster` stored: before the classes arrive, the page shows All classes and
  Assignments and storage is unchanged; after `setClasses()`, `Test block 2*(cur)` and `visible ["roster"]`.
- `tools/tests/nav.test.mjs` covers the same rules in Node (the `node tools/test.mjs` run below).

What this line means with no roster: by the mockup's model (see Decisions), only *Assignments* and
*File a scan* can be reached until a class exists. *Print* and *Roster* were reached only with an
injected class. A verifier who reads "every screen" as "with no roster" will find two unreachable. That
is the mockup's design, not something I missed.

**[x] A modal traps focus, closes on Escape and on backdrop click, and returns focus to its opener.**
Same harness: Tab to the gear, Enter put focus on `✕`. Tab ×4 went `["Close","✕","Close","✕"]` and
Shift+Tab ×3 went `["Close","✕","Close"]`. Escape hid it, with focus on the gear. Opened by mouse: a press
inside the body released on the scrim did not close it; a click on the scrim at (20, 600) did, with focus
on the gear; the footer's Close did the same. (A first run clicked at y = 850, below the 805px viewport,
and reported "not closed". That was the harness, not the app: it was re-run at y = 600, and both runs'
other results matched.)

**[x] No `portfolios_` key holds anything but a UI preference.**
Enforced in code, not asserted: `prefs.js` refuses an undeclared key and a value its key does not allow
(`openClassId` must be `''` or `^c_[A-Za-z0-9_-]{1,60}$`; `openScreen` must be `''` or one of the four
screen names). `tools/tests/prefs.test.mjs` proves this. It refuses `roster`, `students` and `folderId`
keys, a class name (`'Test block 1'`), a `{id,name}` object, and `'printView'`, and nothing is written
in any of those cases. It reads a bad stored value as the default, and it checks that no file under `app/`
other than `shell/prefs.js` names `localStorage` (the Phase 0 spikes aside, which use their own `pfspike:`
prefix) or `portfolios_`. In the browser, after every step, storage held exactly
`portfolios_openClassId` (`""` / `"c_test2"`) and `portfolios_openScreen` (`"file"`, `"assignments"`,
`"roster"`).

**[ ] 👤 On the iPad, no control is under 44px.** Not ticked: this needs the device. Desk evidence only:
with Chrome emulating touch and `(pointer: coarse)` (`matchMedia` returned `true`), every visible control
measured at least 44 × 44. That covered the gear (44 × 44), *All classes* (98 × 44), the two test tabs
(109.7 × 44), the four segments (120.3, 77.4, 91.8 and 56 wide, all 44 tall), the modal's ✕ (44 × 44) and
Close (60 × 44). The iPad steps are in TESTING.md § WO-1.3.

**Other runs.**
- `node tools/test.mjs` (final): six `ok` lines (`check-core.mjs: 0 file(s) under app/core/`, manifests,
  `check-core.test.mjs`, `manifests.test.mjs`, `nav.test.mjs`, `prefs.test.mjs`) and `all passed`, exit 0.
- Save chip stub: `portfoliosStub.saveCycle()`, sampled every 600ms, went saving → error (live region:
  "Save failed. Your last change may not be stored.") → retry ("Retrying the last save.") → syncing →
  saving → saved → empty class and text.
- `[aria-live]` count: 1. Console: nothing logged and no exceptions during the whole run.
- A grep of `app/index.html` and `app/shell/*` for custom properties, `var(`, rem/em, `prefers-color-scheme`,
  `data-theme` and `style=` found only `.9em` inside the style book's favicon data URI (BASE-02).
  `!important` appears only in `.hidden`, reduced motion and print.

## 2. Files changed

- `app/index.html`: replaced.
- New: `app/shell/shell.css`, `app/shell/shell.js`, `app/shell/nav.js`, `app/shell/prefs.js`,
  `app/shell/modal.js`, `app/shell/live-region.js`, `app/shell/save-indicator.js`.
- New: `tools/tests/nav.test.mjs`, `tools/tests/prefs.test.mjs`.
- `TESTING.md`: § WO-1.3 appended under Phase 1.
- `app/_redirects`, `app/shell/README.md`, `docs/`: unchanged.

## 3. Decisions the work order did not settle

1. **Which screens each tab carries.** I followed the mockup's `NAV` table: a class gets Print, File a
   scan, Assignments and Roster, and opens on Print; All classes gets Assignments and File a scan, and
   opens on Assignments. The consequence, with no roster, is that Print and Roster are unreachable (see
   Acceptance 2). The other options were showing all four on All classes, or disabling two of them the
   way Planbook does. I declined both: the mockup records the owner's model, and the owner should rule
   if a change is wanted.
2. **The screen is restored on reload, and it carries across a class switch.** Planbook always opens a
   class on its first screen; the work order asks for the screen to persist, so it does. Switching tabs
   keeps the current screen if the new tab has it (as the mockup's `go()` does), and otherwise uses the
   tab's first screen.
3. **Resolving never writes.** A stored class that is not loaded yet shows All classes, and the
   preference is not overwritten. When `setClasses()` delivers the class, it is reselected. This is for
   WO-1.6, whose IndexedDB load finishes after the first paint. Writes happen only on a teacher's click,
   and always both keys together.
4. **Value checks in the whitelist**, one step past Planbook. This lets the "only UI preferences" line be
   proven. The class-id pattern `c_…` comes from data-model.md. If WO-1.6 or WO-1.12 mints a class id in
   another shape, it is a one-line change in `prefs.js`.
5. **The stub** is `demoSaveCycle()` in `save-indicator.js`, exposed only as
   `window.portfoliosStub.saveCycle()` for the console. At rest the chip is empty and invisible: showing
   "Saved" over a frame that saves nothing would be untrue (VOICE-04). WO-1.6 should delete both lines,
   as Planbook's WO-1.10 did.
6. **The chip sits in the header's actions, as the mockup draws it, not pinned above the modal layer as
   in Planbook.** Planbook's z-index 1050 is off the style book's ladder (LAYOUT-06 would be a
   violation). The consequence: a save made inside a modal is not visible while that modal is open.
   Recorded in `save-indicator.js` for WO-1.6.
7. **A Settings modal**, opened by the mockup's gear, exists so the modal system has a real instance to
   verify. Its body says backup, restore and sign-in "will be here. None of them is built yet." It has
   ✕ and Close and nothing else.
8. **Empty screens** each carry an `h2` and one `.empty-state` line saying "Not built yet" and what the
   screen will hold. The Assignments section is not `hidden` in the markup, so the main area is never
   blank before the script paints (LOAD-03).
9. **`.hdr-empty` "No classes yet."** sits beside *All classes* when there are no classes (Planbook's
   caption), so one tab on a navy strip does not read as a bug.
10. **The old placeholder's link to `spike/` is gone.** The spike page still serves at `/spike/`.

## 4. Out of scope declined, and conventions set

Declined:
- Planbook's close guard and close hook in `modal.js`: no caller.
- The pinned chip.
- A loading screen.
- An import offer on the empty screens: WO-1.9 owns "never a default roster, offer the import".
- Planbook's `.modal-confirm` / `.modal-form` / `.modal-report` kinds: not in the style book.
- Disabled "not built yet" segments.
- A `viewport-fit=cover` meta: that is Planbook's WO-1.3 PWA work, which maps to our WO-1.4.

Not checked:
- Layout at 390px phone width.
- The browser harness is not in `tools/tests/`. It needs a local Chrome and a running server, so it
  would make `node tools/test.mjs` depend on the machine. The tab and prefs logic it exercises is covered
  in Node.

Conventions set (the first shell code, so later work orders will copy them):
- `app/shell/shell.css` is the frame's stylesheet, linked from `index.html`. `index.html` holds markup
  only, with no `<style>` and no inline script.
- One entry module, `shell/shell.js`, which wires handlers by delegation from `data-*` hooks:
  `data-class-tab`, `data-screen`, `data-screen-panel`, `data-screen-nav`, `data-modal-open` and
  `data-modal-close`.
- Logic that can be pure goes in its own DOM-free module (`nav.js`) and is tested in Node.
- `prefs.js` is the only file allowed to touch `localStorage`, and a test enforces it.
- `aria-current` marks the selected class tab and screen segment, not `role="tab"`.
- `setClasses(list)` is the store's door into the frame.

## 5. Draft CHANGELOG entry

```
### Added
- **The frame (WO-1.3).** `app/index.html` is now the app shell: the header with its class tabs
  (*All classes*, then one per class, with "No classes yet." until a roster exists) and a
  `.screen-nav` switcher on each of four empty screens (Print cover sheets, File a scan,
  Assignments, Roster). A class carries all four screens; All classes carries Assignments and
  File a scan. Lifted from the mockup and Planbook's `src/`: the modal system (focus in, Tab trap,
  Escape, backdrop, focus return), `announce()` into one live region, and the save chip, driven
  by a console stub until the store lands (WO-1.6). The selected class tab and screen survive a
  reload through `localStorage` keys `portfolios_openClassId` and `portfolios_openScreen`, the
  only two `app/shell/prefs.js` will write; it refuses any other key or value. Every control is
  44px under `(pointer: coarse)`. New Node tests: `nav.test.mjs`, `prefs.test.mjs`. Conformance:
  0 violations. The iPad 44px check is still to be run on the device.
```
