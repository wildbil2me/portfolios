# Brief — WO-3.6 Choose the prompt Doc

Dispatched 2026-12-17 by the wo-orchestrator (`/wo next`, row 17 of `plans/work-orders/run-order.md`).
Rows 1-16 are done except row 8 (WO-2.2), which is `🔨 IN PROGRESS` with only a hand-run line owed (the real
revoke, moved to WO-5.6's hand run), so it is not a `⬜ NOT STARTED` row and `next` passed over it. No row was
skipped as blocked. WO-3.6's one dependency, WO-2.3, is `✅ DONE — 2026-12-16`. Phase 3's two ordering rules
are met (WO-3.1 to WO-3.5 are done; nothing here records a print).

## 1. The work order, quoted in full from `plans/work-orders/phase-3-print.md`

## WO-3.6 — Choose the prompt Doc

**Ship** 1 · **Status** ⬜ NOT STARTED · **Size** S · 🚩 · **Depends on** WO-2.3
**Closes roadmap** Phase 3 → "🚩 **Choose the prompt Doc in the Picker.** Under `drive.file` the app cannot
read a teacher-made Doc by id (the spike's refused reads), so picking is what grants it."

**Why it exists.** Under `drive.file`, a Doc the teacher made is invisible to the app until it is picked;
pasting its link grants nothing (spike-folder-access.md, test C's refused read). So the Print screen starts
with the Picker, not a link box.

**Reference.** `app/shell/picker.js` (WO-2.3); spike-tab-export.md (the Doc was picked before every route).

**Deliverables**
- `pickDoc()` in `app/shell/picker.js`: a Docs-only view, single select, → `{ id, name }` or a named reason.
- **The Print screen's first step** for the selected class: **Choose the prompt**, showing the chosen Doc's
  name once picked, and Change. The rest of the screen says what comes next and is not built yet.
- The Print panel keeps WO-2.7's "no folder yet" callout above this.

**Out of scope**
- Reading the Doc (WO-3.7). A pasted link: it would be refused, so it is not offered.

**Acceptance**
- [ ] Choose the prompt opens the Picker on Google Docs only; a folder or PDF cannot be chosen.
- [ ] After picking, the Print screen shows the Doc's name; Change picks another.
- [ ] Cancelling leaves the screen as it was.
- [ ] 🙋 On the live site, the owner picks a real prompt Doc and its name shows.
- [ ] `node tools/test.mjs` passes.

## 2. What to read first

- `CLAUDE.md` (the repo root), in particular "No student data in any web address" and the Content Security
  Policy paragraph.
- `plans/work-orders/phase-3-print.md`, from the top to the end of its Running order: the two ordering rules
  and "What is already decided" (the export route is D; nothing is recorded as printed here).
- `plans/ROADMAP.md` Phase 3 (the box this closes, line ~303).
- `docs/spike-folder-access.md` (test C: an unpicked item's reads are refused under `drive.file`; picking
  is what grants a Doc) and `docs/spike-tab-export.md` (the Doc was picked before every route; § Decision).
- `docs/core-contract.md` § 2e and § 5 (what belongs in `app/shell/`), `docs/data-model.md` § Prints and the
  assignment record, so you know what WO-3.8 records later and do not build it here.
- **`app/shell/picker.js` in full**: its header (the order: the key first and synchronously, then
  `ensureToken()` before any await, straight from the click handler; the named reasons; why titles are
  constants, because Google puts the title in its frame's address), `pickFolders(options)`, `show()`,
  `foldersFrom()`, `PICKER_REASONS`, `FOLDER_MIME`. `pickDoc()` belongs beside `pickFolders()` and should
  share its key / token / loader steps rather than copy them. Filter Google's answer to the Google Docs MIME
  type here too (`application/vnd.google-apps.document`), as `foldersFrom()` does for folders, so a folder,
  a PDF or a shortcut never comes back as a Doc. Keep its title a constant.
- `tools/tests/picker.test.mjs` (how the Picker is tested in bare Node with a fake `google.picker`) and
  `tools/tests/addresses.test.mjs` (the loader's entry; a new address-sending line fails until listed).
- How Set up folders… (`app/shell/roster-folders.js`, `app/shell/roster.js`) and Set folder…
  (`app/shell/folder-one.js`) call the Picker from a tap and say each named reason (`no_key`,
  `not_signed_in`, `network`) to the teacher: follow the same wording pattern; `cancelled` says nothing and
  changes nothing.
- The Print panel in `app/index.html` (section `data-screen-panel="print"`, line ~146): the `#printGaps`
  callout from WO-2.7 and the "Not built yet" placeholder this replaces with the first step.
  `app/shell/shell.js` and `app/shell/roster.js` for how the selected class is known and how the Print
  panel is painted (`paintFolderGaps()`), and `applyReadOnly()` (a writing control in a read-only window).
- `design/RULES.md` (start here for any visible element), `design/tokens.json`, `app/shell/shell.css`.
- `app/sw.js` header rules 1-2 (the hand-maintained `SHELL` list, the hand-bumped `CACHE`).
- Nothing to lift from Planbook or rubricPrint for this one.

## 3. The state it starts from

- Last commit: `da061b8` "WO-2.6: owner's run on the live site passes". The tree is clean.
- **WO-2.3 to WO-2.7 are done**: the Picker (`pickFolders()`, with `single` and `beforeShow` options from
  WO-2.5), Set up folders…, Set folder… / Change / Remove, and the "who has no folder yet" callouts on the
  Roster and Print screens. The Print panel today is the `#printGaps` callout above a "Not built yet"
  sentence. Keep the callout above the new first step.
- **WO-3.1 to WO-3.5 (the core's printing) and WO-4.1 (the field test) are done**; none of that is wired to
  the Print screen yet, and this work order does not wire it.
- **Where the chosen Doc lives.** The work order asks only that the screen shows the chosen Doc's name and
  offers Change. The assignment record that keeps the Doc is WO-3.8's, so do not add a field to the year
  document's schema here; holding the choice in the screen's own state for the session is enough. If you
  find a reason it must be stored, say so in your report rather than deciding it silently.
- **WO-2.2 is `🔨 IN PROGRESS`** with only a hand-run line owed; its code is in the tree. Do not touch it.
- `app/sw.js`: the shell cache is `portfolios-shell-v34`. Bump it, and add any new shell file to `SHELL`
  (`tools/tests/sw.test.mjs` checks it).
- The Picker key in `app/shell/google-config.js` is pasted by the owner by hand; never ask for it, print it
  or change it. With it empty, the Picker answers `no_key`: say so to the teacher, as the folder screens do.
- `TESTING.md` has `## Phase 3 — Print cover sheets`; its last entry is
  `### WO-3.5 — One PDF per class, padded for duplex`.
- The conformance check, as previous verdicts ran it:
  `node c:/dev/edu-style-guide/tools/conformance.mjs c:/dev/portfolios --skip design/` — the last runs
  printed `0 violations · 1 warning` (the existing `mockups/interface.html:96 [SHAPE-01]` warning).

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

(Out of scope here, literally: reading the Doc, its tabs or its contents (WO-3.7); and a pasted link, which
is not offered at all.)

## 5. Where to report

- Your report: `.claude/dispatch/WO-3.6-result.md`.
- `TESTING.md`: under `## Phase 3 — Print cover sheets`, after the WO-3.5 entry, add
  `### WO-3.6 — Choose the prompt Doc`. Picking a real Doc needs a real Google sign-in and the Picker key,
  so give it an "At the desk" hand-run step for the owner on the live site (the 🙋 Acceptance line).
- Do not edit `CHANGELOG.md`, `plans/ROADMAP.md` or the phase file: the orchestrator drafts those for the owner.
