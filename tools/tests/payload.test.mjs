/* The payload (WO-3.1): app/core/logic/payload.js builds `PF1|<studentId>|<assignmentId>` and reads a
   decoded code back, by docs/qr-spec.md § 1 (the format) and § 2 (the reading rules). Each check below
   names the rule it holds the file to; the numbers come from qr-spec.md and nowhere else.

   The ids are fictional, or the examples printed in qr-spec.md and data-model.md.

   Run:  node tools/tests/payload.test.mjs */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join, dirname, resolve, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildPayload, readPayload } from '../../app/core/logic/payload.js';
import { checkStudentId, checkAssignmentId } from '../../app/core/logic/ids.js';
import { encodeQr, QR_BYTE_CAPACITY } from '../../app/core/logic/qr-encode.js';

const REPO = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const LOGIC = join(REPO, 'app', 'core', 'logic');

let failures = 0;
const check = (label, fn) => {
  try { fn(); console.log(`  ok    ${label}`); }
  catch (e) { failures++; console.log(`  FAIL  ${label}  — ${e.message}`); }
};

const RANDOM_CODE = 'K7M3QX';                 // qr-spec.md § 1, a random 6-character code
const PLANBOOK_STUDENT = 's_0a9z8y7x6w';      // a Planbook s_… (12 characters)
const ASSIGNMENT = 'a_k3j9x0q2mz';            // newId('a'), 12 characters
const LONGEST_STUDENT = 'Ab0-_.Cd1-_.Ef2-_.Gh3-_.';   // 24 bytes, every kind of character
const LONGEST_ASSIGNMENT = 'Zz9-_.Yy8-_.';            // 12 bytes

const built = (s, a) => {
  const r = buildPayload(s, a);
  assert.equal(r.ok, true, `buildPayload(${s}, ${a}) refused: ${JSON.stringify(r)}`);
  return r.payload;
};

/* ── § 1: the format ─────────────────────────────────────────────────────── */

check('§ 1: PF1, |, the student id, |, the assignment id; nothing else in it', () => {
  assert.deepEqual(buildPayload(RANDOM_CODE, ASSIGNMENT), { ok: true, payload: 'PF1|K7M3QX|a_k3j9x0q2mz' });
  assert.equal(built(PLANBOOK_STUDENT, ASSIGNMENT), 'PF1|s_0a9z8y7x6w|a_k3j9x0q2mz');
  // Not in the payload, on purpose: the folder id, the class, the tab, names, dates. It takes two ids.
  assert.equal(buildPayload.length, 2);
  assert.equal(built('A', 'B'), 'PF1|A|B');
});

check('§ 1: the separator is U+007C, exactly two in a payload', () => {
  const p = built(RANDOM_CODE, ASSIGNMENT);
  assert.equal([...p].filter((c) => c === '|').length, 2);
});

check('§ 1: the longest payload is 3 + 1 + 24 + 1 + 12 = 41 bytes, and it fits the symbol', () => {
  assert.equal(LONGEST_STUDENT.length, 24);
  assert.equal(LONGEST_ASSIGNMENT.length, 12);
  const p = built(LONGEST_STUDENT, LONGEST_ASSIGNMENT);
  assert.equal(new TextEncoder().encode(p).length, 41);
  assert.ok(41 <= QR_BYTE_CAPACITY);
  assert.equal(encodeQr(p).ok, true);
});

check('§ 1: 42 bytes cannot occur: every length pair builds ≤ 41 bytes or is refused', () => {
  let longest = 0;
  for (let s = 1; s <= 30; s++) {
    for (let a = 1; a <= 20; a++) {
      const r = buildPayload('S'.repeat(s), 'A'.repeat(a));
      if (r.ok) longest = Math.max(longest, new TextEncoder().encode(r.payload).length);
      else assert.equal(r.reason, 'id_not_encodable');
      assert.equal(r.ok, s <= 24 && a <= 12, `student ${s}, assignment ${a}`);
    }
  }
  assert.equal(longest, 41);
});

check('§ 1: a student id over 24 bytes is id_not_encodable, named, never truncated', () => {
  const r = buildPayload('S'.repeat(25), ASSIGNMENT);
  assert.deepEqual(r, {
    ok: false, reason: 'id_not_encodable', field: 'studentId',
    why: { ok: false, reason: 'too_long', bytes: 25, max: 24 },
  });
});

check('§ 1: an assignment id over 12 bytes is id_not_encodable, named', () => {
  const r = buildPayload(RANDOM_CODE, 'a_k3j9x0q2mzz');
  assert.deepEqual(r, {
    ok: false, reason: 'id_not_encodable', field: 'assignmentId',
    why: { ok: false, reason: 'too_long', bytes: 13, max: 12 },
  });
});

