# WO-2.2 — result (implementer, 2026-12-16)

Final runs, read after each command exited:
- `node tools/test.mjs` exit 0, 36 `ok` lines, `all passed`. `node tools/tests/auth.test.mjs`: 47 `ok`, 0 FAIL.
- `node c:/dev/edu-style-guide/tools/conformance.mjs c:/dev/portfolios --skip design/`: `PASS — 0 violations`.
  Its one warning, SHAPE-01 in `mockups/interface.html:96`, was there before this work order.

## 1. Acceptance lines

Every line is still `[ ]` in TESTING.md § WO-2.2. Each one has a 👤 half: a real Google account, Google's
window, revoking access mid-session, or two idle minutes. The test-suite line is also unticked, so that the
verifier closes it.

1. **Sign out in Settings shows signed out, and a reload or a later Sign in asks Google again.**
   - **The button.** `signOut()` was added to `app/shell/auth.js`, lifted from Planbook's `disconnect()`.
     It forgets the token first and revokes it second. It revokes only a fresh token, and only through a
     library that is already on the page. Settings has a new **Sign out of Google** button
     (`#googleSignOutBtn`, `data-google-sign-out`), wired in `shell.js`.
   - **Headless Chrome check.** I gave the page's own module a synthetic session, then pressed the button
     with a real mouse press over the DevTools protocol.
     - The status read "✓ Signed out of Google. Your classes, students and folders on this device are as
       they were."
     - Sign in came back and Sign out was hidden.
     - `#srLive` read "Signed out of Google. Nothing on this device changed."
     - `authState()` gave `signedIn:false, fields:[]`.
   - **The revoke on the wire.** I loaded the real `gsi/client` and called `signOut()`.
     - It sent `POST https://oauth2.googleapis.com/revoke` with body `token=not-a-real-token` and no query
       string.
     - Google answered 400 (it never issued that token), and the console showed no CSP refusal.
   - **Node.** `auth.test.mjs` shows a single revoke carrying the token, and that the next `ensureToken()`
     reaches `requestAccessToken()` again.
   - **Reload.** A reload still signs out because the session is memory-only, which WO-2.1 built and this
     work order did not change.
   - **Not checked:** a real account's consent screen coming back.

2. **Signing out leaves the year's classes, students and folders as they were.**
   - `auth.js` still imports only `live-region.js` (asserted in `auth.test.mjs`), so Sign out has no way
     to reach the store.
   - In headless Chrome, a dump of every IndexedDB store (`portfolios/years`) was identical before and
     after the Sign out press.
   - **Weakness:** that profile held an empty, fresh year. Nobody has compared a filled Roster screen
     before and after; that is the owner's desk step 1/4.

3. **With the token's expiry pushed into the past, Settings reads signed out, and the next action needing
   Google asks for sign-in instead of failing.**
   - **The hook.** `expireNowForTesting()` is exported and is run from the console as
     `(await import('/shell/auth.js')).expireNowForTesting()`.
   - **Headless Chrome.**
     - The open Settings changed at once to "Not signed in: the Google sign-in ended at <time>. Sign in
       again when you next need Google…".
     - Sign in came back, and `accessToken()` returned null.
   - **Node.**
     - **Margin:** with 61 s left the token is handed out; with 59 s left neither `accessToken()` nor
       `ensureToken()` hands it out, and `ensureToken()` asks Google.
     - **Clock:** with `Date.now` stubbed past `expiresAt`, the state reads signed out, `expiresAt` is
       kept, and the session fields are still present. So the state is computed, not cleared.
     - **After a lapse:** `ensureToken()` reaches `requestAccessToken()` synchronously and returns the new
       token.
   - **Caveat:** nothing in the app needs Google yet except Sign in (the Picker is WO-2.3). So in the
     browser, "the next action" is the Sign in button reappearing.

4. **A Drive call answered 401 ends the session.**
   - `refused()` was added. It clears the session and the notice, then repaints. It does not revoke,
     announce, or touch `lastError`.
   - **Node** (`auth.test.mjs`): a stand-in Drive caller, handed a fake fetch that answers 401, calls
     `refused()`.
     - Afterwards: `fields:[]`, `expiresAt:null`, no revoke, Settings reads "Not signed in.", and the next
       `ensureToken()` asks Google.
     - The session survives answers of 200, 403, 404, 429, 500 and 503, and a fetch that throws.
   - **Headless Chrome:** `refused()` repainted the open Settings.
   - **Not checked:** the real revoke at myaccount.google.com. That is desk step 7.

5. **No timer, interval or background fetch touches Google.**
   - **Grep test in `auth.test.mjs`.** None of the following appear in auth.js's code: `setInterval`,
     `requestAnimationFrame`, `requestIdleCallback`, `addEventListener`, `onvisibilitychange`/`onfocus`/
     `ononline`, `fetch(`, `XMLHttpRequest`, `sendBeacon`, `WebSocket`, `EventSource`.
   - There is exactly one `setTimeout`: `ask()`'s wait for Google's window, whose callback only calls
     `settle`. There is exactly one `requestAccessToken(`.
   - The headless session made no request to any Google host.
   - **Not checked:** two idle minutes with a real token.

6. **`node tools/test.mjs` passes.** Exit 0, `all passed`.

## 2. Files changed

