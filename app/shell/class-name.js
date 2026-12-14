/*
  When two class names are the same class (WO-1.11): the ONE rule, and every place in the app that
  compares or groups class names calls it. `Period 1`, `period 1` and ` PERIOD 1 ` are one class: the
  names are compared with the spaces at either end ignored and the letters folded to small, and nothing
  else is changed.

  Why one rule, in one file: WO-1.9 grouped a file's rows by the class name exactly as typed and then
  checked them against the year ignoring case, so a file with `Period 1` and `period 1` made two
  classes, and a later import naming either one could not tell which it meant. Two rules for "the same
  class" is that bug; there is now one, and a second copy of it anywhere is the bug again. Its callers:
  app/shell/roster-csv.js (grouping a file's rows into classes, and finding a class already in the
  year), app/shell/roster-planbook.js (a Planbook class whose name the year already has, WO-1.12), and
  app/shell/roster-hand.js (WO-1.13's + for a new class: a name already in the year is refused).

  Shell code, not core (docs/core-contract.md § 5): a class name is a standalone decision. In the
  module Planbook owns its classes and the core is handed a class by id, never asked whether two names
  match, so the core has no use for this rule and Planbook must not get a copy of it.

  Only the name is folded, never stored folded: the class keeps the name as it was first typed or
  imported, and is printed that way on its cover sheets. A student id is NEVER compared this way; ids
  are exact and case-sensitive (qr-spec.md § 1, app/shell/ids.js).

  Pure: no DOM or storage, tested in bare Node (tools/tests/class-name.test.mjs).
*/

/* The form two names are compared in: trimmed and folded to small letters. '' for a name that is
   absent or only spaces, which is no class name at all. */
export function classNameKey(name) {
  return String(name == null ? '' : name).trim().toLowerCase();
}

/* True when `a` and `b` name the same class. Two blank names are not the same class: neither is one. */
export function sameClassName(a, b) {
  const key = classNameKey(a);
  return key !== '' && key === classNameKey(b);
}

/* Every class in `classes` (a year document's `classes`) that `name` names, archived ones included, in
   the year's order. More than one is possible only in a year made before this rule (WO-1.9 could make
   `Period 1` and `period 1` side by side); the caller decides what to do with that, and never picks one
   silently. */
export function classesNamed(classes, name) {
  return (Array.isArray(classes) ? classes : []).filter((c) => c && sameClassName(c.name, name));
}
