# `app/shell/` — the standalone's own code

What makes this repo the standalone at portfolios.hwgteach.com, and nothing Planbook gets: the screens,
the header and class tabs, the store (IndexedDB, the year document), the CSV and Planbook-backup roster
import, sign-in and the Picker, and the wiring that loads the libraries and hands the core its roster
snapshot, `store`, `snapshots`, Google adapter, `now()` and `newId()`
([core-contract.md](../../docs/core-contract.md) § 2, § 5).

**Belongs here**

- The DOM, `localStorage` (UI preferences only), IndexedDB, sign-in, the Picker.
- Imports from `app/core/` and `app/google/`. This is the one folder that may import the others.
- Loading `app/vendor/` and handing the libraries to `core/pdf/` as one object
  ([libraries.md](../../docs/libraries.md) § How the core gets them). That is `libs.js`'s
  `loadPdfLibs()`, and only the Print and File screens call it (WO-3.2).

**Does not belong here**

- A decision the module would also need: the QR payload, the boundary rule, naming, records. Those are
  core, so both shells make them the same way.
- Talking to Google directly; that is `app/google/`'s.
- Anything that assumes the owner's classes, folders or Google account: other teachers will use this.

**Conventions** (Planbook's `src/README.md`): plain ES modules, `kebab-case.js`, one concern per file,
named for what it owns, relative imports. Colours inline from `design/tokens.json`, no CSS custom
properties, no dark mode, `px` not `rem`, and every new control in the `(pointer: coarse)` block at 44px in
the same change that adds it.
