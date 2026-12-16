# WO-2.2 — brief

Orchestrator, 2026-12-16. Dispatched by `/wo next`: run-order rows 1–5 and 7 are `✅ DONE`; row 6 (WO-4.1)
is `🔨 IN PROGRESS`, owed the owner's copier sitting, so it is not a `⬜ NOT STARTED` row and is not run here.
Row 8, WO-2.2, is the first not-started row, and its one dependency (WO-2.1) is `✅ DONE — 2026-12-16`.

## 1. The work order, quoted in full from `plans/work-orders/phase-2-signin-folders.md`

## WO-2.2 — Sign-out and an expired token

**Ship** 1 · **Status** ⬜ NOT STARTED · **Size** S · **Depends on** WO-2.1
**Closes roadmap** Phase 2 → "Sign-out and expired token handled as a foreground act: no background work
assumed."

**Why it exists.** A token lasts about an hour and cannot be renewed in the background. A teacher who signs
in, sets up folders, goes to teach and comes back to file has an expired token, and the failure must land
where it can be fixed with one tap, not halfway through a run of thirty uploads. Planbook learned the
second half of this in WO-7.14: Google can refuse a token before its hour is up (access removed, password
changed, an admin's policy), and until a 401 ended the session, Planbook went on saying "Connected".

**Reference.** Planbook `src/auth.js`: `disconnect()` (revokes, then forgets), `refused()` (a 401 ends the
session, and nothing else), `fresh()` with its one-minute margin, and `authState().signedIn` computed from
the clock every time it is read.

**Deliverables**
- **Sign out** in Settings: revokes the token at Google and forgets it. Leaves every record on this device
  untouched; the dialog says so.
- **`ensureToken()`**, the one way any later feature gets a token: returns a fresh token, or asks Google on
  the tap that needed it (the call must come from a click, or the browser blocks the window), or returns a
  named reason it could not: `signed_out`, `popup_closed`, `popup_blocked`, `network`.
- **`refused()`**: called by any Drive caller on a 401, ends the session so the next tap signs in again.
- **A lapsed token reads as signed out everywhere at once**: Settings, and any screen showing sign-in state.
- `tools/tests/auth.test.mjs` grows: the margin (a token with 59 seconds left is not handed out), the
  computed state after the clock passes `expiresAt`, and `refused()` clearing the session.

**Out of scope**
- Retrying a failed upload, or resuming a run (Phase 5).
- Anything that runs on a timer to keep the token fresh. There is nothing to refresh it with.

**Acceptance**
- [ ] Sign out in Settings shows signed out, and a reload or a later Sign in asks Google again.
- [ ] Signing out leaves the year's classes, students and folders as they were (the Roster screen, before
      and after).
- [ ] With the token's expiry pushed into the past (a test hook or the console), Settings reads signed out,
      and the next action needing Google asks for sign-in instead of failing.
- [ ] A Drive call answered 401 ends the session (shown with a fake fetch in the test, and in the browser
      by revoking the app's access in the Google account's security settings mid-session).
- [ ] No timer, interval or background fetch touches Google (a grep of `app/shell/auth.js`, and the network
      panel left open for two minutes while signed in and idle).
- [ ] `node tools/test.mjs` passes.

**Traps**
- **`requestAccessToken()` outside a click is blocked as a pop-up** in Safari and often in Chrome. That is
  why `ensureToken()` is called from the handler of the tap, never from a promise chain started earlier.
- **A revoke is not needed after a 401.** Google has already said the token is no good (Planbook's
  `refused()` comment).

---

## 2. Read first

- `CLAUDE.md` (the whole file: the address rule, the Content Security Policy, the `ARCH-10` fence, the layout).
- `plans/work-orders/phase-2-signin-folders.md`: the phase header (the three rules, especially rule 3,
  "Sign-in is a foreground act") and WO-2.1, which this builds on.
- `plans/ROADMAP.md` Phase 2.
- `docs/DESIGN.md` § Direction; `docs/core-contract.md` (§ 4 and § 5: what the shell may do, and where
  files go). The auth code is shell code (`app/shell/`), never core.
