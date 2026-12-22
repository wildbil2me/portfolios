FAIL

The code is complete and works. One acceptance line can't be marked true as written. Line 3 ends "`tally()` still balances", and `tally()` doesn't exist: it is WO-4.6's deliverable (`plans/work-orders/phase-4-split-review.md:326`), and WO-4.6 hasn't started. A grep finds no `tally` anywhere under `app/`. The brief caused this. It told the implementer that WO-4.5 left `tally()` in `quarantine.js` (`.claude/dispatch/WO-4.12-brief.md:88`), which is wrong, and WO-4.12 depends only on WO-4.2. The implementer was right to leave the line unticked and not build `tally()`, which is out of scope. No code change is needed to clear this. Bill (the owner) decides how, because a verifier can't reword a checkbox:
- (a) Reword line 3 so the last clause names the check that does exist: `balances()` in `tools/tests/quarantine.test.mjs:270-279`. It checks that every page is in exactly one section and that ready + unresolved = scanned, the same sum WO-4.6:326 specifies. It passes on 8 pages (6 + 2) and on 90 (87 + 3).
- (b) Move that clause to WO-4.6's Acceptance ("tally() balances with a `cover_unread` section").
After either one, line 3 is ✅ on evidence already in the tree.

## Acceptance

1. **✅ verified.** A cover whose code is defaced but whose finder squares are intact comes back `seen` with `text` null. A page with no code comes back `none`, and a decoded cover keeps `crop` or `deep`.
   - `tools/tests/read-scan.test.mjs`, the WO-4.12 block: two defacings each give `crop none seen none crop none` and `r[2]` = `{page:3, text:null, path:'seen'}`.
   - The same file also covers a defaced cover upside down and one shrunk by Fit (`crop none seen none seen none none`), and "deep wins over seen" (`crop none deep none seen none`).
   - The code path: `app/core/pdf/read-scan.js:127` returns `{text:null, seen: seesCode(otsu…)}` only when all four decode attempts fail, and line 212 sets `path='seen'` only when `text` is null.
   - In the browser, I ran `read-scan-seen` myself on http://localhost:5178/spike/pdf-check/ and it passed: "3 expected: paths 1:crop(K7M3QX) 2:none 3:seen 4:none 5:crop(P2X9HD) 6:none". The page header read "✓ All 33 passed."
2. **✅ verified.** `seen` comes only from the deep pass.
   - `'seen'` is set only inside the deep loop (`read-scan.js:205-212`).
   - The Node check "seen is reported only by the deep pass" gets `crop none none none crop none` with no 200 dpi render, and `none` with expected 0.
   - In the browser, the second half of `read-scan-seen`: "2 expected (met by the crop): … 3:none … deep-read pages []".
