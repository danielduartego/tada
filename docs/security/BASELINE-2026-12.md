# Security baseline, December 2026

The "before" picture (TASK-029): what the scanners found on the public repo before anything was fixed. **Nothing here has been fixed yet.** Later fixes close the linked issues, and that's how we count "caught by a scanner".

- **Date:** 2026-12-09
- **Commit scanned:** `4815841` (`main`, the public repo's third commit)
- **Machine:** macOS (Intel), Node 24.9.0, npm 11.6.1

## Tools

| Tool | Version | Where | Config |
| --- | --- | --- | --- |
| CodeQL (GitHub default setup) | 2.27.6 | GitHub Actions | default query suite; JavaScript/TypeScript, Java/Kotlin, Python |
| Dependabot alerts and security updates | GitHub | GitHub | on |
| Secret scanning and push protection | GitHub | GitHub | on |
| npm audit | npm 11.6.1 | local | `npm audit --omit=dev` (production), plus a full run for comparison |
| osv-scanner | 2.7.1 | local | `osv-scanner scan source -r .` |
| semgrep | 1.182.1 | local | `semgrep scan --config auto` (502 files; the last release with Intel macOS binaries) |
| gitleaks | 8.30.1 | local | `gitleaks detect` on the public history (3 commits) |

## Counts

| Tool | Critical | High | Medium | Low | Info | Total |
| --- | --- | --- | --- | --- | --- | --- |
| CodeQL | 0 | 0 | 0 | 0 | 0 | **0** (206 queries over 3 languages) |
| Secret scanning | – | – | – | – | – | **0** |
| gitleaks | – | – | – | – | – | **0** |
| Dependabot | 2 | 34 | 14 | 2 | – | **52** advisories in 11 packages (9 of them auto-dismissed as low-impact dev dependencies) |
| osv-scanner | same 52 advisories | | | | | **56** package-version findings (a few advisories hit two versions of the same package) |
| npm audit, all | 2 | 8 | 23 | 0 | 0 | **33** packages (the same advisories, counted per package and every package that depends on one) |
| npm audit `--omit=dev` | 1 | 4 | 1 | 0 | 0 | **6** packages: the advisories in `websocket-driver`, `@grpc/grpc-js` and `fast-xml-parser` |
| semgrep | – | – (1 ERROR) | – (5 WARNING) | – | 7 INFO | **13** results, 0 real (see below) |

All dependency findings are **transitive**: none is in a package we list in a `package.json`. They come through `firebase`, `firebase-admin`/`firebase-functions`, `firebase-tools`, `@capacitor/cli` and the ESLint packages.

## Real findings → issues

There's one issue per vulnerable package with open alerts, labelled `security-baseline`:

| Issue | Package | Advisories | Worst | Scope | Pulled in by | Reachability |
| --- | --- | --- | --- | --- | --- | --- |
| [#6](https://github.com/danielduartego/tada/issues/6) | websocket-driver 0.7.5 | 8 | critical | runtime | `firebase` (TV app) and `firebase-admin` (functions), via `@firebase/database` → `faye-websocket` | low: Node only, and tada never opens a Realtime Database connection |
| [#7](https://github.com/danielduartego/tada/issues/7) | @grpc/grpc-js 1.9.16 | 2 | high | runtime | `firebase` → `@firebase/firestore` (Node build) | low: browsers use WebChannel; the Node build runs only in rules tests. The fix needs firebase 13 (major) |
| [#8](https://github.com/danielduartego/tada/issues/8) | fast-xml-parser 5.12.0 | 1 | medium | runtime | `firebase-admin` → `@google-cloud/storage` (functions) | low: it parses Cloud Storage responses, not user input |
| [#9](https://github.com/danielduartego/tada/issues/9) | cross-spawn 7.0.6 | 3 | critical | dev | ESLint, `@capacitor/cli` | Windows only; dev tools |
| [#10](https://github.com/danielduartego/tada/issues/10) | tar 7.5.22 | 23 | high | dev | `@capacitor/cli`, `firebase-tools` | only when those CLIs unpack archives |
| [#11](https://github.com/danielduartego/tada/issues/11) | minimatch (6 versions) | 5 | high | dev | ESLint, `@capacitor/cli`, `firebase-tools` | the patterns come from our own config |
| [#12](https://github.com/danielduartego/tada/issues/12) | glob 10.5.0, 14.0.4 | 3 | medium | dev | `@capacitor/cli`, `firebase-tools` | dev tools |
| [#13](https://github.com/danielduartego/tada/issues/13) | re2 1.24.1 | 4 | medium | dev | `firebase-tools` | the emulator CLI |
| [#14](https://github.com/danielduartego/tada/issues/14) | uuid 9.0.1 | 1 | medium | dev | `firebase-tools` (gaxios) | not called with a buffer |

These got no issue, because Dependabot auto-dismissed all of their alerts as low-impact dev dependencies:
- `ws` 8.22.2 (1 high, via `firebase-tools`);
- `@opentelemetry/core` 1.30.1 (1 medium, via `firebase-tools`).

They're still listed below.

**Dependabot security updates** opened PRs #1–#5 by themselves within minutes:
- cross-spawn;
- websocket-driver;
- fast-xml-parser;
- re2;
- @grpc/grpc-js with firebase and @firebase/rules-unit-testing.

They're left open for Daniel. They'll go through the dependency gate (TASK-032) and count as caught by a scanner when merged.

## Not real (semgrep, with reasons)

| Rule | Severity | File | Why it isn't a finding |
| --- | --- | --- | --- |
| `generic.secrets.security.detected-generic-secret` | ERROR | `functions/src/handlers.emulator.test.ts:27` | A made-up emulator test secret (`0123…cdef`), already marked `gitleaks:allow` |
| `java.android.security.exported_activity` | WARNING | `apps/tv/android/app/src/main/AndroidManifest.xml:13` | `MainActivity` is the launcher activity (MAIN/LEANBACK_LAUNCHER), which Android requires to be exported. It takes no intent extras |
| `javascript…detect-non-literal-regexp` | WARNING | `functions/src/calendar.ts:134` | The kid's name is regex-escaped (`escape()`) before it goes into the pattern; names come from parents (≤ 30 characters, rules) |
| `javascript…detect-non-literal-regexp` | WARNING | `packages/shared/src/development.ts:134` | `ageKey` is one of our fixed keys (`3y`, `4y`, `5y`); this is a content check that runs in tests |
| `javascript…detect-non-literal-regexp` | WARNING | `functions/scripts/trackerParse.ts:25` | `name` is a constant header name (`Status`, `Deploy`, `Spec`) |
| `javascript…detect-non-literal-regexp` | WARNING | `functions/scripts/trackerParse.ts:34` | `id` is `TASK-` plus digits from a regex match |
| `javascript…unsafe-formatstring` | INFO | `apps/tv/src/lib/day.ts:21`, `gameSave.ts:25`, `liveGame.ts:11`, `slowTv.ts:11` | `console.warn` with a template of our own constant labels; there's no `util.format` injection in the browser |
| `javascript…unsafe-formatstring` | INFO | `functions/src/sync.ts:173`, `:190` | `console.error` with a family id (a Firestore auto id) |
| `javascript…unsafe-formatstring` | INFO | `functions/scripts/trackerSync.ts:73` | A dev script's log line |

semgrep also couldn't parse 3 files:
- `apps/tv/android/gradlew` (generated);
- `apps/tv/scripts/tv-install.sh` (`${VAR:?message}`);
- `packages/shared/src/index.ts` (`export type`).

## Every dependency advisory

This table comes from the Dependabot, osv-scanner and npm audit outputs. All three found the same 52 advisories. In the npm audit column, "prod" means it's also reported with `--omit=dev`.

| # | Package | Version | Advisory | Severity (GitHub) | CVSS (osv) | Scope | Dependabot | npm audit | Summary |
|---|---|---|---|---|---|---|---|---|---|
| 1 | @grpc/grpc-js | 1.9.16 | [GHSA-f596-whhp-79r4](https://github.com/advisories/GHSA-f596-whhp-79r4) | low | 3.7 | runtime | #7 | prod | @grpc/grpc-js: The server transmits some error messages thrown by method handlers to the client in status messages |
| 2 | @grpc/grpc-js | 1.9.16 | [GHSA-m9gg-hp2v-232j](https://github.com/advisories/GHSA-m9gg-hp2v-232j) | high | 7.4 | runtime | #8 | prod | @grpc/grpc-js: In certain configurations, getAuthContext can return unauthorized certificates as though they were authorized |
| 3 | @opentelemetry/core | 1.30.1 | [GHSA-8988-4f7v-96qf](https://github.com/advisories/GHSA-8988-4f7v-96qf) | medium | 5.3 | development | #2 (auto-dismissed) | dev | OpenTelemetry Core: Unbounded memory allocation in W3C Baggage propagation |
| 4 | cross-spawn | 7.0.6 | [GHSA-ghv9-86vm-4v8m](https://github.com/advisories/GHSA-ghv9-86vm-4v8m) | critical | 9.2 | development | #12 | dev | cross-spawn: Command injection on Windows when spawning batch files |
| 5 | cross-spawn | 7.0.6 | [GHSA-m6qr-m48x-3xhh](https://github.com/advisories/GHSA-m6qr-m48x-3xhh) | high | 8.3 | development | #44 | dev | cross-spawn: Argument injection on Windows via backslashes before a double quote |
| 6 | cross-spawn | 7.0.6 | [GHSA-w3gc-668g-rf8f](https://github.com/advisories/GHSA-w3gc-668g-rf8f) | high | 8.1 | development | #45 | dev | cross-spawn: Command injection on Windows when the command is not a plain program name or path |
| 7 | fast-xml-parser | 5.12.0 | [GHSA-7cfw-w2rf-f3jc](https://github.com/advisories/GHSA-7cfw-w2rf-f3jc) | medium | 5.3 | runtime | #23 | prod | fast-xml-parser: Quadratic-time (ReDoS-class) denial of service in XMLValidator attribute scanner, default options |
| 8 | glob | 10.5.0 | [GHSA-3g3m-2fjr-6pw4](https://github.com/advisories/GHSA-3g3m-2fjr-6pw4) | medium | 6.3 | development | #10 (auto-dismissed) | dev | Glob: AbortSignal cancellation bypass allows post-timeout filesystem traversal |
| 9 | glob | 10.5.0, 14.0.4 | [GHSA-c6wh-w8c3-cv3g](https://github.com/advisories/GHSA-c6wh-w8c3-cv3g) | medium | 6.3 | development | #46 | dev | Glob: Absolute `ignore` pattern silently bypassed when `root`/`cwd` path contains braces |
| 10 | glob | 14.0.4 | [GHSA-qxr8-q827-836c](https://github.com/advisories/GHSA-qxr8-q827-836c) | medium | 6.3 | development | #11 | dev | Glob : `ignore` patterns lack the braceExpandMax limit applied to `pattern` |
| 11 | minimatch | 11.0.6 | [GHSA-3924-r96c-gp9w](https://github.com/advisories/GHSA-3924-r96c-gp9w) | low | 3.7 | development | #47 | dev | minimatch: Proto Key Bypasses Cache-Key Weighting in minimatch's Shared Matcher Cache |
| 12 | minimatch | 10.2.6, 11.0.6, 9.0.9 | [GHSA-c859-jr93-m5j4](https://github.com/advisories/GHSA-c859-jr93-m5j4) | medium | 5.4 | development | #15 | dev | minimatch: minimatch.escape() output matches more or less than the literal input |
| 13 | minimatch | 11.0.6 | [GHSA-cf2h-pxjq-68xw](https://github.com/advisories/GHSA-cf2h-pxjq-68xw) | high | 8.7 | development | #13 | dev | minimatch: Quadratic compile time for long wildcard patterns (regression in 11.0.0 `mergeRows`) |
| 14 | minimatch | 10.2.6, 9.0.9 | [GHSA-g3hv-75wg-m249](https://github.com/advisories/GHSA-g3hv-75wg-m249) | medium | 6.9 | development | #9 | dev | minimatch has potential denial of service via globparts amplification |
| 15 | minimatch | 11.0.6 | [GHSA-hqmv-qgp3-jx75](https://github.com/advisories/GHSA-hqmv-qgp3-jx75) | medium | 5.9 | development | #14 (auto-dismissed) | dev | minimatch: Global pattern cache retains large expansions, enabling memory exhaustion |
| 16 | re2 | 1.24.1 | [GHSA-6hxr-mr5r-9836](https://github.com/advisories/GHSA-6hxr-mr5r-9836) | medium | 6.2 | development | #3 (auto-dismissed) | dev | re2: Global `String.prototype.match` with an empty-matchable pattern never advances → infinite loop with unbounded native memory growth (DoS) |
| 17 | re2 | 1.24.1 | [GHSA-8hcv-x26h-mcgp](https://github.com/advisories/GHSA-8hcv-x26h-mcgp) | medium | 6.2 | development | #5 | dev | node-re2: String.prototype.replace(re2, template) aborts the Node process (uncatchable ToLocalChecked on empty MaybeLocal) when the result exceeds V8's max string length |
| 18 | re2 | 1.24.1 | [GHSA-ff84-5f28-78qj](https://github.com/advisories/GHSA-ff84-5f28-78qj) | medium | 5.7 | development | #4 | dev | re2: Out-of-bounds heap read in `exec`/`test`/`match` via attacker-influenced `lastIndex` on a non-ASCII subject → uncatchable process crash (DoS) |
| 19 | re2 | 1.24.1 | [GHSA-j4r3-hg7j-8chg](https://github.com/advisories/GHSA-j4r3-hg7j-8chg) | medium | 5.1 | development | #6 | dev | node-re2: Out-of-bounds heap read in `replace`/`split` via a `Buffer` ending in a truncated multi-byte UTF-8 character → adjacent heap memory disclosed to JavaScript |
| 20 | tar | 7.5.22 | [GHSA-25mm-r35j-6hgm](https://github.com/advisories/GHSA-25mm-r35j-6hgm) | high | 7.1 | development | #22 | dev | node-tar UnpackSync never completes sync-stream extraction after any failing entry (PEND/UNPEND imbalance) |
| 21 | tar | 7.5.22 | [GHSA-343g-5v7x-x325](https://github.com/advisories/GHSA-343g-5v7x-x325) | high | 7.1 | development | #51 | dev | node-tar: Uncapped linkpath drives quadratic getDirs in async path reservation causing uncatchable OOM DoS |
| 22 | tar | 7.5.22 | [GHSA-3wwj-8j6r-q339](https://github.com/advisories/GHSA-3wwj-8j6r-q339) | high | 7.2 | development | #25 | dev | node-tar: Symlink containment bypass via chained symlinks lets tar.x() create links that resolve outside the extraction directory (regression since 7.5.5) |
| 23 | tar | 7.5.22 | [GHSA-4pf9-5fpx-xmr6](https://github.com/advisories/GHSA-4pf9-5fpx-xmr6) | high | 7.2 | development | #26 | dev | node-tar: Symlink target escapes the extraction directory through an in-archive symlink chain |
| 24 | tar | 7.5.22 | [GHSA-5qxq-cgm8-6j7r](https://github.com/advisories/GHSA-5qxq-cgm8-6j7r) | high | 7.1 | development | #52 | dev | node-tar async extract: deep symlink linkpath reaches quadratic getDirs, causing uncatchable heap-exhaustion DoS |
| 25 | tar | 7.5.22 | [GHSA-6wwr-g865-f46r](https://github.com/advisories/GHSA-6wwr-g865-f46r) | high | 7.2 | development | #27 | dev | node-tar: Nested symlink target can escape node-tar extraction root |
| 26 | tar | 7.5.22 | [GHSA-72fp-85cc-g945](https://github.com/advisories/GHSA-72fp-85cc-g945) | high | 7.1 | development | #33 (auto-dismissed) | dev | node-tar crashes the process with an uncaught exception on a 4-byte zstd magic header when the Node runtime lacks native zstd |
| 27 | tar | 7.5.22 | [GHSA-7c32-79xj-j3jp](https://github.com/advisories/GHSA-7c32-79xj-j3jp) | high | 7.1 | development | #34 | dev | node-tar: A small archive exhausts memory or CPU through path-reservation bookkeeping |
| 28 | tar | 7.5.22 | [GHSA-9239-v992-p74f](https://github.com/advisories/GHSA-9239-v992-p74f) | high | 7.1 | development | #50 (auto-dismissed) | dev | node-tar: Denial of service via unbounded memory allocation bypassing maxDecompressionRatio |
| 29 | tar | 7.5.22 | [GHSA-98v3-7xjr-fg83](https://github.com/advisories/GHSA-98v3-7xjr-fg83) | high | 7.1 | development | #24 | dev | node-tar async extraction deadlocks permanently when an entry's linkpath is a hierarchical relative of its own path |
| 30 | tar | 7.5.22 | [GHSA-9hmx-4f52-v64x](https://github.com/advisories/GHSA-9hmx-4f52-v64x) | high | 7.1 | development | #41 (auto-dismissed) | dev | node-tar: Decompression within the ratio limit is buffered in memory without backpressure, and zero-size entries queue without bound |
| 31 | tar | 7.5.22 | [GHSA-ffhw-4r4q-5cwv](https://github.com/advisories/GHSA-ffhw-4r4q-5cwv) | high | 7.2 | development | #35 | dev | node-tar: Global PAX extended header injects attacker-controlled linkpath into tar.Parser entries, bypassing strict-mode validation |
| 32 | tar | 7.5.22 | [GHSA-gvrf-jx37-rjv5](https://github.com/advisories/GHSA-gvrf-jx37-rjv5) | high | 7.2 | development | #28 | dev | node-tar: Symlink linkpath escape check is lexical: '..' after an in-archive symlink creates symlinks outside the extraction directory |
| 33 | tar | 7.5.22 | [GHSA-hqgx-p3r3-2cfg](https://github.com/advisories/GHSA-hqgx-p3r3-2cfg) | high | 7.2 | development | #29 | dev | node-tar: SymbolicLink extraction escapes the extraction directory on non-Windows hosts via a backslash separator differential |
| 34 | tar | 7.5.22 | [GHSA-jmj2-9c5q-vw73](https://github.com/advisories/GHSA-jmj2-9c5q-vw73) | high | 7.2 | development | #30 | dev | node-tar: Symlink linkpath containment bypass via entry paths ending in '/.' |
| 35 | tar | 7.5.22 | [GHSA-mhqm-9wj8-w7r4](https://github.com/advisories/GHSA-mhqm-9wj8-w7r4) | high | 7.2 | development | #31 | dev | node-tar: Symlink containment bypass via nested symlink + '..' (lexical linkpath check) |
| 36 | tar | 7.5.22 | [GHSA-mpg7-vg3p-wc3m](https://github.com/advisories/GHSA-mpg7-vg3p-wc3m) | high | 7.2 | development | #36 | dev | node-tar: Newline injection in PAX extended-header records enables entry-attribute forgery (path overwrite → npm postinstall RCE on Windows) |
| 37 | tar | 7.5.22 | [GHSA-p96f-8xj2-g85p](https://github.com/advisories/GHSA-p96f-8xj2-g85p) | medium | 6.9 | development | #37 | dev | node-tar: ReadEntry pending PAX size reapplication permits metadata-body file smuggling  |
| 38 | tar | 7.5.22 | [GHSA-ph3c-p786-j4rp](https://github.com/advisories/GHSA-ph3c-p786-j4rp) | high | 7.1 | development | #32 | dev | node-tar: Non-finite PAX size (Infinity) bypasses validation, causing extraction entry loss and an uncaught exception when re-packing |
| 39 | tar | 7.5.22 | [GHSA-qv2w-fc3h-pm27](https://github.com/advisories/GHSA-qv2w-fc3h-pm27) | high | 7.2 | development | #38 | dev | node-tar: Archive framing differential from PAX size still being applied to GNU/PAX meta entries via ReadEntry and related size/precedence inconsistencies |
| 40 | tar | 7.5.22 | [GHSA-rgjp-p5j7-w36x](https://github.com/advisories/GHSA-rgjp-p5j7-w36x) | high | 7.2 | development | #39 | dev | node-tar parses PAX extended headers by newline-splitting instead of length-delimiting, causing record dropping and forged-field injection |
| 41 | tar | 7.5.22 | [GHSA-wpwg-r92p-fjjh](https://github.com/advisories/GHSA-wpwg-r92p-fjjh) | high | 7.1 | development | #40 | dev | node-tar: Incomplete NUL-byte truncation in ustar, GNU, and PAX names causes name differentials and async crashes |
| 42 | tar | 7.5.22 | [GHSA-xm6h-2993-3ch9](https://github.com/advisories/GHSA-xm6h-2993-3ch9) | high | 7.1 | development | #42 (auto-dismissed) | dev | node-tar PathReservations.getDirs() quadratic memory amplification via unbounded symlink linkpath depth — uncatchable OOM process kill |
| 43 | uuid | 9.0.1 | [GHSA-w5hq-g745-h8pq](https://github.com/advisories/GHSA-w5hq-g745-h8pq) | medium | 7.5 | development | #1 | dev | uuid: Missing buffer bounds check in v3/v5/v6 when buf is provided |
| 44 | websocket-driver | 0.7.5 | [GHSA-7487-9gcw-9w8w](https://github.com/advisories/GHSA-7487-9gcw-9w8w) | high | 7.5 | runtime | #21 | prod | websocket-driver: Memory exhaustion triggered by buffering of zero-length fragmented frames |
| 45 | websocket-driver | 0.7.5 | [GHSA-9g4r-f5gq-qjrr](https://github.com/advisories/GHSA-9g4r-f5gq-qjrr) | high | 7.5 | runtime | #17 | prod | websocket-driver: Denial of service triggered by client sending a single pong frame |
| 46 | websocket-driver | 0.7.5 | [GHSA-c4gv-fww2-jp3r](https://github.com/advisories/GHSA-c4gv-fww2-jp3r) | high | 7.5 | runtime | #19 | prod | websocket-driver: Denial of service triggered by malformed Sec-WebSocket-Key1 header |
| 47 | websocket-driver | 0.7.5 | [GHSA-j7r2-xppq-m353](https://github.com/advisories/GHSA-j7r2-xppq-m353) | high | 7.5 | runtime | #43 | prod | websocket-driver: Memory exhaustion triggered by small fragment frames holding long-lived references to TCP reads |
| 48 | websocket-driver | 0.7.5 | [GHSA-mxfr-rg9v-vp3c](https://github.com/advisories/GHSA-mxfr-rg9v-vp3c) | high | 7.5 | runtime | #49 | prod | websocket-driver: Server crash triggered by client sending message data in the same TCP chunk as request headers |
| 49 | websocket-driver | 0.7.5 | [GHSA-pgmr-8h6h-x8vv](https://github.com/advisories/GHSA-pgmr-8h6h-x8vv) | high | 7.5 | runtime | #48 | prod | websocket-driver: Memory exhaustion triggered by client continuing to send message data after the server sent a Close frame |
| 50 | websocket-driver | 0.7.5 | [GHSA-v36f-rjg3-3v46](https://github.com/advisories/GHSA-v36f-rjg3-3v46) | critical | 9.1 | runtime | #18 | prod | websocket-driver: Message corruption and denial of service triggered by crafted client message |
| 51 | websocket-driver | 0.7.5 | [GHSA-v674-7268-hvqh](https://github.com/advisories/GHSA-v674-7268-hvqh) | high | 7.5 | runtime | #20 | prod | websocket-driver: Memory exhaustion triggered by buffering of data received after socket is closed |
| 52 | ws | 8.22.2 | [GHSA-37g9-w4hg-h9qr](https://github.com/advisories/GHSA-37g9-w4hg-h9qr) | high | 7.5 | development | #16 (auto-dismissed) | dev | ws: Memory exhaustion DoS via unbounded automatic pong responses |
