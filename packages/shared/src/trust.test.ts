import { describe, expect, it } from 'vitest';
import { computeTrust, isoWeek, percentile, trustCards, trustReport, type PrFacts } from './trust';

const OWNER = 'daniel';
const NOW = Date.parse('2026-12-20T12:00:00Z');

const pr = (over: Partial<PrFacts> & { number: number }): PrFacts => ({
  title: `TASK-0${over.number}: something`,
  author: 'tada-bot',
  labels: ['ai-authored'],
  headRef: `task/0${over.number}-something`,
  createdAt: '2026-12-08T10:00:00Z',
  mergedAt: '2026-12-08T20:00:00Z',
  closedAt: '2026-12-08T20:00:00Z',
  commits: [],
  reviews: [],
  checks: [],
  ...over,
});

describe('weeks and percentiles (TASK-033)', () => {
  it('ISO weeks in UTC, as YYYY-WW', () => {
    expect(isoWeek('2026-12-07T00:00:00Z')).toBe('2026-50'); // a Monday
    expect(isoWeek('2026-12-13T23:59:59Z')).toBe('2026-50'); // the Sunday after
    expect(isoWeek('2026-12-14T00:00:00Z')).toBe('2026-51');
    expect(isoWeek('2027-01-01T12:00:00Z')).toBe('2026-53'); // 2026 has 53 ISO weeks
    expect(isoWeek('2025-12-29T12:00:00Z')).toBe('2026-01');
  });

  it('nearest-rank percentiles; none for no data', () => {
    expect(percentile([5, 1, 3], 50)).toBe(3);
    expect(percentile([1, 2, 3, 4, 5, 6, 7, 8, 9, 10], 90)).toBe(9);
    expect(percentile([7], 90)).toBe(7);
    expect(percentile([], 50)).toBeNull();
  });
});

