# TaDa

**tada** (formerly TaDa): a family TV dashboard: kids' morning routine on the living-room TV (Fire TV), cartoon unlock, leave-the-house countdown, weather, kids calendar, Growing Up tips, and a phone-friendly parent admin. The full spec is in [docs/SPEC.md](docs/SPEC.md). Read the relevant section before starting a phase.

## Stack

- **npm workspaces** monorepo, Node 24 LTS (`.nvmrc`, engines `>=24.12`; TASK-036), TypeScript strict everywhere.
- **apps/tv**: React + Vite, fixed 1920×1080 layout, D-pad spatial navigation. Wrapped for Fire TV with Capacitor 8 (Android).
- **apps/admin**: React + Vite, mobile-first, served from Firebase Hosting.
- **functions**: Firebase Cloud Functions (TypeScript, runtime `nodejs24`, GA in the Firebase CLI; TASK-036), bundled with esbuild (`target: 'node24'`).
- **Firebase JS SDK 13** (TASK-035) in the root, admin and TV. Its packages declare `node >= 24.12`, which is why the repo moved to Node 24 (TASK-036). The functions use `firebase-admin`, not the web SDK. Admin sign-out goes through `signOutOrSay` (`apps/admin/src/lib/signOut.ts`), because `signOut()` now rejects while IndexedDB is busy.
- **packages/shared** (`@tada/shared`): Firestore types, collection names and path builders. It is TS source only, imported directly by all three.
- **Firebase** project **`mytada`** (`.firebaserc`): Firestore in `northamerica-northeast1` (Montreal, permanent), Functions in the same region (`FUNCTIONS_REGION`), Auth (Google for parents, custom tokens for TVs), Hosting sites `mytada-admin` (target `admin`) and `mytada-tv` (target `tv`), and Storage. **Local dev and tests always use the emulators under the offline project `demo-tada`, never `mytada`.**
- Tooling: ESLint 10 flat config, Prettier, Vitest 5 (projects: shared, tv, admin, functions; rules tests run separately on the emulator).

## Commands

Run from the repo root.

| Command                                                    | What it does                                                                                                           |
| ---------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------- |
| `npm run dev`                                              | Emulators + TV + admin together                                                                                        |
| `npm run dev:tv`                                           | TV app on http://localhost:5173 (also on the LAN, for the Firestick)                                                   |
| `npm run dev:admin`                                        | Admin on http://localhost:5174                                                                                         |
| `npm test`                                                 | Vitest unit tests, all workspaces (`npm run test:watch` to watch)                                                      |
| `npm run test:rules`                                       | Firestore + Storage rules tests (`firestore/rules.test.ts`, `storage/storage.test.ts`) on emulators                    |
| `npm run test:functions`                                   | Callable integration tests (`functions/src/*.emulator.test.ts`) on Firestore + Auth emulators                          |
| `npm run emulators`                                        | Auth, Firestore, Functions and Storage emulators and UI (project `demo-tada`)                                          |
| `npm run seed`                                             | Write the demo family into the running emulator (`SEED_PARENT_UID=<uid>` to link a sign-in)                            |
| `npm run seed:content`                                     | Write Growing Up content to production `mytada` (ADC; idempotent); emulator if `FIRESTORE_EMULATOR_HOST`               |
| `npm run backfill:names`                                   | One-off: ask kidNameVoice for name clips for kids that have none (`-- --check` read only; ADC; idempotent)             |
| `npm run migrate:buddies`                                  | One-off: give every kid a buddy and a new-palette colour (`-- --check` read only; ADC; idempotent)                     |
| `npm run tracker:sync`                                     | TaskTracker: every task's state → `tracker/board` on `mytada` (ADC; `-- --dry` prints only). Run by Deploy after merge |
| `npm run tracker:grant`                                    | One-off: `-- <email> [--revoke]` sets the `tracker: true` claim that may read the board (ADC)                          |
| `npm run check`                                            | lint + typecheck + unit tests + rules tests + functions emulator tests                                                 |
| `npm run typecheck`                                        | `tsc` in every workspace                                                                                               |
| `npm run lint` / `npm run format` / `npm run format:check` | ESLint / Prettier                                                                                                      |
| `npm run build`                                            | Build all workspaces (apps → `dist/`, functions → `functions/dist/`)                                                   |
| `npm run deploy:rules`                                     | Rules tests, then deploy Firestore rules + indexes and Storage rules                                                   |
| `npm run deploy:functions`                                 | lint/typecheck/test, then deploy functions (add `-- --only functions:<name>` style targets by hand)                    |
| `npm run deploy:admin` / `deploy:tv`                       | Unit tests + build, then deploy that Hosting site                                                                      |
| `npm run deploy:all`                                       | `check` + build, then deploy Firestore, functions and both sites                                                       |
| `npm run tv:apk`                                           | Web build → `cap sync` → Gradle release (JDK 21) → `apps/tv/dist-apk/TaDa-<version>-firetv.apk`                        |
| `npm run tv:install`                                       | `tv:apk` + `adb connect`/`install -r` to `$FIRETV` (required)                                                          |

Before saying something is done, run `npm run check && npm run build`. Any change to `firestore/firestore.rules` needs a matching test in `firestore/rules.test.ts` (and `storage/storage.rules` in `storage/storage.test.ts`).

## Folder map

