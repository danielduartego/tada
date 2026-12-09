# TASK-022: TaskTracker board at /task-tracker (one ship)

Status: done
Deploy: auto
Spec: Daniel's request 2026-12-07: a very simple, minimalist board (like Trello or Jira) of every task in `docs/tasks/` and its state, for Daniel only, as an experiment

A private page on the admin site, separate from the parent app: own route, own simple look, no app navigation, not linked from anywhere in the app.

## Data

- A script (`npm run tracker:sync`) reads every `docs/tasks/TASK-*.md` and its report (`docs/reports/TASK-NNN.md`, if any) and builds one JSON per task: number, title, status, deploy field, spec line, dates (from git: first commit of the task file, the commit that set it done), the commit hashes named in the report, whether the report has open questions or a Blocked section, and the report's first lines as a summary.
- It writes the result to Firestore `tracker/board` with the Admin SDK (Daniel's ADC).
- Run it as the last step of every ship: add it to the "Ship after every task" steps in `docs/tasks/README.md` and to `.claude/commands/next.md`, after the deploy. Also run it now.
- Rules: `tracker/*` is readable only by a user with the custom claim `tracker: true`; no client writes. Add a one-off script to set that claim on Daniel's account by email (`npm run tracker:grant -- <email>`), run it with his email from the Firebase project's members (ask in the report if unsure). Rules tests for read allowed/denied.
- Nothing about tasks goes into the public JS bundle; the page loads data only after sign-in.

## Page (`/task-tracker` on mytada-admin.web.app)

- Google sign-in (reuse admin auth). Without the claim: "Not available" and nothing else.
- A board with columns: **Postponed, Ready, In progress, Blocked, Done**, each with a count. Cards: "TASK-018" small, the title, a status dot, deploy field, done date. Cards with open questions show a small "?" marker.
- Click a card: a side panel with the summary, spec line, links to the task file and report on GitHub (`https://github.com/danielduartego/tada/blob/main/...`) and to each commit.
- A filter box (text) and a toggle to hide Done. Live: listens to `tracker/board`.
- Name: **TaskTracker** (page title, header, browser tab).
- Look: in the style of openbot.run (checked by the CTO on 2026-12-07), not the tada brand:
  - Dark only. Canvas `#1a1a1a`, frame `#0d0d0d`, cards and columns `#212121`, raised `#242424`, borders `#333335`, white text, secondary text `#96969b`.
  - Inter (variable, bundled locally): headings weight 500 with tight negative letter-spacing (about -0.06em on the big title), body 14–15px.
  - Radius 16px on cards and columns; pill buttons and chips (999px).
  - A glassy sticky top bar (`#262628` at ~96% with a `#ffffff14` hairline border).
  - One soft lilac accent (around `#d0afed`) for focus, the active filter and the In progress column; status dots: Ready blue `#38a8ff`, In progress lilac `#a46cf5`, Blocked pink `#ec4899`, Done green, Postponed grey.
  - Calm and minimal: no shadows except on the open side panel, generous spacing.
- Icon: an **original** little bot face inspired by the feel of OpenBot's mark (a rounded-square head with two pill-shaped eyes and a small antenna, lilac on dark). Draw our own SVG; don't copy OpenBot's logo, name or wordmark. Use it as the favicon of this page and next to "TaskTracker" in the header.
- Works on a laptop first and at phone width (columns scroll sideways).
- This whole mini-project ships in this one task: the page, data sync, claim, rules, icon and the README/`/next` changes, in one ship.

## Done when

- `npm run check && npm run build` pass; tests for the task and report parser (all existing tasks parse, statuses include postponed and blocked) and the rules.
- `tracker:sync` run, board shows TASK-001 to TASK-022 with correct states.
- Screenshot of the board and an open card in `docs/reports/TASK-022/`.
- Shipped per the README.
