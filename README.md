# <img src="apps/tv/brand/mark.svg" width="44" alt=""> tada

**AI-built software a business can trust.**

A family TV app written by AI agents, shipped only through tests, scanners and human approval.

[![CI](https://github.com/danielduartego/tada/actions/workflows/ci.yml/badge.svg)](https://github.com/danielduartego/tada/actions/workflows/ci.yml)
[![CodeQL](https://github.com/danielduartego/tada/actions/workflows/github-code-scanning/codeql/badge.svg)](https://github.com/danielduartego/tada/security/code-scanning)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)
[![Node 24 LTS](https://img.shields.io/badge/Node-24_LTS-339933?logo=nodedotjs&logoColor=white)](.nvmrc)

<p align="center">
  <img src="docs/readme/hero.png" alt="The tada TV home screen with two kids' morning routines, next to the parent app on a phone" width="100%">
</p>

On the living-room TV (Fire TV), kids work through their morning routine with the remote, unlock cartoons or a team game when everyone is ready, and see how long until they leave. Parents run it from their phone.

## How it's built

<p align="center">
  <img src="docs/readme/pipeline.png" alt="The delivery pipeline: plan, build, gate, ship and measure, with human checkpoints" width="100%">
</p>

1. **Task:** the founder and a Claude "CTO" write a task file with scope, risks and the tests that prove it ([`docs/tasks/`](docs/tasks/)). From the desk or the phone: CTO session (Claude Code) → developer subagent, started only after the founder's "go" ([how](docs/notes/cto.md)).
2. **Locked agent:** the developer subagent builds it in a fresh context, as a bot account with an allowlist: no production keys, no deploys, no push to `main` ([policy](docs/security/AGENT-POLICY.md)).
3. **Tests first:** the PR's first commit holds only the tests, and CI proves they fail there and pass at the end.
4. **Pull request:** labelled `ai-authored`, with the report, the risky paths it touches and what will deploy.
5. **Gates:** CI, CodeQL, secret scanning, a dependency gate and a second-model review run on every PR. Only the owner approves and merges.
6. **Keyless deploy:** after the merge, GitHub Actions deploys only what changed, through Workload Identity Federation. No stored credentials.

## Proof

| Claim                                                                                 | Where to check                                                                                           |
| ------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------- |
| The agent can't push to `main`, deploy or read secrets                                | [`.claude/settings.json`](.claude/settings.json), [`AGENT-POLICY.md`](docs/security/AGENT-POLICY.md)     |
| Tests are written first and must fail first                                           | [`tests-first.yml`](.github/workflows/tests-first.yml)                                                   |
| New or upgraded packages wait for a human                                             | [`deps.yml`](.github/workflows/deps.yml) and the [gate's rules](functions/scripts/depsGate.ts)           |
| Auth, rules, data and network code need the owner's review                            | [`CODEOWNERS`](.github/CODEOWNERS), [`RISK-PATHS.md`](docs/security/RISK-PATHS.md)                       |
| A second model reviews every PR (comments only)                                       | [`ai-review.yml`](.github/workflows/ai-review.yml)                                                       |
| Deploys use no stored keys                                                            | [`deploy.yml`](.github/workflows/deploy.yml), [`setup-github-deploy.sh`](scripts/setup-github-deploy.sh) |
| The starting point was measured                                                       | [`BASELINE-2026-12.md`](docs/security/BASELINE-2026-12.md)                                               |
| The numbers are counted, not claimed                                                  | [`METRICS-REPORT.md`](docs/security/METRICS-REPORT.md), [rules](docs/security/METRICS.md)                |
| A real example: tests first, and an issue caught by the review and fixed before merge | [PR #20](https://github.com/danielduartego/tada/pull/20)                                                 |

## Numbers so far

As of 2026-12-10. **4-week measurement in progress** (2026-12-10 to 2027-01-07).

|                                                          |       |
| -------------------------------------------------------- | ----: |
| AI-authored PRs merged                                   |     7 |
| Issues caught by the scanners (CodeQL)                   |     1 |
| Issues caught by the second-model review                 |     1 |
| PRs held by the dependency gate until the owner approved |     3 |
| Dependabot security fixes merged                         |     5 |
| Merged AI PRs that needed human code changes             |    0% |
| Flaky CI runs (counted apart, never as catches)          |     1 |
| Median time from PR to merge                             | 0.2 h |

Updated weekly by [`scripts/trust-metrics.ts`](scripts/trust-metrics.ts); the full table is in [`METRICS-REPORT.md`](docs/security/METRICS-REPORT.md).

## What the app does

<p align="center">
  <img src="docs/readme/demo.gif" alt="Demo: finishing the last tasks with the remote, the Ta-da screen, then Play opens Team Quest" width="720">
</p>

Finishing the last tasks with the remote, Ta-da, then Play opens Team Quest.

<table>
  <tr>
    <td width="50%"><img src="docs/readme/features/routine.png" alt="Morning routine on the TV"><br><b>Morning routine.</b> Each kid ticks off tasks with the remote while a countdown shows when to leave.</td>
    <td width="50%"><img src="docs/readme/features/tada.png" alt="The Ta-da screen"><br><b>Ta-da!</b> When everyone is ready, cartoon time or a team game opens.</td>
  </tr>
  <tr>
    <td width="50%"><img src="docs/readme/features/team-quest.png" alt="A Team Quest question"><br><b>Team Quest.</b> A spoken game that grows with each kid: colours, counting, letters and more.</td>
    <td width="50%"><img src="docs/readme/features/talk.png" alt="The Talk page on a phone"><br><b>Talk.</b> The phone is the microphone: kids answer the game by voice.</td>
  </tr>
</table>

Also: weather and what to wear, the kids' calendar, a daily "Growing up" tip, and a parent app for routines, videos and settings.

**Stack:** React, TypeScript, Firebase (Firestore, Functions, Auth, Storage, Hosting), Capacitor on Fire TV, ElevenLabs voices, GitHub Actions.

## Run it

Needs Node 24 LTS, 24.12 or newer ([`.nvmrc`](.nvmrc)), Java 21 for the emulators, and the Firebase CLI (`npm i -g firebase-tools`).

```sh
npm install
cp apps/tv/.env.example apps/tv/.env.local        # VITE_USE_EMULATORS=true is enough locally
cp apps/admin/.env.example apps/admin/.env.local
npm run dev        # emulators (project demo-tada) + TV on :5173 + admin on :5174
npm run seed       # in another terminal: a demo family (Theo and Ava)
npm run check      # lint, typecheck, unit, rules and functions tests
```

The TV app is a fixed 1920×1080 React app driven by the arrow keys (a D-pad). Open http://localhost:5173 in a desktop browser and use the arrow keys and Enter.

More: [`docs/SPEC.md`](docs/SPEC.md) (product and architecture) and [`CLAUDE.md`](CLAUDE.md) (how the code is organised and the decisions behind it). Every task has a file in [`docs/tasks/`](docs/tasks/) and a report in [`docs/reports/`](docs/reports/).

## Repo history

This public repo starts from a single cleaned commit. Commit hashes in older reports ([`docs/reports/TASK-001`](docs/reports/TASK-001.md) to `TASK-027`) point to the private archive. Personal data stays out of the repo ([`PRIVACY-RULES.md`](docs/PRIVACY-RULES.md)); the demo family is made up.

## License

MIT, see [`LICENSE`](LICENSE). The bundled fonts (Bricolage Grotesque, Lexend, Inter) are under the SIL Open Font License; their licenses sit next to the font files.

---

Built by **Daniel Duarte**, Senior AI Software Engineer: AI with automation, used only where it's needed. [danielduarte.co](https://danielduarte.co) · [LinkedIn](https://www.linkedin.com/in/danielduartego)
