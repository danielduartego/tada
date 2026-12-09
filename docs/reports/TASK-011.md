# TASK-011 report: Rebrand: brand foundation and TV screens

Status: done

## What changed

**Brand foundation** (`packages/shared`)
- `brand.ts`:
  - **Tokens:** Paper, Card, Ink, Muted, Sun, Leaf, plus the line, track, sand and ink-soft shades taken from the artboards.
  - **Kid shades:** each kid colour (Tomato, Lagoon, Grape, Honey) has a base, a tint, text-on-tint, text-on-base and a 3D edge.
  - **Shapes and colours:** `KID_COLORS` and `BUDDY_SHAPES`.
  - **Buddies:** the bodies (arch, squircle, triangle, flower, with the paths from Brand.dc.html) and the four faces.
  - **`buddyFace(done, total)`:** sleepy at 0, waking (one eye open) part way, smile with 1 to go, joy (big smile with cheeks) when all are done.
  - **The sun mark:** in three variants, plus `markSvg`.
  - **`migrateKid`:** the v1 colour mapping (coral → Tomato, teal → Lagoon, lilac → Grape, sun → Honey, anything else by order) and buddies assigned by order.
- `icons.ts`:
  - Ellipse parts are supported.
  - New icons: rocket, calendar, speaker, up/down, apple, balloon, globe, back, next, plus, minus, close, mic, upload, undo, refresh, pin, people, sliders, time.
  - The stroke is now 2 by default (1.9 on big tiles, as on the artboards).
- `flags.ts`: `FLAGS.teamQuest = false`.
- `Kid.buddy` added to the types. The old `KID_COLORS` was replaced.

**Fonts:** Bricolage Grotesque (the variable font with the optical-size axis, so big headlines tighten like the artboards) and Lexend 400–700 are bundled as woff2 with their OFL licences. Fredoka and Nunito were removed from the TV.

**TV screens** (`apps/tv`; the styles were rewritten, with tokens in `ui/tokens.css`)
- **Morning home** (Main.dc.html):
  - The top bar has the wordmark, the time and date, the leave track (green for time gone, the sun riding at "now"; Sun when 15 minutes or less are left, Tomato at 5 or less), the door box and "35 min, School at 8:15". Outside the countdown it shows the greeting.
  - **Kid rows:** each kid's buddy has a live face, and their tiles show done (tint with a check), next (filled, lifted, with a big icon) and to do (card).
  - **Cartoons panel:** a dot per task per kid; locked shows "3 more to go, then 20 min", unlocked shows "Cartoon time! 20 min · press OK".
  - **Footer:** the weather ("Rainy, rain 80%"); up to 3 Wear chips (with a buddy on items only some kids need, and "+N" for more); the next event today; and Week and Growing up buttons.
- **Ta-da** (TaDaReveal.dc.html) replaces Cartoon time.
  - Sunburst background, buddies with joy faces, "Ta-da!" and "Everyone is ready." ("Theo is ready." for one kid).
  - The Watch button, plus "20 min of cartoons" and "Leave at 8:15 for School".
  - The **Play** button only renders when `FLAGS.teamQuest` is on (it is off).
- **Time to go** (TimeToGo.dc.html): the door arch with the sun and "School starts at 8:15.". The Before-the-door tiles shrink and wrap past 4 items, and the bottom line has joy buddies.
- **This week** (ThisWeek.dc.html):
  - Seven columns from today ("Today 26", "Fri 27", …), "Free day" when empty, and event icons in the kid's colour (Sun for everyone).
  - **Filters:** the kids' buddies and Everyone. A kid sees their own events plus everyone's.
  - A close button; Back works too.
- **Growing up** (GrowingUp.dc.html): kid cards with a colour stripe, buddy, age, a Tip/Activity pill, a picture panel (the item's icon on the kid's tint), the area, title and body, "Back to home", and "From the CDC milestones for ages 3 and 5" built from the kids' ages.
- **Restyled with no artboard:**
  - **Pairing:** wordmark, tagline, and the code on a card.
  - **Start-up splash** and **Parent mode:** the Paper sheet over an Ink scrim, with card buttons.
  - **Player:** paused pill, minutes badge and error card.
  - **"See you tomorrow!"** on Ink with sleepy buddies.
  - **Offline banner:** an Ink pill.
- **Focus:** an 8px Ink outline with an 8px offset on every target, as on the artboards' focused buttons. It stays visible on the Ink cartoons panel because it sits outside it.

**Data and rules**
- **Rules:** kids need `color` in the four kid colours (exact values) and `buddy` in the four shapes. Tests loop over `KID_COLORS` and `BUDDY_SHAPES` and refuse:
  - old colours, lowercase variants and unknown shapes;
  - a missing or null buddy;
  - TV writes.
- **Migration** (`npm run migrate:buddies`, with `--check` for a read-only run):
  - It walks every family's kids in order and writes only what's missing. A second run changes nothing.
  - `npm run seed` runs it too, and the demo family now has Tomato arch Theo and Lagoon squircle Ava.
- **Admin, minimal:** a new kid gets the next unused buddy, so adding kids still passes the rules. The colour picker shows the new palette, from shared. The admin redesign is TASK-012.

**App identity**
- The name is **tada** (Android `app_name`, the Capacitor `appName`, both page titles).
- Favicons (`apps/*/public/favicon.svg`) show the mark on Card.
- **Fire TV:**
  - New launcher icons (the Sun tile, square, round and adaptive with a Sun background).
  - A real 320×180 banner (`drawable-xhdpi/banner.png`, the wordmark on Paper; the placeholder XML is gone).
  - Splash screens with the mark on Paper.
  - Everything is regenerated by `apps/tv/scripts/make-icons.ts` from the shared mark.