```
apps/tv/
  src/nav/spatial.ts       pure nearest-neighbour D-pad algorithm (unit-tested)
  src/nav/useSpatialNav.ts keydown capture, default focus, lost-focus recovery, Back
  src/nav/Focusable.tsx    the only way to make something remote-reachable
  src/platform.ts          Capacitor platform check + remote Back button
  capacitor.config.ts      appId com.danielduartego.tada; TADA_TV_URL → server.url
  android/                 Capacitor Android project (Fire TV edits, see below)
  scripts/                 build-apk.sh, tv-install.sh
apps/admin/src/            parent admin: App.tsx (tabs Today/Routine/Calendar/Settings, hash routes, save toast), pages/ (one per Admin*.dc.html artboard), ui/ (tokens.css, brand.tsx = the TV's, parts.tsx, useReorder.tsx)
apps/admin/src/lib/        talk.ts (Talk page hold/release machine, liveTurn; pure), game.ts (Team Quest: kidQuest rows, shiftLevel, stepRounds; pure), routes.ts (hash routes, pure), today.ts (undo last, unlock override, weather sentence), summaries.ts (Settings rows, voice status), day.ts (Today's writes to days/{today}), weather.ts (useForecast), schedule.ts (day on/off, copy Monday), youtube.ts (link → id), places.ts (Open-Meteo city search), ordering.ts, save.ts
packages/shared/src/icons.ts  the icon set as data; TV and admin each render it with an identical ui/Icon.tsx (parity-tested)
packages/shared/src/brand.ts  tada brand: COLORS, KID_SHADES/KID_COLORS, BUDDY_SHAPES, buddy bodies, FACES, buddyFace, the sun MARK, migrateKid (tested, incl. contrast)
packages/shared/src/game/   Team Quest engine (pure, seeded `Rng`): skills.ts (SKILLS table, levels), questions.ts (makeQuestion, generators), clips.ts (GAME_CLIPS), progress.ts (levels, open skills, pickSkill, readProgress), round.ts (startRound/answer), settings.ts (gameSettings)
packages/shared/src/flags.ts  FLAGS (teamQuest: true since TASK-015)
functions/src/index.ts     exports every Cloud Function (setGlobalOptions sets region); thin onCall wrappers
functions/src/handlers.ts  callable logic (takes Ctx {db, auth, now}); tested on emulators in handlers.emulator.test.ts
functions/src/pairing.ts   pure pairing helpers: code alphabet, secret hashing, input validation
functions/src/calendar.ts  iCal parsing (ical.js), kid tagging, icon keywords, sync window (pure); sync.ts writes events/
functions/build.mjs        bundles into functions/dist/ (index.js + runtime-only package.json); that is the deploy source
functions/scripts/         dev-only tools, not deployed: demoFamily.ts (pure), seed.ts (emulator only), developmentContent.ts (Growing Up items), seedContent.ts, buddies.ts + migrateBuddies.ts
firestore/                 firestore.rules, firestore.indexes.json, rules.test.ts
storage/                   storage.rules (task voice clips only, family-scoped via Firestore lookups), storage.test.ts
packages/shared/src/       collections.ts, paths.ts, types.ts, dates.ts (ymd in family tz, ageInYears), api.ts (callable names + request/response types, defaults)
packages/shared/src/events.ts       calendar views for TV and admin: eventView, eventsOn, week, timeLabel, whoFor (pure)
packages/shared/src/development.ts  Growing Up: kidAgeKey, dailyIndex/dailyItem, growingUpToday, developmentIssues (pure)
apps/tv/src/lib/           firebase.ts (emulators only in vite dev), device.ts (deviceId/secret), session.ts (callables), live.ts (onSnapshot hooks)
apps/tv/src/screens/       Pairing, Home, ParentMenu, CartoonUnlocked, Player, TimeToGo (App.tsx: starting → pairing → home state machine)
apps/tv/src/ui/            tokens.css (tada tokens + bundled Bricolage Grotesque/Lexend), Icon.tsx, brand.tsx (Mark, Wordmark, Buddy, SunFace), parts.tsx (TaskTile, FullScreen), kidVars.ts
apps/tv/src/lib/week.ts    This week: seven columns from today and the kid filter (pure)
apps/tv/scripts/make-icons.ts regenerates launcher icons, the TV banner, splash screens and favicons from the shared mark
packages/shared/src/time.ts  formatTime/formatTimeOfDay/formatTimeAt: the only time-of-day formatter (12-hour, no leading zero; `{ ampm: true }` for lists that span the day)
packages/shared/src/morning.ts kid colour fallback, leave countdown, shouldShowTimeToGo, progress, cartoonUnlocked (pure, unit-tested; TV and admin)
apps/tv/src/lib/clock.ts   appNow(); in vite dev `?now=<ISO time>` shifts the TV clock for checking morning screens
apps/tv/src/lib/day.ts     TV writes to days/{today}: markDone, undoTask, resetToday, setCartoonOverride, markCartoonOpened
packages/shared/src/weather.ts Open-Meteo forecast URL, parsing, WMO code → icon/words (pure); apps/tv/src/lib/weather.ts adds useWeather (30 min refresh, device cache; `?weather=rain|cold|sunny|snow|hot` mocks it in vite dev)
packages/shared/src/clothing.ts clothing rules config: thresholds, items, per-kid and combined lists, wearRows (pure, unit-tested)
apps/tv/src/lib/game.ts    Team Quest on the TV: gameEntry, flowReducer, nextLiveIndex, questionTitle (pure, tested); gameSave.ts writes; screens/TeamQuest.tsx; ui/gameArt.tsx
apps/tv/src/lib/mix.ts     daily cartoon mix: buildPlaylist, playOrder, shuffle (pure, unit-tested); todayMix.ts saves/reuses it
apps/tv/src/lib/watch.ts   cartoon minutes accounting: meter (playing time only), save rounding, 2-minute warning (pure, unit-tested)
apps/tv/src/lib/playerSession.ts the cartoon session as a plain class (one YouTube player, minutes, played, stall recovery, skips); stall.ts = the pure stall steps
apps/tv/src/lib/youtube.ts IFrame Player API loader and the kids' player vars (origin = our https origin)
apps/tv/src/lib/sound.ts   Web Audio clips (voice + effect channels), Sound on/off pref, playPrompt (parent's clip first); scripts/make-audio.sh regenerates assets/audio
apps/tv/src/lib/resilience.ts offline banner timing, burn-in shift, idle dim (pure, unit-tested)
apps/tv/src/nav/okPress.ts OK = activate on release; 2 s hold = Parent mode (useOkKey.ts wires it)
docs/design/rebrand/       the approved tada design (2026-11-26): *.dc.html artboards (Brand first); DESIGN.md is the old v1 design
firebase.json              Firestore rules/indexes, functions (source functions/dist), 2 hosting targets, emulators
.firebaserc                project mytada + hosting targets admin → mytada-admin, tv → mytada-tv
docs/SPEC.md               product + architecture spec
.github/workflows/         ci.yml (checks on PRs and main), deploy.yml (checks → changed targets → tracker:sync, WIF); .github/actions/setup (Node, npm ci, Java + emulator cache)
scripts/setup-github-deploy.sh  one-time WIF + deploy service account setup (Daniel runs it)
scripts/protect-main.sh    branch protection on main (Daniel runs it; the bot can't)
.github/workflows/tests-first.yml  PR check: the first commit's tests fail there and pass at the head (functions/scripts/testsFirst.ts pure, testsFirstRun.ts runner)
.claude/settings.json      the agent's allow/deny lists; docs/security/AGENT-POLICY.md explains each rule (agentPolicy.test.ts keeps them in sync)
functions/scripts/deployTargets.ts  changed paths → deploy targets (pure, tested); deployPlan.ts is its CLI for the workflow
```

