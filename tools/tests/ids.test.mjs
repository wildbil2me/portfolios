/* The id rules (WO-1.8): what an id may be, decided once in the core (app/core/logic/ids.js), and
   how the standalone mints a random student code and finds clashes (app/shell/ids.js). The rule is
   docs/qr-spec.md § 1: 1–24 bytes for a student id, 1–12 for an assignment id, from
   A–Z a–z 0–9 - _ . and ASCII only.

   The names and ids here are fictional, or the examples printed in qr-spec.md and data-model.md.

   Run:  node tools/tests/ids.test.mjs */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  checkStudentId, checkAssignmentId, STUDENT_ID_MAX_BYTES, ASSIGNMENT_ID_MAX_BYTES,
} from '../../app/core/logic/ids.js';
import { randomStudentCode, findCollisions, newId, CODE_ALPHABET, CODE_LENGTH } from '../../app/shell/ids.js';

const REPO = join(dirname(fileURLToPath(import.meta.url)), '..', '..');

let failures = 0;
const check = (label, fn) => {
  try { fn(); console.log(`  ok    ${label}`); }
  catch (e) { failures++; console.log(`  FAIL  ${label}  — ${e.message}`); }
};

const OK = { ok: true };

/* Replace crypto.getRandomValues for the length of fn: each call fills the array from the next
   entry of `fills` (a function of the array). */
function withRandom(fills, fn) {
  const real = Object.getOwnPropertyDescriptor(globalThis, 'crypto');
  let calls = 0;
  const fake = {
    getRandomValues(arr) {
      const fill = fills[Math.min(calls, fills.length - 1)];
      calls++;
      fill(arr);
      return arr;
    },
  };
  Object.defineProperty(globalThis, 'crypto', { value: fake, configurable: true, writable: true });
  try { return { result: fn(), calls: () => calls }; }
  finally { Object.defineProperty(globalThis, 'crypto', real); }
}

/* ── the core's checks ───────────────────────────────────────────────────── */

check('every id example in qr-spec.md and data-model.md passes', () => {
  assert.deepEqual(checkStudentId('K7M3QX'), OK);
  assert.deepEqual(checkStudentId('s_0a9z8y7x6w'), OK);
  assert.deepEqual(checkAssignmentId('a_k3j9x0q2mz'), OK);
  // A Planbook s_… and a_… are 12 characters, so each fits the other's limit too.
  assert.deepEqual(checkAssignmentId('s_0a9z8y7x6w'), OK);
  assert.deepEqual(checkStudentId('a_k3j9x0q2mz'), OK);
});

check('the whole alphabet passes: A–Z a–z 0–9 - _ .', () => {
  assert.deepEqual(checkStudentId('ABCDEFGHIJKLMNOPQRSTUVWX'), OK);
  assert.deepEqual(checkStudentId('YZabcdefghijklmnopqrstuv'), OK);
  assert.deepEqual(checkStudentId('wxyz0123456789-_.'), OK);
  assert.deepEqual(checkAssignmentId('-'), OK);
  assert.deepEqual(checkAssignmentId('.'), OK);
  assert.deepEqual(checkAssignmentId('_'), OK);
});

check('2026|0042 fails: bad_character, naming the separator', () => {
  assert.deepEqual(checkStudentId('2026|0042'),
    { ok: false, reason: 'bad_character', character: '|', codePoint: 'U+007C' });
  assert.deepEqual(checkAssignmentId('2026|0042'),
    { ok: false, reason: 'bad_character', character: '|', codePoint: 'U+007C' });
});

check('Joy Adeyemi fails: bad_character, naming the space', () => {
  assert.deepEqual(checkStudentId('Joy Adeyemi'),
    { ok: false, reason: 'bad_character', character: ' ', codePoint: 'U+0020' });
});

check('empty: "", undefined and null', () => {
  for (const id of ['', undefined, null]) {
    assert.deepEqual(checkStudentId(id), { ok: false, reason: 'empty' });
    assert.deepEqual(checkAssignmentId(id), { ok: false, reason: 'empty' });
  }
});

