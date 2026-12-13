# Seam-check fixtures

Small fake `app/` trees that `tools/tests/check-core.test.mjs` points `check-core.mjs` at. They are not
the app and are never served: the real check reads only `app/core/`. Each tree fails for one reason, so a
test that expects a refusal cannot pass on the wrong one.

| Tree | Expected |
|---|---|
| `clean/` | passes: relative imports inside the core, `libs.PDFLib` handed in, `fetch` only in `app/google/` |
| `imports-shell/` | refused: `app/core/logic/imports-shell.js` line 4 imports from `app/shell/` |
| `fetch-in-logic/` | refused: `app/core/logic/uses-fetch.js` line 4 calls `fetch(`; the same call in `app/google/` is not read |
| `pdflib-global/` | refused: `app/core/pdf/reads-global.js` line 5 reads `PDFLib.` as a global |

To run one by hand: `node tools/check-core.mjs tools/tests/fixtures/imports-shell/app/core`
