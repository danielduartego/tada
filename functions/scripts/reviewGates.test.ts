/**
 * Review gates (TASK-032): code owners for risky paths, the measurement labels, the AI review
 * workflow (comment only, another model), branch protection and the deploy account's access.
 */
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

const ROOT = resolve(fileURLToPath(new URL('.', import.meta.url)), '../..');
const read = (p: string) => readFileSync(join(ROOT, p), 'utf8');

const codeowners = () =>
  read('.github/CODEOWNERS')
    .split('\n')
    .map((l) => l.trim())
    .filter((l) => l && !l.startsWith('#'))
    .map((l) => {
      const [pattern, ...owners] = l.split(/\s+/);
      return { pattern: pattern!, owners };
    });

describe('risky paths need the code owner (TASK-032)', () => {
  it('covers the paths the task names, all owned by Daniel', () => {
    const patterns = codeowners().map((c) => c.pattern);
    for (const p of [
      '/firestore/',
      '/storage/',
      '/functions/src/',
      '/apps/*/src/lib/firebase*',
      '/.github/',
      '/.claude/',
      'package.json',
      '/package-lock.json',
      '/scripts/setup-*',
    ])
      expect(patterns, p).toContain(p);
    for (const c of codeowners()) expect(c.owners, c.pattern).toEqual(['@danielduartego']);
  });

  it('every pattern is explained in docs/security/RISK-PATHS.md', () => {
    const doc = read('docs/security/RISK-PATHS.md');
    for (const c of codeowners()) expect(doc, c.pattern).toContain('`' + c.pattern + '`');
  });
});

describe('measurement labels', () => {
  it('docs/security/METRICS.md says when to add each one', () => {
    const doc = read('docs/security/METRICS.md');
    for (const label of [
      'ai-authored',
      'caught:scanner',
      'caught:tests',
      'caught:deps',
      'caught:ai-review',
      'caught:human',
      'human-changes',
      'deps-approved',
      'no-tests',
      'not-counted',
      'ai-review',
    ])
      expect(doc, label).toContain('`' + label + '`');
  });
});

describe('second-model review', () => {
  const wf = () => read('.github/workflows/ai-review.yml');

  it("runs on PRs with Daniel's subscription token and another model than the author's", () => {
    expect(wf()).toContain('claude_code_oauth_token: ${{ secrets.CLAUDE_CODE_OAUTH_TOKEN }}');
    // The model comes from the plan (reviewPlan.ts: Haiku or Sonnet, tested there), never Opus.
    expect(wf()).toContain('--model ${{ steps.plan.outputs.model }}');
    expect(wf()).not.toMatch(/claude-opus-/);
  });

  it('comments only: it can never approve, request changes, push or merge', () => {
    const tools = /--allowedTools "([^"]+)"/.exec(wf())?.[1] ?? '';
    expect(tools).toContain('mcp__github_inline_comment__create_inline_comment');
    expect(tools).toContain('Bash(gh pr comment:*)');
    expect(tools).not.toMatch(/gh pr review|gh pr merge|git push|Edit|Write/);
    // TASK-040: the diff and the files it touches, no repo-wide search.
    expect(tools).not.toMatch(/\bGrep\b|\bGlob\b/);
    expect(wf()).toMatch(/contents: read/);
  });

  it('tags findings [blocker], [should], [nit]', () => {
    for (const tag of ['[blocker]', '[should]', '[nit]']) expect(wf()).toContain(tag);
  });
});

describe('branch protection (scripts/protect-main.sh)', () => {
  const body = () => {
    const out = execFileSync('bash', [join(ROOT, 'scripts/protect-main.sh'), '--dry-run'], {
      encoding: 'utf8',
    });
    return JSON.parse(out.split('\n').slice(1).join('\n')) as {
      required_status_checks: { checks: { context: string }[] };
      required_pull_request_reviews: { require_code_owner_reviews?: boolean };
    };
  };

  it('requires code owner review and the dependency gate', () => {
    const b = body();
    expect(b.required_pull_request_reviews.require_code_owner_reviews).toBe(true);
    const checks = b.required_status_checks.checks.map((c) => c.context);
    expect(checks).toContain('deps');
    expect(checks).toContain('tests-first');
  });
});

