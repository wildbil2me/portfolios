# Changelog

Notable changes to Portfolios, newest first. The shape follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
as Planbook's does; versions will follow Semantic Versioning once there are any.

**Nothing has been released.** Everything goes under `## [Unreleased]` until the owner decides otherwise.
Entries are written as the work lands ([`plans/ROADMAP.md`](plans/ROADMAP.md) § Maintenance protocol,
step 4), one `### <what changed> — <date>` per entry, citing the work order that landed it.

## [Unreleased]

### File all refused sections again leaves the ⚠ Long ones to you — 2026-12-24

- WO-5.12: a section could be confirmed, refused by Google, and only then turn ⚠ Long, and **File all … refused sections
  again** sent it with no fresh look at its pages. It now leaves those out, and the number on it is the number it sends.
- The screen says how many are left, and each is sent by its own **File again**, in one tap.
- With no refused ⚠ Long section, nothing changes.
- While it leaves any out, the button says **File 3 refused sections again**, without “all”.
- Service worker cache v64.

### Confirm all ready leaves the ⚠ Long sections to you — 2026-12-24

- WO-4.16: a cover the reader missed can hide one student's pages inside another's section, marked only ⚠ Long. **Confirm all
  ready** no longer ticks those: the screen says how many are left, and each is confirmed on its own row after a look at its pages.
- A section that turns long after it was swept loses that tick, and the screen reader announcement says so.
- Long sections are still Ready, and a scan with none works as before.
- Service worker cache v62.

### Every filing has a report — 2026-12-24

- WO-5.9: the File screen lists every filing of a scan under **Filing reports**. Each says what was filed, for whom and in which
  folder; what Google refused; what stayed unresolved and why; the page totals; and the scan's name and SHA-256. The report opens as a
  filing ends, and past ones stay a tap away, those that filed nothing or were cut short included.
- **Download this report** saves it as a plain text file named by the filing's date alone. Students' names are inside it.
- A file that went to a folder other than the one the student has now is marked NOT.
- The scan is not kept: the report says to keep the paper and the scan until the filed copies are checked.
- Service worker cache v61.

### A scan chosen again picks up where it left off — 2026-12-24

- WO-5.8: what was filed from a scan is locked when the same scan is chosen again, whether its filing was cut
  short or finished. Before this, every section was offered for filing again. If the filing was cut short, File
  goes on with it. An upload Google never answered stays held until **Check against Drive** settles it.
- **File again…** on a filed section makes a second file on purpose, one section at a time, and shows its name,
  with its `(2)` or `(3)`, before anything is sent.
- While filing, each section says Waiting, Uploading, Filed or Held, and the line counts "12 of 30 filed".
- A different scan chosen while a filing is cut short is named as different, and can be filed as its own.
- Service worker cache v60.

### The File screen's note says what Check against Drive does — 2026-12-23

- The note said nothing is saved or sent until you file. Since WO-5.7, Check against Drive asks Google for a list
  and can add to the record, so the note now says so. `README.md` no longer says the app is not built.
- Service worker cache v59.

### Filing is live — 2026-12-23

- WO-5.11: filing to Drive works at portfolios.hwgteach.com. **File N confirmed sections**, **Check against
  Drive** and the controls after a refusal or a pause are on there, with no test callout. Before this, filing
  ran at `localhost` only.
- At `localhost` filing still asks for test folders. At any other address (a preview, a LAN address) it is off,
  and the screen says where it works.
- Settings says what Google sign-in is used for now: choosing folders, reading a prompt Doc and filing.
- Service worker cache v58.

### File a scan: the record can be checked against Drive — 2026-12-23

- WO-5.7: when a run was cut short, **Check against Drive** on the File screen asks Google for the files this
  app filed and compares them with the record. An upload that landed becomes a filing; one that did not is
  closed, and its section can be filed again. Nothing is recorded until you tap **Record**.
- After an older backup is restored, the check offers this year's filed PDFs that the record lacks. Files it
  cannot place in this year are shown, not offered.
- A filed PDF now in Drive's trash, or no longer listed, is named; its filing stays on the record.
- An upload is called "not uploaded" only when the list is plainly this record's and at least five minutes have
  passed. An upload whose start time is ahead of the computer's clock waits, and the screen says why.
- Changed: `(2)` and `(3)` go on from the highest number on record, not only the count, so a number already
  used is not given again.
- Data model: `open` entries carry `at`; a run can be `"restored"`; restored filings carry `restored`.
- Filing and the check are still on at `localhost` only. Service worker cache v57.

### File a scan: a refused upload is named, held and filed again — 2026-12-23

- WO-5.6: when a student's folder refuses a file, the rest still file. The refused section stays in the review
  with Google's answer, **Pick this folder…** (the same folder or a new one, with the Roster's confirmation) and
  **File again**; one button files every refused section again.
- A sign-in that ends mid-run, or no answer from Google, pauses filing instead of ending it. **Sign in and go
  on** carries on with the section that was turned away; **Try again** checks that Google answers, then goes on.
  A file that may have landed is held as "May be filed" and not sent again.
- A pause that goes on is one run; a section filed again later is a new run of the same scan
  (docs/data-model.md § Runs).
- Fixed: a run cut short told you to file "the rest" without naming sections filed separately from the same
  scan, or an upload another run of it left unknown.
- Filing is still on at `localhost` only. Service worker cache v56.

### File a scan: (2) and (3) are counted as each file is sent — 2026-12-23

- WO-5.5: a resubmission's number is counted from the record just before its upload, this run's own filings
  included, so two sections of one student are filed with no suffix and `(2)`, and the next run goes on from
  `(3)`. An upload that may have landed (no answer, or a 5xx) counts too.
- Fixed: when the first of a student's two sections was refused or not confirmed, the second was still filed as
  `(2)`, and the first, filed later, would have been a second `(2)`. The review now says "this will be (2) if that
  one is filed too"; after filing, the row shows the name the file got and the result says if it changed.
- New `tools/tests/never-overwrite.test.mjs` holds `app/google/` to never updating or replacing the teacher's
  files or a filed PDF. Service worker cache v55.

### File a scan: every filing is recorded, and a run cut short is shown — 2026-12-23

- WO-5.4: filing writes the record as it goes. The run is saved before anything is uploaded, with the scan's
  name, size and SHA-256; each upload's intent is saved before it starts; its filing is saved as it lands, in
  the same save that removes the intent; and the run ends with its page totals and every unresolved range, also
  when it filed nothing (`core/logic/file-job.js`, new `core/logic/run-record.js`). A save that fails, another
  window taking over or another year opened stops the run before the next upload. The File screen shows the
  totals ("57 pages filed + 3 not filed = 60 scanned"), and on the next load any run that was cut short, with
  its files and the upload that may or may not have landed. File N confirmed sections is disabled in a
  read-only window.
