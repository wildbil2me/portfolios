# Phase 2 work orders — Google sign-in & portfolio folders

**Phase goal:** every student has a confirmed portfolio folder before a sheet is printed for them
([`../ROADMAP.md`](../ROADMAP.md) Phase 2).

Read before starting anything here: [`../ROADMAP.md`](../ROADMAP.md) Phase 2 and § The risk,
[`../../docs/DESIGN.md`](../../docs/DESIGN.md) § Direction (the Drive setup table and its consequences),
[`../../docs/spike-folder-access.md`](../../docs/spike-folder-access.md), and
[`../../docs/core-contract.md`](../../docs/core-contract.md) § 2a (`folderId`) and § 4.

**What this phase rests on.** The folder spike (2026-12-13) settled the Drive setup: under `drive.file`
alone the app can upload into any folder whose id it knows, so **picking is how ids are collected, not
what grants the write**. One Shift-click range in the Picker returns every student folder's id and name.
Nothing is moved, created or re-shared: the teacher's folders stay where they are, still shared with each
student as viewer. That last fact is why this phase carries three 🚩: **a folder matched to the wrong
student is a folder the wrong student can open.**

**Three rules for this phase:**

1. **The app proposes, the teacher confirms** (rubricPrint §6). No folder id lands on a student without a
   person seeing that pairing first, including a re-run of setup over students who already have one.
2. **The folder id is the only Drive thing stored per student** (DESIGN.md § Direction), with the name the
   Picker returned beside it for display. No token, no email, no Drive metadata goes in the year document.
3. **Sign-in is a foreground act.** There is no refresh token in the browser flow, so nothing here may
   assume it can reach Google while the teacher is not looking (Planbook `docs/sync.md` § Auth).

**Lift, don't redesign.** Planbook (Apache 2.0, same owner) has a verified, field-tested sign-in:
`src/auth.js` (WO-7.1, with the scars of WO-7.4, WO-7.10 and WO-7.14 written into its comments). Its
memory-only token, exact-host flag, on-demand library load, three-field session and 401 handling are the
reference for WO-2.1 and WO-2.2. **Planbook has no Picker**; `app/spike/folder-access.js` is the only
working Picker code in either repo, and the reference for WO-2.3.

**Already done in Phase 1, so not rebuilt here:** a CSV's folder column fills `folderId` (WO-1.9,
`folderFrom()` in `app/shell/roster-csv.js`), the add-student dialog takes a folder link (WO-1.13), the
Roster screen shows each student's folder or "No folder yet" with counts (WO-1.9), and the backup carries
and nags on folder ids (WO-1.7).

## Running order

*This table gives the phase's dependencies. The order work orders are run in, across Phases 2–5, is
[`run-order.md`](run-order.md) (2026-12-15).*

