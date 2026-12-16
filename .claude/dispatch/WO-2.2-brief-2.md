# Brief 2 (correction): WO-2.2 — Sign-out and an expired token

Dispatched 2026-12-16 by the wo-orchestrator, on the owner's go, to correct the FAIL in
`.claude/dispatch/WO-2.2-verdict.md` (2026-12-16). Brief 1 is `.claude/dispatch/WO-2.2-brief.md`; its
result is `.claude/dispatch/WO-2.2-result.md`. This is a correction to the same work order, not a rebuild:
**change only what is named in § 3 below.**

## 1. The work order, quoted in full

From `plans/work-orders/phase-2-signin-folders.md` (the Status line as it stood when this brief was written):

## WO-2.2 — Sign-out and an expired token

**Ship** 1 · **Status** 🔍 AWAITING VERDICT — 2026-12-16 · **Size** S · **Depends on** WO-2.1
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

- `CLAUDE.md`.
- `.claude/dispatch/WO-2.2-verdict.md` § The failure (the one ❌), and your own `WO-2.2-result.md`.
- `design/RULES.md` `A11Y-07` (line ~791: focus is never lost to `body`) and the `MODAL-*` rules on focus
  inside an open dialog.
- `app/shell/shell.js`: the existing pattern for giving focus back after a redraw hides the focused
  control (lines ~215–243, ~342–345, ~480–527: `focus({ preventScroll: true })`).
- Planbook `c:\dev\planbook\src\auth.js` and its shell, only if it already solves focus after
  disconnect; do not redesign.

## 3. The correction: change only this

The verifier's ❌: pressing **Sign out** runs `signOut()` (`app/shell/shell.js` ~387);
`refreshAuthChrome()` (`app/shell/auth.js` ~695–699) hides `#googleSignOutBtn`, which had focus, and shows
`#googleSignInBtn`. Nothing moves focus, so `document.activeElement` is `BODY` inside the open Settings
dialog, and the next Tab lands on the dialog's ✕.

1. **After Sign out repaints, move focus to `#googleSignInBtn`** (`preventScroll: true`), in the shell.js
   branch or in `signOut()`, whichever keeps `auth.js`'s one import and its comments true. Only when focus
   was on the Sign out button (or in the dialog), so nothing steals focus from elsewhere.
2. **The same flaw on Sign in success (WO-2.1's button hides itself when the session arrives):** when a
   sign-in succeeds while Settings is open and focus was on Sign in, move focus to `#googleSignOutBtn`
   (or, if that is not shown, to `#googleStatus` made focusable with `tabindex="-1"`). Note that the
   session arrives in Google's callback, after the tap, so focus must be moved at that point, not in the
   click handler. Also cover any other repaint you find in `refreshAuthChrome()` that hides the focused
   control (e.g. `refused()` or `expireNowForTesting()` while focus is on Sign out) the same way, and say
   in your report which you covered.
3. **A check that the focused element is not `body` after either press**: in `tools/tests/auth.test.mjs`
   (its DOM stand-in), assert that after Sign out focus is on `#googleSignInBtn`, and after a successful
   sign-in focus is on the Sign out button (or the status), i.e. not `body`. Check it once in the browser
   as well (headless Chrome on the running server is fine) and give `document.activeElement` in the report.
4. **Bump the shell cache** in `app/sw.js` to `portfolios-shell-v25`, with a v25 line in its history
   comment.
5. **`TESTING.md` `### WO-2.2`**: add a dated note (2026-12-16) for the focus fix and, in the owner's "at
   the desk" steps, a check that after Sign out and after Sign in the keyboard focus sits on the other
   button. Update any `v24` mention to `v25`. Tick nothing.

Nothing else changes. Keep every existing test passing.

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

- Write your report to `.claude/dispatch/WO-2.2-result-2.md` (leave `WO-2.2-result.md` as it is): what
  changed file by file, the evidence for each of the § 3 items, and any deviation.
- `TESTING.md`: the existing `### WO-2.2 — Sign-out and an expired token` under Phase 2, as § 3.5 says.
