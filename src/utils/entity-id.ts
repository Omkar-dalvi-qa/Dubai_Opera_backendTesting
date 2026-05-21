import { v7 as uuidv7 } from 'uuid';

/** Prisma 7.8 has no @default(uuidv7()) in schema — assign at insert time. */

export function newReservationId(): string {
  return uuidv7();
}

export function newCustomerId(): string {
  return uuidv7();
}
