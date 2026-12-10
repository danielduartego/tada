// Builds the deployable functions folder, functions/dist/ (firebase.json "source").
// `firebase deploy` uploads only that folder and Cloud Build installs its package.json,
// so @tada/shared (a workspace package, not on npm) is bundled in, and dist/package.json
// lists only the runtime dependencies.
import { copyFileSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { build } from 'esbuild';

const pkg = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8'));
const runtimeDeps = pkg.dependencies ?? {};

await build({
  entryPoints: ['src/index.ts'],
  outfile: 'dist/index.js',
  bundle: true,
  platform: 'node',
  target: 'node24',
  format: 'esm',
  sourcemap: true,
  external: Object.keys(runtimeDeps).flatMap((d) => [d, `${d}/*`]),
  logLevel: 'info',
});

mkdirSync('dist', { recursive: true });
writeFileSync(
  'dist/package.json',
  JSON.stringify(
    {
      name: 'tada-functions',
      private: true,
      type: 'module',
      main: 'index.js',
      engines: pkg.engines,
      dependencies: runtimeDeps,
    },
    null,
    2,
  ) + '\n',
);

// Functions params per project (.env.<projectId>, e.g. APPCHECK_ENFORCE): the CLI reads
// them from the source folder.
for (const f of readdirSync('.').filter(
  (n) => /^\.env\.[a-z0-9-]+$/.test(n) && !n.endsWith('.local'),
))
  copyFileSync(f, `dist/${f}`);
