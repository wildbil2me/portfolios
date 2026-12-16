/* app/_headers, held to the security policy WO-1.5 set, and the pages held to what it allows.

   WHAT A GREEN HERE DOES NOT MEAN. This reads a file on disk. It proves the file asks for the right
   headers and that Pages can parse it, and nothing whatever about what a browser is told: a Cloudflare
   zone setting can override the file without a word (Planbook WO-8.7). Only the live response
   headers prove that:  curl -sI https://portfolios.hwgteach.com/   (TESTING.md § WO-1.5).

   1. THE FILE PARSES, STRICTLY (tools/pages-headers.mjs), and the parser refuses the malformed
      shapes Pages would silently ignore.
   2. EVERY PATH GETS THE POLICY, exactly once: CSP, Referrer-Policy and X-Content-Type-Options.
   3. THE POLICY IS THE ONE IN THIS FILE, directive by directive, as a list. Widening it (the Trap in
      WO-1.5: add only what the console names) means editing POLICY below in the same change.
   4. THE WO-1.4 no-cache RULES SURVIVE, on /sw.js, / and /index.html.
   5. NO PAGE OF OURS NEEDS WHAT THE POLICY REFUSES: no inline <script>, no on…= attribute, no
      javascript: URL, no eval or new Function, outside vendor/. The one exception is the test page
      whose job is to be refused. Inline styles are allowed by the policy for Google's sake, but our
      own pages keep none, so the policy can be tightened later.

   Run:  node tools/tests/headers.test.mjs */
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, dirname, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseHeaders, headersFor, parseCsp, patternToRegExp, ParseError, MAX_LINE } from '../pages-headers.mjs';

const REPO = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const APP = join(REPO, 'app');
const TEXT = readFileSync(join(APP, '_headers'), 'utf8');

let failures = 0;
const check = (label, fn) => {
  try { fn(); console.log(`  ok    ${label}`); }
  catch (e) { failures++; console.log(`  FAIL  ${label}  — ${e.message}`); }
};

/* The policy, as WO-1.5 set it. Each source list is compared as a set. */
const POLICY = {
  'default-src': ["'self'"],
  'script-src': ["'self'", 'https://accounts.google.com', 'https://apis.google.com'],
  'style-src': ["'self'", "'unsafe-inline'"],
  /* oauth2.googleapis.com: Sign out's revoke (WO-2.2; the reason is in _headers). */
  'connect-src': ["'self'", 'https://www.googleapis.com', 'https://docs.googleapis.com', 'https://docs.google.com', 'https://accounts.google.com', 'https://oauth2.googleapis.com'],
  'frame-src': ['https://docs.google.com', 'https://accounts.google.com'],
  'worker-src': ["'self'"],
  'font-src': ["'self'"],
  'img-src': ["'self'", 'data:', 'blob:'],
  'object-src': ["'none'"],
  'base-uri': ["'self'"],
  'form-action': ["'none'"],
  'frame-ancestors': ["'none'"],
};

/* Paths a browser asks for: the document both ways, the worker, a shell file, a library, the pdf.js
   worker, a font, the spike pages and a path that does not exist. */
const PATHS = ['/', '/index.html', '/sw.js', '/shell/shell.js', '/vendor/pdf-lib-1.17.1/pdf-lib.min.js',
  '/vendor/pdfjs-6.5.438/pdf.worker.min.mjs', '/vendor/noto-sans-2.015/NotoSans-Regular.ttf',
  '/manifest.webmanifest', '/spike/', '/spike/tab-export/', '/spike/csp/', '/spike/pdf-check/', '/no/such/page'];

let rules = [];

/* ── 1. the file parses ─────────────────────────────────────────────────────────────────────── */

check('app/_headers parses, strictly (no comment inside a rule, every header indented under a rule)', () => {
  rules = parseHeaders(TEXT);
  assert.ok(rules.length >= 4, `${rules.length} rules`);
});

check(`no line in app/_headers is over ${MAX_LINE} characters (Pages' limit)`, () => {
  const long = TEXT.split(/\r?\n/).map((l, i) => [i + 1, l.length]).filter(([, n]) => n > MAX_LINE);
  assert.deepEqual(long, []);
});