## Firestore rule: everything is under the family

**Every family-owned Firestore path starts with `families/{familyId}`.** Kids, tasks, days, events, videos, members and private are all subcollections of the family document. Never create a family-owned top-level collection, and never build a path string by hand. Use the helpers in `@tada/shared` (`familyDoc`, `kidsCol`, `dayDoc(familyId, 'yyyy-mm-dd')`, …), which reject ids that contain `/`.

The only top-level collections are the shared ones from the spec: `devices/{deviceId}`, `pairingCodes/{code}` and `content/development/ages/{ageKey}`, plus `tracker/board` (TaskTracker, TASK-022, not family data). Security rules must scope parents and TV devices to their own `families/{familyId}`. TV tokens may write only `days/{today}`, and only functions write `events`.

### Data model decisions (Phase 1, beyond the spec)

1. **The iCal URL is in `families/{fid}/private/calendar`** (`icalUrl`, `lastSyncAt`, `lastSyncError`), not on the family doc. TVs read the family doc, and the URL must stay parent and function only.
2. **Development content is at `content/development/ages/{ageKey}`.** The spec's 3-segment path is a collection, not a document. It is readable by any signed-in user and writable by no client.
3. **Who is who:**
   - A **parent** has `families/{fid}/members/{uid}`.
   - A **TV** has custom claims `{ role: 'tv', deviceId }` (`TvClaims`) **and** `devices/{deviceId}.familyId == fid`. Unlinking (setting `familyId` to null) cuts access immediately.
4. **"Today" for TV writes** is any date that is today somewhere in UTC-12..UTC+14, because rules can't do IANA timezones. Clients compute the day key with `ymd(now, family.timezone)`.
   - TVs may write only the `TV_DAY_FIELDS`, with `minutesWatched` an int from 0 to 1440.
   - TVs can never delete a day. Reset clears `kids`.
5. **Parents:**
   - read and update their family doc, with no create or delete;
   - full CRUD on kids, tasks, videos, days and private;
   - read-only on events and members;
   - may only unlink a device.
6. **Functions only (Admin SDK):** creating a family and its owner member, invites, `pairingCodes`, pairing devices, `events`, and device `lastSeenAt`.
7. **`days.cartoonOverride`** (`'unlocked' | 'locked'`) is Parent mode's force unlock or lock. Otherwise the unlock rule decides.

### Pairing (Phase 2)

1. A TV generates `deviceId` (`tv_` + 32 hex) and `deviceSecret` (128-bit hex) once and keeps them (Capacitor Preferences on Fire TV, localStorage in a browser). Only `sha256(secret)` is stored, as `secretHash` on `pairingCodes/{code}` and then `devices/{id}`.
2. Callables (all in `FUNCTIONS_REGION`, names in `CALLABLES`): `createPairingCode` (no auth; one live code per device; refuses a known device id with a different secret, or a linked TV), `claimPairingCode` (parent), `tvSession` (no auth; custom token uid `tv:{deviceId}` with `TvClaims` `{role, deviceId, familyId}`; bumps `lastSeenAt`), `createFamily` (signed-in user with no family), `unlinkDevice` (the TV unpairing itself; parents unlink through the rules instead).
3. Members store `uid`. A parent finds their family with `collectionGroup('members').where('uid', '==', me)`; a collection-group rule allows reading only your own member docs. `familyOf()` in handlers does the same server-side.
4. `pairingCodes.expiresAt` is a Firestore TTL field (`firestore.indexes.json`).
5. TV Home trusts only server snapshots of `devices/{id}` when deciding it was unlinked (a cached copy can lag after a re-pair).
6. Parent mode is hold OK for 2 s (`useOkKey`). Every D-pad target activates on OK **release**; the release that ends a hold activates nothing. Modals use `data-focus-scope` to keep the D-pad inside.

### Admin (TASK-005)

1. Every admin change saves on its own through `useSave()` (toast: Saving…, Saved, or the error). No global Save button.
2. Rules validate parent writes: kid `name` 1–30 and hex `color`; task `label` 1–24 and `icon` in `TASK_ICONS` (keep the list in `firestore.rules` in sync, the rules test loops over `TASK_ICONS`); video `youtubeId` 11 × `[A-Za-z0-9_-]`; `settings.cartoonMinutes` int 5–60.
3. New families get Mon–Fri leave times and destinations "School".

### Routine Quest (Phase 3)

1. **Time zones:** always compute with `effectiveTimeZone(family.timezone)` (`ymd` does it itself). BC is permanent UTC-7 since 2026-03-08; on stale tz data `America/Vancouver` is swapped for `America/Whitehorse`.
2. **Destinations** are per weekday (`settings.destinations`); an old single `destination` string still reads for every day with a leave time (`destinationFor`).
3. Cartoon time opens by itself once per day: `cartoonUnlockedAt` on today's doc, decided only on a server snapshot. Leave warnings at 10/5/1 min and Time to go at leave time run in `Home`.
4. The focus ring follows `:focus` and the `.is-focused` class (`syncFocusClass`), since `:focus` doesn't match while the page itself lacks focus. Focus with `focusElement`, not `el.focus()`.

### Cartoon player (Phase 4)

1. YouTube IFrame Player with `origin` = our origin; it plays on the Firestick from the hosted https app (TASK-006). The `/yt-test` diagnostic page was removed in TASK-010.
2. Only playing time counts. `minutesWatched` stays a whole number (rules: int 0–1440); each TV also keeps exact ms in prefs (`watchedKey`) and starts from the larger.
3. Remote in the player: OK pauses or plays, Left/Right change video (a window capture listener, ahead of the spatial nav), Back goes home and saves. Time to go replaces the player.

### Daily cartoon mix (TASK-017)

1. The first Watch press of the day saves `days/{today}.playlist` (video doc ids) in a transaction (`lib/todayMix.ts`); later presses, reloads and other TVs reuse it. Offline it uses the cached snapshot's playlist or builds one and queues the write.
2. Selection is pure in `apps/tv/src/lib/mix.ts`: leave out every id in the previous 2 days' `played`, Fisher–Yates with `crypto.getRandomValues`; fallbacks: exclude only yesterday's, then all videos (logged). `playOrder` adds videos added since, then the player loops.
3. A video playing ≥ 30 s is appended to `days/{today}.played` (`markPlayed`, arrayUnion). Rules: TVs set `playlist` once (list ≤ 200, never changed or removed); `played` grows by one id (`[A-Za-z0-9_-]{1,64}`) per write, ≤ 50, never shrinks.

