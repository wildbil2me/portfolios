# WO-2.1 — Google sign-in: result 2 (the correction in brief 2)

Implementer, 2026-12-16. I built only what brief 2 § 3 names. Nothing is committed or pushed. I used the
dev server that was already running at http://localhost:5178 and did not start or stop one.

## What changed, file by file

- **`app/shell/auth.js`**
  - In `signIn()`, after the host check, the `busy` guard and the client-id check, there is a new block.
    `if (typeof navigator !== 'undefined' && navigator.onLine === false)` sets `lastError = UNREACHABLE`,
    calls `refreshAuthChrome()`, announces `'Portfolios is not signed in to Google. ' + lastError` and
    returns `false`. It does this before `gisReady()`, `requestToken()` or `ask()` runs, so it loads no
    script and opens no window.
  - The comparison is `=== false` exactly. A comment above the block gives the reason: the cached script
    (`max-age=1800`), the verdict of 2026-12-15, and why `loadGis()`'s onerror stays (a network that is up
    but blocks Google).
  - The comment above `requestToken()` now says that a load failing there means a network that is up but
    does not reach Google.
  - Nothing else changed. The two-tap comment above `signIn()` still holds: the new block returns before
    any request is made.
- **`tools/tests/auth.test.mjs`**: three new cases. All existing cases are unchanged and pass.
  - **"offline, script not yet loaded"** (section 2, before the Google stand-in is installed). It sets
    `navigator.onLine` to `false` and asserts:
    - no script element is appended;
    - `lastError` and the status read "Google could not be reached";
    - `busy` is false and the button, set to disabled first, is enabled again;
    - `#srLive` gets "Portfolios is not signed in to Google. Google could not be reached…".
  - **"offline, script already loaded"** (`gisReady()` true; after the refusals case). It wraps
    `initTokenClient` to count calls and asserts:
    - `requestAccessToken` was not called (`requests` unchanged) and `initTokenClient` was not called;
    - no script element is appended;
    - the status is `backup-status error` and reads "✕ Google could not be reached";
    - it was announced, and the button is enabled.
  - **"back online (onLine true)"**: the same tap asks Google again, in the tap's own call stack.
  - Each case puts the flag back in a `finally`. Node's own `navigator` has no `onLine`, so every other
    case runs as "not known to be offline". That is the `=== false` rule at work.
- **`app/sw.js`**: `CACHE = 'portfolios-shell-v23'`, with a v23 line in the version-history comment.
  `sw.test.mjs` reads the version from the source and does not pin it. It passes.
- **`TESTING.md`**, `### WO-2.1`:
  - Line 4 has a new dated note (2026-12-16) with the evidence below. The earlier notes are kept and the
    box stays `[ ]`.
  - In "At the desk", step 7 now says that no Google window opens even though step 3 left the script in
    the cache.
  - Step 5's `portfolios-shell-v22` is now `v23`. This is a deviation, explained below.
  - Lines 1-3 and 5-7 are untouched.

## Acceptance

1. **On localhost, Sign in opens Google's window and Settings then says signed in.** The owner ticked
   this on 2026-12-16, and I left it alone.
   - Re-checked here: online, a real mouse press still opens Google's window. That is scenario (d) below:
     "popups opened = 1", status "Waiting for Google".
2. **The consent screen asks for exactly one permission.** The owner ticked this, and I left it alone.
   The scope is unchanged.
3. **A reload shows signed out, and no storage holds a token.** The owner ticked this, and I left it
   alone. No storage code was added: the storage-grep case in `auth.test.mjs` passes.
4. **With the network off, the app boots and works as before; Sign in says Google could not be reached.**
   Fixed. The box is left unticked, for the verifier and the owner.
   - I ran a CDP script in the scratchpad: headless Chrome 158, a fresh profile per run, the running
     server, the service worker controlling with Cache Storage `portfolios-shell-v23`, DevTools network
     emulation set offline, and real `Input.dispatchMouseEvent` presses.
   - **(a) Tap online, then offline and reload.** The online tap opened Google's window, and `gisReady`
     was true. I closed the window, went offline and reloaded.
     - The app booted: the page text showed "School year: 2026-2027", "No classes yet", 0 exceptions.
     - `navigator.onLine` was false. The Sign in press made no Google request, appended 0 script tags
       and opened 0 windows.
     - The status read "✕ Google could not be reached, so Portfolios is not signed in. Check the
       network: …", `#srLive` had the same sentence prefixed "Portfolios is not signed in to Google.",
       and the button was enabled.
   - **(b) Tap online, then offline with no reload.** `gisReady` was true, and the script was already on
     the page. The result matched (a): 0 windows opened, no new request, and "✕ Google could not be
     reached…", announced, button enabled.
     - My first run of (b) seemed to keep the old "closed before it finished" text. That was my harness:
       it closed the dialog and the next press missed the button. With the dialog left open, the press
       landed and the result is the one above.
   - **(c) A fresh profile, offline from the first tap.** Booted, 0 script tags, 0 windows, "✕ Google
     could not be reached…", announced, button enabled.
   - **(d) Online.** The Sign in press opened Google's window (1 popup target).
   - **(e) Network up, `*accounts.google.com*` blocked** (`Network.setBlockedURLs`, after an online tap
     had cached the script, then a reload). `navigator.onLine` was true. There was one `gsi/client`
     `requestWillBeSent` followed by `loadingFailed`, and the status read "✕ Google could not be
     reached…". So the onerror path still serves a network that blocks Google.
   - In Node, `auth.test.mjs` covers both new offline cases (above).
