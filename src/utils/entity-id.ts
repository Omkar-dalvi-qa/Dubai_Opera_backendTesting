import { v7 as uuidv7 } from 'uuid';

/** Prisma 7.8 has no @default(uuidv7()) in schema — assign at insert time. */

export function generateUuidV7(): string {
  return uuidv7();
}
