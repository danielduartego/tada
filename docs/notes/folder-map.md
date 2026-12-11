# Folder map

Where things live, in full. CLAUDE.md has the short map. Moved from CLAUDE.md in TASK-040.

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
.claude/commands/          next.md (the developer's flow), cto.md (CTO session), ship.md (runs the developer subagent after Daniel's go); docs/notes/cto.md
.claude/agents/developer.md  the developer subagent: /next in a fresh context, same allowlist
functions/scripts/deployTargets.ts  changed paths → deploy targets (pure, tested); deployPlan.ts is its CLI for the workflow
```

## Stack in full

- **npm workspaces** monorepo, Node 24 LTS (`.nvmrc`, engines `>=24.12`; TASK-036), TypeScript strict everywhere.
- **apps/tv**: React + Vite, fixed 1920×1080 layout, D-pad spatial navigation. Wrapped for Fire TV with Capacitor 8 (Android).
- **apps/admin**: React + Vite, mobile-first, served from Firebase Hosting.
- **functions**: Firebase Cloud Functions (TypeScript, runtime `nodejs24`, GA in the Firebase CLI; TASK-036), bundled with esbuild (`target: 'node24'`).
- **Firebase JS SDK 13** (TASK-035) in the root, admin and TV. Its packages declare `node >= 24.12`, which is why the repo moved to Node 24 (TASK-036). The functions use `firebase-admin`, not the web SDK. Admin sign-out goes through `signOutOrSay` (`apps/admin/src/lib/signOut.ts`), because `signOut()` now rejects while IndexedDB is busy.
- **packages/shared** (`@tada/shared`): Firestore types, collection names and path builders. It is TS source only, imported directly by all three.
- **Firebase** project **`mytada`** (`.firebaserc`): Firestore in `northamerica-northeast1` (Montreal, permanent), Functions in the same region (`FUNCTIONS_REGION`), Auth (Google for parents, custom tokens for TVs), Hosting sites `mytada-admin` (target `admin`) and `mytada-tv` (target `tv`), and Storage. **Local dev and tests always use the emulators under the offline project `demo-tada`, never `mytada`.**
- Tooling: ESLint 10 flat config, Prettier, Vitest 5 (projects: shared, tv, admin, functions; rules tests run separately on the emulator).
