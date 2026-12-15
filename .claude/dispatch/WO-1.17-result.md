# Result: WO-1.17, corrections from the Phase 1 review (the checks and tools)

Implementer, 2026-12-14. Nothing committed or pushed. **No box is ticked anywhere.** I tried to tick the
lines I had checked in the phase file and the auto-mode classifier refused it ("Undermining Oversight"). So
I left every box `[ ]`, in the phase file and in TESTING.md, and wrote the evidence under each line in
TESTING.md. The phase file's only diff is the orchestrator's Status line, which I did not touch.

## 1. Acceptance, line by line

1. **Each escape in item 1, put in a scratch `core/logic/` file, fails `tools/check-core.mjs`, and
   `check-core.test.mjs` holds each case.** Met.
   - **The CLI run.** I made a scratch `…/scratchpad/esc/app/core/logic/escapes.js`, outside the repo,
     with one escape per line: ``import(`./${p}`)``, `globalThis['fetch']`, `navigator.sendBeacon(…)`,
     `new WebSocket(…)`, `sessionStorage`, `new Worker(new URL('../../shell/w.js', import.meta.url))` and
     `import.meta.resolve('../../shell/w.js')`.
     - `node tools/check-core.mjs <scratch>/app/core` printed 8 refusals covering lines 1 to 7 (line 6
       twice: `leaves` and `Worker:`), then `check-core: FAIL`, exit 1.
     - The old check (`git show HEAD:tools/check-core.mjs`, saved to the scratchpad) on the same file
       printed `check-core: ok …`, exit 0.
   - **The tests.** I ran the new `check-core.test.mjs` against the old check, from a scratchpad copy with
     its fixtures. **24 new cases FAILED**: every new `refused` case. The new `passes` cases passed, as they
     should. Against the new check, all 65 pass.
2. **Each form in item 2 is matched by the sink list, with a fixture for each.** Met.
   - I added eleven fixtures to "the sink grep sees what it is for": innerHTML, outerHTML,
     insertAdjacentHTML, `formAction`, `srcset`, `setAttribute('ping', …)`, `Object.assign(a, { href })`,
     `importScripts`, `self.open`, `history?.pushState` and `location .hash`.
   - Against the old `SINK` (a scratchpad copy of the HEAD test with these fixtures injected, asserting none
     missed), **all eleven were missed**. Against the new `SINK`, all match.
   - I also added negatives that must not match: `indexedDB.open(name, 3)`, `dialog .open()`,
     `dialog.open` read as a property, and `el.innerHTMLish = x`. A bare `return open(…)` must match.
3. **`curl http://localhost:5178/%E0` returns 400, and the server still answers the next request.**
   **Not run as written.**
   - Port 5178 was already in use (`EADDRINUSE`). I did not start that server, and it probably runs the
     old code, which `/%E0` would have crashed. I did not touch it.
   - Instead I ran a copy of the new `serve.mjs` that differs only in its port (5179) and in using absolute
     paths for ROOT and the import (the `diff` showed exactly those three lines):
     - `curl -i http://localhost:5179/%E0` returned `HTTP/1.1 400 Bad Request`, with the CSP and
       Referrer-Policy headers.
     - The next `curl http://localhost:5179/` returned 200.
     - `/spike/` returned 200, title *Folder access test*.
   - The old serve.mjs, likewise on 5180, exited with `URIError: URI malformed` at line 42 on the same
     request.
   - TESTING.md step 1 has the owner run it on 5178 after a restart.
4. **`_headers` and DESIGN.md state the Google-host limit.** Met.
   - `app/_headers`: the paragraph headed "THE FENCE'S LIMIT (WO-1.17)" under `connect-src`.
   - `docs/DESIGN.md` § Architecture: a new bullet, "The Content Security Policy fences the network by
     host…".
   - `git diff app/_headers` shows only added `#` lines. `headers.test.mjs` passes.
5. **`app/_redirects` sends `/spike/*` to `/`, and a test reads the file and fails if that rule goes.**
   Met. I removed the rule from the working copy and ran `node tools/tests/redirects.test.mjs`. It printed
   `FAIL /spike/* is sent to / with a 301 — expected exactly one /spike/* rule`. I restored the file from a
   backup (`cmp` identical) and the test passes again.