describe('the counting rules', () => {
  it('1. AI-authored PRs merged; open, closed-unmerged and other authors are not', () => {
    const m = computeTrust(
      [
        pr({ number: 1 }),
        pr({ number: 2, mergedAt: null }), // closed without merging
        pr({ number: 3, mergedAt: null, closedAt: null }), // still open
        pr({ number: 4, labels: [], author: 'dependabot[bot]' }),
      ],
      { owner: OWNER, now: NOW },
    );
    expect(m.total.aiMerged).toBe(1);
  });

  // Three commits; check runs carry the commit index and the time they finished.
  const three = [
    { author: 'tada-bot', date: '2026-12-08T10:00:00Z' },
    { author: 'tada-bot', date: '2026-12-08T11:00:00Z' },
    { author: 'tada-bot', date: '2026-12-08T12:00:00Z' },
  ];
  const run = (name: string, conclusion: string, commit: number, at: string) => ({
    name,
    conclusion,
    commit,
    at: `2026-12-08T${at}:00Z`,
  });

  it('2. catches per layer (TASK-034): a failure counts once a later commit makes the check pass', () => {
    const m = computeTrust(
      [
        pr({
          number: 10,
          commits: three,
          checks: [
            run('CodeQL', 'failure', 1, '11:10'),
            run('CodeQL', 'success', 2, '12:10'),
            run('Unit tests', 'failure', 1, '11:10'),
            run('Unit tests', 'failure', 1, '11:20'),
            run('Unit tests', 'success', 2, '12:10'),
            run('deps', 'failure', 1, '11:10'),
            run('deps', 'success', 2, '12:10'),
            run('Lint', 'failure', 1, '11:10'), // not a test layer
            run('Lint', 'success', 2, '12:10'),
          ],
        }),
        pr({ number: 11, labels: ['ai-authored', 'caught:scanner', 'caught:ai-review'] }),
        pr({
          number: 12,
          commits: three,
          checks: [
            run('tests-first', 'failure', 1, '11:10'),
            run('tests-first', 'success', 2, '12:10'),
          ],
          reviews: [
            { user: OWNER, state: 'CHANGES_REQUESTED', submittedAt: '2026-12-08T12:00:00Z' },
          ],
        }),
        pr({ number: 13, labels: ['ai-authored', 'caught:human', 'caught:deps', 'caught:tests'] }),
        // Not AI-authored: its failures aren't catches of AI code.
        pr({
          number: 14,
          labels: [],
          commits: three,
          checks: [run('CodeQL', 'failure', 1, '11:10'), run('CodeQL', 'success', 2, '12:10')],
        }),
      ],
      { owner: OWNER, now: NOW },
    );
    expect(m.total.caught).toEqual({ scanner: 2, tests: 3, deps: 2, aiReview: 1, human: 2 });
    expect(m.total.flakyRuns).toBe(0);
  });

  it('a failure that passes on a re-run of the same commit is flaky, not a catch', () => {
    const m = computeTrust(
      [
        pr({
          number: 17,
          commits: three,
          checks: [
            run('Unit tests', 'failure', 2, '12:10'),
            run('Unit tests', 'success', 2, '12:30'), // re-run, no new commit
            run('CodeQL', 'failure', 1, '11:10'),
            run('CodeQL', 'success', 1, '11:40'), // re-run passed before the next commit
            run('CodeQL', 'success', 2, '12:10'),
          ],
        }),
      ],
      { owner: OWNER, now: NOW },
    );
    expect(m.total.caught.tests).toBe(0);
    expect(m.total.caught.scanner).toBe(0);
    expect(m.total.flakyRuns).toBe(2);
  });

  it('several passes after one failure: the first one decides; a missing finish time sorts first', () => {
    const m = computeTrust(
      [
        pr({
          number: 19,
          commits: three,
          checks: [
            run('Unit tests', 'failure', 1, '11:10'),
            run('Unit tests', 'success', 2, '12:10'),
            run('Unit tests', 'success', 1, '11:50'), // a re-run passed first: flaky
            // No finish time: it sorts first on its commit, so the later commit's pass decides.
            { name: 'CodeQL', conclusion: 'failure', commit: 1, at: null },
            run('CodeQL', 'success', 2, '12:10'),
          ],
        }),
      ],
      { owner: OWNER, now: NOW },
    );
    expect(m.total.caught.tests).toBe(0);
    expect(m.total.caught.scanner).toBe(1);
    expect(m.total.flakyRuns).toBe(1);
  });

  it("a failure that never passes isn't a catch; deps or tests-first passing on the same commit is Daniel's label, not flaky", () => {
    const m = computeTrust(
      [
        pr({
          number: 18,
          commits: three,
          checks: [
            run('Unit tests', 'failure', 2, '12:10'), // never passed
            run('deps', 'failure', 2, '12:10'),
            run('deps', 'success', 2, '13:00'), // after deps-approved
            run('tests-first', 'failure', 2, '12:10'),
            run('tests-first', 'success', 2, '13:00'), // after no-tests
          ],
        }),
      ],
      { owner: OWNER, now: NOW },
    );
    expect(m.total.caught).toMatchObject({ tests: 0, deps: 0 });
    expect(m.total.flakyRuns).toBe(0);
  });

  it("tests failing on the PR's first commit (tests first, by design) aren't catches", () => {
    const commits = [
      { author: 'tada-bot', date: '2026-12-08T10:00:00Z' },
      { author: 'tada-bot', date: '2026-12-08T11:00:00Z' },
    ];
    const m = computeTrust(
      [
        pr({
          number: 15,
          commits,
          checks: [
            { name: 'Unit tests', conclusion: 'failure', commit: 0 },
            { name: 'Unit tests', conclusion: 'success', commit: 1 },
          ],
        }),
        // A later commit failing, then fixed by the next one, is a real catch.
        pr({
          number: 16,
          commits: [...commits, { author: 'tada-bot', date: '2026-12-08T12:00:00Z' }],
          checks: [
            { name: 'Unit tests', conclusion: 'failure', commit: 1 },
            { name: 'Unit tests', conclusion: 'success', commit: 2 },
          ],
        }),
      ],
      { owner: OWNER, now: NOW },
    );
    expect(m.total.caught.tests).toBe(1);
  });

  it("3. % of merged AI PRs that needed human changes: Daniel's commits after the first review, or the label", () => {
    const review = [{ user: OWNER, state: 'APPROVED', submittedAt: '2026-12-08T12:00:00Z' }];
    const m = computeTrust(
      [
        pr({
          number: 20,
          reviews: review,
          commits: [{ author: OWNER, date: '2026-12-08T13:00:00Z' }],
        }),
        // Daniel's commit before any review isn't a fix after review.
        pr({
          number: 21,
          reviews: review,
          commits: [{ author: OWNER, date: '2026-12-08T11:00:00Z' }],
        }),
        pr({ number: 22, labels: ['ai-authored', 'human-changes'] }),
        pr({
          number: 23,
          reviews: review,
          commits: [{ author: 'tada-bot', date: '2026-12-08T13:00:00Z' }],
        }),
      ],
      { owner: OWNER, now: NOW },
    );
    expect(m.total.humanChanges).toBe(2);
    expect(m.total.humanChangesPct).toBe(50);
    expect(computeTrust([], { owner: OWNER, now: NOW }).total.humanChangesPct).toBeNull();
  });

  it('4. blocked packages: any PR the dependency gate failed; refused: closed without merging', () => {
    const fail = [{ name: 'deps', conclusion: 'failure' }];
    const m = computeTrust(
      [
        pr({ number: 30, author: 'dependabot[bot]', labels: [], checks: fail }),
        pr({ number: 31, author: 'dependabot[bot]', labels: [], checks: fail, mergedAt: null }),
        pr({ number: 32, checks: [{ name: 'deps', conclusion: 'success' }] }),
      ],
      { owner: OWNER, now: NOW },
    );
    expect(m.total.blockedPackages).toBe(2);
    expect(m.total.refusedPackages).toBe(1);
  });

  it('5. hours from open to merge for merged AI PRs: median and 90th percentile', () => {
    const hours = [1, 2, 3, 4, 50];
    const m = computeTrust(
      hours.map((h, i) =>
        pr({
          number: 40 + i,
          createdAt: '2026-12-08T00:00:00Z',
          mergedAt: new Date(Date.parse('2026-12-08T00:00:00Z') + h * 3_600_000).toISOString(),
        }),
      ),
      { owner: OWNER, now: NOW },
    );
    expect(m.total.mergeHours).toEqual({ median: 3, p90: 50 });
  });

  it('PRs labelled not-counted (demos) count nowhere', () => {
    const m = computeTrust(
      [
        pr({
          number: 50,
          labels: ['ai-authored', 'not-counted'],
          checks: [{ name: 'deps', conclusion: 'failure' }],
        }),
      ],
      { owner: OWNER, now: NOW },
    );
    expect(m.total.aiMerged).toBe(0);
    expect(m.total.blockedPackages).toBe(0);
  });
});

