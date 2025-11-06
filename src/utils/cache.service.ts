import { getRedis } from '../config/redis';
import { logger } from '../config/logger';
// Cache types imported but not used in this simplified version

/**
 * Enterprise-grade cache service with dependency-aware caching
 * Implements key-based caching with dependency relationships
 * No TTL - caches live indefinitely until explicitly invalidated
 * Supports parent-child relationships for cache invalidation
 */
export class CacheService {
  private redis = getRedis();
  private dependencies = new Map<string, Set<string>>();

  /**
   * Retrieves a value from cache
   * @param key - Cache key
   * @returns Cached value or null if not found
   */
  async getCache<T>(key: string): Promise<T | null> {
    try {
      const value = await this.redis.get(key);
      if (!value) {
        logger.debug({ key }, 'Cache miss');
        return null;
      }
      
      const parsed = JSON.parse(value);
      logger.debug({ key }, 'Cache hit');
      return parsed;
    } catch (error) {
      logger.error({ key, error }, 'Cache get error');
      return null;
    }
  }

  /**
   * Sets a value in cache
   * @param key - Cache key
   * @param value - Value to cache
   */
  async setCache<T = Record<string, never>>(key: string, value: T): Promise<void> {
    try {
      const serialized = JSON.stringify(value);
      await this.redis.set(key, serialized);
      logger.debug({ key }, 'Cache set');
    } catch (error) {
      logger.error({ key, error }, 'Cache set error');
    }
  }

  /**
   * Deletes a cache key
   * @param key - Cache key to delete
   */
  async delCache(key: string): Promise<void> {
    try {
      await this.redis.del(key);
      logger.debug({ key }, 'Cache deleted');
    } catch (error) {
      logger.error({ key, error }, 'Cache delete error');
    }
  }

  /**
   * Adds a dependency relationship between parent and child keys
   * When parent is invalidated, all children are also invalidated
   * @param parentKey - Parent cache key
   * @param childKey - Child cache key
   */
  addDependency(parentKey: string, childKey: string): void {
    if (!this.dependencies.has(parentKey)) {
      this.dependencies.set(parentKey, new Set());
    }
    this.dependencies.get(parentKey)!.add(childKey);
    logger.debug({ parentKey, childKey }, 'Dependency added');
  }

  /**
   * Invalidates a cache key and all its dependencies recursively
   * @param key - Cache key to invalidate
   */
  async invalidateWithDeps(key: string): Promise<void> {
    try {
      // Delete the main key
      await this.delCache(key);

      // Get all dependencies
      const deps = this.dependencies.get(key);
      if (deps) {
        // Recursively invalidate all dependencies
        for (const depKey of deps) {
          await this.invalidateWithDeps(depKey);
        }
        // Remove the dependency mapping
        this.dependencies.delete(key);
      }

      logger.info({ key, depsCount: deps?.size || 0 }, 'Cache invalidated with dependencies');
    } catch (error) {
      logger.error({ key, error }, 'Cache invalidation error');
    }
  }

  /**
   * Checks if a cache key exists
   * @param key - Cache key to check
   * @returns True if key exists, false otherwise
   */
  async exists(key: string): Promise<boolean> {
    try {
      const result = await this.redis.exists(key);
      return result === 1;
    } catch (error) {
      logger.error({ key, error }, 'Cache exists check error');
      return false;
    }
  }

  /**
   * Retrieves multiple cache keys
   * @param keys - Array of cache keys
   * @returns Object with key-value pairs
   */
  async mget(keys: string[]): Promise<Record<string, unknown>> {
    try {
      const values = await this.redis.mget(...keys);
      const result: Record<string, unknown> = {};
      
      keys.forEach((key, index) => {
        if (values[index]) {
          result[key] = JSON.parse(values[index]);
        }
      });
      
      return result;
    } catch (error) {
      logger.error({ keys, error }, 'Cache mget error');
      return {};
    }
  }

  /**
   * Sets multiple cache keys
   * @param data - Object with key-value pairs
   */
  async mset(data: Record<string, unknown>): Promise<void> {
    try {
      const pipeline = this.redis.pipeline();
      
      Object.entries(data).forEach(([key, value]) => {
        pipeline.set(key, JSON.stringify(value));
      });
      
      await pipeline.exec();
      logger.debug({ keys: Object.keys(data) }, 'Cache mset completed');
    } catch (error) {
      logger.error({ data, error }, 'Cache mset error');
    }
  }

  /**
   * Flushes all cache data
   */
  async flush(): Promise<void> {
    try {
      await this.redis.flushdb();
      this.dependencies.clear();
      logger.info('Cache flushed');
    } catch (error) {
      logger.error({ error }, 'Cache flush error');
    }
  }

  /**
   * Gets cache statistics
   * @returns Cache statistics object
   */
  async getStats(): Promise<{
    keys: number;
    memory: string;
    dependencies: number;
  }> {
    try {
      const info = await this.redis.info('memory');
      const keys = await this.redis.dbsize();
      
      return {
        keys,
        memory: info,
        dependencies: this.dependencies.size,
      };
    } catch (error) {
      logger.error({ error }, 'Cache stats error');
      return {
        keys: 0,
        memory: '0',
        dependencies: 0,
      };
    }
  }
}

// Export singleton instance
export const cacheService = new CacheService();
