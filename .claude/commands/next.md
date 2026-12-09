Run the next TaDa task.

1. Read `docs/tasks/README.md`. Find the lowest-numbered task in `docs/tasks/` with `Status: ready`. If there is none, say "No ready tasks" and stop.
2. Read the task and the `docs/SPEC.md` sections it lists. Set its status to `in-progress`.
3. Plan briefly, then implement. Follow CLAUDE.md.
4. Run `npm run check && npm run build`. Fix failures. Never skip or weaken tests to make them pass.
5. Commit with the message `TASK-NNN: <title>` (more commits are fine if the task says so).
6. Write `docs/reports/TASK-NNN.md` (format in the README), set the task to `done`, and commit both.
7. Ship, following "Ship after every task" in the README: `git push origin main`, then run the `npm run deploy:*` script(s) for the task's `Deploy` value. Add the pushed commit hash, deploy results and live URLs to the report, then commit and push that update. Last, run `npm run tracker:sync` so TaskTracker shows the task's final state. If check, build, push or deploy fails, set the task to `blocked`, explain why in the report, and don't retry with flags that skip checks.
8. Stop. Don't start the next task. Print a 5-line summary for Daniel.
