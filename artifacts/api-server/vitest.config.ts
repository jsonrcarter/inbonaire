import path from 'path';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  resolve: {
    alias: {
      '@shared': path.resolve(__dirname, '../../lib/db/src'),
    },
  },
  test: {
    environment: 'node',
    globals: true,
    globalSetup: './src/test/globalSetup.ts',
    setupFiles: ['./src/test/setup.ts'],
    testTimeout: 15000,
    include: ['src/test/**/*.test.ts'],
  },
});
