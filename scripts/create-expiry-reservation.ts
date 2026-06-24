/**
 * Helper script for reservation-expiry-race.js k6 test.
 *
 * What it does:
 *   1. Finds the first available priced seat via the external API
 *   2. Creates a reservation (POST /booking/reserve)
 *   3. Patches reservation.expires_at in the DB to now + EXPIRY_SECS (default: 35s)
 *   4. Prints shell export statements so k6 can read them
 *
 * Usage:
 *   source <(npx ts-node scripts/create-expiry-reservation.ts)
 *   k6 run -e E2E_ACCESS_KEY=$E2E_ACCESS_KEY \
 *          -e RESERVATION_ID=$RESERVATION_ID \
 *          -e EXPIRES_AT=$EXPIRES_AT \
 *          tests/load/reservation-expiry-race.js
 *
 * Env vars:
 *   BASE_URL      API base (default: http://localhost:3000)
 *   E2E_ACCESS_KEY  distributor JWT (required)
 *   EXPIRY_SECS   seconds until expiry (default: 35)
 */

import * as dotenv from 'dotenv';
import * as path from 'path';
import { prisma } from '../src/config/prisma';

dotenv.config({ path: path.resolve(__dirname, '../.env') });

const BASE_URL    = process.env['BASE_URL']    || 'http://localhost:3000';
const ACCESS_KEY  = process.env['E2E_ACCESS_KEY'];
const EXPIRY_SECS = parseInt(process.env['EXPIRY_SECS'] || '35', 10);

if (!ACCESS_KEY) {
  console.error('E2E_ACCESS_KEY is required in .env');
  process.exit(1);
}

const HEADERS = {
  'X-Access-Key-Secret': ACCESS_KEY,
  'Content-Type': 'application/json',
};

async function main() {
  // 1. List events
  const productsRes = await fetch(
    `${BASE_URL}/endpoint/v1/external/products?page=1&limit=20&product_type=EVENT`,
    { headers: HEADERS }
  );
  const productsData: any = await productsRes.json();
  const events: any[] = productsData?.data?.data || [];
  if (events.length === 0) throw new Error('No events found.');

  // 2. Find event with schedules and priced seats
  let productId: number | null = null;
  let scheduleId: number | null = null;
  let targetSeatId: string | null = null;
  let pricedClassIds = new Set<number>();

  for (const event of events) {
    const schedRes = await fetch(
      `${BASE_URL}/endpoint/v1/external/products/${event.slug}/schedules`,
      { headers: HEADERS }
    );
    if (!schedRes.ok) continue;
    const raw: any = await schedRes.json();
    const schedules: any[] = raw?.data?.schedules || raw?.data?.data || raw?.data || [];
    if (schedules.length === 0) continue;

    productId  = event.id;
    scheduleId = schedules[0].schedule_id ?? schedules[0].id;
    pricedClassIds = new Set((schedules[0].tickets || []).map((t: any) => t.class_id));
    break;
  }
  if (!productId || !scheduleId) throw new Error('No event with schedules found.');

  // 3. Get seat layout
  const seatRes  = await fetch(`${BASE_URL}/endpoint/v1/external/seat-layout/${scheduleId}`, { headers: HEADERS });
  const seatData: any = await seatRes.json();
  const allSeats: any[] = seatData?.data?.seats || [];
  const available = allSeats.filter(
    (s: any) => s.status === 'AVAILABLE' && s.seat_id &&
                (pricedClassIds.size === 0 || pricedClassIds.has(s.ticket_class_id))
  );
  if (available.length === 0) throw new Error('No available priced seats.');

  // 4. Reserve — try each candidate until one is free
  let reservationId: string | null = null;

  for (const seat of available) {
    const reserveRes = await fetch(
      `${BASE_URL}/endpoint/v1/external/booking/reserve`,
      {
        method: 'POST',
        headers: HEADERS,
        body: JSON.stringify({
          customer_name: 'Expiry Race Setup',
          email:         `expiry-setup-${Date.now()}@test.nuvio.io`,
          phone:         '+971500000000',
          items: [{ product_id: productId, schedule_id: scheduleId, seat_id: seat.seat_id }],
        }),
      }
    );
    const body: any = await reserveRes.json();
    if (reserveRes.ok && body?.data?.reservation_id) {
      reservationId  = body.data.reservation_id;
      targetSeatId   = seat.seat_id;
      break;
    }
  }
  if (!reservationId) throw new Error('Could not create a reservation — all seats held.');

  // 5. Patch expires_at in DB to now + EXPIRY_SECS
  const expiresAt = new Date(Date.now() + EXPIRY_SECS * 1000);
  await prisma.reservation.update({
    where: { id: reservationId },
    data:  { expires_at: expiresAt },
  });
  await prisma.$disconnect();

  // 6. Print shell exports for k6 to consume
  process.stdout.write(
    `export RESERVATION_ID="${reservationId}"\n` +
    `export EXPIRES_AT="${expiresAt.toISOString()}"\n`
  );

  process.stderr.write(
    `\nReservation created:\n` +
    `  ID:         ${reservationId}\n` +
    `  Seat:       ${targetSeatId}\n` +
    `  Expires at: ${expiresAt.toISOString()} (in ${EXPIRY_SECS}s)\n\n` +
    `Now run:\n` +
    `  k6 run -e E2E_ACCESS_KEY="$E2E_ACCESS_KEY" \\\n` +
    `         -e RESERVATION_ID="$RESERVATION_ID" \\\n` +
    `         -e EXPIRES_AT="$EXPIRES_AT" \\\n` +
    `         tests/load/reservation-expiry-race.js\n\n`
  );
}

main().catch((err) => {
  console.error(err.message);
  process.exit(1);
});
