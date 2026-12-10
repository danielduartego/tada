/**
 * The agent's permission policy (TASK-031): `.claude/settings.json` must keep the deny rules
 * that stop Claude Code from pushing to main, deploying or reading credentials, and every
 * rule in it must be explained in docs/security/AGENT-POLICY.md.
 */
import { readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

const ROOT = resolve(fileURLToPath(new URL('.', import.meta.url)), '../..');
const read = (p: string) => readFileSync(join(ROOT, p), 'utf8');

interface Settings {
  permissions: { allow: string[]; deny: string[] };
}
const settings = (): Settings => JSON.parse(read('.claude/settings.json')) as Settings;

const MUST_DENY = [
  'Bash(git push * main)',
  'Bash(git push * main:*)',
  'Bash(git push * HEAD:main)',
  'Bash(git push --force*)',
  'Bash(git push * --force*)',
  'Bash(git push -f*)',
  'Bash(git push * -f*)',
  'Bash(firebase deploy*)',
  'Bash(npx firebase deploy*)',
  'Bash(firebase functions:secrets*)',
  'Bash(npx firebase functions:secrets*)',
  'Bash(gcloud*)',
  'Bash(npm run deploy*)',
  'Read(**/.env*)',
  'Read(~/.config/gcloud/**)',
  'Read(~/.config/configstore/firebase-tools.json)',
  'Read(~/.ssh/**)',
];

describe('agent policy (TASK-031)', () => {
  it('denies pushing to main, force pushes, deploys, secrets, gcloud and credentials', () => {
    const deny = settings().permissions.deny;
    for (const rule of MUST_DENY) expect(deny, rule).toContain(rule);
  });

  it('allows nothing that deploys or touches production', () => {
    for (const rule of settings().permissions.allow)
      expect(rule).not.toMatch(/deploy|gcloud|secrets|tracker:sync|seed:content|--force|main/);
  });

  it('every rule is explained in docs/security/AGENT-POLICY.md', () => {
    const doc = read('docs/security/AGENT-POLICY.md');
    const { allow, deny } = settings().permissions;
    for (const rule of [...allow, ...deny]) expect(doc, rule).toContain('`' + rule + '`');
  });

  it('the bot token file is never committed', () => {
    expect(read('.gitignore')).toMatch(/^\.claude\/settings\.local\.json$/m);
  });
});
