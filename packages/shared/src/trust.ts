/**
 * Trust metrics (TASK-033): how much the AI writes and which gate catches its mistakes.
 * Pure: scripts/trust-metrics.ts collects the PR facts from GitHub and writes the result to
 * tracker/metrics; TaskTracker's Trust tab draws it. Labels: docs/security/METRICS.md.
 */

export interface PrFacts {
  number: number;
  title: string;
  author: string;
  labels: string[];
  headRef: string;
  createdAt: string;
  mergedAt: string | null;
  closedAt: string | null;
  /** Commit authors' GitHub logins (null when the email isn't linked) and commit dates. */
  commits: { author: string | null; date: string }[];
  reviews: { user: string; state: string; submittedAt: string }[];
  /**
   * Every check run on every commit of the PR, re-runs included: `commit` is the commit's index
   * (0 = first), `at` when the run finished (ISO).
   */
  checks: {
    name: string;
    conclusion: string | null;
    commit?: number;
    at?: string | null;
    /** Annotation titles on a failed run, e.g. `review-missing` (TASK-038). */
    annotations?: string[];
  }[];
  /** When labels were added, and by whom (TASK-038: `deps-approved`, `no-tests`). */
  labelEvents?: { name: string; at: string; actor: string }[];
}

export interface Caught {
  scanner: number;
  tests: number;
  deps: number;
  aiReview: number;
  human: number;
}

export interface MetricValues {
  /** 1. AI-authored PRs merged. */
  aiMerged: number;
  /** 2. AI PRs where each layer caught something (each layer once per PR). */
  caught: Caught;
  /** 3. Merged AI PRs that needed human changes, and their share in % (null: none merged). */
  humanChanges: number;
  humanChangesPct: number | null;
  /** 4. PRs the dependency gate blocked, and those of them closed without merging. */
  blockedPackages: number;
  refusedPackages: number;
  /** 5. Hours from open to merge, merged AI PRs. */
  mergeHours: { median: number | null; p90: number | null };
  /** Failed checks on AI PRs that passed on a plain re-run of the same commit (TASK-034). */
  flakyRuns: number;
  /** ai-review runs that ended red because the reviewer posted nothing (TASK-038). */
  reviewMissing: number;
}

export interface TrustMetrics {
  generatedAt: string;
  /** The first counted PR's creation time. */
  since: string | null;
  /** The 4-week measurement: from the TASK-033 merge (null until then). */
  measureStart: string | null;
  measureEnd: string | null;
  total: MetricValues;
  /** Oldest first. */
  weeks: (MetricValues & { week: string })[];
}

export const MEASURE_DAYS = 28;
/** The 4-week measurement starts when the PR from this branch prefix merges. */
export const MEASURE_START_BRANCH = 'task/033-';
const SCANNER_CHECKS = (name: string) => name === 'CodeQL' || name.startsWith('Analyze (');
const TEST_CHECKS = new Set([
  'Unit tests',
  'Rules tests (emulators)',
  'Functions tests (emulators)',
  'tests-first',
]);

/** ISO 8601 week of a time, in UTC, as "YYYY-WW". */
export function isoWeek(iso: string): string {
  const d = new Date(iso);
  const day = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()));
  const dow = day.getUTCDay() || 7;
  day.setUTCDate(day.getUTCDate() + 4 - dow); // the Thursday of this week decides the year
  const year = day.getUTCFullYear();
  const week = Math.ceil(((day.getTime() - Date.UTC(year, 0, 1)) / 86_400_000 + 1) / 7);
  return `${year}-${String(week).padStart(2, '0')}`;
}

/** Nearest-rank percentile; null for no data. */
export function percentile(values: readonly number[], p: number): number | null {
  if (values.length === 0) return null;
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.max(0, Math.ceil((p / 100) * sorted.length) - 1)]!;
}

/** The middle value (the mean of the two middle ones for an even count); null for no data. */
export function median(values: readonly number[]): number | null {
  if (values.length === 0) return null;
  const s = [...values].sort((a, b) => a - b);
  const mid = s.length >> 1;
  return s.length % 2 ? s[mid]! : Math.round(((s[mid - 1]! + s[mid]!) / 2) * 10) / 10;
}

const failed = (pr: PrFacts, match: (name: string) => boolean) =>
  pr.checks.some((c) => c.conclusion === 'failure' && match(c.name));

/** Checks Daniel's label can turn green, and the label that does it (TASK-034, TASK-038). */
const APPROVAL_LABEL: Record<string, string> = { deps: 'deps-approved', 'tests-first': 'no-tests' };
export const REVIEW_MISSING = 'review-missing';

type Check = PrFacts['checks'][number];
const order = (c: Check) => [c.commit ?? 0, c.at ?? ''] as const;
const after = (a: Check, b: Check) => {
  const [ac, at] = order(a);
  const [bc, bt] = order(b);
  return ac > bc || (ac === bc && at > bt);
};

