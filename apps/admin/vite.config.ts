import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  build: {
    rollupOptions: {
      // The parent app, and TaskTracker (TASK-022) as its own page at /task-tracker.
      input: {
        main: fileURLToPath(new URL('index.html', import.meta.url)),
        tracker: fileURLToPath(new URL('task-tracker/index.html', import.meta.url)),
      },
    },
  },
});
