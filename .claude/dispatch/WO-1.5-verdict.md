**FAIL**

The code is sound and every line that can be checked from the desk checks out. The verdict is FAIL because Acceptance line 1, "On the wire", is unmet. That is expected, since nothing has been pushed, so it is not an implementation defect. Line 1 is not 👤 and only a deploy can satisfy it. The work order cannot close until a push is followed by a live `curl -I` and the 👤 sitting. Nothing has to be fixed before that push.

## ❌ Failed

- **Line 1, on the wire: not met.** I ran `curl -sI https://portfolios.hwgteach.com/` today. It printed `HTTP/1.1 200 OK`, `Cache-Control: no-cache`, `x-content-type-options: nosniff` and `referrer-policy: strict-origin-when-cross-origin`, with **no `content-security-policy`**. The live site is still the WO-1.4 deploy. Nobody ticked this line anywhere (`TESTING.md` § WO-1.5 shows `[ ]`, and the phase file has no ticks). The fix is to push, then run `TESTING.md` § WO-1.5 step 1.
  - **Watch for this when you check it.** Cloudflare is currently adding its own `referrer-policy: strict-origin-when-cross-origin` and `nosniff`. After the deploy, confirm each header comes back with exactly **one** value: `referrer-policy: no-referrer`, not a combined value like `strict-origin-when-cross-origin, no-referrer`. The localhost server cannot show this difference (see the fixture assumption below).

## Acceptance

1. On the wire: **❌**, as above. Locally, `curl -sI http://localhost:5178/` printed the full policy for `/`, `/sw.js`, `/index.html`, `/spike/csp/` and a 404 path, along with `referrer-policy: no-referrer` and `x-content-type-options: nosniff`. That proves the file and `serve.mjs`, not what the live site sends.
2. 👤 Sign-in, Picker, tab export, upload, stamp and decode on the live site: **🙋**, correctly left unticked.
   - **What I confirmed locally with the policy on:**
     - On `/spike/csp/`, clicking "Stamp and decode" logged "Stamp: ✓ … 3808-byte PDF", then "Decode: ✓ pdf.js (worker) … jsQR read "PF1|CSPPROBE|a_csp_probe"" and "Policy refusals during the run: none". No new console lines appeared.
     - `/spike/` and `/spike/tab-export/` both reached "Google libraries loaded". `google.accounts.oauth2` and `gapi` were both present, and the console had no errors.
     - `/` loaded with no console errors.
   - **What still needs a person:** a real Google account on the live site, for sign-in, a real Picker opening centred, an upload, and tab export route A1. The redirect risk in step 6 (A1 being sent to `*.googleusercontent.com`) is real and can only be checked live.
3. Test page refused by the browser: **✅**. On `http://localhost:5178/spike/csp/` the badges read "✓ refused by script-src-elem" and "✓ refused by connect-src". The console printed "Executing inline script violates the following Content Security Policy directive 'script-src 'self' https://accounts.google.com https://apis.google.com'…" at `/spike/csp/:62`, and "Connecting to 'https://example.com/' violates … directive: "connect-src 'self' …"" at `csp.js:56`.
4. No student data in an address: **✅**. I searched `app/` outside `vendor/` for `fetch(`, `.href =`, `location`, `history.`, `window.open`, `new URL(`, `.src =`, `sendBeacon`, `XMLHttpRequest` and `importScripts`.
   - There are no `location` or `history` writes.
   - The spikes' `api()` calls send the token only in the `Authorization` header (`folder-access.js:131-133`, `tab-export.js:179-181`).
   - `exportUrl()` (`tab-export.js:245`) puts a Doc id and a tab id in Google's own path, and no token.
   - The old A2 `&access_token=` (at HEAD it was `tab-export/index.html:389`) is gone. `grep access_token\|token=\|key=` now finds only `resp.access_token` reads and the comment at `tab-export.js:257`.
   - The `sw.js` fetches forward the browser's own request.
   - The implementer read the rule as allowing Google resource ids in Google's API path (`CLAUDE.md`, the new paragraph). That reading is reasonable but needs the owner's confirmation.

## Mechanical pass

