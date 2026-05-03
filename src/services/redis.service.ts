import Redis from 'ioredis';
import { config } from '@/config/env';
import { logger } from '@/config/logger';

const DEFAULT_TTL_SECONDS = 15 * 60;

/** TCP connect: fail fast when host/port/firewall is wrong (avoids minute-long stalls). */
const CONNECT_TIMEOUT_MS = 5_000;
/** Command execution (GET/SET can carry large JSON payloads). */
const COMMAND_TIMEOUT_MS = 10_000;
/** SCAN hint per iteration (not a hard cap on keys returned). */
const SCAN_COUNT = 200;
/** Pipeline chunk size for DEL after SCAN. */
const DEL_PIPELINE_CHUNK = 500;

class RedisService {
  private client: Redis | null = null;

  private isConnected = false;

  /** Single in-flight connect so a burst of API calls does not stack TCP handshakes. */
  private connectPromise: Promise<boolean> | null = null;

  constructor() {
    if (!config.REDIS.ENABLED) {
      logger.info('Redis is not configured. Running without Redis cache.');
      return;
    }

    this.client = new Redis(config.REDIS.URL, {
      password: config.REDIS.PASSWORD || undefined,
      db: config.REDIS.DB,
      lazyConnect: true,
      maxRetriesPerRequest: 2,
      enableReadyCheck: true,
      enableOfflineQueue: false,
      connectTimeout: CONNECT_TIMEOUT_MS,
      commandTimeout: COMMAND_TIMEOUT_MS,
      keepAlive: 10_000,
      retryStrategy(times: number) {
        if (times > 4) {
          return null;
        }
        return Math.min(times * 300, 2_000);
      },
    });

    this.client.on('ready', () => {
      this.isConnected = true;
      logger.info('Redis ready');
    });

    this.client.on('close', () => {
      this.isConnected = false;
    });

    this.client.on('error', (error) => {
      this.isConnected = false;
      logger.warn({ err: error }, 'Redis client error; cache bypassed until reconnect');
    });
  }

  /**
   * Ensures one connect + ping at a time; returns false quickly when Redis is down
   * so handlers fall back to the database instead of blocking the event loop.
   */
  private async ensureConnection(): Promise<boolean> {
    if (!this.client) {
      return false;
    }

    if (this.client.status === 'ready' && this.isConnected) {
      return true;
    }

    this.connectPromise ??= this.connectAndPing().finally(() => {
      this.connectPromise = null;
    });

    return this.connectPromise;
  }

  private async connectAndPing(): Promise<boolean> {
    if (!this.client) {
      return false;
    }

    try {
      if (this.client.status === 'wait') {
        await this.client.connect();
      }
      await this.client.ping();
      this.isConnected = true;
      return true;
    } catch (error) {
      this.isConnected = false;
      logger.warn({ err: error }, 'Redis connect/ping failed; using DB only');
      return false;
    }
  }

  async get<T>(key: string): Promise<T | null> {
    if (!(await this.ensureConnection()) || !this.client) {
      return null;
    }

    try {
      const cached = await this.client.get(key);
      if (cached == null || cached === '') {
        return null;
      }
      try {
        return JSON.parse(cached) as T;
      } catch {
        logger.warn({ key }, 'Redis value was not valid JSON; ignoring cache entry');
        return null;
      }
    } catch (error) {
      logger.warn({ err: error, key }, 'Redis get failed');
      return null;
    }
  }

  async getValueByKey<T>(key: string): Promise<T | null> {
    return this.get<T>(key);
  }

  createCacheKey(prefix: string, queryParams: Record<string, unknown> = {}): string {
    const normalizedPrefix = prefix.endsWith(':') ? prefix : `${prefix}:`;
    const queryString = Object.entries(queryParams)
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([key, value]) => {
        if (Array.isArray(value)) {
          return `${encodeURIComponent(key)}=${encodeURIComponent(value.join(','))}`;
        }
        return `${encodeURIComponent(key)}=${encodeURIComponent(String(value ?? ''))}`;
      })
      .join('&');

    return `${normalizedPrefix}${queryString || 'default'}`;
  }

  async set(key: string, value: unknown, ttlSeconds = DEFAULT_TTL_SECONDS): Promise<void> {
    if (!(await this.ensureConnection()) || !this.client) {
      return;
    }

    try {
      await this.client.set(key, JSON.stringify(value), 'EX', ttlSeconds);
    } catch (error) {
      logger.warn({ err: error, key }, 'Redis set failed');
    }
  }

  async setValueWithExpiry(key: string, value: unknown, ttlSeconds = DEFAULT_TTL_SECONDS): Promise<void> {
    await this.set(key, value, ttlSeconds);
  }

  async del(key: string): Promise<void> {
    if (!(await this.ensureConnection()) || !this.client) {
      return;
    }

    try {
      await this.client.del(key);
    } catch (error) {
      logger.warn({ err: error, key }, 'Redis delete failed');
    }
  }

  /**
   * Deletes keys matching a glob. Uses SCAN + pipelined DEL (non-blocking on large DBs).
   * Avoids KEYS, which blocks the Redis server and was risky under load.
   */
  async delByPattern(pattern: string): Promise<void> {
    if (!(await this.ensureConnection()) || !this.client) {
      return;
    }

    const client = this.client;

    try {
      let cursor = '0';
      do {
        const [nextCursor, keys] = await client.scan(
          cursor,
          'MATCH',
          pattern,
          'COUNT',
          String(SCAN_COUNT),
        );
        cursor = nextCursor;

        for (let i = 0; i < keys.length; i += DEL_PIPELINE_CHUNK) {
          const slice = keys.slice(i, i + DEL_PIPELINE_CHUNK);
          if (slice.length === 0) {
            continue;
          }
          const pipeline = client.pipeline();
          for (const k of slice) {
            pipeline.del(k);
          }
          await pipeline.exec();
        }
      } while (cursor !== '0');
    } catch (error) {
      logger.warn({ err: error, pattern }, 'Redis pattern delete failed');
    }
  }

  /** Graceful shutdown (e.g. SIGTERM) — optional; safe to call multiple times. */
  async shutdown(): Promise<void> {
    this.connectPromise = null;
    if (!this.client) {
      return;
    }
    try {
      await this.client.quit();
    } catch {
      this.client.disconnect();
    } finally {
      this.client = null;
      this.isConnected = false;
    }
  }
}

export const redisService = new RedisService();
export { DEFAULT_TTL_SECONDS };
