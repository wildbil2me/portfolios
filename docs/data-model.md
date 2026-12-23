# Portfolios data model

> **Settled 2026-12-13.** Roadmap Phase 0. It goes with [core-contract.md](core-contract.md), whose
> § Decisions settles the points this document depends on. Shapes and conventions follow Planbook's `docs/data-model.md`, because the
> core's block will live inside Planbook's year document.

Two things are described here:

1. **The core's block**: the `portfolios` key holding prints, filings and runs. It is identical in both
   forms and written only by the core (core-contract.md § 2c).
2. **The standalone's year document**: the classes, students and assignments the standalone keeps
   itself, with the block inside it. The module has no equivalent; Planbook's document already is one.

## Conventions, all Planbook's

- **One JSON document per school year**, in IndexedDB, one record per year. Whole-document save, `rev`
  bumped per save.
- **Ids are opaque, prefixed, short base36**: Planbook's `newId(prefix)`. Nothing compares an id to a
  literal or parses one. The core's prefixes are **`pj_`** (print job), **`fl_`** (filing) and **`rn_`**
  (run). None of them is among Planbook's `a c e k l p s t tm tr u`.
- **Timestamps are local ISO with offset** (`2026-12-14T08:40:00-05:00`), never `Z`.
- **Absent is the default.** Optional keys are absent, not `""` or `null`, unless this document says
  otherwise. The block itself is absent until its first write.
- **Records are objects, never bare values**, so a field can be added later without a polymorphic
  array: Planbook's score-cell rule.
- **Append-only where it is history.** Prints, filings and runs are appended and never edited,
  with one exception: a run's `status` and totals are completed in place when it ends (§ Runs).
- **No student data beyond names and ids**: no accommodations, guardians, contacts or grades
  (DESIGN.md § The standalone's roster; ROADMAP Ship 1 criterion "Student data contained").

---

## The block

```jsonc
"portfolios": {
  "v": 1,                     // the block's own shape version; Planbook's schemaVersion is not touched

  "prints": [{
    "id": "pj_…",
    "at": "2026-12-14T07:52:10-05:00",   // when the teacher confirmed printing, not when the PDF was built
    "assignmentId": "…",                  // opaque; the shell's assignment
    "classId": "…",
    "docId": "…",                         // the Google Doc printed from
    "tabs": [{ "id": "t.mlt5zny3u1ls", "title": "Prompt 3" }],  // in print order; one today
    "pages": 3,                           // pages in one copy, before padding
    "padded": true,                       // odd page count: a blank page after each copy; absent = none
    "snapshot": "…",                      // Drive file id of the exported PDF, in the snapshots folder
    "sha256": "…",                        // of the snapshot's bytes, so a reprint can prove it is the same
    "copies": [{ "studentId": "…" }],     // one per student printed, in print order
    "reprintOf": "pj_…"                   // absent unless this job reprinted sheets from an earlier one
  }],

  "filings": [{
    "id": "fl_…",
    "run": "rn_…",                        // the run's `at` is the filing's date
    "studentId": "…",
    "assignmentId": "…",
    "folderId": "…",                      // where it actually went: the mapping at filing time, as evidence
    "fileId": "…",                        // Drive's id: the permanent handle, survives a rename or move
    "name": "Crucible essay - Adeyemi, Joy (2).pdf",   // the name it was given
    "pages": [7, 12]                      // the scan's page range, inclusive, after review
  }],

  "runs": [{
    "id": "rn_…",
    "at": "2026-12-15T15:30:02-05:00",
    "status": "filing",                   // "filing" while uploading → "done"; see § Runs
    "scan": { "name": "Block B 12-15.pdf", "bytes": 48213775, "sha256": "…" },  // the scan is not kept
    "pagesScanned": 70,
    "pagesFiled": 56,                     // completed at the end
    "pagesUnresolved": 14,                // pagesFiled + pagesUnresolved = pagesScanned, on every run
    "unresolved": [{ "pages": [1, 2], "reason": "leading_pages" },
                   { "pages": [41, 44], "reason": "unknown_student", "studentId": "2026-0099" }],
    "refused": [{ "studentId": "…", "assignmentId": "…", "pages": [13, 16], "why": "upload_refused", "status": 403 }],
    "open": [{ "studentId": "…", "assignmentId": "…", "pages": [17, 20],   // uploads started and not yet
               "name": "Crucible essay - Adeyemi, Joy.pdf", "folderId": "…" }]  // recorded; see § Runs
                                          // here 6 unresolved + 4 refused + 4 open = 14, so still "filing"
  }]
}
```

### Prints

- **One record per print job, with one `copies` entry per student.** One record per student would
  repeat the Doc, tab, snapshot and date thirty times. One record per class with no per-student entries
  would close the doors DESIGN.md § Doors left open keeps open. So a copy is an object: today it holds only
  `studentId`, and per-student tabs or versions later become optional fields on it (`tabs`, `pages`),
  present only where a student differs from the job.
- **Written when the teacher confirms printing**, not when the PDF is generated. A PDF made and thrown away
  printed nothing, and must not put anyone on the make-up list.
- **A reprint is a new job** with `reprintOf` and the same `snapshot`. It is not an edit to the old one.
- **`pages` is a minimum, not an expectation.** Students add lined paper, so fewer pages than printed is a
  firm review flag and more is a soft one (DESIGN.md § Review screen).
- **Paper size is not recorded.** Every print is US Letter by rule (DESIGN.md § Decisions); a Doc of another
  size never reaches a print record.

### Filings

- **One record per file uploaded**, written as the upload lands, never in a batch at the end, so a dropped
  connection keeps what was filed and a resumed run skips it (ROADMAP Phase 5).
- **`(2)` and `(3)` are counted from here**, never from the folder, which the app cannot list
  (DESIGN.md § Direction). The number of earlier filings for the same `studentId` + `assignmentId` decides
  the suffix, **counted just before each upload, this run's own filings included** (WO-5.5,
  `core/logic/file-job.js`). So two sections of one student in one run are none and `(2)`, and the next run
  goes on from `(3)`. The number a review row shows is a forecast, that every earlier section of the pair in the
  scan is filed too. When one is not (refused, not confirmed), the next is numbered without it, its row and the
  result then say the name it was filed under, and the one left out, filed later, takes the next number.
