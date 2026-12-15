# Result — WO-3.2 The libraries handed in, and a browser check page

Implementer, 2026-12-15. Node 24.18.0; headless Chrome driven over its DevTools protocol from a scratch
script outside the repo, against `node tools/serve.mjs`. No commit, no push. Status, roadmap, dashboard and
CHANGELOG not touched.

## 1. Acceptance, line by line

**[x] `loadPdfLibs()` returns all five, and a second call does not load anything again.**
- Built `app/shell/libs.js`: `loadPdfLibs()` is `createLoader(env)` over the real page, made on first call.
  One promise is kept; every later call returns it. Classic scripts go in as `<script>` elements (a script
  whose global is already set is skipped). pdf.js comes in through one literal `import('../vendor/pdfjs-6.5.438/pdf.min.mjs')`
  with `GlobalWorkerOptions.workerSrc` set to the worker beside it. The fonts are fetched as `Uint8Array`.
  `handOver()` checks each part's shape and throws `MissingLibraryError` (`e.name`, `e.library`) naming the
  library and its file. A failed load is forgotten so the next call retries.
- Node: `node tools/tests/libs.test.mjs` printed 14 `ok`, `all passed`. It counts loads on a fake page:
  first call 3 scripts / 2 fetches / 1 import, five parts handed over and frozen. The second call returns
  the same object with the counts unchanged, and concurrent calls share one load. It also covers a refused
  script, a script that sets no global, a pdf.js import failure, a font 404 and non-TrueType bytes, each a
  named error, plus retry-after-failure that inserts only the missing script. Mutation check: removing the
  `if (!pending)` memo made the two "once" checks FAIL (then restored).
- Browser: `/spike/pdf-check/` in headless Chrome showed `state: pass`. Check `load` reported "fetched 6:
  pdf-lib, jsQR, fontkit, pdf.min.mjs, Regular, Bold" and check `once` reported "same object: true; /vendor/
  files fetched: 6 then 6". After clicking "Run again" (a third call), the page made **0** new `/vendor/`
  requests in the CDP network log.

**[x] Opening Roster or Assignments loads no PDF library (the network panel).**
- Headless Chrome, fresh profile, http://localhost:5178/, with Network enabled. A fictional class was handed
  to `setClasses()` (from `import('/shell/shell.js')`, as TESTING.md § WO-1.3 does). I opened Roster and
  Assignments on it, then Assignments on All classes; each screen button was clicked and confirmed current.
  Results:
  - page-target `/vendor/` requests: `[]`
  - resource timing under `/vendor/`: `[]`
  - `PDFLib`, `fontkit`, `jsQR` and `pdfjsLib` were all `undefined`
  - the document's only script was `shell/shell.js`
  - the service worker was controlling the page
- Static guard: `libs.test.mjs` fails if any file other than those in `IMPORTERS` imports `shell/libs.js`.
  Today `IMPORTERS` is only `spike/pdf-check/pdf-check.js`, and the Print and File screens get added as they
  arrive. The test also fails if libs.js is imported with `import()`, or if anything in app/ other than
  `libs.js`, `sw.js` and `spike/` names `vendor/`.
- **How it can be checked today:** Print and File have no screen code yet. Load `/`, filter DevTools'
  network panel to `vendor`, open Roster and Assignments, and expect no request from the page.
- **Caveat for the verifier:** on the first visit and after each deploy, the service worker's precache
  fetches all seven vendored files. Those requests come from the worker (Chrome marks them with a gear).
  This is the existing WO-1.4 design (see the offline decision in § 3), not the screen loading them.

**[x] The Node loader hands a test pdf-lib, fontkit, jsQR and the fonts with no `package.json` or
`node_modules` anywhere, and `node tools/test.mjs` (which refuses both) passes.**
- `tools/tests/lib/vendored.mjs`: `loadVendored()` uses `createRequire` on the UMD files in `app/vendor/` and
  reads the fonts as bytes. It names the files through libs.js's `VENDORED` and passes the result through
  the same `handOver()`, with parts `PDFLib, fontkit, jsQR, fonts`. pdf.js is deliberately absent (rendering
  needs a canvas).
