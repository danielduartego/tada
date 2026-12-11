# Brand: TV and parent app

The tada rebrand on the TV (TASK-011) and the parent app (TASK-012). Moved from CLAUDE.md in TASK-040.

## Rebrand (TASK-011)

1. Brand data lives in `@tada/shared` `brand.ts`; the TV draws it in `ui/brand.tsx`. Tokens in `tokens.css` mirror `COLORS`/`KID_SHADES`. Fonts: Bricolage Grotesque (variable, opsz) for names, numbers and headings; Lexend for labels.
2. **Kids:** `color` is one of `KID_COLORS` (Tomato, Lagoon, Grape, Honey) and `buddy` one of `BUDDY_SHAPES` (rules enforce both; the test loops over them). The face shows progress: `buddyFace(done, total)` (sleepy, waking, smile with 1 to go, joy).
3. Text contrast is tested in `brand.test.ts`: every pair is ≥ 4.5:1, except white on Tomato/Lagoon tiles, which is only used for large text (≥ 3:1). Honey tiles use Ink text.
4. Home: tiles have two states, to do (plain card) and done (tint + check); the focused to-do tile is filled in the kid's colour and lifted (TASK-018), and focus opens on the first undone task. The focus ring is an 8px Ink outline with an 8px offset (`.focusable:focus`, `.is-focused`).
5. `FLAGS.teamQuest` turns Play on (on since TASK-015).

## Parent app rebrand (TASK-012)

1. Four tabs: **Today, Routine, Calendar, Settings**; Kids, Schedule, Cartoons and games, Family and location and TVs are under Settings. Hash routes are parsed in `lib/routes.ts` (TASK-005's `#/kids` style links still open). Wide screens get the same column, centred, max 480px.
2. **Today** writes `days/{today}` like Parent mode on the TV (`lib/day.ts`): tap a square to check or uncheck, Undo last (the newest completion), Unlock/Lock (`cartoonOverride`, cleared when the rule already agrees: `overrideFor`), Reset today. Parents may write any family day (rules tests cover these writes).
3. `ui/brand.tsx` is identical in the TV and the admin (`brand.test.tsx` checks), and `ui/tokens.css` is a copy of the TV's. The buddy picker's option i is `BUDDY_SHAPES[i]` in `KID_COLORS[i]`.
4. **Voice:** tasks store `audioSeconds` (rules: number 0–11) with `audioUrl`; the Routine row shows "Your voice, 3 s", "Built-in voice" (`VOICE_ICONS`, tested against `assets/audio/prompt-*.m4a`) or "No voice yet".
5. Lists reorder by dragging the handle or with the arrow keys on it (`ui/useReorder.tsx`). Team Quest parts (Edit a kid, Cartoons and games) show with `FLAGS.teamQuest` (on since TASK-015).
