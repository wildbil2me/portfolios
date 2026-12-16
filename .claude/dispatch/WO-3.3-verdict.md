**Verdict: PASS WITH MANUAL CHECKS**

All six Acceptance lines check out, and the mechanical pass is clean. There are no ❌ lines. One thing needs the owner before anything is ticked or committed: the implementer went against a written deliverable and the phase's "already decided" list. It embeds the fonts with `subset: false`, where both say `subset: true`. I reproduced the reason myself and it holds. Only the owner can change an "already decided" item, so this is the manual check below.

## Owner checklist (one sitting, at the desk, no device needed)

- [ ] **Decide on `subset: false`.**
  - **What I found.** With pdf-lib 1.17.1 and fontkit 1.1.1 handed in from `app/vendor/`, `embedFont(bold, { subset: true, customName: 'PFName' })` for "Joy Adeyemi Nguyễn Thị Hương" writes a 21-glyph subset. 13 of its 20 glyphs are unreadable or empty when read back through fontkit. With `subset: false`, 34 of 3883 are empty, which fits the font's blank glyphs. My scratch script is `C:\Users\wtoomey\AppData\Local\Temp\claude\s\686751320397\scratchpad\verify33.mjs`.
  - So `subset: true` would print names with letters missing, which is what this work order's "Why it exists" forbids. The implementer's call protects the Why. But three places still say `subset: true`:
    - `plans/work-orders/phase-3-print.md:34-35` (the "already decided" bullet)
    - `plans/work-orders/phase-3-print.md:175` (the WO-3.3 deliverable)
    - `docs/libraries.md:62` (now carries a dated italic correction under it)
  - Either correct the first two, or reverse the call.
  - **The cost if you keep it:** about 480 KB of embedded font per student copy. WO-3.5's class PDF will carry one font copy per student (around 15 MB for 30) unless it dedupes.

## Acceptance

1. **The byte-identical test passes for all three names: ✅.** I ran `node tools/tests/stamp.test.mjs`. It printed `ok byte-identical: two runs for "Joy Adeyemi"`, `…"Nguyễn Thị Hương"…` and `…"Łukasz Żółć"…`, then `all passed` (exit 0). The test (`tools/tests/stamp.test.mjs:188-213`) changes `Math.random` between runs, stamps another student's copy in between, and checks by name that there is no Producer or date, that the fonts are `/PFName` and `/PFLabel`, and that page 1 has no XObject. The code is drawn as vector `re` rectangles (`app/core/pdf/stamp.js:184-205`), not an image. `updateMetadata: false` is at `stamp.js:230`.

2. **A name Noto Sans lacks is refused by name, and nothing is drawn: ✅.** The `hasGlyphForCodePoint` check runs at `stamp.js:221-227`, before the PDF is even loaded (line 230). The test `"中"… refused as name_not_drawable` printed `ok`. It deep-equals the refusal, including `character: '中'` and `codePoint: 0x4e2d`, and checks there is no `bytes` key.

3. **A 40-character name stays inside the name block, by its drawn width: ✅.** The test reads `Tf`/`Tm` and the `/W` widths from the content stream. It printed:
   - `drawn "WWWWWWWWWWWWWWWWWWW MMMMMMMMMMMMMM…" at 11 pt, 0.500–5.494 in`
   - `drawn whole at 14 pt, 0.500–4.810 in`

   Both checks were `ok` against the 0.50–5.50 × 0.30–1.21 in block.

4. **Pages after page 1 are unchanged: ✅.** The test `pages 2 onwards are the prompt's, byte for byte` printed `ok`. It compares the decoded content streams, the MediaBox, and each page copied out alone into an empty file. The caveat that matters here is under "Fixture assumption" below.

5. **On `/spike/pdf-check/`, the name block and the code sit where qr-spec.md § 4 puts them: ✅, measured independently.**
   - The Playwright MCP browser was held by another session ("Browser is already in use"). I drove headless Chrome over CDP myself from my scratchpad, against `node tools/serve.mjs`.
   - The page's `#result` was `data-state="pass"`, and all 10 checks were `ok`, including `stamp-page-1`.
   - My own pixel pass over `canvas#stampRender` (2550 × 3300, 300 dpi) used a wider search window than the page's (x 5.6–8.5 and 0–5.6, y 0–1.6 in, ink meaning min channel < 200):
     - The code measured exactly x 7.300–8.100, y 0.300–1.100 in.
     - The name-block ink measured x 0.503–2.323, y 0.333–0.923 in, in three text bands (0.333–0.553, 0.623–0.733, 0.843–0.923).
     - There were 0 ink pixels in the quiet-zone ring.
   - I saved the top band as a PNG and looked at it (`C:\Users\wtoomey\AppData\Local\Temp\claude\s\686751320397\scratchpad\stamp-top.png`): "Nguyễn Thị Hương" is whole in bold, "Block B" is gray, `K7M3QX` is in Courier, and the QR is at the top right.
   - The only console message was Chrome's existing `apple-mobile-web-app-capable` deprecation warning.

6. **`node tools/test.mjs` passes, and the seam check passes: ✅.** The runner printed `ok check-core.mjs: 4 file(s) under app/core/`, `ok no dependency manifest outside .git/ (ARCH-10)`, every test file `ok` including `stamp.test.mjs`, then `all passed` (exit 0). `node tools/check-core.mjs` printed `check-core: ok, 4 file(s) under app/core/, nothing reaches outside the core`.

