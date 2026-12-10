/**
 * Did the second-model review post anything? (TASK-038) The ai-review job runs this after the
 * reviewer: no summary or inline comment from the bot since the job started means a silent
 * review, and the job ends red with the `review-missing` annotation (counted by trust-metrics).
 *
 *   node --experimental-strip-types functions/scripts/reviewPosted.ts <comments.json> <inline.json> <since ISO>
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

function main() {
  const [commentsFile, inlineFile, since] = process.argv.slice(2) as [string, string, string];
  const read = (f: string) => (JSON.parse(readFileSync(f, 'utf8')) as GhComment[][]).flat();
  if (reviewPosted({ comments: read(commentsFile), inline: read(inlineFile), since })) {
    console.log('The review posted its comments.');
    return;
  }
  console.log(
    `::error title=${REVIEW_MISSING}::The AI review finished without posting anything on this PR. Daniel can add the ai-review label to run it again.`,
  );
  process.exit(1);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) main();
