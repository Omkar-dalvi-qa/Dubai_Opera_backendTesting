import { defineConfig } from 'vitest/config';
import tsconfigPaths from 'vite-tsconfig-paths';

export default defineConfig({
  plugins: [tsconfigPaths()],
  test: {
    environment: 'node',
    include: ['tests/e2e/**/*.test.ts'],
    globalSetup: ['tests/e2e/setup.ts'],
    setupFiles: ['tests/e2e/setup.ts'],
    testTimeout: 30_000,
    hookTimeout: 30_000,
    // Workflow tests must run in order — disable parallelism within files.
    sequence: { concurrent: false },
    fileParallelism: false,
    reporters: [
      'verbose',
      ['allure-vitest/reporter', { resultsDir: 'allure-results' }],
    ],
    coverage: {
      reporter: ['text', 'lcov', 'html'],
      reportsDirectory: 'coverage',
    },
  },
});