- **An upload in a run's `open` counts toward the suffix as a filing does** (WO-5.5), in this run or an earlier
  one, except the entry of the section being named. Its file may be in the folder, and two files with one name
  cannot be told apart; a skipped number does no harm. When WO-5.7 finds it did land, the entry becomes a filing
  and the count is the same. When it did not, the entry goes and the count drops by one: if another filing
  was numbered past it meanwhile, the next would take that number again. Whoever settles `open` (WO-5.7) must
  decide that case; nothing removes an ended run's entry until then.
- **`folderId` is evidence, not a lookup.** The next filing for that student reads the student's current
  folder (rubricPrint §15). This field records where this file actually went.
- **A file later deleted in Drive is not removed here.** Phase 5's check against Drive (`appProperties`
  tags) names it at check time. Whether that check also writes a marker is decided in Phase 5.

### Runs

- **Written at the start, as `"filing"`, and completed at the end** with `"done"`, the page totals and the
  unresolved ranges. Every filing names a run that exists, and a run left at `"filing"` on the next load is shown as
  interrupted, with its filings intact. This in-place completion is the one edit the block allows.
- **`open`: the run's uploads started and not yet recorded** (WO-5.1). A list of
  `{ studentId, assignmentId, pages, name, folderId }`, the same fields a filing will carry, less the
  `fileId` Drive has not given yet. One entry is added, **and its save awaited** (core-contract.md § 2c),
  **before** each upload starts, and removed **in the same save that writes that upload's filing**, so on
  disk an upload that may have landed is always in `open` or in `filings`. *Why:* a crash between Drive
  saying "uploaded" and the filing landing on disk would otherwise leave a file in a student's folder that
  the record does not know, and the next run would file it again. The entry is the trace that the upload
  may have happened.
- **An entry leaves `open` only when the outcome is known** (settled by WO-5.4, `core/logic/file-job.js`).
  Refused by a 4xx, or by the sign-in (401): Drive certainly made no file, so the entry is removed in the save
  that writes its `refused` entry. No answer, an answer cut off, a 5xx or an error in the app: the file may be
  in the folder, so the entry stays, and is not in `refused`. An entry whose upload never started (a save
  failed first, the folder was removed) is removed.
- **Every page of an ended run is in exactly one place**: `filings`, `unresolved` (a section that reached no
  upload), `refused` (an upload Drive refused) or `open`. `pagesFiled` is the first's pages, and
  `pagesUnresolved` the other three's. `unresolved`, `refused` and `open` are absent when empty. Each
  `unresolved` entry carries `studentId` and `assignmentId` when the section has a code, and a `refused` entry
  carries Google's `status` when it gave one.
- **A run ends `"done"` only when `open` is empty.** One that reached its end with an unknown upload stays
  `"filing"`, with its totals written (the open pages in `pagesUnresolved`), because it is what the next point
  describes and WO-5.7 settles it the same way: whoever settles `open` counts the totals again and sets
  `"done"`. A run cut short by a crash, a lost lock or a failed save has no totals: they are counted from its
  filings (`core/logic/run-record.js` `interruptedRuns()`).
