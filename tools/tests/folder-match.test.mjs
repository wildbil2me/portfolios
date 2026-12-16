/* Folders matched to students by name (WO-2.4): app/core/logic/folder-match.js, in bare Node.

   Every rule in the work order: names agree after normalising case, accents, punctuation, runs of spaces
   and either order, with trailing words such as Portfolio and the separators - – — | : ignored; only a
   one-to-one match is proposed, and every tangle (two students of one name, two folders for one student,
   one folder for two students) lands in `ambiguous`, never in `matched`; no partial or nearest match; the
   students are those on a current roster, not the dropped; an apostrophe and a hyphen in a name; two
   students of one name in different classes; and a range of 30 folders against a 30-student roster that
   matches cleanly. Every name and folder here is made up.

   Run:  node tools/tests/folder-match.test.mjs */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  matchFolders, studentsOnRosters, nameWords, studentKeys, folderKeys, TRAILING_WORDS,
} from '../../app/core/logic/folder-match.js';

const REPO = join(dirname(fileURLToPath(import.meta.url)), '..', '..');

let failures = 0;
const check = (label, fn) => {
  try { fn(); console.log(`  ok    ${label}`); }
  catch (e) { failures++; console.log(`  FAIL  ${label}  — ${e.stack || e.message}`); }
};

const st = (id, first, last, more) => Object.assign({ id, first, last }, more);
const fo = (id, name) => ({ id, name });
/* The answer, by ids: what the tests compare. */
function ids(out) {
  return {
    matched: out.matched.map((m) => [m.folder.id, m.student.id, m.kind]),
    ambiguous: out.ambiguous.map((a) => [a.reason, a.folders.map((f) => f.id), a.students.map((s) => s.id)]),
    unmatchedFolders: out.unmatchedFolders.map((u) => [u.folder.id, u.reason]),
    unmatchedStudents: out.unmatchedStudents.map((u) => u.student.id),
  };
}
/* Every folder handed in is in exactly one list, and every student too. */
function accounted(out, folders, students) {
  const fs = [...out.matched.map((m) => m.folder.id), ...out.ambiguous.flatMap((a) => a.folders.map((f) => f.id)),
    ...out.unmatchedFolders.map((u) => u.folder.id)];
  assert.deepEqual(fs.slice().sort(), folders.map((f) => f.id).sort(), 'every folder once');
  const ss = [...out.matched.map((m) => m.student.id), ...out.ambiguous.flatMap((a) => a.students.map((s) => s.id)),
    ...out.unmatchedStudents.map((u) => u.student.id)];
  assert.deepEqual(ss.slice().sort(), students.map((s) => s.id).sort(), 'every student once');
}
/* One folder against one student: does the pair match? */
const pairs = (folderName, first, last) => matchFolders([fo('f', folderName)], [st('s', first, last)]).matched.length === 1;

/* ── 1. when a name agrees ──────────────────────────────────────────────────────────────────── */

check('the work order\'s example: "Adeyemi, Joy – Portfolio" is Joy Adeyemi', () => {
  assert.ok(pairs('Adeyemi, Joy – Portfolio', 'Joy', 'Adeyemi'));
});

check('either order: "Adeyemi, Joy" = "Joy Adeyemi" = "Adeyemi Joy"', () => {
  for (const name of ['Adeyemi, Joy', 'Joy Adeyemi', 'Adeyemi Joy']) assert.ok(pairs(name, 'Joy', 'Adeyemi'), name);
});

check('case: ADEYEMI, JOY and adeyemi joy', () => {
  assert.ok(pairs('ADEYEMI, JOY', 'Joy', 'Adeyemi'));
  assert.ok(pairs('adeyemi joy', 'Joy', 'Adeyemi'));
  assert.ok(pairs('Joy Adeyemi', 'JOY', 'ADEYEMI'));
});