- **`app/shell/auth.js`**
  - Header comments updated: "WHAT THIS IS NOT", the list of session writers, authState's WO-7.14
    paragraph, and the callers of `refreshAuthChrome`.
  - New exports:
    - `REASONS`
    - `refused()`
    - `expireNowForTesting()`
    - `ensureToken(clientId)`, which returns `{ok:true, token}` or `{ok:false, reason}`
    - `signOut()`
  - New private parts: the `notice` state, `reasonFor()`, and `attempt()`, which is the old `signIn` body.
    It now returns `{ok, reason}` and `signIn` wraps it, still returning a boolean. Every settle outcome
    now carries a `reason`.
  - `authState()` gains `notice`.
  - `refreshAuthChrome()` now paints the sign-out button, says a lapsed sign-in differently from no
    sign-in ("ended at <time>"), and shows the sign-out notice.
  - `acceptTokenResponse()` clears `notice`.
- **`app/index.html`**: the Sign out button (`class-action-btn hidden`), one added sentence in the Google
  section ("Signing out ends it now, here and at Google, and leaves your classes, students and folders on
  this device as they were."), and an updated comment.
- **`app/shell/shell.js`**: imports `signOut` and adds a `data-google-sign-out` click branch. It is not on
  WRITE_CONTROLS. `data-google-sign-in` and `data-google-sign-out` are added to the hook list in the
  header.
- **`app/_headers`**: `connect-src` gains `https://oauth2.googleapis.com`, with a dated reason. The reason
  is gsi/client's revoke code, `ot("https://oauth2.googleapis.com/revoke",{token:a},!1,…)`, an XHR POST
  with the token in the body.
- **`tools/tests/headers.test.mjs`**: the POLICY list gains that origin. The fence regex is now
  `[a-z0-9]+`, because `oauth2` contains a digit.
- **`tools/tests/addresses.test.mjs`**: the SINK grep gains `oauth2.revoke(`, plus a fixture and a SINKS
  entry recording how GIS sends the token.
- **`tools/tests/auth.test.mjs`**: the stand-in Sign out element, and § 4b with 17 new checks.
- **`app/sw.js`**: CACHE v23 → v24, with a history line.
- **`TESTING.md`**: `### WO-2.2 — Sign-out and an expired token`, after WO-2.1. It has the six lines
  verbatim with their evidence, and 7 desk steps for the owner.

`plans/work-orders/phase-2-signin-folders.md` already showed as modified before I started (the
orchestrator's change). I did not touch it.

## 3. Decisions the work order did not settle

- **`ensureToken` asks Google when there is no fresh token.** Planbook's `ensureFreshToken()` never asks;
  this work order says it must. Its comment states the rule this costs every caller: call it from the
  tap's handler, before any await.
- **How the four reasons map:**
  - `popup_failed_to_open` → `popup_blocked`, and so does a throw from `requestAccessToken`.
  - `popup_closed` → `popup_closed`.
  - Offline, or a script that would not load → `network`.
  - Everything else → `signed_out`: host off, no client id, `access_denied`, a foreign grant, a timeout,
    a window already out, or a grant with under a minute left.
- **The test hook ships.** `expireNowForTesting()` stays in the shipped module because a console cannot
  reach a module variable. It can only end a session early and mints nothing.
- **`refused()` repaints, unlike Planbook's.** Planbook's leaves the paint to its caller. A paint is
  idempotent and silent, and it makes an open Settings dialog right at once. Like Planbook's, it does not
  announce.
- **No confirmation before Sign out.** It writes no record and signing back in is one tap. This is
  "the dialog says so" read as the Settings dialog saying it, both in its copy and in the status line
  after the tap. It also avoids stacking a second modal (MODAL-06).
- **A lapsed sign-in reads differently from no sign-in** ("ended at <clock time>"), using authState's
  existing `expiresAt: null` distinction. A refused token has no session at all, so it reads plain "Not
  signed in."
- **Sign out shows only while signed in.** With no fresh token there is nothing to revoke.
- **The Settings Sign in button still calls `signIn()`, not `ensureToken()`.** WO-2.1's test pins that
  call. `ensureToken()` has no app caller until WO-2.3.

## 4. Out-of-scope temptations declined, and conventions set

- **Declined:**
  - Repainting on `visibilitychange`/focus, so a Settings dialog left open across a lapse would update
    by itself. That is a listener, the grep forbids it, and the clock-time wording already covers it.
  - Any retry.
  - A Drive caller in `app/google/` (Phase 5).
  - Routing Sign in through `ensureToken()`.
- **Conventions set:**
  - A Drive caller reports a 401 as a value, and the shell code that handed it the token calls
    `refused()`. The adapter must not import the shell; this is in `refused()`'s comment.
  - `ensureToken(clientId)` returns `{ok, token}` / `{ok, reason}` and never throws.
  - Google library calls that send data, such as `oauth2.revoke(`, count as address sinks in
    `addresses.test.mjs`.

## 5. Draft CHANGELOG.md entry

```
### Sign-out and an expired token — 2026-12-16

WO-2.2.

- Settings has **Sign out of Google**: it forgets the token at once, then revokes it at Google, and says
  the classes, students and folders on this device are as they were. No record is touched.
- A sign-in that has lapsed reads as signed out everywhere, computed from the clock, and Settings says
  when it ended. A Drive call answered 401 ends the session through `refused()`, so the next tap signs in
  again rather than meeting the same refusal.
- `ensureToken()` in `app/shell/auth.js` is the one way later features get a token: a fresh one, or a
  sign-in asked for on the tap that needed it, or a named reason (`signed_out`, `popup_closed`,
  `popup_blocked`, `network`). Nothing runs on a timer.
- `connect-src` names `https://oauth2.googleapis.com`, for the revoke (the token travels in the request
  body). Shell cache v24.
```
