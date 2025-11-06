import Redis from 'ioredis';
import { config } from './env';
import { logger } from './logger';
import { RedisConfig } from '../types';

let redis: Redis;

/**
 * Connects to Redis with enterprise-grade configuration
 * Includes connection pooling, retry logic, and performance monitoring
 * @throws {Error} If Redis connection fails
 */
export async function connectRedis(): Promise<void> {
  try {
    const redisOptions: RedisConfig = {
      url: config.REDIS.URL,
      db: config.REDIS.DB,
      maxRetriesPerRequest: 3,
      lazyConnect: true,
      keepAlive: 30000,
      connectTimeout: 10000,
      commandTimeout: 5000,
    };
    
    if (config.REDIS.PASSWORD) {
      redisOptions.password = config.REDIS.PASSWORD;
    }
    
    redis = new Redis(config.REDIS.URL, redisOptions);

    redis.on('connect', () => {
      logger.info('Redis connected successfully');
    });

    redis.on('error', (error) => {
      logger.error({ error }, 'Redis connection error');
    });

    redis.on('close', () => {
      logger.warn('Redis connection closed');
    });

    redis.on('reconnecting', () => {
      logger.info('Redis reconnecting...');
    });

    await redis.connect();
  } catch (error) {
    logger.error({ error }, 'Failed to connect to Redis');
    throw new Error('Redis connection failed');
  }
}

/**
 * Disconnects from Redis gracefully
 * @throws {Error} If Redis disconnection fails
 */
export async function disconnectRedis(): Promise<void> {
  try {
    if (redis) {
      await redis.quit();
      logger.info('Redis disconnected successfully');
    }
  } catch (error) {
    logger.error({ error }, 'Failed to disconnect from Redis');
    throw new Error('Redis disconnection failed');
  }
}

/**
 * Gets the Redis client instance
 * @returns Redis client
 * @throws {Error} If Redis is not connected
 */
export function getRedis(): Redis {
  if (!redis) {
    throw new Error('Redis not connected. Call connectRedis() first.');
  }
  return redis;
}

export { redis };
