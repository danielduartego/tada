/**
 * The tada icons (TASK-011, redone in TASK-024). Two steps, both repeatable:
 *
 * 1. Writes the source SVGs in apps/tv/brand/ from the shared sun mark (`markSvg`) and the
 *    outlined wordmark (brand/wordmark.svg, made by brand/outline-wordmark.py):
 *    icon.svg (Sun tile), icon-round.svg, icon-foreground.svg (adaptive, 108dp canvas),
 *    icon-maskable.svg (full-bleed Sun, for PWAs), banner.svg (Fire TV, 320×180) and
 *    mark.svg (the mark alone, for splash screens).
 * 2. Renders every PNG from those SVGs with headless Chrome:
 *    - Fire TV / Android (apps/tv/android/app/src/main/res/): launcher icons for every
 *      density, the adaptive foreground, the TV banner at xhdpi/xxhdpi/xxxhdpi, splash screens;
 *    - apps/tv/brand/icon-512.png and preview.png (everything side by side);
 *    - the admin's PWA icons (talk-icon.png 192, talk-icon-512.png, talk-icon-maskable.png);
 *    - favicons: apps/tv/public/favicon.svg and apps/admin/public/favicon.svg.
 *
 *   npx tsx apps/tv/scripts/make-icons.ts
 *
 * Dev-only (not part of the build). Needs Google Chrome in /Applications.
 */
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { COLORS, markSvg } from '@tada/shared';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../../..');
const BRAND = join(ROOT, 'apps/tv/brand');
const RES = join(ROOT, 'apps/tv/android/app/src/main/res');
const ADMIN = join(ROOT, 'apps/admin/public');
const CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const tmp = mkdtempSync(join(tmpdir(), 'tada-icons-'));
const rel = (p: string) => p.replace(`${ROOT}/`, '');

// ---------- 1. source SVGs ----------

type Variant = 'paper' | 'ink' | 'sun';
/** The mark as a nested <svg> placed at x, y with size s (its own 64×64 viewBox). */
const markAt = (variant: Variant, x: number, y: number, s: number) =>
  markSvg(variant, undefined, s).replace(
    /^<svg xmlns="[^"]+" width="[^"]+" height="[^"]+"/,
    `<svg x="${x}" y="${y}" width="${s}" height="${s}"`,
  );

const svg = (w: number, h: number, body: string, note: string) =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">\n` +
  `  <!-- ${note} (written by apps/tv/scripts/make-icons.ts) -->\n  ${body}\n</svg>\n`;

/** A Sun tile with the mark at 72% (legacy launcher icons; Brand.dc.html app icon). */
const tile = (shape: 'rounded' | 'round') => {
  const s = 512;
  const m = Math.round(s * 0.72);
  const bg =
    shape === 'round'
      ? `<circle cx="256" cy="256" r="256" fill="${COLORS.sun}"/>`
      : `<rect width="512" height="512" rx="112" fill="${COLORS.sun}"/>`;
  return svg(s, s, bg + markAt('sun', (s - m) / 2, (s - m) / 2, m), `tada app icon, ${shape}`);
};

// Adaptive foreground: 108dp canvas; Android masks to ~72dp, so the mark stays in 66dp.
const FG = 108;
const fgMark = Math.round(66 * 0.92 * 10) / 10;
const foreground = svg(
  FG,
  FG,
  markAt('sun', (FG - fgMark) / 2, (FG - fgMark) / 2, fgMark),
  'adaptive icon foreground (background: Sun)',
);

// Maskable PWA icon: full bleed, the mark inside the 80% safe circle.
const maskable = svg(
  512,
  512,
  `<rect width="512" height="512" fill="${COLORS.sun}"/>` +
    markAt('sun', 256 - 150, 256 - 150, 300),
  'maskable PWA icon',
);

