# Family TV Dashboard — Build Spec

Nov 6, 2026 · @Daniel

## Overview

A family command center on the living-room TV: each kid completes a morning routine, a parent confirms it with the remote, and cartoon time unlocks. Around that core sit a countdown to leaving the house, a weather card with clothing suggestions, the kids' calendar and age-based development tips.

**Users**

- Two kids: a 3-year-old boy and a 5-year-old girl. Neither reads fluently, so every task is an icon plus an audio prompt.
- Parents: confirm tasks on the TV with the remote, and manage everything from a browser admin page.
- Other families later: the Firebase backend and both apps are already multi-tenant.

**In v1** (shipped 2026-11-12, TASK-001 to TASK-010)

- Routine Quest: the same task list for both kids, tracked separately per kid, with a built-in voice prompt per task or a parent's own recorded clip
- Cartoon unlock with embedded YouTube videos and a watch timer
- Leave-the-house countdown with a progress bar, warnings at 10, 5 and 1 minutes, and Time to go
- Weather card with clothing suggestions per kid (one shared row when they match)
- Kids calendar, synced from a dedicated Google Calendar
- Growing Up: one tip or activity per kid per day, for ages 3, 4 and 5
- Parent admin page, browser-based and phone-first
- Fire TV app (Capacitor wrapper around the hosted TV site), with an offline banner and burn-in guard
- English only

**In v2** (TASK-011 to TASK-017)

- The tada rebrand on the TV and the parent app
- Team Quest (TASK-013 to TASK-015): a co-op learning game on the TV, beside cartoons behind the same morning unlock. The kids take turns with the remote, each gets questions at their own level (colours, shapes, sizes, counting, numbers, more or fewer, letters, patterns; roughly age 3 to the end of Kindergarten), and every right answer fuels one shared rocket. Short rounds (5 turns per kid) with a daily cap set in the admin.
- 12-hour times everywhere, and a fresh random cartoon mix each day

Not in v1, moved to the backlog: the admin's History page, avatar images (kids show their initial), and inviting a second parent.

**Later:** family photo screensaver, stars and rewards, evening and weekend routines, email-to-calendar automation, bilingual mode.

## Key design decisions

These choices shape the code, so settle them before the first prompt.

| Decision | Recommendation | Why |
| --- | --- | --- |
| Who checks tasks | Kids view is read-only. A parent presses OK on a task tile to mark it done. Hold OK for 2 seconds to enter Parent mode for undo and overrides. | Simple with the remote, and the kids can't tick everything themselves. |
| Cartoon unlock rule | Unlocks when both kids finish (configurable: per kid or both). Parent can force unlock or lock. | One TV, one screen; finishing together encourages helping each other. |
| Watch time | Fixed minutes per day from settings, e.g. 20 min, with a 2-minute warning sound. | Clear limit without arguments. |
| Kids calendar source | A dedicated Google Calendar. The parent pastes its secret iCal address into admin; a scheduled Cloud Function reads it every 15 min and writes events to Firestore. | No OAuth tokens to store, works for any family, and the TV never touches your personal account. |
| Email to calendar | Later: an Apps Script in the parent's own Gmail turns emails labeled Kids into events on the Kids calendar. | Stays on the parent's side; the TV app never reads email. |
| Backend | Your existing Firebase project: Firestore, Auth, Cloud Functions, Hosting for admin. Every document lives under a family ID. | Already multi-tenant; real-time sync from admin to TV for free. |
| TV account link | Pairing code: the TV shows a 6-character code, the parent enters it in admin, and the TV is linked to that family. | Like Netflix sign-in; no typing passwords with a remote. |
| Weather | Open-Meteo, free and no API key, using the family's location from admin. Clothing comes from simple rules on temperature and rain. | No key to protect; rules are predictable for kids. |
| Development content | Curated per age in Firestore, seeded from the CDC Learn the Signs. Act Early. milestones (3, 4 and 5 years), shown as one tip or activity per day. | Accurate and calm; no live AI text on the kids' screen. |
| Team Quest | One remote (TASK-018): Mila (the oldest) or an adult holds it; turns alternate on screen and by voice, each starting with the kid's name ("Mila, your turn!"). Few big targets, nothing to fail (a wrong card leaves and the same kid tries again), every prompt spoken even with Sound off, no scores or comparisons between kids. Levels adapt on first tries only. | It's the first screen the kids drive themselves; it must be safe to mash and fun to share. |
| Audio prompts | Built-in clips bundled with the TV app for the standard tasks; a parent can record or upload their own clip per task (Firebase Storage). No speech synthesis: the Fire TV WebView doesn't support it reliably. | Kids hear the same friendly voice every day. |