check('accents: José = Jose, both ways, and Zoë Núñez = Zoe Nunez', () => {
  assert.ok(pairs('Jose Ramirez', 'José', 'Ramírez'));
  assert.ok(pairs('José Ramírez', 'Jose', 'Ramirez'));
  assert.ok(pairs('Núñez, Zoë – Portfolio', 'Zoe', 'Nunez'));
  /* A decomposed é (e and a combining accent) is the same as a composed one. */
  assert.ok(pairs('Jose\u0301 Ramirez', 'Jos\u00e9', 'Ramirez'));
});

check('punctuation and runs of spaces: commas, full stops, extra spaces, a tab', () => {
  assert.ok(pairs('  Adeyemi ,   Joy  ', 'Joy', 'Adeyemi'));
  assert.ok(pairs('Adeyemi,\tJoy.', 'Joy', 'Adeyemi'));
  assert.ok(pairs('Mary  Ann Lee', 'Mary Ann', 'Lee'), 'a first name of two words');
  assert.ok(pairs('Lee, Mary Ann', 'Mary Ann', 'Lee'));
});

check('the separators - – — | : and the trailing words are ignored', () => {
  for (const name of ['Adeyemi, Joy - Portfolio', 'Adeyemi, Joy – Portfolio', 'Adeyemi, Joy — Portfolio',
    'Adeyemi, Joy | Portfolio', 'Adeyemi, Joy: Portfolio', 'Joy Adeyemi portfolio', 'Joy Adeyemi Folder',
    'Joy Adeyemi — Portfolios', 'Joy Adeyemi - Portfolio Folder', 'Adeyemi, Joy:']) {
    assert.ok(pairs(name, 'Joy', 'Adeyemi'), name);
  }
  assert.deepEqual([...TRAILING_WORDS], ['portfolio', 'portfolios', 'folder', 'folders']);
});

check('a trailing word that IS the name still matches the folder of that exact name', () => {
  assert.ok(pairs('Sam Folder', 'Sam', 'Folder'), 'the whole name is tried as well');
  assert.ok(pairs('Folder, Sam – Portfolio', 'Sam', 'Folder'));
});

check('an apostrophe: O\'Brien = O’Brien = OBrien, and never "O Brien" split apart', () => {
  assert.ok(pairs('O\'Brien, Liam – Portfolio', 'Liam', 'O\'Brien'));
  assert.ok(pairs('O’Brien, Liam', 'Liam', 'O\'Brien'), 'a curly apostrophe');
  assert.ok(pairs('OBrien Liam', 'Liam', 'O’Brien'));
  assert.deepEqual(nameWords('O’Brien'), ['obrien']);
});

check('a hyphen in a name: Smith-Jones = Smith Jones, and the separator after it still falls away', () => {
  assert.ok(pairs('Smith-Jones, Ana - Portfolio', 'Ana', 'Smith-Jones'));
  assert.ok(pairs('Ana Smith-Jones', 'Ana', 'Smith-Jones'));
  assert.ok(pairs('Smith Jones, Ana', 'Ana', 'Smith-Jones'));
  assert.ok(pairs('Ana-Maria Lopez – Portfolio', 'Ana-Maria', 'Lopez'));
});

check('the keys: two orders for a student, the whole name and its trailing-word cuts for a folder', () => {
  assert.deepEqual([...studentKeys(st('s', 'Joy', 'Adeyemi'))], ['joy adeyemi', 'adeyemi joy']);
  assert.deepEqual([...studentKeys(st('s', '', ''))], [], 'no name, no key');
  assert.deepEqual([...folderKeys('Adeyemi, Joy – Portfolio Folder')], ['adeyemi joy portfolio folder', 'adeyemi joy portfolio', 'adeyemi joy']);
  assert.deepEqual([...folderKeys('Portfolio')], ['portfolio'], 'a lone trailing word is not cut to nothing');
  assert.deepEqual([...folderKeys('')], []);
});

/* ── 2. no partial or nearest match ─────────────────────────────────────────────────────────── */

