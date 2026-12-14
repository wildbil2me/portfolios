/* Every id in app/index.html is unique (WO-1.14), and the two roster dialogs read their own headings.

   WO-1.10 gave the Edit-id dialog's heading the id the import dialog's Ids card already had
   (`rosterIdTitle`). getElementById returns the first, so "Edit id" was written into the import dialog
   and the Edit-id dialog's aria-labelledby pointed a screen reader at the wrong element. Nothing failed:
   a verifier found it. This test is what finds the next one.

     1. NO id APPEARS TWICE in app/index.html, comments left out (a comment may name an id it describes).
     2. EACH DIALOG'S aria-labelledby NAMES AN ELEMENT INSIDE THAT DIALOG, for every role="dialog".
     3. roster.js's NAMED CONSTANTS land where they mean to: ID_TITLE_ID on the Edit-id dialog's heading,
        and the Ids card's two constants inside the import dialog, and no literal $('…') reads any of
        the three behind its constant's back, so the next rename moves every reader (WO-1.14's Trap).

   A static read of the files: it proves the ids, not what a browser shows. TESTING.md § WO-1.14 has the
   hand-run step for that.

   Run:  node tools/tests/html-ids.test.mjs */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const REPO = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const HTML_PATH = process.argv[2] || join(REPO, 'app', 'index.html');
const HTML = readFileSync(HTML_PATH, 'utf8');
const ROSTER_JS = readFileSync(join(REPO, 'app', 'shell', 'roster.js'), 'utf8');

let failures = 0;
const check = (label, fn) => {
  try { fn(); console.log(`  ok    ${label}`); }
  catch (e) { failures++; console.log(`  FAIL  ${label}  — ${e.message}`); }
};

/* The markup with each comment blanked to spaces, so offsets and line numbers still match the file. */
const MARKUP = HTML.replace(/<!--[\s\S]*?-->/g, (c) => c.replace(/[^\n]/g, ' '));
const lineAt = (i) => MARKUP.slice(0, i).split('\n').length;

/* Every id attribute on a tag: double-quoted, single-quoted or bare. Returns { id, line, index }. */
function idsIn(markup) {
  const found = [];
  const tag = /<[a-zA-Z][^>]*>/g;
  let t;
  while ((t = tag.exec(markup))) {
    const attr = /\sid\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'>]+))/g;
    let a;
    while ((a = attr.exec(t[0]))) {
      found.push({ id: a[1] ?? a[2] ?? a[3], line: lineAt(t.index), index: t.index });
    }
  }
  return found;
}

/* The element whose id is `id`: its tag's start, and the end of its matching close (same tag name,
   counted for nesting). Enough for this file's markup; not an HTML parser. */
function elementSpan(markup, id) {
  const open = new RegExp(`<([a-zA-Z][a-zA-Z0-9-]*)[^>]*\\sid="${id}"[^>]*>`).exec(markup);
  if (!open) return null;
  const name = open[1].toLowerCase();
  const re = new RegExp(`<(/?)${name}\\b[^>]*>`, 'gi');
  re.lastIndex = open.index + open[0].length;
  let depth = 1;
  let m;
  while ((m = re.exec(markup))) {
    depth += m[1] ? -1 : 1;
    if (!depth) return { start: open.index, end: m.index + m[0].length, tag: open[0] };
  }
  return null;
}
const inside = (outer, inner) => outer && inner && inner.start >= outer.start && inner.end <= outer.end;

/* The value of `const NAME = '…';` in roster.js. */
const constant = (name) => {
  const m = new RegExp(`const ${name} = '([^']*)';`).exec(ROSTER_JS);
  assert.ok(m, `roster.js has no constant ${name}`);
  return m[1];
};

const ALL = idsIn(MARKUP);

check('app/index.html has ids to check (the reader found them)', () => {
  assert.ok(ALL.length > 20, `only ${ALL.length} ids found; the reader is broken`);
});

check('no id appears twice in app/index.html', () => {
  const seen = new Map();
  for (const { id, line } of ALL) {
    if (!seen.has(id)) seen.set(id, []);
    seen.get(id).push(line);
  }
  const twice = [...seen].filter(([, lines]) => lines.length > 1).map(([id, lines]) => `"${id}" on lines ${lines.join(', ')}`);
  assert.deepEqual(twice, [], 'ids used more than once: ' + twice.join('; '));
});

check('every dialog\'s aria-labelledby names an element inside that dialog', () => {
  const dialogs = [...MARKUP.matchAll(/<div\b[^>]*\srole="dialog"[^>]*>/g)];
  assert.ok(dialogs.length > 0, 'no role="dialog" found');
  const wrong = [];
  for (const d of dialogs) {
    const by = /\saria-labelledby="([^"]*)"/.exec(d[0]);
    if (!by) continue;
    /* The panel itself: from its tag to its matching </div>. */
    const re = /<(\/?)div\b[^>]*>/gi;
    re.lastIndex = d.index + d[0].length;
    let depth = 1;
    let m;
    let end = -1;
    while ((m = re.exec(MARKUP))) {
      depth += m[1] ? -1 : 1;
      if (!depth) { end = m.index + m[0].length; break; }
    }
    const panel = { start: d.index, end };
    for (const id of by[1].split(/\s+/).filter(Boolean)) {
      const target = elementSpan(MARKUP, id);
      if (!inside(panel, target)) wrong.push(`line ${lineAt(d.index)}: "${id}" is not inside this dialog`);
    }
  }
  assert.deepEqual(wrong, []);
});

check('roster.js: ID_TITLE_ID is the Edit-id dialog\'s heading, and that dialog is labelled by it', () => {
  const titleId = constant('ID_TITLE_ID');
  const modal = elementSpan(MARKUP, constant('ID_MODAL_ID'));
  const title = elementSpan(MARKUP, titleId);
  assert.ok(inside(modal, title), `"${titleId}" is not inside the Edit-id dialog`);
  assert.match(title.tag, /^<h2\b/, 'ID_TITLE_ID should name the dialog\'s <h2>');
  assert.match(MARKUP.slice(modal.start, modal.end), new RegExp(`aria-labelledby="${titleId}"`));
});

check('roster.js: the import dialog\'s Ids card is read through its own constants, inside the import dialog', () => {
  const modal = elementSpan(MARKUP, constant('MODAL_ID'));
  for (const name of ['IMPORT_ID_TITLE_ID', 'IMPORT_ID_SUB_ID']) {
    const id = constant(name);
    assert.ok(inside(modal, elementSpan(MARKUP, id)), `${name} ("${id}") is not inside the import dialog`);
    assert.notEqual(id, constant('ID_TITLE_ID'));
  }
});

check('roster.js: no literal $(\'…\') reads the Edit-id heading or the Ids card behind their constants\' backs', () => {
  const literal = [...ROSTER_JS.matchAll(/\$\(\s*['"`]([^'"`]+)['"`]\s*\)/g)].map((m) => m[1]);
  const named = ['ID_TITLE_ID', 'IMPORT_ID_TITLE_ID', 'IMPORT_ID_SUB_ID'].map(constant);
  assert.deepEqual(literal.filter((id) => named.includes(id)), []);
  /* And every literal one still names an element that is there. */
  const present = new Set(ALL.map((x) => x.id));
  assert.deepEqual(literal.filter((id) => !present.has(id)), [], 'roster.js reads an id index.html does not have');
});

console.log(failures ? `\n${failures} failed` : '\nall passed');
process.exitCode = failures ? 1 : 0;
