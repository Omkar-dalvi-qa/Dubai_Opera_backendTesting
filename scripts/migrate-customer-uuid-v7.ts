/**
 * Phase A: backfill customer.new_id (UUID v7) and child new_customer_id columns.
 * Requires Phase A columns from prisma/migrations/manual_customer_uuid_v7/migration.sql.
 *
 * Usage: npx ts-node -r tsconfig-paths/register scripts/migrate-customer-uuid-v7.ts
 */
import { v7 as uuidv7 } from 'uuid';
import prisma from '../src/config/prisma';

const CHILD_TABLES = [
  'loyalty_member',
  'emaar_pass_auth',
  'course_schedule_customer_mapper',
  'course_enrollment',
  'reservation',
  'booking_record',
  'transaction_master',
  'voucher_redemption',
  'voucher_notification_recipients',
] as const;

async function main() {
  const rows = await prisma.$queryRaw<{ id: number }[]>`
    SELECT id FROM customer WHERE new_id IS NULL
  `;

  console.log(`Backfilling ${rows.length} customers...`);

  for (const row of rows) {
    const newId = uuidv7();
    await prisma.$executeRaw`
      UPDATE customer SET new_id = ${newId} WHERE id = ${row.id}
    `;
    await prisma.$executeRaw`
      INSERT INTO customer_id_map (old_id, new_id) VALUES (${row.id}, ${newId})
      ON DUPLICATE KEY UPDATE new_id = VALUES(new_id)
    `;
  }

  for (const table of CHILD_TABLES) {
    const updated = await prisma.$executeRawUnsafe(`
      UPDATE \`${table}\` c
      INNER JOIN customer cu ON c.customer_id = cu.id
      SET c.new_customer_id = cu.new_id
      WHERE c.customer_id IS NOT NULL AND c.new_customer_id IS NULL
    `);
    console.log(`${table}: updated rows`, updated);
  }

  console.log('Phase A customer backfill complete. Run phase-b-cutover.sql during maintenance window.');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
