/*
  The PDF libraries, loaded on first use and handed to the core as one object (WO-3.2).

  core/pdf/ never names a library path or reads a global (docs/libraries.md § How the core gets them,
  docs/core-contract.md § 1). This file is where the standalone does both, once:

    const libs = await loadPdfLibs();   // { PDFLib, fontkit, pdfjs, jsQR, fonts: { regular, bold } }
    stampCopy(libs, …);                 // core/pdf/ writes libs.PDFLib.PDFDocument, never PDFLib

  ── ONLY THE SCREENS THAT PRINT OR FILE CALL IT ──

  Importing this file loads nothing: no script, no module, no font. Only a call to loadPdfLibs()
  does, so Roster and Assignments pay nothing, which is the rule the Planbook module will live under
  too (ROADMAP Phase 7). The Print and File screens call it when they open; nothing else in app/ may
  (tools/tests/libs.test.mjs holds the list of files that import it).

  Import it STATICALLY (`import { loadPdfLibs } from './libs.js'`), never with import(): sw.js keeps
  skipWaiting only while every dynamic import's path carries its version, and this file's does not.
  The one dynamic import here is pdf.js, under its versioned folder.

  ── ONCE ──

  The first call starts every load and every later call gets the same promise, so a second call, or
  two screens asking at once, loads nothing again. A load that FAILS is forgotten, so the next call
  tries again (a first try offline before the service worker had the files); a classic script whose
  global is already there is not inserted a second time.

  ── WHAT IS LOADED, AND AS WHAT ──

  pdf-lib, fontkit and jsQR as classic scripts, each setting its global (PDFLib, fontkit, jsQR); pdf.js
  as its ES module, its worker pointed at the file beside it (worker-src 'self', app/_headers); and the
  two Noto Sans files as bytes, never applied to the page. Why classic scripts: docs/libraries.md
  § How the core gets them. Every address is a constant under app/vendor/, resolved against this file,
  so it carries no student data (tools/tests/addresses.test.mjs). The versions are VENDORED below;
  an upgrade changes them here, in app/sw.js's SHELL and in docs/libraries.md, in one change.

  ── A MISSING LIBRARY IS A NAMED ERROR AT THE HAND-OVER ──

  handOver() checks every part before the object exists, and throws a MissingLibraryError naming the
  library and its file, so a refused script or a 404 is said when the screen opens, not as a
  ReferenceError halfway through stamping a class. tools/tests/lib/vendored.mjs hands Node tests the
  same object through the same check.
*/

/* The files, under app/vendor/. Shared with the Node loader (tools/tests/lib/vendored.mjs), so the
   browser and the tests cannot name different versions. */
export const VENDORED = Object.freeze({
  PDFLib: 'pdf-lib-1.17.1/pdf-lib.min.js',
  fontkit: 'fontkit-1.1.1/fontkit.umd.min.js',
  jsQR: 'jsqr-1.4.0/jsQR.js',
  pdfjs: 'pdfjs-6.5.438/pdf.min.mjs',
  pdfjsWorker: 'pdfjs-6.5.438/pdf.worker.min.mjs',
  fontRegular: 'noto-sans-2.015/NotoSans-Regular.ttf',
  fontBold: 'noto-sans-2.015/NotoSans-Bold.ttf',
});

/* The names a person reads in an error. */
const LABEL = { PDFLib: 'pdf-lib', fontkit: 'fontkit', jsQR: 'jsQR', pdfjs: 'pdf.js', fonts: 'Noto Sans' };

/* The five parts of the hand-over, in order. */
export const PARTS = Object.freeze(['PDFLib', 'fontkit', 'pdfjs', 'jsQR', 'fonts']);

/* The error's name (`e.name`), so a caller and a test can tell it apart without reading the sentence,
   as store.js names its own. */
export const MISSING_LIBRARY = 'MissingLibraryError';

function missing(part, file, why) {
  const e = new Error(`${LABEL[part]} (vendor/${file}) did not load: ${why}. Nothing was stamped or read.`);
  e.name = MISSING_LIBRARY;
  e.library = part;
  return e;
}

/* A TrueType file starts 00 01 00 00. Anything else (an HTML 404 page, an empty body) is not a font. */
const isTrueType = (b) => b instanceof Uint8Array && b.length > 4 && b[0] === 0 && b[1] === 1 && b[2] === 0 && b[3] === 0;

