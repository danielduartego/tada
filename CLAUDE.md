# TaDa

**tada**: a family TV dashboard (Fire TV): kids' morning routine, cartoon unlock, leave countdown, weather, kids calendar, Growing Up tips, and a phone-friendly parent admin. Spec: [docs/SPEC.md](docs/SPEC.md). Topic details are in `docs/notes/` (index below): read only the notes a task's `Spec:` line names.

## Stack

- npm workspaces, Node 24 (`.nvmrc`), TypeScript strict. Vitest, ESLint, Prettier.
- **apps/tv**: React + Vite, 1920×1080, D-pad navigation; Capacitor 8 for Fire TV.
- **apps/admin**: React + Vite, mobile-first parent app (Firebase Hosting).
- **functions**: Cloud Functions (TypeScript, `nodejs24`, esbuild bundle).
- **packages/shared** (`@tada/shared`): types, collection names, path builders, pure logic; TS source imported by all three.
- **Firebase** project `mytada`, region `northamerica-northeast1`. **Local dev and tests use the emulators under `demo-tada`, never `mytada`.**

## Commands

Full list: [commands](docs/notes/commands.md).

| Command                              | What it does                                      |
| ------------------------------------ | ------------------------------------------------- |
| `npm run dev`                        | Emulators + TV (5173) + admin (5174)              |
| `npm run emulators` / `npm run seed` | Emulators (`demo-tada`) / demo family into them   |
| `npm test`                           | Unit tests                                        |
| `npm run check`                      | lint + typecheck + unit + rules + functions tests |
| `npm run build`                      | Build everything (ends with `no-secrets`)         |
| `npm run tv:apk` / `tv:install`      | Fire TV APK / install to `$FIRETV`                |

Before saying something is done: `npm run check && npm run build`. A change to `firestore/firestore.rules` or `storage/storage.rules` needs a matching rules test.

## Folder map

Full map: [folder-map](docs/notes/folder-map.md).

```
apps/tv/src/          screens/, lib/ (pure logic + hooks), nav/ (D-pad), ui/
apps/admin/src/       pages/, lib/, ui/; tracker/ is Daniel's board
packages/shared/src/  types, paths, collections, pure shared logic, game/ (Team Quest)
functions/src/        callables and triggers (index.ts thin, handlers.ts logic)
functions/scripts/    dev tools and repo checks (tests run in CI)
firestore/, storage/  rules and their tests
.github/workflows/    ci, deploy, ai-review, tests-first, deps, metrics
.claude/              settings.json, commands/ (next, cto, ship), agents/developer.md, skills/tada-progress
docs/                 SPEC, tasks/, reports/, notes/, security/
```

## Hard rules

- **Family-scoped data:** every family-owned Firestore path starts with `families/{familyId}`. No family-owned top-level collection; never build a path by hand, use the helpers in `@tada/shared`. The only top-level collections are `devices`, `pairingCodes`, `content/development/ages` and `tracker`. Rules scope parents and TVs to their own family; TVs write only `days/{today}`; only functions write `events`. Details: [data-model](docs/notes/data-model.md).
- **PR-only flow:** Claude Code never pushes to `main`, never merges and never deploys. Each task is a branch `task/NNN-…` and a PR labelled `ai-authored`; the first commit holds only the tests. Deploys run only in GitHub Actions after Daniel merges. Details: [deployment](docs/notes/deployment.md).
- **Deny list:** `.claude/settings.json` blocks pushes to `main`, deploys, secrets and credential reads; `docs/security/AGENT-POLICY.md` explains every rule.
- **Secrets:** web config only in gitignored `.env.local` files; the ElevenLabs key only in Secret Manager. Never commit service account keys or keystores.
- **Privacy (the repo is public):** no real names, addresses, emails, phone numbers, IPs, device names, the family's town, videos, calendar or production ids in reports, commits, PRs, tasks, screenshots or fixtures. Use Theo and Ava (or Mila and Noor), Vancouver or Kingston, ON, and `$FIRETV`. See [docs/PRIVACY-RULES.md](docs/PRIVACY-RULES.md).

## Notes

| Note                                   | Read for                                                   |
| -------------------------------------- | ---------------------------------------------------------- |
| [data-model](docs/notes/data-model.md) | Firestore paths, rules, who is who, admin writes           |
| [pairing](docs/notes/pairing.md)       | TV pairing, device ids, custom tokens, Parent mode         |
| [routine](docs/notes/routine.md)       | morning routine, unlocks, leave times, focus, Growing Up   |
| [cartoons](docs/notes/cartoons.md)     | player, daily mix, stalls, slow Firestick                  |
| [team-quest](docs/notes/team-quest.md) | the game engine, TV game, admin settings, name clips       |
| [voice](docs/notes/voice.md)           | ElevenLabs host voice, Talk page, voice answers            |
| [weather](docs/notes/weather.md)       | forecast model, now vs today, rain or snow                 |
| [calendar](docs/notes/calendar.md)     | iCal sync and events                                       |
| [brand](docs/notes/brand.md)           | tada brand on the TV and in the parent app                 |
| [polish](docs/notes/polish.md)         | task voice, Storage rules, App Check, clothing, resilience |
| [tv-app](docs/notes/tv-app.md)         | D-pad conventions, Fire TV packaging, icons                |
| [tracker](docs/notes/tracker.md)       | TaskTracker board                                          |
| [deployment](docs/notes/deployment.md) | CI, deploys, review gates, trust metrics, secrets          |
| [commands](docs/notes/commands.md)     | every npm script                                           |
| [cto](docs/notes/cto.md)               | `/cto` session, `/ship`, developer subagent, phone flow    |
| [folder-map](docs/notes/folder-map.md) | every folder and key file, the stack in full               |

## Working style

- One task per session, on its own branch and PR (`/next`). Tests first, in their own commit.
- Write tests for the logic parts. Black Pearl is reference-only: never modify it.
- A new decision goes in its topic's note, not here; this file stays under 8 KB (`claudeMd.test.ts`).
