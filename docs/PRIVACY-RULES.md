# Privacy rules

This repo is public. The family that uses tada is real; the repo never shows who they are.

## Never in the repo

Not in code, tests, fixtures, docs, task files, reports, commit messages, PR titles or descriptions, or screenshots:

- real names of the kids or the family, or nicknames;
- addresses, home town, street, school or daycare names, real coordinates;
- email addresses or phone numbers (the GitHub noreply address is fine for commits);
- IP addresses, device names, serial numbers, pairing codes, device or family ids from production;
- the family's video list (YouTube ids or titles), calendar events or voice recordings;
- keys, tokens, service account emails or project numbers.

## Use instead

- Kids: the seed's **Theo** and **Ava**, or **Mila** and **Noor** where a test needs other names.
- Places: the seed's Vancouver, or Kingston, ON (Kingston, Jamaica for "same name, other place").
- Devices: `$FIRETV` for the Fire TV's address, `<firetv-ip>` in docs.
- Production facts in reports: describe them ("the family's town", "one of the family's videos").

## Screenshots

Only from seeded emulator data (`npm run seed`), or blurred. Never commit screenshots from the real TV or from production, even ones that look harmless (names, town, videos and Fire TV profiles show up in corners).

## Before publishing

`gitleaks detect --no-git` and a grep for the private list of real terms (kept outside the repo) must both find nothing.
