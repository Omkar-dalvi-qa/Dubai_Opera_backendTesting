import 'tsconfig-paths/register';
import { app } from './app';
import { config } from './config/env';
import { logger } from './config/logger';
import { connectDatabase } from './config/prisma';
import { startReleaseSeatsCron } from './cron/releaseSeats';

/**
 * Server startup function
 * Connects to all external services and starts the Express server
 * Implements graceful shutdown and comprehensive logging
 */
async function startServer(): Promise<void> {
  try {
    // Connect to database
    await connectDatabase();

    // Start cron jobs
    startReleaseSeatsCron();

    // Start server
    const server = app.listen(config.PORT, () => {
      logger.info(`Server running on port ${config.PORT} in ${config.NODE_ENV} mode`);
      logger.info('Server running | Prisma OK');
    });

    // Graceful shutdown handlers
    process.on('SIGTERM', () => {
      logger.info('SIGTERM received, shutting down gracefully');
      server.close(() => {
        logger.info('Process terminated');
        process.exit(0);
      });
    });

    process.on('SIGINT', () => {
      logger.info('SIGINT received, shutting down gracefully');
      server.close(() => {
        logger.info('Process terminated');
        process.exit(0);
      });
    });
  } catch (error) {
    logger.error({ error }, 'Failed to start server');
    process.exit(1);
  }
}

startServer();
