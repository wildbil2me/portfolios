# Brief — WO-2.3: The Picker: a range of folders in one selection

Dispatched 2026-12-16 by the wo-orchestrator, from `/wo next`. Run order row 9
(`plans/work-orders/run-order.md`). Rows 1–7 are `✅ DONE`; row 8 (WO-2.2) is `🔨 IN PROGRESS`, owing only
its line 4 (a real revoke mid-session), which is not this work order's to close.

## 1. The work order, quoted in full from `plans/work-orders/phase-2-signin-folders.md`

## WO-2.3 — The Picker: a range of folders in one selection

**Ship** 1 · **Status** ⬜ NOT STARTED · **Size** M · 🚩 · **Depends on** WO-2.1
**Closes roadmap** Phase 2 → "🚩 **Folder setup by range selection**: the Picker opens on folders in list
view; one Shift-click selection returns every folder's id and name."

**Why it exists.** Under `drive.file` the app cannot list a teacher's folders, so it cannot find thirty
student folders by itself. Google's Picker is the one documented way to hand it ids, and the spike's test E
showed one Shift-click range returns all of them. Setting thirty folders one at a time is the setup a
teacher abandons.

**Reference.** `app/spike/folder-access.js`: the Picker's loader (`gapi.load('picker')`), the builder with
`setOAuthToken`, `setDeveloperKey` and `setAppId`, and its multi-select. Read spike-folder-access.md's
"trap this run fell into" before reading its log lines.

**Deliverables**
- `app/shell/picker.js`: `pickFolders()` → a list of `{ id, name }`, or a named reason (`cancelled`,
  `no_key`, `not_signed_in`, `network`). It gets its token through WO-2.2's `ensureToken()`, loads Google's
  Picker script on first use, never at launch, and builds a view that shows **folders only, in list view,
  with folder selection and multi-select on**. Every folder chosen comes back; documents chosen by mistake
  do not.
- **The Picker key's slot** in `app/shell/google-config.js` is read here. With it empty, `pickFolders()`
  returns `no_key` and the screen says the Picker is not set up yet; it never opens a broken Picker.
- **A "Set up folders" entry on a class's Roster screen**, opening the Picker. Until WO-2.4 lands, the
  folders returned are shown in a dialog as a plain list (name, and how many), and **nothing is written**.
- `TESTING.md`: the owner's one-time setup check, quoting spike-folder-access.md's setup steps 2 and 3:
  the Picker API enabled; a key of Portfolios' own, restricted to our two origins and to the Picker API
  alone; and a daily quota cap set on the Picker API.
- `tools/tests/addresses.test.mjs` lists the Picker's script load.
- Shell cache version bumped.

**Out of scope**
- Matching folders to students, or saving anything (WO-2.4).
- Creating, renaming, moving or sharing a folder. The app never does any of these.
- Shared drives, unless the owner's real folders live in one; if they do, say so in the result and the
  view gets `setEnableDrives(true)` in a correction brief.

**Acceptance**
- [ ] With the key empty, Set up folders says the Picker is not set up, and no Google script loads.
- [ ] With the key filled in and signed in, the Picker opens on folders, in list view.
- [ ] Clicking the first of a run of folders and Shift-clicking the last, then Select, returns every folder
      in the range: the dialog's count equals the number selected, and each name is listed.
- [ ] A document in the same parent folder cannot be selected, or if Google lets it be clicked, it does not
      come back.
- [ ] Cancelling the Picker leaves the screen as it was, with no error.
- [ ] Nothing is written to the year document (its `rev` is unchanged after a pick).
- [ ] 🙋 In the Cloud console: the key is Portfolios' own, restricted to the two origins and the Picker API,
      and the Picker API has a daily quota cap.
- [ ] 🙋 On the laptop, on the live site: a range of the owner's real student folders for one class comes
      back complete. The count is recorded in `TESTING.md`; the folder names are not.
- [ ] `node tools/test.mjs` passes, and the conformance check shows no new violation.

