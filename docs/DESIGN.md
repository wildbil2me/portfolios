# Portfolios: Design

A personal web app that organizes student work into digital portfolios stored in Google Drive.

It does two jobs:

1. **Print**: turn one Google Doc prompt into a print-ready PDF with a personalized cover page per student
   (name and QR code stamped in the header).
2. **File**: take one scanned PDF of a class's work, split it per student using the QR codes, and save each
   piece to that student's Drive folder.

Single user (the teacher). The app is granted full read/write access to Drive and Sheets.

---

## Direction — decided 2026-12-13: a Planbook sibling now, a Planbook module later

**The destination** is a module inside Planbook (`github.com/wildbil2me/planbook`, planbook.hwgteach.com),
under Planbook's work-order process and rules, tied to its gradebook assignments.

**For now** it lives outside Planbook as its own app and **reads Planbook's year backup file** (the JSON
Planbook's Backup button writes) — the route hwg-rubricPrint already proved (its decisions §18). It copies
Planbook's data shapes, ids and rules wherever that is cheap, so the later move is a merge rather than a
translation (rubricPrint §20 made the same argument). It never writes to Planbook's document: another app
writing Planbook's record was rejected in rubricPrint §20, and the rule stands here.

What that changes in the sections below:

| Section below | Now (sibling) | Later (module) |
|---|---|---|
| The roster spreadsheet | **Planbook backup file**, dropped in and re-read when rosters change. Classes, rosters, students and their `s_…` ids come from it. No Sheet, no `spreadsheets` scope. Archived classes are not offered; a roster id with no student is refused (rubricPrint §18). | Planbook's live year document. |
| Student `folderId` | Stored in this app, keyed by Planbook `s_…` id. | A field on Planbook's `students[]` (nested, no schema bump). |
| Assignments | Printed **for a Planbook assignment** read from the backup's `assignments[]` (`a_…` id, class, name, due date). Prints and submissions are this app's own record, keyed by `a_…` and `s_…`. | Same record, moved into the year document as a block created by its first write. |
| QR payload `PF1\|studentId\|assignmentId` | `s_…` and `a_…` ids. Unchanged when it moves. | Unchanged. |
| Make-up list | Computed here: printed minus filed. | Planbook's missing-work tracking; filing may **offer** to clear `missing`, never set it. |
| A Planbook assignment created after the last backup | Not visible until the next backup is dropped in. | Live. |
| Navigation | Planbook's pattern, as in the mockup: class tabs in the header, `.screen-nav` switcher. | A segment on Planbook's class switcher. |
| Scopes | **`drive.file` only**, from day one, so the folder strategy does not change on the move. See the open risk below. | Same. |
| Code and storage | Planbook's conventions where cheap: no build step, no framework, IndexedDB for records, a `localStorage` whitelist for prefs only, served and installable. | Ported into Planbook's `src/`. |
| Libraries (pdf-lib, pdf.js, QR reader) | Vendored into the app. | Need a written exception to Planbook's no-dependency rule. |

**The cost of the sibling period** is drift: the backup is a snapshot, so a roster change or a new
assignment in Planbook is invisible here until the next backup is dropped in. Re-import reconciles on ids —
same `s_…`, same student; new ids added; missing ids named, never silently deleted (rubricPrint §20).

**Facts from the owner, 2026-12-13:** the student portfolio folders were made by the teacher and are shared
with each student as **viewer**. So a filed PDF is visible to the student as soon as it lands.

**Drive setup — settled 2026-12-13 by the folder-access spike, on Planbook's Google project.**

| | Picked in the Picker | Never picked, ID pasted |
|---|---|---|
| Read the folder's details | ✓ | **refused** |
| Upload a file into it | ✓ (and still ✓ after a reload, no re-pick) | **✓** |
| …a child of a picked parent | read refused, upload ✓ | — |

Picking a parent folder grants nothing inside it: the app still cannot see the children, so it cannot list them
to collect their IDs.

The refused read is the proof that the client holds nothing broader than `drive.file`: any wider Drive scope
would have let the app read the folder. So under `drive.file` alone, **the app can file into any folder whose ID
it knows**; picking is needed only to *see* a folder, which filing never does.

**What picking is for, then: collecting IDs, not granting access.** The Picker returns the ID and name of every
folder selected in one dialog, so the setup is one multi-select of the student portfolio folders, with the app
proposing a folder-to-student match from the names ("Adeyemi, Joy – Portfolio") and the teacher confirming
(rubricPrint §6). Pasting a folder link works for one student added mid-year. Existing folders stay where they
are and keep their student (viewer) sharing; nothing is moved or created.

