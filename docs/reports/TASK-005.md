# TASK-005 report: Admin: kids, routine, schedule, cartoons and location

Status: done

## What changed

**Shell** (`apps/admin/src/App.tsx`, `styles.css`)
- The TaDa look: dark navy, Fredoka headings and Nunito body, bundled locally like the TV's fonts, with rounded cards.
- Body text is at least 16px, inputs are 17px (so iOS doesn't zoom), and touch targets are at least 44px.
- Phones get a bottom tab bar (Kids, Routine, Schedule, Cartoons, Family, TVs). From 900px wide, a side menu shows the family name. Tabs are hash routes (`#/routine`), so a reload or Back keeps the page.
- Auto-save: every page passes its write to `useSave()`. A toast shows "Saving…", "Saved", or the error, with friendly text for permission-denied and offline.
- First run opens on Kids with "Add your first kid".
- The old "come in a later update" text is gone.

**Pages** (`apps/admin/src/pages/`)
- **Kids:**
  - The list shows a colour-and-initial avatar, the name and the age.
  - Tap a kid to edit their name (saves on blur or Enter), birthday (date picker) and colour (the 4 DESIGN.md colours; a new kid gets the next unused one).
  - ↑/↓ reorders.
  - Delete confirms with "Today's progress for X is removed too". It runs one batch that deletes the kid and removes `kids.{id}` from today's day doc, if that doc exists.
- **Routine:**
  - Each row shows the icon, the label, an on/off switch (`active`) and ↑/↓.
  - The editor has the label (24 characters max), an icon picker over `TASK_ICONS`, and delete with a confirm.
  - Shows the built-in voice hint, and "Little kids do best with 4 to 6 tasks." above 6 active tasks.
  - A new task defaults to the first unused icon.
- **Schedule:**
  - One row per weekday: an on/off switch, the leave time and "Going to".
  - Morning window start and end.
  - A "Copy Monday to all weekdays" button.
  - Writes `settings.leaveTimes` and `settings.destinations` as whole maps. Turning a day off removes it from both.
  - A family that never set destinations sees "School" on weekdays, and new families now get Mon–Fri "School" (`DEFAULT_FAMILY_SETTINGS`).
- **Cartoons:**
  - Minutes per day: 5 to 60, step 5.
  - The unlock rule's wording follows the kids: "When both kids finish" / "When each kid finishes", "When all kids finish" for 3 or more, and the kid's name for 1.
  - Videos: paste a link or ID and see the `mqdefault` thumbnail. The title is editable (it starts as "Video N"). ↑/↓ and remove. Bad links and duplicates get a friendly message.
- **Family:**
  - Name (saves on blur) and the timezone picker.
  - Location through Open-Meteo geocoding, saved as `{lat, lon, label}` with a label like "Kingston, ON" (Canadian provinces and US states are abbreviated).
  - The signed-in email and Sign out.
- **TVs:** the existing pair, list and unlink page.

**Shared icons**
- The icon set is now data in `packages/shared/src/icons.ts`. The TV's and the admin's `ui/Icon.tsx` are the same small component.
- A parity test renders both for every icon and every task key and requires identical markup.
- New `home` and `tv` icons are used for the tabs.
- `KID_COLORS` moved to `@tada/shared`; the TV's `KID_PALETTE` now points to it.

**Rules** (`firestore/firestore.rules`, with tests)
- Kids: `name` is a 1–30 character string and `color` is a hex colour.
- Tasks: `label` is a 1–24 character string and `icon` is in the `TASK_ICONS` list.
- Videos: `youtubeId` matches `^[A-Za-z0-9_-]{11}$`.
- Family updates: `settings.cartoonMinutes` is an int from 5 to 60.
- Deletes are unchanged, and TVs still can't write any of these.
- The rules list of icons is hand-copied, but the rules test loops over `TASK_ICONS`, so a new shared icon without a rules update fails the test.

**Seed:** video placeholders are now valid 11-character ids (`REPLACEME01`…).

## Tests and build

- `npm run check && npm run build` pass: 118 unit, 31 Firestore rules (+4), 1 Storage, 18 functions emulator.
- New unit tests:
  - YouTube parsing: bare ids; watch, m. and music. hosts; youtu.be; shorts, embed and live; a video inside a playlist; a playlist-only link; junk.
  - Icon parity, TV vs admin.
  - Schedule writers: day off removes it from both maps, day on gets Monday's time and School on weekdays, copy Monday, an off Monday, the old string, the School default, blank and long destinations.
  - Ordering (last + 1, move), kid colour picking, unlock wording, place labels and the region hint.
- New rules tests: kid name and colour, task label and icon (looping over every `TASK_ICONS` key), YouTube id, cartoon minutes, and that TVs can't write valid-shaped kids, tasks, videos or minutes.
- **Browser run on the emulators.** The admin ran at 390×844 (then 1280×800), with the TV in another tab:
  - Signed in with the Auth emulator's Google, created "The Testers", and landed on Kids with "Add your first kid". Paired the TV from TVs, and the TV showed "Add kids in the admin".
  - **Kids:** added Theo and Ava. Both appeared on the TV within about 0.6 s, in coral and teal. Moving Ava up and back reordered the TV live. Added Temp, deleted it (the confirm text was right), and the TV dropped it.
  - **Routine:** added Potty, Get dressed, Breakfast and Brush teeth with their icons, and the TV showed 4 tiles per kid. Switching Breakfast off hid it on the TV, and switching it on brought it back.
  - **Schedule:** the new family showed Mon–Fri on with "School". Turned Wednesday off, set Monday to 08:05 and "Daycare", then Copy Monday. Firestore had Mon–Fri at 08:05 with "Daycare".
  - **Cartoons:** set 30 minutes and the TV's tile showed 30. A Vimeo link got the friendly error. A youtu.be link and a watch link with `&list=` added 2 videos with thumbnails.
  - **Family:** searched "Kingston, ON" on the real Open-Meteo, picked it, and the TV's weather card showed "Kingston, ON".

## Screenshots (phone, 390×844 unless noted)

- [Kids, empty family](TASK-005/0-kids-empty.png)
- [Kids, editing Theo](TASK-005/1-kids.png)
- [Routine](TASK-005/2-routine.png)
- [Schedule](TASK-005/3-schedule.png)
- [Cartoons](TASK-005/4-cartoons.png)
- Family (screenshot not published: real family data)
- [TVs](TASK-005/6-tvs.png)
- [Laptop, side menu (1280×800)](TASK-005/7-laptop-kids.png)
- TV after setup (screenshot not published: real family data)

## Decisions

- **City search asks Open-Meteo for 20 results, not 5.** Its ranking puts Kingston, ON 11th for "Kingston". Parents can type "City, Region" (e.g. "Kingston, ON" or "Austin, Texas"). The part after the comma filters by province or state code or name, or by country, and the top 5 are shown. A tip under the box explains this.
- **Playlist-only links** (`youtube.com/playlist?list=…`) carry no video id, and the rules require one. The admin asks for a video from the playlist instead. Watch links that sit inside a playlist work.
- **New videos are titled "Video N"** and edited inline. Fetching the real title would need the YouTube API or oEmbed, which I left for later.
- **Reordering rewrites `order`** to 0..n−1 for the rows that changed, in one batch.
- **Kid avatar stays the initial**, as the task said.

## Questions for the CTO

1. Should the admin fetch video titles automatically, via YouTube oEmbed (no key, CORS-friendly)?
2. When a parent deletes a kid, should past days' progress also go? Today only today's entry is removed.

## Blocked

Nothing.

## Shipped

- Pushed to `main`: `1834fc8` (TASK-005) and `90171a4` (report).
  - The first plain `git push` dropped mid-upload ("unexpected disconnect while reading sideband packet").
  - It went through with `git -c http.postBuffer=524288000 push`. That only changes the HTTP upload buffer and skips no checks.
- Deployed on 2026-11-11, each script passing its own tests and build first:
  - `deploy:rules`: Firestore rules (new kid, task, video and cartoon-minutes validation) and indexes, plus Storage rules, after the rules tests passed.
  - `deploy:functions` (northamerica-northeast1): `createPairingCode`, `claimPairingCode`, `tvSession`, `createFamily`, `unlinkDevice`. New families now get "School" destinations.
  - `deploy:admin`: https://mytada-admin.web.app
  - `deploy:tv`: https://mytada-tv.web.app (shared icon set and kid colours)
- Your real family was created with the defaults (`cartoonMinutes` 20) and has no kids, tasks or videos yet, so nothing in production conflicts with the new rules.
