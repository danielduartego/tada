# TASK-002: TV shell, TV pairing and minimal admin sign-in

Status: done. Two one-time console steps are still needed before pairing works live; see "Action needed".
Date: 2026-11-10

## Action needed (Daniel, about 2 minutes, one time)

Everything is deployed. Two Firebase project settings that I can't change from here still block live pairing.

1. **Authorize the admin domain for Google sign-in.**
   - In the Firebase console, go to Authentication → Settings → Authorized domains → Add domain, and add `mytada-admin.web.app`.
   - Right now, signing in on the live admin fails with `auth/unauthorized-domain`. The page now says so instead of failing silently.
2. **Let the functions sign custom tokens**, which `tvSession` needs to log the TV in.
   - Grant the runtime service account the "Service Account Token Creator" role on itself.
   - Without it, `tvSession` fails with `iam.serviceAccounts.signBlob` denied once a code is claimed.

   ```sh
   gcloud auth login   # your gcloud is signed in to a work account with expired credentials
   gcloud services enable iamcredentials.googleapis.com --project mytada
   gcloud iam service-accounts add-iam-policy-binding \
     <project-number>-compute@developer.gserviceaccount.com \
     --member=serviceAccount:<project-number>-compute@developer.gserviceaccount.com \
     --role=roles/iam.serviceAccountTokenCreator --project mytada
   ```

   Console alternative: IAM & Admin → Service accounts → "Default compute service account" → Permissions → Grant access → the same account → "Service Account Token Creator".

   I couldn't confirm this one live: it needs a signed-in parent to claim a code first, and that is step 1. If pairing still fails after both steps, the function logs (`firebase functions:log --only tvSession`) will show why.

## What changed

**Functions** (`functions/src/`). The logic is in `handlers.ts` and the `onCall` wrappers are in `index.ts`.

- `createPairingCode` (no auth):
  - Gives out 6-character codes from `PAIRING_CODE_ALPHABET`; there's no 0, O, 1, I or L.
  - Codes last 10 minutes.
  - Each device has at most one live code; older ones are deleted in the same transaction.
  - Only `sha256(secret)` is stored.
  - Refuses a known device id with a different secret, so nobody can take over another TV's id.
  - Refuses a TV that is already linked.
- `claimPairingCode` (parent):
  - Finds the caller's family and checks the code and its expiry.
  - Refuses a TV that is linked to another family.
  - Writes `devices/{id}` (familyId, name, pairedAt, secretHash) and deletes the code.
  - Wrong and expired codes both get "Code not found or expired".
- `tvSession` (no auth):
  - Checks the secret in constant time.
  - Returns a custom token (uid `tv:{deviceId}`, claims `{role:'tv', deviceId, familyId}`) and bumps `lastSeenAt`.
  - Otherwise returns `{status:'pending'}`.
- `createFamily` (signed-in user with no family): creates the family with the spec defaults (`DEFAULT_FAMILY_SETTINGS`, `location: null`) and the caller as owner, in one transaction.
- `unlinkDevice` (TV token only): Parent mode's "Unpair this TV". Parents unlink through the existing rule, which only allows `familyId → null`.

**Shared**

- `api.ts`: callable names, request and response types, `DEFAULT_FAMILY_SETTINGS`, `DEFAULT_TV_NAME`.
- New fields:
  - `Member.uid`
  - `Device.secretHash`
  - `PairingCode.secretHash`
  - `TvClaims.familyId`
- `Family.location` can now be `null` (set in admin later).

**Rules and indexes**

- A collection-group rule `/{path=**}/members/{id}` lets a signed-in user read only member docs whose `uid` is their own. That's how admin finds "my family". It has tests for own, other, unfiltered and anonymous queries.
- `firestore.indexes.json` has a collection-group index on `members.uid`, and `pairingCodes.expiresAt` is a TTL field, so abandoned codes get deleted automatically.
- `storage/storage.rules` denies everything, with a test, and is wired into `firebase.json`, the emulators, `test:rules` and `deploy:rules`.

**TV** (`apps/tv/src/`)

- `lib/device.ts`: `deviceId` (`tv_` + 32 hex) and `deviceSecret` (128-bit hex). They're stored with Capacitor Preferences on Fire TV and localStorage in a browser.
- `App.tsx` is a state machine: starting → pairing or home, plus offline with a 5-second retry.
  - A stored session skips pairing. `tvSession` still runs in the background to bump `lastSeenAt` and notice an unlink.
