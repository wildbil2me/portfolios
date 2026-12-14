**PASS WITH MANUAL CHECKS**

**Verdict:** PASS WITH MANUAL CHECKS. Correction 2 made the `Referrer-Policy` change and nothing else. The tests and the conformance check pass, nothing was committed, and no Status field or checkbox was changed. Two lines can only be closed after the owner pushes: the `strict-origin` header on the live site, and the Picker sitting.

## Manual checklist (laptop, Chrome or Edge, DevTools open, after the owner approves and pushes)

- [ ] Run `curl -sI` on `https://portfolios.hwgteach.com/`, `/sw.js` and `/spike/csp/`. Each must show **exactly one** `referrer-policy: strict-origin`, not a value merged with Cloudflare's default `strict-origin-when-cross-origin`. Each must also show the unchanged CSP, one `nosniff`, and `cache-control: no-cache` on `/` and `/sw.js`.
- [ ] Open `/spike/` with your Google account. The Picker must open with no "The API Developer Key is invalid" message, and an upload must work. Then run `TESTING.md` § WO-1.5 steps 4 to 7: tab export route A1, and no line in the console naming a policy directive.
- [ ] In Google Cloud, check the API key's *Websites* restriction. It must match the bare origin (`https://portfolios.hwgteach.com/*`). If it names a path such as `/spike/*`, `strict-origin` will still fail, because the browser now sends only the origin. Change only this pattern, not the restriction type.

## Acceptance

1. **The live site carries the policy: ✅ for the CSP, but the new `strict-origin` header is not live yet.**
   - I ran `curl -sI` against the live site today on `/`, `/sw.js` and `/spike/csp/`. Each returned the full `content-security-policy`, the same text as `app/_headers:130`, with `x-content-type-options: nosniff` and `no-cache` on `/` and `/sw.js`.
   - The live site still sends `referrer-policy: no-referrer`, because the change has not been pushed. The first checklist item covers this.
   - It does show that a `Referrer-Policy` set in `_headers` replaces Cloudflare's default rather than merging with it.
   - Locally, `node tools/serve.mjs` returned `referrer-policy: strict-origin` once, with the same CSP and `nosniff`, on `/`, `/sw.js`, `/spike/csp/`, `/spike/` and a 404 path.
2. **👤 Sign-in, Picker, tab export, upload, stamp and decode on the live site: 🙋.**
   - What I established here:
     - The fix matches the error the owner saw.
     - Chrome applies the new header: I clicked from `/spike/csp/` to `/spike/`, and `document.referrer` was `"http://localhost:5178/"`, with the path removed.
     - `/spike/` and `/` loaded with no policy errors in the console.
   - What remains needs the owner's Google account on the live site after a push.
3. **The test page is refused, and the console names the directive: ✅.** On `http://localhost:5178/spike/csp/`:
   - The badges read "✓ refused by script-src-elem" and "✓ refused by connect-src".
   - The console printed "Executing inline script violates the following Content Security Policy directive 'script-src 'self' https://accounts.google.com https://apis.google.com'" at `/spike/csp/:62`.
   - It also printed "Connecting to 'https://example.com/' violates the following Content Security Policy directive: "connect-src …"" at `csp.js:56`.
4. **No student data in any address: ✅.** This correction changes nothing under `app/` except `_headers`.
   - I searched `app/` outside `vendor/` for `fetch(`, `.href =`, `location.`, `history.`, `window.open`, `new URL(`, `.src =`, `sendBeacon`, `XMLHttpRequest` and `importScripts`. I found only the places the first verdict already read: the spikes' `api()` calls, `exportUrl()` with its `window.open`, the `sw.js` forwards, the blob link, and `location.origin` in log lines.
   - `addresses.test.mjs` passes.

## Mechanical pass