## Screens

The TV has one home screen built for 10-foot viewing at 1920×1080: huge icons, high contrast, and every element reachable with the D-pad.

&#91;embedded content: TV home wireframe · morning mode\]

Tasks take the center, helpers sit on the right, and the cartoon tile waits at the bottom as the reward.

**TV: Home (morning mode)**

- Top bar: time, date, the leave-the-house countdown with a progress bar that turns green, then yellow, then red.
- Two kid columns side by side, each with the kid's avatar, name and color. Task tiles show an icon and one word. Done tiles show a big check and a sparkle animation.
- Right rail: the weather card (icon, high and low, rain chance) with a clothing row per kid (jacket, boots, hat), and today's calendar events.
- Bottom: a locked TV tile showing a padlock and "Finish your tasks!". It opens when the unlock rule is met.

**TV: Interactions**

- Focusing a task tile plays its audio prompt ("Time to brush your teeth!").
- OK on a tile marks it done, plays a cheer sound and moves focus to the next task.
- Hold OK for 2 seconds opens Parent mode: undo a task, reset the day, unlock or lock cartoons.
- At 10, 5 and 1 minutes before leaving, an audio warning plays.

**TV: Cartoon player**

- Full-screen YouTube IFrame player running the family's curated playlist.
- A small timer badge shows minutes left. At zero the player stops and a "See you tomorrow!" screen appears.

**TV: Team Quest** (one remote, held by the oldest kid or an adult)

- Play sits beside Watch on the Ta-da screen and on the home cartoon tile; same lock as cartoons, hidden when the game is off, "More tomorrow!" once today's rounds are used (Watch reads "See you tomorrow" once the minutes are). The Ta-da screen opens on Watch. When the game or the cartoons end (or Back), the kids return to the Watch or Play choice. Parent mode: "Play Team Quest now" (no lock, no cap).
- Who's playing (skipped for one kid), then turns in kid order: the kid's colour and buddy, the kid's name clip, "Your turn!" and the question (spoken even with Sound off; Up or Down repeats the question), 2 to 4 big cards. Right: a fuel cell fills in the kid's colour, then the next kid's turn starts. Wrong: the card fades out and the same kid picks again. Name clips are made with Google Cloud Text-to-Speech when a kid is added or renamed; a parent's recording replaces it (Edit a kid).
- The goal strip (rocket, one fuel cell per step, star) is always visible; the finale launches the rocket: "Blast off! Great teamwork!", then Done, Play again, Watch.
- Back asks "Stop playing?"; a stopped round doesn't count. Time to go replaces the game; 3 idle minutes return home.

**TV: Calendar and Growing Up**

- Calendar: today and the next 7 days, each event with an icon (dance, library, doctor) and the kid it belongs to.
- Growing Up: one tip or activity per kid per day, matched to their age. Reachable from the home screen; parents read it, kids see the picture.
- Outside morning hours the home screen shows calendar, weather and Growing Up in a larger layout.

**Admin (browser, phone-friendly)**

