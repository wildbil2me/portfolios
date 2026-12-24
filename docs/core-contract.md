# The core/shell contract

> **Settled 2026-12-13.** Roadmap Phase 0. The owner's five decisions are at the end. The record it refers to
> is [data-model.md](data-model.md).

Portfolios ships as **one core and two shells** ([DESIGN.md](DESIGN.md) § Direction): the standalone at
portfolios.hwgteach.com, and later a module inside Planbook. This document says what crosses the seam
between them. It is written before any core code exists, so the first line of core code is already on the right side.

**The test for every line of core code:** could it run unchanged inside Planbook, handed Planbook's data?
If it reads a CSV column, a Planbook field, `localStorage`, IndexedDB, the DOM or the network, it is on the
wrong side.

---

## 1 · What the core is

| In the core | Not in the core |
|---|---|
| The QR payload: encode, parse, validate ids against [qr-spec.md](qr-spec.md) | Where classes, students and assignments come from |
| Stamping page 1, blank-page padding, preflight decode | Where the record is kept, and how it is saved |
| Splitting: the boundary rule, blanks kept, quarantine, the arithmetic | Sign-in, tokens, any `fetch` |
| Review logic: flags, moves, merges, splits, assigning an unresolved range | Screens, the header, class tabs, `.screen-nav` |
| File naming, `(2)`/`(3)` from the record | The Picker |
| Building print, filing and run records, and reading them back (make-up list = printed − filed) | CSV parsing, Planbook backup reading |
| Proposing folder-to-student matches by name: one-to-one or unsure, never a guess, and never a write (`core/logic/folder-match.js`, WO-2.4) | Showing the proposals, and writing the `folderId` and `folderName` the teacher confirms (§ 4) |

The core has **two layers**, because only one of them can be tested in bare Node:

- **`core/logic/`**: pure functions over plain objects. No libraries, no DOM. Tested by dependency-free
  Node scripts before every push (DESIGN.md § Decisions, Testing).
- **`core/pdf/`**: stamping, splitting and decoding, using the vendored libraries (pdf-lib, fontkit,
  pdf.js, jsQR, the Noto Sans fonts; [libraries.md](libraries.md)). **The shell loads them and hands them
  in** as one object, so `core/pdf/` never names a path or reads a global. It may touch a canvas; it still
  never touches the network, the store or a shell.
  Its decisions are delegated to `core/logic/`. The boundary rule, for example, is a logic function handed
  "page n decoded to this payload, or nothing".

`core/` imports only `core/` and the vendored libraries. The Phase 1 import check enforces that.

## 2 · What the core is handed

Everything comes in as an argument. The core never holds a module-level reference to a shell, a source
or a store.

### 2a · The roster: a snapshot, not a service

A plain object, the same shape in both forms. It is Planbook's own shape (rubricPrint §20), so the
module passes slices of its year document almost as they are:

```jsonc
{
  "classes":  [{ "id": "…", "label": "Block B", "roster": ["<studentId>", …] }],
  "students": [{ "id": "…", "first": "Joy", "last": "Adeyemi", "folderId": "…" | null }]
}
```

- **Ids are opaque strings.** The core compares them for equality and puts them in the QR code; it never
  parses, sorts by or derives meaning from one. A standalone id may be a Planbook `s_…`, one
  from the CSV, a generated random code or one typed by hand; the core does not know or ask which. The one constraint is
  [qr-spec.md](qr-spec.md)'s character set and byte budget. The core checks every id against it **before
  stamping** and refuses by name, not with a truncated code.
- **`label` is what prints on the cover** under the student's name. The standalone hands in its class
  `name`; the module hands in Planbook's class `name` (decision 4).
- **`roster` is membership.** A student in two classes exists once in `students`.
- **`students` includes dropped students.** A student taken off every roster still has to resolve when
  their sheet comes back (rubricPrint §20, §21). The core reads "unknown student" as "not in `students`
  at all", never as "not on a current roster".
- **`folderId` is the student's current portfolio folder**, or `null`. It is read at filing time,
  never at print time (rubricPrint §15), and it is never put in the code. The shell decides where it is
  stored. In both forms it is a field on the student (data-model.md), but the core never writes it.
  Setting a folder is a shell act through the Picker or a pasted link.

The shell builds the snapshot when a job starts and hands it in. The core does not hold it between jobs,
so an edit made between printing and filing is simply the next snapshot.

