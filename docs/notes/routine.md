# Routine Quest and Growing Up

The morning routine, unlocks, leave countdown, focus, and Growing Up tips. Moved from CLAUDE.md in TASK-040.

## Routine Quest (Phase 3)

1. **Time zones:** always compute with `effectiveTimeZone(family.timezone)` (`ymd` does it itself). BC is permanent UTC-7 since 2026-03-08; on stale tz data `America/Vancouver` is swapped for `America/Whitehorse`.
2. **Destinations** are per weekday (`settings.destinations`); an old single `destination` string still reads for every day with a leave time (`destinationFor`).
3. Cartoon time opens by itself once per day: `cartoonUnlockedAt` on today's doc, decided only on a server snapshot. Leave warnings at 10/5/1 min and Time to go at leave time run in `Home`.
4. The focus ring follows `:focus` and the `.is-focused` class (`syncFocusClass`), since `:focus` doesn't match while the page itself lacks focus. Focus with `focusElement`, not `el.focus()`.

## Growing Up (TASK-009)

1. `content/development/ages/{3y,4y,5y}` = `{ items: DevelopmentItem[] }` (`id, area: social|language|thinking|movement, kind: tip|activity, title, body, icon`). The source is `functions/scripts/developmentContent.ts`; its test runs `developmentIssues` (≤ 2 sentences, known icon, no medical wording). Never reuse an id.
2. One item per kid per day: `(day number + hash(kidId)) mod n`, so it is stable all day and walks the whole list. The TV rail card and full screen and the admin Kids page use the same `growingUpToday`.
