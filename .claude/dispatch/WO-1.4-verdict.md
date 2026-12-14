PASS WITH MANUAL CHECKS

WO-1.4 has no failed lines. Three 👤 lines and the On-the-wire line can only be checked by hand on the live site after a push. The mechanical pass is clean.

## Manual checks for the owner (one sitting, after the push that deploys WO-1.4)
Run the 8 numbered steps in `TESTING.md` § WO-1.4. Do step 1 first, because it is the only one that can turn up a server-side problem.
- [ ] Terminal: `curl -sI https://portfolios.hwgteach.com/sw.js` and `curl -sI https://portfolios.hwgteach.com/`. Both should say `cache-control: no-cache`. If either shows a `max-age`, set the Cloudflare zone to Caching → Configuration → Browser Cache TTL → Respect Existing Headers, then run curl again.
- [ ] Laptop Chrome or Edge, not installed: the banner shows, *Not now* hides it, and it stays hidden after a reload.
- [ ] Laptop: install from the address-bar icon. The app opens in its own window with no browser chrome, and the banner is not shown.
- [ ] Laptop, installed app with the network off: it opens, the switcher works, and the gear opens.
- [ ] iPad Safari, not installed: the banner shows with Share → Add to Home Screen → Add. Rotate the iPad and check it still fits.
- [ ] iPad: Add to Home Screen. The icon is the navy folder labelled Portfolios. It opens with no Safari bars, the header clears the clock, and the banner is not shown.
- [ ] iPad, installed app in Airplane Mode: it opens and the screens work.
- [ ] The next push that bumps `CACHE`: DevTools → Application → Cache storage lists only the new `portfolios-shell-v<n>`.

## Acceptance
1. **🙋 Installs on the laptop and on iPad Safari, opens without browser chrome.** What I could check here:
   - `app/manifest.webmanifest` has `display: standalone`, name and short_name Portfolios, five PNG icons (all exist), and `start_url`/`scope` set to `./`.
   - `app/index.html` links the manifest, has four apple-touch-icon links and sets `theme-color` and `apple-mobile-web-app-title`.
   - `app/shell/shell.js` calls `navigator.serviceWorker.register('./sw.js')`.
   - In Playwright Chrome on localhost the worker registered and took control.

   **Still needs the devices:** the install itself, on the live site, on the laptop and the iPad.
2. **🙋 With the network off, the installed app opens and every built screen works.** I killed `serve.mjs` (curl then got `000`) and reloaded in Chrome:
   - The page loaded from cache with the styled header (`linear-gradient(135deg, rgb(13, 33, 55)…`).
   - The switcher moved to the `file` panel.
   - `import('/vendor/pdfjs-6.5.438/pdf.min.mjs')` gave `getDocument: function`, and NotoSans-Bold.ttf returned 200.
   - `/spike/` failed with ERR_CONNECTION_REFUSED, which is intended: it is not precached.

   **Still needs the devices:** the installed app on the laptop and on the iPad in Airplane Mode.
3. **🙋 Uninstalled the warning appears with the install steps; installed it does not.** In Chrome:
   - The banner showed in normal flow (`position: static`) between the header and main. The screenshot shows the gold wash, what can be lost, and the steps for the iPad and for Chrome or Edge.
   - *Not now* hid it and wrote only `portfolios_installBannerDismissedAt`. It stayed hidden after a reload.
   - With the timestamp set 4 days back, a reload showed it again.
   - Detection is in `app/shell/install-banner.js` `isInstalled()`: `display-mode: standalone` or `navigator.standalone === true`. `tools/tests/install-banner.test.mjs` passes.

   **Still needs the devices:** the "installed: hidden" half on a real installed launch.
4. **✅ A deploy that changes the shell updates the service worker and deletes the old cache.** `tools/tests/sw.test.mjs` loads the real `app/sw.js` in `node:vm` with a fake `caches` and runs its own handlers. Two checks print `ok`:
   - "activate deletes every older portfolios-shell- cache…"
   - "a v1 -> v2 deploy, end to end… only v2 is left"

   Supporting code:
   - Install uses `cache: 'reload'`, so the precache does not pick up a stale browser copy.
   - `skipWaiting` and `clients.claim` let the new worker take over at once.
   - `_headers` serves `/sw.js` as no-cache.

   On localhost the single cache `portfolios-shell-v1` held exactly 22 entries: the shell, the icons and all seven vendored files.

   Two caveats:
   - Deletion is narrower than "every cache but this one": only older caches under the `portfolios-shell-` prefix, as Planbook does. The line still holds.
   - I did not repeat the implementer's in-browser v1→v2 edit, because I cannot write files. The live confirmation is step 8 of the sitting.
5. **🙋 On the wire: the live `/sw.js` is served no-cache.** `app/_headers` sets `Cache-Control: no-cache` on `/sw.js`, `/index.html` and `/`. It cannot be true until a deploy; step 1 of the sitting checks it. Correctly left unticked.