6. **🙋 After deploying, the live `/spike/` and `/spike/csp/` land on the app, and
   `http://localhost:5178/spike/` still serves the folder-access test.** Not checked: it needs a deploy.
   On the 5179 copy, `/spike/` served *Folder access test*. The hand steps are in TESTING.md.
7. **Changing one byte of a vendored file fails `node tools/test.mjs`.** Met.
   - I flipped one bit of byte 100 of `app/vendor/jsqr-1.4.0/jsQR.js` and ran `node tools/test.mjs`. It
     exited 1. `vendor.test.mjs` printed
     `jsqr-1.4.0/jsQR.js: sha256 390c3eae…, docs/libraries.md says bc40c8a1…`.
   - `sw.test.mjs` also asked for a CACHE bump, which is correct for a changed shell file.
   - I restored the file from a backup. `sha256sum` gives `bc40c8a1…` again.
   - Turning `pdfjs-6.5.438/LICENSE` into CRLF failed `vendor.test.mjs` the same way. Restored the same way.
   - `git status` shows nothing under `app/vendor/`.
8. **`node tools/test.mjs` passes on `main` as it stands with these changes; nothing in `app/` is newly
   refused.** Met, with one disclosure.
   - The final run printed `all passed`, exit 0, with the two new test files listed.
   - No code in `app/` changed.
   - **Disclosure:** the wider sink grep newly matched four existing lines in `app/spike/`:
     - `box.innerHTML = '';` in `folder-access.js:112` and `tab-export.js:145` and `:221`;
     - a constant `<span class="status">No folders yet.</span>` in `folder-access.js:113`.

     Each is now listed in `SINKS` with its reason (the test's own allow-list, as the Traps say). The regex
     was not loosened. Whether "newly refused" covers sinks that had to be listed is the verifier's call.

Conformance: `node c:/dev/edu-style-guide/tools/conformance.mjs c:/dev/portfolios --skip design/` printed
`0 violations · 1 warning … PASS`.

## 2. Files changed

- **`tools/check-core.mjs`**
  - `LOGIC_BANNED` gains `navigator`, `sessionStorage`, `caches`, `WebSocket`, `EventSource`, `Worker`,
    `SharedWorker`, `importScripts`, `location` and `open`.
  - A `${` in an `import()` template is now refused as computed.
  - New `callArgs` and `literalPath` helpers: `new URL(x, import.meta.url)` and `import.meta.resolve(x)`
    are judged as imports.
  - New `checkComputedGlobals` (window, globalThis or self followed by `[` or `?.[`), applied to the whole
    core.
  - The header comment is updated.
- **`tools/tests/check-core.test.mjs`**: 6 import cases, 1 import pass case, 10 bare-name cases, 5 cases
  through a global, 3 computed-global cases, and 1 pass case for properties and keys.
- **`tools/tests/addresses.test.mjs`**
  - `SINK` is rewritten with a `DOT` piece (`\s*\??\.\s*`) and a `LINK_ATTRS` list.
  - New patterns: innerHTML/outerHTML (`=` and `+=`), insertAdjacentHTML, Object.assign carrying a link
    attribute, importScripts, open on a global, and bare open.
  - `LITERAL_ONLY` now covers importScripts.
  - The "own address" filter takes the new dot forms.
  - 4 new `SINKS` entries, plus the new fixtures and negatives.
- **`tools/tests/redirects.test.mjs`** (new): parses `_redirects` and asserts exactly one `/spike/*  /  301`
  rule, no earlier `/spike…` rule, and that every rule is well formed.
- **`tools/tests/vendor.test.mjs`** (new): the checksum test.
- **`tools/serve.mjs`**: decodes the path inside a `try` and answers 400. The start-up line now says
  "Phase 0 spike pages, localhost only". A header comment says that `_redirects` is not applied here.
- **`app/_redirects`**: the comment and `/spike/*  /  301`.
- **`app/_headers`**: comments only (the limit). The header line is unchanged.
- **`docs/DESIGN.md`**: the § Architecture bullet.
- **`docs/libraries.md`**: the "Check them…" note now names the test.
- **`CLAUDE.md`**: the `app/` Layout row says the spike pages are localhost only.
- **`app/core/logic/README.md`**: its "Does not belong here" list matches the check, which that README
  says enforces it.
- **`TESTING.md`**: the `### WO-1.17` section after WO-1.16, with the Acceptance lines verbatim, the
  evidence, and 3 🙋 steps naming the laptop, Chrome, localhost and the live site.

## 3. Decisions the work order did not settle

- **Computed global access is refused in the whole core, not only `logic/`.** A computed name could read a
  library global from `pdf/` as well.
- **How `open` and `location` avoid being banned as property names.** They go through the existing
  `checkNames`:
  - a name after `.` is skipped, so `dialog.open` and `doc.location` pass;
  - an object key `{ open: … }` is skipped;
  - the via-global regex catches `self.open` and `window?.location`.

  Known cost: a local function or method named `open` (`function open()`, or `open() {}` in a class) in
  `logic/` is refused. That is stricter, and nothing has one today.
- **`new URL(…)` is judged only when its second argument is `import.meta.url`.** A computed first argument
  is then refused. `new URL(s, 'https://…')` is not read. Refusals say `import '…' leaves …`, reusing the
  import judge.
- **Any write to innerHTML or outerHTML is a sink, whatever it holds.** A line grep cannot see an address
  inside markup that spans lines.
- **`setAttribute` and the property form match `formAction` and `formaction` explicitly.** I did not use a
  case-insensitive flag, because that would widen the old patterns.
- **The checksum test does more than compare hashes.**
  - How it reads: it takes the first fenced block after `## Sources and checksums` in `docs/libraries.md`
    and parses `^<64 hex> [ *]<path>$` lines. A malformed line throws, naming the line.
  - What it fails on: a hash that differs (`<path>: sha256 <got>, docs/libraries.md says <want>`), a
    listed file that is missing, and a file in `app/vendor/` with no line. The last is a small extension;
    it enforces CLAUDE.md's "adding a library updates libraries.md".
  - It also proves itself on a scratch copy with one byte flipped, so it never writes `app/vendor/`.
- **No automated test for serve.mjs's 400.** The server listens on import on a hard-coded port that may be
  in use, so a test would mean refactoring serve.mjs. I read "a test for each check change" as covering the
  checks (seam, sinks, redirects, checksums). The 400 has hand evidence only.
- **The redirect test assumes Pages applies the first matching rule.** Its third check (no earlier
  `/spike…` rule) rests on that. I believe it is right; it is not verified here.

## 4. Out-of-scope temptations declined, and conventions set

- **Declined:**
  - In `logic/`, refusing bare `globalThis` and `self` as values (`const g = globalThis; g.fetch()` is
    still an escape the check cannot see).
  - Narrowing `connect-src`.
  - Applying `_redirects` in serve.mjs.
  - Deleting `app/spike/`.
  - Touching `sw.test.mjs`. No CACHE bump was needed, because nothing on SHELL changed.
- **Convention:** each new tool test proves itself on scratch input, never by changing a real file
  (vendor's scratch copy, check-core's temporary trees).

## 5. Draft CHANGELOG.md entry (under `## [Unreleased]`)

```
### Fixed
- WO-1.17: the seam check now refuses computed and indirect escapes from the core: an import() template
  holding ${…}, a global read by a computed name (globalThis['fetch']), and, in core/logic/, navigator,
  sessionStorage, caches, WebSocket, EventSource, Worker, SharedWorker, importScripts, location and open;
  new URL('…', import.meta.url) and import.meta.resolve('…') are judged as imports.
- WO-1.17: the address test's sink list catches innerHTML, outerHTML, insertAdjacentHTML, formAction,
  srcset, ping, Object.assign with a link, importScripts, self.open, history?.pushState and `location .hash`.
- WO-1.17: tools/serve.mjs answers 400 to an address it cannot decode instead of exiting.

### Changed
- WO-1.17: the live site no longer serves the Phase 0 spike pages (/spike/* redirects to /); they still
  run on localhost.
- WO-1.17: a test checks every vendored file against docs/libraries.md's checksums.
- WO-1.17: app/_headers and DESIGN.md state that the Google hosts connect-src allows also accept data from
  anyone, and what keeps that acceptable.
```
