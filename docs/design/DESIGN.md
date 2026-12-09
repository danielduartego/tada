# TaDa TV design (approved 2026-11-10)

> **Replaced** on 2026-11-26 by the tada rebrand in [rebrand/](rebrand/) (Brand.dc.html first). Kept for history only.

Source: the "TaDa TV Design" canvas in Claude (3 artboards, 1920×1080): Morning home, Cartoon time unlocked, Time to go. This file is the implementation reference.

## Look

Dark, calm background for the living room, one bright color per kid, big rounded shapes, and icons everywhere (the kids are 3 and 5 and don't read yet). No emoji: every icon is an inline stroke SVG from the icon set below.

## Tokens

| Token | Value | Use |
| --- | --- | --- |
| `bg` | `#15133A` | page background |
| `card` | `#24215A` | cards, pills |
| `tile` | `#2F2B6E` | undone task tiles, chips |
| `tileDeep` | `#1D1A4A` | locked cartoon tile |
| `line` | `#3A3675` | dividers, empty progress |
| `dash` | `#4C4796` | dashed border of locked tile |
| `text` | `#FFFFFF` | main text |
| `muted` | `#B9B6E8` | secondary text (passes 4.5:1 on `card`) |
| `sun` | `#FFD166` | brand, focus glow, cartoon progress, Watch button |
| `go` | `#6EE7A0` | check marks, countdown bar, Time to go |
| `warn` | `#FFB347` | countdown under 15 min |
| `late` | `#FF6B6B` | countdown under 5 min |
| `weather` | `#2F5D9E` / `#CFE6FF` | weather icon box / icon |
| kid colors | `#FF8F70` coral, `#3FD0C9` teal, `#B79CFF` lilac, `#FFD166` sun | `kids/{id}.color`; done tiles use kid color with `bg` text |

Radii: page cards 36, tiles 28, chips 999 (pill), icon boxes 18–32. Spacing: page padding 44/48 (home), 64 (full screens); gaps 18 (tiles), 28 (sections), 32 (kid columns).

## Type

- Display: **Fredoka** 600/700 (logo, clock, headings, big numbers).
- Body: **Nunito** 700/800.
- Bundle both fonts locally (woff2 in `apps/tv/src/assets/fonts`), since the Firestick may be slow or offline.
- Sizes at 1920×1080: logo 52, clock 76, kid name 38, tile label 28, card heading 36, body 24–26, small 20 (never below 20 on TV). Full-screen title 160–168, subtitle 52–56.

## Icon set (24×24 viewBox, stroke `currentColor`, round caps and joins)

Make `apps/tv/src/ui/Icon.tsx` with `name` prop; task `icon` keys in Firestore map to these.

| Key | Path `d` |
| --- | --- |
| potty | `M7 3h6v7H7zM4 10h16a6 6 0 0 1-6 6h-4a6 6 0 0 1-6-6zM9 16l-1 5h8l-1-5` |
| dress | `M8 3L3 6l2 4 3-1v12h8V9l3 1 2-4-5-3a4 4 0 0 1-8 0z` |
| breakfast | `M3 11h18a9 9 0 0 1-18 0zM7 21h10M10 7c0-2 4-2 4-4` |
| teeth | `M4 20L15 9M13 7l4 4M14 4l6 6 1.5-1.5-6-6z` |
| hair | `M3 8h18v4H3zM6 12v6M10 12v6M14 12v6M18 12v6` |
| shoes | `M3 17V8l4 1 3 3 7 1a4 4 0 0 1 4 4H3zM3 20h18` |
| backpack | `M6 8a6 6 0 0 1 12 0v12a1 1 0 0 1-1 1H7a1 1 0 0 1-1-1zM9 21v-6h6v6M9 8h6` |
| raincoat | `M8 3h8l4 5-2 2v11H6V10L4 8zM12 3v18` |
| boots | `M7 3h5v10l6 3a2 2 0 0 1 2 2v3H7z` |
| hat | `M5 15a7 7 0 0 1 14 0zM3 15h18v3H3z` |
| rain | `M7 15a5 5 0 1 1 1-9.9A6 6 0 0 1 19 8a4 4 0 0 1-1 7H7zM8 18l-1 3M12 18l-1 3M16 18l-1 3` |
| check | `M5 12l5 5 9-10` |
| lock | rect `x5 y11 w14 h10 rx2.5` + `M8 11V7a4 4 0 0 1 8 0v4` |
| clock | circle `cx12 cy13 r8` + `M12 9v4l3 2M9 2h6` |
| door | `M5 21V4a1 1 0 0 1 1-1h9v18M15 3l4 2v16H3M11 12h.01` |
| music (dance) | `M9 18V5l11-2v13M9 18a3 3 0 1 1-3-3 3 3 0 0 1 3 3zM20 16a3 3 0 1 1-3-3 3 3 0 0 1 3 3z` |
| book (library) | `M4 5a2 2 0 0 1 2-2h12v16H6a2 2 0 0 0-2 2zM4 21V5M8 7h6` |
| star (filled) | `M12 2l2.9 6.3 6.9.7-5.2 4.6 1.5 6.8L12 17l-6.1 3.4 1.5-6.8L2.2 9l6.9-.7z` |
| play (filled) | `M7 4.5v15l12.5-7.5z` |

Add sun, cloud, snow and thermometer icons in the same style for the weather card.

## Screen 1: Morning home

- **Top bar (112 tall):** logo square (`sun`, star icon) + "TaDa!" + "Good morning!"; big clock + date; countdown card 560 wide ("Leave in 18 min", destination and time on the right, 22px bar: `go`, then `warn` under 15 min, `late` under 5).
- **Kid columns (left area 1272 wide):** one `card` per kid, side by side, equal width. Header: 76px avatar circle in kid color with initial, name, "Age N", star pill "3 of 4" in kid color. Tasks in a 2-column grid of 178px-tall tiles (icon 68 + label 28).
  - Undone: `tile` background, white.
  - Done: kid color background, `bg` text, check badge (40px `bg` circle with `go` check) top right.
  - Focused: 6px white border, 8px `sun` glow at 45%, scale 1.04.
  - 3 or 4 kids: columns shrink, tiles stay at least 200px wide.
- **Cartoon tile (fills rest of left area):** locked state is `tileDeep` with 4px dashed `dash` border; lock icon box; "Finish your tasks to unlock cartoons!"; `sun` progress bar with "5 of 8 done"; minutes box on the right.
- **Right rail (504 wide):** Weather card (112px icon box, temperature 72, condition, "High · Low · rain %"; divider; "WHAT TO WEAR" with one row per kid: kid color dot + clothing chips). Today card (event rows: 60px icon box in the kid's color, or `sun` for both kids, title, kid name, time; "Next 7 days ›"; a "Tomorrow:" line at the bottom).

## Screen 2: Cartoon time unlocked (full screen)

Shown once when the unlock rule is met. Kid avatars (120px) with `go` rings; "TaDa!" in `sun` at 168; "Everyone's ready. Cartoon time!"; a focused pill button "Watch" (play icon, `sun` background, 10px glow) and a minutes box; a leave-time pill at the bottom. Decorative confetti shapes (stars and dots in kid colors) are behind the content and `aria-hidden`. OK on Watch opens the player (Phase 4); Back returns to home.

## Screen 3: Time to go (full screen)

Shown at leave time from any screen, and it stops cartoons. A 180px `go` door-icon box with a glow; "Time to go!" in `go` at 160; "<destination> starts at <time>. Let's go, team!"; "BEFORE THE DOOR" checklist chips: Shoes, Backpack, plus the weather card's clothing for today (raincoat, boots, hat); kid avatars and "Have a great day! Cartoons are done for now." OK or 10 minutes returns to the home screen in daytime layout.

## Team Quest screens (as built, TASK-014; on the rebrand)

These follow the rebrand (`rebrand/TeamQuest.dc.html`, `TaDaReveal.dc.html`, `Brand.dc.html`), not the v1 look above. Reference screenshots: [docs/reports/TASK-014/](../reports/TASK-014/) (TV) and [docs/reports/TASK-015/](../reports/TASK-015/) (admin).

- **Tokens added** (`tokens.css`, TV and admin): the eight game colours `--g-red #e0312a`, `--g-orange #f47b20`, `--g-yellow #ffcc1f`, `--g-green #2e9e4f`, `--g-blue #2a6fdb`, `--g-purple #7650c4`, `--g-pink #f472b6`, `--g-brown #8b5a2b` (plus `--g-leaf-vein`). Red and orange never appear in the same colour question.
- **Turn:** Paper background with a 28px inset border in the kid's colour; header with a 124px buddy, the name (Bricolage 76/800) and "Your turn" in the kid's text colour; a "Hear it again" pill (↕ and speaker); the question at 92/800; the stem (group to count, pattern row ending in a dashed "?" slot); answer cards 420×400 (380 wide with four cards; 270 tall under a stem), Card colour with a 4px Line edge, radius 48, lifted 8px on focus with the Ink ring. Glyphs are Bricolage 200/800.
- **Feedback:** right = the card pops (scale 1.12) with a kid-colour edge; wrong = a 0.5 s wobble, then the card stays at 22% opacity and can't be focused.
- **Goal strip:** 112px tall pill in Track, a 72px Ink rocket disc, one 44px fuel cell per step (Line when empty, the earning kid's colour when filled), a 72px Sun star disc.
- **Who's playing:** 320×380 buddy toggle cards (kid-colour edge and check when on). There is no Pass the remote screen (TASK-018: one remote); the next turn's header shows the next kid.
- **Finale:** Ink background, the rocket icon in Sun launching (CSS, 3.4 s after 0.4 s) with a flickering flame, "Blast off!" in Sun at 200/800, "Great teamwork!", every player's buddy, and Card pills Done / Play again / Watch; on Ink screens the focus ring is Sun.
- **Drawings:** flat SVGs with a 3px Ink edge: circle, square, triangle, star, heart, rectangle, oval, diamond; counting objects apple, ball, fish, leaf, star, heart (each in its own colour); the size bar. Groups up to 5 use dice spots; larger ones rows of five.
