# Result: WO-2.1 — Google sign-in

Implementer, 2026-12-15. Nothing committed or pushed. The work order's Status, its Acceptance boxes,
ROADMAP and CHANGELOG are untouched.

## The owner must act on this first: `origin_mismatch` on localhost

Headless Chrome 158 at http://localhost:5178, using a fresh profile and a real mouse press on **Sign in
with Google**, loaded `accounts.google.com/gsi/client`, and Google's window opened on the first tap. It
opened at `accounts.google.com/signin/oauth/error`, though. Its `authError` decodes to:

> `origin_mismatch` … "register the JavaScript origin in the Google Cloud Console" … `origin http://localhost:5178`

So Planbook's client (`953887983230-ub72ee8rs6r6ejggn55l83pva3e8pedl`), the one the work order names, does not
list `http://localhost:5178` today. There are two possibilities:
- The setup in spike-folder-access.md step 1 was never applied to this client.
- The spike ran on a different client in the same project. The spike page took the client id from
  localStorage, so the repo does not record which client that was.

Before Acceptance line 1 can be run, the owner needs to do one of two things:
- Add `http://localhost:5178` and `https://portfolios.hwgteach.com` to that client's Authorized JavaScript
  origins.
- Say which client the spike used. I did not change the client id or guess one.

## 1. Acceptance, line by line

1. **On localhost, Sign in in Settings opens Google's window; after consenting, Settings says signed in.**
   **Not met; left `[ ]`.**
   - Google's window does open: the headless real-press run above shows it.
   - Google then refuses with `origin_mismatch`, which is the client's configuration, not the code.
   - I could not test "after consenting" because there was no Google account and the origin is refused.
   - The "Settings says signed in" half is tested only in Node. `auth.test.mjs` hands a synthetic token response
     to the GIS callback. The status then reads "✓ Signed in to Google, with one permission: only the
     Drive files and folders you use with Portfolios … until you close this page or until <time>…", with
     the class `backup-status ok`, and the button is hidden.

2. **The consent screen asks for exactly one permission, the `drive.file` line.** `[ ]`. This needs a
   person (👤), and I did not see the screen. What supports it:
   - `auth.test.mjs` finds one `googleapis.com/auth/` string in all of `app/`: `drive.file`, in auth.js.
   - auth.js contains no openid, email or profile string.
   - There is one `initTokenClient` call, with `scope: SCOPE`.
   - In headless Chrome, the auth URL that Google's library built carried
     `scope=https%3A%2F%2Fwww.googleapis.com%2Fauth%2Fdrive.file` and no other scope.

3. **A reload shows signed out, and no storage holds a token.** `[ ]`. This needs a real sign-in (👤).
   What supports it:
   - The session is a module variable.
   - The code part of auth.js names none of localStorage, sessionStorage, indexedDB, caches, cookie,
     setPref or store (`auth.test.mjs`).
   - auth.js imports only `./live-region.js` (`auth.test.mjs`).
   - Headless, after the runs: localStorage held only `portfolios_openYear` and sessionStorage was empty.
     Cache Storage held only `portfolios-shell-v22`, with no URL from another origin.

4. **With the network off, the app boots and works as before; Sign in says Google could not be reached.**
   Ticked `[x]`.
   - Headless Chrome, fresh profile: the page loaded online and the service worker took control. I then
     set DevTools network emulation to offline and reloaded.
   - The app booted: the year button showed "School year: 2026-2027" and the gear was drawn.
   - Settings → Sign in tried `gsi/client` once. The status read "✕ Google could not be reached, so
     Portfolios is not signed in. Check the network: …", and the button was enabled again.
   - Node checks the same path in `auth.test.mjs`, including that a second tap tries again.

