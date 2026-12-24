# `app/core/logic/` — the pure core

Pure functions over plain objects: the QR payload (encode, parse, validate ids against
[qr-spec.md](../../../docs/qr-spec.md)), the boundary rule, quarantine, the split arithmetic, review
moves, file naming and `(2)`, building and reading back the print, filing and run records, checking them against
Drive's list (`reconcile-drive.js`, WO-5.7), what the record says of a scan chosen again (`scan-record.js`, WO-5.8), what one run did (`run-report.js`, WO-5.9),
and proposing
which picked folder is which student's by name (`folder-match.js`, WO-2.4: proposals only; the shell
writes what the teacher confirms). It is
copied into Planbook unchanged and never edited there ([core-contract.md](../../../docs/core-contract.md) § 5).

**The test for every line:** could it run unchanged inside Planbook, handed Planbook's data, in bare Node?

**Belongs here**

- Functions that take everything as arguments: the roster snapshot, `{ id, title }`, `store`, `now()`,
  `newId(prefix)` (core-contract.md § 2). Ids are opaque strings: compared, never parsed.
- Decisions `core/pdf/` delegates, such as "page n decoded to this payload, or nothing".

**Does not belong here**

- `document`, `window`, `localStorage`, `sessionStorage`, `indexedDB`, `caches`, `fetch`, `XMLHttpRequest`,
  `navigator`, `WebSocket`, `EventSource`, `Worker`, `SharedWorker`, `importScripts`, `location`, `open`
  (as names or on a global object, not as another object's property), a global read by a computed name
  (`globalThis[x]`), or any library.
- Any import that is not relative and inside `app/core/`: no shell, store, roster source, `app/google/`
  or `app/vendor/`. A computed `import()` is refused, and `new URL('…', import.meta.url)` and
  `import.meta.resolve('…')` are judged as imports.
- CSV parsing, Planbook backup reading, screens.

`node tools/check-core.mjs` enforces the two lists above and fails naming the file and line.

**Conventions** (Planbook's `src/README.md`): plain ES modules, `kebab-case.js`, one concern per file, named
for what it owns. Tested by dependency-free Node scripts in `tools/tests/*.test.mjs`, run by
`node tools/test.mjs` before every push.
