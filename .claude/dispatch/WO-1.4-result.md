# Result — WO-1.4: PWA shell, install detection and the eviction warning

Implementer, 2026-12-13. Nothing is committed or pushed.

## 1. Acceptance, line by line

**Line 1. [ ] 👤 Installs from the live site on the laptop browser and on iPad Safari, and opens without browser chrome.**
Not ticked. It needs the live site, which changes only on a push, and a person with the devices.
- Built: `app/manifest.webmanifest` (`display: standalone`, name Portfolios, five PNG icons), apple-touch-icons, `theme-color` and `apple-mobile-web-app-title` in `app/index.html`, and the worker registered from `app/shell/shell.js`.
- Desk evidence from headless Chrome on http://localhost:5178: `Page.getInstallabilityErrors` returned `{"installabilityErrors":[]}`, and `Page.getAppManifest` returned `errors: []`.
- Hand-run steps 3 and 6 are in `TESTING.md` § WO-1.4.

**Line 2. [ ] 👤 With the network off, the installed app opens and every built screen works.**
Not ticked, for the same reason. Desk evidence from headless Chrome:
- I stopped `serve.mjs`. A fetch that bypassed the worker returned `network error`.
- After that, a reload came up from the cache. The title and header were there, styled with the navy gradient.
- The screen switcher worked: clicking *File a scan* showed the `file` panel. The gear dialog opened.
- All seven vendored files fetched at 200, and `import('/vendor/pdfjs-6.5.438/pdf.min.mjs')` gave `getDocument` as a function.
- `/spike/` gave a network error and Chrome's own error page, which is the intended result.

Hand-run steps 4 and 7 are in `TESTING.md`.

**Line 3. [ ] 👤 Uninstalled, the warning appears and gives the install steps; installed, it does not.**
Not ticked; it needs the devices. Desk evidence from headless Chrome, uninstalled:
- The banner showed between the header and `main`: header bottom 102, banner top 102, main top 290. Its position is `static`, the background `rgb(255,248,230)`, the text `rgb(138,109,26)`, and the button solid `#8a6d1a` with white text.
- *Not now* hid it, and `localStorage` then held only `portfolios_installBannerDismissedAt`. It stayed hidden on reload.
- With the dismissal set four days back, a reload showed it again.
- With `navigator.standalone` forced true (the iOS signal), it was hidden. With the override removed, it showed again.

Headless Chrome ignored `display-mode: standalone` emulation: `matchMedia` still returned false. So that signal is checked only in Node, by `tools/tests/install-banner.test.mjs`, which covers detection, the 3-day return, a future-dated dismissal, and the markup and its copy.

Hand-run steps 2, 3, 5 and 6 are in `TESTING.md`.

**Line 4. [x in TESTING.md; NOT ticked in the phase file, see below] A deploy that changes the shell updates the service worker and deletes the old cache.**

In Node, `tools/tests/sw.test.mjs` runs `app/sw.js` in `node:vm` against a fake `caches` and calls its own handlers:
- "activate deletes every older portfolios-shell- cache and keeps the current one". It deletes `v0` and the unparseable `portfolios-shell-draft`. It keeps the current cache, a newer `v2` and `not-ours`, and calls `clients.claim`.
- "a v1 -> v2 deploy, end to end". Only `portfolios-shell-v2` is left.
- "install precaches every SHELL entry … past the HTTP cache". Every request is sent with `cache: 'reload'`.

In headless Chrome:
- The first load gave `caches: ["portfolios-shell-v1"]`, with 22 entries.
- I edited `CACHE` to `v2` and called `registration.update()`. The page got `update: controllerchange`, and the caches went to `after: ["portfolios-shell-v2"]` with 22 entries.
- `app/sw.js` was restored to `v1` afterwards; `grep` shows `const CACHE = 'portfolios-shell-v1';`.

Mutation probes, so this line is not just a reading of the code:
- I broke `isOldShell` so it deleted every shell cache. The "activate…" and "v1 -> v2" checks both failed (`2 failed`).
- I added an unlisted `app/shell/zz-probe.js`. The test failed with `add to SHELL in app/sw.js and bump CACHE: shell/zz-probe.js`.
- Both probes were reverted.

I ticked this line in `TESTING.md`. I tried to tick it in `plans/work-orders/phase-1-shell-store-roster.md` with `sed`, and the permission system refused the edit. The phase file is untouched by me: its only diff is the orchestrator's Status line. Whether to tick it there is the orchestrator's call. Note the evidence is a localhost deploy; the live confirmation is hand-run step 8.

