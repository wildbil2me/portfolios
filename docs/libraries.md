# Libraries

> **Chosen 2026-12-13.** Roadmap Phase 0. Vendored in `app/vendor/` under the style book's served-app fence,
> [`ARCH-10`](../design/RULES.md) (the exception to `ARCH-04`), which requires each library's name,
> version, source and SHA-256 to be recorded here. Every one of them is compatible with Apache 2.0, the
> core's licence (DESIGN.md § Decisions), because the core and these files are copied into public Planbook.

## What is vendored

| Library | Version | Licence | Job | File(s) in `app/vendor/` | Loaded as |
|---|---|---|---|---|---|
| **pdf-lib** | 1.17.1 (2021-11-06) | MIT | Copy pages, stamp page 1, pad, split into per-student PDFs | `pdf-lib-1.17.1/pdf-lib.min.js` | Classic script → `PDFLib` |
| **@pdf-lib/fontkit** | 1.1.1 (2020-11-28) | MIT | Lets pdf-lib embed a TrueType font | `fontkit-1.1.1/fontkit.umd.min.js` | Classic script → `fontkit` |
| **pdf.js** (`pdfjs-dist`) | 6.5.438 (2026-11-01) | Apache-2.0 | Render scanned pages and crops to pixels; read page 1's text for the stamp-area check | `pdfjs-6.5.438/pdf.min.mjs`, `pdf.worker.min.mjs` | ES module, worker beside it |
| **jsQR** | 1.4.0 (2021-04-24) | Apache-2.0 | Decode a QR code from pixels | `jsqr-1.4.0/jsQR.js` | Classic script → `jsQR` |
| **Noto Sans** Regular + Bold | 2.015 | SIL OFL 1.1 | Font embedded in the stamped PDF, for names and class labels in any Latin, Greek or Cyrillic script | `noto-sans-2.015/*.ttf` | Fetched as bytes, never applied to the UI |

**Not vendored: the QR writer.** rubricPrint's `app/qr.js` (byte mode, level M, versions 1–6, no
dependencies) is the owner's own code. It moved into `core/logic/qr-encode.js` as an ES module (WO-3.1),
under this repo's Apache 2.0 licence, and its Node self-test came with it (`tools/tests/qr-encode.test.mjs`,
decoding through the vendored jsQR). One change: **fixed at version 3, with no version option at all**,
because rubricPrint picked the smallest version that fitted, so a short payload came out as version 1 or 2,
and qr-spec.md § 3 fixes every code at version 3. A payload over its 42 bytes is refused as
`id_not_encodable`, never given a bigger symbol. `ARCH-10`'s own reason: write it yourself when it is small.

## How the core gets them

**The shell loads them and hands them in**, as it hands in the store and the Google adapter
(core-contract.md § 2): `core/pdf/` receives `{ PDFLib, fontkit, pdfjs, jsQR, fonts }` and never names a
path or reads a global. So:

- **In the standalone, `app/shell/libs.js`** (WO-3.2): `loadPdfLibs()` loads the three classic scripts,
  pdf.js's module (its worker pointed at the file beside it) and the two Noto Sans files as bytes, on
  the first call, and hands back `{ PDFLib, fontkit, pdfjs, jsQR, fonts: { regular, bold } }`; every
  later call gets the same object and loads nothing. Importing the file loads nothing, and only the
  Print and File screens call it, so Roster and Assignments pay nothing (`tools/tests/libs.test.mjs`
  holds the list of files allowed to import it). The service worker still precaches all seven files,
  so a screen that calls it works offline.
- **In Node, the core's tests hand in the vendored files themselves, never npm copies.**
  `tools/tests/lib/vendored.mjs` reads pdf-lib, fontkit and jsQR from `app/vendor/` (each is a UMD file
  that sets `module.exports` in a CommonJS scope, so `createRequire` loads it) and the fonts as bytes,
  through the same hand-over check as the browser. There is no `package.json` and no `node_modules/`,
  and `node tools/test.mjs` refuses both (`ARCH-10`). *Corrected in WO-3.2: this line said "the npm
  copies of the same versions", which predated that refusal.* **pdf.js is not loaded in Node**:
  rendering needs a canvas, and a canvas in Node needs a native package, so anything that renders is
  checked in a browser on `/spike/pdf-check/` (localhost only), which loads the libraries through
  `libs.js`.
- In Planbook, the module loads them only on the screens that print or file (ROADMAP Phase 7: Planbook's
  written exception), and the rest of Planbook pays nothing.
- A missing library is a loud error at the hand-over, not a `ReferenceError` mid-run: `libs.js`'s
  `handOver()` throws a `MissingLibraryError` naming the library and its file.

**Why classic scripts for three of them:** fontkit's ES-module build imports `pako` by bare name, which
a browser cannot resolve without a build step or an import map. The self-contained UMD builds of pdf-lib,
fontkit and jsQR need neither. pdf.js ships only as ES modules, and its own build is self-contained.

## Proven before vendoring, 2026-12-13

