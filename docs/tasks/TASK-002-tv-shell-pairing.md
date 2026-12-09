# TASK-002: TV shell, TV pairing and minimal admin sign-in

Status: done
Deploy: auto
Spec: "Key design decisions" (TV account link), "Screens" (TV: Home, Admin), "Architecture and data model" (devices, pairingCodes, Cloud Functions, security rules), Build plan Phase 2

Goal: a Firestick shows a pairing code, a parent signs in on the admin site, enters the code, and the TV switches to a home shell that shows that family's real data. This is the first end-to-end path from admin through Firebase to the TV.

## Functions (region from FUNCTIONS_REGION)

- `createPairingCode` (callable, no auth): input `{deviceId, deviceSecret}`. The TV generates both once (random, 128-bit secret) and stores them on the device. Store only a hash of the secret on the device record. Writes `pairingCodes/{code}`: 6 characters from an unambiguous alphabet (no 0, O, 1, I, L), expires in 10 minutes, at most one live code per device (replace the old one). Returns `{code, expiresAt}`.
- `claimPairingCode` (callable, signed-in parent): input `{code, name}`. Checks the caller is a member of a family, the code exists and hasn't expired. Creates `devices/{deviceId}` with `familyId`, `name`, `pairedAt`, secret hash. Deletes the code. Errors are friendly: "Code not found or expired".
- `tvSession` (callable, no auth): input `{deviceId, deviceSecret}`. If the device is linked and the secret matches, returns `{status: 'linked', token}`: a custom token with claims `{role: 'tv', familyId, deviceId}` that matches what the rules expect. Otherwise `{status: 'pending'}`. Update `lastSeenAt`.
- `createFamily` (callable, signed-in user with no family): creates `families/{fid}` with defaults from the spec plus `members/{uid}` as owner. Members have no client write rule, so this has to be a function.
- `unlinkDevice` (callable, parent of that family), unless the rules already let parents delete their family's devices.
- Unit and integration tests on the emulator: code alphabet and expiry, one live code per device, wrong secret, expired code, cross-family claim denied, token claims shape.

## TV app

- On first launch, generate and persist `deviceId` and `deviceSecret`, using Capacitor Preferences on Fire TV and localStorage in the browser.
- **Pairing screen:** a big code, "Go to mytada-admin.web.app and enter this code", and a countdown. Call `tvSession` every 3 s. Get a new code when the old one expires.
- **When linked:** call `signInWithCustomToken` and keep the session. On later launches, skip pairing when the stored session is valid; otherwise call `tvSession` again.
- **Home shell:** a 1920×1080 layout scaled to the screen, with the regions from "Screens":
  - top bar with a live clock and the family name
  - two kid columns with avatar placeholder, name and age (`ageInYears`)
  - a right rail with empty weather and calendar cards
  - a locked cartoon tile

  Everything is read live from Firestore and reachable with the D-pad through `Focusable`.
- **Nothing hardcoded.** Remove `KIDS`, the hardcoded task labels and "Last pressed" from `App.tsx`.
  - One column per kid in `kids/` (ordered by `order`), so the layout works for 1 to 4 kids.
  - Each column shows the active tasks from `tasks/` (ordered by `order`, `active == true`) with icon and label.
  - Kids and tasks update live when they change in Firestore.
  - Tiles are focusable but don't check anything yet; checking is Phase 3.
  - Show friendly empty states: "Add kids in the admin" and "Add tasks in the admin".
- **Demo data:** update the seed to 4 morning tasks per kid, in this order: Potty, Get dressed, Breakfast, Brush teeth. Shoes and backpack belong on the future "Time to go" screen, not in the task list.
- **Look:** keep styling minimal. A design is being approved separately and will arrive as its own task, so don't invest in visuals here.
- **Parent mode:** hold OK for 2 s to open a small menu with "Unpair this TV" and "Close". Phase 3 extends this menu.
- **Unpair:** watch `devices/{deviceId}`. If it disappears (unlinked from admin), sign out and return to pairing.

## Admin app (minimal; Phase 7 builds the rest)

- Sign in with Google. A user with no family gets "Create your family" (name and timezone), which calls `createFamily`.
- **Devices page:** a code field and a TV name (default "Living room TV"), a list of linked TVs with last seen, and "Unlink".
- Replace the "Firebase is not connected yet" placeholder.

## Storage

Add a deny-all `storage.rules` with a test, and wire it into `firebase.json`. Family-scoped Storage rules come with task audio in Phase 3. If the default bucket doesn't exist yet, skip the deploy and note it in the report.

## Done when

- `npm run check && npm run build` pass, including the new tests.
- In the browser against the emulators: pair, see the seeded family, unlink, and go back to pairing.
- Shipped: pushed, then functions, rules (if changed), admin and tv deployed.
- If `adb connect ${FIRETV}` works, build and install the APK and note it in the report. If not, note that Daniel should test on the Firestick.
- The report includes a 5-step manual test for Daniel using the live URLs.
