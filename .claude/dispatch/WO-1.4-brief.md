# Brief — WO-1.4

Dispatched 2026-12-13 by the wo-orchestrator. Build this one work order, write its `TESTING.md` section and
an honest report. Never commit.

## 1. The work order, quoted in full

From `plans/work-orders/phase-1-shell-store-roster.md`:

> ## WO-1.4 — PWA shell, install detection and the eviction warning
>
> **Ship** 1 · **Status** ⬜ NOT STARTED · **Size** M · 🚩 · **Depends on** WO-1.3
> **Closes roadmap** Phase 1 → "PWA shell: manifest, service worker, offline shell, installable…" and
> "Install detection and a plain warning when not installed…"
>
> **Why it exists.** iOS Safari evicts a website's storage after about 7 days of non-use, and an installed
> app is exempt. The record holds the folder mapping, every print and every filing, and none of it can be
> rebuilt from a roster (ROADMAP § Order of work, "Store before features"). So **the install warning is data
> safety, not polish**, and it ships with the manifest (rubricPrint §25; Planbook WO-1.3).
>
> **Reference:** Planbook WO-1.3 and its `sw.js`, `manifest.webmanifest`, `src/install-banner.js`, `_headers`.
>
> **Deliverables**
> - `app/manifest.webmanifest` and icons, named Portfolios.
> - `app/sw.js` at the site root: precaches the shell, cache-first for shell files, a versioned cache name,
>   old caches deleted on `activate`. **The vendored libraries are precached** so the installed app can
>   stamp and split offline. **The spike pages are not.**
> - Install detection (`display-mode: standalone`, `navigator.standalone`), and a banner when uninstalled:
>   dismissible, it returns, and it says in plain words what can be lost and how to install.
> - `app/_headers`: `Cache-Control: no-cache` on `/sw.js` and `/` (Planbook's `_headers` and its lesson).
>   WO-1.5 adds the security headers to the same file.
>
> **Out of scope** — Chrome's `beforeinstallprompt` UI, welcome but optional.
>
> **Acceptance**
> - [ ] 👤 Installs from the live site on the laptop browser and on iPad Safari, and opens without browser chrome.
> - [ ] 👤 With the network off, the installed app opens and every built screen works.
> - [ ] 👤 Uninstalled, the warning appears and gives the install steps; installed, it does not.
> - [ ] A deploy that changes the shell updates the service worker and deletes the old cache.
> - [ ] **On the wire:** the live `/sw.js` is served `no-cache`. If not, the Cloudflare zone is not set to
>       *Respect Existing Headers* (Planbook's WO-8.7 lesson), so check that setting.
>
> **Traps** — `localhost` is a secure context and a LAN address is not, so a service worker cannot be tested
> on the iPad from `http://192.168.…`. Test on the live site. Never cache student data in the service worker:
> IndexedDB owns data, the cache owns the shell.

The phase file also says, for every Phase 1 work order: read ROADMAP Phase 1, `docs/core-contract.md`,
`docs/data-model.md` (§ The standalone's year document) and `docs/qr-spec.md` § 1 first. And: **"Lift,
don't redesign.** Planbook (Apache 2.0, same owner) already built the frame, the store, backup, restore and
the install warning, and verified each on a real iPad. Its `src/` is the reference for WO-1.3, WO-1.4,
WO-1.6 and WO-1.7. Read its work order before lifting its file: the traps are in the work orders, not the
code."

The two roadmap boxes it closes (`plans/ROADMAP.md` Phase 1), quoted:

> - [ ] 🚩 PWA shell: manifest, service worker, offline shell, installable (rubricPrint §25). Add a file to
>       `app/`, add it to the shell cache in the same change.

> - [ ] 🚩 Install detection and a plain warning when not installed (iOS evicts a non-installed site's storage
>       after ~7 days).

## 2. Read first

- `c:\dev\portfolios\CLAUDE.md` (§ Layout, § A served app: the ARCH-10 fence, § Design).
- `c:\dev\portfolios\design\RULES.md`, `design\tokens.json` (every value; never eyeball a hex; the manifest's
  `theme_color` / `background_color` and the icon colours come from tokens), and `design\style-guide.html`
  for the banner/notice specimen the install warning should use.
- `c:\dev\portfolios\docs\DESIGN.md` § Direction; `docs\core-contract.md` § 5 (the service worker, manifest
  and install banner are shell, never core); `docs\libraries.md` (the vendored files to precache).
- `c:\dev\portfolios\plans\ROADMAP.md` Phase 1 and § Order of work ("Store before features").
- `c:\dev\hwg-rubricPrint\docs\decisions.md` § 25 ("Served as a PWA, storing nothing on the server").
- Planbook, the source to lift from (read on GitHub; no local checkout): `https://github.com/wildbil2me/planbook`
  — `sw.js`, `manifest.webmanifest`, `src/install-banner.js`, `_headers`, and the Planbook work order(s) that
  built them under `plans/work-orders/` (its WO-1.3 for the PWA and install banner; its WO-8.7 for the
  Cloudflare *Respect Existing Headers* lesson). Apache 2.0, same owner: lifting is the default. If a file is
  not at that path, find it in the repo rather than inventing it, and say in your report what you lifted
  from where.

## 3. Starting state

- Last commit: `489f5a4 WO-1.3: the frame`. Tree clean.
- WO-1.3 left the shell: `app/index.html` (links `shell/shell.css`, loads `shell/shell.js` as a module, and
  has an inline data-URI emoji `<link rel="icon">` at line 9 that the real icons should replace), and
  `app/shell/` = `live-region.js`, `modal.js`, `nav.js`, `prefs.js`, `save-indicator.js`, `shell.css`,
  `shell.js`, `README.md`. The banner belongs in `app/shell/`, never `app/core/`.
- `app/shell/prefs.js` owns `localStorage` and writes only two whitelisted `portfolios_` keys;
  `tools/tests/prefs.test.mjs` **fails if any other app file touches `localStorage`**. If the banner's
  dismissal needs to persist, add it to the prefs whitelist through `prefs.js` (a UI preference), not a
  second `localStorage` caller; or keep it per-session. Either way it must "return" (the deliverable says
  dismissible *and it returns*): say in your report what brings it back.
- `app/vendor/` (precache these; they are what lets the installed app stamp and split offline):
  `fontkit-1.1.1/fontkit.umd.min.js`, `jsqr-1.4.0/jsQR.js`, `noto-sans-2.015/NotoSans-Bold.ttf`,
  `noto-sans-2.015/NotoSans-Regular.ttf`, `pdf-lib-1.17.1/pdf-lib.min.js`, `pdfjs-6.5.438/pdf.min.mjs`,
  `pdfjs-6.5.438/pdf.worker.min.mjs`. Licence files need not be precached.
- `app/spike/` (`index.html`, `tab-export/index.html`) must **not** be precached, and the service worker
  should not serve them cache-first either.
- `app/_redirects` sends the four folder READMEs to `/`. Keep it working. There is no `app/_headers` yet;
  you create it with the `no-cache` rules only. WO-1.5 adds the security headers later: do not add a CSP or
  any other security header now.
- The roadmap rule "Add a file to `app/`, add it to the shell cache in the same change" wants to be enforced,
  not remembered. A Node test under `tools/tests/` that fails when a shipped shell file under `app/` (outside
  `spike/`, the READMEs, `_headers`, `_redirects`, licences) is missing from the precache list, and that
  checks the vendored files are in it and the spike pages are not, would let the verifier prove the
  precache line rather than read it. Likewise the "deploy updates the SW and deletes the old cache" line:
  the `activate` handler's deletion of every cache but the current one should be provable by a Node test
  (e.g. run the handler against a fake `caches`), and the cache name's version should be something a shell
  change forces you to bump (say in your report how, and whether a test enforces it).
- Two 👤 lines and the "on the wire" line need the live site, which updates only on a push, and you may not
  push. Do everything that can be done locally (`node tools/serve.mjs`, http://localhost:5178 is a secure
  context, so the service worker, offline reload and Chrome's installability can be checked there), and
  write the live-site and iPad steps into `TESTING.md` as 👤 hand-run steps, including the
  `curl -sI https://portfolios.hwgteach.com/sw.js` check for `Cache-Control: no-cache` and the Cloudflare
  *Respect Existing Headers* setting to look at if it is not. Say plainly in your report which lines you
  could not check and why. Do not tick the "On the wire" line: it cannot be true until a deploy.
- Conformance is run from the style-book repo:
  `node c:/dev/edu-style-guide/tools/conformance.mjs c:/dev/portfolios --skip design/`. At WO-1.3 it gave
  0 violations. Do not leave new warnings in files you write. Module or vendored script tags carry
  `<!-- conformance-ignore ARCH-04 served app, ARCH-10 -->` (CLAUDE.md).
- `TESTING.md` has `## Phase 1 — Shell, store, roster import` with `### WO-1.1` to `### WO-1.3`; add yours
  after them. Do not add a `CHANGELOG.md` entry (the orchestrator drafts it on the owner's say-so).
- Out of scope, literally: no `beforeinstallprompt` UI. The warning gives the install steps in words (iPad
  Safari: Share, then Add to Home Screen; laptop Chrome/Edge: the install icon in the address bar).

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

- Your report: `c:\dev\portfolios\.claude\dispatch\WO-1.4-result.md` — what you built, what you lifted from
  which Planbook file, every Acceptance line with the command you ran (or the browser steps) and its output
  as evidence, anything you could not do, and anything you changed outside the Deliverables.
- `TESTING.md`: add `### WO-1.4 — PWA shell, install detection and the eviction warning` under
  `## Phase 1 — Shell, store, roster import`, with every 👤 line as a hand-run step naming the device and
  browser, and the live `curl -sI` check.
- You may tick an Acceptance line in the phase file only if you genuinely checked it. Never tick a 👤 line.
  Do not change the work order's Status field.