check('the parser refuses what Pages would silently ignore', () => {
  const bad = {
    'a comment between header lines': '/*\n  X-A: 1\n  # why\n  X-B: 2\n',
    'a header before any rule': '  X-A: 1\n',
    'a blank line, then a header': '/*\n  X-A: 1\n\n  X-B: 2\n',
    'an unindented header': '/*\nX-A: 1\n',
    'a header without a colon': '/*\n  X-A 1\n',
    'a header without a value': '/*\n  X-A:\n',
    'a pattern with a space': '/a b\n  X-A: 1\n',
  };
  for (const [what, text] of Object.entries(bad)) {
    assert.throws(() => parseHeaders(text), ParseError, what);
  }
  assert.deepEqual(parseHeaders('# top\n\n/*\n  X-A: 1\n\n# between\n/a\n  ! X-A\n').length, 2);
});

check('patterns match as Pages matches them: * is a splat, :name one segment', () => {
  assert.ok(patternToRegExp('/*').test('/'));
  assert.ok(patternToRegExp('/*').test('/vendor/a/b.js'));
  assert.ok(!patternToRegExp('/').test('/index.html'));
  assert.ok(patternToRegExp('/a/:x/c').test('/a/b/c'));
  assert.ok(!patternToRegExp('/a/:x/c').test('/a/b/d/c'));
  assert.ok(!patternToRegExp('/sw.js').test('/swajs'));
});

check('a header set by two matching rules comes back joined, as Pages joins it (so this test can see it)', () => {
  const r = parseHeaders('/*\n  X-A: one\n\n/a\n  X-A: two\n');
  assert.equal(headersFor(r, '/a')['x-a'], 'one, two');
  assert.equal(headersFor(r, '/b')['x-a'], 'one');
});

/* ── 2. every path gets the policy, once ────────────────────────────────────────────────────── */

check('every path gets Content-Security-Policy, Referrer-Policy and X-Content-Type-Options, each once', () => {
  for (const p of PATHS) {
    const h = headersFor(rules, p);
    assert.ok(h['content-security-policy'], `${p}: no CSP`);
    assert.ok(!/,\s*default-src/.test(h['content-security-policy']), `${p}: two policies joined into one header`);
    assert.equal(h['referrer-policy'], 'strict-origin', p);
    assert.equal(h['x-content-type-options'], 'nosniff', p);
  }
});

check('no report-only policy and no report endpoint (WO-1.5 Out of scope: that would be a server of ours)', () => {
  for (const p of PATHS) {
    const h = headersFor(rules, p);
    assert.ok(!('content-security-policy-report-only' in h), p);
    const csp = parseCsp(h['content-security-policy']);
    assert.ok(!('report-uri' in csp) && !('report-to' in csp), p);
    assert.ok(!('report-to' in h) && !('reporting-endpoints' in h), p);
  }
});

/* ── 3. the policy is the one written here ──────────────────────────────────────────────────── */

check('the policy has exactly WO-1.5\'s directives and sources (widening one means editing POLICY here)', () => {
  const csp = parseCsp(headersFor(rules, '/')['content-security-policy']);
  assert.deepEqual(Object.keys(csp).sort(), Object.keys(POLICY).sort());
  for (const [d, sources] of Object.entries(POLICY)) {
    assert.deepEqual([...csp[d]].sort(), [...sources].sort(), d);
  }
});

check('script-src and default-src allow no eval, no inline script, no WebAssembly and no wildcard', () => {
  const csp = parseCsp(headersFor(rules, '/')['content-security-policy']);
  for (const d of ['script-src', 'default-src', 'worker-src']) {
    for (const s of csp[d]) {
      assert.ok(!["'unsafe-eval'", "'unsafe-inline'", "'wasm-unsafe-eval'", "'unsafe-hashes'", "'strict-dynamic'"].includes(s), `${d} has ${s}`);
      assert.ok(!/\*|^https?:$|^data:$|^blob:$|^http:/.test(s), `${d} has ${s}`);
    }
  }
});

