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

*WO-1.13 was added 2026-12-14 (the owner's call). It was first placed ahead of WO-1.10 and WO-1.11, then
moved last the same day: it has no 🚩, and a CSV import already brings in Ship 1's one class.*
*WO-1.14 was added 2026-12-14 (the owner's call), from WO-1.11's verdict, and runs next: it corrects
two defects already on `main`. It closes no roadmap box.*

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
