# Brief — WO-1.17: Corrections from the Phase 1 review: the checks and tools

Dispatched 2026-12-14 by the wo-orchestrator. Build exactly this work order, nothing else.

## 1. The work order, quoted in full from `plans/work-orders/phase-1-shell-store-roster.md`

## WO-1.17 — Corrections from the Phase 1 review: the checks and tools

**Ship** 1 · **Status** ⬜ NOT STARTED · **Size** S · **Depends on** WO-1.14
**Closes roadmap** (no box)
*(Added 2026-12-14, the owner's call, from the Phase 1 code review. Nothing breaks today. These are holes
in the tests that guard the rules, and they matter before Phase 3 puts real code in the core.)*

**Why it exists.** The review fed each check inputs it should catch, and it let them through.

1. **The seam check passes computed and indirect escapes** (`tools/check-core.mjs:31`, `:115-118`).
   - The `import()` literal branch accepts a template holding `${…}`, so ``import(`./${p}`)`` is judged as
     a path inside the core and passes.
   - It also passes `globalThis['fetch']`, `navigator.sendBeacon`, `new WebSocket`, `sessionStorage`,
     `new Worker(new URL('../../shell/w.js', import.meta.url))` and `import.meta.resolve('../../shell/…')`.
2. **The address test misses ways to send an address** (`tools/tests/addresses.test.mjs:34-46`).
   - It misses an address inside `innerHTML`, `outerHTML` or `insertAdjacentHTML`.
   - It misses `formAction`, `srcset`, a `ping` set by `setAttribute`, and `Object.assign(a, { href })`.
   - It misses `importScripts`, `self.open` and `history?.pushState`, and `location .hash` with a space
     before the dot.
   - Nothing in `app/` uses any of these today.
3. **One bad address stops the local server.** `tools/serve.mjs:42` decodes the path outside any `try`, so
   `/%E0` throws inside an async handler and Node exits.
4. **The Phase 0 spike pages are still published.** `app/spike/` holds working Google sign-in and
   Drive-write test pages. They keep a client id and an API key in this origin's `localStorage`, which
   the app shares. Phase 0 is closed, and the owner decided on 2026-12-14 that they need not be on the
   live site.
5. **`connect-src` lets data reach other people's accounts.**
   - `https://docs.google.com` serves Google Forms, and `https://www.googleapis.com` serves Cloud Storage
     uploads. An injected script could post the roster to a stranger's Form.
   - CSP can't close this while it lists whole Google hosts, and the policy's comments don't say so.

**Deliverables**
- **The seam check refuses:**
  - an `import()` template containing `${`;
  - `globalThis`, `self` or `window` followed by `[`;
  - in `logic/`, the bare names `navigator`, `sessionStorage`, `caches`, `WebSocket`, `EventSource`,
    `Worker`, `SharedWorker`, `importScripts`, `location` and `open`;
  - the path in `new URL('…', import.meta.url)` and `import.meta.resolve('…')`, judged as an import.
- **The address test's sink list catches** every form in item 2. Each is added to its "the sink grep sees
  what it is for" fixtures.
- **`serve.mjs` answers 400** to an address it cannot decode, and keeps running.
- **The live site stops serving `/spike/`.** Add `/spike/*  /  301` to `app/_redirects`, with a
  comment saying why. On Pages a redirect wins over a matching file, as the README rules there
  already rely on. `serve.mjs` doesn't apply `_redirects`, so the pages still run on localhost for
  re-running a Phase 0 test. Update the CLAUDE.md Layout row and the `serve.mjs` start-up line to say
  the spike pages are localhost only.
- **The limit is written down.** `app/_headers` (beside `connect-src`) and DESIGN.md § Architecture state that the Google hosts it allows also accept data from anyone. They also state what keeps
  that acceptable: every script is a vendored, checksummed file, and there are no inline scripts and no
  `eval`.
