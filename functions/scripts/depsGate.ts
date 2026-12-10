/**
 * Dependency gate (TASK-032), used by .github/workflows/deps.yml.
 *
 * A new or upgraded *direct* dependency (any package.json, or the lockfile resolving a direct
 * dependency to a new version) fails the PR, and so does a new high or critical advisory
 * (npm audit, osv-scanner), until Daniel adds the `deps-approved` label. The PR gets a comment
 * listing every package that is new in the lockfile.
 *
 * This file imports only Node built-ins, so the workflow runs it with
 * `node --experimental-strip-types` and never installs the PR's packages (whose install
 * scripts would run). The workflow runs the base branch's copy when there is one, so a PR
 * can't loosen the gate that judges it.
 */
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

export interface Manifest {
  name?: string;
  dependencies?: Record<string, string>;
  devDependencies?: Record<string, string>;
  optionalDependencies?: Record<string, string>;
  peerDependencies?: Record<string, string>;
}
export interface LockEntry {
  name?: string;
  version?: string;
  license?: string;
  hasInstallScript?: boolean;
  link?: boolean;
}
/** One side of the PR: every package.json (keyed by its folder, '' = root) and the lockfile. */
export interface Side {
  manifests: Record<string, Manifest>;
  lock: { packages: Record<string, LockEntry> };
}
export interface DirectChange {
  workspace: string;
  name: string;
  fromRange: string | null;
  toRange: string;
  fromVersion: string | null;
  toVersion: string | null;
}
export interface NewPackage {
  name: string;
  version: string;
  license?: string;
  installScript: boolean;
}
export interface PackageMeta {
  weeklyDownloads?: number;
  maintainers?: number;
}
export interface IssueEvent {
  event: string;
  label?: { name: string };
  actor?: { login: string } | null;
}

const FIELDS = [
  'dependencies',
  'devDependencies',
  'optionalDependencies',
  'peerDependencies',
] as const;

/** The version the lockfile installs for `name` as seen from `workspace`. */
function resolved(lock: Side['lock'], workspace: string, name: string): string | null {
  const local = workspace ? lock.packages[`${workspace}/node_modules/${name}`] : undefined;
  return (local ?? lock.packages[`node_modules/${name}`])?.version ?? null;
}

function ranges(side: Side): Map<string, { workspace: string; name: string; range: string }> {
  const own = new Set(Object.values(side.manifests).map((m) => m.name));
  const out = new Map<string, { workspace: string; name: string; range: string }>();
  for (const [workspace, m] of Object.entries(side.manifests))
    for (const field of FIELDS)
      for (const [name, range] of Object.entries(m[field] ?? {})) {
        if (own.has(name) || range.startsWith('workspace:')) continue;
        out.set(`${workspace}\0${name}`, { workspace, name, range });
      }
  return out;
}

/** Direct dependencies that are new, have a new range, or resolve to a new version. */
export function directChanges(base: Side, head: Side): DirectChange[] {
  const before = ranges(base);
  const changes: DirectChange[] = [];
  for (const [key, { workspace, name, range }] of ranges(head)) {
    const old = before.get(key);
    const fromVersion = old ? resolved(base.lock, workspace, name) : null;
    const toVersion = resolved(head.lock, workspace, name);
    if (old && old.range === range && fromVersion === toVersion) continue;
    changes.push({
      workspace,
      name,
      fromRange: old?.range ?? null,
      toRange: range,
      fromVersion,
      toVersion,
    });
  }
  return changes.sort(
    (a, b) => a.name.localeCompare(b.name) || a.workspace.localeCompare(b.workspace),
  );
}

const nameOf = (key: string, entry: LockEntry) =>
  entry.name ?? key.slice(key.lastIndexOf('node_modules/') + 'node_modules/'.length);

function installed(side: Side): Map<string, NewPackage> {
  const out = new Map<string, NewPackage>();
  for (const [key, e] of Object.entries(side.lock.packages)) {
    if (!key.includes('node_modules/') || e.link || !e.version) continue;
    const name = nameOf(key, e);
    out.set(`${name}@${e.version}`, {
      name,
      version: e.version,
      ...(e.license ? { license: e.license } : {}),
      installScript: e.hasInstallScript === true,
    });
  }
  return out;
}