- **`node tools/test.mjs`:** printed `ok` on 10 lines (check-core, no dependency manifest, then addresses, check-core.test, headers, install-banner, manifests, nav, prefs and sw), then "all passed". Exit 0.
- **`conformance.mjs c:/dev/portfolios --skip design/`:** "0 violations · 1 warning", "PASS", exit 0. The warning is the existing `mockups/interface.html:96 [SHAPE-01] border-radius: 9px`, not part of this work order.
- **`git status --short`:** shows `M` on `CLAUDE.md`, `TESTING.md`, `app/_headers`, `plans/work-orders/phase-1-shell-store-roster.md` and `tools/tests/headers.test.mjs`. The untracked files are `.claude/dispatch/WO-1.5-brief-2.md` and `WO-1.5-result-2.md`.
- **Nothing was committed or pushed:** `git log -1` is `1a08730`, the brief's starting commit, and the branch is level with `origin/main`.
- **The whole diff matches brief § 3:**
  - `_headers`: the comment block and the one header line.
  - `headers.test.mjs:110`: now asserts `strict-origin`, and the "each once" check is kept.
  - Phase file: only the deliverable bullet at lines 222–225. Status and checkboxes are untouched, and no box in the phase file is ticked.
  - `TESTING.md`: step 1 plus one dated note. No tick was changed.
  - `CLAUDE.md`: one sentence.
- **Standing sweep:** I found none of the following:
  - a dependency manifest
  - `prefers-color-scheme` or `data-theme`
  - a CSS custom property in `app/`
  - a new `localStorage` key (`prefs.js` and the existing `pfspike:` spike keys are unchanged)
  - a core import from outside `app/core/` (0 core files)
  - student data
  - an `.env` file touched
- **The test server is stopped.** I killed PID 24608, and a follow-up `curl` exited with code 7 (could not connect).

## Boundaries

- **Out of scope was honoured.** The implementer:
  - did not bump `CACHE`, and its reason holds: the spike pages, where the Picker runs, are not precached;
  - left `style-src 'unsafe-inline'`, the address rule's wording, the stale spike comments, `apple-mobile-web-app-capable` and the Cloudflare beacon alone, as the brief told it to.
- **Why it exists still holds.** The CSP is byte-identical. `strict-origin` sends other sites only our origin, never a path, query or fragment, and only because line 4 holds. The deliverable records the owner's amendment.
- **Minor, not on any acceptance line:** `tools/tests/addresses.test.mjs:62` still says "no-referrer keeps our address out of it". It is still true in substance but now out of date. The implementer flagged it and correctly did not change it. The orchestrator may want a one-word fix in a later run.
- **Still waiting on the owner (from the first verdict):**
  - `style-src 'self' 'unsafe-inline'`
  - whether a Google resource id may appear in Google's own API path

## Fixture assumptions

- **The test server stands in for Cloudflare.** `serve.mjs` applies `_headers` with the repo's own parser, so localhost cannot show Cloudflare merging or rewriting headers. Today's live `curl` shows one replaced value, which makes that risk small. The post-push `curl` breaks the assumption for good.
- **The Picker fix assumes the key allows the whole origin.** It works only if the API key's referrer pattern is origin-wide. A pattern that includes a path stays broken under `strict-origin`, and nothing in the repo can show which it is. That is the third checklist item.
- **The address test** passes partly because `app/` holds no student data yet. WO-1.9 is the first work order that can really exercise it.

## Files inspected

- c:\dev\portfolios\plans\work-orders\phase-1-shell-store-roster.md
- c:\dev\portfolios\.claude\dispatch\WO-1.5-brief-2.md
- c:\dev\portfolios\.claude\dispatch\WO-1.5-result-2.md
- c:\dev\portfolios\.claude\dispatch\WO-1.5-verdict.md (context)
- c:\dev\portfolios\app\_headers
- c:\dev\portfolios\tools\tests\headers.test.mjs
- c:\dev\portfolios\tools\tests\addresses.test.mjs (grep)
- c:\dev\portfolios\CLAUDE.md
- c:\dev\portfolios\TESTING.md (all five files above via `git diff`)
- c:\dev\portfolios\app\spike\csp\, c:\dev\portfolios\app\spike\ and c:\dev\portfolios\app\ (served pages and grep)

## What comes next

- **WO-1.5** closes only after the owner approves and pushes, then runs the checklist above (`TESTING.md` § WO-1.5 step 1, then steps 4–7). The draft CHANGELOG entry is in `WO-1.5-result-2.md` § 5.
- **Next in the running order is row 6, WO-1.6, the year document store.** It depends only on WO-1.4, which is ✅ DONE, so it is **not blocked**.
- **WO-1.9 stays blocked** until WO-1.5 is DONE (the phase's second ordering rule), and also until WO-1.7 and WO-1.8 are done.