check('no partial match: a first name alone, a surname alone, a middle name missing', () => {
  assert.ok(!pairs('Joy', 'Joy', 'Adeyemi'), 'first name alone');
  assert.ok(!pairs('Adeyemi – Portfolio', 'Joy', 'Adeyemi'), 'surname alone');
  assert.ok(!pairs('Lee, Mary', 'Mary Ann', 'Lee'), 'a word missing');
  assert.ok(!pairs('Joy Adeyemi Okafor', 'Joy', 'Adeyemi'), 'a word extra');
});

check('no nearest match, nickname or initial: a typo, Jo for Joy, J. Adeyemi, Liz for Elizabeth', () => {
  assert.ok(!pairs('Adeyemy, Joy', 'Joy', 'Adeyemi'), 'one letter off');
  assert.ok(!pairs('Jo Adeyemi', 'Joy', 'Adeyemi'));
  assert.ok(!pairs('J. Adeyemi', 'Joy', 'Adeyemi'));
  assert.ok(!pairs('Liz Okafor', 'Elizabeth', 'Okafor'));
});

check('siblings who share a surname: a surname-only folder goes to neither', () => {
  const students = [st('s1', 'Joy', 'Adeyemi'), st('s2', 'Tobi', 'Adeyemi')];
  const folders = [fo('f1', 'Adeyemi – Portfolio'), fo('f2', 'Adeyemi, Tobi – Portfolio')];
  const out = matchFolders(folders, students);
  assert.deepEqual(ids(out), {
    matched: [['f2', 's2', 'sets']], ambiguous: [], unmatchedFolders: [['f1', 'no_student']], unmatchedStudents: ['s1'],
  });
});

/* ── 3. one-to-one, or ambiguous ────────────────────────────────────────────────────────────── */

check('a clean pair is proposed, and says whether it sets, changes or repeats a folder', () => {
  const students = [st('s1', 'Joy', 'Adeyemi'), st('s2', 'Liam', 'O\'Brien', { folderId: 'old', folderName: 'Old one' }),
    st('s3', 'Ana', 'Smith-Jones', { folderId: 'f3', folderName: 'Smith-Jones, Ana' })];
  const folders = [fo('f1', 'Adeyemi, Joy – Portfolio'), fo('f2', 'O\'Brien, Liam – Portfolio'), fo('f3', 'Smith-Jones, Ana – Portfolio')];
  const out = matchFolders(folders, students);
  assert.deepEqual(ids(out).matched, [['f1', 's1', 'sets'], ['f2', 's2', 'changes'], ['f3', 's3', 'repeats']]);
  assert.equal(out.matched[0].student, students[0], 'the student object handed in');
  assert.equal(out.matched[0].folder, folders[0], 'the folder object handed in');
});

check('two students who normalise to the same name, and a folder of that name: all ambiguous, none matched', () => {
  const students = [st('s1', 'Maria', 'Garcia'), st('s2', 'María', 'GARCIA'), st('s3', 'Joy', 'Adeyemi')];
  const folders = [fo('f1', 'Garcia, Maria – Portfolio'), fo('f2', 'Adeyemi, Joy')];
  const out = matchFolders(folders, students);
  assert.deepEqual(ids(out), {
    matched: [['f2', 's3', 'sets']],
    ambiguous: [['same_name', ['f1'], ['s1', 's2']]],
    unmatchedFolders: [], unmatchedStudents: [],
  });
  accounted(out, folders, students);
});

check('two students of one name and TWO folders of that name: still ambiguous, never paired off in order', () => {
  const students = [st('s1', 'Maria', 'Garcia'), st('s2', 'Maria', 'Garcia')];
  const folders = [fo('f1', 'Garcia, Maria'), fo('f2', 'Maria Garcia – Portfolio')];
  const out = matchFolders(folders, students);
  assert.deepEqual(ids(out).ambiguous, [['same_name', ['f1', 'f2'], ['s1', 's2']]]);
  assert.equal(out.matched.length, 0);
});

