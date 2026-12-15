/* The vendored libraries, in Node, for the tests (WO-3.2). Not a test: tools/test.mjs runs only files
   named *.test.mjs, and this one is imported by them.

   pdf-lib, fontkit and jsQR are plain UMD files: in a CommonJS scope each one assigns module.exports,
   so createRequire reads them straight from app/vendor/, the bytes docs/libraries.md checksums and
   tools/tests/vendor.test.mjs checks. No npm copy, no package.json, no node_modules (ARCH-10;
   tools/test.mjs refuses all three). The Noto Sans files are read as bytes.

   pdf.js is NOT here. It renders, and rendering in Node needs a canvas, which needs a native package
   (ARCH-10 forbids it). Anything that renders is checked in a browser, on /spike/pdf-check/
   (app/spike/pdf-check/), which loads the libraries through app/shell/libs.js.

   The files are named once, in app/shell/libs.js's VENDORED, and the object comes out of the same
   handOver() the browser uses, so a test gets exactly what core/pdf/ will get in the page, minus pdf.js:

     import { loadVendored } from './lib/vendored.mjs';
     const libs = loadVendored();   // { PDFLib, fontkit, jsQR, fonts: { regular, bold } }

   Loaded once per process; every call returns the same object. */
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { VENDORED, handOver } from '../../../app/shell/libs.js';

const REPO = join(dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
export const VENDOR = join(REPO, 'app', 'vendor');

/* What Node can be handed: everything but pdf.js. */
export const NODE_PARTS = Object.freeze(['PDFLib', 'fontkit', 'jsQR', 'fonts']);

const require = createRequire(import.meta.url);
const read = (file) => require(join(VENDOR, file));
/* jsQR's UMD exports the function, with itself again as .default; take whichever is the function. */
const fn = (m) => (typeof m === 'function' ? m : m && m.default);

let loaded = null;

export function loadVendored() {
  if (!loaded) {
    loaded = handOver({
      PDFLib: read(VENDORED.PDFLib),
      fontkit: read(VENDORED.fontkit),
      jsQR: fn(read(VENDORED.jsQR)),
      fonts: Object.freeze({
        regular: new Uint8Array(readFileSync(join(VENDOR, VENDORED.fontRegular))),
        bold: new Uint8Array(readFileSync(join(VENDOR, VENDORED.fontBold))),
      }),
    }, NODE_PARTS);
  }
  return loaded;
}