/**
 * What a failed run turned out to be, from the first pass of the same check after it:
 * - `review-missing`: the AI review posted nothing (TASK-038), never flaky or caught;
 * - `approved`: deps or tests-first passed after the owner added its label in between, on a
 *   commit that already existed then (TASK-038), or on the same commit (TASK-034);
 * - `catch`: it passed on a later commit, so code changed before it passed;
 * - `flaky`: it passed again on the same commit (a plain re-run);
 * - `open`: it never passed.
 */
export function judgeFailure(
  pr: PrFacts,
  fail: Check,
  owner = '',
): 'catch' | 'flaky' | 'approved' | 'open' | 'review-missing' {
  if (fail.annotations?.includes(REVIEW_MISSING)) return 'review-missing';
  const next = pr.checks
    .filter((c) => c.name === fail.name && c.conclusion === 'success' && after(c, fail))
    .sort((a, b) => (after(a, b) ? 1 : after(b, a) ? -1 : 0))[0];
  if (!next) return 'open';
  const label = APPROVAL_LABEL[fail.name];
  if (label) {
    // The label came between the failure and the pass, and the passing commit already
    // existed then: no new code made it pass (a commit pushed after the label is a catch).
    const passCommitAt = pr.commits[next.commit ?? 0]?.date ?? '';
    const approvedBetween = (pr.labelEvents ?? []).some(
      (e) =>
        e.name === label &&
        !!e.actor &&
        e.actor === owner &&
        e.at > (fail.at ?? '') &&
        (!next.at || e.at <= next.at) &&
        passCommitAt <= e.at,
    );
    if (approvedBetween || (next.commit ?? 0) === (fail.commit ?? 0)) return 'approved';
  }
  if ((next.commit ?? 0) > (fail.commit ?? 0)) return 'catch';
  return 'flaky';
}

/**
 * A layer caught something when one of its failed checks was fixed by a later commit. Test
 * failures on the PR's first commit don't count: it holds only the new tests and fails by
 * design (tests first, TASK-031).
 */
const caughtBy = (
  pr: PrFacts,
  owner: string,
  match: (name: string) => boolean,
  skipFirst = false,
) =>
  pr.checks.some(
    (c) =>
      c.conclusion === 'failure' &&
      match(c.name) &&
      !(skipFirst && c.commit === 0 && pr.commits.length > 1) &&
      judgeFailure(pr, c, owner) === 'catch',
  );

const failuresJudged = (pr: PrFacts, owner: string, verdict: string) =>
  pr.checks.filter((c) => c.conclusion === 'failure' && judgeFailure(pr, c, owner) === verdict)
    .length;

function values(prs: readonly PrFacts[], owner: string): MetricValues {
  const ai = prs.filter((p) => p.labels.includes('ai-authored'));
  const merged = ai.filter((p) => p.mergedAt);
  const has = (p: PrFacts, label: string) => p.labels.includes(label);
  const count = (f: (p: PrFacts) => boolean) => ai.filter(f).length;

  const humanChanges = merged.filter((p) => {
    if (has(p, 'human-changes')) return true;
    const first = p.reviews.map((r) => r.submittedAt).sort()[0];
    return !!first && p.commits.some((c) => c.author === owner && c.date > first);
  }).length;

  const blocked = prs.filter((p) => failed(p, (n) => n === 'deps'));
  const hours = merged.map(
    (p) => Math.round(((Date.parse(p.mergedAt!) - Date.parse(p.createdAt)) / 3_600_000) * 10) / 10,
  );

  return {
    aiMerged: merged.length,
    caught: {
      scanner: count((p) => has(p, 'caught:scanner') || caughtBy(p, owner, SCANNER_CHECKS)),
      tests: count(
        (p) => has(p, 'caught:tests') || caughtBy(p, owner, (n) => TEST_CHECKS.has(n), true),
      ),
      deps: count((p) => has(p, 'caught:deps') || caughtBy(p, owner, (n) => n === 'deps')),
      aiReview: count((p) => has(p, 'caught:ai-review')),
      human: count(
        (p) =>
          has(p, 'caught:human') ||
          p.reviews.some((r) => r.user === owner && r.state === 'CHANGES_REQUESTED'),
      ),
    },
    humanChanges,
    humanChangesPct: merged.length ? Math.round((humanChanges / merged.length) * 100) : null,
    blockedPackages: blocked.length,
    refusedPackages: blocked.filter((p) => !p.mergedAt).length,
    mergeHours: { median: median(hours), p90: percentile(hours, 90) },
    flakyRuns: ai.reduce((n, p) => n + failuresJudged(p, owner, 'flaky'), 0),
    reviewMissing: ai.reduce((n, p) => n + failuresJudged(p, owner, REVIEW_MISSING), 0),
  };
}

/**
 * Counts settled PRs (merged or closed), each in the week it was merged or closed. PRs
 * labelled `not-counted` (demos) are left out.
 */
