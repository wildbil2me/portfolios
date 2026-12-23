/* One editing window, on screen (WO-1.16): app/shell/edit-strip.js, and the markup, stylesheet and
   wiring it depends on. The store's half (the lock, the channel, the backstop) is proved in
   store.test.mjs; this is the strip's words, which controls are disabled while read-only, and that
   only those are enabled again.

   A stand-in page on globalThis, as install-banner.test.mjs does: the strip's four elements and the
   live region. No student data.

   Run:  node tools/tests/edit-strip.test.mjs */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const REPO = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const read = (...p) => readFileSync(join(REPO, ...p), 'utf8');

let failures = 0;
const check = (label, fn) => {
  try { fn(); console.log(`  ok    ${label}`); }
  catch (e) { failures++; console.log(`  FAIL  ${label}  — ${e.message}`); }
};

function el(attrs = {}) {
  const classes = new Set();
  return {
    attrs: { ...attrs }, textContent: '', disabled: !!attrs.disabled,
    classList: {
      toggle: (c, on) => { if (on) classes.add(c); else classes.delete(c); },
      contains: (c) => classes.has(c), add: (c) => classes.add(c),
    },
    setAttribute(k, v) { this.attrs[k] = v; },
    removeAttribute(k) { delete this.attrs[k]; },
    hasAttribute(k) { return k in this.attrs; },
  };
}
const page = { editStrip: el(), editStripHeading: el(), editStripBody: el(), editStripBtn: el(), srLive: el() };
page.editStrip.classList.add('hidden');
globalThis.document = { getElementById: (id) => page[id] || null };
const realSetTimeout = globalThis.setTimeout;
globalThis.setTimeout = (fn, ms) => { const t = realSetTimeout(fn, ms); t.unref(); return t; };

const { editStripWords, showEditStrip, applyReadOnly, WRITE_CONTROLS, WRITING_DIALOGS } =
  await import('../../app/shell/edit-strip.js');

check('the strip says each moment in its own words, and is gone while this window edits', () => {
  assert.equal(editStripWords({ editing: true }), null);
  const idle = editStripWords({ editing: false });
  assert.match(idle.heading, /open in another window/);
  assert.match(idle.heading, /read-only/);
  assert.equal(idle.button, 'Edit here instead');
  assert.equal(idle.disabled, false);
  const asking = editStripWords({ editing: false, asking: true });
  assert.match(asking.body, /Asking the other window/);
  assert.equal(asking.disabled, true, 'in place and not pressable while asking (BTN-03)');
  const quiet = editStripWords({ editing: false, noAnswer: true });
  assert.match(quiet.heading, /has not answered/);
  assert.equal(quiet.button, 'Edit here anyway');
  assert.match(quiet.body, /will not be saved/, 'says what taking over without an answer costs');
  const refused = editStripWords({ editing: false, noAnswer: true, refused: true });
  assert.match(refused.heading, /could not save/);
  assert.equal(refused.button, 'Edit here anyway');
});

check('showEditStrip() shows and hides the strip, and sets its button', () => {
  showEditStrip({ editing: true });
  assert.equal(page.editStrip.classList.contains('hidden'), true);
  showEditStrip({ editing: false, asking: true });
  assert.equal(page.editStrip.classList.contains('hidden'), false);
  assert.equal(page.editStripBtn.disabled, true);
  showEditStrip({ editing: false, noAnswer: true });
  assert.equal(page.editStripBtn.textContent, 'Edit here anyway');
  assert.equal(page.editStripBtn.disabled, false);
  showEditStrip({ editing: true });
  assert.equal(page.editStrip.classList.contains('hidden'), true);
});