- Sign in with Google (Firebase Auth); one family per account, with room to invite a second parent.
- Kids: name, birthday (drives age content), color; today's Growing Up items; each kid's Team Quest card (rounds played, each skill's level in plain words with right first try, − and + to move a level, skills that open later greyed, reset).
- Cartoons and games: minutes a day, unlock rule, Team Quest on or off and rounds a day (1 to 5), videos.
- Routine: task list with icon, label, recorded or uploaded voice clip, order; same list for both kids.
- Schedule: leave time per weekday, morning-mode window, cartoon minutes, unlock rule.
- Videos: YouTube video or playlist IDs.
- Calendar: paste the Kids calendar's secret iCal address; show last sync time and the next 7 days of events.
- Location: city or coordinates for weather.
- Devices: enter the TV pairing code; list and unlink TVs.
- (v2) History: which tasks were done each day, per kid.

## Architecture and data model

Everything runs on your existing Firebase project. The TV app listens to Firestore in real time, so a change in admin shows on the TV within a second.

&#91;embedded content: system architecture · 2 apps, 1 Firebase project, 3 outside services\]

The TV never talks to Google Calendar or your account; it only reads its family's data in Firestore and calls weather and YouTube directly.

**Firestore collections** (every path starts with the family)

| Path | Holds |
| --- | --- |
| families/{familyId} | name, timezone, location (lat, lon), settings: leave times per weekday, morning window, cartoon minutes, unlock rule, Team Quest (`game`: on, rounds a day) |
| families/{familyId}/kids/{kidId} | name, birthday, avatar, color, buddy, order, nameAudioUrl, nameAudioBy ('auto' or 'parent'), nameAudioFor |
| families/{familyId}/gameVoices/{voiceId} | voiceId, lines (key → MP3 URL), total, status, chars, error (functions only; TASK-020) |
| families/{familyId}/live/game | active, turnId, kidId, kidName, title, question, removed, updatedAt (the TV's Team Quest turn); voiceAnswer {id, turnId, option, transcript, at} (answerByVoice; TASK-021) |
| families/{familyId}/tasks/{taskId} | label, icon, audio URL, order, active |
| families/{familyId}/days/{yyyy-mm-dd} | per kid: completed task IDs with timestamps; cartoon unlocked at, minutes watched; today's cartoon playlist and played videos; Team Quest rounds played today (`gameRounds`) |
| families/{familyId}/gameProgress/{kidId} | Team Quest per kid: per skill level, streak, asked, right, last asked; rounds played (written by the TV after each turn; parents may adjust or reset) |
| families/{familyId}/events/{eventId} | title, start, end, kid tag, icon (written only by the sync function) |
| families/{familyId}/videos/{videoId} | YouTube ID, title, order |
| families/{familyId}/members/{uid} | role: owner or parent |
| devices/{deviceId} | familyId, name, paired at, last seen |
| pairingCodes/{code} | deviceId, expires at (10 min) |
| content/development/{ageKey} | shared, read-only tips per age: 3y, 4y, 5y |

**Cloud Functions**

- `syncKidsCalendar`: scheduled every 15 min; for each family with an iCal URL, fetch, parse, write the next 30 days of events, tag the kid by name in the title.
- `claimPairingCode`: callable from admin; links a device to the family and returns success.
- `tvSession`: issues a custom auth token for a paired device so Firestore rules can scope it to one family.
- `dailyReset` (optional): creates tomorrow's day document; or let the TV create it on first load.

**Security rules:** a parent can read and write only their family's documents. A TV token can read its family's data and write only to `days/{today}`. Events are written only by functions.

**External services:** Open-Meteo (weather, called from the TV), YouTube IFrame Player API, Firebase Storage for audio and avatars.

## Firebase project and deployment

The app gets its own new Firebase project. Daniel creates it and provides the web config; Claude Code wires it up, runs it locally on emulators, and deploys.

**Daniel does once, in the Firebase console**

1. Create the project. Pick a project ID that matches the final product name, since it can't be changed later.
2. Upgrade to the Blaze plan (Cloud Functions require it) and set a budget alert, for example $10 a month.
3. Create Firestore in production mode. Choose the region carefully, since it is permanent: `us-west1` (Oregon) is closest to BC; `northamerica-northeast1` (Montreal) keeps data in Canada.
4. Enable Authentication with the Google provider, plus Storage.
5. Register two web apps, "admin" and "tv", and copy each `firebaseConfig` object (apiKey, authDomain, projectId, storageBucket, messagingSenderId, appId).
6. In a terminal on the Mac, run `npm install -g firebase-tools` and `firebase login`. Claude Code can't complete the browser login itself, but it can deploy once you are logged in.

**Where the config goes**

| File | Content | In git |
| --- | --- | --- |
| `.firebaserc` | project ID and hosting targets | yes |
| `firebase.json` | hosting sites, functions, rules, emulators | yes |
| `apps/admin/.env.local` | `VITE_FIREBASE_*` values from the admin web app | no |
| `apps/tv/.env.local` | `VITE_FIREBASE_*` values from the tv web app | no |
| `.env.example` files | the same keys with empty values | yes |

The web config is not a secret (security rules protect the data), but keeping it in `.env` files makes switching to a staging project easy. Never commit service account keys.

**Hosting layout**

- Two Hosting sites in one project: `mytada-admin` for the parent admin and `mytada-tv` for the TV app.
- The Fire TV wrapper loads the hosted TV URL, so most updates ship with a deploy and no new APK.

**Prompt for Claude Code** (run after Phase 0, before Phase 1)

```text
I created a new Firebase project. Here is the project ID: <mytada>. Here is the admin web app config: ~docs/Admin.txt~. Here is the tv web app config: ~docs/TV.txt~. Using docs/SPEC.md "Firebase project and deployment": create .firebaserc, firebase.json with two hosting targets (admin, tv), functions, Firestore and Storage rules and the emulator suite; put the configs in apps/admin/.env.local and apps/tv/.env.local with .env.example files; add both .env.local files to .gitignore. Add npm scripts: dev (emulators + both apps), deploy:rules, deploy:functions, deploy:admin, deploy:tv, deploy:all. Check `firebase projects:list` to confirm I'm logged in. Do a first deploy of rules and an empty hosting page for each site, then give me both URLs.
```

**Deployment rules for Claude Code** (also copy into CLAUDE.md)

- Develop and test against the emulators; deploy only when Daniel asks.
- Before any deploy, run tests and the build, and say what will be deployed.
- Deploy the smallest target that changed (`--only hosting:tv`, `--only functions:syncKidsCalendar`).
- Never deploy Firestore rules that weren't run through the rules tests.
- After a deploy, print the live URLs and the deployed function names.

## Build plan for Claude Code

Work in eight phases, each ending with something you can test on the Firestick. Export this doc as Markdown and save it in the repo as `docs/SPEC.md` so Claude Code can read it. Start each phase in plan mode, review the plan, then let it build.

**Phase 0: Scaffold the project**

```text
Read docs/SPEC.md. This is a new, empty project; the working product name is TaDa. Use plan mode first and show me the plan.

Create a monorepo with npm workspaces:
- apps/tv: React + Vite + TypeScript, 1920x1080, D-pad spatial navigation
- apps/admin: React + Vite + TypeScript, phone-friendly
- functions: Firebase Cloud Functions in TypeScript
- packages/shared: Firestore types and constants used by all three
Add ESLint, Prettier and Vitest, and git init with a .gitignore.

My existing IPTV app is at "~/Development/REA/IPTV/black-pearl". Read it (don't modify it) to learn how its Fire TV version is packaged and how D-pad focus works, and reuse that approach for apps/tv.

Write a CLAUDE.md with the stack, commands, folder map, the rule that every Firestore path starts with families/{familyId}, and the deployment rules from the spec. Don't connect Firebase yet; I'll give you the config next.
```

**Phase 1: Data model and rules**

```text
Following docs/SPEC.md "Architecture and data model", create TypeScript types for every collection, Firestore security rules (parent scoped to family; TV device may write only days/{today}), and a seed script that creates one demo family with 2 kids (ages 3 and 5), 6 morning tasks, 3 videos and settings. Add rules unit tests with the Firebase emulator.
```

**Phase 2: TV shell, pairing and D-pad**

```text
Build the TV app shell at 1920x1080 with D-pad spatial navigation (reuse the IPTV approach if it fits). On first launch show a 6-character pairing code from pairingCodes, wait for admin to claim it via the claimPairingCode function, then sign in with the custom token from tvSession and store the device ID. Add a hidden "unpair" option in Parent mode.
```

**Phase 3: Routine Quest**

```text
Build the morning home screen from docs/SPEC.md "Screens": two kid columns with icon task tiles, live from Firestore. Focus plays the task audio (fallback to speechSynthesis). OK marks done in days/{today} with a cheer sound and moves focus. Hold OK 2 seconds opens Parent mode (undo, reset day, force unlock/lock). Make all tiles at least 200px and test focus order with the arrow keys in the browser.
```

**Phase 4: Cartoon unlock and player**

```text
Add the locked TV tile and the unlock rule from settings (per kid or both). When unlocked, open a full-screen YouTube IFrame Player with the family playlist, a minutes-left badge, a 2-minute warning sound, and a stop screen at zero. Record minutes watched in days/{today}. First, build a tiny test page and confirm YouTube embeds play inside our Fire TV wrapper.
```

**Phase 5: Countdown and weather**

```text
Add the top bar: clock, date, and a countdown to today's leave time from settings with a progress bar from morning-window start to leave time (green, yellow under 15 min, red under 5) and audio warnings at 10, 5 and 1 minutes. Add a weather card using Open-Meteo for the family location (today's high, low, rain chance, icon) and a clothing row per kid from simple temperature and rain rules kept in one config file.
```

**Phase 6: Kids calendar sync**

```text
Write the scheduled Cloud Function syncKidsCalendar (every 15 min): for each family with an iCal URL, fetch and parse it, expand recurring events, write the next 30 days to events/, delete removed ones, tag the kid when their name appears in the title, and pick an icon by keyword (dance, library, doctor, school). Show today plus 7 days on the TV and the last sync time in admin.
```

**Phase 7: Admin web app**

```text
Build the browser admin (phone-friendly) on Firebase Hosting with Google sign-in: pages for Kids, Routine (reorder, icon picker, audio upload), Schedule, Videos, Calendar URL, Location, Devices (claim pairing code, unlink) and History. Every write goes under the signed-in parent's family.
```

**Phase 8: Growing Up and polish**

```text
Create content/development seed data for ages 3, 4 and 5: short daily tips and activities written in plain English, based on the categories of the CDC Learn the Signs. Act Early. milestones (social, language, cognitive, movement). Show one per kid per day, matched to age from birthday. Then do a polish pass: loading and offline states, screen-burn-in safety (slow position shift), and a Fire TV build.
```

**Tips while building**

- One phase per Claude Code session; commit when a phase works.
- Ask for tests on the logic parts: unlock rule, countdown math, clothing rules, iCal parsing.
- Test in a desktop browser with arrow keys first, then sideload to the Firestick.

## Risks and backlog

Test the first two risks in week one; they can force a change in approach.

| Risk | What can happen | Test or fallback |
| --- | --- | --- |
| YouTube in a Fire TV WebView | Embedded players can refuse to play inside a WebView without a proper origin or referrer. | Build a test page in Phase 4 first; serve the app from an https origin and set the player's origin parameter. |
| Fire TV sleep and screensaver | The Firestick goes to its screensaver after a few idle minutes, hiding the countdown. | Keep the screen awake from the wrapper during morning mode; check how the IPTV app handles playback wake locks. |
| iCal secret address | Anyone with the URL can read that calendar. | Keep it only in Firestore, readable by the family's parents and functions; reset it in Google Calendar if it leaks. |
| Remote focus bugs | A lost focus means a stuck screen for a parent in a hurry. | Always restore focus to the first undone task; arrow-key tests in the browser. |
| Screen burn-in | A static dashboard all morning on some TVs. | Shift the layout a few pixels every few minutes; dim outside morning mode. |

**Backlog for v2**

- [ ] Family photo screensaver from a Google Photos album or Storage folder
- [ ] Stars, streaks and rewards per kid
- [ ] Evening and weekend routines
- [ ] Email to Kids calendar via Gmail label and Apps Script
- [ ] Bilingual English and Portuguese
- [ ] Invite friends' families: signup flow, onboarding, usage limits
- [ ] Admin History page; kid avatar images; invite a second parent
- [ ] App Check enforcement once the Firestick sends tokens (TASK-010)
- [ ] Team Quest: Grade 1 to 3 skills (adding and subtracting, first words, telling time, money)
- [ ] Team Quest: game clips in Portuguese, with bilingual mode
- [ ] Team Quest: a parent's recording of each kid's name for "your turn"
- [ ] Team Quest: tie rounds to the stars and rewards idea
- [ ] Today in the admin: an evening view after leave time