/* What each part must be for the core to use it. */
const SHAPE = {
  PDFLib: (v) => !!v && typeof v.PDFDocument === 'function' && typeof v.rgb === 'function',
  fontkit: (v) => !!v && typeof v.create === 'function',
  pdfjs: (v) => !!v && typeof v.getDocument === 'function' && !!v.GlobalWorkerOptions,
  jsQR: (v) => typeof v === 'function',
  fonts: (v) => !!v && isTrueType(v.regular) && isTrueType(v.bold),
};
const FILE_OF = {
  PDFLib: VENDORED.PDFLib, fontkit: VENDORED.fontkit, jsQR: VENDORED.jsQR, pdfjs: VENDORED.pdfjs,
  fonts: `${VENDORED.fontRegular}, ${VENDORED.fontBold}`,
};

/* The hand-over: checks each named part and returns them as one frozen object, or throws a
   MissingLibraryError for the first that is absent or not what it should be. `parts` is every part
   by default; the Node loader names the four it can give (pdf.js renders, which Node cannot). */
export function handOver(given, parts = PARTS) {
  const libs = {};
  for (const part of parts) {
    if (!SHAPE[part]) throw new Error(`handOver: "${part}" is not one of ${PARTS.join(', ')}`);
    const v = given ? given[part] : undefined;
    if (v === undefined || v === null) throw missing(part, FILE_OF[part], 'it is not there');
    if (!SHAPE[part](v)) throw missing(part, FILE_OF[part], 'what arrived is not that library');
    libs[part] = v;
  }
  return Object.freeze(libs);
}

/* The loader, over the browser it is given. loadPdfLibs below is this over the real page; the Node
   test (tools/tests/libs.test.mjs) hands it a fake one and counts what it loads.

   env: { document, global, fetch, importPdfjs, base }
     global       where a classic script puts its global (the window)
     importPdfjs  () => import(pdf.js), so the one dynamic import stays a literal path
     base         the URL of app/vendor/, which every address is resolved against */
export function createLoader(env) {
  let pending = null;

  const url = (file) => new URL(file, env.base).href;

  /* A classic script, inserted once. Resolves when its global is there; a script that loaded but set
     nothing is left for handOver() to name. */
  function classic(part) {
    if (env.global[part] !== undefined) return Promise.resolve();
    return new Promise((resolve, reject) => {
      const s = env.document.createElement('script');
      s.addEventListener('load', () => resolve());
      s.addEventListener('error', () => {
        s.remove();   // so a retry inserts a fresh one
        reject(missing(part, VENDORED[part], 'the script was refused or not found (the console says which)'));
      });
      s.src = url(VENDORED[part]);
      env.document.head.appendChild(s);
    });
  }

  async function pdfjs() {
    let mod;
    try { mod = await env.importPdfjs(); }
    catch (e) { throw missing('pdfjs', VENDORED.pdfjs, `the module was refused or not found (${e && e.message})`); }
    /* Same origin, so pdf.js starts it as a plain module worker: no blob:, and worker-src 'self' is
       enough. Set before anything is opened; opening is the core's job, not this file's. */
    if (mod && mod.GlobalWorkerOptions) mod.GlobalWorkerOptions.workerSrc = url(VENDORED.pdfjsWorker);
    return mod;
  }

  async function font(file) {
    let res;
    try { res = await env.fetch(url(file)); }
    catch (e) { throw missing('fonts', file, `the request failed (${e && e.message})`); }
    if (!res.ok) throw missing('fonts', file, `the site answered ${res.status}`);
    return new Uint8Array(await res.arrayBuffer());
  }

  async function loadAll() {
    const [, , , pdfjsModule, regular, bold] = await Promise.all([
      classic('PDFLib'), classic('fontkit'), classic('jsQR'),
      pdfjs(), font(VENDORED.fontRegular), font(VENDORED.fontBold),
    ]);
    return handOver({
      PDFLib: env.global.PDFLib,
      fontkit: env.global.fontkit,
      jsQR: env.global.jsQR,
      pdfjs: pdfjsModule,
      fonts: Object.freeze({ regular, bold }),
    });
  }

  return function load() {
    if (!pending) pending = loadAll().catch((e) => { pending = null; throw e; });
    return pending;
  };
}

/* The page's loader, made on the first call so that importing this file touches nothing. */
let pageLoader = null;

export function loadPdfLibs() {
  if (!pageLoader) {
    pageLoader = createLoader({
      document,
      global: window,
      fetch: (u) => fetch(u),   // wrapped: the page's fetch called as env.fetch() would lose its `this`
      importPdfjs: () => import('../vendor/pdfjs-6.5.438/pdf.min.mjs'),
      base: new URL('../vendor/', import.meta.url).href,
    });
  }
  return pageLoader();
}