check('two students of one name and no folder of it: ambiguous with no folder, not unmatched one by one', () => {
  const students = [st('s1', 'Maria', 'Garcia'), st('s2', 'Garcia', 'Maria'), st('s3', 'Joy', 'Adeyemi')];
  const out = matchFolders([fo('f1', 'Adeyemi, Joy')], students);
  assert.deepEqual(ids(out).ambiguous, [['same_name', [], ['s1', 's2']]], 'the same name read in the other order too');
  assert.deepEqual(ids(out).unmatchedStudents, []);
});

check('two folders that match one student: ambiguous', () => {
  const students = [st('s1', 'Joy', 'Adeyemi'), st('s2', 'Liam', 'Okafor')];
  const folders = [fo('f1', 'Adeyemi, Joy – Portfolio'), fo('f2', 'Joy Adeyemi'), fo('f3', 'Okafor, Liam')];
  const out = matchFolders(folders, students);
  assert.deepEqual(ids(out), {
    matched: [['f3', 's2', 'sets']],
    ambiguous: [['several_folders', ['f1', 'f2'], ['s1']]],
    unmatchedFolders: [], unmatchedStudents: [],
  });
});

check('one folder that matches two students who do not share a name (Lee Kim and Kim Lee, either order): ambiguous', () => {
  /* Kim Lee (first Kim) and Lee Kim (first Lee) are the same two words, so they DO share a name, read in
     either order: same_name. A folder whose trailing-word cut fits one and whose whole name fits another
     is the case with no shared name. */
  const students = [st('s1', 'Sam', 'Folder'), st('s2', 'Sam', '')];
  const out = matchFolders([fo('f1', 'Sam Folder')], students);
  assert.deepEqual(ids(out).ambiguous, [['several_students', ['f1'], ['s1', 's2']]]);
  assert.equal(out.matched.length, 0);
  const either = matchFolders([fo('f1', 'Kim, Lee')], [st('s1', 'Lee', 'Kim'), st('s2', 'Kim', 'Lee')]);
  assert.deepEqual(ids(either).ambiguous, [['same_name', ['f1'], ['s1', 's2']]]);
});

check('a knot: everything joined through an agreeing name is one ambiguous group', () => {
  const students = [st('s1', 'Sam', 'Folder'), st('s2', 'Sam', '')];
  const folders = [fo('f1', 'Sam Folder'), fo('f2', 'Folder, Sam')];
  const out = matchFolders(folders, students);
  assert.deepEqual(ids(out).ambiguous, [['several_each', ['f1', 'f2'], ['s1', 's2']]]);
});

check('two students with the same name in DIFFERENT classes: the one folder of that name is ambiguous across classes', () => {
  const classes = [{ id: 'c1', roster: ['a1', 'a2'] }, { id: 'c2', roster: ['b1'] }];
  const students = [st('a1', 'Maria', 'Garcia'), st('a2', 'Joy', 'Adeyemi'), st('b1', 'Maria', 'Garcia')];
  const pool = studentsOnRosters(classes, students);
  const out = matchFolders([fo('f1', 'Garcia, Maria – Portfolio'), fo('f2', 'Adeyemi, Joy – Portfolio')], pool);
  assert.deepEqual(ids(out).ambiguous, [['same_name', ['f1'], ['a1', 'b1']]]);
  assert.deepEqual(ids(out).matched, [['f2', 'a2', 'sets']]);
});

check('every ambiguous case lands in ambiguous and in no other list', () => {
  const cases = [
    [[fo('f', 'Garcia, Maria')], [st('a', 'Maria', 'Garcia'), st('b', 'Maria', 'Garcia')]],
    [[fo('f', 'Adeyemi, Joy'), fo('g', 'Joy Adeyemi – Portfolio')], [st('a', 'Joy', 'Adeyemi')]],
    [[fo('f', 'Sam Folder')], [st('a', 'Sam', 'Folder'), st('b', 'Sam', '')]],
    [[fo('f', 'Kim, Lee')], [st('a', 'Lee', 'Kim'), st('b', 'Kim', 'Lee')]],
  ];
  for (const [folders, students] of cases) {
    const out = matchFolders(folders, students);
    assert.equal(out.matched.length, 0, JSON.stringify(folders));
    assert.equal(out.unmatchedFolders.length, 0);
    assert.equal(out.unmatchedStudents.length, 0);
    assert.equal(out.ambiguous.length, 1);
    accounted(out, folders, students);
  }
});

