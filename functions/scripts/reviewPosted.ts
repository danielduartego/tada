/**
 * Did the second-model review post anything? (TASK-038) The ai-review job runs this after the
 * reviewer: no summary or inline comment from the bot since the job started means a silent
 * review, and the job ends red with the `review-missing` annotation (counted by trust-metrics).
 *
 *   node --experimental-strip-types functions/scripts/reviewPosted.ts <comments.json> <inline.json> <since ISO> \
 *     [--outcome <reviewer step outcome>] [--max-turns N] [--execution-file <path>]
 *
 * TASK-043: the reviewer step runs with continue-on-error and this script decides. A review
 * that ran out of turns but posted its comments ends green with a `turn-cap` warning; one that
 * failed for another reason ends red (`review-failed`).
 *
 * The JSON files are `gh api --paginate --slurp` output of the PR's issue comments and review
 * comments. Node built-ins only, so the job needs no `npm ci`.
 */
import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

export const REVIEW_MISSING = 'review-missing';
const BOT = 'github-actions[bot]';

export interface GhComment {
  user: { login: string } | null;
  body: string;
  created_at: string;
  updated_at: string;
}

/** A summary or inline comment by the bot, written or updated since the job started. */
export function reviewPosted(input: {
  comments: readonly GhComment[];
  inline: readonly GhComment[];
  since: string;
}): boolean {
  const fresh = (c: GhComment) =>
    c.user?.login === BOT && (c.created_at >= input.since || c.updated_at >= input.since);
  return (
    input.comments.some((c) => fresh(c) && !c.body.startsWith('<!-- deps-gate -->')) ||
    input.inline.some(fresh)
  );
}

/** The reviewer's final result, from the action's execution file. */
export interface ReviewResult {
  subtype?: string;
  num_turns?: number;
  /** Set on a `success` result that still ended in an error (an API error, TASK-044). */
  is_error?: boolean;
  /** Error messages the run reported. */
  errors?: readonly string[];
}

export type ReviewVerdict = 'ok' | 'turn-cap' | typeof REVIEW_MISSING | 'review-failed';

/** The last `result` entry of the execution file (an array of messages), or null. */
export function lastResult(execution: unknown): ReviewResult | null {
  if (!Array.isArray(execution)) return null;
  const results = execution.filter(
    (m): m is ReviewResult & { type: 'result' } =>
      typeof m === 'object' && m !== null && (m as { type?: unknown }).type === 'result',
  );
  return results.at(-1) ?? null;
}

/** A success result that shows another error: `is_error`, or error messages (TASK-044). */
const otherError = (r: ReviewResult): boolean =>
  r.is_error === true || (Array.isArray(r.errors) && r.errors.length > 0);

/**
 * Only the turn cap went wrong: out of turns, or a clean success result past the cap. A
 * success past the cap that also shows another error is not only the turn cap.
 */
const onlyTurnCap = (r: ReviewResult | null, maxTurns: number): boolean =>
  r !== null &&
  (r.subtype === 'error_max_turns' ||
    (r.subtype === 'success' &&
      typeof r.num_turns === 'number' &&
      r.num_turns > maxTurns &&
      !otherError(r)));

/**
 * The `--max-turns` value: a positive number, or no cap (`Infinity`) when it is missing, empty
 * (the plan printed no cap) or unreadable. Never 0 (TASK-044: `Number("")` is 0).
 */
export function parseMaxTurns(value: string | undefined): number {
  const n = Number(value?.trim() || NaN);
  return Number.isFinite(n) && n > 0 ? n : Infinity;
}

/**
 * Nothing posted is always `review-missing` (TASK-038). Posted and the reviewer step passed is
 * ok; posted but failed only on the turn cap is `turn-cap` (green, with a warning); posted but
 * failed for another reason is `review-failed`.
 */
export function reviewVerdict(input: {
  posted: boolean;
  outcome: string;
  result: ReviewResult | null;
  maxTurns: number;
}): ReviewVerdict {
  if (!input.posted) return REVIEW_MISSING;
  if (input.outcome !== 'failure') return 'ok';
  return onlyTurnCap(input.result, input.maxTurns) ? 'turn-cap' : 'review-failed';
}

function flag(args: string[], name: string): string | undefined {
  const i = args.indexOf(name);
  return i >= 0 ? args[i + 1] : undefined;
}

function main() {
  const [commentsFile, inlineFile, since, ...rest] = process.argv.slice(2) as [
    string,
    string,
    string,
    ...string[],
  ];
  const read = (f: string) => (JSON.parse(readFileSync(f, 'utf8')) as GhComment[][]).flat();
  const posted = reviewPosted({ comments: read(commentsFile), inline: read(inlineFile), since });
  const executionFile = flag(rest, '--execution-file');
  let result: ReviewResult | null = null;
  if (executionFile) {
    try {
      result = lastResult(JSON.parse(readFileSync(executionFile, 'utf8')));
    } catch {
      result = null;
    }
  }
  const maxTurns = parseMaxTurns(flag(rest, '--max-turns'));
  const verdict = reviewVerdict({
    posted,
    outcome: flag(rest, '--outcome') ?? '',
    result,
    maxTurns,
  });
  switch (verdict) {
    case 'ok':
      console.log('The review posted its comments.');
      return;
    case 'turn-cap':
      console.log(
        `::warning title=turn-cap::The AI review posted its comments but ran past its cap of ${maxTurns} turns (${result?.num_turns ?? '?'} turns).`,
      );
      return;
    case REVIEW_MISSING:
      console.log(
        `::error title=${REVIEW_MISSING}::The AI review finished without posting anything on this PR. Daniel can add the ai-review label to run it again.`,
      );
      process.exitCode = 1;
      return;
    case 'review-failed':
      console.log(
        '::error title=review-failed::The AI review posted comments but failed for a reason other than its turn cap.',
      );
      process.exitCode = 1;
      return;
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) main();