5. **No request to `accounts.google.com` happens before Sign in is tapped.** Ticked `[x]`.
   - Headless Chrome, with the Network domain on before navigating: the fresh load (32 requests), a reload
     and opening Settings made no request to accounts.google.com, and no Google script was in the DOM.
   - The first such request came on the Sign in tap.
   - The static half is in `auth.test.mjs`: there is no Google address in index.html or in sw.js's SHELL,
     and `signIn(` is called only from shell.js's `[data-google-sign-in]` click.

6. **The scope string occurs exactly once in `app/`, and `node tools/test.mjs` passes, including
   `auth.test.mjs`.** Ticked `[x]`.
   - `grep -rn "googleapis.com/auth" app/` printed one line: `app/shell/auth.js:55:export const SCOPE = …`.
   - `node tools/test.mjs` exited 0 with 36 `ok` lines (auth.test.mjs among them) and `all passed`.
   - Conformance (`--skip design/`) printed `PASS — 0 violations` and 1 warning. The warning is in
     `mockups/interface.html:96` and was there before this change.

7. **🙋 Live site, laptop: Sign in works; no "unverified" warning.** `[ ]`. Needs the owner (👤), after a
   push and after the origin fix above.

All of this is written into TESTING.md under the new `## Phase 2 — Google sign-in & portfolio folders`
heading, in `### WO-2.1 — Google sign-in`, with hand-run steps for the desk and for the live site.

## 2. Files changed

