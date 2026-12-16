**FAIL**

There is one ❌. It is a style-book MUST rule broken by the control this work order adds. Every Acceptance line otherwise holds as far as a browser and the tests can show.

## The failure

**❌ A11Y-07: pressing Sign out drops focus onto `<body>` inside the open Settings dialog.**
- `design/RULES.md:791` says focus is "never lost to `body`". The brief's standing constraints require the style book.
- What happens: the press runs `signOut()` (`app/shell/shell.js:387`). `refreshAuthChrome()` then hides the button that has focus (`app/shell/auth.js:699`) and shows Sign in (`auth.js:695`). Nothing moves focus.
- What I saw in the browser: `document.activeElement` was `BODY` right after the press. The next Tab is caught by the modal's trap and lands on the dialog's ✕, so the user's place is lost.
- **Fix:** after `signOut()` repaints, focus `#googleSignInBtn`, either in the shell.js branch or in `signOut()`.
- WO-2.1's Sign in probably has the same pattern (its button hides on success). That one is older and not this work order's to fix, but it is worth fixing at the same time.

## Acceptance list

1. **Sign out shows signed out; a reload or later Sign in asks Google again: 🙋**
   - Checked in the browser: with a synthetic session, Settings showed "✓ Signed in…" and a Sign out button. After the press:
     - Settings read "✓ Signed out of Google. Your classes, students and folders on this device are as they were."
     - Sign in came back, and the live region said "Signed out of Google. Nothing on this device changed."
     - `authState().fields` was `[]`.
   - After a reload, `fields` was still `[]`.
   - The revoke on the wire: with Google's real gsi/client loaded, `signOut()` sent an XHR to `https://oauth2.googleapis.com/revoke` with no query string. Google answered 400 (a token it never issued) and the security policy refused nothing.
   - Still physical: a real account seeing Google's consent screen again on the next Sign in.
2. **Classes, students and folders unchanged: ✅**
   - I added a fictional class, "Verifier Period 9", holding one student with a folder id. That breaks the empty-year fixture the implementer used.
   - The IndexedDB `portfolios/years` dump and the Roster screen's text were byte-identical before and after Sign out.
   - `auth.js` imports only `live-region.js`, so it has no route to the store.
3. **Expiry pushed into the past: Settings reads signed out; the next action asks for sign-in: ✅**
   - In the browser, `expireNowForTesting()` turned the open Settings into "Not signed in: the Google sign-in ended at 5:36 AM…". Sign in was shown, Sign out hidden, and `accessToken()` returned null.
   - `auth.test.mjs` §4b covers the rest:
     - 59 s left: not handed out by `accessToken()` or `ensureToken()`.
     - Clock past `expiresAt`: reads signed out, computed rather than cleared.
     - `ensureToken()` after a lapse reaches `requestAccessToken()` within the same call.
   - Settings is the only screen in `app/` that shows sign-in state (grep).
4. **A 401 ends the session: ✅ for the fake fetch, 🙋 for the real revoke**
   - Fake fetch: `auth.test.mjs` §4b answers 401, which calls `refused()`. Afterwards `fields:[]`, no revoke is made, and the next `ensureToken()` asks Google. The session survives 403 and 5xx answers.
   - In the browser, `refused()` repainted the open Settings to "Not signed in."
   - Still physical: revoking the app's access in the Google account's security settings mid-session, with a real account.
5. **No timer, interval or background fetch: ✅ for the grep, 🙋 for the idle network check**
   - `auth.js` has one `setTimeout` (line 421, `ask()`'s wait for Google's window). There is no `setInterval`, listener or fetch, and the test enforces this.
   - Still physical: the network panel left open for two minutes while signed in with a real token.
6. **`node tools/test.mjs` passes: ✅** It exited 0.

## Mechanical pass

- `node tools/test.mjs`: 36 `ok` lines, `all passed`, exit 0.
- Conformance: `PASS — 0 violations across 1 app`. Its one warning, SHAPE-01 at `mockups/interface.html:96`, was there before this work order.
- `git status --short`: the 10 modified files listed in the result, plus the brief and result as untracked. `git log -1` is still `11e98c9`, so nothing was committed or pushed.
- Standing sweep: clean.
  - No manifest, no `prefers-color-scheme`, `data-theme` or CSS custom property in the diff, and no new `localStorage`.
  - No core import from outside `app/core/`, no untracked data, no `.env` touched.
  - The revoke URL carries no token.
  - `connect-src` gained only `https://oauth2.googleapis.com`, with a dated reason in `app/_headers`.
- Browser console: only the existing `apple-mobile-web-app-capable` deprecation warning, plus the expected 400 from the fake-token revoke.
- `TESTING.md` §WO-2.2 (line 1570) has no ticks.

## Boundaries

- Out of scope was kept: no retry and no timer. `ensureToken()` has no caller in the app yet; WO-2.3 is meant to be the first. The shipped `expireNowForTesting()` is allowed by line 3's wording ("a test hook").
- Why it exists is kept: a 401 ends the session, and a lapse is computed from the clock.

## Fixture assumptions

- **Empty year.** Sign out cannot visibly damage records that are not there, so I broke this with a filled class.
- **Revoke with a fake token.** This shows only the address and the policy. A real token's 200 response is untested.
- **`ensureToken()` tested with a fresh token.** That path skips the gesture problem; the lapsed-token test covers the gesture path.

## Housekeeping

- Port 5178 was already in use by another server, so mine exited (EADDRINUSE) and I used the running one. I left it running.
- In the Playwright browser I unregistered a stale service worker, which was serving v23 markup.
- I deleted the `portfolios` IndexedDB I had filled. Before my test it held only an empty year.

## For the owner, after the fix

Do these in one sitting in Chrome on a computer, with a real Google account:
- [ ] Sign out, then Sign in: Google's consent screen comes back.
- [ ] Revoke the app's access in the Google account's security settings mid-session.
- [ ] Leave the network panel open for two idle minutes while signed in.

## Files inspected

- `c:\dev\portfolios\plans\work-orders\phase-2-signin-folders.md`
- `c:\dev\portfolios\plans\work-orders\run-order.md`
- `c:\dev\portfolios\.claude\dispatch\WO-2.2-brief.md`
- `c:\dev\portfolios\.claude\dispatch\WO-2.2-result.md`
- `c:\dev\portfolios\app\shell\auth.js`
- `c:\dev\portfolios\app\shell\shell.js`
- `c:\dev\portfolios\app\index.html`
- `c:\dev\portfolios\app\_headers`
- `c:\dev\portfolios\app\sw.js`
- `c:\dev\portfolios\tools\tests\auth.test.mjs`
- `c:\dev\portfolios\tools\tests\addresses.test.mjs`
- `c:\dev\portfolios\tools\tests\headers.test.mjs`
- `c:\dev\portfolios\design\RULES.md`

## What comes next

In the run order, the next row is **row 9, WO-2.3 The Picker**. It depends on WO-2.1 (done), and the owner must make the Picker key first. WO-2.3 is the first caller of `ensureToken()`, and row 32 (WO-5.2) depends on WO-2.2 directly. So WO-2.2 should be fixed for the focus loss and re-verified before WO-2.3 is dispatched. Until then, rows that build on it are blocked.
