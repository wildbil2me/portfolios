# Brief: WO-2.1 — Google sign-in

Dispatched 2026-12-15 by the wo-orchestrator (`/wo next`). Row 7 of `plans/work-orders/run-order.md`.

## 1. The work order, quoted in full

From `plans/work-orders/phase-2-signin-folders.md`:

## WO-2.1 — Google sign-in

**Ship** 1 · **Status** ⬜ NOT STARTED · **Size** M · **Depends on** WO-1.18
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

- `CLAUDE.md` (the whole file: the address rule, the CSP, the `ARCH-10` fence).
- `plans/work-orders/phase-2-signin-folders.md`: the top of the file through § Running order, especially
  "Three rules for this phase", "Lift, don't redesign" and the owner decisions (the Picker key's empty slot
  in `app/shell/google-config.js`, pasted in by the owner later; never ask for it).
- `plans/ROADMAP.md` Phase 2 and § The risk.
- `docs/DESIGN.md` § Direction and § Decisions (Google project, consent screen).
- `docs/spike-folder-access.md` (setup step 1: the OAuth client's two origins; step 3).
- `docs/core-contract.md` § 2a and § 4 (auth lives in the shell, never the core).
- **The lift source:** Planbook `C:\dev\planbook\src\auth.js` (last touched by Planbook commit e732ade,
  "Land WO-7.17"). Read every comment before changing what it guards. Also
  `C:\dev\planbook\docs\sync.md` § Auth (decision 1: memory-only token), and
  `C:\dev\planbook\tools\verify-shell.mjs` for the one-scope-string check to re-express as a grep in
  `tools/tests/auth.test.mjs`. Planbook is Apache 2.0, same owner; keep its attribution comment style.
- `app/spike/folder-access.js`: the existing sign-in code in this repo (spike only; do not import from
  `app/spike/` into the shell).
- The style book: `design/RULES.md`, `design/tokens.json` for the Settings dialog's Google section.

## 3. The state it starts from

- Last commit: `4fef187 WO-4.1: read a scan on the check page, ready for the copier sitting`. Tree clean.
- Phase 1 is done (WO-1.1 to WO-1.18). Phase 3's core kit (WO-3.1 to WO-3.5) is done. WO-4.1 is
  `🔨 IN PROGRESS`, waiting on the owner's copier sitting; do not touch its files or its `TESTING.md` section.
- `app/index.html` line ~342: the Settings dialog's placeholder `<p>Google sign-in will be here. It is not
  built yet.</p>`. That is the section this work order fills.
- `app/shell/` has `live-region.js` (the only import `auth.js` may take), `modal.js`, `shell.js`, etc.
  No `auth.js` or `google-config.js` yet.
- `app/sw.js`: `const CACHE = 'portfolios-shell-v21';` and a hand-kept SHELL list. Add the new shell files
  to it and bump the version. Google's script must **not** be in the cache list.
- `app/_headers`: the CSP. Google's sign-in script (`accounts.google.com/gsi/client`) and its token
  endpoint must be allowed by it; check what is already allowed before widening, and widen only by what
  is needed, one origin at a time, recorded in `_headers` (CLAUDE.md § CSP). `tools/tests/headers.test.mjs`
  holds the file to the policy.
- `tools/tests/addresses.test.mjs` lists every place in `app/` that sends or navigates to an address; the
  new script load must be listed with why it carries no student data.
- `TESTING.md` has `## Phase 1`, `## Phase 3`, `## Phase 4` but **no `## Phase 2` heading yet**: add
  `## Phase 2 — Google sign-in & portfolio folders` in phase order (between Phase 1 and Phase 3).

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

Also, for this work order: never ask for, paste or invent the Picker API key; leave its slot an empty string.

## 5. Where to report

- Write your report to `.claude/dispatch/WO-2.1-result.md`: what you built, file by file; each Acceptance
  line with what you did to check it (command, output, or "not checkable here: needs a browser / the owner");
  and anything you deviated on, and why.
- `TESTING.md`: add `### WO-2.1 — Google sign-in` under `## Phase 2 — Google sign-in & portfolio folders`,
  with the hand-run steps (including the 🙋 live-site line on the laptop).
- Do not edit the work order's Status, its Acceptance boxes, `plans/ROADMAP.md`, the dashboard or
  `CHANGELOG.md`; the orchestrator does that on the owner's say-so. Put a draft CHANGELOG entry (under
  `## [Unreleased]`) at the end of your result file instead.
