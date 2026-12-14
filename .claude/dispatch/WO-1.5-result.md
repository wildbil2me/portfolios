# Result — WO-1.5 — Security headers, and no student data in addresses

Implementer, 2026-12-13. Nothing committed or pushed. Nothing was run on the live site, which changes only on a push.

## 1. Acceptance

**Line 1: On the wire. NOT MET, not ticked.** This can only be checked after a deploy. The `curl -sI` steps
(`/`, `/sw.js`, `/spike/csp/`), the header values to expect and what to check in the Cloudflare zone if they
are missing are in TESTING.md § WO-1.5, 👤 sitting step 1. Local evidence only:
`curl -sI http://localhost:5178/` and `/sw.js` (with `tools/serve.mjs` now applying `app/_headers`) printed
`content-security-policy: default-src 'self'; script-src 'self' https://accounts.google.com https://apis.google.com; style-src 'self' 'unsafe-inline'; connect-src …; frame-ancestors 'none'`,
`referrer-policy: no-referrer` and `x-content-type-options: nosniff`. That proves the file and the local
server, not the wire.

**Line 2 (👤): NOT ticked.** It needs a person, a Google account and the live site. The steps are in TESTING.md
(steps 2 to 7). Desk evidence, from headless Chrome 158 over CDP at localhost:5178 with the policy in force:
- **Stamp and decode, on `/spike/csp/`:** *Stamp: ✓ pdf-lib + fontkit + Noto Sans made a 3808-byte PDF…*;
  *Decode: ✓ pdf.js (worker) rendered page 1 at 300 dpi and jsQR read "PF1|CSPPROBE|a_csp_probe" at 7.29 in,
  0.29 in*; *Policy refusals during the run: none.* No console line during the run. I wrapped `window.Worker`
  and confirmed pdf.js started a real worker from `http://localhost:5178/vendor/pdfjs-6.5.438/pdf.worker.min.mjs`,
  with no fake-worker warning.
- **Google's scripts:** both spike pages reached *Google libraries loaded* with no refusal (after the
  `style-src` change below).
- **The Picker:** opened with a dummy key on `/spike/`. Under `style-src 'self'` alone, the console showed
  *"Applying inline style violates … 'style-src 'self''"* from `apis.google.com/_/scs/…m=picker…` and from
  `accounts.google.com/gsi/client:440`. The dialog came up `position: static` and its frame was 150 px tall,
  so it was visibly broken. With `'unsafe-inline'` added to `style-src`, it was `position: absolute`, the frame
  was 480 px and the console was clean. The dialog's `y` was negative, which I read as Google's own
  positioning for a Picker that never loads (it had an invalid key). I could not judge whether it centres.
- **Not run:** a real sign-in, Picker, upload or tab export. Each needs a Google account.
- **Also seen:** the SW-served `/` (second load, `controlled:true`, cache `portfolios-shell-v2`) refused a
  `fetch('https://example.com/')` with the connect-src console line. So an installed app's cached document
  carries the policy.

**Line 3: MET, verified locally. Ticked in TESTING.md.** The test page is `app/spike/csp/`. Under the policy
its badges read *✓ refused by script-src-elem* and *✓ refused by connect-src*. The console printed:
- `Executing inline script violates the following Content Security Policy directive 'script-src 'self' https://accounts.google.com https://apis.google.com'. … The action has been blocked.`
- `Connecting to 'https://example.com/' violates the following Content Security Policy directive: "connect-src 'self' https://www.googleapis.com https://docs.googleapis.com https://docs.google.com https://accounts.google.com". The action has been blocked.`

This was on localhost, with the same `_headers` applied by `serve.mjs`, not on the live site. The page shows
*✕ ran* or *✕ sent* if no policy reaches it, so a run on the live site will also show whether the header bound.
**The phase-file tick was refused**: my `sed` on `plans/work-orders/phase-1-shell-store-roster.md` was
denied by the permission classifier, so the phase file is untouched by me. It already showed `M` before I
started, from the orchestrator.

**Line 4: MET. Ticked in TESTING.md.** I read every sink in `app/` outside `vendor/`:
- `sw.js` `fetch(req)` forwards the browser's request.
- The folder spike's `api()` `fetch`: Drive ids in Google's path, the token in `Authorization`.
- The tab-export spike's `api()` and `fetchPdf()`: Drive or Docs ids in Google's path or query, the token in
  `Authorization`.
