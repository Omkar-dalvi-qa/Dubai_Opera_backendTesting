import type { Redis } from 'ioredis';
import { SOFT_LOCK_TTL_MS, CART_LOCK_TTL_MS, LockType, SeatLock } from './types';

/**
 * Atomic seat-lock store.
 *
 * When a Redis client is provided it uses Redis SET NX PX for O(1) atomic
 * compare-and-set — safe across multiple server instances.
 *
 * Without Redis it falls back to an in-process Map (single-instance / dev).
 *
 * Key layout
 *   Lock value  : `seat-lock:{eventConfigId}:{seatId}`  → JSON(SeatLock)
 *   Reverse idx : `seat-lock:socket:{socketId}`         → Redis Set of lock keys
 */
export class SeatLockStore {
  private readonly redis: Redis | null;
  private readonly mem = new Map<string, SeatLock>();
  private gcTimer?: NodeJS.Timeout;

  constructor(redis?: Redis) {
    this.redis = redis ?? null;
    if (!this.redis) {
      this.gcTimer = setInterval(() => this.gcMem(), 5_000);
    }
  }

  // ── Key helpers ─────────────────────────────────────────────────────────────
  private lockKey(eventConfigId: number, seatId: string): string {
    return `seat-lock:${eventConfigId}:${seatId}`;
  }

  private socketSetKey(socketId: string): string {
    return `seat-lock:socket:${socketId}`;
  }

  private ttlMs(lockType: LockType): number {
    return lockType === 'cart' ? CART_LOCK_TTL_MS : SOFT_LOCK_TTL_MS;
  }

  // ── Public API ──────────────────────────────────────────────────────────────

  /**
   * Atomically try to acquire a seat lock.
   * Returns true if the lock was granted, false if held by another socket.
   */
  async tryLock(
    eventConfigId: number,
    seatId: string,
    socketId: string,
    userId: string | null,
    lockType: LockType,
  ): Promise<boolean> {
    const key = this.lockKey(eventConfigId, seatId);
    const ttl = this.ttlMs(lockType);
    const lock: SeatLock = {
      socketId,
      userId,
      eventConfigId,
      expiresAt: Date.now() + ttl,
      lockType,
    };
    const val = JSON.stringify(lock);

    if (this.redis) {
      // Pipeline: SET NX + GET existing (to check ownership on collision)
      const pipe = this.redis.pipeline();
      // ioredis v5: order is (key, value, expiryMode, time, setMode)
      pipe.set(key, val, 'PX', ttl, 'NX');
      pipe.get(key);
      const results = (await pipe.exec()) as Array<[Error | null, unknown]> | null;
      if (!results) return false;
      const setResult = results[0]?.[1] as string | null;
      const getResult = results[1]?.[1] as string | null;

      if (setResult === 'OK') {
        // Freshly acquired — track reverse index for fast disconnect cleanup
        const sKey = this.socketSetKey(socketId);
        await this.redis.sadd(sKey, key);
        await this.redis.pexpire(sKey, CART_LOCK_TTL_MS * 2);
        return true;
      }

      // Key existed — allow only if owned by the same socket (re-lock / upgrade)
      if (getResult) {
        try {
          const existing: SeatLock = JSON.parse(getResult);
          if (existing.socketId === socketId) {
            await this.redis.set(key, val, 'PX', ttl);
            return true;
          }
        } catch {
          /* malformed value — deny */
        }
      }
      return false;
    }

    // ── In-memory fallback ───────────────────────────────────────────────────
    const existing = this.mem.get(key);
    if (existing && existing.expiresAt > Date.now() && existing.socketId !== socketId) {
      return false;
    }
    this.mem.set(key, lock);
    return true;
  }

  /** Extend the TTL of an existing lock owned by the given socket. */
  async extendLock(
    eventConfigId: number,
    seatId: string,
    socketId: string,
  ): Promise<boolean> {
    const key = this.lockKey(eventConfigId, seatId);

    if (this.redis) {
      const raw = await this.redis.get(key);
      if (!raw) return false;
      try {
        const lock: SeatLock = JSON.parse(raw);
        if (lock.socketId !== socketId) return false;
        const ttl = this.ttlMs(lock.lockType);
        lock.expiresAt = Date.now() + ttl;
        await this.redis.set(key, JSON.stringify(lock), 'PX', ttl);
        return true;
      } catch {
        return false;
      }
    }

    const lock = this.mem.get(key);
    if (!lock || lock.socketId !== socketId) return false;
    lock.expiresAt = Date.now() + this.ttlMs(lock.lockType);
    return true;
  }