- **Byte-identical output** (qr-spec.md § 6): pdf-lib + fontkit, run twice on the same input, wrote the
  same bytes for `Joy Adeyemi`, `Nguyễn Thị Hương` and `Łukasz Żółć`, with **two settings that are
  required, not optional**: `PDFDocument.create/load({ updateMetadata: false })` (no dates or producer)
  and `embedFont(bytes, { subset: true, customName: 'PFName' })` (otherwise pdf-lib adds a random suffix
  to the font name). **The QR is drawn as vector squares, not an image**, because pdf-lib also names
  embedded images randomly. Phase 3's Node tests must assert this, because a library upgrade can break it.
  *Corrected in WO-3.3: `subset: true` is not usable. fontkit 1.1.1's subsetter copies glyphs without
  padding them, and Noto Sans 2.015 uses the short `loca` format, which needs every glyph's length to be
  even, so the subset font it writes is corrupt: rendered by pdf.js, `Joy Adeyemi` lost letters and
  `Nguyễn Thị Hương` came out as "Ng h g". The 2026-12-13 test compared bytes and never rendered a name.
  `core/pdf/stamp.js` embeds both faces whole (`subset: false`, about 480 KB a copy), which is just as
  deterministic: what fixes the font's name is `customName`, and pdf-lib's other generated names come
  from a generator seeded with 1. `tools/tests/stamp.test.mjs` reads every drawn glyph back out of the
  embedded font and fails if one is not the font's own outline, so subsetting cannot quietly return.
  It can return with a fontkit that pads glyphs, or a font converted to the long `loca` format.*
- **The whole path, in a browser, from `/vendor/`**: a payload encoded by rubricPrint's writer, stamped
  with pdf-lib at qr-spec.md § 4's position, rendered by pdf.js through the splitter's crop window at
  300 dpi, and decoded by jsQR. All three payload shapes decoded exactly: the longest allowed (41 bytes,
  version 3), a random-code id and a Planbook `s_…` id. The code was found at x 7.30–8.10 in, y 0.30–1.10 in,
  exactly the spec's rectangle, at 8.28 px per module. That is a generated PDF, not paper; **the paper
  field test is still Phase 4's first box.**
- **The CJK trap:** for a character Noto Sans lacks (`中`), pdf-lib draws an empty box and raises no error.
  So the stamper checks every character with `font.hasGlyphForCodePoint()` before drawing, and refuses the
  name by student (`name_not_drawable`; qr-spec.md § 5). Noto Sans covers Latin (including Vietnamese
  and Polish), Greek and Cyrillic. CJK, Arabic, Hebrew and Indic names need another font, added when a
  roster needs one.

## Audit, 2026-12-13

Run before the first commit, because these files will run inside pages that hold student names and later
read scanned student work.

- **They are what npm published.** Each package's tarball was fetched from the npm registry and passed its
  `sha512` integrity hash, and every vendored file is byte-identical to the one inside it.
- **No known vulnerabilities** in any vendored version, or in pdf-lib's bundled `pako`, `tslib`,
  `@pdf-lib/upng` and `@pdf-lib/standard-fonts` (OSV database). pdf.js's history has three advisories,
  all "arbitrary JavaScript when opening a malicious PDF". The latest, **GHSA-hq66-cqwq-w95j, is fixed
  only from 6.2.108** (July 2026), and 6.5.438 is past it. *rubricPrint's desk tools pin 4.10.38, which
  that advisory covers.*
- **None of them phones home or generates code:**
  - **pdf-lib**: no network calls, no `eval`, no `Function`.
  - **jsQR**: no network calls and no code generation; its `Function(` hits are names ending in "Function".
  - **fontkit**: no network calls. Its one dynamic `Function` is a `bind` polyfill guarded by
    `Function.prototype.bind ||`, so a modern browser never reaches it.
  - **pdf.js 6.5.438**: no code generation at all. The old `isEvalSupported` path is gone, so there is
    nothing to switch off. It contains `fetch` and `XMLHttpRequest`, used only to load a PDF, CMaps,
    standard fonts, ICC profiles or WebAssembly decoders **from an address it is given**. The core
    hands it bytes and sets none of those addresses, so it fetches nothing. The PDF scripting sandbox
    (`pdf.sandbox.mjs`, QuickJS) is **not vendored**, so JavaScript inside a PDF cannot run at all.
- **The copier's image format: JPEG or CCITT** (the owner, 2026-12-13). Scans arrive as batch PDFs, one
  per stack, compressed as JPEG or CCITT fax, and pdf.js reads both with no WebAssembly decoder. So
  **no decoder is vendored**, and the security policy needs no `'wasm-unsafe-eval'`. Phase 4's field test
  confirms it on a real scan. If a copier setting ever produces JBIG2 or JPEG 2000 instead, either change
  the setting, or vendor `pdfjs-dist/wasm/` from **the same version**, served from our own site and
  recorded here, and allow `'wasm-unsafe-eval'` for that alone.

**Staying current, since pinning means nothing updates by itself:** at the start of each term, and before
any library change, re-run the OSV query for every row above. pdf.js reads files from outside, so it is
the one to watch. Upgrade by the rule at the end of this page.

## Choices, and what was turned down

