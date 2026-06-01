import { Prisma, PrismaClient } from '@prisma/client';
import { PrismaMariaDb } from '@prisma/adapter-mariadb';
import { config } from './env';
import { logger } from './logger';

declare global {
  var __prisma: PrismaClient | undefined;
}

/**
 * Enhance connection string with mariadb pool parameters if not present.
 */
function getConnectionStringWithPool(): string {
  try {
    const connectionUrl = new URL(config.DATABASE_URL);

    if (!connectionUrl.searchParams.has('connectionLimit')) {
      connectionUrl.searchParams.set('connectionLimit', '10');
    }

    return connectionUrl.toString();
  } catch (error) {
    logger.warn({ error }, 'Failed to parse DATABASE_URL, using original connection string');
    return config.DATABASE_URL;
  }
}

const adapter = new PrismaMariaDb(getConnectionStringWithPool());

const prisma =
  (globalThis as typeof globalThis & { __prisma?: PrismaClient }).__prisma ||
  new PrismaClient({
    adapter,
    log: config.IS_DEVELOPMENT
      ? [
          { emit: 'event', level: 'query' },
          { emit: 'event', level: 'error' },
          { emit: 'event', level: 'info' },
          { emit: 'event', level: 'warn' },
        ]
      : [{ emit: 'event', level: 'error' }],
    errorFormat: config.IS_DEVELOPMENT ? 'pretty' : 'minimal',
  } as Prisma.PrismaClientOptions);

if (config.IS_DEVELOPMENT) {
  (globalThis as typeof globalThis & { __prisma?: PrismaClient }).__prisma = prisma;
}

export async function connectDatabase(): Promise<void> {
  try {
    await prisma.$connect();
    logger.info('Database connected successfully');
  } catch (error) {
    logger.error({ error }, 'Failed to connect to database');
    throw new Error('Database connection failed');
  }
}

export async function disconnectDatabase(): Promise<void> {
  try {
    await prisma.$disconnect();
    logger.info('Database disconnected successfully');
  } catch (error) {
    logger.error({ error }, 'Failed to disconnect from database');
    throw new Error('Database disconnection failed');
  }
}

process.on('SIGINT', async () => {
  logger.info('SIGINT received, disconnecting from database...');
  await disconnectDatabase();
  process.exit(0);
});

process.on('SIGTERM', async () => {
  logger.info('SIGTERM received, disconnecting from database...');
  await disconnectDatabase();
  process.exit(0);
});

export { prisma };
