# TASK-040: Token diet for the pipeline

Status: in-review. CLAUDE.md went from 50 KB to 6 KB; the long sections are now topic notes in `docs/notes/`. `/next` reads only what a task names. The AI review skips docs-only PRs, uses Haiku for small PRs, stops after 6 turns, reads only the diff and logs what each run cost.

## Before and after

| | Before | After |
| --- | --- | --- |
| CLAUDE.md, loaded on every turn | 50,265 bytes, 340 lines (≈ 12.5k tokens) | 6,124 bytes, 77 lines (≈ 1.5k tokens) |
| AI review on a docs-only PR | Sonnet, full run | skipped (unless Daniel adds `ai-review`) |
| AI review model | Sonnet always | Haiku under 150 changed lines of code, Sonnet above |
| AI review turns | no cap: 7, 11, 14 on PRs #25–27 | at most 6 |
| AI review tools | Read, Grep, Glob, gh | Read and gh only (no repo-wide search) |
| Usage in the log | only the action's own result line | a `Review usage` step: turns, cost, duration and token counts |

**Review cost before, from the action's logs:**

| PR | Turns | Cost (API-equivalent) | Time |
| --- | --- | --- | --- |
| #25 (TASK-038) | 11 | $0.26 | 48 s |
| #26 (TASK-039) | 7 | $0.22 | 25 s |
| #27 (TASK-042) | 14 | $0.34 | 59 s |

The old logs carry no token counts, which is why the new step prints `usage`.

**Replaying the plan on recent PRs:**
- #23 (115 lines of code) and #24 (80) would have used Haiku.
- #25–27 (362–716 lines) stay on Sonnet.
- This PR (394 lines of code) gets Sonnet.

**Estimate per review:**
- Sonnet reviews drop to at most 6 turns. That's roughly half the turns, and the turns also read less, since there are no Grep/Glob sweeps and the CLAUDE.md read is 88% smaller.
- Haiku costs about a third of Sonnet per token, so small PRs cost a fraction of today's.
- Docs-only PRs (CTO notes, reports, README) cost nothing.
- The first real numbers will be in this PR's `Review usage` step: `pull_request` runs the PR's own copy of the workflow.

## What changed

**CLAUDE.md** (6 KB):
- the stack, the daily commands, a short folder map;
- the hard rules: family-scoped paths, PR-only flow, deny list, secrets, privacy;
- a notes index ("read for …");
- working style.

`claudeMd.test.ts` keeps it under 8 KB.

**`docs/notes/`**, 15 notes moved word for word with their headings kept: `data-model`, `pairing`, `routine`, `cartoons`, `team-quest`, `voice`, `weather`, `calendar`, `brand`, `polish`, `tv-app`, `tracker`, `deployment`, `commands`, `folder-map` (which also keeps the stack in full).

**`/next`** (`.claude/commands/next.md`): read the task, its SPEC sections, the notes its `Spec:` line names and the files it touches. No full-repo scans. Reports stay under 120 lines.

**`docs/tasks/README.md`**: `Spec:` names the SPEC sections and the notes to read.

**`functions/scripts/reviewPlan.ts`** (new, Node built-ins only, like `reviewPosted.ts`):
- `isDocsOnly(path)`: `docs/**`, any `.md`, images.
- `planReview(files, { onDemand })` decides:
  - docs-only and not on demand: skip;
  - fewer than 150 changed lines of code: `claude-haiku-5-5`;
  - otherwise `claude-sonnet-5-5`;
  - with no file list, Sonnet.
- The CLI prints `review`, `model`, `max_turns` (6) and `code_lines` for `$GITHUB_OUTPUT`.

**`.github/workflows/ai-review.yml`:**
- Node is set up before a new `plan` step (`gh pr view --json files` → `reviewPlan.ts`; the label run passes `--on-demand`).
- The reviewer runs only when `review == 'true'`, with `--model` and `--max-turns` from the plan.
- Grep and Glob are out of `--allowedTools`.
- The prompt asks for the diff, the touched files and the task only, and says to post before running out of turns.
- New `Review usage` step: `num_turns, total_cost_usd, duration_ms, usage` from the result line, never the transcript.
- `Did the review post anything?` runs only when a review ran, so a skipped review isn't `review-missing`.
- The label is still removed after an on-demand run.

## Tests

- Tests first, `8987b4a`: 12 failed for the right reasons:
  - `Cannot find module './reviewPlan'`;
  - `expected 50265 to be less than 8192`;
  - `ENOENT … docs/notes`;
  - the workflow still had a fixed Sonnet model and Grep/Glob.
- One existing assertion changed. "another model than the author's" no longer looks for `--model claude-sonnet-`, because the model comes from the plan. It now checks `--model ${{ steps.plan.outputs.model }}` and that no `claude-opus-` appears anywhere in the workflow. The plan's two models are tested in `reviewPlan.test.ts`.
- `claudeMd.test.ts` checks:
  - the size, the sections and the hard rules;
  - that every note is linked and every link resolves;
  - that 27 moved facts (one or more per topic) are still somewhere in the notes;
  - that `/next` is lean and the README says Spec names notes.
- `npm run check`: unit 743, rules 63, functions 11 + 53. `npm run build` passes and no-secrets is clean.

## Deploys

None (`deployPlan.ts` on this diff: `targets=` empty). The workflow change takes effect for PRs opened after the merge, and already for this PR's own review.

## Left as they were

Four code comments still say "see CLAUDE.md …": `firestore/firestore.rules` ("Data model decisions", now in `data-model.md`), `functions/.env.mytada` and both `apps/*/src/lib/appCheck.ts` ("App Check", now in `polish.md`). Changing them would deploy rules, functions, admin and TV for a comment. They can go with the next real change to each file.

## Questions for the CTO

1. **Six turns may be tight** for a large PR: read the diff, read some files, then inline comments and a summary. If a review runs out of turns before posting, `review-missing` turns it red, which is visible rather than silent. Watch this PR's run. If it's too tight, 8 turns is a one-number change (`MAX_TURNS`).
2. **`.claude/commands/next.md` counts as docs** (it's `.md`), so a PR changing only it skips the review. It's a risky path, but code-owner review still applies. Should `.claude/**` always be reviewed?
3. **Code lines** count only non-docs files, so a big report doesn't push a small code change onto Sonnet. Fine?
