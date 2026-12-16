**PASS WITH MANUAL CHECKS**

WO-2.1 has no failures. Line 4 failed in the 2026-12-15 verdict and now passes. I reproduced the exact failure case in Chrome and the fix holds. Line 7, the live-site sign-in, still needs the owner on the laptop.

**Owner's checklist (laptop, Chrome, one sitting):**
- [ ] TESTING.md WO-2.1 desk step 7 on localhost: sign in once online, then DevTools → Network → Offline, then Sign in, with and without a reload. It should say "✕ Google could not be reached…" and no Google window should open. If it does, tick TESTING.md line 4 (it is still `[ ]`, correctly).
- [ ] Line 7, after the push that deploys this: at https://portfolios.hwgteach.com do desk steps 2–4. Record in TESTING.md, with the date, whether the consent screen shows "Google hasn't verified this app". The line closes either way.

## Acceptance

1. **On localhost, Sign in opens Google's window; after consenting, Settings says signed in.** ✅
   - Evidence: the owner's dated record of 2026-12-16 in TESTING.md (a 👤 line, ticked by the owner as brief 2 records).
   - My own run backs it up. An online tap in headless Chrome now opens `https://accounts.google.com/v3/signin/identifier…`, no longer the `signin/oauth/error` / `origin_mismatch` page of 2026-12-15, so the origin fix took.
   - The "says signed in" painting is covered in Node by `auth.test.mjs`, which passes.
2. **The consent screen asks for exactly one permission, `drive.file`.** ✅
   - Evidence: the owner's dated record of 2026-12-16 (👤).
   - The static side is true: `grep -rn "googleapis.com/auth" app/` prints only `app/shell/auth.js:55`, and `initTokenClient` is called once with `scope: SCOPE` (`auth.js:319-322`).
3. **A reload shows signed out, and no storage holds a token.** ✅
   - Evidence: the owner's dated record of 2026-12-16 (👤).
   - The session is a module variable (`auth.js:88`), and the only import is `./live-region.js` (`auth.js:52`).
   - In Playwright, `localStorage` held only `portfolios_openYear` and `sessionStorage` was empty.
4. **With the network off, the app boots and works as before; Sign in says Google could not be reached.** ✅
   - The fix is at `auth.js:405-410`. It runs after the host, busy and client-id checks, and returns before `loadGis()` and `ask()`. It uses `=== false` exactly, as the brief asked.
   - The `loadGis()` onerror path is kept (`auth.js:261-265, 295`).
   - I tested it in headless Chrome with DevTools offline emulation and real mouse presses, using my own scripts.
   - **Online tap, Google's window closed, offline, no reload** (`gisReady` true, the case that failed before):
     - The status read "✕ Google could not be reached, so Portfolios is not signed in…" and the same sentence was announced in `#srLive`.
     - The button was enabled, no Google target was open, and there were no Google network events.
   - **Online tap, offline, reload:**
     - The app booted under the service worker ("School year: 2026-2027", 0 exceptions).
     - The status read the same, and no window opened.
   - **Fresh profile, offline from the start:** the status read the same, and no window or Google request.
5. **No request to `accounts.google.com` before Sign in is tapped.** ✅
   - In Playwright: fresh navigation, then opening Settings. The only resource matching "google" was `http://localhost:5178/shell/google-config.js`, and there were 0 Google `<script>` elements.
   - The status read "Not signed in. Everything else in Portfolios works without it."
   - The correction does not touch the load path.
6. **The scope string occurs exactly once in `app/`, and `node tools/test.mjs` passes, including `auth.test.mjs`.** ✅ The grep above shows one occurrence, and the test run passes (see the mechanical pass).
7. **🙋 Live site, on the laptop: Sign in works, and no unverified-app warning.** 🙋
   - What I could check from here: the client id is in the source (`app/shell/google-config.js:26`), `hostAllowsSignIn` lists `portfolios.hwgteach.com` exactly (`auth.js:130`), and the owner reports adding that origin to the client.
   - What remains needs a push and the owner's eyes on the live consent screen.

## Mechanical pass

- **`node tools/test.mjs`:** 36 `ok` lines, including `check-core.mjs: 8 file(s) under app/core/`, `no dependency manifest outside .git/ (ARCH-10)`, `tools/tests/auth.test.mjs`, `addresses.test.mjs` and `sw.test.mjs`. It ended `all passed` and exited 0.
- **Conformance:** `0 violations · 1 warning`, then `PASS — 0 violations across 1 app`. The warning is `mockups/interface.html:96 [SHAPE-01] border-radius: 9px`, which was there before this work.
- **`git status --short`:** the same eight modified files as the brief's starting state, plus these untracked files:
  - `.claude/dispatch/WO-2.1-{brief,brief-2,result,result-2,verdict}.md`
  - `app/shell/auth.js`, `app/shell/google-config.js`
  - `tools/tests/auth.test.mjs`
