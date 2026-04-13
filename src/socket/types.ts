// ── TTL constants ────────────────────────────────────────────────────────────
/** How long a "soft" lock (seat is being hovered / selected) stays alive. */
export const SOFT_LOCK_TTL_MS = 15_000; // 15 s
/** How long a "cart" lock (seat added to reservation) stays alive. */
export const CART_LOCK_TTL_MS = 10 * 60_000; // 10 min

// ── Shared enums / union types ────────────────────────────────────────────────
export type LockType = 'soft' | 'cart';
export type SeatStatus = 'available' | 'soft-locked' | 'cart-locked';

// ── Lock record stored in the lock store ─────────────────────────────────────
export interface SeatLock {
  socketId: string;
  userId: string | null;
  eventConfigId: number;
  expiresAt: number;
  lockType: LockType;
}

// ── Client → Server event payloads ───────────────────────────────────────────
export interface JoinEventPayload {
  eventConfigId: number;
  userId?: string;
}

export interface SeatLockPayload {
  eventConfigId: number;
  /** layout_seat_id — the stable identifier from sl_meta_data.id */
  seatId: string;
  lockType?: LockType;
}

export interface SeatUnlockPayload {
  eventConfigId: number;
  seatId: string;
}

export interface HeartbeatPayload {
  eventConfigId: number;
  /** IDs of seats whose TTL should be extended */
  seatIds: string[];
}

// ── Server → Client event payloads ───────────────────────────────────────────
export interface SeatStateUpdate {
  seatId: string;
  status: SeatStatus;
  expiresAt?: number;
}

export interface SeatsBatchUpdate {
  eventConfigId: number;
  updates: SeatStateUpdate[];
  timestamp: number;
}