## Mechanical pass

- **`node tools/test.mjs`:** `all passed`, exit 0 (as quoted above).
- **Conformance** (`node c:/dev/edu-style-guide/tools/conformance.mjs c:/dev/portfolios --skip design/`): `0 violations · 1 warning` (the existing `mockups/interface.html:96 [SHAPE-01]`), then `PASS — 0 violations across 1 app.`
- **`git status --short`:** these are modified: `TESTING.md`, `app/spike/pdf-check/index.html`, `app/spike/pdf-check/pdf-check.js`, `app/spike/spike.css`, `app/sw.js`, `docs/libraries.md`, `plans/work-orders/phase-3-print.md` (only the Status line, now "🔍 AWAITING VERDICT", which is the orchestrator's edit). These are untracked: the brief, the result, `app/core/pdf/stamp.js`, `tools/tests/stamp.test.mjs`.
- **`git log -1`:** `60d49b6`, the brief's starting commit. Nothing was committed or pushed.
- **Standing sweep:**
  - No `package.json`, `deno.json` or `node_modules`.
  - No `prefers-color-scheme`, `data-theme`, CSS custom property or `localStorage` in the changed files.
  - `stamp.js` imports only `../logic/payload.js` and `../logic/qr-encode.js`.
  - No network or URL construction in the new code.
  - The only names are fictional (`K7M3QX`, the sample names).
  - No `.env` file was touched.
  - `.page-render` in `spike.css` uses px and a literal colour, which this project allows.
  - The service worker cache went from v18 to v19, with `./core/pdf/stamp.js` added to `SHELL`.
- **Acceptance boxes in the phase file are still unticked.** The implementer ticked only TESTING.md lines, which the brief allows, and none of them is a 👤 line.

## Fixture assumption

**What it assumes:** every page of the test prompt has its own `/Resources`. That is how pdf-lib-generated fixtures come out.

**What I found when I broke it:** I built a prompt whose two pages share one indirect `/Resources` dict and stamped it. Page 2's font dict went from `['/Helvetica-…']` to `['/Helvetica-…', '/NotoSans-Bold-…', '/NotoSans-Regular-…', '/Courier-…']`. That is because pdf-lib adds the fonts to the shared dict.

**How much it matters:**
- Page 2's content streams and how it renders are unchanged, and the fonts it gained are never used. So this is not a failure of "unchanged" as printed.
- But the test's "copied out alone gives the same bytes" claim would fail on such a prompt, and the fixture cannot show it.
- Whether a real Google Docs export shares `/Resources` is unknown. It is worth one look at a real export in WO-3.9 or the WO-4.1 field test.

**What the fixture does not hide:**
- The name fixtures include a wide 40-character name, which forces the shrink-and-cut path.
- They include a stacked-diacritic Vietnamese name.
- They include a MediaBox whose corner is not 0 0.

## Out of scope and extras

No reading back off a rendered page, no padding, no assembling a class. The implementer added some extra behaviour that no Acceptance line covers. All of it is tested, small, and in the spirit of the Why, but nobody approved it:
- refusing `/Rotate` ≠ 0 as `not_letter`
- refusing control characters as `name_not_drawable`
- NFC normalization
- checking and truncating the class label (`field: 'label'`)
- drawing the student id in pdf-lib's built-in Courier (qr-spec § 5 says monospace, and no monospace font is vendored)

The owner may want to note these. The Trap "Helvetica for a simple name" is respected: every name is drawn in Noto Sans Bold.

## Files inspected

- `c:\dev\portfolios\plans\work-orders\phase-3-print.md`
- `c:\dev\portfolios\.claude\dispatch\WO-3.3-brief.md`
- `c:\dev\portfolios\.claude\dispatch\WO-3.3-result.md`
- `c:\dev\portfolios\app\core\pdf\stamp.js`
- `c:\dev\portfolios\tools\tests\stamp.test.mjs`
- `c:\dev\portfolios\tools\tests\lib\vendored.mjs`
- `c:\dev\portfolios\app\spike\pdf-check\pdf-check.js`
- `c:\dev\portfolios\app\spike\pdf-check\index.html` (diff)
- `c:\dev\portfolios\app\spike\spike.css` (diff)
- `c:\dev\portfolios\app\sw.js` (diff)
- `c:\dev\portfolios\docs\libraries.md` (diff)
- `c:\dev\portfolios\docs\qr-spec.md` § 3–6
- `c:\dev\portfolios\TESTING.md` (diff)
- `c:\dev\portfolios\plans\work-orders\run-order.md`

I started a server for this check (PID 21508) and stopped it.

## What comes next

Row 4 of `plans/work-orders/run-order.md` is **WO-3.4, Read a code, and preflight** (M, 🚩), which depends on WO-3.3. Its dependency is met once the owner accepts this verdict and decides on `subset: false`. Until then WO-3.4 should wait, because the stamped bytes it reads depend on how the font is embedded. Two notes for WO-3.4's brief:
- The rendered check on `/spike/pdf-check/` measures position only. A broken font still passes it, so glyph integrity rests on the Node outline test.
- The shared-`/Resources` question above needs looking at against a real export.
