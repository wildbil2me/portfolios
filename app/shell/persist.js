/*
  Asking the browser to keep Portfolios' storage (WO-1.16). Without asking, a site's storage is
  "best-effort": the browser may erase it to free up space, and iPad Safari erases a site not opened in
  about a week (the eviction warning, backup-file.js and install-banner.js). navigator.storage.persist()
  asks for it to be kept instead. The browser decides; some grant it to an installed app or a site used
  often and refuse it otherwise, and Firefox asks the person. Either answer is shown in Settings, beside
  the backup line, because "kept" changes how urgent the backup is and "best-effort" is the reason for it.

  ASKED ONCE, AFTER BOOT (app/shell/shell.js): once the year is open, so the question never delays the
  first paint, and once, because asking again returns the same answer and, in Firefox, asks the person
  again.

  No DOM: the storage manager is handed in, so tools/tests/backup.test.mjs proves both answers, a
  browser without the call, and the words, in bare Node.
*/

/* 'kept', 'best-effort', or 'unknown' (no StorageManager, or the call failed). */
export async function askToKeep(storage) {
  if (!storage || typeof storage.persist !== 'function') return 'unknown';
  try {
    return (await storage.persist()) ? 'kept' : 'best-effort';
  } catch (e) {
    return 'unknown';
  }
}

/* The Settings line. 'asking' is the moment between boot and the browser's answer. */
export function keptWords(state) {
  if (state === 'kept') {
    return 'This browser has agreed to keep Portfolios’ storage, so it will not erase it to free up '
      + 'space. A backup file is still the only copy that survives a wiped browser or a lost device.';
  }
  if (state === 'best-effort') {
    return 'This browser keeps Portfolios’ storage only as best it can: it may erase it to free up '
      + 'space, or after a week unused. Install Portfolios, and download a backup every week.';
  }
  if (state === 'asking') return 'Asking this browser to keep Portfolios’ storage…';
  return 'This browser cannot say whether it will keep Portfolios’ storage, so treat it as erasable: '
    + 'download a backup every week.';
}
