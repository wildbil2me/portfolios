**PASS WITH MANUAL CHECKS**

WO-2.2 passes its re-check after correction 2. The focus bug from the first verdict (A11Y-07) is fixed. I saw it fixed in the browser myself, and the tests cover it. Nothing failed. Three lines still need you at a computer with a real Google account; the checklist is below.

## How the focus fix works

The fix is one function in `app/shell/auth.js`, the code that redraws the Google part of Settings (`refreshAuthChrome()` calls a new `keepPlace()`). Before redrawing, it notes whether keyboard focus was on one of the section's three elements (the status line, Sign in or Sign out). After redrawing, it puts focus back:
- on the button that was pressed, if it can still be pressed;
- otherwise on whichever button is now showing (Sign out first, then Sign in);
- otherwise on the status line.

Focus anywhere else on the page is never moved. I checked this in the browser on the live server (it serves cache v25, and `auth.js` has the new code). Before testing I removed an old v24 service worker that was still in control of the page. I used a stand-in for Google's sign-in script and pressed the buttons with the mouse and with Enter:
- **During sign-in:** pressing Sign in (mouse or Enter) put focus on `P#googleStatus` (`tabindex="-1"`) while Google's window was out.
- **After sign-in succeeds:** Google's reply put focus on `BUTTON#googleSignOutBtn`.
- **After Sign out (real mouse press):** focus moved to `BUTTON#googleSignInBtn`. The status read "✓ Signed out of Google. Your classes, students and folders on this device are as they were." The revoke call was made.
- **Next Tab after that:** it went to the dialog's footer "Close" button. Before the fix, focus fell to the page body and Tab jumped to the ✕.
- **Expiry hook, with focus on Sign out:** `expireNowForTesting()` moved focus to Sign in. The status read "Not signed in: the Google sign-in ended at 5:50 AM…" and `accessToken()` returned `null`.
- **Window closed early (`popup_closed`):** focus went back to Sign in, with "✕ The Google sign-in window closed before it finished."
- **A refused token (`refused()`, the 401 path), with focus on Sign out:** focus moved to Sign in, and the session held no fields (`fields` was `[]`).
- **Focus elsewhere:** with focus on the ✕, a redraw and a Sign out left it on the ✕.

The console showed 0 errors and one warning, the old `apple-mobile-web-app-capable` deprecation notice.

## Acceptance list

1. **Sign out shows signed out; a reload or a later Sign in asks Google again: 🙋**
   - Seen in the browser: the session was cleared, the status line said signed out, Sign in came back, and the revoke was called.
   - The first verdict showed a reload stays signed out and the revoke request carries no token in its address. The correction did not touch that code.
   - Still needs you: a real account seeing Google's consent screen again on the next Sign in.
2. **Classes, students and folders unchanged: ✅**
   - `app/shell/auth.js:59` is its only import (`live-region.js`), so Sign out has no way to reach the saved year.
   - The first verdict compared a filled class byte for byte, before and after Sign out. The correction changes only focus.
3. **Expiry pushed into the past: Settings reads signed out, and the next action asks for sign-in: ✅**
   - Seen in the browser (above).
   - `auth.test.mjs` checks the one-minute margin (59 seconds left is not handed out), the state computed from the clock, and `ensureToken()` asking Google on the same tap.
4. **A Drive call answered 401 ends the session: ✅ for the fake fetch, 🙋 for the real revoke**
   - The test's fake fetch passes, and `refused()` cleared the session in the browser.
   - Still needs you: revoking the app's access in your Google account's security settings mid-session.
5. **No timer, interval or background fetch: ✅ for the grep, 🙋 for the idle network panel**
   - A search of `auth.js` for timers, listeners and fetches finds only line 421: the `setTimeout` in `ask()`, which is the wait for Google's window after a tap.
   - Still needs you: two idle minutes with the network panel open while signed in for real.
6. **`node tools/test.mjs` passes: ✅** (output below).

## Commands and what they printed

