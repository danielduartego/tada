import { execFileSync } from 'node:child_process';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import {
  REVIEW_MISSING,
  lastResult,
  parseMaxTurns,
  reviewPosted,
  reviewVerdict,
} from './reviewPosted';

// TASK-038: the ai-review job fails when the reviewer posted nothing on the PR.
describe('did the AI review post anything?', () => {
  const since = '2026-12-10T17:00:00Z';
  const c = (login: string, body: string, at: string) => ({
    user: { login },
    body,
    created_at: at,
    updated_at: at,
  });

  it('a summary or an inline comment from the bot after the run started counts', () => {
    expect(
      reviewPosted({
        comments: [c('github-actions[bot]', 'Review: 0 [blocker]', '2026-12-10T17:05:00Z')],
        inline: [],
        since,
      }),
    ).toBe(true);
    expect(
      reviewPosted({
        comments: [],
        inline: [c('github-actions[bot]', '[nit] x', '2026-12-10T17:04:00Z')],
        since,
      }),
    ).toBe(true);
  });

  it('an updated sticky summary counts', () => {
    const sticky = {
      ...c('github-actions[bot]', 'Review', '2026-12-09T10:00:00Z'),
      updated_at: '2026-12-10T17:06:00Z',
    };
    expect(reviewPosted({ comments: [sticky], inline: [], since })).toBe(true);
  });

  it("the dependency gate's comment, older comments, and other people's don't", () => {
    expect(
      reviewPosted({
        comments: [
          c(
            'github-actions[bot]',
            '<!-- deps-gate -->\n## Dependency gate',
            '2026-12-10T17:05:00Z',
          ),
          c('github-actions[bot]', 'Old review', '2026-12-10T16:00:00Z'),
          c('danielduartego', 'LGTM', '2026-12-10T17:05:00Z'),
        ],
        inline: [],
        since,
      }),
    ).toBe(false);
    expect(REVIEW_MISSING).toBe('review-missing');
  });
});

// TASK-043: a review that ran out of turns but posted its comments ends green with a warning.
describe('the review verdict', () => {
  it('nothing posted is review-missing, whatever the reviewer step did', () => {
    for (const outcome of ['success', 'failure'])
      expect(reviewVerdict({ posted: false, outcome, result: null, maxTurns: 10 })).toBe(
        REVIEW_MISSING,
      );
  });

  it('posted and the reviewer step passed is ok', () => {
    expect(reviewVerdict({ posted: true, outcome: 'success', result: null, maxTurns: 10 })).toBe(
      'ok',
    );
  });

  it('posted, failed only on the turn cap (over the cap, or error_max_turns) is turn-cap', () => {
    // PR #29: "a successful result after 9 turns, exceeding the configured maximum of 6".
    expect(
      reviewVerdict({
        posted: true,
        outcome: 'failure',
        result: { subtype: 'success', num_turns: 9 },
        maxTurns: 6,
      }),
    ).toBe('turn-cap');
    expect(
      reviewVerdict({
        posted: true,
        outcome: 'failure',
        result: { subtype: 'error_max_turns', num_turns: 10 },
        maxTurns: 10,
      }),
    ).toBe('turn-cap');
  });

  it('posted but failed for another reason is review-failed', () => {
    for (const result of [
      null,
      { subtype: 'success', num_turns: 4 },
      { subtype: 'error_during_execution', num_turns: 12 },
    ])
      expect(reviewVerdict({ posted: true, outcome: 'failure', result, maxTurns: 10 })).toBe(
        'review-failed',
      );
  });

  it('posted, a success over the cap, but the execution file shows another error is review-failed (TASK-044)', () => {
    for (const result of [
      { subtype: 'success', num_turns: 12, is_error: true },
      { subtype: 'success', num_turns: 12, errors: ['API Error: 529 overloaded'] },
    ])
      expect(reviewVerdict({ posted: true, outcome: 'failure', result, maxTurns: 10 })).toBe(
        'review-failed',
      );
    // A clean success over the cap is still only the turn cap.
    expect(
      reviewVerdict({
        posted: true,
        outcome: 'failure',
        result: { subtype: 'success', num_turns: 12, is_error: false, errors: [] },
        maxTurns: 10,
      }),
    ).toBe('turn-cap');
  });

  it('an empty or unreadable --max-turns is no cap, never 0 (TASK-044)', () => {
    expect(parseMaxTurns(undefined)).toBe(Infinity);
    expect(parseMaxTurns('')).toBe(Infinity);
    expect(parseMaxTurns('  ')).toBe(Infinity);
    expect(parseMaxTurns('abc')).toBe(Infinity);
    expect(parseMaxTurns('0')).toBe(Infinity);
    expect(parseMaxTurns('14')).toBe(14);
  });

  it("reads the last result from the action's execution file", () => {
    expect(
      lastResult([
        { type: 'system' },
        { type: 'result', subtype: 'error_max_turns', num_turns: 3 },
        { type: 'assistant' },
        { type: 'result', subtype: 'success', num_turns: 9 },
      ]),
    ).toEqual({ type: 'result', subtype: 'success', num_turns: 9 });
    expect(lastResult([{ type: 'assistant' }])).toBeNull();
    expect(lastResult('not an array')).toBeNull();
  });
});

