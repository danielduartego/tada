# TASK-041: Run the CTO role inside Claude Code

Status: in-review. A Claude Code session becomes the CTO with `/cto`. After Daniel writes "go" or "ship it", `/ship` runs the next ready task in a `developer` subagent with a fresh context and the same allowlist. The tada-progress bar now follows `/ship` runs too, and a bug that made every step call fail is fixed.

## What changed

**CTO session**
- `docs/notes/cto.md` (new, indexed in CLAUDE.md): what the CTO does (talks with Daniel, writes task files and `docs/STATUS.md`, reviews reports and PRs against the task, answers the developer's questions in the next task) and what it never does (approve, merge, deploy, push to `main`). It also holds the go rule, the unchanged gates and the phone flow (`claude remote-control` or the Desktop Code tab, then Claude app › Code › the TaDa session, then `/cto`).
- `.claude/commands/cto.md`: loads the note, `docs/tasks/README.md` and only the latest 15 entries of `docs/STATUS.md`, lists task statuses, and repeats the go rule.

**Developer as a subagent**
- `.claude/agents/developer.md`: follows `.claude/commands/next.md` step by step and returns only the 5-line summary and the PR link. It has no `tools`, `disallowedTools` or `permissionMode`, so `.claude/settings.json` applies unchanged; a test enforces this.
- `.claude/commands/ship.md`:
  - stops with "Waiting for Daniel's go" unless Daniel wrote "go" or "ship it" in his own message;
  - starts the Agent tool with `subagent_type: "developer"`;
  - then reads the report and the PR (`gh pr view/checks/diff`), gives Daniel a short review and adds a STATUS entry;
  - never merges.

**tada-progress (`.claude/skills/tada-progress/`)**
- A run now records `via: 'next' | 'ship'`. The repo's own `/ship` (`skill.prompt` from `projectSettings`) starts a `ship` run; a `ship` skill from anywhere else starts nothing.
- In a `ship` run, the first subagent that reports binds the run to its `agentId`. Any other subagent is refused and isn't offered the tool. The main (CTO) conversation may still report.
- Unchanged: `/next` runs refuse every subagent; other mods are always refused; the 4-hour limit, step checks and title cleaning stay. `mayOffer()` is pure and tested.
- **Bug fix:** `tool.run` returned `result` as an object, but the engine accepts only a string or content blocks, so every step call in this session failed with an output-shape error. It now returns `"Progress: TASK-NNN <step>"`. After the fix, the live `checks` call in this session returned `Progress: TASK-041 Checks`.
- `AGENT-POLICY.md`: rule 1 now covers `/ship`; rule 3 covers the one developer subagent; there is a new section on the CTO session and the developer subagent.

**README and image**
- "How it's built" now reads: CTO session (Claude Code) → developer subagent, started only after the founder's "go".
- `docs/readme/source/pipeline.html` has "CTO session (Claude Code)" and "Developer subagent".
- `pipeline.png` was re-rendered from it with headless Chrome at 1920×1080 (size test passes).

**Docs:** CLAUDE.md folder map and notes index (6,247 bytes, under 8 KB) and `docs/notes/folder-map.md`.

## Tests

- Tests first, in commit `79985c3`: `ctoSession.test.ts` (new, 14 tests), `/ship` cases in `tadaProgress.test.ts`, and `cto` added to the notes list in `claudeMd.test.ts`. They failed with 22 failed and 20 passed: ENOENT for `docs/notes/cto.md`, `.claude/commands/cto.md`, `.claude/commands/ship.md` and `.claude/agents/developer.md`, plus `mayOffer is not a function`.
- Hook tests: `claude plugin test .claude/skills/tada-progress` gives 6 pass, including 2 new `/ship` tests.
- `npm run check && npm run build` pass:
  - unit: 761 tests;
  - rules: 63;
  - storage: 11;
  - functions: 53;
  - `no-secrets`: clean.

## Dry run

The "Done when" asks for a live dry run: `/cto`, planning, "go", then `/ship` opening a PR through the subagent. **I couldn't do the end-to-end run in this session.**
- Claude Code loads agent definitions when a session starts, so `developer` isn't an available subagent type here.
- After this task there is no ready task for it to build.

What was verified:
- the hook tests: `/ship` starts the bar, the bound subagent reports, others are refused;
- the live tool fix;
- the `/cto` command, which appeared in this session's skill list once the file existed.

**Suggested first live run** (CTO, after merge), in a new session on `main`:
1. `/cto`
2. Agree the next task.
3. Daniel writes "go".
4. `/ship`
5. Expect the bar to show `/ship: picking a task`, then the task's steps, a PR from the subagent, and the CTO's short review.

## Deploys

None. The PR changes only `.claude/`, docs, the README image and dev tests (`Deploy: none`).

## Questions for the CTO

1. **`/ship` name clash.** Claude Code has a built-in `/ship` skill (commit, push, open a PR, then watch it) that is meant to be started only by the user. The mod reacts only to the repo's own `ship` (source `projectSettings`). But if the built-in takes the name ahead of the project command, the CTO's `/ship` could run the wrong flow. Rename it to something like `/build` or `/dev` in a follow-up, or keep it and check during the first live run?
2. **The go rule is a prompt rule.** No hook enforces it yet. Should a later task add a `skill.prompt` hook that lets `/ship` start only right after a user message containing "go" or "ship it"?