describe('deploy account (scripts/setup-github-deploy.sh)', () => {
  it('may act as the App Engine default account the functions deploy checks', () => {
    const out = execFileSync('bash', [join(ROOT, 'scripts/setup-github-deploy.sh'), '--dry-run'], {
      encoding: 'utf8',
    });
    const line = out.split('\n').find((l) => l.includes('mytada@appspot.gserviceaccount.com'));
    expect(line).toContain('roles/iam.serviceAccountUser');
  });
});

describe('one AI review per PR, more on request (TASK-033)', () => {
  const wf = () => read('.github/workflows/ai-review.yml');
  const types = () =>
    /types: \[([^\]]+)\]/
      .exec(wf())?.[1]
      ?.split(',')
      .map((t) => t.trim());

  it('runs when a PR opens or leaves draft, and when Daniel adds the ai-review label', () => {
    expect(types()).toEqual(['opened', 'ready_for_review', 'labeled']);
    expect(wf()).toContain("github.event.label.name == 'ai-review'");
    expect(wf()).toContain('github.event.sender.login == github.repository_owner');
  });

  it('fails red when the review posted nothing (TASK-038): checked after the review, before the label goes', () => {
    const text = wf();
    const review = text.indexOf('id: claude');
    const check = text.indexOf('node --experimental-strip-types functions/scripts/reviewPosted.ts');
    const removeLabel = text.indexOf('--remove-label ai-review');
    expect(review).toBeGreaterThan(-1);
    expect(check).toBeGreaterThan(review);
    expect(removeLabel).toBeGreaterThan(check);
  });

  it('removes the ai-review label after the run', () => {
    expect(wf()).toMatch(/--remove-label ai-review/);
  });
});

describe('trust metrics job (TASK-033)', () => {
  const wf = () => read('.github/workflows/metrics.yml');

  it('runs on Mondays and on demand, signed in with Workload Identity, read-only on GitHub', () => {
    expect(wf()).toMatch(/cron: '[0-9]+ [0-9]+ \* \* 1'/);
    expect(wf()).toContain('workflow_dispatch');
    expect(wf()).toContain('google-github-actions/auth@');
    expect(wf()).toContain('scripts/trust-metrics.ts');
    expect(wf()).toContain('pull-requests: read');
    expect(wf()).toContain('checks: read');
    expect(wf()).not.toMatch(/contents: write|pull-requests: write/);
  });

  it('reads every check run, re-runs included, to tell catches from flaky runs (TASK-034)', () => {
    expect(read('scripts/trust-metrics.ts')).toContain('check-runs?filter=all');
  });

  it('never opens a weekly PR: the report is refreshed in task PRs only (TASK-034)', () => {
    expect(wf()).not.toMatch(/gh pr create|create-pull-request/);
  });
});

describe('a cheaper AI review (TASK-040)', () => {
  const wf = () => read('.github/workflows/ai-review.yml');

  it('plans first: docs-only PRs skip the reviewer, the model fits the size, 6 turns at most', () => {
    const text = wf();
    const plan = text.indexOf('id: plan');
    const review = text.indexOf('id: claude');
    expect(plan).toBeGreaterThan(-1);
    expect(review).toBeGreaterThan(plan);
    expect(text).toContain('gh pr view "$PR" --repo "$GITHUB_REPOSITORY" --json files');
    expect(text).toContain('node --experimental-strip-types functions/scripts/reviewPlan.ts');
    expect(text).toContain('--max-turns ${{ steps.plan.outputs.max_turns }}');
    // The reviewer and the "did it post" check run only when the plan says review.
    const reviewStep = text.slice(text.lastIndexOf('- ', review), text.indexOf('uses:', review));
    expect(reviewStep).toContain("if: steps.plan.outputs.review == 'true'");
    const posted = text.slice(
      text.lastIndexOf('- name:', text.indexOf('reviewPosted.ts')),
      text.indexOf('reviewPosted.ts'),
    );
    expect(posted).toContain("steps.plan.outputs.review == 'true'");
  });

  it('asks only for the diff, the files it touches and the task', () => {
    expect(wf()).toMatch(/only the diff/i);
    expect(wf()).not.toContain('Read CLAUDE.md first');
  });

  it('prints the review usage (turns, cost, tokens), never the transcript', () => {
    const text = wf();
    expect(text).toContain('name: Review usage');
    expect(text).toMatch(/num_turns, total_cost_usd, duration_ms, usage/);
  });
});

