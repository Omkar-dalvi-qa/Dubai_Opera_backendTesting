import { defineConfig } from 'vitest/config';
import path from 'path';

export default defineConfig({
  resolve: {
    alias: {
      '@': path.resolve(__dirname, 'src'),
    },
  },
  test: {
    environment: 'node',
    include: ['tests/integration/**/*.test.ts'],
    setupFiles: ['tests/integration/setup.ts'],
    testTimeout: 15_000,
    hookTimeout: 15_000,
    sequence: { concurrent: false },
    fileParallelism: false,
    // src/config/env.ts validates these at import time.
    // DATABASE_URL is never used for a real connection because prisma is mocked.
    env: {
      NODE_ENV: 'test',
      DATABASE_URL: 'mysql://test:test@localhost:3306/test_db',
      JWT_SECRET: 'integration-test-secret-key-minimum-32-chars',
      JWT_EXPIRES_IN: '7', // auth.service appends 'd' itself → '7d'
      REDIS_URL: '',
      LOG_LEVEL: 'error',
      LOG_PRETTY: 'false',
    },
    reporters: ['verbose'],
  },
});
