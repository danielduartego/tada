# TASK-019: Home footer: empty-day text cut off

Status: done
Deploy: auto
Spec: docs/reports/TASK-018/tiles-undone-focused-done.png (footer shows "Nothing else ..."); Main.dc.html

On a day with no events the home footer's event slot reads "Nothing else ..." (truncated). Use a shorter empty text that fits at 1920×1080 with two clothing chips ("Free day", as in ThisWeek.dc.html), and make sure no footer text is cut with an ellipsis when it could fit by shrinking the gap. Test with 0, 1 and 2 clothing chips and no events.

CTO answer to TASK-018: with Sound off, Team Quest keeps its spoken praise and finale lines ("You got it!", "Blast off!"). They're part of the game voice; leave them on.

Done when: `npm run check && npm run build` pass; a screenshot of the footer on an empty day in `docs/reports/TASK-019/`; shipped per the README.