check('the 24-byte edge: 24 passes, 25 is too_long', () => {
  assert.equal(STUDENT_ID_MAX_BYTES, 24);
  assert.deepEqual(checkStudentId('A'.repeat(24)), OK);
  assert.deepEqual(checkStudentId('s_' + 'x'.repeat(22)), OK);
  assert.deepEqual(checkStudentId('A'.repeat(25)), { ok: false, reason: 'too_long', bytes: 25, max: 24 });
  assert.deepEqual(checkStudentId('s_' + 'x'.repeat(23)), { ok: false, reason: 'too_long', bytes: 25, max: 24 });
  assert.deepEqual(checkStudentId('A'), OK);
});

check('the 12-byte edge: 12 passes, 13 is too_long', () => {
  assert.equal(ASSIGNMENT_ID_MAX_BYTES, 12);
  assert.deepEqual(checkAssignmentId('a_' + 'k'.repeat(10)), OK);
  assert.deepEqual(checkAssignmentId('a_' + 'k'.repeat(11)), { ok: false, reason: 'too_long', bytes: 13, max: 12 });
  assert.deepEqual(checkAssignmentId('A'), OK);
  // The same 13 bytes are a good student id: the two limits are separate.
  assert.deepEqual(checkStudentId('a_' + 'k'.repeat(11)), OK);
});

check('a non-ASCII letter is a bad_character, named whole, even inside the byte budget', () => {
  assert.deepEqual(checkStudentId('Nguyễn'),
    { ok: false, reason: 'bad_character', character: 'ễ', codePoint: 'U+1EC5' });
  assert.deepEqual(checkStudentId('José'),
    { ok: false, reason: 'bad_character', character: 'é', codePoint: 'U+00E9' });
  // A character outside the BMP is named as one character, not half a surrogate pair.
  assert.deepEqual(checkStudentId('K7😀'),
    { ok: false, reason: 'bad_character', character: '😀', codePoint: 'U+1F600' });
  // A fullwidth digit looks like ASCII and is not.
  assert.equal(checkStudentId('K7M3Q１').reason, 'bad_character');
});

check('invisible characters are refused and named by code point', () => {
  assert.deepEqual(checkStudentId('K7M3QX\t'), { ok: false, reason: 'bad_character', character: '\t', codePoint: 'U+0009' });
  assert.deepEqual(checkStudentId('K7M3 QX'), { ok: false, reason: 'bad_character', character: ' ', codePoint: 'U+00A0' });
  assert.deepEqual(checkStudentId('K7M3​QX'), { ok: false, reason: 'bad_character', character: '​', codePoint: 'U+200B' });
  assert.deepEqual(checkStudentId('K7M3QX\n'), { ok: false, reason: 'bad_character', character: '\n', codePoint: 'U+000A' });
});

check('the first bad character is named, before the length is judged', () => {
  assert.deepEqual(checkStudentId('ab/c,d'), { ok: false, reason: 'bad_character', character: '/', codePoint: 'U+002F' });
  assert.deepEqual(checkStudentId('A'.repeat(30) + ' '), { ok: false, reason: 'bad_character', character: ' ', codePoint: 'U+0020' });
});

check('an id is never cleaned up: padding, case and punctuation are refused, not fixed', () => {
  assert.equal(checkStudentId(' K7M3QX').reason, 'bad_character');
  assert.equal(checkStudentId('K7M3QX ').reason, 'bad_character');
  assert.equal(checkStudentId('K7M3-QX#').reason, 'bad_character');
  // Lower case is a different, valid id: passed as given, not upper-cased.
  assert.deepEqual(checkStudentId('k7m3qx'), OK);
  // The checks never touch their argument (strings are immutable; this pins the return shape).
  const r = checkStudentId('K7M3QX');
  assert.deepEqual(Object.keys(r), ['ok']);
});

check('a value that is not a string is a bug and throws', () => {
  assert.throws(() => checkStudentId(42), TypeError);
  assert.throws(() => checkAssignmentId({ id: 'a_k3j9x0q2mz' }), TypeError);
});

/* ── the shell's random code ─────────────────────────────────────────────── */

check('the code alphabet is the spec\'s 31 characters, with no 0 O 1 I L', () => {
  assert.equal(CODE_ALPHABET, '23456789ABCDEFGHJKMNPQRSTUVWXYZ');
  assert.equal(CODE_ALPHABET.length, 31);
  for (const c of '0O1IL') assert.ok(!CODE_ALPHABET.includes(c), c);
  assert.equal(CODE_LENGTH, 6);
});

