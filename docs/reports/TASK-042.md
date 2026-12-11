# TASK-042: tada-progress, a progress bar for /next

Status: in-review. `tada-progress` is a Claude Code mod kept in the repo, in `.claude/skills/tada-progress/`. While `/next` runs, it draws a bar above the prompt with the task number and title, the five steps (done, current, to do) and the elapsed time. Only `/next` can report to it. It makes no network calls, runs no commands and reads no files.

The number: this started as TASK-040, then TASK-041; each time the CTO opened a task with that number mid-task (TASK-040 token diet, TASK-041 CTO in Claude Code). It is TASK-042 on a fresh branch, `task/042-tada-progress`. The pushed `task/041-tada-progress` has no PR and can be deleted.

## What changed

`.claude/skills/tada-progress/` (new):
- `.claude-plugin/plugin.json`: name, version, description, contract.
- `hooks/hooks.json`: lists the hooks module.
- `types/index.d.ts`: the `$.state` contract, `run` and `now`.
- `hooks/progress.ts`: the bar's logic, pure and import-free, so the repo's tsc and vitest load it.
  - `applyStep` checks each report (who, when, which step, task and title).
  - `progressView` gives the label, the step states, done out of 5 and the elapsed time.
  - `formatElapsed` reads "42s", "3m 05s", "1h 02m".
  - `endIfEmpty`, `MAX_RUN_MS` (4 h), `TOOL_NAME`.
- `hooks/register.tsx`: the hooks.
  - `session.start` registers the tool `step` (read-only, schema-checked).
  - `skill.prompt` for `next` starts a run only when the source is `projectSettings`, meaning the repo's own `.claude/commands/next.md`.
  - `tool.offer` hides the tool from subagents.
  - `tool.run` serves the tool through `applyStep` and refuses with `{ deny }`.
  - `turn.complete` drops a run that never named a task ("No ready tasks").
  - `prompt.submit` clears a finished bar on the next prompt.
  - `session.end` clears the run.
  - `ui.render` on `AbovePrompt` draws two rows. The first is the label, `■■□□□ 2/5` and the time. The second is `✓ Tests first  ✓ Implementing  ▸ Checks  ○ Report  ○ PR opened`.
  - A one-second clock tick redraws the time while a run is live and stops when it ends.

`.claude/commands/next.md`: `/next` reports `tests` (with `task` and `title`), `implementing`, `checks`, `report` and `pr`. If the tool isn't there, it skips the calls; a refused call never stops the task.

`docs/security/AGENT-POLICY.md`: a "tada-progress mod" section covering what the mod may do, what it never does, how only `/next` reports to it, and how it is tested.

`.gitignore`: `.claude/skills/tada-progress/.claude-plugin/types/`, the typings Claude Code writes into the mod at each load.

`docs/tasks/TASK-042-tada-progress.md`: written from Daniel's request in chat (see question 1).

## How "nothing else can" holds

1. Only the expansion of the repo's own `/next` starts a run. A `next` skill from user settings or another plugin starts nothing.
2. With no live run, every call is refused. That covers before any `/next`, after "PR opened", runs older than 4 h, and a new session.
3. A call from a subagent (`agentId`) or another mod (`next.origin.pluginId`) is refused, and subagents aren't offered the tool.
4. Input is checked: one of the five steps; `TASK-NNN`; a title of 1–80 characters with control characters and terminal escapes removed; the task fixed for the run.

One limit: during a live `/next` run, the main conversation can call the tool whenever it likes. That's the same model that runs `/next`, so there is no other caller to keep out.

## Tests

- Tests first (the `test: TASK-042` commit): CI's `functions/scripts/tadaProgress.test.ts` (16 tests) and the mod's `hooks/progress.test.tsx` (4). At that commit the CI test fails because the mod isn't there yet: `Cannot find module '../../.claude/skills/tada-progress/hooks/progress'`.
- CI (`npm run check`) covers:
  - the run lifecycle, the step view and elapsed time;
  - refusals: no run, expired, subagent, other mod, bad step, task or title, task change;
  - title cleaning;
  - **the policy**: a scan of the mod's code for `$.network`, `$.process`, `$.fs`, `$.model`, `$.mcp`, `$.agent`, `$.tool.call`, `$.prompt.submit`, `fetch(`, `WebSocket`, `XMLHttpRequest`, `import(` and `engine.create`;
  - the mod's file list and manifest, one `$.tool.register`, the `skill.prompt` matcher on `next`, all five steps in `next.md`, and `AGENT-POLICY.md` naming the mod and tool.
- `claude plugin test .claude/skills/tada-progress` passes 4/4:
  - a step outside `/next` is refused and no bar shows;
  - `/next` starts the bar and steps move it, on terminal and desktop, with "1m 05s" after the clock moves;
  - a subagent is refused and isn't offered the tool;
  - "PR opened" fills the bar, stops the time at "10m 00s" and refuses later steps.

  This needs the Claude Code CLI, so CI doesn't run it.
- `claude plugin validate`: passed. The two warnings, no author and no icon, are for catalog listings.
- `npm run check`: lint, typecheck, unit tests 725, rules 63, functions 11 + 53. `npm run build` passed and no-secrets is clean.

## Deploys

None. `.claude/` and `docs/` deploy nothing.

## Risky paths

`.claude/` (the mod and `commands/next.md`) and `docs/security/AGENT-POLICY.md` both need Daniel's review as code owner.

## Not checked

I haven't seen the bar in a live session. In this session I wrote the mod into the repo, not this session's mods folder, so it didn't load here. Claude Code loads plugins from a project's `.claude/skills/<name>/`. The first `/next` in a new session in this repo should show the bar; if it doesn't, run `claude --plugin-dir .claude/skills/tada-progress` once to see why.

## Questions for the CTO

1. **Task file:** the README says only the CTO writes tasks. Daniel asked for this in chat, so I wrote `TASK-042-tada-progress.md` quoting his request and saying who wrote it. Keep it, or rewrite it your way?
2. **Overlap with TASK-040 (token diet):** the tool's schema is in the prompt from the start (`isDeferred: false`), about 150 tokens on every turn in this repo. If TASK-040 wants that back, `isDeferred: true` loads it only when `/next` asks for it.