- `node tools/test.mjs`: 36 `ok` lines (seam check, no dependency manifest, every `*.test.mjs` including `auth.test.mjs`), then `all passed`.
- Conformance check: `PASS — 0 violations across 1 app`. Its one warning was there before this work order: `mockups/interface.html:96` [SHAPE-01], `border-radius: 9px`.
- `git status --short`: the 10 modified files, plus five untracked WO-2.2 files in `.claude/dispatch/`.
- `git log -1`: still `11e98c9`, so the implementer committed and pushed nothing.
- Standing sweep, clean:
  - **Dependencies:** no `package.json`, lockfile, `deno.json` or `node_modules`.
  - **Banned in the app's changes:** no `prefers-color-scheme`, `data-theme`, CSS custom property, `localStorage`, `sessionStorage` or IndexedDB in the `app/` diff.
  - **Addresses:** no query string carrying data.
  - **Core, data, `.env`:** no change to `app/core/`, nothing untracked under `data/`, and no `.env` touched.
- **Security policy:** `connect-src` gains only `https://oauth2.googleapis.com`, with a dated reason in `app/_headers`.
- **Ticks:** none were added to `TESTING.md` (0 added `[x]` lines). The work order's Acceptance boxes are all still unticked, and its Status reads AWAITING VERDICT.

## Boundaries

- **Out of scope:** respected. The correction touched only what brief 2 named: `auth.js`, `auth.test.mjs`, `sw.js` (now v25) and `TESTING.md`. There is no new timer and no retry. The status line's `tabindex="-1"` is set by script, which the brief allowed.
- **Why it exists:** still holds. A 401 ends the session, an expired token is worked out from the clock, and the next action that needs Google asks for sign-in on that tap.

## What the test data could hide

- **Sign-in in the browser used a stand-in for Google's script.** It shows where focus goes, but not Google's real window taking focus and handing it back. Your keyboard check in `TESTING.md` covers that.
- **Safari does not focus a button on a mouse click,** so focus starts on the page body. The fix deliberately leaves the body alone. I could not reproduce Safari here, so I am noting it rather than marking it failed.
- **The empty-year data** was already ruled out by the first verdict, which used a filled class.

## For you, in one sitting (Chrome on the laptop, real Google account, http://localhost:5178)

- [ ] Sign out, then Sign in: Google's consent screen comes back.
- [ ] With the keyboard (Tab, then Enter): after Sign in, focus is on Sign out; after Sign out, focus is on Sign in.
- [ ] While signed in, remove the app's access in your Google account's security settings. Then whatever calls Drive should end the session. Note: nothing in the app calls Drive until WO-2.3 is built, so this can only be done in full after that.
- [ ] Leave the network panel open for two minutes while signed in and idle: no request to Google.

## Files I read

- `c:\dev\portfolios\plans\work-orders\phase-2-signin-folders.md`
- `c:\dev\portfolios\plans\work-orders\run-order.md`
- `c:\dev\portfolios\.claude\dispatch\WO-2.2-brief-2.md`
- `c:\dev\portfolios\.claude\dispatch\WO-2.2-result-2.md`
- `c:\dev\portfolios\.claude\dispatch\WO-2.2-verdict.md`
- `c:\dev\portfolios\app\shell\auth.js`
- `c:\dev\portfolios\app\shell\shell.js`
- `c:\dev\portfolios\app\index.html`
- `c:\dev\portfolios\app\sw.js`
- `c:\dev\portfolios\app\_headers`
- `c:\dev\portfolios\app\shell\google-config.js`
- `c:\dev\portfolios\tools\tests\auth.test.mjs`
- `c:\dev\portfolios\tools\tests\addresses.test.mjs`
- `c:\dev\portfolios\tools\tests\headers.test.mjs`
- `c:\dev\portfolios\TESTING.md`

The server on port 5178 was already running, so I used it and left it running. In the test browser I removed the old service worker and its caches, then left the page on `about:blank`.

## What comes next

WO-2.2 is not blocking anything now. The next row in `run-order.md` is **row 9, WO-2.3 The Picker**:
- It depends on WO-2.1, which is done.
- It is also the first feature to call `ensureToken()`, which this work order supplies.
- One thing is not met yet: you need to make the Picker key in the Cloud console first. `PICKER_API_KEY` is still `''` in `app/shell/google-config.js:43`.

Row 32 (WO-5.2) also depends on WO-2.2, so it has its WO-2.2 dependency once you accept this verdict.