- New `tools/tests/vendored.test.mjs` printed 6 `ok`. It checks that `findManifests(REPO)` is empty and that
  there is no `node_modules`. It checks that the four parts come back frozen, and the same object twice. It
  checks that `PDFDocument.create` and `registerFontkit` exist, that fontkit parses Regular and Bold as
  "Noto Sans" Regular/Bold, and that jsQR returns null on a blank image.
- `qr-encode.test.mjs` moved onto the loader. This was a pure substitution: three lines (createRequire +
  require + `.default ||`) became `const { jsQR } = loadVendored();`, and it still prints all its `ok` lines.
- `node tools/test.mjs` printed 30 `ok` lines, `all passed`, and the exit code was 0. Those lines include
  `ok  no dependency manifest outside .git/ (ARCH-10)` and `ok  check-core.mjs: 3 file(s) under app/core/`.

**[x] `/spike/pdf-check/` loads on localhost and redirects to `/` on the live site (`redirects.test.mjs`).**
- On localhost it loads and passes (above). The console showed no CSP refusal; the only line was Chrome's
  `apple-mobile-web-app-capable` deprecation warning, which every existing page also triggers.
- `node tools/tests/redirects.test.mjs` printed 4 `ok`. I added one check: it lists every folder under
  `app/spike/`, asserts `pdf-check` is among them, and confirms each is matched by `/spike/*` and sent to `/`.
  As WO-1.17 notes, this reads the file. Only the live site proves the redirect, and that is not checked
  until a deploy.

**[x] The conformance check shows no new violation.**
- `node c:/dev/edu-style-guide/tools/conformance.mjs c:/dev/portfolios --skip design/` printed
  `0 violations · 1 warning` (the pre-existing `mockups/interface.html:96 [SHAPE-01]`) and `PASS`.

The `TESTING.md` section `### WO-3.2 — The libraries handed in, and a browser check page` is written under
Phase 3, after WO-3.1. It copies the Acceptance lines verbatim, with this evidence. There is no 👤 line.

## 2. Files changed

New:
- `app/shell/libs.js`: `loadPdfLibs`, `createLoader`, `handOver`, `VENDORED`, `PARTS`, `MISSING_LIBRARY`
- `app/spike/pdf-check/index.html`, `app/spike/pdf-check/pdf-check.js`: the check page, using `../spike.css`
- `tools/tests/lib/vendored.mjs`: the Node loader
- `tools/tests/libs.test.mjs`, `tools/tests/vendored.test.mjs`

Modified:
- `app/sw.js`:
  - CACHE `portfolios-shell-v18`
  - `./shell/libs.js` on SHELL
  - the vendored-libraries note rewritten to state the offline decision
- `app/_redirects`: comment only (the existing `/spike/*` rule covers pdf-check)
- `tools/tests/addresses.test.mjs`:
  - new sink pattern `.workerSrc =`, with a fixture for it
  - SINKS entries for libs.js's `s.src =`, `env.fetch(url(file))`, the `fetch` wrapper and its `workerSrc`
  - SINKS entry for the existing `spike/csp/csp.js` `workerSrc` line, which the new pattern now catches
- `tools/tests/redirects.test.mjs`: the every-spike-folder check
- `tools/tests/headers.test.mjs`: `/spike/pdf-check/` added to PATHS
- `tools/tests/qr-encode.test.mjs`: jsQR now comes through the loader
- `tools/test.mjs`: header comment only (`lib/` holds helpers; only `*.test.mjs` runs; the runner already
  ignored other names)
- `tools/serve.mjs`: comment and start-up line mention `/spike/pdf-check/`
- `docs/libraries.md` § How the core gets them:
  - the "npm copies" line corrected, with a note marking it as a WO-3.2 correction
  - a standalone/libs.js bullet added
  - the MissingLibraryError named
  - § Sources' upgrade rule now names `VENDORED` and `SHELL`
- `app/shell/README.md`, `app/core/pdf/README.md`: a sentence each (libs.js; `fonts` is `{ regular, bold }`)
- `TESTING.md`: the WO-3.2 section

