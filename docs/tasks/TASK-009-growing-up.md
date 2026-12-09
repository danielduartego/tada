# TASK-009: Growing Up tips, plus calendar preview in admin

Status: done
Deploy: auto
Spec: docs/SPEC.md "Key design decisions" (development content), Build plan Phase 8 (Growing Up part); docs/design/DESIGN.md

## Growing Up

- Seed `content/development/ages/{3y,4y,5y}` with about 30 short items per age, written in plain English, each: `{id, area: social|language|thinking|movement, kind: tip|activity, title, body (≤ 2 sentences), icon}`. Base the areas on the CDC "Learn the Signs. Act Early." milestone categories; write the text ourselves, no copied text; no medical or diagnostic claims ("Talk to your doctor if…" is fine as a closing line on milestone items only).
- A deploy script (`npm run seed:content`) writes them to production with the Admin SDK; idempotent. Rules already make content read-only.
- TV: a "Growing Up" card reachable from the home screen (in the right rail below Today, or replacing Today outside the morning window, whichever fits DESIGN.md best). Shows one item per kid per day, chosen deterministically from the day and kid id so it's stable all day, matched to age from birthday. Full-screen view on OK with both kids' items.
- Admin: a read-only "Growing Up" section showing today's items, so parents see them on the phone too.

## Calendar follow-ups (CTO answers to TASK-008)

- Tagging stays name-only; no name means both kids.
- Admin calendar section lists the next 7 days of synced events with their kid tags and icons, so parents can check tagging from the phone.

Done when: `npm run check && npm run build` pass with tests for age matching, deterministic daily pick and content shape validation; screenshots in `docs/reports/TASK-009/`; content seeded to production; shipped per the README.
