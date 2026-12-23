# `app/google/` — the Google adapter

The code that talks to Google on the core's behalf: `exportTabPdf(docId, tabId)` and
`uploadPdf({ folderId, name, bytes, appProperties })` ([core-contract.md](../../docs/core-contract.md) § 2e),
and for the shell's Print screen, `listTabs(docId, { token })` in `list-tabs.js` (WO-3.7): the Doc's tabs,
nested included, as a flat list `{ id, title, depth, pageSize }` in document order, or a named refusal.

WO-3.9 added three files:

- `export-tab.js`: `exportTabPdf(docId, tabId, { token, PDFLib, tabs })` by route D (copy, `deleteTab` the
  rest, Drive export, delete the copy). Every copy is tagged `pfTemp: 1` and swept by the next export.
- `snapshots.js`: `createSnapshots({ token })` → `{ put(bytes, { name }), get(ref) }`. The snapshots
  folder is found by its tag, never by its name. `put` first looks in it for a snapshot tagged with the
  same `pfSha256` and reuses it, so the same bytes are kept once (WO-3.12).
- `request.js`: the one `fetch` the two files share. It puts the token in the `Authorization` header and
  turns each status into a named refusal.

WO-5.2 added `upload-pdf.js`: `createUploadPdf({ token, fetch, onTokenRefused })` → `uploadPdf({ folderId, name,
bytes, appProperties })`, one filed PDF into a student's folder, `{ ok: true, fileId }` or a named refusal
(`upload_refused`, `not_signed_in`, `network`). Its address is a constant; the name and folder go in the
body, built by `request.js` `multipart()`, which `snapshots.js` uses too. Every upload is `files.create`: **nothing
here updates or replaces a file of the teacher's or a filed PDF** (WO-5.5). The only files this folder changes or
deletes are `export-tab.js`'s own temporary copies; `tools/tests/never-overwrite.test.mjs` lists every write.

WO-5.3 added `find-filed.js`: `createFindFiledFiles({ token, fetch, onTokenRefused })` →
`findFiledFiles({ studentId, runId })`, every PDF the app filed, from Drive, with its tags, parents,
`createdTime` (WO-5.7) and `trashed` state, or a named refusal (`list_refused`, `not_signed_in`, `network`), never part of a list. **It
searches by the app-wide `pf` tag only and matches the student and the run in the page**: a search's query
is part of a web address. A new search here does the same; `tools/tests/google-queries.test.mjs` reads every
request this folder builds.

WO-5.6 added `reach.js`: `createReachGoogle({ token, fetch, onTokenRefused })` → `reachGoogle()`, whether Google
answers at all, asked before a filing paused for no answer goes on, so the test is not a student's file. It reads one
constant address (`about?fields=kind`, open to `drive.file`) and changes nothing. `upload_refused` also carries
`detail`, Google's own word for the refusal, from `request.js`.

`export-tab.js` reads the stamper's `LETTER` from `core/pdf/stamp.js`, so there is one copy of the rule.
The adapter may import the core, which is synced beside it. It never imports the shell.
Both shells use the same files: this folder is synced into Planbook beside the core and never edited there.
It is shared, but it is **not core**, because it holds a token and talks to the network.

**Belongs here**

- `fetch` to Google with the token in the `Authorization` header: the tab export
  ([spike-tab-export.md](../../docs/spike-tab-export.md)) and the upload into a folder by id under
  `drive.file`, the only Drive scope ([spike-folder-access.md](../../docs/spike-folder-access.md)).
- Turning a refusal into a value naming the student, never a thrown error that ends a run.

**Does not belong here**

- Sign-in, the token's storage and the Picker: those are the shell's, which hands the adapter a token.
- Anything the core decides: names, the boundary rule, records.
- An import from `app/shell/`. The core never imports this folder; the shell hands the adapter in.

**Conventions** (Planbook's `src/README.md`): plain ES modules, `kebab-case.js`, one concern per file,
relative imports.
