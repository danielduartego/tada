# TASK-027: Tip for a slow Firestick

Status: done
Deploy: auto
Spec: CTO answer to TASK-026 (2026-12-08)

Fire OS keeps YouTube and Netflix in memory and apps can't close them, so the player now recovers by itself; parents only need a hint.

- Admin, Settings › TVs: under each TV, a short tip: "Cartoons stuttering? Close YouTube and Netflix on the TV first (Settings › Applications › Manage installed applications › Force stop), or restart the TV stick." No tip on the TV screens for the kids.
- If the TV reports more than 3 stall recoveries in 5 minutes, write `devices/{id}.lastSlowAt`; the admin shows the tip highlighted ("Your TV was slow this morning") until the next smooth day.

Done when: `npm run check && npm run build` pass; screenshot of the TVs page with the tip in `docs/reports/TASK-027/`; shipped per the README.