- **A test checks the vendored files against `docs/libraries.md`'s checksums**, so a changed library file
  or a line-ending change fails `node tools/test.mjs` rather than a hand `sha256sum -c`.
- A test for each check change, failing first against the current check.

**Out of scope**
- Narrowing `connect-src` below whole hosts; CSP has no way to.
- Applying `_redirects` in `serve.mjs`.
- The `sw.test.mjs` base on a branch with no upstream.
- Deleting `app/spike/`. The pages stay in the repo as Phase 0's evidence; they are only no longer
  published.

**Acceptance**
- [ ] Each escape in item 1, put in a scratch `core/logic/` file, fails `tools/check-core.mjs`, and
      `check-core.test.mjs` holds each case.
- [ ] Each form in item 2 is matched by the sink list, with a fixture for each.
- [ ] `curl http://localhost:5178/%E0` returns 400, and the server still answers the next request.
- [ ] `_headers` and DESIGN.md state the Google-host limit.
- [ ] `app/_redirects` sends `/spike/*` to `/`, and a test reads the file and fails if that rule goes.
- [ ] 🙋 After deploying, `https://portfolios.hwgteach.com/spike/` and `/spike/csp/` land on the app.
      `http://localhost:5178/spike/` still serves the folder-access test.
- [ ] Changing one byte of a vendored file fails `node tools/test.mjs`.
- [ ] `node tools/test.mjs` passes on `main` as it stands with these changes; nothing in `app/` is newly
      refused.

**Traps**
- Don't ban `open` or `location` as property names (`doc.location`, `dialog.open`). Ban them as bare
  identifiers or as properties of a global object, the way `LIBRARY_GLOBALS` is handled
  (`check-core.mjs:32-35`).
- A broader sink regex will hit the comments and strings in `app/` that explain the rule. Fix that with the
  test's own allow-list and its reasons, not by loosening the regex.

## 2. Read first

- `CLAUDE.md` (project root), all of it, especially § Student data stays out of the repo (the address rule
  and `addresses.test.mjs`), § The Content Security Policy, and § Layout (the `app/` row you update).
- `plans/work-orders/phase-1-shell-store-roster.md`: the phase preamble (lines 1–56), WO-1.2 (the seam check
  and test runner, which this tightens), WO-1.5 (the headers and the address rule), and WO-1.17 itself.
  WO-1.15 and WO-1.16 only to know what you must **not** touch.
- `docs/core-contract.md` § 5 (what each `app/core/` folder may touch) and the folder READMEs under
  `app/core/logic/` and `app/core/pdf/`.
- `tools/check-core.mjs` (197 lines). Line numbers have drifted from the work order's: `LOGIC_BANNED` is at
  `:29`, `LIBRARY_GLOBALS` at `:33`, `GLOBAL_OBJECTS` at `:34`; the `import('…')` branch is at `:115–118`;
  the via-global regex at `:138`; `checkNames` used at `:169–172`. The `blank()` helper strips comments and
  optionally strings: decide carefully which pass each new check runs on (a `${` inside a template is
  string content).
- `tools/tests/check-core.test.mjs` (138 lines): how it builds scratch cores and asserts refusals. Add each
  escape there, and see each fail against the current check first.
- `tools/tests/addresses.test.mjs` (140 lines): `SINK` at `:33–45`, `LITERAL_ONLY`, the reviewed `SINKS`
  list, and its fixtures of what the sink grep is for. The Traps say: comments and strings in `app/` that
  explain the rule are handled by the test's own allow-list with reasons, never by loosening the regex.
- `tools/serve.mjs` (55 lines): `decodeURIComponent(pathname)` at `:42` outside any `try`; the start-up line
  at `:54` naming `/spike/` and `/spike/csp/`.
- `app/_redirects` (7 lines, the README redirects and the comment explaining a redirect wins over a file).
- `app/_headers` (132 lines): the commented policy with `connect-src` explained near `:75–92`; the live
  header at `:130`. `tools/tests/headers.test.mjs` holds the file to the policy; comments only must not
  change the header.
