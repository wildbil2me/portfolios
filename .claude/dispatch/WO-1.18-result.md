# Result: WO-1.18, corrections from the style-book review

Implementer, 2026-12-15. Nothing committed or pushed. ROADMAP.md, the dashboard and the work order's
Status are untouched.

**About the ticks.** I tried to tick the lines I had verified in `plans/work-orders/phase-1-shell-store-roster.md`.
The auto-mode permission check refused the edit, so every box in the phase file is still `[ ]`. The
file's 2-line diff is the orchestrator's change from before I started. In my TESTING.md section I also
left every box `[ ]`, with the evidence written under each line, so the verifier or orchestrator can tick
them.

**The browser checks** ran in headless Chrome 158 on a fresh profile, so the app was not installed. I
drove it over the DevTools protocol from a scratch script against `node tools/serve.mjs`, read
`getComputedStyle` on each element and took two screenshots, which I looked at. That is a real browser
but not a person looking, and not the iPad. I stopped the server and Chrome afterwards.

## 1. Each Acceptance line

1. **Install banner styled on localhost, not installed, matching `.backup-nag`.** I restored the `/*` at
   the start of the install banner's comment in `shell.css`. It was line 158 and is line 159 now, because
   I added a line to the `.hdr-year-btn` comment above it.
   - In the browser, `#installBanner` was shown and computed `background rgb(255,248,230)`,
     `color rgb(138,109,26)`, `border-bottom 1px solid rgb(240,223,168)`, `padding 10px 20px` and
     `font-size 12.5px`.
   - I unhid a copy of `#backupNag` and it computed the same five values.
   - The read-only strip CSS from WO-1.16 is unchanged.
   - **Met.**
2. **The CSS test fails with the `/*` removed, naming file and line, and passes with it restored.** This
   is the new `tools/tests/css.test.mjs`.
   - **Comments.** It strips them the way a browser does: `/*` opens, the first `*/` closes, nothing
     nests, and quotes are skipped as CSS strings (a quote runs to its match or to the end of the line).
     It fails on a comment never closed, and on a `*/` with no comment open (closed twice, or its `/*`
     lost). Either failure names the line.
   - **What it counts as a selector.** On what is left, each rule's prelude must be a selector list in
     the subset this app writes: type, `.class`, `#id`, `[attr]`, `:pseudo` and `::pseudo` (with a
     balanced argument that is itself a selector list or an+b), `*` and `&`, joined by the combinators
     `>`, `+`, `~` and a space, in a comma list.
   - **At-rules.** Inside @keyframes the preludes must be `from`, `to` or a percentage. The block
     at-rules allowed are @media, @supports, @keyframes, @font-face, @layer, @container and @page.
   - **Declarations and braces.** Every declaration must be `prop: value`, and braces must balance.
   - **The `;` rule.** Between rules, a `;` ends only an `@`-statement. Anywhere else it stays part of
     the prelude, which is how the browser read the WO-1.16 prose.
   - **Self-checks.** Four cases: a comment left open, a stray `*/`, prose outside a comment, and valid
     CSS of every shape the app uses.
   - **Scope.** It reads every `.css` under `app/` except `app/vendor/` and `app/spike/`, or the files
     named on the command line.
   - **Failing, against `shell.css` as it was on `main`** (`git show main:app/shell/shell.css` saved to
     the scratchpad): `…/shell-main.css:158  not a selector, so the browser drops this whole rule: "The
     install warning (WO-1.4; app/shell/install-banner.js). The style book's caut…"`, exit 1.
   - **Failing, in place** with the `/*` removed again: `app/shell/shell.css:159  not a selector, …`,
     exit 1.
   - **Passing** once restored (a byte copy back): `all passed`.
   - **Met.**
3. **8-spoke gear, same path as `style-guide.html:788`.** In the browser, the `[data-settings-open]` svg
   path `d` read `M12 1v6m0 10v6M4.2 4.2l4.3 4.3m7 7l4.3 4.3M1 12h6m10 0h6M4.2 19.8l4.3-4.3m7-7l4.3-4.3`,
   identical to line 788. **Met.**