5. **No request to `accounts.google.com` before Sign in is tapped.** Unchanged by this correction. The new
   block adds no load, and the existing static cases in `auth.test.mjs` pass.
6. **The scope string occurs exactly once in `app/`, and `node tools/test.mjs` passes, including
   `auth.test.mjs`.**
   - `grep -rn "googleapis.com/auth" app/` printed one line: `app/shell/auth.js:55:export const SCOPE = …`.
   - `node tools/test.mjs`: exit 0, 36 `ok` lines, no `FAIL`, last line `all passed`.
   - `node tools/tests/auth.test.mjs`: 30 `ok` lines, `all passed`.
7. **🙋 Live site, on the laptop.** I could not check this here: it needs a push and the owner.

Conformance: `node c:/dev/edu-style-guide/tools/conformance.mjs c:/dev/portfolios --skip design/` printed
`0 violations · 1 warning` and `PASS — 0 violations across 1 app`. The warning is the existing one, in
`mockups/interface.html`.

`git status --short` shows the same files as the brief's starting state, and `git log -1` is still
`4fef187`.

## Deviations and decisions

- **`typeof navigator !== 'undefined' &&` guard.** The brief asks for `navigator.onLine === false`. I
  added a guard so that an environment with no `navigator` at all also falls through as "not offline",
  which is the same intent. Node 24 has a `navigator` without `onLine`, so the tests exercise the
  `undefined` arm.
- **"At the desk" step 5: `v22` became `v23`.** The brief limits `TESTING.md` edits to line 4's note and
  the offline desk step. But the cache bump the brief requires would make step 5 tell the owner to expect
  a cache name that no longer exists. It is a one-token change to keep the hand-run true. Revert it if
  that is unwanted.
- **The UNREACHABLE wording is reused for offline.** It says "Check the network: some school networks
  block Google's sign-in", which fits both cases. I did not write a separate offline sentence, because
  the brief says to set `lastError = UNREACHABLE`.

## Out of scope, declined

- No `online`/`offline` event listener to repaint Settings when the connection changes.
- Nothing about the expired token or sign-out (WO-2.2).
- No edit to line 3's historical `portfolios-shell-v22` evidence, which records what was true on
  2026-12-15.

## Files changed in this correction

- `c:\dev\portfolios\app\shell\auth.js`
- `c:\dev\portfolios\tools\tests\auth.test.mjs`
- `c:\dev\portfolios\app\sw.js`
- `c:\dev\portfolios\TESTING.md`

The browser harness is `C:\Users\WildB\AppData\Local\Temp\claude\f7bce4167c6933ca\d3c0ae87-ce88-466e-92f9-a5bdc727ee1c\scratchpad\cdp3.mjs`
(not in the repo). It takes one argument: `fresh` | `cached-reload` | `cached-noreload` | `online` | `blocked`.

## Revised draft CHANGELOG entry (under `## [Unreleased]`)

```
### Added
- Google sign-in in Settings (WO-2.1): one permission, `drive.file`, asked for only when Sign in is
  tapped. Google's sign-in script is fetched on that tap and never at launch. The token lives in memory
  only, so a reload signs out. Off the network, the app boots as before and Sign in says Google could not
  be reached, without loading Google's script or opening its window, even when the browser still has
  that script cached from an earlier tap. `app/shell/auth.js` (lifted from Planbook's `src/auth.js`),
  `app/shell/google-config.js` (the client id, the project number and an empty slot for the Picker key),
  and `tools/tests/auth.test.mjs`. Shell cache v23.
### Changed
- The two spike pages take the scope string from `shell/auth.js`, so it occurs once in `app/`.
```