## Tests and build

- `npm run check && npm run build` pass: 246 unit, 33 Firestore rules, 7 Storage, 31 functions emulator.
- New tests:
  - `buddyFace` for 4 tasks and short or empty routines.
  - The migration mapping: old colours, kept colours, others by order, buddies by order, idempotent.
  - `kidShade`, `markSvg`.
  - **Contrast** of every token text pair (≥ 4.5:1, with white on Tomato and Lagoon checked at ≥ 3:1 for large text only).
  - Week columns and labels across a month end; the kid filter.
  - The footer weather line.
  - The new kid rules.
- **Browser run on the emulators** (headless Chrome at 1920×1080, `?now=` 07:40, rain mock; seeded family plus 9 events):
  - Pairing showed a code, and after a claim the home loaded with faces `waking,smile` (Theo 2 of 4, Ava 3 of 4) and focus on Theo's Breakfast. Both fonts were loaded.
  - The remote reached Week, where the Theo filter left "Pajama day, Swim lessons" today and hid Ava's dance. It also reached Growing up and Back.
  - Holding OK opened Parent mode. From Parent mode → Preview: Ta-da showed Watch only, and Time to go opened.
  - Writing every task done made the Ta-da screen open by itself, with faces `joy,joy`.
  - With all 20 minutes watched, Watch led to "See you tomorrow!".
  - Cutting the network showed the offline banner.
  - No console errors.

## Screenshots (1920×1080, seeded data)

| Artboard | Built |
| --- | --- |
| [Main](TASK-011/artboard-Main.png) | [Home](TASK-011/tv-home.png), [all done](TASK-011/tv-home-all-done.png) |
| [TaDaReveal](TASK-011/artboard-TaDaReveal.png) | [Ta-da](TASK-011/tv-tada.png) |
| [TimeToGo](TASK-011/artboard-TimeToGo.png) | [Time to go](TASK-011/tv-time-to-go.png) |
| [ThisWeek](TASK-011/artboard-ThisWeek.png) | [This week](TASK-011/tv-week.png), [Theo only](TASK-011/tv-week-theo.png) |
| [GrowingUp](TASK-011/artboard-GrowingUp.png) | [Growing up](TASK-011/tv-growing-up.png) |
| (none) | [Pairing](TASK-011/tv-pairing.png), [Parent mode](TASK-011/tv-parent-mode.png), [See you tomorrow](TASK-011/tv-see-you-tomorrow.png), [Offline](TASK-011/tv-offline.png) |

## Decisions

- **Contrast exception:** white on Tomato (3.8:1) and Lagoon (4.0:1) is only used for 36px bold tile labels and 28px bold pills, which WCAG counts as large text (3:1 minimum). Everything else is at least 4.5:1:
  - Honey tiles use Ink text, because white on Honey is only 2.45:1.
  - Tomato done tiles use #A9321A, an artboard shade, at 4.97:1.
  - Grape and Honey text shades (#5B3A9E, #7A5600) were added and tested.
  - On Time to go, the light-green labels from the artboard (#D5EDE1, 3.9:1) became Card (4.65:1).
- **Growing up pictures:** the artboard draws a custom illustration per item. We show the item's own icon on the kid's tint, since there are 90 items. Custom art per item could come later.
- **Week:** seven days (today plus 6), as on the artboard. It used to be 8. The kid filter keeps everyone's events visible.
- **Footer clothing** shows up to three chips. The full list is on Time to go.
- **The rails layout and its crowded-day logic (TASK-010) are gone with the new layout.** `wearRows` stays.
- **Emulator ports:** with your OK, I stopped the `yrb-live-desk` emulators, which were holding the same ports. Its Vite server was left running.

## Questions for the CTO

1. Is the large-text contrast exception acceptable for the white labels on Tomato and Lagoon, or should those tiles use a darker fill?
2. Should Growing up get a small illustration set (one per area) instead of the item icon?

## Blocked

Nothing.

## Shipped

- Pushed to `main`: `75cc7a9` (TASK-011), `cf13c2d` (report), `6bead45` (footer fix after the Firestick check, below).
- **Migration on production**, run before the stricter rules went out (`npm run migrate:buddies`, your ADC):
  - Mila: Grape (from the old lilac-ish colour), arch.
  - Noor: Lagoon (from teal), squircle.
  - A `--check` afterwards reports every kid done.
- **Deployed on 2026-11-26**, each script passing its own tests and build first:
  - `deploy:rules`: Firestore rules (kid colour and buddy validation) and Storage rules (unchanged), after all rules tests passed.
  - `deploy:functions` (northamerica-northeast1): `createPairingCode`, `claimPairingCode`, `tvSession`, `createFamily`, `unlinkDevice`, `syncCalendarNow`, `syncKidsCalendar`. Redeployed because `@tada/shared` changed.
  - `deploy:admin`: https://mytada-admin.web.app (new favicon and title, new kid palette, a buddy on new kids; the full admin rebrand is TASK-012)
  - `deploy:tv`: https://mytada-tv.web.app (deployed twice: once with the rest, then with the footer fix)
- **Fire TV:**
  - Rebuilt the APK with `TADA_TV_URL=https://mytada-tv.web.app npm run tv:install` and installed it on <firetv-ip>. It has the new launcher icon, the tada banner and the splash.
  - It opens on your family in the new design (screenshot not published: real family data). Mila and Noor show joy faces with all 5 tasks done, and the cartoons panel is unlocked.
- **Fixed after the Firestick check:** on a cold, rainy day five clothing items squeezed today's event down to "F T…". With more than three items the footer now shows two chips and "+N", and the event keeps at least 300px. Long event titles still end in "…".
