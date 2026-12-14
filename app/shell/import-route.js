/*
  Which class an "Import a class list…" button fixes the import to (WO-1.13, correction 2). Pure: no DOM,
  no store. shell.js asks it on every import click, and tools/tests/roster-hand.test.mjs asks it about the
  buttons as they are in app/index.html, so the route the teacher's click takes is the route the test
  takes, and a button that drifts back to the unfixed import fails the test.

  Two hooks, one rule each:

    data-roster-import-class   FIXED to the class open on the tabs. The Roster screen's own import
                               (#rosterImportBtn) and every screen's "no students in this class yet"
                               state. Into an empty class it is the first class list; into a class with
                               students it is WO-1.11's re-import of that class, whose proposal names
                               every student the file leaves out. A class column in the file is not read.
    data-roster-import         NOT fixed: the classes come from the file (WO-1.9), each made or updated
                               by its own name. All classes' import (#allImportBtn, on its Assignments
                               screen) and the "no class list yet" states. This is the one way a file of
                               several classes, or a Planbook backup's choice of classes, comes in once
                               classes exist.

  A fixed button with no class open (it cannot be pressed there: a class's screens are the only place it
  is drawn) gives '' rather than guess.
*/

/* The selector shell.js's click listener matches either hook with. */
export const IMPORT_BUTTONS = '[data-roster-import], [data-roster-import-class]';

/* `opener` is anything with hasAttribute() (the clicked element, or a test's stand-in); `selection` is
   nav.js resolve()'s answer, { classId, screen }. Returns the class id the import is fixed to, or ''. */
export function importClassFor(opener, selection) {
  if (!opener || typeof opener.hasAttribute !== 'function') return '';
  if (!opener.hasAttribute('data-roster-import-class')) return '';
  return selection && typeof selection.classId === 'string' ? selection.classId : '';
}

/* What roster-csv.js planImport() is handed as its class: { classId } when the import is fixed, or the
   name the teacher typed for a file with no class column. roster.js uses it, and so does the test. */
export function planTarget(fixedClassId, typedName) {
  return fixedClassId ? { classId: fixedClassId } : (typedName == null ? '' : typedName);
}
