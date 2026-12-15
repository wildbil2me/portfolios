/* The seam check: the core never reaches outside itself (docs/core-contract.md § 1, § 5).

   Reads every .js and .mjs file under the core folder and refuses, naming the file and line:

   - any import that is not relative, or that resolves outside the core folder: a shell, a store,
     a roster source, app/google/ or app/vendor/. The core is handed those, never imports them;
   - an import() whose path is computed (a variable, or a template holding ${…}), and the path in
     new URL('…', import.meta.url) or import.meta.resolve('…'), judged as an import: each is a way to
     reach a file, so a literal is held to the import rule and anything else is refused (WO-1.17);
   - in logic/, any use of document, window, localStorage, sessionStorage, indexedDB, caches, fetch,
     XMLHttpRequest, navigator, WebSocket, EventSource, Worker, SharedWorker, importScripts, location
     or open: pure functions over plain objects, testable in bare Node. Each is refused as a bare name
     or as a property of a global object (window.open), never as a property of anything else
     (dialog.open, doc.location) or an object key;
   - anywhere in the core, a global object read by a computed name (globalThis['fetch'],
     self[name], window?.[x]): the name cannot be checked, so the read is refused (WO-1.17);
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

/* What logic/ may not touch: the DOM, browser storage and the network. The second line (WO-1.17) is
   the rest of the ways a page sends or stores: a beacon (navigator.sendBeacon), a socket or stream, a
   worker given an address, a worker's script load, the Cache API, and the page's own address. */
const LOGIC_BANNED = ['document', 'window', 'localStorage', 'indexedDB', 'fetch', 'XMLHttpRequest',
  'navigator', 'sessionStorage', 'caches', 'WebSocket', 'EventSource', 'Worker', 'SharedWorker',
  'importScripts', 'location', 'open'];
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

/* The arguments of the call whose `(` is at `open`, as raw source text, split at top-level commas.
   Brackets are counted in `bare` (strings and comments blanked, the same length as `raw`), so a
   bracket or comma inside a string does not count. */
function callArgs(raw, bare, open) {
  const args = [];
  let depth = 0, from = open + 1;
  for (let i = open; i < bare.length; i++) {
    const c = bare[i];
    if (c === '(' || c === '[' || c === '{') depth++;
    else if (c === ')' || c === ']' || c === '}') {
      depth--;
      if (depth === 0) { args.push(raw.slice(from, i).trim()); return args; }
    } else if (c === ',' && depth === 1) { args.push(raw.slice(from, i).trim()); from = i + 1; }
  }
  return args;                                   // unclosed: whatever was read
}

/* A path written as one string literal: '…', "…" or a template with no ${…}. Else null. */
function literalPath(arg) {
  const m = /^(['"])([^'"\\\n]*)\1$/.exec(arg) || /^(`)([^`\\$]*(?:\$(?!\{)[^`\\$]*)*)`$/.exec(arg);
  return m ? m[2] : null;
}

function checkImports(code, bare, file, coreRoot, refuse) {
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
  // import('…')  — a literal is judged; anything else cannot be checked, so it is refused. A template
  // holding ${…} is computed, however literal its first characters look (WO-1.17).
  for (const m of code.matchAll(/(?<![\w$.])import\s*\(\s*(?:(['"`])([^'"`\n]*)\1\s*\))?/g)) {
    if (m[1] && !(m[1] === '`' && m[2].includes('${'))) judge(m[2], m.index + m[0].indexOf(m[1]));
    else refuse(lineAt(code, m.index), 'import(…) with a computed path cannot be checked: use a literal relative path');
  }
  // new URL('…', import.meta.url) and import.meta.resolve('…') name a file as an import does: a Worker
  // or a fetch handed one reaches it. The path is judged as an import; a computed one is refused.
  const asImport = (open, arg, what) => {
    const path = literalPath(arg);
    if (path !== null) judge(path, open + 1 + code.slice(open + 1).indexOf(arg));
    else refuse(lineAt(code, open), `${what} with a computed path cannot be checked: use a literal relative path`);
  };
  for (const m of bare.matchAll(/(?<![\w$.])new\s+URL\s*\(/g)) {
    const open = m.index + m[0].length - 1;
    const args = callArgs(code, bare, open);
    if (args.length >= 2 && /^import\s*\.\s*meta\s*\.\s*url$/.test(args[1])) asImport(open, args[0], "new URL(…, import.meta.url)");
  }
  for (const m of bare.matchAll(/(?<![\w$.])import\s*\.\s*meta\s*\.\s*resolve\s*\(/g)) {
    const open = m.index + m[0].length - 1;
    asImport(open, callArgs(code, bare, open)[0] || '', 'import.meta.resolve(…)');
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

/* globalThis['fetch'], self[name], window?.[x]: a global read by a name the check cannot see. */
function checkComputedGlobals(code, refuse) {
  const re = new RegExp(`(?<![\\w$.])(?:${GLOBAL_OBJECTS.join('|')})\\s*(?:\\?\\.\\s*)?\\[`, 'g');
  for (const m of code.matchAll(re))
    refuse(lineAt(code, m.index), 'a global object read by a computed name cannot be checked: name what is read, or be handed it');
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

    const code = blank(src, { strings: true });
    checkImports(blank(src, { strings: false }), code, file, coreRoot, refuse);
    checkComputedGlobals(code, refuse);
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