check('connect-src, the fence, names only this site and https Google origins', () => {
  const csp = parseCsp(headersFor(rules, '/')['content-security-policy']);
  for (const s of csp['connect-src']) {
    /* [a-z0-9]: oauth2.googleapis.com (WO-2.2) has a digit in its host; still one label, https, Google's. */
    assert.ok(s === "'self'" || /^https:\/\/[a-z0-9]+\.google(apis)?\.com$/.test(s), `connect-src has ${s}`);
  }
});

/* ── 4. the WO-1.4 rules survive ────────────────────────────────────────────────────────────── */

check('/sw.js, / and /index.html are still served Cache-Control: no-cache, and only that', () => {
  for (const p of ['/sw.js', '/', '/index.html']) assert.equal(headersFor(rules, p)['cache-control'], 'no-cache', p);
  assert.equal(headersFor(rules, '/shell/shell.js')['cache-control'], undefined);
});

/* ── 5. no page of ours needs what the policy refuses ───────────────────────────────────────── */

function files(dir, exts, acc = []) {
  for (const e of readdirSync(dir)) {
    const p = join(dir, e);
    if (statSync(p).isDirectory()) { if (e !== 'vendor') files(p, exts, acc); }
    else if (exts.some((x) => e.endsWith(x))) acc.push(p);
  }
  return acc;
}
const rel = (p) => relative(APP, p).split(sep).join('/');

/* The test page's whole job is to be refused; nothing else may carry an inline script. */
const INLINE_SCRIPT_ALLOWED = new Set(['spike/csp/index.html']);

check('no page in app/ has an inline <script>, an on…= handler, a javascript: URL or a <style> or style=""', () => {
  const found = [];
  for (const f of files(APP, ['.html'])) {
    const html = readFileSync(f, 'utf8').replace(/<!--[\s\S]*?-->/g, '');
    const r = rel(f);
    for (const m of html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)) {
      if (!/\bsrc\s*=/.test(m[1]) && !INLINE_SCRIPT_ALLOWED.has(r)) found.push(`${r}: inline <script>`);
    }
    if (/<[a-z][^>]*\son[a-z]+\s*=/i.test(html)) found.push(`${r}: an on…= attribute`);
    if (/javascript:/i.test(html)) found.push(`${r}: a javascript: URL`);
    if (/<style\b/i.test(html)) found.push(`${r}: a <style> block`);
    if (/<[a-z][^>]*\sstyle\s*=/i.test(html)) found.push(`${r}: a style="" attribute`);
  }
  assert.deepEqual(found, []);
});

check('the test page\'s one inline script is the probe and nothing more', () => {
  const html = readFileSync(join(APP, 'spike/csp/index.html'), 'utf8').replace(/<!--[\s\S]*?-->/g, '');
  const inline = [...html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)].filter((m) => !/\bsrc\s*=/.test(m[1]));
  assert.deepEqual(inline.map((m) => m[2].trim()), ['window.__cspInlineRan = true;']);
});

/* Comments out, crudely: block comments, and // comments that are not part of a URL. */
const code = (src) => src.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:'"\\])\/\/.*$/gm, '$1');

check('no script in app/ (outside vendor/) uses eval, new Function, a string timer, or sets an inline style or handler by attribute', () => {
  const found = [];
  for (const f of files(APP, ['.js', '.mjs'])) {
    const src = code(readFileSync(f, 'utf8'));
    const r = rel(f);
    if (/\beval\s*\(/.test(src)) found.push(`${r}: eval(`);
    if (/\bnew\s+Function\s*\(|[^.\w]Function\s*\(\s*['"`]/.test(src)) found.push(`${r}: new Function(`);
    if (/\bset(?:Timeout|Interval)\s*\(\s*['"`]/.test(src)) found.push(`${r}: a timer given a string`);
    if (/setAttribute\s*\(\s*['"](?:style|on[a-z]+)['"]/.test(src)) found.push(`${r}: setAttribute of style or on…`);
    if (/['"`][^'"`]*<[a-z][^'"`>]*\s(?:on[a-z]+|style)\s*=/i.test(src)) found.push(`${r}: HTML in a string with on…= or style=`);
    if (/['"`]javascript:/i.test(src)) found.push(`${r}: a javascript: URL`);
  }
  assert.deepEqual(found, []);
});

console.log(failures ? `\n${failures} failed` : '\nall passed');
process.exitCode = failures ? 1 : 0;
