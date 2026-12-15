# Brief — WO-1.18: Corrections from the style-book review

Dispatched 2026-12-15 by the wo-orchestrator. Build exactly this work order, nothing else.

## 1. The work order, quoted in full from `plans/work-orders/phase-1-shell-store-roster.md`

## WO-1.18 — Corrections from the style-book review

**Ship** 1 · **Status** ⬜ NOT STARTED · **Size** M · **Depends on** WO-1.17
**Closes roadmap** (no box)
*(Added 2026-12-15, the owner's call, from a read of `app/` against `design/RULES.md` after Phase 1
closed. The conformance auditor passes, but it reads only `.html` and `.css` and only what a script can
check: nothing the shell's JavaScript builds, and no rule that needs judgement. The owner saw the first
two items on the live site.)*

**Why it exists.**

1. **The install banner has lost its styling on the live site.** `app/shell/shell.css:158` starts the
   install banner's comment with no `/*`. WO-1.16 (03afa48) put the read-only strip's CSS between the
   BANNERS heading's `/*` and that comment's body. The browser reads lines 158-166 as one invalid
   selector and drops the whole `.install-banner { … }` rule: no gold wash, no bottom rule, no padding,
   default text colour. Its nested rules (`-text`, `-btn`, `p + p`) still apply, so the button looks
   right and hides the fault. Neither the auditor nor `node tools/test.mjs` parses the CSS.
2. **The settings icon is not the style book's gear.** `app/index.html:61` draws 4 spokes
   (`M12 1v6m0 10v6M1 12h6m10 0h6`), copied from the book's on-dark specimen
   (`design/style-guide.html:2137`). The header specimen the app's `.hdr-icon-btn` belongs to
   (`style-guide.html:787-789`) draws 8.
3. **The warnings inside dialogs are four made-up boxes.** The style book has no in-dialog caution
   component, and the app has improvised one each time:
   - `.backup-notice` (Settings, "What is in the file"; `index.html:309`, `shell.css:374`);
   - `.import-notes` (folder notes, "taken off the roster", the hand-typed id; `roster.js:553, 697, 718`);
   - `.import-refusals` (`roster.js:548, 969`; red wash, no border);
   - `.id-warning` (`index.html:566`, `roster.js:1168`).
   They have a border all round, where the book's banners have a wash and a 1px bar. The Planbook-backup
   year warning (`roster.js:950`) is not boxed at all: an inline ⚠ in a grey paragraph.
4. **`.id-warning`'s text is grey on gold** (ACCENT-06). `shell.css:536-537` sets `#8a6d1a`, but the
   element is a `<p>` in `.modal-body`, and `.modal-body p` (`shell.css:352`) is more specific. On screen
   it is `#6b7a8d` at 13px.
5. **Smaller deviations, each against a MUST:**
   - SHAPE-03: `.screen-nav-btn.active` (`shell.css:247-250`) has `box-shadow: 0 1px 3px rgba(0,0,0,0.10)`,
     a fifth shadow.
   - COLOR-05: `.hdr-year-btn` (`shell.css:95`) uses `rgba(255,255,255,0.85)` for text; the rule allows
     `#fff` or 0.5-0.6.
   - The touch pass and the 640px block lack the specimen's `.row` and `.panel-title p` lines
     (`style-guide.html:707, 709`): `.row { padding: 12px 20px; min-height: 56px }` and
     `.panel-title p { font-size: 13px }` on touch, and `.row { padding: 9px 14px }` at 640px.
   - VOICE-06: "It comes back in three days" (`install-banner.js:77`) and "It takes one click"
     (`index.html:127`).
   - `.modal-close` (`shell.css:344-348`) is 13px and bold; the specimen (`style-guide.html:395`) is
     14px at normal weight.
6. **Emoji outside the rules.**
   - VOICE-02 (emoji are signposts in chrome and banners, never decorating body text): 📋 in the id
     hint (`roster.js:1165`) and the printed-for note (`class-fill.js:201`), and the inline ⚠ at
     `roster.js:950`.
   - CHIP-02 (a chip's glyph is one of ⏳ ✓ ✕ ↻ ⚠, or a word): `＋` and `✎` in the reconcile badges
     (`roster.js:624-634`) and the import list (`roster.js:881-914`), and 📋 in the "On paper" badge
     (`roster.js:242`).
   - ICON-03: none of these glyphs is `aria-hidden`, so a screen reader reads "clipboard" and "pencil".

**Deliverables**
- **The install banner is styled again.** Restore the `/*` at `shell.css:158`.
- **A test parses the CSS** (`tools/tests/css.test.mjs`, or a check inside an existing test) and fails on
  a comment left open or closed twice, and on a selector that is not a selector, such as prose left
  outside a comment. Run it over every `.css` file in `app/` (not `app/vendor/`, not `app/spike/`). It
  fails against `shell.css` as it is on `main`.
- **The 8-spoke gear** from `style-guide.html:787-789` in the settings button.
- **One in-dialog caution component**, `.pf-callout`, replacing `.backup-notice`, `.import-notes`,
  `.import-refusals` and `.id-warning`:
  - two tones built from `tokens.json` alone: caution (wash `#fff8e6`, deep text `#8a6d1a`, bar
    `#c9a83f`) and danger (wash `#fdeaea`, deep text `#c0392b`, bar `#e74c3c`);
  - the bar is a 3px `border-left` in the tone's strong colour, and nothing else has a border;
  - padding and radius from the book's ladders; the radius kept off the barred side;
  - text in the deep tone, at a selector that beats `.modal-body p`, so item 4 cannot recur;
  - one ⚠ or ✕ signpost at the start, in its own `aria-hidden` span.
  The Planbook-backup year warning (`roster.js:950`) becomes a caution callout under the lead, not an
  inline ⚠.
- **Each item in 5 fixed** as stated there: drop the fifth shadow (the active tab keeps its white
  background); `.hdr-year-btn` text `#fff`; the specimen's `.row` and `.panel-title p` lines in the touch
  and 640px blocks; "3 days" and "1 click"; `.modal-close` 14px, normal weight.
- **The emoji in 6 fixed:**
  - no emoji in body text: the id hint and printed-for note lose their 📋;
  - each badge uses a glyph from CHIP-02's set, or its word alone (`New`, `Joins`, `Name change`,
    `Folder`, `On paper`);
  - every glyph left in a badge, banner or callout is in its own `aria-hidden="true"` span.