describe('the CLI the workflow runs (TASK-043)', () => {
  const script = join(resolve(fileURLToPath(new URL('.', import.meta.url))), 'reviewPosted.ts');
  const since = '2026-12-10T17:00:00Z';
  const bot = { user: { login: 'github-actions[bot]' }, body: 'Review: 0 [blocker]' };
  const fresh = { ...bot, created_at: '2026-12-10T17:05:00Z', updated_at: '2026-12-10T17:05:00Z' };

  const run = (opts: {
    posted: boolean;
    outcome?: string;
    execution?: unknown;
    maxTurns?: number | string;
  }) => {
    const dir = mkdtempSync(join(tmpdir(), 'review-posted-'));
    writeFileSync(join(dir, 'comments.json'), JSON.stringify([opts.posted ? [fresh] : []]));
    writeFileSync(join(dir, 'inline.json'), JSON.stringify([[]]));
    const args = [join(dir, 'comments.json'), join(dir, 'inline.json'), since];
    if (opts.outcome) args.push('--outcome', opts.outcome);
    if (opts.maxTurns !== undefined) args.push('--max-turns', String(opts.maxTurns));
    if (opts.execution !== undefined) {
      writeFileSync(join(dir, 'execution.json'), JSON.stringify(opts.execution));
      args.push('--execution-file', join(dir, 'execution.json'));
    }
    try {
      const out = execFileSync(
        process.execPath,
        ['--experimental-strip-types', '--no-warnings', script, ...args],
        { encoding: 'utf8' },
      );
      return { code: 0, out };
    } catch (e) {
      const err = e as { status: number; stdout: string };
      return { code: err.status, out: err.stdout };
    }
  };

  it('posted and passed: exit 0', () => {
    expect(run({ posted: true, outcome: 'success' }).code).toBe(0);
    expect(run({ posted: true }).code).toBe(0);
  });

  it('posted, over the turn cap: exit 0 with a warning', () => {
    const r = run({
      posted: true,
      outcome: 'failure',
      maxTurns: 6,
      execution: [{ type: 'result', subtype: 'success', num_turns: 9 }],
    });
    expect(r.code).toBe(0);
    expect(r.out).toContain('::warning title=turn-cap::');
  });

  it('nothing posted: exit 1 with review-missing', () => {
    const r = run({ posted: false, outcome: 'failure', maxTurns: 6, execution: [] });
    expect(r.code).toBe(1);
    expect(r.out).toContain('::error title=review-missing::');
  });

  it('posted, failed for another reason: exit 1', () => {
    const r = run({
      posted: true,
      outcome: 'failure',
      maxTurns: 10,
      execution: [{ type: 'result', subtype: 'error_during_execution', num_turns: 3 }],
    });
    expect(r.code).toBe(1);
    expect(r.out).toContain('::error title=review-failed::');
  });

  it('--max-turns "" is no cap: a failed step after 9 turns is review-failed, not turn-cap (TASK-044)', () => {
    const r = run({
      posted: true,
      outcome: 'failure',
      maxTurns: '',
      execution: [{ type: 'result', subtype: 'success', num_turns: 9 }],
    });
    expect(r.code).toBe(1);
    expect(r.out).toContain('::error title=review-failed::');
  });
});
