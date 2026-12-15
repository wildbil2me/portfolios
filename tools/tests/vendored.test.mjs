/* The Node loader, tools/tests/lib/vendored.mjs (WO-3.2): every later PDF test gets pdf-lib, fontkit,
   jsQR and the Noto Sans fonts from it, read from app/vendor/ with no package manager.

   This proves each one arrived and is the library it should be, and nothing more: stamping,
   byte-identity and decoding a stamped page are WO-3.3's and WO-3.4's tests. tools/test.mjs refuses a
   package.json or node_modules/ anywhere, so a green run here is also a run with neither.

   Run:  node tools/tests/vendored.test.mjs */
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadVendored, NODE_PARTS } from './lib/vendored.mjs';
import { findManifests } from '../test.mjs';

const REPO = join(dirname(fileURLToPath(import.meta.url)), '..', '..');

let failures = 0;
const check = (label, fn) => {
  try { fn(); console.log(`  ok    ${label}`); }
  catch (e) { failures++; console.log(`  FAIL  ${label}  — ${e.message}`); }
};

check('there is no package.json, lockfile or node_modules/ anywhere in the repo to load from', () => {
  assert.deepEqual(findManifests(REPO), []);
  assert.ok(!existsSync(join(REPO, 'node_modules')));
});

const libs = loadVendored();

check('it hands over pdf-lib, fontkit, jsQR and the fonts, as one frozen object, and no pdf.js', () => {
  assert.deepEqual(Object.keys(libs), NODE_PARTS);
  assert.ok(Object.isFrozen(libs));
  assert.ok(!('pdfjs' in libs));
});

check('a second call hands back the same object', () => {
  assert.equal(loadVendored(), libs);
});

check('pdf-lib: PDFDocument, rgb and the font registration pdf-lib needs fontkit for', () => {
  assert.equal(typeof libs.PDFLib.PDFDocument.create, 'function');
  assert.equal(typeof libs.PDFLib.PDFDocument.prototype.registerFontkit, 'function');
  assert.equal(typeof libs.PDFLib.rgb, 'function');
});

check('fontkit reads the vendored Noto Sans Regular and Bold', () => {
  const regular = libs.fontkit.create(libs.fonts.regular);
  const bold = libs.fontkit.create(libs.fonts.bold);
  assert.equal(regular.familyName, 'Noto Sans');
  assert.equal(regular.subfamilyName, 'Regular');
  assert.equal(bold.subfamilyName, 'Bold');
});

check('jsQR is the decoding function, and finds nothing in a blank image', () => {
  assert.equal(typeof libs.jsQR, 'function');
  const w = 40;
  assert.equal(libs.jsQR(new Uint8ClampedArray(w * w * 4).fill(255), w, w), null);
});

console.log(failures ? `\n${failures} failed` : '\nall passed');
process.exitCode = failures ? 1 : 0;
