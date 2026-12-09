import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';

// Rules tests need the Firestore emulator; run them with `npm run test:rules`.
export default defineConfig({
  root: fileURLToPath(new URL('.', import.meta.url)),
  test: {
    name: 'rules',
    environment: 'node',
    include: ['*.test.ts'],
    fileParallelism: false,
    testTimeout: 20_000,
    hookTimeout: 30_000,
  },
});
