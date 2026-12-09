# Security

## Reporting a vulnerability

Please report security problems privately, not in a public issue:

- Use GitHub's **Report a vulnerability** button on this repo's Security tab (private vulnerability reporting).

Include what you found, how to reproduce it, and what an attacker could do with it. You'll get a reply within 7 days. Please give us 90 days to fix it before you publish anything.

## Scope

- The Firestore and Storage security rules (`firestore/`, `storage/`): one family reading or writing another family's data, a TV doing more than its rules allow, anyone reading the private calendar address.
- The Cloud Functions (`functions/src/`): pairing, TV sessions, voice and calendar sync.
- The TV and admin web apps (`apps/`).
- Secrets leaking into a build or into the repo.

Please don't test against other people's families or devices. Use the emulators (`npm run dev`, project `demo-tada`).
