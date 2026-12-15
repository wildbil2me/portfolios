/* Every stylesheet in app/ parses the way a browser will read it (WO-1.18).

   WO-1.16 put the read-only strip's CSS between the BANNERS heading's `/*` and the install banner's
   comment body. The browser read that comment's prose, its stray `*\/` and `.install-banner` as one
   selector, found it was not one, and dropped the whole `.install-banner { … }` rule: the banner lost its
   gold wash and padding on the live site. Its nested rules still applied, so the button looked right. A
   test that greps for class names cannot see this (the selector text is there, inside the dropped rule),
   and the style book's auditor does not parse the CSS. This does:

     1. COMMENTS ARE STRIPPED AS A BROWSER STRIPS THEM: `/*` opens, the first `*\/` closes, nothing nests,
        and neither counts inside a string. A comment still open at the end of the file, or a `*\/` with no
        comment open (a comment closed twice, or one whose `/*` was lost), fails, naming the file and line.
     2. WHAT IS LEFT IS READ AS RULES. Each rule's prelude (the text before its `{`) must be a selector list
        (or, in @keyframes, `from`, `to` or a percentage, or an at-rule this app uses); each declaration in
        a block must be `property: value`. Prose left outside a comment is neither, and fails with the line
        it starts on. Braces must balance.

   Every `.css` file under app/, except app/vendor/ (pinned libraries, not ours to lint) and app/spike/
   (localhost-only tests). A file named on the command line is checked instead, so a copy of shell.css as
   it was can be tried: `node tools/tests/css.test.mjs <file.css>`.

   The selector grammar is deliberately the subset this app writes: type, `.class`, `#id`, `[attr]`,
   `:pseudo` and `::pseudo` (with a balanced argument), `*`, `&`, and the combinators `>`, `+`, `~` and a
   space, in a comma list. A selector outside it that a browser would accept fails here too; widen
   SIMPLE below when one is wanted, rather than loosening the test.

   Run:  node tools/tests/css.test.mjs */
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, dirname, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const REPO = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const APP = join(REPO, 'app');
const SKIP = new Set([join(APP, 'vendor'), join(APP, 'spike')]);

let failures = 0;
const check = (label, fn) => {
  try { fn(); console.log(`  ok    ${label}`); }
  catch (e) { failures++; console.log(`  FAIL  ${label}  — ${e.message}`); }
};

/* ── 1. comments ─────────────────────────────────────────────────────────────── */

/* The text with every comment blanked to spaces (newlines kept, so offsets and lines still match), and
   the problems found on the way. Strings are skipped as CSS skips them: a quote runs to its match or to
   the end of the line (a bad string), and a backslash escapes the next character. */
export function stripComments(css) {
  const problems = [];
  const out = css.split('');
  const lineAt = (i) => css.slice(0, i).split('\n').length;
  let i = 0;
  while (i < css.length) {
    const c = css[i];
    if (c === '/' && css[i + 1] === '*') {
      const end = css.indexOf('*/', i + 2);
      if (end < 0) {
        problems.push({ line: lineAt(i), message: 'a comment is opened here and never closed' });
        for (let k = i; k < css.length; k++) if (out[k] !== '\n') out[k] = ' ';
        break;
      }
      for (let k = i; k < end + 2; k++) if (out[k] !== '\n') out[k] = ' ';
      i = end + 2;
      continue;
    }
    if (c === '*' && css[i + 1] === '/') {
      problems.push({ line: lineAt(i), message: '`*/` with no comment open: a comment closed twice, or one whose `/*` is missing' });
      i += 2;
      continue;
    }
    if (c === '"' || c === "'") {
      let k = i + 1;
      while (k < css.length && css[k] !== c && css[k] !== '\n') k += css[k] === '\\' ? 2 : 1;
      i = k + 1;
      continue;
    }
    i += 1;
  }
  return { text: out.join(''), problems };
}

/* ── 2. rules ─────────────────────────────────────────────────────────────────── */

const IDENT = String.raw`-?[_a-zA-Z][\w-]*`;
/* One simple selector, without a pseudo's argument (that is checked on its own, below). */
const SIMPLE = new RegExp(String.raw`^(?:\*|&|${IDENT}|\.${IDENT}|#${IDENT}|\[[^\]]+\]|::?${IDENT})`);
const KEYFRAME = /^(?:from|to|\d+(?:\.\d+)?%)$/;
const AT_BLOCK = /^@(media|supports|keyframes|font-face|layer|container|page)\b/;
const AT_STATEMENT = /^@(import|charset|layer|namespace)\b/;

/* Is `text` a selector list? Pseudo arguments are matched by balanced parentheses and checked as a
   selector list themselves (`:not(.a)`, `:is(…)`) or as an+b (`:nth-child(2n+1)`). */