- **The reference to lift from:** Planbook `c:\dev\planbook\src\auth.js` (github.com/wildbil2me/planbook,
  Apache 2.0, same owner): `disconnect()` (line ~685, revokes then forgets), `refused()` (line ~345, a 401
  ends the session and nothing else; its comment on why no revoke follows a 401), `fresh()` (line ~265, the
  one-minute margin), and `authState()` computed from the clock every time it is read. Lift, don't
  redesign; carry the reasons in the comments as WO-2.1 did.
- `design/RULES.md` for any control or dialog you add (Settings is a modal already; reuse its patterns).
- `TESTING.md` § Phase 2 → `### WO-2.1`, for the form your section takes.

## 3. The state it starts from

- Last commit: `11e98c9 WO-2.1: done — live sign-in checked, boxes ticked` (2026-12-16). Tree clean.
- **WO-2.1 left `app/shell/auth.js`**: `SCOPE` (drive.file only), `signInAvailable()` / `hostAllowsSignIn()`,
  a private `fresh()` (with `FRESH_MARGIN_MS`), `authState()` (returns `expiresAt`, signed-in computed from
  `fresh()`), `accessToken()`, `acceptTokenResponse()` (the only writer of the in-memory session, fields
  `token`, `expiresAt`, `granted`), `loadGis()` / `gisReady()` / `requestToken()` / `ask()` (the tap's own
  call stack), `signIn(clientId)` (with the `navigator.onLine === false` guard from brief 2), and
  `refreshAuthChrome()`, which paints `#googleStatus` and the button. Its header comments name WO-2.2 as
  the place sign-out, revoke and the refused/expired token arrive (lines ~20 and ~85): update them.
- **Settings** (`app/index.html` ~line 284 onward): one dialog with backup/restore and the Google section
  (`#googleStatus`, `#googleSignInBtn` `data-google-sign-in`). Its header button's title already says
  "Settings: backup, restore, sign out".
- `app/shell/google-config.js` holds the client id. `tools/tests/auth.test.mjs` has a Google stand-in, a
  storage grep and the offline cases; extend it, keep every existing case passing.
- `app/sw.js` is at `CACHE = 'portfolios-shell-v23'`; bump it and add a history line, as every work order does.
- `tools/tests/addresses.test.mjs` lists every place in `app/` that sends to an address. **A revoke call is
  a new one**: Google's revoke endpoint (GIS `google.accounts.oauth2.revoke(token, cb)`, or a POST to
  `https://oauth2.googleapis.com/revoke`) — the token must never ride in a URL query string; if you use the
  GIS helper, check how it sends the token and record what you found in the listing. Check `app/_headers`'
  `connect-src` covers whatever origin it uses; widen only by what is needed, recorded in `_headers`.
- WO-4.1 is `🔨 IN PROGRESS` (owed the owner's copier sitting) and has its own lines in `TESTING.md` § Phase 4;
  do not touch them.

## 4. Standing constraints

- Buildless: no `package.json`, no dependency, no bundler, no framework. Libraries only as `ARCH-10`
  allows, recorded in `docs/libraries.md` in the same change.
- The core never imports a shell, a roster source, a store or a library path (`docs/core-contract.md`).
  `node tools/test.mjs` passes before you report.
- Every visible element from the style book in `design/`, and the conformance check passes with 0 violations.
- No student data in the repo, `localStorage` or any web address. Fictional fixtures in `data/samples/` only.
- Never read, create or check for a `.env` file.
- Honor **Out of scope** literally.
- No `git commit` or `git push`.

## 5. Where to report

- Write your report to `.claude/dispatch/WO-2.2-result.md`: what changed file by file, each Acceptance
  line with its evidence (command or file), what you could not check and why, and any deviation.
- Add `### WO-2.2 — Sign-out and an expired token` to `TESTING.md` under `## Phase 2 — Google sign-in &
  portfolio folders`, after `### WO-2.1`. The 👤 steps (a real Google account, revoking access in the
  account's security settings mid-session, the network panel left open two minutes) are for the owner:
  write them as steps, never tick them.