// Banner: the mark left, the outlined wordmark right, its baseline on the mark's horizon.
const wordmark = readFileSync(join(BRAND, 'wordmark.svg'), 'utf8');
const [wx, wy, ww, wh] = /viewBox="([-\d.]+) ([-\d.]+) ([-\d.]+) ([-\d.]+)"/
  .exec(wordmark)!
  .slice(1)
  .map(Number) as [number, number, number, number];
const wordPath = /<path [^>]*\/>/.exec(wordmark)![0];
const BW = 320;
const BH = 180;
const MARK = 100; // px of the 64-unit mark box
const unit = MARK / 64;
const wordH = 66; // ink height of "tada"
const wordW = (ww / wh) * wordH;
const GAP = 10;
// The mark's ink spans x 3–61 of 64: centre the ink, not the box.
const inkW = 58 * unit + GAP + wordW;
const markX = (BW - inkW) / 2 - 3 * unit;
const markY = (BH - 44 * unit) / 2 - 7 * unit; // ink y 7–51
const baseline = markY + 51 * unit; // the horizon bar's bottom
const wordX = markX + 61 * unit + GAP;
const k = wordH / wh;
const banner = svg(
  BW,
  BH,
  `<rect width="${BW}" height="${BH}" fill="${COLORS.paper}"/>` +
    markAt('paper', markX, markY, MARK) +
    // The wordmark's baseline is y=0 in its units; ascender up to wy.
    `<g transform="translate(${(wordX - wx * k).toFixed(2)} ${baseline.toFixed(2)}) scale(${k.toFixed(5)})">${wordPath}</g>`,
  'Fire TV banner: the mark and the tada wordmark (outlined), on Paper',
);
void wy;

const sources: Record<string, string> = {
  'icon.svg': tile('rounded'),
  'icon-round.svg': tile('round'),
  'icon-foreground.svg': foreground,
  'icon-maskable.svg': maskable,
  'banner.svg': banner,
  'mark.svg': markSvg('paper', undefined, 64) + '\n',
};
for (const [name, body] of Object.entries(sources)) {
  writeFileSync(join(BRAND, name), body);
  console.log('wrote', rel(join(BRAND, name)));
}

// ---------- 2. PNGs ----------

/** Screenshot `body` (HTML) at w×h with a transparent background. */
function render(out: string, w: number, h: number, body: string) {
  const page = join(tmp, 'page.html');
  writeFileSync(
    page,
    `<!doctype html><html><head><style>
      html,body{margin:0;width:${w}px;height:${h}px;overflow:hidden;background:transparent}
      .c{width:${w}px;height:${h}px;display:flex;align-items:center;justify-content:center}
      img{display:block}
    </style></head><body>${body}</body></html>`,
  );
  mkdirSync(dirname(out), { recursive: true });
  execFileSync(
    CHROME,
    [
      '--headless=new',
      '--disable-gpu',
      '--hide-scrollbars',
      '--allow-file-access-from-files',
      '--default-background-color=00000000',
      `--window-size=${w},${h}`,
      `--screenshot=${out}`,
      `file://${page}`,
    ],
    { stdio: 'ignore' },
  );
  console.log('wrote', rel(out));
}

const img = (name: string, w: number, h = w) =>
  `<img src="file://${join(BRAND, name)}" width="${w}" height="${h}">`;
const exact = (out: string, name: string, w: number, h = w) => render(out, w, h, img(name, w, h));

// Launcher icons (legacy and round) and the adaptive foreground, every density.
const DENSITIES: [string, number][] = [
  ['mdpi', 1],
  ['hdpi', 1.5],
  ['xhdpi', 2],
  ['xxhdpi', 3],
  ['xxxhdpi', 4],
];
for (const [d, k] of DENSITIES) {
  const s = Math.round(48 * k);
  exact(join(RES, `mipmap-${d}/ic_launcher.png`), 'icon.svg', s);
  exact(join(RES, `mipmap-${d}/ic_launcher_round.png`), 'icon-round.svg', s);
  exact(
    join(RES, `mipmap-${d}/ic_launcher_foreground.png`),
    'icon-foreground.svg',
    Math.round(108 * k),
  );
}
writeFileSync(
  join(RES, 'values/ic_launcher_background.xml'),
  `<?xml version="1.0" encoding="utf-8"?>\n<resources>\n    <color name="ic_launcher_background">${COLORS.sun}</color>\n</resources>\n`,
);

