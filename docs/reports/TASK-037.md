# TASK-037: Portfolio-ready README

Status: in-review. The README is rewritten as Daniel's portfolio page. It covers the story, the pipeline, proof links, live numbers and the product, with images made only from seeded emulator data. I checked it as GitHub renders it, at desktop and phone width. The repo description, topics and social card need Daniel: the bot has no admin rights (steps below).

## What changed

**`README.md`**, top to bottom:
1. **Title:** `# tada` with the sun mark, then the tagline **"AI-built software a business can trust."** and the plain line.
2. **Badges:** CI, CodeQL (default setup), License MIT and Node 24 LTS, each linking to its source (the workflow, code scanning, `LICENSE`, `.nvmrc`).
3. **Hero** (`docs/readme/hero.png`): the TV home in a TV frame and the parent app's Today in a phone frame, on the tada Paper background, 1600 × 860.
4. **How it's built:** the CTO's diagram rendered to `docs/readme/pipeline.png`, then the 6 steps.
5. **Proof:** a table of 9 claims, each with links to the file that proves it, ending with PR #20 as the real example.
6. **Numbers so far** (from `METRICS-REPORT.md`, refreshed in this PR), "As of 2026-12-10. 4-week measurement in progress (2026-12-10 to 2027-01-07)":
   - 6 AI PRs merged;
   - caught: 1 by CodeQL, 1 by the second-model review;
   - 3 PRs held by the dependency gate until approved;
   - 5 Dependabot fixes merged;
   - 0% needing human changes;
   - 1 flaky run;
   - median 0.2 h from PR to merge.
7. **What the app does:**
   - the demo GIF;
   - a 2×2 grid as an HTML table: Morning routine, Ta-da, Team Quest, Talk;
   - one "Also" line and the stack line.
8. **Unchanged:** Run it, Repo history (now with links) and License.
9. **About the builder** at the end, with danielduarte.co and LinkedIn.
10. **Removed:** the "being added in public" line.

**Images** in `docs/readme/`:

| File | Size | Notes |
| --- | --- | --- |
| `hero.png` | 1600 × 860, 97 KB | composite (PIL): TV with bezel and stand, phone, soft shadows |
| `demo.gif` | 800 wide, 15 s, 12 fps, 2.0 MB | finishing the last 3 tasks with OK → Ta-da → Play → Team Quest |
| `pipeline.png` | 1920 × 1080, 103 KB | `docs/readme/source/pipeline.html`, unchanged, Poppins loaded |
| `social-preview.png` | 1280 × 640, 17 KB | dark, gold accent, sun mark, `tada`, the tagline |
| `features/*.png` | 800 × 450 each, same 24 px radius | routine, Ta-da, Team Quest, Talk |

**How they were made:**
- **Data:** everything comes from the emulators and the seed (Theo and Ava). The parent is a made-up emulator account (`parent@example.com`), and the TV was paired with it through the real pairing flow.
- **Clocks:** the TV's clock was set to 7:15 am with `?now=`, and the admin's with Playwright's clock.
- **Hidden:** the admin's "Emulators (demo-tada)" dev line.
- **Tools:**
  - Playwright 1.49 with the installed Chrome, in a scratch folder outside the repo, so no new dependency;
  - ffmpeg for the GIF;
  - Pillow for the composite and the tiles.
- **The diagram:** all its claims still hold, so it wasn't changed.

**Test** (`functions/scripts/readme.test.ts`). It checks that:
- the first screen has the name, the tagline and the line;
- the badges are there;
- every relative link and image resolves to a file;
- the proof links are present;
- the image sizes match: hero 1600 wide and under 600 KB, pipeline 1920 × 1080, social card 1280 × 640, GIF under 8 MB;
- the old line is gone.

**Also:** `docs/security/METRICS-REPORT.md` is refreshed (14 settled PRs). The CTO's notes, including `docs/readme/source/pipeline.html`, are commit a939f4b.

## Checked on GitHub

Rendered from this branch on github.com:
- **Desktop (1280 px):** all 13 images load. Screenshot: `docs/reports/TASK-037/readme-desktop.png`.
- **Narrow (400 px, phone width):** all 13 images load. The proof table wraps but stays readable. Screenshot: `docs/reports/TASK-037/readme-narrow.png`.
- **External links:** PR #20, danielduarte.co, the CI workflow and all four badge images answer 200. LinkedIn answers 999, its usual refusal for automated requests; the URL is the one the task gives.
- **One change after the first render:** the demo GIF opened on the same home screen as the hero right above it. I moved it to the top of "What the app does".

![README on GitHub, desktop](TASK-037/readme-desktop.png)

![README on GitHub, narrow](TASK-037/readme-narrow.png)

## Tests first

**b2483f7** `test: TASK-037 …`: only the test. All 6 failed against the old README:
- the tagline missing;
- no badges;
- "expected 0 to be greater than 10" relative links;
- no proof links;
- no images;
- the old line still there.

**069277d** (the README and images): all pass. This PR has a test, so it doesn't need the `no-tests` label.

## Tests and build

`npm run check && npm run build` pass on Node 24.24.0: 689 unit, 63 Firestore rules, 11 Storage rules and 53 functions tests. `format:check` is clean.

## Deploys after merge

Nothing: README, docs, images and a test.

## Daniel's steps (the bot can't change repo settings)

1. **Description:** Settings › General (or the ⚙ next to About on the repo page), or run:
   `gh repo edit danielduartego/tada --description "AI-built software a business can trust: a family TV app written by AI agents, shipped through tests, scanners and human approval."`
2. **Topics:**
   `gh repo edit danielduartego/tada --add-topic ai-agents,claude-code,ai-governance,devsecops,firebase,react,typescript,fire-tv,github-actions,supply-chain-security`
3. **Social preview:** Settings › General › Social preview › Edit › Upload an image, and choose `docs/readme/social-preview.png` (1280 × 640) from your checkout after the merge.
4. Review the README on the PR's branch, then merge.

## Decisions

- **The numbers table words the dependency gate as "PRs held until the owner approved: 3", not "issues caught".** The report's "Caught: dependency gate 1" comes from #22:
  - `deps` failed on its first commit;
  - after a later commit, it passed only because Daniel added `deps-approved`;
  - the TASK-034 rule reads "passed on a later commit" as a catch.

  It was the gate working, not a bug caught, so the README doesn't call it one (question below).
- **Playwright from a scratch folder,** using the installed Chrome. That avoids a dev dependency only used to make pictures. The capture scripts aren't in the repo; the "How they were made" notes above describe them.
- **The demo GIF sits under "What the app does"**, not on the first screen. The hero already shows that screen.

## Checks on this PR (#24)

- **Green:** CI (all six jobs), tests-first, `deps` and CodeQL.
- **The AI review ran but posted nothing.**
  - It finished successfully: 9 turns, about $0.23, no permission denied.
  - It left no comment and no inline note. The only comment on #24 is the dependency gate's.
  - Its prompt says to post even when there are no findings, so this is a miss on the reviewer's side.
  - Daniel can add the `ai-review` label to run it again.

## Questions for the CTO

1. The catch rule counts a `deps` failure as "caught" when it passes on a later commit, even if what made it pass was Daniel's `deps-approved` label (#22). Should the rule also treat a pass that follows the label being added as `approved`? It would read the label's time from the issue events, as the gate already does.
2. The second-model review on #24 succeeded without posting anything. Should the workflow fail when the run ends with no comment, so a silent review shows as red instead of green?
