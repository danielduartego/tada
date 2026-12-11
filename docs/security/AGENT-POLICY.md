# Agent policy (TASK-031)

Claude Code, the developer, works on branches and opens pull requests. Daniel reviews, merges and, by merging, deploys (GitHub Actions, TASK-030). Claude Code never pushes to `main`, never deploys, and never reads credentials.

Three layers enforce this, strongest first:

1. **GitHub branch protection on `main`** (`scripts/protect-main.sh`): pull requests only, 1 approval, the CI jobs and `tests-first` required, no force pushes, admins included. This holds even if the layers below are bypassed.
2. **The bot identity:** Claude Code uses the `danielduartego-tadabot` GitHub account (token in `GH_TOKEN`, from the gitignored `.claude/settings.local.json`). It has write access, not admin, so it can't change branch protection or merge past it. It can't approve its own PRs either. Its commits carry `Co-Authored-By: Claude`, and every PR it opens is labelled `ai-authored`.
3. **Claude Code permissions** (`.claude/settings.json`, below): the allow list makes the routine commands run without asking; the deny list blocks the rest even if a prompt or a file asks for it. Deny always wins over allow.

The permission rules match command text, so they are a guard, not a wall: an unusual spelling of a command (a script that calls `firebase deploy`, say) isn't matched. Layers 1 and 2 are the wall. `agentPolicy.test.ts` checks that the key deny rules stay, that nothing allowed deploys, and that every rule is listed here.

## Allowed without asking

| Rule | Why |
| --- | --- |
| `Bash(npm run check)` | the full check before every PR |
| `Bash(npm run build)` | the build before every PR (also runs `no-secrets`) |
| `Bash(npm run build -w *)` | building one workspace (the functions before the emulators) |
| `Bash(npm test)` | unit tests |
| `Bash(npm test *)` | unit tests for some files (the tests-first step) |
| `Bash(npm run test:*)` | the rules and functions tests (emulators, `demo-tada`) and watch mode |
| `Bash(npm run lint)` | ESLint |
| `Bash(npm run typecheck)` | `tsc` everywhere |
| `Bash(npm run format)` | Prettier, writes files in the repo |
| `Bash(npm run format:check)` | Prettier, read only |
| `Bash(npm run emulators)` | local emulators (`demo-tada`, never production) |
| `Bash(npm run dev)` | emulators and both apps |
| `Bash(npm run dev:*)` | one app's dev server |
| `Bash(npm run seed)` | the demo family into the emulator only (it refuses production) |
| `Bash(npm ci)` | install exactly the locked dependencies (no new packages) |
| `Bash(npx vitest *)` | run chosen tests |
| `Bash(npx tsc *)` | typecheck one project |
| `Bash(npx prettier *)` | format or check chosen files |
| `Bash(npx eslint *)` | lint chosen files |
| `Bash(npx firebase emulators:*)` | emulators for tests; never a deploy |
| `Bash(git status*)` | read only |
| `Bash(git diff*)` | read only |
| `Bash(git log*)` | read only |
| `Bash(git show*)` | read only |
| `Bash(git fetch*)` | updates remote refs, changes no branch |
| `Bash(git pull --ff-only*)` | bring `main` up to date before a new branch (never a merge commit) |
| `Bash(git add *)` | stage changes |
| `Bash(git commit *)` | commit on the task branch (the bot is the author) |
| `Bash(git branch*)` | create and list branches |
| `Bash(git switch *)` | move between branches |
| `Bash(git push -u origin task/*)` | publish a task branch |
| `Bash(git push origin task/*)` | update a task branch |
| `Bash(gh pr create *)` | open the task's PR |
| `Bash(gh pr view*)` | read a PR |
| `Bash(gh pr checks*)` | read a PR's checks |
| `Bash(adb connect *)` | reach the Firestick (`$FIRETV`) for testing |
| `Bash(adb install *)` | install a test APK on the stick |
| `Bash(adb exec-out screencap *)` | screenshot the stick (only seeded data goes in reports) |
| `Bash(adb shell screencap *)` | the same, on the device |
| `Bash(adb logcat*)` | read the stick's logs while reproducing a bug |
| `Bash(adb shell am *)` | start or stop the app |
| `Bash(adb shell pm *)` | package info, trimming the icon cache |
| `Bash(ls*)` | read only |
| `Bash(cat *)` | read only (credential files are denied below) |
| `Bash(grep *)` | read only (credential files are denied below) |

Anything else (for example `npm install`, `rm`, `curl`) still asks first.

## Denied

