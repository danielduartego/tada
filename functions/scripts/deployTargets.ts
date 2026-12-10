/**
 * Which Firebase targets a push to main deploys (TASK-030). Pure: the deploy workflow pipes
 * `git diff --name-only <before> <after>` into deployPlan.ts, which calls these.
 *
 * The path rules are the ones in docs/tasks/README.md ("Ship after every task"):
 * firestore/ or storage/ → rules, functions/ → functions, apps/admin/ → admin, apps/tv/ → tv,
 * packages/shared/ → everything that imports it (functions, admin, tv).
 */

export const TARGETS = ['rules', 'functions', 'admin', 'tv'] as const;
export type Target = (typeof TARGETS)[number];

/** The workflow_dispatch choices. `content` runs seed:content, `tracker` only syncs the board. */
export const MANUAL_CHOICES = ['all', ...TARGETS, 'content', 'tracker'] as const;
export type ManualChoice = (typeof MANUAL_CHOICES)[number];

/** `firebase deploy --only` values per target. */
export const ONLY: Record<Target, string> = {
  rules: 'firestore:rules,firestore:indexes,storage',
  functions: 'functions',
  admin: 'hosting:admin',
  tv: 'hosting:tv',
};

/** Changes that never reach a deployed target: tests, fixtures, dev scripts and the APK shell. */
const IGNORED = [
  /\.test\.tsx?$/,
  /\/fixtures\//,
  /^functions\/scripts\//,
  /^apps\/tv\/(android|scripts|brand|dist-apk)\//,
  /^apps\/tv\/capacitor\.config\.ts$/,
];

const RULES: [RegExp, readonly Target[]][] = [
  [/^(firestore|storage)\//, ['rules']],
  [/^functions\//, ['functions']],
  [/^apps\/admin\//, ['admin']],
  [/^apps\/tv\//, ['tv']],
  [/^packages\/shared\//, ['functions', 'admin', 'tv']],
  // Dependencies: the lock file changes what every bundle contains.
  [/^package(-lock)?\.json$/, ['functions', 'admin', 'tv']],
  [/^(firebase\.json|\.firebaserc)$/, TARGETS],
];

/** Targets for a list of changed paths, in deploy order. Docs and CI files deploy nothing. */
export function targetsForChanges(paths: readonly string[]): Target[] {
  const hit = new Set<Target>();
  for (const raw of paths) {
    const p = raw.trim();
    if (!p || IGNORED.some((re) => re.test(p))) continue;
    for (const [re, targets] of RULES) if (re.test(p)) targets.forEach((t) => hit.add(t));
  }
  return TARGETS.filter((t) => hit.has(t));
}

/** Targets for a manual run; `content` and `tracker` deploy nothing. */
export function targetsForChoice(choice: string): Target[] {
  if (choice === 'all') return [...TARGETS];
  return (TARGETS as readonly string[]).includes(choice) ? [choice as Target] : [];
}

export function isManualChoice(choice: string): choice is ManualChoice {
  return (MANUAL_CHOICES as readonly string[]).includes(choice);
}

/** The `--only` argument for firebase deploy, or '' for nothing. */
export function onlyArg(targets: readonly Target[]): string {
  return targets.map((t) => ONLY[t]).join(',');
}
