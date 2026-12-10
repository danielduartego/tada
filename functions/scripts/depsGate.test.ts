import { describe, expect, it } from 'vitest';
import {
  advisoryKeys,
  commentBody,
  directChanges,
  gate,
  labelAddedByOwner,
  newPackages,
  osvKeys,
  type Side,
} from './depsGate';

const side = (manifests: Side['manifests'], packages: Side['lock']['packages']): Side => ({
  manifests,
  lock: { packages },
});

const BASE = side(
  {
    '': { name: 'tada', devDependencies: { vitest: '^5.1.0' } },
    'apps/tv': { name: '@tada/tv', dependencies: { react: '^19.0.0', '@tada/shared': '*' } },
    'packages/shared': { name: '@tada/shared' },
  },
  {
    '': { name: 'tada' },
    'node_modules/vitest': { version: '5.1.0', license: 'MIT' },
    'node_modules/react': { version: '19.0.0', license: 'MIT' },
    'node_modules/@tada/shared': { link: true },
    'node_modules/tinypool': { version: '1.0.0', license: 'MIT' },
  },
);

describe('dependency gate: direct dependencies (TASK-032)', () => {
  it('nothing changed', () => {
    expect(directChanges(BASE, BASE)).toEqual([]);
  });

  it('a new direct dependency in any package.json', () => {
    const head = side(
      {
        ...BASE.manifests,
        'packages/shared': { name: '@tada/shared', dependencies: { 'left-pad': '^1.3.0' } },
      },
      { ...BASE.lock.packages, 'node_modules/left-pad': { version: '1.3.0', license: 'WTFPL' } },
    );
    expect(directChanges(BASE, head)).toEqual([
      {
        workspace: 'packages/shared',
        name: 'left-pad',
        fromRange: null,
        toRange: '^1.3.0',
        fromVersion: null,
        toVersion: '1.3.0',
      },
    ]);
  });

  it('an upgrade: a new range, or the same range resolving to a new version', () => {
    const range = side(
      { ...BASE.manifests, '': { name: 'tada', devDependencies: { vitest: '^5.2.0' } } },
      { ...BASE.lock.packages, 'node_modules/vitest': { version: '5.2.0' } },
    );
    expect(directChanges(BASE, range).map((c) => [c.name, c.fromVersion, c.toVersion])).toEqual([
      ['vitest', '5.1.0', '5.2.0'],
    ]);
    const lockOnly = side(BASE.manifests, {
      ...BASE.lock.packages,
      'node_modules/react': { version: '19.1.0' },
    });
    expect(directChanges(BASE, lockOnly).map((c) => [c.workspace, c.name, c.toVersion])).toEqual([
      ['apps/tv', 'react', '19.1.0'],
    ]);
  });

  it('a workspace-local copy wins over the hoisted one', () => {
    const head = side(BASE.manifests, {
      ...BASE.lock.packages,
      'apps/tv/node_modules/react': { version: '19.2.0' },
    });
    expect(directChanges(BASE, head).map((c) => c.toVersion)).toEqual(['19.2.0']);
  });

  it('transitive updates, removals and our own workspaces are not direct changes', () => {
    const head = side(
      {
        ...BASE.manifests,
        '': { name: 'tada' },
      },
      { ...BASE.lock.packages, 'node_modules/tinypool': { version: '1.0.1' } },
    );
    expect(directChanges(BASE, head)).toEqual([]);
  });
});

describe('new packages in the lockfile', () => {
  it('lists name@version pairs that were not there, with license and install scripts', () => {
    const head = side(BASE.manifests, {
      ...BASE.lock.packages,
      'node_modules/tinypool': { version: '1.0.1', license: 'MIT' },
      'node_modules/esbuild': { version: '0.25.0', license: 'MIT', hasInstallScript: true },
      'node_modules/@tada/admin': { link: true },
    });
    expect(newPackages(BASE, head)).toEqual([
      { name: 'esbuild', version: '0.25.0', license: 'MIT', installScript: true },
      { name: 'tinypool', version: '1.0.1', license: 'MIT', installScript: false },
    ]);
  });

  it('a nested copy keeps the package name from its path', () => {
    const head = side(BASE.manifests, {
      ...BASE.lock.packages,
      'node_modules/a/node_modules/@scope/b': { version: '2.0.0' },
    });
    expect(newPackages(BASE, head).map((p) => p.name)).toEqual(['@scope/b']);
  });
});