- **`git log -1`:** `4fef187 WO-4.1: …`, the brief's starting commit. Nothing was committed or pushed.
- **Standing sweep:** clean.
  - No `package.json`, `deno.json` or other manifest.
  - No `prefers-color-scheme` or `data-theme` in the new or changed markup.
  - No new `localStorage` key, nothing new under `data/`, no `.env` touched.
  - The one new address is `el.src = GIS_SRC`, listed in `tools/tests/addresses.test.mjs:103-105`.
  - `PICKER_API_KEY = ''` (`google-config.js:43`).
- **Shell cache:** `CACHE = 'portfolios-shell-v23'` (`app/sw.js:67`), and the running server serves v23.
- **Console:** 0 errors. The 1 warning is `apple-mobile-web-app-capable` is deprecated, which has nothing to do with this work order.

## Fixture assumption

- **The old blind spot was a fresh profile**, the one case where the cached-script bug cannot show. This time I tested the cases that break it: Google's script already on the page (`gisReady` true), and script from the HTTP cache after a reload.
- **The case still not covered is a network that is up but does not reach Google, with `gsi/client` already in the HTTP cache from the last 30 minutes.** `onLine` is true there, so the window opens and the status would say "closed before it finished". That needs the same laptop to have loaded the script on a different network within half an hour. It is outside the line's wording ("network off"), so I note it and do not fail it.
- **One weak assertion in the tests.** In `tools/tests/auth.test.mjs:299`, `inits === 0` proves nothing, because `tokenClient` was already created by an earlier case. The `requestAccessToken` count at `:298` is what actually holds the line.

## Boundaries

- **Out of scope was honoured.** Brief 2 touched only `auth.js`, `auth.test.mjs`, `sw.js` and `TESTING.md`. There is no sign-out, revoke, Picker or Drive call.
- **Small extras, harmless:**
  - A third test case, "back online asks Google again".
  - Desk step 5 changed from `v22` to `v23`, which the result declares as a deviation.
- **Ticks:**
  - Work order Acceptance boxes: all still `[ ]`. The Status line reads "🔍 AWAITING VERDICT — 2026-12-16 (brief 2)".
  - TESTING.md: lines 1–3 are ticked as the owner's, with dates. Lines 5–6 are ticked and true. Lines 4 and 7 are unticked, which is correct.
- **Why it exists survived:**
  - The token is held in memory only, as three fields (`auth.js:220-224`).
  - A foreign scope is refused (`auth.js:208`).
  - The host check uses exact strings.
  - Google's script loads only on a tap, and only one window opens per tap.

## Files inspected

- c:\dev\portfolios\plans\work-orders\phase-2-signin-folders.md
- c:\dev\portfolios\plans\work-orders\run-order.md
- c:\dev\portfolios\.claude\dispatch\WO-2.1-brief-2.md
- c:\dev\portfolios\.claude\dispatch\WO-2.1-verdict.md
- c:\dev\portfolios\.claude\dispatch\WO-2.1-result-2.md
- c:\dev\portfolios\app\shell\auth.js
- c:\dev\portfolios\app\shell\google-config.js
- c:\dev\portfolios\tools\tests\auth.test.mjs
- c:\dev\portfolios\tools\tests\addresses.test.mjs
- c:\dev\portfolios\app\sw.js
- c:\dev\portfolios\app\index.html
- c:\dev\portfolios\TESTING.md
- My browser scripts: C:\Users\WildB\AppData\Local\Temp\claude\f7bce4167c6933ca\d3c0ae87-ce88-466e-92f9-a5bdc727ee1c\scratchpad\cdp4.mjs, cdp5.mjs and cdp6.mjs in that same folder.

The dev server at :5178 was left running.

## What comes next

Next in `plans/work-orders/run-order.md` is row 8, **WO-2.2 Sign-out and an expired token** (S, depends on WO-2.1). Its dependency is met once the owner accepts this verdict and closes WO-2.1.

Row 9, WO-2.3 (the Picker), also unblocks on WO-2.1, but first the owner has to create the Picker key in the Cloud console (🙋).
