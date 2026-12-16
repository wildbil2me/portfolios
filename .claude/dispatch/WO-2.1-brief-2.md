# Brief 2 (correction): WO-2.1 — Google sign-in

Dispatched 2026-12-16 by the wo-orchestrator, on the owner's go, to correct the FAIL in
`.claude/dispatch/WO-2.1-verdict.md` (2026-12-15). Brief 1 is `.claude/dispatch/WO-2.1-brief.md`; its
result is `.claude/dispatch/WO-2.1-result.md`. This is a correction to the same work order, not a rebuild:
**change only what is named in § 3 below.**

## 1. The work order, quoted in full

From `plans/work-orders/phase-2-signin-folders.md` (the Status line as it stood when this brief was written):

## WO-2.1 — Google sign-in

**Ship** 1 · **Status** 🔍 AWAITING VERDICT — 2026-12-15 · **Size** M · **Depends on** WO-1.18
**Closes roadmap** Phase 2 → "Google sign-in, browser-only token flow, **`drive.file` and nothing else**.
The token lives in memory only (Planbook `docs/sync.md`)."

**Why it exists.** Everything after this phase talks to Google: the Picker, the tab export, the upload. All
of it needs one token, asked for once, holding one permission. Planbook already proved the shape on a
verified client, and both forms share that client (DESIGN.md § Decisions, Google project), so the
standalone's sign-in should be Planbook's, not a second design.

**Reference.** Planbook `src/auth.js`: lift it into `app/shell/auth.js` and cut what is sync-specific (the
opt-in, the header sync button, the preload on a device that synced before). Keep, and read the comment
for each before changing it:

- **The token lives in memory only**, in a module variable; a reload signs the teacher out (its decision 1).
- **The session is three fields** (`token`, `expiresAt`, `granted`), copied off Google's response, never
  the response itself: that is what makes "no refresh token stored" a property of the shape.
- **One scope string, in one place.** `https://www.googleapis.com/auth/drive.file` appears once in
  everything the browser loads.
- **A grant that is not ours is refused**: a response whose `scope` lacks `drive.file` stores nothing.
- **The exact-host flag**: `hostAllowsSignIn()` lists `localhost` and `portfolios.hwgteach.com`, exact
  strings, never a pattern. These are the two origins the OAuth client lists for this app
  (spike-folder-access.md, setup step 1).
- **Google's script loaded on demand**, on the first tap of Sign in, never from a `<script>` tag. The app
  must boot with no network and no Google, and it is not in `sw.js`'s cache list.
- **The client id is in the source**, with Planbook's comment on why a browser client id is public.

**Deliverables**
- `app/shell/auth.js`: sign in, the state a screen reads (never the token), and `accessToken()` as the one
  door to the token. Imports nothing but `live-region.js`, as Planbook's does, so it cannot touch the store.
- `app/shell/google-config.js`: the client id (Planbook's, already public in Planbook's repo) and the
  project number, with the Picker key's empty slot for WO-2.3.
- **The Settings dialog's Google section** (its placeholder says "Google sign-in will be here"): Sign in,
  and when signed in, which account permission was granted and that it lasts until the page is closed or
  an hour passes. The words say what sign-in is for here: choosing folders now, and later reading a
  prompt Doc and filing work.
- **Nothing signs in by itself.** No sign-in at launch, no prompt on first run. A screen that needs Google
  says so and offers the button.