- **A run that pauses and goes on is one run; a section filed again after its run ended is a new one** (WO-5.6,
  `core/logic/file-job.js`). A pause (a refused sign-in, or no answer from Google) has not ended the run: going on
  adds to the same one, and it ends once. On disk a paused run looks like any run still going: `"filing"`, its
  filings, and in `open` only an upload that may have landed, so if the page closes it is shown as cut short, and
  truly. **A run that has ended is never edited.** A refused section filed later (**Pick this folder…**, **File
  again**), or the sections left when filing was stopped, are a **new run of the whole scan**: the same `scan`, every
  section not sent in `unresolved`, usually as `not_confirmed`, which means not confirmed *for this run*. So its
  `pagesUnresolved` counts pages an earlier run filed. **What a scan came to is therefore its runs together**,
  joined by `scan.sha256`; `interruptedRuns()` gives the other runs' filings (`others`) and the uploads they left
  unknown (`doubtful`) beside the run's own. Editing the first run's `refused` would have lost that Google refused.
- **A run left `"filing"` with entries in `open` is an interrupted run whose open uploads are unknown**:
  each may or may not be in Drive. WO-5.7 settles them against Drive by their tags (`appProperties`).
  `open` is part of the run, the one record already completed in place, so it adds no new kind of edit.
- **Written on every run, including one that filed nothing** (rubricPrint §17: the refused run is the one
  somebody needs to reconstruct).
- **The scan is not kept.** Its name, size and SHA-256 prove which bytes the run describes; keeping the
  paper and the scan until the filed copies are checked is a desk rule (ROADMAP § The risk).
- **Reasons are the core's error names** (`leading_pages`, `unknown_format`, `unreadable_payload`,
  `cover_unread`, `unknown_student`, `unknown_assignment`, `duplicate_code`, `suspicious_length`,
  `no_folder`, `split_off`, `excluded`, `not_confirmed`, `pdf_failed`, `not_attempted`, `already_filed`,
  `may_be_filed`, `upload_refused`, `not_signed_in`), as in rubricPrint §28. `split_off` (pages the
  teacher split off and has not assigned) and `excluded` (pages the teacher excluded, never filed) are the
  review's (`app/core/logic/review.js`, WO-4.8); filing's (`app/core/logic/file-job.js`, WO-5.4) are
  `not_confirmed` (ready, but the teacher did not confirm it), `pdf_failed` (its pages could not be copied into
  a PDF), `not_attempted` (the run stopped first), and `already_filed` and `may_be_filed` (an earlier run of this
  scan, on the same page, filed it or may have: WO-5.6) in `unresolved`, where `unknown_student`,
  `unknown_assignment` and `no_folder` may also be filing's own, found at upload time; and `upload_refused`
  and `not_signed_in`, the two `refused.why` can be; the rest are the quarantine's
  (`app/core/logic/quarantine.js`, WO-4.5), which says what each means; a section held for several keeps
  the first in that order as its `reason`. `cover_unread` (WO-4.12) is a page where the reader saw a QR
  code's finder squares but decoded nothing: a cover whose code was defaced, which the teacher confirms
  from its name block (WO-4.8).

### Derived, never stored

| Question | Answer, from the block |
|---|---|
| Was this student printed this assignment? | A `prints` copy with their `studentId`, on a job with that `assignmentId` |
| How many pages should come back, at least? | `pages` of the newest such job |
| Has it been turned in? | Any `filings` entry for that `studentId` + `assignmentId` |
| **Make-up list** | Printed minus filed. A student never printed a sheet never owes it. |
| Suffix for the next filing | Count of earlier filings for that pair, and of uploads still in a run's `open` (§ Filings): 0 → none, 1 → `(2)`, 2 → `(3)` |
| Assignment totals per class | Count copies and filings, grouped by the print job's `classId` |

### Size

Planbook budgets its whole year document at 3–6 MB. The block's estimated size, for **five classes of 30,
30 filed assignments a year**:

| | Count | Each | Total |
|---|---|---|---|
| Print jobs | 150 + ~50 reprints | ~400 B + ~30 B per copy | ~0.25 MB |
| Filings | 4,500 | ~220 B | ~1.0 MB |
| Runs | ~200 | ~400 B, more when many sections are left unconfirmed (~110 B each) | ~0.08 MB |
| **Block** | | | **~1.3 MB** |

The snapshot PDFs are **not** in the block, since they run from tens of KB to a few MB each
(core-contract.md § 2d). The owner accepted ~1.3 MB inside Planbook's document, to be measured
after Ship 1 (core-contract.md decision 2).