- `node tools/test.mjs` printed `ok` on all 10 lines, including `addresses.test.mjs` and `headers.test.mjs`, then "all passed", exit 0.
- `conformance.mjs … --skip design/` printed "0 violations · 1 warning" and "PASS", exit 0. The warning is the old one, `mockups/interface.html:96 [SHAPE-01]`, and is not in this work order's files.
- `git status --short` shows 8 modified files: `CLAUDE.md`, `TESTING.md`, `app/_headers`, the two spike `index.html` files, `app/sw.js`, the phase file, and `tools/serve.mjs`. It also shows these untracked:
  - the dispatch brief and result
  - `app/spike/csp/`
  - `app/spike/folder-access.js` and `app/spike/spike.css`
  - `app/spike/tab-export/tab-export.css` and `tab-export.js`
  - `tools/pages-headers.mjs`
  - `tools/tests/addresses.test.mjs` and `tools/tests/headers.test.mjs`
- The phase-file diff is only the orchestrator's change of Status to AWAITING VERDICT.
- `git log -1` is still `803bd50`, the brief's starting commit, so nothing was committed.
- Standing sweep:
  - No dependency manifest (the test runner checks this).
  - No `prefers-color-scheme` or `data-theme` in `app/`.
  - No CSS custom property.
  - No core file importing outside `app/core/` (`check-core` reports 0 files).
  - No student data; the only name, "Joy Adeyemi", is fictional and already used in `docs/libraries.md`.
  - No `.env` file touched.
  - The spikes' `localStorage` prefix `pfspike:` was moved over unchanged from Phase 0, so it is not new in this work order.
  - Browser checks ran against `node tools/serve.mjs`, which I then stopped (curl exit 7 confirms it is down).

## Boundaries and judgement calls

- **`style-src 'self' 'unsafe-inline'` is a departure the owner should rule on.** It is not in the work order's directive list.
  - The evidence is recorded in `app/_headers:62-78`: Google's Picker and GIS inject inline styles, and refusing them broke the Picker.
  - It does not undo the work order's purpose. `script-src` stays strict, and `img-src`, `font-src` and `connect-src` still limit where anything can be loaded from or sent.
  - It does leave stale comments: `app/spike/index.html:19` and `app/spike/tab-export/index.html:20` both say the policy "refuses … inline styles". It does not.
  - Alternative: the two hashes listed in the result file.
- **Out of scope was honoured.** There is no `report-uri` or `report-to`. The extra pieces were all allowed by the brief: `serve.mjs` applying `_headers`, `tools/pages-headers.mjs`, the two tests, the stamp-and-decode probe, the `CACHE` bump to v2, and removing route A2 (which line 4 requires).
- **Ticks:** `TESTING.md` ticks lines 3 and 4 only, and I confirmed both. No 👤 line is ticked, and nothing is ticked in the phase file.

## Fixture assumption

- **The headers.** `serve.mjs` applies `_headers` with the repo's own parser. So any difference in how Cloudflare Pages handles the file is invisible on localhost: how it merges rules, whether its own default `Referrer-Policy` and `nosniff` get combined with ours, or a zone rewrite. The live site already sends Cloudflare's own versions of those two headers, so this is not hypothetical. Only the live `curl` breaks the assumption.
- **The address test.** It is a grep over the places that build addresses. It is green partly because `app/` holds no student data yet. WO-1.9 is the first work order that can actually exercise it.

## Files inspected

- `c:\dev\portfolios\plans\work-orders\phase-1-shell-store-roster.md`
- `c:\dev\portfolios\.claude\dispatch\WO-1.5-brief.md`
- `c:\dev\portfolios\.claude\dispatch\WO-1.5-result.md`
- `c:\dev\portfolios\app\_headers`
- `c:\dev\portfolios\app\sw.js` (diff)
- `c:\dev\portfolios\tools\serve.mjs` (diff)
- `c:\dev\portfolios\CLAUDE.md` (diff)
- `c:\dev\portfolios\TESTING.md` (diff)
- `c:\dev\portfolios\app\spike\csp\index.html`, `csp-watch.js`, `csp.js`
- `c:\dev\portfolios\app\spike\index.html`, `folder-access.js`
- `c:\dev\portfolios\app\spike\tab-export\index.html`, `tab-export.js`
- `c:\dev\portfolios\tools\tests\headers.test.mjs`, `addresses.test.mjs`

## What comes next

- **WO-1.5 itself** closes only after the owner approves and pushes, then runs `TESTING.md` § WO-1.5 steps 1–7 on the laptop (Chrome or Edge, DevTools Console open). Step 1 is the live `curl -sI` of `/`, `/sw.js` and `/spike/csp/`, checking each header has a single value. Steps 2–7 are the test page, the app, sign-in, the Picker with an upload, and tab export A1.
- **Next by running order: row 6, WO-1.6, the year document store.** It depends only on WO-1.4, which is DONE, so it is **not blocked** by this FAIL.
- **WO-1.9 is blocked** until WO-1.5 is DONE, by the phase's second ordering rule.
