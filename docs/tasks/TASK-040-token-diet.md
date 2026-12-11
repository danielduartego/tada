# TASK-040: Token diet for the pipeline

Status: in-progress
Deploy: none
Spec: Daniel: token use went up a lot after the trust pipeline. CTO findings: `CLAUDE.md` is 50 KB (about 12k tokens) and is loaded on every Claude Code turn; the `ai-review` workflow runs Claude Sonnet with no turn limit on every PR, docs-only ones included, on Daniel's subscription.

1. **CLAUDE.md to under 8 KB:** keep the stack, commands, folder map, the hard rules (privacy, family-scoped paths, PR-only flow, deny list) and an index. Move each long section (pairing, weather, Team Quest, voice, metrics, tracker, App Check…) to `docs/notes/<topic>.md` and link it. Tasks' `Spec:` lines name the notes to read, so only the relevant ones load.
2. **`/next` lean:** read only the task, the notes its Spec names and the files it touches; no full-repo scans; keep reports under 120 lines (details in the PR, not the report).
3. **ai-review cheaper:**
   - Skip PRs that change only `docs/**`, `*.md` or images (`paths-ignore`, or a first step that exits when the diff has no code).
   - Add a turn cap (`--max-turns 6`) and review only the diff plus the files it touches.
   - Small PRs (under 150 changed lines) use the Haiku model; others keep Sonnet.
   - Still one review per PR, plus on-demand via the `ai-review` label.
4. Report the before and after: CLAUDE.md size, and an estimate of review tokens per PR from the workflow's usage output if it prints one.

Done when: `npm run check && npm run build` pass; opened as a PR (`no-tests` is fine if only docs and workflow config changed).
