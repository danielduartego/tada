# TASK-037: Portfolio-ready README

Status: in-progress
Deploy: none
Spec: Daniel will share https://github.com/danielduartego/tada in job applications. A reviewer gives it about 60 seconds.

Rewrite `README.md` so the first screen sells the story and every claim links to proof in the repo. No personal data (PRIVACY-RULES).

1. **Top:** one line, "A family TV app built by AI agents, shipped through human-approved guardrails.", then a hero image: a 1920×1080 screenshot of the TV home and a phone screenshot of the admin side by side, from seeded emulator data (`docs/readme/`).
2. **How it's built** (short): the pipeline in 6 steps (task → locked agent → tests first → PR → gates → human approval → keyless deploy), with an image `docs/readme/pipeline.png` (render the diagram described in `docs/security/AGENT-POLICY.md` and this list; dark, gold accent, clean; no names).
3. **Proof table**, each row a link: agent allowlist (`.claude/settings.json`, `AGENT-POLICY.md`), tests-first check, dependency gate, CODEOWNERS + `RISK-PATHS.md`, second-model review workflow, baseline scan (`BASELINE-2026-12.md`), live metrics (`METRICS-REPORT.md`), and one example PR that shows tests-first and a caught issue (#20).
4. **Numbers so far** from `METRICS-REPORT.md` (AI PRs merged, catches per layer, flaky runs, Dependabot fixes merged), with the date and "4-week measurement in progress".
5. **Product features** as a short list with 3–4 small screenshots (routine, Ta-da, Team Quest, Talk page).
6. Keep "Run it", tech stack line (React, TypeScript, Firebase, Capacitor/Fire TV, ElevenLabs, GitHub Actions), Repo history, License.
7. Remove the outdated "being added in public" line; everything it promised is live.
8. Also set the GitHub repo description and topics with `gh` if the bot's token allows it; otherwise list the exact text for Daniel in the report.

## Make it Daniel's flagship portfolio (CTO, 2026-12-10)

This is Daniel's main shareable portfolio. It must look as good as it reads, on desktop and on the GitHub mobile app.

**Title and first screen**
- H1: `tada` with the sun mark, then the tagline in bold: **"AI-built software a business can trust."** and under it one plain line: "A family TV app written by AI agents, shipped only through tests, scanners and human approval."
- A row of real badges (CI, CodeQL, License MIT, Node 24), all linking to their source. No vanity badges.
- Hero: a polished composite image (`docs/readme/hero.png`, 1600 wide): the TV home screen inside a simple TV frame and the parent app inside a phone frame, on the tada Paper background with soft shadow. Seeded data only. Optimise the PNG (under 600 KB).
- A short demo GIF or MP4 (`docs/readme/demo.gif`, under 8 MB, ~15 s): finishing tasks with the remote → Ta-da → Watch/Play. Recorded from the emulator build at 1920×1080, scaled down.

**How it's built**
- Render `docs/readme/source/pipeline.html` (the CTO's approved diagram, black and gold) to `docs/readme/pipeline.png` at 1920×1080 with Playwright, with the Poppins font loaded. Keep it as is; only fix wording if a fact changed.
- Then the 6 steps as a compact numbered list.

**Proof, numbers, features** as already listed above: a clean table, the numbers in a small table with the date, features with 3–4 screenshots in a 2×2 grid (HTML `<table>` or `<p align>` so they line up on GitHub).

**Polish**
- Consistent screenshots: same size and corner radius, no personal data, no dev banners or emulator warnings visible.
- Section headings short; no walls of text; every section scannable in 5 seconds.
- A short "About the builder" line at the end: "Built by Daniel Duarte, Senior AI Software Engineer: AI with automation, used only where it's needed." with links to danielduarte.co and LinkedIn (linkedin.com/in/danielduartego).
- `docs/readme/social-preview.png` (1280×640) for GitHub's social card: sun mark, `tada`, the tagline, dark background with gold accent. Setting it is manual: list the steps for Daniel (Settings › General › Social preview).
- Repo description: "AI-built software a business can trust: a family TV app written by AI agents, shipped through tests, scanners and human approval." Topics: ai-agents, claude-code, ai-governance, devsecops, firebase, react, typescript, fire-tv, github-actions, supply-chain-security.
- Check the README on GitHub's rendering (desktop and narrow width) before opening the PR; include screenshots of the rendered README in the report.

Done when: README renders well on GitHub (check images load), links all resolve, opened as a PR (`no-tests` label from Daniel: docs only).