/** name@version pairs the lockfile installs at the head and not at the base. */
export function newPackages(base: Side, head: Side): NewPackage[] {
  const before = installed(base);
  return [...installed(head)]
    .filter(([k]) => !before.has(k))
    .map(([, p]) => p)
    .sort((a, b) => a.name.localeCompare(b.name) || a.version.localeCompare(b.version));
}

const HIGH = new Set(['high', 'critical']);

/** `npm audit --json`: the high and critical advisories (by URL). */
export function advisoryKeys(audit: unknown): Set<string> {
  const out = new Set<string>();
  const vulns = (audit as { vulnerabilities?: Record<string, { via?: unknown[] }> })
    .vulnerabilities;
  for (const v of Object.values(vulns ?? {}))
    for (const via of v.via ?? [])
      if (typeof via === 'object' && via && HIGH.has((via as { severity?: string }).severity ?? ''))
        out.add(
          String(
            (via as { url?: string; source?: number }).url ?? (via as { source?: number }).source,
          ),
        );
  return out;
}

/** `osv-scanner --format json`: the first id of each group with CVSS ≥ 7. */
export function osvKeys(report: unknown): Set<string> {
  const out = new Set<string>();
  type Group = { ids?: string[]; max_severity?: string };
  const results = (report as { results?: { packages?: { groups?: Group[] }[] }[] }).results;
  for (const r of results ?? [])
    for (const p of r.packages ?? [])
      for (const g of p.groups ?? [])
        if (Number(g.max_severity) >= 7 && g.ids?.[0]) out.add(g.ids[0]);
  return out;
}

/** A label counts only if its latest add or remove was the owner adding it. */
export function labelAddedByOwner(events: readonly IssueEvent[], label: string, owner: string) {
  const last = events
    .filter((e) => (e.event === 'labeled' || e.event === 'unlabeled') && e.label?.name === label)
    .at(-1);
  return last?.event === 'labeled' && last.actor?.login === owner;
}

export function gate(input: {
  changes: readonly DirectChange[];
  newAdvisories: readonly string[];
  approved: boolean;
}): { ok: boolean; reasons: string[] } {
  const reasons = [
    ...input.changes.map(
      (c) =>
        `New or upgraded direct dependency: ${c.name} ${c.fromVersion ?? '(new)'} → ${c.toVersion ?? c.toRange}` +
        (c.workspace ? ` in ${c.workspace}` : ''),
    ),
    ...input.newAdvisories.map((a) => `New high or critical advisory: ${a}`),
  ];
  return { ok: input.approved || reasons.length === 0, reasons };
}

const MAX_ROWS = 50;
const num = (n: number | undefined) => (n === undefined ? '?' : n.toLocaleString('en-US'));

export function commentBody(input: {
  changes: readonly DirectChange[];
  packages: readonly NewPackage[];
  meta: Record<string, PackageMeta>;
  newAdvisories: readonly string[];
  verdict: { ok: boolean; reasons: string[] };
}): string {
  const lines = ['<!-- deps-gate -->', '## Dependency gate', ''];
  if (input.verdict.ok && input.verdict.reasons.length)
    lines.push('✅ Approved by Daniel (`deps-approved`).', '');
  else if (input.verdict.ok)
    lines.push('✅ No new or upgraded direct dependencies and no new high advisories.', '');
  else
    lines.push(
      '⛔ Blocked until Daniel adds the `deps-approved` label:',
      ...input.verdict.reasons.map((r) => `- ${r}`),
      '',
    );
  if (input.changes.length) {
    lines.push(
      '### Direct dependencies',
      '',
      '| Package | Where | From | To |',
      '| --- | --- | --- | --- |',
    );
    for (const c of input.changes)
      lines.push(
        `| ${c.name} | ${c.workspace || '(root)'} | ${c.fromVersion ?? c.fromRange ?? 'new'} | ${c.toVersion ?? c.toRange} |`,
      );
    lines.push('');
  }
  if (input.packages.length) {
    lines.push(
      `### New in the lockfile (${input.packages.length})`,
      '',
      '| Package | Version | Weekly downloads | License | Maintainers | Install scripts |',
      '| --- | --- | --- | --- | --- | --- |',
    );
    for (const p of input.packages.slice(0, MAX_ROWS)) {
      const m = input.meta[p.name] ?? {};
      lines.push(
        `| ${p.name} | ${p.version} | ${num(m.weeklyDownloads)} | ${p.license ?? '?'} | ${num(m.maintainers)} | ${p.installScript ? '**yes**' : 'no'} |`,
      );
    }
    if (input.packages.length > MAX_ROWS)
      lines.push('', `…and ${input.packages.length - MAX_ROWS} more (see the job log).`);
    lines.push('');
  }
  if (input.newAdvisories.length)
    lines.push(
      '### New high or critical advisories',
      '',
      ...input.newAdvisories.map((a) => `- ${a}`),
      '',
    );
  return lines.join('\n');
}

