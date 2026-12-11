# TaDa status

Maintained by the CTO. Latest first.

- 2026-12-11: PR #30 approved but blocked: `tests-first` and `deps` showed "Expected". The merge box counts only the latest run per workflow, and TASK-043's skipped other-label run (`ai-authored` at open) hid the passing ones. CTO re-ran the two passing runs at Daniel's OK. TASK-044 opened: any label runs the full gate under its real name, plus #30's review nits.

- 2026-12-11: TASK-043 in review (PR #30): caps 10 Haiku / 14 Sonnet, one summary + at most 5 inline comments, posted-but-over-cap ends green with a `turn-cap` warning, labels other than `no-tests`/`deps-approved` skip under a different check name with `cancel-in-progress: false`. All checks green; ai-review green on Sonnet in 6 of 14 turns, $0.16 (item 5). CTO review OK, Done-when met; waits on Daniel as code owner (`.github/`). Review's 2 [should]: a pending label run can be replaced in the `gate` group (safe: the later run reads labels from its own event payload); `success` over the cap masks another failure (rare). Nits for a later task: skipped label jobs show the raw `name:` expression as check name; `--max-turns ""` reads as 0; gate tests assert YAML text.

- 2026-12-11: PR #29 (TASK-041) ai-review red: it posted its review (0 blocker, 1 should, 1 nit), then the action failed on 9 turns over the cap of 6 from TASK-040. Not a code problem in #29. TASK-043 opened (caps 10 Haiku / 14 Sonnet, fewer inline comments, posted-but-over-cap ends green with a warning). Merge then blocked: the `ai-authored` label at open started second `tests-first`/`deps` runs that were cancelled, and a cancelled run counts as the required check's result. Fix for now: re-run them; TASK-043 item 4 fixes the workflows.

- 2026-12-11: Daniel wants the CTO inside Claude Code (desktop Code tab or phone via Remote Control), starting builds after his OK. CTO decision: CTO session plus developer subagent (fresh context, same allowlist), /ship only after Daniel's "go". TASK-041 opened after TASK-040.

- 2026-12-11: Daniel: token use is high. CTO: biggest costs are the very long CTO chat, CLAUDE.md at 50 KB loaded every Claude Code turn, and the Sonnet AI review with no turn cap on every PR. TASK-040 opened (CLAUDE.md under 8 KB with topic notes, lean /next, cheaper AI review).

- 2026-12-11: TASK-039 in review: Environment Canada's station read +0.7 °C at 07:57, so the TV's -1° was close and Apple's -6° was off; fixed now-vs-today sky with moon at night, snow/rain by temperature, chance from the rest of today, stale-forecast guard. CTO review OK. Firestick unreachable because FIRETV isn't set locally since the privacy scrub; Daniel to add it to the gitignored settings.local.json.

- 2026-12-11: Daniel: weather still wrong (TV -1° "Sunny, rain 69%" vs Apple -6° partly cloudy, snow 45%, at 07:57). CTO found: condition uses the daily code and ignores is_day; snow/rain defaults to rain; temperature cause to confirm (stale cache, grid elevation or model). TASK-039 opened.

- 2026-12-10: TASK-038 in review (approved vs caught, silent AI review fails red). The AI review on its own PR caught 2 issues, fixed before merge. CTO review OK. No ready tasks.

- 2026-12-10: TASK-036 and TASK-037 merged. Portfolio README live (hero, demo GIF, pipeline diagram, proof table, all images load). Daniel to set description, topics, social preview. CTO answers in TASK-038: label-approved deps passes count as approved, not caught; a silent AI review fails red.

- 2026-12-10: Daniel wants to share the public repo in job applications. CTO check: no personal data or secrets in main; README understates the live guardrails and has no visuals or proof links. TASK-037 opened (portfolio README).

- 2026-12-10: TASK-035 merged (Firebase 13, closes #5). TASK-036 in review: Node 24 LTS everywhere, functions on nodejs24 (GA). CTO review OK. Pipeline complete; next: features and the game brainstorm.

- 2026-12-09: TASK-035 in review: Firebase 13.5 upgrade; only real break was signOut() can reject (fixed); clears the grpc advisories; closes #5. CTO review OK; needs deps-approved. CTO answer: move to Node 24 LTS now (TASK-036); functions runtime moves only if nodejs24 is GA.

- 2026-12-09: TASK-034 merged. TASK-035 (Firebase 13) switched to ready; it replaces and closes Dependabot #5.

- 2026-12-09: TASK-034 in review (catch vs flaky rule, no weekly PR, #20 labelled caught:ai-review). CTO review OK. Dependabot #1-#4 and #15 merged; #16 closed by Dependabot (superseded); #5 waits for TASK-035. Measurement started with #20's merge.

- 2026-12-09: TASK-033 in review (PR #20): Trust metrics, Dependabot skips tests-first, AI review once per PR. First measured catch: the AI review found 2 [should] and 2 [nit] on #20, fixed before merge. CTO answers: count a failed check as a catch only if code changed before it passed (else flaky); no weekly metrics PR. TASK-034 opened; TASK-035 (Firebase 13) postponed.

- 2026-12-09: TASK-032 in review (PR #18): CODEOWNERS, dependency gate, Claude Sonnet review, merged = done in tracker; post-merge deploy of #17 failed on App Engine SA ActAs (nothing released), fixed in setup script. CTO review OK. Answers in TASK-033: Dependabot skips tests-first; AI review once per PR plus on-demand label. Daniel chose to keep gcloud/firebase logins (accepted risk, deny rules) and revoke ADC only.

- 2026-12-09: TASK-031 in review: first bot PR (agent allow/deny lists, PR-only /next, tests-first check, protect-main script). CTO review: OK to merge. Answers folded into TASK-032 (merged PR = done via tracker sync; `no-tests` label for refactors).

- 2026-12-09: TASK-030 done; Daniel ran the deploy setup and set the repo variables; bot account `danielduartego-tadabot` added (classic token, repo + workflow, stored in gitignored `.claude/settings.local.json`). CTO answers: Q1 moot (setup done, deploys only via Actions); Q2 yes, every merge including Dependabot needs Daniel's approval (branch protection in TASK-031/032).

- 2026-12-09: TASK-029 done: baseline committed (CodeQL 0, secrets 0, Dependabot 52 advisories in 11 transitive packages, 6 in production deps). CTO answers: Dependabot PRs #1–#5 wait for the gates and go through them in TASK-032 (first measured scanner catches); Firebase 13 major gets its own task; keep CodeQL Python.

- 2026-12-09: TASK-028 done: public repo danielduartego/tada (fresh history, scrubbed; CTO spot-check found no personal data in text files); old repo archived as tada-archive. CTO answer: tracker links old commits to tada-archive (folded into TASK-033).

- 2026-12-09: **Trustworthy AI code program.** Daniel's line: "I make AI-built software something a business can trust." TaDa is the public demo; Tatersal Digital follows. Decisions: fresh, cleaned public repo (old repo archived private); second-model review with another Claude model via the GitHub Action on Daniel's subscription; Daniel is the only approver; Claude Code gets a bot GitHub account. Tasks TASK-028 to 033: public repo, baseline scan, CI and deploy on merge (Workload Identity, no keys), agent lockdown and PR flow, risky paths + dependency gate + AI review, metrics in TaskTracker. Measure 4 weeks after TASK-033 merges.

- 2026-12-08: TASK-027 done: slow-TV tip in admin TVs. No ready tasks.

- 2026-12-08: TASK-026 done: stalls came from the Firestick being out of memory after YouTube/Netflix; player now one instance per session, recovers stalls within 15–20 s, skips broken videos; admin Check videos; snow wording. CTO answer: tip for parents in admin only (TASK-027).

- 2026-12-08: TASK-025 done: location was right; Open-Meteo's default model ran 2–4 °C warm in the family's valley town, now uses Environment Canada's GEM model; clothing chips removed from TV home. CTO answer: say "snow %" on snowy days (added to TASK-026).

- 2026-12-08: Daniel: cartoons sometimes stall while loading and keep stopping. TASK-026 opened (reproduce on the stick, fix cause, add stall recovery and broken-video skipping).

- 2026-12-07: Daniel: temperature looks wrong; remove clothing chips beside the weather on the TV home. TASK-025 opened (clothing stays on Time to go).

- 2026-12-07: TASK-023 and TASK-024 done. Fire TV grid now shows the tada sun icon (old icon was the Amazon Appstore's cache; `pm trim-caches` clears it). The full reinstall means Daniel re-pairs the TV. No ready tasks.

- 2026-12-07: TASK-022 done: TaskTracker live at /task-tracker, Daniel-only. CTO answer: "?" only on the latest done task and blocked tasks (folded into TASK-023).

- 2026-12-07: Daniel: the Fire TV menu shows an unrelated icon for TaDa. TASK-024 opened: find the cause, design icon and banner in the tada brand, reinstall. Also noted in CLAUDE.md that the stick runs the hosted build.

- 2026-12-07: TASK-020 (ElevenLabs host voice, live run OK) and TASK-021 (Talk page) done. CTO answers: cap voice answers at 300 per family per day; show the TV's judged result on the phone. TASK-023 opened after TASK-022.

- 2026-12-07: TASK-020 built, rules deployed; blocked on the `ELEVENLABS_API_KEY` secret (Claude Code isn't allowed to create secrets). Daniel creates it (real key or `placeholder`); TASK-021 starts by shipping TASK-020's pending deploys.

- 2026-12-07: TASK-022 opened: private TaskTracker board at /task-tracker (openbot.run-style dark look, original bot icon, one ship) on the admin site (Daniel only, synced after every ship).

- 2026-12-07: **Voice game, step 1.** Daniel's decisions: phone is the mic (Fire TV mic goes to Alexa and apps can't use it); a separate Talk page with one round press-to-talk, release-to-send button; ElevenLabs for the host voice and speech-to-text; API key as a Functions secret (Daniel adds later), voice ID chosen by Daniel in admin. Game skills stay for now; a new, more fun and educational game will be brainstormed later. TASK-020 (ElevenLabs voice) and TASK-021 (Talk button) opened.

- 2026-12-03: TASK-019 done: empty-day footer reads "Free day", no truncation. No ready tasks.

- 2026-12-03: TASK-018 done and checked on the Firestick (Watch and Play both stay, no remote passing, 2-state tiles, Parent mode navigable, game voice with names via Cloud TTS). CTO answer: game praise stays audible with Sound off. TASK-019 opened: empty-day footer text cut off.

- 2026-12-03: Daniel's feedback from real mornings: Watch/Play choice lost after tasks, remote passing doesn't work (remote stays with Mila or an adult), task tiles need 2 states (focus = full colour), Parent mode not navigable, game voice must ignore mute and say the kid's name. CTO: name clips via Cloud Text-to-Speech, parent recording overrides; reverses the earlier "no spoken names" decision. TASK-018 opened.

- 2026-11-30: TASK-015 done: **Team Quest live** for all families. CTO answer: no Team Quest summary on the Kids list (avoids comparing kids); it stays on each kid's own page. No ready tasks.

- 2026-11-30: TASK-014 done: Team Quest on the TV, matches the artboard. CTO answers folded into TASK-015: no orange with red in one colour question; parent-started Play again may pass the cap.

- 2026-11-30: TASK-013 done (Team Quest engine, data, rules). CTO answer: keep 3 answer cards at every level (matches the design, fewer remote presses for a 3-year-old); harder levels come from closer numbers, not more cards.

- 2026-11-27: Daniel switched Team Quest back on. TASK-013 to 015 set to ready, with rebrand notes; TASK-015 turns the `teamQuest` flag on at the end.

- 2026-11-27: TASK-017 done: random daily mix, skipping videos watched in the previous 2 days. CTO answer: Reset today keeps today's mix and watched list (reset is for tasks; it shouldn't reroll or reopen videos).

- 2026-11-27: Daniel asked for random daily videos, avoiding what played in the previous 2 days. TASK-017 opened.

- 2026-11-27: TASK-016 done: 12-hour times everywhere. CTO answer: Schedule keeps am/pm (it's an editable time; ambiguity costs more than the extra word). No ready tasks; Team Quest (TASK-013 to 015) waits on Daniel.

- 2026-11-27: TASK-012 done: parent app rebrand live, matches the artboards. **Rebrand complete.** Found 24-hour times ("School 19:38"); TASK-016 opened for 12-hour times. Backlog: evening view on Today. Team Quest (TASK-013 to 015) still postponed, waiting on Daniel.

- 2026-11-26: TASK-011 done and reviewed: TV rebrand live and on the Firestick, matches the artboards; buddies migrated in production. CTO answers: the large-text contrast exception for white labels on Tomato and Lagoon tiles is fine (bold, 28px+); Growing up illustrations go to the backlog. Next: TASK-012 (parent app).

- 2026-11-26: **Rebrand** approved by Daniel ("tada", sun mark, Paper/Ink/Sun palette, Bricolage Grotesque + Lexend, buddies per kid). Design copied from the canvas to `docs/design/rebrand/`. New order: TASK-011 (brand foundation and TV), TASK-012 (parent app). Team Quest postponed and renumbered TASK-013 to TASK-015 (status `postponed`), to be built on the new design.

- 2026-11-13: **v2 starts with Team Quest**, a co-op learning game for the TV that grows with the kids (the CTO's pick from three ideas; Daniel asked for the tasks). CTO decisions: it sits beside cartoons behind the same morning unlock (Play next to Watch), not instead of them; rounds are short (5 turns per kid) with a daily cap, default 2, set in admin; inside the game the kids hold the remote, the first place they do; each kid has their own level per skill, adapting on first-try answers, and the only score is the shared rocket; v1 skills run from age 3 to the end of Kindergarten (colours, shapes, sizes, counting, numbers, more or fewer, letters, patterns), kept as data so Grade 1+ skills are added later; voice clips are recorded like the routine prompts, English only, no spoken names. Opened in order: TASK-011 (engine, data, rules), TASK-012 (TV screens and audio), TASK-013 (admin and docs). The game screens have no approved canvas yet; they are described in TASK-012 and reviewed from its screenshots.

- 2026-11-12: **v1 complete.** TASK-009 content seeded; TASK-010 polish shipped and installed on the Firestick. CTO answers: yes, enforce App Check on Firestore and Storage after callables show valid TV tokens; parents' clips may also replace "Great job!" (backlog). Open: App Check console steps (Daniel), check one voice-clip save. Next: v2 backlog (photo screensaver, stars and rewards, evening and weekend routines, email to calendar, bilingual, weekly location tips, friends' families).

- 2026-11-12: **v1 complete** (TASK-010 polish: shared clothing row, task voice recording, family-scoped Storage rules, App Check in monitoring mode, offline banner, burn-in guard, /yt-test removed). TASK-009 content confirmed in production. Open: App Check needs Daniel's reCAPTCHA Enterprise keys before enforcement.

- 2026-11-12: TASK-009 shipped; content seed blocked until Daniel runs `gcloud auth application-default login` and `npm run seed:content`. TASK-010 opened: v1 polish.

- 2026-11-12: TASK-008 done: kids calendar sync live (waiting on Daniel's iCal address). TASK-009 opened: Growing Up tips and admin event preview. Remaining after that: TASK-010 polish (App Check, remove /yt-test, offline states, burn-in, custom audio upload).

- 2026-11-11: TASK-007 done: weather and clothing live. TASK-008 opened: kids calendar sync.

- 2026-11-11: TASK-006 done: cartoon player live, YouTube confirmed playing on the Firestick (sound to confirm by ear). TASK-007 opened: weather and clothing.

- 2026-11-11: TASK-005 done: admin pages for Kids, Routine, Schedule, Cartoons, Family, TVs live. CTO answers: fetch video titles with oEmbed; deleting a kid removes all their day progress. TASK-006 opened: cartoon player (Phase 4).

- 2026-11-11: TASK-004 (Routine Quest) done and shipped, including Fire TV install. Daniel asked for the admin next: TASK-005 opened for Kids, Routine, Schedule, Cartoons and Family pages. CTO answer to TASK-004: a forced unlock from Parent mode opening Cartoon time at once is fine.

- 2026-11-11: TASK-003 done and reviewed. New design is live on the TV site and matches the canvas. CTO answers: destination becomes per weekday; BC has been on permanent UTC-7 since 2026-03-08, so add `effectiveTimeZone` to guard against stale tz data on the Fire TV and in Functions. TASK-004 opened: Phase 3 (check tasks with the remote, audio, automatic unlock and time to go).

- 2026-11-11: TASK-002 done and reviewed. Pairing, TV shell from Firestore, admin sign-in, family creation and device list are live; 5 functions deployed; APK installed on the Firestick. Waiting on Daniel for 2 console steps (authorized domain, Token Creator role).
  CTO answers to the report's questions:
  - App Check: yes, in Phase 8 polish, before inviting other families.
  - OK on a tile in Phase 3: mark done on key release, and ignore the release that ends a 2 s hold.
  - Confirm on the Firestick that the centre button arrives as Enter; Phase 3 depends on it.

- 2026-11-10: TV design approved by Daniel: 4 tasks per kid (Potty, Get dressed, Breakfast, Brush teeth), new full screens for cartoon time and time to go. Saved as docs/design/DESIGN.md. TASK-003 opened to apply it after TASK-002.

- 2026-11-10: TASK-001 done and reviewed. Repo pushed to GitHub. Rules (25 tests) and placeholder admin and TV sites live at mytada-admin.web.app and mytada-tv.web.app. TASK-002 opened: pairing, TV shell, minimal admin sign-in, deny-all Storage rules.

- 2026-11-10: GitHub repo danielduartego/tada added. Standing rule from Daniel: push and deploy to Firebase after every task. TASK-001 updated to connect GitHub.

- 2026-11-10: Phase 0 committed. Firebase wiring and Phase 1 written but uncommitted. TASK-001 opened to close them out and do the first deploy.
