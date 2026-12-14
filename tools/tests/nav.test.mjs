/* The frame's tab and screen logic (WO-1.3), in bare Node: app/shell/nav.js.

   The classes here are fictional and live only in this file. Nothing in app/ ships a class list
   (DESIGN.md § The standalone's roster, "Never a default roster").

   Run:  node tools/tests/nav.test.mjs */
import assert from 'node:assert/strict';
import {
  SCREENS, ALL_CLASSES, screensFor, resolve, chooseClass, chooseScreen, visibleClasses,
} from '../../app/shell/nav.js';

let failures = 0;
const check = (label, fn) => {
  try { fn(); console.log(`  ok    ${label}`); }
  catch (e) { failures++; console.log(`  FAIL  ${label}  — ${e.message}`); }
};

const ids = (list) => list.map((s) => s.id);
const CLASSES = [
  { id: 'c_test1', name: 'Test block 1' },
  { id: 'c_test2', name: 'Test block 2' },
  { id: 'c_gone', name: 'Archived block', archived: true },
];

check('the four screens, in switcher order', () =>
  assert.deepEqual(ids(SCREENS), ['print', 'file', 'assignments', 'roster']));

check('a class carries all four; All classes carries Assignments and File a scan', () => {
  assert.deepEqual(ids(screensFor('c_test1')), ['print', 'file', 'assignments', 'roster']);
  assert.deepEqual(ids(screensFor(ALL_CLASSES)), ['assignments', 'file']);
});

check('every screen is offered by some tab once a class exists', () => {
  const offered = new Set([ALL_CLASSES, ...visibleClasses(CLASSES).map((c) => c.id)]
    .flatMap((t) => ids(screensFor(t))));
  assert.deepEqual([...offered].sort(), ids(SCREENS).sort());
});

check('no roster: nothing stored opens All classes on Assignments', () =>
  assert.deepEqual(resolve({ openClassId: '', openScreen: '' }, []), { classId: '', screen: 'assignments' }));

check('a stored class and screen come back when the class exists', () =>
  assert.deepEqual(resolve({ openClassId: 'c_test2', openScreen: 'roster' }, CLASSES),
    { classId: 'c_test2', screen: 'roster' }));

check('a stored class not loaded yet shows All classes, and comes back when it loads', () => {
  const stored = { openClassId: 'c_test2', openScreen: 'roster' };
  assert.deepEqual(resolve(stored, []), { classId: '', screen: 'assignments' });
  assert.deepEqual(resolve(stored, CLASSES), { classId: 'c_test2', screen: 'roster' });
});

check('an archived class has no tab and is not reselected', () => {
  assert.equal(visibleClasses(CLASSES).some((c) => c.id === 'c_gone'), false);
  assert.deepEqual(resolve({ openClassId: 'c_gone', openScreen: 'print' }, CLASSES),
    { classId: '', screen: 'assignments' });
});

check('a class opens on Print; All classes opens on Assignments', () => {
  assert.deepEqual(resolve({ openClassId: 'c_test1', openScreen: '' }, CLASSES), { classId: 'c_test1', screen: 'print' });
  assert.deepEqual(resolve({ openClassId: '', openScreen: 'print' }, CLASSES), { classId: '', screen: 'assignments' });
});

check('a class switch keeps the screen when the new tab has it', () => {
  assert.deepEqual(chooseClass({ classId: '', screen: 'file' }, 'c_test1', CLASSES), { classId: 'c_test1', screen: 'file' });
  assert.deepEqual(chooseClass({ classId: 'c_test1', screen: 'roster' }, '', CLASSES), { classId: '', screen: 'assignments' });
  assert.deepEqual(chooseClass({ classId: 'c_test1', screen: 'roster' }, 'c_test2', CLASSES), { classId: 'c_test2', screen: 'roster' });
});

check('choosing a class that does not exist lands on All classes', () =>
  assert.deepEqual(chooseClass({ classId: 'c_test1', screen: 'file' }, 'c_nope', CLASSES), { classId: '', screen: 'file' }));

check('a screen the tab does not carry is refused, not coerced', () => {
  const cur = { classId: '', screen: 'assignments' };
  assert.equal(chooseScreen(cur, 'print'), cur);
  assert.deepEqual(chooseScreen(cur, 'file'), { classId: '', screen: 'file' });
});

if (failures) { console.log(`${failures} failed`); process.exitCode = 1; }
