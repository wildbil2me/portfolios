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
| Laptop: OS, browser and version | Windows 11 Pro, Chrome 158.0.8127.108 (read from the installed `chrome.exe`, 2026-12-13) |
| Served from | `localhost:5178` / `portfolios.hwgteach.com` |
| iPad: model and iPadOS version | iPad (A16), iPadOS 26.5.2: the same iPad as Planbook, whose TESTING.md § Environment recorded it last on 2026-08-18. Re-read in Settings → General → About if it has updated since. |
| Installed to the home screen? | Yes, from WO-1.4 (2026-12-13) |
| Date of the pass, and who ran it | 2026-12-13, the owner (WO-1.4 sitting) |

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

### WO-1.4 — PWA shell, install detection and the eviction warning

- [x] 👤 Installs from the live site on the laptop browser and on iPad Safari, and opens without browser chrome.
- [x] 👤 With the network off, the installed app opens and every built screen works.
- [x] 👤 Uninstalled, the warning appears and gives the install steps; installed, it does not.
- [x] A deploy that changes the shell updates the service worker and deletes the old cache.
- [x] **On the wire:** the live `/sw.js` is served `no-cache`. If not, the Cloudflare zone is not set to
      *Respect Existing Headers* (Planbook's WO-8.7 lesson), so check that setting.

*2026-12-13, the implementer, on the laptop: Node, and headless Chrome driven over the DevTools protocol
at http://localhost:5178 (`node tools/serve.mjs`), a secure context. Nothing here was run on the live
site or the iPad: the live site changes only on a push.* **Line 4:** `tools/tests/sw.test.mjs` (run by
`node tools/test.mjs`) loads `app/sw.js` into a `node:vm` context with a fake `caches` and drives its own
handlers: `activate` deletes `portfolios-shell-v0` and an unparseable `portfolios-shell-draft`, keeps the
current cache, a newer `portfolios-shell-v2` and a cache not under the prefix, and claims the clients; a
v1 worker then a v2 worker leaves only `portfolios-shell-v2`. The same file fails `node tools/test.mjs`
if a file on `SHELL` has changed since the last pushed build (`origin/main`) and `CACHE` has not gone up,
so a shell change cannot ship without the bump. In Chrome: the first load registered the worker and
precached 22 entries into `portfolios-shell-v1`; with `CACHE` edited to `v2` and `registration.update()`
called, the page got `controllerchange` and `caches.keys()` went from `["portfolios-shell-v1"]` to
`["portfolios-shell-v2"]` (22 entries). **Desk evidence for the 👤 lines, which stay open:** Chrome's
`Page.getInstallabilityErrors` returned `[]` and `Page.getAppManifest` no errors. With the server
stopped, a reload came up from the cache: the styled header, the switcher (*File a scan* shown), the gear
dialog, and all seven vendored files at 200, `pdf.min.mjs` importing with `getDocument` a function; the
spike pages failed to the browser's own error page, as they should. Uninstalled, the banner showed between
the header and `main`, gold wash and deep text, not fixed; *Not now* hid it, wrote only
`portfolios_installBannerDismissedAt`, it stayed hidden on reload and came back on reload with the
dismissal set four days back; with `navigator.standalone` forced true (the iOS signal) it was hidden.
Headless Chrome would not emulate `display-mode: standalone`, so that signal is checked only by
`tools/tests/install-banner.test.mjs`. With touch emulated, *Not now* measured 83 × 44. **Line 5 is left
open:** it can only be true after a deploy.

**The 👤 sitting**, after the push that deploys this work order. Record the laptop browser and version and
the iPad model and iPadOS version in § Environment.

1. **On the wire**, from any terminal: `curl -sI https://portfolios.hwgteach.com/sw.js`. Expect
   `cache-control: no-cache`. Also `curl -sI https://portfolios.hwgteach.com/`: the same. If `/sw.js`
   shows `max-age=14400` or any `max-age`, open the Cloudflare dashboard for the `hwgteach.com` zone,
   **Caching → Configuration → Browser Cache TTL**, set it to **Respect Existing Headers**, and run the
   `curl` again (Planbook WO-8.7). A green `_headers` file proves nothing until this line does.
2. **Laptop, uninstalled** (Chrome or Edge, a normal window at https://portfolios.hwgteach.com): the gold
   banner under the header says Portfolios is not installed, what can be lost, and the steps for the iPad
   and for Chrome or Edge. Click *Not now*: it goes. Reload: it stays gone.
3. **Laptop, install**: click the install icon at the right-hand end of the address bar, then Install. The
   app opens in its own window with no address bar or tabs, the folder icon in the taskbar or dock. The
   banner is not shown.
4. **Laptop, offline**: in the installed window, turn Wi-Fi off (or DevTools → Network → Offline, then
   close DevTools). Close the app and open it again from its icon. It opens; switch between *File a scan*
   and *Assignments*, open and close the gear. Turn Wi-Fi back on.
5. **iPad Safari, uninstalled**: open https://portfolios.hwgteach.com in Safari. The banner shows and
   gives Share → Add to Home Screen → Add. Rotate the iPad: the banner text and *Not now* stay inside the
   screen edges, and *Not now* is easy to tap.
6. **iPad, install**: tap Share, Add to Home Screen, Add. The home-screen icon is the navy folder, labelled
   *Portfolios*. Open it from the icon: no Safari address bar or toolbar; the navy header reaches the top
   edge and its text clears the clock and battery. The banner is not shown.
7. **iPad, offline**: with the installed app opened once online, swipe it closed, turn on Airplane Mode,
   and open it from the icon. It opens, and *File a scan*, *Assignments* and the gear work. Turn Airplane
   Mode off. (Only on the live site: an iPad cannot register a worker from the laptop's LAN address.)
8. **A deploy reaches the device**: after the next push that bumps `CACHE` in `app/sw.js`, open the
   installed app on the laptop online, then DevTools → Application → Cache storage: only the new
   `portfolios-shell-v<n>` is listed.

*2026-12-13, the owner, on the live site: steps 1–7 done with no flags (step 1 also confirmed by `curl`:
`/sw.js` and `/` both `no-cache`). The laptop install ran in a Chrome launched with an automation flag;
the installed window showed no banner. Lines 1, 2, 3 and 5 ticked. Step 8 waits for the next push that
bumps `CACHE`.*