- `tools/tests/auth.test.mjs`: the host flag's truth table (both hosts, and near misses such as
  `hwgteach.com` and `portfolios.hwgteach.com.evil.example`), the three-field copy, the refused foreign
  scope, and the one-scope-string check across `app/` (Planbook's `verify-shell.mjs` check, as a grep).
- `tools/tests/addresses.test.mjs` lists the new script load, with why it carries no student data.
- Shell cache version bumped.

**Out of scope**
- Sign-out, revoke and the expired token (WO-2.2).
- The Picker (WO-2.3).
- Any Drive call: listing, uploading, exporting. Nothing reaches Drive in this work order.
- Changing the consent screen's app name: that is Phase 8's, before other teachers use it (DESIGN.md
  § Decisions).

**Acceptance**
- [ ] On localhost, Sign in in Settings opens Google's window; after consenting, Settings says signed in.
- [ ] The consent screen asks for exactly one permission, the `drive.file` line ("See, edit, create, and
      delete only the specific Google Drive files you use with this app").
- [ ] A reload shows signed out, and nothing in `localStorage`, `sessionStorage`, IndexedDB or Cache
      Storage holds a token (checked in the browser's storage panels after signing in).
- [ ] With the network off, the app boots and works as before; Sign in says Google could not be reached.
- [ ] No request to `accounts.google.com` happens before Sign in is tapped (the browser's network panel,
      from a fresh load).
- [ ] The scope string occurs exactly once in `app/`, and `node tools/test.mjs` passes, including
      `auth.test.mjs`.
- [ ] 🙋 On the live site, on the laptop: Sign in works, and the consent screen shows no "Google hasn't
      verified this app" warning. If it does, the warning is recorded in `TESTING.md` for Phase 8 and
      the line still closes.

**Traps**
- **`127.0.0.1` is not `localhost`.** The OAuth client lists `http://localhost:5178` exactly; a sign-in from
  `127.0.0.1` ends in `origin_mismatch`. That is correct, not a bug to widen the flag for.
- **A stored token "for convenience"** is the whole of what decision 1 forbids. There is no refresh token,
  so it buys at most the tail of an hour, and costs a bearer credential that outlives the tab.
- **Do not add `openid`, `email` or `profile`** to show who is signed in. Each is another line on the
  consent screen, and the app has no use for the address.

---

## 2. Read first

- `CLAUDE.md` (the address rule, the CSP, the `ARCH-10` fence).
- `.claude/dispatch/WO-2.1-verdict.md`: the FAIL, in full. § What failed is the defect you are fixing.
- `app/shell/auth.js`: `signIn()` (around line 381), `requestToken()` and `UNREACHABLE` (around
  lines 287-294), `loadGis()`, `gisReady()`, `refreshAuthChrome()`, and the comments above each. Read the
  comment before `signIn()` on the two-tap path; keep it true.
- `tools/tests/auth.test.mjs`: how the existing tests stub `navigator`, `document`, Google's library and
  the script's onerror; the new case follows the same pattern.
- `app/sw.js`: `CACHE` and the SHELL list.
- `TESTING.md` § Phase 2 → `### WO-2.1 — Google sign-in`: line 4 and its notes, and the "At the desk" steps.
- The lift source, for reference only: Planbook `C:\dev\planbook\src\auth.js` (how, if at all, it handles
  an offline browser).

## 3. The state it starts from, and the correction

**State.** Last commit `4fef187 WO-4.1: read a scan on the check page, ready for the copier sitting`.
WO-2.1's first build is on disk, uncommitted: modified `TESTING.md`, `app/index.html`,
`app/shell/shell.js`, `app/spike/folder-access.js`, `app/spike/tab-export/tab-export.js`, `app/sw.js`
(`CACHE = 'portfolios-shell-v22'`), `plans/work-orders/phase-2-signin-folders.md` (Status only),
`tools/tests/addresses.test.mjs`; new `app/shell/auth.js`, `app/shell/google-config.js`,
`tools/tests/auth.test.mjs`. That is this work order's own work; build on it.

Since the verdict, by the owner's say-so (**do not redo or undo any of it**):
- The OAuth client's origin was fixed (it was `https://localhost:5178`; now `http://localhost:5178` and
  `https://portfolios.hwgteach.com`).
- The owner ran Acceptance lines 1-3 on the laptop and they passed; `TESTING.md`'s WO-2.1 lines 1-3 are
  ticked with dated notes. Leave them exactly as they are.
- Line 4 is unticked in `TESTING.md`, with a note naming the cached-script failure and the owed fix.
- Line 7 (live site) awaits a push. Nothing is committed or pushed.
- A dev server is already running at http://localhost:5178 (`node tools/serve.mjs`). Use it; do not start
  another on the same port, and do not stop it.

**The defect** (verdict, § What failed). Google serves `accounts.google.com/gsi/client` with
`Cache-Control: private, max-age=1800`. For 30 minutes after any Sign in tap, an offline browser loads the
script from its HTTP cache, `loadGis()` resolves (or `gisReady()` is already true), `UNREACHABLE` is never
chosen, `ask()` opens Google's window into no network, and the status reads "✕ The Google sign-in window
closed before it finished." instead of "Google could not be reached".

**The correction, as the owner approved it:**
1. In `signIn()` in `app/shell/auth.js`, after the host and client-id checks and the `busy` guard, **if
   `navigator.onLine === false`**: set `lastError = UNREACHABLE`, repaint (`refreshAuthChrome()`),
   announce it the same way the failure path does ("Portfolios is not signed in to Google. " + the
   message), and return `false` **without loading the script and without opening a window**. Compare with
   `=== false` exactly, so an environment with no `navigator.onLine` is not treated as offline. A short
   comment says why (the cached script, `max-age=1800`, the verdict of 2026-12-15).
2. **Keep the existing script-onerror path** (`loadGis()` rejecting into `UNREACHABLE`) for a network that
   is up but blocks Google. `navigator.onLine` is true on such a network, so both are needed.
3. In `tools/tests/auth.test.mjs`, add a case: **the script already loaded (`gisReady()` true), the
   browser offline (`navigator.onLine === false`)**. Assert the status reads "could not be reached", that
   no token request is made (Google's `requestAccessToken` / `initTokenClient` stub is not called), that
   no script element is added, that it was announced, and that the button is enabled again. Add the
   companion case "script not yet loaded, browser offline": no script element is appended. Existing
   tests keep passing.
4. **Bump the shell cache** in `app/sw.js` (`portfolios-shell-v22` to `-v23`) since `auth.js` is on the
   SHELL list and changes. If `tools/tests/sw.test.mjs` or anything else pins the version, keep it in step.
5. **`TESTING.md`, WO-2.1 line 4:** update its note with the new evidence once the fix lands (what you ran,
   on what, and what it showed, dated 2026-12-16), keeping the earlier dated notes. **Leave the box
   unticked**: the verifier and the owner close it. If the "At the desk" steps have an offline step that
   follows a Sign in tap, make sure its expected result now reads true (the verdict noted step 7 would
   have shown the wrong message).

**Check it the way it failed:** in a browser at http://localhost:5178, tap Sign in online once so
`gsi/client` is loaded (and in the HTTP cache), then go offline (DevTools network emulation), and tap
Sign in again, both without and with a reload in between. The status must read "Google could not be
reached…" and no window must open. Also confirm the fresh-profile offline case still reads the same, and
that online sign-in still reaches Google's window. No Google account is needed for any of this.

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

Also, for this correction: never ask for, paste or invent the Picker API key; leave its slot an empty
string. Do not touch `TESTING.md` lines 1-3 or 5-7 of WO-2.1, nor any other work order's section.

## 5. Where to report

- Write your report to `.claude/dispatch/WO-2.1-result-2.md` (leave `WO-2.1-result.md` as it is): what you
  changed, file by file; each Acceptance line with what you did to check it (command, output, or "not
  checkable here"), line 4 in particular with the reproduction above; and anything you deviated on, and why.
- `TESTING.md`: the `### WO-2.1 — Google sign-in` section under `## Phase 2 — Google sign-in & portfolio
  folders`, line 4's note only (and the desk step, if needed), as in § 3.5.
- Do not edit the work order's Status, its Acceptance boxes, `plans/ROADMAP.md`, the dashboard or
  `CHANGELOG.md`. If the draft CHANGELOG entry in `WO-2.1-result.md` needs a sentence for this fix, put the
  revised draft at the end of `WO-2.1-result-2.md`.
