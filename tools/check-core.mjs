/* The seam check: the core never reaches outside itself (docs/core-contract.md § 1, § 5).

   Reads every .js and .mjs file under the core folder and refuses, naming the file and line:

   - any import that is not relative, or that resolves outside the core folder: a shell, a store,
     a roster source, app/google/ or app/vendor/. The core is handed those, never imports them;
   - in logic/, any use of document, window, localStorage, indexedDB, fetch or XMLHttpRequest:
     pure functions over plain objects, testable in bare Node;
   - anywhere in the core, a library read as a global (PDFLib, fontkit, jsQR, pdfjsLib). core/pdf/
     is handed the libraries as one object (docs/libraries.md § How the core gets them), so it
     writes `libs.PDFLib.PDFDocument`, never `PDFLib.PDFDocument` or `window.PDFLib`.

   Comments and the insides of strings are blanked first, so a comment that names `fetch` is not a
   use of it. A file anywhere in the core but outside pdf/ is held to logic/'s rules: stricter by
   default, so a new folder cannot slip past.

   Run:  node tools/check-core.mjs              checks app/core/
         node tools/check-core.mjs <core-dir>   checks another tree (the tests point it at fixtures)

   Exits 1 if anything is refused. No dependencies. */
import { readFileSync, readdirSync, statSync, existsSync } from 'node:fs';
import { join, dirname, resolve, relative, sep, isAbsolute } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const REPO = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const DEFAULT_CORE = join(REPO, 'app', 'core');

/* What logic/ may not touch: the DOM, browser storage and the network. */
const LOGIC_BANNED = ['document', 'window', 'localStorage', 'indexedDB', 'fetch', 'XMLHttpRequest'];
/* The globals the vendored libraries set when loaded as classic scripts. The handed-in object's
   keys are PDFLib, fontkit, pdfjs, jsQR, so these names are fine as properties (`libs.PDFLib`) and
   refused as bare identifiers or as properties of a global object. */
const LIBRARY_GLOBALS = ['PDFLib', 'fontkit', 'jsQR', 'pdfjsLib'];
const GLOBAL_OBJECTS = ['window', 'globalThis', 'self'];

/* ── Blank comments, and optionally string contents, keeping every newline ─────────────────── */

/* Characters after which a `/` starts a regular expression literal rather than a division. */
const REGEX_PRECEDERS = new Set(['', '(', ',', '=', ':', '[', '!', '&', '|', '?', '{', '}', ';', '+', '-', '*', '%', '<', '>', '~', '^']);

function blank(src, { strings }) {
  const out = src.split('');
  const wipe = (from, to) => { for (let k = from; k < to; k++) if (out[k] !== '\n') out[k] = ' '; };
  let i = 0;
  let prev = '';                       // last significant character outside comments and strings
  while (i < src.length) {
    const c = src[i], d = src[i + 1];
    if (c === '/' && d === '/') {
      const end = src.indexOf('\n', i); const stop = end === -1 ? src.length : end;
      wipe(i, stop); i = stop; continue;
    }
    if (c === '/' && d === '*') {
      const end = src.indexOf('*/', i + 2); const stop = end === -1 ? src.length : end + 2;
      wipe(i, stop); i = stop; continue;
    }
    if (c === '"' || c === "'" || c === '`') {
      let j = i + 1, from = i + 1;
      while (j < src.length && src[j] !== c) {
        if (src[j] === '\\') { j += 2; continue; }
        if (c !== '`' && src[j] === '\n') break;       // an unterminated string ends at the line
        if (c === '`' && src[j] === '$' && src[j + 1] === '{') {
          // ${…} is code, not text: leave it to be checked.
          if (strings) wipe(from, j);
          let depth = 1; j += 2;
          while (j < src.length && depth) { if (src[j] === '{') depth++; else if (src[j] === '}') depth--; j++; }
          from = j; continue;
        }
        j++;
      }
      if (strings) wipe(from, j);
      i = j + 1; prev = c; continue;
    }
    if (c === '/' && REGEX_PRECEDERS.has(prev)) {
      let j = i + 1, inClass = false;
      while (j < src.length && src[j] !== '\n') {
        if (src[j] === '\\') { j += 2; continue; }
        if (src[j] === '[') inClass = true;
        else if (src[j] === ']') inClass = false;
        else if (src[j] === '/' && !inClass) break;
        j++;
      }
      if (strings) wipe(i + 1, j);
      i = j + 1; prev = '/'; continue;
    }
    if (!/\s/.test(c)) prev = /[\w$]/.test(c) ? 'w' : c;
    i++;
  }
  return out.join('');
}

const lineAt = (src, index) => src.slice(0, index).split('\n').length;

/* ── The checks ────────────────────────────────────────────────────────────────────────────── */