describe('advisories (npm audit and osv-scanner)', () => {
  const audit = {
    vulnerabilities: {
      tar: {
        severity: 'high',
        via: [{ url: 'https://github.com/advisories/GHSA-aaaa', severity: 'high' }],
      },
      uuid: {
        severity: 'moderate',
        via: [{ url: 'https://github.com/advisories/GHSA-bbbb', severity: 'moderate' }],
      },
      'firebase-tools': { severity: 'high', via: ['tar'] },
    },
  };

  it('npm audit: high and critical advisories only, once each', () => {
    expect([...advisoryKeys(audit)]).toEqual(['https://github.com/advisories/GHSA-aaaa']);
    expect(advisoryKeys({}).size).toBe(0);
  });

  it('osv-scanner: ids of high-severity groups (CVSS ≥ 7)', () => {
    const osv = {
      results: [
        {
          packages: [
            {
              package: { name: 'tar', version: '6.0.0' },
              groups: [
                { ids: ['GHSA-aaaa', 'CVE-1'], max_severity: '8.2' },
                { ids: ['GHSA-cccc'], max_severity: '5.0' },
              ],
            },
          ],
        },
      ],
    };
    expect([...osvKeys(osv)]).toEqual(['GHSA-aaaa']);
    expect(osvKeys({}).size).toBe(0);
  });
});

describe('the deps-approved label and the verdict', () => {
  const ev = (event: string, login: string, name = 'deps-approved') => ({
    event,
    label: { name },
    actor: { login },
  });

  it('counts only when the owner added it last', () => {
    expect(labelAddedByOwner([ev('labeled', 'daniel')], 'deps-approved', 'daniel')).toBe(true);
    expect(labelAddedByOwner([ev('labeled', 'bot')], 'deps-approved', 'daniel')).toBe(false);
    expect(
      labelAddedByOwner(
        [ev('labeled', 'daniel'), ev('unlabeled', 'daniel')],
        'deps-approved',
        'daniel',
      ),
    ).toBe(false);
    expect(
      labelAddedByOwner([ev('labeled', 'daniel', 'no-tests')], 'deps-approved', 'daniel'),
    ).toBe(false);
  });

  const change = {
    workspace: '',
    name: 'left-pad',
    fromRange: null,
    toRange: '^1.3.0',
    fromVersion: null,
    toVersion: '1.3.0',
  };

  it('passes with no direct changes and no new high advisories', () => {
    expect(gate({ changes: [], newAdvisories: [], approved: false }).ok).toBe(true);
  });

  it('a direct change or a new high advisory fails until Daniel approves', () => {
    const r = gate({ changes: [change], newAdvisories: [], approved: false });
    expect(r.ok).toBe(false);
    expect(r.reasons.join(' ')).toContain('left-pad');
    expect(gate({ changes: [], newAdvisories: ['GHSA-aaaa'], approved: false }).ok).toBe(false);
    expect(gate({ changes: [change], newAdvisories: ['GHSA-aaaa'], approved: true }).ok).toBe(true);
  });
});

describe('the PR comment', () => {
  it('a marked comment with a row per package and its facts', () => {
    const body = commentBody({
      changes: [
        {
          workspace: 'packages/shared',
          name: 'left-pad',
          fromRange: null,
          toRange: '^1.3.0',
          fromVersion: null,
          toVersion: '1.3.0',
        },
      ],
      packages: [{ name: 'left-pad', version: '1.3.0', license: 'WTFPL', installScript: false }],
      meta: { 'left-pad': { weeklyDownloads: 1234567, maintainers: 1 } },
      newAdvisories: [],
      verdict: { ok: false, reasons: ['New or upgraded direct dependency: left-pad'] },
    });
    expect(body.startsWith('<!-- deps-gate -->')).toBe(true);
    expect(body).toContain('| left-pad | 1.3.0 | 1,234,567 | WTFPL | 1 | no |');
    expect(body).toContain('packages/shared');
    expect(body).toContain('deps-approved');
  });

  it('lists at most 50 packages, then a count', () => {
    const many = Array.from({ length: 60 }, (_, i) => ({
      name: `p${i}`,
      version: '1.0.0',
      installScript: false,
    }));
    const body = commentBody({
      changes: [],
      packages: many,
      meta: {},
      newAdvisories: [],
      verdict: { ok: true, reasons: [] },
    });
    expect(body).toContain('| p49 |');
    expect(body).not.toContain('| p50 |');
    expect(body).toContain('and 10 more');
  });
});
