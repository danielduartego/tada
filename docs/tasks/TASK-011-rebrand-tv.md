# TASK-011: Rebrand: brand foundation and TV screens

Status: done
Deploy: auto
Spec: docs/design/rebrand/ (approved by Daniel 2026-11-26; replaces docs/design/DESIGN.md); Brand.dc.html first

The design files are `.dc.html` artboards from the Claude design canvas. Each is plain HTML with inline styles inside `<x-dc>`; read the markup for exact colours, sizes, radii, SVG paths and copy. To see them, open each in a browser on this Mac (ignore the missing `support.js`; the markup renders as static HTML) and screenshot at its size from `canvas.json`.

## 1. Brand foundation (shared by TV and admin)

- Name and wordmark: lowercase **tada**, tagline "Ready, set, ta-da." Logo mark = the sun peeking over the horizon (SVG in Brand.dc.html), in three variants: on Paper, on Ink, on Sun.
- Tokens (replace the old navy theme everywhere):
  | Name | Hex | Use |
  | --- | --- | --- |
  | Paper | #F4ECDD | main background |
  | Card | #FFFAF0 | cards, tiles |
  | Ink | #1B2140 | text, focus ring, dark buttons |
  | Muted ink | #555A78 | secondary text |
  | Sun | #FFB627 | brand, celebration |
  | Leaf | #17824F | Time to go, done, success |
  | Tomato, Lagoon, Grape, Honey | #E4502F, #0E8F8A, #7650C4, #D99A00 | kid colours |
  Take any other shade (borders, tints, track colours) from the artboards. Check every text pair meets 4.5:1.
- Fonts: **Bricolage Grotesque** 600–800 (names, numbers, headings) and **Lexend** 400–700 (labels and anything a kid is learning to read). Bundle locally as woff2, remove Fredoka and Nunito.
- Icons: keep the one-line-weight, round-end style; add any new icons the artboards use (rocket, TV, speaker, up/down, apple, sun mark).
- Put the brand in `packages/shared` (tokens, logo SVG, icons, Buddy component data) so admin and TV use one source. Replace favicons, app names, page titles, the Fire TV launcher icon and banner (Android `res/` and TV banner 320×180) with the new mark.

## 2. Buddies (new kid identity)

- Every kid has a **buddy**: a shape (arch, squircle, triangle, flower; paths in Brand.dc.html) in the kid's colour, with a face.
- The face is the progress bar: sleepy (0 done), one eye open (halfway), smiling (1 to go), big smile with cheeks (all done). Expressions in Brand.dc.html "The face is the progress bar".
- Data: add `kids/{id}.buddy` (`arch | squircle | triangle | flower`). Migration for existing kids (one-off script, idempotent, also run on emulator seed): assign shapes by order; map old colours to the new palette (coral → Tomato, teal → Lagoon, lilac → Grape, sun → Honey; anything else by order). Update rules validation and tests (`buddy` in the set, `color` one of the four).

## 3. TV screens (match the artboards)

- **Morning home** (Main.dc.html): new layout, buddies with live faces, countdown, cartoon tile ("3 more to go, then 20 min"), weather with "Wear" items, today's events, and the Week and Growing up entries. All data stays live from Firestore as today.
- **Ta-da, cartoons unlocked** (TaDaReveal.dc.html) replaces Cartoon time. Show **Watch** only; the **Play** (Team Quest) button stays hidden until Team Quest ships (behind a `teamQuest` flag, default off).
- **Time to go** (TimeToGo.dc.html).
- **This week** (ThisWeek.dc.html): replaces the old 7-day list, with per-kid colour filters (Theo, Ava, Everyone) as shown.
- **Growing up** (GrowingUp.dc.html).
- Player overlay, pairing, Parent mode, offline banner and "See you tomorrow!": restyle in the new brand (no artboards; follow Brand.dc.html).
- Focus state: Ink outline with offset, as on the artboards' focused buttons and answer tiles. Must be obvious from the couch.
- TeamQuest.dc.html is for TASK-014 later; don't build it now.

## Done when

- `npm run check && npm run build` pass; tests for the buddy face state from progress, the migration mapping, and the new rules.
- No traces of the old theme (navy tokens, Fredoka, Nunito) in `apps/tv`.
- Screenshots of every TV screen at 1920×1080 with seeded data in `docs/reports/TASK-011/`, side by side with the artboard screenshots, plus one from the Firestick.
- Migration run on production (with Daniel's credentials; if blocked, give him the one command).
- Shipped per the README; APK rebuilt and installed (new launcher icon).