check('10,000 draws: every one valid, 6 characters from the alphabet, and all unique', () => {
  const taken = new Set();
  for (let i = 0; i < 10000; i++) {
    const code = randomStudentCode(taken);
    assert.equal(code.length, 6);
    for (const c of code) assert.ok(CODE_ALPHABET.includes(c), `${code} has ${c}`);
    assert.deepEqual(checkStudentId(code), OK, code);
    assert.ok(!taken.has(code), `${code} drawn twice`);
    taken.add(code);
  }
  assert.equal(taken.size, 10000);
});

check('a forced clash is redrawn: the taken code is never returned', () => {
  // First draw: all zero bytes → 222222, which is taken. Second: all 8s → AAAAAA.
  const { result, calls } = withRandom([(a) => a.fill(0), (a) => a.fill(8)],
    () => randomStudentCode(['222222']));
  assert.equal(result, 'AAAAAA');
  assert.equal(calls(), 2);
  // An array, a Set and nothing all work as `taken`.
  assert.equal(withRandom([(a) => a.fill(0), (a) => a.fill(8)], () => randomStudentCode(new Set(['222222']))).result, 'AAAAAA');
  assert.equal(withRandom([(a) => a.fill(0)], () => randomStudentCode()).result, '222222');
  assert.equal(withRandom([(a) => a.fill(0)], () => randomStudentCode([])).result, '222222');
});

check('bytes 248–255 are thrown away, so every character is equally likely', () => {
  // 248 % 31 === 0 and 255 % 31 === 7: kept, they would make extra 2s and 9s.
  const { result } = withRandom([(a) => { a.fill(255); a[0] = 30; a[3] = 248; a[5] = 1; a[8] = 9; a[9] = 10; a[10] = 11; a[11] = 12; }],
    () => randomStudentCode());
  // Kept bytes in order: 30 → Z, 1 → 3, 9 → B, 10 → C, 11 → D, 12 → E.
  assert.equal(result, 'Z3BCDE');
});

check('a taken set that holds every draw throws rather than spinning', () => {
  assert.throws(() => withRandom([(a) => a.fill(0)], () => randomStudentCode(['222222'])), /clashed/);
});

check('the code is drawn with crypto.getRandomValues, never Math.random', () => {
  const src = readFileSync(join(REPO, 'app', 'shell', 'ids.js'), 'utf8')
    .replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '');
  assert.ok(!/Math\.random/.test(src), 'app/shell/ids.js uses Math.random');
  assert.ok(/crypto\.getRandomValues/.test(src));
});

/* ── the shell's collision check ─────────────────────────────────────────── */

check('findCollisions: none in a unique list', () => {
  assert.deepEqual(findCollisions([]), []);
  assert.deepEqual(findCollisions(['K7M3QX', 's_0a9z8y7x6w', 'X2Y3Z4']), []);
});

check('findCollisions: every repeated id, with where it occurs, in first-appearance order', () => {
  assert.deepEqual(findCollisions(['B2', 'K7M3QX', 'B2', 'C3', 'K7M3QX', 'B2']), [
    { id: 'B2', indexes: [0, 2, 5] },
    { id: 'K7M3QX', indexes: [1, 4] },
  ]);
});

check('findCollisions compares exactly: case and padding make different ids', () => {
  assert.deepEqual(findCollisions(['K7M3QX', 'k7m3qx', 'K7M3QX ']), []);
  assert.deepEqual(findCollisions(new Set(['A', 'B'])), []);
});

/* ── record ids: newId(prefix) (WO-1.9, a class's id) ───────────────────── */

check('newId: the prefix, _, and 10 base-36 characters; inside the id alphabet and its 12-byte limit', () => {
  const seen = new Set();
  for (let i = 0; i < 2000; i++) {
    const id = newId('c');
    assert.match(id, /^c_[0-9a-z]{10}$/);
    assert.deepEqual(checkAssignmentId(id), OK);
    seen.add(id);
  }
  assert.equal(seen.size, 2000);
});

check('newId: a clash with `taken` is redrawn, and a bad prefix is a bug that throws', () => {
  const { result } = withRandom([(a) => a.fill(0), (a) => a.fill(1)], () => newId('c', ['c_0000000000']));
  assert.equal(result, 'c_1111111111');
  assert.throws(() => newId('Class'), TypeError);
  assert.throws(() => newId(''), TypeError);
});

if (failures) { console.log(`\n${failures} failed`); process.exitCode = 1; }
