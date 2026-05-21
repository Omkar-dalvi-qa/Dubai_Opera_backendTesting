/**
 * Phase A: backfill reservation.new_id (UUID v7) and child new_reservation_id columns.
 * Requires Phase A columns from prisma/migrations/manual_reservation_uuid_v7/migration.sql.
 *
 * Usage: npx ts-node -r tsconfig-paths/register scripts/migrate-reservation-uuid-v7.ts
 */
import { v7 as uuidv7 } from 'uuid';
import prisma from '../src/config/prisma';

const CHILD_TABLES = [
  'reservation_item',
  'reservation_item_tax',
  'reservation_item_addons',
  'booking_record',
  'transaction_master',
  'refund_transaction',
  'offers_log',
  'cash_card_transaction',
] as const;

async function main() {
  const rows = await prisma.$queryRaw<{ id: number }[]>`
    SELECT id FROM reservation WHERE new_id IS NULL
  `;

  console.log(`Backfilling ${rows.length} reservations...`);

  for (const row of rows) {
    const newId = uuidv7();
    await prisma.$executeRaw`
      UPDATE reservation SET new_id = ${newId} WHERE id = ${row.id}
    `;
    await prisma.$executeRaw`
      INSERT INTO reservation_id_map (old_id, new_id) VALUES (${row.id}, ${newId})
      ON DUPLICATE KEY UPDATE new_id = VALUES(new_id)
    `;
  }

  for (const table of CHILD_TABLES) {
    const updated = await prisma.$executeRawUnsafe(`
      UPDATE \`${table}\` c
      INNER JOIN reservation r ON c.reservation_id = r.id
      SET c.new_reservation_id = r.new_id
      WHERE c.reservation_id IS NOT NULL AND c.new_reservation_id IS NULL
    `);
    console.log(`${table}: updated rows`, updated);
  }

  console.log('Phase A backfill complete. Run Phase B SQL cutover during maintenance window.');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
