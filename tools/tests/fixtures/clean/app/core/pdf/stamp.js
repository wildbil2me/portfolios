/* Fixture: core/pdf/ is handed the libraries and may touch a canvas. */
import { fileName } from '../logic/names.js';

export async function stamp(libs, bytes, canvas) {
  const doc = await libs.PDFLib.PDFDocument.load(bytes, { updateMetadata: false });
  const ctx = canvas.getContext('2d');
  return { doc, ctx, name: fileName('Essay', 1), decode: libs.jsQR };
}
