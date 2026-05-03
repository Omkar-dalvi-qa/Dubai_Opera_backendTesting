import Redis from 'ioredis';
import { config } from '@/config/env';
import { logger } from '@/config/logger';

const DEFAULT_TTL_SECONDS = 15 * 60;

class RedisService {
  private client: Redis | null = null;

  private isConnected = false;

  constructor() {
    if (!config.REDIS.ENABLED) {
      logger.info('Redis is not configured. Running without Redis cache.');
      return;
    }

    this.client = new Redis(config.REDIS.URL, {
      password: config.REDIS.PASSWORD || undefined,
      db: config.REDIS.DB,
      lazyConnect: true,
      maxRetriesPerRequest: 1,
      enableReadyCheck: true,
      // Fail fast when REDIS_URL points at an unreachable host (otherwise each cache
      // call can block for a long TCP timeout and APIs like tax-types feel "stuck").
      connectTimeout: 4_000,
      commandTimeout: 4_000,
      retryStrategy(times: number) {
        if (times > 2) {
          return null;
        }
        return Math.min(times * 200, 1000);
      },
    });

    this.client.on('ready', () => {
      this.isConnected = true;
      logger.info('Redis connected successfully');
    });

    this.client.on('error', (error) => {
      this.isConnected = false;
      logger.warn({ error }, 'Redis connection error. Cache calls will be bypassed.');
    });
  }

  private async ensureConnection(): Promise<boolean> {
    if (!this.client) {
      return false;
    }

    if (this.client.status === 'ready' && this.isConnected) {
      return true;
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
      logger.warn({ error }, 'Redis ping failed. Falling back to DB reads.');
      return false;
    }
  }

  async get<T>(key: string): Promise<T | null> {
    if (!(await this.ensureConnection()) || !this.client) {
      return null;
    }

    try {
      const cached = await this.client.get(key);
      return cached ? (JSON.parse(cached) as T) : null;
    } catch (error) {
      logger.warn({ error, key }, 'Redis get failed');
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
      logger.warn({ error, key }, 'Redis set failed');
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
      logger.warn({ error, key }, 'Redis delete failed');
    }
  }

  async delByPattern(pattern: string): Promise<void> {
    if (!(await this.ensureConnection()) || !this.client) {
      return;
    }

    try {
      const keys = await this.client.keys(pattern);
      if (keys.length) {
        await this.client.del(keys);
      }
    } catch (error) {
      logger.warn({ error, pattern }, 'Redis pattern delete failed');
    }
  }
}

export const redisService = new RedisService();
export { DEFAULT_TTL_SECONDS };
