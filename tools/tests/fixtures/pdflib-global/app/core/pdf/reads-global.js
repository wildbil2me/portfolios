/* Fixture: core/pdf/ reading pdf-lib as a global instead of taking it from the handed-in object.
   check-core.mjs must refuse line 5: the seam breaking quietly (docs/libraries.md). */
export async function stamp(libs, bytes) {
  const ok = await libs.PDFLib.PDFDocument.load(bytes);
  const quiet = await PDFLib.PDFDocument.load(bytes);
  return { ok, quiet };
}
