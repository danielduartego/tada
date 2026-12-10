# TASK-035: Upgrade to Firebase 13 (Dependabot #5)

Status: in-progress
Deploy: auto
Spec: Dependabot PR #5 (@grpc/grpc-js, firebase 12 → 13, @firebase/rules-unit-testing 5 → 6); the note in docs/reports/TASK-032.md

Postponed until Daniel decides. When ready: read the Firebase JS SDK 13 and rules-unit-testing 6 release notes, list breaking changes that touch our code, upgrade in a task branch with tests first for anything that changes behaviour, run the full emulator suite and a Firestick session, and close #5 in favour of this PR. New major versions need `deps-approved`.