- An upload Google answered with a 5xx is treated as one that may have landed, not as refused.
- Fixed: a file Google refused was missing from the result, which said "Filed 0 of 0" in green.
- `store.core.update()`'s promise answers `false` at once when the editing lock is stolen, even with a write in
  the air. Service worker cache v54. Filing stays a test on localhost.

### File a scan: every filed PDF is tagged — 2026-12-23

- WO-5.3: each upload carries Drive `appProperties`: `pf: "1"`, `studentId`, `assignmentId`, `runId` (one
  `rn_…` id per run, made by `fileSections()` and returned) and `pages` (`"7-12"`), from
  `core/logic/filed-tags.js`. `google/find-filed.js` `findFiledFiles({ studentId, runId })` lists them back
  with their parents and trashed state. It searches by `pf` alone, reads every page, and matches the
  student and run in the page, so neither is ever in an address; a list that cannot be read whole is
  refused. No screen uses it yet (WO-5.7). New `tools/tests/google-queries.test.mjs` holds every address
  `app/google/` builds. Filing stays a test on localhost until WO-5.4. Service worker cache v53.

### File a scan: file confirmed sections to Drive, as a test on localhost — 2026-12-23
- **File N confirmed sections** on the review (WO-5.2): each confirmed section becomes its own PDF (its pages
  copied out of the scan with pdf-lib, `core/pdf/section-pdf.js`) and is uploaded, one at a time, into the
  folder its student has at that moment, under the name the review showed (`core/logic/file-job.js`
  `fileSections()`; `google/upload-pdf.js` `uploadPdf()`, a multipart upload with `supportsAllDrives=true`,
  the name and folder in the request body, never the address). Held and unconfirmed sections are refused by
  page range; a refused upload is named; a refused sign-in or a lost connection stops the run and says which
  sections were not tried. A test on localhost only until filing is tagged (WO-5.3) and recorded (WO-5.4):
  the screen says so, and on the live site the button is disabled with the reason. The scan's bytes are read
  again from the chosen file at filing time, not kept in memory.
- `google/request.js` `multipart()` now builds the one Drive upload body; `snapshots.js` uses it.
  Service worker cache v52.

### File a scan: choose the assignment in a mixed scan — 2026-12-23

- WO-4.15: in a scan that holds more than one assignment, a held section with no code of its own (pages before
  the first cover, a cover whose code could not be read, pages split off) now asks which assignment it is for.
  It offers one pill per assignment, the scan's first and then the year's others, with none chosen, and says
  "These pages will be filed under <title>." before a student is picked; the missing students and the search
  are then that assignment's. Before, it took the assignment of the section beside it, which at the boundary
  between two assignments was the wrong one. Sections with their own code, and every section of a
  one-assignment scan, are unchanged. Nothing is written.

### File a scan: mixed classes and assignments in one scan — 2026-12-23

- WO-4.9: when a scan's ready sections are of more than one assignment or class, the review groups them:
  held sections first under a **Held** heading, then one group per assignment, and inside it one per class,
  each heading with its sections and pages (the pages add up to the sum line). A student in two classes is
  grouped under the class that printed them that assignment. The ⚠ Long flag already compared a section
  only with its own assignment; a mixed scan's flag now says so, and a test on two assignments across three
  classes holds it. A one-class scan looks as before. New fictional fixture
  `data/samples/portfolios-2024-2025-review-mixed-backup.json` and `make-review-scan.mjs --mixed`.
  Service worker v50.

### File a scan: keep both copies — 2026-12-22

- WO-4.14: a section held ✕ Twice (two covers for one student and assignment in a scan) now offers
  **Both are theirs**: every copy is filed, numbered in page order (none and (2), or (3) and (4) after
  two filings). Other holds (no folder, Short) still hold; a third copy made later by a split and an
  assign holds them all again; **Hold again** puts them back. `core/logic/review.js` `keepBoth()`/`holdBoth()`;
  `judge()` lifts `duplicate_code` only when every copy is kept. `make-review-scan.mjs --duplicate`.
  Service worker v49.

### File a scan: already filed, shown as (2) — 2026-12-22

