# `data/samples/` — fictional fixtures

Everything here is made up: names, ids, Drive folder ids, file ids and hashes. **Nothing real ever goes in
this folder**; real files go in `data/`, which git ignores ([CLAUDE.md](../../CLAUDE.md) § Student data
stays out of the repo). The Drive ids are not Drive ids (`fakeFolderId0001`), so nothing here can point at a
real folder.

## Backup and restore (WO-1.7)

Read by `tools/tests/backup.test.mjs`, and dropped by hand in [TESTING.md](../../TESTING.md) § WO-1.7.

| File | What it is | What a restore does with it |
|---|---|---|
| `portfolios-2026-2027-sample-backup.json` | A Portfolios 2026-2027 year: 2 classes, 4 students (3 with a Drive folder), 1 assignment, 1 print, 2 filings, 1 run | Recognised and checked; the confirmation names both sides; restores |
| `portfolios-newer-schema-backup.json` | The same year written by a newer Portfolios (`schemaVersion` 2, and a field this build does not know) | Refused: written by a newer version |
| `malformed-backup.json` | The sample cut off after 400 characters | Refused: not JSON, or a damaged JSON file |
| `not-a-portfolios-backup.json` | A JSON file from somewhere else (no `docId`) | Refused: not a Portfolios backup |
| `planbook-shaped-backup.json` | A small hand-made Planbook year backup (`deviceId`, `letterScale`, `teacher`, `scores`, `attendance`) | Refused by name: a Planbook backup, which is WO-1.12's import |

Every refusal ends "Nothing on this computer has been changed."

### The id checks on a restore (WO-1.16)

Each is the 2026-2027 sample above with one thing changed. Read by `tools/tests/backup.test.mjs`, and
restored by hand in [TESTING.md](../../TESTING.md) § WO-1.16.

| File | What is changed | What a restore does with it |
|---|---|---|
| `portfolios-refused-duplicate-id-backup.json` | The second student's id is `K7M3QX`, the first student's | Refused, naming `K7M3QX`: 2 students with one id |
| `portfolios-refused-bad-id-backup.json` | The third student's id is `H2N 5ZC`, with a space | Refused, naming `H2N 5ZC` and the space (U+0020) |
| `portfolios-extra-student-field-backup.json` | 3 fields data-model.md does not name inside students: `nickname` and `testNote` on the first, `seat` on the fourth | Restores; the confirmation says 3 fields will be removed, and the restored students hold none of them |

## An id typed by hand (WO-1.10)

Read by `tools/tests/roster-id-edit.test.mjs`, and restored by hand in [TESTING.md](../../TESTING.md)
§ WO-1.10. The 2026-2027 sample above serves too: its print locks `K7M3QX` and `P4R8TW`, and `H2N5ZC` and
`D9F6GJ` are free to edit.

| File | What it is | What the id dialog does with it |
|---|---|---|
| `portfolios-2025-2026-id-edit-backup.json` | A Portfolios 2025-2026 year: 1 class (*Sample Block P*), 3 students, 1 print. `s_samplepb01` came from Planbook (`idFrom: "planbook"`), `R4TM9P` is an unprinted random code, `W3XK8N` is in the print | `s_samplepb01` opens with the Planbook warning; `R4TM9P` edits plainly; `W3XK8N` is locked, *already on paper* |

It is a different school year from the sample above, so restoring it never replaces 2026-2027.

## Class lists for the CSV import (WO-1.9)

Read by `tools/tests/csv.test.mjs` and `tools/tests/roster-csv.test.mjs`, and chosen by hand in
[TESTING.md](../../TESTING.md) § WO-1.9. The names are the interface mockup's, made up; the emails end in
`.invalid`, which cannot be a real address; the folder ids start `fake`. `.gitattributes` keeps these files
byte for byte, so the first one keeps the byte-order mark and CRLF endings Excel's "CSV UTF-8" writes.

| File | Headers, and what they are read as | What the import does with it |
|---|---|---|
| `roster-block-c-no-ids.csv` | `Student Name` full name · `Section` class · `Portfolio` folder · `Email` not imported. BOM, CRLF, quoted `Last, First` names, a doubled quote, an empty last line | No id column: 5 codes, made only on import. Three folder links and ids stored as folder ids; row 4's link to a *file* is named and not stored |
| `roster-two-periods-with-ids.csv` | `First Name` · `Last Name` · `Student ID` · `Period` class · `Folder ID`. LF, no final line break | Two classes (*Period 1*, *Period 2*), ids from the file |
| `roster-last-first-header.csv` | `"Last, First"` full name · `ID` · `Class` | Ids from the file, and 1 code for the row whose id cell is empty |
| `roster-given-surname.csv` | `Given name` first · `Surname` last · `Student number` id · `Block` class · `Drive folder` folder. Row 3 is missing its last column | Imports; the short row has no folder |
| `roster-name-only.csv` | `Name` full name, written `First Last`; no class column | The teacher names the class; 3 codes |
| `roster-refused-bad-id.csv` | `"Last, First"` · `Student ID` · `Class` | Refused: `2026\|0042`, `Mason Brennan` and a 25-character id break qr-spec.md § 1 |
| `roster-refused-id-clash.csv` | the same | Refused: rows 3 and 4 share `MB2026`, and row 5's `K7M3QX` is already a student in the sample backup's year |
| `roster-refused-no-name.csv` | the same | Refused: row 3 has an id and no name |