- `screens/Pairing.tsx`:
  - big code, the admin URL, and a mm:ss countdown on the TV's own clock
  - polls `tvSession` every 3 s
  - gets a new code when the old one expires
- `screens/Home.tsx`: everything is live from Firestore.
  - top bar with the family name and a clock and date in the family timezone
  - one column per kid, ordered by `order`, with an avatar placeholder in the kid's colour, the name and `ageInYears`
  - active tasks in each column, as icon plus label
  - Weather and Today placeholder cards, and the locked cartoon tile
  - empty states "Add kids in the admin" and "Add tasks in the admin"
  - opens focused on the first task
  - goes back to pairing when the device doc is unlinked (server snapshots only) or access is revoked
- `screens/ParentMenu.tsx`: "Unpair this TV" and "Close". Back closes it.
- `nav/useHoldOk.ts`: hold OK for 2 s to open the menu.
- `nav/useSpatialNav.ts`: `data-focus-scope` keeps the D-pad inside an open modal, and `ensureFocus()` recovers lost focus.
- The hardcoded `KIDS`, task labels and "Last pressed" are gone.
- In a desktop browser, the 1920×1080 stage is scaled to fit the window.

**Admin** (`apps/admin/src/`)

- Google sign-in, with redirect as a fallback when the popup is blocked.
- "Create your family": name, and a timezone picker that defaults to the browser's zone.
- Devices: pair with code and TV name, a live list of TVs with "Last seen", and Unlink with a confirm step.
- The placeholder text is gone.

**Tooling**

- `npm run test:functions` runs the callable tests on the Firestore and Auth emulators. It's part of `check` and `deploy:functions`.
- `npm run emulators` now starts only auth, firestore, functions and storage. It was broken before: the Hosting emulator failed on `demo-tada` because the hosting targets exist only for `mytada`.
- `.gitignore`: `lib/` was hiding `apps/*/src/lib/`, so I added an exception.
- CLAUDE.md now covers the commands, the folder map and a new "Pairing (Phase 2)" section of decisions.

## Tests and build

- `npm run check`: passed.
  - lint and typecheck
  - unit tests: 37 (pairing helpers, home helpers, device credentials, admin formatting, seed)
  - Firestore rules: 26
  - Storage rules: 1
  - functions on the emulators: 18
- `npm run build`: passed. The production bundles contain no emulator code: `usingEmulators` is gated on `import.meta.env.DEV`, so Vite strips it.

The functions emulator tests cover:

- the code format and 10-minute expiry
- only the hash being stored
- one live code per device
- bad input
- a device id hijack
- an already-linked TV
- a successful claim with name normalisation and the default name
- wrong and expired codes
- no auth, and a parent with no family
- the cross-family claim being denied
- pending, then a linked token with the exact claims shape and uid
- `lastSeenAt` updates
- a wrong secret
- unlinked → pending
- `createFamily` defaults, already-exists, validation, and TVs refused
- `unlinkDevice` for a TV only

### Browser end to end (emulators, headless Chrome at 1920×1080)

1. TV shows a code → a wrong code gets "Code not found or expired" → the parent claims → the TV switches to Demo Family with Theo (Age 3) and Ava (Age 5), 6 tasks each. Focus opens on "Wake up".
2. D-pad Right and Down move between tiles and into the rail.
3. Live updates: adding a third kid and deactivating a task re-render within a second.
4. Holding OK for 2 s opens Parent mode, and the D-pad stays inside the menu. Back closes it.
5. Reloading goes straight to home, with no pairing.
6. Unlinking from the parent side sends the TV back to pairing. Re-pairing works. "Unpair this TV" from Parent mode sends it back to pairing.
7. **Admin UI**, driven through the Auth emulator's Google popup:
   - create family "The Testers"
   - pair the TV from the Devices page; the TV shows "The Testers" with "Add kids in the admin"
   - "Last seen just now"
   - a wrong code shows the friendly error
   - Unlink with confirm empties the list, and the TV goes back to pairing

The run found and fixed three bugs:

- **Held OK clicked "Close".** The held key's auto-repeat clicked the menu's default button as soon as the menu opened. The hook now swallows repeats until OK is released.
- **Two codes raced.** React StrictMode in dev ran two overlapping `createPairingCode` calls, so the screen could show a code the server had already replaced. Concurrent calls now share one request.
- **Stuck after re-pair.** After a re-pair, a cached "unlinked" device snapshot, plus a lost state transition, left the TV on "Starting…". Home now trusts only server snapshots, the resolver is keyed on the phase object, and unlink fires once per session.

