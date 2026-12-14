# Brief — WO-1.5

Dispatched 2026-12-13 by the wo-orchestrator. Build this one work order, write its `TESTING.md` section and
an honest report. Never commit.

## 1. The work order, quoted in full

From `plans/work-orders/phase-1-shell-store-roster.md`:

> ## WO-1.5 — Security headers, and no student data in addresses
>
> **Ship** 1 · **Status** ⬜ NOT STARTED · **Size** M · 🚩 · **Depends on** WO-1.4
> **Closes roadmap** Phase 1 → "**A Content Security Policy** in `app/_headers`…" and "**No student data in
> any web address**…"
>
> **Why it exists.** Pinning stops a bad library version arriving; a Content Security Policy stops any script
> on the page sending student data anywhere but our site and Google (the owner's call, 2026-12-13). The audit
> found no library needs `eval` and no copier format needs WebAssembly, so the policy can be strict
> ([`../../docs/libraries.md`](../../docs/libraries.md) § Audit). Separately, the host logs web addresses, and
> the site already sends Cloudflare its failed-request reports, which include them.
>
> **Deliverables**
> - A `Content-Security-Policy` header for every path in `app/_headers`, at minimum:
>   - `default-src 'self'`
>   - `script-src 'self' https://accounts.google.com https://apis.google.com`, with no `'unsafe-eval'` and
>     no `'unsafe-inline'`. The spike pages' inline scripts move to files.
>   - `connect-src 'self' https://www.googleapis.com https://docs.googleapis.com https://docs.google.com
>     https://accounts.google.com`
>   - `frame-src https://docs.google.com https://accounts.google.com`, for the Picker and sign-in.
>   - `worker-src 'self'`, `font-src 'self'`, `img-src 'self' data: blob:`, `object-src 'none'`,
>     `base-uri 'self'`, `form-action 'none'`, `frame-ancestors 'none'`.
>   - Each directive commented in `_headers` with why it holds what it holds.
> - `Referrer-Policy: no-referrer` and `X-Content-Type-Options: nosniff`.
> - The address rule written into `CLAUDE.md`: no name, id or token in a path, query string or fragment.
>
> **Out of scope** — a report endpoint for policy violations: that would be a server of ours, which the
> design rules out.
>
> **Acceptance**
> - [ ] **On the wire:** the live site's response headers carry the policy. Read them with `curl -I`; a green
>       `_headers` file proves nothing about what a browser was told (Planbook's lesson).
> - [ ] 👤 Under the policy, on the live site: sign-in, the Picker, a tab export (the tab-export spike), an
>       upload (the folder spike), a stamp and a decode (the vendored libraries) all work, with no violation
>       in the console.
> - [ ] A test page that tries `fetch('https://example.com')` and an inline script is refused by the browser,
>       and the console names the directive that refused it.
> - [ ] No page in `app/` puts a student name, id or token in an address. Checked by reading every `href`,
>       `location` write and `fetch` URL built from data.
>
> **Traps** — The Picker and sign-in use frames and pop-ups on Google's origins; a policy that is too tight
> breaks them in ways that look like Google being down. Test both before tightening further. Google's own
> scripts may need more origins than listed (`*.gstatic.com`, `content.googleapis.com`). Add exactly what the
> console names, one at a time, and note each in `_headers`.

Phase-file ordering rule that concerns this one: **"WO-1.5 (the security headers) lands before WO-1.9**,
the first work order that puts student names in a page. The policy is proven on pages that hold none."

The two roadmap boxes it closes (`plans/ROADMAP.md` Phase 1), quoted:

> - [ ] 🚩 **A Content Security Policy** in `app/_headers` *(added 2026-12-13, the owner's call)*: scripts,
>       workers and fonts from our own site and Google's sign-in and Picker origins only; connections only
>       to our site and Google's APIs (`www.googleapis.com`, `docs.googleapis.com`, `docs.google.com`,
>       `accounts.google.com`); no `unsafe-eval`. Pinning stops a bad library version arriving; this stops
>       any script on the page sending student data anywhere else. The audit found no library needs `eval`
>       ([`../docs/libraries.md`](../docs/libraries.md) § Audit). **Proven on the wire, not in the file**:
>       read the live response headers after deploy, and run sign-in, the Picker, a tab export, a stamp and
>       a decode under the policy (Planbook's `_headers` lesson: a zone setting can silently override the file).

> - [ ] **No student data in any web address** *(added 2026-12-13)*: no name, id or token in a path, query
>       string or fragment, because the host logs addresses and the site already sends Cloudflare its
>       failed-request reports, which include them. Ids travel in request bodies, headers or the store.

## 2. Read first

- `c:\dev\portfolios\CLAUDE.md` (§ Layout, § A served app: the ARCH-10 fence, § Student data stays out of
  the repo: the address rule belongs near it).
- `c:\dev\portfolios\docs\libraries.md`, especially § Audit (no `eval`, no WebAssembly) and § How the core
  gets them. pdf.js runs a worker from `app/vendor/pdfjs-6.5.438/pdf.worker.min.mjs`; check how it is
  started (a `blob:` worker would need `worker-src blob:`; a same-origin URL needs only `'self'`).
- `c:\dev\portfolios\docs\spike-folder-access.md` and the tab-export spike notes in `docs/`, for what the
  two spike pages do and which Google endpoints they call.
- `c:\dev\portfolios\plans\ROADMAP.md` Phase 1.
- Planbook, the source to lift from (no local checkout; read on GitHub):
  `https://github.com/wildbil2me/planbook` — its `_headers` (the CSP, if it has one, and its comments) and
  the Planbook work order(s) under `plans/work-orders/` that built its security headers, and WO-8.7 for the
  on-the-wire lesson. Apache 2.0, same owner: lifting is the default. Say in your report what you lifted
  from where; if Planbook has no CSP, say so.
- Google's own CSP guidance for Identity Services
  (`https://developers.google.com/identity/gsi/web/guides/get-google-api-clientid`, § Content Security
  Policy) and for the Picker / `apis.google.com` loader. Use it to anticipate origins, but add to the policy
  only what is needed and note each in `_headers`, per the Trap.

## 3. Starting state

- Last commit: `803bd50 WO-1.4: done after the owner's live-site sitting`. Tree clean.
- `app/_headers` exists from WO-1.4 with `Cache-Control: no-cache` on `/sw.js`, `/index.html` and `/`, and a
  long header comment ending "WO-1.5 adds the security headers to this file." Keep those rules and that
  comment's substance; add the security headers for every path (Cloudflare Pages: `/*`, and Pages merges
  headers from every matching rule). Pages' `_headers` format: a path line, then indented `Name: value`
  lines; `#` lines are comments. Check whether a comment may sit between header lines of one rule, or only
  above it, and lay the per-directive comments out so Pages still parses the rule (a malformed file is
  silently ignored, which would look like success on paper).
- `app/_redirects` sends the four folder READMEs to `/`. Keep it working.
- `app/index.html` loads `shell/shell.css` and `shell/shell.js` as a module; no inline `<script>`, no
  `<style>`, no `style=` attribute (checked by grep). The WO-1.4 install banner is `app/shell/install-banner.js`.
  Check the shell's JS for anything a strict policy refuses (inline event handlers, `setAttribute('style',…)`,
  `innerHTML` with handlers, `new Function`, `eval`).
- **The spike pages need work before the policy can hold:**
  - `app/spike/index.html` and `app/spike/tab-export/index.html` each have an inline `<script>` block
    (lines ~164 and ~134) — the deliverable says these move to files.
  - Each loads Google's scripts with an **inline `onload="window.__gisLoaded = true"` / `__gapiLoaded`
    attribute** (lines ~161/163 and ~131/133). Inline event-handler attributes are refused without
    `'unsafe-inline'` too; they must go (e.g. a `load` listener added from the script file).
  - Each has an inline **`<style>` block**. The work order lists no `style-src`, so it falls back to
    `default-src 'self'` and inline styles are refused. Move them to files (preferred, keeping the policy
    strict), or argue for a `style-src` in your report. Google Identity Services injects a stylesheet from
    `https://accounts.google.com/gsi/style`; if the console names it, add exactly that, with a comment.
  - Moved spike files stay under `app/spike/` and stay **out of the service-worker precache**.
    `tools/tests/sw.test.mjs` / `manifests.test.mjs` enforce the precache rules: run them, and if a new
    shipped file outside `spike/` appears (e.g. a CSP test page script), it must be precached or the test
    must have a reasoned exclusion.
  - Bump the `CACHE` version in `app/sw.js` if any precached shell file changes (WO-1.4's rule; check how
    its test enforces it).
- **No page currently exercises a stamp or a decode** with the vendored libraries (no spike references
  `app/vendor/`; verify this). The 👤 line asks for both under the policy. The required CSP test page
  (Acceptance line 3) could also carry a minimal stamp (pdf-lib + fontkit + a Noto font) and decode (pdf.js
  worker + jsQR) probe on a fictional value, so the owner can run both under the live policy. That page
  belongs in `app/spike/` (not precached, not linked from the app). Keep it minimal and say what you chose.
  No student data: any text it stamps is fictional.
- `tools/serve.mjs` does **not** apply `_headers`, so the policy is not in force on localhost. To prove the
  browser refuses things locally, you may either make `serve.mjs` read and apply `app/_headers` (a small,
  dependency-free parser; keeps local and live alike), or prove it some other honest way. If you change
  `serve.mjs`, say so in your report and keep port 5178. Consider a Node test under `tools/tests/` that
  parses `app/_headers` and asserts every required directive and value is present, that `'unsafe-eval'` and
  `'unsafe-inline'` are absent from `script-src`, and that the WO-1.4 `no-cache` rules survive — so the
  verifier can prove the file, while the live `curl -I` proves the wire.
- **The address rule** check (Acceptance line 4) is a read of every `href`, `location` write and `fetch` URL
  built from data in `app/` (outside `vendor/`). Today there is no student data in the app, so the honest
  result is likely "none built from data"; say what you read. If you can make it a grep-based test that
  future work orders will trip, say what it catches and what it cannot.
- The **on-the-wire** line and the 👤 line need the live site, which updates only on a push, and you may not
  push. Do everything you can locally, write the live steps into `TESTING.md` as 👤 hand-run steps (the
  `curl -sI https://portfolios.hwgteach.com/` and `/sw.js` reads, which headers to expect, the Cloudflare
  *Respect Existing Headers* setting if they are missing, then each of sign-in, Picker, tab export, upload,
  stamp, decode with the console open), and **do not tick** the on-the-wire line. Say plainly which lines you
  could not check and why.
- Conformance is run from the style-book repo:
  `node c:/dev/edu-style-guide/tools/conformance.mjs c:/dev/portfolios --skip design/`. 0 violations at
  WO-1.4. Do not leave new warnings in files you write. Module or vendored script tags carry
  `<!-- conformance-ignore ARCH-04 served app, ARCH-10 -->` (CLAUDE.md); the spike pages already carry their
  own ignore for Google's scripts. Any visible element on a new test page comes from the style book.
- `TESTING.md` has `## Phase 1 — Shell, store, roster import` with `### WO-1.1` to `### WO-1.4`; add yours
  after them. Do not add a `CHANGELOG.md` entry (the orchestrator drafts it on the owner's say-so).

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

## 5. Where to report

- Your report: `c:\dev\portfolios\.claude\dispatch\WO-1.5-result.md` — what you built, what you lifted from
  which Planbook file, every Acceptance line with the command you ran (or the browser steps) and its output
  as evidence, anything you could not do, and anything you changed outside the Deliverables (e.g.
  `serve.mjs`, `sw.js`'s cache version).
- `TESTING.md`: add `### WO-1.5 — Security headers, and no student data in addresses` under
  `## Phase 1 — Shell, store, roster import`, with every 👤 line as a hand-run step naming the device and
  browser, and the live `curl -sI` checks.
- You may tick an Acceptance line in the phase file only if you genuinely checked it. Never tick a 👤 line.
  Do not change the work order's Status field.