4. **The four old classes are gone, and every in-dialog warning and refusal is a `.pf-callout`.**
   `grep -rn "backup-notice\|import-notes\|import-refusals\|id-warning" app` prints nothing (comments
   included). In the browser every callout below computed borders `0px` on the top, right and bottom,
   radius `0px 10px 10px 0px`, a `.pf-callout-glyph` span with `aria-hidden="true"`, and every `p`/`li`
   inside it in the tone's deep colour.
   - **Settings, "What is in the file"** (caution): `#fff8e6`, `3px solid rgb(201,168,63)`, text
     `rgb(138,109,26)`, ⚠.
   - **A CSV with a folder note and a refusal.** I used a fictional scratch CSV,
     `scratchpad/folder-note-and-refusal.csv`, not in the repo. It has a `drive.google.com/file/d/…`
     link and the id `2026|0042`.
     - `#rosterRefusals` (danger): `rgb(253,234,234)`, `3px solid rgb(231,76,60)`, text
       `rgb(192,57,43)`, ✕.
     - `#rosterFolderNotes` (caution), ⚠.
   - **A re-import that takes a student off.** I imported `roster-reimport-before.csv`, then
     `roster-reimport-after.csv`. The "Not in this file, so taken off the Sample Block R roster (1)"
     callout was caution, ⚠.
   - **The Edit-id Planbook warning.** I restored `portfolios-2025-2026-id-edit-backup.json` and opened
     Edit id on `s_samplepb01`. `#rosterIdWarning` was caution, ⚠.
   - **A Planbook backup of another year.** `planbook-sample-backup.json` (2026-2027) with 2025-2026
     open. `#rosterPbYearWarning` was caution, ⚠, under the lead, and the lead's text no longer holds a
     ⚠ (screenshot checked).
   - **Met.**
5. **The Edit-id warning computes `#8a6d1a`.** `getComputedStyle(#rosterIdWarning p).color` read
   `rgb(138, 109, 26)`. **Met.**
6. **Each item in 5 is fixed, and no stray `box-shadow`.** All computed in the browser:
   - `.screen-nav-btn.active` `box-shadow: none` and white background.
   - `.hdr-year-btn` color `rgb(255,255,255)`.
   - `.modal-close` `14px`, weight `400`.
   - With touch emulated (`matchMedia('(pointer: coarse)')` true), `.row` `padding 12px 20px`,
     `min-height 56px` and `.panel-title p` `13px`. At 600px wide, `.row` `padding 9px 14px`.
   - Copy: "It comes back in 3 days" (`install-banner.js:77`) and "It takes 1 click" (`index.html`,
     the backup nag).
   - `grep -rn "box-shadow" app` (vendor aside) finds the header's, the panel's, the modal's,
     `inset 3px 0 0 #5b6fcc`, and print's `none`, plus the panel shadow in the two spike CSS files.
   - **Met.**