describe('the review fits its turns (TASK-043)', () => {
  const wf = () => read('.github/workflows/ai-review.yml');

  it('asks for one summary comment and at most 5 inline comments', () => {
    expect(wf()).toMatch(/one summary comment/i);
    expect(wf()).toMatch(/at most 5 inline comments/i);
  });

  it('a review over the turn cap that posted ends green: the check step decides, not the reviewer', () => {
    const text = wf();
    const review = text.slice(text.indexOf('id: claude'), text.indexOf('claude_args:'));
    expect(review).toContain('continue-on-error: true');
    const check = text.slice(text.indexOf('name: Did the review post anything?'));
    expect(check).toContain('--outcome "${{ steps.claude.outcome }}"');
    expect(check).toContain('--max-turns "${{ steps.plan.outputs.max_turns }}"');
    expect(check).toContain('--execution-file');
  });
});

describe('any label runs the full gate under its real name (TASK-044)', () => {
  // The merge box counts only the latest run of each workflow for the head commit. A skipped
  // run under another name (TASK-043) hid the passing one on PR #30: every run is a real one.
  for (const [file, check] of [
    ['.github/workflows/tests-first.yml', 'tests-first'],
    ['.github/workflows/deps.yml', 'deps'],
  ] as const) {
    const wf = () => read(file);
    const job = () => wf().slice(wf().indexOf('jobs:'));

    it(`${check}: every run joins the one gate group and never cancels a run in progress`, () => {
      expect(wf()).toContain(`group: ${check}-\${{ github.event.pull_request.number }}-gate`);
      expect(wf()).toContain('cancel-in-progress: false');
      expect(wf()).not.toContain('cancel-in-progress: true');
      expect(wf()).not.toContain('github.run_id');
    });

    it(`${check}: the job is named ${check} and is never skipped for a label`, () => {
      expect(job()).toContain(`name: ${check}\n`);
      expect(wf()).not.toContain('other label, ignored');
      expect(job()).not.toMatch(/^ {4}if:/m);
    });

    it(`${check}: no check is named with a \${{ }} expression`, () => {
      for (const line of wf()
        .split('\n')
        .filter((l) => /^\s*name:/.test(l)))
        expect(line).not.toContain('${{');
    });
  }

  describe('deps-comment posts once per real result', () => {
    const wf = () => read('.github/workflows/deps-comment.yml');

    it('runs only for a deps run that finished with a result (a cancelled one has no artifact)', () => {
      expect(wf()).toContain("github.event.workflow_run.conclusion == 'success'");
      expect(wf()).toContain("github.event.workflow_run.conclusion == 'failure'");
    });

    it('two runs for the same PR never comment at the same time', () => {
      expect(wf()).toMatch(
        /concurrency:\s+group: deps-comment-\$\{\{ github\.event\.workflow_run\.head_branch \}\}/,
      );
      expect(wf()).toContain('cancel-in-progress: false');
    });

    it('updates its one comment, and leaves it alone when the result is the same', () => {
      const text = wf();
      expect(text).toContain('startswith("<!-- deps-gate -->")');
      expect(text).toContain('--method PATCH');
      expect(text).toContain('Unchanged');
      // The unchanged check comes before any write.
      expect(text.indexOf('Unchanged')).toBeLessThan(text.indexOf('--method PATCH'));
    });
  });
});
