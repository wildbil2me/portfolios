**FAIL**

## What failed

**Acceptance line 4 fails ("With the network off ... Sign in says Google could not be reached").** It passes only on a browser that has never fetched Google's sign-in script, which is how the implementer tested it.

- **Why:** `https://accounts.google.com/gsi/client` is served with `Cache-Control: private, max-age=1800`; I checked this with `curl -sI`. For 30 minutes after any Sign in tap, an offline browser loads the script from its HTTP cache. The load succeeds, so `loadGis()` resolves and `UNREACHABLE` is never chosen (`app/shell/auth.js:293`). `ask()` then opens Google's window into no network, and the status reads **"✕ The Google sign-in window closed before it finished."** (`describe('popup_closed')`, `auth.js:354`).
- **How I reproduced it:** headless Chrome over CDP, fresh profile. I tapped Sign in online, set the network offline, reloaded and tapped Sign in again. CDP logged `Network.requestServedFromCache` for `gsi/client`, and the status showed the wrong sentence.
  - The same script with no earlier tap gave the correct "✕ Google could not be reached, so Portfolios is not signed in…".
- **The owner's own hand-run would hit this.** The new `TESTING.md` WO-2.1 desk step 7 comes after step 3 has loaded `gsi/client`, so it will show the wrong message.
- **Fixture assumption:** the evidence used a "fresh profile". That is the one case where this bug cannot show.
- **The fix is clear:** in `signIn()` (`auth.js:381`, before line 397), when `navigator.onLine === false`, set `lastError = UNREACHABLE`, repaint, announce and return without loading the script or opening a window. Keep the `loadGis()` rejection path for a network that blocks Google. Add a case to `auth.test.mjs` where `gisReady()` is true and the browser is offline.
- **The tick in `TESTING.md` is wrong.** The line is `[x]` in the WO-2.1 section, but its evidence covers only the fresh case, so it should go back to `[ ]`.

**Line 1 cannot be run yet.** I reproduced the implementer's finding: from `http://localhost:5178`, Google's window opens at `accounts.google.com/signin/oauth/error`, and its `authError` decodes to `origin_mismatch`. This is not a code defect, so I marked it 🙋 below. It does stop line 1 from closing until the owner acts in the Cloud console.

## Acceptance

1. **On localhost, Sign in opens Google's window, and after consenting Settings says signed in.** 🙋 Currently blocked.
   - Established here: a real mouse press on Sign in loaded `gsi/client` and opened Google's window on the first tap. The window was Google's `origin_mismatch` error for `http://localhost:5178`.
   - The client id is `953887983230-ub72...` (`app/shell/google-config.js:26`).
   - Remaining: the owner adds `http://localhost:5178` and `https://portfolios.hwgteach.com` to that client's Authorized JavaScript origins, or names the client the spike used. Then a real consent on the laptop.
   - The "says signed in" painting is driven only in Node (`auth.test.mjs`).
2. **The consent screen asks for exactly one permission, the `drive.file` line.** 🙋
   - Established here: `grep -rn "googleapis.com/auth" app/` prints one line, `app/shell/auth.js:55`.
   - There is one `initTokenClient` call, with `scope: SCOPE` (`auth.js:317-320`).
   - No `openid`, `email` or `profile` appears outside the comment at `auth.js:48`.
   - Remaining: a person reads the consent screen, which needs line 1's origin fix first.
3. **A reload shows signed out, and no storage holds a token.** 🙋
   - Established here: the session is a module variable (`auth.js:88`), and `auth.js`'s only import is `./live-region.js` (`auth.js:52`). Neither new file calls a storage API; `auth.js` names one only in a comment.
   - After a sign-in attempt in headless Chrome, `localStorage` held only `portfolios_openYear`, `sessionStorage` was empty, IndexedDB held `portfolios` and Cache Storage held `portfolios-shell-v22`, with no other-origin URLs.
   - Remaining: the same panels checked after a real, successful sign-in.
4. **With the network off, the app boots and works as before; Sign in says Google could not be reached.** ❌
   - The boot half is verified: offline reload, the service worker in control, "School year: 2026-2027" drawn, 0 console errors.
   - The message half fails whenever `gsi/client` is in the HTTP cache (see above).
5. **No request to `accounts.google.com` before Sign in is tapped.** ✅
   - CDP Network log from a fresh profile, through a fresh load, a reload and opening Settings: the only requests matching "google" were `http://localhost:5178/shell/google-config.js`, with 0 Google script tags in the DOM.
   - The first `https://accounts.google.com/gsi/client` request came on the Sign in press.
6. **The scope string occurs once in `app/`, and `node tools/test.mjs` passes, including `auth.test.mjs`.** ✅ The grep above shows one occurrence, and `node tools/test.mjs` passes (below).
7. **🙋 Live site, on the laptop: Sign in works, and no unverified-app warning.** 🙋 Not checkable from here. It needs a push and line 1's origin fix, then the owner on the laptop at https://portfolios.hwgteach.com.

