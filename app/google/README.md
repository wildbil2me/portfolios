# `app/google/` — the Google adapter

The code that talks to Google on the core's behalf: `exportTabPdf(docId, tabId)` and
`uploadPdf({ folderId, name, bytes, appProperties })` ([core-contract.md](../../docs/core-contract.md) § 2e),
and for the shell's Print screen, `listTabs(docId, { token })` in `list-tabs.js` (WO-3.7): the Doc's tabs,
nested included, as a flat list `{ id, title, depth, pageSize }` in document order, or a named refusal.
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