- A student already filed for an assignment gets `(2)`, `(3)` and so on, counted from the record’s filings and
  never from Drive (WO-4.11). `suffixFor` and `suffixesFor` in `core/logic/naming.js`: a scan’s sections are
  numbered in page order, so the second of two for one student and assignment comes after the first, and an
  excluded one never counts. The review shows the suffixed file name with the reason under it ("Already filed
  once: this will be (2)"). New fictional fixture `data/samples/portfolios-2024-2025-review-30-filed-backup.json`.
  Service worker v48.

### File a scan: assign, split, confirm a cover — 2026-12-22

- The review can change a split (WO-4.8). Split a section at a page ("New section from here"), assign a
  held section to a student (the students missing from the scan first, then a search by name or id),
  exclude a section (counted as unresolved, never filed), and say "Not a cover" to a cover seen but not
  read, whose name block is cut out of the scan and shown on its row. Each change is judged again by the
  quarantine's rules and the sum recomputed. `core/logic/review.js`, `core/pdf/name-crop.js`; nothing is
  written or sent. Service worker v47.

### File a scan: the arithmetic on screen — 2026-12-22

- The sum on the review (WO-4.6): `tally(sections, scanned)` in `app/core/logic/tally.js` holds every page
  of a scan to exactly one section and returns pages ready + pages unresolved = pages scanned, throwing (a
  bug) when they do not add up. The review now opens with "57 pages ready + 3 unresolved = 60 scanned",
  recomputed on every paint, and its tiles count pages in the sum's order; a review whose pages do not add
  up is withheld behind a danger callout. `quarantine.test.mjs`'s hand-written `balances()` is replaced by
  `tally()`. Service worker v46.

### File a scan: the review screen — 2026-12-22

- File a scan (WO-4.7): drop or choose a scanned PDF; each page is read on this computer with the page
  being read shown; then the review: held sections first with why (✕ Held), then ready ones by class and
  name, each with its pages as thumbnails (blanks labelled), its file name and its flags (a long section
  ⚠ Not held, a short one ✕ Held). Confirm each ready section, or Confirm all ready. Nothing is saved or
  sent from this screen. `readScan()` gains an optional `onThumbnail` hook, copied from the drawing it
  already makes.
- File naming in the core (`core/logic/naming.js`): "{assignment} - {last}, {first}.pdf", with characters
  a disk cannot hold (/ \ : * ? " < > |) replaced.
- A fictional 30-student fixture for the review: `data/samples/portfolios-2024-2025-review-30-backup.json`
  and `node tools/make-review-scan.mjs`. Service worker v45.

### Blank pages labelled, never dropped — 2026-12-22

- Blank pages labelled, never dropped (WO-4.4, rubricPrint §5): `core/logic/blank.js` — `looksBlank()`
  (under 0.5 % of the page darker than grey 192, at 50 dpi; chosen from the field-test scans) and
  `labelBlanks()`, which gives each section a `perPage` list with `blank: true` where a page looks blank.
  `readScan()` reports each page's grey histogram, drawn whole at 50 dpi on the crop pass from the page
  already open. `classify()` carries `perPage` through and judges nothing by it. On both field-test scans
  every back is labelled blank and no cover or written page is. A test fails on any filter or skip on a
  blank page in `app/`. The PDF check page shows each page's ink and a blank badge. Service worker v44.

### A cover seen but not read — 2026-12-22

- When the deep pass decodes nothing on a page but sees a QR code's three finder squares in an L
  (`core/pdf/finders.js`, no library), `readScan()` marks the page `seen` (WO-4.12). `splitPages()` takes
  `{ seen: true }` and starts a section there with the issue `cover_unread`, so a defaced cover's pages no
  longer join the previous student; `classify()` holds it. `/spike/pdf-check/` counts `seen` beside the
  other paths and gains `read-scan-seen`. Service worker cache v43.

### Read every page: the crop first, then the deep pass — 2026-12-22

- Reading a scan (WO-4.2): `core/pdf/read-scan.js` `readScan()` reads every page through the crop window,
  and only when that finds fewer covers than expected reads the pages it found nothing on whole, at 200 dpi
  (Otsu, then the raw greys, then both turned 180°), marking each page `crop`, `deep` or `none`. One crop
  canvas and one deep canvas per scan; every page released after each read. A page printed at "Fit to
  printable area" and one saved sideways read on the crop. `/spike/pdf-check/` gains an end-to-end panel
  with the count read on each path and eight `read-scan-*` checks. Service worker cache v42. On the
  field-test scan the crop read 30 of 30 covers; the deep pass on real paper cost about 2.9 s a page.

### Print, confirm, record — 2026-12-21

- Print: Make the PDF builds the class PDF and reads every code back (preflight); a failure names each
  student and page and offers nothing to print, as does a blocked stamp-area verdict (WO-3.12,
  app/shell/print-confirm.js). Once it passes, Open to print opens the PDF in a new tab from a blob:
  address, and I printed it records the print through the core's recordPrint()
  (app/core/logic/print-record.js), with a new assignment in the same save. Printed students' ids lock.
- The prompt's snapshot is kept at I printed it, not at export, and one already in the folder with the
  same SHA-256 is reused, so a prompt printed for several classes keeps one file. A failed upload records
  nothing and offers Try again. Service worker v41.

### Choose the students — 2026-12-18

- Print: a Students step lists the class's current roster in roster order, every student ticked (WO-3.11,
  app/shell/print-students.js). Untick a student to leave them out; **+1** adds a second identical copy
  straight after the first. Tiles show the count of cover sheets and, once the PDF is ready, of pages. A
  ticked student with no folder opens a question, never a block: Print anyway, Leave them out, or Set up
  their folder(s)…, which reuses the Roster screen's folder dialogs. Dropped students are not listed.
  Service worker v40.

### Page 1 is checked where the stamp goes — 2026-12-18

- Print: as soon as a tab's PDF is made, its page 1 is rendered (top band only, 150 dpi) and checked for
  anything in the name block or the code's corner (WO-3.10, `core/pdf/stamp-areas.js`, qr-spec.md § 4).
  Something at the top left, such as a "Name: ____" line, shows a caution callout and printing stays
  allowed; anything in the top-right corner, a hairline included, shows a danger callout that blocks
  printing until the Doc's corner is emptied (enforced by WO-3.12's print button). If the check itself
  fails, the screen says the corners could not be checked and printing stays allowed: preflight still
  blocks any code that does not read. `/spike/pdf-check/` gains a clean, a "Name:" and a top-right-image
  sample, and a page-1-only check. Service worker v39.

### Export the chosen tab, kept as the snapshot — 2026-12-17

- Print: the chosen tab is exported as a PDF and kept as the print's snapshot (WO-3.9). Choosing a tab
  copies the Doc, deletes every other tab from the copy, exports it with Drive and deletes the copy (route
  D, app/google/export-tab.js); the screen says it takes a few seconds, then shows the page count. A body
  that is not a PDF is refused (`export_not_pdf`), and so is a page off US Letter. Temporary copies are
  tagged, and any left behind are swept by the next export, on any device. The PDF is kept in an app-made
  "Portfolios — print snapshots" Drive folder, found by its tag, with its SHA-256
  (app/google/snapshots.js); the same bytes are not uploaded twice in one page load.
  app/google/request.js, app/shell/print-export.js. Shell cache v38.
- core-contract.md § 2d and § 2e, DESIGN.md and the roadmap box name route D for the tab export, not the
  per-tab docs.google.com URL the Content Security Policy refuses.

### The assignment — 2026-12-17

- Print: after the Doc's tab, the assignment (WO-3.8). If the year already has an assignment for the
  chosen Doc, it is reused, id and all, and the screen says which classes it was printed for; its title can
  be changed with Rename, one save, which renames it everywhere (disabled in a read-only window).
  Otherwise a new assignment is proposed, titled from the Doc's name and editable, and held in the page:
  nothing is saved until printing is confirmed (WO-3.12), so a Doc picked and abandoned leaves nothing.
  Two classes choosing the same new Doc share one assignment. Ids are `a_` and 10 characters, 12 bytes,
  checked against the core's assignment rule. app/shell/assignments.js, app/shell/print-assignment.js.
  Shell cache v37.

### The Doc's tabs — 2026-12-17