### Team Quest (TASK-013, engine only)

1. `packages/shared/src/game/` is pure (no Firebase, no DOM); every random choice takes an `Rng` (`mulberry32(seed)` in tests). Skills and levels are data in `SKILLS` (id, `fromAge`, `generator`, levels with a parents' name and params); a new skill is new rows plus at most one generator. Never describe the ladders as a school curriculum.
2. `makeQuestion(skill, level, rng)` returns drawable data (`kind`, `promptClip`, `stem`, `options`, `answer`); options are unique and shuffled. `GAME_CLIPS` (84) is built from each generator's `clips()` plus the game lines, so prompts and clips can't drift. No kid names in clips (names are per-kid clips, TASK-018).
3. Per kid and skill: `{ level, streak, asked, right, lastAt }` (`lastAt` epoch ms). Start level `min(top, age − fromAge + 1)` (under 3 = 3). First tries only: 3 right in a row → up, 2 wrong → down (floor 1, top kept with a full streak = mastered, quarter weight). Always read docs through `readProgress`.
4. Rounds: `startRound(players, games, rng)` / `answer(state, i, now)` return new state; `TURNS_PER_KID = 5`; a wrong pick removes the card and the same kid retries; `toSave` is set when a turn ends.
5. Data: `families/{fid}/gameProgress/{kidId}` = `{ skills, rounds, updatedAt }` (`gameProgressDoc`); `days.gameRounds` (TV, int 0–50); `settings.game` `{ enabled, roundsPerDay 1–5 }`, read with `gameSettings()` (missing = on, 2).
6. Rules: members read gameProgress; parents and the family's TVs create/update with only `skills` (map ≤ 30), `rounds` (int 0–100000), `updatedAt`; a TV only for an existing `kids/{kidId}`; only parents delete.

### Team Quest on the TV (TASK-014)

1. `FLAGS.teamQuest` is on since TASK-015; `teamQuestOn()` also accepts `?teamQuest` or `?game=` in vite dev. `gameEntry` decides Play: flag + `gameSettings().enabled` + cartoons unlocked; once `days.gameRounds` reaches `roundsPerDay` it reads "More tomorrow!" and does nothing. The Ta-da screen always opens on Watch (`choiceFocus`; TASK-018); the home cartoon tile becomes Watch + Play. Parent mode "Play Team Quest now" ignores lock and cap; Reset today sets `gameRounds` to 0.
2. `screens/TeamQuest.tsx` runs the pure `flowReducer` (`lib/game.ts`): who → turn → right/wrong → turn → … → finale (no passing: one remote, TASK-018). Picks are taken only in `turn` (`acceptsPick`); Back asks "Stop playing?" (ignored during feedback) via App's `registerScreenBack`. A wrong card is disabled and focus moves to `nextLiveIndex`. Up/Down replay the prompt; 3 min idle goes home; no burn-in shift or dim during a round; Time to go replaces it.
3. Saving (`lib/gameSave.ts`): `saveTurn` merges one skill into `gameProgress/{kidId}` after each turn; a finished round `increment(1)`s `days.gameRounds` and each player's `rounds`; a stopped round doesn't count; practice rounds (`?game=<skill>:<level>`, dev) save nothing. `loadGames` waits 4 s for the server, then uses the cache.
4. Audio: `bash apps/tv/scripts/make-audio.sh game` speaks every `GAME_CLIPS` entry (listed by `scripts/game-clips.ts`) into `assets/audio/game/`; they load when the game opens (`preloadClips`), prompts on the voice channel. `sound.test.ts` checks one file per key.
5. Drawings: `ui/gameArt.tsx` (8 shapes, 6 counting objects, bars; dice groups up to 5, rows of five); colours `--g-*` in `tokens.css` (copied to the admin's).

### Team Quest in the admin (TASK-015)

1. `FLAGS.teamQuest` is **on** for every family. Settings live on Cartoons and games (`AdminCartoons.dc.html`): the on/off switch and Rounds a day (1–5), saved as the whole `settings.game` map (`gameSettingsPatch`; the rules want both keys).
2. Edit a kid shows `pages/TeamQuestCard.tsx` (`AdminKidEdit.dc.html`): rounds played and one row per skill from `kidQuest()` (`lib/game.ts`: open skills first, later ones greyed with "Opens at age N"). − and + call `shiftLevel` (clamped, streak reset) and merge that skill into `gameProgress/{kidId}`; Reset deletes the doc. One kid at a time: never compare kids.
3. Deleting a kid deletes `gameProgress/{kidId}` in the last batch with the kid (`kidDeletePlan` in `lib/kids.ts`).
4. Colour questions never mix red and orange (`CLOSE_COLOURS` in the engine).

### TV fixes, one remote, name voice (TASK-018)

1. **Watch or Play:** the Ta-da screen opens on Watch (`choiceFocus`), so the OK that checked the last task can't start a game. The game and the player end on the choice while unlocked (`afterChoice`; the player registers Back for it); Watch reads "See you tomorrow" once the minutes are used (`watchEntry`).
2. **One remote:** no Pass the remote phase or clip; after the reward the next kid's turn starts and says their name.
3. **Screen key listeners** (Team Quest's Up/Down, the player's Left/Right) act only while their scope is the innermost (`screenOwnsKeys`), so Parent mode over a game or the player can move. Parent mode restores focus on close (`restoreFocus`).
4. **Game voice** goes through `sayGame` (`lib/sound.ts`): one line at a time, parts in order (`turnLine`: name clip, "Your turn!", the question), always on (`voiceAllowed`); Sound off mutes cheers, chimes and routine prompts.
5. **Name clips:** `kidNameVoice` (Firestore trigger on `kids/{kidId}`) speaks the name with Cloud Text-to-Speech (`NAME_VOICE`, MP3) to Storage `kidNameAudioPath` = `families/{fid}/audio/kids/{kidId}-name` and sets `nameAudioUrl`, `nameAudioBy: 'auto'`, `nameAudioFor`. A parent's recording (`nameAudioBy: 'parent'`, Edit a kid → Name voice) always wins; "Use the automatic voice" clears it and the function remakes it. Decisions are pure in `@tada/shared` `nameVoice.ts`. The emulator has no Text-to-Speech (the trigger only logs). `npm run backfill:names` asks for clips for existing kids.
6. `TADA_WEBVIEW_DEBUG=1` with `tv:apk`/`tv:install` turns on WebView debugging (chrome://inspect over adb) for reproducing remote bugs on the stick; `sendevent /dev/input/event4 1 96 1` (DPAD_CENTER) simulates a real OK hold.

### Game host voice, ElevenLabs (TASK-020)

1. **Key:** Functions secret `ELEVENLABS_API_KEY` (Secret Manager), bound only to `generateGameVoice`, `previewGameVoice` and `kidNameVoice`. It is `unset` until Daniel sets it (`apiKeyOrNull`), and then the game keeps the built-in clips. Never send it to a client; `npm run build` ends with `scripts/no-secrets.mjs` (scans `apps/*/dist`), and `noSecrets.test.ts` checks the sources.
2. **Lines:** `GAME_VOICE_LINES` (`packages/shared/src/game/voice.ts`) = `GAME_CLIPS` + `EXTRA_VOICE_LINES` (`say-again`). Keys are file names: never reuse one for new words. Cost guard: `voicePlan` refuses a run over `MAX_VOICE_RUN_CHARS` (20,000).
3. **Data:** `settings.gameVoice` `{ voiceId, name? }` (rules: voice id `^[A-Za-z0-9]{10,40}$`); manifest `families/{fid}/gameVoices/{voiceId}` `{ voiceId, lines: {key: url}, total, status, chars, error? }`, members read, functions write; MP3s at `gameVoiceAudioPath` = `families/{fid}/audio/game/{voiceId}/{key}.mp3` (Storage: family reads, nobody writes).
4. **Generation:** `generateGameVoice` makes one batch (25 jobs) per call: missing lines, then kids' names whose `nameAudioVoice` isn't this voice. The admin calls it again until `remaining` is 0. It uses `eleven_multilingual_v2` (MP3 44.1 kHz/128k) and retries 429, 5xx and network errors with backoff. `storeInBucket` sets its own download token, because the Storage emulator refuses `getDownloadURL`.
5. **TV:** `withVoice` (`lib/game.ts`) swaps each `{game}` part for the manifest URL and falls back to the built-in clip. Home subscribes to the manifest; Team Quest preloads the common lines and the next question.
6. **Emulator:** put `ELEVENLABS_API_KEY=mock:<abs path to an mp3>` in `functions/dist/.secret.local` (after building the functions; delete it after). Every line is then that file.

### Answer by voice, the phone's Talk page (TASK-021)

1. The Fire TV remote's mic belongs to Alexa, so the phone is the mic. Admin `#/talk` (`pages/Talk.tsx`, no tab bar; the "tada talk" home screen shortcut via `public/talk.webmanifest`): one button, hold to talk, release to send, slide off to cancel; < 0.3 s ignored, 10 s cap sends. The state machine is pure (`lib/talk.ts` `talkStep`); a `Recorder` class owns MediaRecorder. Reached from Today and a floating Talk button while a game runs.
2. **Live turn:** the TV writes `families/{fid}/live/game` (`liveGameDoc`; `lib/liveGame.ts`): a whole new doc per turn (`turnIdOf` = round id + steps, so a wrong pick keeps it), `removed` after a wrong pick, `{ active: false }` at the round's end. The phone shows `kidName: title`; no game when inactive or > 10 min old (`liveTurn`).
3. **`answerByVoice`** (parent callable, `functions/src/voiceAnswer.ts`): ElevenLabs Speech to Text (`scribe_v1`, same `ELEVENLABS_API_KEY`; the key needs the speech_to_text permission, else "Turn on Speech to Text for the ElevenLabs key."), then `matchAnswer` (`@tada/shared` `game/voiceAnswer.ts`: per-card strong/weak words, plurals, one-edit near misses, shared words ignored, a card wins only alone). Writes `voiceAnswer` `{ id, turnId, option | 'notUnderstood', transcript, at }` in a transaction that checks the turn. Audio is never stored; logs carry only `matched`, bytes and ms.
4. **TV:** `voiceAction` (`lib/game.ts`) acts on each answer once, only for this turn while a card can be picked (first input wins): a match is a pick; not understood says `say-again`, from the 2nd miss `pick-remote` and focuses `middleLive`. Mic badge "Answer on the phone or with the remote".
5. **Rules:** `live/{docId}` only `game`; members read; the family's TVs write the turn but never set or change `voiceAnswer` (they keep it or drop it); parents write all of it (and delete).
6. Host lines `say-again` and `pick-remote` are `EXTRA_VOICE_LINES`; `make-audio.sh game` now speaks all of `GAME_VOICE_LINES` (the sound test checks one file per key). Emulator: with `mock:<file>` as the key, Speech to Text hears the words in `<file>.txt`.

### Talk follow-ups (TASK-023)

1. **Daily cap:** `answerByVoice` counts each answer in `families/{fid}/private/voiceUsage` `{ day, count, seconds }` (`voiceUsageDoc`, functions only; `addVoiceAnswer` rolls over at the family's midnight) before any audio is sent. At `MAX_VOICE_ANSWERS_PER_DAY` (300) it refuses with `VOICE_LIMIT_TEXT` and writes a `voiceAnswer` with option `dailyLimit`; the TV's badge then says so and asks for the remote. The phone sends `seconds` (hold time); logs carry it.
2. **Judged result:** after a voice pick the TV writes `voiceResult { answerId, right }` (rules: the TV may write it; shape checked) and carries it into the next turn's doc. The Talk page matches `answerId` (from the callable's response) and shows "✓ Right!" (Leaf) or "Try again" (Tomato) for 2 s (`JUDGED_MS`).
3. **TaskTracker "?":** `needsAnswer` shows it only on the latest done task whose report asks something, and on blocked tasks (the CTO answers questions before the next task).

### TaskTracker (TASK-022)

1. Daniel's private board at `/task-tracker` on the admin site: its own Vite entry (`apps/admin/task-tracker/index.html` → `src/tracker/`), its own dark look (Inter bundled, openbot.run style, an original bot icon), no link from the parent app. Hosting rewrites `/task-tracker{,/**}` to its page.
2. Data: `npm run tracker:sync` (`functions/scripts/trackerSync.ts`) parses `docs/tasks/TASK-*.md` and reports (`trackerParse.ts`, pure, tested on every real file), adds git dates and checked commit hashes, and writes the top-level doc `tracker/board` (`trackerBoardDoc`). The Deploy workflow runs it after every merge to `main` (TASK-030); Claude Code no longer runs it (TASK-031).
3. Rules: `tracker/*` is read only with the custom claim `tracker: true` (`npm run tracker:grant -- <email>`); no client writes. The page refreshes the token on load and shows "Not available" without the claim. Task data never goes into the bundle.

### Cartoon playback (TASK-026)

1. **One player per session:** `Player.tsx` only creates a `PlayerSession` (`lib/playerSession.ts`) on open and passes it new props with `update()`; the session owns the single YouTube player until Back. Its dependencies (YouTube, Firestore, prefs, clock) are injected, so `playerSession.test.ts` runs it with a fake player and fake timers.
2. **Stalls** (`lib/stall.ts`, pure): when the player should play (no OK pause, page visible) but isn't playing, after 10 s it calls `playVideo()`, at 15 s reloads at the same second, at 20 s skips (`STALL_MS`, `STEP_MS`). YouTube pausing by itself counts as a stall; the kid's pause doesn't.
3. **Errors:** every onError skips (after 1.5 s). The video's own errors (2, 100, 101, 150) set `videos/{id}.tvError` `{ code, at, by }` (`markVideoBroken`; rules: a TV may write only `tvError`, `by: 'tv'`, `at == request.time`), and sessions leave flagged videos out. Error 5 first reloads the video once where it was; 152/153 are about our page and never flag.
4. **Admin Check videos** (Cartoons): oEmbed plus a hidden muted IFrame player per video (`lib/videoCheck.ts` pure, `lib/ytFrame.ts`); flags broken ones (`by: 'check'`) and clears flags that pass; flagged rows show "Can't play on the TV…".
5. **Cause found on the stick (1 GB, Fire OS 7):** with YouTube/Netflix still in memory the swap is full and the WebView's YouTube player stutters (playing/buffering every 2–5 s) for the first minutes. YouTube ignores quality requests from embeds (a smaller iframe still got 1080p), so the TV lightens its own load instead: home isn't painted under the player (`.home-stage.covered`), no burn-in shift under the player, and the badge state changes once a minute.
6. **Weather words:** `precip` (`rain`/`snow`/`mixed`, from the daily `rain_sum`, `showers_sum`, `snowfall_sum`) makes the footer say "rain 70%", "snow 70%" or "rain or snow 70%".

### Slow Firestick tip (TASK-027)

1. Settings › TVs shows `SLOW_TV_TIP` (`@tada/shared` `slowTv.ts`) under each TV; never on the TV's screens.
2. The player session counts stall recoveries: more than 3 in 5 minutes (`isSlowBurst`) → `reportSlow` once per session → `devices/{id}.lastSlowAt`. A session that played ≥ 5 min without that → `lastSmoothAt` (once a day, pref `tada.smooth.<day>`; `apps/tv/src/lib/slowTv.ts`).
3. `slowNotice` highlights the tip ("Your TV was slow this morning / yesterday / on Monday") until a smooth day _after_ the slow day, in the family zone.
4. Rules: a linked TV may update only `lastSlowAt`/`lastSmoothAt` on its own device doc, each `== request.time`; parents still may only unlink.

### Weather model (TASK-025)

1. `forecastUrl` adds `models=gem_seamless` for places in Canada (`weatherModel`, a lat/lon box): Open-Meteo's default picked GFS for the family's valley town, 2–4 °C warm in the valley against Environment Canada. Elsewhere the default stays. The TV's device cache key includes the model.
2. Tests use recorded responses (a western Canadian valley town, coordinates swapped for Kingston, ON's) in `apps/tv/src/lib/fixtures/` (GEM and the old default on 2026-12-08, a below-zero 2026-12-06).
3. The home footer shows weather (icon, current temperature, "Rainy, rain 87%") and today's event; no Wear chips.

### Weather now vs today (TASK-039)

1. The footer icon and sky word come from `current.weather_code` with `current.is_day` (`Forecast.nowCode`, `isDay`): night says "Clear"/"Mostly clear" with the `moon` icon. `code` stays the day's (clothing, the stale view). High, low and chance stay daily; the chance is the highest hourly `precipitation_probability` from the current hour to midnight (midnight's is last night's).
2. `precipKind(rainMm, snowCm, high, low)`: the day's totals when anything falls, else high ≤ 1 °C snow, low ≥ 3 °C rain, between "rain or snow".
3. `weatherView` (TV): "Updated 7:10" after 35 min or offline; after `CURRENT_MAX_MS` (2 h) no temperature or sky for now, only "High 4°, low -2°, rain or snow 33%". The hook refetches when the app is visible again after 30 min; the device cache key is `tada.weather.v2`.
4. Checked against Environment Canada's SWOB observations (`api.weather.gc.ca/collections/swob-realtime`); the grid cell is 18 m above the valley station, so no `elevation` parameter.

### Kids calendar (Phase 6)

1. `syncKidsCalendar` (every 15 min, all families) and the callable `syncCalendarNow` (admin "Sync now", also run after saving or removing the address) live in `functions/src/sync.ts`; parsing, kid tagging and icon keywords are pure in `functions/src/calendar.ts` (ical.js), tested with `functions/src/fixtures/*.ics`.
2. Events cover [midnight today, +30 days) in the family's effective zone. Doc id = hash(UID, original start), so moved occurrences keep their id; only changed events are written, and events the feed dropped (or that passed) are deleted. No address → all events deleted.
3. `events/{id}`: `title, start, end, allDay, kidIds, icon`. `kidIds` empty means everyone; all-day events start at midnight in the family zone, `end` exclusive.
4. `private/calendar`: parents may only set or clear `icalUrl`, which must match `GOOGLE_ICAL_URL` (rules `validCalendar`); `lastSyncAt/Count/Error` are the function's. The function only fetches Google addresses (plus `http://127.0.0.1` in the emulator).
5. The Functions web SDK appends " [400]" to callable error messages; admin's `errorText` strips it.

### Rebrand (TASK-011)

1. Brand data lives in `@tada/shared` `brand.ts`; the TV draws it in `ui/brand.tsx`. Tokens in `tokens.css` mirror `COLORS`/`KID_SHADES`. Fonts: Bricolage Grotesque (variable, opsz) for names, numbers and headings; Lexend for labels.
2. **Kids:** `color` is one of `KID_COLORS` (Tomato, Lagoon, Grape, Honey) and `buddy` one of `BUDDY_SHAPES` (rules enforce both; the test loops over them). The face shows progress: `buddyFace(done, total)` (sleepy, waking, smile with 1 to go, joy).
3. Text contrast is tested in `brand.test.ts`: every pair is ≥ 4.5:1, except white on Tomato/Lagoon tiles, which is only used for large text (≥ 3:1). Honey tiles use Ink text.
4. Home: tiles have two states, to do (plain card) and done (tint + check); the focused to-do tile is filled in the kid's colour and lifted (TASK-018), and focus opens on the first undone task. The focus ring is an 8px Ink outline with an 8px offset (`.focusable:focus`, `.is-focused`).
5. `FLAGS.teamQuest` turns Play on (on since TASK-015).

### Parent app rebrand (TASK-012)

1. Four tabs: **Today, Routine, Calendar, Settings**; Kids, Schedule, Cartoons and games, Family and location and TVs are under Settings. Hash routes are parsed in `lib/routes.ts` (TASK-005's `#/kids` style links still open). Wide screens get the same column, centred, max 480px.
2. **Today** writes `days/{today}` like Parent mode on the TV (`lib/day.ts`): tap a square to check or uncheck, Undo last (the newest completion), Unlock/Lock (`cartoonOverride`, cleared when the rule already agrees: `overrideFor`), Reset today. Parents may write any family day (rules tests cover these writes).
3. `ui/brand.tsx` is identical in the TV and the admin (`brand.test.tsx` checks), and `ui/tokens.css` is a copy of the TV's. The buddy picker's option i is `BUDDY_SHAPES[i]` in `KID_COLORS[i]`.
4. **Voice:** tasks store `audioSeconds` (rules: number 0–11) with `audioUrl`; the Routine row shows "Your voice, 3 s", "Built-in voice" (`VOICE_ICONS`, tested against `assets/audio/prompt-*.m4a`) or "No voice yet".
5. Lists reorder by dragging the handle or with the arrow keys on it (`ui/useReorder.tsx`). Team Quest parts (Edit a kid, Cartoons and games) show with `FLAGS.teamQuest` (on since TASK-015).

### Polish (TASK-010, v1)

1. **Task voice:** admin Routine records (MediaRecorder, ≤ 10 s) or uploads (audio/*, ≤ 1 MB, ≤ 10 s) a clip to Storage `taskAudioPath(fid, taskId)` = `families/{fid}/audio/{taskId}` and sets `audioUrl` (rules: a Storage download URL). The TV plays it with an `<audio>` element (no CORS needed), falling back to the built-in clip.
2. **Storage rules** use cross-service lookups: parent = `members/{uid}` exists; TV = `devices/{deviceId}.familyId == fid`. The Storage tests load the Firestore rules too.
3. **App Check:** `apps/*/src/lib/appCheck.ts` starts reCAPTCHA Enterprise only when `VITE_RECAPTCHA_ENTERPRISE_KEY` is set (never on emulators). `createPairingCode`, `tvSession`, `claimPairingCode` use `enforceAppCheck: APPCHECK_ENFORCE` (param in `functions/.env.mytada`, copied to dist by build.mjs; false = monitoring, each call logs `appcheck` valid/missing).
4. **Clothing:** `wearRows` merges identical lists ("Both"). Time to go lists everyone's items and the admin Today line says them; the home footer has no clothing chips since TASK-025.
5. **Resilience:** offline banner after 30 s of cache-only snapshots or `navigator.onLine` false; the home stage shifts ≤ 4 px every 5 min; it dims to 60% after 10 idle minutes outside the morning window (never while cartoons play).

### Growing Up (TASK-009)

1. `content/development/ages/{3y,4y,5y}` = `{ items: DevelopmentItem[] }` (`id, area: social|language|thinking|movement, kind: tip|activity, title, body, icon`). The source is `functions/scripts/developmentContent.ts`; its test runs `developmentIssues` (≤ 2 sentences, known icon, no medical wording). Never reuse an id.
2. One item per kid per day: `(day number + hash(kidId)) mod n`, so it is stable all day and walks the whole list. The TV rail card and full screen and the admin Kids page use the same `growingUpToday`.

## TV app conventions (D-pad)

- The approach is ported from the Black Pearl IPTV app (`~/Development/REA/IPTV/black-pearl/src/tv.js`). Arrow keys are captured. The next target is the focusable with the lowest `main-axis gap + 2 × cross-axis offset`, with 2px overlap tolerance.
- Everything reachable with the remote is a `<Focusable>` (a `<button data-focus>`). Mark the element a screen should open on with `isDefault` (`data-focus-default`). If focus is ever lost, it returns there. Later phases point this at the first undone task.
- OK/Enter is the native button click. Back is `Escape` in the browser and the remote Back button (`@capacitor/app` `backButton`) on Fire TV. Unhandled Back at the root exits the app.
- Design for 10-foot viewing: tiles at least 200px, large type, high-contrast focus ring (`.focusable:focus-visible`, `.firetv .focusable:focus`).
- Test with arrow keys in a desktop browser at 1920×1080 first, then on the Firestick.

## Fire TV packaging

- `index.html` has `<meta name="viewport" content="width=1920">`. `MainActivity` turns on wide viewport and overview mode with initial scale 0, so the WebView scales the 1920 layout to the TV. It also sets `FLAG_KEEP_SCREEN_ON` (the spec's screensaver risk) and allows media autoplay (YouTube).
- `AndroidManifest.xml` adds the `LEANBACK_LAUNCHER` category and `android:banner`, and marks touchscreen and leanback `required=false`. The banner is a placeholder until Phase 8.
- By default the APK bundles `apps/tv/dist`. Set `TADA_TV_URL=<hosted tv url>` when running `tv:apk` to load the hosted app instead, so most updates ship with a Hosting deploy and no new APK. For live dev on the stick, use `TADA_TV_URL=http://<mac-ip>:5173`.
- **Icons (TASK-024):** sources in `apps/tv/brand/` (SVGs written by `apps/tv/scripts/make-icons.ts` from the shared mark and `wordmark.svg`, the wordmark outlined by `brand/outline-wordmark.py`); `npx tsx apps/tv/scripts/make-icons.ts` renders every PNG (launcher, adaptive foreground, banners xhdpi–xxxhdpi, splash, admin PWA icons, `brand/preview.png`). Fire OS shows a sideloaded app's **icon** (on a grey card), not its banner, and the Amazon Appstore caches that icon (keyed by package; it survives updates and even uninstalls). `adb shell pm trim-caches 999G` (caches only) refreshes it; `build.gradle` also sets `versionCode` to the git commit count so each APK is newer.
- **Daniel's Firestick runs the hosted build** (every install since TASK-002 used `TADA_TV_URL=https://mytada-tv.web.app`). A `deploy:tv` reaches it on the next app launch; reinstall the APK only when native Android code, plugins, icons or the Capacitor config change. Always install with `TADA_TV_URL=https://mytada-tv.web.app npm run tv:install`.
- Release signing reads `~/.tada/signing.properties` (storeFile, storePassword, keyAlias, keyPassword) and falls back to the debug key. Never commit keystores.
- Requires JDK 21 and the Android SDK at `~/Library/Android/sdk`. The Fire TV needs ADB debugging enabled (Settings → My Fire TV → Developer Options).

## Secrets and config

- Firebase web config goes in `apps/admin/.env.local` and `apps/tv/.env.local` (`VITE_FIREBASE_*`, plus `VITE_USE_EMULATORS=true` for dev). These files are gitignored. Commit only the `.env.example` files. The raw console snippets `docs/Admin.txt` and `docs/TV.txt` are gitignored too.
- In emulator mode the apps must initialise Firebase with `projectId: 'demo-tada'`, so they see the seeded data. Emulator mode is `import.meta.env.DEV && VITE_USE_EMULATORS === 'true'`: `.env.local` also applies to `vite build`, so the DEV check keeps deployed builds on the real project.
- Custom tokens (`tvSession`) need the functions' runtime service account to have **Service Account Token Creator** on itself (`iam.serviceAccounts.signBlob`).
- **Never commit service account keys.**

## Deployment rules (TASK-030: deploys run only in GitHub Actions)

- **Claude Code never pushes to `main`, never merges and never deploys (TASK-031).** Every task is a branch `task/NNN-…` and a PR labelled `ai-authored`, opened by the bot account `danielduartego-tadabot`; the first commit holds only the tests (the `tests-first` check). Rules and reasons: `docs/security/AGENT-POLICY.md` (`.claude/settings.json`); `main` is protected (`scripts/protect-main.sh`, Daniel's).
- **Review gates (TASK-032):** risky paths need Daniel as code owner (`.github/CODEOWNERS`, `docs/security/RISK-PATHS.md`); the `deps` check blocks new or upgraded direct dependencies and new high advisories until Daniel's `deps-approved` (`functions/scripts/depsGate.ts`, run with Node's type stripping, never installing the PR's packages; `deps-comment.yml` posts its table); `ai-review.yml` has Claude Sonnet comment on every PR (`[blocker]`/`[should]`/`[nit]`, never approves). A merged task PR is `done` in TaskTracker (`mergedTasks`). Labels: `docs/security/METRICS.md`.
- **Trust metrics (TASK-033):** `scripts/trust-metrics.ts` (weekly `metrics.yml`, Mondays; WIF) counts PRs with `@tada/shared` `computeTrust` into `tracker/metrics` + `tracker/metrics-YYYY-WW` (`trackerMetricsDoc`); TaskTracker's Trust tab (`#trust`) shows six cards with weekly trends. A failed check is a catch only if a later commit made it pass; a pass on a re-run of the same commit is a flaky run (`judgeFailure`, TASK-034); a pass after Daniel's `deps-approved`/`no-tests` label is approved, and an `ai-review` run that posted nothing ends red as `review-missing` (`reviewPosted.ts`, TASK-038); no weekly metrics PR. `--report-only` refreshes `docs/security/METRICS-REPORT.md` in a task PR. `tests-first` passes Dependabot PRs by itself (`skipReason`); `ai-review` runs on opened/ready_for_review and when Daniel adds the `ai-review` label (removed after). Commits of TASK-001–027 link to `tada-archive` (`commitUrl`). CTO edits to `docs/STATUS.md`/`docs/tasks/*` go in each PR as a `docs: CTO notes` commit.
- **Deploys happen only through GitHub Actions after a merge to `main`.** Never run `npm run deploy:*` or `firebase deploy` from a Mac. The `deploy:*` scripts stay for emergencies Daniel runs himself.
- `.github/workflows/ci.yml` runs on every PR and push to `main`: Lint, Typecheck, Unit tests, Rules tests (emulators), Functions tests (emulators), Build (one job each, the required checks).
- `.github/workflows/deploy.yml` on push to `main`: the same checks (calls `ci.yml`), then deploys only the targets whose files changed (`functions/scripts/deployTargets.ts`, the README's path rules; tests, fixtures, dev scripts and the APK shell deploy nothing), then `tracker:sync`. Manual runs (Actions › Deploy › Run workflow) pick `all`, `rules`, `functions`, `admin`, `tv`, `content` (seed:content) or `tracker`, with a dry-run box.
- Sign-in is Workload Identity Federation: deploy account `github-deploy@`, provider limited to `danielduartego/tada` on `refs/heads/main`. No JSON keys anywhere. `scripts/setup-github-deploy.sh` (Daniel, once; `--dry-run` prints the commands) sets it up and prints the repo variables `GCP_PROJECT`, `WIF_PROVIDER`, `DEPLOY_SA`, plus `ADMIN_ENV`/`TV_ENV` (the apps' `VITE_*` web config, written to `.env.production.local` in the job). Without them the deploy job stops with "Deploy is not set up"; CI still runs.
- A missing permission in a deploy is fixed by adding the role to `ROLES` in the setup script (with its reason) and Daniel re-running it; never widen to Owner or Editor.
- Develop and test against the emulators. Never deploy Firestore rules that weren't run through the rules tests (CI runs them before every deploy).
- After a push, report the Deploy run's result and the live URLs from its summary.

## Privacy (TASK-028): the repo is public

Reports, commits, PRs, task files, screenshots and fixtures never contain real names, addresses, emails, phone numbers, IPs or device names (nor the family's town, videos, calendar or production ids). Screenshots only from seeded/emulator data, or blurred. Use the seed's Theo and Ava (or Mila and Noor), Vancouver or Kingston, ON, and `$FIRETV`. Details: [docs/PRIVACY-RULES.md](docs/PRIVACY-RULES.md).

## Working style

- One task per session, on its own branch and PR (`/next`). Tests first, in their own commit.
- Write tests for the logic parts: unlock rule, countdown math, clothing rules, iCal parsing, spatial nav.
- Black Pearl is reference-only. Never modify it.