**Line 5. [ ] On the wire: the live `/sw.js` is served `no-cache`.**
Not ticked, as the brief says: it cannot be true before a deploy.
- `app/_headers` sets `Cache-Control: no-cache` on `/sw.js`, `/index.html` and `/`.
- Hand-run step 1 gives `curl -sI https://portfolios.hwgteach.com/sw.js` and the Cloudflare **Caching → Configuration → Browser Cache TTL → Respect Existing Headers** setting to check if it shows a `max-age`.
- Locally, `serve.mjs` sends `no-store` on everything, so the localhost headers prove nothing about the live site.

**Standing checks** (run after the last edit):
- `node tools/test.mjs` printed `ok` for the seam check, the manifest check, `check-core.test.mjs`, `install-banner.test.mjs`, `manifests.test.mjs`, `nav.test.mjs`, `prefs.test.mjs` and `sw.test.mjs`, then `all passed`, exit 0.
- Conformance printed `0 violations · 2 warnings`, `PASS`. Both warnings were already there and are in files I did not touch: `app/spike/tab-export/index.html:65` TOUCH-04 and `mockups/interface.html:96` SHAPE-01.
- Touch: with touch emulated, `(pointer: coarse)` matched, *Not now* measured `83.05 x 44`, and the banner text was 13.5px. At 375px wide the button wrapped below the text (text bottom 396, button top 408) and nothing overflowed sideways (`scrollWidth` 375).

## 2. Files changed

New:
- `app/sw.js`
- `app/manifest.webmanifest`
- `app/_headers`
- `app/icons/icon-152.png`, `icon-167.png`, `icon-180.png`, `icon-192.png`, `icon-512.png`
- `app/shell/install-banner.js`
- `tools/make-icons.mjs`
- `tools/tests/sw.test.mjs`
- `tools/tests/install-banner.test.mjs`

Modified:
- `app/index.html`: the viewport now has `viewport-fit=cover`. Added `theme-color`, `apple-mobile-web-app-title`, four apple-touch-icon links, the manifest link, and the `<aside id="installBanner">` between `</header>` and `<main>`.
- `app/shell/shell.css`: a BANNERS section after the header; `.install-banner-btn` added to the `touch-action` group, the `(pointer: coarse)` block and the 640 block; the banner hidden in print.
- `app/shell/shell.js`: the import, the `data-install-dismiss` hook, the refresh at boot and on `visibilitychange`, and the service-worker registration on `load`.
- `app/shell/prefs.js`: a third whitelisted key, `installBannerDismissedAt`, which must be a whole number ≥ 0.
- `tools/tests/prefs.test.mjs`: the whitelist is now three keys, plus a check that the new key refuses text, negatives, fractions and objects.
- `TESTING.md`: the § WO-1.4 section.

## 3. What I lifted from Planbook, and from where

All from `raw.githubusercontent.com/wildbil2me/planbook/main`:
- `sw.js`: almost all of it. The `SHELL`/`CACHE` discipline, `cache: 'reload'` on precache, and the WO-8.18 rule for which caches may go (under the prefix only, never a newer one). Also cleanup on every launch, `fromCurrent` opening the cache by name, the navigation branch answering only `/` and `/index.html`, and the WO-8.7 reason `./index.html` is not precached.
- `manifest.webmanifest`: its shape and the five icon sizes.
- `src/install-banner.js`: its detection, the 3-day return interval and its reasoning, and the copy living in the markup.
- `_headers`: the three `no-cache` rules and the Respect Existing Headers lesson.
- `tools/make-icons.mjs`: the PNG encoder, the supersampling and the safe-zone constraints. I drew a new folder icon.
- `index.html`: the banner markup pattern, the apple-touch-icon links, and the `viewport-fit=cover` note.
- `src/shell.css`: `.install-banner`, the layout and the safe-area padding.
- `src/shell.js`: the registration block.
- Planbook's phase-1 WO-1.3 work order: the traps.

## 4. Decisions the work order did not settle