describe('weeks, start date and period', () => {
  const prs = [
    pr({ number: 60, createdAt: '2026-12-07T09:00:00Z', mergedAt: '2026-12-08T09:00:00Z' }),
    pr({ number: 61, createdAt: '2026-12-14T09:00:00Z', mergedAt: '2026-12-15T09:00:00Z' }),
    pr({ number: 62, createdAt: '2026-12-15T09:00:00Z', mergedAt: '2026-12-16T09:00:00Z' }),
  ];

  it('buckets each PR by the week it was merged or closed, oldest week first', () => {
    const m = computeTrust(prs, { owner: OWNER, now: NOW });
    expect(m.weeks.map((w) => [w.week, w.aiMerged])).toEqual([
      ['2026-50', 1],
      ['2026-51', 2],
    ]);
    expect(m.total.aiMerged).toBe(3);
    expect(m.since).toBe('2026-12-07T09:00:00Z');
    expect(m.generatedAt).toBe(new Date(NOW).toISOString());
  });

  it('the 4-week measurement starts when the TASK-033 PR merges', () => {
    expect(computeTrust(prs, { owner: OWNER, now: NOW }).measureStart).toBeNull();
    const merged = [
      ...prs,
      pr({ number: 70, headRef: 'task/033-metrics', mergedAt: '2026-12-16T18:00:00Z' }),
    ];
    const m = computeTrust(merged, { owner: OWNER, now: NOW });
    expect(m.measureStart).toBe('2026-12-16T18:00:00Z');
    expect(m.measureEnd).toBe('2027-01-13T18:00:00Z');
  });
});

describe('the Trust tab and the report', () => {
  const m = computeTrust(
    [
      pr({ number: 80, createdAt: '2026-12-07T09:00:00Z', mergedAt: '2026-12-07T19:00:00Z' }),
      pr({
        number: 81,
        createdAt: '2026-12-14T09:00:00Z',
        mergedAt: '2026-12-14T13:00:00Z',
        labels: ['ai-authored', 'caught:ai-review', 'human-changes'],
      }),
    ],
    { owner: OWNER, now: NOW },
  );

  it('six cards with a value and a weekly trend each, flaky runs last (TASK-034)', () => {
    const cards = trustCards(m);
    expect(cards.map((c) => c.label)).toEqual([
      'AI PRs merged',
      'Issues caught',
      'Needed human changes',
      'Blocked packages',
      'Open to merge',
      'Flaky runs',
    ]);
    expect(cards[5]).toMatchObject({ value: '0', trend: [0, 0] });
    expect(cards[0]).toMatchObject({ value: '2', trend: [1, 1] });
    expect(cards[1]).toMatchObject({ value: '1', trend: [0, 1] });
    expect(cards[1]!.detail).toContain('AI review 1');
    expect(cards[2]).toMatchObject({ value: '50%', trend: [0, 100] });
    expect(cards[4]!.value).toBe('7 h');
  });

  it('the Markdown report has numbers only: weeks as columns, no names or titles', () => {
    const md = trustReport(m);
    expect(md).toContain('# Trust metrics');
    expect(md).toContain('| Metric | 2026-50 | 2026-51 | Total |');
    expect(md).toContain('| AI PRs merged | 1 | 1 | 2 |');
    expect(md).toContain('| Flaky runs | 0 | 0 | 0 |');
    expect(md).not.toContain('TASK-080');
    expect(md).not.toContain('tada-bot');
  });
});

