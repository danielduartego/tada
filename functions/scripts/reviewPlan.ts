/**
 * The AI review's plan (TASK-040): whether to review a PR and with which model, from its
 * changed files. The ai-review job runs it before the reviewer:
 *
 *   node --experimental-strip-types functions/scripts/reviewPlan.ts <pr.json> [--on-demand]
 *
 * `pr.json` is `gh pr view --json files` output. It prints GITHUB_OUTPUT lines (`review`,
 * `model`, `max_turns`, `code_lines`). Node built-ins only, so the job needs no `npm ci`.
 */
import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

/** Never the author's model (Opus): Haiku for small PRs, Sonnet for the rest. */
export const MODELS = { small: 'claude-haiku-5-5', large: 'claude-sonnet-5-5' } as const;
/** Changed lines of code below which a PR is small. */
export const SMALL_PR_LINES = 150;
/**
 * The reviewer's turn cap per model (TASK-043): reading the diff, the files it touches and
 * posting each comment all cost turns; 6 was too few (PR #29 needed 9).
 */
export const HAIKU_MAX_TURNS = 10;
export const SONNET_MAX_TURNS = 14;

export interface PrFile {
  path: string;
  additions: number;
  deletions: number;
}

export interface ReviewPlan {
  review: boolean;
  model: string | null;
  /** The turn cap for `model`; null when there is no review. */
  maxTurns: number | null;
  /** Changed lines outside docs, markdown and images. */
  codeLines: number;
  reason: string;
}

const IMAGE = /\.(png|jpe?g|gif|svg|webp|ico)$/i;

/** docs/**, any markdown file, or an image: nothing for a code review. */
export const isDocsOnly = (path: string): boolean =>
  path.startsWith('docs/') || /\.md$/i.test(path) || IMAGE.test(path);

/**
 * Docs-only PRs skip the review unless Daniel asked for it (the `ai-review` label). Small
 * PRs (under 150 changed lines of code) get Haiku, the rest Sonnet.
 */
export function planReview(
  files: readonly PrFile[],
  { onDemand = false }: { onDemand?: boolean } = {},
): ReviewPlan {
  const code = files.filter((f) => !isDocsOnly(f.path));
  const codeLines = code.reduce((n, f) => n + f.additions + f.deletions, 0);
  if (files.length > 0 && code.length === 0 && !onDemand)
    return {
      review: false,
      model: null,
      maxTurns: null,
      codeLines: 0,
      reason: 'docs, markdown and images only',
    };
  if (files.length === 0)
    return {
      review: true,
      model: MODELS.large,
      maxTurns: SONNET_MAX_TURNS,
      codeLines,
      reason: 'no file list',
    };
  const small = codeLines < SMALL_PR_LINES;
  return {
    review: true,
    model: small ? MODELS.small : MODELS.large,
    maxTurns: small ? HAIKU_MAX_TURNS : SONNET_MAX_TURNS,
    codeLines,
    reason: `${codeLines} changed lines of code`,
  };
}

function main() {
  const [file, ...flags] = process.argv.slice(2) as [string, ...string[]];
  const { files } = JSON.parse(readFileSync(file, 'utf8')) as { files: PrFile[] };
  const plan = planReview(files ?? [], { onDemand: flags.includes('--on-demand') });
  console.log(
    [
      `review=${plan.review}`,
      `model=${plan.model ?? ''}`,
      `max_turns=${plan.maxTurns ?? ''}`,
      `code_lines=${plan.codeLines}`,
    ].join('\n'),
  );
  console.error(
    `ai-review plan: ${plan.review ? `review with ${plan.model}` : 'skip'} (${plan.reason})`,
  );
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) main();
