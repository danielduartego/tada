# TASK-027: Tip for a slow Firestick

Status: done. Settings › TVs now shows parents how to free the stick's memory under each TV. After a morning when the TV struggled, the tip is highlighted: "Your TV was slow this morning". The kids' TV screens show nothing new.

## What changed

**The tip** (`@tada/shared` `slowTv.ts`, `SLOW_TV_TIP`): "Cartoons stuttering? Close YouTube and Netflix on the TV first (Settings › Applications › Manage installed applications › Force stop), or restart the TV stick." It shows in small grey text under every TV in Settings › TVs (`pages/Devices.tsx`).

**The TV reports how it went:**
- The player session (`lib/playerSession.ts`) keeps the time of each stall recovery step (play again, reload, skip; TASK-026).
- **More than 3 within 5 minutes** (`isSlowBurst`): `reportSlow()`, once per session. The TV writes `devices/{id}.lastSlowAt` (`apps/tv/src/lib/slowTv.ts`).
- A session that played **at least 5 minutes with no burst**: `reportSmooth()` on close, which writes `lastSmoothAt`, at most once a day (pref `tada.smooth.<day>`).

**Highlighted until a later smooth day** (`slowNotice`):
- The tip turns into a light Sun box with an edge, headed by the wording below.
- It stays until a smooth session on a *later* day than the slow one. A calm session the same afternoon doesn't hide that morning's warning.
- Days are counted in the family's time zone.

| When the TV was slow | Heading |
| --- | --- |
| Today, before noon | "Your TV was slow this morning" |
| Today, after noon | "Your TV was slow today" |
| Yesterday | "Your TV was slow yesterday" |
| Within the week | "Your TV was slow on Monday" |
| Older | "Your TV was slow on Dec 9" |

**Rules:**
- A linked TV may update its own `devices/{id}` doc, but only `lastSlowAt` and `lastSmoothAt`, each equal to the server's time.
- Other fields, other TVs and unlinked TVs are refused.
- Parents still may only unlink.

**Docs:** a CLAUDE.md section "Slow Firestick tip (TASK-027)".

## Tests and build

`npm run check && npm run build` pass:

| Suite                        | Tests | New                                                                                                                                                                                              |
| ---------------------------- | ----- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Unit                         | 606   | 7:<br>- the burst rule (more than 3, within 5 min);<br>- the wording in the family zone (this morning, today, yesterday, a weekday, a date, past midnight UTC);<br>- only a later smooth day clears it;<br>- the tip text;<br>- the session reports slow once and never smooth after;<br>- smooth only after ≥ 5 min of play |
| Firestore rules              | 63    | 1: a TV may set only `lastSlowAt`/`lastSmoothAt`, to the server's time, on its own linked doc; nothing else; parents can't                                                                         |
| Storage rules                | 11    | none                                                                                                                                                                                             |
| Functions (on the emulators) | 53    | none                                                                                                                                                                                             |

`no-secrets` is clean.

**Browser check** (emulators, a 390 px phone): two TVs, the living room slow at 7:20 this morning.
- The living room's tip showed highlighted with "Your TV was slow this morning."; the bedroom's showed plain.
- After a smooth report on the same day, the highlight stayed, as intended.
- No console errors.

Screenshot: `docs/reports/TASK-027/admin-tvs-slow.png`.

![TVs](TASK-027/admin-tvs-slow.png)

## Decisions

- **The smooth report is its own field** (`lastSmoothAt`), so "until the next smooth day" is exact: the admin compares the two days. It is written once a day at most and only after 5 minutes of real playing, so a short peek at cartoons doesn't count as smooth.
- **No tip on the TV:** the kids never see it, as the task says.

## Questions for the CTO

None.

## Shipped (2026-12-08)

- **Pushed:** 3b369df to `main` (code in f8a5a87).
- **Deploy (auto):** `firestore/`, `apps/tv/`, `apps/admin/` and `packages/shared/` changed. The shared code (`slowTv.ts`, the `Device` fields) isn't in the functions bundle, so I deployed no functions.
  - `npm run deploy:rules` (63 rules and 11 Storage tests): Firestore rules (the TV's `lastSlowAt`/`lastSmoothAt`) and Storage rules released.
  - `npm run deploy:tv` (606 unit tests, build): https://mytada-tv.web.app, release complete. The Firestick gets it the next time tada starts.
  - `npm run deploy:admin` (606 unit tests, build): https://mytada-admin.web.app, release complete (Settings › TVs).
- **TaskTracker:** `npm run tracker:sync` ran after this report's last commit.