### In Planbook (Phase 7, recorded now so it is not missed)

- The block is a new top-level key. Planbook's restore validates top-level keys against
  `newYearDocument()`, and its backup nag counts collections in `hasSomethingToLose()` (Planbook
  `docs/data-model.md` § Backups). **Both must learn `portfolios` in the same work order that first writes
  it**, or a backup holding filings will not restore, or will not nag.
- The block's `v` is migrated by the core, not by Planbook's `MIGRATIONS`, so a core change never needs a
  Planbook schema bump.
- **The module's `store.update(fn)` must return the same promise the standalone's does** (core-contract.md
  § 2c, WO-5.1): `true` once a write holding the change has landed, `false` if it failed. Planbook's own
  `update(mutate)` returns the live document and starts a debounced write it gives no handle to, so the
  module's store builds the promise over Planbook's save loop (`flush()` resolves only when nothing is left
  to write, which is not the same answer). Without it the core cannot make a run's `open` entry durable
  before an upload, and filing in Planbook loses the guarantee § Runs describes.

---

## The standalone's year document

The module never sees this. It is the standalone's roster source and store, in Planbook's shape so that
moving a class across is a translation of ids, not of structure (rubricPrint §20).

```jsonc
{
  "schemaVersion": 1,
  "docId": "…",                // uuid; stable for the year
  "year": "2026-2027",
  "rev": 12,
  "updatedAt": "…",

  "classes": [{
    "id": "c_…",
    "name": "Block B",          // printed on the cover as the class label
    "archived": false,          // hides the tab, keeps everything (Planbook's rule)
    "roster": ["<studentId>", …]
  }],

  "students": [{
    "id": "…",                  // a Planbook s_…, a CSV id, a random K7M3QX, or typed by hand
    "idFrom": "csv",            // "planbook" | "csv" | "random" | "manual"; how the id was set
    "first": "Joy",
    "last": "Adeyemi",
    "folderId": "…",            // absent = no folder yet; the core reads it, never writes it
    "folderName": "Adeyemi, Joy – Portfolio"   // as the Picker returned it; for display and re-matching
  }],

  "assignments": [{
    "id": "a_…",
    "title": "Crucible essay",
    "docId": "…",               // reuse on a later print of the same Doc; matched on in a move to Planbook
    "created": "…"
  }],

  "portfolios": { /* the block above */ }
}
```

- **A student is never deleted while a sheet may be out**: a dropped student leaves the roster and stays
  in `students` (rubricPrint §20, §21; ROADMAP Phase 1 "re-import reconciles on ids").
- **Student ids are the app's own codes, never school-issued** (the owner, 2026-12-13). Preference:
  Planbook's `s_…` or the CSV's id column, then a **random code**, generated as a confirmed act at
  creation or import (rubricPrint §21). The teacher may override any id by hand.
  - **A random code is 6 characters from `23456789ABCDEFGHJKMNPQRSTUVWXYZ`**: no `0 O 1 I L`, so it can
    be read off a sheet and typed without a mix-up. That is 887 million codes; each is checked against
    every student in the year and redrawn on a clash.
  - **An id is permanent from the student's first print** (rubricPrint §21). A manual override is allowed
    only before then. After it, the field is locked and says why: the old id is on paper, and a changed id
    would turn that sheet into `unknown_student`.
  - **Overriding a Planbook `s_…` warns** that the student will no longer reconcile with Planbook if the
    class moves to the module (core-contract.md decision 3).
  - **Every id must meet [qr-spec.md](qr-spec.md) § 1** (24 characters, the id alphabet), checked on
    import and on manual entry, and refused by name. Ids that clash are refused (`roster_id_collision`).
  - `idFrom` records how each id was set. It is what lets a re-import know a CSV id from a generated one.
  - In the **module**, every id is Planbook's `s_…`, and Planbook owns it; there is no override.
- **`folderId` sits on the student, in both forms.** Planbook will hold it on its `students[]` (ROADMAP
  Phase 7), so the standalone does the same, and the core's folder lookup reads the same field either way.
  *(The owner's call, 2026-12-13, core-contract.md decision 5. DESIGN.md § Direction first put the
  standalone's folder ids in the record store.)*
- **Assignments are the standalone's own.** The core is handed `{ id, title }` and never writes this array
  (core-contract.md § 2b).
- **Backup nag ("something to lose")**: any student, any `folderId`, any print, any filing.
- **`localStorage`** holds UI preferences only, prefixed `portfolios_`. The `pfspike:` keys belong to the
  spikes and go when they do.