- `a.href = URL.createObjectURL(blob)`.
- Route E `window.open(exportUrl())`: a teacher's Doc on docs.google.com, no token.
- The test page's fetch of the constant `https://example.com/`.

There are no `location` or `history` writes. The shell builds no address (only `register('./sw.js')`).
**One violation was found and removed:** tab-export route A2 put the access token in a query string
(`&access_token=`). The spike's own decision already said "Never A2". Now
`tools/tests/addresses.test.mjs` lists each sink with its reason, and fails on:
- a new unlisted sink;
- a stale listing;
- `access_token=`, `token=` or `key=` in any query string;
- any write to the page's own address.

Mutation-checked: putting A2 back fails the token check, and appending `location.hash = '#' + studentId;` to
`shell/nav.js` fails two checks. Both were reverted. What it cannot catch: it is a grep, so it cannot follow
what data is in a variable. It makes every sink a reviewed one; it does not prove the data.

**Runs, read after exit:**
- `node tools/test.mjs`: all 10 lines `ok`, `all passed`, exit 0.
- `node c:/dev/edu-style-guide/tools/conformance.mjs c:/dev/portfolios --skip design/`: `0 violations · 1 warning`,
  `PASS`. The warning is `mockups/interface.html:96 [SHAPE-01]`, which was already there and is not my file.
  A TOUCH-04 warning in my moved `tab-export.css` was fixed.
- `tools/tests/headers.test.mjs` was mutation-checked; each change was reverted:

  | Change | Result |
  |---|---|
  | `'unsafe-eval'` in script-src | 2 FAIL |
  | A comment inside the `/*` rule | FAIL with the line number |
  | `/sw.js` set to `max-age=14400` | FAIL |
  | `https://example.com` added to connect-src | 2 FAIL |
  | An `onload=` put back on a spike page | FAIL |

## 2. Files changed

- `app/_headers`: a new `/*` rule with the CSP, `Referrer-Policy` and `X-Content-Type-Options`. Every directive is
  commented above the rule. The WO-1.4 rules and comment are kept, and its last line now points to the new rule.
- `app/spike/index.html`, `app/spike/tab-export/index.html`: inline `<style>`, inline `<script>` and the
  `onload=` attributes removed; each now links its moved files.
- New `app/spike/spike.css`: the folder page's styles, verbatim, plus a 44px `.header a` in the coarse block.
- New `app/spike/folder-access.js`: verbatim, except that it waits on `google.accounts.oauth2` and `gapi.load`
  instead of the onload flags, and its load-failure text mentions the console.
- New `app/spike/tab-export/tab-export.css`: verbatim, except `button, input` became `button`, because the page
  has no input.
- New `app/spike/tab-export/tab-export.js`: verbatim, with the same two changes as `folder-access.js`, and
  route A2 removed.
- New `app/spike/csp/index.html`, `csp-watch.js`, `csp.js`: the policy test page, with its stamp and decode
  probe.
- `app/sw.js`: `CACHE` bumped from `v1` to `v2`, with a comment on why (see § 3).
- `tools/serve.mjs`: applies `app/_headers`, re-read on every request. `Cache-Control` stays `no-store`
  locally. An unparseable `_headers` returns a 500 naming the line. Port 5178 is unchanged.
- New `tools/pages-headers.mjs`: a strict `_headers` parser, a pattern matcher, `headersFor` and `parseCsp`.
- New `tools/tests/headers.test.mjs` and `tools/tests/addresses.test.mjs`.
- `CLAUDE.md`: the address rule and a short CSP paragraph, under § Student data stays out of the repo.
- `TESTING.md`: § WO-1.5.

## 3. Decisions the work order did not settle

- **`style-src 'self' 'unsafe-inline'`. This is a deliberate departure, and needs the owner's eye.** The work
  order lists no style-src, so styles fall back to `default-src 'self'`. Google's Picker loader and the sign-in
  script inject inline `<style>`, and refusing them broke the Picker (evidence above). The console offered two
  fixes: `'unsafe-inline'` or a hash.
  - **I chose `'unsafe-inline'`.** Google changes that CSS without notice. A stale hash would break the Picker
    silently, and with no report endpoint we would not find out.
  - **The cost is small.** An injected style can only leak data by loading something, and img-src, font-src
    and connect-src still confine every load. Script-src stays strict.
  - **Our own pages still carry no inline style.** The test enforces this, so it can be tightened later.

  The other way is two hashes (`sha256-O5RJqRuy+/mksltO9mWs9LuNKQs/41ZS8QoMC9SP/Fg=` for the Picker,
  `sha256-88QphsXJQwxKP9xXR175ZSMzpaq6Swzj9u3QQ+G2Wig=` for GIS on 2026-12-13), if the owner prefers strictness
  over robustness.
