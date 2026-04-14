import type { Server as HttpServer } from 'http';
import { Server } from 'socket.io';
import Redis from 'ioredis';
import { SeatLockStore } from './seat-lock.store';
import { SocketService } from './socket.service';
import { logger } from '../config/logger';

let _io: Server | null = null;

/**
 * Attach Socket.IO to the shared HTTP server.
 * Must be called once, before `server.listen()`.
 *
 * If `REDIS_URL` is set but Redis is unreachable, falls back to the in-process
 * lock store so local dev (no Redis) does not crash with MaxRetriesPerRequestError.
 */
export async function initSocketGateway(httpServer: HttpServer): Promise<Server> {
  let redis: Redis | undefined;
  const redisUrl = process.env['REDIS_URL'];

  if (redisUrl) {
    let warned = false;
    const client = new Redis(redisUrl, {
      // null = queue commands while reconnecting; avoids throwing after N retries
      maxRetriesPerRequest: null,
      enableReadyCheck: false,
      lazyConnect: true,
      connectTimeout: 5_000,
      // For local/dev: if REDIS_URL is set but Redis is down, don't keep retrying forever.
      // One connect attempt + ping; on failure we fall back to in-process store.
      retryStrategy: () => null,
    });
    client.on('error', err => {
      if (!warned) {
        warned = true;
        logger.warn({ err }, '[seat-lock] Redis error');
      } else {
        logger.debug({ err }, '[seat-lock] Redis error');
      }
    });
    try {
      await client.connect();
      await client.ping();
      redis = client;
      logger.info('[seat-lock] Using Redis lock store');
    } catch (err) {
      logger.warn(
        { err },
        '[seat-lock] Redis unreachable — using in-process lock store (check REDIS_URL or start Redis)',
      );
      // Ensure no further reconnect attempts + release resources.
      try {
        client.disconnect();
      } catch {
        /* ignore */
      }
      redis = undefined;
    }
  } else {
    logger.info('[seat-lock] REDIS_URL not set — using in-process lock store');
  }

  const store = new SeatLockStore(redis);

  const allowedOrigins = (process.env['FRONTEND_URL'] ?? '')
    .split(',')
    .map(s => s.trim())
    .filter(Boolean);

  _io = new Server(httpServer, {
    cors: {
      origin: allowedOrigins.length ? allowedOrigins : '*',
      credentials: true,
    },
    transports: ['websocket', 'polling'],
    pingInterval: 25_000,
    pingTimeout: 20_000,
    // Seat-lock payloads are tiny — cap buffer to protect against abuse
    maxHttpBufferSize: 256 * 1024,
    path: '/socket.io',
    // Per-message deflate: only compress messages ≥ 1 KB
    perMessageDeflate: { threshold: 1024 },
  });

  const service = new SocketService(_io, store);

  _io.on('connection', socket => {
    logger.debug({ socketId: socket.id }, '[socket] client connected');
    service.handleConnection(socket);
    socket.on('disconnect', reason =>
      logger.debug({ socketId: socket.id, reason }, '[socket] client disconnected'),
    );
  });

  logger.info('[socket] Socket.IO gateway ready');
  return _io;
}

/** Access the Socket.IO server instance from anywhere in the app. */
export function getSocketIO(): Server | null {
  return _io;
}
