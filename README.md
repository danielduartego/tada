# tada

A family TV dashboard. On the living-room TV (Fire TV), kids work through their morning routine, unlock cartoons when they're done, and see a countdown to leaving the house, the weather, their calendar and a daily "Growing Up" tip. Parents run everything from a phone-friendly admin.

## Built by AI, with guardrails

1. Every line of code here was written by Claude Code, working from task files a Claude "CTO" writes with the founder (`docs/tasks/`).
2. Each task ends with a written report: what changed, test results and open questions (`docs/reports/`).
3. Nothing ships unless lint, type checks, unit tests, Firestore and Storage rules tests and emulator tests all pass (`npm run check`).
4. Security rules keep each family's data under `families/{familyId}`, and every rule change comes with a matching rules test.
5. Personal data stays out of the repo (`docs/PRIVACY-RULES.md`). Scanners, CI and review gates are being added in public, task by task.

## Run it

Needs Node 24 LTS, 24.12 or newer (`.nvmrc`), Java 21 for the emulators, and the Firebase CLI (`npm i -g firebase-tools`).

```sh
npm install
cp apps/tv/.env.example apps/tv/.env.local        # VITE_USE_EMULATORS=true is enough locally
cp apps/admin/.env.example apps/admin/.env.local
npm run dev        # emulators (project demo-tada) + TV on :5173 + admin on :5174
npm run seed       # in another terminal: a demo family (Theo and Ava)
npm run check      # lint, typecheck, unit, rules and functions tests
```

The TV app is a fixed 1920×1080 React app driven by the arrow keys (a D-pad). Open http://localhost:5173 in a desktop browser and use the arrow keys and Enter.

More: `docs/SPEC.md` (product and architecture) and `CLAUDE.md` (how the code is organised and the decisions behind it).

## Repo history

This public repo starts from a single cleaned commit. Commit hashes in older reports (`docs/reports/TASK-001` to `TASK-027`) point to the private archive.

## License

MIT, see `LICENSE`. The bundled fonts (Bricolage Grotesque, Lexend, Inter) are under the SIL Open Font License; their licenses sit next to the font files.