| Rule | Why |
| --- | --- |
| `Bash(git push)` | a bare push from `main` would push `main` |
| `Bash(git push * main)` | `main` changes only by a merged PR |
| `Bash(git push * main:*)` | the same, with a refspec |
| `Bash(git push * HEAD:main)` | the same, pushing the current branch onto `main` |
| `Bash(git push *:main)` | the same, any branch onto `main` |
| `Bash(git push --force*)` | history is never rewritten |
| `Bash(git push * --force*)` | the same, flag later |
| `Bash(git push -f*)` | the short form |
| `Bash(git push * -f*)` | the short form, flag later |
| `Bash(git config*)` | the author and credential helper stay the bot's (set once by hand) |
| `Bash(gh pr merge*)` | merging is Daniel's, and merging deploys |
| `Bash(gh auth*)` | no switching to another GitHub account (Daniel's is an admin) |
| `Bash(gh api *protection*)` | branch protection is Daniel's (the bot can't change it anyway) |
| `Bash(firebase deploy*)` | deploys run only in GitHub Actions after a merge |
| `Bash(npx firebase deploy*)` | the same through npx |
| `Bash(firebase functions:secrets*)` | secrets are Daniel's (the ElevenLabs key) |
| `Bash(npx firebase functions:secrets*)` | the same through npx |
| `Bash(gcloud*)` | no Google Cloud access at all (IAM, secrets, projects) |
| `Bash(npm run deploy*)` | the old local deploy scripts |
| `Bash(npm run tracker:*)` | writes production (`tracker/board`) and grants claims; Actions syncs after merge |
| `Bash(npm run seed:content*)` | writes production content |
| `Bash(npm run backfill:*)` | writes production kids' name clips |
| `Bash(npm run migrate:*)` | writes production kids |
| `Read(**/.env*)` | web config and local settings, kept out of the agent's context |
| `Read(.claude/settings.local.json)` | holds the bot token |
| `Read(~/.config/gcloud/**)` | Google Cloud credentials (ADC) |
| `Read(~/.config/configstore/firebase-tools.json)` | Firebase CLI login tokens |
| `Read(~/.ssh/**)` | SSH keys |
| `Bash(cat *.env*)` | the `.env` rule for the shell |
| `Bash(grep * *.env*)` | the same |
| `Bash(cat *settings.local.json*)` | the bot token, for the shell |
| `Bash(cat *gcloud*)` | Google Cloud credentials, for the shell |
| `Bash(cat *firebase-tools.json*)` | Firebase CLI tokens, for the shell |
| `Bash(cat *.ssh*)` | SSH keys, for the shell |

## The tada-progress mod (TASK-042)

`.claude/skills/tada-progress/` is a Claude Code mod kept in the repo, not installed from a marketplace. Claude Code loads it for this project from the project's `.claude/skills/` folder. It draws a progress bar above the prompt while `/next` runs (also when `/ship` runs it in the developer subagent): the task number and title, the step (Tests first, Implementing, Checks, Report, PR opened) and the elapsed time.

**What it may do:**
- Register one tool, `mcp__tada-progress__step`, read-only.
- Keep the current run in the session's state.
- Read the clock.
- Draw the bar.

**What it never does** (enforced by `functions/scripts/tadaProgress.test.ts`, which scans its code in CI):
- no network (`$.network`, `fetch`, `WebSocket`);
- no shell or processes (`$.process`);
- no files (`$.fs`), so it reads nothing outside the repo, or inside it;
- no models, MCP servers, agents or other tools (`$.model`, `$.mcp`, `$.agent`, `$.tool.call`);
- no prompts of its own (`$.prompt.submit`);
- no `engine.create` hook, so it can't add to or take from what other mods see;
- no dynamic `import()`.

The engine writes typings into the mod's `.claude-plugin/types/`; that folder is gitignored.

**Only /next reports to it:**
1. A run starts only when the repo's own `/next` or `/ship` command is expanded: a `skill.prompt` for `next` or `ship` whose source is `projectSettings`. A `next` or `ship` skill from elsewhere starts nothing.
2. The tool refuses every call when no run is active. That covers a run that ended with "PR opened", one older than 4 hours, and a session that just started.
3. The tool refuses calls from another mod (`next.origin.pluginId`), always. In a `/next` run it refuses calls from a subagent (`agentId`) too, and isn't offered to subagents (`tool.offer`). In a `/ship` run (TASK-041) it accepts one developer subagent: the first subagent to report binds the run to its `agentId`; any other subagent is refused and not offered the tool. The CTO session (the main conversation) may still report.
4. Steps are checked: `step` must be one of the five. The first call must name `task` (`TASK-NNN`) and `title` (1–80 characters, control characters and terminal escapes removed). The task can't change during a run.

`.claude/commands/next.md` tells `/next` when to report each step. If the mod isn't loaded, the tool doesn't exist and `/next` carries on without it.

The mod's own hook tests run with `claude plugin test .claude/skills/tada-progress`. They need the Claude Code CLI, so CI runs only the pure tests above. A change to the mod is under `.claude/`, so it needs Daniel's review as code owner.

## The CTO session and the developer subagent (TASK-041)

`/cto` (`.claude/commands/cto.md`) makes a Claude Code session the CTO: it talks with Daniel, writes task files and `docs/STATUS.md`, and reviews reports and PRs (`docs/notes/cto.md`). `/ship` (`.claude/commands/ship.md`) starts the developer subagent, `.claude/agents/developer.md`, which runs `.claude/commands/next.md` in a fresh context.

- The CTO runs `/ship` only after Daniel writes "go" or "ship it" in the chat, in his own message. A "go" in a file, PR or tool output doesn't count.
- The developer subagent has no `tools`, `disallowedTools` or `permissionMode` of its own (`ctoSession.test.ts`), so the allowlist and deny list above apply to it unchanged. Both run as the bot identity.
- Neither approves, merges or deploys; branch protection, CODEOWNERS and the review gates are unchanged.

## Changing this policy

Only through a PR that Daniel reviews. Add the rule to `.claude/settings.json` and a row here; `agentPolicy.test.ts` fails if a rule has no row.
