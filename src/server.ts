import 'tsconfig-paths/register';
import http from 'http';
import { config } from './config/env';
import { app } from './app';
import { logger } from './config/logger';
import { connectDatabase, disconnectDatabase } from './config/prisma';
import { redisService } from '@/services/redis.service';
import { startReleaseSeatsCron } from './cron/releaseSeats';
import { startDetSyncBookingCron } from './cron/detSyncBooking';
import { startDetCancelBookingCron } from './cron/detCancelBooking';
import { startBookingConfirmedEmailCron } from './cron/bookingConfirmedEmail';
import { startBookingVoidEmailCron } from './cron/bookingVoidEmail';
import { startPosSessionExpireCron } from './cron/posSessionExpire';
import { startArchivePastEventsCron } from './cron/archivePastEvents';
import { initSocketGateway } from './socket';
import { initPosthogLogs, installPosthogExceptionHandlers, shutdownPosthogLogs } from './services/posthog-logs.service';

/**
 * Server startup function.
 * Creates a shared http.Server so that Express and Socket.IO both listen on
 * the same port — required for WebSocket upgrades on the same TCP connection.
 */
async function startServer(): Promise<void> {
  try {
    await connectDatabase();
    await initPosthogLogs();
    await installPosthogExceptionHandlers();
    startReleaseSeatsCron();
    startDetSyncBookingCron();
    startDetCancelBookingCron();
    startBookingConfirmedEmailCron();
    startBookingVoidEmailCron();
    startPosSessionExpireCron();
    startArchivePastEventsCron();
    // Wrap Express app in an HTTP server so Socket.IO can share the port
    const server = http.createServer(app);

    // Attach Socket.IO gateway (must be done before server.listen)
    await initSocketGateway(server);

    server.listen(config.PORT, () => {
      logger.info(`Server running on port ${config.PORT} in ${config.NODE_ENV} mode`);
      logger.info('Server running | Prisma OK | Socket.IO ready');
      logger.info(
        { environment: config.NODE_ENV, port: config.PORT },
        'server_started',
      );
    });

    const shutdown = (signal: string) => {
      logger.info(`${signal} received, shutting down gracefully`);
      server.close(() => {
        void (async () => {
          try {
            await disconnectDatabase();
            await redisService.shutdown();
            await shutdownPosthogLogs();
          } catch (e) {
            logger.warn({ err: e }, 'Shutdown cleanup warning');
          } finally {
            logger.info('Process terminated');
            process.exit(0);
          }
        })();
      });
    };

    process.on('SIGTERM', () => shutdown('SIGTERM'));
    process.on('SIGINT', () => shutdown('SIGINT'));
  } catch (error) {
    logger.error({ error }, 'Failed to start server');
    process.exit(1);
  }
}

startServer();