export function isSelectorList(text) {
  const parts = splitTop(text.trim(), ',');
  return parts.length > 0 && parts.every((p) => isComplex(p.trim()));
}
function isComplex(sel) {
  if (!sel) return false;
  let s = sel;
  let needCompound = true;
  while (s.length) {
    if (needCompound) {
      const n = compoundLength(s);
      if (!n) return false;
      s = s.slice(n);
      needCompound = false;
    } else {
      const m = /^\s*[>+~]\s*|^\s+/.exec(s);
      if (!m) return false;
      s = s.slice(m[0].length);
      if (!s.length) return false;
      needCompound = true;
    }
  }
  return !needCompound;
}
/* How many characters of `s` are one compound selector (0 if none). */
function compoundLength(s) {
  let n = 0;
  while (n < s.length) {
    const m = SIMPLE.exec(s.slice(n));
    if (!m) break;
    n += m[0].length;
    if (m[0].startsWith(':') && s[n] === '(') {
      const close = matchParen(s, n);
      if (close < 0) return 0;
      const arg = s.slice(n + 1, close).trim();
      if (!(isSelectorList(arg) || /^[-+\d\sn]+$|^(odd|even)$/.test(arg))) return 0;
      n = close + 1;
    }
  }
  return n;
}
function matchParen(s, open) {
  let depth = 0;
  for (let k = open; k < s.length; k++) {
    if (s[k] === '(') depth++;
    else if (s[k] === ')' && --depth === 0) return k;
  }
  return -1;
}
function splitTop(s, sep) {
  const parts = [];
  let depth = 0, start = 0;
  for (let k = 0; k < s.length; k++) {
    if (s[k] === '(' || s[k] === '[') depth++;
    else if (s[k] === ')' || s[k] === ']') depth--;
    else if (s[k] === sep && depth === 0) { parts.push(s.slice(start, k)); start = k + 1; }
  }
  parts.push(s.slice(start));
  return parts;
}

/* Every rule and declaration in comment-free CSS, checked. Returns [{ line, message }]. */
export function checkRules(text) {
  const problems = [];
  const lineAt = (i) => text.slice(0, i).split('\n').length;
  /* What each open block holds: 'rules' (top level, @media), 'keyframes' or 'declarations'. */
  const stack = ['rules'];
  let start = 0;
  let parenDepth = 0;
  const firstNonSpace = (from, to) => {
    let k = from;
    while (k < to && /\s/.test(text[k])) k++;
    return k;
  };
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (c === '"' || c === "'") {
      let k = i + 1;
      while (k < text.length && text[k] !== c && text[k] !== '\n') k += text[k] === '\\' ? 2 : 1;
      i = k;
      continue;
    }
    if (c === '(') { parenDepth++; continue; }
    if (c === ')') { parenDepth = Math.max(0, parenDepth - 1); continue; }
    const context = stack[stack.length - 1];
    if (c === '{') {
      const at = firstNonSpace(start, i);
      const prelude = text.slice(start, i).trim().replace(/\s+/g, ' ');
      if (AT_BLOCK.test(prelude)) {
        stack.push(/^@keyframes/.test(prelude) ? 'keyframes' : /^@(font-face|page)/.test(prelude) ? 'declarations' : 'rules');
      } else if (context === 'keyframes') {
        if (!splitTop(prelude, ',').every((p) => KEYFRAME.test(p.trim()))) {
          problems.push({ line: lineAt(at), message: `not a keyframe selector: "${prelude.slice(0, 80)}"` });
        }
        stack.push('declarations');
      } else {
        if (!isSelectorList(prelude)) {
          problems.push({ line: lineAt(at), message: `not a selector, so the browser drops this whole rule: "${prelude.slice(0, 80)}${prelude.length > 80 ? '…' : ''}"` });
        }
        stack.push('declarations');
      }
      start = i + 1;
      parenDepth = 0;
    } else if (c === '}') {
      const rest = text.slice(start, i);
      if (context === 'declarations') checkDeclaration(rest, start);
      else if (rest.trim()) problems.push({ line: lineAt(firstNonSpace(start, i)), message: `text with no rule: "${rest.trim().slice(0, 80)}"` });
      if (stack.length === 1) problems.push({ line: lineAt(i), message: 'a `}` with no block open' });
      else stack.pop();
      start = i + 1;
      parenDepth = 0;
    } else if (c === ';' && parenDepth === 0) {
      /* Among rules, a `;` ends only an at-statement (`@import …;`). Anywhere else the browser reads it
         as part of the next rule's prelude, and so does this: the selector check then fails that rule. */
      const rest = text.slice(start, i);
      if (context === 'declarations') { checkDeclaration(rest, start); start = i + 1; }
      else if (rest.trim().startsWith('@')) {
        if (!AT_STATEMENT.test(rest.trim())) {
          problems.push({ line: lineAt(firstNonSpace(start, i)), message: `not an at-rule this app uses: "${rest.trim().slice(0, 80)}"` });
        }
        start = i + 1;
      }
    }
  }
  if (text.slice(start).trim()) {
    problems.push({ line: lineAt(firstNonSpace(start, text.length)), message: `text after the last rule: "${text.slice(start).trim().slice(0, 80)}"` });
  }
  if (stack.length > 1) problems.push({ line: lineAt(text.length), message: `${stack.length - 1} block(s) never closed with }` });
  return problems;

  function checkDeclaration(decl, at) {
    if (!decl.trim()) return;
    if (!/^\s*-{0,2}[a-zA-Z][\w-]*\s*:/.test(decl)) {
      problems.push({ line: lineAt(firstNonSpace(at, at + decl.length)), message: `not a declaration: "${decl.trim().slice(0, 80)}"` });
    }
  }
}

