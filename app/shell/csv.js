/*
  A CSV reader: text in, rows of cells out. Pure, with no DOM, storage or library, so it is proved in
  bare Node (tools/tests/csv.test.mjs). app/shell/roster-csv.js is its one caller: it decides which row is
  the header and what each column means; this file only says where the cells are.

  Lifted from Planbook's src/roster-import.js parseCsv() (Apache 2.0, same owner), which is the same
  reader rubricPrint's app/app.js has, written out for the cases both found:

    - double-quoted fields, so `"Adeyemi, Joy"` is ONE cell. Not a nicety: the column that matters most
      in a class list is usually called `Last, First` and every value in it carries a comma, so a
      split(',') turns each student into two cells and the name into the class (rubricPrint §8);
    - `""` inside a quoted field is one literal quote;
    - commas AND line breaks inside quotes stay in the cell, so one row of the file is one row of the
      spreadsheet it came from, however many lines it takes;
    - CRLF, LF and a lone CR each end a row, and CRLF is one ending, not two (a spreadsheet saved on
      Windows writes CRLF, and a reader that kept the \r would leave one on the end of every last cell);
    - a UTF-8 byte-order mark at the start is dropped (Excel's "CSV UTF-8" writes one, and left in, it
      becomes part of the first header, which then matches nothing);
    - a file that ends in a line break does not grow a phantom empty row.

  A quote that opens part way through an unquoted cell (`Bo "Jr" Smith`) is malformed under RFC 4180.
  It is read the forgiving way, as Planbook reads it: quoting starts there. Refusing a class list over it
  helps nobody, and the import shows every row as it was read before anything is saved.

  Rows are returned as they are, blank ones included, so a row's index + 1 is its row number in the
  spreadsheet: every message about a row names that number (roster-csv.js). Cells are not trimmed here;
  what is trimmed, and what never is (an id), is the caller's decision.

  ── A QUOTE NEVER CLOSED (WO-1.15) ──

  A quote that opens and is never closed takes the rest of the file into one cell: `A1,"Smith, Bob` and
  then `A2,"Jones, Ann"` read as one row whose name holds a line break, and A2 and every row after it
  are gone. So the end of the input is checked. Still inside quotes there, the rows come back with
  `unclosedQuote: { row }` set on the array, `row` being the row number (counted as above) that the
  quote still open was opened on. The reader stays a reader: refusing the file is readCsvFile()'s.
*/

export function parseCsv(text) {
  const s = String(text == null ? '' : text).replace(/^﻿/, '');
  const rows = [];
  let row = [];
  let cell = '';
  let quoted = false;
  /* The row number the quote now open was opened on. */
  let openedOn = 0;

  for (let i = 0; i < s.length; i++) {
    const ch = s.charAt(i);
    if (quoted) {
      if (ch !== '"') { cell += ch; continue; }
      if (s.charAt(i + 1) === '"') { cell += '"'; i++; continue; }
      quoted = false;
      continue;
    }
    if (ch === '"') { quoted = true; openedOn = rows.length + 1; continue; }
    if (ch === ',') { row.push(cell); cell = ''; continue; }
    if (ch === '\r' || ch === '\n') {
      if (ch === '\r' && s.charAt(i + 1) === '\n') i++;
      row.push(cell);
      rows.push(row);
      row = [];
      cell = '';
      continue;
    }
    cell += ch;
  }
  /* The last row, when the file does not end in a line break. A file that does leaves both empty, and
     pushing a row here would add an empty one to the end of every file a spreadsheet writes. */
  if (cell !== '' || row.length) { row.push(cell); rows.push(row); }
  if (quoted) rows.unclosedQuote = { row: openedOn };
  return rows;
}