## Mechanical pass

- **`node tools/test.mjs`:** 37 `ok` lines. These were `check-core.mjs: 8 file(s) under app/core/`, `no dependency manifest outside .git/ (ARCH-10)`, and every `tools/tests/*.test.mjs`, including `addresses.test.mjs` and `auth.test.mjs`. It ended `all passed` and exited 0.
- **`node c:/dev/edu-style-guide/tools/conformance.mjs c:/dev/portfolios --skip design/`:** `0 violations · 1 warning`, then `PASS — 0 violations across 1 app`. The warning is `mockups/interface.html:96 [SHAPE-01] border-radius: 9px`, which was there before this change.
- **`git status --short`:**
  - Modified: `TESTING.md`, `app/index.html`, `app/shell/shell.js`, `app/spike/folder-access.js`, `app/spike/tab-export/tab-export.js`, `app/sw.js`, `plans/work-orders/phase-2-signin-folders.md` (the Status field only), `tools/tests/addresses.test.mjs`.
  - Untracked: `.claude/dispatch/WO-2.1-brief.md`, `.claude/dispatch/WO-2.1-result.md`, `app/shell/auth.js`, `app/shell/google-config.js`, `tools/tests/auth.test.mjs`.
- **`git log -1`:** `4fef187`, the same as the brief's starting commit. Nothing was committed or pushed.
- **Standing sweep:** no dependency manifest, no `prefers-color-scheme` or `data-theme`, no CSS custom property, and no new `localStorage` key. Nothing new under `data/`, no `.env` touched, and no name, id or token in an address. `el.src = GIS_SRC` is listed in `addresses.test.mjs`.
  - The CSP already allows `accounts.google.com` in `script-src`, `connect-src` and `frame-src` (`app/_headers:140`), so it was not widened.
  - `sw.js` leaves other origins to the network (`app/sw.js:227`), and Google's script is not on SHELL. CACHE is now `portfolios-shell-v22`.
- **Browser:** the Playwright browser was held by another session, so I drove headless Chrome 158 over CDP with a script in the scratchpad. There were no console errors or exceptions, and no failed same-origin loads. The server is stopped.

## Boundaries

- **Out of scope:** no sign-out, revoke, Picker or Drive call. The edits to the two spike pages (importing `SCOPE` from `../shell/auth.js`) go beyond the deliverables, but line 6 ("exactly once in `app/`") requires them, so they are justified.
- **Ticks:** none in the work order file. `TESTING.md` ticks lines 4, 5 and 6. Lines 5 and 6 are true; line 4 is not (above). No 👤 line was ticked.
- **Why it exists survived:** memory-only token, three-field copy (`auth.js:220-224`), foreign scope refused (`auth.js:208`), exact-host flag (`auth.js:130`), on-demand load, and the client id in the source. `PICKER_API_KEY` is `''`.
- **Minor, not graded:** during the `origin_mismatch` run, the status read "The Google sign-in window closed before it finished". That is Google reporting the error page as `popup_closed`, and is worth knowing when the owner runs line 1.

## Files inspected

- `c:\dev\portfolios\plans\work-orders\phase-2-signin-folders.md`, `c:\dev\portfolios\plans\work-orders\README.md`, `c:\dev\portfolios\.claude\dispatch\WO-2.1-brief.md`, `c:\dev\portfolios\.claude\dispatch\WO-2.1-result.md`
- `c:\dev\portfolios\app\shell\auth.js`, `c:\dev\portfolios\app\shell\google-config.js`, `c:\dev\portfolios\tools\tests\auth.test.mjs`
- The diffs of `c:\dev\portfolios\app\index.html`, `c:\dev\portfolios\app\shell\shell.js`, `c:\dev\portfolios\app\sw.js`, `c:\dev\portfolios\app\spike\folder-access.js`, `c:\dev\portfolios\app\spike\tab-export\tab-export.js`, `c:\dev\portfolios\tools\tests\addresses.test.mjs`, `c:\dev\portfolios\TESTING.md`
- `c:\dev\portfolios\app\_headers`
- CDP scripts: `C:\Users\WildB\AppData\Local\Temp\claude\f7bce4167c6933ca\d3c0ae87-ce88-466e-92f9-a5bdc727ee1c\scratchpad\cdp.mjs` and `C:\Users\WildB\AppData\Local\Temp\claude\f7bce4167c6933ca\d3c0ae87-ce88-466e-92f9-a5bdc727ee1c\scratchpad\cdp2.mjs`

## What comes next

Next is row 8 of `c:\dev\portfolios\plans\work-orders\run-order.md`, **WO-2.2 Sign-out and an expired token** (S), which depends on WO-2.1. **It is blocked**, as is row 9, WO-2.3, which also depends on WO-2.1. WO-2.1 needs the line 4 fix and a re-verify. Separately, the owner must add the two origins to the OAuth client before lines 1–3 and 7 can be run at all.
