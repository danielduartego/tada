/**
 * Trust metrics (TASK-033): reads every PR of the repo from the GitHub API (labels, commits,
 * reviews, every check run including re-runs), counts them with @tada/shared `computeTrust`, and writes
 * tracker/metrics plus this week's snapshot tracker/metrics-YYYY-WW for TaskTracker's Trust tab.
 *
 *   GH_TOKEN=… npx tsx scripts/trust-metrics.ts                  # write Firestore (the weekly Action, ADC)
 *   GH_TOKEN=… npx tsx scripts/trust-metrics.ts --report-only    # only docs/security/METRICS-REPORT.md
 *   GH_TOKEN=… npx tsx scripts/trust-metrics.ts --dry            # print, write nothing
 *   --report <file> also writes the Markdown report there (the Action's summary and artifact).
 *
 * The GitHub token only needs read access (pull requests, checks). Counting rules and labels:
 * packages/shared/src/trust.ts and docs/security/METRICS.md.
 */
import { writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { applicationDefault, initializeApp } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';
import {
  computeTrust,
  isoWeek,
  MEASURE_START_BRANCH,
  trackerMetricsDoc,
  trackerMetricsWeekDoc,
  trustReport,
  type PrFacts,
} from '@tada/shared';

const REPO = process.env.GITHUB_REPOSITORY ?? 'danielduartego/tada';
const OWNER = REPO.split('/')[0]!;
const ROOT = resolve(fileURLToPath(new URL('.', import.meta.url)), '..');
const token = process.env.GH_TOKEN ?? process.env.GITHUB_TOKEN;
if (!token) {
  console.error('Set GH_TOKEN (read access to pull requests and checks).');
  process.exit(1);
}

async function api<T>(path: string): Promise<T> {
  const r = await fetch(`https://api.github.com/${path}`, {
    headers: {
      Authorization: `Bearer ${token}`,
      Accept: 'application/vnd.github+json',
      'X-GitHub-Api-Version': '2022-11-28',
    },
  });
  if (!r.ok) throw new Error(`GitHub ${r.status} for ${path}`);
  return (await r.json()) as T;
}

async function pages<T>(path: string): Promise<T[]> {
  const out: T[] = [];
  for (let page = 1; ; page++) {
    const batch = await api<T[]>(
      `${path}${path.includes('?') ? '&' : '?'}per_page=100&page=${page}`,
    );
    out.push(...batch);
    if (batch.length < 100) return out;
  }
}

interface Pull {
  number: number;
  title: string;
  user: { login: string } | null;
  labels: { name: string }[];
  head: { ref: string };
  created_at: string;
  merged_at: string | null;
  closed_at: string | null;
}
interface Commit {
  sha: string;
  author: { login: string } | null;
  commit: { committer: { date: string } | null };
}
interface Review {
  user: { login: string } | null;
  state: string;
  submitted_at: string | null;
}
interface CheckRuns {
  total_count: number;
  check_runs: {
    id: number;
    name: string;
    conclusion: string | null;
    completed_at: string | null;
  }[];
}

/** Every check run on a commit, re-runs included, across pages (AI review on #21). */
async function checkRuns(sha: string): Promise<CheckRuns['check_runs']> {
  const runs: CheckRuns['check_runs'] = [];
  for (let page = 1; ; page++) {
    const r = await api<CheckRuns>(
      `repos/${REPO}/commits/${sha}/check-runs?filter=all&per_page=100&page=${page}`,
    );
    runs.push(...r.check_runs);
    if (r.check_runs.length < 100 || runs.length >= r.total_count) return runs;
  }
}

interface IssueEvent {
  event: string;
  created_at: string;
  label?: { name: string };
  actor?: { login: string } | null;
}

/** Annotation titles of a failed ai-review run, e.g. review-missing (TASK-038). */
async function annotations(runId: number): Promise<string[]> {
  const list = await api<{ title: string | null }[]>(
    `repos/${REPO}/check-runs/${runId}/annotations`,
  );
  return list.map((a) => a.title ?? '').filter(Boolean);
}

async function facts(p: Pull): Promise<PrFacts> {
  const [commits, reviews, events] = await Promise.all([
    pages<Commit>(`repos/${REPO}/pulls/${p.number}/commits`),
    pages<Review>(`repos/${REPO}/pulls/${p.number}/reviews`),
    pages<IssueEvent>(`repos/${REPO}/issues/${p.number}/events`),
  ]);
  const checks = (
    await Promise.all(
      commits.map((c, i) =>
        checkRuns(c.sha).then((runs) => runs.map((run) => ({ ...run, commit: i }))),
      ),
    )
  ).flat();
  for (const c of checks)
    if (c.name === 'ai-review' && c.conclusion === 'failure')
      Object.assign(c, { annotations: await annotations(c.id) });
  return {
    number: p.number,
    title: p.title,
    author: p.user?.login ?? '',
    labels: p.labels.map((l) => l.name),
    headRef: p.head.ref,
    createdAt: p.created_at,
    mergedAt: p.merged_at,
    closedAt: p.closed_at,
    commits: commits.map((c) => ({
      author: c.author?.login ?? null,
      date: c.commit.committer?.date ?? '',
    })),
    reviews: reviews
      .filter((r) => r.submitted_at)
      .map((r) => ({ user: r.user?.login ?? '', state: r.state, submittedAt: r.submitted_at! })),
    checks: checks.map((c) => ({
      name: c.name,
      conclusion: c.conclusion,
      commit: c.commit,
      at: c.completed_at,
      ...('annotations' in c ? { annotations: c.annotations as string[] } : {}),
    })),
    labelEvents: events
      .filter((e) => e.event === 'labeled' && e.label)
      .map((e) => ({ name: e.label!.name, at: e.created_at, actor: e.actor?.login ?? '' })),
  };
}

const pulls = await pages<Pull>(`repos/${REPO}/pulls?state=all`);
const prs: PrFacts[] = [];
// Only settled PRs count, so open ones skip the per-commit calls (1 + commits calls per PR).
for (const p of pulls.filter((p) => p.closed_at)) prs.push(await facts(p)); // one at a time
const now = Date.now();
const metrics = computeTrust(prs, { owner: OWNER, now });
const report = trustReport(metrics);
console.log(
  `Trust metrics: ${pulls.length} PRs, ${prs.length} settled, ${metrics.weeks.length} weeks`,
);
if (!metrics.measureStart)
  console.log(`No merged ${MEASURE_START_BRANCH}* PR yet: the 4-week measurement hasn't started.`);
console.log(report);

const arg = (flag: string) => {
  const i = process.argv.indexOf(flag);
  return i >= 0 ? process.argv[i + 1] : undefined;
};
if (arg('--report')) writeFileSync(arg('--report')!, report);
if (process.argv.includes('--dry')) process.exit(0);
if (process.argv.includes('--report-only')) {
  writeFileSync(resolve(ROOT, 'docs/security/METRICS-REPORT.md'), report);
  console.log('Wrote docs/security/METRICS-REPORT.md');
  process.exit(0);
}

const emulator = process.env.FIRESTORE_EMULATOR_HOST;
const projectId = emulator ? (process.env.GCLOUD_PROJECT ?? 'demo-tada') : 'mytada';
initializeApp(emulator ? { projectId } : { projectId, credential: applicationDefault() });
const db = getFirestore();
await db.doc(trackerMetricsDoc()).set(metrics);
await db.doc(trackerMetricsWeekDoc(isoWeek(new Date(now).toISOString()))).set(metrics);
console.log(`Wrote ${trackerMetricsDoc()} and this week's snapshot on ${projectId}.`);
