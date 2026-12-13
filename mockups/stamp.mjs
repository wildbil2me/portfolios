// Mockup: stamp name + QR into the header band of page 1, one copy per student.
// Produced cover-sheets-mockup.pdf. Not runnable from this repo as-is: it needs pdf-lib@1.17.1 and
// qrcode@1.5.4 from npm, which this repo deliberately does not install (see CLAUDE.md, ARCH-04).
// Usage, from a scratch folder with those two installed: node stamp.mjs <prompt.pdf> <out.pdf>
import { readFile, writeFile } from 'node:fs/promises';
import { PDFDocument, StandardFonts, rgb } from 'pdf-lib';
import QRCode from 'qrcode';

const [, , inPath, outPath] = process.argv;
const IN = 72; // points per inch

const assignment = { id: 'A001', title: 'The Crucible – Essay' };
const cls = { label: 'Block B' };
const students = [
  { id: '26-0107', first: 'Jordan', last: 'Rivera' },
  { id: '26-0112', first: 'Alex', last: 'Chen' },
  { id: '26-0125', first: 'Sam', last: 'Okafor' },
];

const src = await PDFDocument.load(await readFile(inPath));
const out = await PDFDocument.create();
const bold = await out.embedFont(StandardFonts.HelveticaBold);
const reg = await out.embedFont(StandardFonts.Helvetica);
const pageCount = src.getPageCount();
const gray = rgb(0.4, 0.4, 0.4);

for (const s of students) {
  const pages = await out.copyPages(src, src.getPageIndices());
  pages.forEach((p) => out.addPage(p));
  const p1 = pages[0];
  const { width, height } = p1.getSize();

  // Header band: top 1.1in, inside 0.75in side margins.
  const margin = 0.75 * IN;
  const qrSize = 0.8 * IN;
  const qrTop = height - 0.25 * IN;

  // QR on the right.
  const payload = `PF1|${s.id}|${assignment.id}`;
  const png = await QRCode.toBuffer(payload, { errorCorrectionLevel: 'M', margin: 2, scale: 10 });
  const qr = await out.embedPng(png);
  const qrX = width - margin - qrSize;
  p1.drawImage(qr, { x: qrX, y: qrTop - qrSize, width: qrSize, height: qrSize });
  const idW = reg.widthOfTextAtSize(s.id, 7);
  p1.drawText(s.id, { x: qrX + (qrSize - idW) / 2, y: qrTop - qrSize - 7, size: 7, font: reg, color: gray });

  // Name block on the left.
  p1.drawText(`${s.first} ${s.last}`, { x: margin, y: height - 0.55 * IN, size: 16, font: bold });
  p1.drawText(cls.label, { x: margin, y: height - 0.55 * IN - 16, size: 11, font: reg, color: gray });

  // Odd page count: pad so the next cover never prints on this student's back.
  if (pageCount % 2 === 1) out.addPage([width, height]);
}

await writeFile(outPath, await out.save());
console.log(`${students.length} students, ${out.getPageCount()} pages -> ${outPath}`);