// ---------- CLI (the deps workflow) ----------

function readSide(dir: string): Side {
  const files = execFileSync('git', ['ls-files', '--', 'package.json', '*/package.json'], {
    cwd: dir,
    encoding: 'utf8',
  })
    .split('\n')
    .filter((f) => f && !f.includes('node_modules/'));
  const manifests: Record<string, Manifest> = {};
  for (const f of files)
    manifests[f === 'package.json' ? '' : f.slice(0, -'/package.json'.length)] = JSON.parse(
      readFileSync(join(dir, f), 'utf8'),
    ) as Manifest;
  const lockFile = join(dir, 'package-lock.json');
  const lock = existsSync(lockFile)
    ? (JSON.parse(readFileSync(lockFile, 'utf8')) as Side['lock'])
    : { packages: {} };
  return { manifests, lock };
}

const readJson = (file: string | undefined): unknown => {
  if (!file || !existsSync(file)) return {};
  try {
    return JSON.parse(readFileSync(file, 'utf8'));
  } catch {
    return {};
  }
};

async function fetchMeta(name: string, version: string): Promise<PackageMeta> {
  const meta: PackageMeta = {};
  try {
    const r = await fetch(`https://registry.npmjs.org/${name.replaceAll('/', '%2f')}/${version}`);
    if (r.ok)
      meta.maintainers = ((await r.json()) as { maintainers?: unknown[] }).maintainers?.length;
    const d = await fetch(`https://api.npmjs.org/downloads/point/last-week/${name}`);
    if (d.ok) meta.weeklyDownloads = ((await d.json()) as { downloads?: number }).downloads;
  } catch {
    // Network trouble only costs the extra facts.
  }
  return meta;
}

async function main() {
  const arg = (flag: string) => {
    const i = process.argv.indexOf(flag);
    return i >= 0 ? process.argv[i + 1] : undefined;
  };
  const base = readSide(arg('--base')!);
  const head = readSide(arg('--head')!);
  const changes = directChanges(base, head);
  const packages = newPackages(base, head);
  const without = (a: Set<string>, b: Set<string>) => [...a].filter((k) => !b.has(k));
  const newAdvisories = [
    ...new Set([
      ...without(
        advisoryKeys(readJson(arg('--audit-head'))),
        advisoryKeys(readJson(arg('--audit-base'))),
      ),
      ...without(osvKeys(readJson(arg('--osv-head'))), osvKeys(readJson(arg('--osv-base')))),
    ]),
  ];
  const events = (readJson(arg('--events')) as IssueEvent[][] | IssueEvent[]) ?? [];
  const approved = labelAddedByOwner(
    (Array.isArray(events) ? events : []).flat(),
    'deps-approved',
    arg('--owner') ?? '',
  );
  const verdict = gate({ changes, newAdvisories, approved });

  const meta: Record<string, PackageMeta> = {};
  for (const p of packages.slice(0, MAX_ROWS)) meta[p.name] = await fetchMeta(p.name, p.version);

  console.log(`Direct changes: ${changes.length}; new lockfile packages: ${packages.length}`);
  for (const p of packages)
    console.log(`  ${p.name}@${p.version}${p.installScript ? ' (install script)' : ''}`);
  for (const r of verdict.reasons) console.log(`  ${r}`);
  writeFileSync(arg('--out')!, commentBody({ changes, packages, meta, newAdvisories, verdict }));
  writeFileSync(arg('--result')!, verdict.ok ? 'ok' : 'blocked');
  console.log(verdict.ok ? 'Gate: ok' : 'Gate: blocked until deps-approved');
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) await main();