function checkImports(code, file, coreRoot, refuse) {
  const coreName = relative(REPO, coreRoot).split(sep).join('/') || coreRoot;
  const judge = (spec, index) => {
    const line = lineAt(code, index);
    if (!spec.startsWith('./') && !spec.startsWith('../')) {
      refuse(line, `import '${spec}' is not relative: the core imports only the core`);
      return;
    }
    const target = resolve(dirname(file), spec);
    const rel = relative(coreRoot, target);
    if (rel === '' || rel === '..' || rel.startsWith('..' + sep) || isAbsolute(rel)) {
      refuse(line, `import '${spec}' leaves ${coreName}/: the core is handed shells, stores and libraries, never imports them`);
    }
  };
  // import x from '…'  ·  import { a } from '…'  ·  export { a } from '…'  ·  export * from '…'
  for (const m of code.matchAll(/(?<![\w$.])(?:import|export)\b[^;'"`]*?\bfrom\s*(['"])([^'"\n]*)\1/g))
    judge(m[2], m.index + m[0].lastIndexOf(m[1] + m[2]));
  // import '…'  (side effect only)
  for (const m of code.matchAll(/(?<![\w$.])import\s*(['"])([^'"\n]*)\1/g))
    judge(m[2], m.index + m[0].indexOf(m[1]));
  // import('…')  — a literal is judged; anything else cannot be checked, so it is refused
  for (const m of code.matchAll(/(?<![\w$.])import\s*\(\s*(?:(['"`])([^'"`\n]*)\1\s*\))?/g)) {
    if (m[1]) judge(m[2], m.index + m[0].indexOf(m[1]));
    else refuse(lineAt(code, m.index), 'import(…) with a computed path cannot be checked: use a literal relative path');
  }
  for (const m of code.matchAll(/(?<![\w$.])require\s*\(/g))
    refuse(lineAt(code, m.index), 'require(…): the core is plain ES modules');
}

function checkNames(code, names, why, refuse) {
  for (const name of names) {
    // A bare identifier: not a property (`x.fetch`), not part of a longer name, and not an object
    // key (`{ fetch: … }`). A shorthand `{ fetch }` is a use of the global, and is refused.
    const bare = new RegExp(`(?<![\\w$])${name}(?![\\w$])`, 'g');
    for (const m of code.matchAll(bare)) {
      const lead = code.slice(0, m.index).trimEnd();
      if (lead.endsWith('.') && !lead.endsWith('...')) continue;   // a property; a spread is not
      const before = lead.slice(-1);
      const after = code.slice(m.index + name.length).trimStart();
      if ((before === '{' || before === ',') && after.startsWith(':')) continue;
      refuse(lineAt(code, m.index), `${name}: ${why}`);
    }
    // Through a global object: globalThis.fetch, self.PDFLib, window?.jsQR.
    const viaGlobal = new RegExp(`(?<![\\w$.])(?:${GLOBAL_OBJECTS.join('|')})\\s*\\??\\.\\s*${name}(?![\\w$])`, 'g');
    for (const m of code.matchAll(viaGlobal)) refuse(lineAt(code, m.index), `${name}: ${why}`);
  }
}

function jsFiles(dir, acc = []) {
  for (const e of readdirSync(dir)) {
    const p = join(dir, e);
    if (statSync(p).isDirectory()) jsFiles(p, acc);
    else if (/\.m?js$/.test(e)) acc.push(p);
  }
  return acc;
}

/* Returns { files, refusals: [{ file, line, message }] }. `file` is relative to the repo. */
export function checkCore(coreDir = DEFAULT_CORE) {
  const coreRoot = resolve(coreDir);
  const refusals = [];
  if (!existsSync(coreRoot)) {
    refusals.push({ file: relative(REPO, coreRoot) || coreRoot, line: 0, message: 'no core folder here' });
    return { files: 0, refusals };
  }
  const files = jsFiles(coreRoot);
  for (const file of files) {
    const src = readFileSync(file, 'utf8');
    const shown = relative(REPO, file).split(sep).join('/');
    const refuse = (line, message) => refusals.push({ file: shown, line, message });
    const inPdf = relative(coreRoot, file).split(sep)[0] === 'pdf';

    checkImports(blank(src, { strings: false }), file, coreRoot, refuse);
    const code = blank(src, { strings: true });
    checkNames(code, LIBRARY_GLOBALS,
      'a library read as a global; the core is handed the libraries as one object (docs/libraries.md)', refuse);
    if (!inPdf) {
      checkNames(code, LOGIC_BANNED,
        'core/logic/ is pure: no DOM, browser storage or network (docs/core-contract.md § 1)', refuse);
    }
  }
  // One line per refusal even if two patterns met at the same spot.
  const seen = new Set();
  const unique = refusals.filter((r) => {
    const k = `${r.file}:${r.line}:${r.message}`;
    return seen.has(k) ? false : (seen.add(k), true);
  });
  unique.sort((a, b) => a.file.localeCompare(b.file) || a.line - b.line);
  return { files: files.length, refusals: unique };
}

/* ── Run from the command line ─────────────────────────────────────────────────────────────── */

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  const target = process.argv[2] ? resolve(process.argv[2]) : DEFAULT_CORE;
  const { files, refusals } = checkCore(target);
  for (const r of refusals) console.log(`${r.file}:${r.line}  ${r.message}`);
  const where = relative(REPO, target).split(sep).join('/') || target;
  console.log(refusals.length
    ? `check-core: FAIL, ${refusals.length} refused in ${files} file(s) under ${where}/`
    : `check-core: ok, ${files} file(s) under ${where}/, nothing reaches outside the core`);
  process.exitCode = refusals.length ? 1 : 0;
}
