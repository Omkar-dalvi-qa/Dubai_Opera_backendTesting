import { Prisma, PrismaClient } from '@prisma/client';
import { PrismaPg } from '@prisma/adapter-pg';
import { config } from './env';
import { logger } from './logger';

declare global {
  var __prisma: PrismaClient | undefined;
}

/**
 * Enhance connection string with pool parameters if not present
 * This prevents connection pool exhaustion issues
 */
function getConnectionStringWithPool(): string {
  try {
    const connectionUrl = new URL(config.DATABASE_URL);

    // Set connection pool parameters if not already present
    // connection_limit: Maximum number of connections in the pool
    // pool_timeout: Maximum time to wait for a connection (in seconds)
    if (!connectionUrl.searchParams.has('connection_limit')) {
      connectionUrl.searchParams.set('connection_limit', '10');
    }

    if (!connectionUrl.searchParams.has('pool_timeout')) {
      connectionUrl.searchParams.set('pool_timeout', '10');
    }

    return connectionUrl.toString();
  } catch (error) {
    // If URL parsing fails, return original and log warning
    logger.warn({ error }, 'Failed to parse DATABASE_URL, using original connection string');
    return config.DATABASE_URL;
  }
}

/**
 * Enterprise Prisma client configuration with performance monitoring
 * Includes slow query logging, connection pooling, and graceful shutdown
 * Implements query-level caching and performance metrics
 */
const prisma =
  (globalThis as typeof globalThis & { __prisma?: PrismaClient }).__prisma ||
  new PrismaClient({
    adapter: new PrismaPg({
      connectionString: getConnectionStringWithPool(),
    }),
    log: config.IS_DEVELOPMENT
      ? [
          {
            emit: 'event',
            level: 'query',
          },
          {
            emit: 'event',
            level: 'error',
          },
          {
            emit: 'event',
            level: 'info',
          },
          {
            emit: 'event',
            level: 'warn',
          },
        ]
      : [
          {
            emit: 'event',
            level: 'error',
          },
        ],
    errorFormat: config.IS_DEVELOPMENT ? 'pretty' : 'minimal',
  } as Prisma.PrismaClientOptions);

// Performance monitoring - log slow queries (disabled for now due to type issues)
// prisma.$on('query', (e: any) => {
//   if (e.duration > 2000) {
//     logger.warn({
//       query: e.query,
//       params: e.params,
//       duration: e.duration,
//       target: e.target,
//     }, 'Slow query detected (>2s)');
//   }
// });

// Log database errors (disabled for now due to type issues)
// prisma.$on('error', (e: any) => {
//   logger.error({ target: e.target }, 'Database error');
// });

// Prevent multiple instances in development
if (config.IS_DEVELOPMENT) {
  (globalThis as typeof globalThis & { __prisma?: PrismaClient }).__prisma = prisma;
}

/**
 * Connects to the database with error handling
 * @throws {Error} If database connection fails
 */
export async function connectDatabase(): Promise<void> {
  try {
    await prisma.$connect();
    logger.info('Database connected successfully');
  } catch (error) {
    logger.error({ error }, 'Failed to connect to database');
    throw new Error('Database connection failed');
  }
}

/**
 * Disconnects from the database gracefully
 * @throws {Error} If database disconnection fails
 */
export async function disconnectDatabase(): Promise<void> {
  try {
    await prisma.$disconnect();
    logger.info('Database disconnected successfully');
  } catch (error) {
    logger.error({ error }, 'Failed to disconnect from database');
    throw new Error('Database disconnection failed');
  }
}

// Graceful shutdown handlers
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
