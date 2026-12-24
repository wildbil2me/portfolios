/*
  Handing a file made in this page to the browser, which saves it: the backup (backup.js, WO-1.7) and a filing's report
  (file-report.js, WO-5.9). Moved here from backup.js by WO-5.9, so there is one of it.

  An <a download> over a blob: address, Planbook's mechanism, and the one proven on an installed iPad
  as well as a laptop (it lands in Downloads, or in the Files location the teacher picks). The blob:
  address is a random id the browser makes for bytes already in the page; it is never sent anywhere,
  so no student data reaches an address (tools/tests/addresses.test.mjs lists this line). Revoked a
  minute later rather than at once: Safari has cancelled a download whose address was revoked in the
  same task as the click.

  THE FILE'S NAME IS THE CALLER'S, and holds no student data: it is read in a Downloads folder by whoever is near.
*/
export function handToBrowser(name, text, type) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([text], { type }));
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  const address = a.href;
  setTimeout(() => URL.revokeObjectURL(address), 60000);
}