check('§ 1: the alphabet excludes the separator, spaces and anything outside ASCII', () => {
  const sep = buildPayload('2026|0042', ASSIGNMENT);
  assert.equal(sep.reason, 'id_not_encodable');
  assert.equal(sep.field, 'studentId');
  assert.deepEqual(sep.why, { ok: false, reason: 'bad_character', character: '|', codePoint: 'U+007C' });
  assert.deepEqual(buildPayload('Joy Adeyemi', ASSIGNMENT).why,
    { ok: false, reason: 'bad_character', character: ' ', codePoint: 'U+0020' });
  assert.deepEqual(buildPayload(RANDOM_CODE, 'a_café').why,
    { ok: false, reason: 'bad_character', character: 'é', codePoint: 'U+00E9' });
  assert.equal(buildPayload(RANDOM_CODE, 'a_café').field, 'assignmentId');
});

check('§ 1: an empty id is refused (1 byte at least), the student id named first when both are bad', () => {
  assert.deepEqual(buildPayload('', ASSIGNMENT),
    { ok: false, reason: 'id_not_encodable', field: 'studentId', why: { ok: false, reason: 'empty' } });
  assert.deepEqual(buildPayload(RANDOM_CODE, ''),
    { ok: false, reason: 'id_not_encodable', field: 'assignmentId', why: { ok: false, reason: 'empty' } });
  assert.equal(buildPayload(undefined, '').field, 'studentId');
});

check('§ 1: ids are case-sensitive and never cleaned up', () => {
  assert.equal(built('k7m3qx', ASSIGNMENT), 'PF1|k7m3qx|a_k3j9x0q2mz');
  assert.equal(buildPayload(' K7M3QX', ASSIGNMENT).why.reason, 'bad_character');
  assert.equal(buildPayload('K7M3QX\n', ASSIGNMENT).why.codePoint, 'U+000A');
});

check('§ 1: the id rules come from ids.js: `why` is its answer, and payload.js holds no copy of them', () => {
  for (const id of ['', 'S'.repeat(25), 'Joy Adeyemi', 'Nguyễn', '2026|0042']) {
    assert.deepEqual(buildPayload(id, ASSIGNMENT).why, checkStudentId(id));
  }
  for (const id of ['', 'a_k3j9x0q2mzz', 'a b', 'a|b']) {
    assert.deepEqual(buildPayload(RANDOM_CODE, id).why, checkAssignmentId(id));
  }
  const src = readFileSync(join(LOGIC, 'payload.js'), 'utf8');
  const code = src.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '');
  assert.match(code, /from '\.\/ids\.js'/);
  assert.doesNotMatch(code, /A-Z|a-z|0-9/, 'an alphabet copied into payload.js');
  assert.doesNotMatch(code, /\b(24|12)\b/, 'a limit copied into payload.js');
});

check('§ 1: an id that is not a string is a bug, and throws', () => {
  assert.throws(() => buildPayload(42, ASSIGNMENT), TypeError);
  assert.throws(() => buildPayload(RANDOM_CODE, {}), TypeError);
});

/* ── § 2: reading a code ─────────────────────────────────────────────────── */

check('§ 2 rule 2: a code not starting with PF is not ours', () => {
  for (const text of ['', 'P', 'https://example.org/quiz', 'K7M3QX', 'pf1|K7M3QX|a_k3j9x0q2mz',
    'Pf1|K7M3QX|a_k3j9x0q2mz', ' PF1|K7M3QX|a_k3j9x0q2mz', '﻿PF1|K7M3QX|a_k3j9x0q2mz']) {
    assert.deepEqual(readPayload(text), { kind: 'not_ours' }, JSON.stringify(text));
  }
});

check('§ 2 rule 3: PF followed by anything other than 1| is unknown_format, not ignored', () => {
  for (const text of ['PF2|K7M3QX|a_k3j9x0q2mz', 'PF2|anything at all', 'PF', 'PF1', 'PF10|K7M3QX|a_1',
    'PF1:K7M3QX:a_1', 'PF1 |K7M3QX|a_1', 'PFX', 'PF|K7M3QX|a_1']) {
    assert.deepEqual(readPayload(text), { kind: 'unknown_format' }, JSON.stringify(text));
  }
});

