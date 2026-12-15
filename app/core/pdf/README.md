# `app/core/pdf/` — stamping, splitting, decoding

The half of the core that needs the vendored libraries: stamping page 1, blank-page padding, preflight
decode, rendering pages and reading their codes. Copied into Planbook unchanged
([core-contract.md](../../../docs/core-contract.md) § 1, § 5).

**Belongs here**

- Code that works on PDF bytes and pixels, using the libraries **handed in** as one object,
  `{ PDFLib, fontkit, pdfjs, jsQR, fonts }` ([libraries.md](../../../docs/libraries.md) § How the core gets them).
  `fonts` is `{ regular, bold }`, Noto Sans as `Uint8Array` bytes. In the page the shell's `libs.js` builds
  the object; in Node tests `tools/tests/lib/vendored.mjs` does, without pdf.js (WO-3.2).
- A canvas: rendering a page to read its code is this folder's job.
- Calls into `core/logic/` for every decision. The boundary rule is logic's, handed "page n decoded to
  this payload, or nothing".

**Does not belong here**

- **A library read as a global.** Write `libs.PDFLib.PDFDocument`, never `PDFLib.PDFDocument`,
  `window.PDFLib` or `const { PDFLib } = libs` followed by a bare `PDFLib`. The check cannot tell a
  destructured name from the global, so the handed object is always named.
- Any import of a library path, a shell, a store or `app/google/`. Imports are relative and stay
  inside `app/core/`.
- The network, the store, the record's shape (that is logic's), screens.

`node tools/check-core.mjs` refuses a non-core import and a bare `PDFLib`, `fontkit`, `jsQR` or
`pdfjsLib`, naming the file and line.

**Conventions** (Planbook's `src/README.md`): plain ES modules, `kebab-case.js`, one concern per file.
