import { describe, expect, it } from 'vitest';
import { isManualChoice, onlyArg, targetsForChanges, targetsForChoice } from './deployTargets';

describe('deploy targets from changed paths (TASK-030)', () => {
  it('maps each folder to its target, in deploy order', () => {
    expect(targetsForChanges(['firestore/firestore.rules'])).toEqual(['rules']);
    expect(targetsForChanges(['storage/storage.rules'])).toEqual(['rules']);
    expect(targetsForChanges(['firestore/firestore.indexes.json'])).toEqual(['rules']);
    expect(targetsForChanges(['functions/src/sync.ts'])).toEqual(['functions']);
    expect(targetsForChanges(['functions/.env.mytada'])).toEqual(['functions']);
    expect(targetsForChanges(['apps/admin/src/App.tsx'])).toEqual(['admin']);
    expect(targetsForChanges(['apps/tv/src/screens/Home.tsx'])).toEqual(['tv']);
    expect(
      targetsForChanges(['apps/tv/src/App.tsx', 'storage/storage.rules', 'apps/admin/index.html']),
    ).toEqual(['rules', 'admin', 'tv']);
  });

  it('shared code and dependencies deploy everything that imports them', () => {
    expect(targetsForChanges(['packages/shared/src/brand.ts'])).toEqual([
      'functions',
      'admin',
      'tv',
    ]);
    expect(targetsForChanges(['package-lock.json'])).toEqual(['functions', 'admin', 'tv']);
  });

  it('firebase.json deploys every target', () => {
    expect(targetsForChanges(['firebase.json'])).toEqual(['rules', 'functions', 'admin', 'tv']);
  });

  it('docs, CI, tests, fixtures, dev scripts and the APK shell deploy nothing', () => {
    expect(
      targetsForChanges([
        'docs/reports/TASK-030.md',
        'CLAUDE.md',
        '.github/workflows/ci.yml',
        'scripts/setup-github-deploy.sh',
        'firestore/rules.test.ts',
        'apps/tv/src/lib/game.test.ts',
        'apps/admin/src/ui/brand.test.tsx',
        'apps/tv/src/lib/fixtures/open-meteo-kingston-gem.json',
        'functions/src/fixtures/basic.ics',
        'functions/scripts/trackerSync.ts',
        'apps/tv/android/app/build.gradle',
        'apps/tv/scripts/build-apk.sh',
        'apps/tv/capacitor.config.ts',
        '',
      ]),
    ).toEqual([]);
  });
});

describe('manual runs', () => {
  it('a choice picks its target; all picks every one; content and tracker none', () => {
    expect(targetsForChoice('all')).toEqual(['rules', 'functions', 'admin', 'tv']);
    expect(targetsForChoice('tv')).toEqual(['tv']);
    expect(targetsForChoice('content')).toEqual([]);
    expect(targetsForChoice('tracker')).toEqual([]);
    expect(isManualChoice('rules')).toBe(true);
    expect(isManualChoice('hosting')).toBe(false);
  });

  it('builds the firebase --only value', () => {
    expect(onlyArg(['rules', 'tv'])).toBe('firestore:rules,firestore:indexes,storage,hosting:tv');
    expect(onlyArg([])).toBe('');
  });
});