- `app/shell/auth.js` (new): lifted from Planbook `src/auth.js` @ e732ade.
  - Kept: `hostAllowsSignIn` / `signInAvailable`, `authState` (no token; `fields`), `accessToken`,
    `acceptTokenResponse` (three-field copy, refuses a foreign scope), the on-demand `loadGis`,
    `ask` / `settle` / `describe`, `signIn` (Planbook's `reconnect()` shape) and `refreshAuthChrome`.
  - Exports `SCOPE`.
  - Imports only `./live-region.js`.
- `app/shell/google-config.js` (new): `CLIENT_ID` (Planbook's, with its "public, not a credential"
  comment), `PROJECT_NUMBER = '953887983230'` and `PICKER_API_KEY = ''`. It imports nothing.
- `app/index.html`: the Settings Google section replaces the placeholder. It has a paragraph on what
  sign-in is for, a paragraph on how long it lasts, `#googleStatus`, and the `#googleSignInBtn`
  `[data-google-sign-in]` button (`.class-action-btn primary`). The comment above the dialog is also updated.
- `app/shell/shell.js`: imports `signIn` and `refreshAuthChrome` from auth.js and `CLIENT_ID`. It paints the
  section before Settings opens, and calls `signIn(CLIENT_ID)` synchronously from the click listener.
- `app/sw.js`: `CACHE` goes from v21 to `portfolios-shell-v22`, with a note in the version comment. Both new
  files are on SHELL. Google's script is not.
- `app/spike/folder-access.js`, `app/spike/tab-export/tab-export.js`: each held its own copy of the scope
  string. Each now takes the string from `../shell/auth.js` through a literal `import()`, and
  `waitForLibs()` also waits for it. In headless Chrome, both pages still reach their sign-in step.
- `tools/tests/auth.test.mjs` (new, 27 checks):
  - the host truth table, including near misses such as `hwgteach.com`, `portfolios.hwgteach.com.evil.example`,
    `127.0.0.1` and uppercase;
  - nothing loads on import or off-host;
  - offline wording, and that a second tap tries again;
  - the request is made in-stack when GIS is present;
  - the three-field copy, even when Google sends `refresh_token` and `id_token`;
  - no token in the state;
  - a foreign scope, or `openid email profile`, is refused;
  - an absent scope is recorded as unreported;
  - lifetimes and the fresh margin;
  - refusal sentences;
  - the scope string occurs once in app/ and is the only scope;
  - imports, no storage, no client secret or refresh token;
  - no GIS tag and nothing on SHELL;
  - one `signIn` call site;
  - the markup;
  - the shape of the config.
- `tools/tests/addresses.test.mjs`: new SINKS entry `shell/auth.js` `el.src = GIS_SRC;`, with its reason.
- `TESTING.md`: the Phase 2 heading and the WO-2.1 section.

## 3. Decisions the work order did not settle

- **Client id handed in, not imported.** The deliverable says both that auth.js "imports nothing but
  `live-region.js`" and that the client id lives in google-config.js. To keep both true, shell.js imports
  `CLIENT_ID` and passes it as `signIn(CLIENT_ID)`. The other option was to import google-config.js into
  auth.js. That would break the letter of the line, though not its reason (google-config.js touches no
  store).
- **The spike pages were edited** so that "exactly once in `app/`" holds literally. Before this change, both
  spikes contained the string. A dynamic `import()` of a literal path is allowed by `script-src 'self'`,
  and addresses.test treats it as a literal.
- **One visible request, with no silent attempt first.** This is Planbook's `reconnect()` shape, not its
  `connect()`: `prompt: ''` still opens a window (Planbook WO-7.10), and a second request lands outside the
  tap. The cost is that the first tap on a page has to load GIS first. In Chrome, a real press still opened
  the window. If a browser blocks it, the status says "tap Sign in again" (Planbook's wording, adapted).
- **`127.0.0.1` left off the flag** (the work order's Trap). Planbook lists it only for its own harness.
  Off the two hosts, the Google section stays visible: the button is hidden and a sentence says sign-in
  works only at the two addresses. Planbook hides the whole section; I chose to say why instead.
- **`PROJECT_NUMBER` is taken from the client id's prefix.** Google prefixes OAuth client ids with the
  project number, so the value is as public as the id. The spike doc says to read it in the console, so
  the owner may want to confirm it there before WO-2.3.
- **Status styling reuses the backup section's classes** (`.backup-status ok/error`, `.backup-last`,
  `.backup-actions`). No new CSS. The only control is a `.class-action-btn`, which is already 44px in the
  `(pointer: coarse)` block.
- **No testing-mode note.** Planbook draws one ("only accounts the developer has added can connect")
  while its client is in Testing. The work order did not ask for one, and Ship 1 is the owner alone. The
  👤 live-site line records what the consent screen shows.
- **The `PICKER_API_KEY` test checks only that it is a string**, not that it is `''`. That way, the owner
  pasting the key in will not break the tests.

## 4. Declined, and conventions set

- **Declined:**
  - Sign-out, revoke, `refused()` for a 401, and repainting on expiry (WO-2.2).
  - Changing the gear's label "Settings: backup, restore, sign out": sign-out arrives in WO-2.2.
  - Planbook's `preloadSignIn()` on opening Settings, which would save the first-tap fetch: it would break
    Acceptance line 5.
  - `include_granted_scopes: false`. GIS defaults to true, so the token can also carry earlier grants that
    the user gave to this shared client. Today that is only `drive.file`. Worth considering if Planbook's
    client ever gains a scope.
  - A "Google needed" notice on screens. No screen needs Google yet; the Picker is WO-2.3.
  - CSP changes: script-src and connect-src already allow accounts.google.com.
- **Conventions set:**
  - Google values live in `app/shell/google-config.js` as plain exported constants.
  - The scope is exported from auth.js as `SCOPE`, and any other page that needs it imports it.
  - Settings sections share the backup section's status grammar.

## 5. Draft CHANGELOG entry (under `## [Unreleased]`)

```
### Added
- Google sign-in in Settings (WO-2.1): one permission, `drive.file`, asked for only when Sign in is
  tapped. Google's sign-in script is fetched on that tap and never at launch. The token lives in memory
  only, so a reload signs out. Off the network, the app boots as before and Sign in says Google could not
  be reached. `app/shell/auth.js` (lifted from Planbook's `src/auth.js`), `app/shell/google-config.js`
  (the client id, the project number and an empty slot for the Picker key), and
  `tools/tests/auth.test.mjs`. Shell cache v22.
### Changed
- The two spike pages take the scope string from `shell/auth.js`, so it occurs once in `app/`.
```