| # | Work order | Size | 🚩 | Depends on |
|---|---|---|---|---|
| 1 | [WO-2.1](#wo-21--google-sign-in) Google sign-in | M | | WO-1.18 |
| 2 | [WO-2.2](#wo-22--sign-out-and-an-expired-token) Sign-out and an expired token | S | | WO-2.1 |
| 3 | [WO-2.3](#wo-23--the-picker-a-range-of-folders-in-one-selection) The Picker: a range of folders in one selection | M | 🚩 | WO-2.1 |
| 4 | [WO-2.4](#wo-24--the-app-proposes-the-teacher-confirms) The app proposes, the teacher confirms | L | 🚩 | WO-2.3 |
| 5 | [WO-2.5](#wo-25--one-students-folder-a-pasted-link-or-one-pick) One student's folder: a pasted link or one pick | S | | WO-2.3 |
| 6 | [WO-2.6](#wo-26--change-a-students-folder-later) Change a student's folder later | S | | WO-2.4, WO-2.5 |
| 7 | [WO-2.7](#wo-27--who-has-no-folder-yet) Who has no folder yet | S | 🚩 | WO-1.18 |

*WO-2.7 needs no Google code and can run at any point in the phase; it is last only because its fix
buttons are better once WO-2.4 and WO-2.5 exist to point at. If it runs first, its "set up folders" action
says the feature is coming, as the Print and File placeholders do today.*

**Owner decisions, settled 2026-12-15:**

- **The Picker API key goes in a served file** (WO-2.3). A Picker key ships to every browser that opens the
  Picker, in every app that uses one; what protects it is its restriction to our two origins and to the
  Picker API alone (spike-folder-access.md, setup step 3). So it is a public value like Planbook's client
  id, and lives in `app/shell/google-config.js`. **The owner pastes it in by hand**: the implementer
  leaves an empty string and never asks for the key in chat. **It is Portfolios' own key**, not shared
  with Planbook, so either can be replaced alone, and **the Picker API has a daily quota cap** in the
  Cloud console, so a copied key can at most spend a limit.
- **Name matching goes in the core** (WO-2.4). Both forms set folders the same way (DESIGN.md § The
  standalone's roster), so the matcher is written once in `app/core/logic/` and synced to Planbook. It is
  pure and writes nothing: it returns proposals, and the shell writes what the teacher confirms. This adds
  one row to core-contract.md § 1's table, done in WO-2.4. The alternative is a shell file that Phase 7
  copies, which is two copies of a careful thing.
- **A missing folder asks before printing; it never blocks** (WO-2.7). A sheet printed for a student with
  no folder cannot be mis-filed, only not filed yet, and blocking would stop a whole class printing for
  one new arrival. Phase 3's print work order asks (print anyway, leave them out, or set up first), and
  Phase 5 holds such a section as unresolved with the reason `no_folder`, not as a failed upload.

**At the Dec 23 review**, WO-2.5 and WO-2.6 are the candidates to trim: Ship 1's one class needs the range
setup (WO-2.4), and a student added mid-year can already take a link in the add-student dialog.

---

## WO-2.1 — Google sign-in

**Ship** 1 · **Status** ✅ DONE — 2026-12-16 · **Size** M · **Depends on** WO-1.18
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
- [x] On localhost, Sign in in Settings opens Google's window; after consenting, Settings says signed in.
- [x] The consent screen asks for exactly one permission, the `drive.file` line ("See, edit, create, and
      delete only the specific Google Drive files you use with this app").
- [x] A reload shows signed out, and nothing in `localStorage`, `sessionStorage`, IndexedDB or Cache
      Storage holds a token (checked in the browser's storage panels after signing in).
- [x] With the network off, the app boots and works as before; Sign in says Google could not be reached.
- [x] No request to `accounts.google.com` happens before Sign in is tapped (the browser's network panel,
      from a fresh load).
- [x] The scope string occurs exactly once in `app/`, and `node tools/test.mjs` passes, including
      `auth.test.mjs`.
- [x] 🙋 On the live site, on the laptop: Sign in works, and the consent screen shows no "Google hasn't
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

## WO-2.2 — Sign-out and an expired token

**Ship** 1 · **Status** 🔨 IN PROGRESS — owed: line 4's real revoke, deferred by the owner 2026-12-23 (not run with WO-5.6; TESTING.md § WO-5.6 has an untimed way). It can also run on the Print screen: its tab read and export (`print-tabs.js`, `print-export.js`) already call `refused()` on a 401 *(noted 2026-12-23; WO-5.2 no longer waits on this work order)* · **Size** S · **Depends on** WO-2.1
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
- [x] Sign out in Settings shows signed out, and a reload or a later Sign in asks Google again.
- [x] Signing out leaves the year's classes, students and folders as they were (the Roster screen, before
      and after).
- [x] With the token's expiry pushed into the past (a test hook or the console), Settings reads signed out,
      and the next action needing Google asks for sign-in instead of failing.
- [ ] A Drive call answered 401 ends the session (shown with a fake fetch in the test, and in the browser
      by revoking the app's access in the Google account's security settings mid-session).
- [x] No timer, interval or background fetch touches Google (a grep of `app/shell/auth.js`, and the network
      panel left open for two minutes while signed in and idle).
- [x] `node tools/test.mjs` passes.

**Traps**
- **`requestAccessToken()` outside a click is blocked as a pop-up** in Safari and often in Chrome. That is
  why `ensureToken()` is called from the handler of the tap, never from a promise chain started earlier.
- **A revoke is not needed after a 401.** Google has already said the token is no good (Planbook's
  `refused()` comment).

---

## WO-2.3 — The Picker: a range of folders in one selection

**Ship** 1 · **Status** ✅ DONE — 2026-12-16 · **Size** M · 🚩 · **Depends on** WO-2.1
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
- [x] With the key empty, Set up folders says the Picker is not set up, and no Google script loads.
- [x] With the key filled in and signed in, the Picker opens on folders, in list view.
- [x] Clicking the first of a run of folders and Shift-clicking the last, then Select, returns every folder
      in the range: the dialog's count equals the number selected, and each name is listed.
- [x] A document in the same parent folder cannot be selected, or if Google lets it be clicked, it does not
      come back.
- [x] Cancelling the Picker leaves the screen as it was, with no error.
- [x] Nothing is written to the year document (its `rev` is unchanged after a pick).
- [x] 🙋 In the Cloud console: the key is Portfolios' own, restricted to the two origins and the Picker API,
      and the Picker API has a daily quota cap.
- [x] 🙋 On the laptop, on the live site: a range of the owner's real student folders for one class comes
      back complete. The count is recorded in `TESTING.md`; the folder names are not.
- [x] `node tools/test.mjs` passes, and the conformance check shows no new violation.

**Traps**
- **The key is not a secret, and it is not ours to paste.** The owner fills it in (this phase's decisions).
  Never put it in a commit message, a test fixture or the chat.
- **The Picker injects inline styles**, which the policy allows on purpose (`app/_headers`, `style-src`). If
  the Picker opens unstyled or 150 px tall, read the console before changing the policy.
- **The Picker's frame is `docs.google.com`**, already in `frame-src`. A new origin in the console is added
  one at a time, recorded in `_headers` with the date and the console line.

---

## WO-2.4 — The app proposes, the teacher confirms

**Ship** 1 · **Status** ✅ DONE — 2026-12-16 · **Size** L · 🚩 · **Depends on** WO-2.3
**Closes roadmap** Phase 2 → "🚩 **The app proposes, the teacher confirms**: folders matched to students by
name, each match shown for confirmation; unmatched folders and unmatched students listed, nothing assigned
silently."

**Why it exists.** The Picker hands back thirty names like "Adeyemi, Joy – Portfolio". Turning them into
thirty folder ids on thirty students is the moment this phase can put one student's work in front of
another, so the app does the tedious part and the teacher makes the decision (rubricPrint §6, DESIGN.md
§ Direction). Anything the app is not sure of is shown as unsure, not guessed.

**Reference.** DESIGN.md § Direction (the setup in one selection); data-model.md § The standalone's year
document (`folderId`, `folderName`); `app/shell/roster-reconcile.js` for the plan-then-apply shape and its
confirmation dialog, which this should follow.

**Deliverables**
- **`app/core/logic/folder-match.js`**, pure: `matchFolders(folders, students)` → `{ matched, ambiguous,
  unmatchedFolders, unmatchedStudents }`. Each `matched` entry carries the student, the folder and whether
  it **sets** a folder, **changes** one (the student already had a different folder) or **repeats** one
  (the same folder again). Rules:
  - A folder name and a student match when their names agree after normalising: case, accents (`José` =
    `Jose`), punctuation and runs of spaces, and either order (`Adeyemi, Joy` = `Joy Adeyemi`). Common
    trailing words such as `Portfolio` and separators (`-`, `–`, `—`, `|`, `:`) are ignored.
  - **Only a one-to-one match is proposed.** Two students who normalise to the same name, two folders that
    match one student, or one folder that matches two students: all of them go to `ambiguous`, never to
    `matched`. No partial or nearest match, no edit distance.
  - Students are matched against **every student on a current roster** (not dropped ones), so one range
    covering several classes works.
- **The confirmation dialog**, after the Picker returns: the proposed matches grouped by class (the class
  it was opened from first), each with a checkbox, ticked by default only for `sets` and `repeats`; every
  `changes` shown as old folder → new folder and **unticked**. Ambiguous, unmatched folders and unmatched
  students are listed by name below, each with why. An ambiguous or unmatched student can be given one of
  the unmatched folders by hand, from a list.
- **One save**: what is ticked is written in one `store.update()`, `folderId` and `folderName` on each
  student. Nothing else on the student changes. Cancel writes nothing.
- **core-contract.md § 1** gains the row "proposing folder-to-student matches by name" on the core's side,
  and § 4's "the core never writes `folderId`" is kept and cited in the file's header.
- `tools/tests/folder-match.test.mjs`: every rule above, including the ambiguous cases, a student with an
  apostrophe or hyphen (`O'Brien`, `Smith-Jones`), two students with the same name in different classes,
  and a range of 30 folders against a 30-student roster that matches cleanly.
- Shell cache version bumped.

**Out of scope**
- Fuzzy matching, nicknames or initials. A teacher fixes the odd one by hand in the dialog; a guess that is
  wrong is worse than a blank.
- Reading anything inside a folder, or its sharing. The app cannot, and filing does not need it.
- Pasting one link (WO-2.5).

**Acceptance**
- [x] `matchFolders()` proposes only one-to-one matches; every ambiguous case in the tests lands in
      `ambiguous`, never `matched`.
- [x] `folder-match.js` imports nothing, and the seam check passes.
- [x] After a pick, the dialog shows every folder returned, each as matched, ambiguous or unmatched; the
      counts add up to the number picked.
- [x] A student who already has a different folder is shown old → new and unticked; saving without ticking
      it leaves their folder unchanged.
- [x] An unmatched student can be given an unmatched folder by hand, and it saves.
- [x] Saving writes `folderId` and `folderName` for exactly the ticked rows, in one save (`rev` up by one);
      Cancel writes nothing.
- [x] 🙋 On the laptop, on the live site, with one class's folders (the owner's test roster and test
      folders, named by the app's convention, stand in for real ones): the proposals are
      checked against the folder names by eye, every ambiguous or unmatched entry is resolved, and the
      class's Roster screen then shows no student with "No folder yet".
- [x] `node tools/test.mjs` passes, and the conformance check shows no new violation.

**Traps**
- **Ticking a change by default** is the silent re-point rubricPrint §15 warns of. A change is always the
  teacher's tick.
- **Matching on first name alone, or on a surname shared by siblings**, is how one student's folder goes to
  another. One-to-one on the whole name, or ambiguous.
- **The folder name is not the student's name.** Store the Picker's name as `folderName` for display; never
  copy it into `first` or `last`.

---

## WO-2.5 — One student's folder: a pasted link or one pick

**Ship** 1 · **Status** ✅ DONE — 2026-12-17 · **Size** S · **Depends on** WO-2.3
**Closes roadmap** Phase 2 → "Paste a folder link for one student (the mid-year arrival); a CSV's folder
column fills the same field."

**Why it exists.** A student who arrives in March, or one whose folder the range missed, needs a folder
without running setup again for the whole class. The spike showed a pasted id is enough to upload into
(test C), so a link copied from Drive is a complete answer, and one pick is the documented fallback.

**Reference.** `folderFrom()` in `app/shell/roster-csv.js` (already parses a Drive folder link or a bare
id, and refuses an `/open?id=` link); the add-student dialog in `app/shell/class-fill.js`, which already
takes a link.

**Deliverables**
- **A "Set folder" action on a student with no folder** on the Roster screen: paste a link or id, checked
  by `folderFrom()` and refused by name if it is not a Drive folder; or **Pick one folder**, which opens
  the Picker for a single folder and fills the field with its id and name.
- A pasted link stores `folderId` only (no name is known); a picked folder stores both.
- **The CSV half is checked, not rebuilt**: a test confirms a CSV's folder column and a pasted link of the
  same folder store the same `folderId`.
- Shell cache version bumped.

**Out of scope**
- Changing a folder a student already has (WO-2.6).
- Fetching a pasted folder's name from Drive: under `drive.file` an unpicked folder's details are refused
  (spike test C), so the screen shows the id until the teacher picks it.

**Acceptance**
- [x] A Drive folder link pasted for a student with no folder saves its id, and the Roster screen shows it.
- [x] A link that is not a folder (a Doc, an `/open?id=` link, a random address) is refused by name, and
      nothing is saved.
- [x] Pick one folder saves the folder's id and name.
- [x] The same folder given by a CSV row and by a pasted link stores the same `folderId` (a test).
- [x] No address is opened or fetched from the pasted text (a grep, and `addresses.test.mjs` passes).
- [x] `node tools/test.mjs` passes.

---

## WO-2.6 — Change a student's folder later

**Ship** 1 · **Status** ✅ DONE — 2026-12-17 · **Size** S · **Depends on** WO-2.4, WO-2.5
**Closes roadmap** Phase 2 → "Change a student's folder later; filing always uses the current mapping, never
the one at print time (rubricPrint §15)."

**Why it exists.** Folders get replaced: a teacher remakes one, a student's is moved to a new parent, a
folder was matched wrong. rubricPrint welded each sheet to the folder id of the morning it printed, and a
term of sheets pointed at placeholder folders (rubricPrint §15). Here the code on paper never holds a
folder, and the folder is read from the student at filing time, so a change made today is where tomorrow's
filing goes. This work order makes the change possible and proves nothing else holds a stale copy.

**Reference.** rubricPrint `docs/decisions.md` §15; core-contract.md § 2a (`folderId` read at filing time,
never at print time, never in the code); data-model.md § Prints (no folder field) and § Filings (`folderId`
as evidence, not a lookup).

**Deliverables**
- **"Change folder" and "Remove folder"** on a student who has one: the same paste-or-pick field as
  WO-2.5, then a confirmation showing old → new (or old → none). Saved in one `store.update()`.
- **A test that no record carries a folder id forward**: the `prints` record shape has no folder field,
  the QR payload builder takes no folder, and nothing outside the shell's student record writes
  `folderId` (a grep over `app/core/` for any write to it).

**Out of scope**
- Re-filing work already filed into an old folder. A filing records where it went (data-model.md
  § Filings); moving files is not something the app does.

**Acceptance**
- [x] Change folder shows old → new before saving, and saves the new id (and name, if picked).
- [x] Remove folder shows the student as "No folder yet" afterwards, and the backup nag still counts the
      other students' folders.
- [x] Cancelling either writes nothing.
- [x] The test proves no print record and no payload carries a folder id, and nothing in `app/core/` writes
      `folderId`.
- [x] `node tools/test.mjs` passes.

---

## WO-2.7 — Who has no folder yet

**Ship** 1 · **Status** ✅ DONE — 2026-12-17 · **Size** S · 🚩 · **Depends on** WO-1.18
**Closes roadmap** Phase 2 → "🚩 "Who has no folder yet", per class — shown before printing, and on the
Roster screen."

**Why it exists.** A sheet printed for a student with no folder is work that cannot be filed when it comes
back (the roadmap's "Folders before printing"). The Roster screen already counts "No folder yet" (WO-1.9);
what is missing is the list a teacher can act on, and the same warning where printing starts, so it is seen
before paper is spent rather than after the scan.

**Reference.** `app/shell/roster.js` (the counts and the per-row badge it already draws); the Print panel in
`app/index.html`, which today is a "Not built yet" placeholder.

**Deliverables**
- **`folderGaps(doc, classId)`** in the shell: the students on that class's current roster with no
  `folderId`, in roster order. One function, used by both places below, so they cannot disagree.
- **On the Roster screen**, when a class has gaps: a caution callout (`.pf-callout`) naming how many and who,
  with **Set up folders** (WO-2.4) and each name's **Set folder** (WO-2.5) as the ways to fix it.
- **On the Print panel**, for the selected class, the same callout above the placeholder, so the warning is
  in place before Phase 3 builds printing behind it. Phase 3's print work order keeps it and **asks, never
  blocks**, before printing for a student in the list (this phase's decisions).
- **All classes** shows each class's gap count beside its name.
- Shell cache version bumped.

**Out of scope**
- The question asked at print time. There is no print yet; Phase 3 builds it, and it asks, never blocks.
- Dropped students: a student off every roster is not asked to have a folder.

**Acceptance**
- [x] A class with three students missing a folder shows a callout naming the three, on the Roster screen
      and on the Print panel.
- [x] A class where everyone has a folder shows no callout in either place.
- [x] Setting a folder (by any route) removes that student from both lists without a reload.
- [x] All classes shows each class's count, and it matches the class's own list.
- [x] `folderGaps()` is tested in bare Node: roster order, dropped students left out, a class with none.
- [x] `node tools/test.mjs` passes, and the conformance check shows no new violation.
