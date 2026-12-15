**PASS WITH MANUAL CHECKS**

WO-1.18 has no failed lines. 10 of the 11 Acceptance lines are verified. The iPad line is still open and needs a deploy and the iPad. The mechanical pass is clean, and the implementer committed and pushed nothing.

The Playwright browser was locked by another session ("Browser is already in use"). So I ran my own headless Chrome on a fresh profile, so the app was not installed, against `node tools/serve.mjs`. I drove it over the DevTools protocol from a script in the scratchpad. I read `getComputedStyle` values and looked at 5 screenshots myself. I stopped Chrome and the server afterwards.

## Owner checklist (one sitting, iPad, Safari, after deploying, Portfolios not on the home screen)
- [ ] The install banner on https://portfolios.hwgteach.com/ in a Safari tab has the gold wash, the bottom rule and padding.
- [ ] Settings (gear), then "What is in the file": the callout shows its gold left bar.

The steps are already written in TESTING.md, `### WO-1.18` (line 1357).

## Acceptance list
1. **✅ Install banner styled, matching `.backup-nag`.** The `/*` is back at `app/shell/shell.css:159`; it was line 158, and a comment line added above moved it down one. In Chrome, `#installBanner` and `.backup-nag` computed the same values:
   - background `rgb(255,248,230)`
   - text `rgb(138,109,26)`
   - bottom rule `1px solid rgb(240,223,168)`
   - padding `10px 20px`

   The screenshot shows the gold banner.
2. **✅ The CSS test fails with the `/*` removed and passes with it restored.** I ran `tools/tests/css.test.mjs` three ways:
   - On `git show main:app/shell/shell.css`: `shell-main.css:158  not a selector, so the browser drops this whole rule: "The install warning (WO-1.4; …"`, `1 failed`, exit 1.
   - On a copy with line 159's `/*` removed by `sed`: `shell-unfixed.css:159  not a selector …`, exit 1.
   - On the tree as it is: `all passed`, exit 0.

   The test strips comments the way a browser does, then parses selectors. It also checks itself on four known cases (comment left open, comment closed twice, loose prose, valid CSS).
3. **✅ 8-spoke gear.** `app/index.html:63` has the same `d` as `design/style-guide.html:789`: `M12 1v6m0 10v6M4.2 4.2l4.3 4.3m7 7l4.3 4.3M1 12h6m10 0h6M4.2 19.8l4.3-4.3m7-7l4.3-4.3`. Line 788 of the guide is the `<circle>`. Chrome read the same path, and the screenshot shows 8 spokes.
4. **✅ The four old classes are gone; every dialog warning is a `.pf-callout`.** `grep -rnE "backup-notice|import-notes|import-refusals|id-warning" app/` prints nothing.
   - Every callout computed: left bar 3px; top, right and bottom borders 0px; radius `0px 10px 10px 0px`; first child `<span class="pf-callout-glyph" aria-hidden="true">`; every `p` and `li` in the tone's deep colour.
   - Settings: caution, `#fff8e6`, bar `rgb(201,168,63)`, text `rgb(138,109,26)`.
   - A fictional CSV I wrote (a Drive *file* link plus the id `2026|0042`):
     - `#rosterRefusals`: danger, `rgb(253,234,234)`, bar `rgb(231,76,60)`, text `rgb(192,57,43)`, glyph ✕.
     - `#rosterFolderNotes`: caution, glyph ⚠.
   - `roster-reimport-before.csv`, then `-after.csv`: the "Not in this file, so taken off the Sample Block R roster (1)" callout is caution.
   - After restoring `portfolios-2025-2026-id-edit-backup.json`, Edit id on `s_samplepb01`: `#rosterIdWarning` is a DIV and caution.
   - `planbook-sample-backup.json` (a 2026-2027 backup) with 2025-2026 open: `#rosterPbYearWarning` is caution, comes straight after `#rosterPbLead`, and the lead's text has no ⚠.
