# TASK-009 report: Growing Up tips, plus calendar preview in admin

Status: done

## What changed

**Content** (`functions/scripts/developmentContent.ts`)
- 30 items each for `3y`, `4y` and `5y` (90 in all). Each one is `{id, area, kind, title, body, icon}`.
- The areas are social, language, thinking and movement, following the CDC "Learn the Signs. Act Early." categories. Each age has 7 or 8 items per area, mixing tips and activities.
- All the text is our own, in plain English, at most 2 sentences. There are no medical or diagnostic claims and no "talk to your doctor" lines (see Decisions).
- Ids look like `4y-rhyme-time` and are stable.

**Shared** (`packages/shared/src/development.ts`, with tests)
- New types: `DevelopmentItem`, `DevelopmentArea` and `DevelopmentKind`. They replace the unused Phase 1 `DevelopmentTip` types.
- `kidAgeKey(birthday, today)`: under 4 gets `3y`, 4 gets `4y`, 5 and up gets `5y`. It returns null with no usable birthday.
- `dailyIndex` and `dailyItem`: the pick is `(day number + FNV hash of kid id) mod n`. It is the same all day on every device, moves one item each day, cycles through the whole list before repeating, and gives two same-age kids different items.
- `growingUpToday(kids, content, today)` is used by both the TV and the admin.
- `contentItems` keeps only well-formed items from Firestore.
- `developmentIssues` validates the content shape and wording:
  - id format and age prefix, and unique ids;
  - title 1–40 characters;
  - body up to 200 characters and at most 2 sentences (questions inside quotes don't count as extra sentences);
  - a known icon;
  - a list of medical words that aren't allowed.
- New icons: heart, chat, puzzle, pencil, blocks, scissors, leaf, moon, eye. The TV and admin parity test covers them.
- The TV's pure calendar helpers moved from `apps/tv/src/lib/calendar.ts` to `packages/shared/src/events.ts` (tests moved with them), so the admin can use them.

**Seeding**
- `npm run seed:content` (`functions/scripts/seedContent.ts`) writes the 3 age docs with the Admin SDK.
  - It targets production `mytada` through Application Default Credentials, or `--project <id>`. With `FIRESTORE_EMULATOR_HOST` set, it targets the emulator.
  - It refuses to run if `developmentIssues` finds anything.
  - It is idempotent: each doc is compared first and only written if it differs. On the emulator, the second run printed "unchanged" for all 3.
- `npm run seed` also writes the content into the emulator.
- The rules are unchanged: content is readable when signed in and writable by no client. A rules test already covers this.

**TV**
- Rail layout:
  - A compact "Growing Up" card sits below Today, at the bottom of the right rail.
  - It shows each kid's item icon in the kid's colour, with the line "Today's ideas ›".
  - D-pad Down from Today reaches it.
- Full screen:
  - OK on the card opens the full screen.
  - Each kid gets a panel with the avatar, name and age, a 180px picture in the kid's colour (for the kids), "AREA · KIND", the title and the body.
  - OK or Back closes it.
  - A kid without a birthday gets "Add a birthday in the admin".
- **Snowy days:** the long clothing list squeezed the Today card until its title was cut off. When any kid has more than 4 clothing items, the "What to wear" chips now show icons only, one row per kid. Each chip keeps its word as an `aria-label` and tooltip, and Time to go still lists the words. Rainy and cold days look the same as before.

**Admin**
- Kids page: a read-only "Growing Up today" panel shows each kid's item: icon, area, kind, title and body. It uses the same pick as the TV.
- Family page → Kids calendar: once an address is saved, a "Next 7 days" list shows the synced events by day. Each event has its icon in the kid colour (sun for everyone), the title, the kid names ("Everyone" when untagged) and the time. It uses the same `week()` as the TV's week screen. Tagging is unchanged (name-only).

## Tests and build

- `npm run check && npm run build` pass: 212 unit, 32 Firestore rules, 1 Storage, 31 functions emulator.
- New unit tests:
  - Age matching: the birthday day itself, the day before, under 3, over 5, leap-day birthdays, and missing or future birthdays.
  - The daily pick: stable within a day, +1 per day, a full cycle of 30 with no repeats, month and year ends, kid offsets, and range.
  - `growingUpToday` and `contentItems`.
  - Every `developmentIssues` rule.
  - The content itself: every age passes, has 28–34 items, at least 6 per area and both kinds; ids are unique across ages; there are no extra fields.
- **Browser run on the emulators.** Headless Chrome, with the TV at `?now=2026-11-12 07:40` and the admin at 390 px:
  - Signed in through the Auth emulator, seeded the demo family plus content, added 6 events, and paired the TV from the admin.
  - The rail card showed both kids' pictures. Keys only: Right, then Down reached the card, with the white focus ring on. OK opened Growing Up: Theo (3) got "Offer two choices" and Ava (5) got "Breathe like a balloon". Back closed it.
  - The admin's "Growing Up today" listed the same two items.
  - The next day (`?now=` Nov 13) gave new items: "Thread big beads" and "Plan a kind surprise".
  - With `?weather=snow`, the rail fits to the pixel (bottom 1036): icon-only chips, then Today with its title, then Growing Up.
  - The admin's "Next 7 days" showed Today (Pajama day, Everyone, all day; Ava dance class, Ava, 3:30 pm), Tomorrow (Theo swim lesson), Sun Nov 15 and Wed Nov 18. The event 13 days out was left out.

## Screenshots

- [TV home](TASK-009/tv-home.png) and [the Growing Up card focused](TASK-009/tv-card-focused.png)
- [Growing Up full screen](TASK-009/tv-growing-up.png)
- [Snowy day: icon-only clothing, rail fits](TASK-009/tv-home-snow.png)
- [Admin: Kids with Growing Up today](TASK-009/admin-kids-growing-up.png)
- Admin: Kids calendar with Next 7 days (screenshot not published: real family data)

## Decisions

- **Rail placement, not replacing Today.** The card sits below Today all day, so Growing Up is always one press away. The "larger layout outside morning hours" from the spec is left for polish (TASK-010).
- **No "talk to your doctor" lines.** The task allows them only on milestone items, and our kinds are just tip and activity. The validator rejects "doctor" and other medical words, so a calm TV screen can't drift into advice.
- **Icon-only clothing on crowded days** (more than 4 items for any kid). This changes TASK-007's card on snowy days only. Without it, Today or Growing Up doesn't fit.
- **Calendar helpers moved to `@tada/shared`.** The TV and admin then group and label events the same way.
- Back from Growing Up returns focus to the default target (the first undone task), like the week screen.

## Questions for the CTO

1. On snowy days the clothing card shows icons only. Is that OK, or would you rather keep the words and shorten something else, such as a single shared row when both kids wear the same items?
2. Should Growing Up items get recorded audio for the kids (like the task prompts), or stay parent-read?

## Blocked

**The content is not yet seeded to production.** `npm run seed:content` failed while getting Google credentials. The Application Default Credentials on this Mac belong to the expired work account, and I didn't try to borrow other credentials. Until it runs, the live TV card shows plain star icons, and the full screen and admin show "Nothing for this age yet".

To unblock (Daniel, about 1 minute):

```
gcloud auth application-default login     # sign in with the Google account that owns mytada
npm run seed:content                      # prints "3y: written (30 items)" etc.; safe to re-run
```

Everything else is shipped.

## Shipped

- Pushed to `main`: `8e072e0` (TASK-009) and `f8d48fd` (report).
  - The first plain push dropped ("remote end hung up"). It went through with `git -c http.postBuffer=524288000 push`, which skips no checks.
- Deployed on 2026-11-12, each script passing its own tests and build first:
  - `deploy:functions` (northamerica-northeast1): `createPairingCode`, `claimPairingCode`, `tvSession`, `createFamily`, `unlinkDevice`, `syncCalendarNow`, `syncKidsCalendar`. Redeployed because `@tada/shared` changed; their behaviour is unchanged.
  - `deploy:admin`: https://mytada-admin.web.app (Growing Up today, Next 7 days)
  - `deploy:tv`: https://mytada-tv.web.app (Growing Up card and screen, icon-only clothing on crowded days)
- Firestore rules are unchanged, so they weren't redeployed.
- `seed:content` to production: **blocked** (see above).

## Update (2026-11-12, during TASK-010)

`npm run seed:content -- --check` against `mytada` reports `3y`, `4y` and `5y` present and current (30 items each); Daniel ran the seed. TASK-009 is now `done`.