check('every control the work order names is disabled while read-only', () => {
  const named = {
    import: ['[data-roster-import]', '[data-roster-import-class]', '[data-roster-commit]'],
    '+': ['[data-class-new]', '[data-class-new-save]'],
    'add student': ['[data-roster-add]', '[data-roster-add-save]'],
    'edit id': ['[data-roster-edit-id]', '[data-roster-id-save]'],
    delete: ['[data-class-delete]', '[data-class-delete-confirm]'],
    'new year': ['#yearCreateBtn', '[data-year-create]'],
    restore: ['[data-backup-file]', '[data-backup-confirm]'],
    'filing (WO-5.4)': ['[data-file-send]'],
  };
  const list = WRITE_CONTROLS.split(',').map((s) => s.trim());
  for (const [what, selectors] of Object.entries(named)) {
    for (const s of selectors) assert.ok(list.includes(s), what + ': ' + s);
  }
  assert.ok(!list.includes('[data-year-switch]'), 'opening a year is a read, and stays allowed');
  assert.ok(!list.includes('[data-backup-download]'), 'a backup download is a read, and stays allowed');
  /* Every selector names something that exists, so the list cannot go stale. */
  const sources = read('app', 'index.html') + read('app', 'shell', 'shell.js') + read('app', 'shell', 'roster.js')
    + read('app', 'shell', 'year-picker.js');
  for (const s of list) {
    const needle = s.startsWith('#') ? 'id="' + s.slice(1) + '"' : s.slice(1, -1);
    assert.ok(sources.includes(needle), s + ' is used somewhere');
  }
  for (const id of WRITING_DIALOGS) assert.ok(read('app', 'index.html').includes('id="' + id + '"'), id);
});

check('applyReadOnly() disables and marks, and enables again only what it disabled', () => {
  const mine = el();
  const theirs = el({ disabled: true });   // a screen disabled it for its own reason
  const root = { querySelectorAll: (sel) => { assert.equal(sel, WRITE_CONTROLS); return [mine, theirs]; } };
  applyReadOnly(true, root);
  assert.equal(mine.disabled, true);
  assert.equal(mine.hasAttribute('data-read-only'), true);
  assert.equal(theirs.hasAttribute('data-read-only'), false);
  applyReadOnly(false, root);
  assert.equal(mine.disabled, false);
  assert.equal(mine.hasAttribute('data-read-only'), false);
  assert.equal(theirs.disabled, true, 'left as the screen set it');
});

check('the markup: a hidden mode strip first under the header, with a real button', () => {
  const html = read('app', 'index.html').replace(/<!--[\s\S]*?-->/g, '');
  const strip = (/<aside class="presentation-strip hidden" id="editStrip"[\s\S]*?<\/aside>/.exec(html) || [''])[0];
  assert.ok(strip, 'no #editStrip');
  assert.equal(html.slice(html.indexOf('</header>') + 9, html.indexOf(strip)).trim(), '', 'directly under the header (BANNER-03)');
  assert.ok(html.indexOf(strip) < html.indexOf('id="installBanner"'), 'the mode strip before the cautions');
  assert.match(strip, /<button class="presentation-strip-btn" type="button" id="editStripBtn" data-edit-here>/);
});

check('the stylesheet: the strip button is tappable and 44px on a touch screen (BTN-06, TOUCH-01)', () => {
  const css = read('app', 'shell', 'shell.css');
  const group = /\/\* BTN-06[^]*?\{\s*touch-action: manipulation/.exec(css)[0];
  assert.match(group, /\.presentation-strip-btn/);
  const coarse = css.slice(css.indexOf('@media (pointer: coarse)'), css.indexOf('@media (max-width: 1024px)'));
  assert.match(coarse, /\.presentation-strip-btn \{ min-height: 44px;/);
  assert.match(css, /\.presentation-strip-btn:disabled \{ opacity: 0\.45; cursor: not-allowed; \}/);
  assert.match(css, /\.cls-tab:disabled \{ opacity: 0\.45; cursor: not-allowed; \}/);
});

check('the wiring: the lock, the channel, the guard and the question before closing', () => {
  const shell = read('app', 'shell', 'shell.js').replace(/\/\*[\s\S]*?\*\//g, '');
  assert.match(shell, /locks: navigator\.locks \|\| null/);
  assert.match(shell, /new BroadcastChannel\(CHANNEL_NAME\)/);
  assert.match(shell, /if \(readOnly && target\.closest\(WRITE_CONTROLS\)\) \{ refuseReadOnly\(\); return; \}/);
  assert.match(shell, /askBeforeClosing\(store, window\);/);
  const paint = /function paint\(\) \{[\s\S]*?\n\}/.exec(shell)[0];
  assert.match(paint, /applyReadOnly\(readOnly\)/, 'every paint re-applies it, for the buttons it draws');
});

if (failures) { console.log(`${failures} failed`); process.exitCode = 1; }
