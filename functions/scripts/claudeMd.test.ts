/**
 * Token diet (TASK-040): CLAUDE.md loads on every Claude Code turn, so it stays under 8 KB
 * with the stack, commands, folder map, hard rules and an index. The long sections live in
 * docs/notes/<topic>.md, read only when a task's Spec names them.
 */
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

const ROOT = resolve(fileURLToPath(new URL('.', import.meta.url)), '../..');
const read = (p: string) => readFileSync(join(ROOT, p), 'utf8');

const NOTES = [
  'brand',
  'calendar',
  'cartoons',
  'commands',
  'cto',
  'data-model',
  'deployment',
  'folder-map',
  'pairing',
  'polish',
  'routine',
  'team-quest',
  'tracker',
  'tv-app',
  'voice',
  'weather',
];

describe('CLAUDE.md (TASK-040)', () => {
  const doc = () => read('CLAUDE.md');

  it('is under 8 KB', () => {
    expect(Buffer.byteLength(doc(), 'utf8')).toBeLessThan(8 * 1024);
  });

  it('keeps the stack, commands, folder map and an index of the notes', () => {
    for (const h of ['## Stack', '## Commands', '## Folder map', '## Notes'])
      expect(doc(), h).toContain(h);
  });

  it('keeps the hard rules', () => {
    for (const rule of [
      'families/{familyId}', // family-scoped paths
      '@tada/shared', // path helpers, never by hand
      'demo-tada', // emulators, never production
      'never pushes to `main`', // PR-only flow
      'never deploys',
      '.claude/settings.json', // the deny list
      'docs/PRIVACY-RULES.md',
      'Never commit service account keys',
      'npm run check && npm run build',
    ])
      expect(doc(), rule).toContain(rule);
  });

  it('links every note, and every link resolves', () => {
    const links = [...doc().matchAll(/\(docs\/notes\/([a-z-]+)\.md\)/g)].map((m) => m[1]);
    expect([...new Set(links)].sort()).toEqual(NOTES);
    for (const n of links) expect(existsSync(join(ROOT, `docs/notes/${n}.md`)), n).toBe(true);
  });
});

describe('docs/notes (TASK-040)', () => {
  const all = () =>
    readdirSync(join(ROOT, 'docs/notes'))
      .filter((f) => f.endsWith('.md'))
      .map((f) => read(`docs/notes/${f}`))
      .join('\n');

  it('holds exactly the indexed notes, each with a title', () => {
    const files = readdirSync(join(ROOT, 'docs/notes')).filter((f) => f.endsWith('.md'));
    expect(files.map((f) => f.replace(/\.md$/, '')).sort()).toEqual(NOTES);
    for (const f of files) expect(read(`docs/notes/${f}`), f).toMatch(/^# \S/);
  });

  it('lost nothing that moved out of CLAUDE.md', () => {
    const text = all();
    for (const fact of [
      'createPairingCode', // pairing
      'TV_DAY_FIELDS', // data model
      'cartoonUnlockedAt', // routine
      'growingUpToday',
      'buildPlaylist', // cartoons
      'STALL_MS',
      'SLOW_TV_TIP',
      'TURNS_PER_KID', // team quest
      'kidDeletePlan',
      'kidNameVoice',
      'ELEVENLABS_API_KEY', // voice
      'answerByVoice',
      'MAX_VOICE_ANSWERS_PER_DAY',
      'trackerBoardDoc', // tracker
      'computeTrust',
      'gem_seamless', // weather
      'precipKind',
      'syncKidsCalendar', // calendar
      'KID_COLORS', // brand
      'useReorder',
      'APPCHECK_ENFORCE', // polish
      'LEANBACK_LAUNCHER', // tv app
      'focusElement',
      'Workload Identity Federation', // deployment
      'deployTargets.ts',
      'npm run tv:install', // commands
      'apps/tv/src/lib/playerSession.ts', // folder map
    ])
      expect(text, fact).toContain(fact);
  });
});

describe('a lean /next (TASK-040)', () => {
  it('reads only the task, its notes and the files it touches; short reports', () => {
    const next = read('.claude/commands/next.md');
    expect(next).toContain('docs/notes/');
    expect(next).toMatch(/no full-repo scans/i);
    expect(next).toMatch(/under 120 lines/);
  });

  it('the task README says Spec lines name the notes', () => {
    expect(read('docs/tasks/README.md')).toMatch(/Spec:.*docs\/notes/);
  });
});