3. **❌ failed (the work order's wording, not the code).** The first two sentences are verified:
   - `app/core/logic/split.js:130-131` opens `{code:null, issue:'cover_unread'}` at an exact `{seen:true}`.
   - `split.test.mjs:213` gives sections 1–2, 3–5 `cover_unread`, 6–7, plus the edge cases. Bad shapes throw (`split.test.mjs:239`).
   - `quarantine.js:136` adds `cover_unread` to `SPLIT_ISSUES`, so it is held. `quarantine.test.mjs` shows it `unresolved` whatever the roster and prints, and gives 29 ready + 1 held in a class of 30.
   - The last clause names `tally()`, which doesn't exist (see the top of this report).
4. **🙋 needs a human (the laptop, the real scan).** What I established here:
   - The panel counts `seen` in its second line, its status line and the JSON (`app/spike/pdf-check/pdf-check.js:292, 301, 321`), and gives a seen row a `badge-warn` badge.
   - The implementer reports 0 seen on both field-test scans. That is a claim. I didn't re-run it because these tools can't upload a local file to the page.
   - What remains: Bill runs TESTING.md § WO-4.12 "At the desk" steps 1–6 and reads off `seen, not read: 0`.
5. **✅ verified.** I ran `node tools/test.mjs`. It printed `ok    check-core.mjs: 15 file(s) under app/core/`, an `ok` for every test file (`finders`, `read-scan`, `split`, `quarantine` and `sw` among them), then `all passed`, and exited 0. `finders.js` has no imports, and `read-scan.js` imports only within `app/core/`.

## Mechanical pass

- `node tools/test.mjs`: `all passed`, exit 0, as above.
- `node c:/dev/edu-style-guide/tools/conformance.mjs c:/dev/portfolios --skip design/`: `0 violations · 1 warning` (`mockups/interface.html:96 [SHAPE-01] border-radius: 9px`, which predates this work order), then `PASS — 0 violations across 1 app`, exit 0.
- `git status --short`: 13 modified files plus untracked `app/core/pdf/finders.js`, `tools/tests/finders.test.mjs` and the two dispatch files. Nothing under `data/` is tracked (`data/*` is gitignored). The only change under `plans/` is the orchestrator's Status line.
- `git log -1`: `6324843 WO-4.2: done…`, the brief's starting commit, so nothing was committed or pushed.
- The standing sweep came back clean on every changed file:
  - no dependency manifest, `prefers-color-scheme`, `data-theme`, CSS custom property, new `localStorage` or new address;
  - no `.env` touched;
  - no real student data: the test ids are `ST00nn` and `K7M3QX`-style, and the names are the existing fictional samples.
- The browser: no console errors, and one warning that predates this work order (the deprecated `apple-mobile-web-app-capable` meta tag).
- **Note for the desk steps.** My first load of `/spike/pdf-check/` reported "✕ 1 of 33 failed", with `read-scan-seen` at `3:none`. The previous service worker was still serving the old `read-scan.js` while the new `pdf-check.js` loaded. After one reload it read "✓ All 33 passed". The cache bump to v43 is correct (`app/sw.js:350`, with `finders.js` added to SHELL), so this is normal update-on-reload behaviour. But TESTING.md's step 1 doesn't say "reload once if a check fails". Bill may hit the same thing.

## Fixture assumption

Every test page without a code is blank (`fakePage()`), or it is the synthetic handwriting in `finders.test.mjs:164`. A detector that takes real student marks for finder squares (grids, boxes, printed figures) would pass every automated check. Only the real scan breaks that assumption, so line 4 is the one that matters. The implementer's scratch probe (30/30 covers seen, 0/32 work pages) is a claim I couldn't reproduce.

Separately, the implementer's own mutation table shows that a quorum of 1 instead of 2 fails no test, so `finders.js:441` is untested. This isn't an acceptance line. The work order accepts false positives ("costs one click").

## Scope

- All within scope:
  - no confirm step or name crop on screen;
  - the deep pass's attempts and resolution unchanged: `seesCode` runs on the Otsu buffer it already has, and a Node check counts the jsQR calls, canvases and renders;
  - no library added.
- Minor extras, all within the deliverables:
  - a `taped` reshape and a `read-scan-seen` check on the spike page;
  - `.badge-warn` in `app/spike/spike.css:43`, with the same values as `shell.css`;
  - the data-model.md reasons list gains `cover_unread`, as the work order asks.
- **Why it exists survives.** `cover_unread` is its own reason, not folded into `unreadable_payload`, and the `may_hold_missing` fallback is kept. `quarantine.test.mjs` shows that with the cover `null` the length flag still fires.
- **Ticks.**
  - In TESTING.md the implementer ticked lines 1, 2 and 5, each with evidence that holds up.
  - Line 3 and the 🙋 line are unticked, as they should be.
  - The phase file has no ticks.

## Files inspected

- c:\dev\portfolios\plans\work-orders\phase-4-split-review.md
- c:\dev\portfolios\plans\work-orders\run-order.md
- c:\dev\portfolios\.claude\dispatch\WO-4.12-brief.md
- c:\dev\portfolios\.claude\dispatch\WO-4.12-result.md
- c:\dev\portfolios\app\core\pdf\finders.js
- c:\dev\portfolios\app\core\pdf\read-scan.js
- c:\dev\portfolios\app\core\logic\split.js
- c:\dev\portfolios\app\core\logic\quarantine.js
- c:\dev\portfolios\app\spike\pdf-check\pdf-check.js
- c:\dev\portfolios\app\spike\pdf-check\index.html
- c:\dev\portfolios\app\spike\spike.css
- c:\dev\portfolios\app\sw.js
- c:\dev\portfolios\docs\data-model.md
- c:\dev\portfolios\tools\tests\read-scan.test.mjs
- c:\dev\portfolios\tools\tests\quarantine.test.mjs
- c:\dev\portfolios\tools\tests\split.test.mjs
- c:\dev\portfolios\tools\tests\finders.test.mjs (its test names)
- c:\dev\portfolios\TESTING.md § WO-4.12

## What comes next

- The next row in `plans/work-orders/run-order.md` is **row 26, WO-4.4 Every page kept, blanks labelled**. It depends on WO-4.2 and WO-4.3, both done, and not on WO-4.12, so this verdict doesn't block it.
- **WO-4.8 (row 29) is blocked** until WO-4.12 closes: Bill amends or moves line 3's `tally()` clause and runs the desk check for the 🙋 line.

The server I started is stopped. Nothing dispatched.
