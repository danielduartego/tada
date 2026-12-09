import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';

// Functions integration tests on the Firestore + Auth emulators; run with `npm run test:functions`.
export default defineConfig({
  root: fileURLToPath(new URL('.', import.meta.url)),
  test: {
    name: 'functions-emulator',
    environment: 'node',
    include: ['src/**/*.emulator.test.ts'],
    fileParallelism: false,
    testTimeout: 20_000,
    hookTimeout: 30_000,
  },
});