- `docs/DESIGN.md` § Architecture (from `:349`).
- `docs/libraries.md` § Sources and checksums (from `:120`; the `sha256sum -c` block and the note at
  `:142`). `app/vendor/` holds `fontkit-1.1.1`, `jsqr-1.4.0`, `noto-sans-2.015`, `pdf-lib-1.17.1`,
  `pdfjs-6.5.438`. The new test reads the checksum block from libraries.md and hashes each file with
  `node:crypto`; it must name the file that differs. "Changing one byte" is proven on a scratch copy or
  restored afterwards: leave `app/vendor/` byte-for-byte as it is.
- `tools/tests/sw.test.mjs`: it already treats `spike/`, READMEs, `_headers` and `_redirects` as not on
  SHELL (`:135–137`), and forces a `CACHE` bump (currently `portfolios-shell-v14` in `app/sw.js:51`) only
  when a file on SHELL changes. Nothing this work order touches should be on SHELL; if the test asks for a
  bump, read why before bumping.
- `tools/test.mjs`: runs the seam check, the `ARCH-10` file check and every `tools/tests/*.test.mjs`.

No Planbook or rubricPrint lift is named by this work order.

## 3. The state it starts from

- Last commit: `6151fe8 WO-1.16: iPad checks passed; mark done`. Tree clean. WO-1.1 through WO-1.14 and
  WO-1.16 are ✅ DONE. WO-1.15 is `🔨 IN PROGRESS — the 🙋 cancelled-read check owed` (code committed, a hand
  check owed); it is not a dependency of this one, and you change none of its behaviour.
- WO-1.2 built `check-core.mjs` and `tools/test.mjs`; WO-1.5 built `_headers`, `headers.test.mjs`,
  `addresses.test.mjs` and the CSP in `serve.mjs`; the README redirects in `_redirects` came with the folder
  READMEs. `app/spike/` (folder-access, `csp/`, `tab-export/`) is Phase 0's; it stays in the repo (Out of
  scope), and `addresses.test.mjs` lists its `fetch` calls as reviewed sinks.
- `plans/ROADMAP.md`'s dashboard row for Phase 1 already names WO-1.17 as owed. Do not edit ROADMAP.md.
- `TESTING.md` has `## Phase 1 — Shell, store, roster import` with sections through
  `### WO-1.16 — Corrections from the Phase 1 review: the store` (from line 1160 to the end, line 1290).
  Leave earlier sections' open steps alone. Add your section after WO-1.16's.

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

Conformance: `node c:/dev/edu-style-guide/tools/conformance.mjs c:/dev/portfolios --skip design/`. At recent
work orders it printed `PASS — 0 violations`, with one pre-existing warning
(`mockups/interface.html:96 [SHAPE-01]`).

## 5. Where to report

- Your report: `.claude/dispatch/WO-1.17-result.md`. Say what you changed, file by file; each new seam-check
  rule and how it avoids banning `open`/`location` as property names; each new sink pattern and any
  allow-list entries with their reasons; how `serve.mjs` answers 400; the `_redirects` rule and its test;
  the wording added to `_headers` and DESIGN.md; how the checksum test parses `docs/libraries.md` and what it
  prints on a mismatch; for each check change, that you saw its test fail on the old check; each Acceptance
  line with the command you ran or file you opened to check it (including the `curl` to `/%E0` and the
  next request); what you could not check and why (the 🙋 line needs a deploy); anything you left or
  doubted. Tick a line in the phase file only if you genuinely checked it; never tick a 🙋/👤 line.
- `TESTING.md`: `### WO-1.17 — Corrections from the Phase 1 review: the checks and tools` under
  `## Phase 1 — Shell, store, roster import`, with the hand-run steps for the 🙋 line (after deploying,
  `https://portfolios.hwgteach.com/spike/` and `/spike/csp/` land on the app; `http://localhost:5178/spike/`
  still serves the folder-access test), naming the device and browser.