/* Both passes over one file's text. */
export function checkCss(css) {
  const { text, problems } = stripComments(css);
  return [...problems, ...checkRules(text)].sort((a, b) => a.line - b.line);
}

/* ── the checks ───────────────────────────────────────────────────────────────── */

function cssFiles(dir, acc = []) {
  for (const e of readdirSync(dir)) {
    const p = join(dir, e);
    if (SKIP.has(p)) continue;
    if (statSync(p).isDirectory()) cssFiles(p, acc);
    else if (e.endsWith('.css')) acc.push(p);
  }
  return acc.sort();
}
const shown = (p) => relative(REPO, p).split(sep).join('/');

/* The checker itself, on the three faults it exists for and on CSS that is fine, so a green below is not
   a checker that never fails. */
check('the checker: a comment left open fails, naming its line', () => {
  const p = checkCss('.a { color: #fff; }\n/* never closed\n.b { color: #fff; }\n');
  assert.deepEqual(p.map((x) => x.line), [2]);
  assert.match(p[0].message, /never closed/);
});
check('the checker: a comment closed twice fails at the stray */', () => {
  const p = checkCss('/* one */ */\n.a { color: #fff; }\n');
  assert.ok(p.some((x) => x.line === 1 && /no comment open/.test(x.message)), JSON.stringify(p));
});
check('the checker: prose outside a comment (the WO-1.16 fault) fails at the line it starts on', () => {
  const css = [
    '/* ── BANNERS ──',
    '   The strip. */',
    '.strip { color: #6d28d9; }',
    '   The install warning (WO-1.4; install-banner.js). The style book\'s caution banner, value for',
    '   value. */',
    '.install-banner { background: #fff8e6; }',
    '.install-banner-btn { color: #fff; }',
    '',
  ].join('\n');
  const p = checkCss(css);
  assert.ok(p.some((x) => x.line === 4 && /not a selector/.test(x.message)), JSON.stringify(p));
  assert.ok(p.some((x) => x.line === 5 && /no comment open/.test(x.message)), JSON.stringify(p));
});
check('the checker: valid CSS of every shape this app writes passes', () => {
  const css = [
    '* { box-sizing: border-box; }',
    ':focus-visible { outline: 2px solid #5b6fcc; }',
    '.a:hover:not(:disabled), .b > .c + .d ~ e[type="text"]::placeholder { color: #fff; }',
    '.f::-webkit-scrollbar { display: none; }',
    '.g:nth-child(2n+1) { content: "a { b } /* c */"; }',
    '@keyframes srIn { from { opacity: 0; } 50% { opacity: 0.5; } to { opacity: 1; } }',
    '@media (pointer: coarse) { .h { min-height: 44px; } }',
    '@media (prefers-reduced-motion: reduce) { *, *::before, *::after { transition-duration: 0.01ms !important; } }',
    '.i { padding-left: max(20px, env(safe-area-inset-left, 0px)); background: url("x;y.png"); }',
    '',
  ].join('\n');
  assert.deepEqual(checkCss(css), []);
});

const files = process.argv.slice(2).length ? process.argv.slice(2) : cssFiles(APP);
check(`there is a stylesheet to check (${files.length})`, () => assert.ok(files.length > 0));
for (const file of files) {
  check(`${shown(file) || file} parses: every comment closed once, every rule a selector and its declarations`, () => {
    const problems = checkCss(readFileSync(file, 'utf8'));
    assert.deepEqual(problems, [], '\n' + problems.map((p) => `        ${shown(file) || file}:${p.line}  ${p.message}`).join('\n'));
  });
}

console.log(failures ? `\n${failures} failed` : '\nall passed');
process.exitCode = failures ? 1 : 0;