**Traps**
- **The key is not a secret, and it is not ours to paste.** The owner fills it in (this phase's decisions).
  Never put it in a commit message, a test fixture or the chat.
- **The Picker injects inline styles**, which the policy allows on purpose (`app/_headers`, `style-src`). If
  the Picker opens unstyled or 150 px tall, read the console before changing the policy.
- **The Picker's frame is `docs.google.com`**, already in `frame-src`. A new origin in the console is added
  one at a time, recorded in `_headers` with the date and the console line.


### The phase's owner decisions and rules that bind this work order (quoted from the same file)

**Three rules for this phase:**

1. **The app proposes, the teacher confirms** (rubricPrint §6). No folder id lands on a student without a
   person seeing that pairing first, including a re-run of setup over students who already have one.
2. **The folder id is the only Drive thing stored per student** (DESIGN.md § Direction), with the name the
   Picker returned beside it for display. No token, no email, no Drive metadata goes in the year document.
3. **Sign-in is a foreground act.** There is no refresh token in the browser flow, so nothing here may
   assume it can reach Google while the teacher is not looking (Planbook `docs/sync.md` § Auth).

**Owner decisions, settled 2026-12-15** (the one that applies here):

- **The Picker API key goes in a served file** (WO-2.3). A Picker key ships to every browser that opens the
  Picker, in every app that uses one; what protects it is its restriction to our two origins and to the
  Picker API alone (spike-folder-access.md, setup step 3). So it is a public value like Planbook's client
  id, and lives in `app/shell/google-config.js`. **The owner pastes it in by hand**: the implementer
  leaves an empty string and never asks for the key in chat. **It is Portfolios' own key**, not shared
  with Planbook, so either can be replaced alone, and **the Picker API has a daily quota cap** in the
  Cloud console, so a copied key can at most spend a limit.

## 2. Read first

- `CLAUDE.md` (the repo root): layout, the student-data rules, the Content Security Policy, the `ARCH-10` fence.
- `plans/work-orders/phase-2-signin-folders.md`: the phase header (rules and owner decisions) and WO-2.3.
- `docs/spike-folder-access.md`: **read "the trap this run fell into" before its log lines**, and its setup
  steps 2 and 3, which `TESTING.md` must quote.
- `app/spike/folder-access.js`: the only working Picker code in either repo. The reference for the loader
  (`gapi.load('picker')`), the builder (`setOAuthToken`, `setDeveloperKey`, `setAppId`) and multi-select.
- `docs/DESIGN.md` § Direction (the Drive setup table and its consequences).
- `docs/core-contract.md` § 2a (`folderId`), § 4 and § 5 (what belongs in `app/shell/`).
- `app/shell/auth.js`: `ensureToken(clientId)` and its reasons (WO-2.2), `authState()`, `refused()`.
  `pickFolders()` gets its token only through `ensureToken()`, called from the tap's handler.
- `app/shell/google-config.js`: `CLIENT_ID`, `PROJECT_NUMBER` (the Picker's `setAppId`), `PICKER_API_KEY`.
- `app/_headers`, `tools/tests/headers.test.mjs`, `tools/tests/addresses.test.mjs`: the policy and the
  address inventory the Picker's script load must be listed in.
- `app/sw.js`: the hand-maintained `SHELL` list (add `shell/picker.js`) and the hand-bumped `CACHE` string.
- `app/shell/roster.js` and `app/shell/modal.js`: where the "Set up folders" entry and the result dialog go.
- `design/RULES.md` and `design/tokens.json`: every visible element (the entry, the dialog, the not-set-up
  message) from the style book.
- No Planbook or rubricPrint file to lift from: Planbook has no Picker (phase header).

## 3. The state it starts from

- Last commit: `b460050 WO-4.1: field test done — 30 of 30 on both passes, the symbol stands`. Tree clean.
- **The Picker key is already filled in.** The owner pasted it in commit `ec900ab` ("Picker API key for
  WO-2.3"), so `PICKER_API_KEY` in `app/shell/google-config.js` is **not** empty. **Do not change, clear,
  copy or quote the key**: not in code, a test fixture, `TESTING.md`, the result, or a log line. The
  "with the key empty" path must be shown without editing the file (e.g. `pickFolders()` takes the key, or
  a config reader, as an injectable value the test can hand an empty string), and the comment block above
  the constant, which still says "EMPTY UNTIL THE OWNER PASTES IT IN", may be reworded to say it is filled.
- WO-2.1 (sign-in) is `✅ DONE`; WO-2.2 (sign-out, `ensureToken()`, `refused()`) is built and committed,
  `🔨 IN PROGRESS` only for its line 4, the real revoke, which needs a live Drive call by the owner. Do not
  tick or edit WO-2.2's lines or its `TESTING.md` section. If the Picker gets a 401 or is refused, it may
  call `refused()`, as WO-2.2 lays down for any Drive caller.
- `TESTING.md` has `## Phase 2 — Google sign-in & portfolio folders` with `### WO-2.1` and `### WO-2.2`;
  the new section goes after WO-2.2's, before `## Phase 3 — Print cover sheets`.
- The shell cache is `portfolios-shell-v25` per `plans/HANDOFF.md`; confirm in `app/sw.js` and bump it.
- `plans/HANDOFF.md` exists (a moving-machines note). Leave it alone.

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

- The report: `.claude/dispatch/WO-2.3-result.md`. Say what was built, each Acceptance line with the
  command or file that shows it (or why it is 🙋), anything not done and why, and whether the owner's real
  folders live in a shared drive if you can tell (Out of scope's third bullet). Draft a `CHANGELOG.md` entry
  in the result; do not add it to `CHANGELOG.md`.
- `TESTING.md`: `### WO-2.3 — The Picker: a range of folders in one selection`, under
  `## Phase 2 — Google sign-in & portfolio folders`, with the owner's one-time Cloud console check and the
  live-site range check (the count is recorded; the folder names never are).
- Tick only Acceptance lines you genuinely checked; never a 🙋 line.
