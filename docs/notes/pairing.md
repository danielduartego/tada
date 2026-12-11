# Pairing (Phase 2)

TV pairing, device identity, custom tokens, Parent mode. Moved from CLAUDE.md in TASK-040.

1. A TV generates `deviceId` (`tv_` + 32 hex) and `deviceSecret` (128-bit hex) once and keeps them (Capacitor Preferences on Fire TV, localStorage in a browser). Only `sha256(secret)` is stored, as `secretHash` on `pairingCodes/{code}` and then `devices/{id}`.
2. Callables (all in `FUNCTIONS_REGION`, names in `CALLABLES`): `createPairingCode` (no auth; one live code per device; refuses a known device id with a different secret, or a linked TV), `claimPairingCode` (parent), `tvSession` (no auth; custom token uid `tv:{deviceId}` with `TvClaims` `{role, deviceId, familyId}`; bumps `lastSeenAt`), `createFamily` (signed-in user with no family), `unlinkDevice` (the TV unpairing itself; parents unlink through the rules instead).
3. Members store `uid`. A parent finds their family with `collectionGroup('members').where('uid', '==', me)`; a collection-group rule allows reading only your own member docs. `familyOf()` in handlers does the same server-side.
4. `pairingCodes.expiresAt` is a Firestore TTL field (`firestore.indexes.json`).
5. TV Home trusts only server snapshots of `devices/{id}` when deciding it was unlinked (a cached copy can lag after a re-pair).
6. Parent mode is hold OK for 2 s (`useOkKey`). Every D-pad target activates on OK **release**; the release that ends a hold activates nothing. Modals use `data-focus-scope` to keep the D-pad inside.