## Mechanical pass
- `node tools/test.mjs` exited 0 and printed `ok` for:
  - check-core (0 files under app/core/)
  - no dependency manifest
  - check-core.test, install-banner.test, manifests.test, nav.test, prefs.test and sw.test

  It ended `all passed`.
- Conformance printed `0 violations · 2 warnings`, then `PASS`. Both warnings were there before and are in files this work order did not touch: `app/spike/tab-export/index.html:65` TOUCH-04 and `mockups/interface.html:96` SHAPE-01. The style-book copy matches the canonical one.
- `git status --short` shows only WO-1.4's files.
  - Modified: TESTING.md, app/index.html, prefs.js, shell.css, shell.js, the phase file (Status line only), prefs.test.mjs.
  - Untracked: the brief, the result, `_headers`, `icons/`, the manifest, install-banner.js, sw.js, make-icons.mjs, and the two tests.
  - `.playwright-mcp/` (from my own browser session) is gitignored.
- `git log -1` is `489f5a4 WO-1.3: the frame`, the brief's starting commit, so nothing was committed.
- Standing sweep, all clean:
  - No `prefers-color-scheme` or `data-theme`, and no custom properties.
  - `localStorage` is touched only in `app/shell/prefs.js`. The new key is `portfolios_installBannerDismissedAt`, a whole-number timestamp that refuses text.
  - Nothing under `app/core/`, no student data, no `.env` touched, no `beforeinstallprompt`.
  - Console: one existing warning that `apple-mobile-web-app-capable` is deprecated (from WO-1.3), and no errors except the intended offline spike fetch.

## Fixture assumptions
- **The "bump CACHE when the shell changes" check passes this tree without being tested.** It compares `app/sw.js` with the last push, `origin/main`. That build has no `sw.js`, so `baseSource` is null and the check returns early. A bug in the git half (the diff or the upstream lookup) cannot show until the second worker deploy. The rule itself is tested on made-up inputs in the `bumpVerdict` checks, and those do break the assumption (v4 to v4, v4 to v3, an entry added to SHELL).
- **The activate test does not use the easy one-cache case.** It starts with an older, a v0, an unparseable, the current, a newer and a non-prefix cache. That is the case where a wrong delete rule would show.
- **The banner tests do not only use "never dismissed".** They cover a dismissal 4 days old (I also reproduced that in the browser) and a future-dated one.
- **`display-mode: standalone` is checked only in Node.** Neither Chrome session could emulate it. Only the device sitting tests it.

## Scope and reasoning
- Nothing outside the work order's Deliverables:
  - The `viewport-fit=cover` meta, theme-color and the prefs whitelist entry support the deliverables.
  - `tools/make-icons.mjs` is the source of the icons.
  - No `beforeinstallprompt` UI, no security headers, and no update strip.
- The brief suggested replacing the favicon; it was kept as the emoji data URI, because BASE-02 requires that. This is not a finding.
- Why it exists survived:
  - The banner says what can be lost and the steps.
  - It comes back 3 days after *Not now*, less than half the ~7-day eviction window.
  - The worker caches same-origin GETs of the shell list only. It never caches data or Google responses, and the spikes are left to the network.
- Ticks:
  - No 👤 line is ticked anywhere.
  - The phase file has no ticks; its only diff is the orchestrator's Status line.
  - TESTING.md ticks line 4 only, a non-👤 line I verified above.

## Files inspected
- c:\dev\portfolios\plans\work-orders\phase-1-shell-store-roster.md
- c:\dev\portfolios\.claude\dispatch\WO-1.4-brief.md
- c:\dev\portfolios\.claude\dispatch\WO-1.4-result.md
- c:\dev\portfolios\app\sw.js
- c:\dev\portfolios\app\_headers
- c:\dev\portfolios\app\_redirects
- c:\dev\portfolios\app\manifest.webmanifest
- c:\dev\portfolios\app\icons\
- c:\dev\portfolios\app\index.html
- c:\dev\portfolios\app\shell\install-banner.js
- c:\dev\portfolios\app\shell\shell.js
- c:\dev\portfolios\app\shell\shell.css
- c:\dev\portfolios\app\shell\prefs.js
- c:\dev\portfolios\tools\tests\sw.test.mjs
- c:\dev\portfolios\tools\tests\install-banner.test.mjs
- c:\dev\portfolios\tools\tests\prefs.test.mjs
- c:\dev\portfolios\tools\make-icons.mjs
- c:\dev\portfolios\TESTING.md
- c:\dev\portfolios\design\tokens.json
- c:\dev\portfolios\plans\work-orders\gates.md

## What comes next
The next row of the phase's running order is row 5, WO-1.5 (Security headers, and no student data in addresses). It depends only on WO-1.4 and adds the CSP to the same `app/_headers` file. Row 6, WO-1.6 (The year document store), also depends only on WO-1.4.

Neither is blocked by a failure. Both become dispatchable once the owner accepts WO-1.4 and it is committed. The 🙋 lines need the live site, and pushing WO-1.4 is what puts it there.