## Ship

- Pushed: `26732eb` (TASK-002 code) and `a8d256f` (sign-in error message, Android Preferences plugin) to https://github.com/danielduartego/tada.
- `deploy:rules`: Firestore rules, indexes (`members.uid` collection-group index and `pairingCodes.expiresAt` TTL) and Storage rules released.
- `deploy:functions`:
  - The first attempt failed with a 403 because this was the project's first functions deploy, and the Cloud Functions, Cloud Build and Artifact Registry APIs were being enabled. Same script, after 90 s: all 5 functions created in `northamerica-northeast1`: `claimPairingCode`, `createFamily`, `createPairingCode`, `tvSession`, `unlinkDevice`.
  - The CLI then reported a missing container-image cleanup policy. I set it with `firebase functions:artifacts:setpolicy --location northamerica-northeast1 --days 1 --force`; without one, old function images would slowly add to the bill.
- `deploy:admin` (twice; the second carries the sign-in error fix): https://mytada-admin.web.app
- `deploy:tv`: https://mytada-tv.web.app
- Live smoke test:
  - The hosted TV shows a real code from production ("Go to mytada-admin.web.app and enter this code") and polls `tvSession` with no errors, so the callables are public, CORS works and the Firestore writes work.
  - The hosted admin loads; sign-in fails with `auth/unauthorized-domain` (Action needed, step 1).
- **APK:** `adb connect <firetv-ip>` worked. `TADA_TV_URL=https://mytada-tv.web.app npm run tv:install` built `TaDa-0.1.0-firetv.apk` (it loads the hosted app) and installed it ("Success").
  - The TV seemed to be off: the screencap was black and the launcher had focus. I didn't verify the app on the device and left the TV alone. Daniel should test on the Firestick.

## Manual test for Daniel (after the two Action needed steps)

1. On the Firestick, open **TaDa** from Apps. It shows a 6-character code and "Go to mytada-admin.web.app".
2. On your phone, open https://mytada-admin.web.app, sign in with Google, and create your family (name and timezone).
3. Under **Pair a TV**, type the code, keep "Living room TV", and tap **Pair TV**. Within about 3 s the TV shows your family name, the clock, "Add kids in the admin", the Weather and Today cards and the locked tile. Admin lists the TV as "Last seen just now".
4. On the remote, use the arrows to move around, then hold OK for 2 s. Parent mode opens. Back closes it. Close the app and reopen it: it goes straight to home.
5. In admin, tap **Unlink** on the TV. The TV goes back to a pairing code within a second or two. Pair it again, then hold OK and choose **Unpair this TV**; it goes back to pairing too.

## Decisions

- **`secretHash` on the device doc.** Parents (and the TV itself) can read `devices/{id}`, so they can read the hash. It's the SHA-256 of a 128-bit random secret and useless without the secret. I kept it there, as the task says, rather than adding a private subcollection.
- **Unlinking.** Parents unlink through the existing rule (`familyId → null`). `unlinkDevice` exists only for the TV unpairing itself, which the rules can't allow.
- **Finding a parent's family.** A `uid` field on members plus a collection-group query, rather than a `users/{uid}` top-level collection (CLAUDE.md allows only the listed top-level collections) or custom claims (which need a token refresh and complicate invites).
- **Tile sizes.** 3 and 4 kids get smaller tiles (170 and 150 px), and each column scrolls vertically, because 4 columns × 6 tasks can't fit at 200 px. The approved design (TASK-003) will settle this.
- **Hosted APK.** The APK loads the hosted TV app (`TADA_TV_URL`), as the spec says, so most TV updates ship with `deploy:tv`.

## Questions for the CTO

1. `createPairingCode` and `tvSession` are unauthenticated by design. Abuse is limited by `maxInstances: 10`, the input checks, the TTL and one code per device. Should App Check come in a later phase?
2. Holding OK on a tile still sends one click on the first press, before the hold is recognised. That's harmless now, but in Phase 3 OK marks a task done. Phase 3 should either mark done on key release, or have Parent mode undo cover it.
3. Hold-OK detection relies on the Fire TV centre button arriving as `Enter`, and that hasn't been confirmed on the device yet.
