import { defineProject } from 'vitest/config';

// *.emulator.test.ts need the Firestore and Auth emulators: `npm run test:functions`.
export default defineProject({
  test: {
    name: 'functions',
    environment: 'node',
    exclude: ['**/node_modules/**', '**/*.emulator.test.ts'],
  },
});