- **Dismissal persists through `prefs.js`**, as Planbook does, rather than for one session only.
  - **What brings it back:** every launch, and every time the page becomes visible, it checks whether 3 days have passed since *Not now*.
  - **Why 3 days:** Planbook's derivation. It is less than half the ~7-day eviction window.
  - **One change from Planbook:** a future-dated timestamp (a clock set wrong) no longer snoozes it.
  - **Focus:** if the button had focus, focus moves to the open screen's current switcher segment (A11Y-07).
- **Which caches activate deletes.** The brief describes deleting "every cache but the current one". I lifted Planbook's narrower, field-tested rule instead: only caches under `portfolios-shell-`, never a newer version. The tests prove that older shells are deleted and the current one kept.
- **How a shell change forces the bump.** `sw.test.mjs` uses git to compare the tree with the upstream branch (`origin/main`, which is what Pages deploys; HEAD if there is none). If any file on `SHELL` or the `SHELL` list itself changed, and `CACHE`'s number has not gone above upstream's, `node tools/test.mjs` fails. It also fails if `CACHE` goes down.
  - It skips with a note outside a git checkout.
  - Today upstream has no `app/sw.js`, so `v1` passes as the first worker.
  - The rule itself, `bumpVerdict`, is unit-tested on made-up inputs.
  - **Limit:** it judges against the last push, so it cannot catch a deploy made some other way.
- **Banner button: solid, not outlined.** The style book's `BANNER-02` says the button is solid. Planbook's *Not now* is outlined, so the style book wins here. The values are the style book's `.backup-nag-btn`: `#8a6d1a`, hover `#6f5715`.
  - The class is `.install-banner`, not `.backup-nag`, following Planbook's practice of keeping the two apart; the comment in `shell.css` says why.
  - Gold is the standing-condition accent (`ACCENT-04`).
- **The favicon is kept as the emoji data URI.** The brief suggested the real icons replace it, but `BASE-02` (and conformance's favicon check) require the inline-SVG emoji. The PNGs serve the home screen and the manifest only.
- **`background_color` is `#f0f2f5`** (tokens `page`), not Planbook's navy. Planbook matched its navy loading screen; this app has none and paints the page grey first. `theme_color` is `#0d2137`.
- **`viewport-fit=cover` was added to the viewport.** It is not a named deliverable, but without it the header's `env(safe-area-inset-top)` is 0 in an installed iPad launch (Planbook WO-1.3). I did not lift Planbook's `maximum-scale=1.0`, because it blocks zoom.
- **`skipWaiting` + `clients.claim` are kept.** The note in `sw.js` explains that a later lazy load of the vendored files is safe because their folder names carry their versions.

## 5. Out-of-scope temptations declined, and conventions set

**Declined:**
- Any `beforeinstallprompt` UI.
- An "update ready" strip (Planbook WO-8.17) and the `visibilitychange` → `registration.update()` check.
- A CSP or any security header (WO-1.5).
- Updating `CLAUDE.md` § Layout to mention `app/icons/`, `sw.js` and `_headers`.
- A `docs/libraries.md` note that the libraries are precached.

**Conventions set:**
- `tools/tests/` may load an app script into `node:vm` with fakes and drive its event handlers. That is how `sw.test.mjs` works.
- Test files may export a pure rule (`bumpVerdict`, `loadWorker`) so it can be tested on made-up inputs.
- A pure decision function, `shouldShowBanner`, is exported from a shell module for Node tests.
- `tools/make-icons.mjs` is the icon source. Re-run it, commit the PNGs, and bump `CACHE`.

## 6. Draft CHANGELOG entry

```
### Added
- WO-1.4: Portfolios is installable and works offline. A web app manifest with home-screen icons
  (drawn by tools/make-icons.mjs), and a service worker (app/sw.js) that precaches the shell and the
  vendored PDF and QR libraries, answers the app cache-first, leaves the spike pages, Google and
  everything else to the network, and deletes older shell caches on activate and on each launch.
- WO-1.4: an install warning for a browser that has not installed the app: a gold banner under the
  header that says what iPad Safari's week-long eviction can take (the folder mapping, every print and
  filing) and how to install on an iPad and in Chrome or Edge. "Not now" hides it for three days.
- WO-1.4: app/_headers serves /sw.js and / as no-cache. The Cloudflare zone must Respect Existing
  Headers for it to bind (TESTING.md § WO-1.4, step 1).
- WO-1.4: tools/tests/sw.test.mjs fails when a shipped file is missing from the precache, and when the
  shell changes without CACHE going up; tools/tests/install-banner.test.mjs holds the banner's rules.
```