- **Item 3's component, and two things the app keeps, are written up for the style book** in a new
  `docs/style-book-proposals.md`, one section each, with the rule it would add or change:
  - the in-dialog callout (`.pf-callout`), as built here;
  - `.screen-nav`, Planbook's screen switcher, which the book does not have (ARCH-06, BTN-01);
  - `aria-current` on navigation tabs where STATE-04 says `aria-pressed` (`shell.js:75-78` gives the
    reason);
  - the book's on-dark icon specimen (`style-guide.html:2137`) drawing a different gear from its header
    specimen.
  Nothing in `design/` is edited: it is vendored from edu-style-guide and must match it.
- **The service worker's `CACHE` is bumped** (`sw.test.mjs` requires it for any shell change).
- **The app's own notes follow:** the comments in `shell.css` that describe the four old boxes, and the
  `app/shell/README.md` lines if any name them.

**Out of scope**
- Changing `design/` or edu-style-guide; this work order only writes the proposals.
- Renaming app-only classes to a `pf-` prefix (CODE-02); most are shared with Planbook. New classes
  this work order adds take the prefix.
- Replacing `.screen-nav` or `aria-current`; both are kept and proposed to the book.
- Showing "Add a student…" disabled instead of hidden after a class's first print (BTN-03); the reason
  is written at `class-fill.js:34-36`.
- A press transform on `.toggle-btn` and the file picker (MOTION-02); the book's specimen has none.
- Rewording the year list's empty state and `roster-hand.js:209` (VOICE-03, borderline).

**Acceptance**
- [ ] On localhost, with the app not installed, the install banner shows the gold wash, the 1px tint
      bottom rule, its padding and deep-gold text, matching `.backup-nag` beside it.
- [ ] The CSS test fails with the `/*` at `shell.css:158` removed again, naming the file and line, and
      passes with it restored.
- [ ] The settings button draws the 8-spoke gear, the same path as `style-guide.html:788`.
- [ ] `.backup-notice`, `.import-notes`, `.import-refusals` and `.id-warning` appear nowhere in `app/`;
      every in-dialog warning and refusal is a `.pf-callout` with its tone's wash, 3px left bar and deep
      text. Checked in the browser for Settings, a CSV import with a folder note and a refusal, a
      re-import that takes a student off the roster, the Edit-id Planbook warning, and a Planbook backup
      of another year.
- [ ] The Edit-id Planbook warning's text computes to `#8a6d1a`, not `#6b7a8d`.
- [ ] Each item in 5 is fixed, and no `box-shadow` in `app/` is outside tokens.json's four (plus
      `selectedRowInset`).
- [ ] No body text in `app/` holds 📋 or an inline ⚠; no badge holds `＋`, `✎` or 📋; every remaining
      glyph in a badge, banner or callout is inside an `aria-hidden="true"` element.
- [ ] `docs/style-book-proposals.md` holds the four sections, each naming the rule it would add or change.
- [ ] `git diff --stat main -- design/` is empty.
- [ ] 🙋 On the iPad, after deploying: the install banner (in Safari, not installed) is gold and padded,
      and the Settings dialog's "What is in the file" callout shows its bar.
- [ ] `node tools/test.mjs` passes, and the conformance check shows no new violation.

**Traps**
- The bug in item 1 is invisible to a test that greps for class names: the selector text is there, inside
  the dropped rule. The test has to strip comments the way a browser does, then look at what is left.
- `.modal-body p` (`shell.css:352`) colours every paragraph in a dialog grey. A callout written as a
  `<p>` with one class loses to it; that is how item 4 happened.
- A glyph set with `textContent = '⚠ ' + words` cannot be hidden from a screen reader. Build the span.
- The badge glyphs feed `title` text and live-region announcements in places. Check that no announcement
  still says "plus New" or "clipboard".