- Print: once a prompt Doc is chosen, its tabs are read with the Docs API (WO-3.7;
  app/google/list-tabs.js, the Google adapter's first file) and listed in the Doc's order, nested tabs
  indented under their parents. A one-tab Doc's tab is chosen with nothing to choose; a tab not on US
  Letter (A4, landscape, Legal) is shown refused, with why, and cannot be chosen. The choice is held for
  the session, per class, and never saved. app/shell/print-tabs.js. Shell cache v36.

### Choose the prompt — 2026-12-17

- The Print screen of a class starts with its first step (WO-3.6): Choose the prompt… opens Google's
  picker on Google Docs only (folders can be opened, never chosen), and the chosen Doc's name shows with
  Change… to pick another. Cancelling changes nothing. There is no box to paste a link: under
  `drive.file` only a picked Doc can be read. The choice is held for the session, per class, and nothing
  is saved; the rest of the screen says what comes next. The no-folder callout stays above it.
  `pickDoc()` in app/shell/picker.js, app/shell/print.js. Shell cache v35.

### Change a student's folder later — 2026-12-17

- A student's folder can be changed or removed later (WO-2.6). The Roster row of a student with a folder has
  Change folder…: paste a link or pick one folder, then a confirmation shows the folder now beside the folder
  after (old → new) before anything is saved; Remove folder… shows old → No folder yet, with a red Remove
  folder. Each is one save; Cancel, Back, ✕ and Escape save nothing. Filing reads the student's folder at
  filing time, so the change applies to every sheet already printed; nothing in Drive is moved. Shell cache v34.
- tools/tests/folder-change.test.mjs: proves no print record and no QR payload carries a folder, and nothing
  in app/core/ writes `folderId`.

### One student's folder — 2026-12-17

WO-2.5. Each name's Set folder… in the "no folder yet" callout (Roster and Print screens) opens that
student's own dialog: paste a Drive folder link or id, or Pick one folder… in Google's picker. A pasted
link stores the folder id only (the Roster shows the id); a picked folder stores its id and name. A Doc
link, an /open?id= link, any other address, or a folder another student already has is refused by name,
and nothing is saved. The link is read as text and never opened. Shell cache v33.

### Who has no folder yet — 2026-12-17

WO-2.7. A class's Roster and Print screens show a caution callout naming every student on its roster
with no portfolio folder, each with Set folder… (for now Google's folder picker, as Set up folders…;
pasting one student's link comes with WO-2.5) and Set up folders…. All classes lists each class's count
beside its name. One list (shell/folder-gaps.js `folderGaps()`) feeds all three and the "No folder yet"
tile, and a folder set by any route takes the student off them without a reload. Nothing blocks
printing. Shell cache v32.

### A save the core can wait for, and the run's open uploads — 2026-12-17

WO-5.1.

- Changed: the core's store, `store.core.update(fn)`, now returns a promise: `true` once a write holding the
  change has landed, `false` if that write failed. It does not hurry the debounced save, and the shell's own
  `store.update()` is unchanged. docs/core-contract.md § 2c gives the rules; Planbook's module store must
  give the same promise (data-model.md § In Planbook).
- Added: `run.open` in the record (docs/data-model.md § Runs): the run's uploads started and not yet
  recorded, each added and saved before its upload starts and removed in the save that writes its filing,
  so an interrupted run leaves a trace to check against Drive. Documented only; filing writes it from
  WO-5.4.

### Quarantine, don't refuse — 2026-12-16

WO-4.5.

- `core/logic/quarantine.js`, `classify(sections, roster, assignments, prints)`, marks each section of a
  scan `ready` or `unresolved` with a reason, so a run always finishes: one absent student holds nothing
  back (rubricPrint §28).
- Held, never filed until a person resolves them: `leading_pages`, `unknown_format`, `unreadable_payload`,
  `unknown_student` (a dropped student's late work is not unknown), `unknown_assignment`,
  `duplicate_code` (both copies), `suspicious_length` (fewer pages than printed) and `no_folder`
  (the student has no folder yet).
- Soft flags on a ready section, never a hold: `longer_than_norm` (usually lined paper), and
  `may_hold_missing` with the missing classmates' ids in `swallowed`, when a section is long enough to have
  swallowed someone with no section of their own. From length alone that looks the same as an absent
  student next to a long writer, so it is a guess, and a guess never holds a section.
- `docs/data-model.md` § Runs lists `unknown_format` and `no_folder`. Tested in
  `tools/tests/quarantine.test.mjs`. The shell cache is now `portfolios-shell-v30`.

### The boundary rule — 2026-12-16

WO-4.3.

- `core/logic/split.js`, `splitPages(results)`, cuts a scan's pages into sections. A code that is ours starts
  a section, and every page after it belongs to that student until the next code; nothing else is inferred
  (rubricPrint §3).
- A student's QR pasted into their work (`not_ours`) starts nothing. An `unknown_format` or
  `unreadable_payload` code starts a section marked with that issue, so the pages after it never go to the
  previous student (a departure from rubricPrint, as qr-spec.md § 2 requires). Pages before the first code
  are one `leading_pages` section.
- Tested in `tools/tests/split.test.mjs`: every page in exactly one section, a 210-page scan among the cases.
  The shell cache is now `portfolios-shell-v29`.

### Set up folders: the app proposes, the teacher confirms — 2026-12-16

WO-2.4 (two briefs: the second stopped a folder another student already holds from being given away by
default).

- After a **Set up folders…** pick, the app matches each folder to a student by name (case, accents,
  punctuation, either order, a trailing "Portfolio" ignored) and proposes only one-to-one pairings.
  Anything unsure or unmatched is listed with why, never guessed. The matcher is core
  (`core/logic/folder-match.js`, proposals only; core-contract.md § 1 gains its row).
- Proposals are grouped by class. A new or repeated folder starts ticked; a change of folder is shown
  old → new and starts unticked; a folder another student already holds is marked "Another's folder" and
  starts unticked.
- Save is refused, naming both students, if a folder would end up with two students, unless the same save
  gives the holder a different folder. A student with no folder in the pick can be given a left-over
  folder by hand, under the same rule.
- Save writes `folderId` and `folderName` for exactly what is ticked, in one save; Cancel writes nothing.
  Set up folders… is now disabled in a read-only window. The shell cache is now `portfolios-shell-v28`.
- Checked by the owner on the live site with a test roster and test folders: 30 of 30 matched, 3 more
  given by hand, none left without a folder; one folder for two students was refused by name.

### Set up folders: the Picker, a range of folders in one selection — 2026-12-16

WO-2.3.

- **Set up folders…** on a class's Roster screen opens Google's Picker on your Drive folders, in list
  view, so one click and one Shift-click select a whole class's student folders. The folders chosen are
  listed with their count; nothing is saved yet (matching folders to students is WO-2.4).
- If the Picker is not set up, you are not signed in, or Google cannot be reached, it says which; with
  no Picker key nothing is loaded from Google at all. Documents are not shown, and one that came back
  would be dropped.
- Checked by the owner: 3 of 3 folders in one range on the live site, 5 of 5 on localhost; a shortcut
  and a shared folder both came back. The shell cache is now `portfolios-shell-v26`.

### Field test on real paper: the symbol stands — 2026-12-16

WO-4.1 (the owner's copier sitting).

- `docs/field-test-2026-12-16.md` (was `docs/field-test-TEMPLATE.md`): 30 fictional students printed,
  marked (a pen cross over one code, lines round another, one folded, one crumpled, one with a lined sheet
  behind), scanned at 300 dpi twice. The fast path read 30 of 30 both times, against rubricPrint's 5 of 5
  on clean sheets.
- The copier prints at "Fit to printable area" by a hidden default, so every code landed up to 0.3 in off
  and up to 8% small; the crop window still read them all. WO-4.2 is to treat that as normal.
- `docs/qr-spec.md` § 8: the owner's verdict, the symbol stands (version 3, 0.80 in).

### Google sign-in — 2026-12-16

WO-2.1 (two briefs: the second made an offline Sign in say Google could not be reached even with Google's
script still cached).

- Sign in in Settings asks for one permission, `drive.file`, and only when Sign in is tapped. Google's
  sign-in script is fetched on that tap and never at launch. The token lives in memory only, so a reload
  signs out. Off the network, the app boots as before and Sign in says Google could not be reached,
  without loading Google's script or opening its window. New: `app/shell/auth.js` (lifted from Planbook's
  `src/auth.js`), `app/shell/google-config.js` (the client id, the project number and an empty slot for the
  Picker key), `tools/tests/auth.test.mjs`. Shell cache v23.
- The two spike pages take the scope string from `shell/auth.js`, so it occurs once in `app/`.

### Read a scan, for the field test on real paper — 2026-12-15

WO-4.1 (the build half; the copier sitting is still owed).

- `/spike/pdf-check/` gains a "Read a scan" panel: it reads every page of a dropped scan with `readCode()`
  alone and reports each page, then the run's hit rate against the build's 30 codes, the missed codes, the
  time and the memory. It shows codes, never names. New: `app/spike/pdf-check/scan-report.js`,
  `tools/tests/scan-report.test.mjs`.
- `docs/field-test-TEMPLATE.md`: the record to fill in at the copier sitting.
- `docs/qr-spec.md` § 8 records the symbol's verdict as pending WO-4.1's sitting.

### One PDF per class, padded for duplex — 2026-12-15

WO-3.5.

- `app/core/pdf/class-pdf.js`: `buildClassPdf()` stamps every student's copy in order and joins them into
  one file, with an empty US Letter page after each copy when the prompt's page count is odd
  (qr-spec.md § 6), and returns `pages` and `padded` for the print record. The same input gives the same
  bytes every time.
- One copy of each embedded font file is shared across the class (only byte-identical files are merged), so
  a 30-student build of the 2-page sample is about 1.4 MB instead of about 14 MB.
- `/spike/pdf-check/` builds a fictional class of 30 from the 1-, 2- and 3-page samples, preflights each,
  and offers each passing build for download; the 2-page build is the one WO-4.1's field test prints.
- `tools/tests/class-pdf.test.mjs`: page counts and padding, the blank's emptiness, order, byte-identity,
  the shared fonts, and refusals. Service worker cache v21.

### Read a code, and preflight — 2026-12-15

WO-3.4.

- `app/core/logic/otsu.js` thresholds a crop before jsQR sees it (rubricPrint §12: 2/5 → 5/5 on paper);
  an all-white crop gives -1, so nothing turns black.
- `app/core/pdf/read-code.js`: `readCode()` renders only the crop window (x 0.65–1.00, y 0–0.30) at
  300 dpi into a canvas it is handed, and returns the text and the symbol's corners in page inches. If the
  thresholded crop decodes nothing, jsQR gets one more try on the untouched crop (rubricPrint).
- `app/core/pdf/preflight.js`: `preflight()` reads every page of a generated PDF and blocks on
  `preflight_decode`, `preflight_position`, `preflight_extra_code` and `not_letter`, each naming the student
  and page (qr-spec.md § 7). Without a canvas handed in it makes its own `OffscreenCanvas`.
- `/spike/pdf-check/` runs preflight over a correct class and three broken ones.
- Node tests: `otsu.test.mjs`, `read-code.test.mjs`. Service worker cache v20.

### Stamp page 1 — 2026-12-15

WO-3.3.

- `app/core/pdf/stamp.js`: `stampCopy()` stamps one student's copy of a prompt: the name (Noto Sans Bold
  14 pt, shrunk to 11 pt then cut with "…" inside 5.0 in), class label and student id in qr-spec.md § 4's
  name block, and the version-3 code as vector squares at x 7.30–8.10 in, y 0.30–1.10 in. Page 1 only;
  later pages are the prompt's, byte for byte. Refuses by name: `id_not_encodable`, `name_not_drawable`
  (naming the character), `not_letter`. The same input gives the same bytes every time.
- Also, beyond the work order and tested: a rotated page is refused as `not_letter`, control characters
  in a name are refused, names are NFC-normalized, the class label is checked and cut to fit, and the
  student id is drawn in pdf-lib's built-in Courier (no monospace font is vendored).
- The name fonts are embedded whole, not subset: fontkit 1.1.1's subsetter corrupts Noto Sans, so names
  printed with letters missing. About 480 KB per copy. docs/libraries.md and the Phase 3 work orders
  corrected; WO-3.5 now measures the class PDF's size and shares the fonts if it can, and WO-3.9 checks
  whether a real export's pages share their resources.
- `tools/tests/stamp.test.mjs` reads it all back from the PDF's own operators, including every drawn
  glyph against Noto Sans's outline; `/spike/pdf-check/` renders a stamped sample at 300 dpi.
- Service worker cache v19.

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

### The QR payload and writer, in the core — 2026-12-15

WO-3.1.

- `app/core/logic/payload.js` builds `PF1|<studentId>|<assignmentId>` through the id rules and reads a
  decoded code as ours, not ours, `unknown_format` or `unreadable_payload` (qr-spec.md § 1–2).
- `app/core/logic/qr-encode.js` is rubricPrint's encoder moved into the core, fixed at version 3, level M,
  byte mode. It returns the 29 × 29 module matrix and refuses a payload over 42 bytes as
  `id_not_encodable`.
- Tested in Node, every matrix decoded by the vendored jsQR. Service worker cache v17.

### Style-book corrections — 2026-12-15

WO-1.18.

- The install banner has its gold wash, bottom rule and padding again: a comment opener lost in WO-1.16
  had made the browser drop its whole rule. `tools/tests/css.test.mjs` now parses every stylesheet in
  `app/` as a browser reads it.
- Every warning and refusal inside a dialog is one component, `.pf-callout`, in a caution or danger tone
  with a 3px left bar, replacing four improvised boxes; the Edit-id Planbook warning is deep gold, no
  longer grey (ACCENT-06); a Planbook backup of another year gets its own callout.
- The settings button draws Planbook's toothed cog, not the style book's spoked glyph, which read as a
  sun.
- Badges carry a glyph from CHIP-02's set, hidden from screen readers, or a word alone; no emoji in body
  text (VOICE-02, CHIP-02, ICON-03).
- No fifth shadow on the active screen tab (SHAPE-03), the year button's text white (COLOR-05), the touch
  and phone row sizes, "3 days" and "1 click" (VOICE-06), the dialog close button at 14px normal weight.
- `docs/style-book-proposals.md`: four proposals for the style book (the callout, `.screen-nav`,
  `aria-current`, the gear specimens).

### Check and tool corrections from the Phase 1 review — 2026-12-14

WO-1.17.

- The seam check refuses computed and indirect escapes from the core: an `import()` template holding
  `${…}`, a global read by a computed name (`globalThis['fetch']`), `new URL('…', import.meta.url)` and
  `import.meta.resolve('…')` judged as imports, and in `core/logic/` the names `navigator`,
  `sessionStorage`, `caches`, `WebSocket`, `EventSource`, `Worker`, `SharedWorker`, `importScripts`,
  `location` and `open`.
- The address test's sink list catches `innerHTML`, `outerHTML`, `insertAdjacentHTML`, `formAction`,
  `srcset`, `ping`, `Object.assign` with a link, `importScripts`, `self.open`, `history?.pushState` and
  `location .hash`.
- `tools/serve.mjs` answers 400 to an address it cannot decode instead of exiting.
- The live site no longer serves the Phase 0 spike pages (`/spike/*` redirects to `/`); they still run on
  localhost.
- A test checks every vendored file against `docs/libraries.md`'s checksums.
- `app/_headers` and DESIGN.md state that the Google hosts `connect-src` allows also accept data from
  anyone, and what keeps that acceptable.

### Store corrections from the Phase 1 review — 2026-12-14

WO-1.16.

- Two windows can no longer overwrite each other's saves. Only one window edits at a time (a Web Locks
  lock for the whole app); any other opens read-only under a strip, with every writing control disabled.
  **Edit here instead** asks the editing window to save and let go; **Edit here anyway** takes over from
  one that does not answer. A read-only window shows each save as it lands, and becomes the editor by
  itself when the editing window closes.
- A write never overwrites a newer copy: the stored `rev` is checked in the same IndexedDB transaction as
  the write; a mismatch is refused, the chip goes red (*✕ Save failed: another window*) and the window
  turns read-only.
- An edit made while a year switches or a backup restores is refused by name instead of dropped.
- Closing the page with an unsaved change asks first.
- A restore refuses duplicate student ids and ids that break the id rules, naming the id, and drops fields
  inside a student record that the data model does not name, saying how many.
- Portfolios asks the browser to keep its storage once at launch; Settings says whether it is kept.
- Shell cache `portfolios-shell-v14`.

### Roster corrections from the Phase 1 review — 2026-12-14

WO-1.15.

- A CSV row whose id is already another student's, under a different name, is refused
  (`joins_other_name`), naming both people, also into an empty class made with +; it used to rename that
  student and file the row's work into their folder. A same-name join still adds the student to the class.
- A bare `No.` or `Number` column is no longer proposed as the student id.
- A CSV with a quote never closed is refused, naming the row it opened on, instead of silently losing every
  row after it; a name holding a line break is refused (`name_line_break`).
- A file read that finishes after its import dialog was cancelled or reopened no longer fills the next
  dialog.
- Re-importing a class list after an id was edited by hand warns, naming both ids, before saving.
- A Planbook backup naming one class id twice is refused (`class_id_twice`).

### A class made by hand, filled by import or by hand — 2026-12-14

WO-1.13.

- A **+** at the end of the class tabs (the words *Add a class* while there is none) names a new, empty
  class. A name already in the year, in any letter case, is refused by name (class-name.js's one rule).
- A class's *Import a class list…*, on its Roster screen and in every screen's empty state, is fixed to that
  class: a class column in the file is not imported, and every row goes into it. Into an empty class it is
  its first class list; into a class with students it is WO-1.11's re-import, whose proposal names every
  student the file leaves out, a student added by hand among them, before anything is saved.
- All classes' Assignments screen has its own *Import a class list…*, not fixed to a class: the way in for a
  file of several classes, or a Planbook backup, once classes exist. It is hidden while the year has no
  students, where the empty state's own import stands.
- *Add a student…*: first and last name, an optional id (empty makes a random code on save; typed is
  checked by the id rules and against every id in the year) and an optional Drive folder. Not offered once
  the class has been printed for; the Roster screen says why.
- An empty class that was never printed for can be deleted, after a confirmation naming it.
- Shell cache `portfolios-shell-v12`.

### Import from a Planbook year backup — 2026-12-14

WO-1.12.

- *Import a class list…* now also takes a Planbook year backup. Its classes that are not archived are
  listed, each with an Import toggle; the chosen ones are made, or, chosen again, reconciled on ids through
  WO-1.11's path. Students keep Planbook's `s_…` ids, marked *From Planbook*; classes keep Planbook's ids.
- Only class and student ids and names are read. Accommodations, medical notes, guardians, contact details
  and grades never enter the store, and `tools/tests/roster-planbook.test.mjs` searches the saved year for them.
- A roster id with no student, an id that breaks qr-spec § 1, or a class whose name the year already has
  is refused by name, and nothing is saved.
- Restoring a Planbook backup now points at the import instead of saying it is not built.
- Fixtures `data/samples/planbook-sample-backup.json` and `planbook-dangling-roster-backup.json`.
- Shell cache `portfolios-shell-v10`.

### Corrections from the WO-1.10 and WO-1.11 verdicts — 2026-12-14

WO-1.14.

- The Edit-id dialog's heading now reads "Edit id" or "This id is on paper", and a screen reader names the
  dialog by it. The import dialog's Ids card shared its id, so the heading was being written into the
  import dialog instead; the card now has its own ids.
- A refused id in a class list no longer suggests leaving the cell empty for a class that already has
  students, where an empty cell is refused too. It still offers it for a new class or an empty one, asking
  the same question the import does (`canMint`).
- `tools/tests/html-ids.test.mjs`: fails if any id appears twice in `app/index.html`, or a dialog's
  `aria-labelledby` names something outside it.
- Shell cache `portfolios-shell-v9`.

### Re-import reconciles on ids — 2026-12-14

WO-1.11. Re-importing a class list into a class that already exists updates it, matched on student ids.

- `app/shell/roster-reconcile.js`: before anything is saved, the import dialog lists every student added,
  joining, renamed or given a folder, and every student the file leaves out. Those students are taken off the
  class roster and kept in the year with their id and folder, so a sheet already printed for them still
  files. No existing student's id or `idFrom` ever changes. A file that changes nothing says "Nothing to
  change".
- A file with no id column, or a row with no id, is refused for a class that already has students, naming
  the class and rows, and no code is made. Portfolios never matches on names and never makes a second set of
  codes for the same children (rubricPrint §21). This replaces WO-1.9's `class_exists` refusal.
- `app/shell/class-name.js`: one rule for class names. `Period 1` and `period 1` are the same class
  everywhere; a file with both makes one class, and a later import naming either finds it.
- Fixtures `data/samples/roster-reimport-before.csv`, `roster-reimport-after.csv`,
  `roster-class-name-case.csv`. Shell cache `portfolios-shell-v8`. `tools/tests/roster-reconcile.test.mjs`,
  `tools/tests/class-name.test.mjs`.

### An id typed by hand, locked at first print — 2026-12-14

WO-1.10. A student's id can be edited by hand on the Roster screen, until the student is on paper.

- `app/shell/roster-id-edit.js`: "Edit id" checks the new id by the qr-spec rules and against every id in
  the year, refuses it by name with nothing saved, and saves it with `idFrom: "manual"` on the student and
  every roster that holds them. Saving the id the student already has is refused as unchanged.
- Once a student is on paper (any print copy or filing in the open year), the id is locked: the row shows
  "On paper" and the dialog says why. The save path refuses too, not only the disabled button.
- Overriding a Planbook `s_…` id warns, before saving, that the student will no longer match their Planbook
  record.
- `whyNotAnId` moved out of `roster-csv.js` so import and editing share one rule set. Fixture:
  `data/samples/portfolios-2025-2026-id-edit-backup.json`. Shell cache `portfolios-shell-v7`.
  `tools/tests/roster-id-edit.test.mjs`.

### CSV import and the Roster screen — 2026-12-14

WO-1.9. A class list comes in from a CSV, with every column's match shown before anything is saved.

- `app/shell/csv.js`: a quote-aware parser (`"Adeyemi, Joy"` is one cell; doubled quotes; CRLF, LF and a
  lone CR; a UTF-8 byte-order mark dropped; no row from an empty last line).
- `app/shell/roster-csv.js`: headers matched to full name (`Last, First`), first, last, id, class and folder,
  each shown with its first value and changeable before import; a class column or one named class per file.
  No id column: the count of random codes is shown, and they are made only when the teacher confirms.
  Refusals by name, and nothing saved: a bad id, an id clash within the file or with the year, a row with
  no name, a class that already exists, a row with no class. A folder link is stored as its folder id; a
  malformed one is named and not stored.
- `app/shell/roster.js`: the Roster screen, with classes as tabs and each student's name, id, folder and how
  the id was set. With nothing imported, every screen says so and offers the import; there is no sample class.
- `newId('c')` for class ids. Eight fictional fixtures in `data/samples/`, kept byte-exact by
  `.gitattributes`, and three demo class lists for trying the app by hand. New Node tests: `csv.test.mjs`
  (14), `roster-csv.test.mjs` (28). Service worker cache `v6`.

### The id rules, in code — 2026-12-14

WO-1.8. What a student or assignment id may be is decided in one place and tested.

- `app/core/logic/ids.js`: `checkStudentId` (1–24 bytes) and `checkAssignmentId` (1–12 bytes) against
  qr-spec.md § 1 (`A–Z a–z 0–9 - _ .`, ASCII only). They refuse by name: `empty`, `bad_character` (naming
  the character and its code point) or `too_long`. An id is never trimmed or re-cased to pass.
- `app/shell/ids.js`: `randomStudentCode(taken)` draws 6 characters from `23456789ABCDEFGHJKMNPQRSTUVWXYZ`
  with `crypto.getRandomValues`, redrawn on a clash; `findCollisions(ids)` finds repeated ids.
- New Node test: `ids.test.mjs` (21 checks: both byte edges, non-ASCII, a forced clash, 10,000 draws).
  Service worker cache `v5`.

### Backup and restore — 2026-12-14

WO-1.7. The year document can be downloaded as a file and restored from one, the only recovery that
survives a wiped browser or a dead laptop.

- **Backup**: one-click download of the open year as JSON, named `Portfolios <year> backup <date>.json`,
  through a `blob:` address (no student data in any address). The last-backup time is kept per year in
  `portfolios_lastBackupAt` (a UI fact); a nag shows when it is over 7 days old and the year holds students,
  folder ids, prints or filings.
- **Restore**: from a file input or a drop target. A confirmation names both sides (year, classes, students,
  Drive folders, prints, filings, last changed) before anything changes, with *Download what is here first*.
  Build, validate, then swap; never into the open document. Malformed, non-Portfolios, Planbook and
  newer-schema files are each refused by name, ending "Nothing on this computer has been changed."
- New: `app/shell/backup.js`, `app/shell/backup-file.js`; fictional fixtures in `data/samples/`.
  New Node test: `backup.test.mjs` (24 checks). Service worker cache `v4`.

### The year document store, and school years — 2026-12-14

WO-1.6. The record is kept on the device, one per school year, and survives a force-quit of the installed
app on the iPad.

- **`app/shell/store.js`**: one IndexedDB record per school year, the whole document as one value, in
  data-model.md's shape with no `portfolios` key until the core's first write. Debounced save (800 ms, 5 s
  ceiling), flushed when the page is hidden; `rev` rises by exactly one per save and is put back if a save
  fails. A failed save is retried once, then the save chip shows *✕ Save failed*, announces it and logs the
  cause. The contract's two-function store for the core (`read()`, `update(fn)`), and an empty migration
  ladder keyed on `schemaVersion`.
- **School years**: the header shows the open year; its dialog lists the years on this device, switches
  between them, and starts the current or next school year, empty (the year rolls over on 1 July). The
  last-open year is remembered as a UI preference.
- **Removed**: the save chip's console stub (`portfoliosStub.saveCycle()`); the chip now shows real save
  state. Service worker cache `v3`.
- New Node test: `store.test.mjs` (26 checks).

### Security headers, and no student data in addresses — 2026-12-13

WO-1.5. Every page is served with a Content Security Policy, proven on the live site.

- **`app/_headers`**: a Content Security Policy for every path. Scripts only from this site and Google's
  sign-in and Picker origins, no inline script, no `eval`; connections only to this site and Google's APIs;
  inline styles allowed, because Google's Picker and sign-in inject them. `X-Content-Type-Options: nosniff`.
- **`Referrer-Policy: strict-origin`**: other sites receive only our origin, never a path, query string or
  fragment, and nothing on HTTPS to HTTP. First shipped as `no-referrer`, which made Google reject the
  Picker's referrer-restricted API key ("The API Developer Key is invalid"); corrected the same day.
- **Print will export a tab by route D** (copy, delete the other tabs, export, delete the copy), not route
  A1: A1's export redirects to a `googleusercontent.com` host the policy refuses, and the policy is not
  widened for an undocumented route. Recorded in `docs/spike-tab-export.md` § Decision.
- **`/spike/csp/`**: a test page showing what the policy refuses, and a stamp and decode working under it.
- **No student data in any web address**: the rule is in `CLAUDE.md`; the tab-export spike no longer runs
  route A2 (the token in a URL).
- The spike pages' inline styles and scripts moved to files. Service worker cache `v2`, so installed apps
  pick up the policy. `tools/serve.mjs` applies `_headers` on localhost.
- New Node tests: `headers.test.mjs` (the policy, held as a list) and `addresses.test.mjs` (every
  address-building site in `app/`, reviewed). Conformance: 0 violations.

### PWA shell, install detection and the eviction warning — 2026-12-13

WO-1.4. Portfolios installs and works offline, and warns when it is not installed.

- **Installable**: `app/manifest.webmanifest` and home-screen icons (drawn by `tools/make-icons.mjs`).
- **Offline**: `app/sw.js` precaches the shell and the vendored PDF, QR and font files, answers the app
  cache-first, leaves the spike pages and Google to the network, and deletes older `portfolios-shell-`
  caches on activate.
- **The eviction warning**: a banner under the header when the app is not installed, saying what iPad
  Safari's week-long eviction can take and how to install it on an iPad and in Chrome or Edge.
  *Not now* hides it for three days, through the `portfolios_installBannerDismissedAt` UI preference.
- **`app/_headers`**: `/sw.js` and `/` served `no-cache`; the Cloudflare zone must Respect Existing Headers.
- New Node tests: `sw.test.mjs` (precache completeness, cache-version bump, old-cache deletion) and
  `install-banner.test.mjs`. Conformance: 0 violations.

### The frame — 2026-12-13

WO-1.3. The app shell, with no data yet.

- **Header and navigation**: `app/index.html` is now the shell: class tabs in the header (*All classes*,
  then one per class; "No classes yet." until a roster exists) and a `.screen-nav` switcher over four
  empty screens (Print cover sheets, File a scan, Assignments, Roster). A class carries all four;
  *All classes* carries Assignments and File a scan, as the mockup draws it.
- **Lifted from Planbook**: the modal system (focus trap, Escape, backdrop, focus return), `announce()`
  into one live region, and the save chip, driven by a console stub until the store lands (WO-1.6).
- **UI preferences only**: the selected class tab and screen survive a reload through
  `portfolios_openClassId` and `portfolios_openScreen`, the only keys `app/shell/prefs.js` will write.
  It refuses any other key or value, and a test fails if any other file touches `localStorage`.
- Every control is 44px under `(pointer: coarse)`, checked on the iPad. New Node tests: `nav.test.mjs`,
  `prefs.test.mjs`. Conformance: 0 violations.

### Core and shell folders, the seam check and the test runner — 2026-12-13

WO-1.2. No core feature yet; the folders and the check that keeps them apart.

- **The folders**: `app/core/logic/`, `app/core/pdf/`, `app/google/` and `app/shell/`, each with a README
  saying what belongs there (core-contract.md § 5).
- **`tools/check-core.mjs`**: fails, naming file and line, on any import that leaves `app/core/`, on
  `document`, `window`, `localStorage`, `indexedDB`, `fetch` or `XMLHttpRequest` in the core's logic, and on
  a vendored library (`PDFLib`, `pdfjsLib`, `jsQR`, `fontkit`) read as a global rather than handed in.
- **`tools/test.mjs`**: runs the seam check and every `tools/tests/*.test.mjs`, and fails if a dependency
  manifest (`package.json`, a lockfile, `deno.json`, `node_modules/`) appears anywhere outside `.git/`
  (ARCH-10). Run it before every push.
- **`app/_redirects`**: the four folder READMEs are developer notes, so Cloudflare Pages sends each one's
  address to the app instead of serving it. Pages has no 404 rule or ignore file; a redirect wins over a
  matching file. A README added under `app/` later needs its own line.

### `TESTING.md` and `CHANGELOG.md` started; the first `/wo` run — 2026-12-13

WO-1.1. No app code.

- **`TESTING.md`**: the hand-run checklist, Planbook's shape. The laptop browser is the primary device,
  because filing is a laptop job. iPad Safari, installed to the home screen, is the second device, for the
  roster and the make-up list. Each phase gets a section and each work order a `### WO-x.y` with its
  Acceptance lines and the evidence for them.
- **`CHANGELOG.md`**: this file, with Phase 0's outcome as its first entry.
- **The pipeline's first run**: `.claude/dispatch/` holds WO-1.1's brief, result and verdict.

### Phase 0: the architecture decided, the spikes run — 2026-12-13

Roadmap Phase 0, 15/15. No app code yet; what exists is what is expensive to change later, written down.

- **One core, two permanent shells**: the standalone on a CSV roster, and later a module inside Planbook
  ([`docs/DESIGN.md`](docs/DESIGN.md) § Direction).
- **Drive access, settled by spike**: `drive.file` uploads into any folder whose id the app knows, picked
  or not, and one Shift-click range selection in the Picker collects every student folder
  ([`docs/spike-folder-access.md`](docs/spike-folder-access.md)).
- **Per-tab export, settled by spike**: the page's own `fetch` of a Doc's per-tab export URL, with the token
  in the header, returns exactly the chosen tab as a PDF. The predicted browser block did not happen, so
  printing exports directly ([`docs/spike-tab-export.md`](docs/spike-tab-export.md)).
- **The core/shell contract and the data model**: what the core is handed and hands back, the store
  interface both shells implement, and the record keyed by opaque ids. Folder ids sit on the student
  ([`docs/core-contract.md`](docs/core-contract.md), [`docs/data-model.md`](docs/data-model.md)).
- **The QR and page spec, frozen**: `PF1|studentId|assignmentId`, version 3, on US Letter only; student ids
  are the app's own, never school-issued ([`docs/qr-spec.md`](docs/qr-spec.md)).
- **Libraries vendored** under the style book's new served-app fence, `ARCH-10`: pdf-lib 1.17.1, fontkit
  1.1.1, pdf.js 6.5.438, jsQR 1.4.0 and Noto Sans 2.015, pinned with checksums. The QR writer is
  rubricPrint's own ([`docs/libraries.md`](docs/libraries.md)).
- **Decided**: Apache 2.0 for the core, Planbook's Google project for both forms, Node test scripts for
  the core and this repo's `TESTING.md` for screens.
