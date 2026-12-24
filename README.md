# Portfolios

Cover sheets in, student folders out.

1. **Print**: stamp each student's name and a QR code onto a Google Doc prompt, one cover sheet per
   student, in one print-ready PDF.
2. **File**: scan the class stack as one PDF; the app splits it by the QR codes and saves each student's
   pages into their Google Drive portfolio folder, after a review step.

The roster comes from a CSV file or a Planbook year backup, and assignments are made in the app. This is a
standalone app and stays one; a Planbook module sharing the same core will be built last.

Status: **live at portfolios.hwgteach.com; printing and filing both work, and the first release is not
finished** ([plans/ROADMAP.md](plans/ROADMAP.md)).

- Design: [docs/DESIGN.md](docs/DESIGN.md)
- Drive folder-access test: [docs/spike-folder-access.md](docs/spike-folder-access.md)
- Interface mockup: [mockups/interface.html](mockups/interface.html) (open in a browser)

Run locally:

```
node tools/serve.mjs     # http://localhost:5178/
```

On a new machine: [docs/jumpstart.md](docs/jumpstart.md).

Style: the educator suite style book, vendored in [design/](design/).
