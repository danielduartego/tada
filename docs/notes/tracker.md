# TaskTracker

Daniel's private task board. Trust metrics are in deployment.md. Moved from CLAUDE.md in TASK-040.

1. Daniel's private board at `/task-tracker` on the admin site: its own Vite entry (`apps/admin/task-tracker/index.html` → `src/tracker/`), its own dark look (Inter bundled, openbot.run style, an original bot icon), no link from the parent app. Hosting rewrites `/task-tracker{,/**}` to its page.
2. Data: `npm run tracker:sync` (`functions/scripts/trackerSync.ts`) parses `docs/tasks/TASK-*.md` and reports (`trackerParse.ts`, pure, tested on every real file), adds git dates and checked commit hashes, and writes the top-level doc `tracker/board` (`trackerBoardDoc`). The Deploy workflow runs it after every merge to `main` (TASK-030); Claude Code no longer runs it (TASK-031).
3. Rules: `tracker/*` is read only with the custom claim `tracker: true` (`npm run tracker:grant -- <email>`); no client writes. The page refreshes the token on load and shows "Not available" without the claim. Task data never goes into the bundle.