**The caution:** writing into an unseen folder works today, but no Google documentation found so far states it.
If Google tightens it, uploads start failing. So a refused upload must be a loud, named failure per student,
with "pick this folder" as the remedy — picking grants access the documented way, which the spike also showed
works. *(First recorded as "pick once is the setup" from tests A and B; corrected the same day when the owner
noticed the never-picked control folder had received the file. The page had logged the refused **read**, and
that was taken for a refused upload.)*

Consequences to design for:

- **The folder ID is the only Drive thing stored per student**, against the Planbook `s_…` id. It travels with
  the move into Planbook unchanged.
- **A folder screen shows who has no folder yet**, with two ways to fill it: a multi-select in the Picker
  (name-matched, confirmed) or a pasted link.
- **The app cannot list a folder it was not handed**, so "already filed?" and `(2)` naming come from this app's
  own filing record, never from reading the folder.
- **Setup is one selection** (tested 2026-12-13): open the folder holding the student folders in the Picker,
  click the first, Shift-click the last, Select. Every folder in the range comes back with its ID and name,
  and uploads into all of them worked. So the folder screen is: one range selection → the app proposes the
  folder-to-student matches by name → the teacher confirms.
- **Still untested:** what happens if the teacher removes the app's access in their Google account settings
  (filing should fail loudly per student and say how to fix it).
- **Spike details and run steps:** [spike-folder-access.md](spike-folder-access.md).

---

## Data: the roster spreadsheet

One Google Sheet per school year, stored in Drive. The app is pointed at the current year's sheet; starting a
new year means making a new sheet and pointing the app at it.

| Tab           | Edited by | Columns                                                                  |
| ------------- | --------- | ------------------------------------------------------------------------ |
| `Settings`    | Teacher   | `key`, `value` (e.g. `year` = `2026-27`, `naming` = file name pattern)    |
| `Classes`     | Teacher   | `classId`, `label` (printed on cover, e.g. `Block B`), `naming` (opt.)   |
| `Students`    | Teacher   | `studentId`, `classId`, `first`, `last`, `folderId`, `naming` (optional) |
| `Assignments` | App       | `assignmentId`, `title`, `docId`, `created`                              |
| `Prints`      | App       | `timestamp`, `assignmentId`, `studentId`, `tabIds`, `tabTitles`, `pageCount` |
| `Submissions` | App       | `timestamp`, `assignmentId`, `studentId`, `fileId`, `fileName`, `pages`  |

- **Five classes**, each with its own roster, all in one sheet.
- **Student ID** is app-specific and includes the year (e.g. `26-0107`), so a leftover sheet from a past year is
  flagged instead of misfiled.
- **`folderId`** is the student's portfolio folder in Drive. Accept a full folder URL too and extract the ID.
- **Naming pattern** resolves student → class → settings. Tokens: `{assignment}`, `{first}`, `{last}`,
  `{class}`, `{date}`, `{studentId}`. Default: `{assignment} - {last}, {first}`.

---

## Part 1: Print cover sheets

### Teacher workflow

1. Write the prompt in Google Docs, leaving the **top band of page 1 blank** (the header spot).
2. In the app, paste the Doc link (or pick it from Drive).
3. If the Doc has tabs (e.g. several versions of an essay prompt), choose the tab to print.
4. Choose a class.
5. The app generates one PDF: the chosen prompt for every student on the roster, page 1 stamped with that
   student's name and QR code, in roster order.
6. Print.

### Tabs and versions

- The app reads the Doc's tab list (Docs API, `includeTabsContent`), including nested tabs. A Doc with one tab
  skips the choice.
- **Assignment = the Doc.** The tab is a version chosen at print time. Different classes can get different
  versions of the same assignment; file names and the make-up list treat them as one assignment.
- Each print is logged in `Prints` (which tab, which class, page count), so the review screen knows how many
  pages to expect for each student.
- Verified with a real 8-tab Doc: exporting the whole Doc gives every tab concatenated, so the app must export
  only the chosen tab. The per-tab export URL works and returns just that tab.

### Doors left open (not built yet)

Internally, a print job is a **list of students, each with their own list of tabs to print**. Today every
student gets the same single tab, but nothing else in the design assumes that, so these can be added later:

- **Supplemental materials**: append extra tabs (e.g. a graphic organizer) after the prompt. Each student's
  list just gets longer; page 1 is still the only stamped page.
- **Per-student versions**: give individual students a different tab (custom assignments).
- **Shuffling**: assign versions across a class automatically (e.g. alternate or randomize prompts).

To support this, `Prints` should record one row per student (or the per-student tab lists), not one per class,
so the review screen knows each student's expected page count. The QR payload does not need to change: the
student and assignment IDs are enough to look up what was printed for that student.

### How it works

- Export the chosen tab **once** as PDF. The Doc title becomes the assignment title.
- Register the assignment in the `Assignments` tab (create on first print; reuse on later prints of the same
  Doc).