- Don't edit `design/` to make a rule pass. If the book is wrong, that goes in the proposals.

## 2. Read first

- `CLAUDE.md` (the project root): the layout, the `ARCH-10` served-app fence, the CSP, and "no student data
  in any web address".
- `design/RULES.md`: every rule this work order cites (ACCENT-04, ACCENT-06, BANNER-*, CHIP-02, COLOR-05,
  ICON-03, SHAPE-03, STATE-04, VOICE-02, VOICE-06, ARCH-06, BTN-01, CODE-02), and the shadow, padding and
  radius ladders.
- `design/tokens.json`: every value. The four shadows plus `selectedRowInset`, the caution and danger
  tones, the padding and radius ladders. Never eyeball a hex.
- `design/style-guide.html`: the lines the work order names (395, 707, 709, 787-789, 2137) and the
  `.backup-nag` banner specimen. Read, never edit: `design/` is vendored from edu-style-guide.
- `docs/core-contract.md` § 5 (what belongs in each `app/` folder) and `app/shell/README.md`.
- `app/shell/shell.css`, `app/index.html`, `app/shell/roster.js`, `app/shell/class-fill.js`,
  `app/shell/install-banner.js`, `app/shell/shell.js` (lines 75-78, the `aria-current` reason), `app/sw.js`.
- The tests that will touch this: `tools/tests/sw.test.mjs` (the CACHE bump), `install-banner.test.mjs`,
  `roster-*.test.mjs`, `html-ids.test.mjs`, `nav.test.mjs`, and `tools/test.mjs` (how a test file is found
  and run).

No Planbook or rubricPrint lift is named by this work order.

## 3. The state it starts from

- Last commit: `cab2097 Plan WO-1.18: corrections from the style-book review` on `main`; the tree is clean.
- Phase 1's sixteen roadmap work orders and WO-1.14 to WO-1.17 are all `✅ DONE`. Phase 1 was closed at
  0a19388 and reopened for this work order; `plans/ROADMAP.md`'s dashboard already says so. Do not edit
  ROADMAP.md or the dashboard.
- `app/sw.js:51` is `const CACHE = 'portfolios-shell-v14';`. Bump it.
- The install-banner fault came from WO-1.16 (03afa48), which inserted the read-only strip's CSS between the
  BANNERS heading's `/*` and the install banner's comment body. On `main`, `shell.css` line 157 is the
  last presentation-strip rule and line 158 begins `   The install warning (WO-1.4; …` with no `/*`.
  Keep WO-1.16's read-only strip styling working as it is.
- WO-1.17 added the address and seam checks; if you add a new place that sets an address (you should not
  need to), `tools/tests/addresses.test.mjs` will fail until it is listed with its reason.
- `docs/style-book-proposals.md` does not exist yet.
- `TESTING.md` (1355 lines) has `## Phase 1 — Shell, store, roster import` with sections through
  `### WO-1.17 — Corrections from the Phase 1 review: the checks and tools` (from line 1293 to the end).
  Leave earlier sections' open steps alone. Add your section after WO-1.17's.

## 4. Standing constraints (verbatim)

- Buildless: no `package.json`, no dependency, no bundler, no framework. Libraries only as `ARCH-10`
  allows, recorded in `docs/libraries.md` in the same change.
- The core never imports a shell, a roster source, a store or a library path (`docs/core-contract.md`).
  `node tools/test.mjs` passes before you report.
- Every visible element from the style book in `design/`, and the conformance check passes with 0 violations.
- No student data in the repo, `localStorage` or any web address. Fictional fixtures in `data/samples/` only.
- Never read, create or check for a `.env` file.
- Honor **Out of scope** literally.
- No `git commit` or `git push`.

Conformance: `node c:/dev/edu-style-guide/tools/conformance.mjs c:/dev/portfolios --skip design/`. At recent
work orders it printed `PASS — 0 violations`, with one pre-existing warning
(`mockups/interface.html:96 [SHAPE-01]`).

## 5. Where to report

- Your report: `.claude/dispatch/WO-1.18-result.md`. Say what you changed, file by file: the restored `/*`;
  how the CSS test strips comments and what it counts as a selector, and that you saw it fail on
  `shell.css` as it was on `main` (the file and line it named) and pass once restored; the gear path; the
  `.pf-callout` CSS with each value's token, and every place that now uses it (with its tone); how each
  item in 5 and 6 was fixed; any `title` text or live-region announcement you changed so none says "plus"
  or "clipboard"; the four proposal sections; the CACHE bump; the notes you updated. Then each Acceptance
  line with the command you ran or the file or browser state you checked (the browser lines name the
  dialogs and the computed values you read); what you could not check and why (the 🙋 line needs a deploy
  and an iPad); anything you left or doubted. Tick a line in the phase file only if you genuinely checked
  it; never tick a 🙋/👤 line.
- `TESTING.md`: `### WO-1.18 — Corrections from the style-book review` under
  `## Phase 1 — Shell, store, roster import`, with the hand-run steps for the 🙋 line (after deploying, on
  the iPad in Safari with the app not installed: the install banner is gold and padded; the Settings
  dialog's "What is in the file" callout shows its bar), naming the device and browser.