describe('approved, not caught; silent reviews (TASK-038)', () => {
  const commits = [
    { author: 'tada-bot', date: '2026-12-08T10:00:00Z' },
    { author: 'tada-bot', date: '2026-12-08T11:00:00Z' },
  ];
  const run = (
    name: string,
    conclusion: string,
    commit: number,
    at: string,
    annotations?: string[],
  ) => ({
    name,
    conclusion,
    commit,
    at: `2026-12-08T${at}:00Z`,
    ...(annotations ? { annotations } : {}),
  });
  const label = (name: string, at: string, actor = OWNER) => ({
    name,
    at: `2026-12-08T${at}:00Z`,
    actor,
  });

  it("a deps failure that passes after the owner's deps-approved is approved, not a catch", () => {
    // #22: deps failed, a later commit failed too, then the label made it pass.
    const m = computeTrust(
      [
        pr({
          number: 90,
          commits,
          checks: [
            run('deps', 'failure', 0, '10:10'),
            run('deps', 'failure', 1, '11:10'),
            run('deps', 'success', 1, '11:40'),
          ],
          labelEvents: [label('deps-approved', '11:30')],
        }),
      ],
      { owner: OWNER, now: NOW },
    );
    expect(m.total.caught.deps).toBe(0);
    expect(m.total.flakyRuns).toBe(0);
    expect(m.total.blockedPackages).toBe(1);
  });

  it('still a catch when a later commit fixed it before any label; a bot label approves nothing', () => {
    const fixed = pr({
      number: 91,
      commits,
      checks: [run('deps', 'failure', 0, '10:10'), run('deps', 'success', 1, '11:10')],
      labelEvents: [label('deps-approved', '12:00')], // after the pass
    });
    const botLabel = pr({
      number: 92,
      commits,
      checks: [run('deps', 'failure', 0, '10:10'), run('deps', 'success', 1, '11:10')],
      labelEvents: [label('deps-approved', '10:30', 'tada-bot')],
    });
    expect(computeTrust([fixed, botLabel], { owner: OWNER, now: NOW }).total.caught.deps).toBe(2);
  });

  it('a commit pushed after the label that makes it pass is still a catch (AI review on #25)', () => {
    // Fail on commit 0, Daniel labels at 10:30, then commit 1 (11:00) removes the package.
    const m = computeTrust(
      [
        pr({
          number: 95,
          commits,
          checks: [run('deps', 'failure', 0, '10:10'), run('deps', 'success', 1, '11:10')],
          labelEvents: [label('deps-approved', '10:30')],
        }),
      ],
      { owner: OWNER, now: NOW },
    );
    expect(m.total.caught.deps).toBe(1);
  });

  it('a label with no known actor approves nothing', () => {
    const p = pr({
      number: 96,
      commits,
      checks: [run('deps', 'failure', 0, '10:10'), run('deps', 'success', 1, '11:40')],
      labelEvents: [label('deps-approved', '11:30', '')],
    });
    expect(computeTrust([p], { owner: '', now: NOW }).total.caught.deps).toBe(1);
  });

  it('an AI review that posted nothing counts as review-missing, not flaky or caught', () => {
    const m = computeTrust(
      [
        pr({
          number: 93,
          commits,
          checks: [
            run('ai-review', 'failure', 1, '11:10', ['review-missing']),
            run('ai-review', 'success', 1, '11:40'), // re-run on the label
          ],
        }),
        // Another ai-review failure (say, a bad secret) is judged as before.
        pr({
          number: 94,
          commits,
          checks: [
            run('ai-review', 'failure', 1, '11:10'),
            run('ai-review', 'success', 1, '11:40'),
          ],
        }),
      ],
      { owner: OWNER, now: NOW },
    );
    expect(m.total.reviewMissing).toBe(1);
    expect(m.total.flakyRuns).toBe(1);
    expect(trustReport(m)).toContain('| AI review posted nothing | 1 | 1 |');
  });
});
