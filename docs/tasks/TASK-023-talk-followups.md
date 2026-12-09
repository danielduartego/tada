# TASK-023: Talk page follow-ups

Status: done
Deploy: auto
Spec: CTO answers to TASK-021 (2026-12-07)

- **Daily cap:** `answerByVoice` refuses after 300 voice answers per family per day (family timezone), with "Voice answers are done for today, use the remote" on the phone and TV. Count in a small daily doc; log seconds of audio sent. Tests for the cap and the day rollover.
- **Judged result on the phone:** after the TV judges an answer, it writes the outcome to the live game doc; the Talk page then shows "✓ Right!" (Leaf) or "Try again" (Tomato) for 2 s, then returns to idle. Rules: the TV may write only that outcome field. Tests.

- **TaskTracker "?" marker (CTO answer to TASK-022):** the CTO answers every report's questions in `docs/STATUS.md` before writing the next task. So show "?" only on the most recent done task that has questions, and on blocked tasks; never on older done tasks. No STATUS.md parsing.

Done when: `npm run check && npm run build` pass; screenshots of both states in `docs/reports/TASK-023/`; shipped per the README.