- **pdf-lib, not a maintained fork.** pdf-lib has had no release since 2021, but it is stable and
  rubricPrint already relies on it. `@cantoo/pdf-lib` (MIT, maintained) brings `culori` and an HTML parser
  along for features this app does not use. Revisit if a real bug in 1.17.1 is hit.
- **pdf.js 6.5.438, not rubricPrint's 4.10.38.** It is the current release (six weeks old) and carries the
  security fixes (4.10.38 is affected by GHSA-hq66-cqwq-w95j; § Audit), and the Phase 4 field test
  measures whatever is vendored. The modern build expects a
  current browser, which is fine: filing is a laptop job (DESIGN.md, Lessons § Memory).
- **jsQR, not zxing-wasm.** jsQR is the reader rubricPrint field-tested (5 of 5 after Otsu binarizing,
  §12). zxing-wasm reads more symbologies, which this app does not want, through a WebAssembly blob.
- **Noto Sans, unhinted static TTFs** from `notofonts/notofonts.github.io`, not Google Fonts' variable
  font. fontkit does not subset variable fonts reliably, and print needs no hinting.

## Licences inside the bundles

The minified files bundle their own dependencies, all permissive:

- **pdf-lib** bundles `pako` 1.0.11 (MIT AND Zlib), `@pdf-lib/standard-fonts` (MIT), `@pdf-lib/upng`
  (MIT) and `tslib` 1.x (Apache-2.0 up to 1.13, 0BSD from 1.14).
- **@pdf-lib/fontkit** bundles `pako` (MIT AND Zlib) and is a fork of `foliojs/fontkit` (MIT, © Devon
  Govett). The package ships no licence file, so `fontkit-1.1.1/LICENSE` is the upstream MIT text that its
  `package.json` licence names.
- **pdf.js** and **jsQR** are Apache-2.0 with no bundled third-party code requiring notice beyond their
  licence files.
- **Noto Sans** is OFL 1.1: it may be bundled and redistributed with any software, provided `OFL.txt`
  travels with it and the font is not sold on its own.

## Sources and checksums

Fetched 2026-12-13 from `https://unpkg.com/<package>@<version>/…` (the npm tarballs) and, for the fonts,
`https://raw.githubusercontent.com/notofonts/notofonts.github.io/main/fonts/NotoSans/unhinted/ttf/`.
Licence texts are from the same packages, except fontkit's (`foliojs/fontkit`) and the OFL
(`notofonts/latin-greek-cyrillic`).

```
0f9a5cad07941f0826586c94e089d89b918c46e5c17cf2d5a3c6f666e3bc694f  pdf-lib-1.17.1/pdf-lib.min.js
f2c9fc00fdb66eb99ac156ba52d734af66d8d309f65753ae809ad34ee2883bcb  pdf-lib-1.17.1/LICENSE.md
d8df561b9fba98e24f2e5130e40948809281bbbc55a20c412359f1a0a5eb35a6  fontkit-1.1.1/fontkit.umd.min.js
cf22b8198f0886a8d4626121579114f23141070e1fceab02ab3c1c361e163440  fontkit-1.1.1/LICENSE
3a88402882cfa3e7e72c2c9b5149f52f0f88baf1c5b62aa11a41abdbc2072440  pdfjs-6.5.438/pdf.min.mjs
1e64c8240e54735ec5913b37acd5134747799cb8c6bb3777c70adbc01232d2aa  pdfjs-6.5.438/pdf.worker.min.mjs
0d542e0c8804e39aa7f37eb00da5a762149dc682d7829451287e11b938e94594  pdfjs-6.5.438/LICENSE
bc40c8a15196236b2314db0856f72ca0b49980cd5413b8c852a7349f5fee0859  jsqr-1.4.0/jsQR.js
c6596eb7be8581c18be736c846fb9173b69eccf6ef94c5135893ec56bd92ba08  jsqr-1.4.0/LICENSE
f3961a9cde016d41a4879aecda1474d3a36d6bf54fa0e4643de029cc2248b0e8  noto-sans-2.015/NotoSans-Regular.ttf
87cb2d84472a7d66da659ee47b6cdb9552326e8c128245231f191b6ac72529d9  noto-sans-2.015/NotoSans-Bold.ttf
cee9892f9f0cc8fe882c9e9537ee6a89621d86ee7ceaf70b02e2b2b1c25c061a  noto-sans-2.015/OFL.txt
```

`node tools/test.mjs` checks them (`tools/tests/vendor.test.mjs`, WO-1.17): it reads the block above, hashes
each file and fails naming any that differs, is missing or is in `app/vendor/` unlisted, so a changed byte or a
line-ending change fails the tests. By hand: `sha256sum -c` from `app/vendor/` against the same block. **To upgrade a library:** add the
new version beside the old in its own folder, update this page and its checksums, `VENDORED` in
`app/shell/libs.js` (and, for pdf.js, its one `import()` path) and `SHELL` in `app/sw.js`
(`tools/tests/libs.test.mjs` fails until all three agree), and remove the old
folder only after the Node tests, including the byte-identical one, pass on the new version.