  /** Release a specific seat lock. Returns false if the lock is not owned by this socket. */
  async unlock(
    eventConfigId: number,
    seatId: string,
    socketId: string,
  ): Promise<boolean> {
    const key = this.lockKey(eventConfigId, seatId);

    if (this.redis) {
      const raw = await this.redis.get(key);
      if (!raw) return false;
      try {
        const lock: SeatLock = JSON.parse(raw);
        if (lock.socketId !== socketId) return false;
        await this.redis.del(key);
        await this.redis.srem(this.socketSetKey(socketId), key);
        return true;
      } catch {
        return false;
      }
    }

    const lock = this.mem.get(key);
    if (!lock || lock.socketId !== socketId) return false;
    this.mem.delete(key);
    return true;
  }

  /**
   * Release ALL locks held by a socket (called on disconnect).
   * Returns the list of freed seats so callers can broadcast availability.
   */
  async releaseAll(socketId: string): Promise<Array<{ eventConfigId: number; seatId: string }>> {
    const released: Array<{ eventConfigId: number; seatId: string }> = [];

    if (this.redis) {
      const sKey = this.socketSetKey(socketId);
      const keys = await this.redis.smembers(sKey);
      if (keys.length > 0) {
        await this.redis.del(...keys, sKey);
        for (const k of keys) {
          // key = seat-lock:{eventConfigId}:{seatId}
          const body = k.slice('seat-lock:'.length);
          const colon = body.indexOf(':');
          if (colon === -1) continue;
          released.push({
            eventConfigId: Number(body.slice(0, colon)),
            seatId: body.slice(colon + 1),
          });
        }
      }
      return released;
    }

    for (const [key, lock] of this.mem) {
      if (lock.socketId !== socketId) continue;
      this.mem.delete(key);
      const body = key.slice('seat-lock:'.length);
      const colon = body.indexOf(':');
      if (colon === -1) continue;
      released.push({
        eventConfigId: Number(body.slice(0, colon)),
        seatId: body.slice(colon + 1),
      });
    }
    return released;
  }

  /**
   * Snapshot of all active locks for one event.
   * Sent to a client immediately after it joins an event room.
   */
  async getEventSnapshot(
    eventConfigId: number,
  ): Promise<Array<{ seatId: string; lock: SeatLock }>> {
    if (this.redis) {
      const pattern = `seat-lock:${eventConfigId}:*`;
      const now = Date.now();
      const result: Array<{ seatId: string; lock: SeatLock }> = [];
      let cursor = '0';
      do {
        const [nextCursor, keys] = await this.redis.scan(
          cursor,
          'MATCH',
          pattern,
          'COUNT',
          200,
        );
        cursor = nextCursor;
        if (keys.length > 0) {
          const vals = await this.redis.mget(keys);
          for (let i = 0; i < keys.length; i++) {
            const raw = vals[i];
            if (!raw) continue;
            try {
              const lock: SeatLock = JSON.parse(raw);
              if (lock.expiresAt > now) {
                const keyStr = keys[i] ?? '';
                const seatId = keyStr.slice(`seat-lock:${eventConfigId}:`.length);
                result.push({ seatId, lock });
              }
            } catch {
              /* skip malformed */
            }
          }
        }
      } while (cursor !== '0');
      return result;
    }

    const now = Date.now();
    const prefix = `seat-lock:${eventConfigId}:`;
    const result: Array<{ seatId: string; lock: SeatLock }> = [];
    for (const [key, lock] of this.mem) {
      if (key.startsWith(prefix) && lock.expiresAt > now) {
        result.push({ seatId: key.slice(prefix.length), lock });
      }
    }
    return result;
  }

  destroy(): void {
    if (this.gcTimer) clearInterval(this.gcTimer);
  }

  private gcMem(): void {
    const now = Date.now();
    for (const [key, lock] of this.mem) {
      if (lock.expiresAt <= now) this.mem.delete(key);
    }
  }
}
