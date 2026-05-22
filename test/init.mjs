import { initPosthog, posthogLogger, shutdownPosthog } from './test-posthog-log.mjs';

async function init() {
  initPosthog();

  posthogLogger.info('Server initializing', { source: 'init.mjs', env: process.env.NODE_ENV ?? 'development' });

  console.log('Init complete.');
  await shutdownPosthog();
}

init().catch(console.error);