// The Fire TV banner: 320×180 dp at xhdpi, and sharper copies for 1080p/4K launchers.
const BANNERS: [string, number][] = [
  ['drawable-xhdpi', 1],
  ['drawable-xxhdpi', 1.5],
  ['drawable-xxxhdpi', 2],
];
for (const [dir, k] of BANNERS) exact(join(RES, `${dir}/banner.png`), 'banner.svg', BW * k, BH * k);

// Splash screens: the mark on Paper.
const SPLASH: [string, number, number][] = [
  ['drawable', 480, 320],
  ['drawable-land-mdpi', 480, 320],
  ['drawable-land-hdpi', 800, 480],
  ['drawable-land-xhdpi', 1280, 720],
  ['drawable-land-xxhdpi', 1600, 960],
  ['drawable-land-xxxhdpi', 1920, 1280],
  ['drawable-port-mdpi', 320, 480],
  ['drawable-port-hdpi', 480, 800],
  ['drawable-port-xhdpi', 720, 1280],
  ['drawable-port-xxhdpi', 960, 1600],
  ['drawable-port-xxxhdpi', 1280, 1920],
];
for (const [dir, w, h] of SPLASH) {
  const s = Math.round(Math.min(w, h) * 0.4);
  render(
    join(RES, `${dir}/splash.png`),
    w,
    h,
    `<div class="c" style="background:${COLORS.paper}">${img('mark.svg', s)}</div>`,
  );
}

// A 512 icon, and the admin's PWA icons (Talk's "tada talk" shortcut).
exact(join(BRAND, 'icon-512.png'), 'icon.svg', 512);
exact(join(ADMIN, 'talk-icon.png'), 'icon-maskable.svg', 192); // iOS rounds it itself
exact(join(ADMIN, 'talk-icon-512.png'), 'icon-maskable.svg', 512);
exact(join(ADMIN, 'talk-icon-maskable.png'), 'icon-maskable.svg', 512);

// Preview: every icon size and the banners side by side, on a neutral backdrop.
const label = (t: string) =>
  `<div style="font:12px system-ui;color:#555a78;margin-top:6px;text-align:center">${t}</div>`;
const cell = (inner: string, t: string) =>
  `<div style="display:flex;flex-direction:column;align-items:center">${inner}${label(t)}</div>`;
render(
  join(BRAND, 'preview.png'),
  1600,
  720,
  `<div style="width:1600px;height:720px;background:#e8ddc8;display:flex;flex-direction:column;gap:28px;padding:28px;box-sizing:border-box">
    <div style="display:flex;align-items:flex-end;gap:24px">
      ${DENSITIES.map(([d, k]) => cell(img('icon.svg', 48 * k), `${d} ${48 * k}`)).join('')}
      ${cell(img('icon-round.svg', 96), 'round')}
      ${cell(`<div style="width:144px;height:144px;border-radius:50%;background:${COLORS.sun};overflow:hidden">${img('icon-foreground.svg', 144)}</div>`, 'adaptive (circle mask)')}
      ${cell(img('icon-maskable.svg', 144), 'PWA maskable')}
    </div>
    <div style="display:flex;align-items:flex-end;gap:24px">
      ${BANNERS.map(([d, k]) => cell(img('banner.svg', BW * k, BH * k), `banner ${d} ${BW * k}×${BH * k}`)).join('')}
    </div>
  </div>`,
);

// Favicons.
for (const app of ['tv', 'admin']) {
  const out = join(ROOT, `apps/${app}/public/favicon.svg`);
  mkdirSync(dirname(out), { recursive: true });
  writeFileSync(out, markSvg('paper', COLORS.card) + '\n');
  console.log('wrote', rel(out));
}

rmSync(tmp, { recursive: true, force: true });