/* ── 4. who is matched ──────────────────────────────────────────────────────────────────────── */

check('students on a current roster, not the dropped: studentsOnRosters() leaves out a student on no roster', () => {
  const classes = [{ id: 'c1', roster: ['a', 'b'] }, { id: 'c2', roster: ['b', 'c', 'ghost'] }];
  const students = [st('a', 'Joy', 'Adeyemi'), st('b', 'Liam', 'Okafor'), st('c', 'Ana', 'Lopez'), st('d', 'Ivy', 'Dropped')];
  const pool = studentsOnRosters(classes, students);
  assert.deepEqual(pool.map((s) => s.id), ['a', 'b', 'c'], 'class order, roster order, each once; no record for a ghost id');
  const out = matchFolders([fo('f1', 'Dropped, Ivy – Portfolio')], pool);
  assert.deepEqual(ids(out).unmatchedFolders, [['f1', 'no_student']], 'a dropped student\'s folder is not proposed');
  assert.deepEqual(studentsOnRosters([], students), []);
});

check('one range across several classes matches in all of them', () => {
  const classes = [{ id: 'c1', roster: ['a'] }, { id: 'c2', roster: ['b'] }];
  const pool = studentsOnRosters(classes, [st('a', 'Joy', 'Adeyemi'), st('b', 'Liam', 'Okafor')]);
  const out = matchFolders([fo('f1', 'Okafor, Liam'), fo('f2', 'Adeyemi, Joy')], pool);
  assert.deepEqual(ids(out).matched, [['f1', 'b', 'sets'], ['f2', 'a', 'sets']]);
});

/* ── 5. the clean class ─────────────────────────────────────────────────────────────────────── */

const FIRSTS = ['Joy', 'Liam', 'Ana', 'Mateo', 'Zoë', 'Kai', 'Nia', 'Omar', 'Priya', 'Theo', 'Ivy', 'Ravi', 'Sofia',
  'Eli', 'Mina', 'Jonah', 'Lena', 'Arlo', 'Esme', 'Felix', 'Hana', 'Idris', 'June', 'Kofi', 'Lila', 'Milo', 'Noor',
  'Otis', 'Pia', 'Quinn'];
const LASTS = ['Adeyemi', 'O\'Brien', 'Smith-Jones', 'Ramírez', 'Núñez', 'Tanaka', 'Okafor', 'Haddad', 'Rao', 'Byrne',
  'Castro', 'Iyer', 'Lindqvist', 'Mensah', 'Novak', 'Park', 'Quist', 'Reyes', 'Sato', 'Torres', 'Ueda', 'Vance', 'Wolfe',
  'Xu', 'Yilmaz', 'Zhang', 'Abara', 'Bell', 'Cruz', 'Diaz'];

check('a range of 30 folders against a 30-student roster matches cleanly: 30 proposed, nothing unsure or left over', () => {
  const students = FIRSTS.map((f, i) => st('S' + String(i).padStart(2, '0'), f, LASTS[i]));
  /* Named as a teacher names them, in Drive's order (by name), not the roster's. */
  const folders = students.map((s, i) => fo('fakeFolderId' + String(i).padStart(4, '0'), s.last + ', ' + s.first + ' – Portfolio'))
    .sort((a, b) => a.name.localeCompare(b.name));
  const out = matchFolders(folders, students);
  assert.equal(out.matched.length, 30);
  assert.equal(out.ambiguous.length + out.unmatchedFolders.length + out.unmatchedStudents.length, 0);
  for (const m of out.matched) {
    assert.equal(m.folder.id, 'fakeFolderId' + m.student.id.slice(1).padStart(4, '0'), m.folder.name);
    assert.equal(m.kind, 'sets');
  }
  assert.deepEqual(out.matched.map((m) => m.folder.id), folders.map((f) => f.id), 'in the order picked');
  accounted(out, folders, students);
});