## 3. Decisions the work order did not settle

- **Offline cache: the vendored files stay on SHELL.** They have been there since WO-1.4, and I left them
  there deliberately. The Print and File screens must work offline once installed: stamping and splitting
  are meant to run with the network off (sw.js header, libraries.md), and a page cannot fetch them for the
  first time offline. The cost is one download of the bytes at install, in the worker. The page still never
  parses them outside Print/File. Only `libs.js` was added to SHELL, so the cache went to v18.
- **`fonts` shape:** `{ regular, bold }` as `Uint8Array`, frozen. qr-spec § 5 has a bold name line, so both
  weights are needed. I wrote this into core/pdf/README.md.
- **Error convention:** `e.name = 'MissingLibraryError'` plus `e.library`, following store.js's named
  errors. It is thrown by `handOver()`, which both loaders use.
- **Testability:** `createLoader(env)` is exported so Node can drive it with a fake page. `loadPdfLibs()`
  builds the real env lazily on first call, so importing libs.js touches no global, and it imports cleanly
  in Node.
- **Static import of libs.js, not `import()`:** sw.js keeps `skipWaiting` only while every dynamic import's
  path carries its version, and `shell/libs.js` does not, so the Print/File screens must import it
  statically. That is cheap, because importing it loads nothing. This is enforced in libs.test.mjs.
- **One list of file names:** `VENDORED` in libs.js, which the Node loader imports. libs.test.mjs checks that
  each name exists, has a checksum line in libraries.md and is on SHELL, and that the literal `import()`
  path equals `VENDORED.pdfjs`.
- **Retry after failure:** the failed promise is dropped. A script that did arrive is not re-inserted, and
  a refused `<script>` element is removed.
- **Check page result format (a convention I set):** `#result` has `data-state` `running|pass|fail` and JSON
  text `{ state, checks: [{ id, ok, detail }] }`. To add a check, append `{ id, label, run(libs) }` to
  `CHECKS` in pdf-check.js. The page runs everything on open, and the "Run again" button (`.class-action-btn`,
  44px under `pointer: coarse` via spike.css) re-runs.
- **Resource counting on the check page** uses the page's own resource timing, so a service-worker precache
  is never counted against it.

## 4. Out-of-scope temptations declined; conventions set

- Declined: a smoke stamp or render on the check page (for example `PDFDocument.create()` plus a page, or
  starting the pdf.js worker). These go beyond proving each library loaded; WO-3.3 and WO-3.4 own them.
- Declined: moving the libraries off SHELL to make "the network panel" literally empty on first install.
  That would break offline printing.
- Declined: a Node pdf.js loader for text extraction. Not asked for, and rendering is out anyway.
- Declined: editing CLAUDE.md's Layout table (it describes `app/spike/` as the Phase 0 tests). Worth a
  one-line update by the orchestrator to mention `/spike/pdf-check/`.
- Conventions set:
  - `tools/tests/lib/` for test helpers, which the runner ignores by name
  - `IMPORTERS` in libs.test.mjs as the allow-list of files that may import libs.js
  - the check page's `CHECKS` registry and `#result` contract
  - the `.workerSrc =` sink pattern in addresses.test.mjs

## 5. Draft CHANGELOG entry

```
### The libraries handed in, and a PDF check page — 2026-12-15

WO-3.2.

- `app/shell/libs.js`: `loadPdfLibs()` loads pdf-lib, fontkit, jsQR, pdf.js and the two Noto Sans files on
  its first call and hands them over as one object; later calls load nothing again. A missing library is a
  `MissingLibraryError` naming it. Only the Print and File screens will call it, so Roster and Assignments
  load no library.
- `tools/tests/lib/vendored.mjs`: the Node tests load pdf-lib, fontkit, jsQR and the fonts straight from
  `app/vendor/`, with no package manager; docs/libraries.md no longer says "npm copies".
- `/spike/pdf-check/`: a localhost-only page that loads the libraries through `libs.js` and reports each
  check as JSON for a script; later work orders add their rendering checks to it.
- Service worker cache v18.
```
