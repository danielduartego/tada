# TASK-029: Baseline security scan

Status: done. The GitHub scanners are on for `danielduartego/tada`. Four local scanners also ran, and everything they found is in `docs/security/BASELINE-2026-12.md`. **Nothing was fixed.** Each vulnerable package with open alerts has an issue labelled `security-baseline` (#6–#14).

## What changed

**On GitHub** (through `gh api`):
- Dependabot alerts and Dependabot security updates: on.
- Secret scanning and push protection: on. They were already on, because the repo is public.
- CodeQL default setup: configured. The first run (Actions run "CodeQL Setup") succeeded in 2.5 minutes and found JavaScript/TypeScript, Java/Kotlin (the Android shell) and Python (`outline-wordmark.py`).
- The label `security-baseline`, and issues #6–#14.

**In the repo:** `docs/security/BASELINE-2026-12.md`. It has:
- the date, the commit and the tool versions;
- counts per tool and severity;
- the real findings, with their issues and how reachable each one is;
- each semgrep result that isn't real, with the reason;
- a table of all 52 dependency advisories.

## Results

| Tool | Found |
| --- | --- |
| CodeQL 2.27.6 | 0 alerts (206 queries over 3 languages) |
| Secret scanning | 0 |
| gitleaks 8.30.1 (public history) | 0 |
| Dependabot | 52 advisories in 11 packages: 2 critical, 34 high, 14 medium, 2 low. 9 auto-dismissed as dev-only |
| osv-scanner 2.7.1 | the same 52 advisories (56 package-version rows) |
| npm audit `--omit=dev` | 6 packages: `websocket-driver` (critical), `@grpc/grpc-js` (high), `fast-xml-parser` (moderate), and `firebase` packages that pull them in |
| semgrep 1.182.1 `--config auto` | 13 results, none real: a made-up test secret, the launcher activity being exported (required), escaped or constant regexes, console log templates |

**The picture:**
- All dependency findings are **transitive**, through the Firebase SDKs, `firebase-tools`, `@capacitor/cli` and ESLint.
- The 3 in the runtime tree have low reachability:
  - `websocket-driver` is in `@firebase/database`, which is Node only, and tada never uses it;
  - `@grpc/grpc-js` 1.9 is only in the web SDK's Node build, which only the rules tests use;
  - `fast-xml-parser` only parses Cloud Storage responses.
- Our own code had no CodeQL alerts and no secrets.

**Issues:**
- #6 websocket-driver;
- #7 @grpc/grpc-js;
- #8 fast-xml-parser;
- #9 cross-spawn;
- #10 tar;
- #11 minimatch;
- #12 glob;
- #13 re2;
- #14 uuid.

`ws` and `@opentelemetry/core` got no issue: Dependabot auto-dismissed all their alerts. They're still in the baseline table.

## Tests and build

`npm run check && npm run build` pass: 606 unit, 63 Firestore rules, 11 Storage rules and 53 functions tests. `no-secrets` is clean. There were no code changes.

## Decisions

- **One issue per package, not per advisory.** The 52 advisories fall in 9 packages with open alerts, and one upgrade fixes all of a package's advisories at once. Each issue lists its advisories and Dependabot alert numbers.
- **semgrep 1.182.1, not the latest.** Newer releases ship no Intel macOS binaries, and Homebrew would have compiled OCaml from source, so I stopped it. I used a throwaway Python venv outside the repo.
- **Secret scanning's "non-provider patterns" and "validity checks" stay off.** The task didn't ask for them; they can be turned on later.

## Questions for the CTO

1. **Dependabot opened 5 security-update PRs by itself within minutes (#1–#5):**
   - cross-spawn;
   - websocket-driver;
   - fast-xml-parser;
   - re2;
   - @grpc/grpc-js with firebase 13 and rules-unit-testing. This one is a major Firebase upgrade.

   I left them open. Should they wait for the dependency gate (TASK-032), or should Daniel merge the patch-level ones now? Merging them now would count as "caught by scanner" before the measurement starts.
2. CodeQL default setup also picked Python because of one helper script, `apps/tv/brand/outline-wordmark.py`. That's harmless; keep it?

## Shipped (2026-12-09)

- **Pushed:** a273d64 (report and status, on top of e065dab with the baseline doc) to https://github.com/danielduartego/tada `main`, directly, as the task says. Push protection let it through.
- **Deploy:** none. Nothing in Firebase changed.
- **TaskTracker:** `npm run tracker:sync` ran after this report's last commit.