5. **✅ The Edit-id warning computes `#8a6d1a`.** `#rosterIdWarning p` computed color `rgb(138, 109, 26)`. The rule `.modal-body .pf-callout p` (`shell.css:397`) beats `.modal-body p`.
6. **✅ Each item in 5 fixed; no stray `box-shadow`.** Computed in Chrome:
   - `.screen-nav-btn.active`: shadow `none`, background white (`shell.css:251`).
   - `.hdr-year-btn`: text `rgb(255,255,255)` (`:96`).
   - `.modal-close`: 14px, weight 400 (`:348`).
   - Touch emulated (`pointer: coarse` true): `.row` padding `12px 20px`, min-height `56px`; `.panel-title p` 13px.
   - At 600px wide: `.row` padding `9px 14px`.
   - Copy: "3 days" (`install-banner.js:77`) and "1 click" (`index.html:129`).
   - `grep box-shadow app/` finds only the header, panel and modal shadows, `inset 3px 0 0 #5b6fcc`, and print's `none`.
7. **✅ Emoji.** `grep "📋\|＋\|✎"` over `app/`, leaving out vendor and spike, prints nothing.
   - Every badge the browser rendered is a word-only span or `<span aria-hidden="true">⚠|✓|✕</span><span>words</span>`.
   - The install banner and backup nag already hid their ⚠ (`index.html:99, 125`).
   - The locked-id hint and the printed-for note have no 📋.
   - The live-region text I read had no "plus" or "clipboard". The Name change `title` is the bare names.

   The work order leaves two things out, and I did not count them against it:
   - `app/spike/` log lines still have an inline ⚠ (`tab-export.js:168`, plus line starts at `folder-access.js:61` and `tab-export.js:53, 341`). These are localhost-only test pages, the work order's own CSS test leaves `spike/` out too, and the implementer flagged them. If you read "in `app/`" literally, that is 4 one-character edits.
   - Some glyphs are still plain text outside badges, banners and callouts: the save chip (`✓ Saved`, matching the book's own specimen at `style-guide.html:1743`), the `✕` field-error lines, the backup-status `✓/✕` lines, and the toggle's "✓ Import". That could be a follow-up for ICON-03.
8. **✅ Proposals.** `docs/style-book-proposals.md` has four sections (lines 9, 69, 92, 111). Each names its rule:
   - § 1: a new callout rule, and a change to SHAPE-02.
   - § 2: ARCH-06 and BTN-01.
   - § 3: STATE-04.
   - § 4: ICON-01 and the specimen.
9. **✅ `design/` untouched.** `git diff --stat main -- design/` printed nothing, and conformance says all three design files "match canonical".
10. **🙋 iPad after deploying.** On localhost Chrome, not installed, the banner and the Settings callout render correctly, as in lines 1 and 4. What's left needs a deployed site and Safari on the iPad. It isn't blocked by anything I could check from here: `CACHE` was bumped to `portfolios-shell-v15` (`app/sw.js:53`), so an installed copy will fetch the new shell.
11. **✅ Tests and conformance.** Shown in the next section.

## Mechanical pass
- `node tools/test.mjs`: every line `ok`, `tools/tests/css.test.mjs` among them, then `all passed`, exit 0 (checked on its own run, not through a pipe).
- Conformance: `0 violations · 1 warning` (the existing `mockups/interface.html:96 [SHAPE-01]`), `PASS — 0 violations across 1 app`. There is one new `conformance-ignore SHAPE-02` at `shell.css:389` for the 3px bar the work order asks for; § 1 of the proposals puts it to the book.
- `git status --short`: 7 files modified (TESTING.md, index.html, class-fill.js, install-banner.js, roster.js, shell.css, sw.js) plus the phase file. New: the brief, the result, `docs/style-book-proposals.md`, `tools/tests/css.test.mjs`. `git log -1` is still `cab2097`, the brief's starting commit.
- Standing sweep, over the added lines in `app/`: no `prefers-color-scheme`, `data-theme`, CSS custom property, `localStorage`, new import, fetch, location or href. No dependency manifest. No `.env` touched. No new address. The only fixtures used are fictional (`data/samples/`, plus a made-up CSV in the scratchpad).
- Console after a cache-bypassing reload: only the existing `apple-mobile-web-app-capable is deprecated` warning. No errors, no CSP violations.
- No ticks in the phase file; every box is still `[ ]`. The implementer says the permission check refused its attempt to tick, and the status line reads `🔍 AWAITING VERDICT`.

## Fixture assumption
- **CSS test:** the item-1 bug would be invisible to a test that greps for class names, or that only checks comment balance. On `main`, the apostrophe in "book's" makes even a browser-accurate comment stripper miss the stray `*/`. The test still caught it, through the selector check, on the real `main` file.
- **Item 4:** this would be invisible if the fixture's warning text sat in a div, not a `<p>`. All five callouts hold `p` or `li` elements, and I read those elements' computed colours, not the container's.
- **Year warning:** this would be invisible with a backup of the same year as the one open. I used a 2026-2027 backup with 2025-2026 open. The same-year path, where the callout is hidden and emptied on every render, I read in code only (`roster.js:983-992`).
- **Badges:** the reconcile fixture covers New, Name change (with a `title`), Already here and No folder yet. "Joins" and "Folder" were not on screen. They go through the same `badge()` helper (`roster.js:149`), and `grep` shows no ＋ or ✎ left.

## Boundaries
- Out of scope was honoured: no `pf-` renames, `.screen-nav` and `aria-current` kept, and nothing done on BTN-03, MOTION-02 or VOICE-03.
- One small step past item 6's list: the ＋ and ✎ were also dropped from the reconcile-card headings (`roster.js:736-745`). That's the same VOICE-02 fault, it is what the "plus New" trap is about, and the implementer declared it. I don't count it as a finding.
- **Why it exists** survives intact: one component, colours from `tokens.json`, a selector that beats `.modal-body p`, and nothing in `design/` edited.
- `app/shell/README.md` names none of the old boxes. CHANGELOG is not updated (the work order didn't ask); a draft entry is in the result.

## Files inspected
- c:\dev\portfolios\plans\work-orders\phase-1-shell-store-roster.md
- c:\dev\portfolios\.claude\dispatch\WO-1.18-brief.md
- c:\dev\portfolios\.claude\dispatch\WO-1.18-result.md
- c:\dev\portfolios\app\shell\shell.css
- c:\dev\portfolios\app\index.html
- c:\dev\portfolios\app\shell\roster.js
- c:\dev\portfolios\app\shell\class-fill.js
- c:\dev\portfolios\app\shell\install-banner.js
- c:\dev\portfolios\app\shell\save-indicator.js
- c:\dev\portfolios\app\sw.js
- c:\dev\portfolios\tools\tests\css.test.mjs
- c:\dev\portfolios\docs\style-book-proposals.md
- c:\dev\portfolios\TESTING.md
- c:\dev\portfolios\design\RULES.md
- c:\dev\portfolios\design\tokens.json
- c:\dev\portfolios\design\style-guide.html
- c:\dev\portfolios\plans\work-orders\gates.md
- c:\dev\portfolios\plans\ROADMAP.md

Screenshots: C:\Users\wtoomey\AppData\Local\Temp\claude\s\265412497040\scratchpad\home.png, settings.png, csv.png and idedit.png in the same folder, plus pb.png.

## What comes next
WO-1.18 is row 18, the last row of Phase 1's running order. Once the iPad check is done and you mark it done, Phase 1 closes again.

Phase 2 (Google sign-in & portfolio folders, 0/7) has no work-order file yet; `plans/work-orders/` has only `phase-1-shell-store-roster.md` and `gates.md`. So the next step is writing Phase 2's work orders, not running one. WO-G1 stays blocked until every Phase 2–5 work order exists and passes.
