# Phase 1 work orders — Shell, store, roster import

**Phase goal:** the standalone installs, loads a class list, keeps its own record safely, and can hand that
record back ([`../ROADMAP.md`](../ROADMAP.md) Phase 1).

Read before starting anything here: [`../ROADMAP.md`](../ROADMAP.md) Phase 1,
[`../../docs/core-contract.md`](../../docs/core-contract.md), [`../../docs/data-model.md`](../../docs/data-model.md)
(§ The standalone's year document), and [`../../docs/qr-spec.md`](../../docs/qr-spec.md) § 1 for what an id
may contain.

**Two ordering rules for this phase:**

1. **WO-1.7 (backup and restore) lands before WO-1.9 and everything after it.** No feature that writes
   student data ships before the path that gets it back out (the roadmap's "Store before features",
   Planbook's rule from Roll Call!).
2. **WO-1.5 (the security headers) lands before WO-1.9**, the first work order that puts student names in
   a page. The policy is proven on pages that hold none.

**Lift, don't redesign.** Planbook (Apache 2.0, same owner) already built the frame, the store, backup,
restore and the install warning, and verified each on a real iPad. Its `src/` is the reference for WO-1.3,
WO-1.4, WO-1.6 and WO-1.7. Read its work order before lifting its file: the traps are in the work orders,
not the code.

## Running order

| # | Work order | Size | 🚩 | Depends on |
|---|---|---|---|---|
| 1 | [WO-1.1](#wo-11--testingmd-changelogmd-and-the-work-order-spine) `TESTING.md`, `CHANGELOG.md`, the spine | S | | nothing |
| 2 | [WO-1.2](#wo-12--core-and-shell-folders-the-seam-check-and-the-test-runner) Core and shell folders, the seam check, the test runner | S | 🚩 | WO-1.1 |
| 3 | [WO-1.3](#wo-13--the-frame) The frame | M | | WO-1.2 |
| 4 | [WO-1.4](#wo-14--pwa-shell-install-detection-and-the-eviction-warning) PWA shell, install detection, the eviction warning | M | 🚩 | WO-1.3 |
| 5 | [WO-1.5](#wo-15--security-headers-and-no-student-data-in-addresses) Security headers, and no student data in addresses | M | 🚩 | WO-1.4 |
| 6 | [WO-1.6](#wo-16--the-year-document-store) The year document store | M | 🚩 | WO-1.4 |
| 7 | [WO-1.7](#wo-17--backup-and-restore) Backup and restore | M | 🚩 | WO-1.6 |
| 8 | [WO-1.8](#wo-18--the-id-rules-in-code) The id rules, in code | S | 🚩 | WO-1.2 |
| 9 | [WO-1.9](#wo-19--csv-import-and-the-roster-screen) CSV import and the Roster screen | L | 🚩 | WO-1.5, WO-1.7, WO-1.8 |
| 10 | [WO-1.10](#wo-110--an-id-typed-by-hand-locked-at-first-print) An id typed by hand, locked at first print | S | 🚩 | WO-1.9 |
| 11 | [WO-1.11](#wo-111--re-import-reconciles-on-ids) Re-import reconciles on ids | M | 🚩 | WO-1.9 |
| 12 | [WO-1.14](#wo-114--corrections-from-the-wo-110-and-wo-111-verdicts) Corrections from the WO-1.10 and WO-1.11 verdicts | S | | WO-1.11 |
| 13 | [WO-1.12](#wo-112--import-from-a-planbook-year-backup) Import from a Planbook year backup | M | | WO-1.11 |
| 14 | [WO-1.13](#wo-113--a--for-a-new-class-filled-by-import-or-by-hand) A + for a new class, filled by import or by hand | M | | WO-1.11 |
| 15 | [WO-1.15](#wo-115--corrections-from-the-phase-1-review-the-roster) Corrections from the Phase 1 review: the roster | M | 🚩 | WO-1.14 |
| 16 | [WO-1.16](#wo-116--corrections-from-the-phase-1-review-the-store) Corrections from the Phase 1 review: the store | M | 🚩 | WO-1.14 |
| 17 | [WO-1.17](#wo-117--corrections-from-the-phase-1-review-the-checks-and-tools) Corrections from the Phase 1 review: the checks and tools | S | | WO-1.14 |
| 18 | [WO-1.18](#wo-118--corrections-from-the-style-book-review) Corrections from the style-book review | M | | WO-1.17 |

*WO-1.13 was added 2026-12-14 (the owner's call). It was first placed ahead of WO-1.10 and WO-1.11, then
moved last the same day: it has no 🚩, and a CSV import already brings in Ship 1's one class.*
*WO-1.14 was added 2026-12-14 (the owner's call), from WO-1.11's verdict, and runs next: it corrects
two defects already on `main`. It closes no roadmap box.*
*WO-1.15, WO-1.16 and WO-1.17 were added 2026-12-14 (the owner's call), from the code review held
before closing Phase 1. They close no roadmap box, but WO-1.15 and WO-1.16 carry 🚩: the first stops a
class list putting one student on another's record, the second stops the record being lost. Phase 1 is
not closed until both pass. WO-1.17 tightens the tests that guard the rules.*
*WO-1.18 was added 2026-12-15 (the owner's call), after Phase 1 closed, from a read of `app/` against the
style book. It reopens the phase and closes no roadmap box.*

**At the Dec 23 review**, WO-1.12 and WO-1.13 are the first candidates to defer past Ship 1: CSV alone is
enough for one class (ROADMAP § Delivery plan).

---

## WO-1.1 — `TESTING.md`, `CHANGELOG.md` and the work-order spine

**Ship** 1 · **Status** ✅ DONE — 2026-12-13 · **Size** S · **Depends on** nothing
**Closes roadmap** Phase 1 → "Start `TESTING.md` and `CHANGELOG.md`"

**Why it exists.** The maintenance protocol asks for a `TESTING.md` line and a `CHANGELOG.md` entry from
the first ticked box, so both have to exist before anything is ticked. Phase 0 skipped the changelog step
for that reason.

**Reference:** Planbook's `TESTING.md` and `CHANGELOG.md`.

**Deliverables**
- `TESTING.md`: an environment section naming the devices. **The primary device is a laptop browser**
  (filing is a laptop job: DESIGN.md, Lessons § Memory). An iPad is the second device, for the screens a
  teacher may use there (the roster, the make-up list). Then one section per phase, filled as work orders
  land.
- `CHANGELOG.md`: Keep-a-Changelog shape, `## [Unreleased]` at the top. The first entry records Phase 0's
  outcome in a few lines: the spikes, the contract, the data model, the QR spec and the libraries.
- `TESTING.md` § Phase 1 opens with the pipeline's own check: `/wo` ran this work order end to end, and
  `.claude/dispatch/` holds its brief, result and verdict.

**Out of scope** — any app code.

**Acceptance**
- [x] `TESTING.md` exists with an environment section naming the laptop browser and iPad Safari.
- [x] `CHANGELOG.md` exists with `## [Unreleased]` and a real Phase 0 entry.
- [x] No dependency manifest exists anywhere in the repo: no `package.json`, no `node_modules`.
- [x] `.claude/dispatch/` holds `WO-1.1-brief.md`, `WO-1.1-result.md` and `WO-1.1-verdict.md`: the
      pipeline's first run, proving the trail is written.

---

## WO-1.2 — Core and shell folders, the seam check, and the test runner

**Ship** 1 · **Status** ✅ DONE — 2026-12-13 · **Size** S · 🚩 · **Depends on** WO-1.1
**Closes roadmap** Phase 1 → "**Core and shell in separate folders**"

**Why it exists.** The core is copied into Planbook unchanged (core-contract.md § 5). It stays one core only
if nothing in it reaches into a shell, a roster source or a store. The ROADMAP's Ship 1 criterion "The seam
holds" asks for a check that fails, not a rule that is remembered. And DESIGN.md § Decisions settled how the
core is tested: dependency-free Node scripts, run before every push.

**Reference:** core-contract.md § 1 and § 5; rubricPrint's `tools/packets-test.mjs` for the test-script
pattern.

**Deliverables**
- `app/core/logic/`, `app/core/pdf/`, `app/google/` and `app/shell/`, each with a short `README.md`
  saying what belongs in it and what does not (Planbook's `src/README.md` is the model).
- `tools/check-core.mjs`: reads every `.js` file under `app/core/` and fails, naming the file and line,
  on any `import` that is not relative and inside `app/core/`, and on any use of `document`, `window`,
  `localStorage`, `indexedDB`, `fetch` or `XMLHttpRequest` in `app/core/logic/`.
- `tools/test.mjs`: runs `check-core.mjs` and every `*.test.mjs` under `tools/tests/`, prints one line per
  test file, and exits non-zero on any failure. No framework: `node:assert` and plain functions.
  It also fails, naming the path, if a dependency manifest appears anywhere outside `.git/`: a
  `package.json`, a lockfile (`package-lock.json`, `yarn.lock`, `pnpm-lock.yaml`), `deno.json` or a
  `node_modules/` folder (ARCH-10: no package manager). Suggested by the WO-1.1 verifier.
- A first test proving the seam check works: a fixture core file that imports from `app/shell/` is
  refused, and a clean one passes.

**Out of scope** — any core feature. The id rules are WO-1.8's.

**Acceptance**
- [x] `node tools/test.mjs` passes on the tree and exits 0.
- [x] The fixture core file importing from `app/shell/` makes `check-core.mjs` fail, naming the file and line.
- [x] A `fetch(` in `app/core/logic/` makes it fail. The same call in `app/google/` does not.
- [x] A `package.json` placed anywhere in the repo makes `node tools/test.mjs` fail, naming its path;
      removing it brings the run back to 0.
- [x] `CLAUDE.md` § Layout names the four folders and says to run `node tools/test.mjs` before every push.

**Traps** — `app/core/pdf/` is allowed a canvas but not a global library: the libraries are handed in
(docs/libraries.md § How the core gets them). A `PDFLib.` reference there is the seam breaking in a
quieter way, and the check should catch it too.

---

## WO-1.3 — The frame

**Ship** 1 · **Status** ✅ DONE — 2026-12-13 · **Size** M · **Depends on** WO-1.2
**Closes roadmap** Phase 1 → "The frame: header, class tabs (All classes + each class), `.screen-nav` switcher…"

**Why it exists.** Navigation is Planbook's pattern in both forms (DESIGN.md § Shared across both forms):
class tabs in the header, `.screen-nav` on the panel. Lifting it keeps the standalone recognisable to a
Planbook teacher and makes the module's shell (Phase 7) a swap rather than a redesign.

**Reference:** [`../../mockups/interface.html`](../../mockups/interface.html) (the header, `hdr-class-tabs`,
`cls-tab`, `.screen-nav`, and the four screens: Print, File a scan, Assignments, Roster); Planbook's
`src/shell.js`, `shell.css`, `screen-nav.js`, `modal.js`, `live-region.js`, `save-indicator.js`, `prefs.js`;
`design/RULES.md`.

**Deliverables**
- `app/index.html` replaced by the shell: the header with its class tabs (**All classes** plus one tab per
  class, none until a roster exists), and the `.screen-nav` switcher with the four screens as empty panels.
- The modal system, the `announce()` live region and the save-indicator chip, lifted from Planbook. The
  chip is driven by a stub until WO-1.6.
- `localStorage` prefixed `portfolios_`, holding whitelisted UI preferences only: the selected class tab
  and screen.
- The responsive blocks last, in the style book's order (`ARCH-03`), every control in the
  `(pointer: coarse)` block at 44px.

**Out of scope** — data, real screen content, sign-in.

**Acceptance**
- [x] The style-book conformance check passes with 0 violations.
- [x] Every screen is reachable from `.screen-nav` by keyboard, and the selected screen and class tab
      survive a reload.
- [x] A modal traps focus, closes on Escape and on backdrop click, and returns focus to its opener.
- [x] No `portfolios_` key holds anything but a UI preference.
- [x] 👤 On the iPad, no control is under 44px.

**Traps** — No CSS custom properties, no dark mode, `px` not `rem` (`ARCH-01`, `ARCH-02`, `ARCH-07`). They
look like oversights and are the suite's rules.

---

## WO-1.4 — PWA shell, install detection and the eviction warning

**Ship** 1 · **Status** ✅ DONE — 2026-12-13 · **Size** M · 🚩 · **Depends on** WO-1.3
**Closes roadmap** Phase 1 → "PWA shell: manifest, service worker, offline shell, installable…" and
"Install detection and a plain warning when not installed…"

**Why it exists.** iOS Safari evicts a website's storage after about 7 days of non-use, and an installed
app is exempt. The record holds the folder mapping, every print and every filing, and none of it can be
rebuilt from a roster (ROADMAP § Order of work, "Store before features"). So **the install warning is data
safety, not polish**, and it ships with the manifest (rubricPrint §25; Planbook WO-1.3).

**Reference:** Planbook WO-1.3 and its `sw.js`, `manifest.webmanifest`, `src/install-banner.js`, `_headers`.

**Deliverables**
- `app/manifest.webmanifest` and icons, named Portfolios.
- `app/sw.js` at the site root: precaches the shell, cache-first for shell files, a versioned cache name,
  old caches deleted on `activate`. **The vendored libraries are precached** so the installed app can
  stamp and split offline. **The spike pages are not.**
- Install detection (`display-mode: standalone`, `navigator.standalone`), and a banner when uninstalled:
  dismissible, it returns, and it says in plain words what can be lost and how to install.
- `app/_headers`: `Cache-Control: no-cache` on `/sw.js` and `/` (Planbook's `_headers` and its lesson).
  WO-1.5 adds the security headers to the same file.

**Out of scope** — Chrome's `beforeinstallprompt` UI, welcome but optional.

**Acceptance**
- [x] 👤 Installs from the live site on the laptop browser and on iPad Safari, and opens without browser chrome.
- [x] 👤 With the network off, the installed app opens and every built screen works.
- [x] 👤 Uninstalled, the warning appears and gives the install steps; installed, it does not.
- [x] A deploy that changes the shell updates the service worker and deletes the old cache.
- [x] **On the wire:** the live `/sw.js` is served `no-cache`. If not, the Cloudflare zone is not set to
      *Respect Existing Headers* (Planbook's WO-8.7 lesson), so check that setting.

**Traps** — `localhost` is a secure context and a LAN address is not, so a service worker cannot be tested
on the iPad from `http://192.168.…`. Test on the live site. Never cache student data in the service worker:
IndexedDB owns data, the cache owns the shell.

---

## WO-1.5 — Security headers, and no student data in addresses

**Ship** 1 · **Status** ✅ DONE — 2026-12-13 · **Size** M · 🚩 · **Depends on** WO-1.4
**Closes roadmap** Phase 1 → "**A Content Security Policy** in `app/_headers`…" and "**No student data in
any web address**…"

**Why it exists.** Pinning stops a bad library version arriving; a Content Security Policy stops any script
on the page sending student data anywhere but our site and Google (the owner's call, 2026-12-13). The audit
found no library needs `eval` and no copier format needs WebAssembly, so the policy can be strict
([`../../docs/libraries.md`](../../docs/libraries.md) § Audit). Separately, the host logs web addresses, and
the site already sends Cloudflare its failed-request reports, which include them.

**Deliverables**
- A `Content-Security-Policy` header for every path in `app/_headers`, at minimum:
  - `default-src 'self'`
  - `script-src 'self' https://accounts.google.com https://apis.google.com`, with no `'unsafe-eval'` and
    no `'unsafe-inline'`. The spike pages' inline scripts move to files.
  - `connect-src 'self' https://www.googleapis.com https://docs.googleapis.com https://docs.google.com
    https://accounts.google.com`
  - `frame-src https://docs.google.com https://accounts.google.com`, for the Picker and sign-in.
  - `worker-src 'self'`, `font-src 'self'`, `img-src 'self' data: blob:`, `object-src 'none'`,
    `base-uri 'self'`, `form-action 'none'`, `frame-ancestors 'none'`.
  - Each directive commented in `_headers` with why it holds what it holds.
- `Referrer-Policy: strict-origin` and `X-Content-Type-Options: nosniff`. *Amended by the owner's decision,
  2026-12-13: was `no-referrer`, which broke the Picker on the live site ("The API Developer Key is
  invalid"), because the Picker's API key is restricted by HTTP referrer. `strict-origin` sends only the
  origin, never a path, query or fragment.*
- The address rule written into `CLAUDE.md`: no name, id or token in a path, query string or fragment.

**Out of scope** — a report endpoint for policy violations: that would be a server of ours, which the
design rules out.

**Acceptance**
- [x] **On the wire:** the live site's response headers carry the policy. Read them with `curl -I`; a green
      `_headers` file proves nothing about what a browser was told (Planbook's lesson).
- [x] 👤 Under the policy, on the live site: sign-in, the Picker, a tab export (the tab-export spike), an
      upload (the folder spike), a stamp and a decode (the vendored libraries) all work, with no violation
      in the console. *(2026-12-13: the tab export is route D, the owner's decision; route A1's refusal by
      `connect-src` is by design. The one other console refusal is Cloudflare Web Analytics' injected
      beacon, which is not ours and is to be turned off in Cloudflare.)*
- [x] A test page that tries `fetch('https://example.com')` and an inline script is refused by the browser,
      and the console names the directive that refused it.
- [x] No page in `app/` puts a student name, id or token in an address. Checked by reading every `href`,
      `location` write and `fetch` URL built from data.

**Traps** — The Picker and sign-in use frames and pop-ups on Google's origins; a policy that is too tight
breaks them in ways that look like Google being down. Test both before tightening further. Google's own
scripts may need more origins than listed (`*.gstatic.com`, `content.googleapis.com`). Add exactly what the
console names, one at a time, and note each in `_headers`.

---

## WO-1.6 — The year document store

**Ship** 1 · **Status** ✅ DONE — 2026-12-14 · **Size** M · 🚩 · **Depends on** WO-1.4
**Closes roadmap** Phase 1 → "Store: IndexedDB, one record per school year; `rev` on save…"

**Why it exists.** The standalone's year document is its roster source and its record store
(data-model.md). It is shaped like Planbook's so that moving a class across is a translation of ids, not of
structure, and it implements the contract's two-function store (core-contract.md § 2c), so the core writes
its block the same way in both forms.

**Reference:** Planbook WO-1.4 and `src/store.js`, **without** the Drive sync parts; data-model.md
§ The standalone's year document.

**Deliverables**
- `app/shell/store.js`: one IndexedDB object store, one record per school year, the whole document as one
  value. `newYearDocument()` produces exactly data-model.md's shape: `schemaVersion: 1`, `docId`, `year`,
  `rev`, `updatedAt`, empty `classes`, `students` and `assignments`, and **no `portfolios` key** (absent
  until the core's first write).
- `update(mutate)` with a debounced save, a flush on `visibilitychange`, `rev` bumped exactly once per save.
- The contract's store for the core: `read()` returns the `portfolios` block or `null`; `update(fn)`
  creates the block if absent, then hands it to `fn`.
- A migration ladder keyed on `schemaVersion`: empty, present so the first migration is not a refactor.
- The save chip wired to real save state, the error state included.
- Year handling: open the current school year, create the next one. Nothing assumes a fixed class list.

**Out of scope** — Drive, sync, backup (WO-1.7).

**Acceptance**
- [x] A change persists across a reload and, 👤 on the iPad, across a force-quit and relaunch of the
      installed app.
- [x] `rev` rises by exactly one per save; two edits inside the debounce window are one save and one `rev`.
- [x] A save failure shows the error state and is never silently swallowed.
- [x] `store.read()` returns `null` on a fresh year; after one `store.update()`, the document has a
      `portfolios` block and nothing else changed shape.
- [x] Two school years coexist, and switching shows the right one.

**Traps** — Don't split the document across object stores "for efficiency": one document is what keeps
backup, restore and a future sync simple (Planbook `src/store.js`, its opening comment). Never keep a copy of
the block across an `await` in a caller: the contract requires every read-modify-write inside one `update`.

---

## WO-1.7 — Backup and restore

**Ship** 1 · **Status** ✅ DONE — 2026-12-14 · **Size** M · 🚩 · **Depends on** WO-1.6
**Blocks** WO-1.9 and every work order after it
**Closes roadmap** Phase 1 → "**Backup: one-click JSON download of the record**…" and "**Restore: drop a
backup file**…"

**Why it exists.** **This is the gate for the phase.** A file the teacher holds is the only recovery path
that survives eviction, a wiped browser and a dead laptop. The record cannot be rebuilt from a roster. Its
filings can be partly recovered from Drive's tags (ROADMAP Phase 5), but its prints and its folder mapping
cannot. The ROADMAP's Ship 1 criterion "The record recoverable" asks for both directions proven before the
first real filing.

**Reference:** Planbook WO-1.5 and `src/backup.js`. data-model.md § The standalone's year document,
**Backup nag**: any student, any `folderId`, any print, any filing.

**Deliverables**
- One-click download of the year document as JSON; the file name carries the year and the date.
- The last-backup time in `portfolios_` (a UI fact, not student data), and a nag when it is more than
  7 days old **and** the document holds something to lose.
- Restore from a file input and a drop target, with a confirmation that **names what is replaced**: the
  year, class and student counts, prints and filings, and the date of each side, before anything changes.
- Build, validate, then swap. A refused file ends with "Nothing on this computer has been changed"
  (rubricPrint §26).
- The backup screen says plainly what the file holds: student names, ids and Drive folder ids, and the
  print and filing history.
- **Recognition by `docId` and shape**, and refusal by name of a **Planbook** backup dropped here. That is
  WO-1.12's import, a different act. rubricPrint §26's detection-order lesson: check for our own format first.

**Out of scope** — automatic scheduled backups (no background execution exists), Drive.

**Acceptance**
- [x] Download → clear site data → restore: the document comes back identical in content (`rev` and
      `updatedAt` move by design).
- [x] The confirmation names both sides with counts before anything is replaced; Cancel leaves the
      document untouched.
- [x] A malformed file, a non-Portfolios JSON file and a Planbook backup are each refused with their own
      message, and nothing half-applies.
- [x] A backup from a newer `schemaVersion` is refused, not half-loaded.
- [x] The nag appears past 7 days on a document with something to lose, stays down on an empty one, and
      clears on a download.
- [x] 👤 A real download lands in the laptop's Downloads and restores from there.

**Traps** — Restore is the most destructive act in the app. Never restore into the open document in place.

---

## WO-1.8 — The id rules, in code

**Ship** 1 · **Status** ✅ DONE — 2026-12-14 · **Size** S · 🚩 · **Depends on** WO-1.2
**Closes roadmap** (no box — the rules WO-1.9 and WO-1.10 apply; the Student ids box closes at WO-1.10)

**Why it exists.** An id is on paper once printed, so what an id may be has to be decided in one place and
tested, not re-implemented on each screen. Validation is **core**, because the core refuses an id it cannot
encode before stamping (core-contract.md § 2a). Generation is **shell**, because only the standalone mints
ids; in the module Planbook owns them (data-model.md).

**Reference:** [`../../docs/qr-spec.md`](../../docs/qr-spec.md) § 1; data-model.md § The standalone's year
document (the id bullets).

**Deliverables**
- `app/core/logic/ids.js`: `checkStudentId(id)` and `checkAssignmentId(id)`. Each returns `ok`, or a named
  reason: `empty`, `too_long` (over 24 or 12 bytes), `bad_character` naming the character. The alphabet is
  `A–Z a–z 0–9 - _ .`, ASCII only.
- `app/shell/ids.js`: `randomStudentCode(taken)`, 6 characters from `23456789ABCDEFGHJKMNPQRSTUVWXYZ`
  drawn with `crypto.getRandomValues`, redrawn on a clash with `taken`; and `findCollisions(ids)`.
- Node tests for both: every reason, the 24- and 12-byte edges, a non-ASCII letter, a forced clash, and
  10,000 draws that are all valid and unique.

**Out of scope** — any screen.

**Acceptance**
- [x] `node tools/test.mjs` runs the id tests and passes.
- [x] Every id example in qr-spec.md and data-model.md (`K7M3QX`, `s_0a9z8y7x6w`, `a_k3j9x0q2mz`) passes,
      and `2026|0042`, `Joy Adeyemi` and a 25-byte id each fail with the right reason.
- [x] `check-core.mjs` passes: `ids.js` in the core uses nothing outside the core.

**Traps** — `Math.random` is not for ids. And never "clean up" an id (trim, upper-case, strip a character)
to make it valid: an id typed by a teacher that is silently changed no longer matches what she typed, or
what is already printed. Refuse it, by name.

---

## WO-1.9 — CSV import and the Roster screen

**Ship** 1 · **Status** ✅ DONE — 2026-12-14 · **Size** L · 🚩 · **Depends on** WO-1.5, WO-1.7, WO-1.8
**Closes roadmap** Phase 1 → "**CSV import**: columns matched on their headers and the match shown on
screen…" and "Never a default roster: with nothing imported, the app says so and offers the import…"

**Why it exists.** The CSV is the standalone's roster source (DESIGN.md § The standalone's roster). A wrong
column guess puts a name on the wrong sheet, so the match is shown before anything is saved (rubricPrint §8,
§6: the app proposes, a person confirms). And a missing roster must say so: rubricPrint §16 found that a
real class split against a sample roster fails silently and looks like a scanner fault.

**Reference:** rubricPrint §8, §15, §16, §21 and its CSV reader; Planbook's `src/roster-import.js` for a
quote-aware parser and the confirm-before-save flow; the mockup's Roster screen.

**Deliverables**
- `app/shell/csv.js`: a quote-aware parser (`"Adeyemi, Joy"` is one field; doubled quotes; CRLF and LF;
  a UTF-8 byte-order mark). Pure, with Node tests.
- Header matching for first name, last name, a single full-name column (`Last, First`), class, student id
  and folder (a link or an id; the folder id is extracted from a link). **The match is shown on screen**,
  each column against what it was read as, and the teacher can change any match before saving.
- A class column, or **one class per file** (the teacher names the class).
- Ids by data-model.md's preference: the CSV's id column when present, checked by WO-1.8's rules.
  Otherwise **random codes, generated as a confirmed act**: the screen says how many will be made and why,
  and nothing is minted until the teacher confirms. `idFrom` recorded on every student.
- Refusals by name, and **nothing saved** on any of them: an id that fails qr-spec § 1, ids that clash
  within the file or with the year (`roster_id_collision`), a row with no name.
- The **Roster screen**: classes as tabs, students in a table with name, id, folder (or "no folder yet")
  and how the id was set.
- **Never a default roster**: with nothing imported, every screen says so and offers the import. There is
  no sample class in the app. *(Phase 8's practice class is a file the teacher imports deliberately.)*
- Fictional fixtures in `data/samples/`, never a real roster (CLAUDE.md § Student data).

**Out of scope** — re-importing over an existing class (WO-1.11), editing an id (WO-1.10), Drive folders
(Phase 2: the folder column only stores what the file holds).

**Acceptance**
- [x] Node tests: quotes, commas in names, CRLF, a byte-order mark, an empty trailing line, a missing column.
- [x] Each header variant in the fixtures is matched, and the match is on screen before anything is saved.
- [x] A file without an id column shows the count of codes to be generated, and mints them only on confirm.
- [x] Each refusal above leaves the year document unchanged, and the message names the row and the id.
- [x] With nothing imported, the app says so on every screen and offers the import.
- [x] A folder link in the CSV is stored as its folder id; a malformed one is named, not stored.

**Traps** — Don't guess a column silently, even a "certain" one: show every match. And don't let the
importer invent sequential ids, as rubricPrint's once did with `1001 + i`: two sections then number
themselves from 1001 (rubricPrint §15, §21).

---

## WO-1.10 — An id typed by hand, locked at first print

**Ship** 1 · **Status** ✅ DONE — 2026-12-14 · **Size** S · 🚩 · **Depends on** WO-1.9
**Closes roadmap** Phase 1 → "🚩 **Student ids**: the app's own codes, never school-issued…"

**Why it exists.** The owner's rule (2026-12-13): Planbook or the CSV first, then a random code, and the
teacher may override any of them by hand. **Until the first print.** After that the id is on paper, and a
changed id would make that sheet unreadable (rubricPrint §21).

**Deliverables**
- On the Roster screen, edit a student's id: checked by WO-1.8's rules and against every id in the year,
  saved with `idFrom: "manual"`.
- **Locked once printed**: a student with any copy in the `portfolios` block's `prints` cannot be edited,
  and the field says why. *(No prints exist until Phase 3, so the test writes one through the store.)*
- Overriding a Planbook `s_…` id warns that the student will no longer reconcile with Planbook
  (core-contract.md decision 3).

**Acceptance**
- [x] An edited id that passes the rules is saved, with `idFrom: "manual"`.
- [x] An invalid or clashing id is refused by name and nothing is saved.
- [x] With a print record holding that student, the id cannot be edited, and the screen says it is
      already on paper.
- [x] Editing a Planbook id shows the warning before saving.

---

## WO-1.11 — Re-import reconciles on ids

**Ship** 1 · **Status** ✅ DONE — 2026-12-14 · **Size** M · 🚩 · **Depends on** WO-1.9
**Closes roadmap** Phase 1 → "🚩 **Re-import reconciles on ids**: same id is the same student…"

**Why it exists.** Rosters change during the year. A printed sheet may still come back for a student who
has left the class, so a student is never deleted. Missing ids are named and kept, or their returned work
becomes `unknown_student` (rubricPrint §20, §21).

**Deliverables**
- Importing a CSV into a class that exists **proposes** the reconciliation before saving: same id, same
  student (a name change is shown); new ids added; ids missing from the file are **named and kept**, taken
  off the class roster but never out of `students`.
- **A file with no id column cannot reconcile on ids.** Say so, and never match by name silently. Matching
  by name may be offered as a proposal the teacher confirms row by row, or refused. Decide which while
  building it, and record the decision here.
- Generated ids are never regenerated for a student who already has one.
- **One rule decides whether two class names are the same**, ignoring case, and every place that compares
  class names uses it *(added 2026-12-14: WO-1.9's verifier found names grouped by exact case at
  `roster-csv.js:396-402` and compared ignoring case in `classKey`, so `Period 1` and `period 1` in one file
  made two classes that a later import could not name)*.

*Decided 2026-12-14, while building it: matching by name is **refused**, not offered.* A file with no id
column over a class that has students is refused (`reimport_no_id_column`), and so is a row with an empty id
cell (`reimport_row_no_id`), each naming the class and the rows, with nothing saved and no code drawn. No
name match is proposed, even row by row: two students can share a name, and a confirmation the teacher
clicks through on a long list is the silent match by another route. This is rubricPrint's rule (`year.js`
`reconcile()`, §20, §21): the id is the only thing to match on. The way out is the file with its ids, which
the Roster screen shows. A class with no students yet has nobody to match, so a blank id there gets a new
code, as in a first import.

**Acceptance**
- [x] Fixture pair (before and after): an added student, a removed student and a renamed student are each
      shown before saving, and handled as above after.
- [x] A removed student stays in `students` with their id and folder, off the class roster.
- [x] No existing student's id changes on any re-import.
- [x] A no-id-column re-import over a class with generated ids does not mint a second set.
- [x] A file with `Period 1` and `period 1` makes one class, and a re-import naming either finds it.

**Traps** — rubricPrint §21: a blank-id CSV re-imported unchanged would mint a second set of ids for the
same children, with sheets already printed under the first. That is the failure this work order exists for.

---

## WO-1.12 — Import from a Planbook year backup

**Ship** 1 · **Status** ✅ DONE — 2026-12-14 · **Size** M · **Depends on** WO-1.11
**Closes roadmap** Phase 1 → "**Planbook year backup, the second import route**…"

**Why it exists.** It keeps Planbook's `s_…` ids, so a teacher who later moves a class to the module
reconciles instead of starting over (DESIGN.md § The standalone's roster). A Planbook backup also carries
IEP/504, medical and guardian data, which **must never enter the standalone's store** (rubricPrint §18).

**Reference:** rubricPrint §18 and §27 and its Planbook reader; the fictional sample at
`c:\dev\hwg-rubricPrint\data\planbook-sample-backup.json`; Planbook's `docs/data-model.md`.

**Deliverables**
- Recognise a Planbook backup by its shape (rubricPrint's detection order: our own format first).
- Offer its non-archived classes; import the chosen ones through WO-1.11's reconcile path.
- **Copy field by field, only**: class id and name; student id, first and last name, with `idFrom:
  "planbook"`. Never a spread or a deep copy of a Planbook student.
- A roster id with no matching student is refused by name.

**Acceptance**
- [x] The fictional sample imports, and its classes and students appear with their `s_…` ids.
- [x] **After import, the year document contains none of the sample's sensitive fields**: no `supports`,
      `guardians`, `medical`, `email`, `phone` or `notes` anywhere. Checked by a test that searches the
      saved JSON, not by reading the code.
- [x] A roster id with no student is refused with the id named, and nothing is saved.
- [x] Re-importing the same backup reconciles (WO-1.11) and changes nothing.

**Traps** — A Planbook backup is also a year document with `schemaVersion`, `year`, `classes` and
`students`, so it can pass a loose check for our own format. Detect our own format first, by `docId` and the
absence of Planbook-only keys (rubricPrint §26's detection-order lesson).

---

## WO-1.13 — A + for a new class, filled by import or by hand

**Ship** 1 · **Status** ✅ DONE — 2026-12-14 · **Size** M · **Depends on** WO-1.11
**Closes roadmap** Phase 1 → "**A class made by hand**…"
*(Added 2026-12-14, the owner's call. Runs after WO-1.12, and is a Dec 23 deferral candidate: see
§ Running order.)*

**Why it exists.** In WO-1.9 a class exists only because a CSV named it. A teacher starting the year thinks
the other way round, as Planbook has her do: make the class, then fill it. Filling it by hand also covers a
small class, or one with no spreadsheet to export. **Until the class's first print** it can be filled by
import, by hand, or both. After that, adding a student is Phase 6's work ("Add a student to a class already
printed for"), because a late student has to fit around sheets already out.

**Reference:** Planbook's add-class control in its class tabs (`src/`, on GitHub), the mockup's class tabs,
WO-1.9's import (`app/shell/roster-csv.js`, `roster.js`), and data-model.md § The standalone's year document.

**Deliverables**
- **A + at the end of the class tabs** opens a small dialog: the class name, required. A name already in
  the year is refused, **ignoring case**, by WO-1.11's class-name rule. Saving makes an **empty class**,
  `roster: []`, and opens its Roster screen.
- **An empty class's Roster screen** says it has no students yet and offers both **Import a class list…**
  and **Add a student…**. The other screens of that class say the same and offer the same two.
- **Import into this class.** The class is fixed to the one she is in: a class column in the file is shown
  as not imported, and every row goes into this class. Everything else is WO-1.9 as it stands: the column
  check on screen, the refusals by row and id, the count of codes, made only on confirm, and nothing saved
  before it. WO-1.9's `class_exists` refusal does not apply to the class she is importing into.
- **Add a student.** A dialog with first name and last name (both required), an id (optional: blank means
  a random code, made on save, `idFrom: "random"`; typed means `idFrom: "manual"`, checked by WO-1.8's
  rules and against every id in the year) and a folder link or id (optional, read by WO-1.9's
  `folderFrom`, a malformed one named and not stored). One save per student.
- **Import and add, mixed.** A class that has students and no print may take either again. Adding by hand
  works as above. An import into it is **WO-1.11's re-import**, whose proposal names every student missing
  from the file before anything is saved, so a student added by hand is never taken off the roster without
  the teacher seeing it first.
- **The line is the class's first print.** Once any student of the class is in the `portfolios` block's
  `prints`, *Add a student…* is not offered and the screen says adding to a class already printed for comes
  later. *(No prints exist until Phase 3; the test writes one through the store.)*
- **Delete an empty class**: a class with no students and no prints can be deleted, after a confirmation
  naming it. A class with any student cannot, and is not offered the button. Renaming is not in scope.
- Nothing here invents a student: the + makes no one, so "never a default roster" still holds, and a year
  with only empty classes still shows each screen's empty state.

**Acceptance**
- [x] The + makes an empty class with the typed name; a name already in the year, in any letter case, is
      refused by name and nothing is saved.
- [x] A CSV imported into an empty class lands every row in that class, a class column in the file
      notwithstanding, with the column check shown before anything is saved.
- [x] A student added by hand with no id gets one random code on save; with an id, it is checked by
      WO-1.8's rules and against the year, and a bad or clashing id is refused by name with nothing saved.
- [x] Import and add mix in one class before its first print: a student added by hand to an imported class
      is kept, and a later import into that class names the hand-added student in WO-1.11's proposal
      before saving.
- [x] With a print record for a student of the class, *Add a student…* is not offered and the screen says
      why.
- [x] An empty class can be deleted after a confirmation; a class with a student cannot.
- [x] Node tests for the + name check, the add-student checks and the import into a fixed class;
      `node tools/test.mjs` passes.

**Traps** — The + compares class names with WO-1.11's rule, never a second copy of it: two rules for "the
same class" is the bug WO-1.9's verifier found. And adding by hand never matches by name: two students
called the same thing are two students.

---

## WO-1.14 — Corrections from the WO-1.10 and WO-1.11 verdicts

**Ship** 1 · **Status** ✅ DONE — 2026-12-14 · **Size** S · **Depends on** WO-1.11
**Closes roadmap** (no box)
*(Added 2026-12-14, the owner's call, from WO-1.11's verdict. Runs next, ahead of WO-1.12: both defects
are in code already on `main`.)*

**Why it exists.** WO-1.11's implementer and verifier each found two defects in earlier work orders,
outside WO-1.11's scope (`.claude/dispatch/WO-1.11-verdict.md`).

1. **Two elements share `id="rosterIdTitle"`** in `app/index.html`: the Ids card's title in the import
   dialog (`:385`, WO-1.9) and the Edit-id dialog's heading (`:425`, WO-1.10). `getElementById` returns the
   first, the import card. So `openIdEdit` (`app/shell/roster.js:756`) writes "Edit id" or "This id is on
   paper" into the **import** dialog's card, and never sets the Edit-id heading. The Edit-id dialog's
   `aria-labelledby` points a screen reader at the wrong element.
2. **WO-1.9's `id_not_encodable` message** (`app/shell/roster-csv.js:403-405`) says "or leave the cell empty
   for a new code". Since WO-1.11, a row with an empty id cell for a class that already has students is
   refused (`reimport_row_no_id`). Following the advice there leads to a second refusal.

**Deliverables**
- Every `id` in `app/index.html` is unique. The import dialog's Ids card gets its own id. `roster.js` reads
  it through a named constant, like the others at `:58-66`, and `ID_TITLE_ID` names only the Edit-id
  heading.
- The `id_not_encodable` message for an import row offers "leave the cell empty for a new code" only when
  that row's class would get one: a new class, or one with no students. That uses the same test as
  WO-1.11's `canMint`, not a second copy of it. For a class with students, it says to fix the id in the
  spreadsheet, because that class matches on ids and an empty cell is refused.
- A test that fails if any `id` appears twice in `app/index.html`, so the next duplicate is caught by
  `node tools/test.mjs`, not by a verifier.
- Shell cache version bumped.

**Out of scope** — the other notes in WO-1.11's verdict: a no-id file that also renames the class
(settle with WO-1.13), `canMint` and empty classes (WO-1.13), and the lost import on reload within the
store's 800 ms save delay (WO-1.6's store, not yet investigated). Any message other than
`id_not_encodable`'s import wording. `roster-id-edit.js`'s own `id_not_encodable` message is correct as it
stands.

**Acceptance**
- [x] No `id` appears twice in `app/index.html`, and a Node test fails if one does.
- [x] Opening Edit id sets the Edit-id dialog's own heading ("Edit id", or "This id is on paper" for a
      locked student), and its `aria-labelledby` names that heading. The import dialog's Ids card is
      untouched by it.
- [x] An import with a bad id in a row for a class that has students is refused with a message that does
      not suggest leaving the cell empty. The same bad id in a row for a new class still offers it.
- [x] `node tools/test.mjs` passes, and the conformance check shows no new violation.

**Traps** — Don't rename the Edit-id heading's id and leave the card's. `roster.js:400` reads the card by
the literal `'rosterIdTitle'`, and both readers must move together. Don't fork the "would this row get a
new code" rule into the message: ask the planner the same question the refusal does.

---

## WO-1.15 — Corrections from the Phase 1 review: the roster

**Ship** 1 · **Status** ✅ DONE — 2026-12-15 · **Size** M · 🚩 · **Depends on** WO-1.14
**Closes roadmap** (no box)
*(Added 2026-12-14, the owner's call, from the Phase 1 code review held before closing the phase. Runs
first of the three review work orders: its first item puts one student on another's record.)*

**Why it exists.** The review found two ways for a class list to put the wrong student on a record, and
one way for a file to lose students without saying so. Each was reproduced against the real modules.

1. **A CSV id that belongs to another student joins and renames that student.**
   `roster-reconcile.js:86-97` treats any id already in the year as the same student (`joins`), and a
   different name as a rename. `roster-csv.js:526` skips the year-wide `roster_id_collision` check for any
   class already in the year (`if (g && g.existing) continue;`), and since WO-1.13 that includes an empty
   class made with +.
   - Example: Period 1 has Joy Adeyemi, id `1`, folder F_JOY. The teacher makes an empty Period 2 with +
     and imports `No.,Last Name,First Name` / `1,Smith,Bob` into it. The `No.` header is proposed as the
     id (`roster-csv.js:104` accepts `number|no.`).
   - The plan is `ready: true`. Joy's record becomes "Smith, Bob", keeps F_JOY and sits on both rosters.
     Bob's work would file into Joy's folder. The screen shows only a "Joins" badge and a "Name change"
     badge.
   - The same file into a *new* class is refused with `roster_id_collision`. This is rubricPrint §15/§21's
     `1001+i` trap, getting in by the + route.
2. **An unclosed quote swallows the rest of the file.** `csv.js:37-59` never checks for still being inside
   quotes at the end of the file. For example, `ID,Name` / `A1,"Smith, Bob` / `A2,"Jones, Ann"` is read as
   one row whose name holds a line break. A2 and every row after it vanish: on a first import silently, and
   on a re-import they show up as "removed". The broken name would be stamped on a cover sheet.
3. **A cancelled file read lands in the next import dialog.** `roster.js:331-355` (`handleImportFile`)
   awaits `file.text()` and never checks that the same dialog is still open. If the teacher cancels while a
   large Planbook backup is read, then opens another import, the late read fills the new dialog with a file
   she never chose there.
4. **A hand-edited id breaks the next re-import with no warning.** Say CSV student `1001` is edited by hand
   to `K7M3QX` (WO-1.10, `idFrom: "manual"`), and the original CSV is imported again. `1001` comes in as a
   new student with no folder, and `K7M3QX` is taken off the roster. That is one child with two records,
   shown only as one add and one removal.
5. **A Planbook backup with one class id twice** fills one class with the other's students
   (`roster-planbook.js:256-309`, `:339-342`). Planbook doesn't write such a file. A hand-edited or damaged
   one does.

**Deliverables**
- **In a CSV import, a join whose name differs is refused.** The refusal code is `joins_other_name`. It
  names both people: the row's name, and the name and classes of the student who already has the id. It
  tells the teacher to give this row its own id or leave the cell empty for a new code.
  - This holds for an empty class made with + as well as for one with students.
  - A join with the same name is still allowed: one student, two classes.
  - A rename of a student already on *this* class's roster (`same` plus `rename`, WO-1.11) is still
    allowed.
- **The id column rule no longer accepts `No.` or `Number`** (`roster-csv.js:104`). A list's row-number
  column is not an id, and that header is what made item 1 easy to hit. `ID`, `Student ID`, `Student
  Number` and `Code` still match. Check the rule against the fixtures in
  `tools/tests/roster-csv.test.mjs` before narrowing it.
- **`parseCsv` reports an unclosed quote.** It gives the row the quote opened on, and `readCsvFile` refuses
  the file with a message naming that row.
- **A name cell holding a line break is refused**, with the row named, for any file that gets past the
  parser.
- **`handleImportFile` does nothing if its dialog has closed or been reopened since the read began.**
  `openImport` bumps a counter; the handler remembers it before the await and compares it after.
- **A re-import warns on a probable hand-edited id.** When a re-import would add a new id and take off the
  roster a student with `idFrom: "manual"` and the same name, the check view says so for that pair, before
  anything is saved. It names the edited id and the file's id. A warning, not a refusal: the teacher may
  mean it.
- **A Planbook backup with a class id more than once is refused** (`class_id_twice`), naming the classes.
- A test for each item above. The join tests use **different** names: the existing ones
  (`roster-reconcile.test.mjs:350`, `roster-planbook.test.mjs:336`) use the same name, which is why the
  hole went unseen.
- Shell cache version bumped.

**Out of scope**
- **Planbook joins.** A Planbook backup's ids are Planbook's own, and a different name on one of them is a
  real rename made in Planbook. Planbook keeps today's behaviour.
- **Recording an old id on the student** (an `idWas` field). That is a data-model change; the warning
  above is enough for now.
- **The review's other roster nits.** These are: splitting a name with no comma at the last space, spaces
  inside a class name not being folded, the new-class clash check looking only at `students` and not at
  roster entries without a record, and semicolon- or tab-separated files being refused without naming the
  separator.

**Acceptance**
- [x] The review's example (an empty Period 2 made with +, a file whose row gives Joy's id with Bob's name)
      is refused with `joins_other_name`, and Joy's record, rosters and folder are unchanged. The same with
      Period 2 holding students.
- [x] A CSV row with an existing student's id **and** name still joins that student to the class.
- [x] A file whose id header is `No.` gets no id column proposed. A file whose header is `Student ID`
      still does.
- [x] A file with an unclosed quote is refused, naming the row it opened on, and nothing is imported.
- [x] A name holding a line break is refused, naming the row.
- [x] 🙋 Picking a large Planbook backup, cancelling during the read, then opening a class's import: the
      second dialog shows its own choose view, and nothing is announced about the first file.
- [x] Re-importing the original CSV after a hand id edit shows the warning that names both ids.
- [x] A Planbook backup with a repeated class id is refused with `class_id_twice`.
- [x] `node tools/test.mjs` passes, and the conformance check shows no new violation.

**Traps**
- Don't put the name check in `planReconcile` alone. Both importers call it (`roster-planbook.js:305`,
  `:341`), and Planbook joins must keep working. Pass the choice in, or refuse in `roster-csv.js` where
  `g.existing` is known.
- Compare names the way a rename is detected today (`roster-reconcile.js:89-91`), not with a looser test:
  a refusal and a "Name change" badge must not disagree about the same row.
- Don't drop the year-wide collision skip for existing classes wholesale. The same id with the same name in
  another class is a legitimate join.

---

## WO-1.16 — Corrections from the Phase 1 review: the store

**Ship** 1 · **Status** ✅ DONE — 2026-12-14 · **Size** M · 🚩 · **Depends on** WO-1.14
**Closes roadmap** (no box)
*(Added 2026-12-14, the owner's call, from the Phase 1 code review. Can run alongside WO-1.15: no file in
common. The owner chose one editing window over refuse-and-reload the same day, because a refusal comes
only after the teacher has made a change it then throws away.)*

**Why it exists.** The review found that the record can be lost without the chip going red.

1. **Two open windows overwrite each other.** Each window loads the year once and later writes its whole
   copy (`store.js:142-185`, `:432-449`). Nothing compares `rev` with what is stored, and nothing in `app/`
   uses BroadcastChannel, `navigator.locks` or `storage` events.
   - Example: the installed app and a forgotten browser tab both have 2026-2027 open. Window A imports a
     class and saves. Window B renames a class and saves its own older copy over A's.
   - The import is gone, the chip says "✓ Saved", and both copies carry the same `rev`, so the loss can't
     even be detected afterwards. In Phase 5 the same thing would lose filing records.
2. **The browser is never asked to keep the storage.** Nothing calls `navigator.storage.persist()`. The
   eviction warning (`backup-file.js:15-18`) names the risk, but the store does nothing about it.
3. **An edit made while a year switches or a backup restores is dropped.** `openYear` (`store.js:219-225`)
   awaits `leaveCurrent()` and `backend.get()`, then sets `dirty = false`, which throws away an `update()`
   made in between. `restore` and `createYear` have the same window. The dialogs make this unlikely today;
   nothing enforces it.
4. **No warning on closing with unsaved changes.** If the chip is red (storage full) and the teacher closes
   the tab, the last change is gone without a prompt. Only `visibilitychange` and `pagehide` flush.
5. **A restore skips the id checks.** `parseBackup` (`backup-file.js:235-247`) accepts duplicate student
   ids and ids that fail `checkStudentId` (qr-spec § 1). It also keeps any extra fields inside a student
   record. data-model.md requires the id checks "on import and on manual entry", and a restore is a third
   way in.

**Deliverables**
- **Only one window edits at a time.** The editing window holds one Web Locks lock
  (`navigator.locks.request`) for the whole app, not one per year: switching years, starting a year and
  restoring all write.
  - The first window to open takes the lock and edits as today.
  - A window that can't get the lock opens **read-only**. The store refuses `update()`, `createYear` and
    `restore` there with a named error. The screens disable every control that would write: import, +,
    add student, edit id, delete, new year, restore. A banner says: *"This year is open in another
    window. Edit here instead?"* Exact wording follows design/RULES.md.
  - **Edit here instead** asks the editing window, over a BroadcastChannel, to let go. That window flushes,
    goes read-only with the same banner, and releases the lock. The asking window then gets the lock,
    reloads the year from storage, and becomes the editor.
  - If the editing window doesn't answer within a few seconds (frozen in the background, or crashed), the
    banner offers **Edit here anyway**. That takes the lock with `steal: true`, and the backstop below
    stops the old window's writes.
  - When the editing window closes, its lock is freed. A read-only window takes it, reloads, and becomes
    the editor without the teacher doing anything.
  - A read-only window redraws when the editing window saves (a BroadcastChannel message after each landed
    write), so what it shows is never older than the store.
- **Backstop: a write never overwrites a newer copy.** Inside `put()`'s readwrite transaction, read the
  stored record first. If its `rev` isn't the one this window last loaded or wrote, abort with a named
  error. The chip goes red, saying another window changed this year, and the window drops to read-only.
  This catches anything that gets past the lock: a stolen lock, a browser without Web Locks, or an older
  version of the app still open during an update.
- **`navigator.storage.persist()` is called once after boot.** Settings shows, next to the backup line,
  whether the storage is kept or best-effort, worded per design/RULES.md.
- **`update()` throws while a year is switching or a backup is restoring**, with a message naming the
  switch. Nothing is silently dropped.
- **A `beforeunload` handler asks before closing** when `store.hasUnsaved()` is true.
- **A restore refuses a file with duplicate student ids, or ids that fail `checkStudentId`.** It is
  refused as `shape`, naming the id, and the open year is left as it was. Fields inside a student record
  that data-model.md doesn't name are dropped, and the restore confirmation says how many were removed.
- **Tests** for each, using a fake backend whose `put()` can be held open, and fakes for the lock and the
  channel. These also cover the save-loop paths no test reaches today: an edit while a write is in flight,
  a timer firing during a write, `flush()` during a write, and an edit during the retry wait
  (`store.test.mjs:74-77` resolves at once).
- **Shell cache version bumped.**

**Out of scope**
- **Letting the core wait for a write to land.** A filing record must be durable as the upload lands
  (data-model.md § Filings), and `core.update()` only starts the debounce. That needs a core-contract
  amendment, and it belongs with Phase 5's "Record each filing" box (a note is left there).
- **Merging two windows' changes.** Only one window ever edits, so there is nothing to merge.
- **The review's store nits.** These are: `newId` accepting a prefix that makes a 13-byte assignment id,
  `sw.js` not falling back to the network when Cache Storage fails, the fallback uuid without dashes, and
  `core.update` creating `portfolios: {}` before `fn` runs.

**Acceptance**
- [x] 🙋 With the app open, a second tab opens read-only: the banner shows, and every writing control is
      disabled.
- [x] 🙋 **Edit here instead** in the second tab: the first tab saves, goes read-only and shows the
      banner. The second tab loads that save and can edit. An import made in the first tab just before is
      still there.
- [x] 🙋 Closing the editing tab lets the read-only tab become the editor by itself, holding the latest
      save.
- [x] 🙋 A read-only tab shows a change saved in the editing tab without a reload.
- [x] 🙋 On the iPad: the installed app and a Safari tab on the same device behave as above, including a
      takeover from a tab left in the background.
- [x] A test steals the lock while the old editor has a write pending. The old editor's write is refused
      by the `rev` check, and the stored copy is the new editor's.
- [x] `update()`, `createYear` and `restore` in a read-only window throw a named error and write nothing.
- [x] `navigator.storage.persist()` is called once at boot, and Settings shows the result.
- [x] An `update()` during `openYear`, `createYear` or `restore` throws a named error; a test holds
      `backend.get()` open to prove it.
- [x] 🙋 Closing the tab with the chip red asks first; with nothing unsaved it doesn't.
- [x] A backup with two students sharing an id, or an id holding a space, is refused, and the open year is
      unchanged. A backup with an extra field inside a student restores without that field.
- [x] The four in-flight save paths each have a test.
- [x] `node tools/test.mjs` passes, and the conformance check shows no new violation.

**Traps**
- **Takeover is asked for, not taken.** A `steal: true` straight away leaves the old window's pending save
  landing after the new window has loaded, and only the backstop stops it. Ask first, and steal only when
  no answer comes.
- **The new editor reloads from storage after it gets the lock**, never trusting the copy it read while
  read-only. The old editor's last flush lands between the two.
- **iPad Safari freezes background tabs.** A frozen editor can't answer the takeover request, which is why
  **Edit here anyway** exists. Check too whether a page in the back-forward cache keeps its lock. Prove it
  on the device, not in desktop Chrome.
- **The `rev` check:**
  - `writeCurrent` bumps `rev` **before** `put()` (`store.js:146`), so the stored record should hold
    `doc.rev - 1`, not `doc.rev`. A retry is the same save and must pass the same check.
  - A newly created year has no stored record yet. A missing record is not a conflict for `createYear`'s
    first write, but it is one for any other write: the year was deleted elsewhere.
  - Read and write in **one** transaction. A `get()` in its own transaction followed by a `put()` leaves
    open the gap the check is meant to close.
  - Restore writes a new `rev` (max + 1). A read-only window must treat that as a change like any other
    save.
- **Keep the lock and the channel testable in Node.** Put them behind the store's injected dependencies, as
  the timers are, so the tests in Node can fake them.

---

## WO-1.17 — Corrections from the Phase 1 review: the checks and tools

**Ship** 1 · **Status** ✅ DONE — 2026-12-15 · **Size** S · **Depends on** WO-1.14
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
- [x] Each escape in item 1, put in a scratch `core/logic/` file, fails `tools/check-core.mjs`, and
      `check-core.test.mjs` holds each case.
- [x] Each form in item 2 is matched by the sink list, with a fixture for each.
- [x] `curl http://localhost:5178/%E0` returns 400, and the server still answers the next request.
- [x] `_headers` and DESIGN.md state the Google-host limit.
- [x] `app/_redirects` sends `/spike/*` to `/`, and a test reads the file and fails if that rule goes.
- [x] 🙋 After deploying, `https://portfolios.hwgteach.com/spike/` and `/spike/csp/` land on the app.
      `http://localhost:5178/spike/` still serves the folder-access test.
- [x] Changing one byte of a vendored file fails `node tools/test.mjs`.
- [x] `node tools/test.mjs` passes on `main` as it stands with these changes; nothing in `app/` is newly
      refused.

**Traps**
- Don't ban `open` or `location` as property names (`doc.location`, `dialog.open`). Ban them as bare
  identifiers or as properties of a global object, the way `LIBRARY_GLOBALS` is handled
  (`check-core.mjs:32-35`).
- A broader sink regex will hit the comments and strings in `app/` that explain the rule. Fix that with the
  test's own allow-list and its reasons, not by loosening the regex.

---

## WO-1.18 — Corrections from the style-book review

**Ship** 1 · **Status** 🔍 AWAITING VERDICT — 2026-12-15 · **Size** M · **Depends on** WO-1.17
**Closes roadmap** (no box)
*(Added 2026-12-15, the owner's call, from a read of `app/` against `design/RULES.md` after Phase 1
closed. The conformance auditor passes, but it reads only `.html` and `.css` and only what a script can
check: nothing the shell's JavaScript builds, and no rule that needs judgement. The owner saw the first
two items on the live site.)*

**Why it exists.**

1. **The install banner has lost its styling on the live site.** `app/shell/shell.css:158` starts the
   install banner's comment with no `/*`. WO-1.16 (03afa48) put the read-only strip's CSS between the
   BANNERS heading's `/*` and that comment's body. The browser reads lines 158-166 as one invalid
   selector and drops the whole `.install-banner { … }` rule: no gold wash, no bottom rule, no padding,
   default text colour. Its nested rules (`-text`, `-btn`, `p + p`) still apply, so the button looks
   right and hides the fault. Neither the auditor nor `node tools/test.mjs` parses the CSS.
2. **The settings icon is not the style book's gear.** `app/index.html:61` draws 4 spokes
   (`M12 1v6m0 10v6M1 12h6m10 0h6`), copied from the book's on-dark specimen
   (`design/style-guide.html:2137`). The header specimen the app's `.hdr-icon-btn` belongs to
   (`style-guide.html:787-789`) draws 8.
3. **The warnings inside dialogs are four made-up boxes.** The style book has no in-dialog caution
   component, and the app has improvised one each time:
   - `.backup-notice` (Settings, "What is in the file"; `index.html:309`, `shell.css:374`);
   - `.import-notes` (folder notes, "taken off the roster", the hand-typed id; `roster.js:553, 697, 718`);
   - `.import-refusals` (`roster.js:548, 969`; red wash, no border);
   - `.id-warning` (`index.html:566`, `roster.js:1168`).
   They have a border all round, where the book's banners have a wash and a 1px bar. The Planbook-backup
   year warning (`roster.js:950`) is not boxed at all: an inline ⚠ in a grey paragraph.
4. **`.id-warning`'s text is grey on gold** (ACCENT-06). `shell.css:536-537` sets `#8a6d1a`, but the
   element is a `<p>` in `.modal-body`, and `.modal-body p` (`shell.css:352`) is more specific. On screen
   it is `#6b7a8d` at 13px.
5. **Smaller deviations, each against a MUST:**
   - SHAPE-03: `.screen-nav-btn.active` (`shell.css:247-250`) has `box-shadow: 0 1px 3px rgba(0,0,0,0.10)`,
     a fifth shadow.
   - COLOR-05: `.hdr-year-btn` (`shell.css:95`) uses `rgba(255,255,255,0.85)` for text; the rule allows
     `#fff` or 0.5-0.6.
   - The touch pass and the 640px block lack the specimen's `.row` and `.panel-title p` lines
     (`style-guide.html:707, 709`): `.row { padding: 12px 20px; min-height: 56px }` and
     `.panel-title p { font-size: 13px }` on touch, and `.row { padding: 9px 14px }` at 640px.
   - VOICE-06: "It comes back in three days" (`install-banner.js:77`) and "It takes one click"
     (`index.html:127`).
   - `.modal-close` (`shell.css:344-348`) is 13px and bold; the specimen (`style-guide.html:395`) is
     14px at normal weight.
6. **Emoji outside the rules.**
   - VOICE-02 (emoji are signposts in chrome and banners, never decorating body text): 📋 in the id
     hint (`roster.js:1165`) and the printed-for note (`class-fill.js:201`), and the inline ⚠ at
     `roster.js:950`.
   - CHIP-02 (a chip's glyph is one of ⏳ ✓ ✕ ↻ ⚠, or a word): `＋` and `✎` in the reconcile badges
     (`roster.js:624-634`) and the import list (`roster.js:881-914`), and 📋 in the "On paper" badge
     (`roster.js:242`).
   - ICON-03: none of these glyphs is `aria-hidden`, so a screen reader reads "clipboard" and "pencil".

**Deliverables**
- **The install banner is styled again.** Restore the `/*` at `shell.css:158`.
- **A test parses the CSS** (`tools/tests/css.test.mjs`, or a check inside an existing test) and fails on
  a comment left open or closed twice, and on a selector that is not a selector, such as prose left
  outside a comment. Run it over every `.css` file in `app/` (not `app/vendor/`, not `app/spike/`). It
  fails against `shell.css` as it is on `main`.
- **The 8-spoke gear** from `style-guide.html:787-789` in the settings button. *Corrected 2026-12-15 by
  the owner after the iPad check: that path draws a sun; the button draws Planbook's toothed cog instead.*
- **One in-dialog caution component**, `.pf-callout`, replacing `.backup-notice`, `.import-notes`,
  `.import-refusals` and `.id-warning`:
  - two tones built from `tokens.json` alone: caution (wash `#fff8e6`, deep text `#8a6d1a`, bar
    `#c9a83f`) and danger (wash `#fdeaea`, deep text `#c0392b`, bar `#e74c3c`);
  - the bar is a 3px `border-left` in the tone's strong colour, and nothing else has a border;
  - padding and radius from the book's ladders; the radius kept off the barred side;
  - text in the deep tone, at a selector that beats `.modal-body p`, so item 4 cannot recur;
  - one ⚠ or ✕ signpost at the start, in its own `aria-hidden` span.
  The Planbook-backup year warning (`roster.js:950`) becomes a caution callout under the lead, not an
  inline ⚠.
- **Each item in 5 fixed** as stated there: drop the fifth shadow (the active tab keeps its white
  background); `.hdr-year-btn` text `#fff`; the specimen's `.row` and `.panel-title p` lines in the touch
  and 640px blocks; "3 days" and "1 click"; `.modal-close` 14px, normal weight.
- **The emoji in 6 fixed:**
  - no emoji in body text: the id hint and printed-for note lose their 📋;
  - each badge uses a glyph from CHIP-02's set, or its word alone (`New`, `Joins`, `Name change`,
    `Folder`, `On paper`);
  - every glyph left in a badge, banner or callout is in its own `aria-hidden="true"` span.
- **Item 3's component, and two things the app keeps, are written up for the style book** in a new
  `docs/style-book-proposals.md`, one section each, with the rule it would add or change:
  - the in-dialog callout (`.pf-callout`), as built here;
  - `.screen-nav`, Planbook's screen switcher, which the book does not have (ARCH-06, BTN-01);
  - `aria-current` on navigation tabs where STATE-04 says `aria-pressed` (`shell.js:75-78` gives the
    reason);
  - the book's on-dark icon specimen (`style-guide.html:2137`) drawing a different gear from its header
    specimen.
  Nothing in `design/` is edited: it is vendored from edu-style-guide and must match it.
- **The service worker's `CACHE` is bumped** (`sw.test.mjs` requires it for any shell change).
- **The app's own notes follow:** the comments in `shell.css` that describe the four old boxes, and the
  `app/shell/README.md` lines if any name them.

**Out of scope**
- Changing `design/` or edu-style-guide; this work order only writes the proposals.
- Renaming app-only classes to a `pf-` prefix (CODE-02); most are shared with Planbook. New classes
  this work order adds take the prefix.
- Replacing `.screen-nav` or `aria-current`; both are kept and proposed to the book.
- Showing "Add a student…" disabled instead of hidden after a class's first print (BTN-03); the reason
  is written at `class-fill.js:34-36`.
- A press transform on `.toggle-btn` and the file picker (MOTION-02); the book's specimen has none.
- Rewording the year list's empty state and `roster-hand.js:209` (VOICE-03, borderline).

**Acceptance**
- [ ] On localhost, with the app not installed, the install banner shows the gold wash, the 1px tint
      bottom rule, its padding and deep-gold text, matching `.backup-nag` beside it.
- [ ] The CSS test fails with the `/*` at `shell.css:158` removed again, naming the file and line, and
      passes with it restored.
- [ ] The settings button draws Planbook's toothed cog, the same path as Planbook's live settings button
      (corrected 2026-12-15 from the style book's 8-spoke path, which draws a sun).
- [ ] `.backup-notice`, `.import-notes`, `.import-refusals` and `.id-warning` appear nowhere in `app/`;
      every in-dialog warning and refusal is a `.pf-callout` with its tone's wash, 3px left bar and deep
      text. Checked in the browser for Settings, a CSV import with a folder note and a refusal, a
      re-import that takes a student off the roster, the Edit-id Planbook warning, and a Planbook backup
      of another year.
- [ ] The Edit-id Planbook warning's text computes to `#8a6d1a`, not `#6b7a8d`.
- [ ] Each item in 5 is fixed, and no `box-shadow` in `app/` is outside tokens.json's four (plus
      `selectedRowInset`).
- [ ] No body text in `app/` holds 📋 or an inline ⚠; no badge holds `＋`, `✎` or 📋; every remaining
      glyph in a badge, banner or callout is inside an `aria-hidden="true"` element.
- [ ] `docs/style-book-proposals.md` holds the four sections, each naming the rule it would add or change.
- [ ] `git diff --stat main -- design/` is empty.
- [ ] 🙋 On the iPad, after deploying: the install banner (in Safari, not installed) is gold and padded,
      and the Settings dialog's "What is in the file" callout shows its bar.
- [ ] `node tools/test.mjs` passes, and the conformance check shows no new violation.

**Traps**
- The bug in item 1 is invisible to a test that greps for class names: the selector text is there, inside
  the dropped rule. The test has to strip comments the way a browser does, then look at what is left.
- `.modal-body p` (`shell.css:352`) colours every paragraph in a dialog grey. A callout written as a
  `<p>` with one class loses to it; that is how item 4 happened.
- A glyph set with `textContent = '⚠ ' + words` cannot be hidden from a screen reader. Build the span.
- The badge glyphs feed `title` text and live-region announcements in places. Check that no announcement
  still says "plus New" or "clipboard".
- Don't edit `design/` to make a rule pass. If the book is wrong, that goes in the proposals.
