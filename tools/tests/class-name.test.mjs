/* When two class names are the same class (WO-1.11): app/shell/class-name.js, in bare Node.

     - the rule: the spaces at either end ignored and the letters folded to small, nothing else;
     - two blank names are not one class;
     - classesNamed() finds every class a name names, archived ones too, and never picks one;
     - NO SECOND COPY: no other file in app/ folds or compares a class name itself. Two rules for "the
       same class" is the bug WO-1.9's verifier found, so a second one fails here until it calls this.

   Run:  node tools/tests/class-name.test.mjs */
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, dirname, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { classNameKey, sameClassName, classesNamed } from '../../app/shell/class-name.js';

const REPO = join(dirname(fileURLToPath(import.meta.url)), '..', '..');

let failures = 0;
const results = [];
const check = (label, fn) => {
  try { fn(); results.push(`  ok    ${label}`); }
  catch (e) { failures++; results.push(`  FAIL  ${label}  — ${e.stack || e.message}`); }
};

check('the rule: ends trimmed, letters folded to small, and nothing else', () => {
  assert.equal(classNameKey('  Period 1 '), 'period 1');
  assert.ok(sameClassName('Period 1', 'period 1'));
  assert.ok(sameClassName('PERIOD 1', ' Period 1 '));
  assert.ok(sameClassName('Période 1', 'PÉRIODE 1'), 'an accented capital folds too');
  /* Only the case and the ends: a space inside, a hyphen or another number is another name. */
  assert.ok(!sameClassName('Period 1', 'Period  1'));
  assert.ok(!sameClassName('Period 1', 'Period-1'));
  assert.ok(!sameClassName('Period 1', 'Period 10'));
});

check('two blank names are not one class, and an absent name is blank', () => {
  assert.ok(!sameClassName('', ''));
  assert.ok(!sameClassName('  ', undefined));
  assert.ok(!sameClassName(null, null));
  assert.equal(classNameKey(null), '');
});

check('classesNamed: every class a name names, archived ones too, in the year\'s order', () => {
  const classes = [
    { id: 'c_1', name: 'Period 1' }, { id: 'c_2', name: 'Block B' },
    { id: 'c_3', name: 'period 1', archived: true }, null,
  ];
  assert.deepEqual(classesNamed(classes, ' PERIOD 1').map((c) => c.id), ['c_1', 'c_3']);
  assert.deepEqual(classesNamed(classes, 'block b').map((c) => c.id), ['c_2']);
  assert.deepEqual(classesNamed(classes, 'Block C'), []);
  assert.deepEqual(classesNamed(undefined, 'x'), []);
});

check('no second copy: no file in app/ but class-name.js folds or compares a class name itself', () => {
  const files = [];
  const walk = (dir) => {
    for (const e of readdirSync(dir)) {
      const p = join(dir, e);
      if (statSync(p).isDirectory()) { if (e !== 'vendor' && e !== 'spike') walk(p); }
      else if (e.endsWith('.js') || e.endsWith('.mjs')) files.push(p);
    }
  };
  walk(join(REPO, 'app'));
  /* A class's `.name` folded, or compared with `===`, or a helper named for class keys. A host name
     (`url.hostname`) is not a class name, and `.name` is matched as a whole word so it is not caught. */
  const folded = /\.name\b[^;\n]*\.(toLowerCase|toUpperCase|toLocaleLowerCase|toLocaleUpperCase|localeCompare)\(/;
  const foldedBefore = /(toLowerCase|toUpperCase|toLocaleLowerCase|toLocaleUpperCase)\(\)[^;\n]*\.name\b/;
  const compared = /\bc(?:ls|lass)?\.name\s*[!=]==|[!=]==\s*c(?:ls|lass)?\.name\b/;
  const helper = /\bclassKey\b/;
  const found = [];
  for (const f of files) {
    const rel = relative(REPO, f).split(sep).join('/');
    if (rel === 'app/shell/class-name.js') continue;
    const code = readFileSync(f, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
    code.split('\n').forEach((line, i) => {
      if (folded.test(line) || foldedBefore.test(line) || compared.test(line) || helper.test(line)) {
        found.push(`${rel}:${i + 1}: ${line.trim()}`);
      }
    });
  }
  assert.deepEqual(found, [], 'a class name compared outside class-name.js:\n' + found.join('\n'));
});

console.log(results.join('\n'));
if (failures) { console.error(`\n${failures} failed`); process.exit(1); }
console.log('\nall passed');
