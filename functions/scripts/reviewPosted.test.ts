import { describe, expect, it } from 'vitest';
import { REVIEW_MISSING, reviewPosted } from './reviewPosted';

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
