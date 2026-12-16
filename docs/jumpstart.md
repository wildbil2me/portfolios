# Jumpstart: working on a new machine

Getting from a fresh laptop to running tests and `/wo next`. Everything needed is in git; nothing has
to be copied by hand.

## 1. Get the code

```
git clone https://github.com/wildbil2me/portfolios.git
```

or `git pull` in an existing clone. Check `git status -sb` says `main...origin/main`.

## 2. Node, and nothing else

Install Node 24 (the tests have been run on 24.18.0). There is no `npm install`: the repo has no
dependencies, and the test runner fails if a `package.json`, lockfile or `node_modules/` appears
(`ARCH-10`). Then:

```
node tools/test.mjs
```

It should end with `all passed`.

## 3. Run the app

```
node tools/serve.mjs     # http://localhost:5178/
```

Keep port 5178, and use `localhost`, not `127.0.0.1`: the Google OAuth client and its API key allow
exactly `http://localhost:5178` (docs/spike-folder-access.md), and browser storage is keyed to the
address.

## 4. What does not travel

- **Browser storage.** The app's store lives in each browser, so a new machine starts empty. Import a
  roster again (the fictional ones in `data/samples/` are all development needs), or move a backup
  across with the app's own export and import.
- **The Google client ID and API key.** They are typed into the page, never kept in a file, so type them
  in again on the new machine. For now only the spike pages under `/spike/` ask for them; Phase 2's
  sign-in will too.
- **`data/`.** Git keeps it out, except `data/samples/`. Develop against the samples. Real student data
  (a Planbook backup, a real roster or scan) does not belong on a personal machine; check the school's
  rules before moving any.
- **`.claude/settings.local.json`**, a machine's own Claude Code permissions. The agents, the `/wo`
  command and the dispatch trail are in git.

## 5. Claude Code

- The `/wo` pipeline comes with the repo (`.claude/agents/`, `.claude/commands/`).
- The verifier drives a browser through the **Playwright MCP server**. Add it to Claude Code on the new
  machine (`claude mcp add playwright -- npx @playwright/mcp@latest`, or however that machine's
  Claude Code adds servers) so rendered checks such as `/spike/pdf-check/` can run.
- Then `/wo next` picks up the next work order in
  [plans/work-orders/run-order.md](../plans/work-orders/run-order.md).