7. **No 📋 or inline ⚠ in body text, no `＋ ✎ 📋` in a badge, every remaining glyph `aria-hidden`.**
   **Probably met for the shell, but not literally true of all of `app/`, so I would not tick it.**
   - `grep -rn "📋\|＋\|✎" app` (vendor and spike aside) prints nothing.
   - Every remaining ⚠, ✓ and ✕ in a badge, banner or callout is in its own `aria-hidden="true"` span.
     Badges read in the browser look like
     `<span class="badge badge-warn"><span aria-hidden="true">⚠</span><span>Not a folder</span></span>`
     and `<span class="badge badge-neutral"><span>On paper</span></span>`.
   - **The exception:** the localhost-only spike pages log lines starting with ⚠
     (`app/spike/folder-access.js:61`, `app/spike/tab-export/tab-export.js:53, 168, 341`). The work order
     didn't name them, and they aren't served on the live site (WO-1.17's `_redirects`), so I left them.
     The verifier decides; the fix is 4 one-word string edits.
8. **`docs/style-book-proposals.md` holds the four sections, each naming the rule.**
   - § 1 `.pf-callout`: adds a callout rule, and changes SHAPE-02 for the 3px bar.
   - § 2 `.screen-nav`: adds a component, and touches ARCH-06, BTN-01 and SHAPE-01 (radius 9).
   - § 3 `aria-current`: changes STATE-04 and A11Y-02. The reason is from `shell.js` 75-78.
   - § 4 the two gears: changes the specimen at `style-guide.html:2137`, and adds a one-path-per-meaning
     icon rule.
   - **Met.**
9. **`git diff --stat main -- design/` is empty.** It printed nothing (`| wc -l` → `0`), and the
   conformance check says all three design files "match canonical". **Met.**
10. **🙋 iPad after deploying.** Not checked: it needs a deploy and the iPad. The steps are in
    TESTING.md § WO-1.18.
11. **`node tools/test.mjs` passes, and conformance shows no new violation.**
    - The last run, read after it exited: every line `ok`, `tools/tests/css.test.mjs` among them,
      `all passed`, exit 0.
    - Conformance: `0 violations · 1 warning` (the existing `mockups/interface.html:96 [SHAPE-01]`) and
      `PASS`.
    - The callout's 3px `border-left` would be a new SHAPE-02 *warning*. It carries
      `/* conformance-ignore SHAPE-02 … */` on the line above, so the warning count is unchanged.
    - **Met.**

## 2. Files changed

- `app/shell/shell.css`:
  - The `/*` is restored.
  - `.hdr-year-btn` text is `#fff`.
  - The `.screen-nav-btn.active` shadow is removed.
  - `.modal-close` is 14px, normal weight.
  - The new `.pf-callout` section, and `.backup-notice`, `.import-refusals`, `.import-notes` and
    `.id-warning` are deleted.
  - Touch block: `.pf-callout` at 13px, `.row`, and `.panel-title p`. The 640 block gets `.row`.
  - The comments about the old boxes, the 📋 notes and the CHIP comment are updated.
- `app/index.html`:
  - The 8-spoke gear.
  - The Settings callout markup.
  - `#rosterRefusals` and `#rosterPbRefusals` are danger callouts; `#rosterFolderNotes` and
    `#rosterIdWarning` are caution callouts (the latter a `div` now, not a `p`).
  - New `#rosterPbYearWarning` under `#rosterPbLead`.
  - "It takes 1 click".
- `app/shell/roster.js`:
  - New helpers `glyph()`, `badge()` and `startCallout()`.
  - `lines()` takes the signpost.
  - Refusals and folder notes no longer start with "✕ "/"⚠ " in their text.
  - `rowChange()` and `entryChange()` return `{ words, symbol, tone, title }`.
  - The class-row badges are built with `badge()`.
  - The reconcile idEdits and removed callouts.
  - The ＋/✎ prefixes are dropped from the reconcile card headings.
  - The Planbook year warning moved to its own callout.
  - The Edit-id hint loses 📋, and the warning is built as a callout.
  - The header comments now say "callout".
- `app/shell/class-fill.js`: the printed-for note loses 📋.
- `app/shell/install-banner.js`: the announcement says "3 days".
- `app/sw.js`: `CACHE` goes from `portfolios-shell-v14` to `portfolios-shell-v15`, with a note.
- `tools/tests/css.test.mjs`: new.
- `docs/style-book-proposals.md`: new.
- `TESTING.md`: the `### WO-1.18` section at the end of Phase 1.
- `app/shell/README.md` named none of the four boxes, so it is unchanged.

**The `.pf-callout` CSS, and the token behind each value:**
- `background`:
  - caution `#fff8e6` (`accent.caution.wash`)
  - danger `#fdeaea` (`accent.danger.wash`)
- `color`:
  - caution `#8a6d1a` (`caution.deep`)
  - danger `#c0392b` (`danger.deep`)
- `border-left: 3px solid`:
  - caution `#c9a83f` (`caution.strong`)
  - danger `#e74c3c` (`danger.strong`)
  - The width matches `shadow.selectedRowInset`'s 3px.
- `padding: 12px 14px`: the subdued card's, in SHAPE-05's 12–16 step.
- `border-radius: 0 10px 10px 0`: the card step on SHAPE-01's ladder, kept off the barred side.
- `margin-top: 14px`, `column-gap: 8px`, and `12px`/`1.5` text, 13px on touch.
- `.modal-body .pf-callout p { color: inherit }` (0,2,1) beats `.modal-body p` (0,1,1).

**Title text and announcements.** None needed changing. The badge `title`s are names and "Already in …".
No `announce()` call ever carried a badge glyph, and the locked-id announcement already used
`about.lockedWhy` without 📋. `srLive` after a re-import read "4 rows read from roster-reimport-after.csv.
Check how each column was read. Nothing has been imported yet."

## 3. Decisions the work order did not settle

- **Callout structure.** A grid: the glyph span in column 1, every other child in column 2. Wrapped text
  hangs clear of the signpost, and there is no wrapper element, so the existing `roster-import-read` test's
  `/⚠ 1 id typed by hand…/` still matches the fake DOM's text.
- **Padding and radius.** The card's: 12px 14px and 10. The old boxes' 10px 12px was off SHAPE-05's
  steps.
- **Settings callout signpost.** ⚠, because it is a caution and the work order allows only ⚠ or ✕.
- **The 3px bar against SHAPE-02.** I wrote it as a 3px `border-left`, as the deliverable says, with one
  `conformance-ignore SHAPE-02` on the base rule (`border-left: 3px solid transparent`). Each tone sets
  only `border-left-color`. Proposals § 1 asks the book to rule on it.
- **The ＋/✎ in the reconcile card headings** ("＋ New to the year (1)" and the like). These aren't
  badges, but they are the same glyphs decorating body text (VOICE-02), so I dropped them too. The
  verifier may count that as beyond item 6's list.
- **Badge glyph spacing.** The glyph and the words are two spans inside the badge. `.badge`'s existing
  `inline-flex` `gap: 3px` gives the space, so no text space is needed.
- **Planbook year callout wording.** Unchanged from the old inline text: "The backup is of 2026-2027,
  and the year open here is 2025-2026." Rewording was not asked for.

## 4. Out-of-scope temptations declined, and conventions set

- **Other glyphs left as they are.** The work order names only badges, banners and callouts:
  - the save chip (`✓ Saved`, `✕ Save failed`)
  - the `.field-error` ✕ lines
  - the `backup-status` ✓/✕ lines
  - the toggle's "✓ Import"

  Those glyphs are still plain text. Making them `aria-hidden` would be a follow-up.
- **Spike pages:** their ⚠ log lines, as above.
- **The renames and the switcher.** No `pf-` rename of existing classes, and `.screen-nav` and
  `aria-current` are unchanged, as the Out of scope list says.
- **Conventions set:**
  - The `glyph()`/`badge()`/`startCallout()` helpers in `roster.js`: glyphs are always their own
    `aria-hidden` span, never `textContent = '⚠ ' + words`.
  - In-dialog warnings are `.pf-callout .pf-callout-{caution|danger}`, the signpost first as
    `.pf-callout-glyph`.
  - `css.test.mjs` takes file paths on the command line, like `html-ids.test.mjs`.

## 5. Draft CHANGELOG entry

```
### Fixed
- The install banner has its gold wash, bottom rule and padding again: a comment opener lost in WO-1.16
  had made the browser drop its whole rule (WO-1.18).
- The settings button draws the style book's 8-spoke gear (WO-1.18).
- The Edit-id Planbook warning is deep gold, no longer grey (ACCENT-06; WO-1.18).
- Style-book deviations: no fifth shadow on the active screen tab (SHAPE-03), the year button's text
  white (COLOR-05), the touch and phone row sizes, "3 days" and "1 click" (VOICE-06), the dialog close
  button at 14px normal weight (WO-1.18).

### Changed
- Every warning and refusal inside a dialog is one component, `.pf-callout`, in a caution or danger
  tone with a left bar, replacing four improvised boxes; a Planbook backup of another year gets its own
  callout (WO-1.18).
- Badges carry a glyph from CHIP-02's set, hidden from screen readers, or a word alone; no emoji in body
  text (VOICE-02, CHIP-02, ICON-03; WO-1.18).

### Added
- `tools/tests/css.test.mjs`: every stylesheet in `app/` is parsed as a browser reads it (WO-1.18).
- `docs/style-book-proposals.md`: four proposals for the style book (WO-1.18).
```
