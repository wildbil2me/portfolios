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
| iPad: model and iPadOS version | iPad (A16), iPadOS 27.2.1 (read in Settings → General → About, 2026-12-14). The same iPad as Planbook. |
| Installed to the home screen? | Yes, from WO-1.4 (2026-12-13) |
| Date of the pass, and who ran it | 2026-12-14, the owner (WO-1.6 iPad run) |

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

### WO-1.5 — Security headers, and no student data in addresses

- [x] **On the wire:** the live site's response headers carry the policy. Read them with `curl -I`; a green
      `_headers` file proves nothing about what a browser was told (Planbook's lesson).
- [x] 👤 Under the policy, on the live site: sign-in, the Picker, a tab export (the tab-export spike), an
      upload (the folder spike), a stamp and a decode (the vendored libraries) all work, with no violation
      in the console.
- [x] A test page that tries `fetch('https://example.com')` and an inline script is refused by the browser,
      and the console names the directive that refused it.
- [x] No page in `app/` puts a student name, id or token in an address. Checked by reading every `href`,
      `location` write and `fetch` URL built from data.

*2026-12-13, the implementer, on the laptop: Node, and headless Chrome 158 driven over the DevTools
protocol at http://localhost:5178. `tools/serve.mjs` now applies `app/_headers` (Cache-Control aside, which
stays `no-store` locally), so the policy was in force exactly as written; `curl -sI http://localhost:5178/`
and `/sw.js` both printed the `content-security-policy`, `referrer-policy: no-referrer` and
`x-content-type-options: nosniff` lines. Nothing was run on the live site: it changes only on a push.*
**Line 3:** the test page is `/spike/csp/` (not linked from the app, not precached). Opened under the
policy, its badges read *✓ refused by script-src-elem* and *✓ refused by connect-src*, and the console
printed `Executing inline script violates the following Content Security Policy directive 'script-src
'self' https://accounts.google.com https://apis.google.com'…` and `Connecting to 'https://example.com/'
violates the following Content Security Policy directive: "connect-src 'self' https://www.googleapis.com
…"`. The page also says *✕ ran* / *✕ sent* if no policy reaches it, so it tells a missing header apart
from a refusal. **Line 4:** read every sink in `app/` outside `vendor/`: one `fetch(req)` in `sw.js`
(forwards the browser's own request), the spikes' Drive and Docs API `fetch` calls (Google's file or
folder id in Google's path; the token in the `Authorization` header), the tab-export spike's blob: link
and its route E `window.open` of a teacher's Doc on docs.google.com, and the test page's fetch of the
constant example.com. No `location` or `history` write anywhere. The one token in an address, the
tab-export spike's route A2 (`&access_token=`), is removed. `tools/tests/addresses.test.mjs` now lists
each sink with its reason and fails on a new, unlisted one, on a token or key in a query string, and on
any write to the page's own address. **Desk evidence for line 2, which stays open:** on the test page,
*Stamp and decode* made a 3,808-byte PDF with pdf-lib, fontkit and Noto Sans, pdf.js rendered it in its
worker (started straight from `/vendor/pdfjs-6.5.438/pdf.worker.min.mjs`, no fake worker) and jsQR read
`PF1|CSPPROBE|a_csp_probe`, with no refusal during the run. Both spike pages loaded Google's scripts to
*Google libraries loaded* with no refusal. A Picker opened with a dummy key under `style-src 'self'` alone
came up unstyled (dialog `position: static`, frame 150 px tall), because Google's Picker loader and
sign-in script inject inline `<style>`; with `'unsafe-inline'` added to `style-src` it was positioned and
its frame 480 px tall, and the console was clean. Sign-in, a real Picker, a tab export and an upload need
a Google account and were not run.

**The 👤 sitting**, after the push that deploys this work order. Laptop: Chrome or Edge (record the version
in § Environment). Keep DevTools open on the **Console** tab throughout; a red line that starts *"…violates
the following Content Security Policy directive"* is a failure, whatever the page shows.

1. **On the wire**, from any terminal:
   `curl -sI https://portfolios.hwgteach.com/` and `curl -sI https://portfolios.hwgteach.com/sw.js`.
   Each must show `content-security-policy: default-src 'self'; script-src 'self' https://accounts.google.com
   https://apis.google.com; style-src 'self' 'unsafe-inline'; connect-src …; frame-ancestors 'none'` (one
   line, the same as `app/_headers`), `referrer-policy: strict-origin` (one value) and `x-content-type-options: nosniff`;
   and still `cache-control: no-cache`. Also `curl -sI https://portfolios.hwgteach.com/spike/csp/`: the same
   three. If the security headers are missing, check the Cloudflare zone for a Transform Rule or other
   setting that rewrites response headers; if `cache-control` is wrong, the zone's *Browser Cache TTL* is no
   longer *Respect Existing Headers* (Caching → Configuration). Paste the output into the note below.
2. **The policy test**: open https://portfolios.hwgteach.com/spike/csp/. Both badges green (*refused by
   script-src-elem*, *refused by connect-src*), and the console names those two directives. Click *Stamp
   and decode*: *✓ Stamped and decoded*, and Results says *Policy refusals during the run: none.*
3. **The app**: open https://portfolios.hwgteach.com/ (installed or not). It loads as before, with no red
   policy line. If installed, check it is on the new shell: DevTools → Application → Cache storage lists only
   `portfolios-shell-v2` (the bump is what puts the policy on the installed app's cached document).
4. **Sign-in**: open https://portfolios.hwgteach.com/spike/. *Google libraries loaded* appears in Results.
   Sign in. The Google window opens and returns; Results says *Signed in*.
5. **The Picker and an upload**: *Pick folders…*, pick a throwaway test folder. The Picker opens centred over
   the page, at full size, and closes on pick. *Run tests on picked folders*: *✓ WORKED*. *Delete test files*.
6. **A tab export**: open https://portfolios.hwgteach.com/spike/tab-export/, sign in, pick a Doc with several
   tabs, choose a later tab, run **A**, **B** and **D**. **D is the route Print will use**
   (docs/spike-tab-export.md § Decision, owner's decision 2026-12-13) and must end with a one-tab PDF and
   *D5 … ✓ deleted*. **A1 is expected to fail**: the export redirects to a
   `doc-…-docstext.googleusercontent.com` host, and `connect-src` refuses it by design (the policy is not
   widened for A1). A3 fails with *Failed to fetch*, and its console line must name CORS, not the Content
   Security Policy. A2 now only logs that it was removed. B and D each end with a PDF listed; open one with its link (a `blob:` tab; if it shows blank, note it,
   since that would be the policy inherited by the blob page).
7. **If any step shows a policy line**, do not loosen anything by guesswork. Copy the console line; it names
   the directive and the blocked origin. The fix is that one origin added to that one directive in
   `app/_headers`, with the line quoted beside it, and in `POLICY` in `tools/tests/headers.test.mjs`
   (Google may need `*.gstatic.com` or `content.googleapis.com`; add only what is named).

*2026-12-13, correction 2, the implementer: step 4 failed on the live site ("The API Developer Key is
invalid" in the Picker, both machines), because the key is restricted by HTTP referrer and `no-referrer`
sent none. By the owner's decision the same day, `Referrer-Policy` is now `strict-origin` (origin only,
never a path, query or fragment). Checked locally only: with `node tools/serve.mjs`, `curl -sI` on `/`,
`/sw.js` and `/spike/csp/` each printed `referrer-policy: strict-origin` once, with the same
`content-security-policy` and `x-content-type-options: nosniff`; `node tools/test.mjs` passed. The live
site changes only on a push; steps 1 and 4 onward are to be run again after it.*

*2026-12-13, the owner, on the live site (laptop, Chrome; a second Google account, not the one used for the
spikes), after `1a08730` and the correction `d0aeecf`: all lines ticked.* **Step 1:** `curl -sI` on `/`,
`/index.html`, `/sw.js`, `/spike/` and `/spike/csp/` each showed the CSP, one `referrer-policy:
strict-origin` and one `nosniff`; `/`, `/index.html` and `/sw.js` kept `no-cache`. A `_headers`
Referrer-Policy replaces Cloudflare's default rather than adding to it. `/sw.js` at first kept
`no-referrer` from a Cloudflare edge copy (`cf-cache-status: REVALIDATED`, the headers not refreshed); a
Custom Purge of that URL cleared it. **Push this:** after a header change, purge `/sw.js` in Cloudflare and
re-read it. **Step 2:** both badges green; *Stamp and decode* made a 3,808-byte PDF and read
`PF1|CSPPROBE|a_csp_probe`, no refusals. **Step 3:** `/` clean; Cache storage held only
`portfolios-shell-v2`. **Steps 4–5:** signed in (`drive.file` only), the Picker worked once the policy was
`strict-origin`, and the upload *✓ WORKED*. **Step 6:** A1 refused by `connect-src` on its redirect to
`doc-04-ao-docstext.googleusercontent.com`; A3 refused by CORS (`Access-Control-Allow-Credentials`), as
expected; B1/B2 the whole 8-tab Doc; D one page, exactly the chosen tab, copy deleted. By the owner's
decision Print uses route D and the policy is not widened (docs/spike-tab-export.md § Decision).
**Console, besides A1:** a refusal of `static.cloudflareinsights.com/beacon.min.js`, Cloudflare Web
Analytics injected by the host, not ours; to be turned off in Cloudflare, never allowed (`ARCH-10`). Chrome
also warns that `apple-mobile-web-app-capable` is deprecated (WO-1.4's `index.html`; a follow-up).

### WO-1.6 — The year document store

- [x] A change persists across a reload and, 👤 on the iPad, across a force-quit and relaunch of the
      installed app.
- [x] `rev` rises by exactly one per save; two edits inside the debounce window are one save and one `rev`.
- [x] A save failure shows the error state and is never silently swallowed.
- [x] `store.read()` returns `null` on a fresh year; after one `store.update()`, the document has a
      `portfolios` block and nothing else changed shape.
- [x] Two school years coexist, and switching shows the right one.

*2026-12-14, the implementer, on the laptop: Node 24, and headless Chrome 158 driven over the DevTools
protocol at http://localhost:5178 (`node tools/serve.mjs`, the CSP in force), with a fresh profile. Nothing
was run on the live site or the iPad.* **Line 1, reload half (met; the line stays open for the 👤 half):**
`tools/tests/store.test.mjs` *"a change persists across a reload"* (a second store over the same storage
opens the change at the same `rev`, and opening is not a save). In Chrome: `store.update((d) => { d.testProbe
= 'kept across a reload'; })`, the chip went to *✓ Saved*, `rev` 2; after `Page.reload` the store's
document and the record read straight out of IndexedDB (`indexedDB.open('portfolios')`, store `years`) both
had `testProbe` and `rev` 3 (one more save in between). **Line 2:** store.test.mjs *"rev rises by exactly
one per save"*, *"two edits inside the debounce window are one save and one rev"* (the second edit 700 ms
into the 800 ms window restarts it; one write, `rev` +1), *"a stream of edits is saved by the 5s
ceiling"*, *"a retry that lands is one save and one rev"*. In Chrome two edits 300 ms apart moved `rev`
from 2 to 3. **Line 3:** a real `DataCloneError`, no stub: `store.update((d) => { d.testTrap = () => {}; })`.
The chip went *⏳ Saving… → ↻ Retrying… → ✕ Save failed* and stayed red, the live region said *"Save
failed. Your last change may not be stored."*, the console printed `store: the year document for
2026-2027 could not be saved, and the last change is only in memory… Cause: DataCloneError: Failed to
execute 'put' on 'IDBObjectStore': () => {} could not be cloned.`, and `rev` stayed 3 (put back). Removing
the trap saved at `rev` 4, *✓ Saved*. Node proves the same with an injected failure and with the same
DataCloneError, and that a failed save is not rescheduled (the chip does not flap). With IndexedDB itself
refused at launch (a stand-in that throws `SecurityError`), the chip showed *✕ Save failed*, the year
button `—`, and the year dialog and live region said *"Portfolios could not open its storage on this
device, so nothing can be saved…"*. **Line 4:** store.test.mjs *"store.read() is null on a fresh year; one
update() adds the block and changes nothing else"*: the block is handed over as `{}`, the document's keys
are the eight of data-model.md plus `portfolios`, and `schemaVersion`, `docId`, `year`, `classes`,
`students`, `assignments` are deep-equal to before; `rev` +1. In Chrome on a fresh year `store.core.read()`
was `null`, and after `store.core.update((b) => { b.testProbeBlock = 1; })` the only new key was
`portfolios`. **Line 5:** store.test.mjs *"two school years coexist, and switching shows the right one"*. In
Chrome: the year dialog listed 2026-2027 (*The current school year*, *Open now*) and offered *Start
2027-2028*; pressing it opened an empty 2027-2028 (`rev` 1, no `testProbe`), the header said 2027-2028 and
the live region *"Started and opened the 2027-2028 school year."* A marker saved there; switching back
showed 2026-2027 with its own marker, forward again showed 2027-2028's, and a reload reopened 2027-2028 (the
remembered year). With both years present the dialog offered nothing: *"This school year and the next are
both on this device already."* Also seen: an edit followed by `visibilitychange` to hidden was in
IndexedDB 150 ms later, before the 800 ms debounce. The test markers were removed afterwards, and the
profile was a throwaway.

**Reaching the store from the console.** Nothing is put on `window`. In DevTools, on the app's page:
`const { store } = await import('/shell/shell.js');` gives the page's one store (a module loads once per
page). `store.getDoc()` is the open document; `store.update(fn)` changes it; `store.core` is the contract's
`read()`/`update(fn)`. Every change below is a fictional marker, removed at the end.

**At the desk** (laptop, Chrome or Edge, http://localhost:5178 or the live site; DevTools open on Console):

1. **Reload.** Run `store.update((d) => { d.testProbe = 'desk check'; })`. Within a second the chip says
   *✓ Saved*. Reload the page, run the `import` line again, then `store.getDoc().testProbe`: `'desk check'`.
2. **rev.** Note `store.getDoc().rev`. Run `store.update((d) => { d.testProbe = 'a'; }); store.update((d) => {
   d.testProbe = 'b'; });` and wait two seconds: `rev` is exactly one higher.
3. **Save failure.** Run `store.update((d) => { d.testTrap = () => {}; })`. The chip shows *↻ Retrying…*,
   then *✕ Save failed*, and stays red; the console names `DataCloneError`; `rev` is unchanged. Then
   `store.update((d) => { delete d.testTrap; })`: *✓ Saved*, `rev` one higher.
4. **The core's store.** Only on a year whose block is absent (`store.core.read()` is `null`):
   `store.core.update((b) => { b.testProbeBlock = 1; })`, then `Object.keys(store.getDoc())`: the earlier keys
   plus `portfolios`. Clean up: `store.update((d) => { delete d.portfolios; delete d.testProbe; })`.
5. **Two years.** Press the year in the header. The dialog lists this device's years and offers *Start
   <year>*. Press it: the header shows the new year. Press the year again and *Open* the other one: the
   header changes back, and `store.getDoc().year` agrees.

**👤 On the iPad** (Safari, Portfolios installed to the home screen, from https://portfolios.hwgteach.com
after the push that deploys this work order; record the iPadOS version in § Environment):

6. Open Portfolios from the home-screen icon. The header shows the school year. Press it, and check the
   dialog, its rows and its buttons are comfortable to tap (44 px).
7. Make a change that lands in IndexedDB. The iPad has no console, so the change is a new school year:
   in the year dialog, press *Start <year>* (2027-2028 until 1 July 2027). The header shows it and the chip
   says *✓ Saved*: that is the new year's document written. *Opening* a year that is already there is not
   this check, because which year is open is a preference, not the document. If the dialog offers nothing
   (both years already on the iPad), this check waits for the roster (WO-1.9), or is run with Safari's Web
   Inspector from a Mac using the console steps above.
8. Wait two seconds. Swipe up to the app switcher and swipe Portfolios away. Relaunch it from the
   home-screen icon.
9. The header shows the year started in step 7, and the year dialog lists it beside the year that was there
   before. Pass: the document survived the force-quit. Write the date, the iPadOS version and the result in
   a note below.

*2026-12-14, the owner, on the iPad (A16, iPadOS 27.2.1, Safari, installed to the home screen) at
https://portfolios.hwgteach.com after `08c1415`: all lines ticked.* **Steps 6–9:** started 2027-2028 from the
year dialog, and the chip said *✓ Saved*; after a force-quit from the app switcher and a relaunch from the
icon, the header still showed 2027-2028 and the dialog listed both years; the dialog's buttons were
comfortable to tap. The empty 2027-2028 year stays on the iPad (years cannot be deleted yet).

### WO-1.7 — Backup and restore

- [x] Download → clear site data → restore: the document comes back identical in content (`rev` and
      `updatedAt` move by design).
- [x] The confirmation names both sides with counts before anything is replaced; Cancel leaves the
      document untouched.
- [x] A malformed file, a non-Portfolios JSON file and a Planbook backup are each refused with their own
      message, and nothing half-applies.
- [x] A backup from a newer `schemaVersion` is refused, not half-loaded.
- [x] The nag appears past 7 days on a document with something to lose, stays down on an empty one, and
      clears on a download.
- [x] 👤 A real download lands in the laptop's Downloads and restores from there.

*2026-12-14, the implementer, on the laptop: Node 24 (`node tools/tests/backup.test.mjs`, 24 checks), and
headless Chrome 158 driven over the DevTools protocol at http://localhost:5178 (`node tools/serve.mjs`, the
CSP in force) with a fresh profile, a real file input (`DOM.setFileInputFiles`) and real downloads into a
scratch folder. Nothing was run on the live site or the iPad, and the 👤 line is open.* The files dropped
are the fictional fixtures in [`data/samples/`](data/samples/README.md). **Line 1:** the sample restored
through the file input; the nag's *Download backup* handed Chrome `Portfolios 2026-2027 backup
2026-12-14.json` (3,169 bytes) from a `blob:http://localhost:5178/<random>` address; site data was then
cleared (`Storage.clearDataForOrigin`, all types) and the page reloaded (an empty 2026-2027, *No classes
yet.*, the nag down and `portfolios_lastBackupAt` gone with it); the downloaded file, chosen in Settings and
replaced, came back identical in content to the file and to the IndexedDB record, with `rev` 8 → 9 and
`updatedAt` re-stamped. Node proves the same over a wiped in-memory backend (*"download → clear site data
→ restore"*), and that `rev` is max(this computer's, the file's) + 1. **Line 2:** the confirmation replaced
the Settings view (heading *Replace 2026-2027?*, focus on *Cancel*): *On this computer now | 2026-2027 | 0
classes · 0 students | 0 students with a Drive folder | 0 prints · 0 filings | Last changed Dec 14, 2026,
6:10 am* beside *In the backup file | 2026-2027 | 2 classes · 4 students | 3 students with a Drive folder | 1
print · 2 filings | Last changed Dec 10, 2026, 3:20 pm*, and *Replace 2026-2027* in red. *Cancel* said
*"✓ Restore cancelled. Nothing on this computer has been changed."*, and the IndexedDB record was
byte-identical to before the file was chosen. Escape during the confirmation closed the dialog with the
record unchanged, and the next open was the main view. *Download what is here first* downloaded `…
2026-12-14 before restore.json` and left the question open. In Node, the open document is never written
into: the restore makes a new object, and a write that fails leaves the open document, the caller's
object and the stored record as they were. **Line 3:** each file through the real file input, the
confirmation never drawn, the stored record and the open document unchanged: `malformed-backup.json` →
*"… could not be read: it is not a JSON file, or it is a damaged one (…)"*; `not-a-portfolios-backup.json`
→ *"… is JSON, but it is not a Portfolios backup: it has no document id (`docId`) …"*;
`planbook-shaped-backup.json` → *"… is a Planbook backup, not a Portfolios one …"*. Each ends *"Nothing on
this computer has been changed."* Dropped on the drop target (a `DataTransfer` built in the page), the
Planbook file got its own message; dropped on the page outside the target, nothing happened and the
browser's default was stopped. **Line 4:** `portfolios-newer-schema-backup.json` → *"… was written by a
newer version of Portfolios (schema 2, this build reads 1) … Nothing on this computer has been
changed."*, refused by year-document.js's `migrateDocument()`, the one place a newer document is refused;
no confirmation, nothing written. **Line 5:** with the restored sample open: never downloaded, the nag
said *"There is no backup of 2026-2027 from this browser yet."*; the nag's *Download backup* hid it and
wrote `portfolios_lastBackupAt` = `{"2026-2027": <now>}`; with the time set to 8 days ago it read *"Your
last 2026-2027 backup was 8 days ago."* (also on `visibilitychange`), and at 6 days it was down. An empty
2027-2028, never downloaded, kept it down. Node holds the edges: exactly 7 days is down, 7 days and 1 ms
is up. **Also seen:** under touch emulation (`(pointer: coarse)` true) the download button, the file
input and its button, the dialog's ✕ and *Close*, the nag's button and all three confirmation buttons
measured or computed 44 px. The console over the whole run held only Chrome's existing
`apple-mobile-web-app-capable` deprecation warning (WO-1.5's note): no error, no CSP refusal.

**At the desk** (laptop, Chrome, http://localhost:5178 after `node tools/serve.mjs`). Use a **Guest
window** (Chrome's profile menu → *Guest*): the sample replaces the 2026-2027 year, and a Guest window's
storage is thrown away when it closes, so nothing fictional is left in your own profile.

1. **Restore.** Open the gear (*Settings*). Under *Restore from a backup*, choose
   `data/samples/portfolios-2026-2027-sample-backup.json`. The dialog becomes *Replace 2026-2027?*: both
   sides listed with their counts and dates, and nothing changed yet. Press *Cancel*: *Restore
   cancelled. Nothing on this computer has been changed.*, and the class strip still says *No classes
   yet.* Choose the file again and press *Replace 2026-2027*: the strip shows *Sample Block A* and *Sample
   Block B*, and the gold nag appears under the header.
2. **Refusals.** In *Settings*, choose each of `malformed-backup.json`, `not-a-portfolios-backup.json`,
   `planbook-shaped-backup.json` and `portfolios-newer-schema-backup.json` in turn. Each shows its own red
   line ending *Nothing on this computer has been changed.*, no confirmation appears, and the class strip
   does not change.

**👤 On the laptop** (Chrome, the same Guest window, at http://localhost:5178 or, after the push that
deploys this work order, https://portfolios.hwgteach.com; write which):

3. With the sample restored (step 1), press *Download backup* on the gold nag. Chrome's download bubble
   shows `Portfolios 2026-2027 backup <today>.json`, and the nag goes away. Open the Downloads folder in
   File Explorer: the file is there. Open it in Notepad if you like: it is the year as text.
4. Clear the site's data: DevTools (F12) → *Application* → *Storage* → *Clear site data*. Reload. The strip
   says *No classes yet.*
5. Open *Settings* and **drag the file from the Explorer window onto the dashed box** (it turns blue under
   the file). The confirmation shows *0 classes · 0 students* on this computer and *2 classes · 4
   students*, *1 print · 2 filings* in the file. Press *Replace 2026-2027*: the two sample classes are
   back. Pass: the file the browser downloaded restored. Close the Guest window, and write the date, where
   it was served from and the result in a note below.

*2026-12-14, the owner, on the laptop (Chrome, a Guest window) at http://localhost:5178 (`node tools/serve.mjs`):
steps 3–5 done; the file Chrome downloaded to Downloads, dragged from File Explorer onto the dashed box
after the site's data was cleared, restored, and *Sample Block A* and *Sample Block B* came back. The
students are in the record (the confirmation counted 4) but no screen lists them until WO-1.9's Roster
screen. The 👤 line is ticked.*

### WO-1.8 — The id rules, in code

- [x] `node tools/test.mjs` runs the id tests and passes.
- [x] Every id example in qr-spec.md and data-model.md (`K7M3QX`, `s_0a9z8y7x6w`, `a_k3j9x0q2mz`) passes,
      and `2026|0042`, `Joy Adeyemi` and a 25-byte id each fail with the right reason.
- [x] `check-core.mjs` passes: `ids.js` in the core uses nothing outside the core.

*2026-12-14, the implementer, on the laptop, Node 24.18.0. Nothing here has a screen, so every line is a
Node check and there is no 👤 line.* **Line 1:** `node tools/test.mjs` printed `ok    tools/tests/ids.test.mjs`
among its lines and ended `all passed`, exit 0. `node tools/tests/ids.test.mjs` on its own prints 21 `ok`
lines: every reason (`empty` for `""`, `undefined` and `null`; `bad_character`; `too_long`), the 24-byte
edge (24 `A`s pass, 25 are `too_long` with `bytes: 25, max: 24`) and the 12-byte edge (`a_` + 10 passes,
`a_` + 11 is `too_long` with `max: 12`), non-ASCII letters (`Nguyễn` → `ễ`, `José` → `é`, an emoji named
whole), invisible characters named by code point (tab, no-break space, zero-width space), an id never
cleaned up (a leading or trailing space is refused, `k7m3qx` passes as itself), a forced clash
(`crypto.getRandomValues` stubbed to draw `222222`, which is taken, then `AAAAAA`: two draws, `AAAAAA`
returned), bytes 248–255 thrown away, and 10,000 real draws that are all 6 characters from the alphabet,
pass `checkStudentId` and are all unique. A source check holds `app/shell/ids.js` to
`crypto.getRandomValues` with no `Math.random`. **Line 2:** the test *"every id example in qr-spec.md and
data-model.md passes"* (`K7M3QX` and `s_0a9z8y7x6w` as student ids, `a_k3j9x0q2mz` as an assignment id, all
`{ ok: true }`); `2026|0042` → `{ ok: false, reason: 'bad_character', character: '|', codePoint: 'U+007C' }`;
`Joy Adeyemi` → `bad_character`, `' '`, `U+0020`; 25 bytes → `too_long`, `bytes: 25`, `max: 24`.
**Line 3:** `node tools/check-core.mjs` printed `check-core: ok, 1 file(s) under app/core/, nothing reaches
outside the core` (the one file is `app/core/logic/ids.js`, which has no import at all), exit 0.

**To re-run** (any computer with Node): `node tools/test.mjs`, then `node tools/tests/ids.test.mjs` to see
the 21 checks by name. Pass: both end without a `FAIL`, and the second shows the lines above.

### WO-1.9 — CSV import and the Roster screen

- [x] Node tests: quotes, commas in names, CRLF, a byte-order mark, an empty trailing line, a missing column.
- [x] Each header variant in the fixtures is matched, and the match is on screen before anything is saved.
- [x] A file without an id column shows the count of codes to be generated, and mints them only on confirm.
- [x] Each refusal above leaves the year document unchanged, and the message names the row and the id.
- [x] With nothing imported, the app says so on every screen and offers the import.
- [x] A folder link in the CSV is stored as its folder id; a malformed one is named, not stored.

*2026-12-14, the implementer, on the laptop: Node 24.18.0, and headless Chrome 158.0.8127.108 driven over
the DevTools protocol at http://localhost:5178 (`node tools/serve.mjs`, so the Content Security Policy was in
force) with a fresh profile and the real file input (`DOM.setFileInputFiles`). The files chosen are the
fictional fixtures in [`data/samples/`](data/samples/README.md). Nothing was run on the live site or the
iPad: the 👤 steps below are open.* **Line 1:** `node tools/tests/csv.test.mjs`, 14 checks: a quoted
`"Adeyemi, Joy"` is one cell; `"Rivera Jr., Jordan, Lee"` keeps both commas; `""` is one quote
(`Okafor, Sam "Sammy"`); a line break inside quotes stays in the cell; CRLF is one ending and leaves no `\r`;
a lone CR ends a row; a byte-order mark is dropped, so the first header is `Student Name` exactly; a file
ending in a line break adds no row; a short row stays short; and the Excel-style fixture (BOM, CRLF, empty
last line) reads whole. `node tools/tests/roster-csv.test.mjs` holds the import's side of a missing column:
a short row reads its missing cells as empty and still imports (`roster-given-surname.csv` row 3), and a
file with no name column is refused by name (`no_name_column`). **Line 2:** in Node, every header in the
five importable fixtures is matched (`Student Name`, `"Last, First"` and `Name` → full name; `First Name` and
`Given name` → first; `Last Name` and `Surname` → last; `Student ID`, `ID` and `Student number` → id;
`Section`, `Period`, `Class` and `Block` → class; `Portfolio`, `Folder ID` and `Drive folder` → folder;
`Email` → not imported). In Chrome, each file's check view listed every column, its menu and its first
value (`Student Name | Full name (Last, First) | Adeyemi, Joy`, `Section | Class | Block C`, `Portfolio |
Folder (link or id) | https://drive.google.com/drive/folders/…`, `Email | Not imported | …`) while the
open document and the IndexedDB record still held 0 students and `rev` 1. Changing *Section* to *Not
imported* showed the class name field, and *Import* with it empty marked it invalid (`✕ This file has no
class column, so name the class it is for.`), focused it and wrote nothing. **Line 3:** the dialog said
*No id column: 5 codes will be made*, why, and *Make 5 codes and import 5 students*; with
`crypto.getRandomValues` wrapped in a counter, choosing the file, changing two menus and the refused press
made 0 calls, and the import made 6 (5 codes and the class id). The 5 students were saved with
`idFrom: "random"` and 6-character codes from the alphabet, and the IndexedDB record matched memory. Node
proves the same (*"…COUNTS its codes when read and draws none; the import draws them"*) and that a drawn
code is checked against the year, the file and the codes before it, with no counter in the file.
**Line 4:** after the sample backup was restored through Settings: `roster-refused-bad-id.csv` → *"Row 2:
the id “2026|0042” has “|” (U+007C) in it…"*, *"Row 3: the id “Mason Brennan” has a space (U+0020)…"*,
*"Row 4: the id “ABCDEFGHIJKLMNOPQRSTUVWXY” is 25 characters long…"*; `roster-refused-id-clash.csv` →
*"Rows 3 and 4 both have the id “MB2026”…"* and *"Row 5: the id “K7M3QX” already belongs to Sample, Ivy in
2026-2027…"*; `roster-refused-no-name.csv` → *"Row 3 has no name (it has the id “NN2026”)…"*; and a class
named *Sample Block A* → *"“Sample Block A” is already a class in 2026-2027…"*. For each, the button was
disabled, a click on it and a forced `commitImport()` from the console both returned nothing, and the
IndexedDB record and the open document were identical before and after, `rev` 8 → 8. Node holds each
refusal against the real store on an in-memory backend: document, stored record, `rev` and write count
unchanged. **Line 5:** a fresh profile opened on *All classes* with *No classes yet.* in the strip; all four
panels showed their *No class list yet* state (Print, File a scan, Assignments, Roster), each with *Import a
class list…*, and Assignments and File a scan (the two reachable with no class) each showed it on screen;
the button opened the import. **Line 6:** `roster-block-c-no-ids.csv` stored `fakeFolderIdForSampleRosterJA01`
from a link with `?usp=sharing`, `…MB02` from a `/drive/u/0/folders/` link and `…JR05` from a bare id; row 4's
link to a file was named before import (*"Row 4: “https://drive.google.com/file/d/…/view” is not a Drive
folder link or folder id, so no folder is stored for Chen, Alex…"*), Chen was saved with no `folderId`, and
`drive.google.com` appears nowhere in the saved document. **Also seen:** with touch emulated (`(pointer:
coarse)` true) every class tab, segment, import button, the dialog's ✕, *Cancel*, *Choose another file*,
the import button, the file input, each column menu and the class name field measured 44 px tall, the
menus and the field at 16 px. `location.href` stayed `http://localhost:5178/` throughout. The console held
only Chrome's existing `apple-mobile-web-app-capable` deprecation warning: no error, no CSP refusal.

**At the desk** (laptop, Chrome, http://localhost:5178 after `node tools/serve.mjs`). Use a **Guest window**
(Chrome's profile menu → *Guest*), so the fictional classes are thrown away when it closes.

1. **Nothing imported.** The strip says *No classes yet.*; Assignments says *No class list yet…* and offers
   *Import a class list…*. Choose *File a scan*: it says the same, in its own words.
2. **The column check.** Press *Import a class list…* and choose `data/samples/roster-block-c-no-ids.csv`.
   The dialog lists the four columns with what each was read as (*Email* is *Not imported*), *No id column: 5
   codes will be made*, a gold note naming row 4's folder link, and five rows with *a new code*. Press
   *Cancel*. The strip still says *No classes yet.*
3. **Import.** Choose the file again and press *Make 5 codes and import 5 students*. The strip shows *Block
   C*, open on its Roster screen: 5 students, each with a 6-character id and *Random code*, Chen and Okafor
   with *No folder yet*. Then press *All classes* and, on its Assignments screen, *Import a class list…* →
   `roster-two-periods-with-ids.csv`: tabs *Period 1* and *Period 2*, ids *From the CSV*.
4. **A refusal.** From *All classes*, import `roster-refused-id-clash.csv`. The red box names rows 3 and 4 and `MB2026`, the
   import button is disabled, and *Cancel* leaves the tabs as they were.

**👤 On the laptop** (Chrome, a Guest window, at http://localhost:5178 or, after the push that deploys this
work order, https://portfolios.hwgteach.com; write which):

5. In Excel or Google Sheets, make a class list of three made-up students (a *Name* column written *Last,
   First* and a *Class* column), save or download it as CSV, and import it from *All classes*. The check view shows your
   column headings matched, and the students as you typed them. Import, and check the Roster screen.

**👤 On the iPad** (Safari, Portfolios installed to the home screen, from https://portfolios.hwgteach.com
after the push that deploys this work order). Do this in the **empty 2027-2028 year WO-1.6 left on the
iPad** (the year button → *Open* 2027-2028), so the fictional class never sits in the real 2026-2027: years
cannot be deleted yet, and nor can a class.

6. Save `data/samples/roster-name-only.csv` to the iPad's Files (AirDrop or iCloud Drive). In Portfolios,
   press *Import a class list…*, then the file input: the Files sheet opens. Choose the file. The check view
   shows *Name* read as *Full name (Last, First)* and asks for the class name; type *Practice* and press
   *Make 3 codes and import 3 students*. The keyboard does not zoom the page when the field is tapped.
7. Tap every control on the way: the import button, the file input, the column menu, the class name field,
   the dialog's buttons, and then the new *Practice* class tab and each switcher segment. Each is at least a
   fingertip (44 px), and none needs a second tap. *This is TESTING.md § WO-1.3 step 2's class tab check,
   deferred until there was a class to tap.*
8. Swipe Portfolios away in the app switcher and relaunch it from the icon. The *Practice* tab and its three
   students are still there. *This is the change that lands in IndexedDB that TESTING.md § WO-1.6 step 7
   waited for, when the year dialog had nothing to offer.* Switch back to 2026-2027 with the year button,
   and write the date and the result in a note below.

### WO-1.10 — An id typed by hand, locked at first print

- [x] An edited id that passes the rules is saved, with `idFrom: "manual"`.
- [x] An invalid or clashing id is refused by name and nothing is saved.
- [x] With a print record holding that student, the id cannot be edited, and the screen says it is
      already on paper.
- [x] Editing a Planbook id shows the warning before saving.

*2026-12-14, the implementer, on the laptop: Node 24.18.0, and headless Chrome 158 driven over the
DevTools protocol at http://localhost:5178 (`node tools/serve.mjs`, so the Content Security Policy was in
force), a fresh profile, the backups restored through Settings with the real file input. The years are
the fictional fixtures in [`data/samples/`](data/samples/README.md). Nothing was run on the live site or the
iPad: the 👤 steps below are open.* **Line 1:** `node tools/tests/roster-id-edit.test.mjs` (15 checks, the
real store on an in-memory backend): `H2N5ZC` → `Lena-2026.b_1` is saved with `idFrom: "manual"`, in the
same place on its roster, in one save (`rev` + 1, one write, the stored record equal to memory), and nothing
else in the year changes; a student on two rosters changes on both. In Chrome, after the 2026-2027 sample
was restored (`rev` 8), *Edit id* on Fixture, Lena, `Lena-01`, Enter: the row read `Lena-01 | Typed by
hand`, the status line *✓ Changed Fixture, Lena’s id from “H2N5ZC” to “Lena-01”…*, focus was back on her
*Edit id*, and IndexedDB held `{"id":"Lena-01","idFrom":"manual",…}` and roster `["Lena-01","D9F6GJ"]` at
`rev` 9. **Line 2:** in Node, `''`, `Lena Fixture`, ` H2N5ZC`, `2026|0042`, `Zoë1` and a 25-character id are
refused `id_not_encodable`, `K7M3QX` and `D9F6GJ` (other students) and an id on a roster with no student
are refused `roster_id_collision` naming who has it, and each leaves the document, `rev`, the stored record
and the write count unchanged. In Chrome the field showed, in its error line: *✕ The id “Lena Fixture” has a
space (U+0020) in it…*, *✕ The id “K7M3QX” already belongs to Sample, Ivy in 2026-2027…*, *✕ The new id is
empty…*, *✕ The id “ABCDEFGHIJKLMNOPQRSTUVWXY” is 25 characters long…*, each ending *Nothing has been
saved.*, and the IndexedDB record was identical before and after all four. Typing a good id cleared the
error. **Line 3:** in Node, a print job holding `D9F6GJ` was appended through `store.core.update()`; after
it, `describeIdEdit()` is locked with *Already on paper: Placeholder, Theo’s id “D9F6GJ” was printed in the
code on a cover sheet on Dec 14, 2026…*, and a save of a valid, free id is refused `on_paper` with nothing
written (a filing locks an id the same way). In Chrome, `K7M3QX` and `W3XK8N` (each in its fixture's print)
showed *📋 On paper* in the row, and *Edit id* opened *This id is on paper*: the field disabled with the id
in it, the hint *📋 Already on paper: … was printed in the code on a cover sheet on Dec 2, 2026, 7:52 am. A
changed id would make that sheet unreadable…*, *Save id* disabled, *Close*. **Line 4:** after
`portfolios-2025-2026-id-edit-backup.json` was restored, *Edit id* on Specimen, Rowan (`s_samplepb01`, *From
Planbook*) opened with the gold box *⚠ This id came from Planbook. If you change it, this student will no
longer be matched with their Planbook record…* already showing, and the button reading *Replace the Planbook
id*; saving `ROWAN1` stored `idFrom: "manual"`. Node checks the warning is returned before any save and that
describing writes nothing. **Also seen:** with touch emulated (`(pointer: coarse)` true) every *Edit id*,
the dialog's ✕, the field, *Cancel* and *Save id* measured 44 px, the field at 16 px. `location.href` stayed
`http://localhost:5178/` throughout. The console held only Chrome's existing `apple-mobile-web-app-capable`
deprecation warning: no error, no CSP refusal.

**At the desk** (laptop, Chrome, http://localhost:5178 after `node tools/serve.mjs`). Use a **Guest window**
(Chrome's profile menu → *Guest*), so the fictional years are thrown away when it closes.

1. **Restore the sample.** Settings → restore `data/samples/portfolios-2026-2027-sample-backup.json`. Open
   *Sample Block A* → *Roster*. Both rows show *📋 On paper*. Press Sample, Ivy's *Edit id*: the dialog is
   titled *This id is on paper*, the field is greyed with `K7M3QX` in it, the hint says it was printed on Dec
   2, 2026 and why it cannot change, and *Save id* is greyed. Press *Close*: focus is back on her *Edit id*.
2. **A refusal.** Open *Sample Block B* → *Roster*, press Fixture, Lena's *Edit id*. Type `K7M3QX` and press
   *Save id*: the field turns red with *✕ The id “K7M3QX” already belongs to Sample, Ivy…* and the dialog
   stays open. Type `Lena Fixture` and press Enter: refused for its space. The row behind still says
   `H2N5ZC`.
3. **A save.** Type `LENA01` and press *Save id*. The dialog closes, the row reads `LENA01 · Typed by hand`,
   and the line above the table says what changed. The address bar still reads
   `http://localhost:5178/`.
4. **A Planbook id.** Settings → restore `data/samples/portfolios-2025-2026-id-edit-backup.json` (a different
   year, so 2026-2027 stays). Open *Sample Block P* → *Roster* and press Specimen, Rowan's *Edit id*. The gold
   warning about Planbook is there before you type anything, and the button reads *Replace the Planbook id*.
   Press *Cancel*: nothing changed.

**👤 On the iPad** (Safari, Portfolios installed to the home screen, from https://portfolios.hwgteach.com
after the push that deploys this work order). Do this in the **empty 2027-2028 year** used for WO-1.9's iPad
steps, with its *Practice* class.

5. Open *Practice* → *Roster* and tap a student's *Edit id*. The keyboard opens on the id field without
   capitalising the first letter or zooming the page. Type `ipad-test-01`, tap *Save id*: the row reads
   `ipad-test-01 · Typed by hand`. Tap *Edit id*, *Cancel*, the ✕ and *Save id* on the way: each is a
   fingertip (44 px) and none needs a second tap.
6. Swipe Portfolios away and relaunch it from the icon: the new id is still there. Write the date and the
   result in a note below.

### WO-1.11 — Re-import reconciles on ids

- [x] Fixture pair (before and after): an added student, a removed student and a renamed student are each
      shown before saving, and handled as above after.
- [x] A removed student stays in `students` with their id and folder, off the class roster.
- [x] No existing student's id changes on any re-import.
- [x] A no-id-column re-import over a class with generated ids does not mint a second set.
- [x] A file with `Period 1` and `period 1` makes one class, and a re-import naming either finds it.

*2026-12-14, the implementer, on the laptop: Node 24.18.0, and headless Chrome 158 driven over the
DevTools protocol at http://localhost:5178 (the Content Security Policy in force), a fresh profile per run,
each CSV chosen through the dialog's real file input. The files are the fictional fixtures in
[`data/samples/`](data/samples/README.md). Nothing was run on the live site or the iPad. The boxes are left
for the verifier: the evidence for each is below.* **Line 1:** `node tools/tests/roster-reconcile.test.mjs`
(12 checks, the real store on an in-memory backend). `roster-reimport-before.csv` makes *Sample Block R*
(4 students); planning `roster-reimport-after.csv` against it (its class column says `sample block r`)
finds the year's class, writes nothing, and reports `RB2026E` new, `RB2026C` *Lindqvist → Lindqvist-Hale*,
`RB2026B` (Marchetti, Felix) removed, two unchanged. In Chrome the check view showed the card *Sample Block
R, already in 2026-2027 · Matched on each student’s id: 2 unchanged, 1 new, 1 name change, 1 taken off the
roster. No id changes.*, the lists *＋ New to the year (1): Castellano, Wren · RB2026E* and *✎ Name changes
(1): Lindqvist, Rosa → Lindqvist-Hale, Rosa · RB2026C*, the caution box *⚠ Not in this file, so taken off
the Sample Block R roster (1): Marchetti, Felix · RB2026B*, a *Change* badge on every preview row, and the
button *Update Sample Block R*. After it: *✓ Updated Sample Block R from “roster-reimport-after.csv”…*, and
the Roster screen listed Okonkwo, Lindqvist-Hale, Achebe and Castellano, in that order. **Line 2:** in
Node, after the import `RB2026B` is on no roster and its record is deep-equal to before (`idFrom: "csv"`,
`folderId: "fakeFolderIdForReimportFM02"`); the student count rose by exactly the one added; the stored
record equals memory; one save (`rev` + 1). **Line 3:** in Node, every student's `id` and `idFrom` in the
year before a re-import is unchanged after it, across the fixture pair, five random codes (Block C) with
one of them first typed by hand (`HAND01`, `manual`) and re-imported with the ids in another order, a name
corrected and a newcomer; the same file a second time is
*nothing to change* and draws no random number. **Line 4:** in Node, `roster-block-c-no-ids.csv` imported
twice: the second is refused `reimport_no_id_column`, planning offers 0 codes, the import calls
`crypto.getRandomValues` 0 times, and the document, `rev`, stored record and write count are unchanged; the
same with `roster-name-only.csv` and the class typed as ` BLOCK c `; a row with an empty id over a class
with students is refused `reimport_row_no_id` by row, even when its name is exactly a student's. In Chrome
the second Block C import showed *No id column, so Block C cannot be matched*, the refusal *“Block C” is
already a class in 2026-2027, with 5 students, and this file has no id column…*, and the button disabled.
**Line 5:** in Node and in Chrome, `roster-class-name-case.csv` makes one class, *Period 1*, of 3; a file
naming `period 1` in its class column and one with no class column and *PERIOD 1* typed each found it (no
second class; after a later file naming *period 1* and a new *Block N*, the class strip read *All classes /
Block C / Period 1 / Block N*). `node tools/tests/class-name.test.mjs`
also fails if any file in `app/` compares a class name outside `app/shell/class-name.js`. **Also seen:** a
file naming *period 1* and a new *Block N* made the code, updated Period 1 and made Block N in one save
(button *Make 1 code, update Period 1 and import 1 student into Block N*); the same file twice shows
*Nothing to change*, disabled. The console held only Chrome's existing `apple-mobile-web-app-capable`
deprecation warning. No new control was added, so the coarse block gained only a 13 px font line.

**At the desk** (laptop, Chrome, http://localhost:5178 after `node tools/serve.mjs`, in a **Guest window**
so the fictional classes are thrown away when it closes).

1. **The fixture pair.** *Import a class list…* → `data/samples/roster-reimport-before.csv` → *Import 4
   students*. Then press *All classes* and, on its Assignments screen, *Import a class list…* →
   `data/samples/roster-reimport-after.csv`. Before pressing anything,
   check: the class line says the file *updates Sample Block R*; the card lists Castellano, Wren as new,
   Lindqvist → Lindqvist-Hale as a name change, and Marchetti, Felix in the gold box as taken off and kept;
   each preview row has a badge. Press *Update Sample Block R*. The roster shows four students, Felix gone,
   Rosa renamed with the same id `RB2026C`, Wren added with her folder.
2. **Felix is kept.** Settings → *Download backup*, open the file in a text editor and find `RB2026B`: he
   is in `students` with `fakeFolderIdForReimportFM02`, and in no class's `roster`.
3. **The same file again.** On *All classes*, *Import a class list…* → `roster-reimport-after.csv` again: the card says the file
   matches exactly and the button reads *Nothing to change*, greyed. Press *Cancel*.
4. **No ids, no second set.** On *All classes*, *Import a class list…* → `data/samples/roster-block-c-no-ids.csv` → *Make 5
   codes and import 5 students*; note the five codes. Import the same file again from *All classes*: the id box says *No id
   column, so Block C cannot be matched*, the red box explains why, and the button is greyed. Cancel: the
   five codes on the Block C roster are the same five.
5. **One class, whatever the case.** From *All classes*, import `data/samples/roster-class-name-case.csv`: the class line says
   it makes *1 class: Period 1 (3 students)*. Import it again from *All classes*, choosing *Not imported* for its *Class* column
   and typing `PERIOD 1` as the class name: the class line says the file *updates Period 1*, and the card
   says it matches exactly (*Nothing to change*), so it found the class rather than making one. Cancel: the
   class strip still has one *Period 1*.

**👤 On the iPad** (Safari, Portfolios installed to the home screen, from https://portfolios.hwgteach.com
after the push that deploys this work order), in the **empty 2027-2028 year** used for WO-1.9's iPad steps.

6. Save `data/samples/roster-reimport-before.csv` and `roster-reimport-after.csv` to the iPad's Files.
   Import the first, then the second from *All classes*, as in step 1. The card and the gold box read without zooming, and the
   preview table scrolls sideways inside the dialog, not the page. Press the update button: the roster
   shows the four students. Swipe Portfolios away and relaunch from the icon: still four, Felix gone from
   the roster. Write the date and the result in a note below.

### WO-1.14 — Corrections from the WO-1.10 and WO-1.11 verdicts

- [x] No `id` appears twice in `app/index.html`, and a Node test fails if one does.
- [x] Opening Edit id sets the Edit-id dialog's own heading ("Edit id", or "This id is on paper" for a
      locked student), and its `aria-labelledby` names that heading. The import dialog's Ids card is
      untouched by it.
- [x] An import with a bad id in a row for a class that has students is refused with a message that does
      not suggest leaving the cell empty. The same bad id in a row for a new class still offers it.
- [x] `node tools/test.mjs` passes, and the conformance check shows no new violation.

*2026-12-14, the implementer, on the laptop: Node 24.18.0, and headless Chrome driven over the DevTools
protocol at http://localhost:5178 (the Content Security Policy in force), a fresh profile, each CSV chosen
through the dialog's real file input. Every class, name and id was fictional, and the backup restored was
`data/samples/portfolios-2025-2026-id-edit-backup.json`. Nothing was run on the live site or the iPad. The
boxes are left for the verifier: the evidence for each is below.* **Line 1:** the import dialog's Ids card
is now `rosterImportIdTitle` / `rosterImportIdSub`; the Edit-id heading keeps `rosterIdTitle`. The new
`tools/tests/html-ids.test.mjs` reads every `id` in `app/index.html` (comments left out) and fails on a
repeat. Run on the file as it was at `4d4d3ce` (`node tools/tests/html-ids.test.mjs <copy of the old
index.html>`) it printed `FAIL no id appears twice in app/index.html — ids used more than once:
"rosterIdTitle" on lines 385, 425` and exited 1; on the file now, `all passed`. In Chrome, a count of
every `[id]` in the live page found none twice. **Line 2:** the same test checks that every dialog's
`aria-labelledby` names an element inside that dialog, that roster.js's `ID_TITLE_ID` is the Edit-id
dialog's `<h2>`, and that the Ids card is read through `IMPORT_ID_TITLE_ID` and `IMPORT_ID_SUB_ID`, inside
the import dialog (three checks that failed on the old file). In Chrome: after importing a two-student
class, the Ids card read *Ids from the “ID” column*; *Edit id* on a row opened the dialog with its `<h2>`
reading *Edit id*, `aria-labelledby="rosterIdTitle"` resolving to that `<h2>` inside `#rosterIdModal`, and
the dialog's accessible name (Chrome's accessibility tree) *Edit id*; the Ids card still read *Ids from the
“ID” column*. After restoring the id-edit backup, *Edit id* on `W3XK8N` (on paper) gave the heading and
accessible name *This id is on paper*, the Ids card unchanged. **Line 3:** `node
tools/tests/roster-csv.test.mjs`, the check *a bad id offers "leave the cell empty" only where an empty
cell would get a new code*: `2026|0042` for *Sample Block A* (it has students) is refused
`id_not_encodable` with *Fix the id in the spreadsheet. “Sample Block A” is already in 2026-2027 and is
matched on each student’s id, so an empty id cell there would be refused*, nothing saved, and the same row
with an empty cell is indeed refused `reimport_row_no_id` with 0 codes; for a new class, and for a class in
the year with no students, the message still offers *leave the cell empty for a new code*, and the empty
cell there would make a code; one file with both kinds of row tells each its own. Run against the old
`roster-csv.js`, that check failed on the first message. In Chrome, a file with `RL 2026` for the class
just made and `OE|2026` for a new class showed both refusals in the red box with those two wordings, and
the import button disabled. **Line 4:** `node tools/test.mjs` printed `all passed` (19 test files, with the
new `html-ids.test.mjs`); `node c:/dev/edu-style-guide/tools/conformance.mjs c:/dev/portfolios --skip
design/` printed `PASS — 0 violations`, with the one existing warning (`mockups/interface.html:96
[SHAPE-01]`). The console held only Chrome's existing `apple-mobile-web-app-capable` deprecation warning.
No control was added, so the coarse block is unchanged.

**At the desk** (laptop, Chrome, http://localhost:5178 after `node tools/serve.mjs`, in a **Guest window**
so the fictional classes are thrown away when it closes).

1. **The two dialogs keep their own headings.** *Import a class list…* →
   `data/samples/roster-two-periods-with-ids.csv` → import it. Open a class's Roster screen and press *Edit
   id* on a row: the dialog's heading reads *Edit id*. Cancel, press *All classes*, then *Import a class
   list…* and choose the same file: the Ids card has its own title (about the id column), not *Edit id*. Cancel.
2. **A bad id, told the truth.** In a text editor make a CSV of two rows,
   `Name,ID,Class` / `Test Student,TS 01,<a class you just imported>` / `Other Student,OS|01,Block New`,
   and choose it from *All classes*' *Import a class list…*. The first row's refusal says to fix the id in the spreadsheet and that an empty cell
   would be refused; the second's offers leaving the cell empty for a new code. The import button is grey.

**👤 With a screen reader** (laptop, Windows Narrator and Edge, or VoiceOver and Safari on the iPad).

3. After step 1's import, move to a row's *Edit id* and press it: the reader announces the dialog as *Edit
   id* (not the import dialog's Ids title). Write the date and the result in a note below.

### WO-1.12 — Import from a Planbook year backup

- [x] The fictional sample imports, and its classes and students appear with their `s_…` ids.
- [x] **After import, the year document contains none of the sample's sensitive fields**: no `supports`,
      `guardians`, `medical`, `email`, `phone` or `notes` anywhere. Checked by a test that searches the
      saved JSON, not by reading the code.
- [x] A roster id with no student is refused with the id named, and nothing is saved.
- [x] Re-importing the same backup reconciles (WO-1.11) and changes nothing.

*2026-12-14, the implementer, on the laptop: Node 24.18.0, and headless Chrome 158 driven over the
DevTools protocol at http://localhost:5178 (`node tools/serve.mjs`, the Content Security Policy in force),
a fresh profile, each file chosen through the import dialog's real file input. Every file was a fictional
fixture from `data/samples/`. Nothing was run on the live site or the iPad.* The sample is
`data/samples/planbook-sample-backup.json`: rubricPrint's fictional sample, its teacher block made generic,
and five students given fictional `supports` (IEP/504, accommodations, `medical`), `guardians`,
`counselor`, `notes`, `email` and `phone`, so the search below has something to find.
**Line 1:** `node tools/tests/roster-planbook.test.mjs`, *ACCEPTANCE: the fictional sample imports*: the
three classes that are not archived are made with Planbook's class ids, names and rosters in order; the 54
students are in the year as exactly `{ id, idFrom: "planbook", first, last }` with ids matching
`^s_[a-z0-9]{10}$`; the archived class and the 6 students only on it are not brought in; nothing already
in the year changed. In Chrome: the dialog offered *Period 1 — English 10* (24), *Period 3 — English 10*
(18) and *Period 6 — English 9* (12), each *＋ New class* and toggled on, "1 archived class is in the
backup and not offered", 54 preview rows, and the button *Import 3 classes (54 students)*. After it, the
tabs read *All classes, Period 1 — English 10, Period 3 — English 10, Period 6 — English 9*, the Roster
screen showed 24 rows starting *Achebe, Chinua · s_zp93op6hib · From Planbook*, and the save chip *✓
Saved*. **Line 2:** the same file, *ACCEPTANCE: after import, the saved year holds none of the sample's
sensitive fields*: it first proves the fixture holds each key and the marker values, then searches the
record the store wrote and the backup file `backupText()` would download for `"supports":`,
`"guardians":`, `"medical":`, `"email":`, `"phone":`, `"notes":` (and `phone2`, `counselor`,
`caseManager`, `accommodations`, `nickname`, `gradYear`, `scores`, `attendance`, `teacher`…) and for the
values (`SAMPLE MEDICAL`, `SAMPLE GUARDIAN`, `example.invalid`, `555-01`, `IEP`…): none found. Every class
and student record holds only this app's keys. With the reader and the reconcile temporarily changed to
spread the Planbook record, that check failed (*the stored record holds "supports"*), and passed again
with the code restored. In Chrome, the IndexedDB record read back from the page: 54 students, all
`idFrom: "planbook"`, student keys only `id, idFrom, first, last`, and none of the six keys or the marker
values in its JSON. **Line 3:** *ACCEPTANCE: a roster id with no student*, over
`data/samples/planbook-dangling-roster-backup.json`: one refusal, `roster_id_missing`, *“Sample Period
D2” lists 1 student id with no student in this backup: “s_samplegone”…*; the import with both classes
chosen leaves the open document, the stored record and the write count unchanged (and does not make the
good class either); with D2 left out, D1 imports. In Chrome: D2's row read *✕ Cannot import*, the red box
named `s_samplegone`, the button was disabled, a click on it left the stored `rev` at 2; toggling D2 off
cleared the refusal and the button read *Import Sample Period D1 (2 students)*. **Line 4:** *ACCEPTANCE:
re-importing the same backup*: the second plan has every class `existing`, every entry `same` with no
rename, 0 changes; the import returns `unchanged` and the document, the stored record and the write count
are unchanged. In Chrome: every class *✓ Already here … nothing to change*, the reconcile cards *This
backup matches it exactly*, and the button *Nothing to change*, disabled. Also checked: a changed backup
reconciles on ids (a rename applied, a dropped student off the roster and kept in the year, a new
student `idFrom: "planbook"`, no existing `idFrom` changed); a bad id, a name the year already has, an
archived class and a backup with nothing to offer are each refused. A Portfolios backup chosen in the
import is sent to Settings, other JSON is refused, a CSV still opens the column check, and the restore's
Planbook refusal now points at *Import a class list on the Roster screen*. With touch emulated
(`(pointer: coarse)` true), the Import toggle, the import button and *Choose another file* measured 44px.
`node tools/test.mjs` printed `all passed` (18 test files, with the new `roster-planbook.test.mjs`); the conformance check printed `PASS — 0
violations`, with the one existing warning (`mockups/interface.html:96 [SHAPE-01]`). The console held only
Chrome's existing `apple-mobile-web-app-capable` deprecation warning.

**At the desk** (laptop, Chrome, http://localhost:5178 after `node tools/serve.mjs`, in a **Guest window**
so the fictional classes are thrown away when it closes).

1. **The sample imports.** *Import a class list…* → choose `data/samples/planbook-sample-backup.json`. The
   dialog lists three classes, each toggled *✓ Import*, and says one archived class is not offered. The
   *What is read* card says only names and ids are read. Every student is listed with an `s_…` id. Press
   *Import 3 classes (54 students)*: three class tabs appear, and the Roster screen shows each student's
   `s_…` id, *From Planbook*.
2. **Nothing sensitive was kept.** Settings → *Download backup*, open the file in a text editor and search
   for `supports`, `guardians`, `medical`, `email`, `phone`, `notes` and `SAMPLE MEDICAL`: none is there.
3. **Choosing it again changes nothing.** On *All classes*, *Import a class list…* → the same file. Every class reads *✓
   Already here … nothing to change* and the button reads *Nothing to change*, greyed out. Cancel.
4. **A dangling id is refused.** On *All classes*, *Import a class list…* → `data/samples/planbook-dangling-roster-backup.json`.
   *Sample Period D2* reads *✕ Cannot import*, the red box names `s_samplegone`, and the button is grey.
   Press *✓ Import* on D2 to leave it out: the red box goes and the button reads *Import Sample Period D1
   (2 students)*. Cancel, and check no *Sample Period D1* tab appeared.

*2026-12-14, the owner, at the desk: steps 1–4 pass.*

**👤 On the iPad** (installed to the home screen, at https://portfolios.hwgteach.com, once this is pushed).

5. On *All classes*, *Import a class list…* → in the Files sheet, choose a copy of `planbook-sample-backup.json` (AirDrop it
   or save it to Files first). The Files sheet lets a `.json` be chosen; the classes are listed; each
   *Import* toggle is easy to hit with a finger, and its row turns blue-washed with a bar when on. Import,
   and the Roster screen shows the `s_…` ids. Write the date and the result in a note below.

### WO-1.13 — A + for a new class, filled by import or by hand

- [x] The + makes an empty class with the typed name; a name already in the year, in any letter case, is
      refused by name and nothing is saved.
- [x] A CSV imported into an empty class lands every row in that class, a class column in the file
      notwithstanding, with the column check shown before anything is saved.
- [x] A student added by hand with no id gets one random code on save; with an id, it is checked by
      WO-1.8's rules and against the year, and a bad or clashing id is refused by name with nothing saved.
- [x] Import and add mix in one class before its first print: a student added by hand to an imported class
      is kept, and a later import into that class names the hand-added student in WO-1.11's proposal
      before saving.
- [x] With a print record for a student of the class, *Add a student…* is not offered and the screen says
      why.
- [x] An empty class can be deleted after a confirmation; a class with a student cannot.
- [x] Node tests for the + name check, the add-student checks and the import into a fixed class;
      `node tools/test.mjs` passes.

*2026-12-14, the implementer, on the laptop: Node 24.18.0, and headless Chrome 158.0.8127.108 driven over
the DevTools protocol at http://localhost:5178 (`tools/serve.mjs`, the Content Security Policy in force), a
fresh profile with the service worker bypassed, each file chosen through the dialog's real file input.
Every file was a fictional fixture from `data/samples/`. Nothing was run on the live site or the iPad.*
*2026-12-15, the owner: the iPad step reported all set.*
**Line 1:** `node tools/tests/roster-hand.test.mjs`: the + makes `{ id: c_…, name, archived: false,
roster: [] }` with the name's ends trimmed, in one save, and no student; `Sample Block A`, `sample block a`,
`SAMPLE BLOCK B` and ` sample block b ` are each refused `class_name_taken`, naming the class, with the
document, its rev, the stored record and the write count unchanged; an archived class's name is refused and
called archived; `Sample  Block A` (two spaces) is allowed, because class-name.js folds only case and the
ends. With `classesNamed()` swapped for an exact-case comparison, three of these checks failed, and passed
with the code restored. In Chrome, a fresh year's strip read *All classes · No classes yet. · Add a class*;
the dialog opened with the name field focused; *Block C* made the tab *Block C*, opened on its Roster
screen, which said *No students in Block C yet. Import a class list into it, or add its students one at a
time.*; ` block C ` was refused in the field (red, `aria-invalid`, *✕ 2026-2027 already has a class called
“Block C”…*) with the year's rev unchanged, and the error cleared once the name was *Block D*; Escape made
nothing. **Line 2:** the test imports `roster-demo-three-periods.csv` (a *Period* column naming three
classes) into an empty class: the plan, made with nothing written, names *Period* as not imported, puts all
26 rows in the class by its id and counts 26 codes; the codes are drawn on the import and only then (26
draws); no *Period 3/4/5* class is made. A file naming *Block C* goes into a class named *Block C Second
Semester*; in a year holding *Period 1* and *period 1* side by side the import goes into the one it was
opened from (with the class found by name instead, that check failed). In Chrome: the dialog read *Import a
class list into Block C*, the *Period* column's menu read *Not imported* and offered no *Class*, the class
line read *Every row goes into Block C. Block C has no students yet, so this is its first class list.*, the
Ids card *No id column: 26 codes will be made*, 26 preview rows each *＋ New* in *Block C*, and the button
*Make 26 codes and import 26 students*; the year was unchanged until it was pressed, and then Block C held
26. **Line 3:** the test: no id (or only spaces) draws exactly one code, `idFrom: "random"`, at the end of
the roster, in one save; a typed id is kept exactly (`k7m3qx` is not `K7M3QX`), `idFrom: "manual"`, no draw;
` K7M3QX`, `2026|0042` and a 25-character id are refused `id_not_encodable` naming the id and why, and
`K7M3QX` `roster_id_collision` naming *Sample, Ivy*, each with nothing saved and no draw; two students both
called *Ivy Sample* are two students. In Chrome: Save with nothing typed marked both names and focused
*First name*; ` K7M3QX` and a Drive *file* link were refused in their fields; a classmate's id was refused
*…already belongs to Abara, Chidi in 2026-2027*; with the id cleared, Enter added *Lee, Ana* with a new
code, shown *Random code* on the last row. **Line 4** *(re-ticked in correction 2, on the evidence below;
the first pass's tick was untrue, because the Roster screen's button opened the import unfixed and the
evidence used files that happened to name the class)*: the Roster screen's *Import a class list…*
(`#rosterImportBtn`) now carries `data-roster-import-class`, and shell.js opens every import with
`importClassFor(button, current())` (`app/shell/import-route.js`). `node tools/tests/roster-hand.test.mjs`
takes that route, not a class id handed in: it reads the buttons from `app/index.html`, resolves what is on
screen with nav.js, asks `importClassFor()` and `planTarget()`, and holds shell.js and roster.js to those
calls. *Block C* made by the +, filled from its empty state with `roster-two-periods-with-ids.csv` (a
*Period* column naming *Period 1* and *Period 2*), *Byhand, Hana* (`HAND01`) added, then the same file from
`#rosterImportBtn`: the plan is Block C alone, by id, with no Period class, and names `HAND01` as taken off,
with nothing saved; confirmed, no class is made and she is off the roster and still in `students`. With
`roster-demo-three-periods.csv` (no ids) the second import stays in Block C and is WO-1.11's
`reimport_no_id_column` refusal, nothing saved. With `#rosterImportBtn` put back to `data-roster-import`, or
`importClassFor()` made to return `''`, those checks failed; with shell.js's call put back to
`openImport(store, importer)`, the route check failed; each passed with the code restored. In headless
Chrome (correction 2, a fresh profile, `#rosterImportBtn` clicked): the dialog read *Import a class list
into Block C*; with the ids file the class line read *Every row goes into Block C. Block C already has
students…*, the gold box held *Byhand, Hana · HAND01*, the button *Update Block C*; with the no-id file the
*Period* menu read *Not imported* and the red box gave WO-1.11's no-id refusal, button disabled; Cancel left
the tabs *All classes | Block C | +* and the year unchanged. **Line 5:** the test writes a print copy holding the class's student through the store:
`canAdd` is false and an add is refused `class_printed`, writing nothing; a print job naming the class
counts too. In Chrome, after the same write, the Roster screen showed only *Import a class list…*, no *Add a
student…* anywhere on the page, and the note *📋 Cover sheets have been printed for English 9 Honors, so
students can no longer be added to it one at a time here…*; Block C, never printed, still offered it.
**Line 6:** the test deletes an empty class in one save and refuses *Sample Block B* (2 students) and an
empty class a print names, each with nothing saved. In Chrome, an empty class's Roster screen offered
*Delete class…* (no other class did); the confirmation named it, focused *Cancel*, and its red button read
*Delete Spare*; Cancel kept it, the button deleted it, the strip went back to *All classes* with focus on
the +. **Line 7:** `node tools/test.mjs` printed `all passed` (19 test files, with the new
`roster-hand.test.mjs`); the conformance check printed `PASS — 0 violations`, with the one existing warning
(`mockups/interface.html:96 [SHAPE-01]`). Also: with touch emulated (`(pointer: coarse)` true) the +, the
Roster screen's buttons, the empty states' buttons and every control in the three new dialogs measured
44px tall (the + 44×44). At 375px the class strip scrolls inside itself and the page is 375px wide on All
classes and on an empty class; on a Roster screen with students it is wider (642–799px), from the roster
table, as WO-1.12's verifier found before this work order. The console held only Chrome's existing
`apple-mobile-web-app-capable` deprecation warning.

*Correction 2, 2026-12-14, the implementer, after the verifier's FAIL on line 4.* The Roster screen's
import is fixed to its class (above). The extra *Import the file’s classes instead* button is gone. All
classes' Assignments screen carries an unfixed *Import a class list…* (`#allImportBtn`), the one way in for a
file of several classes once classes exist. *(Owner's call at maintenance, 2026-12-14: it is hidden while
the year has no students, where the empty state's own unfixed import already stands; the shell cache went to
`portfolios-shell-v12` at the same time. The run below predates both.)* In headless
Chrome (fresh profile, service worker bypassed, the real file input): a fresh year's Assignments showed it
beside the *No class list yet* state's button; with Block C filled it was the only import there; it read
`roster-demo-three-periods.csv` as *Period → Class*, *This file makes 3 classes: Period 3 (8 students),
Period 4 (9 students), Period 5 (9 students).*, and made them; it took `planbook-sample-backup.json` as
WO-1.12 does (three classes offered, *Import 3 classes (54 students)*, imported). It is not drawn on a
class's tab or on All classes' File a scan. With touch emulated it measured 140×44. A Planbook backup chosen
from a class's Roster button still brings its own classes; the lead now ends *A Planbook backup brings in
its own classes, each made or updated by its own name, so this import is not fixed to Block C: it changes
Block C only if you import a Planbook class of that name.* `location.href` stayed
`http://localhost:5178/`; the console held only the same deprecation warning.

**At the desk** (laptop, Chrome, http://localhost:5178 after `node tools/serve.mjs`, in a **Guest window**
so the fictional classes are thrown away when it closes).

1. **The +.** In an empty year the class strip ends *Add a class*. Press it, type `Block C`, press Enter:
   a *Block C* tab opens on its Roster screen, which says it has no students and offers *Import a class
   list…* and *Add a student…*. Print, File a scan and Assignments say the same in their own words. Press
   the + again and type `block c`: refused, naming *Block C*, and no second tab.
2. **Import into it.** On Block C's empty Roster screen press *Import a class list…* and choose
   `data/samples/roster-demo-three-periods.csv`. The dialog says it is importing into Block C, the *Period*
   column reads *Not imported*, and every row is in *Block C*. Press *Make 26 codes and import 26
   students*: Block C has 26 students and no *Period* tab appeared.
3. **Add by hand.** *Add a student…*: type `Ana`, `Lee`, leave the id empty, press *Add student*. She is
   the last row with a new code. Add another, typing a classmate's id from the table: refused, naming the
   classmate.
4. **Mixed, then imported again, with a file that names other classes.** Make *Block D* with the +, press
   *Import a class list…* in its empty state and choose `data/samples/roster-two-periods-with-ids.csv`
   (its *Period* column says *Period 1* and *Period 2*): all four rows go into Block D, and no *Period* tab
   appears. Add a student by hand with the id `HAND01`. Then press *Import a class list…* at the top of
   Block D's Roster screen and choose the same file: the dialog says it is importing into Block D, the
   *Period* column reads *Not imported*, the gold box names the hand-added student as taken off and kept,
   and the button reads *Update Block D*. Cancel: the tabs are as they were.
5. **A file of several classes, from All classes.** Press *All classes*. Assignments has *Import a class
   list…* at the top right. Press it and choose `data/samples/roster-demo-three-periods.csv`: the *Period*
   column reads *Class*, and the class line says the file makes *Period 3*, *Period 4* and *Period 5*.
   Cancel.
6. **Delete.** Make a class called `Spare` and press *Delete class…*: the confirmation names it. Delete
   it: the tab goes. Block C, with students, has no *Delete class…*.

**👤 On the iPad** (installed to the home screen, at https://portfolios.hwgteach.com, once this is pushed).

7. In an empty year, the strip's *Add a class* and later + are easy to hit; the new-class and add-student
   dialogs open with the keyboard up, and the page does not zoom when a field is focused. Make a class,
   add two students by hand, and relaunch from the icon: both are still there. Write the date and the
   result in a note below.

### WO-1.15 — Corrections from the Phase 1 review: the roster

- [x] The review's example (an empty Period 2 made with +, a file whose row gives Joy's id with Bob's name)
      is refused with `joins_other_name`, and Joy's record, rosters and folder are unchanged. The same with
      Period 2 holding students.
- [x] A CSV row with an existing student's id **and** name still joins that student to the class.
- [x] A file whose id header is `No.` gets no id column proposed. A file whose header is `Student ID`
      still does.
- [x] A file with an unclosed quote is refused, naming the row it opened on, and nothing is imported.
- [x] A name holding a line break is refused, naming the row.
- [x] 🙋 Picking a large Planbook backup, cancelling during the read, then opening a class's import: the
      second dialog shows its own choose view, and nothing is announced about the first file.
- [x] Re-importing the original CSV after a hand id edit shows the warning that names both ids.
- [x] A Planbook backup with a repeated class id is refused with `class_id_twice`.
- [x] `node tools/test.mjs` passes, and the conformance check shows no new violation.

*2026-12-14, the implementer, on the laptop: Node 24.18.0, bare Node only. No browser was opened, nothing
was run on the live site or the iPad. Every file is fictional: the `data/samples/` fixtures, or short CSV
text written in the tests (Joy Adeyemi and Bob Smith are the work order's fictional pair). Each new check
below was also run against the code before this work order (app/shell/ put back to `HEAD`) and failed
there, except the two that hold behaviour that must not change (a same-name join, and a Planbook join under
another name), which passed there too, as they should.*
**Line 1:** `node tools/tests/roster-csv.test.mjs`: the sample year plus *Period 1* holding Joy Adeyemi (id
`1`, folder `F_JOY`) and an empty *Period 2* made with `createClass()` (the +'s own call); the file
`No.,Last Name,First Name` / `1,Smith,Bob` imported into Period 2 by its id, with the `No.` column chosen
as the id by hand (it is no longer proposed), is refused `joins_other_name` on row 2 with id `1`; the
message opens *Row 2: the id “1” already belongs to Adeyemi, Joy, in “Period 1”, but this row names Smith,
Bob.* and ends with *give this row its own id, or leave the cell empty for a new code.*; the document, its
rev, the stored record and the write count are unchanged, and Joy is still one record, `{ id: '1', idFrom:
'csv', first: 'Joy', last: 'Adeyemi', folderId: 'F_JOY' }`, on Period 1 only. With Period 2 holding a
student, the same row is refused the same way, from the class's own import and from All classes with the
class named in a column; there the message does not offer an empty cell (an empty cell is refused in a
class with students, WO-1.14's rule). The same file into a *new* class is still `roster_id_collision`.
**Line 2:** the same test file: `ID,Last Name,First Name` / `1,Adeyemi,Joy` into Period 2 is `joins`, the
import saves, and Joy is on Period 1 and Period 2 with her record unchanged. Also kept: a rename of a
student already on the class's own roster (`same` plus `rename`) is still a rename, and saved. **Line 3:**
`matchHeaders()` on the review's file proposes `skip, last, first`; `No.`, `No`, `Number`, ` number ` and
`NO.` are each `skip`; `ID`, `Student ID`, `Student Number`, `Student number`, `Student No.`, `Code`,
`student code` and `StudentID` are each `id`. Before narrowing the rule, every id header in the fixtures was
checked: `Student ID` (roster-two-periods-with-ids, roster-refused-*, roster-reimport-*,
roster-demo-honors-with-ids), `ID` (roster-last-first-header, roster-class-name-case) and `Student number`
(roster-given-surname) still match; the one test that used a bare `Number` now uses `Student Number`.
**Line 4:** `node tools/tests/csv.test.mjs`: `parseCsv()` on `ID,Name` / `A1,"Smith, Bob` / `A2,"Jones,
Ann"` sets `unclosedQuote: { row: 2 }`, counting rows as every message does (blank rows and a quoted cell
holding a line break included); closed quotes set nothing. `readCsvFile()` refuses it: *Row 2 of that file
opens a quote mark (") that is never closed…* ending *Nothing has been imported.*, with `row: 2`; a quote
opened on row 4 names row 4. `node tools/tests/roster-import-read.test.mjs` takes it through the dialog's
own route (`handleImportFile()` on a stand-in page): the choose view's error reads *✕ Row 2 of that file
opens a quote mark…*, no check view is drawn, and the year's rev is unchanged. **Line 5:** roster-csv
test: a quoted full name `Smith, Bob⏎Jones` is refused `name_line_break` on row 3, naming its id, nothing
saved; a last name holding a lone CR, from first and last columns, is refused on row 2. **Line 6 (🙋, not
ticked):** see step 2 below. What Node shows, on a stand-in page: with a Planbook backup's read held open,
the dialog closed and then opened again for *Sample Block A*, the late read returns without drawing: the
choose view stays, its title stays *Import a class list into Sample Block A*, the Planbook view stays hidden,
and the live region is empty 60 ms later; the same with the dialog closed and not reopened; a second file
chosen in the same dialog while the first is read wins; a read with nothing in its way still fills the
dialog. **Line 7:** `node tools/tests/roster-reconcile.test.mjs`: `roster-reimport-before.csv` imported,
Nadia's `RB2026A` edited by hand to `HAND7Q` (`editStudentId()`, `idFrom: "manual"`), the same file again:
the plan is ready (a warning, not a refusal) and the class carries one `idEdits` pair, `HAND7Q` and
`RB2026A`, row 2, whose message opens *Okonkwo, Nadia’s id was changed by hand to “HAND7Q”. This file has
Okonkwo, Nadia under “RB2026A” (row 2)*; nothing is saved by planning. No warning when the removed id was
not typed by hand, when the new row's name differs, or when the file carries `HAND7Q`. Through the dialog
(roster-import-read test, stand-in page): the class's card holds *⚠ 1 id typed by hand, and the file has
the same name under another id* with that message, above the *New to the year (1)* and *taken off the Sample
Block R roster (1)* lists. Not seen in a real browser: step 3 below. **Line 8:**
`node tools/tests/roster-planbook.test.mjs`: the sample backup with its second class given the first's id:
`readPlanbookText()` refuses it, `kind: 'class_id_twice'`, naming *2 classes share the class id “…” (“…”,
“…”)* with both class names; `planPlanbookImport()` on such a book refuses `class_id_twice` and
`importPlanbook()` saves nothing; an archived class sharing an offered class's id is refused too. Planbook
joins are unchanged: a Planbook id already in the year under another name joins and is renamed. **Line 9:**
`node tools/test.mjs` printed `all passed` (20 test files, with the new `roster-import-read.test.mjs`) and
exited 0; `node c:/dev/edu-style-guide/tools/conformance.mjs c:/dev/portfolios --skip design/` printed
`PASS — 0 violations`, with the one existing warning (`mockups/interface.html:96 [SHAPE-01]`).

**At the desk** (laptop, Chrome, http://localhost:5178 after `node tools/serve.mjs`, in a **Guest window**
so the fictional classes are thrown away when it closes).

1. **Joy and Bob.** Import `data/samples/roster-two-periods-with-ids.csv` from All classes. Make *Block J*
   with the +, open *Import a class list…* from its empty state and choose a CSV you write in Notepad:
   `ID,Last Name,First Name` / `MB2026,Smith,Bob` (MB2026 is Mason Brennan's id in Period 1). The red box
   names row 2, *Brennan, Mason* in *Period 1*, and *Smith, Bob*, the import button is disabled, and Mason
   is unchanged on Period 1's Roster screen. Change the row to `MB2026,Brennan,Mason`: it imports, and
   Mason is on both rosters. A file headed `No.,Last Name,First Name` shows the `No.` column as *Not
   imported*.
2. **🙋 A cancelled read.** On the laptop the read cannot be caught by hand: only `file.text()` can be
   interrupted, a local disk reads even a 30 MB file in hundredths of a second, and CPU throttling does not
   slow it (tried 2026-12-14). So delay the read itself. In DevTools' Console, paste (type `allow pasting`
   first if Chrome asks), and do not reload afterwards:
   `const realText = File.prototype.text; File.prototype.text = function () { return new Promise(r => setTimeout(() => r(realText.call(this)), 5000)); };`
   From All classes press *Import a class list…*, choose `data/samples/planbook-sample-backup.json`, and
   within 5 seconds press Cancel (or Escape). Open Block J's *Import a class list…* at once: it shows its
   own choose view, titled *Import a class list into Block J*, and stays there for 10 seconds; no Planbook
   class list appears, and the `#srLive` element (Elements, Ctrl+F) stays empty. Control: choose the same
   file and do not cancel; after 5 seconds the Planbook class list appears. Reload to remove the delay.
   *2026-12-14: skipped by the owner for now; the line stays owed.*
3. **A hand-edited id met by its old file.** On Period 1's Roster screen, edit Mason's id `MB2026` to
   `HAND7Q`. Import `roster-two-periods-with-ids.csv` again from All classes: Period 1's card opens with a
   gold box naming *HAND7Q* and *MB2026*, above the lists that show MB2026 as new and HAND7Q as taken off.
   Cancel.
4. **An unclosed quote.** Choose a CSV whose row 2 is `A1,"Smith, Bob` (no closing quote): the dialog
   stays on its choose view with *✕ Row 2 of that file opens a quote mark (") that is never closed…*.

**👤 On the iPad** (installed to the home screen, at https://portfolios.hwgteach.com, once this is pushed).

5. Step 2 again on the iPad, with the large backup chosen from Files: tap Cancel while it is read, then open
   a class's import. Its own choose view shows, and VoiceOver says nothing about the first file. Write the
   date and the result in a note below.

### WO-1.16 — Corrections from the Phase 1 review: the store

- [x] 🙋 With the app open, a second tab opens read-only: the banner shows, and every writing control is
      disabled.
- [x] 🙋 **Edit here instead** in the second tab: the first tab saves, goes read-only and shows the
      banner. The second tab loads that save and can edit. An import made in the first tab just before is
      still there.
- [x] 🙋 Closing the editing tab lets the read-only tab become the editor by itself, holding the latest
      save.
- [x] 🙋 A read-only tab shows a change saved in the editing tab without a reload.
- [x] 🙋 On the iPad: the installed app and a Safari tab on the same device behave as above, including a
      takeover from a tab left in the background.
- [x] A test steals the lock while the old editor has a write pending. The old editor's write is refused
      by the `rev` check, and the stored copy is the new editor's.
- [x] `update()`, `createYear` and `restore` in a read-only window throw a named error and write nothing.
- [x] `navigator.storage.persist()` is called once at boot, and Settings shows the result.
- [x] An `update()` during `openYear`, `createYear` or `restore` throws a named error; a test holds
      `backend.get()` open to prove it.
- [x] 🙋 Closing the tab with the chip red asks first; with nothing unsaved it doesn't.
- [x] A backup with two students sharing an id, or an id holding a space, is refused, and the open year is
      unchanged. A backup with an extra field inside a student restores without that field.
- [x] The four in-flight save paths each have a test.
- [x] `node tools/test.mjs` passes, and the conformance check shows no new violation.

*2026-12-14, the implementer, on the laptop: Node 24.18.0, and headless Chrome (the installed desktop
Chrome, a throwaway profile in a temp folder) driven over the DevTools protocol against
`node tools/serve.mjs`. Nothing was run on the live site or the iPad. Every file is fictional: the
`data/samples/` fixtures (three new ones, below) and `testMarker`-style values written in the tests. The
new store and backup checks were also run against the code before this work order (`app/` from `HEAD`,
with the new helper exports shimmed in): every check of a defect failed there; the four in-flight checks
passed there too, as they should, since they cover behaviour that already worked and had no test.*
**Line 6:** `node tools/tests/store.test.mjs`, *ACCEPTANCE: the lock is stolen while the old editor has a
write pending*: two stores over one in-memory backend, with fakes for Web Locks and BroadcastChannel. A's
put is held open (rev 2, expecting 1); B takes the lock with `steal`, reloads rev 1, saves rev 2; A's put is
let go and is refused by the check inside the write (`ConflictError`, *saved by another window*); the stored
copy is B's, A's chip is `conflict` and A is read-only. Also: a steal before A's save has started writes
nothing at all; and the review's own example with no Web Locks (A imports a class, B saves its older copy)
is refused, the import stays, B's rev is put back. **Line 7:** same file, *a second window opens
read-only*: `update()` and `core.update()` throw `ReadOnlyError`, `createYear()` and `restore()` reject
with it, the write count and the stored record are unchanged after the 5 s ceiling, and no year was added.
In headless Chrome, the second tab's `store.update()` threw `ReadOnlyError`. **Line 8:**
`node tools/tests/backup.test.mjs`: `askToKeep()` calls `persist()` once and maps true / false / a throw /
no StorageManager to *kept* / *best-effort* / *unknown*; shell.js holds exactly one `askToKeep(` call, in
the chain after `store.boot()`; Settings' `#storageKept`, right after the backup line, shows *Asking…*
until the answer and then its words. In headless Chrome, Settings read *This browser keeps Portfolios’
storage only as best it can…* (headless Chrome answers false). **Line 9:** store test, with
`backend.get()` held open: `update()` during `openYear()` throws `YearSwitchingError` naming *opening the
2026-2027 school year*, during `createYear()` *starting the 2027-2028 school year*, during `restore()`
*restoring a backup*; each switch then finishes with nothing unsaved. Before this work order the same
`update()` did not throw (and the change was then dropped). **Line 11:** backup test:
`portfolios-refused-duplicate-id-backup.json` is refused `shape`, *2 students with the id “K7M3QX”*;
`portfolios-refused-bad-id-backup.json` is refused `shape`, *“H2N 5ZC” has a space (U+0020) in it*; a
25-character id is refused; through `restoreFromText()` on a stand-in page, no confirmation is offered,
`confirmRestore()` does nothing, and the open document, the stored record and the write count are
unchanged. `portfolios-extra-student-field-backup.json` parses with `dropped: 3`, the confirmation's file
side says *3 fields inside student records that Portfolios does not keep will be removed*, and after Replace
the stored students hold none of `nickname`, `testNote`, `seat`, with every named field kept. The code
before this work order accepted all three files whole. **Line 12:** store test, *in flight 1–4*, each with
a put held open: an edit during a write is saved by the next write (rev 3); a debounce and a ceiling firing
during a write start no second write, and the edit is saved after; `flush()` during a write waits, then
writes what came after, with no timer left; an edit during the retry wait is in the retried write, one rev.
**Line 13:** `node tools/test.mjs` printed `all passed` (21 test files, with the new
`edit-strip.test.mjs`) and exited 0; the conformance check printed `PASS — 0 violations`, with the one
existing warning (`mockups/interface.html:96 [SHAPE-01]`).
**What headless Chrome showed for the 🙋 lines (not a tick: one desktop browser, no person, no iPad).** Tab
A opened as editor; tab B showed the strip, *Portfolios is open in another window, so this one is
read-only.*, with the +, all five *Import a class list…* buttons and the restore file input disabled. A
class added in A appeared in B's class tabs within 2 s, without a reload. B's *Edit here instead*: A showed
the strip with its controls disabled, B's strip went and its controls were enabled. A asked back, then A's
tab was closed: B became the editor by itself. With A paused in the debugger (a frozen tab), B's question
went unanswered, and after 4 s B's strip read *The other window has not answered.* with *Edit here anyway*;
pressing it made B the editor, and A, resumed, was read-only (its `update()` threw `ReadOnlyError`). A
synthetic `beforeunload` was cancelled with an edit unsaved and not with none, and a real navigation away
with an edit unsaved opened Chrome's *Leave site?* dialog (only after a user gesture: Chrome asks only on
a page the person has interacted with). No console error or exception in any tab.

**At the desk** (laptop, Chrome, http://localhost:5178 after `node tools/serve.mjs`, in a **Guest window**
so the fictional classes are thrown away when it closes; every tab in that one Guest window).

1. **🙋 A second tab is read-only.** Open the app in tab 1 and import `data/samples/roster-two-periods-with-ids.csv`.
   Open http://localhost:5178/ in tab 2. Tab 2 shows the violet strip under the header: *Portfolios is open
   in another window, so this one is read-only.* and *Edit here instead*. In tab 2 these are all disabled
   (dimmed, the pointer a no-entry sign): the + on the class tabs, every *Import a class list…*, *Add a
   student…*, each row's *Edit id*, *Delete class…* on an empty class, *Start …* in the school year dialog,
   and in Settings the restore file input. Dropping a backup on the drop target does nothing. *Download
   backup* and opening another year still work. Tab 1 shows no strip, and all of them work.
2. **🙋 Edit here instead.** In tab 1, import `roster-demo-three-periods.csv` from All classes, and at once
   switch to tab 2 and press *Edit here instead*. Tab 2's strip says *Asking the other window…*, then goes;
   tab 1 now shows the strip and its controls are disabled. Tab 2 has the three demo classes, and can add a
   student. Back in tab 1, nothing can be changed.
3. **🙋 Closing the editor.** With tab 2 editing, add a student in tab 2, wait for *✓ Saved*, then close
   tab 2. Tab 1's strip goes by itself within a second or two, it shows that student, and it can edit.
4. **🙋 A redraw without a reload.** Open a third tab (read-only). In the editing tab, make a class with the
   +. The third tab shows the new class tab within a second or two, without a reload.
5. **🙋 Closing with the chip red.** In the editing tab, open DevTools' Console and force a save failure as
   § WO-1.6 does: `const { store } = await import('/shell/shell.js'); store.update((d) => { d.t = () => {}; });`
   Wait for *✕ Save failed*. Close the tab with the ✕ on the tab: Chrome asks *Leave site?*; choose
   *Cancel*. Run `store.update((d) => { delete d.t; })` and wait for *✓ Saved*. Close the tab: it closes
   without asking. (Chrome asks only after a click or a key in the page; click anywhere in the page first.)
6. **A restore's id checks.** In Settings, restore `data/samples/portfolios-refused-duplicate-id-backup.json`:
   refused, naming *K7M3QX*, ending *Nothing on this computer has been changed.* The same with
   `portfolios-refused-bad-id-backup.json`, naming *H2N 5ZC* and the space. Restore
   `portfolios-extra-student-field-backup.json`: the file side of the confirmation says *3 fields inside
   student records that Portfolios does not keep will be removed.*; Replace. Settings' second line under
   the backup button says whether this browser keeps the storage.

**👤 On the iPad** (at https://portfolios.hwgteach.com once this is pushed; the app installed to the home
screen, and Safari).

7. **🙋 The installed app and a Safari tab.** Open the installed app. Then open the site in a Safari tab:
   the tab shows the strip and its writing controls are disabled. Steps 2–4 between the two. Write which
   one edits after each step in a note below.
8. **🙋 A takeover from the background.** With the installed app editing, add a student, and switch to
   Safari at once (the app is now in the background, frozen by iPadOS). In the Safari tab press *Edit here
   instead*. If the app does not answer within about 4 seconds, the strip says *The other window has not
   answered.*; press *Edit here anyway*. Safari now edits. Switch back to the app: it shows the strip and is
   read-only, and if its last change had not saved, its chip says *✕ Save failed: another window*.
9. **🙋 The back-forward cache.** In the Safari tab that edits, go to another site, then press Back. Does
   the tab come back still editing, and does the installed app (opened meanwhile) say read-only or edit?
   Then close the Safari tab, open the app, and check it becomes the editor within a few seconds. Write
   what happened in a note below: whether a page in the back-forward cache keeps the lock is the open
   question here (WO-1.16, Traps).
10. **🙋 Closing with the chip red.** Not reproducible by hand on the iPad without the console: skip, unless
    the laptop's step 5 failed.

*2026-12-14, the owner, on the laptop (Chrome, a Guest window) at http://localhost:5178 (`node tools/serve.mjs`):
steps 1–5 done with no flags. Lines 1–4 and the close-prompt line ticked. The iPad line (steps 7–9) stays open
until this is pushed and run on the iPad.*

*2026-12-14, the owner, on the iPad at https://portfolios.hwgteach.com (after 03afa48): steps 7–9 done with no
flags. The iPad line ticked.*

### WO-1.17 — Corrections from the Phase 1 review: the checks and tools

- [x] Each escape in item 1, put in a scratch `core/logic/` file, fails `tools/check-core.mjs`, and
      `check-core.test.mjs` holds each case.
      *Evidence (implementer, 2026-12-14): a scratch `app/core/logic/escapes.js` outside the repo holding
      ``import(`./${p}`)``, `globalThis['fetch']`, `navigator.sendBeacon`, `new WebSocket`, `sessionStorage`,
      `new Worker(new URL('../../shell/w.js', import.meta.url))` and `import.meta.resolve('../../shell/w.js')`,
      one per line: `node tools/check-core.mjs <scratch>/app/core` printed 8 refusals, every line 1–7
      named, `check-core: FAIL`, exit 1. The old check (from `git show HEAD:tools/check-core.mjs`) on the
      same file printed `check-core: ok`. `tools/tests/check-core.test.mjs` holds each case; run against
      the old check, 24 of its new cases failed, and all pass against the new one.*
- [x] Each form in item 2 is matched by the sink list, with a fixture for each.
      *Evidence: `tools/tests/addresses.test.mjs`, "the sink grep sees what it is for", has one fixture per
      form (innerHTML, outerHTML, insertAdjacentHTML, formAction, srcset, a `ping` by setAttribute,
      `Object.assign(a, { href })`, importScripts, `self.open`, `history?.pushState`, `location .hash`).
      With the old `SINK` all eleven were missed; with the new one all match.*
- [x] `curl http://localhost:5178/%E0` returns 400, and the server still answers the next request.
      *Not run as written: a server was already listening on 5178 (EADDRINUSE), not started by the
      implementer and probably running the old code, which `/%E0` would have stopped. Run instead on a
      copy of the new `tools/serve.mjs` differing only in port (5179) and absolute paths:
      `curl -i http://localhost:5179/%E0` → `HTTP/1.1 400 Bad Request` with the three security headers; the
      next `curl http://localhost:5179/` → 200, and `/spike/` → 200, *Folder access test*. The old
      `serve.mjs` on 5180 exited with `URIError: URI malformed` on the same request. Step 1 below runs it
      on 5178.*
- [x] `_headers` and DESIGN.md state the Google-host limit.
      *Evidence: `app/_headers`, under `connect-src`, "THE FENCE'S LIMIT (WO-1.17)"; `docs/DESIGN.md`
      § Architecture, the bullet "The Content Security Policy fences the network by host…". The live
      header line is unchanged; `headers.test.mjs` passes.*
- [x] `app/_redirects` sends `/spike/*` to `/`, and a test reads the file and fails if that rule goes.
      *Evidence: `/spike/*  /  301` in `app/_redirects`; `tools/tests/redirects.test.mjs`. With the rule
      removed from a working copy it failed "/spike/* is sent to / with a 301 — expected exactly one
      /spike/* rule"; the file restored byte for byte (`cmp`), it passes.*
- [x] 🙋 After deploying, `https://portfolios.hwgteach.com/spike/` and `/spike/csp/` land on the app.
      `http://localhost:5178/spike/` still serves the folder-access test.
- [x] Changing one byte of a vendored file fails `node tools/test.mjs`.
      *Evidence: with one bit of byte 100 of `app/vendor/jsqr-1.4.0/jsQR.js` flipped, `node tools/test.mjs`
      exited 1, `vendor.test.mjs` naming `jsqr-1.4.0/jsQR.js: sha256 390c3eae…, docs/libraries.md says
      bc40c8a1…` (and `sw.test.mjs` asking for a CACHE bump, as it should for a changed shell file). The
      file restored, its sha256 is `bc40c8a1…` again. A CRLF copy of `pdfjs-6.5.438/LICENSE` failed
      `vendor.test.mjs` the same way, restored likewise. `git status` shows nothing changed under
      `app/vendor/`.*
- [x] `node tools/test.mjs` passes on `main` as it stands with these changes; nothing in `app/` is newly
      refused.
      *Evidence: `node tools/test.mjs` → `all passed`, exit 0, with `redirects.test.mjs` and
      `vendor.test.mjs` among its lines; the seam check `ok` on `app/core/`. No code in `app/` changed. The
      wider sink grep did newly match four lines in `app/spike/` (`box.innerHTML = ''` three times, and a
      constant status `<span>`); each was read and listed in `SINKS` with why it carries no address.*

**🙋 On the laptop** (Chrome, at http://localhost:5178, after restarting `node tools/serve.mjs` so it runs
this code).

1. **A bad address.** Stop and restart `node tools/serve.mjs`; its start-up line says the spike pages are
   localhost only. In a terminal: `curl -i http://localhost:5178/%E0` prints `HTTP/1.1 400 Bad Request`.
   Then `curl -s -o /dev/null -w "%{http_code}\n" http://localhost:5178/` prints `200`, and the server's
   terminal shows no error.
2. **The spike pages, locally.** Open http://localhost:5178/spike/: the *Folder access test* page loads.
   http://localhost:5178/spike/csp/ loads the policy test.

**🙋 On the live site** (the laptop, Chrome, after this is deployed).

3. Open https://portfolios.hwgteach.com/spike/: the address bar ends on https://portfolios.hwgteach.com/
   and the app shows. The same for https://portfolios.hwgteach.com/spike/csp/. In a terminal,
   `curl -sI https://portfolios.hwgteach.com/spike/` shows `301` and `location: /` (or the full origin).

### WO-1.18 — Corrections from the style-book review

*Evidence below is the implementer's (2026-12-15). The browser lines were read in headless Chrome 158,
driven over the DevTools protocol against `node tools/serve.mjs` on a fresh profile (so the app was not
installed), with `getComputedStyle` on each element and a screenshot of the Settings and Planbook dialogs.
That is a browser, not a person looking: the boxes are left for the verifier and the owner.*

- [x] On localhost, with the app not installed, the install banner shows the gold wash, the 1px tint
      bottom rule, its padding and deep-gold text, matching `.backup-nag` beside it.
      *Evidence: `#installBanner` shown, computed `background rgb(255,248,230)` (#fff8e6), `color
      rgb(138,109,26)` (#8a6d1a), `border-bottom 1px solid rgb(240,223,168)` (#f0dfa8), `padding 10px 20px`,
      `font-size 12.5px`; an unhidden copy of `#backupNag` computed the same five values. On `main` the whole
      `.install-banner` rule was dropped (see the next line).*
- [x] The CSS test fails with the `/*` at `shell.css:158` removed again, naming the file and line, and
      passes with it restored.
      *Evidence: `tools/tests/css.test.mjs`. With the `/*` removed in place (it is line 159 now: WO-1.18
      added a line to the `.hdr-year-btn` comment above it), `node tools/tests/css.test.mjs` printed
      `app/shell/shell.css:159  not a selector, so the browser drops this whole rule: "The install warning
      (WO-1.4; app/shell/install-banner.js)…"`, exit 1; restored, `all passed`. Run on `git show
      main:app/shell/shell.css` saved to a scratch file, it names line 158 the same way.*
- [x] The settings button draws Planbook's toothed cog, the same path as Planbook's live settings
      button (`index.html:473` at planbook 127e962).
      *Corrected 2026-12-15 on the owner's iPad check: the style book's 8-spoke path, first asked for
      here, drew a sun, not a cog. Evidence: the `[data-settings-open]` svg's path in `app/index.html` is
      identical to Planbook's, starting `M19.4 15a1.65 1.65 0 0 0 .33 1.82`; cache bumped to v16.*
- [x] `.backup-notice`, `.import-notes`, `.import-refusals` and `.id-warning` appear nowhere in `app/`;
      every in-dialog warning and refusal is a `.pf-callout` with its tone's wash, 3px left bar and deep
      text. Checked in the browser for Settings, a CSV import with a folder note and a refusal, a
      re-import that takes a student off the roster, the Edit-id Planbook warning, and a Planbook backup
      of another year.
      *Evidence: `grep -rn "backup-notice\|import-notes\|import-refusals\|id-warning" app` prints nothing.
      In the browser, every callout had borders `0px` top, right and bottom, radius `0px 10px 10px 0px`,
      a glyph span with `aria-hidden="true"`, and every `p`/`li` inside it in the deep tone:
      Settings "What is in the file" (caution: `#fff8e6`, `3px solid #c9a83f`, text `#8a6d1a`); a scratch
      fictional CSV with a file link in the folder column and the id `2026|0042` (`#rosterRefusals`
      danger: `#fdeaea`, `3px solid #e74c3c`, text `#c0392b`, ✕; `#rosterFolderNotes` caution, ⚠);
      `roster-reimport-before.csv` imported then `roster-reimport-after.csv` (the "taken off the Sample
      Block R roster (1)" callout, caution); `portfolios-2025-2026-id-edit-backup.json` restored, Edit id
      on `s_samplepb01` (`#rosterIdWarning`, caution); `planbook-sample-backup.json` (2026-2027) with
      2025-2026 open (`#rosterPbYearWarning`, caution, under the lead, and the lead no longer holds ⚠).*
- [x] The Edit-id Planbook warning's text computes to `#8a6d1a`, not `#6b7a8d`.
      *Evidence: `getComputedStyle(document.querySelector('#rosterIdWarning p')).color` →
      `rgb(138, 109, 26)`.*
- [x] Each item in 5 is fixed, and no `box-shadow` in `app/` is outside tokens.json's four (plus
      `selectedRowInset`).
      *Evidence: computed in the browser: `.screen-nav-btn.active` `box-shadow: none`, background white;
      `.hdr-year-btn` `color rgb(255,255,255)`; `.modal-close` `14px`, weight `400`. With touch emulated
      (`matchMedia('(pointer: coarse)')` true) a `.row` computed `padding 12px 20px`, `min-height 56px`
      and `.panel-title p` `13px`; at 600px wide, `.row` `padding 9px 14px`. "It comes back in 3 days"
      (`app/shell/install-banner.js:77`) and "It takes 1 click" (`app/index.html`, the backup nag).
      `grep -rn "box-shadow" app` (vendor aside): the header's, the panel's, the modal's,
      `inset 3px 0 0 #5b6fcc` and print's `none` in `shell.css`; the panel's in the two spike CSS files.*
- [x] No body text in `app/` holds 📋 or an inline ⚠; no badge holds `＋`, `✎` or 📋; every remaining
      glyph in a badge, banner or callout is inside an `aria-hidden="true"` element.
      *Evidence: `grep -rn "📋\|＋\|✎" app` (vendor and spike aside) prints nothing. Every ⚠ left in the
      shell is in a badge, banner or callout, inside an `aria-hidden="true"` span (`index.html` lines with
      `aria-hidden="true">⚠`; `roster.js` `badge()`/`startCallout()`); the badges read in the browser,
      e.g. `<span class="badge badge-warn"><span aria-hidden="true">⚠</span><span>Not a folder</span></span>`,
      `<span class="badge badge-neutral"><span>On paper</span></span>`. Not true literally of all of
      `app/`: the localhost-only spike pages (`app/spike/folder-access.js:61`,
      `app/spike/tab-export/tab-export.js:53, 168, 341`) log lines that start with ⚠. The work order did
      not name them and they are not served on the live site; left for the verifier's call.*
- [x] `docs/style-book-proposals.md` holds the four sections, each naming the rule it would add or change.
      *Evidence: its §§ 1-4: the callout (adds a callout rule, changes SHAPE-02), `.screen-nav` (adds a
      component, touches ARCH-06, BTN-01, SHAPE-01), `aria-current` (changes STATE-04, A11Y-02), the two
      gears (changes the specimen at `style-guide.html:2137`, adds a one-path-per-meaning icon rule).*
- [x] `git diff --stat main -- design/` is empty.
      *Evidence: it printed nothing; the conformance check printed `design/style-guide.html`,
      `RULES.md` and `tokens.json` "matches canonical".*
- [x] 🙋 On the iPad, after deploying: the install banner (in Safari, not installed) is gold and padded,
      and the Settings dialog's "What is in the file" callout shows its bar.
      *2026-12-15, the owner, on the iPad in Safari: banner and callout passed; the gear flagged as a sun,
      replaced with Planbook's cog (5215361) and passed.*
- [x] `node tools/test.mjs` passes, and the conformance check shows no new violation.
      *Evidence: `node tools/test.mjs` → every line `ok`, `css.test.mjs` among them, `all passed`. The
      conformance check → `0 violations · 1 warning` (`mockups/interface.html:96 [SHAPE-01]`, as before),
      `PASS`. The callout's 3px bar carries a `conformance-ignore SHAPE-02` comment.*

**🙋 On the iPad** (Safari, after this is deployed, with Portfolios *not* added to the home screen; if it
is, open https://portfolios.hwgteach.com/ in a Safari tab, not from the icon).

1. **The install banner.** Open https://portfolios.hwgteach.com/ in Safari. If the page was open before,
   pull to reload twice so the new service worker (`portfolios-shell-v15`) takes over. If "Not now" was
   pressed in the last 3 days the banner stays hidden until they are up; do this step then (do not clear
   the site's data to bring it back: that erases the year). Under the header, "Portfolios is not
   installed on this device." sits on a pale gold wash, with a thin gold line under the strip, its text
   deep gold (not black), and space around the text: it matches the "There is no backup…" strip under
   it, if that one shows.
2. **The callout's bar.** Tap the gear (a toothed cog, as in Planbook). In the Settings dialog, "What is in the file."
   is in a pale gold box with a gold bar down its left edge, square on that side and rounded on the right,
   with no line round the other three sides, a ⚠ at the top left, and its two paragraphs in deep gold.

## Phase 2 — Google sign-in & portfolio folders

*Goal: every student has a confirmed portfolio folder before a sheet is printed for them.*

### WO-2.1 — Google sign-in

- [x] On localhost, Sign in in Settings opens Google's window; after consenting, Settings says signed in.
      *Met 2026-12-16, the owner, on the laptop (Chrome, http://localhost:5178): Google's window opened,
      consent was given, and Settings said signed in. The cause of the earlier failure was the client's
      origin entry, saved as `https://localhost:5178`; corrected to `http://localhost:5178`, with
      `https://portfolios.hwgteach.com` beside it (bare origins, no path or `/*`).*
      *Not met on 2026-12-15, and not for a code reason: headless Chrome 158 at http://localhost:5178 (a
      fresh profile, a real mouse press on Sign in over the DevTools protocol) fetched
      `accounts.google.com/gsi/client` and Google's window OPENED, on the first tap, but at
      `accounts.google.com/signin/oauth/error`, whose `authError` decodes to `origin_mismatch` …
      `origin http://localhost:5178`. Planbook's client (`953887983230-ub72…`) does not list
      `http://localhost:5178` today. Before this line can be run: add `http://localhost:5178` and
      `https://portfolios.hwgteach.com` to that client's Authorized JavaScript origins
      (docs/spike-folder-access.md, setup step 1), or, if the spike was run on a different client,
      say which. The "Settings says signed in" half is driven in Node only: `auth.test.mjs` hands the
      module a synthetic Google answer and the status reads "✓ Signed in to Google, with one
      permission: … until you close this page or until <time>", with the button hidden.* 👤
- [x] The consent screen asks for exactly one permission, the `drive.file` line ("See, edit, create, and
      delete only the specific Google Drive files you use with this app").
      *Met 2026-12-16, the owner, on the laptop: the consent screen listed the `drive.file` permission and
      nothing else.*
      *Needs a person and a Google account. What the code guarantees: `auth.test.mjs` finds the scope
      string once in app/, no other `googleapis.com/auth/` string anywhere in app/, no openid, email or
      profile in auth.js, and one `initTokenClient` call, with `scope: SCOPE`. The request Google's
      library built in headless Chrome carried `scope=https%3A%2F%2Fwww.googleapis.com%2Fauth%2Fdrive.file`
      and nothing else.* 👤
- [x] A reload shows signed out, and nothing in `localStorage`, `sessionStorage`, IndexedDB or Cache
      Storage holds a token (checked in the browser's storage panels after signing in).
      *Met 2026-12-16, the owner, on the laptop: after a real sign-in, DevTools → Application showed no
      `ya29.` token in Local Storage, Session Storage, IndexedDB or Cache Storage; after a reload,
      Settings said signed out.*
      *Needs a real sign-in. What the code guarantees: the session is a module variable in auth.js, which
      names no storage API at all (`auth.test.mjs`: no localStorage, sessionStorage, indexedDB, caches,
      cookie, setPref or store in its code), and imports only live-region.js. Headless, after the tests
      above: localStorage held only `portfolios_openYear`, sessionStorage nothing, Cache Storage only
      `portfolios-shell-v22` with no URL from another origin in it.* 👤
- [x] With the network off, the app boots and works as before; Sign in says Google could not be reached.
      *Unticked 2026-12-16: the verifier failed it on 2026-12-15. The boot half holds, but once
      `gsi/client` is in the HTTP cache (Google sends `Cache-Control: private, max-age=1800`), an offline
      Sign in loads the cached script and opens Google's window into no network; the status reads "✕ The
      Google sign-in window closed before it finished." instead of "could not be reached". Owed: a
      `navigator.onLine === false` check in `signIn()` (brief 2). The evidence below covers only a
      browser that had never loaded the script.*
      *Evidence: headless Chrome 158, fresh profile, http://localhost:5178: loaded online, the service
      worker controlling; then DevTools network emulation set offline and the page reloaded. It booted
      (the header's "School year: 2026-2027" and the gear drawn); Settings → Sign in tried
      `accounts.google.com/gsi/client` once and the status read "✕ Google could not be reached, so
      Portfolios is not signed in. Check the network: …" (`backup-status error`), the button enabled
      again. In Node, `auth.test.mjs` drives the same path (the script's onerror) and a second tap that
      tries again.*
      *Fix landed 2026-12-16 (brief 2), the implementer, not ticked: the verifier and the owner close it.
      `signIn()` now checks `navigator.onLine === false` after the host, busy and client-id checks, and
      says "Google could not be reached" without loading Google's script or opening its window; the
      script's onerror path stays for a network that is up but blocks Google. Headless Chrome 158 at
      http://localhost:5178 (the running `tools/serve.mjs`, the service worker controlling with
      `portfolios-shell-v23`), fresh profiles, DevTools network emulation offline, real mouse presses:
      (a) tap Sign in online first (Google's window opened, `gisReady` true), close it, go offline,
      reload: the app booted ("School year: 2026-2027", 0 exceptions), `navigator.onLine` false, Sign in
      made no request, appended no script and opened no window, and the status read "✕ Google could not
      be reached, so Portfolios is not signed in…", announced in `#srLive`, the button enabled; (b) the
      same with no reload in between (`gisReady` true, the script already on the page): the same result,
      no window; (c) a fresh profile, offline from the first Sign in: the same; (d) online, Sign in still
      opens Google's window; (e) network up but `accounts.google.com` blocked (`navigator.onLine` true):
      one `gsi/client` request, failed, and the same "could not be reached". In Node, `auth.test.mjs`
      adds "offline, script not yet loaded" (no script appended) and "offline, script already loaded"
      (no `initTokenClient`/`requestAccessToken` call, no script, announced, button enabled).*
- [x] No request to `accounts.google.com` happens before Sign in is tapped (the browser's network panel,
      from a fresh load).
      *Evidence: headless Chrome 158, fresh profile, the DevTools Network domain on from before the
      navigation: a fresh load (32 requests), a reload, and opening Settings made no request to
      accounts.google.com and put no Google script in the document; the first such request was the tap
      of Sign in. The static half is `auth.test.mjs`: no Google address in index.html or on sw.js's
      SHELL, the script address written outside the spikes only in auth.js, and `signIn(` called from
      shell.js's Sign in click alone.*
- [x] The scope string occurs exactly once in `app/`, and `node tools/test.mjs` passes, including
      `auth.test.mjs`.
      *Evidence: `grep -rn "googleapis.com/auth" app/` prints one line, `app/shell/auth.js:55`. The two
      spike pages take it from there by `import('../shell/auth.js')` (both still reach their sign-in
      step in headless Chrome). `node tools/test.mjs`: every line `ok`, `auth.test.mjs` among them,
      `all passed`, exit 0.*
- [x] 🙋 On the live site, on the laptop: Sign in works, and the consent screen shows no "Google hasn't
      verified this app" warning. If it does, the warning is recorded in `TESTING.md` for Phase 8 and
      the line still closes. 👤
      *Met 2026-12-16, the owner, on the laptop at https://portfolios.hwgteach.com after the push of
      `08d3e8c`: signed in, and the consent screen showed no "Google hasn't verified this app" warning.*

*2026-12-15, the implementer, on the laptop: Node 24.16.0, and headless Chrome 158.0.8127.109 driven over
the DevTools protocol at http://localhost:5178 (`node tools/serve.mjs`, the CSP in force), fresh profiles.
No Google account was used. A script-dispatched `.click()` (no user activation) had its window blocked, and
the app said "Portfolios had to fetch Google's sign-in first, so the browser blocked its window. It is
ready now: tap Sign in again"; a real mouse press opened the window on the first tap.*

**At the desk** (laptop, Chrome, http://localhost:5178 after `node tools/serve.mjs`; DevTools open on
Network, "Preserve log" on, filtered to `google`). First make sure both origins are on the OAuth client
(above).

1. Load the app fresh (a Guest window). Network shows nothing from accounts.google.com.
2. Open Settings (the gear). The Google section says what sign-in is for, "Not signed in. Everything
   else in Portfolios works without it.", and has **Sign in with Google**. Still nothing from Google.
3. Tap **Sign in with Google**. `gsi/client` loads, Google's window opens. The consent screen lists one
   permission: "See, edit, create, and delete only the specific Google Drive files you use with this
   app". No name, email or profile line. Consent.
4. Settings says "✓ Signed in to Google, with one permission: only the Drive files and folders you use
   with Portfolios, and nothing else in your Drive. It lasts until you close this page or until <a time
   about an hour from now>…". The button is gone.
5. DevTools → Application: Local storage holds only `portfolios_*` preferences, Session storage nothing,
   IndexedDB only the year store, Cache Storage only `portfolios-shell-v23`; none holds a `ya29.` token.
6. Reload. Open Settings: "Not signed in." and the button is back.
7. DevTools → Network → Offline. Reload: the app boots as before. Settings → Sign in: "✕ Google could not
   be reached…", and no Google window opens, even though step 3 left Google's script in the browser's
   cache. Back online; tap again and it opens.

**🙋 On the live site** (laptop, after the push that deploys this): the same steps 2 to 4 at
https://portfolios.hwgteach.com. Record whether the consent screen showed "Google hasn't verified this
app", with the date, here for Phase 8.

### WO-2.2 — Sign-out and an expired token

- [x] Sign out in Settings shows signed out, and a reload or a later Sign in asks Google again.
      *Ticked 2026-12-16 by the owner, in Chrome at http://localhost:5178 with a real Google account: after Sign out, Sign in went back to Google, which opened on its "Google hasn't verified this app" screen, the start of a fresh grant (verification is roadmap Phase 8). Keyboard focus landed on Sign out after Sign in and on Sign in after Sign out. Implementer's evidence: headless
      Chrome at http://localhost:5178 (fresh profile, the service worker on `portfolios-shell-v25`), a
      synthetic session handed to the page's own `shell/auth.js` with `acceptTokenResponse()` from the
      console, then a real mouse press on **Sign out of Google**: the status read "✓ Signed out of Google.
      Your classes, students and folders on this device are as they were.", Sign in back, Sign out hidden,
      `#srLive` "Signed out of Google. Nothing on this device changed.", and `authState()` `signedIn:
      false`, `fields: []`. In Node, `auth.test.mjs` § 4b: Sign out revokes the token once through
      `google.accounts.oauth2.revoke`, clears the session, and the next `ensureToken()` reaches
      `requestAccessToken()` again ("after Sign out, the next action needing Google asks Google again").
      A reload signing out is WO-2.1's memory-only session, unchanged. The revoke on the wire: with
      Google's real `gsi/client` loaded on the page (the served CSP including `oauth2.googleapis.com`),
      `signOut()` on a synthetic session sent one `POST https://oauth2.googleapis.com/revoke` with body
      `token=not-a-real-token` and no query string; Google answered 400 (a token it never issued), and the
      console showed no policy refusal.* 👤
- [x] Signing out leaves the year's classes, students and folders as they were (the Roster screen, before
      and after).
      *Ticked 2026-12-16 on the verifier's ✅ (WO-2.2-verdict.md: a fictional class with a student and a folder, IndexedDB and the Roster text byte-identical before and after). Implementer's evidence: `shell/auth.js` still imports only
      `live-region.js` (`auth.test.mjs`), so there is no path from Sign out to the store. In headless
      Chrome, every IndexedDB object store (`portfolios/years`) read before and after the Sign out press
      was byte-identical; that profile held a fresh, empty year, not a filled roster.* 👤
- [x] With the token's expiry pushed into the past (a test hook or the console), Settings reads signed out,
      and the next action needing Google asks for sign-in instead of failing.
      *Ticked 2026-12-16 on the verifier's ✅ (WO-2.2-verdict-2.md). Evidence: the hook is
      `(await import('/shell/auth.js')).expireNowForTesting()`. In headless Chrome, with a synthetic
      session and Settings open, it changed the status at once to "Not signed in: the Google sign-in ended
      at <time>. Sign in again when you next need Google…", brought Sign in back, and `accessToken()`
      returned null. In Node: the margin (61 s left hands the token out, 59 s does not), the clock moved
      past `expiresAt` (signed out, `expiresAt` kept, nothing cleared: computed), and `ensureToken()` after
      a lapse reaching `requestAccessToken()` before anything is awaited and handing back the new token.
      No feature but Sign in needs Google yet (the Picker is WO-2.3), so in the app today "the next action"
      is Settings' Sign in, which is back.* 👤
- [ ] A Drive call answered 401 ends the session (shown with a fake fetch in the test, and in the browser
      by revoking the app's access in the Google account's security settings mid-session).
      *Evidence, not ticked (the browser half needs an account): `auth.test.mjs` "a Drive call answered 401
      ends the session": a caller shaped as later work orders will write one, handed a fake fetch
      answering 401, calls `refused()`; the session is gone (`fields: []`, `expiresAt: null`), no revoke is
      made, Settings repaints to "Not signed in.", and the next `ensureToken()` asks Google. 200, 403, 404,
      429, 500, 503 and a thrown fetch leave the session standing. In headless Chrome `refused()` on a
      synthetic session repainted the open Settings to "Not signed in."* 👤
- [x] No timer, interval or background fetch touches Google (a grep of `app/shell/auth.js`, and the network
      panel left open for two minutes while signed in and idle).
      *Evidence for the grep half: `auth.test.mjs` "nothing runs on its own": no `setInterval`,
      `requestAnimationFrame`, `requestIdleCallback`, `addEventListener`, `onvisibilitychange`, `onfocus`,
      `ononline`, `fetch(`, `XMLHttpRequest`, `sendBeacon`, `WebSocket` or `EventSource` in auth.js's
      code; one `setTimeout`, ask()'s wait for Google's window, whose callback only settles; one
      `requestAccessToken(`. In headless Chrome the whole session above made no request to any Google
      host. The two idle minutes with a real token are the owner's. Ticked 2026-12-16 by the owner: signed in and idle for two minutes with the Network panel open, no request went out.* 👤
- [x] `node tools/test.mjs` passes.
      *Evidence: `node tools/test.mjs` exit 0, every line `ok`, `all passed`; `auth.test.mjs` 47 `ok`.*

*2026-12-16, the implementer, on the laptop: Node 24.16.0, headless Chrome driven over the DevTools
protocol at http://localhost:5178. No Google account was used: every "signed in" above is a synthetic
session handed to the page's module, which exercises everything after Google's answer and nothing before
it. Under emulated `(pointer: coarse)` the Sign out button measured 44 px tall.*

*2026-12-16, the correction (A11Y-07, the verdict's one ❌: Sign out hid itself with focus on it, and
focus fell to `<body>` inside the open Settings dialog). `refreshAuthChrome()` in `shell/auth.js` now
keeps the keyboard's place when its paint hides the control that held it: Sign in after Sign out, a lapse
(`expireNowForTesting()`) or a 401 (`refused()`); Sign out after a sign-in succeeds, in Google's
callback; the status line (`tabindex="-1"`, set by script) while Google's window is out and Sign in is
greyed. Focus anywhere else is not touched. Evidence: `auth.test.mjs` § 4c (five `ok` lines, among them
"after Sign out, focus is on Sign in, not <body>" and "after a sign-in succeeds …, focus is on Sign out,
not <body>"). In headless Chrome at http://localhost:5178, fresh profile, service worker
`portfolios-shell-v25`, Settings open, a synthetic session: a real mouse press on **Sign out of Google**
left `document.activeElement` as `BUTTON#googleSignInBtn`, and the next Tab went to the dialog's Close
button; a real press on **Sign in with Google** (a stand-in for Google's library) put it on
`P#googleStatus` while the window was out, and Google's callback with a token moved it to
`BUTTON#googleSignOutBtn`; `expireNowForTesting()` with focus there moved it to `BUTTON#googleSignInBtn`.
After the correction `node tools/test.mjs` exits 0, 36 `ok` lines, `all passed`; `auth.test.mjs` 52 `ok`.*

**At the desk** (laptop, Chrome, http://localhost:5178 after `node tools/serve.mjs`; DevTools open on
Network, "Preserve log" on, and the Console).

1. Import a class (or open a year that has one). Open the Roster screen and note the classes, students
   and each student's folder.
2. Settings → **Sign in with Google**, consent. Settings says signed in; **Sign out of Google** shows
   beside where Sign in was.
3. Leave the page signed in and idle for two minutes with Network open: nothing goes to any Google host.
4. Tap **Sign out of Google**. Settings reads "✓ Signed out of Google. Your classes, students and folders
   on this device are as they were."; Sign in is back. Network shows one POST to
   `oauth2.googleapis.com/revoke`, whose URL has no query string (the token is in the request body), and
   the Console shows no Content Security Policy refusal. The Roster screen matches step 1.
   **Keyboard focus:** do steps 2 and 4 once more from the keyboard (Tab to the button, then Enter). After
   Sign in succeeds, the focus ring is on **Sign out of Google**; after Sign out, it is on **Sign in with
   Google**. Neither time does the next Tab jump to the dialog's ✕ (in the Console,
   `document.activeElement` is the other button, never `<body>`).
5. Tap **Sign in with Google** again: Google's window opens and asks again (the consent screen, since the
   revoke took the grant back). Consent.
6. In the Console: `(await import('/shell/auth.js')).expireNowForTesting()`. Settings, open or reopened,
   reads "Not signed in: the Google sign-in ended at <time>…" and Sign in is back. Tap it: Google's window
   opens rather than anything failing.
7. Signed in again, open https://myaccount.google.com/connections in another tab and remove the app's
   access. Back in Portfolios, in the Console, make one Drive call the way later work orders will:
   `const a = await import('/shell/auth.js'); const r = await fetch('https://www.googleapis.com/drive/v3/about?fields=kind', { headers: { Authorization: 'Bearer ' + a.accessToken() } }); if (r.status === 401) a.refused(); r.status`
   It prints 401, and Settings reads "Not signed in." at once. (If it prints 200, Google has not yet
   applied the removal: wait a minute and run it again.)

### WO-2.3 — The Picker: a range of folders in one selection

- [x] With the key empty, Set up folders says the Picker is not set up, and no Google script loads.
      *Evidence (2026-12-16, the implementer). The key's slot is filled in the served file and was not
      edited, so the empty slot was handed in through `pickFolders()`'s `apiKey` option, which replaces
      the file's value and is otherwise the same call the button makes. In Node, `picker.test.mjs`: `''`,
      whitespace, `undefined` and `null` each answer `{ ok: false, reason: 'no_key' }`, ensureToken() is
      not called, and nothing is appended to `<head>`, also through the real ensureToken() (so not even
      Google sign-in's script); the dialog then reads "The folder picker is not set up yet". In headless
      Chrome at http://localhost:5178 (service worker `portfolios-shell-v26`, a fictional class from
      `data/samples/roster-demo-step5-three-students.csv`), `showFolderSetup(await pickFolders({ apiKey: ''
      }), …)` opened the dialog with that title and "… Nothing was opened, and nothing has changed.", the
      page had no script from another origin, `window.gapi` and `window.google` were undefined, and the
      Network log recorded no request at all.*
- [x] With the key filled in and signed in, the Picker opens on folders, in list view.
      *Evidence, not ticked (a real sign-in is needed to see the folders): `picker.test.mjs` records
      every builder call against a stand-in of Google's API: one `DocsView(ViewId.FOLDERS)` with
      `setIncludeFolders(true)`, `setSelectFolderEnabled(true)`, `setMimeTypes(<folder type>)` and
      `setMode(DocsViewMode.LIST)`; `MULTISELECT_ENABLED`; `setSelectableMimeTypes(<folder type>)`; the
      token, key and project number handed in; `setVisible(true)`. In headless Chrome, with a synthetic
      token (`acceptTokenResponse()`, Google never issued it) and the filled key, a real mouse press on
      **Set up folders…** loaded `apis.google.com/js/api.js` and the Picker, and opened Google's frame
      (`docs.google.com/picker`, 1052 × 650 px, dialog positioned, not 150 px tall) with no Content
      Security Policy refusal; Google answered the false token with "403. That's an error." inside it.*
      *The owner, 2026-12-16, localhost, Chrome, signed in: Set up folders… opened the Picker on folders
      only, as a list of names with owner and date, no thumbnails.*
- [x] Clicking the first of a run of folders and Shift-clicking the last, then Select, returns every folder
      in the range: the dialog's count equals the number selected, and each name is listed.
      *Evidence, not ticked (real folders and a real sign-in): `picker.test.mjs` hands the callback a
      `picked` answer of 30 folders with a document, a shortcut and a repeat mixed in; exactly the 30
      come back, in order, as `{ id, name }`; the dialog's heading reads "3 folders chosen" for three
      and each name is a row (a name with `<b>` in it shown as text).*
      *The owner, 2026-12-16, localhost: a Shift-click range of 5 student folders (My Drive, no shortcuts),
      5 in the dialog. A second pick of 4 (two folders, a shortcut to a folder, a folder shared with the
      owner) also came back 4 of 4: the shortcut is not dropped, so the Picker hands back what it points to.*
- [x] A document in the same parent folder cannot be selected, or if Google lets it be clicked, it does not
      come back.
      *Evidence, not ticked (Google's side needs the real Picker): the view shows the folder type only
      and the builder makes only it selectable; whatever Google sends, `foldersFrom()` keeps only
      `mimeType === 'application/vnd.google-apps.folder'` (`picker.test.mjs`: a Doc, a Sheet, a PDF and a
      shortcut are each dropped; a Select of only documents comes back as no folders, and the dialog says
      "Nothing you chose was a folder").*
      *The owner, 2026-12-16, localhost: documents in the parent folder are not shown in the Picker at all.*
- [x] Cancelling the Picker leaves the screen as it was, with no error.
      *Evidence (2026-12-16, the implementer, headless Chrome as above): with Google's real Picker open
      (on its 403 page), Escape closed it, Google's callback answered `cancel`, no dialog of ours opened
      (`#folderSetupModal` hidden), focus was on **Set up folders…**, the year's `rev` was 2 before and
      after, and a second press opened the Picker again without loading Google's script a second time.
      In Node: `cancel` answers `cancelled`, and a later answer from Google changes nothing. The Cancel
      button of a signed-in Picker is the desk check's step 6.*
      *The owner, 2026-12-16, localhost, signed in: the Picker's own Cancel button closed it, no error,
      the Roster screen unchanged.*
- [x] Nothing is written to the year document (its `rev` is unchanged after a pick).
      *Evidence, not ticked (a pick of real folders is the owner's): nothing on the path can write.
      `shell/picker.js` imports only `auth.js` and `google-config.js`; the Set up folders section of
      `shell/roster.js` takes no store and calls no `update()`; shell.js hands it the class name and
      nothing else (`picker.test.mjs` reads all three). In headless Chrome `rev` stayed 2 through two
      Picker openings and cancels.* The verifier, 2026-12-16: `rev` stayed 11 throughout in the browser.
- [x] 🙋 In the Cloud console: the key is Portfolios' own, restricted to the two origins and the Picker API,
      and the Picker API has a daily quota cap.
      *The owner, 2026-12-16: a separate key that allows only Portfolios, restricted to the two origins
      and to the Picker API alone, quotas capped at 1,000. It sits in the Planbook Cloud project, so it can
      be replaced alone, but the Picker quota is the project's and is shared with anything else there.*
- [x] 🙋 On the laptop, on the live site: a range of the owner's real student folders for one class comes
      back complete. The count is recorded in `TESTING.md`; the folder names are not. 👤
      *Count (the owner, 2026-12-16, https://portfolios.hwgteach.com, `dec77f9`):* 3 folders selected, 3 in
      the dialog. (Never the names.) Earlier on localhost: 5 selected, 5 in the dialog.
- [x] `node tools/test.mjs` passes, and the conformance check shows no new violation.
      *Evidence: `node tools/test.mjs` exit 0, 37 `ok` lines, `all passed` (`picker.test.mjs` 27 `ok`).
      `node c:/dev/edu-style-guide/tools/conformance.mjs c:/dev/portfolios --skip design/`: "0 violations
      · 1 warning", the warning `mockups/interface.html:96 [SHAPE-01]`, which this work order did not
      touch.*

*2026-12-16, the implementer: a finding for the owner. Google's Picker frame carries the token and the
key in its address: the frame Google's library opens is `https://docs.google.com/picker?…` with
`oauth_token` and `developerKey` among its query parameters (seen in the Network log and the frame's
`src`; the values were not recorded). It is Google's documented Picker and Google's own code, the address
goes only to Google and never to our host's logs, and it carries no student data; but CLAUDE.md says the
Google token travels "only in the `Authorization` header". Recorded in `addresses.test.mjs` beside the
loader; whether the rule needs a sentence for the Picker is the owner's call.*

*2026-12-16, the owner, for whoever tests next: with DevTools open, a Network throttle left on Offline
made Set up folders say "Google could not be reached", and a docked DevTools panel resizes the Picker
as it opens. Neither is the app. Keep DevTools closed while using the Picker.*

**The one-time setup, in the Cloud console** (quoted from
[docs/spike-folder-access.md](docs/spike-folder-access.md) § One-time setup, steps 2 and 3), with the
work order's two additions:

> 2. **Enable the Google Picker API.** APIs & Services → Library → "Google Picker API" → Enable.
>    The Google Drive API should already be enabled for Planbook's sync.
> 3. **An API key for the Picker.** Credentials → Create credentials → API key. Restrict it:
>    *Application restrictions* → Websites → `https://portfolios.hwgteach.com/*` and `http://localhost:5178/*`;
>    *API restrictions* → Google Picker API only.

- The key is **Portfolios' own**: not Planbook's key, and not used by anything else (Credentials shows it
  by its own name).
- **A daily quota cap on the Picker API**: on the Google Picker API's quotas page (APIs & Services →
  Enabled APIs & services → Google Picker API → its quotas tab), a per-day limit lowered from the
  default, so a copied key can at most spend that.
- The key goes into `app/shell/google-config.js` by hand, and never into a commit message, a test or a
  chat.

**At the desk** (laptop, Chrome; first http://localhost:5178 after `node tools/serve.mjs`, then
https://portfolios.hwgteach.com; DevTools open on Network, "Preserve log" on, and the Console).

1. Open a class with students and its Roster screen. **Set up folders…** is beside Import a class list….
2. **The empty slot, without editing the file.** In the Console:
   `const r = await import('/shell/roster.js'); const p = await import('/shell/picker.js'); r.showFolderSetup(await p.pickFolders({ apiKey: '' }), 'test', document.getElementById('rosterFoldersBtn'))`
   The dialog reads "The folder picker is not set up yet", and Network shows nothing sent to any Google
   host. Close it.
   *(2026-12-16, WO-2.4: `showFolderSetup()` now takes the store and the class id before the opener, so
   the line is `r.showFolderSetup(await p.pickFolders({ apiKey: '' }), (await import('/shell/shell.js')).store, '', document.getElementById('rosterFoldersBtn'))`.
   The dialog and its words for the empty slot are unchanged.)*
3. In the Console, note the year's `rev`: `(await import('/shell/shell.js')).store.getDoc().rev`
4. Tap **Set up folders…**. Not signed in, Google's sign-in window opens first (on the first tap of a
   page it may be blocked: the dialog then says to tap again, and the second tap opens it). Signed in,
   the Picker opens on **folders only, as a list** (names in rows, not a grid of thumbnails), with no
   Content Security Policy refusal in the Console.
5. Go to the parent folder of one class's student folders. Click the first student folder, Shift-click
   the last, then **Select**. The dialog's heading counts the folders: it equals the number selected,
   and every name is listed. Record the two numbers above, never the names. If a document sits in the
   same parent, try to include it: it cannot be selected, or it is not in the list.
6. Tap **Set up folders…** again and press the Picker's **Cancel**: no dialog, no error, the Roster
   screen as it was.
7. Run step 3's line again: `rev` is the number it was.
8. If the student folders live in a **shared drive** rather than My Drive, say so here: the view then
   needs `setEnableDrives(true)`, in a correction brief.

### WO-2.4 — The app proposes, the teacher confirms

- [x] `matchFolders()` proposes only one-to-one matches; every ambiguous case in the tests lands in
      `ambiguous`, never `matched`.
      *Evidence (2026-12-16, the implementer): `node tools/tests/folder-match.test.mjs`, 30 `ok`, "all
      passed". The ambiguous cases, each asserted to have nothing in `matched`: two students of one name
      with a folder of it, and with two folders of it (never paired off in order); two students of one
      name and no folder (`same_name`, with no folder); two folders for one student (`several_folders`);
      one folder for two students who do not share a name (`several_students`); a knot of both
      (`several_each`); Lee Kim and Kim Lee (one name read in either order); and two Maria Garcias in
      different classes. A further case runs four of them and checks that each lands in `ambiguous` and in
      no other list. Every rule in the work order is a case too: case, accents (`José` = `Jose`, a
      decomposed accent too), punctuation, runs of spaces, either order, the separators `-` `–` `—` `|` `:`,
      trailing `Portfolio`/`Folder`, `O'Brien` (straight and curly), `Smith-Jones`. No partial or nearest
      match: a first name alone, a surname alone, siblings who share a surname, a typo, `Jo`, `J.`. The
      dropped are not matched, and a range of 30 folders against a 30-student roster gives 30 proposals and
      nothing else.*
- [x] `folder-match.js` imports nothing, and the seam check passes.
      *Evidence: `node tools/test.mjs` prints `ok    check-core.mjs: 9 file(s) under app/core/`;
      `folder-match.test.mjs`'s last case reads the file with its comments stripped: no `import`, no
      `require`, no DOM, storage, network or store name, no assignment to a `folderId`, and the header
      cites core-contract.md § 4 ("THE CORE NEVER WRITES `folderId`").*
- [x] After a pick, the dialog shows every folder returned, each as matched, ambiguous or unmatched; the
      counts add up to the number picked.
      *Evidence, not ticked (a pick from Google's real Picker is the owner's line below): the dialog is
      drawn by `showFolderSetup()`, the function Set up folders… calls with the Picker's answer.
      `folder-setup.test.mjs` hands it 7 fictional folders against a fictional year: 3 proposal rows, 1
      folder in the unsure card, 3 rows of folders with no student (7 rows in all, each name on screen), and
      the tiles Matched 3, Unsure 1, No student 3. In headless Chrome at http://localhost:5178 (service
      worker `portfolios-shell-v27`), with a fictional year set through the page's own store and 6 fictional
      folders: heading "6 folders chosen", tiles 3 / 1 / 2, 3 proposal rows, 1 unsure folder, 2 folders with
      no student.*
- [x] A student who already has a different folder is shown old → new and unticked; saving without ticking
      it leaves their folder unchanged.
      *Evidence: `folder-setup.test.mjs`: the change's toggle starts `aria-pressed="false"`, its row is not
      `.selected`, its line reads "Liam (old) → O’Brien, Liam – Portfolio" under the caution callout "1
      student already has a different folder. Each is shown old → new and is not ticked"; saving the default
      ticks on the real store leaves its `folderId` and `folderName` as they were. Ticked, it saves old → new.
      In headless Chrome the same row showed "Confirm", unpressed, with the ⚠ Changes badge.
      Correction 2 (2026-12-16, the implementer): a proposal whose folder ANOTHER student holds in the
      store starts unticked too, whatever its kind. `folder-setup.test.mjs` "held: a proposal whose folder a
      DROPPED student holds starts unticked": Kai's `sets` row, its folder held by dropped Omar (outside the
      matching pool, so the core's `heldBy` is empty), is not in `defaultTicks()`, its toggle is
      `aria-pressed="false"`, the row reads "already the folder of Haddad, Omar" with the ⚠ "Another’s
      folder" badge, and a caution callout names Kai's folder and Omar as its holder. Not checked in a
      browser in this pass.*
- [x] An unmatched student can be given an unmatched folder by hand, and it saves.
      *Evidence: `folder-setup.test.mjs` on the real store: Sam (no folder in the pick) given "Okafor S –
      Portfolio" from his menu is saved with that `folderId` and `folderName`; an unsure Maria given the
      unsure folder too. One folder chosen for two students is refused by name and writes nothing. In
      headless Chrome, through the page's own `change` listener: Sam and Kai each given a left-over folder,
      Save, and both are on the Roster screen with them; choosing one folder for both first disabled Save
      and named both.
      Correction 2: a menu marks a folder another student holds ("Okafor S – Portfolio — already the folder
      of Tanaka, Kai"), not on the holder's own menu. Choosing it disables Save and the error callout names
      both ("… is already the folder of Tanaka, Kai, so it cannot be given to Okafor, Sam as well"); Save
      writes nothing. Giving Kai another folder in the same save clears it, and it saves (one `put`, `rev`
      + 1). A holder in an archived class (Nia) is refused the same way (`folder_held`, nothing written).*
- [x] Saving writes `folderId` and `folderName` for exactly the ticked rows, in one save (`rev` up by one);
      Cancel writes nothing.
      *Evidence: `folder-setup.test.mjs` on the real store (in-memory backend): one `put`, `rev` + 1, and
      every student but the ticked and chosen ones byte-for-byte as before (rosters too; `first` and `last`
      never touched). Cancel, nothing ticked, a year changed under the dialog, a store that refuses (a
      read-only window) and a folder chosen twice each leave the stored record and the number of writes as
      they were. In headless Chrome, a real click on Save through `shell.js`: `rev` 2 → 3, exactly the four
      chosen students changed, the dialog closed, focus back on Set up folders…, and the Roster screen read
      "✓ Saved the folders of 4 students (2 new, 1 changed, 1 the same as before)." A dialog opened and
      closed with its Cancel left `rev` and the document unchanged.
      Correction 2: saving is refused if any folder would be held by two students AFTER the save, counted
      over every student in the year document. Ticking the held proposal alone: Save disabled, both named,
      and `commitFolderSetup()` and `saveFolderSetup()` (which re-checks at the press) each leave the
      stored record, `rev` and the number of `put`s unchanged. Ticking it with the holder's own change in
      the same save (Theo, Period 7, moved to his own folder): one `put`, `rev` + 1, one student per
      folder. A student repeating their own folder is not a clash.*
- [x] 🙋 On the laptop, on the live site, with one class's folders (the owner's test roster and test
      folders, named by the app's convention, stand in for real ones): the proposals are checked against
      the folder names by eye, every ambiguous or unmatched entry is resolved, and the class's Roster
      screen then shows no student with "No folder yet". 👤
      *Counts (the owner, 2026-12-16, https://portfolios.hwgteach.com, commit 7526697, test roster and
      test folders):* 30 folders picked; 30 matched, 0 unsure, 0 with no student; 3 more added to try by
      hand, each given by hand; "No folder yet" on the Roster afterwards: 0. `rev` up by exactly one on
      Save. One folder for two students: Save refused, both named. (Never the names.)
- [x] `node tools/test.mjs` passes, and the conformance check shows no new violation.
      *Evidence: `node tools/test.mjs` exit 0, 39 `ok` lines, "all passed" (`folder-match.test.mjs` 30
      `ok` and `folder-setup.test.mjs` 25 `ok` after correction 2 (19 before it), both new;
      `picker.test.mjs` 27 `ok`, its dialog cases brought to WO-2.4's dialog). Service worker
      `portfolios-shell-v28` after correction 2. `node c:/dev/edu-style-guide/tools/conformance.mjs
      c:/dev/portfolios --skip design/`: "0 violations · 1 warning", the warning
      `mockups/interface.html:96 [SHAPE-01]`, which this work order did not touch.*

**At the desk** (laptop, Chrome; first http://localhost:5178 after `node tools/serve.mjs`, then
https://portfolios.hwgteach.com; signed in to Google).

1. Open the class's Roster screen and note the "No folder yet" tile. In the Console, note `rev`:
   `(await import('/shell/shell.js')).store.getDoc().rev`
2. Tap **Set up folders…**, go to the parent folder of the class's student folders, click the first,
   Shift-click the last, **Select**.
3. The heading counts the folders and the three tiles (Matched, Unsure, No student) add up to it.
   Read every proposal against its folder name: each pairing is the right student. A student who already
   had a different folder shows old → new with **Confirm** off.
4. For each student under **Students with no folder from this pick**, choose their folder from the menu,
   or leave it if they have none in Drive. Choosing one folder for two students names both and disables
   Save. A folder another student already holds is marked "— already the folder of …" in the menu, and a
   proposal of one starts with **Confirm** off under a caution; choosing or confirming it disables Save
   unless the same save gives the holder a different folder.
5. Press **Save**. The Roster screen says what was saved, and its table shows each student's folder. Run
   step 1's line again: `rev` is one more.
6. Tap **Set up folders…** again on the same range: every proposal now reads "Has this folder already"
   (the ✓ Same folder badge); press **Cancel**, and `rev` is unchanged.
7. Record the counts in the line above, never the names.

### WO-2.7 — Who has no folder yet

- [x] A class with three students missing a folder shows a callout naming the three, on the Roster screen
      and on the Print panel.
      *Evidence (2026-12-17, the implementer): `node tools/tests/folder-gaps.test.mjs`, "a class with three
      students missing a folder": `paintFolderGaps()` on a fictional Block A (5 students, 3 with no folder)
      shows `#rosterGaps` and `#printGaps`, each a caution `.pf-callout` with its ⚠ signpost
      (`aria-hidden`), the heading "3 students in Block A have no folder yet", and the names "Adeyemi, Joy",
      "Okafor, Sam", "Park, Ivy" in roster order, each with a Set folder… (`data-folders-setup`,
      `aria-label` "Set folder for …"), then Set up folders…. In headless Chrome at http://localhost:5178
      (service worker `portfolios-shell-v32`), a fictional year set through the page's own store: the
      Roster screen and the Print screen of "Test Block A" each showed the callout with the three names;
      the Print one above the "Not built yet" placeholder, the Roster one between the tiles and the table.*
- [x] A class where everyone has a folder shows no callout in either place.
      *Evidence: `folder-gaps.test.mjs`, "a class where everyone has a folder": Block B leaves both
      callouts hidden and emptied (and so do All classes and a year not yet known). In headless Chrome,
      "Test Block B" (2 students, both with folders): neither callout shown on its Print or Roster screen.*
- [x] Setting a folder (by any route) removes that student from both lists without a reload.
      *Evidence: `folder-gaps.test.mjs`, on the real store: Set up folders…'s Save
      (`saveFolderSetup()`), a re-import of the class with a folder column (`importRoster()`), and a plain
      write to the store (what a restore and another window's save land as) each take the student off both
      callouts and lower All classes' count at the next `paintFolderGaps()`; the last also hides both
      callouts once nobody is left. A source check holds `shell.js` to it: `paint()` calls
      `paintFolderGaps()` before `applyReadOnly()`, and `afterFolderSetup()`, `afterImport()`,
      `afterIdEdit()` and `setClasses()` call `paint()`, with `onReload` (another window) and a restore going
      through `afterYearChange()` → `setClasses()`. In headless Chrome, on Test Block A's Print screen, a
      Picker answer of one fictional folder handed to `showFolderSetup()` and a real click on the dialog's
      Save (through `shell.js`): with no reload, the Print callout read "2 students…" (Okafor, Park), the
      Roster callout the same, the tile "2 No folder yet", All classes "⚠ 2 with no folder"; focus went to
      the next Set folder… ("Set folder for Okafor, Sam"), not to `<body>`. Google's real Picker was not
      used: that is the owner's run below.*
- [x] All classes shows each class's count, and it matches the class's own list.
      *Evidence: `folder-gaps.test.mjs`: `classGapCounts()` gives a row per class on the tabs (the archived
      class left out), each `gaps` equal to `folderGaps(doc, classId).length`; on All classes the panel
      `#allGapsPanel` reads Block A "⚠ 3 with no folder", Block B "✓ All have folders", Block C "⚠ 2 with no
      folder", each checked against that class's own list; a class tab hides it. In headless Chrome, All
      classes (Assignments) showed a second panel "Who has no folder yet": "Test Block A · 5 students · 3
      with no folder yet ⚠ 3 with no folder" and "Test Block B · 2 students, each with a folder ✓ All have
      folders", matching the 3 names on Block A's callout.*
- [x] `folderGaps()` is tested in bare Node: roster order, dropped students left out, a class with none.
      *Evidence: `folder-gaps.test.mjs`, the first five cases: roster order (and a reordered roster
      reorders the list, so it is not `students`' order); a dropped student (on no roster) is in no class's
      list, and a student taken off one class's roster leaves that list and stays on another class's; a
      class with none, a class not in the year, `''` and no year give `[]`; an orphan roster id is left out
      and an id listed twice is listed once; the document is unchanged after.*
- [x] `node tools/test.mjs` passes, and the conformance check shows no new violation.
      *Evidence: `node tools/test.mjs` exit 0, "all passed", 40 test files including the new
      `folder-gaps.test.mjs` (16 `ok`); `sw.test.mjs` passes with `portfolios-shell-v32` and
      `./shell/folder-gaps.js` on SHELL. `node c:/dev/edu-style-guide/tools/conformance.mjs c:/dev/portfolios
      --skip design/`: "0 violations · 1 warning", the warning `mockups/interface.html:96 [SHAPE-01]`, which
      this work order did not touch.*
- [x] On the iPad: the callout's Set folder… and Set up folders… buttons, and All classes' rows, are
      comfortable to tap (44px), and a class of thirty with no folders reads as a block of names, not a
      column thirty long. *(Was 👤; run in Playwright 2026-12-23 under the owner's rule that what Playwright
      can test, an agent tests. A look on the real iPad's Safari is optional.)*
      *Evidence (2026-12-23): headless Chrome through Playwright, 1024 × 768, touch on and mobile, 2× pixels,
      `(pointer: coarse)` true. `portfolios-2024-2025-review-30-backup.json` restored with every `folderId`
      removed (a scratch copy, not committed): Sample Review Block, 30 students, none with a folder. Roster
      screen: `#rosterGaps` "30 students in Sample Review Block have no folder yet", 30 Set folder… buttons
      in **3 columns of 10** (944 × 653 px), each at least 95 × 44, and Set up folders… 120 × 44; none under
      44. Print screen: `#printGaps` the same, 3 columns of 10, none under 44. All classes: `#allGapsPanel`
      "Sample Review Block · 30 students · 30 with no folder yet ⚠ 30 with no folder", a 57 px row holding no
      button, link or tab stop (the panel says to open the class's Roster), so it is not something to tap.
      No console errors.*

**At the desk** (laptop, Chrome; http://localhost:5178 after `node tools/serve.mjs`, then
https://portfolios.hwgteach.com; signed in to Google). Use the test roster and test folders.

1. Open a class with some students missing a folder. Its **Roster** shows a gold callout naming them,
   and the "No folder yet" tile equals the number of names. Its **Print cover sheets** shows the same
   callout above "Not built yet".
2. Open **All classes**: under Assignments, "Who has no folder yet" lists every class with its count; the
   class from step 1 shows the same number.
3. On the class's Print screen, tap one student's **Set folder…**: Google's picker opens. Choose that
   student's folder alone, **Select**, confirm it, **Save**. Without reloading, the student is gone from
   the Print callout, the Roster callout and the tile, and All classes' count is one lower.
4. A class where everyone has a folder shows no callout on Roster or Print.
5. Record the counts, never the names.

*Run 2026-12-17 (owner, laptop Chrome, localhost, real Picker): steps 1–4 pass: the callout showed on
Roster and Print, All classes' count matched, and a student's Set folder… through Google's picker took
them off both callouts, the tile and All classes without a reload. A class with every folder set showed no
callout. On the way, after adding a student by hand (to make a gap), the owner reloaded before the
callout showed. Not reproduced: in a fresh browser, Add a student… on the Roster screen drew the callout
on Roster and Print at once (it goes through `paint()`, as every save does). Most likely the page was
still on the v31 shell, which has no callout, and the reload brought v32 in.*

### WO-2.5 — One student's folder: a pasted link or one pick

*Since this work order, a name's **Set folder…** in the no-folder callout opens that student's own dialog
(paste a link or id, or Pick one folder…), not Set up folders…. WO-2.7's step 3 above records the run as it
was then; Set up folders… after the list is unchanged.*

- [x] A Drive folder link pasted for a student with no folder saves its id, and the Roster screen shows it.
      *Evidence (2026-12-17, the implementer): `node tools/tests/folder-one.test.mjs`, on the real store:
      a link `https://drive.google.com/drive/folders/<fictional id>?usp=sharing` for Joy (no folder) saves
      `folderId` and no `folderName`, in one `store.update()` (rev up by one after the flush), no other
      student changed; `paintRoster()` then shows the id (`.pf-folder pf-mono`) in her row and the tiles
      read 3 / 2 with a folder / 1 no folder yet; the dialog's own path (Set folder… → field → Save folder)
      does the same and the Roster line says "Saved a folder for Adeyemi, Joy: the folder id …". In headless
      Chrome at http://localhost:5178 (fresh profile, a fictional year set through the page's own store):
      Set folder… on "Testcase, Joy" opened "Set a folder for Testcase, Joy" with focus in the field; a
      Drive folder link and Enter closed it, saved `folderId` with no `folderName`, the row showed the id,
      the callout went from 2 names to 1, and focus went to Set up folders…, not `<body>`.*
- [x] A link that is not a folder (a Doc, an `/open?id=` link, a random address) is refused by name, and
      nothing is saved.
      *Evidence: `folder-one.test.mjs`: a Docs link, an `/open?id=` link, a Drive `/file/d/` link,
      `https://example.com/folders/…`, a look-alike host, `javascript:…` and a plain word are each
      `folder_not_a_folder`, the message opening with the value quoted, then why (e.g. "is an /open?id= link,
      which can point to a file as easily as a folder"), ending "Nothing has been saved."; `store.update()`
      is never called and the year deep-equals what it was. In the dialog the refusal is FORM-04's (field
      `.invalid`, `aria-invalid`, "✕ …"), focus goes to the field, and it clears once the field would pass.
      In headless Chrome: a Docs link, an `/open?id=` link and `https://example.com/whatever` each showed
      its refusal under the field, and the student's `folderId` and the year's `rev` were unchanged.*
- [x] Pick one folder saves the folder's id and name.
      *Evidence: `folder-one.test.mjs`: a picked `{ id, name }` saves both `folderId` and
      `folderName`; the Picker's answer handed to the dialog fills the field with the id, shows "Picked from
      your Drive: <name>", focuses Save folder and writes nothing until it is pressed; a pick pasted over
      with another folder keeps no name; each answer that is not a folder (none chosen, no key, not signed
      in, a blocked window, no network) is said in the dialog with the field left alone; a picked folder
      another student holds is refused naming them. `picker.test.mjs`: `pickFolders({ single: true })`
      builds the Picker with no MULTISELECT_ENABLED, the constant title "Choose the student’s folder",
      calls `beforeShow()` once just before `setVisible(true)` and never when no Picker opens, and answers
      one folder at most; the range pick is unchanged. In headless Chrome, the dialog closed (as
      `beforeShow()` closes it) and a fictional answer handed to `showFolderOnePick()` reopened it filled,
      and Save folder saved `folderId` and `folderName`, the row showing the name. NOT TICKED: Google's real
      Picker in one-folder mode needed a sign-in and the owner's Picker key: step 3 at the desk, passed
      2026-12-17 (the run below).*
- [x] The same folder given by a CSV row and by a pasted link stores the same `folderId` (a test).
      *Evidence: `folder-one.test.mjs`, "the same folder given by a CSV row and by a pasted link": five
      forms (`/drive/folders/<id>`, with `?usp=sharing`, `/drive/u/1/folders/<id>`, no scheme with a
      trailing `/`, the bare id), each imported as a CSV folder cell through `importRoster()` and each pasted
      through `saveFolderOne()`, all 25 pairs store the same `folderId`. A source check holds folder-one.js
      to `folderFrom()` with no `/folders/` pattern or Drive id rule of its own.*
- [x] No address is opened or fetched from the pasted text (a grep, and `addresses.test.mjs` passes).
      *Evidence: `grep -nE "fetch\(|\bopen\(|location|history\.|\.href|\.src\b|innerHTML|import\(" 
      app/shell/folder-one.js` and the same over roster.js's Set folder section: no match (exit 1). The
      field's value goes only to `folderFrom()` (by way of `planFolderOne()` and `paintPicked()`).
      `folder-one.test.mjs` runs addresses.test.mjs's kind of sink grep over both pieces and checks the one
      call out of the section is `pickFolders({ single: true, beforeShow })`, handed no field text.
      `node tools/tests/addresses.test.mjs`: all 5 `ok`, no new sink. In headless Chrome no request was
      made between opening the dialog and saving (Resource Timing: none).*
- [x] `node tools/test.mjs` passes.
      *Evidence: exit 0, "all passed", 41 test files including the new `folder-one.test.mjs` (19 `ok`);
      `picker.test.mjs` 29 `ok` (2 new), `folder-gaps.test.mjs` passes with its interim-routing
      expectations amended; `sw.test.mjs` passes with `portfolios-shell-v33` and `./shell/folder-one.js` on
      SHELL. Conformance (`node c:/dev/edu-style-guide/tools/conformance.mjs c:/dev/portfolios --skip
      design/`): "0 violations · 1 warning", the untouched `mockups/interface.html:96 [SHAPE-01]`.*

**At the desk** (laptop, Chrome; http://localhost:5178 after `node tools/serve.mjs`, then
https://portfolios.hwgteach.com; signed in to Google). Use the test roster and test folders.

1. Open a class with at least two students missing a folder. In the Roster callout, tap one name's
   **Set folder…**: a dialog "Set a folder for <name>" opens with the cursor in the field.
2. In Drive, copy one test folder's link (Share → Copy link, or the address bar inside the folder). Paste
   it, **Save folder**. The student leaves the callout, and their row shows the folder's id (not its name).
   Paste a Doc's link for another student: refused, naming the link; nothing saved.
3. On the other student, **Set folder…** → **Pick one folder…**: the dialog steps aside and Google's
   picker opens titled "Choose the student’s folder", allowing one folder only. Choose a test folder,
   **Select**: the dialog comes back with the id in the field and "Picked from your Drive: <name>" under
   it. **Save folder**: the row shows the folder's name.
4. Pick one folder… again on a student, then **Cancel** in Google's picker: the dialog comes back as it
   was, nothing saved.
5. Record the counts, never the names.

*Run 2026-12-17 (owner, laptop Chrome, localhost, real Picker): steps 1–4 pass. A pasted folder link
saved and the row showed its id; a Doc's link was refused with nothing saved; the same folder pasted for a
second student was refused (`folder_held`); Pick one folder… opened "Choose the student’s folder", and
Select then Save folder saved the folder with its name; Cancel in the Picker left the dialog as it was,
nothing saved. On the way, Set folder… first opened the class-wide "Choose the student folders" picker:
the open tab was still on the v32 shell, and a reload brought v33 in.*
*Run 2026-12-17 (owner, live site https://portfolios.hwgteach.com after the push of `f958a73`): works
as on localhost.*

### WO-2.6 — Change a student's folder later

- [x] Change folder shows old → new before saving, and saves the new id (and name, if picked).
      *Evidence (2026-12-17, the implementer): `node tools/tests/folder-change.test.mjs`, on the real store:
      a Roster row of a student with a folder has **Change folder…** (`data-folder-change`, "Change folder
      for <name>"), one with none has not. It opens the WO-2.5 dialog in a change mode (same field, Pick one
      folder…, **Remove folder…**, **Review change**). Review change calls `store.update()` 0 times and the
      year deep-equals what it was; the dialog's contents are replaced (MODAL-06) by a confirmation whose two
      cards read "Now · Byrne, Liam · <old id>" and "After you confirm · <new id> · A folder id: its name
      shows once the folder is picked", Cancel focused. Its **Change folder** makes ONE `store.update()`
      (rev +1 after the flush): `folderId` the new id, the old folder's `folderName` gone, no other student
      changed. By a pick, both the new `folderId` and its `folderName` are saved. The same folder picked for a
      student who has only its id is a change (id → name); the same folder again is `same_folder`, refused.
      In headless Chrome at http://localhost:5178 (fresh profile, a fictional class): Change folder… on
      "Testcase, Liam" opened "Change Testcase, Liam’s folder" with focus in the field; a folder link and
      Enter showed "Change Testcase, Liam’s folder?" with old → new, rev unchanged; Change folder saved the
      new id (rev +1), the row showed it, and focus went back to Liam's Change folder….*
- [x] Remove folder shows the student as "No folder yet" afterwards, and the backup nag still counts the
      other students' folders.
      *Evidence: `folder-change.test.mjs`: Remove folder… shows "Remove Byrne, Liam’s folder?", "Now ·
      Byrne, Liam · <id>" beside "After you confirm · No folder yet", and a red `.danger` Remove folder; it
      makes ONE update that DELETES `folderId` and `folderName` (absent = no folder yet, data-model.md), the
      student kept. Then the Roster row shows the "No folder yet" badge and no Change folder…, the tiles read
      3 / 1 with a folder / 2 no folder yet, `folderGaps()` lists him again, and `describe().folders` goes
      3 → 2 (the other students' folders, a dropped student's included), with `hasSomethingToLose()` and
      `nagDue()` still true. In headless Chrome: Remove on "Testcase, Maya" left her row "⚠ No folder yet",
      put her in the no-folder callout with her own Set folder… (which took focus), the counts read 1 / 2,
      and the backup nag was still shown.*
- [x] Cancelling either writes nothing.
      *Evidence: `folder-change.test.mjs`, five paths, each with `store.update()` called 0 times and the year
      deep-equal to before: Cancel from the field with a folder in it; Cancel from the change confirmation;
      Cancel from the remove confirmation; Back then Cancel from each (Back shows the field as it was, focus
      in it). Cancel, ✕ and Escape are all modal.js `closeModal()`. A dialog opened again has no
      confirmation pending, and its confirm button saves nothing. A folder changed elsewhere between the
      confirmation and the press is refused by name (`folder_moved`), nothing written. In headless Chrome,
      Escape from each confirmation and Back then Cancel each left `rev` unchanged (and, after the remove's
      Escape, a copy of the student taken then still held its `folderId`).*
- [x] The test proves no print record and no payload carries a folder id, and nothing in `app/core/` writes
      `folderId`.
      *Evidence: `folder-change.test.mjs` § 6: data-model.md's `prints` shape has no folder key (nor on a
      copy), and any code in `app/` that pushes to or assigns `prints` / `copies` may not name a folder (none
      exists before Phase 3); the quarantine reads the folder from `student.folderId`, never a print;
      `buildPayload.length === 2`, a student with a folder builds `PF1|LIAM02|a_…` with no folder in it, and
      `readPayload()` answers only `kind`, `studentId`, `assignmentId`; payload.js, qr-encode.js, ids.js and
      every file in `app/core/pdf/` never say "folder" in code. A grep over every file in `app/core/` for
      any write to `folderId` (assignment, `??=`, `delete`, bracket key, `Object.assign` /
      `defineProperty` / `Reflect.set`, an object-literal key or shorthand) finds none; the grep is itself
      tested on eleven writes and five reads. Outside the core, the files that write `folderId` are listed
      with why, and each property write or delete is on `s` or `student`.*
- [x] `node tools/test.mjs` passes.
      *Evidence: exit 0, "all passed", the new `folder-change.test.mjs` (16 `ok`) among them;
      `folder-one.test.mjs` 19 `ok` unchanged in substance; `sw.test.mjs` passes with `portfolios-shell-v34`.
      Conformance (`node c:/dev/edu-style-guide/tools/conformance.mjs c:/dev/portfolios --skip design/`):
      "0 violations · 1 warning", the untouched `mockups/interface.html:96 [SHAPE-01]`.*

**At the desk** (laptop, Chrome; http://localhost:5178 after `node tools/serve.mjs`, then
https://portfolios.hwgteach.com; signed in to Google). Use the test roster and test folders. Reload once
first, so the tab runs the v34 shell.

1. Open a class on its Roster screen. A student with a folder has **Change folder…** beside Edit id; a
   student with none has not.
2. **Change folder…** on a student whose folder was pasted (the row shows an id) → **Pick one folder…**:
   Google's picker opens titled "Choose the student’s folder", one folder only. Choose the SAME test
   folder, **Select**, then **Review change**: the confirmation shows the id → the folder's name. **Change
   folder**: the row now shows the name.
3. **Change folder…** on a student → Pick one folder… → choose a DIFFERENT test folder → Review change:
   old → new, both named. **Cancel**: the row is as it was. Do it again and press **Change folder**: the
   row shows the new folder.
4. **Change folder…** → **Remove folder…** → **Cancel**: nothing changed. Again, and press the red
   **Remove folder**: the student shows "No folder yet" and is back in the no-folder callout, and the
   backup nag, if it was showing, still shows.
5. Record the counts, never the names.

*Run 2026-12-17 (owner, laptop Chrome, localhost, real Picker): steps 1–4 pass. Change folder… shows
only on rows that have a folder; picking the same folder for an id-only row showed id → name and saved the
name; a different folder showed old → new, both named, Cancel left the row as it was, and Change folder
saved the new one; Remove folder… then Cancel changed nothing, and the red Remove folder left the student
"No folder yet" and back in the no-folder callout.*
*Run 2026-12-17 (owner, live site https://portfolios.hwgteach.com after the push of `025e7dd`): works
as on localhost.*

## Phase 3 — Print cover sheets

*Goal: one print-ready PDF per class, each student's copy stamped, verified before a sheet of paper is
spent.*

### WO-3.1 — The payload and the QR writer, in the core

- [x] Every rule in qr-spec.md § 1 and § 2 has a test, and the tests pass.
      *Evidence: `node tools/tests/payload.test.mjs` prints 21 `ok` lines and no `FAIL`, exit 0. § 1: the
      format `PF1|<studentId>|<assignmentId>` with nothing else in it; exactly two U+007C; the longest
      payload is 41 bytes and encodes; 42 cannot occur (every student/assignment length pair from 1–30 ×
      1–20 builds at most 41 bytes or is refused, the longest built is 41); over 24 / over 12 bytes,
      `|`, a space, non-ASCII and an empty id are each `id_not_encodable` naming the field and carrying
      ids.js's own answer; case kept and nothing cleaned up; a source check that payload.js imports
      `./ids.js` and holds no alphabet or limit. § 2: rule 2 (`''`, a web address, `pf1|…`, a leading
      space or BOM → `not_ours`), rule 3 (`PF2|…`, `PF`, `PF1`, `PF10|…`, `PF1:…` → `unknown_format`),
      rule 4 (a third `|` → `field_count`, `fields: 4`; one `|` → `fields: 2`; an empty field, a bad
      character, a trailing newline, 25 / 13 bytes → `unreadable_payload` naming the field), rule 5
      (`ours`, ids exactly as on paper), and every built payload reads back as `ours`. Rule 1 (decoding
      the crop window, then the deep pass) is reading a page, WO-3.4's, out of this work order's scope.*
- [x] The encoder has no version parameter, and a matrix is always 29 × 29.
      *Evidence: `app/core/logic/qr-encode.js` exports `encodeQr(text)`, one parameter, with no version
      table or choice. `node tools/tests/qr-encode.test.mjs`: `encodeQr.length === 1`, a second argument
      (`4`, `{ version: 6 }`) changes nothing, the source has no `maxVersion`, `chooseVersion` or
      `VERSIONS`; every text from 0 to 42 bytes gives 29 arrays of 29 booleans and decodes as jsQR
      `version: 3`; 43 bytes and rubricPrint's own 54-byte payload are
      `{ ok: false, reason: 'id_not_encodable', bytes, max: 42 }`, never a bigger symbol.*
- [x] Matrices for the longest payload, a random-code id and a Planbook `s_…` id decode, through the
      vendored jsQR in Node, to exactly their payloads.
      *Evidence: `qr-encode.test.mjs` loads `app/vendor/jsqr-1.4.0/jsQR.js` with `createRequire` (no npm
      copy), rasterizes each matrix at 8 px per module with a 4-module quiet zone, and decodes:
      `PF1|Ab0-_.Cd1-_.Ef2-_.Gh3-_.|Zz9-_.Yy8-_.` (41 bytes), `PF1|K7M3QX|a_k3j9x0q2mz` and
      `PF1|s_0a9z8y7x6w|a_k3j9x0q2mz` each come back exactly, as version 3, and `readPayload` reads each
      as `ours` with its ids. The longest also decodes at 3, 4, 5 and 7 px per module.*
- [x] Both files import only inside `app/core/logic/`, and the seam check passes.
      *Evidence: payload.js imports only `./ids.js`; qr-encode.js imports nothing (a check in each test
      file). `node tools/check-core.mjs` → `check-core: ok, 3 file(s) under app/core/, nothing reaches
      outside the core`, exit 0.*
- [x] `node tools/test.mjs` passes.
      *Evidence: every line `ok`, `payload.test.mjs` and `qr-encode.test.mjs` among them, `all passed`,
      exit 0.*

*2026-12-15, the implementer, on the laptop, Node 24.18.0. Nothing here has a screen, so every line is a
Node check and there is no 👤 line. rubricPrint's self-test vectors came too: the 8 published format-bit
values at level M (mask 0 is exactly `0x5412`), the decode margin, the UTF-8 round trip, and "42 bytes fits
version 3, 43 does not" (where rubricPrint stepped up to 4). Added: the standard's Reed-Solomon worked
example (ISO/IEC 18004 Annex I), because a jsQR round trip forgives a generator whose roots are off by one
(tried: that mutation still decoded, and this check failed on it).*

**To re-run** (any computer with Node): `node tools/test.mjs`, then `node tools/tests/payload.test.mjs` and
`node tools/tests/qr-encode.test.mjs` to see the checks by name. Pass: none prints `FAIL`.

### WO-3.2 — The libraries handed in, and a browser check page

- [x] `loadPdfLibs()` returns all five, and a second call does not load anything again.
      *Evidence, Node: `node tools/tests/libs.test.mjs` drives `createLoader()` (what `loadPdfLibs()` is,
      over the real page) on a fake page that counts loads: the first call inserts 3 scripts, makes 2
      fetches and 1 import and hands over `PDFLib, fontkit, pdfjs, jsQR, fonts`, frozen; a second call
      returns the same object with the counts unchanged; two calls at once share one load. A refused
      script, a script that sets no global, a pdf.js that will not import, a font answered 404 and a
      font that is not a TrueType file are each a `MissingLibraryError` naming the library (and its
      file); a failed load is forgotten and the next call loads only what did not arrive. Browser:
      `/spike/pdf-check/` in headless Chrome on localhost: `state: pass`, the first call fetched 6
      `/vendor/` files, the second "same object: true; /vendor/ files fetched: 6 then 6", and "Run
      again" (a third call) made 0 new `/vendor/` requests in the network log.*
- [x] Opening Roster or Assignments loads no PDF library (the network panel).
      *Evidence: headless Chrome on http://localhost:5178/ with the network log on, a fictional class
      handed to `setClasses()`, Roster and Assignments opened on it and Assignments on All classes:
      the page made no `/vendor/` request, its resource timing lists none, `PDFLib`, `fontkit`, `jsQR`
      and `pdfjsLib` are all `undefined`, and the document's only script is `shell/shell.js`. No Print
      or File screen code exists yet; `libs.test.mjs` fails if any file but the listed ones imports
      `shell/libs.js` (today only the check page), or if anything in app/ but `libs.js`, `sw.js` and the
      spike pages names a vendored file. **What the network panel will also show:** on the first visit
      and after each deploy, the service worker's precache fetches the seven vendored files, in the
      worker, marked with a gear in Chrome's panel. That is install, not the screen (see sw.js's SHELL
      note), and the page itself loads none of them.*
- [x] The Node loader hands a test pdf-lib, fontkit, jsQR and the fonts with no `package.json` or
      `node_modules` anywhere, and `node tools/test.mjs` (which refuses both) passes.
      *Evidence: `node tools/tests/vendored.test.mjs`: no manifest or `node_modules/` in the repo
      (`findManifests` from `tools/test.mjs`); `loadVendored()` hands `PDFLib, fontkit, jsQR, fonts`, frozen,
      the same object twice; `PDFDocument.create` and `registerFontkit` exist; fontkit reads the vendored
      Regular and Bold as "Noto Sans" Regular and Bold; jsQR finds nothing in a blank image.
      `qr-encode.test.mjs` now gets its jsQR from the same loader. `node tools/test.mjs`: every line `ok`,
      `no dependency manifest outside .git/ (ARCH-10)` among them, `all passed`.*
- [x] `/spike/pdf-check/` loads on localhost and redirects to `/` on the live site (`redirects.test.mjs`).
      *Evidence: on localhost, the page loaded and passed in headless Chrome (above), with no policy
      refusal in the console. `node tools/tests/redirects.test.mjs`: `/spike/*` is sent to `/` with a 301,
      nothing narrower comes first, and a new check lists every folder under `app/spike/`,
      `pdf-check` among them, and finds each matched by that rule. As WO-1.17 says, a green here reads a
      file; only the live site proves the redirect (`https://portfolios.hwgteach.com/spike/pdf-check/`
      should land on the app after the next deploy). **Live, 2026-12-15, the owner:** after the push of
      `42abea8`, `https://portfolios.hwgteach.com/spike/pdf-check/` redirected to the app.*
- [x] The conformance check shows no new violation.
      *Evidence: `node c:/dev/edu-style-guide/tools/conformance.mjs c:/dev/portfolios --skip design/` →
      `0 violations · 1 warning` (the `mockups/interface.html:96 [SHAPE-01]` warning that predates this),
      `PASS`.*

*2026-12-15, the implementer, on the laptop: Node 24.18.0, Chrome (headless, a fresh profile) driven over
its DevTools protocol from a scratch script outside the repo, against `node tools/serve.mjs`. No 👤 line:
nothing here needs a person's eyes. The only console line on either page was Chrome's existing
`apple-mobile-web-app-capable` deprecation notice.*

**To re-run.** `node tools/test.mjs`, then `node tools/tests/libs.test.mjs` and
`node tools/tests/vendored.test.mjs` to see the checks by name. In a browser: `node tools/serve.mjs`, open
http://localhost:5178/spike/pdf-check/ and wait for every row to show ✓ pass; a script waits for `#result`'s
`data-state` to be `pass` or `fail` and reads its JSON. For Roster and Assignments: open
http://localhost:5178/ with DevTools' network panel filtered to `vendor`, open both screens, and see no
request from the page (a gear-marked request is the service worker's precache, not the screen).

### WO-3.3 — Stamp page 1

- [x] The byte-identical test passes for all three names.
      *Evidence: `node tools/tests/stamp.test.mjs`: "byte-identical: two runs for "Joy Adeyemi" / "Nguyễn Thị
      Hương" / "Łukasz Żółć" give the same bytes, whatever Math.random says", each `ok`. Each stamps the
      same fictional prompt twice with another student's copy in between and `Math.random` returning a
      different value for each run. "byte-identical needs its settings" asserts by name what keeps the
      bytes still: no producer, creation or modification date; the fonts named `/PFName` and `/PFLabel`;
      no XObject (image) on page 1.*
- [x] A name with a character Noto Sans lacks is refused by name, and nothing is drawn.
      *Evidence: `stamp.test.mjs`: `Wei 中` returns exactly `{ ok: false, reason: 'name_not_drawable',
      studentId: 'K7M3QX', field: 'name', character: '中', codePoint: 0x4e2d }`, with no `bytes`; a label
      with `中` is refused the same way with `field: 'label'`; a newline in a name is refused (code point 10).
      The check runs before the prompt is loaded, so nothing is drawn. Also: every glyph of the three
      names is read back out of the font file embedded in the PDF and matches Noto Sans's own outline
      ("every glyph drawn is whole in the embedded font"), which is how the subsetting bug below was
      caught in Node.*
- [x] A 40-character name stays inside the name block (the test reads its drawn width).
      *Evidence: `stamp.test.mjs` decodes page 1's content stream and sums each glyph's width from the
      font's `/W` array at its `Tf` size. `WWWWWWWWWWWWWWWWWWW MMMMMMMMMMMMMMMMMMMM` (40) is drawn as
      "WWWWWWWWWWWWWWWWWWW MMMMMMMMMMMMMM…" at 11 pt, 0.500–5.494 in; `Maximiliana-Wilhelmina
      Throckmorton-Ayer` (40) is drawn whole at 14 pt, 0.500–4.810 in. Both inside 0.50–5.50 in across and,
      with Noto Sans's ascent and descent, 0.30–1.21 in down. A long class label is cut with "…" at 10 pt
      inside the block too.*
- [x] Pages after page 1 are unchanged.
      *Evidence: `stamp.test.mjs`, a three-page fictional prompt: for pages 2 and 3 every decoded content
      stream is byte-equal to the prompt's, the MediaBox is equal, and the page copied alone into an
      empty file gives the same bytes from the prompt as from the copy (resources and fonts included).
      Page 1's own text and content streams are also still there, untouched, under the stamp.*
- [x] On `/spike/pdf-check/`, a stamped sample prompt opens with the name block and the code where
      qr-spec.md § 4 puts them (the verifier measures them in the rendered page).
      *Evidence: headless Chrome on http://localhost:5178/spike/pdf-check/ (`node tools/serve.mjs`), driven
      over its DevTools protocol from a scratch script outside the repo: `state: pass`, and the new row
      `stamp-page-1`: "code x 7.3–8.1, y 0.3–1.1 in (want x 7.30–8.10, y 0.30–1.10); name block ink x
      0.503–2.323, y 0.333–0.923 in (inside x 0.50–5.50, y 0.30–1.21); 2550 × 3300 px at 300 dpi". Those are
      measured from the rendered pixels. The top of the canvas, saved as a PNG and looked at: "Nguyễn Thị
      Hương" whole, "Block B" in gray, `K7M3QX` in Courier, and the code at the top right. The only console
      line was Chrome's existing `apple-mobile-web-app-capable` notice. The verifier measures it
      independently: the canvas `#stampRender` is page 1 at 300 dpi (`data-dpi="300"`), one pixel 1/300 in
      from the page's top-left.*
- [x] `node tools/test.mjs` passes, and the seam check passes.
      *Evidence: `node tools/test.mjs` → every file `ok`, `tools/tests/stamp.test.mjs` among them,
      `all passed`; `node tools/check-core.mjs` → "check-core: ok, 4 file(s) under app/core/, nothing
      reaches outside the core". Conformance: `0 violations · 1 warning` (the old
      `mockups/interface.html:96 [SHAPE-01]`), `PASS`.*

*2026-12-15, the implementer, on the laptop: Node 24.18.0 and headless Chrome. No 👤 line.*

**Found here: the fonts are embedded whole, not subset.** With `subset: true`, as the work order and
libraries.md said, fontkit 1.1.1 wrote a corrupt font (Noto Sans uses the short `loca` format, and the
subsetter does not pad glyphs to even lengths): on this page "Nguyễn Thị Hương" rendered as "Ng h g", and
the label not at all, while the old position-only check still passed. `stamp.js` uses `subset: false`
(about 480 KB a copy, both faces) and stays byte-identical; the glyph test fails if subsetting comes back
on. See libraries.md § Proven before vendoring, corrected.

**To re-run.** `node tools/tests/stamp.test.mjs` to see the checks by name. In a browser: `node tools/serve.mjs`,
open http://localhost:5178/spike/pdf-check/, wait for every row to show ✓ pass, and look at "Stamped
sample, page 1": the name, label and id at the top left, the code at the top right.

### WO-3.4 — Read a code, and preflight

- [x] `otsu.js` is tested in Node on a known histogram and on an all-white one.
      *Evidence: `node tools/tests/otsu.test.mjs`, 12 checks `ok`. Known histograms: two levels (20 × 100,
      220 × 300) → 20; a hand-worked one (0×2, 1×1, 6×1, 7×2) → 1, where the between-class variance is
      largest (361); a page-like crop (paper 240–250, ink 15–40) → between the two, equal to a brute-force
      search; and 50 random histograms, each equal to the brute force. All-white (255 × 893·990) → -1, so
      nothing is black, and `binarize()` of an all-white crop stays all white. Also: one level or none → -1,
      the input is never changed, a handed buffer is reused, and a grey, noisy, low-contrast code decodes
      with the vendored jsQR after `binarize()`.*
- [x] Preflight passes a correctly stamped class on `/spike/pdf-check/`, and names the student and page for
      each of the three broken samples, with the right failure for each.
      *Evidence: headless Chrome on http://localhost:5178/spike/pdf-check/ (`node tools/serve.mjs`), driven
      over its DevTools protocol from a scratch script outside the repo: `state: pass`, no console error, and
      the rows `preflight-correct`: "passed; Nguyễn Thị Hương p1 decoded, in its rectangle; Joy Adeyemi p3
      decoded, in its rectangle; Łukasz Żółć p5 decoded, in its rectangle; failures: none; 6 pages in 765 ms";
      `preflight-wrong-payload`: "Joy Adeyemi (J4R8TW), page 3: preflight_decode, found
      "PF1|J4R8TW|a_wrong00001", expected "PF1|J4R8TW|a_k3j9x0q2mz""; `preflight-moved`: "Joy Adeyemi
      (J4R8TW), page 3: preflight_position, symbol at x 7.00–7.80, y 0.30–1.10 in"; `preflight-extra-code`:
      "Joy Adeyemi (J4R8TW), page 4: preflight_extra_code, found "PF1|P2X9HD|a_k3j9x0q2mz" (ours)". Each
      broken sample passes its row only when preflight blocks with exactly one failure, of that reason, for
      Joy, on that page. In Node, `node tools/tests/read-code.test.mjs` checks the same judgement against a
      stand-in pdf.js page (plus `not_letter`, a `PF2` code on a later page, a code that is not ours left
      alone, and nothing decoded).*
- [x] `readCode()` renders the crop, not the page (the canvas it uses is the crop's size at 300 dpi).
      *Evidence: the row `read-code`: "canvas 893 × 990 px (the crop is 892.5 × 990.0 at 300 dpi; the page
      would be 2550 × 3300)"; `canvas#cropRender` on the page is that canvas, shown. In Node,
      `read-code.test.mjs`: `cropRect(2550, 3300)` is `{ left: 1657, top: 0, width: 893, height: 990 }`, and
      readCode sizes the canvas it is handed to 893 × 990 and renders a viewport offset by (-1657, 0), and
      leaves a reused canvas's size alone.*
- [x] The code is reported at x 7.30–8.10 in, y 0.30–1.10 in, ± 0.02 in, for the correct sample.
      *Evidence: the row `read-code`: "decoded "PF1|K7M3QX|a_k3j9x0q2mz" (after Otsu); symbol at x
      7.300–8.100, y 0.300–1.100 in (want 7.30–8.10, 0.30–1.10 ± 0.02)". These are jsQR's corners turned
      into page inches by readCode().*
- [x] `node tools/test.mjs` passes, and the seam check passes.
      *Evidence: `node tools/test.mjs` → every file `ok`, `otsu.test.mjs` and `read-code.test.mjs` among
      them, `all passed`; its first line "check-core.mjs: 7 file(s) under app/core/". Conformance:
      `0 violations · 1 warning` (the old `mockups/interface.html:96 [SHAPE-01]`), `PASS`, and "2 stale"
      (`design/RULES.md` and `design/style-guide.html` have 156 rules against the canonical 155; `design/`
      is not touched here).*

*2026-12-15, the implementer, on the laptop: Node 24.16.0 and headless Chrome. No 👤 line.*

**To re-run.** `node tools/tests/otsu.test.mjs` and `node tools/tests/read-code.test.mjs` to see the checks
by name. In a browser: `node tools/serve.mjs`, open http://localhost:5178/spike/pdf-check/, wait for every
row to show ✓ pass, and look at "Crop window, page 1": the top-right corner of page 1, the code in it.

### WO-3.5 — One PDF per class, padded for duplex

- [x] A 3-page prompt for 30 students gives 120 pages, every fourth one blank; a 2-page prompt gives 60.
      *Evidence: `node tools/tests/class-pdf.test.mjs`, the rows "a 3-page prompt for 30 students gives 120
      pages, every fourth one blank and no other" (the blank pages found, read back from the PDF, are
      exactly 4, 8, … 120) and "a 2-page prompt for 30 students gives 60 pages, none blank"; also a 1-page
      prompt for 3 gives 6 pages, blank, copy, blank…, and a 4-page one 12, none blank. In a browser, on
      `/spike/pdf-check/`: `preflight-class-30-3-page` "120 pages (want 120)", `preflight-class-30-2-page`
      "60 pages (want 60)", `preflight-class-30-1-page` "60 pages (want 60)".*
- [x] `padded` is true only for an odd page count.
      *Evidence: `class-pdf.test.mjs`, "`padded` is true only for an odd page count": 1, 2, 3 and 4 pages
      give `[1, true] [2, false] [3, true] [4, false]` as `[pages, padded]`. The check page's rows say
      "padded true (want true)" for 1 and 3 pages and "padded false (want false)" for 2.*
- [x] Preflight passes the 30-student builds for all three samples on `/spike/pdf-check/`.
      *Evidence: headless Chromium (Playwright, from a scratch script outside the repo) on
      http://localhost:5178/spike/pdf-check/: `state: pass` after 63 s, no console error, and each of
      `preflight-class-30-2-page`, `-1-page`, `-3-page`: "preflight passed, 30 of 30 copies decoded and in
      their rectangles; failures: none". Preflight is handed its `expected` by the page, not by the
      module, one entry per student with the blank counted in its copy.*
- [x] Two builds of the same class are the same bytes.
      *Evidence: `class-pdf.test.mjs`, "two builds of the same class are the same bytes, whatever
      Math.random says" (the 30-student, 3-page class, with `Math.random` fixed to a different value for
      each build), and "a different class gives different bytes".*
- [x] `node tools/test.mjs` passes.
      *Evidence: `node tools/test.mjs` → "check-core.mjs: 8 file(s) under app/core/", every test file
      `ok`, `class-pdf.test.mjs` among them, `all passed`. Conformance: `0 violations · 1 warning` (the
      old `mockups/interface.html:96 [SHAPE-01]`), `PASS`.*

**The size.** One copy of each Noto Sans face is shared across the class (class-pdf.js, "ONE COPY OF EACH
FONT FILE, SHARED"; `class-pdf.test.mjs` checks there are 2 font files, each byte for byte the vendored
face). Measured in the browser: 2-page build 1.36 MB (1,424,521 bytes), 1-page 1.35 MB (1,416,135), 3-page
1.38 MB (1,449,708). Unshared, the same 30 copies of a 2-page prompt joined measured 13.80 MB in Node.

*2026-12-15, the implementer, on the laptop: Node 24.16.0 and headless Chromium. No 👤 line ticked.*

**Getting the field-test build onto paper (👤, for WO-4.1; not ticked here).**

1. `node tools/serve.mjs`, then open http://localhost:5178/spike/pdf-check/ on the laptop. Wait for every
   row to show ✓ pass (about a minute: three classes of 30 are built and preflighted).
2. In "Field-test builds", the first row, **2-page prompt, 30 students · the field-test build**, shows
   "60 pages · padded: no · preflight passed · 1.36 MB". Press its **Download**. The file is
   `field-test-2-page-30-students.pdf`.
3. Open it and print it on the school copier with:
   - **Actual size / 100 %** (never "Fit to page" or "Shrink to fit": scaling moves the code off
     qr-spec.md § 4's rectangle);
   - **Two-sided, flip on long edge**;
   - **US Letter**.
4. Check before marking: 30 sheets, each with a name and a code at the top of the front, the prompt's
   page 2 on the back.

**To re-run.** `node tools/tests/class-pdf.test.mjs` (about 35 s: it stamps 30 copies four times) to see the
checks by name. In a browser, as above; button#download-2-page, #download-1-page and #download-3-page
are enabled only once that build's preflight has passed.

### WO-3.6 — Choose the prompt Doc

- [x] Choose the prompt opens the Picker on Google Docs only; a folder or PDF cannot be chosen.
      *Evidence (2026-12-17, the implementer), against a stand-in of Google's Picker API, not the real one:
      `node tools/tests/print-prompt.test.mjs` records every builder call of `pickDoc()`: one view,
      `DocsView(ViewId.DOCUMENTS)` with `setMimeTypes('application/vnd.google-apps.document')`, LIST mode,
      folders shown (to be opened) with `setSelectFolderEnabled(false)`; on the builder no
      MULTISELECT_ENABLED, `setSelectableMimeTypes` the Docs type only, the constant title "Choose the
      prompt". Whatever Google sends back is filtered again (`docFrom()`): a pick of a folder, a PDF, a
      shortcut and two Docs answers the first Doc only, `{ id, name }`; a pick of only a folder and a PDF
      answers `not_a_doc`, never a folder. NOT TICKED because "opens on Google Docs only" is Google's own
      rendering of those settings, which only the real Picker shows: At the desk, step 2.*
- [x] After picking, the Print screen shows the Doc's name; Change picks another.
      *Evidence: `print-prompt.test.mjs`, the Print screen's step (`app/shell/print.js`) handed the
      Picker's answers: before, "No prompt chosen yet" and the solid **Choose the prompt…**; after a Doc,
      its name (as text, whole in its title) and an outline **Change…** (aria-label "Change the prompt"),
      focus on it; a second Doc replaces the first. The choice is the selected class's (Block B shows none
      of its own; Block A's comes back with its tab) and another year's document does not see it. The year
      is unchanged and `rev` the same (the test's store has no `update()`). In headless Chrome at
      http://localhost:5178 (fresh profile, a fictional class): the Print screen showed the no-folder
      callout, then PROMPT · "No prompt chosen yet" · Choose the prompt…; the answer of a Doc showed its
      name and Change…, `rev` unchanged, focus on the button; Block B showed "No prompt chosen yet", and
      Block A its Doc again; at 400px the long name was cut with an ellipsis and Change… wrapped under it.*
- [x] Cancelling leaves the screen as it was.
      *Evidence: `print-prompt.test.mjs`: `pickDoc()` answers `cancelled` on Google's `cancel` (and a later
      `picked` changes nothing); the step handed `cancelled`, with no Doc chosen and again with one, draws
      nothing: the name, its line, the button (words, class, aria-label) and the callout compare equal
      before and after, and focus goes back to the button (Google's frame cannot give it back, A11Y-07).
      Every other answer (no key, not signed in, a blocked sign-in window, Google out of reach, nothing
      chosen was a Doc) is said in a caution callout under the step and the Doc chosen before stays.*
- [x] 🙋 On the live site, the owner picks a real prompt Doc and its name shows.
- [x] `node tools/test.mjs` passes.
      *Evidence: exit 0, "all passed", the new `print-prompt.test.mjs` (29 `ok`) among them;
      `picker.test.mjs` unchanged and passing on the shared steps; `folder-gaps.test.mjs`'s markup check now
      finds the callout above the step instead of the old placeholder; `sw.test.mjs` passes with
      `portfolios-shell-v35`. Conformance: "0 violations · 1 warning", the old
      `mockups/interface.html:96 [SHAPE-01]`.*

**At the desk** (laptop, Chrome; http://localhost:5178 after `node tools/serve.mjs`, then
https://portfolios.hwgteach.com; signed in to Google). Use a test roster and a test prompt Doc. Reload once
first, so the tab runs the v35 shell.

1. Open a class on **Print cover sheets**. Under the no-folder callout (if the class has one) is PROMPT,
   "No prompt chosen yet" and **Choose the prompt…**. There is no box to paste a link into.
2. **Choose the prompt…**: Google's picker opens titled "Choose the prompt", listing Google Docs only. A
   folder can be opened but not selected; a PDF and a Sheet are not offered.
3. Open the folder that holds the prompt, choose the Doc, **Select**: its name shows in the step, and the
   button reads **Change…**.
4. **Change…**, then close the picker (Cancel, ✕ or Escape): the same name, nothing else changed.
5. **Change…**, choose a different Doc: its name replaces the first.
6. Open another class's Print screen: "No prompt chosen yet". Back to the first: its Doc.
7. Record what you saw, never a Doc's or a student's name.

### WO-3.7 — The Doc's tabs

- [x] A multi-tab Doc lists every tab, nested ones indented under their parents, in the Doc's order.
      *Owner, 2026-12-17: passes with real Docs at http://localhost:5178 and on the live site.*
      *Evidence (2026-12-17, the implementer), against a hand-made Docs API answer, not a real Doc:
      `node tools/tests/print-tabs.test.mjs` flattens `data/samples/docs-tabs-nested.json` (7 tabs, three
      levels deep) to `t.0 0 · t.a1 1 · t.a1x 2 · t.a2 1 · t.b 0 · t.c 0 · t.c1 1` (id, depth), each tab
      exactly `{ id, title, depth, pageSize }`; a tab with no id at any depth makes the answer null, not
      shorter. `listTabs()` sends one GET to `https://docs.googleapis.com/v1/documents/<id>?includeTabsContent=true`,
      the token only in `Authorization: Bearer …`; 401, 403, 404, 5xx, a network failure, a body that is
      not a document and a Doc with no tabs each come back as a named value. On the screen the 7 rows come
      in that order, classed `'' · tab-depth-1 · tab-depth-2 · tab-depth-1 · '' · '' · tab-depth-1`, each
      nested one's line opening "Inside “<parent>”." In headless Chromium at http://localhost:5178 (fresh
      profile, the fictional `roster-two-periods-with-ids.csv`, Google's Picker replaced by a stand-in, the
      Docs API answered from the fixture by the test script, a fake token): the step read "This Doc has 7
      tabs. Choose the one this class gets.", the names indented 0, 20, 40, 20, 0, 0, 20 px (14 px a level
      below 640 px), the one request carried the Doc id in Google's path and the token in the header, the
      page address stayed `http://localhost:5178/`, `localStorage` held only the three `portfolios_open…`
      preferences, and the console was empty. Not seen yet: a real Doc's tabs from Google (At the desk).*
- [x] A one-tab Doc skips the choice.
      *Evidence: `print-tabs.test.mjs`, "a one-tab Doc skips the choice": one row, `.selected`, a ✓ Chosen
      badge, no button, the line "This Doc has one tab, so it is the one printed. There is nothing to
      choose.", and `chosenPromptTab()` is that tab. A one-tab Doc on A4 chooses nothing and says so. In the
      browser run, the same row and line.*
- [x] An A4 tab is refused with the reason, and cannot be chosen.
      *Owner, 2026-12-17: passes with a real A4 tab at http://localhost:5178 and on the live site.*
      *Evidence: `print-tabs.test.mjs`: `tabRefusal()` uses the stamper's own `LETTER` (612 × 792 pt, 1 pt
      either way): 611.9999 × 792.0001 passes, A4 is `{ reason: 'not_letter', paper: 'A4' }`, and Letter
      turned sideways, Legal and 6 × 9 in are refused by name; a size Google does not give is not refused
      here (the stamper's `not_letter` on the exported PDF stands behind it). The A4 and landscape rows have
      a ✕ Not Letter badge, no Choose button, and the line "This tab is set to A4, and cover sheets print on
      US Letter only, so it cannot be chosen. To use it, set it to Letter in the Doc (File → Page setup),
      then tap Change… and choose the Doc again."; `choosePromptTab()` with their ids answers false and
      chooses nothing. In the browser run, the same.*
- [x] `node tools/test.mjs` passes, including the flattening test.
      *Evidence: exit 0, "all passed", `tools/tests/print-tabs.test.mjs` (31 `ok`) among them;
      `print-prompt.test.mjs` passes with print.js's third import; `addresses.test.mjs` with the adapter's
      fetch listed; `sw.test.mjs` with `portfolios-shell-v36`. Conformance: "0 violations · 1 warning",
      the old `mockups/interface.html:96 [SHAPE-01]`.*

**At the desk** (laptop, Chrome; http://localhost:5178 after `node tools/serve.mjs`, then
https://portfolios.hwgteach.com; signed in to Google). Use a test roster and three test prompt Docs of your
own, with no student work in them: one with several tabs and at least one nested tab, one with a single tab,
and one with a tab set to A4 (File → Page setup → A4, this tab only). Reload once first, so the page runs
the v36 shell.

1. On **Print cover sheets**, **Choose the prompt…** and choose the several-tab Doc. Under PROMPT, TAB
   appears, "Reading the Doc's tabs…" and then the list: every tab, in the order Google Docs shows them
   down its left side, a nested tab stepped in under its parent with "Inside “…”" on its line.
2. **Choose** on a nested tab: its row is marked (blue wash and bar, ✓ Chosen), and the line above names it.
   **Choose** another: the mark moves.
3. **Change…** and choose the single-tab Doc: one row, already ✓ Chosen, no button, "This Doc has one tab …
   There is nothing to choose."
4. **Change…** and choose the A4 Doc: the A4 tab shows ✕ Not Letter, says it is set to A4, and has no
   Choose button.
5. On an iPad (or Chrome's touch emulation), each Choose is a full-size tap target.
6. Record what you saw, never a Doc's or a student's name.

### WO-3.8 — The assignment

*What a test shows now, and what waits for WO-3.12.* WO-3.12 (Print, confirm, record) is not built, so
nothing in the app writes a new assignment yet: the step proposes one and holds it in the page, and
`addAssignment()` (app/shell/assignments.js) is the function WO-3.12's confirm is to call inside its one
`store.update()`. In `tools/tests/assignments.test.mjs` that save is stood in for by one `store.update()`
calling `addAssignment()` on the step's proposal. The lines below say which half each one rests on.

- [x] Printing the same Doc for a second class reuses the first class's assignment id.
      *Owner, 2026-12-17: with a real Doc at http://localhost:5178 and on the live site, the second class held
      the first class's title (step 4).*
      *Evidence (2026-12-17, the implementer), over a real store (store.js `createStore()` on an in-memory
      backend, the fictional sample year): `assignments.test.mjs`, "printing the same Doc for a second
      class reuses the first class's assignment id": a new Doc picked for Sample Block B is proposed an id;
      the stand-in for WO-3.12's save writes it (one save, rev + 1); the same Doc picked for Sample Block A
      then answers `chosenAssignment()` with that id, `isNew: false`, nothing to add. "After a reload": the
      sample year's own Doc (`fakeDocId0001`) answers `a_sample01` in both classes, under its saved title,
      not the Doc's name. Before either print is confirmed, two classes picking one new Doc in a session
      share one proposal, one id and one title. Not shown yet: an actual print confirmed by WO-3.12, whose
      save does not exist, and a real Doc picked on Google (At the desk, step 4).*
- [x] A new assignment's title defaults to the Doc's name and can be edited before printing.
      *Owner, 2026-12-17: passes with a real Doc at http://localhost:5178 and on the live site (steps 1 and 2).*
      *Evidence: `assignments.test.mjs`, "a new Doc …" and "its title can be edited before printing": the
      field holds the Doc's name trimmed (`'  Sample Persuasive Essay  '` → `Sample Persuasive Essay`), the
      line reads "A new assignment for this Doc. It is saved when you confirm …", Rename is hidden; typing
      changes the title `chosenAssignment()` hands the print, keeps the id, survives a repaint, and writes
      nothing. An emptied title shows FORM-04's error on leaving the field ("✕ An assignment needs a title.
      Type one before printing.", `aria-invalid`), clears once a title is typed, and `chosenAssignment()`
      answers `empty_title` meanwhile. Not shown yet: a real Doc's name from Google's Picker, and the
      edited title reaching a print record (WO-3.12).*
- [x] Picking a Doc and leaving the screen writes nothing (`rev` unchanged).
      *Owner, 2026-12-17: at http://localhost:5178 and on the live site, no save chip while picking the Doc and
      editing its title (step 3).*
      *Evidence: `assignments.test.mjs`, "picking a Doc and leaving the screen writes nothing": a Doc picked,
      its title typed, the class switched, All classes opened and another Doc picked: the open document,
      `rev`, the stored record and the count of writes are all unchanged, and the abandoned Doc has no
      assignment. Every step test in the file runs under the same no-write check. The one write the step
      makes is Rename, of an assignment the year already has ("an existing title edited …": nothing until
      Rename, then one save, rev + 1), and Rename is on `WRITE_CONTROLS`. Not seen yet in a browser.*
- [x] Assignment ids are 12 bytes and pass `ids.js`'s assignment rule.
      *Evidence: `assignments.test.mjs`, "assignment ids are 12 bytes …": 1,000 ids from
      `createAssignment()`, each `a_` and 10 base-36 characters, 12 bytes, `checkAssignmentId()` → `{ ok:
      true }`, none drawn twice; and an id the core would refuse (`a_waytoolong01`, `a b`) is a thrown
      bug, never a record.*
- [x] `node tools/test.mjs` passes.
      *Evidence: exit 0, "all passed": the seam check, the manifest check and 45 test files, `assignments.test.mjs` (26 `ok`) among them;
      `print-prompt.test.mjs` and `print-tabs.test.mjs` with their markup checks updated for the new step
      (one input on the Print screen, the assignment's title, and still none for a link);
      `edit-strip.test.mjs` with `[data-print-assignment-rename]` on `WRITE_CONTROLS`; `sw.test.mjs` with
      `portfolios-shell-v37`. Conformance: "0 violations · 1 warning", the old
      `mockups/interface.html:96 [SHAPE-01]`.*

**At the desk** (laptop, Chrome; http://localhost:5178 after `node tools/serve.mjs`, then
https://portfolios.hwgteach.com; signed in to Google). Use a test roster with two classes and a test prompt
Doc of your own with no student work in it. Reload once first, so the page runs the v37 shell.

1. On **Print cover sheets** for the first class, **Choose the prompt…** and choose the Doc. Under TAB,
   ASSIGNMENT appears: "A new assignment for this Doc …", and the title field holds the Doc's name as
   Drive shows it.
2. Change the title in the field. Click elsewhere with it emptied: it turns red with "✕ An assignment needs
   a title …"; type a title back and the red goes.
3. No save chip appears in the header, beside the year button, while you pick the Doc or edit a new
   assignment's title (nothing is saved). The chip is invisible at rest, so there is nothing to watch
   change: it shows only when something saves, about a second after the edit, as "✓ Saved" for 2 s.
4. Switch to the second class and choose the same Doc: the field holds the title you typed in step 2, not
   the Doc's name (one assignment for one Doc). Reuse across a confirmed print waits for WO-3.12.
5. On an iPad (or Chrome's touch emulation), the title field is full height and typing in it does not zoom
   the page.
6. Record what you saw, never a Doc's or a student's name.

*Owner, 2026-12-17: steps 1–5 pass at http://localhost:5178 and on the live site.*

### WO-3.9 — Export the chosen tab, kept as the snapshot

*What a test shows now, and what waits for the owner.* No test can sign in to Google, copy a real Doc or
read Google's real PDF. The tests run route D against a stand-in Drive and Docs API
(`tools/tests/export-tab.test.mjs`): it answers each call the way Google's documentation says it does, and
its "PDF" is a real one made with the vendored pdf-lib, one page per tab left in the copy. The same
stand-in, as Playwright route interception, ran the Print screen in headless Chromium against
http://localhost:5178 (the implementer, 2026-12-17). The two 🙋 lines are a real Doc on Google, and only
the owner can run them.

- [x] 🙋 On the live site, exporting a non-first tab of a multi-tab Doc gives a PDF of exactly that tab,
      opened and checked by the owner.
      *Owner, 2026-12-17: at http://localhost:5178 with a real three-tab Doc, the two-page non-first tab gave
      "PDF ready: 2 pages.", and its snapshot opened as exactly that tab, both pages (steps 1–2); the same on the
      live site.*
      *Evidence so far (the implementer, against the stand-in): `export-tab.test.mjs`, "a non-first tab:
      copy (tagged), the copy's tabs, one batchUpdate, export, delete, in that order; the PDF is exactly
      that tab": for the fixture's nested `t.a1x` the batchUpdate is `deleteTab` `t.a2`, `t.b`, `t.c`, and
      the copy at export holds `t.0`, `t.a1`, `t.a1x` (the chosen tab and its parents, which Google cannot
      delete without it). "a top-level tab …": `t.0` alone. In Chromium the same calls went out in that
      order, and the PDF Drive stored is byte for byte the one exported. Not shown: Google's real copy, trim
      and export, or the PDF opened (At the desk, steps 1–3).*
- [x] 🙋 Afterwards, a Drive search finds no copy of the Doc; with the page closed mid-export (the network
      cut after the copy is made), the next export deletes the leftover copy.
      *Owner, 2026-12-17: at http://localhost:5178, a Drive search for "Portfolios export copy" gave no
      results and the trash held none (step 4); with the page closed mid-export one leftover copy was there,
      and the next export swept it (step 5); the same on the live site.*
      *Evidence so far: `export-tab.test.mjs`, "the page closed mid-export (the network cut after the copy
      is made) …": every call after the copy fails as the network does, the export answers `network` with
      `copyDeleted: false`, and one tagged copy is left. The next export's first call is the sweep, and its
      first DELETE is that copy, by its id, before a new copy is made. An untagged file and a file tagged
      `pfRole: snapshot` stay. "a refusal after the copy …": a trim 500, an export 403 and a dropped
      network each still delete the copy in the `finally`. "a copy another export in this page is still
      working on is not swept". In Chromium, a tagged leftover seeded in the stand-in was deleted by the
      first export, and no tagged file was left after three exports. Not shown: real Drive (At the desk,
      steps 4 and 5).*
- [x] A body that is not a PDF is refused as `export_not_pdf` (a test with a fake fetch answering 200 with HTML).
      *Evidence: `export-tab.test.mjs`, "a body that is not a PDF (200 with a sign-in page) is refused as
      export_not_pdf, and the copy is deleted": the export call answered `200 text/html` with a Google
      sign-in page gives `{ ok: false, reason: 'export_not_pdf', step: 'export', copyDeleted: true }` and
      no bytes. A body starting `%PDF-` that pdf-lib cannot read is `export_not_pdf` too (`detail:
      'unreadable'`). On the screen (`print-export.test.mjs`, and Chromium with the export route answering
      HTML) the callout reads "Google sent back something that is not a PDF, so nothing was kept. Tap Try
      again.", nothing is uploaded, and Try again exports again.*
- [x] The snapshot is in the "Portfolios — print snapshots" folder, and `snapshots.get` returns the same
      bytes (SHA-256 compared).
      *Owner, 2026-12-17: at http://localhost:5178, the snapshot was in "Portfolios — print snapshots" and
      opened as the tab (step 2). `snapshots.get`'s SHA-256 was not compared by hand against real Drive; that
      half rests on the Chromium run above. The same on the live site.*
      *Evidence so far, against the stand-in: `export-tab.test.mjs`, "put: the folder is made on first use,
      tagged and named; …". The folder is named "Portfolios — print snapshots" and tagged `pfRole:
      snapshots`. The snapshot's parent is that folder, and it is tagged with its `pfSha256`. `get(ref)`
      returns the same bytes, and its `sha256` equals put's and node:crypto's. "the folder is found by its
      tag, never its name …": a renamed folder is still used, and an untagged one of that name is not. In
      Chromium (`crypto.subtle`, a multipart `Blob` body), the uploaded snapshot was in the folder, its
      `pfSha256` matched its bytes and the export's, and `snapshots.get` in the page returned the same
      SHA-256. Left open because real Drive was never touched (At the desk, steps 2 and 3).*
- [x] Every Google call carries the token only in the `Authorization` header, and no address carries a name
      or student id (`addresses.test.mjs` lists each new call).
      *Evidence: `addresses.test.mjs` lists `google/request.js`'s one `fetch` and all eleven calls it
      sends: sweep, delete, copy, tabs, trim, export, folder find and make, put and get, each with its
      address shape. A new `fetch` anywhere still fails it. `export-tab.test.mjs`, "every call, export and
      snapshot alike, …" runs every step against the stand-in and checks each request: `Authorization:
      Bearer <token>`, the token nowhere in the address, no `access_token`/`key=`/`token=`, and no
      name. Every address matches one of the listed shapes, which hold only constants and a Drive id in
      Google's path. The sweep and folder queries name only a tag. In Chromium the 25 requests matched
      these shapes, each with a Bearer header, and the page's address stayed `http://localhost:5178/`.*
- [x] `node tools/test.mjs` passes.
      *Evidence: exit 0, "all passed": the seam check, the manifest check and 47 test files, among them
      the new `export-tab.test.mjs` (26 `ok`) and `print-export.test.mjs` (20 `ok`), and `libs.test.mjs`
      with `shell/print-export.js` as an importer. Also `sw.test.mjs` at `portfolios-shell-v38`.
      Conformance: "0 violations · 1 warning", the old `mockups/interface.html:96 [SHAPE-01]`.*

**At the desk** (laptop, Chrome, signed in to Google; https://portfolios.hwgteach.com after the deploy, or
http://localhost:5178 after `node tools/serve.mjs` first). You need a test Doc of your own with no student
work in it, on US Letter. Give it at least three tabs, one nested inside another, and give each tab a line
of text saying which tab it is. Make one of its top-level tabs (not the first) two pages long. Reload once
first, so the page runs the v38 shell.

1. On **Print cover sheets** for a class, **Choose the prompt…** and choose the Doc. Choose the two-page
   tab, which is not the first. The line under the tabs says "Making a PDF of … This takes a few seconds."
   About 5 seconds later it says "PDF ready: 2 pages. A copy is kept in “Portfolios — print snapshots” …".
2. In Google Drive, open the **Portfolios — print snapshots** folder. It holds a PDF named "<Doc> —
   <tab>.pdf". Open it: it is exactly that tab, both pages, with no other tab's text. *(🙋 line 1; line 4's
   folder)*
3. Back in Portfolios, open the console (F12) and run
   `document.getElementById('printExport').dataset.resources`. Note the answer: `shared`, `separate` or
   `one_page`. *(WO-3.3's question: whether a real export's pages share one /Resources dictionary.)*
4. In Drive, search for **Portfolios export copy**, then for the Doc's name. Neither search shows a copy,
   only your original. The copy is deleted outright, so it is not in the trash either. *(🙋 line 2, first
   half)*
5. The page closed mid-export:
   - Open the console's **Network** tab and set throttling to **Slow 3G**.
   - Choose another tab.
   - When the request named `copy?fields=id` shows status 200, close the Portfolios tab at once.
   - In Drive, search **Portfolios export copy**: one is there, left behind.
   - Open Portfolios again, choose the Doc and a tab, and wait for "PDF ready".
   - Search Drive again: the leftover is gone. *(🙋 line 2, second half)*
6. Choose the nested tab. A caution callout says it is inside its parent, and that the PDF starts with the
   parent's own text. Open its snapshot in the folder: the parent's text, then the tab's.
7. In the console, run `(await import('/shell/auth.js')).expireNowForTesting()`, then choose a different
   tab. The callout says the sign-in has run out, with **Try again**. Tap it: Google's sign-in opens, and
   the export then finishes.
8. On an iPad (Safari), or with Chrome's touch emulation, **Try again** is a full-size button.
9. Write down what you saw, but never a Doc's or a student's name.

*Owner, 2026-12-17, at http://localhost:5178: steps 1, 2, 4 and 5 pass. Step 3 answered `separate`, so a
real export's pages do not share one /Resources and WO-3.12 needs no page-2 check for it. Picking the same
Doc again and re-choosing the tab, without a reload, left one snapshot, not two: Google returned the same
bytes and the page reused them. Steps 6–8 not run. On the live site, steps 1, 2, 4 and 5 pass too.*

### WO-3.10 — Warn when the stamp areas hold something

*What a test shows now, and what waits for a person.* The check (`app/core/pdf/stamp-areas.js`) renders
page 1's top 1.21 in at 150 dpi and looks for any non-white pixel in the name block and in the code
footprint (qr-spec.md § 4). Its rendering was run in headless Chromium on `/spike/pdf-check/` against
fictional prompts made with pdf-lib, and the Print screen with Google's API stood in by Playwright route
interception (the implementer, 2026-12-17). No real Google Doc export has been checked yet: that is At the
desk below. Printing itself is WO-3.12's, so "allows" and "blocks" are, for now, the verdict
`chosenPromptSnapshot().stampAreas.verdict` hands it (`warn` / `block`) and the callout's words.

- [x] The clean sample shows no warning; the "Name:" sample warns and allows printing; the top-right image
      blocks, naming the corner.
      *Evidence: `/spike/pdf-check/` in headless Chromium, `#result` state `pass`, 24 of 24 checks.
      `stamp-areas-clean`: "name block clear; footprint clear; problems []; verdict clear (printing
      allowed); danger callout: none; caution callout: none". `stamp-areas-name-line` (a "Name: ____ Date:
      ____" line 0.55 in down at the top left): "name block NOT clear (1856 px, x 0.753–4.673, y
      0.587–0.733 in); footprint clear; … verdict warn (printing allowed)", caution words "…The name will
      print on top of it. You can still print…". `stamp-areas-corner-image` (a PNG at x 7.25–8.05, y
      0.30–1.00 in): "footprint NOT clear (12600 px, x 7.247–8.047, y 0.3–1 in); … verdict block (printing
      BLOCKED)", danger words "Page 1 of this tab has something in its top-right corner …". On the Print
      screen (Chromium, Google stood in, a stand-in export drawing the same three page 1s): clean, neither
      callout; "Name:" line, the caution callout (⚠) and "PDF ready: 1 page. Page 1 already has something
      where the name is printed. You can still print." said aloud; a box in the top-right corner, the
      danger callout (✕) naming the top-right corner. `print-export.test.mjs`, the six "WO-3.10:" checks:
      the verdicts `clear`, `warn`, `block`, and `unchecked` (no block) when the check throws. Not shown:
      a real Google export with a "Name:" header and one with a top-right image (At the desk, steps 1–3).*
- [x] The check renders page 1 only.
      *Evidence: `/spike/pdf-check/`'s `stamp-areas-page-1-only`, in Chromium: a three-page prompt whose
      pages 2 and 3 hold the "Name:" line and the image, through a pdf.js that counts calls: "the PDF has 3
      pages; getPage() asked for [1]; rendered [1]; name block clear; footprint clear". In Node,
      `stamp-areas.test.mjs`, "page 1 only: one getPage(1) on a three-page PDF …": `getPage` asked for
      `[1]`, one render of 1275 × 182 px, none of pages 2 and 3; and "stamp-areas.js imports only
      core/pdf/ …": the file has one `getPage(` call, `getPage(1)`.*
- [x] `node tools/test.mjs` passes.
      *Evidence: exit 0, "all passed": the seam check, the manifest check and 48 test files, among them the
      new `stamp-areas.test.mjs` (13 `ok`) and `print-export.test.mjs` (29 `ok`), and `sw.test.mjs` at
      `portfolios-shell-v39`. Conformance: "0 violations · 1 warning", the old
      `mockups/interface.html:96 [SHAPE-01]`.*

**At the desk** (laptop, Chrome, signed in to Google; https://portfolios.hwgteach.com after the deploy, or
http://localhost:5178 after `node tools/serve.mjs`). Reload once first, so the page runs the v39 shell. You
need three test Docs of your own, on US Letter, with no student work in them:

- **Clean**: a top margin of 1.25 in (File → Page setup) and a line of text.
- **Name line**: a header (Insert → Headers & footers → Header) whose text, at the left, is
  `Name: ____________   Date: ________`.
- **Corner image**: any picture placed in the header, moved to the right-hand end, about an inch square.

1. On **Print cover sheets** for a class, **Choose the prompt…** and choose the clean Doc. "PDF ready"
   appears, and no callout under it.
2. **Change…** and choose the name-line Doc. Under "PDF ready", a gold callout (⚠) says page 1 already has
   something at the top left, where each name is printed, and that you can still print. *(Acceptance line
   1, the warning)*
3. **Change…** and choose the corner-image Doc. A red callout (✕) says page 1 has something in its top-right
   corner, where each code is printed, so cover sheets cannot be printed from this tab, and to empty that
   corner. *(Acceptance line 1, the block)*
4. In that Doc, delete the picture. Back in Portfolios, **Change…** and choose the Doc again: the red
   callout is gone.
5. A default Doc (top margin 1 in) whose first line runs the full width: say which callout, if any, it
   shows. Its text starts at 1 in, inside both boxes, so a callout is expected. Note whether the words
   tell you what to change.
6. Write down what you saw, but never a Doc's or a student's name.

*The owner, 2026-12-18, http://localhost:5178, Chrome, signed in, the v39 shell. Each Doc's page 1 was
also downloaded as a PDF and put through `checkStampAreas()` on `/spike/pdf-check/` to say where the ink
was (the PDFs kept out of the repo).*
- *Step 1: no callout. Passed.*
- *Step 2: first run showed the gold **and** the red callout. The Doc's "Name: ____ Date: ____" line ran to
  the right margin: its underline ended at x 7.5 in, y 0.65 in, inside the code footprint (x 7.19–7.5) and
  the symbol itself, so the block was right. With the Date blank shortened (the line ending at 5.0 in) it
  showed the gold callout only. Passed.*
- *Step 3: the red callout. The picture lay at about x 6.6–7.45 in, from 0.65 in down; the footprint held
  its right-hand part. Passed.*
- *Step 4: with the picture deleted the red callout was gone; the gold one stayed, the Doc's text starting
  at the default 1 in. Passed.*
- *Step 5: the gold callout only. The text starts 1.03 in down, inside the name block; the first line
  wrapped at 6.86 in, short of the footprint. A line wrapping past 7.19 in would block. The red callout's
  words name the fix ("move a picture or header text out of it, or set the top margin to 1.25 in").*

### WO-3.11 — Choose the students

*What a test shows now, and what waits for a person.* The step (`app/shell/print-students.js`, drawn by
`app/shell/print.js`) was checked in Node (`tools/tests/print-students.test.mjs`, 23 `ok`) and on the
Print screen in headless Chromium at http://localhost:5178, Google stood in by Playwright route
interception, the fictional `data/samples/roster-two-periods-with-ids.csv` imported through the screen
(the implementer, 2026-12-18). Printing itself is WO-3.12's, so "before going on" is, for now,
`chosenStudents()` answering `{ ok: false, reason: 'folder_question' }` until the question is answered, and
the copies list WO-3.12 hands to `buildClassPdf()` as it is.

- [x] All current students are ticked by default, in roster order; unticking one removes their copy.
      *Evidence: `print-students.test.mjs`, "every current student is listed, ticked, in roster order…": a
      roster of Zed, Ana, Kofi, an id with no record, Ana again, Mia lists Zed, Ana, Kofi, Mia, all ticked;
      a dropped student and another class's are not listed. "unticking a student removes their copy…":
      copies `[ZED111, KOF333, MIA444]` with Ana unticked, back to four in roster order when ticked again.
      In Chromium: Period 2 shows Nguyen, Priya then Fitzgerald, Eamon, the CSV's order, each "✓ Print"
      `aria-pressed=true`, the row washed with the inset bar; Leave them out (below) took both to
      "Print", `aria-pressed=false`, "Left out of this print.", and the tiles to "0 Cover sheets".*
- [x] +1 adds a second identical copy for that student, next to the first.
      *Evidence: `print-students.test.mjs`, "+1 adds a second, identical copy straight after the first…":
      copies `[ZED111, ANA222, ANA222, KOF333, MIA444]`, the two Ana entries deep-equal and separate objects;
      "the copies go to buildClassPdf() as they are…": the class PDF's `expected` is `[ANA222, KOF333,
      KOF333, MIA444]`, its page count equals the step's (16: four copies of 3 pages and a blank), and
      stamping the two Kofi entries gives byte-identical copies. In Chromium: +1 on Priya by keyboard
      (focus, Space) showed "✓ +1" `aria-pressed=true`, "2 cover sheets, one after the other.", tiles 3
      Cover sheets / 12 Pages, focus kept on the +1, and "Nguyen, Priya: 2 copies. 3 cover sheets in all.
      …" said aloud.*
- [x] With a student missing a folder, the question appears with its three choices, and each does what it
      says.
      *Evidence: `print-students.test.mjs`: "a ticked student with no folder opens the question…",
      "Print anyway: they stay ticked, are printed…" (`printedAnyway` `[KOF333, MIA444]`), "Leave them out:
      they are unticked…", "Set up their folders first: a folder saved closes the question…", and the
      screen checks: two students give Set up their folders… as `data-folders-setup` (the Roster's whole-
      class dialog), one gives Set up their folder… as `data-folder-one` with that student's id. In
      Chromium: Period 2's callout named both students with Print anyway, Leave them out, Set up their
      folders…; Leave them out unticked both; ticking Eamon again reopened it for him alone; Print anyway
      closed it, kept him ticked ("No folder yet: printing anyway, filed once they have one."), and focus
      went to the step's line. On Period 1, Set up their folder… opened Mason's own folder dialog; a
      pasted folder id and Save folder closed the question with Mason still ticked. On Period 2, Set up
      their folders… built Google's folder Picker (a stand-in, cancelled): the question stayed, focus back
      on the button. Not checked here: that Picker with a real sign-in, and a whole-class save; At the desk,
      step 4. Met 2026-12-21, the owner, on the laptop at https://portfolios.hwgteach.com (Chrome, signed in to
      Google): on a class with two or
      more students with no folder, Set up their folders… opened Google's folder Picker; their folders were
      picked and saved, the question closed, and those students stayed ticked.*
- [x] `node tools/test.mjs` passes.
      *Evidence: exit 0, "all passed", 51 `ok` lines: the seam check, the manifest check and 49 test files,
      the new `print-students.test.mjs` among them, and `sw.test.mjs` at `portfolios-shell-v40`.
      Conformance: "0 violations · 1 warning", the old `mockups/interface.html:96 [SHAPE-01]`.*

**At the desk** (laptop, Chrome, signed in to Google; https://portfolios.hwgteach.com after the deploy, or
http://localhost:5178 after `node tools/serve.mjs`). Reload once first, so the page runs the v40 shell. Use
a class where at least two students have no folder yet, and one test Doc of your own on US Letter.

1. Open **Print cover sheets** for the class. Under the assignment (or straight under Prompt, with no Doc
   chosen) is **Students**: every student on the class's roster, in the Roster screen's order, each with
   **✓ Print**. A student dropped from the class is not there.
2. Tap **Print** on one student: it turns to **Print**, the row says "Left out of this print.", and the
   Cover sheets tile drops by one. Tap again to put them back.
3. Tap **+1** on a student: it shows **✓ +1**, the row says "2 cover sheets, one after the other.", and
   the tile goes up by one. Choose the prompt and its tab, and once "PDF ready" shows, a Pages tile
   appears: copies × pages, plus one blank a copy if the prompt's page count is odd.
4. Under the list, a gold callout (⚠) names the ticked students with no folder, with **Print anyway**,
   **Leave them out** and **Set up their folders…**. Tap **Set up their folders…**: Google's folder
   picker opens, the Roster screen's. Cancel it; the callout stays.
5. Tap **Leave them out**: those students are unticked and the callout goes. Tick one again: the callout
   comes back naming only them, and its last button is **Set up their folder…**, which opens that
   student's own folder dialog. Close it, then tap **Print anyway**: the callout goes and they stay ticked.
6. Write down what you saw, but never a student's name.

**On the iPad** (Safari, signed in to Google): steps 1, 2 and 4. Every **Print**, **+1** and callout
button is a full-size target, and on a narrow screen each row's badge and buttons wrap under the name.

### WO-3.12 — Print, confirm, record

*What a test shows now, and what waits for the owner.* The core's record
(`app/core/logic/print-record.js`) and the Print screen's last step (`app/shell/print-confirm.js`, drawn by
`app/shell/print.js`) were checked in Node (`tools/tests/print-record.test.mjs`, 30 `ok`) over a real store
on an in-memory backend, a real snapshot store over the stand-in Drive (`tools/tests/lib/fake-google.mjs`,
moved out of `export-tab.test.mjs`), and the real `buildClassPdf()` with the vendored pdf-lib; the
preflight is stood in there, since it renders. Then end to end in headless Chrome at
http://localhost:5178 (Playwright, the implementer, 2026-12-21): the fictional sample backup restored
through Settings, Google's Picker, Drive and Docs stood in, the real class PDF and the **real preflight**
(pdf.js, jsQR) in the page, at 1280 px and at 390 px with touch, 43 of 43 checks. No real Doc, Drive or
printer was touched: the 🙋 line is the owner's.

- [x] Making the PDF writes nothing (`rev` unchanged); I printed it writes one print record and, for a new
      Doc, one assignment, in one save.
      *Evidence: `print-record.test.mjs`, "Make the PDF builds the class PDF with the real core and writes
      nothing: rev unchanged, no save, no Drive call" (the open document, the stored record and the
      backend's write count all as they were after a flush) and "I printed it (Try again): uploads the
      snapshot, then writes one print record and the new assignment in ONE save" (backend writes +1, `rev`
      +1, the stored record holds the new print and the new assignment, `filings` and `runs` untouched). The
      assignment goes in through `assignments.js addAssignment()` inside the core's own `store.update()`
      (print-confirm.js `storeWithAssignment()`). In Chrome: Make the PDF left IndexedDB's `rev` at 8; Try
      again took it to 9 with one more print and one more assignment.*
- [x] The record holds the assignment, class, Doc, tab, pages, padded, snapshot, SHA-256 and one copy per
      sheet, as data-model.md § Prints says.
      *Evidence: `print-record.test.mjs`, "the record: every data-model.md § Prints field, in its order…",
      "one copy entry per sheet, in print order (a +1 is a second entry), and only the id…", "`padded` is
      written only when true…", and on the screen's own record "the record holds the assignment, class, Doc,
      tab, pages, padded, snapshot, SHA-256 and one copy per sheet": keys `id, at, assignmentId, classId,
      docId, tabs, pages, padded, snapshot, sha256, copies`; `pages` 3 (one copy, before padding) and
      `padded: true` from the real `buildClassPdf()`; the snapshot is the stand-in Drive file holding the
      exported tab's bytes, tagged with the record's `sha256`; copies `H2N5ZC, H2N5ZC, D9F6GJ` for Lena with
      a +1 and Theo. No `reprintOf`. The same keys and values in Chrome.*
- [x] Choosing a tab, making the PDF and leaving the screen uploads nothing to Drive; I printed it uploads
      the snapshot, or reuses one already in the folder with the same SHA-256 (a test with the stand-in
      Drive: one file after two confirmed prints of the same bytes, in two separate loads).
      *Evidence: `print-export.test.mjs`, "WO-3.12: choosing a tab and letting the export finish uploads
      nothing…" (no snapshot store left in print-export.js at all); `print-record.test.mjs`, "Make the PDF
      … no Drive call", "leaving the screen with the PDF made … uploads nothing and writes nothing", and
      "two confirmed prints of the same bytes, in two separate loads (a fresh print-confirm.js and a fresh
      snapshot store), keep ONE file in Drive" (the second record names the first's snapshot, and the second
      load sent a search and no upload); `export-tab.test.mjs`, "WO-3.12: the same bytes put in two separate
      loads … leave one file" and "a match is used only when it is in the folder, not in the trash, and of
      the same size; a refused search uploads nothing". In Chrome: 0 uploads and 0 searches after the export
      and after Make the PDF; one upload at I printed it.*
- [x] A snapshot upload that fails at I printed it records nothing (`rev` unchanged) and offers Try again.
      *Evidence: `print-record.test.mjs`, "a snapshot upload that fails at I printed it records nothing (rev
      unchanged) and offers Try again": an upload answered 500 leaves the document, the stored record and the
      write count as they were; the danger callout says nothing was recorded, with a `Try again`
      (`data-print-record-retry`, a `.class-action-btn`, on WRITE_CONTROLS); a sign-in that did not finish
      and a refused search record nothing either. In Chrome: the upload refused, `rev` stayed 8, Try again
      shown; tapping it recorded the print.*
- [x] A failed preflight offers no way to print.
      *Evidence: `print-record.test.mjs`, "a failed preflight names the student and page, offers no way to
      print, and I printed it records nothing": "Example, Omar, page 5: the code did not read back." and
      "Sample, Ivy, page 3: a page after the cover holds a code…" in a ✕ danger callout; Open to print and I
      printed it hidden, `openPdf()` has nothing to open, `confirmClassPrinted()` answers null and writes
      nothing. "a stamping refusal names the student, and offers nothing to print". Not seen in Chrome: a
      real preflight failure needs a PDF whose code will not read, and every one built there passed.*
- [x] With a `block` stamp-area verdict on the chosen tab (`chosenPromptSnapshot().stampAreas.verdict`,
      WO-3.10), Make the PDF offers nothing to print and the red callout stays; `warn` and `unchecked`
      allow printing. *(Added 2026-12-18, from WO-3.10's close: until here the block is only words.)*
      *Evidence: `print-record.test.mjs`, "a `block` stamp-area verdict: Make the PDF offers nothing to
      print and the red callout stays; `warn` and `unchecked` allow printing": Make the PDF disabled with
      the line naming the corner, `makeClassPdf()` refuses (the second lock), the ✕ footprint callout still
      shown; with `warn` and `unchecked` the PDF is made and offered. In Chrome: a prompt with a filled
      square in page 1's top-right corner, checked by the real stamp-area check, showed the red callout,
      Make the PDF disabled and no Open to print.*
- [x] After printing, a printed student's id cannot be edited (WO-1.10's lock, on the Roster screen).
      *Evidence: `print-record.test.mjs`, "after printing, a printed student's id cannot be edited…": Theo,
      never printed before, is in `idsOnPaper()`, `describeIdEdit()` says locked, and `editStudentId()`
      refuses `on_paper` with nothing written. In Chrome, on the Roster screen after the print: Theo's row
      shows On paper, and his Edit id dialog opens with the id field disabled.*
- [x] The `blob:` address carries no name or id (`addresses.test.mjs`).
      *Evidence: `addresses.test.mjs` lists `shell/print-confirm.js`'s `window.open(url, '_blank')` with
      why: a `blob:` address from `URL.createObjectURL()`, the page's origin and a random id, built from no
      name or id and sent nowhere. `print-record.test.mjs`, "Open to print opens the PDF from its blob:
      address…": no student id, name, assignment id or class id in it. In Chrome the new tab's address was
      `blob:http://localhost:5178/<uuid>`, and the page's own address never changed.*
- [x] 🙋 On the laptop, on the live site: a real prompt for one real class prints on the school copier,
      duplex; every cover is on the front of its own sheet; one sheet is checked by eye against its student.
      If WO-3.9 found that a real export's pages share one `/Resources` dictionary, use a prompt of two or
      more pages and check that student's page 2 against the Doc: it prints the same. *(Added 2026-12-15,
      from WO-3.3's verdict: with shared resources the stamp's fonts land in page 2's font list too, so only
      paper shows page 2 is unchanged. Moved here from WO-4.1, which runs before WO-3.9 and has no real
      export to stamp.)*
      *Met 2026-12-21, the owner, from http://localhost:5178 on the laptop rather than the live site
      (WO-3.12 was not yet pushed; the owner accepted the localhost run): a real prompt for one real class
      printed duplex on the school copier, every cover on the front of its own sheet, one sheet checked by
      eye ("At the copier" below). The page-2 half
      does not apply: WO-3.9's step 3 answered `separate` (TESTING.md § WO-3.9, the owner, 2026-12-17), so a
      real export's pages do not share one `/Resources`.*
- [x] `node tools/test.mjs` passes, and the conformance check shows no new violation.
      *Evidence: exit 0, "all passed", 52 `ok` lines: the seam check (13 files under app/core/), the
      manifest check and 50 test files, the new `print-record.test.mjs` (30 `ok`) among them, and
      `sw.test.mjs` at `portfolios-shell-v41`. Conformance: "0 violations · 1 warning", the old
      `mockups/interface.html:96 [SHAPE-01]`.*

**At the desk** (laptop, Chrome, signed in to Google; https://portfolios.hwgteach.com after the deploy, or
http://localhost:5178 after `node tools/serve.mjs`). Reload once first, so the page runs the v41 shell. Use
a test Doc of your own on US Letter, two or three pages, nothing in the top 1.25 in of page 1, and a class.

1. On **Print cover sheets**, choose the Doc and its tab, and wait for "PDF ready". The line now says a copy
   is kept **when you confirm the sheets were printed**. In Google Drive, the **Portfolios — print
   snapshots** folder holds no new file.
2. Under **Students**, answer the no-folder question if it shows. Under **Print**, tap **Make the PDF**. The
   line says it is reading every code back; a few seconds later, "PDF ready and checked: every code reads
   back", with **Open to print** and **I printed it**.
3. Tap **Open to print**. The PDF opens in a new tab, every page there, each student's name and code on
   their first page. Its address starts `blob:`. Close it without printing. Drive's snapshots folder still
   holds no new file.
4. Tap **I printed it** (don't print this time; this is the desk check). The green callout says "Recorded:
   …". The snapshots folder now holds one PDF, the tab. On the **Roster** screen, a student who had never
   been printed shows **On paper**, and Edit id opens locked.
5. Do steps 1–4 for a second class with the same Doc and tab, without changing the Doc. The snapshots folder
   still holds one PDF for it, not two.
6. Write down what you saw, but never a student's name.

*Run by the owner, 2026-12-21, at http://localhost:5178 (service worker v41), Chrome, signed in. A two-page
test Doc and two test classes, of 30 and 24 students. Steps 1–5 all as written. Nothing reached the
snapshots folder until I printed it. The PDF opened in Chrome's PDF viewer from a `blob:` address, with no
`object-src` refusal and every page there. Each student's pages were exactly as expected: the name in the
upper left and the code in the upper right of page 1, with nothing overlapping the page content. I printed
it showed "Recorded: …" and saved one PDF. A newly printed student showed On paper, with Edit id locked. The
second class, with the same Doc and tab, still left one PDF in the folder. With an even page count, this
also ran the case the screen-level test does not (`padded` false) on a real prompt.*

**At the copier** (laptop, Chrome, on the live site, signed in; the school copier). *(🙋 line)*

1. Choose a real prompt (one page or more) and one real class, answer the no-folder question, and tap
   **Make the PDF**. Wait for "PDF ready and checked".
2. Tap **Open to print**, and print from the new tab: **two-sided (duplex)**, US Letter. The copier's
   default "Fit to printable area" is fine (WO-4.1: the reader copes).
3. At the copier: every cover sheet is on the **front** of its own sheet of paper (with an odd page count, a
   blank back follows each student). Pick one sheet and check by eye that the name and class on it are that
   student's.
4. Back in Portfolios, tap **I printed it**. The green callout says how many cover sheets were recorded.
5. Keep the stack: it is the scan Phase 4 splits and Phase 5 files. Write down what you saw, but never a
   student's name.

*Run by the owner, 2026-12-21, from http://localhost:5178 on the laptop, not the live site: WO-3.12 was not
yet pushed. Steps 1–5 worked as expected on the school copier. The 🙋 line asks for the live site; the owner
accepted this localhost run in its place, 2026-12-21, and it is ticked.*

## Phase 4 — Split & review a scan

*Goal: a scan becomes per-student sections the teacher has checked, with every page accounted for.*

### WO-4.1 — Field test on real paper

- [x] The check page reads a scanned PDF and reports hit rate, time and memory, with no name shown.
      *Evidence: headless Chromium (Playwright, from a scratch script outside the repo) on
      http://localhost:5178/spike/pdf-check/: `state: pass`, no console error. Two checks run the panel's
      own reader (`readScanPages()`, readCode() alone) and report (scan-report.js), and render the report
      into a detached element to look for names: `scan-read-class-30` (the 2-page field-test build as
      generated) "30 of 30 covers read (100 %), from 60 scanned pages … 60 pages in 4.1 s; 67 ms a page on
      average … Names shown: none", every cover on its odd page; and `scan-read-synthetic` (the class of
      three rasterised at 300 dpi as JPEG pages on grey paper, tilted 0.4°, a pen stroke on each, a ruled
      page added, Łukasz's code inked over) "2 of 3 covers read (66.7 %), from 7 scanned pages. … Missed:
      P2X9HD … Names shown: none". Then the panel itself: the downloaded build chosen in input#scanFile
      read "✓ Read 60 pages: 30 of 30 covers on the fast path.", 60 page rows ("Page 1 · K7M3QX 93 ms ·
      after Otsu · x 7.3–8.1, y 0.3–1.1 in ✓ code"); typing 812 into the Task Manager field changed the
      memory line to "Task Manager 812 MB (typed in)" and the JSON's `taskManagerMB` to 812; the panel's
      text held none of the names tried (Hương, Adeyemi, Żółć, Exampleton). A text file dropped on the
      target: "✕ That file could not be read as a PDF (InvalidPDFException …). Nothing was kept."; two files:
      "✕ 2 files were dropped. Drop the one scanned PDF." In Node, `node tools/tests/scan-report.test.mjs`,
      16 checks `ok`, among them that a QR that is not ours keeps nothing it says, and that every string
      in a report is a code, a kind, the assignment or a page size. **Memory, as measured here:** Chrome's
      `measureUserAgentSpecificMemory()` is refused to this page (it is not cross-origin isolated), so the
      report says why and takes the Task Manager figure typed in; `performance.memory` is shown per run as
      a hint (headless Chromium gave 65 MB on every page). Not yet seen on a real scan: that is the sitting.*
- [x] 🙋 The owner's sitting is done on the school copier at 300 dpi, and `docs/field-test-<date>.md`
      records it, including every miss and its cause.
      *Evidence: the owner, 2026-12-16, recorded in `docs/field-test-2026-12-16.md`. The 2-page build for
      30 fictional students, printed two-sided on regular white paper; pen on most sheets, J4R8TW folded in
      quarters, C5D9EF crumpled and flattened, D6E2FG followed by a lined sheet, E7F3GH with lines drawn
      around its code, F8G4HJ with a pen cross over its code. Scanned face-up, 300 dpi, colour, two-sided,
      one PDF (the copier's defaults bar two-sided), twice. Each scan: 62 pages, 30 of 30 covers read,
      missed: none. Departures from the steps below: printed at "Fit to printable area" (the copier's
      hidden default), which moved the codes to x 7.07–7.92, y 0.51–1.39 in and shrank them to
      0.74–0.79 in; no sticky note (the owner's choice: not used in class, feeder risk); scan B is a
      second pass at the same settings, because those are the defaults; the copier's model was not
      recorded. Task Manager memory footprint about 228 MB (scan B).*
- [x] The hit rate on the fast path is recorded against rubricPrint's 5 of 5, and qr-spec.md § 8 states the
      verdict: the symbol stands, or the owner-approved change.
      *Evidence: `docs/field-test-2026-12-16.md` § Against rubricPrint's 5 of 5: 30 of 30 on both passes,
      against rubricPrint's 5 of 5 on clean sheets. qr-spec.md § 8: "Verdict (the owner, 2026-12-16): the
      symbol stands."*
- [x] No scan or sheet image is in the repo (`git status` and a search for `.pdf` and image files outside
      `app/` and `tools/tests/fixtures/`).
      *Evidence (before the sitting): `git status --short` lists only text files (the two pdf-check files,
      spike.css, qr-spec.md, the phase file, scan-report.js, its test, the template, the brief). Every
      `.pdf`, `.png`, `.jpg`, `.jpeg` and `.tif*` in the working tree outside `.git/`, `app/` and
      `tools/tests/fixtures/`, ignored or not: only `mockups/cover-sheets-mockup.pdf`, a generated stamping
      mockup committed in the repo's first commit (fef5adb), not a scan. The synthetic scan exists only in
      the page's memory. **Re-run this after the sitting**, before committing the filled field-test file.*
- [x] `node tools/test.mjs` passes.
      *Evidence: `node tools/test.mjs` → "check-core.mjs: 8 file(s) under app/core/", every test file `ok`,
      `scan-report.test.mjs` among them, `all passed`, exit 0. Conformance: `0 violations · 1 warning` (the
      old `mockups/interface.html:96 [SHAPE-01]`), `PASS`.*

*2026-12-15, the implementer, on the laptop: Node 24.16.0 and headless Chromium. No 👤 line ticked.*
*2026-12-16, the owner, at the school copier and on the laptop's Chrome: lines 2 and 3 ticked. Line 4
re-run after the sitting: the only `.pdf` or image outside `.git/`, `app/` and `tools/tests/fixtures/`
tracked by git is `mockups/cover-sheets-mockup.pdf`; the two scans are in `data/`, ignored.
`node tools/test.mjs`: all passed.*

**The sitting (👤), in one go.** Devices: the school copier, and the laptop running Chrome at
http://localhost:5178/spike/pdf-check/. Fictional names only: the build's class is made up.

*Before school (the laptop):*

1. `node tools/serve.mjs`, open http://localhost:5178/spike/pdf-check/ in Chrome, wait for every row to
   show ✓ pass (about a minute).
2. "Field-test builds", first row, **2-page prompt, 30 students · the field-test build**: "60 pages ·
   padded: no · preflight passed · 1.36 MB". Press **Download**: `field-test-2-page-30-students.pdf`. Put it
   where the copier can print it (a USB stick, or the copier's print queue). It holds fictional names only.
3. Open the field-test record and keep it open (it was `docs/field-test-TEMPLATE.md`; the 2026-12-16
   sitting renamed it `docs/field-test-2026-12-16.md`).

*At the copier:*

4. Print the file at **actual size / 100 %** (never "Fit to page"), **two-sided, flip on long edge**, **US
   Letter**. Check: 30 sheets, a name and a code at the top of each front, the prompt's page 2 on the back.
   Write down the copier's make and model.
5. **Mark them as students would** (the marks are the test; clean sheets measure the printer). Write each
   marked sheet's **code** (third line of its name block) in the template's "What was done" table:
   - pen across the page on every sheet, as written work would be;
   - **one sheet folded** (say how, and whether the crease crosses the code);
   - **one with a sticky note near the code** (left on through the feeder);
   - **one crumpled and flattened**;
   - **one with extra lined paper behind it** (one or two sheets of lined paper, after its own sheet).
6. **Scan A:** the whole stack **face-up**, two-sided, **300 dpi**, into **one PDF**, as a teacher would.
   Write down every setting the copier shows (resolution, colour / grey / black-and-white, file type,
   "auto" anything).
7. **Scan B:** the same stack again at the copier's **default settings**, untouched. Write down what those
   defaults are.
8. Keep both PDFs in `data/` on the laptop (ignored by git), never anywhere else in the repo.

*Reading them (the laptop):*

9. Open Chrome's Task Manager (**Shift+Esc**) and find this tab.
10. Drag scan A onto **Read a scan** (or choose it). While the pages are read, watch the tab's **Memory
    footprint** and note the highest figure. When it says "✓ Read N pages: X of 30 covers on the fast
    path.", type that figure into **Memory from Chrome's Task Manager, in MB**.
11. Copy the panel's sentences (hit rate, missed, other codes, time, memory, where the codes landed, page
    sizes) into the template's scan A column. For each **missed** code, find the sheet in the stack by the
    code on its third line, and fill a row of "Every miss": the mark on it, whether the code is readable by
    eye, and the cause as far as can be seen.
12. Reload the page, and do 9–11 for scan B.
13. Fill "Where the code landed" and "Against rubricPrint's 5 of 5", then write the verdict in the owner's
    words. The verdict goes into qr-spec.md § 8 only once the owner has decided it; a change to the symbol
    is a separate, owner-approved edit to qr-spec.md and WO-3.3, before WO-3.12 prints a real class.
14. Before committing: re-run the search in Acceptance line 4, so no scan, PDF or photo of a sheet is in
    the repo.

**To re-run.** `node tools/tests/scan-report.test.mjs` to see the report's checks by name. In a browser,
as above: the rows `scan-read-class-30` and `scan-read-synthetic`, then any PDF dropped on "Read a scan";
pre#scanResult holds the report as JSON once its data-state is "done".

### WO-4.2 — Read every page: the crop first, then the deep pass

- [x] A test page shrunk to 92% about its centre, as Fit to printable area does, is read on the crop path.
      So is one shrunk to 90%, as margin.
      *Evidence: Node, `node tools/tests/read-scan.test.mjs`: "a cover shrunk to 92 % about its centre (Fit
      to printable area) is read on the crop path" and the same at 90 % (the stand-in draws the real symbol
      at the shrunk place and size, decoded by the vendored jsQR), plus one at the field test's worst
      measured landing (x 7.07, y 0.51 in, 0.74 in across). Browser, real pdf.js, headless Chrome on
      http://localhost:5178/spike/pdf-check/: `read-scan-fit-92` and `read-scan-fit-90` pass, "paths
      1:crop(K7M3QX) 2:none 3:crop(J4R8TW) 4:none 5:crop(P2X9HD) 6:none; deep-read pages []". The fixture's
      code, read alone, sits at x 7.06–7.79, y 0.72–1.45 in (92 %) and x 6.99–7.72, y 0.82–1.54 in (90 %).*
- [x] A page saved sideways (11 × 8.5 in with a rotation in the file, as the copier writes it) is read on
      the crop path.
      *Evidence: Node, "a page saved sideways (792 × 612 pt, /Rotate 90)" and "/Rotate 270" each "is read
      upright on the crop path", the crop rendered 893 × 990 px. Browser: `read-scan-sideways-90` and
      `read-scan-sideways-270` pass with three covers on the crop; the fixture pages are view 0 0 792 612
      with rotate 90 / 270 (pdf.js's own page.view and page.rotate), and the code is found at x 7.30–8.10,
      y 0.30–1.10 in. `read-scan-synthetic-fit-sideways`: WO-4.1's synthetic JPEG scan, shrunk to 92 % and
      saved sideways, also 3 of 3 on the crop, nothing deep-read.*
- [x] With `expected` met by the crop, no page is deep-read (every `path` is `crop` or `none`). With one
      cover short, only the pages the crop found nothing on are deep-read.
      *Evidence: Node, "expected met by the crop: no page is deep-read" (paths `crop none crop none crop
      none`, no 200 dpi render on any page) and "one cover short …: only the pages the crop found nothing
      on are deep-read" (200 dpi renders on pages 2, 3, 4 and 6 only, never 1 or 5, each the whole page
      at 1700 × 2200 px). Browser: every crop check reports "deep-read pages []" and 1 canvas made;
      `read-scan-deep` reports "deep-read pages [2, 3, 4, 5, 6]" with page 1 read on the crop.*
- [x] A cover fed upside down, and one whose code was moved outside the crop window, are found by the deep
      pass and marked `deep`.
      *Evidence: Node, "a cover fed upside down, and one whose code was moved outside the crop window, are
      found by the deep pass and marked deep". Browser, `read-scan-deep`: Joy's cover turned 180° and
      Łukasz's drawn 4 in lower (readCode() alone finds nothing on either), 3 expected: "1:crop(K7M3QX)
      2:none 3:deep(J4R8TW) 4:none 5:deep(P2X9HD) 6:none". The panel, driven the same way with a class of
      three and one cover upside down: "✓ Read 6 pages: 3 of 3 covers (crop 2, deep 1)."*
- [x] A make-up scan (fewer covers than expected) deep-reads only its pages with no code, and finds every
      cover on them.
      *Evidence: Node, "a make-up scan (2 covers of 5 expected) deep-reads only its pages with no code, and
      finds every cover on them" (paths `deep none crop none none`, page 3, read on the crop, never
      deep-read). Browser, `read-scan-make-up`: Joy's copy upside down then Nguyễn's, 5 expected: "1:deep
      (J4R8TW) 2:none 3:crop(K7M3QX) 4:none; deep-read pages [1, 2, 4]".*
- [x] One crop canvas and one deep canvas are created per scan, whatever its length, and every page is
      cleaned up after it's read (a test counts both).
      *Evidence: Node, with OffscreenCanvas replaced by a counting stand-in: a 3-page and a 50-page scan
      that need the deep pass each make 2 canvases, read every page once per pass and call `cleanup()` on
      every page twice (once after each read); a scan the crop satisfies makes 1; a crop canvas handed in
      is reused and only the deep one is made; a read that throws still cleans its page up and destroys
      the document. Browser, real pdf.js, `read-scan-class-30-memory`: the 60-page build, 31 expected,
      "crop 30 … deep-read 30 pages, all even … 2 canvas(es) made; every page cleaned up after each read:
      true; 60 pages in 31485 ms".*
- [x] `CROP` is unchanged (x 0.65–1.00, y 0.00–0.30): a test holds it to qr-spec.md § 4.
      *Evidence: `read-scan.test.mjs` "CROP is unchanged, x 0.65–1.00, y 0.00–0.30, and is what qr-spec.md
      § 4 says on paper": it reads the Crop window row of docs/qr-spec.md, parses its fractions, and
      compares them with `CROP` (and with the literal values; `CROP` frozen). `read-code.js`'s `CROP` line is
      untouched in the diff.*
- [x] 🙋 On the laptop, a real scan of a class at the copier's defaults is read end to end. Every cover is
      found, and the counts per path are recorded in `TESTING.md` (a re-read of a field-test scan kept in
      `data/` will do).
      *2026-12-22, run on the laptop by Claude in the Playwright-driven Chromium at the owner's request
      (steps below; only the status lines were read back, no screenshot, no code recorded). Page checks
      first: "✓ All 32 passed", no console error. Scan `data/scan_wtoomey_2026-12-16-08-11-54.pdf`:*
      - *Expected 30: "✓ Read 62 pages: 30 of 30 covers (crop 30, deep 0)." · crop 30 · deep 0 · nothing 32
        · 18.1 s · "the deep pass did not run". Pass.*
      - *Expected 31: "✓ Read 62 pages: 30 of 31 covers (crop 30, deep 0)." · crop 30 · deep 0 · nothing 32
        · 110.3 s · "The deep pass: page …" shown while it ran, over the 32 pages with nothing. Pass.*
      - *The deep pass on real paper cost about 92 s for 32 pages, about 2.9 s a page, against the ~1 s a
        page estimated from the fictional scans. For WO-4.10.*
      *Accepted by the owner, 2026-12-22.*
- [x] `node tools/test.mjs` passes, and the seam check passes.
      *Evidence: `node tools/test.mjs` → `check-core.mjs: 14 file(s) under app/core/`, every test file `ok`
      (`read-scan.test.mjs` and `sw.test.mjs` among them), `all passed`, exit 0. Conformance
      (`--skip design/`): `0 violations · 1 warning` (the old `mockups/interface.html:96`), `PASS`.*

*2026-12-21, the implementer, on the laptop. Node cannot render with pdf.js, so each line has a Node test
with a stand-in page (which draws the real symbol and decodes it with the vendored jsQR) and a browser
check on `/spike/pdf-check/` with the real pdf.js on PDFs built there with pdf-lib, read in headless Chrome
over the DevTools protocol from a scratch script outside the repo: 32 checks, `state: pass`, no console
error or exception (only Chrome's notice that `apple-mobile-web-app-capable` is deprecated, which the
page already gave). Mutations in Node, each run by hand and the file restored after: the deep pass on
every scan failed 5 checks; on every page, 5; no cleanup after a crop read, 4; a new deep canvas per page,
3; no 180° tries, 1 (the order check: in the Node test jsQR read the upside-down cover on the unturned
tries, so the turn is a second chance, not what finds it there). A deep page takes about 1 s in Chrome (the four tries at 200 dpi), so a
class scan one cover short spends about 30 s on the deep pass; WO-4.10 measures and says it.*

**At the desk (🙋), on the laptop, about 5 minutes:**

1. In a terminal in `c:\dev\portfolios`: `node tools/serve.mjs`. In Chrome open
   http://localhost:5178/spike/pdf-check/ and wait for the checks to finish ("✓ All N passed").
2. Scroll to **Read a scan end to end: the crop, then the deep pass**. Leave **Covers expected in this
   scan** at **30**.
3. In **The scanned PDF**, choose a field-test scan from `data/` (for example
   `data/scan_wtoomey_2026-12-16-08-11-54.pdf`).
4. Wait for "✓ Read 62 pages: X of 30 covers (crop C, deep D)."
5. Pass: **30 of 30 covers**. Write down the three counts from the second line under it ("Read on the crop:
   C · on the deep pass: D · nothing on any path: N") and the time on the first line, and add them here.
   C + D + N is the page count. On the field-test scans the crop alone read 30 of 30, so expect C = 30,
   D = 0 and "the deep pass did not run".
6. To see the deep pass on real paper, choose the same file again with **Covers expected** at **31**: the
   crop finds 30, one short, so every page without a code is read whole. Pass: still 30 covers, D = 0
   (there is no 31st), and the status shows "The deep pass: page …" while it runs. Note the time.
7. Nothing to clean up: the file is read in the tab and never kept. Don't copy the scan or the panel's
   codes anywhere in the repo.

**To re-run** (any computer with Node): `node tools/test.mjs`, then `node tools/tests/read-scan.test.mjs`
to see the checks by name. In a browser, as above: the rows `read-scan-fit-92`, `-fit-90`,
`-sideways-90`, `-sideways-270`, `-synthetic-fit-sideways`, `-deep`, `-make-up` and `-class-30-memory`.
pre#readResult holds the panel's result as JSON once its data-state is "done".

### WO-4.3 — The boundary rule

- [x] Every section starts at a page with a code, or is the leading section.
      *Evidence: `node tools/tests/split.test.mjs` prints 18 `ok` lines and no `FAIL`, exit 0. Every case
      goes through the test's `holds()`, which reads the page at each section's `from` with `readPayload()`
      and asserts it is `ours` (and the section's `code` is its ids), `unknown_format` or
      `unreadable_payload` (and the section's `issue` is that kind), unless the section is the leading one,
      which must be first, start at page 1, and start at no code. It also asserts no later page inside a
      section carries such a code. Cases: the plain rule, a 1-page and a 9-page section, a mixed-assignment
      stack, no codes at all, an empty scan, leading pages, a code on every page, a code on the last page,
      and 2,000 seeded random scans of 0–60 pages.*
- [x] `not_ours` never starts a section; `unknown_format` and `unreadable_payload` always do, marked.
      *Evidence: `split.test.mjs`: a pasted web-address QR mid-section and before the first cover starts
      nothing, nor do `pf1|…`, a leading space, `''` and `hello`; `PF2|…`, `PF2`, `PF`, `PF10|…` and
      `PF1:…` each start a section `{ code: null, issue: 'unknown_format' }` that keeps the following pages
      from the previous student; a third `|`, an empty field, one `|`, a space, a 25-byte id and a trailing
      newline each start one marked `unreadable_payload`; one before the first cover is its own section
      after the leading one. Mutation check (run by hand, file restored after): making `not_ours` start a
      section failed 4 checks; making the two quarantine kinds start nothing failed 6.*
- [x] No page is in two sections, and no page is in none (the test sums them).
      *Evidence: `holds()` counts each page's sections one by one (every page exactly 1), sums
      `to - from + 1` over the sections against the scan's length, and checks the sections run from page 1
      with each starting at the previous `to + 1`; on every case above, the 210-page scan (30 students on a
      7-page assignment, lined paper added, pasted QRs, a `PF2` sheet, a broken code, two leading pages:
      30 coded sections in roster order, issues `leading_pages`, `unknown_format`, `unreadable_payload`,
      sum 210), and the 2,000 random scans.*
- [x] `split.js` imports only inside `app/core/logic/`, and the seam check passes.
      *Evidence: `split.js` imports only `./payload.js` (a check in `split.test.mjs`).
      `node tools/check-core.mjs` → `check-core: ok, 10 file(s) under app/core/, nothing reaches outside the
      core`, exit 0.*
- [x] `node tools/test.mjs` passes.
      *Evidence: `check-core.mjs: 10 file(s) under app/core/`, every test file `ok`, `split.test.mjs` and
      `sw.test.mjs` among them, `all passed`, exit 0. Conformance (`--skip design/`): `0 violations ·
      1 warning`, `PASS`.*

*2026-12-16, the implementer, on the laptop. Nothing here has a screen or reads a page, so every line is a
Node check and there is no 👤 line. `results` is one entry per page, the decoded text or `null` (from
WO-4.2's `readScan()`, `pages.map((p) => p.text)`); `from` and `to` are 1-based page numbers. Two codes for
the same student in a row stay two sections with no issue of the split's own: `duplicate_code` is
WO-4.5's to name.*

**To re-run** (any computer with Node): `node tools/test.mjs`, then `node tools/tests/split.test.mjs` to
see the checks by name. Pass: none prints `FAIL`.

### WO-4.4 — Every page kept, blanks labelled

**The threshold** (`app/core/logic/blank.js`): a page looks blank when **under 0.5 %** of it is darker
than **grey 192**, on the whole page drawn at **50 dpi**. Chosen from the two field-test scans, whose pages
are: 30 covers (stamp, code, two printed lines; two with pen drawn round the code), 30 duplex backs (the
prompt's page 2: two printed lines, nothing written; checked by eye on a 40 dpi contact sheet kept outside
the repo and since deleted), one lined sheet written on in pencil (page 15) and its blank side (page 16,
blue rules only). Ink below grey 192 at 50 dpi, scan A / scan B:

| Pages | Scan A | Scan B |
|---|---|---|
| The 30 printed backs (even pages but 16) | 0.269–0.301 % | 0.271–0.301 % |
| The lined sheet's blank side (page 16) | 0.001 % | 0.002 % |
| The 30 covers (odd pages but 15) | 0.761–0.900 % | 0.772–0.937 % |
| The pencil page (page 15) | 1.099 % | 1.111 % |

Why these numbers: below grey 160 the pencil page counted 0.07 %, less than a printed back (0.17–0.22 %),
so a darker cut would call a page of pencil writing blank; at 24 and 36 dpi pencil averages away into the
paper (0.12–0.19 % below 192); at 100 dpi the lined sheet's blue rules start to count (0.13–0.18 %). So
"blank" here means nothing written and at most a few printed lines; a prompt page with more print stays
unlabelled even when nothing is written on it, which is the safe way round.

- [x] On the field-test scan, the duplex backs are labelled blank and the marked pages are not; misses are
      recorded with the threshold in `TESTING.md`.
      *Evidence: 2026-12-22, headless Chrome on the laptop driven over the DevTools protocol from a
      scratch script outside the repo, on http://localhost:5178/spike/pdf-check/, the panel "Read a scan
      end to end" with Covers expected 30; only counts, page numbers and ink figures were read back.*
      - *`data/scan_wtoomey_2026-12-16-08-11-54.pdf`: "✓ Read 62 pages: 30 of 30 covers (crop 30, deep
        0), 0 seen, not read; 31 labelled blank." Labelled blank: pages 2, 4, 6, … 62, every even page
        (the 30 printed backs and the lined sheet's blank side, page 16); no odd page (no cover, not the
        pencil page 15). 6.9 s.*
      - *`data/scan_wtoomey_2026-12-16-08-31-22.pdf`: the same, 31 labelled blank, every even page and no
        odd one. 6.2 s.*
      - *The owner's run, 2026-12-22, accepted by the owner in place of a desk run: Playwright's Chrome
        on the laptop, the same page and panel, the check page first "✓ All 34 passed."; only page
        numbers, badges and ink figures read back. Scan A: "✓ Read 62 pages: 30 of 30 covers (crop 30,
        deep 0), 0 seen, not read; 31 labelled blank.", every even page badged blank, no odd page, page
        15 not blank (1.10 %); backs 0–0.30 %, odd pages 0.76–1.10 %. Scan B: the same line, the same
        badges, page 15 1.11 %, odd pages 0.77–1.11 %. Misses: none.*
      - *Misses: **none** on either scan at the threshold above. The margins are not wide: the highest
        back is 0.30 % and the lowest cover 0.76 %, either side of 0.5 %. Not seen here but worth
        knowing: a page whose only ink is a code (about half of a 0.80 in square, roughly 0.3 % of the
        page, estimated) would be labelled blank; a real cover also carries the name block and the
        prompt. A label is only a label: it changes no section.*
      - *Browser check `blank-labels-class-30` (34 checks, all pass, no console message): the generated
        2-page build, 60 pages: "looks blank: 30; mislabelled pages []", the backs 0.36 %, the covers
        0.92–1.05 %; the 1-page build, its 30 padding blanks 0.00 %, "mislabelled pages []".*
- [x] The page count of every section is the same with blank detection on or off (a test).
      *Evidence: `node tools/tests/blank.test.mjs`: "the page count of every section is the same with
      blank detection on or off (2,000 random scans of 0–60 pages, seeded)": each scan cut by
      `splitPages()`, then `labelBlanks()` with random labels and with `null` (off): the same `from`,
      `to`, `code` and `issue`, `perPage` one entry per page in both, every page of the scan in a section
      in both, and `classify()` giving the same `pages`, status, reasons and flags on or off. Also "a
      class of 30 with a blank back after every cover, and a blank cover": 30 sections of 2, all ready,
      60 pages, identical on and off. In the browser, `blank-labels-class-30`: "30 sections, 60 pages in
      them, the same with labels on and off: true". Mutation (run by hand, file restored and checked with
      `diff`): `labelBlanks()` leaving blank pages out of `perPage` failed 6 checks.*
- [x] No code path drops or skips a blank page (a grep for any filter on `blank`).
      *Evidence: the grep is a test, `blank.test.mjs` "no code path drops or skips a blank page": every
      `.js` / `.mjs` under `app/` but `vendor/`, comments stripped, each line naming a blank whose own
      line or the one before has `.filter(`, `.splice(`, `.slice(`, `.shift(`, `.pop(`, `continue`,
      `break`, `delete`, `.remove(`, `.delete(`, `.findIndex(` or `exclude`. It finds 9 lines, each listed
      in the test with why: 2 in `app/shell/roster-csv.js` (a blank CSV row, not a page) and 7 in
      `app/spike/pdf-check/pdf-check.js` (counting labelled pages and renders for the report). None in
      `app/core/`. A line not on the list fails the test, and so does a listed line that no longer
      exists; "the grep would catch a page dropped for looking blank" plants three drops and finds each.
      Also: `blank.js` imports nothing, and neither `split.js` nor `quarantine.js` imports it or reads a
      page's `.blank`, so a blank never starts or ends a section.*
- [x] `node tools/test.mjs` passes.
      *Evidence: `node tools/test.mjs` → every test file `ok`, `blank.test.mjs`, `read-scan.test.mjs`,
      `quarantine.test.mjs`, `split.test.mjs` and `sw.test.mjs` among them, `all passed`. Conformance
      (`--skip design/`): `0 violations · 1 warning` (the old `mockups/interface.html:96`), `PASS`.*

*2026-12-22, the implementer, on the laptop. There was no thumbnail in `read-scan.js` to take the
histogram from (the crop pass drew only the top-right crop), so each page is now also drawn whole at
50 dpi, on the crop pass, from the page already open and before `page.cleanup()`, into one more canvas
reused for the scan: a scan makes the crop and grey-level canvases, and the deep one only if the deep pass
runs. Cost, same tab, scan A three times each: the crop alone (WO-4.1's panel) 6.2, 5.8, 5.6 s; the crop
and the grey levels 6.5, 6.5, 6.2 s, about 5–12 ms a page. Sections carry `perPage: [{ page },
{ page, blank: true }, …]` (`labelBlanks()` in blank.js, run after `splitPages()`), and `classify()`
copies it through without reading it. Nothing on a screen yet: the review's labels are WO-4.7's.*

**At the desk (🙋, optional), on the laptop, about 3 minutes:**

1. In a terminal in `c:\dev\portfolios`: `node tools/serve.mjs`. In Chrome open
   http://localhost:5178/spike/pdf-check/ and wait for "✓ All N passed" (`blank-labels-class-30` is among
   them). If a check fails on the first load, reload once: the old service worker may still be serving the
   previous `read-scan.js`.
2. Scroll to **Read a scan end to end**. Leave **Covers expected in this scan** at **30**.
3. In **The scanned PDF**, choose `data/scan_wtoomey_2026-12-16-08-11-54.pdf`.
4. Wait for "✓ Read 62 pages: 30 of 30 covers (crop 30, deep 0), 0 seen, not read; 31 labelled blank."
5. Pass: **31 labelled blank**, and in the list every even page has a grey **blank** badge and no odd page
   does. Each row shows its ink under the page number; a back reads about 0.27–0.30 %, a cover 0.76–0.94 %.
   If a page is labelled wrongly, write "page n, ink x %, what is on it" here (never whose it is).
6. Optionally the same with `data/scan_wtoomey_2026-12-16-08-31-22.pdf`.
7. Nothing to clean up: the file is read in the tab and never kept.

**To re-run** (any computer with Node): `node tools/test.mjs`, then `node tools/tests/blank.test.mjs` and
`read-scan.test.mjs` to see the checks by name. In a browser, the row `blank-labels-class-30`.

### WO-4.5 — Quarantine, don't refuse

- [x] Each reason has a test, and the tests pass. *(Revised and re-verified 2026-12-16.)*
      *Evidence: `node tools/tests/quarantine.test.mjs` prints 22 `ok` lines and no `FAIL`, exit 0. One
      check per reason: `leading_pages`, `unknown_format` and `unreadable_payload` (hand-made sections, and
      a scan put through `splitPages()`), `unknown_student`, `unknown_assignment`, `duplicate_code` (both
      held; the same student on two assignments is not one), `suspicious_length` short (firm), padded,
      newest print, `may_hold_missing` (soft, ready, naming the missing student), an absent student next
      to a long writer (nothing held), and `no_folder` (`null`, absent and
      `''`). Several reasons on one section: all kept in `REASONS` order, the first is `reason`.
      Mutation checks, run by hand and the file restored after: reading "unknown" off the class rosters
      failed 5 checks; holding the soft flag 4; counting a padded copy as `pages + 1` 2; holding a long
      section with no missing neighbour 3; choosing the oldest print 1; never marking a duplicate 2.*
- [x] A dropped student's sheet is `ready`, not `unknown_student`.
      *Evidence: `quarantine.test.mjs`, "a dropped student's late work is ready": `D6E2FG` is in
      `students` and on no class's `roster`; their section is `ready` with no reasons.*
- [x] An absent student (no code in the scan) holds nothing back: every other section is ready.
      *Evidence: `quarantine.test.mjs`, "a class of 30 with one absent student": 30 printed a 7-page padded
      assignment, `ST0012` has no cover in the scan, nine added a page of lined paper and one added three;
      put through `splitPages()` and `classify()`: 29 sections, 29 `ready`, 0 `unresolved`, the ten long
      ones flagged `longer_than_norm` and still ready, every page in a section.*
- [x] A section short of its printed page count is unresolved; one longer than the class norm is ready with
      a soft flag, and one long enough to hold a missing classmate is ready with `may_hold_missing` and
      their name. *(Revised 2026-12-16 from "unless it swallowed a missing neighbour", which held it; re-verified
      2026-12-16.)*
      *Evidence: `quarantine.test.mjs`: 3 pages against a 4-page print is `suspicious_length`, 4 and 6 are
      ready; 5 pages against a norm of 2 with every printed classmate present is `ready` with
      `flags: ['longer_than_norm']`; 6 pages against a norm of 2 with a printed classmate missing is
      `ready`, `flags: ['longer_than_norm', 'may_hold_missing']`, `swallowed: ['J4R8TW']`; a class of 30
      with `ST0005` absent and `ST0004` at 9 pages against 4 holds nothing; a missing student of another
      class, or a section under 2 x the norm, gets no `may_hold_missing`.*
- [x] `quarantine.js` imports only inside `app/core/logic/`, and `node tools/test.mjs` passes.
      *Evidence: `quarantine.js` imports nothing (a check in `quarantine.test.mjs`).
      `node tools/check-core.mjs` → `check-core: ok, 11 file(s) under app/core/, nothing reaches outside
      the core`. `node tools/test.mjs` → every file `ok`, `quarantine.test.mjs` and `sw.test.mjs` among
      them, `all passed`, exit 0. Conformance (`--skip design/`): `0 violations · 1 warning`, `PASS`.*

*2026-12-16, the implementer, on the laptop. Nothing here has a screen or reads a page, so every line is a
Node check and there is no 👤 line. `classify(sections, roster, assignments, prints)` takes `splitPages()`'s
sections, the roster snapshot, the shell's `[{ id, title }]` and the block's `prints`, and returns each
section with `status`, `reasons`, `reason` (unresolved only), `flags`, `printed`, `norm` and, on a
`may_hold_missing` section, `swallowed`. The norm is the upper median of the assignment's coded sections in the
scan, from 3 of them; a padded copy's minimum is `pages`; the newest print is chosen by `at`.*

**To re-run** (any computer with Node): `node tools/test.mjs`, then `node tools/tests/quarantine.test.mjs`
to see the checks by name. Pass: none prints `FAIL`.

### WO-4.12 — A cover seen but not read

- [x] A cover whose code's data is defaced but whose three finder squares are intact comes back
      `path: 'seen'` with `text` null. A page with no code at all comes back `none`, and a decoded cover
      keeps `crop` or `deep`.
      *Evidence: Node, `node tools/tests/read-scan.test.mjs`: "a cover whose code's data is defaced but
      whose three finder squares are intact comes back seen, with text null" (two defacings: every module
      but the finder squares rubbed out, and a cross of tape over rows and columns 9–19; paths `crop none
      seen none crop none`, `{ page: 3, text: null, path: 'seen' }`), the same upside down and shrunk to
      the field test's landing, and "a decoded cover keeps crop or deep beside a seen one" (`crop none deep
      none seen none`). `node tools/tests/finders.test.mjs`: three defacings, each checked to be
      undecodable by the vendored jsQR, are seen; one or two squares, three in a line, at a wide angle,
      with unequal sides, of mixed sizes, too close or too far apart for any QR version, and seeded pages
      of handwriting on lined paper are not. Browser, real pdf.js, headless Chrome on
      http://localhost:5178/spike/pdf-check/: `read-scan-seen` passes, "3 expected: paths 1:crop(K7M3QX)
      2:none 3:seen 4:none 5:crop(P2X9HD) 6:none".*
- [x] `seen` is reported only by the deep pass: with `expected` met by the crop, no page is `seen`.
      *Evidence: Node, "seen is reported only by the deep pass: with expected met by the crop, a defaced
      cover is none" (expected 2 on the scan above: `crop none none none crop none`, no 200 dpi render;
      expected 0: `none`). Browser, `read-scan-seen`, the same PDF with 2 expected: "paths 1:crop(K7M3QX)
      2:none 3:none 4:none 5:crop(P2X9HD) 6:none; deep-read pages []".*
- [x] `splitPages` starts a `cover_unread` section at a seen page, and the pages after it stay in that
      section. `classify()` holds it, never ready. The pages still balance: in `quarantine.test.mjs`, every
      page is in exactly one section and ready + unresolved = scanned. *(Revised 2026-12-22 from
      "`tally()` still balances", which moved to WO-4.6.)*
      *Evidence: `split.test.mjs` "a page seen but not read starts a cover_unread section, and the pages
      after it stay in it" (`[cover, null, {seen}, null, null, cover, null]` → 1–2, 3–5 `cover_unread`,
      6–7; also on page 1, after leading pages, on the last page, two in a row), and the 2,000 seeded
      random scans now include seen pages. `quarantine.test.mjs`: the section is `unresolved`, `reasons:
      ['cover_unread']`, whatever the roster and prints; a class of 30 with one cover seen gives 29 ready
      and the seen section held, the student before it not long. **`tally()` does not exist yet**: it is
      WO-4.6's. In its place `quarantine.test.mjs`'s `balances()` checks what WO-4.6 says `tally()` will:
      every page in exactly one section, and ready + unresolved = scanned (6 + 2 = 8 on the small scan,
      87 + 3 = 90 on the class of 30). Left unticked for the verifier to judge whether that stands in for
      `tally()`.*
- [x] 🙋 On the field-test scan, the work pages give no `seen`, or each one that does is listed in
      `TESTING.md` with what the page shows.
      *2026-12-22, the implementer, headless Chrome on the laptop, the panel below with Covers expected
      31, so the deep pass read every page the crop found nothing on. Only counts and page numbers were
      read back, no code and no image:*
      - *`data/scan_wtoomey_2026-12-16-08-11-54.pdf`: "✓ Read 62 pages: 30 of 31 covers (crop 30, deep
        0), 0 seen, not read." · seen 0 · nothing 32 · 69.3 s.*
      - *`data/scan_wtoomey_2026-12-16-08-31-22.pdf`: "✓ Read 62 pages: 30 of 31 covers (crop 30, deep
        0), 0 seen, not read." · seen 0 · nothing 32 · 63.5 s.*
      - *And the other way round, to show the detector works on real paper: every page of both scans
        rendered at 200 dpi, Otsu, then `seesCode()` (a scratch script outside the repo). On each scan
        the 30 covers (all decodable) were all seen, and the 32 work pages none; `seesCode()` took 13–14
        ms a page on average, 44 ms at most.*
      *For the owner to confirm at the desk (steps below).*
      *2026-12-22, Claude at the owner's request, on the laptop, Playwright's Chrome, the steps below
      (the checks took a while on the first load; after one reload "✓ All 33 passed"). Covers expected 31.
      Only counts were read back, no code, name or image:*
      - *`…08-11-54.pdf`: "✓ Read 62 pages: 30 of 31 covers (crop 30, deep 0), 0 seen, not read." ·
        "seen, not read: 0 · nothing on any path: 32" · no ⚠ badge.*
      - *`…08-31-22.pdf`: the same, 0 seen, no ⚠ badge, 34.9 s.*
- [x] `node tools/test.mjs` passes, and the seam check passes.
      *Evidence: `node tools/test.mjs` → `check-core.mjs: 15 file(s) under app/core/` (finders.js is the
      new one), every test file `ok`, `finders.test.mjs`, `read-scan.test.mjs`, `split.test.mjs`,
      `quarantine.test.mjs` and `sw.test.mjs` among them, `all passed`, exit 0. Conformance
      (`--skip design/`): `0 violations · 1 warning` (the old `mockups/interface.html:96`), `PASS`.*

*2026-12-22, the implementer, on the laptop. The detector is `app/core/pdf/finders.js`, no library: each
row's runs searched for 1 : 1 : 3 : 1 : 1, confirmed down the column and across again, two rows to a
square, three squares in an L (modules within 1.5 ×, sides within 1.3 ×, a corner within about 15° of
square, sides 12–180 modules, which is every QR version). It runs only on a deep-pass page that decoded
nothing, on the Otsu pixels the deep pass already has: no render, canvas or jsQR call is added (a Node
check counts them), and it costs about 7–16 ms on a 1700 × 2200 page in Node. The browser checks, 33, all
pass, with no console error. Mutations in Node, each file restored after and checked with `diff`:
`seesCode()` always false failed 7 checks in finders.test.mjs and 4 in read-scan.test.mjs; no
right-angle test, 1; the reader dropping `seen` for `none`, 4; a seen page starting nothing, 4 in
split.test.mjs and 2 in quarantine.test.mjs; quarantine.js not knowing `cover_unread`, 3. A quorum of 1
row in place of 2 failed none: no drawn case tells them apart.*

**At the desk (🙋), on the laptop, about 5 minutes:**

1. In a terminal in `c:\dev\portfolios`: `node tools/serve.mjs`. In Chrome open
   http://localhost:5178/spike/pdf-check/ and wait for the checks to finish ("✓ All N passed";
   `read-scan-seen` is among them). If a check fails on the first load, reload once: the old service
   worker may still be serving the previous `read-scan.js`.
2. Scroll to **Read a scan end to end: the crop, then the deep pass**. Set **Covers expected in this
   scan** to **31**, one more than the field test printed, so the deep pass reads every page without a
   code, which is where a `seen` could come from.
3. In **The scanned PDF**, choose `data/scan_wtoomey_2026-12-16-08-11-54.pdf`.
4. Wait (about a minute) for "✓ Read 62 pages: 30 of 31 covers (crop 30, deep 0), S seen, not read."
   The second line under it reads "Read on the crop: 30 · on the deep pass: 0 · seen, not read: S ·
   nothing on any path: N".
5. Pass: **S is 0**. If it is not, each seen page has a yellow "⚠ seen, not read" badge in the list
   below; look at that page of the scan and add it here as "page n: what the page shows" (a drawing, a
   grid, a printed figure), never whose it is.
6. Optionally the same with `data/scan_wtoomey_2026-12-16-08-31-22.pdf`.
7. Nothing to clean up: the file is read in the tab and never kept.

**To re-run** (any computer with Node): `node tools/test.mjs`, then `node tools/tests/finders.test.mjs`,
`read-scan.test.mjs`, `split.test.mjs` and `quarantine.test.mjs` to see the checks by name. In a browser,
the row `read-scan-seen` on `/spike/pdf-check/`.

### WO-4.7 — The review screen

*What a test shows now, and what waits for the owner.* The File screen (`app/shell/file.js`) and its
review (`app/shell/file-review.js`), file naming (`app/core/logic/naming.js`) and read-scan.js's
`onThumbnail` were checked in Node (`tools/tests/file-review.test.mjs`, 14 `ok`; `naming.test.mjs`, 10
`ok`; `read-scan.test.mjs`, two new checks), on a stand-in page with `readScan()` stood in by what it answers
for the fixture's pages. Then end to end in headless Chrome 159 at http://localhost:5178 over the DevTools
protocol (the implementer, 2026-12-22): the fixture backup restored through Settings, the fixture PDF
chosen on the File screen and read by the **real** pdf.js and jsQR, at 1280 px and at 390 px with touch.
The fixture is `data/samples/portfolios-2024-2025-review-30-backup.json` and the PDF
`node tools/make-review-scan.mjs` makes from it into `data/` (fictional, not committed).

- [x] A 30-student scan with one leading page and one unreadable code shows 28 ready sections, 2 unresolved
      ones first, each with its page range and reason.
      *Evidence: `file-review.test.mjs`, "a 30-student scan with one leading page and one unreadable
      code…": the fixture's plan (30 printed; the first student's cover missing, so their page 2 leads; the
      15th student's code `PF1|<id>`) gives 30 rows, 28 ready and 2 unresolved, the 2 first: "Pages before
      the first cover", "Page 1 · 1 page", ✕ No cover, "Held: these pages come before the first cover
      sheet…"; and "Cover sheet not read", "Pages 29–30 · 2 pages", ✕ Unreadable code, "Held: the code on
      page 29 was found but is not a whole Portfolios code…". In Chrome, the real PDF (60 pages, read in 44
      s, the deep pass running because 29 covers were found of 30 expected): stats "60 Pages scanned, 28
      Ready, 2 Unresolved, 30 Blank, kept", the same two rows first with the same range and reason, then
      the 28 ready ones by name, Acacia to Walnut. A mutation (ready first) fails 4 checks.*
- [x] Each section shows its thumbnails, file name and flags; a short section's flag reads as firm, a long
      one's as soft.
      *Evidence: `file-review.test.mjs`, "each section shows its thumbnails…" (one thumbnail a page,
      labelled `Page n` or `Page n, blank`, a Blank badge under each blank page; "File name: Unit 3-4 -
      Sample essay - Alder, Bram.pdf", or "No file name: nobody's sheet yet." on a held one; one line per
      flag) and "a long section's flag reads as soft… a short one's as firm…": the 7th student's 3 pages are
      ready with ⚠ Long (gold, `badge-warn`), "Not held: 3 pages, more than the 2 most sections have in
      this scan…"; in the `--short` plan the 21st student's 1 page is held, among the unresolved, with ✕
      Short (red, `badge-bad`), "Held: 1 page, fewer than the 2 printed…", and no Confirm. A mutation
      (soft flags made firm) fails it. In Chrome: every row has its canvases (80 × 104 px, copied from
      readScan's 50 dpi drawing; the covers' show ink), 30 Blank labels, and Hazel, Gwen reads "⚠ Long Not
      held: 3 pages…". The short case was not run in Chrome.*
- [x] Reviewing writes nothing (`rev` unchanged) and makes no request to Google (the network panel).
      *Evidence: `file-review.test.mjs`: the year document is deep-frozen and unchanged after reading,
      confirming one and Confirm all ready, the store has no `update()`, and a counting `fetch` saw 0 calls;
      file.js and file-review.js import nothing from `app/google/`, auth.js, picker.js or store.js, and
      call no `.update(`, `fetch(`, storage or address. In Chrome: `store.getDoc().rev` 4 before reading
      and 4 after the review, Confirm and Confirm all ready (and 1.5 s for any save), `hasUnsaved()` false;
      IndexedDB's stored 2024-2025 record at `rev` 4. Every request from choosing the file to the end,
      taken from the DevTools protocol's Network domain (the network panel's source): 7 GETs, all
      `http://localhost:5178/vendor/…` (pdf-lib, fontkit, jsQR, pdf.js and its worker, the two fonts), none
      to Google or anywhere else.* 👤 The owner's own look at the network panel is in "At the desk" below.
- [x] `naming.js` is Node-tested, including a name with `/` and `:`.
      *Evidence: `node tools/tests/naming.test.mjs`, 10 `ok`: "a name and a title with / and : are written
      with neither": `{ first: 'Ana/Maria', last: 'Ex:ample' }` and "Unit 3/4: Sample essay" give "Unit 3-4
      - Sample essay - Ex -ample, Ana-Maria.pdf"; every character Windows refuses; control characters,
      spaces and a trailing dot; accents and apostrophes kept; an empty part left out; the suffix; never an
      id. Mutating `:`'s replacement fails 2 checks.*
- [x] `node tools/test.mjs` passes, and the conformance check shows no new violation.
      *Evidence: `node tools/test.mjs` → every file `ok`, `all passed`. `node
      c:/dev/edu-style-guide/tools/conformance.mjs c:/dev/portfolios --skip design/` → `0 violations · 1
      warning` (the mockup's, as before), `PASS`. At 390 px with touch in Chrome: `(pointer: coarse)`
      matches; Confirm 76 × 44, Confirm all ready 127 × 44, the file input 312 × 44; the page 390 px wide,
      no sideways scroll.*

**At the desk (🙋), on the laptop, about 5 minutes:**

1. In a terminal in `c:\dev\portfolios`: `node tools/make-review-scan.mjs`, then `node tools/serve.mjs`.
   Open http://localhost:5178/ in Chrome. (Reload once if an older shell shows: the service worker moves
   to v45.)
2. Settings (the gear) → restore `data/samples/portfolios-2024-2025-review-30-backup.json`. It opens the
   year 2024-2025, which no real class is in. Close Settings.
3. Choose the class tab **Sample Review Block**, then **File a scan**. Open DevTools → Network, tick
   *Preserve log*, clear it.
4. Drag `data/review-30-scan.pdf` onto the dashed box (it turns indigo), or choose it. The line under it
   counts pages, then says the pages with no code are read whole; it takes under a minute.
5. Pass: the counts read 57 / 3 / 60 / 30 (pages ready, unresolved, scanned, blank: since WO-4.6 every
   tile counts pages); the first two rows are *Pages before the first cover* (Page 1)
   and *Cover sheet not read* (Pages 29–30), each red ✕ with its reason; then 28 names A to Z, each with
   its file name (`Unit 3-4 - Sample essay - …pdf`) and two thumbnails, the second labelled Blank;
   *Hazel, Gwen* has three pages and a gold ⚠ Long "Not held" line.
6. Tap Confirm on one, then Confirm all ready. Pass: every row ticked, the button greyed.
7. Pass: the Network panel shows only `localhost:5178/vendor/…` files, nothing from google.com or
   googleapis.com; and the save chip in the header never showed *Saving*.
8. Optional: `node tools/make-review-scan.mjs --short` and drop `data/review-30-scan-short.pdf`: 27 ready
   and 3 held; the third held row is *Poplar, Uma*, with a red ✕ Short "Held: 1 page, fewer than the 2
   printed".
9. Switch the year back to your own (the year button). The two PDFs in `data/` can be deleted.

**To re-run** (any computer with Node): `node tools/test.mjs`, then `node tools/tests/file-review.test.mjs`
and `naming.test.mjs` to see the checks by name.

### WO-4.6 — The arithmetic on screen

*What a test shows now, and what waits for the owner.* `tally(sections, scanned)` in
`app/core/logic/tally.js` was checked in Node (`tools/tests/tally.test.mjs`, 13 `ok`), and the line on the
review, through `file-review.js` `reviewOf()` and `file.js` `paintFile()`, in
`tools/tests/file-review.test.mjs` (3 new checks, 17 `ok`). Then in headless Chrome 159 at
http://localhost:5178 over the DevTools protocol (the implementer, 2026-12-22): the WO-4.7 fixture backup
restored through Settings, and both fixture PDFs chosen on the File screen and read by the real pdf.js and
jsQR, at 1280 px and at 390 px with touch. **The tiles changed with this work order**: they were pages
scanned / sections ready / sections unresolved / blank pages; every tile is now a count of pages, in the
sum's order (pages ready, pages unresolved, pages scanned, blank kept), and the sections are counted only in
words, on the line over the list. WO-4.7's step 5 above, which read "60 / 28 / 2 / 30", now reads 57 / 3 / 60 / 30.

- [x] The sum shows on every review, and matches the scan's page count.
      *Evidence: `file-review.test.mjs`, "the sum shows on every review and matches the scan's page
      count…": the 30-student fixture reads "57 pages ready + 3 unresolved = 60 scanned" (the leading page,
      and the unreadable code's 2 pages, held), its short variant "55 pages ready + 4 unresolved = 59
      scanned", and a 1-page scan "0 pages ready + 1 unresolved = 1 scanned"; each time `scanned` is the
      scan's own page count, the review is shown, and the read's announcement carries the same words.
      `tally()` is handed the PDF's page count (`pages.length`), not the last page of the sections, so a
      page lost at the end would throw. In Chrome: `review-30-scan.pdf` (60 pages, as
      `make-review-scan.mjs` wrote it) → "57 pages ready + 3 unresolved = 60 scanned", over the tiles 57
      Pages ready / 3 Pages unresolved / 60 Pages scanned / 30 Blank, kept, 14px 600 `tabular-nums`; the
      live region "Read 60 pages: 57 pages ready + 3 unresolved = 60 scanned. 28 sections ready, 2 held.";
      `review-30-scan-short.pdf` (59 pages) → "55 pages ready + 4 unresolved = 59 scanned". At 390 px with
      touch the line fits (342 px, one line) and the page does not scroll sideways (scrollWidth 390). The
      line is first in the review and on every one; it is not pinned to the screen, so it scrolls away
      with the list on a long review (see the result's decisions).*
- [x] After any split, assignment, exclusion or merge (WO-4.8), or a keep-both (WO-4.14), it is recomputed and
      still balances. *(Reworded 2026-12-22 when WO-4.13 was deferred to Ship 2, as WO-4.13 said it would
      be; moves and undo are checked in WO-4.13’s own Acceptance. This copy brought in line with the work
      order 2026-12-23.)*
      *Evidence: WO-4.8-verdict.md line 1 (`review.test.mjs` calls `tally()` after every operation), and
      WO-4.14-verdict.md’s browser run, 55 + 7 = 62 to 59 + 3 = 62 and back.*
- [x] A test shows `tally()` throws if a page is missing or doubled.
      *Evidence: `tally.test.mjs`, "a page missing throws, naming the page…" (page 3 lost in the middle,
      page 1 at the start, page 5 at the end of a 5-page scan, a scan with pages and no sections) and "a page
      doubled throws, naming the page…" (two sections overlapping on page 3; one section given twice; a page
      doubled and another lost that together sum right, still caught by page); "a section past the end of
      the scan throws". Each is a plain `Error` (a bug, core-contract.md § 4) whose words name pages and
      counts only, never a student: "pages do not add up: page 3 is in no section (4 ready + 0 unresolved =
      4, not the 5 pages scanned). This is a bug, not a paper problem." On the screen
      (`file-review.test.mjs`, "if the pages ever do not add up…"): a scan whose PDF claims one page more
      than its sections hold has its review withheld and the danger callout in its place, "This scan cannot
      be reviewed, because Portfolios lost count of its pages: pages do not add up: page 61 is in no
      section…"; drawn again once it adds up.*
- [x] With a `cover_unread` section held (WO-4.12), `tally()` counts its pages as unresolved and still
      balances. *(Added 2026-12-22, moved from WO-4.12; `tally()` may replace `quarantine.test.mjs`'s
      `balances()` helper.)*
      *Evidence: `tally.test.mjs`, "a cover_unread section held (WO-4.12)…": a class of 30 on a 3-page
      assignment with ST0012's cover seen but not read → its pages 37–39 `unresolved`, `cover_unread`, and
      `tally()` = { scanned 90, ready 87, unresolved 3 }; a scan of only a seen page and its pages → 0 + 4 =
      4. `quarantine.test.mjs`'s `balances()` is gone; its three uses call `tally()` (8 = 6 + 2, 90 = 87 +
      3, and the missed-cover scan 90 = 90 + 0). Also "every split of 2,000 seeded random scans balances
      after classify()", covers, seen pages, broken and unknown codes mixed.*
- [x] `node tools/test.mjs` passes.
      *Evidence: `node tools/test.mjs` → every file `ok`, `tally.test.mjs` among them, `all passed`, exit 0.
      `node c:/dev/edu-style-guide/tools/conformance.mjs c:/dev/portfolios --skip design/` → `0 violations
      · 1 warning` (the mockup's, as before), `PASS`.*

**At the desk (🙋), on the laptop, about 5 minutes** (WO-4.7's steps 1–4 first, if its PDFs are not in
`data/`):

1. In a terminal in `c:\dev\portfolios`: `node tools/make-review-scan.mjs`, then `node tools/serve.mjs`.
   Open http://localhost:5178/ in Chrome. Reload once if an older shell shows: the service worker moves to
   v46.
2. Settings (the gear) → restore `data/samples/portfolios-2024-2025-review-30-backup.json`; close Settings;
   choose **Sample Review Block**, then **File a scan**.
3. Drop `data/review-30-scan.pdf` on the dashed box. Pass: once read, the line over the tiles reads
   **57 pages ready + 3 unresolved = 60 scanned**, and the tiles read 57 / 3 / 60 / 30, each label saying
   *Pages*. Check it by hand: the PDF has 60 pages (Chrome's own viewer says so), and 57 + 3 is 60.
4. Tap **Confirm all ready**. Pass: the line does not change.
5. Optional: `node tools/make-review-scan.mjs --short`, drop `data/review-30-scan-short.pdf`. Pass: **55
   pages ready + 4 unresolved = 59 scanned**.
6. Switch the year back to your own (the year button). The PDFs in `data/` can be deleted.

👤 Not needed for any line above; the walk-through is the owner's own look at the sum. The second line
waits for WO-4.8.

**To re-run** (any computer with Node): `node tools/test.mjs`, then `node tools/tests/tally.test.mjs` and
`node tools/tests/file-review.test.mjs` to see the checks by name.

### WO-4.8 — Assign, split, confirm a cover

*What a test shows now, and what waits for the owner.* The changes are `app/core/logic/review.js`
(`splitAt`, `merge`, `assign`, `exclude`, and `judge()`, which is WO-4.5's `classify()` with the review's own
two holds, `split_off` and `excluded`), checked in Node (`tools/tests/review.test.mjs`, 18 `ok`). The name
block of a cover seen but not read is cut out by `app/core/pdf/name-crop.js` (`tools/tests/name-crop.test.mjs`,
7 `ok`, on a stand-in pdf.js). The screen is `app/shell/file.js` and `app/shell/file-review.js`
(`tools/tests/file-review.test.mjs`, 6 new checks, 23 `ok`). Then in headless Chrome 159 at
http://localhost:5178 over the DevTools protocol (the implementer, 2026-12-22): `/spike/pdf-check/`'s new
`name-crop-fit-92` check, with the real pdf.js; and the app end to end, with the WO-4.7 fixture backup restored
through Settings and a new fixture PDF read by the real pdf.js and jsQR, at 1280 px and at 390 px with touch.
The PDF is `node tools/make-review-scan.mjs --covers` → `data/review-30-scan-covers.pdf` (fictional, not
committed): the WO-4.7 stack with the 10th student's code whited out whole (a cover **missed** outright,
so *Maple, Jory*'s pages join *Larch, Iris*'s) and the 21st student's code **taped** over, its finder squares
left whole (*Poplar, Uma*'s cover is seen but not read), every page shrunk to 92 % about its centre, as Fit
to printable area prints it.

- [x] Each operation is tested, and `tally()` balances after every one.
      *Evidence: `review.test.mjs`: `splitAt` (the first part keeps its code and ends the page before, the
      rest is `split_off` and held, blank labels travel with their pages; a page that would leave a part
      empty, an index out of range and sections that do not run on are refused), `merge` (the section before
      keeps its code and runs on; the first section is refused), `assign` and `exclude`, each followed by
      `tally(judge(…), scanned)` and a check that every page is in exactly one section; then "2,000 seeded
      random scans, up to 6 splits, merges, assignments and exclusions" (1,770 operations), `tally()`
      after every one, every input deep-frozen and compared before and after, every ready section with a
      code and no reason. "every operation returns new objects" checks no section, code or `perPage` handed
      back is one handed in. Mutations that fail it: the split-off part starting a page late (4 checks fail),
      `excluded` ignored by `judge()` (2), `splitAt` writing to its input (5), an assigned section forced
      ready (1). On the screen (`file-review.test.mjs`), every change ends in `paintFile()` and the sum line
      is read after each: split 55 + 5, assigned 57 + 3, excluded 55 + 5, Not a cover 57 + 3, always "= 60
      scanned".*
- [x] An unresolved range assigned to a student becomes ready only if WO-4.5's checks pass for them.
      *Evidence: `review.test.mjs`, "an unresolved range assigned…": leading pages assigned to a student in
      the roster with a folder and the printed 2 pages → ready; to a student with no folder → held
      `no_folder`; to an id in no roster → `unknown_student`; under an assignment this year does not have →
      `unknown_assignment`; to a student who already has a section → both held `duplicate_code`; a 1-page
      range against 2 printed → `suspicious_length`. "assigning a coded section held unknown_student to the
      right student makes it ready". On the screen, `file-review.test.mjs`, "an assigned section is ready
      only if WO-4.5's checks pass": the split-off pages assigned to a student whose folder was removed stay
      held, ✕ No folder, 55 + 5. In Chrome, by accident of the first run: *Hazel, Gwen*'s lined page split
      off alone and assigned to *Maple, Jory* came back held, ✕ Short (1 page of 2 printed).*
- [x] Splitting a ⚠ Long section at the page where a missed cover sits, then assigning the new section,
      leaves two sections with the right counts, names and flags, and the sum unchanged.
      *Evidence: `review.test.mjs`, "a ⚠ Long section split at the page where a missed cover sits…": eight
      students, Omar's cover missed, Ines 4 pages, ⚠ Long, 16 = 16 + 0; split at page 7 → Ines 2 pages,
      ready, no flag, and pages 7–8 `split_off`, 14 + 2; Omar first among the missing; assigned → Omar 2
      pages, ready, no flag, `assigned`; 16 + 0, Omar no longer missing. A second case with lined paper behind
      the missed cover: Ines 5 pages, ⚠ Long and May hold another, naming Omar first; after, Ines 2 pages
      and no flag, Omar 3 pages and ⚠ Long (his lined page), both ready, 17 = 17. On the screen,
      `file-review.test.mjs`: the same on the fixture's plan, Split… turning the long row's pages after the
      first into three `New section from here` buttons, the split-off row "Pages split off, not assigned
      yet", ✕ Not assigned, then *Maple, Jory* picked from the missing students: 2 pages, ready, "· assigned
      by you", file name `Unit 3-4 - Sample essay - Maple, Jory.pdf`; 57 + 3 = 60 before and after. In
      Chrome on `review-30-scan-covers.pdf`: *Larch, Iris* "Pages 17–20 · 4 pages", ⚠ Long, Ready, sum 55 +
      5 = 60; Split… → buttons for pages 18, 19, 20, focus on the first; New section from here on page 19 →
      *Larch, Iris* "Pages 17–18 · 2 pages", Ready, no flag, and "Pages split off, not assigned yet · Pages
      19–20", 53 + 7; focus moved to its Assign…; *Maple, Jory* chosen → "Pages 19–20 · 2 pages · … ·
      assigned by you", Ready; 55 + 5 = 60, the sum as it was.*
- [ ] A `cover_unread` section shows the whole name block, name, class and id, on a cover printed at 92%
      (Fit to printable area), and lists the students missing from the scan before any other.
      *Not ticked: "printed at 92 %" is paper, and needs the owner's printer (🙋 below). What is shown: the
      crop is x 0.20–5.80, y 0.00–1.51 in (the name block, qr-spec.md § 4, padded 0.3 in, held to the page)
      at 200 dpi, 1120 × 302 px; `name-crop.test.mjs` draws the block's three lines at 100 %, 92 % and 90 %
      about the centre and moved 0.3 in down and right, and every pixel of every line is inside, none at the
      edge. On `/spike/pdf-check/`, `name-crop-fit-92` (real pdf.js, a stamped cover taped over and shrunk
      to 92 %): "seen pages [3]; crop 1120 × 302 px at 200 dpi …; bands of ink y 0.77–0.95 in, y 1.01–1.11
      in, y 1.22–1.28 in (want 3: name, class, id); ink at the crop's edge: false", ✓ pass, and the page
      showed "Joy Adeyemi / Block B / J4R8TW" whole; all 35 checks passed. In the app on the covers PDF (92
      %): the row "Cover found, code unreadable · Pages 41–42", ✕ Code not read; its panel open without a
      tap, in this order: the crop (1120 × 302 canvas, shown 558 px wide), reading "Uma Poplar / Sample
      Review Block / RV21SN" whole; then "Whose is it? Printed Unit 3/4: Sample essay, with no section in
      this scan:" and four buttons, *Maple, Jory*, *Poplar, Uma*, *Willow, Ada*, *Yew, Otto*, each with
      "Sample Review Block · <id>" under the name; then Someone else… (the search) and Not a cover.
      *Poplar, Uma* chosen → Ready, "assigned by you", 57 + 3 = 60; the live region "Pages 41–42 assigned
      to Poplar, Uma: ready to confirm. 57 pages ready + 3 unresolved = 60 scanned." Node,
      `file-review.test.mjs`: the crop, the missing students and only then the search and Not a cover, in
      that order in the panel; only the seen page is cropped; the search finds "ALDER" as *Alder, Bram*
      and says "Nobody in this year's class lists matches “zzz”."*
- [x] "Not a cover" merges a `cover_unread` section into the one before it, and `tally()` balances.
      *Evidence: `review.test.mjs`, "\"Not a cover\"…": a false seen page on Tomas's page 2 holds Tomas
      (short) and itself, 4 + 2; merged, Tomas has his 2 pages back, ready, 6 + 0. `file-review.test.mjs`,
      "\"Not a cover\" merges…": the 21st student's cover seen, 55 + 5; Not a cover → the section is gone,
      the 20th student's runs on to 4 pages, ⚠ Long, ready, their confirmation forgotten (the section
      changed), 57 + 3 = 60, 29 rows. Not run in Chrome.*
- [x] `node tools/test.mjs` passes.
      *Evidence: `node tools/test.mjs` → every file `ok`, `review.test.mjs` and `name-crop.test.mjs` among
      them, `all passed`. `node c:/dev/edu-style-guide/tools/conformance.mjs c:/dev/portfolios --skip
      design/` → `0 violations · 1 warning` (the mockup's, as before), `PASS`. At 390 px with touch in Chrome
      (`(pointer: coarse)` matches): Split… 67 × 44, Assign… 78 × 44, Exclude 73 × 44, Confirm 76 × 44, a
      student's button 196 × 48, the search 288 × 44 at 16 px, New section from here 88 × 132; the page 390
      px wide, no sideways scroll. Every request from choosing the file to the end: the seven
      `localhost:5178/vendor/…` files, nothing else.*

**At the desk (🙋), on the laptop and the school copier, about 15 minutes:**

1. In a terminal in `c:\dev\portfolios`: `node tools/make-review-scan.mjs --covers`, then `node
   tools/serve.mjs`. Open http://localhost:5178/ in Chrome. Reload once if an older shell shows: the service
   worker moves to v47.
2. Settings (the gear) → restore `data/samples/portfolios-2024-2025-review-30-backup.json`; close Settings;
   choose **Sample Review Block**, then **File a scan**.
3. Drop `data/review-30-scan-covers.pdf`. Pass: **55 pages ready + 5 unresolved = 60 scanned**; three held
   rows first, the third *Cover found, code unreadable* (pages 41–42) with Uma Poplar's name block under it,
   then four student buttons, *Maple, Jory* first, then Someone else… and Not a cover.
4. Find *Larch, Iris* (4 pages, ⚠ Long). Split… → tap page 19's **New section from here**. Pass: Larch
   2 pages, ready, no flag; a held *Pages split off, not assigned yet* (pages 19–20); the sum 53 + 7.
5. On the split-off row, Assign… → **Maple, Jory**. Pass: Maple ready, "assigned by you"; **55 + 5 = 60**.
6. On the cover row, tap **Poplar, Uma**. Pass: ready; **57 + 3 = 60**.
7. Drop the PDF again (it starts fresh). On the cover row tap **Not a cover**. Pass: the row is gone,
   *Magnolia, Tess* runs on to 4 pages with ⚠ Long, and **57 + 3 = 60**.
8. **The 92 % print (the fourth line).** *⏳ Deferred by the owner, 2026-12-22, to the copier visit for
   WO-5.10's run; WO-4.8 is closed without it.* Open http://localhost:5178/spike/pdf-check/, wait for the 2-page
   field-test build to finish, Download it, and print its pages 1–6 (three fictional students' covers and
   page 2s) on the school copier with its default settings, which print at Fit to printable area. Put a
   strip of tape across the middle of the second cover's code, leaving its three corner squares showing.
   Scan the six pages at 300 dpi and drop the scan on the File screen, the sample year still open (it
   expects 30 covers, so the pages with no code are read whole). Pass: the taped sheet's row reads *Cover
   found, code unreadable*, and the crop under it shows that student's **whole** name, the class and the
   student id, nothing cut off at any edge. (The two other covers are not in the sample year, so they come
   back held as Unknown student; that is expected here.) Note in this file what the crop showed.
9. Switch the year back to your own (the year button). The PDFs in `data/` can be deleted.

**To re-run** (any computer with Node): `node tools/test.mjs`, then `node tools/tests/review.test.mjs`,
`name-crop.test.mjs` and `file-review.test.mjs` to see the checks by name; and `/spike/pdf-check/` on
localhost for `name-crop-fit-92`.

### WO-4.11 — Already filed, shown as `(2)`

*What a test shows now, and what waits for the owner.* `suffixFor(filings, studentId, assignmentId)` and
`suffixesFor(filings, sections)` in `app/core/logic/naming.js`, and the review's file name and its reason
(`app/shell/file-review.js`), were checked in Node (`naming.test.mjs`, 17 `ok`, 7 of them new;
`file-review.test.mjs`, 28 `ok`, 5 of them new). Then end to end in headless Chrome at
http://localhost:5178 over the DevTools protocol (the implementer, 2026-12-22, a fresh profile, so service
worker v48): the new fixture `data/samples/portfolios-2024-2025-review-30-filed-backup.json` restored
through Settings, and `data/review-30-scan.pdf` (`node tools/make-review-scan.mjs`) chosen on the File
screen and read by the real pdf.js and jsQR. The fixture is the review-30 year with three made-up filings:
*Alder, Bram* filed once for *Unit 3/4: Sample essay*, *Rowan, Cleo* twice. Filings are written only by
Phase 5, so no real record has one yet.

- [x] With one earlier filing in the record, the section's file name ends `(2)` and says why.
      *Evidence: `file-review.test.mjs`, "WO-4.11: with one earlier filing in the record…": Bram's row is
      ready, "File name: Unit 3-4 - Sample essay - Alder, Bram (2).pdf", and under it "Already filed once:
      this will be (2)"; Cleo's "(3).pdf" and "Already filed twice: this will be (3)". In Chrome, the same
      two rows read exactly so, and they are the only two of 30 file names with a suffix; the sum 57 + 3 =
      60. `naming.test.mjs`: 0 filings → `''`, 1 → `(2)`, 2 → `(3)`, 9 → `(10)`; only the same student
      and assignment count. Mutating the rule to start at 2 filings fails 5 naming and 3 file-review
      checks.*
- [x] With none, there is no suffix.
      *Evidence: `file-review.test.mjs`, "WO-4.11: with no filing in the record, no section has a suffix"
      (the review-30 year, `filings: []`: no file name ends `(n).pdf`, no reason line drawn); and in the
      filed year, the 26 other ready rows have neither. In Chrome, 28 of 30 file names have no suffix.*
- [x] The suffix is computed from the record only; no request goes to Drive (the network panel).
      *Evidence: `suffixFor()` and `suffixesFor()` take the filings as a list and import nothing
      (`naming.test.mjs`, "naming.js imports nothing"; `tools/check-core.mjs`); file-review.js reads them
      from the open year's document (`filingsOf(doc)`). `file-review.test.mjs`: a counting `fetch` saw 0
      calls through the filed review, a duplicate, an exclude and an assign, and the frozen year document is
      unchanged. In Chrome, from choosing the file to the end, the DevTools protocol's Network domain saw the
      seven `GET http://localhost:5178/vendor/…` files and nothing else, and the page's resource timing
      from load to the end names no address outside localhost:5178.* 👤 The owner's own look at the
      network panel is step 4 below.
- [x] `node tools/test.mjs` passes.
      *Evidence: `node tools/test.mjs` → every file `ok`, `all passed`, exit 0. `node
      c:/dev/edu-style-guide/tools/conformance.mjs c:/dev/portfolios --skip design/` → `0 violations · 1
      warning` (the mockup's, as before), `PASS`.*

**Two sections for one student in one scan** (the second Deliverable). WO-4.5 already holds both as
`duplicate_code` (unchanged here). The second is now numbered after the first, in page order:
`file-review.test.mjs`, "WO-4.11: two sections for one student and assignment…": Dina's cover and page 2
twice in one stack, both held ✕ Twice, the first "…Dina.pdf", the second "… (2).pdf" with "Another section
of theirs for this assignment comes earlier in this scan: this will be (2)"; Bram (filed once) twice in a
stack gives (2) then (3); excluding the first leaves the second ready as (2). An excluded section never
counts. The suffix follows an assign: Bram excluded, then assigned back, is "(2)". *There is no way yet to
confirm both*: a duplicate is held, and assigning it to the same student holds it again (WO-4.8); see the
report.

**At the desk (🙋), on the laptop in Chrome, about 5 minutes:**

1. In a terminal in `c:\dev\portfolios`: `node tools/make-review-scan.mjs`, then `node tools/serve.mjs`.
   Open http://localhost:5178/ in Chrome. Reload once if an older shell shows: the service worker moves to
   v48.
2. Settings (the gear) → restore `data/samples/portfolios-2024-2025-review-30-filed-backup.json`. It
   replaces the 2024-2025 sample year if you have it (the confirmation says *1 print · 3 filings*). Close
   Settings; choose **Sample Review Block**, then **File a scan**.
3. Open DevTools → Network, tick *Preserve log*, clear it.
4. Drop `data/review-30-scan.pdf`. Pass: *Alder, Bram* reads "File name: Unit 3-4 - Sample essay - Alder,
   Bram (2).pdf" and under it "Already filed once: this will be (2)"; *Rowan, Cleo* "(3).pdf" and "Already
   filed twice: this will be (3)"; every other name has no `(n)`. The Network panel shows only
   `localhost:5178/vendor/…` files, nothing from google.com or googleapis.com.
5. Switch the year back to your own (the year button). To go back to the plain review-30 year, restore
   `portfolios-2024-2025-review-30-backup.json`. The PDF in `data/` can be deleted.

**To re-run** (any computer with Node): `node tools/test.mjs`, then `node tools/tests/naming.test.mjs` and
`file-review.test.mjs` to see the checks by name.

### WO-4.14 — Keep both copies

*What a test shows now, and what waits for the owner.* `keepBoth(sections, i)` and `holdBoth(sections, i)`
in `app/core/logic/review.js`, `judge()`'s rule (the duplicate hold lifted only when every non-excluded
section of the pair carries `keptBoth`), and the review's **Both are theirs** and **Hold again**
(`app/shell/file-review.js`, `app/shell/file.js`, `app/shell/shell.js`) were checked in Node
(`review.test.mjs`, 23 `ok`, 5 of them new, and the 2,000-scan random run now includes `keepBoth` and
`holdBoth`; `file-review.test.mjs`, 33 `ok`, 5 of them new). Then end to end in headless Chrome at
http://localhost:5178 over the DevTools protocol (the implementer, 2026-12-22, a fresh profile, so service
worker v49): `data/review-30-scan-duplicate.pdf` (`node tools/make-review-scan.mjs --duplicate`, 62 pages,
*Rowan, Cleo*'s cover and page 2 at pages 4–5 and again at 61–62) chosen on the File screen and read by the
real pdf.js and jsQR, once in the plain review-30 year and once restored over the filed year.

- [x] "Both are theirs" on either of two `duplicate_code` sections makes both ready when nothing else holds
      them. They are numbered in page order: no suffix and `(2)` when nothing was filed before, and `(3)`
      and `(4)` for a student already filed twice.
      *Evidence: `review.test.mjs`, "WO-4.14: keepBoth on either of a duplicate pair…" (on the first and on
      the second: both ready, 12 + 0 = 12). `file-review.test.mjs`, "WO-4.14: "Both are theirs" on either
      of two duplicate_code sections…": before, both rows ✕ Twice with Both are theirs between Assign… and
      Exclude, 55 + 7 = 62; after, both ✓ Ready, "…Rowan, Cleo.pdf" with no reason line and "…Rowan, Cleo
      (2).pdf" with "Another section of theirs for this assignment comes earlier in this scan: this will be
      (2)", 59 + 3 = 62. "WO-4.14: in the filed year…": "(3).pdf" with "Already filed twice: this will be
      (3)" and "(4).pdf" with "Already filed twice, and another section of theirs … : this will be (4)".
      In Chrome, the same rows read exactly so in both years, and the sum went 55 + 7 = 62 → 59 + 3 = 62.*
- [x] A section that also fails another check (no folder, Short) is still held for that reason after
      "Both are theirs".
      *Evidence: `review.test.mjs`, "WO-4.14: keeping both clears only the duplicate hold…": a pair with no
      folder is held `['no_folder']` on both after `keepBoth`; a pair whose second copy is 1 page of 2 is
      ready + held `['suspicious_length']`. `file-review.test.mjs`, "WO-4.14: a section that also fails
      another check…": Cleo with her folder removed, ✕ No folder on both rows after Both are theirs (Hold
      again offered); her second copy without its page 2, ✓ Ready and ✕ Short. Mutating `judge()` to drop
      every reason fails 3 checks.*
- [x] A third section for the same pair, made later by a split and an assign, holds all three again.
      *Evidence: `review.test.mjs`, "WO-4.14: a third section for the pair…" (`splitAt` then `assign`: all
      three `duplicate_code`, none `keptBoth`; kept again, the duplicate hold goes from all three).
      `file-review.test.mjs`, "WO-4.14: a third section for the same pair…": the kept second copy with a
      lined page behind it, the page split off (the pair stays ready), then assigned to Cleo through the
      search: three rows, all ✕ Twice, each offering Both are theirs, 55 + 8 = 63. Mutating `judge()` to
      lift the hold when any one section is kept fails both checks.*
- [x] "Hold again" puts both sections back to `duplicate_code` exactly. `tally()` balances after every step,
      and nothing is mutated.
      *Evidence: `review.test.mjs`, "WO-4.14: holdBoth puts both back…": `holdBoth(keepBoth(s, i), j)`
      deep-equals `s` for either section, and its `judge()` deep-equals the original's; every step goes
      through `balanced()` (tally() against the scan's page count) on deep-frozen inputs, and the random run
      holds it over 2,000 scans. `file-review.test.mjs`: after Hold again every row is the same JSON as
      before Both are theirs and drawn the same, a confirmation is forgotten, the sum back to 55 + 7 = 62;
      the frozen year document unchanged and 0 requests. In Chrome, Hold again gave back ✕ Held with Both
      are theirs on both rows and 55 + 7 = 62. Mutating `holdBoth` to leave the mark fails 3 checks.*
- [x] `node tools/test.mjs` passes.
      *Evidence: `node tools/test.mjs` → every file `ok`, `all passed`, exit 0. `node
      c:/dev/edu-style-guide/tools/conformance.mjs c:/dev/portfolios --skip design/` → `0 violations · 1
      warning` (the mockup's, as before), `PASS`.*

**Nothing written, nothing sent.** A kept pair lives on the review's sections only (`keptBoth`), never in the
record (core-contract.md § 3). In Chrome, from choosing the PDF to Hold again, the Network domain saw only
the seven `GET http://localhost:5178/vendor/…` files, and resource timing names no address outside
localhost:5178.

**At the desk (🙋), on the laptop in Chrome, about 5 minutes:**

1. In a terminal in `c:\dev\portfolios`: `node tools/make-review-scan.mjs --duplicate`, then `node
   tools/serve.mjs`. Open http://localhost:5178/ in Chrome. Reload once if an older shell shows: the
   service worker moves to v49.
2. Settings (the gear) → restore `data/samples/portfolios-2024-2025-review-30-backup.json`. Close Settings;
   choose **Sample Review Block**, then **File a scan**.
3. Drop `data/review-30-scan-duplicate.pdf`. Pass: 55 + 7 = 62; *Rowan, Cleo* has two held rows, pages 4–5
   and 61–62, each ✕ Twice, whose line ends "…or, if every copy is theirs, Both are theirs.", and a **Both
   are theirs** button between Assign… and Exclude.
4. Click **Both are theirs** on the second row (pages 61–62). Pass: both rows ✓ Ready, "…Rowan, Cleo.pdf"
   and "…Rowan, Cleo (2).pdf" with "Another section of theirs … this will be (2)" under it; each row's
   line ends "every copy kept by you" and offers **Hold again**; 59 + 3 = 62.
5. Click **Hold again** on either row. Pass: both back to ✕ Twice with Both are theirs, 55 + 7 = 62.
6. With a keyboard only: Tab to Both are theirs, press Enter; focus lands on that row's Confirm. Then on a
   phone or tablet (or Chrome's device toolbar with touch), Both are theirs and Hold again are at least
   44px tall.
7. Settings → restore `portfolios-2024-2025-review-30-filed-backup.json` (Rowan, Cleo filed twice), then
   reload and drop the same PDF again; Both are theirs. Pass: "(3).pdf" with "Already filed twice: this
   will be (3)" and "(4).pdf" with "Already filed twice, and another section … this will be (4)".
8. Restore `portfolios-2024-2025-review-30-backup.json` to go back, or switch to your own year. The PDF in
   `data/` can be deleted.

**To re-run** (any computer with Node): `node tools/test.mjs`, then `node tools/tests/review.test.mjs` and
`file-review.test.mjs` to see the checks by name.

### WO-4.9 — Mixed classes and assignments in one scan

*What a test shows now, and what waits for the owner.* The class norm was already per assignment
(`app/core/logic/quarantine.js` `classify()`, the `norms` map keyed by assignment since WO-4.5), so that
deliverable is a test, not a change. The grouping is new: `reviewGroups()` and `groupCountWords()` in
`app/shell/file-review.js`, drawn by `paintReview()`, styled in `app/shell/shell.css`, service worker v50.
Checked in Node (`quarantine.test.mjs`, 1 new check; `file-review.test.mjs`, 8 new checks) on
`data/samples/portfolios-2024-2025-review-mixed-backup.json` and its stack (`node tools/make-review-scan.mjs
--mixed`, 39 pages: 14 make-ups, 2 assignments, 3 classes). Then end to end in headless Chrome at
http://localhost:5178 over the DevTools protocol (the implementer, 2026-12-22, a fresh profile, service
worker v50): the mixed year restored in Settings, `data/review-mixed-scan.pdf` chosen on the File screen and
read by the real pdf.js and jsQR.

- [x] A mixed scan shows each assignment and class as its own group, with the right counts.
      *Evidence: `file-review.test.mjs`, "WO-4.9: a mixed scan shows the held section first, then each
      assignment and class as its own group, with the right counts": Held, 1 section, 1 page (Sequoia,
      Wren, ✕ Short); *Unit 3/4: Sample essay*, 8 sections · 17 pages ready, in Sample Block 2 (4 · 8),
      Block 4 (2 · 5) and Block 10 (2 · 4); *Unit 5: Sample lab report*, 5 sections · 21 pages ready, in
      Block 2 (2 · 8) and Block 4 (3 · 13). The held pages equal tally()'s unresolved (1) and the
      assignments' pages its ready (38 = 17 + 21); each assignment's classes add up to it. Cedar, Esme, on
      two rosters, is under Block 2 for the essay and Block 4 for the lab report (the class that printed
      it to her last). "…excluded, then assigned to a student of another class…": Willow, Ada's essay
      excluded leaves Block 2 (3 · 6) for Held (2 · 3); assigned to Teak, Yara it lands in Block 10
      (3 · 6), 38 + 1 = 39 again. "…drawn as before": the 30-student one-class scan has no group and no
      heading. "…the screen draws the groups": h3 Held and each assignment, h4 each class, every child of
      the list a list item, all 14 rows drawn once in the rows' order. In Chrome the same headings,
      counts and rows, word for word, and "38 pages ready + 1 unresolved = 39 scanned".*
- [x] The soft length flag compares a section only with others of the same assignment.
      *Evidence: `quarantine.test.mjs`, "WO-4.9: in a scan of two assignments across three classes…": A
      sections of 2, 2, 2, 2, 3 and B of 4, 4, 4, 5. The whole scan's upper median would be 3, which would
      flag every B section and not A's 3; per assignment the norms are 2 and 4, and only A's 3 and B's 5
      are long. `file-review.test.mjs`, "WO-4.9: the soft length flag…": on the fixture only Pine, Lark
      (essay, 3 pages) and Spruce, Nell (lab report, 5 pages) are ⚠ Long, "more than the 2 (4) most
      sections of this assignment have in this scan"; the other four 4-page lab reports carry no flag.
      Replacing the per-assignment norm with a whole-scan one fails both checks and the WO-4.5 norm
      check (tried, then put back). In Chrome the same two ⚠ Long lines and no other.*
- [x] `node tools/test.mjs` passes.
      *Evidence: `node tools/test.mjs` → every file `ok`, `all passed`. `node
      c:/dev/edu-style-guide/tools/conformance.mjs c:/dev/portfolios --skip design/` → `0 violations · 1
      warning` (the mockup's, as before), `PASS`.*

**Nothing written, nothing sent.** The groups are drawn from the rows on each paint; the frozen year document
is unchanged in Node. In Chrome, from choosing the PDF to the review, the Network domain saw only the seven
`GET http://localhost:5178/vendor/…` files.

**At the desk (🙋), on the laptop in Chrome, about 5 minutes:**

1. In a terminal in `c:\dev\portfolios`: `node tools/make-review-scan.mjs --mixed`, then `node
   tools/serve.mjs`. Open http://localhost:5178/ in Chrome. Reload once if an older shell shows: the
   service worker moves to v50.
2. Settings (the gear) → restore `data/samples/portfolios-2024-2025-review-mixed-backup.json`. Close
   Settings; stay on **All classes**, then **File a scan**.
3. Drop `data/review-mixed-scan.pdf`. Pass: 38 + 1 = 39; a **Held** strip (1 section · 1 page unresolved)
   over Sequoia, Wren ✕ Short; then **Unit 3/4: Sample essay** (8 sections · 17 pages ready) with SAMPLE
   BLOCK 2 (4 · 8), SAMPLE BLOCK 4 (2 · 5), SAMPLE BLOCK 10 (2 · 4); then **Unit 5: Sample lab report**
   (5 sections · 21 pages ready) with SAMPLE BLOCK 2 (2 · 8) and SAMPLE BLOCK 4 (3 · 13). Every row sits
   under the class its own line names.
4. Pass: Cedar, Esme appears twice, under Block 2 for the essay and Block 4 for the lab report. Only Pine,
   Lark (3 pages) and Spruce, Nell (5 pages) say ⚠ Long, each "…of this assignment…"; no 4-page lab report
   does.
5. Exclude Willow, Ada (essay, Block 2). Pass: Block 2's essay heading reads 3 sections · 6 pages and the
   Held strip 2 sections · 3 pages. Then Assign… on her held row → **Teak, Yara** in the missing list.
   Pass: the row is ✓ Ready under SAMPLE BLOCK 10 (3 · 6) and the sum is 38 + 1 = 39 again.
6. Narrow the window to phone width (or Chrome's device toolbar): the headings keep to the rows' edge; a
   long assignment title is cut with an ellipsis and its counts stay whole.
7. Restore `portfolios-2024-2025-review-30-backup.json` and drop `data/review-30-scan.pdf`. Pass: no
   heading at all, the list as before (28 ready, 2 held). Then restore your own year. The PDFs in `data/`
   can be deleted.

**Run 2026-12-23, for the owner, in Playwright's Chrome** (its own profile, not the owner's Chrome; the scan
generated, not paper): steps 2 to 7 all pass, both files through the real file chooser. Step 6 at 375 px:
headings and rows both start at x = 39, "Unit 3/4: Sample ess…" cut with its counts whole, no sideways
scroll. Step 1's reload mattered: the first read, before the reload, drew no headings and the old Long
wording, because the page still ran the v49 modules while v50 had taken over the cache. Console: no errors.

**To re-run** (any computer with Node): `node tools/test.mjs`, then `node tools/tests/quarantine.test.mjs`
and `file-review.test.mjs` to see the checks by name.

### WO-4.15 — Choose the assignment when a scan holds more than one

*What a test shows now, and what waits for the owner.* `review.js` gains `assignmentsIn(sections)` (the
assignments the codes name, once each, in page order). In `app/shell/file-review.js`, `assignChoices()` takes
the assignment the teacher chose and, when the scan's codes name two or more assignments and the section has
no code of its own, asks instead of taking the neighbour's (`ask`, `options`); the panel draws one pill per
assignment (`assignmentPills()`), the scan's first, then "Others this year:". `app/shell/file.js` keeps the
choice per section in the page (`scan.chosen`) and forgets it when that section changes; `chooseAssignment()`
is wired in `shell.js` (`data-review-assignment`). Pills styled in `shell.css`, service worker v51.
Checked in Node only (`file-review.test.mjs`, 7 new checks; `review.test.mjs`, 1). The mixed fixture is split
in the test: the lab-report cover on page 3 (Linden, Finn) is missed, so pages 3–6 join Willow, Ada's essay
before them, and are split off at page 3, on the boundary between the essay and the lab report. Not yet run in
a browser.

- [x] In a mixed scan, a held section with no code of its own can be assigned only after an assignment is
      chosen, and the row's line and file name then carry that assignment.
      *Evidence: `file-review.test.mjs`, "WO-4.15: split off at the boundary…". `assignmentsIn()` gives the essay and the lab report, and
      `assignmentFor()` would have given the essay (the wrong one). Assign… on pages 3–6 draws "This scan holds more than one assignment. Which one are pages 3–6 for?",
      two pills (*Unit 3/4: Sample essay*, *Unit 5: Sample lab report*) in a `role="group"`, none pressed, and
      no student button and no search; `assignChoices()` gives no assignment, not even the expected one; a
      student tap does nothing; the sum stays 34 + 5 = 39. After the lab report is chosen, the panel reads "These
      pages will be filed under Unit 5: Sample lab report." Its missing list is the lab report's (Linden, Finn in;
      Teak, Yara of Block 10 out; not the essay's list), and the search's class line is the lab report's. Finn is
      picked and the row reads `Sample Block 2 · Unit 5: Sample lab report · Pages 3–6 · 4 pages · 3 blank pages,
      kept · assigned by you`, file `Unit 5 - Sample lab report - Linden, Finn.pdf`, ready, grouped under
      the lab report; the code handed to `assign()` is the lab report's; 38 + 1 = 39. "…a cover seen but not
      read at the boundary asks too": the same with page 3 `cover_unread`, with no Someone else… until an
      assignment is chosen, and Not a cover kept. "…a choice belongs to its section": it is forgotten when the section is
      excluded and asked again, and a third year assignment is offered after "Others this year:". With
      the question turned off (`ask` forced false, tried and put back), 3 checks fail.*
- [x] A section with its own code, and every section of a one-assignment scan, is assigned as before.
      *Evidence: `file-review.test.mjs`, "WO-4.15: a section with its own code keeps its code's
      assignment…": in the mixed scan the held short essay (Sequoia, Wren) and an excluded lab report (Spruce, Nell),
      on Assign…, show no pill and "Whose is it? Printed <their own assignment>…", and a choice handed in is
      ignored. "WO-4.15: a one-assignment scan's panel is as before": on the 30-student scan with a missed cover,
      split off and Assign…: no pill and no filed-under line, the same first line, 3 missing students, focus in the
      search. All of WO-4.8's and WO-4.14's checks pass unchanged.*
- [x] `node tools/test.mjs` passes.
      *Evidence: `node tools/test.mjs` → exit 0, every file `ok`, `all passed`. `node
      c:/dev/edu-style-guide/tools/conformance.mjs c:/dev/portfolios --skip design/` → `0 violations · 1
      warning` (the mockup's, as before), `PASS`.*

**Nothing written, nothing sent.** The choice is held in the page. The frozen mixed year is unchanged and no
request is made (`requests` 0). The pills carry only the section's first page and their place in the list:
there is no student id, no name and no assignment id in an attribute.

**At the desk (🙋), on the laptop in Chrome, about 5 minutes:**

1. In a terminal in `c:\dev\portfolios`: `node tools/make-review-scan.mjs --mixed`, then `node
   tools/serve.mjs`. Open http://localhost:5178/ in Chrome. Reload once if an older shell shows: the
   service worker moves to v51.
2. Settings (the gear) → restore `data/samples/portfolios-2024-2025-review-mixed-backup.json`. Close
   Settings; stay on **All classes**, then **File a scan**. Drop `data/review-mixed-scan.pdf`. Pass: 38 + 1 =
   39, as in WO-4.9.
3. On **Spruce, Nell** (lab report, pages 32–36, ⚠ Long), press **Split…** and tap page 35, **New section from
   here**. Pages 35–36 sit on the boundary: the lab report before, Sequoia, Wren's essay after. Pass: a held row
   "Pages split off, not assigned yet", pages 35–36, and 33 + 6 = 39.
4. Press **Assign…** on that row. Pass: "This scan holds more than one assignment. Which one are pages 35–36
   for?", two pills, *Unit 3/4: Sample essay* and *Unit 5: Sample lab report*, **neither** green, and no
   student button and no search under them.
5. Press **Unit 5: Sample lab report**. Pass: it turns solid green, the panel says "These pages will be filed
   under Unit 5: Sample lab report.", and the students listed include no one from Block 10 (no Teak, Yara).
   Then press **Unit 3/4: Sample essay**. Pass: the green moves to the essay, the line says the essay, and
   Teak, Yara is now listed.
6. With the essay chosen, press **Birch, Dov**. Pass: the row is ✓ Ready, its line reads `Sample Block 2 ·
   Unit 3/4: Sample essay · Pages 35–36 · 2 pages · 1 blank page, kept · assigned by you`, its file name
   is `Unit 3-4 - Sample essay - Birch, Dov.pdf`, and 35 + 4 = 39. Spruce, Nell's own section is now ✕ Short,
   3 pages, as it should be.
7. Assign… on **Sequoia, Wren** (held, its own code). Pass: no pills; "Whose is it? Printed Unit 3/4: Sample
   essay…", as before.
8. Restore `portfolios-2024-2025-review-30-backup.json` and drop `data/review-30-scan.pdf`. Assign… on
   the page-1 row (no cover). Pass: no pills, the missing students straight away, as before. Then restore your
   own year. The PDFs in `data/` can be deleted.

*Run 2026-12-23 by Claude at the owner's request, and accepted by the owner in place of a desk run. It ran on
the laptop at http://localhost:5178/ (service worker `portfolios-shell-v51`), in the installed Chrome with a
throwaway profile, driven by a Playwright script outside the repo. Playwright's own browser was locked by
another session. Steps 1–8 passed as written, with only fictional sample data on screen:*
- *Step 2: 38 + 1 = 39.*
- *Step 3: the held row for pages 35–36, 33 + 6 = 39.*
- *Step 4: the question, two pills, neither pressed, no student list or search; focus on the first pill.*
- *Step 5: the lab report is solid green (`rgb(26, 107, 58)`), the line is right, and no one from Block 10
  is listed. Then the essay: the green and the line move to it, and Block 10 is listed.*
- *Step 6: the line, the file name and 35 + 4 = 39 as written; Nell is ✕ Short, 3 pages.*
- *Step 7: no pills, wording as before.*
- *Step 8: no pills, the missing students straight away, focus in the search.*
- *Screenshots of the panel before and after a choice looked right.*
- *Not done by hand: the steps were driven by control names, not a mouse, and keyboard tabbing was not
  tried. The owner's own year was never in that profile, so there was nothing to restore.*

**To re-run** (any computer with Node): `node tools/test.mjs`, then `node tools/tests/file-review.test.mjs`
to see the checks by name.

### WO-4.16 — Confirm all ready leaves the ⚠ Long sections to you

*What was run.* `file-review.js` gives each row `long`, from the core's `longer_than_norm` flag; `file.js` `confirmAllReady()` ticks the
other ready ones only, and the line under *Review* and the announcement say how many are left. Service worker v62. Checked in Node
(`file-review.test.mjs`, 6 new checks; `file-send.test.mjs`, 1) and, on 2026-12-24, in the installed Chrome driven by a Playwright script outside
the repo, at http://localhost:5178/, Google stood in for by the script. The year was the fictional review-30 sample. The scan was
`make-review-scan.mjs --covers`: the 10th student's code whited out whole, so pages 19–20 join Larch, Iris (pages 17–20, 4 pages);
Hazel, Gwen has 3 pages, one of them lined.

- [x] With a cover missed so that its pages join the section before, Confirm all ready leaves that section
      unconfirmed, and filing then sends none of its pages.
      *Evidence: in Chrome, 26 ready, Confirm all ready ticked 24, "File 24 confirmed sections"; the 24 uploads carried pages 2–11, 15–16, 21–28,
      31–40 and 43–60, none of 17–20, and each PDF had its section's page count. The result named pages 17–20 as not filed, and the report "the
      section was ready, and was not confirmed". `file-send.test.mjs`, "WO-4.16: A MISSED COVER'S PAGES ARE NOT SENT…", reads the pages out of
      each PDF sent. A sweep that takes long ones (tried, put back) fails it.
      A section swept while there was no norm, which a later assign or exclude makes long, loses the sweep's tick, and that is said:
      `file-review.test.mjs`, "WO-4.16: a section swept before the others gave it a norm…" (without that rule, it fails).*
- [x] The screen and the announcement give the number of ⚠ Long sections left, and neither says all are confirmed
      while one is not.
      *Evidence: in Chrome the line ended "24 of 26 confirmed. 2 ⚠ Long sections are left for you: look at their pages, then confirm each one."; the
      live region said "24 of 26 ready sections confirmed. 2 ⚠ Long sections are left for you: …". After one was confirmed: "1 ⚠ Long section is
      left for you: look at its pages, then confirm it." After filing, the line under File began "Confirm a section to file it.", not
      "Everything ready in this scan is filed".*
- [x] A ⚠ Long section is confirmed by its own Confirm in one tap, and stays Ready: the sum is the same before and after.
      *Evidence: in Chrome, one tap on Larch, Iris's Confirm: 25 of 26 confirmed, "55 pages ready + 5 unresolved = 60 scanned" before and
      after. Node: the same, and the row still `ready`.*
- [x] A scan with no ⚠ Long section behaves as before, wording included.
      *Evidence: the review-30 scan without its lined page, in Chrome: "28 sections are ready; 0 of 28 confirmed.", then "28 of 28 confirmed.", "All 28 ready
      sections confirmed.", "File 28 confirmed sections". `file-review.test.mjs`, "WO-4.16: with no ⚠ Long section, every word is as it was",
      holds the strings exactly.*
- [x] Checked in Chrome by Playwright on a scan with a missed cover, at desktop width and at 640 px.
      *Evidence: at 1280 px, the first two lines above. At 640 px with touch, and at 390 px: swept, 24; Larch, Iris confirmed by itself, 25; split at
      page 19 and the new section assigned, then swept again, 26 of 27 with Hazel, Gwen's the one left. Confirm all ready 127 × 44, Confirm 76 × 44, the line 13 px, no
      sideways scroll. No console error.*
- [x] `TESTING.md` § WO-5.10's steps match the screen.
      *Evidence: steps 1, 23 and 25 corrected, and their quoted words compared with what Chrome showed above. Steps 18 to 22, 24 and 26 read true as they were.*
- [x] `node tools/test.mjs` passes.
      *Evidence: on 2026-12-24, on the changed files, "all passed", exit 0. Conformance: 0 violations, 1 warning (the mockup's, as before), PASS.*

**At the desk (🙋):** nothing. Playwright reached every line; the real scan is WO-5.10's.

**To re-run** (any computer with Node): `node tools/test.mjs`, then `node tools/tests/file-review.test.mjs` and `file-send.test.mjs` to see the
checks by name.

## Phase 5 — File to Drive

### WO-5.1 — A save the core can wait for, and the run's open uploads

- [x] `store.core.update()` returns a promise that resolves only after the write holding its change has
      landed, and `false` on a failed write (tests with a held backend).
      *Evidence: `tools/tests/store.test.mjs`, the `WO-5.1:` checks, over the in-memory backend whose
      `put()` can be held open and, since this work order, let go with a failure (`releasePut(error)`).
      "resolves true only once the write holding the change lands": nothing written and the promise
      unsettled at `DEBOUNCE_MS - 1`, the write held at `DEBOUNCE_MS`, still unsettled while held, `true`
      once let go. "false when the write holding the change fails": the held write let go with a failure
      and the retry failing too; unsettled after the first failure (the retry is the same save), `false`
      after the retry, the chip `saving, retry, error`. "a held write that fails and a retry that lands is
      true". "false, never a hang, when no write is coming": a backstop conflict, and a lock stolen while
      the change waited on its debounce.*
- [x] An edit made while a write is in flight resolves only when the following write lands.
      *Evidence: `store.test.mjs`, "an edit made during a held write is in the next write, and its promise
      waits for that one": two writes held; the first edit's promise `true` when the first lands, the
      second's still unsettled, and still unsettled while the following write is held, `true` once it
      lands, with both edits stored. Also "an edit made during the retry wait is in the retried write"
      (`true`, since the retry copies the document again), and "an edit made during a write that then
      fails is false too" (the edit made after the retry's copy: `false`, since after a failure the
      store does not write again by itself).*
- [x] core-contract.md § 2c and data-model.md § Runs and § In Planbook say what this changed, and why.
      *Evidence: `docs/core-contract.md` § 2c: the signature comment and "`update(fn)` returns a promise the
      core can wait for", with the why and five rules, and "The module's store must give the same promise
      through Planbook's `update()`". `docs/data-model.md`: `open` in the block's `runs` example, § Runs'
      two new bullets (`open`'s shape, added and awaited before each upload, removed in the save that
      writes its filing, and why; a run left `"filing"` with entries in `open` is interrupted, settled by
      WO-5.7), and § In Planbook's new bullet (Planbook's `update(mutate)` returns the document, so the
      module's store builds the promise).*
- [x] Every existing caller of `update()` behaves as before: the shell's `store.update()` returns what it did,
      and the whole test suite passes with one assertion changed, the one on `core.update`'s return value,
      which is now the promise.
      *Reworded and ticked by the owner, 2026-12-17: the line first read "the whole test suite passes
      unchanged", which the deliverable made impossible. The suite passes, with one existing assertion was changed on purpose,
      `store.test.mjs` "update(fn) hands over the existing block", which asserted
      `store.core.update((b) => b.runs.length)` returned `1` ("returns what fn returned"). The deliverable
      makes it return a promise instead, so the two cannot both hold; the line now asserts `fn` ran on the
      live block, the return is a `Promise`, and it resolves `true`. Every other caller is unchanged and
      passes as it was: the shell's `store.update()` still returns what `mutate` returned (asserted in
      "a flush settles it at once"), and `roster-id-edit.test.mjs`'s two `store.core.update()` calls,
      which ignore the return, pass untouched. No code in `app/` reads `core.update()`'s return.*
- [x] `node tools/test.mjs` passes.
      *Evidence: `node tools/test.mjs` → `check-core.mjs: 11 file(s) under app/core/`, every
      `tools/tests/*.test.mjs` `ok` (`store.test.mjs` and `sw.test.mjs` among them, the cache bumped to
      `portfolios-shell-v31`), `all passed`, exit 0. `node tools/tests/store.test.mjs`: 54 checks, no
      `FAIL`. Conformance (`--skip design/`): `0 violations · 1 warning`, `PASS`.
      Mutation checks, run by hand on `store.js` and the file restored after: settling every waiting
      promise `true` on a landed write failed 1 check; not re-reading what the retry carries 1; settling
      only the carried promises `false` on a failed write 1; no settle on a lost lock 1; no settle at all
      on a failed write 4; not counting edits 1.*

*2026-12-16, the implementer, on the laptop. No screen, so every line is a Node check and there is no 👤
line. The rules `store.core.update()` keeps are in `app/shell/store.js`'s header (THE CORE'S STORE) and
core-contract.md § 2c. Nothing adds to or removes from `run.open` yet: that is WO-5.4's.*

**To re-run** (any computer with Node): `node tools/test.mjs`, then `node tools/tests/store.test.mjs`
to see the checks by name. Pass: none prints `FAIL`.

### WO-5.2 — Upload one PDF per confirmed section

- [x] On localhost, with test folders mapped to fictional students, each confirmed section lands as one PDF in
      its student's folder, named as the review showed, holding exactly its pages.
      *Evidence: 2026-12-23, the owner, on the laptop in Chrome at http://localhost:5178/ (service worker
      v52), signed in to Google, the fictional review-30 backup restored, four unshared test folders.
      Alder, Bram → *Test portfolio 1*, Rowan, Cleo → *Test portfolio 2*, Hazel, Gwen → *Test portfolio 4*,
      then, after her row was confirmed, → *Test portfolio 3*. The scan read "57 pages ready + 3 unresolved
      = 60 scanned" (and "30 blank, kept"), with the "Test only." callout; three rows confirmed; **File 3
      confirmed sections** → "Filed 3 of 3 confirmed sections." In Drive: `Unit 3-4 - Sample essay - Alder,
      Bram.pdf` in *Test portfolio 1*, `Unit 3-4 - Sample essay - Rowan, Cleo.pdf` in *Test portfolio 2*,
      `Unit 3-4 - Sample essay - Hazel, Gwen.pdf` in *Test portfolio 3* (none in *Test portfolio 4*); each
      PDF's page count its row's, page 1 the student's cover, then the pages after it in the scan. The
      optional refusal's result is not relied on: this first said it gave the amber "Google refused the file
      (…)" and "Filed 0 of 1", which the code as committed could not show (it hid the refused file and said
      "Filed 0 of 0" in green; found and fixed by WO-5.4, corrected 2026-12-23).
      (The checklist first had two students share *Test portfolio 2*; the app rightly refuses a folder
      another student holds, so a fourth folder was used.)*
      *What the implementer checked without Google, before: `tools/tests/file-send.test.mjs`, "EACH CONFIRMED
      SECTION LANDS AS ONE PDF IN ITS STUDENT'S FOLDER…", runs the whole tap through `app/shell/file.js`
      `fileConfirmed()` on a stand-in page, with a REAL 60-page PDF made by the vendored pdf-lib (page p is
      600 + p points wide), the real `core/pdf/section-pdf.js` and `google/upload-pdf.js`, against the
      stand-in Drive (`tools/tests/lib/fake-google.mjs`): 27 confirmed sections (28 ready, one left
      unconfirmed) make 27 files, each in its student's folder, named as its row's file name, and read back
      page by page by width, holding exactly its pages; nothing for the 2 held sections or the unconfirmed
      one. `tools/tests/section-pdf.test.mjs` holds the page copy on its own (pages 3–5 of 9 come out as
      603, 604, 605 pt, nothing else; the same bytes run after run).*
- [x] An unresolved or unconfirmed section handed to `fileSections()` is refused by page range, and nothing
      is uploaded for it (a test with a fake adapter).
      *Evidence: `tools/tests/file-job.test.mjs`, "ONLY CONFIRMED: unresolved and unconfirmed sections are
      refused by page range, and nothing is made or uploaded for them": the 30-student fixture's review
      (judged by `file-review.js` `reviewOf()`, as the screen judges it), every section handed in, two ready
      ones not confirmed. The two held sections answer `{ status: 'refused', why: 'unresolved', reason
      (leading_pages, unreadable_payload), pages: [from, to] }`, the two unconfirmed `why: 'not_confirmed'`
      with their `pages`; the stand-in adapter is called 26 times (the 26 confirmed), the stand-in section
      PDF never for a refused one, and nothing is uploaded under an unconfirmed section's name. Also "a
      section handed in unjudged, or ready with no code, or excluded, is refused too, never uploaded" (0
      adapter calls).*
- [x] A student whose folder was changed after the review gets the new folder (a test).
      *Evidence: `file-job.test.mjs`, "THE FOLDER NOW": the review judged on the year as it was, then the
      student's `folderId` changed in the year the job reads: the upload's `folderId` and the answer's are
      the new one, and nothing goes to the old one; a folder removed after the review is `no_folder`, not
      attempted. "THE FOLDER AT THAT MOMENT": a folder changed between the first and last upload of one run
      is used for the later upload (the snapshot is read again before each upload). And end to end,
      `file-send.test.mjs`, "A FOLDER CHANGED AFTER THE REVIEW, before the tap": the file is in the new
      folder in the stand-in Drive, and nothing is in the old one.*
- [x] The file name travels only in the request body; no address holds a name or student id
      (`addresses.test.mjs` lists the upload call).
      *Evidence: `tools/tests/addresses.test.mjs` lists the upload in its SINKS comment (the `file` line:
      `POST UPLOAD_URL`, a constant, the name, folder and tags in the multipart body) and in
      `google/request.js`'s reason, and a new check, "the filing upload (google/upload-pdf.js): its one
      address is the constant UPLOAD_URL, and the name, folder and tags go in the body", holds `UPLOAD_URL`
      to `https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&supportsAllDrives=true&fields=id`,
      its one `request()` call to that address, and the metadata to `multipart(uploadMeta(…))`.
      `tools/tests/upload-pdf.test.mjs`, "the address is the constant UPLOAD_URL…": the request sent is to
      exactly `UPLOAD_URL`, and holds none of the file name, the student's names, the student id, the folder
      id or the token; the name and folder are read back out of the multipart body; the token is in the
      `Authorization` header. `file-send.test.mjs` checks every address of a 27-file run is that one constant.*
- [x] `node tools/test.mjs` passes, and the seam check passes.
      *Evidence: `node tools/test.mjs` → exit 0, 64 files `ok` (the four new ones, `file-job`, `file-send`,
      `section-pdf` and `upload-pdf`, among them), `all passed`; its first line `ok    check-core.mjs: 22 file(s)
      under app/core/`, and `node tools/check-core.mjs` alone → `check-core: ok, 22 file(s) under app/core/,
      nothing reaches outside the core`. `core/logic/file-job.js` imports only `./naming.js` and is handed the
      libraries as a function; `core/pdf/section-pdf.js` imports nothing and reads `libs.PDFLib`. Conformance
      (`node c:/dev/edu-style-guide/tools/conformance.mjs c:/dev/portfolios --skip design/`) → `0 violations`,
      `PASS` (the one warning is the mockup's, as before).*

*2026-12-23, the implementer, on the laptop. Also seen in a real browser, with no Google: the installed
Chrome, headless, in a throwaway profile, at http://localhost:5178/ (service worker `portfolios-shell-v52`),
driven over its debugging port by a script outside the repo. The fictional review-30 backup restored, the
fictional `data/review-30-scan.pdf` read: "57 pages ready + 3 unresolved = 60 scanned"; under the list, File
to Drive, the ⚠ "Test only." callout and a disabled **File confirmed sections**; one Confirm → **File 1
confirmed section**, enabled, Confirm all ready still the .primary; Confirm all ready → **File 28 confirmed
sections**, now the .primary, Confirm all ready disabled and plain. No console error. Nothing was filed:
that is line 1, the owner's.*

**Nothing written.** Filing writes nothing to the year document or the store: the run and filing records are
WO-5.4's, the tags WO-5.3's. `file-job.test.mjs` hands a store whose `update()` throws; `file-send.test.mjs`
holds the year unchanged after a run. So the app does not know what it filed, and filing the same scan twice
uploads every section twice: that is why filing is switched on at `localhost` only, the screen says it is a
test, and the button is disabled once a scan has filed something.

**At the desk (🙋), on the laptop in Chrome, about 15 minutes. Test folders and made-up students only.**

1. **Download a backup of your own year first** (Settings → *Download backup*). The steps below replace the
   open year with the fictional one.
2. In Google Drive, make four test folders, say *Test portfolio 1*, *Test portfolio 2*, *Test portfolio 3*,
   *Test portfolio 4*.
   Nothing real in them, and shared with nobody.
3. In a terminal in `c:\dev\portfolios`: `node tools/make-review-scan.mjs`, then `node tools/serve.mjs`.
   Open http://localhost:5178/ in Chrome. Reload once if an older shell shows: the service worker moves
   to v52.
4. Settings → restore `data/samples/portfolios-2024-2025-review-30-backup.json`. Sign in to Google
   (Settings). On the Roster screen of *Sample Review Block*, set the folders of **Alder, Bram** to *Test
   portfolio 1*, **Rowan, Cleo** to *Test portfolio 2* and **Hazel, Gwen** to *Test portfolio 4*
   (two students can never share a folder: the app refuses one another student holds) (Change folder…, then pick or paste the folder's link). Every other student keeps a made-up folder id
   that Drive does not have. (Not Willow, Ada: her cover is missing from the stack, so her pages are held.)
5. **File a scan**: drop `data/review-30-scan.pdf`. Pass: 57 + 3 = 60, as in WO-4.7. Under the list,
   **File to Drive**, a ⚠ callout starting "Test only.", and a disabled **File confirmed sections**.
6. Confirm the rows of **Alder, Bram**, **Rowan, Cleo** and **Hazel, Gwen** (⚠ Long, 3 pages: her lined
   sheet). Pass: the button reads **File 3 confirmed sections**; Confirm all ready is still the solid one.
   Note each row's file name and page range.
7. **The folder changed after the review**: go to the Roster screen and change Hazel, Gwen's folder to *Test
   portfolio 3*. Come back to **File a scan**. Pass: the review is as you left it, three confirmed.
8. Tap **File 3 confirmed sections**. If asked, sign in. Pass: the line says "Filing 1 of 3: …" and so on,
   then a green ✓ callout: "Filed 3 of 3 confirmed sections.", one line per student with the file name, and
   "Not filed, as the review left them: …" for the rest. The button is disabled; the line says to choose the
   scan again to file again.
9. In Drive, open each test folder. Pass: *Test portfolio 1* holds exactly one PDF, named as Alder, Bram's
   row showed (`Unit 3-4 - Sample essay - Alder, Bram.pdf`); *Test portfolio 2* exactly one, Rowan, Cleo's;
   **Hazel, Gwen's is in *Test portfolio 3***, the folder set after the review, and *Test portfolio 4* is empty.
   Open each PDF: its page count is the row's page count, page 1 is that student's cover sheet (their name on it), and the next pages are
   the ones after it in the scan, nothing more.
10. Optional, a refusal: choose the scan again, confirm one student who still has a made-up folder, and File.
    Pass: an amber ⚠ callout naming that student's pages, "Google refused the file (…)" with Google's status, and
    "Filed 0 of 1 confirmed section." Nothing lands anywhere.
11. Restore your own year from the backup in step 1. Delete the test folders and `data/review-30-scan.pdf`
    when done.

Record here what Drive showed: the three file names, the folders, the page counts, and anything that did
not match.

**To re-run the Node checks** (any computer with Node): `node tools/test.mjs`, then `node
tools/tests/file-job.test.mjs`, `file-send.test.mjs`, `upload-pdf.test.mjs` and `section-pdf.test.mjs` to
see the checks by name. Pass: none prints `FAIL`.

### WO-5.3 — Tag every upload

- [x] A filed PDF shows the five properties (read back with `findFiledFiles()`).
      *Evidence: 2026-12-23, the owner, in Chrome at http://localhost:5178/ (service worker v53), signed in to
      Google, by the steps in TESTING.md § WO-5.3. `findFiledFiles()` in the console, on real Drive, gave one
      row: `Unit 3-4 - Sample essay - Alder, Bram.pdf`, `trashed` false, `pf` 1, `studentId` RV02RA,
      `assignmentId` a_review30, `runId` rn_9zfqpalgdz, `pages` 2-3. The PDF moved to the trash and the list
      read again: the same row, `trashed` true.*
      *Checked without real Drive, before: `tools/tests/file-send.test.mjs`,
      "READ BACK FROM DRIVE": the whole tap run twice against the stand-in Drive, 56 PDFs, each read back by
      `findFiledFiles()` with exactly `pf: "1"`, its `studentId`, `assignmentId`, its run's `runId` and
      `pages`; one run's 28 and one student's 2 picked out. And in Playwright, 2026-12-23, at
      http://localhost:5178/ (service worker v53), with a stand-in for Google's sign-in and Drive put in the
      page: the review-30 year, `data/review-30-scan.pdf` dropped in, Alder, Bram, Rowan, Cleo and Hazel, Gwen
      confirmed, **File 3 confirmed sections** tapped → "Filed 3 of 3 confirmed sections."; then the code in
      step 5 below listed the three, with `pages` 2-3, 4-5 and 12-14, and one `runId`, `rn_rz8okc3glb`. No
      console error, and nothing refused by the Content Security Policy.*
- [x] Every Drive search names only app-wide tags (and, for snapshots, the prompt's SHA-256), and the
      filed-PDF search names only `pf`; the test proves no student id, name or run id can reach a query
      string.
      *`tools/tests/google-queries.test.mjs` (new): READ, every address `app/google/`
      sends to is read out of the source and held to a list, and each constant to its exact text, so a new or
      changed one fails; RUN, every adapter function is run with a made-up student's name and id and a run id
      given wherever it takes one, and no address sent (11 kinds of call, later pages included) holds any of
      them. The verifier put a student id into the address in a scratch copy, and three test files
      failed. **Reworded by the owner, 2026-12-23**: the line said every search holds only `pf`. The new search
      names `pf` alone. The older ones name other app-wide tags: `pfTemp` (WO-3.9's sweep), `pfRole` (the
      snapshots folder) and `pfRole` with `pfSha256` (WO-3.12, the fingerprint of the
      blank prompt that CLAUDE.md allows). None can hold a student or a run. Also: reading a second page sends
      Google's own `pageToken` back to it, in the address.*
- [x] `node tools/test.mjs` passes, including `addresses.test.mjs`.
      *Evidence: 2026-12-23, exit 0, 66 lines `ok` (the two new files among them), `all passed`; `ok
      check-core.mjs: 23 file(s) under app/core/`; `ok    tools/tests/addresses.test.mjs`, which lists the new
      list call and its page cursor. Conformance: `0 violations`, `PASS` (the mockup's one warning, as before).*

**What else the tests hold.** `tools/tests/find-filed.test.mjs` (new): the filter is in the page (the address is
the same whatever is asked); every page is read; a page refused, cut off, malformed, incomplete or repeated
refuses the whole list, never part of one; a trashed file is listed as trashed; a 401 drops the session once.
`file-job.test.mjs`, "TAGGED": 28 uploads, one run id, made once; the longest legal ids stay inside Google's
124 bytes a tag.

**At the desk (🙋), on the laptop in Chrome, about 5 minutes. A test folder and a made-up student only.**

1. **Download a backup of your own year** (Settings → *Download backup*). In Drive, make one empty test
   folder, shared with nobody.
2. In a terminal in `c:\dev\portfolios`: `node tools/make-review-scan.mjs`, then `node tools/serve.mjs`. Open
   http://localhost:5178/ in Chrome and reload once.
3. Settings → restore `data/samples/portfolios-2024-2025-review-30-backup.json`, and sign in to Google. On the
   Roster screen of *Sample Review Block*, set **Alder, Bram**'s folder to the test folder.
4. **File a scan**: drop `data/review-30-scan.pdf`, confirm **Alder, Bram** only, and tap **File 1 confirmed
   section**. Pass: "Filed 1 of 1 confirmed section."
5. In the same tab, without reloading (the sign-in is kept only in the page), press F12, open **Console**,
   paste this and press Enter. (Chrome may first ask you to type `allow pasting`.)

   ```js
   const { createFindFiledFiles } = await import('/google/find-filed.js');
   const { accessToken } = await import('/shell/auth.js');
   const out = await createFindFiledFiles({ token: accessToken })();
   console.table(out.ok ? out.files.map((f) => ({ name: f.name, trashed: f.trashed, ...f.appProperties })) : [out]);
   ```

   Pass: one row, `Unit 3-4 - Sample essay - Alder, Bram.pdf`, `trashed` false, `pf` 1, `studentId` RV02RA,
   `assignmentId` a_review30, `runId` starting `rn_`, `pages` 2-3. (The files WO-5.2's run made carry no tags,
   so they are not listed.)
6. In Drive, move that PDF to the trash, wait a few seconds, and in the console press the up arrow and Enter
   to run it again. Pass: the same row with `trashed` true.
7. Restore your own year from step 1's backup, and delete the test folder.

### WO-5.4 — Record each filing, and the run

**Nothing for you to run.** Everything here is in the app and its own storage, and Playwright and the tests reach
all of it. The upload itself is WO-5.2's, already seen on real Drive.

- [x] Each filing record holds every field data-model.md § Filings names, and is written as its upload lands.
      *`tools/tests/file-job.test.mjs`, "EACH FILING HOLDS EVERY FIELD" (28 filings, each compared whole: `id`,
      `run`, `studentId`, `assignmentId`, `folderId`, `fileId`, `name`, `pages`) and "THE ORDER" (each upload's
      intent is on disk before it starts; its filing is on disk, and the intent gone in the same save, before the
      next). In Playwright, 2026-12-23, http://localhost:5178/ (service worker v54), Google stood in by a script in
      the page, the review-30 year and `data/review-30-scan.pdf`: File 28 confirmed sections; IndexedDB read at each
      upload held that upload's pages in `open` and one filing more each time (0, 1, 2…); 28 filings at the end.*
- [x] A run that files nothing is still recorded, with its unresolved ranges.
      *`file-job.test.mjs`, "A RUN THAT FILES NOTHING": `done`, 0 + 60 = 60, 30 ranges with their reasons. In
      Playwright: one section confirmed, a 403 answered → the run in the record `done`, 0 filed, 60 unresolved, the
      refused section with its pages and 403, the other 29 ranges.*
- [x] The run's page totals balance on every run (a test, and on the File screen).
      *`file-job.test.mjs`, "THE TOTALS BALANCE": eight ways a run can end, each with every page of the scan in
      exactly one of `filings`, `unresolved`, `refused`, `open`. A scan whose sections do not cover its pages is
      refused before the first write. On the screen, in Playwright: "57 pages filed + 3 not filed = 60 scanned",
      also read from the live region; "0 pages filed + 60 not filed = 60 scanned"; and, with a connection lost at
      the third upload, "4 pages filed + 56 not known to be filed = 60 scanned".*
- [x] A save that fails stops the run before the next upload (a test).
      *`file-job.test.mjs`, "A SAVE THAT FAILS…": each of a run's first five saves failed in turn, once and for good;
      and a refusal's save. `file-send.test.mjs`, "STORAGE FULL MID-RUN", on the real store: two uploads, then none,
      and the callout says why and which file is in its folder unrecorded.*
- [x] A lock stolen while a write is in flight settles that save's promises `false`, never a hang, and stops
      the run before the next upload (tests in `store.test.mjs` and `file-job.test.mjs`).
      *`store.test.mjs`, "WO-5.4: A LOCK STOLEN WHILE A WRITE IS IN THE AIR": the held write's promise and that of an
      edit made during it are false at once, while the write is still held, whether it is then refused, fails or
      lands. `file-job.test.mjs`, "A LOCK STOLEN MID-RUN", on the real store: the run stops at two uploads without
      waiting for that write. In Playwright, the browser's own lock stolen during the second upload: two uploads,
      "This window can no longer save to the school year…", the button disabled, and that upload left in `open`.*
- [x] An interrupted run shows on the next load with its filings.
      *In Playwright: the third upload never answered, the page reloaded: with no scan read, the File screen shows
      "Filing review-30-scan.pdf was cut short (started Dec 23, 2026, 11:48 am). 2 files were filed and recorded.",
      "4 pages filed + 56 not known to be filed = 60 scanned", the open upload (pages 6–7, Birch, Dov) and the two
      files. Looked at on a desktop width and at 390 px: no sideways scroll. `file-send.test.mjs`, "A RELOAD MID-RUN",
      holds the same, that the run going on is not shown so, and that a read-only window does not claim it.*
- [x] `node tools/test.mjs` passes, and the seam check passes.
      *Evidence: 2026-12-23, exit 0, `all passed`; `ok    check-core.mjs: 24 file(s) under app/core/`. Conformance:
      `0 violations · 1 warning` (the mockup's, as before), `PASS`.*

**What else the tests hold.** The name filed stays the name the review showed as filings land, `(2)` never becoming
`(3)`, and the rows say the same during and after the run ("THE NAME DOES NOT MOVE"). Another year opened, a backup
without the run restored, or editing handed to another window stops the run, and nothing is written into the other
year. *(Since WO-5.5 that holds when every earlier section of the pair files; see there for when one does not.)* No save waits for the store's 800 ms debounce (the test's clock never moves; in Playwright 28 sections and
their 58 saves took about a third of a second, with Google answering at once).

**Still a test on localhost.** `filingAllowed()` in `app/shell/file-send.js` is unchanged.

**To re-run the Node checks**: `node tools/test.mjs`, then `node tools/tests/file-job.test.mjs`,
`file-send.test.mjs` and `store.test.mjs` to see the checks by name.

### WO-5.5 — `(2)` and `(3)`, never an overwrite

**Nothing for you to run.** The names are the app's own, and the upload call is WO-5.2's, unchanged and already seen
on real Drive.

*In Playwright below means: 2026-12-23, http://localhost:5178/ (the v55 files, service worker blocked), headless
Chrome driven by Playwright, Google stood in at the network and its sign-in by a script in the page, the review-30
year, `data/review-30-scan-duplicate.pdf` read for real, **Both are theirs** tapped on Rowan, Cleo's two sections.*

- [x] The second filing for a student and assignment is named `(2)`, the third `(3)`, from the record.
      *`tools/tests/file-job.test.mjs`, "WO-5.5: ONE AT A TIME…" (one section filed in three runs: none, `(2)`, `(3)`) and
      "WO-5.5: THREE RUNS OF ONE STUDENT'S PAIR" (none and `(2)`, `(3)` and `(4)`, `(5)` and `(6)`).
      `never-overwrite.test.mjs`, "a filed file deleted in Drive still counts". In Playwright: the scan filed, the page
      reloaded and the scan filed again: "…Rowan, Cleo.pdf", "… (2).pdf", then "… (3).pdf", "… (4).pdf", in the
      requests and in IndexedDB. Over the filed year (Cleo filed twice): `(3)` and `(4)`.*
- [x] No code path in `app/google/` updates or replaces an existing file (a grep for update and PATCH calls).
      *No PATCH or PUT is sent anywhere in the folder, and a filed PDF is one POST to `files.create`. The grep is not
      empty: `export-tab.js` sends one Docs `:batchUpdate` and two `DELETE`s. All three act only on the app's own
      temporary copy of the prompt (the copy that export made, or a leftover one carrying the `pfTemp` tag), never the
      teacher's Doc or a filed PDF. That is the whole claim: those copies are changed and deleted.
      `tools/tests/never-overwrite.test.mjs` (new) lists every call that is not a GET, so a new one fails until it is
      read, and runs a second filing and an export against the stand-in Drive: the earlier PDFs and the Doc are the
      same afterwards.*
- [x] Two sections for one student in one run file as two files, numbered.
      *`never-overwrite.test.mjs`, "two sections of one student are two files, numbered". In Playwright: 29 uploads, all
      POSTs to the one constant address, hers "…Rowan, Cleo.pdf" and "…Rowan, Cleo (2).pdf"; 29 filings; "59 pages
      filed + 3 not filed = 62 scanned".*
- [x] `node tools/test.mjs` passes.
      *2026-12-23, exit 0, `all passed`, `ok    check-core.mjs: 24 file(s) under app/core/`. Conformance:
      `0 violations · 1 warning` (the mockup's, as before), `PASS`.*

**When the first of a pair is not filed.** The number is counted at each upload, so the row's `(2)` is a forecast, and
its line now ends "this will be (2) if that one is filed too" (WO-4.11 and WO-4.14 above quote it without those words).
In Playwright, the first refused with a 403, and again with the first not confirmed: the second is filed with no
`(2)`; the result says "(its row said … (2).pdf; the name is made from what is on record when the file is sent)"; its
row then reads "Filed under this name"; and the first, filed later, is `(2)`. Before this work order both would have
been `(2)`. Looked at at 390 px: no sideways scroll.

**An upload that may have landed counts.** In Playwright, the first answered with a 503: the second is `(2)`, and the
first's row says "Already filed once, and an earlier upload of theirs may be in the folder: this will be (3)", which
is what it is then filed as. Why, and what WO-5.7 has to settle: docs/data-model.md § Filings.

### WO-5.6 — A refused upload fails loudly for that student

**You have 1 thing to run, deferred:** what Google answers once the app's access is removed (line 4 here, and WO-2.2's
line 4). Steps 1 to 7 below were run on 2026-12-23 and closed line 1. *Slow 4G* at step 9 is too fast to interrupt.

*In Playwright below means: 2026-12-23, http://localhost:5178/ (the v56 files), Google stood in by a script in the page
(uploads, sign-in and Picker), the fictional review-30 year, `data/review-30-scan.pdf` really read: 28 ready sections of
60 pages. Once at desktop width, once at 390 px. No real account was used.*

- [x] A section whose folder refuses (a test folder the account cannot write to) is named with its student, and the
      other sections file.
      *Ticked 2026-12-23 on the owner's run on real Drive, at http://localhost:5178: of two confirmed sections, Alder, Bram's
      filed and Birch, Dov's (pages 6–7) was refused and named, "Google's answer: 403 insufficientParentPermissions"; 2
      pages filed + 58 not filed = 60 scanned. Before that, with a stand-in: in Playwright, a 403 for Birch, Dov, a
      404 for Linden, Finn and a 503 for a third: each named with its pages and Google's number, the other 25 confirmed
      sections tried, 24 filed (Hawthorn, Dot's folder had been removed after the review, and she is named too). The
      refused rows are held: ✕ Refused, "Dov Birch's folder refused the file (Google's answer: 403)…", **Pick this
      folder…** and **File again**. In IndexedDB both are in the run's `refused`, and the 503 stays in `open`: Google may
      have kept that file, so it is held as "May be filed" and never sent again here. Node: `file-send.test.mjs`, "WO-5.6: A
      FOLDER THAT REFUSES…" and "EVERY FOLDER REFUSES…" (one button files them all again).*
- [x] Pick this folder, then the retry, files that section into the newly picked folder.
      *In Playwright: a new folder picked for Birch, Dov shows the Roster's own confirmation, now → after; until **Change
      folder and file** nothing is saved or sent; then his folder is changed and only pages 6–7 are sent, to the new one,
      as a second run (2 pages filed). At 390 px the same for Larch, Iris. The same folder picked again (Linden, Finn):
      no dialog, filed at once. Nothing is sent or saved when the picker is cancelled, when something other than a
      folder is picked, or when the folder is another student's ("already the folder of Larch, Iris"). Node:
      `file-send.test.mjs`, "WO-5.6: A FOLDER THAT REFUSES…". On real Drive, 2026-12-23, the owner: Birch, Dov's PDF arrived in
      the newly picked test folder.*
- [x] A 401 mid-run pauses after the current section; signing in continues from the next one, with nothing filed twice
      (a test with a fake adapter).
      *`file-job.test.mjs`, "WO-5.6: A 401 MID-RUN…" and the five after it. The section Google answered 401 was not
      filed, so it is the first one sent on going on. In Playwright, a 401 on the 10th upload: "Filing is paused: the
      Google sign-in has ended. 6 of 28 filed so far.", pages 21–22 named as not sent, 19 to go, said in the live
      region; the review locked. A sign-in window closed: still paused, nothing sent. Signed in: 21–22 first, then the
      rest; 24 files, 24 different names, one run.*
- [ ] 🙋 On test folders: removing the app's access in Google account settings mid-run pauses the run with a sign-in
      request, and signing in again continues it. What Google returned is recorded in `TESTING.md` and DESIGN.md's "still
      untested" line is replaced with the result. The same run closes WO-2.2's owed line 4 (a Drive call answered 401 ends
      the session): tick it in `TESTING.md` and set WO-2.2 to `✅ DONE`.
      *⏳ Deferred by the owner, 2026-12-23: the test files upload too fast to remove the access mid-run by hand. Not run.*
- [x] `node tools/test.mjs` passes.
      *2026-12-23, exit 0, `all passed`. Conformance: `0 violations · 1 warning` (the mockup's, as before), `PASS`.*

**No answer, then Try again.** In Playwright at 390 px, the network gone during the 4th upload: paused, 3 filed, pages 8–9
(Cedar, Esme) said to be possibly in the folder. **Try again** twice while still down: one small question to Google each
time, no upload. Back up: the rest filed, and 8–9 not sent again.

**A page closed while paused.** Reloaded: the run is listed as cut short with every file it filed, those filed
separately from the same scan, and any upload left unknown, whichever run of that scan left it.

**At 390 px:** no sideways scroll, and with the touch rules applied the new buttons are 44px high. Found and fixed there: a
refused row's five buttons ran past its edge, with Exclude out of reach; they wrap now.

**At the desk (🙋), on the laptop in Chrome, about 25 minutes. Test folders and made-up students only.**

1. **Download a backup of your own year first** (Settings → *Download backup*). The steps replace the open year with the
   fictional one.
2. In Google Drive make four empty test folders, *Test portfolio 1* to *4*, shared with nobody. If you have a second
   Google account, make *Test view only* in it and share that folder with your usual account as **Viewer**. Without one,
   skip it: the made-up folder ids below are refused too, as folders Google cannot find.
3. In a terminal in `c:\dev\portfolios`: `node tools/make-review-scan.mjs`, then `node tools/serve.mjs`. Open
   http://localhost:5178/ and reload once, so the service worker moves to v56.
4. Settings → restore `data/samples/portfolios-2024-2025-review-30-backup.json`, and sign in to Google. On the Roster
   screen of *Sample Review Block* set the folders: **Alder, Bram** *Test portfolio 1*; **Rowan, Cleo** *Test portfolio
   2*; **Hawthorn, Dot**, the last in the stack, *Test portfolio 3*; and **Birch, Dov** *Test view only*, by its link (or leave his made-up one).
   Everyone else keeps a made-up folder.
5. **File a scan**: `data/review-30-scan.pdf`. Confirm only **Alder, Bram** and **Birch, Dov**.
6. **A real refusal.** Tap **File 2 confirmed sections**. Pass: Alder files, Birch, Dov is named as refused, and his row
   has **Pick this folder…**. **Write down the number on his row** (403 or 404). If his file was taken instead,
   write that down.
7. Tap his **Pick this folder…** and choose *Test portfolio 4*. Pass: a confirmation naming the old and new folder; after
   **Change folder and file**, his PDF is in *Test portfolio 4*.
8. **Get ready to remove the access.** In a second window beside the first, open https://myaccount.google.com/connections
   (Google Account → Security → *Your connections to third-party apps & services*), choose Portfolios, and stop with
   the last confirming button in view. Google may word these differently.
9. In the Portfolios window press F12, open **Network**, and set the throttling menu from *No throttling* to *Slow 4G* or
   slower, so the run is long enough to interrupt.
10. **Confirm all ready**, then File. The made-up folders are refused one by one: that is expected. Once the line
    says about "Filing 5 of …", press Google's confirming button in the other window. Note the count at that moment.
11. **Write down what Google did**, whichever it was:
    - the run paused, "the Google sign-in has ended": the count when it paused, so how many uploads Google still
      answered after the removal. In the Network list, click the last red `files?uploadType=multipart` line: its
      **Status**, and the `message` and `reason` under **Response**. Do not copy the **Headers** tab: it holds the
      sign-in token;
    - or it did not pause: the number Google gave on the uploads after the removal, or that they went on being answered
      as before until the end. That is a result too. Leave line 4 and WO-2.2 open, and stop at step 14.
12. While it is paused, look in Settings. Pass: it says you are not signed in. This is WO-2.2's line 4. Close Settings.
13. Set the throttling back to *No throttling*. Tap **Sign in and go on**. Google asks for permission again: leave its
    Drive box ticked. Pass: filing goes on by itself to the end, and *Test portfolio 1*, *2*, *3* and *4* each hold
    **exactly one** PDF.
14. Restore your own year from step 1's backup, sign in again, and delete the test folders and
    `data/review-30-scan.pdf`.

**What it closes.** Paused at step 11, signed out at step 12 and carried on at step 13: line 4 here, WO-2.2's line 4 (then
WO-2.2 is `✅ DONE`), and DESIGN.md's "Still untested" line, replaced with what step 11 recorded. Step 6 closes line 1.

**Without the timing (⏳ deferred, about 5 minutes once steps 1 to 5 are set up).** Signed in, with the scan reviewed and its
sections confirmed but nothing filing, remove the app's access at https://myaccount.google.com/connections, wait a minute,
then tap File. If Google answers 401, filing pauses at the first section it refuses that way; go on from step 11. This
shows what Google returns and closes WO-2.2's line 4. It is not strictly "mid-run", so whether it also closes line 4 here is
the owner's call.

*What Google returned:* on Birch, Dov's row in step 6, **403 `insufficientParentPermissions`** (2026-12-23). After the app's
access is removed: not known, deferred.

### WO-5.7 — Rebuild and check the record from Drive

**Nothing for you to run.** The check on real Drive was run by the owner on 2026-12-23 and passed ("At the desk", below, with
what Google did). It shows what a stand-in cannot, that Google's own list says what the app expects.

*In Playwright below means: 2026-12-23, http://localhost:5178/ (the v57 files), Google stood in by a script in the page
(uploads, sign-in and the list), the fictional review-30 year, `data/review-30-scan.pdf` really read, and IndexedDB read
before and after each step. The page's clock was put six minutes on where the five-minute wait is meant. No real
account was used. Node: `tools/tests/reconcile-drive.test.mjs` (the rules) and the "WO-5.7:" checks of
`file-send.test.mjs` (the screen, on the real store).*

- [x] An interrupted run's open upload that landed becomes a filing after the check; one that did not is
      closed and its section can be filed again.
      *In Playwright: a run closed during its 5th upload, with two uploads open, one whose file was in Drive (pages 6–7, Birch,
      Dov) and one whose was not (10–11, Linden, Finn). On the next load the callout offered the check, and nothing was asked
      of Google until the tap. After **Record 2 changes**: 6–7 a filing, 10–11 out of `open` and in `unresolved` as
      `not_uploaded`, "8 pages filed + 52 not filed = 60 scanned". The scan chosen again, 10–11 alone filed, under the same
      name. With the scan still on the screen (two 503s): "May be filed" became ✓ Filed for one and ready to confirm
      for the other, the run ended at 55 + 5 = 60, and the second was filed. Node: "AN INTERRUPTED RUN…", "CUT
      SHORT, AND IT LANDED…", "…IT DID NOT LAND…", "WITH THE SCAN STILL ON SCREEN…".*
- [x] With the record's filings removed (a restored older backup), the check proposes every tagged file as a
      filing, and confirming restores them.
      *In Playwright: filings and runs emptied, 27 files in Drive, all 27 offered by student and name, 0 filings on disk
      until **Record 27 changes**; then 27, each with the file id, name, pages, student and folder it had before. Three
      runs as "restored", dated from Drive. A check after that had nothing to add. Another year's file was shown and
      left alone. Node: "A RECORD LOST…" (both files).*
- [x] A filed file trashed in Drive is named as gone, and nothing in the record is deleted.
      *In Playwright: one file in the trash, one deleted for good: "in Drive's trash" and "no longer listed", no button
      to record anything, the record the same byte for byte. Node: "GONE…" (both files); put back, it is no longer gone.*
- [x] The check's only Drive search is by the `pf` tag (WO-5.3's test covers it).
      *In Playwright the check sent one address, `files.list` with `appProperties has { key='pf' and value='1' }`. It now asks for
      `createdTime` too. `google-queries.test.mjs` holds the whole address and `addresses.test.mjs` the call.*
- [x] `node tools/test.mjs` passes.
      *2026-12-23: every line ok, "all passed", exit 0. The first full run failed one check, folder-change (a list of the core files that may name `folderId`); `reconcile-drive.js` was read and listed there with its reason, and the suite was run again. Conformance: 0 violations, 1 warning, in mockups/interface.html, which this work order did not touch.*

**What was tried and changed nothing** (Playwright, the record compared before and after): the sign-in window closed, and
blocked; no network; Google answering 500; an empty list, as from another account (it says so, and calls nothing gone);
an upload a few seconds old and not listed ("Check again in five minutes"); **Leave the record as it is**.
While filing, the button is off and says why. In Node only: a 401, anything recorded between the list and the confirmation, a
read-only window, a paused run, a run settled from another window while it was paused.

**An upload stamped in the future waits** (the clock was set back after it started). Node: "AN UPLOAD STAMPED IN THE FUTURE":
not listed, it is never offered as not uploaded until the clock is five minutes past its stamp; listed, it is offered as filed.
On the screen ("CUT SHORT, AND IT DID NOT LAND", `file-send.test.mjs`): it says the start time is ahead of this computer's
clock, and there is nothing to record. In Playwright, 2026-12-23, at 390 px, the check drawn from a made-up record and list
in the page (nothing stored): stamped 12:10 and checked at 12:01, those words and no Record button; at 12:15, offered as not
uploaded; listed, offered as filed.

**A number already used stays used.** Node: "AN UPLOAD CLOSED AS NOT UPLOADED after a later file was numbered past it"
and "ONLY SOME FILINGS RESTORED": the next is `(4)`, in the row and in the file's own name.

**At 390 px and 1024 px:** no sideways scroll at 390; with the touch rules applied by script, each of the check's buttons is
44px high.

**At the desk (🙋), on the laptop in Chrome, about 15 minutes. Test folders and made-up students only.**

1. **Download a backup of your own year first** (Settings → *Download backup*).
2. In Google Drive make two empty test folders, *Test portfolio 1* and *2*, shared with nobody.
3. In `c:\dev\portfolios`: `node tools/make-review-scan.mjs`, then `node tools/serve.mjs`. Open http://localhost:5178/ and
   reload once, so the service worker moves to v57.
4. Settings → restore `data/samples/portfolios-2024-2025-review-30-backup.json`, and sign in to Google. On the Roster screen
   of *Sample Review Block* set **Alder, Bram** to *Test portfolio 1* and **Rowan, Cleo** to *Test portfolio 2*.
5. **File a scan**: `data/review-30-scan.pdf`. Confirm only **Alder, Bram** and **Rowan, Cleo**, and file them.
6. At the foot of the screen tap **Check against Drive**. Pass: the record and Drive agree. PDFs from earlier tests may be
   listed as not on the record: read them, and **do not** record them. If one of the two just filed is "no longer listed",
   write down the time and check again each minute: how long Google takes is worth knowing.
7. **An upload with no answer.** Press F12 → **Network** → set *No throttling* to *Offline*. Confirm **Birch, Dov** and file.
   His row says "May be filed". Set the menu back to *No throttling*. Check at once: his upload cannot be settled yet.
   Six minutes later, check again. Pass: it is offered as not uploaded.
8. **Gone.** In Drive move Alder's PDF to the trash; delete Rowan's and then delete it from the trash too, for good.
   Check again. Pass: Alder's is "in Drive's trash", Rowan's "no longer listed". Put Alder's back from the trash.
9. **The record rebuilt.** Settings → restore the same fictional backup as in step 4, which has no filings. Check. Pass:
   Alder's PDF is offered. Tap the **Record** button, and check once more. Pass: it is not offered again. (Older test files offered with
   it are of the same fictional year, so recording them here does no harm.)
10. Restore your own year from step 1's backup. Delete the test folders and `data/review-30-scan.pdf`.

*What Google did (the owner, 2026-12-23, real Drive; all passed):*
- *Step 6: the record and Drive agreed. How soon the two new files were listed was not timed.*
- *Step 7: the run ended "Filed 0 of 1 confirmed section, then filing stopped", with "no answer from Google" for Birch, Dov (the
  only section confirmed, so the run stops and does not pause). At 7:28 pm his upload could not be settled yet; at 7:35 it was
  offered as not uploaded. The 7:28 check also showed three PDFs not on record, in Drive's trash, and left them alone.*
- *Step 8: at 7:35 Alder's was "in Drive's trash" and Rowan's, deleted for good, was "no longer listed": a file deleted for good
  leaves Google's list within minutes.*
- *Step 9: Alder's PDF, put back from the trash, was offered at 7:36 and recorded; the check after it did not offer it again. A
  filing whose run is not on record is offered only when Google gives its creation date, so that date came through.*

### WO-5.11 — Filing switched on for the live site

**One sitting for you, after the push (🙋, about 15 minutes): "At the desk", below.** It is the first filing from
the live site to real Drive, which nothing run here can show.

*"In Chrome" below means: 2026-12-23, headless Chrome 159 driven by Playwright, the v58 files from `node tools/serve.mjs`,
opened **under each host's own name** (a Chrome resolver rule sent the name to this computer, so `location.hostname` was
the real one and nothing stood in for `filingAllowed()`). Google was stood in: every request off this computer was answered
by the script, and its names could not be looked up, so nothing reached Google or the live site. The fictional review-30 year,
`data/review-30-scan.pdf` really read. Node: `tools/tests/file-send.test.mjs`.*

- [x] `filingAllowed()` is true for `portfolios.hwgteach.com` and `localhost` only: a preview host, a lookalike
      (`portfolios.hwgteach.com.example.com`), an empty name and none at all are refused (a test).
      *Node: "WHERE FILING WORKS": the two hosts, then 22 refused, among them `abc123.portfolios.pages.dev`, subdomains, the
      lookalike, capitals, a trailing dot, a LAN address, `127.0.0.1`, an empty name, `undefined` and `null`. In Chrome:
      `preview.portfolios.hwgteach.com` and the lookalike both had the button and Check against Drive disabled, said where
      filing works, and a tap sent nothing. (A `.pages.dev` name was not opened: Chrome takes `.dev` only over HTTPS.)*
- [x] Only confirmed sections can be sent, as before: the existing tests for it pass unchanged.
      *`file-job.test.mjs` is untouched. In `file-send.test.mjs`, "EACH CONFIRMED SECTION LANDS…" and every other check but
      "ON THE LIVE SITE" is untouched, and all pass. In Chrome, on the live name: one section confirmed, one PDF uploaded,
      "2 pages filed + 58 not filed = 60 scanned".*
- [x] No text on the live site calls filing a test or not switched on (a search of `app/`), and localhost still
      asks for test folders.
      *The search ("switched on", "being tested", "test only", "as a test", "filing for real", "localhost only", "later,
      Portfolios") leaves `TEST_WORDS`, drawn on localhost only, and comments that are true. In Chrome on the live name, the
      whole page's text, hidden dialogs included, had none of them. `fileSendTest` was `display: none`, 0 px high and absent from
      the accessibility tree, the button 10 px under its label, at 1280, 1024 and 390 px, with no sideways scroll. On
      localhost the "Test only" callout was there, asking for test folders.*
- [x] 🙋 On the live site after the push, with the test roster and test folders: a confirmed section files, opens
      from its test folder, and shows as filed.
      *Ticked 2026-12-23 on the owner's run on the live site ("What happened", below). Before it, in Chrome on the live name with Google stood in, the section filed into its student's folder id,
      its row said Filed, and Check against Drive agreed with the record.*
- [x] `node tools/test.mjs` passes.
      *2026-12-23: "all passed", exit 0. Conformance: 0 violations, 1 warning, in mockups/interface.html, which this work
      order did not touch.*

**What else came on with it.** Check against Drive, File again, Pick this folder…, Sign in and go on, Try again and Stop filing
all ask the same `filingAllowed()`. In Chrome on the live name, a second window of the same year was read-only: File and
Check were disabled, each saying why, and taps on them asked nothing of Google.

**The policy (`app/_headers`) needed no change.** Uploads, the list and the question Try again asks go to
`www.googleapis.com`, sign-in to `accounts.google.com`, and the Picker to `apis.google.com` and `docs.google.com`: all are
in it already. In Chrome, under the policy, sign-in's script, an upload and the list went through with nothing in the console.
The live site was serving the same policy on 2026-12-23 (`curl`).

**At the desk (🙋), on the laptop in Chrome, after the push, about 15 minutes. Test folders and made-up students only.**
The test is done in a new Chrome profile, whose storage is its own. *Do not restore the fictional year in your usual
window: the app has no way to remove a year, and a restore replaces any 2024-2025 year there.*

1. **Back up the live record first.** In your usual Chrome open https://portfolios.hwgteach.com/ → Settings → *Download
   backup*. Do this for each school year you keep there. If there is none, go on.
2. **Be sure the new version is running.** Reload that page twice. Press F12 → *Application* → *Cache storage*: it must
   list `portfolios-shell-v58` and no older one. If it still says v57, wait a few minutes and reload again. Close the page.
3. In Google Drive make one empty test folder, *Test portfolio live*, shared with nobody.
4. In `c:\dev\portfolios` run `node tools/make-review-scan.mjs`, which makes `data/review-30-scan.pdf`.
5. Click your picture at the top right of Chrome → *Add Chrome profile* → continue without an account. In the new window open
   https://portfolios.hwgteach.com/, and check for v58 as in step 2.
6. Settings → restore `data/samples/portfolios-2024-2025-review-30-backup.json`, then **Sign in with Google**, with the account
   that has the test folder. On the Roster screen of *Sample Review Block* set **Alder, Bram** to *Test portfolio live*.
7. **File a scan**: choose `data/review-30-scan.pdf`. Confirm **only Alder, Bram**. Pass: there is no "Test only" callout, and
   the button says **File 1 confirmed section**.
8. Tap it. Pass: "Filed 1 of 1 confirmed section.", and his row says **Filed**.
9. In Drive open *Test portfolio live*, and open the PDF in it. Pass: it is Alder, Bram's cover sheet and page 2, and the file has
   the name his row shows.
10. Tap **Check against Drive**. Pass: his file is not among those missing. Files from earlier tests may be listed: do not record
    them.
11. **Write down**, below: the date, the version in step 2, whether steps 7 to 10 passed, and any red line in the Console
    (F12) in Google's or the app's words.
12. **Put things back.** Delete the test folder, and empty it from Drive's trash. Delete the new Chrome profile (your picture →
    *Manage Chrome profiles* → the three dots → *Delete*), which takes the fictional year with it. Delete
    `data/review-30-scan.pdf`. Your usual window was not changed, so there is nothing to restore; step 1's backup is only a
    safeguard.

*What happened (date, version, result):*
*2026-12-23, 8:44 pm, the owner, on the live site (v58 was being served). Steps 7 to 9 passed. Step 10 passed: the check listed no
file on record as missing from Drive. It did offer one PDF that is in Drive and not on this year's record, `Unit 3-4 - Sample
essay - Alder, Bram.pdf`. That is a different file from the one just filed, whose file id is on the record, and so most likely
left from an earlier test: the sample's student and assignment ids are the same each time. The Console was clean.*

### WO-5.8 — Progress, and a dropped run resumed

**Nothing left for you to run.** "At the desk", below, was the Drive half of line 4, and passed on 2026-12-24. Everything else
was run in Playwright or in Node.

*In Playwright below means: 2026-12-23, http://localhost:5178/ (the v60 files), Google stood in by a script in the page
(sign-in, uploads, the list), which counted every upload it was sent. The fictional review-30 year, and two scans made for this
from it: `wo58-class.pdf`, 30 students, 60 pages, all 30 ready, and `wo58-other.pdf`, 4 of the same students. IndexedDB was read
before and after each step. No real account was used. Node: `scan-record.test.mjs`, and the "WO-5.8:" checks of
`file-job.test.mjs` (the rules) and `file-send.test.mjs` (the screen, on the real store).*

- [x] The same scan chosen again after a reload: every section on record as filed is locked, **Confirm all ready**
      leaves it out, and nothing is uploaded twice, after a run cut short and after one that ended.
      *In Playwright, cut short: the page reloaded with 10 filed and one upload in doubt, the scan chosen again: 10 rows ✓
      Filed, 1 "May be filed", 19 ready. **Confirm all ready** gave "File 19 confirmed sections", and those 19 were all that was sent.
      Ended: reloaded with all 30 filed, 30 rows ✓ Filed, no Confirm on any, **Confirm all ready** and File off, and
      taps on them sent nothing (33 uploads before and after). Node: "AFTER A RUN THAT ENDED…" (under another file name), "AFTER A
      RUN CUT SHORT…", "SPLIT AND ASSIGNED BY HAND…" (sections filed otherwise than they are read again).*
- [x] **File again** on one filed row files that section alone, under the `(2)` its row showed, and no other.
      *In Playwright: Willow, Ada's **File again…** sent nothing and opened a panel naming "Unit 3-4 - Sample essay - Willow, Ada
      (2).pdf"; **File again as (2)** sent one upload under that name (32 to 33). Her row then showed it, the first file beside it, and
      offered `(3)`. Node: "FILE AGAIN on one filed row…": 3 other sections were confirmed and were not sent; refused, and with
      no answer.*
- [x] ✂ Progress shows each section's state and the running count.
      *In Playwright, during the 10th upload: 9 rows ✓ Filed, 1 ↻ Uploading, 20 ⏳ Waiting, "Filing 10 of 30: pages 19–20, Maple,
      Jory… 9 of 30 filed." Refused is ✕ Held with its reason. Node: "EACH SECTION'S STATE…".*
- [x] With the network cut after 10 of 30 uploads, resuming files the remaining 20 and nothing twice (on
      test folders, checked in Drive).
      *"On test folders, checked in Drive" is the desk run below, with six sections, passed 2026-12-24. The rest, in Playwright, with the network cut at the
      11th of 30, two ways. **In the page**, the 11th having landed though its answer was lost: **Try again** with the network still off
      sent nothing; with it on, 19 more. Check against Drive found the 11th and recorded it. 30 uploads, 30 files, 30 filings, no
      page twice, the run "done" at 60 + 0 = 60. **After a reload**, the 11th not having landed: the same run went on with 19; the check
      (clock ten minutes on) offered the 11th as not uploaded; recorded, it was filed last. 30 sections filed, none twice. So the
      remaining 20 are 19 and one: an upload Google never answered waits for the check, and is never sent on a guess. Node:
      "cut after 10 and resumed".*
- [x] After a reload, dropping the same scan resumes the run. A different scan does not resume it, and says so, but
      can be reviewed and filed as its own.
      *In Playwright: the same scan went on as the same run ("This goes on with the filing that was cut short, with 10 files
      filed so far", then "Filing 11 of 29"), one run on disk with one resumption. Before that, `wo58-other.pdf`: "wo58-other.pdf is
      a different scan, so it does not go on with this filing. You can review it and file it as its own. To go on with it, choose
      wo58-class.pdf again"; one of its sections was filed, as a run of its own, and the run cut short was unchanged. The file was
      chosen, not dragged: a drop goes to the same `readScanFile()`. Node: "A DIFFERENT SCAN…".*
- [x] `node tools/test.mjs` passes.
      *2026-12-23: "all passed", exit 0. Conformance: 0 violations, 1 warning, in mockups/interface.html, which this work
      order did not touch.*

**Also seen in Playwright.** At 1280 and 390 px: no sideways scroll. At 390 with the touch rules applied by script, **File again…**, **File
again as (2)** and **Cancel** are 44px high. The live region said "10 filed already and locked. This scan's filing was cut short:
confirm the rest, and File goes on with it", and each result. Opening the panel puts the focus on its button, and Cancel gives it
back. No console errors. Restoring a backup with nothing filed, the scan still open, unlocked its rows at once: the lock is the
record's.

**What the lock cannot know.** Paper scanned a second time makes a different file, so it is another scan and nothing of it is
locked; its rows show the `(2)` they would be filed under. The same is so of a filing restored from Drive for a run the
record lost: its row says "Filed before?" and stays ready.

**At the desk (🙋), on the laptop in Chrome, about 20 minutes. Test folders and made-up students only.**

1. **Download a backup of your own year first** (at http://localhost:5178/, Settings → *Download backup*), if you keep one there.
2. In Google Drive make six empty test folders, *Test portfolio 1* to *6*, shared with nobody.
3. In `c:\dev\portfolios`: `node tools/make-review-scan.mjs`, then `node tools/serve.mjs`. Open http://localhost:5178/ and
   reload twice, so the service worker moves to v60.
4. Settings → restore `data/samples/portfolios-2024-2025-review-30-backup.json`, and sign in to Google. On the Roster screen of
   *Sample Review Block* set **Alder, Bram**; **Rowan, Cleo**; **Birch, Dov**; **Cedar, Esme**; **Linden, Finn**; and **Hazel, Gwen**
   to *Test portfolio 1* to *6*, in that order. Everyone else keeps a made-up folder.
5. **File a scan**: `data/review-30-scan.pdf`. Confirm **only those six**. Do not use *Confirm all ready*.
6. Press F12 → **Network**, and set *No throttling* to *Slow 4G*, so there is time to cut it. Tap **File 6 confirmed sections**.
7. When the line says **Filing 3 of 6**, set the menu to **Offline**. Pass: filing pauses, "Google gave no answer", and one row
   says "May be filed". (If all six went through, start again from step 4 with the folders emptied, and cut it sooner.)
8. **Close the tab.** Open http://localhost:5178/ in a new one. Pass: a callout says filing `review-30-scan.pdf` was cut short, and
   lists what was filed.
9. Choose `data/review-30-scan.pdf` again. Pass: the filed ones are locked, with ✓ Filed, and one says "May be filed". Confirm **only
   the rest of the six**, and File. Pass: the line begins "This goes on with the filing that was cut short", and they file.
10. Six minutes after step 7, tap **Check against Drive**. **Record** records everything listed, so first read the list: if it
    offers a file from an earlier test, tap **Leave the record as it is**, move that old file to the trash in Drive (not the one
    in today's test folder), and check again. When only the one in doubt is offered, tap **Record**. If it was not in Drive, confirm
    that student and file.
11. **Look in Drive.** Pass: each of the six folders holds **exactly one** PDF, none with `(2)`, and each opens as that student's.
12. **File again.** On Alder, Bram's row tap **File again…**, read the name, then **File again as (2)**. Pass: *Test portfolio 1* holds
    two PDFs, the second ending `(2)`, and the other five still hold one.
13. **Put things back.** Restore your own year from step 1's backup. Delete the six folders and `data/review-30-scan.pdf`.

*What happened (2026-12-24, the owner, on real Drive; all passed):*
- *Steps 7 to 9: cut with Cedar, Esme's upload unanswered, so by the order of the list 3 had filed before it. In a new tab the
  callout and the locks were there, her row was held as "May be filed", and the other 2 filed.*
- *Step 10: at 5:31 am her upload was offered as not uploaded. With it was offered a PDF for Alder, Bram left from the night
  before's testing, which one tap of **Record** would have added too. Moved to the trash, it was not offered at 5:32. Recorded,
  and her section filed with no `(2)`.*
- *Steps 11 and 12: each of the six folders held one PDF, its own student's; then **File again as (2)** put a second in Alder,
  Bram's and in no other.*

### WO-5.9 — The run report

**Nothing for you to run.** The report reads this computer's record and asks Google nothing, so Playwright and Node reach all of it.
WO-5.10's fourth line has you use it on the real run.

*In Playwright below means: 2026-12-24, http://localhost:5178/ (the v61 files), the fictional review-30 year, Google stood in for by a
script in the page (sign-in and uploads). Nothing went to real Drive. Node: `run-report.test.mjs` (every shape of run),
`file-report.test.mjs` (the words, the file, the screen) and the "WO-5.9:" checks of `file-send.test.mjs` (through the File
screen, on the real store).*

- [x] Every run, including one that filed nothing, has a summary, reachable later.
      *In Playwright: a run with 26 filed, 1 refused and 3 unresolved opened its report as it ended; one where Google refused all 27
      did too ("None. No file was filed.", 0 + 59 = 59); a third was cut short by reloading during its 3rd upload. After the reload, with no
      scan chosen, all three were listed newest first and the two newest opened; the first had been opened after a reload of its own.
      The one cut short says so, with 2 filed, 1 in doubt and 53 pages with nothing on record. Node: also one ended in doubt, gone on
      with, taken over by a later run, and restored from Drive; a read-only window; 200 runs, ten shown and the rest behind **Show all**.
      A filing that never started (the sign-in refused, the scan file changed) writes no run and has no report: the callout says why.*
- [x] The downloaded report lists every filed, refused and unresolved section and the scan's SHA-256, and its
      file name holds only a date.
      *In Playwright, the first run's: the browser saved `2026-12-24.txt`. Read back beside the record as IndexedDB held it, none
      of the 26 filings (pages, file name, folder id), the 1 refusal or the 3 unresolved ranges was missing, and its SHA-256 was
      that of `review-30-scan.pdf` on disk. It starts with a byte order mark and has CRLF line ends. Node: the date is the run's own at
      11:30 pm, not UTC's next day; accents; a scan's name with line breaks in it forges no line; every reason on record has words.*
- [x] `node tools/test.mjs` passes.
      *2026-12-24: "all passed", exit 0. Conformance: 0 violations, 1 warning, in mockups/interface.html, not touched here.*

**Also seen in Playwright.** At 1280 and 390 px, no sideways scroll, the SHA-256 wrapping. At 390 with the touch rules applied by script,
**Open the report**, **Close the report** and **Download this report** are 44px high. The live region says the result and "This
filing's report is below". The download leaves the focus on its button and the address bar as it was. No console errors.

**What a report cannot say.** Google's word for a refusal (a full Drive, say) is on the screen only while the page that filed is
open; the record, and so the report, has its number. A folder is named only when it is the folder the student has now. Otherwise
the report gives the id the file went to and says NOT.

**At the desk (🙋):** nothing.

### WO-5.12 — File all refused sections again leaves the ⚠ Long ones to you

*Changed since, by the owner, 2026-12-24 (v64): while it leaves any ⚠ Long ones the button says **File 3 refused sections again**, without “all”. With
none left out it still says **File all …**. The evidence below quotes v63's words. Checked in Node (`file-send.test.mjs`).*

*What was run.* `file-review.js` `inAgain()` is the one rule for what **File all … refused sections again** sends and for the number on it: a
section only a refusal holds, that is not ⚠ Long now. The callout under File says how many refused ⚠ Long ones are left. Service worker v63.
Checked in Node (`file-send.test.mjs`, 3 new checks) and, on 2026-12-24, in the installed Chrome driven by a Playwright script outside the repo, at
http://localhost:5178/, Google stood in for by the script; nothing reached Google. The year was the fictional review-30 sample. The scan was made for
this: six students, 2, 2, 2, 3, 3 and 3 pages, 15 in all. The norm is 3, so none is ⚠ Long; with pages 13–15 excluded it is 2, and 7–9 and 10–12 are.

- [x] A section swept, refused, and then turned ⚠ Long by a change elsewhere is not sent by File all N refused sections
      again: none of its pages are in the uploads. The same test fails on the code as it was.
      *Evidence: on the v62 code, in Chrome: Confirm all ready ticked 6, Google refused all 6, pages 13–15 excluded, and "File all 5
      refused sections again" sent 1–2, 3–4, 5–6, **7–9 and 10–12**. On v63, the same taps: "File all 3 refused sections again" sent 1–2, 3–4 and 5–6,
      and no other. Node: "WO-5.12: SWEPT, REFUSED, THEN TURNED ⚠ LONG…" reads the pages out of each PDF sent; run on the v62 code first, it failed.*
- [x] The number on the button equals the number of sections it sends, and the button is not drawn when it would send
      fewer than two.
      *Evidence: in Chrome, 3 on the button and 3 uploads; then no button. Node: "WO-5.12: THE NUMBER ON THE BUTTON…": 6, 3, 5 (the excluded one
      assigned back, so none is long), 3, 3 after they are refused again, 2 (one assigned to a student who has a section), then no button with 1 and
      with 0 left. None while a filing runs or is paused.*
- [x] The screen gives the number of refused ⚠ Long sections left and what to do about them, including when no button is
      drawn.
      *Evidence: in Chrome, over the button and again once it had gone: "2 refused ⚠ Long sections are left for you, since another student’s pages may be
      inside them: look at their pages, then tap File again on each row." With one left: "1 refused ⚠ Long section is left for you, since another
      student’s pages may be inside it: look at its pages, then tap File again on its row." The live region says it too, after the change and after each
      filing. Recording a check against Drive takes the result away and leaves the refused rows: the words are then in a callout of their own (seen in Chrome).*
- [x] A refused ⚠ Long section is sent by its own File again in one tap.
      *Evidence: in Chrome, one click (1280 px) and one touch (640 px) on pages 7–9's File again: one upload, 7–9, 3 pages. Node: the same.*
- [x] With no refused section ⚠ Long, the button, its number and every word are as before.
      *Evidence: six sections of 2 pages, refused and filed again, in Chrome on the v62 code and on v63: the button, the callout's head, sum and closing
      lines, the line under Review and the live region are the same, character for character, at both widths. Node: every older check passes unchanged but "EVERY
      FOLDER REFUSES…", whose class has a ⚠ Long section, so 28 became 27.*
- [x] Checked in Chrome by Playwright with uploads refused by a stand-in for Google, at desktop width and at 640 px.
      *Evidence: all of the above at 1280 px, and at 640 px with touch. The button is 44 px high at 640. No sideways scroll and no page error.*
- [x] `TESTING.md` § WO-5.10's steps match the screen.
      *Evidence: step 1 asks for v63, and "Refused on a row" under When to stop names the button and the words; both read against what Chrome showed. No
      other step there mentions filing a refused section again.*
- [x] `node tools/test.mjs` passes.
      *Evidence: 2026-12-24, "all passed", exit 0. Conformance: 0 violations, 1 warning (the mockup's, as before), PASS.*

**At the desk (🙋):** nothing. Playwright reached every line.

### WO-5.10 — The Ship 1 run

**You have 4 sittings to run (🙋): A before Jan 4, B on Jan 4 before class, C and D by Jan 8.** Nothing below is ticked: the run has not
happened. Everything Playwright can reach was rehearsed on 2026-12-24 ("The rehearsal", at the end), so the words in **bold** and
quotes are what the app shows.

- [ ] 🙋 One real class and one homework assignment are filed end to end, recorded in `TESTING.md` without
      names. *Awaiting the run.*
- [ ] 🙋 Pages ready + unresolved = scanned, checked by hand against the scan. *Awaiting sitting C, steps 20 to 24.*
- [ ] 🙋 Three students' filed PDFs are opened in their folders and match the paper, page for page. *Awaiting
      sitting D, step 30.*
- [ ] 🙋 No file landed in a folder other than its student's (each filed file's folder, from the run report,
      matches the student's folder on the Roster screen). *Awaiting sitting D, step 29.*
- [ ] 🙋 At the same copier visit, WO-4.8's deferred check: a fictional cover with its code taped over,
      printed at the copier's default (Fit to printable area), shows its whole name block on the review
      screen (TESTING.md § WO-4.8, step 8). Noted in TESTING.md § WO-4.8. *Awaiting steps 7, 13, 14 and 16.*
- [ ] `node tools/test.mjs` passes on the commit the run used. *That commit does not exist until the run. On 2026-12-24, at
      `cf23e57`, it said "all passed", exit 0.*

**Four rules for the whole run**
- **The real class is only ever at https://portfolios.hwgteach.com, in your usual Chrome window.** The taped cover is only ever at
  localhost, in a Guest window. Never restore the fictional year at the live site, or scan the two stacks together.
- **Keep the paper and the scan until all the filed copies have been checked**, not only the three.
- Keep the scan, the backups and the report out of `c:\dev\portfolios`. They hold names.
- No student work goes to Drive until you tap **File … confirmed sections**. (Printing makes a temporary copy of the prompt there and
  keeps a blank snapshot of it, with no student on either.) Until you tap it you can close the page and start the review again.

#### A. Before Jan 4: at the laptop, about 40 minutes

*Steps 1 to 5 are the Ship 1 gate's third line (WO-G1): the record recoverable. It is due before the first real filing.*

1. Open https://portfolios.hwgteach.com and close every other Portfolios window, an installed one included. Reload twice. Press F12 →
   *Application* → *Cache storage*: it lists one `portfolios-shell-v…`. Write its number in the record: v64 or higher (at v61
   **Confirm all ready** still took ⚠ Long rows, and at v62 **File all … refused sections again** could; if you see either, reload again, and
   do not file until it is v64).
   Your class must be on the tabs. *If it is only at localhost, download a backup there and restore it here. That replaces the
   whole year at the live site.*
2. Tap the school year at the top. **Every year listed there will be erased in step 4**, and a backup holds one year. So for each
   year you want to keep: open it, then gear → **Download … backup**.
3. **Prove the file before you clear.** In Settings choose the file just downloaded under *Restore from a backup*. The dialog
   asks "Replace 2026-2027?" and shows two sides. Pass: "On this computer now" and "In the backup file" have the same classes,
   students, folders, prints and filings. Write the counts down, then tap **Cancel**. Do this for each file. *If a side
   differs, or the file is refused, stop: do not clear.*
4. F12 → *Application* → *Storage* → **Clear site data**, then reload. Pass: "No classes yet."
   - *Erased:* every year's classes, students, folders, assignments, prints and filings; the Google sign-in; when you last
     backed up; the app's offline copy, which comes back by itself.
   - *Not touched:* anything in Drive, and the files in Downloads.
5. Gear → choose the file again → **Replace 2026-2027**. Pass: "Restored 2026-2027 from …" with the counts from step 3. Restore any
   other year the same way, this one last. *What does not come back is the sign-in (sign in again) and the date of the last
   backup: the gold strip says there is none from this browser until you download one.*
6. **Folders.** Open the class → **Roster**. Pass: the tile **No folder yet** says 0. Read down the FOLDER column once: each folder's name
   must be its student's. A folder set by a pasted link shows only its id. For each of those, open the student's folder
   in Drive, and compare the end of its address, after `/folders/`, with the id. Fix any with **Change folder…**.
7. **The sheet to tape.** In `c:\dev\portfolios` run `node tools/serve.mjs`. Open http://localhost:5178/spike/pdf-check/ and wait about two
   minutes. Under *Field-test builds*, on the first row (2-page prompt), tap **Download**. Put `field-test-2-page-30-students.pdf`
   where the copier can print it. Its names are made up.

#### B. Jan 4, before class: the copier, about 30 minutes

8. At the live site open the class → **Print cover sheets** → **Choose the prompt…**, the homework's Doc, and its tab. Wait for "PDF ready",
   and read any callout. Check the assignment's title: it goes into every file's name.
9. Leave everyone ticked, absent students too. Write down the cover sheets and pages. Tap **Make the PDF**. Pass: "PDF ready and
   checked: every code reads back." That is the preflight. *If it says "Nothing can be printed", stop and read why.*
10. **Open to print**, and print from the new tab: **two-sided**, long edge, US Letter. The copier's default size is right.
11. Before you leave the copier, look through the stack: every cover is on the front of its own sheet, with a name at the top left and a
    code at the top right. Count the sheets.
12. **Go back to the Portfolios page and tap I printed it, before you close or reload that page.** Pass: "Recorded: … cover
    sheets of …". *If the page is closed first, the record never learns this assignment, and every sheet comes back from the scanner held
    as **Unknown assignment**. Then make the PDF again, print again, and throw the first stack away. Sheets printed at localhost, on
    Dec 21 or since, have the same trouble. Hand out only this stack.*
13. **The taped cover, same visit.** Print **pages 1–6 only** of the field-test PDF, two-sided, at the copier's default size: 3 sheets.
    On the second sheet (Joy Adeyemi) put a **narrow strip of opaque tape, about ¼ inch wide**, across the middle of the code. The gap
    between its corner squares is only about ⅓ inch, so cut the tape down. **All three corner squares must show.** Clear tape will not
    do: the code reads through it.
14. Scan those 3 sheets **on their own**, two-sided, 300 dpi, one PDF. Keep it apart from the class's papers.
15. Hand the homework out.
16. **Read the taped cover** (any time after, at the laptop). With `node tools/serve.mjs` running, open a Chrome **Guest window** at
    http://localhost:5178/. Settings → restore `data/samples/portfolios-2024-2025-review-30-backup.json` (**Add 2024-2025**). Choose **Sample
    Review Block** → **File a scan**, and choose the 3-sheet scan. Pass: "0 pages ready + 6 unresolved = 6 scanned", and the row for
    pages 3–4 says **Cover found, code unreadable**. Under it is a picture of the name block: all of **Joy Adeyemi**, **Block B** and
    **J4R8TW**, nothing cut off. *The other two rows say Unknown student and Unknown assignment, as they should.*
    - *Pages 1–4 in one row: the tape covers a corner square. Pages 3–4 named J4R8TW: the code still reads. Tape it again and rescan.*
    - Write the result **in § WO-4.8, under step 8**, not here. Confirm nothing, close the Guest window (which throws the fictional
      year away), and delete the scan.

#### C. By Jan 8: collect, grade, scan, review, file; about 45 minutes after the grading

17. **Collect and grade on paper first**, each student's own pages behind their cover. The scan is what gets filed, marks and all.
    Leave out the unused sheets of absent students. Late work is a scan of its own, another day.
18. Count, and write down: **P**, the papers (covers), and **S**, the sheets of paper, any added lined paper included. Take out staples.
19. Scan the stack face-up, **two-sided, 300 dpi, one PDF**, as on Dec 16. If the copier has a "skip blank pages" setting, it must be off. Keep the
    stack in its order.
20. **First count, before the app.** Open the scan in Chrome. The viewer's page count must be **2 × S**. A blank back, the blank page after an
    odd-numbered prompt, and the empty side of lined paper all count: each side of each sheet is one scanned page. *If it is not 2 × S, the feeder
    took two sheets at once or the copier dropped a side. Scan again.*
21. At the live site: gear → **Download 2026-2027 backup**. This is the one with the print in it. Sign in to Google.
22. The class → **File a scan** → choose the scan. The line over the tiles reads "… pages ready + … unresolved = … scanned". Pass:
    **scanned** is 2 × S, and you have added the other two yourself. The **Blank, kept** tile is a count of pages already inside those
    numbers. Do not add it.
23. **Second count: names, not pages. Do this before you confirm anything.** The line under *Review* says how many sections are ready.
    Ready sections, and held ones that name a student, should come to **P**. *If they come to fewer, a cover was missed, and
    one student's work is inside the section before it. The page sum still adds up, and that section is **Ready**, normally with
    a ⚠ **Long** mark. Filed as it is, it would show one student another's work.* The line under *Review* says how many are marked: "2 ⚠ Long
    sections are left for you: look at their pages, then confirm each one." **Confirm all ready** leaves them out. So look at every page
    of every ⚠ **Long** row.
    - A second student is in there: **Split…**, tap **New section from here** on the page they start at, then on the new row **Assign…** and
      their name.
    - Only lined paper: nothing to change. Confirm that row yourself in step 25.
24. **The held rows**, at the top. For each, write its page positions, the reason on its red badge and what you did, never whose it is. Then
    assign it, or **Exclude** it, or leave it. Excluded pages stay in *unresolved*, so the sum still holds. Pass: the sum is still right after
    the last change, and the ready sections are the number you expect. Write the three numbers down.
25. Look at the first page of every ready row: the name written there is the row's. Then **Confirm all ready**. It ticks
    every ready row but the ⚠ **Long** ones, and turns grey. For each ⚠ **Long** row whose pages are all that student's, tap **Confirm** on the
    row itself. Pass: the line under *Review* says "… of … confirmed" with both numbers the same and says nothing about ⚠ Long, and the button
    says **File … confirmed sections** with step 24's number of ready sections.
26. Tap it, and leave the page open. Pass: "Filed … of … confirmed sections.", both numbers the same, and "… pages filed + … not filed
    = … scanned" with step 24's numbers.

#### D. The same day: check, about 30 minutes

27. The report is open under *Filing reports*. Tap **Download this report**, and open it in Notepad. Count its *Filed*, *Refused* and *Unresolved*
    against step 26.
28. Tap **Check against Drive**. Pass: "The record and Drive agree." *This shows that the files exist. It does not look at which folder they
    are in: that is the next two steps.*
29. **Every file's folder.** Put the report beside the **Roster** screen.
    - Search the report for **This is NOT**. Pass: none. Each folder line must end "the folder they have now".
    - Go down the list: each student's folder in the report is the one on their Roster row, and its name is theirs. For a folder set by a link,
      both show only the id: compare the ids. (Pointing at a folder's name on the Roster shows its id too.)
    - *Both are read from the app's own record. Only step 30 looks in Drive.*
30. **Three students' folders.** Choose, in this order, as far as you have them: one you **split or assigned by hand**; the one with the **most pages**;
    one whose folder was **set by a link or changed**; then the **last** student in the scan, where a slip of one page would show.
    For each, open their folder from your Drive. The end of its address is the id in the report. Open the PDF: their cover first, then each page beside
    the paper, blanks included, in order, marks readable, and nobody else's page.
31. Gear → **Download 2026-2027 backup** again. Restore nothing: this one is the record with the filings in it.
32. Fill in the record below. Tell Claude the version and the date, and the tests are run on that commit for the last line.
    **Keep the paper and the scan** until every filed PDF has been opened once, not only the three. Then delete the scan and the report.

#### When to stop

| What you see | What to do |
|---|---|
| "… scanned" is not 2 × S, or fewer names than P that you cannot explain | **Do not file.** Close the page: nothing has been sent or recorded. Scan again, and start at step 20. |
| "This scan cannot be reviewed, because Portfolios lost count of its pages" | Stop the run. It is a fault in the app: copy the words for Claude. |
| Every row held, **Unknown assignment** | These sheets are not on this record (step 12). Do not assign them one by one. Stop, and tell Claude. |
| **Refused** on a row | The others are filed and safe. Read the reason, then **Pick this folder…** or **File again** on that row. If several were refused, **File all … refused sections again**, under the result, sends them together. It leaves out any ⚠ **Long** ones, and then says **File … refused sections again**, without "all": "1 refused ⚠ Long section is left for you…". For each of those, look at its pages first, then tap **File again** on its row. |
| "Filing is paused" | Leave the page open. **Sign in and go on**, or **Try again** once the network is back. Nothing filed is sent twice. |
| The page closed, or the laptop died, while filing | Open the live site → **File a scan**. The callout says what was filed. Choose **the same file** (do not scan again), confirm the rest, and file. For a row marked **May be filed**, wait six minutes, then **Check against Drive**. **Record** takes everything listed, so read the list first. |
| **A PDF in the wrong folder, or with someone else's page in it** | **Act before anything else:** in Drive move that file to the trash, then **delete it for good from the trash**, since a trashed file may still open for those it is shared with. Then stop, and look at every other filed PDF before you go on. The paper and the scan are the copy. |
| … the pages were right and the folder wrong | Set the right folder on the Roster. Choose the same scan, and on that row tap **File again…**, then **File again as (2)**. |
| … the pages were wrong | The filed rows are locked, so scan **only those students' papers** again, as a new scan. Split and assign as in step 23, and file. A student who was filed before gets `(2)`. |

A wrong folder or a wrong page means line 3 or 4 is **not** met, even once it is put right. Write it in the record: it is what the run is for.

#### The record

*Counts and positions only: no names, student ids, folder ids or links, no scan's file name, nothing pasted from the report.*

| | |
|---|---|
| Backup → clear → restore (step 3 to 5): date, and classes · students · folders · prints · filings, before and after | *awaiting the run* |
| Date printed; date filed | *awaiting the run* |
| Version (`portfolios-shell-v…`) when filing, and its commit | *awaiting the run* |
| Class size; students with no folder | *awaiting the run* |
| Cover sheets printed; prompt's pages; preflight | *awaiting the run* |
| P, papers collected; S, sheets of paper | *awaiting the run* |
| 2 × S = the PDF viewer's page count = "scanned" | *awaiting the run* |
| When first read: ready + unresolved = scanned; blank, kept | *awaiting the run* |
| When filed: ready + unresolved = scanned | *awaiting the run* |
| Sections with a name, against P (step 23); a cover missed? | *awaiting the run* |
| Filed … of …; pages filed + not filed = scanned | *awaiting the run* |
| Refused, paused or cut short: which, how many, the app's words without the name | *awaiting the run* |
| Check against Drive; "This is NOT" in the report | *awaiting the run* |
| Folders compared, report against Roster: how many, how many matched | *awaiting the run* |
| Last backup downloaded | *awaiting the run* |
| When every filed copy had been checked, and the paper and scan let go | *awaiting the run* |

| Unresolved section (pages) | The reason shown | What was done |
|---|---|---|
| *awaiting the run* | | |

| Folder check | Why this one was chosen | Pages in the PDF = pages of paper | Right folder, right pages |
|---|---|---|---|
| First | *awaiting the run* | | |
| Second | *awaiting the run* | | |
| Third | *awaiting the run* | | |

#### The rehearsal

*2026-12-24, http://localhost:5178/ (the v61 files), the installed Chrome driven by a Playwright script outside the repo, 1280 px. Google
was stood in: sign-in, the Picker, Docs and Drive were answered by the script, and nothing reached Google or the live site. The year was
fictional: 8 students of the review-30 sample, as a 2026-2027 year. No app code was changed.*

- **Backup, clear, restore:** the site's data cleared, the page reloaded, the file restored: the record was the same but for its revision
  number and date. Signed out, "No 2026-2027 backup has been downloaded from this browser yet."
- **Print:** a one-page prompt, so 8 covers and 16 pages. One folder was set by a pasted link.
- **Review:** a made-up stack of 9 sheets, one of them a stray at the front, one lined, one cover's code whited out, one student absent. "16 pages
  ready + 2 unresolved = 18 scanned", 9 blank. 6 sections were ready for 7 papers. **The student whose code was gone was inside the section before, marked
  Ready and ⚠ Long, and Confirm all ready took it:** steps 18 and 23 are there for this. *(True of v61. Since WO-4.16, v62, Confirm all
  ready leaves it: § WO-4.16.)* Split and assigned, 7 of 7 filed, 16 + 2 = 18.
- **After:** the report, all 7 folders, the one set by a link by its id. With a folder changed afterwards, "This is NOT the folder they have
  now". Check against Drive agreed. It **still agreed after a file was moved to another folder in Drive**, and named one put in the trash.
- **Going wrong:** two students filed as one, trashed, their papers scanned again, filed as `(2)` and as the other's first; a wrong folder put right with
  **File again as (2)**; no network at the third upload, a reload, the same scan chosen, gone on with, checked, nothing twice; a folder refused; sheets that were
  not on the record, all held.
- **The taped cover:** the field-test PDF's pages 1–6 shrunk to 92 %, with a strip drawn over the second code. At 0.15 and 0.25 inch, **Cover found, code
  unreadable**, the name block whole. At 0.75 inch, over the corner squares, the cover was missed and its pages joined the first student's.
- **Not reached:** the copier, paper, tape, real Google and Drive, and the live site. "Nothing can be printed" and "This scan cannot be
  reviewed" did not come up: those words are read from the code.