### 2b · The assignment: an id and a title

The core is handed `{ id, title }` for the job at hand and never creates, lists or edits assignments.

- **Standalone:** the shell creates the assignment at first print (title from the Doc, editable) and
  reuses it when the same Doc is printed for another class. Its assignments live in the standalone's
  own document, outside the core's block.
- **Module:** the teacher prints from a Planbook gradebook assignment (`a_…`); its `name` is the title.

Filing needs titles for file names, so for filing the shell hands in a lookup: `titleOf(assignmentId)` →
string or `null`. A scanned code naming an assignment the shell does not know is quarantined
(`unknown_assignment`), like an unknown student.

### 2c · The record store: two functions

```js
store.read()          // → the core's block, or null if nothing has been written yet
store.update(fn)      // fn(block) mutates it; the shell creates the block if absent, then persists.
                      // → Promise<boolean>: true once a write holding this change has landed,
                      //   false if that write failed (WO-5.1)
```

That is the whole interface. It is Planbook's `update(mutate)` pattern, scoped to one block:

- **Standalone:** the block is the `portfolios` key of its own year document in IndexedDB, saved by
  the standalone's own store (debounce, `rev`, flush on hide, as Planbook's does).
- **Module:** the block is the `portfolios` key of Planbook's year document, written through Planbook's
  `update()`, absent until the first write (Planbook's "never seeded" rule). It is the only key the module
  writes (rubricPrint §20).

The core does every read-modify-write inside one `update(fn)`. It never keeps a copy of the block across
an `await`, so a save that lands in between is never overwritten by a stale copy.

**`update(fn)` returns a promise the core can wait for** (WO-5.1, amended 2026-12-16). Until then it
returned before anything was on disk, and the core could not know when a record was durable. That is
fine for a print record, and not for filing: a filing must be durable as its upload lands, and the run's
open upload (data-model.md § Runs) must be durable before the upload starts, so a crash in between leaves
a trace to check against Drive rather than nothing. The rules, which both shells keep:

- **It resolves `true` once a write that carries the change has landed**: the first write whose copy of
  the document was taken after `fn` ran. An `update` made while a write is in the air is not in that
  write, and its promise waits for the next one.
- **It resolves `false` when that write fails**, and the shell's save indicator already says why. So does
  every promise still waiting then, and any whose write will never come (a window that lost the right to
  edit, a document replaced under it), at once even if its write is in the air (WO-5.4), because the store does not write again by itself after a failure.
  `false` means "not on disk now": the change stays in memory, and a later write may still carry it.
- **It settles once, and never rejects.** A change that landed is not answered `false` by a later
  failure. A thrown error from `update` itself (no year open, read-only, `fn` returned a promise) is
  still thrown at once, with no promise.
- **It does not hurry the write.** The change is saved by the shell's ordinary debounced write, so a core
  write nobody awaits (a print record) costs nothing new, and an awaiting caller waits for the debounce
  (800 ms in the standalone) unless something flushes first. **Filing's shell flushes** (WO-5.4): the store it
  hands the file job calls the shell's own `flush()` after each `update`, since a run awaits two saves a
  section. The core still sees these two functions and this promise.
- **What `fn` returned is not passed on.** The core reads what it needs inside `fn`.

Callers that do not need the promise ignore it. **The module's store must give the same promise through
Planbook's `update()`**, which today returns before the write too (data-model.md § In Planbook).

### 2d · The snapshot store: PDF bytes kept for reprints

Prompt PDFs are too large for a year document (data-model.md § Size), so they are not in the block:

```js
snapshots.put(bytes)  // → Promise<ref>   an opaque string the block records
snapshots.get(ref)    // → Promise<bytes | null>
```

They live in Drive, in an app-created "Portfolios — print snapshots" folder (decision 1). The `ref` is the
Drive file id, and the block keeps the SHA-256 beside it.

*As built (WO-3.9, `app/google/snapshots.js`), with § 4's errors-as-values:* `put(bytes, { name })` →
`{ ok: true, ref, sha256, folder }` or `{ ok: false, reason, step }`, and `get(ref)` → `{ ok: true, bytes,
sha256 }` or `{ ok: false, reason, step }` (`not_found` where the sketch above says `null`). The SHA-256 is
computed in the page (`crypto.subtle`), on put and again on get, so a reprint can compare the two. The
folder is found by its `appProperties` tag (`pfRole: snapshots`), never by its name, and made on first use;
each snapshot is tagged `pfRole: snapshot` with its `pfSha256`. *As built (WO-3.12):* `put` is called when the teacher confirms printing, never at export, and it
first searches the folder for a snapshot tagged with the same `pfSha256` (and the same size) and answers that
one (`reused: true`), so the same bytes are kept once across loads and devices. The print record is written
only after `put` succeeds, so a record never names a snapshot that is not there.

### 2e · Google: handed in, never imported

Exporting a tab and uploading a file are network calls, so the core asks for them through an adapter
it is handed:

```js
google.exportTabPdf(docId, tabId, { token, PDFLib, tabs }) // → Promise<{ ok, bytes, pages, parents, … }>
                                                           //   or a named refusal; never a non-PDF body
google.uploadPdf({ folderId, name, bytes, appProperties }) // → Promise<{ fileId }> or a named refusal
```

Both shells use the **same** adapter code: one `google/` folder in this repo, synced into Planbook beside
the core. It is shared, but it is not core, because it holds a token and talks to the network.

- `exportTabPdf` is **route D** ([spike-tab-export.md](spike-tab-export.md) § Decision; rewritten by
  WO-3.9, `app/google/export-tab.js`). The per-tab `docs.google.com/…/export?format=pdf&tab=` URL the
  spike first chose redirects to a `googleusercontent.com` host the Content Security Policy refuses, and
  the owner chose not to widen it. Route D uses only documented calls, on origins the policy already
  allows:
  1. **sweep**: Drive `files.list` for every file tagged `pfTemp: 1`, and `files.delete` each one (a copy a
     closed page left behind, on any device);
  2. **copy**: Drive `files.copy` of the Doc, tagged `pfTemp: 1` (`appProperties`) as it is made;
  3. **tabs**: Docs `documents.get` on the copy (the tab list's own call);
  4. **trim**: Docs `batchUpdate`, one `deleteTab` for every tab but the chosen one and its parents
     (a parent cannot be deleted without its children, so **a nested tab's PDF keeps its parents' own
     text**, and the shell says so);
  5. **export**: Drive `files.export` of the copy as `application/pdf`;
  6. **delete**: Drive `files.delete` of the copy, in a `finally`. `files.delete` is permanent, so it is
     called only on the copy the call made and on files carrying the tag.

  Every call has the token in the `Authorization` header only, and every address is a Google API base, a
  Drive id in Google's path and a constant query. **HTTP 200 is not success**: a body that does not start
  `%PDF-` is refused as `export_not_pdf`. The PDF is read with the pdf-lib it is handed to count its pages
  and refuse a page off US Letter (`not_letter`, against the stamper's `LETTER`). About 4.5 s an export.
- `uploadPdf` writes into a folder by id under `drive.file` ([spike-folder-access.md](spike-folder-access.md)).
  A refusal comes back as a value naming the student, never as a thrown error that ends the run (Phase 5,
  "fails loudly for that student").

  *As built (WO-5.2, `app/google/upload-pdf.js`):* `createUploadPdf({ token, fetch, onTokenRefused })` gives
  `uploadPdf({ folderId, name, bytes, appProperties })` → `{ ok: true, fileId }` or `{ ok: false, reason }`:
  `upload_refused` (with Google's `status`), `not_signed_in` (no token, or a 401, after `onTokenRefused`, the
  shell's `refused()`), or `network` (no answer, or one cut off: the file may or may not be there). One
  `files.create` multipart POST to a constant address, `supportsAllDrives=true`; the name, folder and tags in
  the body. The file job, `core/logic/file-job.js` `fileSections(sections, ctx)`, is handed it as
  `ctx.google`, and the libraries as `ctx.sectionPdf(from, to)` (`core/pdf/section-pdf.js` bound by the
  shell), since `core/logic/` touches no library.

  *As built (WO-5.4):* the file job writes the run and each filing itself, awaiting every save
  (`core/logic/run-record.js` holds what each write is). It is handed four more things: `ctx.store` with
  `update`; `ctx.scan` `{ name, bytes, sha256, pages }`; `ctx.now`; and `ctx.canRecord()`, whether this run may
  still write where it began, which the shell answers `false` to once another window edits or another year is
  open. Its answer gains `recorded` and `totals` `{ scanned, filed, unfiled }`, and `stopped` may be
  `save_failed`, `record_closed` or `record_unreadable`. On `upload_refused` Google's status is
  `googleStatus`.

  *As built (WO-5.6):* the file job is handed two more things, both optional. `ctx.onPause({ why, runId, from, to,
  left, answers })` is called when the run pauses, on `not_signed_in` or `network`, and answers a promise: `true`
  goes on with the same run, anything else ends it, and without it a pause is a stop. The shell must ask for the
  sign-in inside the teacher's tap, before it answers. A section already filed from this scan, or
  that may have been, is refused as `already_filed` or `may_be_filed`, never sent twice (at first by the run ids in
  `ctx.earlierRuns`; since WO-5.8 by the record itself, below). `upload_refused` may carry `googleReason`, Google's own word (`detail` in the
  adapter's answer), because a 403 may be a full Drive and not the folder. `core/logic/after-filing.js` lays what
  became of each section over the review's judgement, and says which may be filed again and for which another folder
  may help. `app/google/reach.js` `createReachGoogle({ token, fetch, onTokenRefused })` asks whether Google answers
  at all, with no student in it: the shell asks it before a run paused for no answer goes on.

  *As built (WO-5.3):* every upload carries five `appProperties`, `core/logic/filed-tags.js` `filedTags()`:
  `pf: "1"`, `studentId`, `assignmentId`, `runId` and `pages` (`"7-12"`, the scan's range, inclusive). The run's
  id is made once a run from `ctx.newId('rn')` (§ 2f) and is in `fileSections()`'s answer as `runId`.
  `app/google/find-filed.js` `createFindFiledFiles({ token, fetch, onTokenRefused })` gives
  `findFiledFiles({ studentId, runId })` → `{ ok: true, files: [{ id, name, parents, trashed, createdTime, appProperties }] }`
  or `{ ok: false, reason }` (`list_refused` with Google's `status`, `not_signed_in`, `network`). It searches by
  `pf` alone, reads every page, and matches the student and the run in the page, never in the query; if any
  page is refused the whole list is, so a missing file is never a page that failed.

  *As built (WO-5.7):* `core/logic/reconcile-drive.js` `compare(block, files, { now, students, assignments })` →
  `{ settled, missing, gone, waiting, unplaced, unseen }` is handed that list and writes nothing. The shell shows it, and
  on the teacher's confirmation compares again and calls `applyCheck(block, result, { newId, stampOf, now })` inside one
  `store.update(fn)`. `stampOf(ms)` gives § 2f's timestamp for a time Drive gave. The shell keeps the check off while a
  run is going on or paused: that run's `open` entry is live.

  *As built (WO-5.8):* the core finds a scan's earlier runs by `ctx.scan.sha256`, at the start and again before each
  upload, so `ctx.earlierRuns` is gone and a shell cannot leave one out. Three things are optional. `ctx.resume: true`
  goes on with this scan's run that was cut short, when there is one, and the answer's `resumed` says it did.
  `again: true` on **one** section files it a second time, on the teacher's word, alone and in a new run; on two, or with
  `resume`, it throws. `ctx.onRun(runId)` tells the shell the run's id once it is on record. `onProgress` gives
  `{ n, of, before, from, to, answers }`: the upload about to start, of how many, how many this run had filed before it was
  resumed, and what became of the others so far. For the review, `core/logic/scan-record.js` gives `placesOf()`,
  `fitToRecord()` and `outcomesOnRecord()`: the shell takes the SHA-256 **as it reads the scan**, and lays the record
  over the sections on every paint, so what is filed is locked before anything can be confirmed.

  *As built (WO-5.9):* `core/logic/run-report.js` reads the record back and writes nothing. `runsOnRecord(block)` →
  `[{ run, state, files, pagesFiled }]`, newest first, and `runReport(block, runId)` → what became of every page of that
  run's scan, with what other runs of the same scan did with those it left (data-model.md § Runs). The shell joins the
  names, titles and folders as they are now, writes the words, and hands the text file to the browser.

### 2f · The clock and ids

`now()` returns a local ISO timestamp with its offset (Planbook's `localStamp()` form, never a `Z`).
`newId(prefix)` comes from the shell (Planbook's `newId()` in the module). Both are handed in, so tests
can pin them.

## 3 · What the core hands back

The core returns values. The shell decides what to show and when to save, except for records, which the
core writes itself through `store.update`, so the two shells cannot record a print differently.

| Job | Core returns | Core writes to the block |
|---|---|---|
| **Print** | One PDF (bytes) for the class, a preflight result per student (decoded ✓ / failed, in its rectangle ✓ / not), and the expected page count per student | One **print** record, written only when the teacher confirms printing, not when the PDF is generated. A reprint writes another. |
| **Split** | Sections: ready or unresolved, each with page range, student, assignment, flags and page count; plus the arithmetic (ready + unresolved = scanned) | Nothing. A split is a proposal (rubricPrint §6). |
| **Review** | The sections after each move, merge, split or assignment, with the arithmetic recomputed; what this scan's runs filed, or may have, locked in them | Nothing |
| **File** | Per section: filed (file id, name) or refused (why, which student); a run summary | One **run** record at the start, completed at the end, also on a run that files nothing. One **filing** per uploaded file, written as each upload lands, so a dropped connection loses nothing already filed. A pause, and a run cut short, go on in the same run; a section filed again after the run ended is a new run (data-model.md § Runs). |
| **Check against Drive** | What the record and Drive's list disagree about: open uploads settled, files to restore, files gone | Nothing until the teacher confirms; then, in one save, the settled uploads and the restored filings. Gone is never written. |
| **Make-up list, assignment totals** | Derived on demand from prints and filings | Nothing |

Record shapes are in [data-model.md](data-model.md).

## 4 · Rules either side can break, and the other must not cover for

- **The shell never stamps, splits, names a file or counts `(2)`.** If a screen needs one of those, it asks
  the core.
- **The core never writes outside its block.** It does not set `folderId` or clear Planbook's `missing`
  flag. Offering to clear that flag (Phase 7) is the module shell's act, after filing returns.
- **The core never files an unconfirmed section.** The file job takes only sections the review marked
  confirmed. An unresolved section handed to it is refused, by page range, not skipped silently.
- **No student data beyond names and ids crosses into the core.** The roster snapshot has no field
  for accommodations, guardians, grades or contact details, and the module builds the snapshot field by
  field, never by spreading a Planbook student.
- **Errors are values, by name.** `unknown_student`, `unknown_assignment`, `id_not_encodable`,
  `upload_refused`, `export_not_pdf` and the rest are returned as data naming the student or page range.
  A thrown error means a bug.

## 5 · Where the code lives

```
app/core/logic/   pure, Node-tested                        ← synced to Planbook, never edited there
app/core/pdf/     libraries, canvas                        ← synced
app/google/       the adapter (2e)                         ← synced
app/vendor/       pdf-lib, fontkit, pdf.js, jsQR, fonts    ← synced (Planbook's written exception, Phase 7)
app/shell/        the standalone's screens, store, CSV     ← standalone only
```

Plain ES modules, `kebab-case.js`, one concern per file, relative imports, no build step: Planbook's
`src/README.md` convention, so the synced folders drop in unchanged.

---

## Decisions — the owner, 2026-12-13

Asked as open questions in the draft and settled the same day, each as recommended.

1. **Prompt snapshots live in Drive, app-created**, in one "Portfolios — print snapshots" folder the app
   creates in the teacher's Drive. `drive.file` can always read files the app made, so a reprint is
   byte-identical from any device and in both forms (rubricPrint §7). The cost is one extra folder in the
   teacher's Drive. The browser-only option was rejected: after an eviction or on another device, a reprint
   would re-export the Doc as it is now, not as it was printed.
2. **The block may add ~1.3 MB a year to Planbook's year document** (data-model.md § Size). Measure it after
   Ship 1. If it strains Planbook's sync, the fallback is a separate app-created Drive file for the module's
   block.
3. **Moving a class to the module maps assignments by hand, once.** The codes on paper carry the
   standalone's assignment ids, so the teacher matches each to a Planbook `a_…` and the mapping is kept for
   late work. The details are Phase 7's. The standalone records each assignment's `docId` from the start,
   because that is what the teacher matches on.
4. **The module prints Planbook's class `name` as the label.** A short-label field waits until a teacher
   asks for one.
5. **Folder ids sit on the student in both forms** (data-model.md), so the core reads one field either way
   and the block holds only history. DESIGN.md § Direction is corrected to match.