check('§ 2 rule 4: wrong field count is unreadable_payload (a third | included)', () => {
  assert.deepEqual(readPayload('PF1|K7M3QX|a_k3j9x0q2mz|x'),
    { kind: 'unreadable_payload', why: 'field_count', fields: 4 });
  assert.deepEqual(readPayload('PF1|K7M3QX|a_k3j9x0q2mz|'),
    { kind: 'unreadable_payload', why: 'field_count', fields: 4 });
  assert.deepEqual(readPayload('PF1|K7M3QX'), { kind: 'unreadable_payload', why: 'field_count', fields: 2 });
  assert.deepEqual(readPayload('PF1|'), { kind: 'unreadable_payload', why: 'field_count', fields: 2 });
  assert.deepEqual(readPayload('PF1|||'), { kind: 'unreadable_payload', why: 'field_count', fields: 4 });
});

check('§ 2 rule 4: an empty field is unreadable_payload, naming the field', () => {
  assert.deepEqual(readPayload('PF1||a_k3j9x0q2mz'),
    { kind: 'unreadable_payload', why: 'empty', field: 'studentId' });
  assert.deepEqual(readPayload('PF1|K7M3QX|'),
    { kind: 'unreadable_payload', why: 'empty', field: 'assignmentId' });
  assert.deepEqual(readPayload('PF1||'), { kind: 'unreadable_payload', why: 'empty', field: 'studentId' });
});

check('§ 2 rule 4: a bad character is unreadable_payload, naming it', () => {
  assert.deepEqual(readPayload('PF1|K7 M3QX|a_k3j9x0q2mz'),
    { kind: 'unreadable_payload', why: 'bad_character', field: 'studentId', character: ' ', codePoint: 'U+0020' });
  assert.deepEqual(readPayload('PF1|K7M3QX|a_k3j9x0q2mz\n'),
    { kind: 'unreadable_payload', why: 'bad_character', field: 'assignmentId', character: '\n', codePoint: 'U+000A' });
  assert.deepEqual(readPayload('PF1|Nguyễn|a_1'),
    { kind: 'unreadable_payload', why: 'bad_character', field: 'studentId', character: 'ễ', codePoint: 'U+1EC5' });
});

check('§ 2 rule 4: over length is unreadable_payload (24 and 12 bytes)', () => {
  assert.deepEqual(readPayload(`PF1|${'S'.repeat(25)}|a_k3j9x0q2mz`),
    { kind: 'unreadable_payload', why: 'too_long', field: 'studentId', bytes: 25, max: 24 });
  assert.deepEqual(readPayload('PF1|K7M3QX|a_k3j9x0q2mzz'),
    { kind: 'unreadable_payload', why: 'too_long', field: 'assignmentId', bytes: 13, max: 12 });
  // The limits exactly: 24 and 12 read as ours.
  assert.equal(readPayload(`PF1|${'S'.repeat(24)}|${'A'.repeat(12)}`).kind, 'ours');
});

check('§ 2 rule 5: a valid code is ours, with its ids exactly as on paper', () => {
  assert.deepEqual(readPayload('PF1|K7M3QX|a_k3j9x0q2mz'),
    { kind: 'ours', studentId: 'K7M3QX', assignmentId: 'a_k3j9x0q2mz' });
  assert.deepEqual(readPayload('PF1|s_0a9z8y7x6w|a_k3j9x0q2mz'),
    { kind: 'ours', studentId: 's_0a9z8y7x6w', assignmentId: 'a_k3j9x0q2mz' });
  assert.deepEqual(readPayload('PF1|k7m3qx|A.1'), { kind: 'ours', studentId: 'k7m3qx', assignmentId: 'A.1' });
});

check('§ 1–2: writer and reader agree: every built payload reads back as ours, unchanged', () => {
  for (const [s, a] of [[RANDOM_CODE, ASSIGNMENT], [PLANBOOK_STUDENT, ASSIGNMENT],
    [LONGEST_STUDENT, LONGEST_ASSIGNMENT], ['A', 'B'], ['-', '.'], ['_', '_']]) {
    assert.deepEqual(readPayload(built(s, a)), { kind: 'ours', studentId: s, assignmentId: a });
  }
});

check('§ 2: a decoded text that is not a string is a bug, and throws', () => {
  assert.throws(() => readPayload(null), TypeError);
  assert.throws(() => readPayload(undefined), TypeError);
});

/* ── the seam: payload.js imports only inside app/core/logic/ ────────────── */

check('payload.js imports only inside app/core/logic/', () => {
  const src = readFileSync(join(LOGIC, 'payload.js'), 'utf8');
  const specs = [...src.matchAll(/^\s*import\s[^'"]*['"]([^'"]+)['"]/gm)].map((m) => m[1]);
  assert.deepEqual(specs, ['./ids.js']);
  for (const s of specs) {
    const rel = relative(LOGIC, resolve(LOGIC, s));
    assert.ok(!rel.startsWith('..') && !rel.includes(sep), `${s} resolves outside app/core/logic/`);
  }
});

if (failures) { console.log(`\n${failures} failed`); process.exitCode = 1; }
