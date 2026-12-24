# WO-5.11 brief — Filing switched on for the live site

Written 2026-12-23 by the wo-orchestrator. You build this one work order and nothing else.

## 1. The work order, in full

Quoted from `plans/work-orders/phase-5-file-to-drive.md`:

> ## WO-5.11 — Filing switched on for the live site
>
> **Ship** 1 · **Status** ⬜ NOT STARTED · **Size** S · 🚩 · **Depends on** WO-5.6, WO-5.7 · *opened 2026-12-23 at the
> Dec 23 review, by the owner; runs right after WO-5.7, and before WO-5.10*
> **Closes roadmap** (no box — a prerequisite of "🚩 **Ship 1 run**", which is on the live site)
>
> **Why it exists.** Filing has been a test on localhost since WO-5.2, and no work order switched it on, while
> WO-5.10 files a real class on the live site. By this point every filing is tagged and recorded, a refusal names
> its student (WO-5.6), and a run cut short can be checked against Drive (WO-5.7), which is what the switch was
> waiting for.
>
> **Reference.** `app/shell/file-send.js` (`filingAllowed()`, the one place that decides, `TEST_WORDS`,
> `OFF_WORDS`, and the header's "A TEST, ON LOCALHOST ONLY"); `setFilingAllowedForTests()` in
> `app/shell/file.js`; WO-5.4's result, § 4 point 6 (what changes with the switch); ROADMAP § The risk.
>
> **Deliverables**
> - `filingAllowed()` answers yes for `portfolios.hwgteach.com` and `localhost`, by exact match, and no for every
>   other host (a Pages preview address, a LAN address).
> - **The words made true.** On the live site the test callout is gone. On localhost it stays, asking for test
>   folders, but no longer says a run cut short cannot be checked. `OFF_WORDS` stays for any other host and says
>   where filing works. Every other line in `app/` that calls filing a test or not switched on is corrected,
>   code comments included.
> - The "ON THE LIVE SITE" test in `file-send.test.mjs` becomes two: the live host files, any other host does not.
> - The service worker cache version goes up, and `CHANGELOG.md` says filing is live.
>
> **Out of scope**
> - Any change to how a section is filed, named, tagged or recorded.
> - Filing real students' work: that is WO-5.10.
>
> **Acceptance**
> - [ ] `filingAllowed()` is true for `portfolios.hwgteach.com` and `localhost` only: a preview host, a lookalike
>       (`portfolios.hwgteach.com.example.com`), an empty name and none at all are refused (a test).
> - [ ] Only confirmed sections can be sent, as before: the existing tests for it pass unchanged.
> - [ ] No text on the live site calls filing a test or not switched on (a search of `app/`), and localhost still
>       asks for test folders.
> - [ ] 🙋 On the live site after the push, with the test roster and test folders: a confirmed section files, opens
>       from its test folder, and shows as filed.
> - [ ] `node tools/test.mjs` passes.
>

## 2. Read first

- `CLAUDE.md`, `plans/ROADMAP.md` § The risk, and the head of `plans/work-orders/phase-5-file-to-drive.md`.
- `app/shell/file-send.js` whole (`filingAllowed()`, `hereAllowsFiling()`, `TEST_WORDS`, `OFF_WORDS`, `filingLineWords()`,
  `paintFiling()`), `app/shell/file.js` around `filingHere()` and `setFilingAllowedForTests()`, `app/shell/file-check.js`
  (`checkLineWords()`, WHERE IT WORKS), and the File screen in `app/index.html` (about lines 325–362).
- `app/shell/auth.js` about lines 140–156: sign-in's own host rule, for the exact-match shape. Leave it as it is.
- `tools/tests/file-send.test.mjs` (header, and "ON THE LIVE SITE"), and `.claude/dispatch/WO-5.4-result.md` § 4 point 6.
- `design/RULES.md` for anything visible you change. Nothing here is lifted from Planbook or rubricPrint.

## 3. The state it starts from

- Last commit `1369619` (Plan: WO-5.8 locks filed sections, and runs before WO-5.9), which is also `origin/main`. Tree clean. `node tools/test.mjs` passed on it, exit 0.
- `app/sw.js` holds `const CACHE = 'portfolios-shell-v57'`, and v57 is pushed: bump it once.
- WO-5.7 already took "a run cut short cannot be checked" out of `TEST_WORDS`. Confirm that part is met; do not
  rewrite words that are already true.

### What the orchestrator found by reading, not by running: check each, settle it, and report how

1. **One yes/no no longer decides everything.** `paintFiling(ids, n, state, allowed, editing)` draws the test callout
   whenever `allowed` is true, so changing `filingAllowed()` alone would show "Test only." on the live site. There are
   now three cases: the live site (files, no callout), localhost (files, callout), any other host (off, `OFF_WORDS`).
   `setFilingAllowedForTests(on)` knows only two of them. Keep `filingAllowed()` the one place that decides whether filing works.
2. **On the live site, the empty callout.** `fileSendTest` must leave no empty box, stray gap or empty text for a
   screen reader. Look at it in the browser, at desktop width and 390 px.
3. **Exact match, really exact.** The tests should also cover a preview host (`abc123.portfolios.pages.dev`), a
   subdomain, the lookalike, a LAN address, `127.0.0.1`, an empty name, `undefined` and `null`.
4. **Text found by search that is no longer true.** Do your own search too; this list may be short:
   - `index.html`: the `pf-note` ending "and filing for real: for now filing runs only as a test", and the WO-5.2
     comment. The rest of that note (moving pages, undo: not built yet) is still true.
   - `file-send.js`: the header's "A TEST, ON LOCALHOST ONLY", the comments over `filingAllowed()` and `TEST_WORDS`, `OFF_WORDS`.
   - `file-check.js`: "filing is not switched on here yet" in `checkLineWords()`. On a refused host, say where it works.
   - `file.js`: the header, the comment over `filingOverride`, `setFilingAllowedForTests()`'s, and `fileConfirmed()`'s.
   - `shell.js`: the `data-file-send` comment ("on localhost only"). `app/sw.js`: v52's line in the version history
     describes what v52 was; decide whether it can mislead, and add your own version's line.
   - Docs that describe the present state, if any. Dated history (`CHANGELOG.md`, older `TESTING.md` sections, dispatch files) stays.
5. **Everything else the switch turns on.** `filingHere()` also gates Check against Drive and the controls after a
   filing. Say what else becomes live, and that a read-only window still files nothing there.
6. **Does anything else stop filing on the live host?** Read the policy in `app/_headers` against the addresses
   uploading, checking and picking a folder use, and report what you find. Change it only if something is
   really missing, by one origin, recorded there.
7. **Seeing the live arm without the live site.** If you can, serve the tree under the live host name in a browser
   (for example Chromium with a host-resolver rule pointing the name at the local server), so the real
   `location.hostname` path runs, and a preview-like name the same way. Any browser or server you start is yours to
   stop, and nothing may be uploaded: stand Google in as earlier work orders did. If it cannot be done, say so and
   say exactly what was run in its place.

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

Locking filed sections, File again and resuming after a reload are WO-5.8's: leave those words and behaviors alone.
"The existing tests for it pass unchanged" (Acceptance line 2) is literal: do not edit those tests.

Conformance, as earlier work orders ran it:
`node c:/dev/edu-style-guide/tools/conformance.mjs c:/dev/portfolios --skip design/`.
`node tools/test.mjs` takes more than two minutes: give it a long timeout.

## 5. Where to report

- `.claude/dispatch/WO-5.11-result.md`: what you changed and why, each Acceptance line with its evidence (a command and
  its output, or a file and line), how you settled each point in § 3, what you could not check, and a draft
  `CHANGELOG.md` entry saying filing is live. Do not edit `CHANGELOG.md`: the entry goes in on the owner's say-so.
- `TESTING.md`: `### WO-5.11 — Filing switched on for the live site` under `## Phase 5 — File to Drive`, after WO-5.7's section.
- **The 🙋 line is the owner's**, on the live site after the push, with his real Google account. Write its steps under
  "At the desk (🙋)", numbered, to run in one sitting: a backup of the live site's record first; how to be sure the new
  version is the one running, not the old cached one; the fictional roster and test folders only, and how to get them
  onto the live site without disturbing any real year there (its storage is separate from localhost's); one confirmed
  section filed, opened from its test folder, and shown as filed; what to write down; putting things back.
- Tick only Acceptance lines you genuinely checked; never the 🙋 line. Leave `ROADMAP.md` and the work order's Status alone.
