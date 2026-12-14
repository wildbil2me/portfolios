# Portfolios — manual test checklist

The regression gate for what a script cannot check: screens, devices, Google sign-in, real paper. The core's
logic is tested by dependency-free Node scripts (DESIGN.md § Decisions, Testing); this sheet is the
hand-run half, as Planbook keeps it. **Run a work order's own lines when it lands, and the whole sheet
before a ship.** A check that is not written down does not get run.

**Conventions** (Planbook's):

- `- [x]` is ticked, `- [ ]` is written but not verified. **Tick only what you actually ran**, and say how
  in the italic note beneath.
- **👤** marks a check that needs a person on a real device. No headless run, no device emulator and no
  agent closes one.
- An *(italic, dated note)* records a result that differed from what the check predicted. A failure stays
  on the sheet beside its retest; it is not overwritten.
- Each work order gets a `### WO-x.y — <title>` section under its phase: its Acceptance lines copied
  verbatim from [`plans/work-orders/`](plans/work-orders/), each with the evidence for it.

---

## Environment

Two run contexts. The first is the one that decides whether a ship works.

| Context | What | Notes |
|---|---|---|
| **Laptop browser** — the primary device | A current Chromium browser (Chrome or Edge) on a laptop, at http://localhost:5178 (`node tools/serve.mjs`) and at https://portfolios.hwgteach.com | **Filing is a laptop job** (DESIGN.md § Lessons from hwg-rubricPrint, "Memory is the real limit"): splitting a class scan needs gigabytes an iPad tab does not have. Printing, splitting, review and filing are verified here. |
| **iPad Safari** 👤 — the second device | Safari on an iPad, **installed to the home screen**, at https://portfolios.hwgteach.com | For the screens a teacher may use away from the laptop: the roster and the make-up list. Served over HTTPS, because an iPad cannot reach the laptop's `localhost` and a service worker needs a secure origin. Installed, because iOS evicts a non-installed site's storage after about 7 days (rubricPrint §25). A scan is never split here. |

Record each pass:

| Field | Value |
|---|---|
| Laptop: OS, browser and version | |
| Served from | `localhost:5178` / `portfolios.hwgteach.com` |
| iPad: model and iPadOS version | |
| Installed to the home screen? | |
| Date of the pass, and who ran it | |

---

## Phase 1 — Shell, store, roster import

*Goal: the standalone installs, loads a class list, keeps its own record safely, and can hand that record
back.*

**The pipeline's own check.** `/wo` ran WO-1.1 end to end, and [`.claude/dispatch/`](.claude/dispatch/)
holds its brief, result and verdict (`WO-1.1-brief.md`, `WO-1.1-result.md`, `WO-1.1-verdict.md`). Every
later work order leaves the same three files; one without a verdict has not been graded.

### WO-1.1 — `TESTING.md`, `CHANGELOG.md` and the work-order spine

- [x] `TESTING.md` exists with an environment section naming the laptop browser and iPad Safari.
- [x] `CHANGELOG.md` exists with `## [Unreleased]` and a real Phase 0 entry.
- [x] No dependency manifest exists anywhere in the repo: no `package.json`, no `node_modules`.
- [x] `.claude/dispatch/` holds `WO-1.1-brief.md`, `WO-1.1-result.md` and `WO-1.1-verdict.md`: the
      pipeline's first run, proving the trail is written.

*2026-12-13, the implementer, on the laptop (no device needed: nothing here is a screen).* **Line 1:**
this file, § Environment, names the laptop browser as the primary device and iPad Safari as the second.
**Line 2:** `CHANGELOG.md` has `## [Unreleased]` (line 10); its first entry records Phase 0 from the roadmap's
Phase 0 boxes and their notes, the spike results, the contract, the data model, the QR spec and the
libraries. **Line 3:** `find . \( -name package.json -o -name package-lock.json -o -name node_modules \)
-not -path './.git/*'` from the repo root printed nothing. **Line 4 is left open:** when the implementer
reported, `.claude/dispatch/` held the brief and the result; the verdict is written by the orchestrator
after the verifier returns, so it cannot be true yet.

*2026-12-13, the owner, on the laptop.* **Line 4:** `ls .claude/dispatch` lists `WO-1.1-brief.md`,
`WO-1.1-result.md` and `WO-1.1-verdict.md`. WO-1.1 is done.

### WO-1.2 — Core and shell folders, the seam check, and the test runner

- [x] `node tools/test.mjs` passes on the tree and exits 0.
- [x] The fixture core file importing from `app/shell/` makes `check-core.mjs` fail, naming the file and line.
- [x] A `fetch(` in `app/core/logic/` makes it fail. The same call in `app/google/` does not.
- [x] A `package.json` placed anywhere in the repo makes `node tools/test.mjs` fail, naming its path;
      removing it brings the run back to 0.
- [x] `CLAUDE.md` § Layout names the four folders and says to run `node tools/test.mjs` before every push.

*2026-12-13, the implementer, on the laptop (no device needed: nothing here is a screen).* **Line 1:**
`node tools/test.mjs` printed four `ok` lines (`check-core.mjs: 0 file(s) under app/core/`, the manifest
check, `tools/tests/check-core.test.mjs`, `tools/tests/manifests.test.mjs`) and `all passed`; exit 0.
**Line 2:** `node tools/check-core.mjs tools/tests/fixtures/imports-shell/app/core` printed
`tools/tests/fixtures/imports-shell/app/core/logic/imports-shell.js:4  import '../../shell/screen.js' leaves …`
and exited 1; `check-core.test.mjs` asserts the same file and line on every run. The same import planted in
the real `app/core/logic/` was refused at its line, then removed. **Line 3:** a one-line
`fetch(u)` planted at `app/core/logic/planted.js` made `node tools/check-core.mjs` print
`app/core/logic/planted.js:1  fetch: core/logic/ is pure …` and exit 1; the same file at
`app/google/planted.js` left it at `ok` and exit 0. Both removed. The fixture tree
`tools/tests/fixtures/fetch-in-logic/` holds the pair permanently and the test asserts it. **Line 4:**
`app/core/package.json` and, separately, a root `package.json` each made `node tools/test.mjs` print
`FAIL  no dependency manifest outside .git/` with the path beneath, and exit 1; after removing it the run
printed `all passed`, exit 0. `manifests.test.mjs` covers every lockfile kind, `deno.json`, `node_modules/`
and the `.git/` exclusion in a temporary folder. **Line 5:** `CLAUDE.md` § Layout, the `app/` row names
`app/core/logic/`, `app/core/pdf/`, `app/google/` and `app/shell/`; the paragraph under the table says
**Run `node tools/test.mjs` before every push.**

### WO-1.3 — The frame

- [x] The style-book conformance check passes with 0 violations.
- [x] Every screen is reachable from `.screen-nav` by keyboard, and the selected screen and class tab
      survive a reload.
- [x] A modal traps focus, closes on Escape and on backdrop click, and returns focus to its opener.
- [x] No `portfolios_` key holds anything but a UI preference.
- [x] 👤 On the iPad, no control is under 44px.

*2026-12-13, the implementer, on the laptop: headless Chrome driven over the DevTools protocol at
http://localhost:5178 (`node tools/serve.mjs`), plus Node.* **Line 1:**
`node c:/dev/edu-style-guide/tools/conformance.mjs c:/dev/portfolios --skip design/` printed
`0 violations · 2 warnings`, both in files this work order did not touch (`app/spike/tab-export/index.html`
TOUCH-04, `mockups/interface.html` SHAPE-01); none in `app/index.html` or `app/shell/shell.css`.
**Line 2:** with nothing stored and no roster, the strip shows *All classes* and "No classes yet.", and
the screen is Assignments. By keyboard alone (Tab, then Enter or Space): *File a scan* and *Assignments*
on All classes; then, with two fictional classes handed to `setClasses()` from the test (nothing in
`app/` holds a class), the *Test block 2* tab, and each of *Print cover sheets*, *File a scan*,
*Assignments* and *Roster*, each showing its own panel with focus on the same segment in the new
panel's switcher. A reload kept *File a scan* on All classes; a reload with *Test block 2* and *Roster*
selected showed All classes until the classes arrived, then *Test block 2* and *Roster*, with nothing
rewritten in between. `tools/tests/nav.test.mjs` holds the same rules in Node. **Line 3:** the gear,
reached by Tab and opened with Enter, put focus on ✕; Tab ×4 cycled ✕ → Close → ✕ (Close, ✕, Close, ✕),
Shift+Tab ×3 cycled back; Escape closed it with focus on the gear. Opened by mouse: a press inside the
panel released on the scrim left it open; a click on the scrim closed it, focus on the gear; the Close
button did the same. **Line 4:** `tools/tests/prefs.test.mjs` (run by `node tools/test.mjs`): an
undeclared key, a class name where a class id belongs, and a screen that is not one of the four are each
refused with nothing written; a stored value the key does not allow reads as the default; no file under
`app/` but `shell/prefs.js` names `localStorage` (the Phase 0 spikes aside, which use their own `pfspike:`
prefix) or the `portfolios_` prefix. In the browser, after every step above, `localStorage` held exactly
`portfolios_openClassId` (`""` or `"c_test2"`) and `portfolios_openScreen` (a screen name).
**Line 5 is left open:** it needs the iPad. Desk evidence only: with touch and `(pointer: coarse)`
emulated in Chrome, every control measured at least 44 × 44 (gear 44 × 44, class tabs and segments 44
tall, ✕ 44 × 44, Close 60 × 44). Emulation is not the device.

**The 👤 iPad sitting** (Safari, installed to the home screen once WO-1.4 makes that possible):

1. Open the app. The header shows *All classes* and "No classes yet."; the panel is Assignments.
2. Tap every control on the page: the gear, *All classes*, each switcher segment. Each is at least a
   fingertip (44px) in both directions, and none needs a second tap. A class tab cannot be tapped
   until WO-1.9 imports a roster; its 44px is checked again at that sitting.
3. Open the gear. Tap ✕, then reopen and tap Close, then reopen and tap the dark area outside the panel.
   Each is easy to hit and closes the dialog.
4. Choose *File a scan*, close Safari fully, reopen. It is still on *File a scan*.

*2026-12-13, the owner, on iPad Safari: the sitting above, steps 1–4, done with no flags. Line 5 ticked.*
