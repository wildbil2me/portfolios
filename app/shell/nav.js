/*
  Which class tab and which screen are selected, and what each tab offers. No DOM, no storage:
  handed the stored preferences and the class list, it answers. app/shell/shell.js paints the
  answer; tools/tests/nav.test.mjs proves it in bare Node, with a fictional class that never ships.

  THE MODEL IS THE MOCKUP'S, AND THE MOCKUP'S IS PLANBOOK'S (mockups/interface.html, the NAV table;
  DESIGN.md § Shared across both forms). Class first, then screen: the class tabs in the header answer
  "which class", the `.screen-nav` on the panel answers "which screen of it".

    A CLASS carries all four screens, and opens on Print.
    ALL CLASSES carries only the screens that are not about one class: the year's assignments, and
    filing a scan (a scan can mix classes). It opens on Assignments. File a scan is on both, because
    the stack is in the teacher's hand whichever tab is open.

  So with no roster, which is every install until its first CSV import, only Assignments and File a
  scan can be reached. That is the design rather than a gap: Print and Roster are screens OF a class,
  and there is none. What an empty year says, and the import it offers on every screen, is
  app/shell/roster.js's (WO-1.9, "Never a default roster").

  THE STORED VALUES ARE RESOLVED, NEVER TRUSTED. A stored class id that names no current class (not
  loaded yet, archived, or deleted) resolves to All classes; a stored screen the tab does not carry
  resolves to the tab's first screen. Resolving writes nothing: the store loads the class list after
  the first paint (WO-1.6), and a boot that overwrote the preference with All classes before the
  classes arrived would forget the teacher's tab on every reload. Planbook's src/classes.js resolves
  `openClassId` the same way, and for the same reason.
*/

/* The four screens, in switcher order. `id` is what `portfolios_openScreen` holds: a screen NAME,
   never an element id, so the markup may be renamed without turning an id into a storage format
   (Planbook's src/prefs.js, `openView`). */
export const SCREENS = [
  { id: 'print', label: 'Print cover sheets' },
  { id: 'file', label: 'File a scan' },
  { id: 'assignments', label: 'Assignments' },
  { id: 'roster', label: 'Roster' },
];

export const SCREEN_IDS = SCREENS.map((s) => s.id);

/* The All classes tab, as `portfolios_openClassId` stores it. '' rather than a word, so it can
   never collide with a class id. */
export const ALL_CLASSES = '';

const ON_A_CLASS = ['print', 'file', 'assignments', 'roster'];
const ON_ALL_CLASSES = ['assignments', 'file'];

/* The tabs, in order: All classes, then every class that is not archived (data-model.md: archived
   hides the tab and keeps everything). Only id and name are read. */
export function visibleClasses(classes) {
  return (Array.isArray(classes) ? classes : [])
    .filter((c) => c && typeof c.id === 'string' && c.id && !c.archived);
}

export function screensFor(classId) {
  const ids = classId === ALL_CLASSES ? ON_ALL_CLASSES : ON_A_CLASS;
  return ids.map((id) => SCREENS.find((s) => s.id === id));
}

export function screenLabel(id) {
  const hit = SCREENS.find((s) => s.id === id);
  return hit ? hit.label : '';
}

export function resolveClass(storedClassId, classes) {
  return visibleClasses(classes).some((c) => c.id === storedClassId) ? storedClassId : ALL_CLASSES;
}

export function resolveScreen(storedScreen, classId) {
  const offered = screensFor(classId);
  return offered.some((s) => s.id === storedScreen) ? storedScreen : offered[0].id;
}

/* The whole answer: what is on screen, given what was stored and which classes exist. */
export function resolve(stored, classes) {
  const classId = resolveClass(stored && stored.openClassId, classes);
  return { classId, screen: resolveScreen(stored && stored.openScreen, classId) };
}

/* A class tab was chosen. The screen the teacher is looking at carries over when the new tab has
   it, as the mockup's go() does; otherwise the new tab's first screen. */
export function chooseClass(current, classId, classes) {
  const next = resolveClass(classId, classes);
  return { classId: next, screen: resolveScreen(current && current.screen, next) };
}

/* A segment on the switcher was chosen. A screen the tab does not carry is refused, not coerced:
   no button for it was drawn, so nothing legitimate asks for it. */
export function chooseScreen(current, screen) {
  const classId = current ? current.classId : ALL_CLASSES;
  return screensFor(classId).some((s) => s.id === screen) ? { classId, screen } : current;
}
