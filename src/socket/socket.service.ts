import type { Server, Socket } from 'socket.io';
import { SeatLockStore } from './seat-lock.store';
import {
  JoinEventPayload,
  SeatLockPayload,
  SeatUnlockPayload,
  HeartbeatPayload,
  SeatStateUpdate,
  SeatsBatchUpdate,
  LockType,
} from './types';

/**
 * Coalesce multiple seat-state changes within this window before broadcasting.
 * Prevents broadcasting one message per seat when many seats change at once
 * (e.g., on disconnect releasing 20 seats simultaneously).
 */
const BATCH_FLUSH_MS = 50;

export class SocketService {
  /** eventConfigId → Map<seatId, latest update> */
  private readonly pending = new Map<number, Map<string, SeatStateUpdate>>();
  /** eventConfigId → flush timer handle */
  private readonly timers = new Map<number, NodeJS.Timeout>();

  constructor(
    private readonly io: Server,
    private readonly store: SeatLockStore,
  ) {}

  // ── Connection entry point ──────────────────────────────────────────────────

  handleConnection(socket: Socket): void {
    const userId = this.extractUserId(socket);

    socket.on('join:event', (p: JoinEventPayload) =>
      void this.onJoinEvent(socket, p),
    );
    socket.on('seat:lock', (p: SeatLockPayload, ack?: (r: any) => void) =>
      void this.onSeatLock(socket, p, userId, ack),
    );
    socket.on('seat:unlock', (p: SeatUnlockPayload) =>
      void this.onSeatUnlock(socket, p),
    );
    socket.on('seat:heartbeat', (p: HeartbeatPayload) =>
      void this.onHeartbeat(socket, p),
    );
    socket.on('disconnect', () => void this.onDisconnect(socket));
  }

  // ── Event handlers ──────────────────────────────────────────────────────────

  private async onJoinEvent(socket: Socket, payload: JoinEventPayload) {
    const eventConfigId = Number(payload?.eventConfigId);
    if (!eventConfigId || eventConfigId <= 0) return;

    await socket.join(this.room(eventConfigId));

    // Push current snapshot so the client starts in sync
    const snapshot = await this.store.getEventSnapshot(eventConfigId);
    if (snapshot.length > 0) {
      const updates: SeatStateUpdate[] = snapshot.map(({ seatId, lock }) => ({
        seatId,
        status: lock.lockType === 'cart' ? 'cart-locked' : 'soft-locked',
        expiresAt: lock.expiresAt,
      }));
      socket.emit('seats:state', {
        eventConfigId,
        updates,
        timestamp: Date.now(),
      } satisfies SeatsBatchUpdate);
    }
  }

  private async onSeatLock(
    socket: Socket,
    payload: SeatLockPayload,
    userId: string | null,
    ack?: (r: any) => void,
  ) {
    const eventConfigId = Number(payload?.eventConfigId);
    const { seatId, lockType = 'soft' } = payload ?? {};

    if (!eventConfigId || !seatId) {
      ack?.({ success: false, error: 'Invalid payload' });
      return;
    }

    const acquired = await this.store.tryLock(
      eventConfigId,
      seatId,
      socket.id,
      userId,
      lockType as LockType,
    );

    ack?.({ success: acquired, error: acquired ? undefined : 'Seat already locked' });

    if (acquired) {
      const ttlMs = lockType === 'cart' ? 10 * 60_000 : 15_000;
      this.scheduleUpdate(eventConfigId, {
        seatId,
        status: lockType === 'cart' ? 'cart-locked' : 'soft-locked',
        expiresAt: Date.now() + ttlMs,
      });
    }
  }

  private async onSeatUnlock(socket: Socket, payload: SeatUnlockPayload) {
    const eventConfigId = Number(payload?.eventConfigId);
    const { seatId } = payload ?? {};
    if (!eventConfigId || !seatId) return;

    const released = await this.store.unlock(eventConfigId, seatId, socket.id);
    if (released) {
      this.scheduleUpdate(eventConfigId, { seatId, status: 'available' });
    }
  }

  private async onHeartbeat(socket: Socket, payload: HeartbeatPayload) {
    const eventConfigId = Number(payload?.eventConfigId);
    const seatIds = payload?.seatIds;
    if (!eventConfigId || !Array.isArray(seatIds)) return;

    for (const seatId of seatIds) {
      await this.store.extendLock(eventConfigId, seatId, socket.id);
    }
  }

  private async onDisconnect(socket: Socket) {
    const released = await this.store.releaseAll(socket.id);
    if (released.length === 0) return;

    // Group by event so we emit one batch per event room
    const byEvent = new Map<number, string[]>();
    for (const { eventConfigId, seatId } of released) {
      if (!byEvent.has(eventConfigId)) byEvent.set(eventConfigId, []);
      byEvent.get(eventConfigId)!.push(seatId);
    }

    for (const [eventConfigId, seatIds] of byEvent) {
      for (const seatId of seatIds) {
        this.scheduleUpdate(eventConfigId, { seatId, status: 'available' });
      }
    }
  }

  // ── Batched broadcast ───────────────────────────────────────────────────────

  /**
   * Queue an update for batch emission.
   * The latest update for a given seatId within the window wins (idempotent deduplication).
   */
  private scheduleUpdate(eventConfigId: number, update: SeatStateUpdate): void {
    if (!this.pending.has(eventConfigId)) {
      this.pending.set(eventConfigId, new Map());
    }
    this.pending.get(eventConfigId)!.set(update.seatId, update);

    if (!this.timers.has(eventConfigId)) {
      const t = setTimeout(() => this.flush(eventConfigId), BATCH_FLUSH_MS);
      this.timers.set(eventConfigId, t);
    }
  }

  private flush(eventConfigId: number): void {
    this.timers.delete(eventConfigId);
    const updates = this.pending.get(eventConfigId);
    if (!updates?.size) return;
    this.pending.delete(eventConfigId);

    this.io.to(this.room(eventConfigId)).emit('seats:update', {
      eventConfigId,
      updates: [...updates.values()],
      timestamp: Date.now(),
    } satisfies SeatsBatchUpdate);
  }

  // ── Helpers ─────────────────────────────────────────────────────────────────

  private room(eventConfigId: number): string {
    return `event:${eventConfigId}`;
  }

  private extractUserId(socket: Socket): string | null {
    return (socket.handshake.auth?.['userId'] as string) ?? null;
  }
}