Every refusal names the row and the id, and nothing is saved.

### Demo class lists, for trying the app by hand

No test reads these. Each one imports cleanly, and the three can go into the same year: no class name or id
in them is used by another demo file, by the files above or by the sample backup.

| File | Headers, and what they are read as | What the import does with it |
|---|---|---|
| `roster-demo-three-periods.csv` | `Student Name` full name (`Last, First`) · `Period` class · `Email` not imported. Excel's "CSV UTF-8": BOM and CRLF. Accents, hyphens and an apostrophe in names | Three classes (*Period 3* 8, *Period 4* 9, *Period 5* 9): 26 codes, made only on import. A class-sized Roster screen |
| `roster-demo-honors-with-ids.csv` | `First Name` · `Last Name` · `Student ID` · `Class` · `Drive Folder` (links, a bare id, blanks) | One class, *English 9 Honors*, 8 students with ids from the file; 3 folders stored as folder ids |
| `roster-demo-step5-three-students.csv` | `Name` full name (`Last, First`) · `Class` | One class, *Step 5 Demo*, 3 codes. The shape [TESTING.md](../../TESTING.md) § WO-1.9 step 5 asks for, for a dry run. Step 5 itself still wants a file exported from Excel or Sheets |

## A class list brought in again (WO-1.11)