- For each student, copy the pages and stamp page 1 only:
  - **Name** on the left of the header band, with the class label (e.g. `Block B`) under it, smaller and gray.
  - **QR code** on the right, 0.8 inch square with a quiet zone, student ID printed small beneath it.
- **Double-sided printing**: if the prompt has an odd number of pages, insert a blank page after each student's
  copy so the next cover sheet never prints on the back of the previous student's last page.
- Every student gets a sheet, including absent students (their sheet goes in the make-up folder).
- Option to print for selected students only (e.g. a lost sheet).

### Header band spec

- Letter size. Stamp area: top 1.1 inches of page 1, inside the left and right margins.
- The prompt Doc should use a top margin of at least 1.25 inches on page 1 (a template Doc makes this easy).
- Prompt Docs are written with the app in mind: no "Name:" / "Date:" line or other content in the stamp areas
  (top left for the name, top right for the QR code).
- Safety check: before generating, the app looks for existing text in the stamp areas of page 1 and warns if it
  finds any (an older Doc with a Name/Date header would otherwise print the student's name on top of it).

### QR payload

```
PF1|<studentId>|<assignmentId>
```

`PF1` marks this app and format version, so unrelated QR codes on student work are ignored. The assignment ID
in the code means a scan identifies its own assignment, and one scan can mix classes and assignments.

Rules carried over from hwg-rubricPrint (see "Lessons from hwg-rubricPrint" below):

- **The folder ID is never in the code.** Filing joins on the student ID and looks the folder up at upload time,
  so a folder that is created or re-pointed after printing still receives the work (rubricPrint §15).
- **A student ID is permanent once printed.** Never regenerated. A student dropped from a class stays in the
  data, so their late work still resolves (rubricPrint §20, §21).
- **The code sits in a fixed rectangle on page 1 only.** That rectangle is a contract shared by the stamper and
  the splitter; change one, change both. No other page carries a code, or it would start a phantom section
  (rubricPrint §2, §3).
- **Byte mode, a capped QR version, error correction M.** A payload that outgrows the budget fails loudly
  instead of quietly becoming a denser, harder-to-scan symbol (rubricPrint §4).
- **Preflight before printing:** the app decodes its own generated PDF through the same crop the splitter uses,
  and blocks printing if any code fails or lands outside its rectangle (rubricPrint's `verify-sheet`).
- **A reprint is byte-identical.** The code is derived from the IDs, not stored, and the exported prompt PDF is
  kept as a snapshot at first print, so a lost sheet reprints exactly, even if the Doc was edited since
  (rubricPrint §7, §13).

---

## Part 2: File a scan

### Teacher workflow

1. Scan the stack (any order, any mix of classes or late work) into one PDF.
2. Drop the PDF into the app.
3. Check the review screen; fix anything flagged.
4. Click upload.

### Splitting rules

- **Decode the known rectangle first.** Crop page 1's code area, Otsu-threshold the crop, then decode
  (rubricPrint §12: 2/5 → 5/5 on real paper). Only pages that fail get a full-page deep pass.
- A page with a valid code **starts a new section**; that section runs until the next coded page. Nothing else
  is inferred (rubricPrint §3).
- The **cover sheet stays in the saved file** (it is also the prompt, and students may write on it).
- **Every page is kept and filed, blank ones included.** A blank side is evidence the scanner caught it and the
  side really was empty. Blanks are labelled in review, never dropped (rubricPrint §5, which reversed an earlier
  drop-blanks design and deleted a whole subsystem).
- **The run always finishes, and quarantines what it is unsure of** (rubricPrint §28). A section with a clean
  boundary is ready to file. A section with an unreadable code, unknown student, pages before the first code, or
  a suspicious length is held as **unresolved**: shown as its page range, never filed until the teacher assigns
  or confirms it. One absent student never blocks thirty correct sections.
- **The arithmetic is shown on every run:** pages ready + pages unresolved = pages scanned.

### Review screen (required before any upload)

Shows each detected section: student, class, assignment, page thumbnails, page count, target file name. Flags:

- Pages with no owner (before the first cover sheet).
- A cover sheet whose QR code could not be read (a page that looks like a cover but has no code); the teacher
  can assign it by hand.
- Unknown student ID, or an ID from another year.
- Page count that is unusual for that assignment in this scan (e.g. 4 pages when most students have 2). Students
  add their own pages (lined paper), so the printed `pageCount` is only a minimum: fewer pages than were printed
  is a firm flag; more than the class norm is a soft one.
- The same student appearing twice in one scan.
- Students who already have a file for this assignment (will be saved as `(2)`).

The teacher can reassign a section, merge or split sections, drop pages, or exclude a section before upload.

### Workflow note: grade, then scan

rubricPrint's order is **collect → grade on paper → scan → split → file** (rubricPrint §13). The filed PDF is
then the graded artifact, and grading is the human check that the right work sits behind the right sheet,
before any scan exists. Recommended here too, but not enforced.

### Upload

- One PDF per section, uploaded to the student's `folderId`.
- File name from the naming pattern. If a file for this student and assignment already exists, save as
  `<name> (2).pdf`, `(3)`, and so on. Never overwrite.
- Append one row per file to `Submissions`.

---

## Part 3: Assignments

Every assignment printed this year, read from the roster sheet's `Assignments`, `Prints` and `Submissions` tabs.
Only work that went through the app is tracked, and only within the current year's sheet.

- **List** (left): each assignment with its first print date, number of classes, and a badge: `⏳ 14 owe` or
  `✓ all in`.
- **Detail** (right), for the selected assignment:
  - Totals: printed, turned in, still owe it.
  - **By class** table: class, version (tab) printed, printed / turned in / owe counts.
  - Actions: open the Doc; **Print more sheets**, which opens the Print screen with this assignment loaded.
- **Make-up list**: students who were printed a cover sheet and have no `Submissions` row yet, filterable by
  class, sorted by class then name. Each row has **Print their sheet** to reprint one student's cover (same
  version they were given).

The make-up list is "printed minus filed", so a student who was never printed a sheet (e.g. left out on purpose)
does not appear as owing.

---

## Architecture

- **Standalone web app** that runs in the browser. No backend: PDFs are processed locally and go straight
  to Google.
- **Google sign-in** via Google Identity Services (OAuth, token model). Own Google Cloud project in testing mode,
  teacher as the only test user. Scopes: `drive` and `spreadsheets`.
- **Proposed libraries** (to confirm at build time):
  - TypeScript + Vite
  - `pdf-lib`: copying pages, stamping, inserting blanks, splitting
  - `pdf.js`: rendering scanned pages for QR reading and thumbnails
  - A QR generator (e.g. `qrcode`) and a QR reader (e.g. `zxing-wasm` or `jsQR`)
- **Testability**: stamping, splitting, QR reading and review logic sit behind a thin Google layer, so they can
  be built and tested with sample PDFs before any Google setup.

### Risk to check early: exporting a single tab

The Drive API's PDF export may not support choosing a tab. The Docs web export URL does
(`docs.google.com/document/d/<id>/export?format=pdf&tab=<tabId>`; confirmed on a publicly shared Doc), but
it is untested with the teacher's sign-in, and a browser page may be blocked from calling it directly (CORS). Because the app runs locally, the dev server can relay that request with the
teacher's token if needed. Verify this in step 3 before relying on it.

### Build order

1. Core PDF logic with local files: stamp + merge, then QR read + split. Test with a printed-and-scanned sample.
2. Review screen.
3. Google layer: sign-in, read the roster sheet, export Doc, upload files, write `Assignments` / `Submissions`.
4. Assignments screen and make-up list.

---

## Lessons from hwg-rubricPrint

`c:\dev\hwg-rubricPrint` already prints coded cover sheets and splits class scans, and has field-tested both.
Its `docs/decisions.md` is the source for the rules marked "rubricPrint §n" above. The rest that apply here:

- **The app proposes, a person confirms** (§6). Nothing structural happens invisibly: boundaries, folder
  matches, page moves.
- **The roster is named, never defaulted** (§16). No fallback to sample data, ever: a real class split against
  a sample roster fails silently and looks like a scanner fault.
- **Memory is the real limit, not time** (Known limits). Its splitter needed ~1.7 GB for a 35-student scan and
  ~4.3 GB for 150 students, in native canvas and pdf.js buffers. A code that will not decode roughly doubles
  both. So: one class per scan as the normal case, render the code crop rather than the whole page where
  possible, one reused canvas, release each page after use. Filing is a laptop job; an iPad tab will not
  survive a full year group.
- **Archive each run** (§17): a small report (what was filed where, what was unresolved, the scan's hash), not a
  copy of the scan.
- **Moving pages between sections** is the gap rubricPrint never closed. The review screen here has it from the
  start.
- **Served as an installable PWA** (§25): the URL is what makes it shareable, and installing exempts it from
  iOS's ~7-day storage eviction.

## Decisions

- **Hosting**: runs locally (`npm run dev`). The OAuth client's authorized origin is the local dev URL.
- **Scanning**: 300 dpi. Each scan is one PDF; a scan may be the whole class or just a few make-ups, so small
  scans must be as easy to process as full ones.
- **Subfolders**: not planned, but keep the door open. Upload goes through a single "resolve target folder"
  step that, for now, returns the student's `folderId`. A future optional `subfolder` pattern (in `Settings` /
  `Classes`, using the same tokens as `naming`, e.g. `{class}/Unit 3`) would resolve or create subfolders there,
  with no other changes needed.
