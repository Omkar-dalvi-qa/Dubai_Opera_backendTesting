/**
 * One-off run of the archive past events job (same logic as the server cron).
 *
 * Usage: npm run archive-past-events
 */
import { archivePastEvents } from '../src/cron/archivePastEvents';
import { prisma } from '../src/config/prisma';

async function main() {
  await archivePastEvents();
}

main()
  .catch(error => {
    console.error(error);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
