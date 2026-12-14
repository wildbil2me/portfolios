# `data/samples/` — fictional fixtures

Everything here is made up: names, ids, Drive folder ids, file ids and hashes. **Nothing real ever goes in
this folder**; real files go in `data/`, which git ignores ([CLAUDE.md](../../CLAUDE.md) § Student data
stays out of the repo). The Drive ids are not Drive ids (`fakeFolderId0001`), so nothing here can point at a
real folder.

## Backup and restore (WO-1.7)

Read by `tools/tests/backup.test.mjs`, and dropped by hand in [TESTING.md](../../TESTING.md) § WO-1.7.

| File | What it is | What a restore does with it |
|---|---|---|
| `portfolios-2026-2027-sample-backup.json` | A Portfolios 2026-2027 year: 2 classes, 4 students (3 with a Drive folder), 1 assignment, 1 print, 2 filings, 1 run | Recognised and checked; the confirmation names both sides; restores |
| `portfolios-newer-schema-backup.json` | The same year written by a newer Portfolios (`schemaVersion` 2, and a field this build does not know) | Refused: written by a newer version |
| `malformed-backup.json` | The sample cut off after 400 characters | Refused: not JSON, or a damaged JSON file |
| `not-a-portfolios-backup.json` | A JSON file from somewhere else (no `docId`) | Refused: not a Portfolios backup |
| `planbook-shaped-backup.json` | A small hand-made Planbook year backup (`deviceId`, `letterScale`, `teacher`, `scores`, `attendance`) | Refused by name: a Planbook backup, which is WO-1.12's import |

Every refusal ends "Nothing on this computer has been changed."