/* ── 6. what it answers ─────────────────────────────────────────────────────────────────────── */

check('a folder with no name, and one already another student\'s: unmatched, with why', () => {
  const students = [st('a', 'Joy', 'Adeyemi', { folderId: 'f2' })];
  const out = matchFolders([fo('f1', ''), fo('f2', 'Renamed – Portfolio')], students);
  assert.deepEqual(ids(out).unmatchedFolders, [['f1', 'no_name'], ['f2', 'no_student']]);
  assert.deepEqual(out.unmatchedFolders[1].heldBy.map((s) => s.id), ['a'], 'f2 is Joy\'s folder now');
  assert.deepEqual(ids(out).unmatchedStudents, ['a']);
});

check('heldBy on a proposal: another student whose folder it is now', () => {
  const students = [st('a', 'Joy', 'Adeyemi'), st('b', 'Liam', 'Okafor', { folderId: 'f1' })];
  const out = matchFolders([fo('f1', 'Adeyemi, Joy')], students);
  assert.deepEqual(ids(out).matched, [['f1', 'a', 'sets']]);
  assert.deepEqual(out.matched[0].heldBy.map((s) => s.id), ['b']);
});

check('each id once; nothing handed in is changed; a student with no name matches nothing', () => {
  const students = [st('a', 'Joy', 'Adeyemi'), st('a', 'Joy', 'Adeyemi'), st('n', '', '')];
  const folders = [fo('f1', 'Adeyemi, Joy'), fo('f1', 'Adeyemi, Joy'), fo('f2', 'Portfolio')];
  const before = JSON.stringify([folders, students]);
  const out = matchFolders(folders, students);
  assert.deepEqual(ids(out), { matched: [['f1', 'a', 'sets']], ambiguous: [], unmatchedFolders: [['f2', 'no_student']], unmatchedStudents: ['n'] });
  assert.equal(JSON.stringify([folders, students]), before);
});

check('a list that is not a list, or an entry with no string id, is a bug: TypeError', () => {
  assert.throws(() => matchFolders(null, []), TypeError);
  assert.throws(() => matchFolders([], 'students'), TypeError);
  assert.throws(() => matchFolders([{ name: 'No id' }], []), TypeError);
  assert.throws(() => matchFolders([], [st(7, 'Joy', 'Adeyemi')]), TypeError);
  assert.deepEqual(ids(matchFolders([], [])), { matched: [], ambiguous: [], unmatchedFolders: [], unmatchedStudents: [] });
});

/* ── 7. the seam ────────────────────────────────────────────────────────────────────────────── */

check('folder-match.js imports nothing, names no DOM, storage or network, and cites core-contract.md § 4', () => {
  const src = readFileSync(join(REPO, 'app', 'core', 'logic', 'folder-match.js'), 'utf8');
  const code = src.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:'"\\])\/\/.*$/gm, '$1');
  assert.ok(!/\bimport\b/.test(code), 'no import, static or dynamic');
  assert.ok(!/\brequire\s*\(/.test(code));
  for (const api of ['document', 'window', 'localStorage', 'indexedDB', 'fetch', 'navigator', 'store'])
    assert.ok(!new RegExp(`\\b${api}\\b`).test(code), api);
  assert.ok(!/\bfolderId\s*=(?!=)/.test(code), 'it never assigns a folderId');
  assert.match(src, /THE CORE NEVER WRITES `folderId`\s*\(core-contract\.md § 4/);
});

console.log(failures ? `\n${failures} failed` : '\nall passed');
process.exitCode = failures ? 1 : 0;