Read by `tools/tests/roster-reconcile.test.mjs`, and chosen by hand in [TESTING.md](../../TESTING.md)
§ WO-1.11. LF, no byte-order mark. No other file here uses their ids, or *Sample Block R*; *Period 1* is
also a class of `roster-two-periods-with-ids.csv` (the name the work order's Acceptance gives), so do not
import those two into one year by hand unless a re-import is what you want.

| File | Headers, and what they are read as | What the import does with it |
|---|---|---|
| `roster-reimport-before.csv` | `First Name` · `Last Name` · `Student ID` · `Class` · `Folder ID` | One class, *Sample Block R*: 4 students (`RB2026A`–`RB2026D`), 3 with folders |
| `roster-reimport-after.csv` | the same; the class written `sample block r` | Brought in after the first, it updates *Sample Block R*: `RB2026E` (Castellano, Wren) added, `RB2026C` renamed Lindqvist → Lindqvist-Hale, `RB2026B` (Marchetti, Felix, with a folder) taken off the roster and kept in the year. Tomas's blank folder cell keeps his folder |
| `roster-class-name-case.csv` | `Name` full name (`Last, First`) · `ID` · `Class`, written `Period 1` and `period 1` | One class, *Period 1*, of 3 |

The same id is the same student, so a re-import changes no id; a file with no id column over a class with
students is refused (try `roster-block-c-no-ids.csv` twice), and no code is made.

## A Planbook year backup (WO-1.12)

Read by `tools/tests/roster-planbook.test.mjs`, and chosen by hand in [TESTING.md](../../TESTING.md)
§ WO-1.12 through *Import a class list…*. Planbook's ids (`s_…`, `c_…`) are made up like everything else.

| File | What it is | What the import does with it |
|---|---|---|
| `planbook-sample-backup.json` | rubricPrint's fictional sample (`c:\dev\hwg-rubricPrint\data\planbook-sample-backup.json`): 4 classes, one archived, 60 students named for writers. Copied with two changes: the `teacher` block reads *Sample Teacher*, *Sample School*; and five students are given **fictional sensitive data** in Planbook's shapes (`supports` with an IEP or 504 plan, accommodations and `medical`; `guardians`; `counselor`; `notes`; an `email` ending `.invalid`; a `phone` of `555-01xx`), so a test that searches the saved year for them is searching for something | 3 classes offered (*Period 1 — English 10* 24, *Period 3 — English 10* 18, *Period 6 — English 9* 12); the archived *Period 2* is not. Imports 54 students with their `s_…` ids and `idFrom: "planbook"`, and none of the sensitive fields. Chosen again, every class is *Already here* and the button reads *Nothing to change* |
| `planbook-dangling-roster-backup.json` | A small hand-made backup: *Sample Period D1* (2 students) and *Sample Period D2*, whose roster lists `s_samplegone`, an id with no student | Refused while D2 is chosen, naming `s_samplegone`; nothing is saved. Leave D2 out and D1 imports |

`planbook-shaped-backup.json` (above, WO-1.7) is a Planbook backup too: the restore refuses it and points
at this import, and the import offers its one class.

## A Doc's tabs (WO-3.7)

Read by `tools/tests/print-tabs.test.mjs`. A Docs API `documents.get` answer with `includeTabsContent=true`,
made by hand in the shape the API documents (and the tab-export spike logged), holding no student data and
no real Doc id (`fakeDocId0001`).

| File | What it is | What the tab step does with it |
|---|---|---|
| `docs-tabs-nested.json` | *Sample Essay Prompt (fictional)*: 7 tabs, 3 top-level. *Version A* (Letter) holds *extended time* (Letter), which holds *large print* (611.9999 × 792.0001 pt, within 1 pt), and an *A4 copy* (595.28 × 841.89 pt); *Version B* is Letter turned sideways (792 × 612); *Version C (pageless)* is Letter in pageless mode and holds a *Rubric* whose page size is not given | Lists all 7 in that order, indented 0 1 2 1 0 0 1; refuses the A4 copy and Version B (`not_letter`), with no Choose; the rest can be chosen |

## The review's 30-student class (WO-4.7)

Read by `tools/tests/file-review.test.mjs` and `tools/make-review-scan.mjs`, and restored by hand in
[TESTING.md](../../TESTING.md) § WO-4.7. It is the 2024-2025 year, so restoring it replaces no other sample
and no real year.

| File | What it is | What it is for |
|---|---|---|
| `portfolios-2024-2025-review-30-backup.json` | A Portfolios 2024-2025 year: 1 class, *Sample Review Block*, 30 made-up students named for trees (`RV01HN` to `RV30PA`), each with a made-up folder (`fakeFolderIdR001`…); 1 assignment, *Unit 3/4: Sample essay* (a `/` and a `:` in its title, so the file names show them replaced); 1 print of all 30, 2 pages; nothing filed | `node tools/make-review-scan.mjs` makes the class's scan from it into `data/review-30-scan.pdf` (not committed): one leading page, one unreadable code, one long section. Dropped on the File screen it shows 28 ready sections and 2 unresolved. `--short` makes `data/review-30-scan-short.pdf`, with one short section too: 27 and 3. `--duplicate` (WO-4.14) makes `data/review-30-scan-duplicate.pdf`, 62 pages: *Rowan, Cleo*'s cover and page 2 again, whole, at the end, so both her sections are held ✕ Twice (26 ready, 4 held, 55 + 7 = 62); **Both are theirs** makes both ready, no suffix and `(2)` (59 + 3 = 62), or `(3)` and `(4)` restored over the filed year below |
| `portfolios-2024-2025-review-30-filed-backup.json` | The same year (same `docId`), `rev` 5, with 3 made-up filings and 2 runs in its record: *Alder, Bram* (`RV02RA`) filed once for *Unit 3/4: Sample essay*, *Rowan, Cleo* (`RV03ZN`) twice; the file ids are `fakeFileId…`. Nothing else differs (`file-review.test.mjs` holds it so) | WO-4.11: restore it, then drop `data/review-30-scan.pdf`: Bram's file name ends `(2)` with "Already filed once: this will be (2)", Cleo's `(3)`, nobody else's has a suffix. Restoring it replaces the year above (one `docId`); restore that one to go back |
| `portfolios-2024-2025-review-mixed-backup.json` | WO-4.9: the same year (same `docId`), `rev` 7, and the same 30 students and folders, in **three classes**: *Sample Block 2* (`RV01HN`–`RV10EA`), *Sample Block 4* (`RV11NN`–`RV20JA`, and *Cedar, Esme*, `RV05QN`, who is on Block 2 too) and *Sample Block 10* (`RV21SN`–`RV30PA`); **two assignments**, *Unit 3/4: Sample essay* (2 pages, printed to all three classes; Block 4's print is from before Esme joined) and *Unit 5: Sample lab report* (4 pages, printed to Block 2, then Block 4); 5 prints; nothing filed | `node tools/make-review-scan.mjs --mixed` makes `data/review-mixed-scan.pdf` (not committed), 39 pages: 14 make-ups from all three classes and both assignments (`MIXED_STACK` in the script). Dropped on the File screen it shows *Sequoia, Wren*'s 1-page essay held ✕ Short first, then 13 ready sections in groups: the essay in Blocks 2, 4 and 10 (4, 2 and 2), the lab report in Blocks 2 and 4 (2 and 3); 38 + 1 = 39. *Pine, Lark*'s 3-page essay and *Spruce, Nell*'s 5-page lab report are ⚠ Long, each against its own assignment. Esme's essay is under Block 2 and her lab report under Block 4. Restoring it replaces the years above (one `docId`); restore `portfolios-2024-2025-review-30-backup.json` to go back |