- **Where the address rule stops.** Read literally, "no id in a path" rules out the Drive API, which takes a file
  or folder id in its path. The rule as written in CLAUDE.md carves out Google's resource ids in calls to
  Google's own API. Those go only to Google, never to our host. Student names, our student ids and tokens are
  never allowed. The owner should confirm this reading.
- **Bumped `CACHE` to v2 although no SHELL file changed.** The cache stores each response with its headers, and
  an installed app's document is the cached `./`. Without the bump, installed apps would keep running without
  the policy. `sw.test.mjs` cannot see this; the reason is in the comment in `sw.js`.
- **Comments sit above the rule, not between header lines.** Pages' docs show comments only outside a rule. My
  parser refuses a comment inside one, so the CSP is one line (484 characters; the limit is 2,000).
- **The policy test holds the policy as an exact list (`POLICY`)**, so widening it per the Trap means editing
  the test in the same change.
- **serve.mjs applies `_headers`**, so local and live are told alike.
- **The test page's stamp and decode** use a QR matrix I generated once with rubricPrint's `app/qr.js`, for the
  fictional `PF1|CSPPROBE|a_csp_probe`. It came out as version 2, not the spec's version 3, because rubricPrint
  picks the smallest version. The page only needs a readable code; the real writer arrives with Phase 3. The
  stamped name is "Joy Adeyemi", the fictional name already used in docs/libraries.md.
- **Route A2 removed** from the tab-export spike, as Acceptance line 4 requires. Its result stays recorded in
  docs/spike-tab-export.md, and I did not edit that doc.
- **Lifted:** Planbook's `_headers` has **no CSP**, and neither has rubricPrint's. I lifted:
  - the on-the-wire framing and the "Respect Existing Headers" check from Planbook's `_headers` and WO-8.7/8.8;
  - the "what a green here does not mean" wording for `headers.test.mjs` from Planbook WO-8.9.

  Google's CSP guidance was not fetched. The console was used instead, per the Trap.

## 4. Out-of-scope temptations declined, and conventions set

- **Declined:**
  - a report endpoint or `report-to`, which the test refuses;
  - a deploy-verification script like Planbook's `verify-deploy.mjs`;
  - `*.gstatic.com` and `content.googleapis.com`, which nothing named;
  - editing docs/spike-tab-export.md or docs/libraries.md;
  - fixing the pre-existing SHAPE-01 warning in mockups.
- **Conventions set:**
  - Every page's script and style is a file, and an inline probe is allowed only on `spike/csp/`.
  - Each sink in `app/` is listed in `addresses.test.mjs` with its reason.
  - Widening the policy means changing `_headers` and `POLICY`, with the console line quoted.
  - A `_headers` change that alters what the shell is served with bumps `CACHE`.
- **Caveats for the live sitting:**
  - Route A1's export may redirect to a `*.googleusercontent.com` host that connect-src would refuse. That is
    the first thing to watch (TESTING step 6).
  - A `blob:` PDF opened in a new tab inherits the policy; watch it with `object-src 'none'`.

## 5. Draft CHANGELOG entry

```
### Added
- A Content Security Policy for every path (`app/_headers`): scripts only from this site and Google's
  sign-in and Picker origins, no inline script, no eval; connections only to this site and Google's APIs;
  inline styles allowed because Google's Picker and sign-in inject them. `Referrer-Policy: no-referrer` and
  `X-Content-Type-Options: nosniff`. (WO-1.5)
- `/spike/csp/`, a test page showing what the policy refuses and a stamp and decode working under it.
- `tools/tests/headers.test.mjs` (the policy, held as a list) and `tools/tests/addresses.test.mjs` (every
  address-building site in app/, reviewed). `tools/serve.mjs` applies `_headers` on localhost.

### Changed
- The spike pages' inline styles and scripts moved to files. The tab-export spike no longer runs route A2
  (the token in a URL).
- Service worker cache v2, so installed apps pick up the policy.
- CLAUDE.md: no student name, id or token in any web address.
```
