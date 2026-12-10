/**
 * The portfolio README (TASK-037): every relative link and image resolves, the images are the
 * agreed sizes, and the first screen says what the repo is.
 */
import { existsSync, readFileSync, statSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

const ROOT = resolve(fileURLToPath(new URL('.', import.meta.url)), '../..');
const readme = () => readFileSync(join(ROOT, 'README.md'), 'utf8');

/** Width and height from a PNG's IHDR chunk. */
const pngSize = (p: string) => {
  const b = readFileSync(join(ROOT, p));
  return { width: b.readUInt32BE(16), height: b.readUInt32BE(20) };
};

/** Relative targets of Markdown links/images and HTML src/href, without anchors. */
function localTargets(md: string): string[] {
  const md_ = [...md.matchAll(/\]\(([^)\s]+)\)/g)].map((m) => m[1]!);
  const html = [...md.matchAll(/(?:src|href)="([^"]+)"/g)].map((m) => m[1]!);
  return [...md_, ...html]
    .filter((t) => !/^(https?:|mailto:|#)/.test(t))
    .map((t) => decodeURIComponent(t.split('#')[0]!));
}

describe('README (TASK-037)', () => {
  it('opens with the name, the tagline and the plain line', () => {
    const top = readme().split('\n').slice(0, 30).join('\n');
    expect(top).toMatch(/^#.*tada/m);
    expect(top).toContain('AI-built software a business can trust.');
    expect(top).toContain(
      'A family TV app written by AI agents, shipped only through tests, scanners and human approval.',
    );
  });

  it('has real badges linking to their source: CI, CodeQL, license, Node 24', () => {
    const md = readme();
    expect(md).toContain('actions/workflows/ci.yml/badge.svg');
    expect(md).toContain('code-scanning');
    expect(md).toMatch(/License-MIT/);
    expect(md).toMatch(/Node-24/);
  });

  it('every relative link and image resolves to a file in the repo', () => {
    const targets = localTargets(readme());
    expect(targets.length).toBeGreaterThan(10);
    for (const t of targets) expect(existsSync(join(ROOT, t)), t).toBe(true);
  });

  it('links the proof: policy, gates, baseline, metrics and an example PR', () => {
    const md = readme();
    for (const p of [
      '.claude/settings.json',
      'docs/security/AGENT-POLICY.md',
      '.github/workflows/tests-first.yml',
      '.github/workflows/deps.yml',
      '.github/CODEOWNERS',
      'docs/security/RISK-PATHS.md',
      '.github/workflows/ai-review.yml',
      'docs/security/BASELINE-2026-12.md',
      'docs/security/METRICS-REPORT.md',
      'https://github.com/danielduartego/tada/pull/20',
    ])
      expect(md, p).toContain(p);
  });

  it('the images are the agreed sizes', () => {
    expect(pngSize('docs/readme/hero.png').width).toBe(1600);
    expect(statSync(join(ROOT, 'docs/readme/hero.png')).size).toBeLessThan(600 * 1024);
    expect(pngSize('docs/readme/pipeline.png')).toEqual({ width: 1920, height: 1080 });
    expect(pngSize('docs/readme/social-preview.png')).toEqual({ width: 1280, height: 640 });
    expect(statSync(join(ROOT, 'docs/readme/demo.gif')).size).toBeLessThan(8 * 1024 * 1024);
  });

  it('drops the old "being added in public" line', () => {
    expect(readme()).not.toMatch(/being added in public/i);
  });
});