export function computeTrust(
  all: readonly PrFacts[],
  opts: { owner: string; now: number },
): TrustMetrics {
  const prs = all.filter((p) => !p.labels.includes('not-counted') && (p.mergedAt ?? p.closedAt));
  const byWeek = new Map<string, PrFacts[]>();
  for (const p of prs) {
    const week = isoWeek((p.mergedAt ?? p.closedAt)!);
    byWeek.set(week, [...(byWeek.get(week) ?? []), p]);
  }
  const start =
    all.find((p) => p.headRef.startsWith(MEASURE_START_BRANCH) && p.mergedAt)?.mergedAt ?? null;
  const since = prs.map((p) => p.createdAt).sort()[0] ?? null;
  return {
    generatedAt: new Date(opts.now).toISOString(),
    since,
    measureStart: start,
    measureEnd: start
      ? new Date(Date.parse(start) + MEASURE_DAYS * 86_400_000).toISOString().replace('.000Z', 'Z')
      : null,
    total: values(prs, opts.owner),
    weeks: [...byWeek.keys()]
      .sort()
      .map((week) => ({ week, ...values(byWeek.get(week)!, opts.owner) })),
  };
}

const caughtSum = (c: Caught) => c.scanner + c.tests + c.deps + c.aiReview + c.human;
const hoursText = (h: number | null) => (h === null ? '–' : `${h} h`);

/** The six cards of the Trust tab (flaky runs since TASK-034): a value, a line of detail and one number per week. */
export function trustCards(
  m: TrustMetrics,
): { label: string; value: string; detail: string; trend: number[] }[] {
  const t = m.total;
  return [
    {
      label: 'AI PRs merged',
      value: String(t.aiMerged),
      detail: 'PRs labelled ai-authored',
      trend: m.weeks.map((w) => w.aiMerged),
    },
    {
      label: 'Issues caught',
      value: String(caughtSum(t.caught)),
      detail: `scanner ${t.caught.scanner} · tests ${t.caught.tests} · deps ${t.caught.deps} · AI review ${t.caught.aiReview} · human ${t.caught.human}`,
      trend: m.weeks.map((w) => caughtSum(w.caught)),
    },
    {
      label: 'Needed human changes',
      value: t.humanChangesPct === null ? '–' : `${t.humanChangesPct}%`,
      detail: `${t.humanChanges} of ${t.aiMerged} merged AI PRs`,
      trend: m.weeks.map((w) => w.humanChangesPct ?? 0),
    },
    {
      label: 'Blocked packages',
      value: String(t.blockedPackages),
      detail: `PRs stopped by the dependency gate · ${t.refusedPackages} refused`,
      trend: m.weeks.map((w) => w.blockedPackages),
    },
    {
      label: 'Open to merge',
      value: hoursText(t.mergeHours.median),
      detail: `median · 90th percentile ${hoursText(t.mergeHours.p90)}`,
      trend: m.weeks.map((w) => w.mergeHours.median ?? 0),
    },
    {
      label: 'Flaky runs',
      value: String(t.flakyRuns ?? 0),
      detail: 'failed checks that passed on a re-run with no new commit (not catches)',
      trend: m.weeks.map((w) => w.flakyRuns ?? 0),
    },
  ];
}

/** docs/security/METRICS-REPORT.md: numbers only (no titles, names or PR numbers). */
export function trustReport(m: TrustMetrics): string {
  const cols = [
    ...m.weeks.map((w) => ({ head: w.week, v: w as MetricValues })),
    { head: 'Total', v: m.total },
  ];
  const row = (label: string, f: (v: MetricValues) => string | number) =>
    `| ${label} | ${cols.map((c) => f(c.v)).join(' | ')} |`;
  const day = (iso: string | null) => (iso ? iso.slice(0, 10) : 'not yet');
  return [
    '# Trust metrics',
    '',
    `Generated ${m.generatedAt.slice(0, 16).replace('T', ' ')} UTC by \`scripts/trust-metrics.ts\` (TASK-033). Rules: \`docs/security/METRICS.md\`.`,
    '',
    `- Counted from: ${day(m.since)}`,
    m.measureStart
      ? `- 4-week measurement: ${day(m.measureStart)} to ${day(m.measureEnd)}`
      : '- 4-week measurement: starts when the TASK-033 PR merges',
    '- Weeks are ISO weeks in UTC; a PR counts in the week it was merged or closed.',
    '',
    `| Metric | ${cols.map((c) => c.head).join(' | ')} |`,
    `| --- | ${cols.map(() => '---').join(' | ')} |`,
    row('AI PRs merged', (v) => v.aiMerged),
    row('Caught: scanner', (v) => v.caught.scanner),
    row('Caught: tests', (v) => v.caught.tests),
    row('Caught: dependency gate', (v) => v.caught.deps),
    row('Caught: AI review', (v) => v.caught.aiReview),
    row('Caught: human', (v) => v.caught.human),
    row('Needed human changes', (v) =>
      v.humanChangesPct === null ? '–' : `${v.humanChangesPct}%`,
    ),
    row('Blocked packages (refused)', (v) => `${v.blockedPackages} (${v.refusedPackages})`),
    row('Open to merge, median', (v) => hoursText(v.mergeHours.median)),
    row('Open to merge, 90th percentile', (v) => hoursText(v.mergeHours.p90)),
    row('Flaky runs', (v) => v.flakyRuns ?? 0),
    row('AI review posted nothing', (v) => v.reviewMissing ?? 0),
    '',
  ].join('\n');
}
