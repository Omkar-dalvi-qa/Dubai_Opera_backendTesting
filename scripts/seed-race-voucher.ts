/**
 * Seeds everything the voucher-race-condition k6 test needs:
 *   1. Creates/resets a voucher with max_redemptions=1
 *   2. Creates N reservations via API (one per concurrent VU)
 *   3. Inserts offers_log directly for each reservation (bypasses the external
 *      apply-offer bug where parseExternalPositiveIntId rejects UUID reservation IDs)
 *   4. Prints shell exports so k6 can consume them immediately
 *
 * Usage:
 *   source <(npx ts-node scripts/seed-race-voucher.ts)
 *   k6 run -e E2E_ACCESS_KEY=$E2E_ACCESS_KEY \
 *          -e RESERVATION_IDS=$RESERVATION_IDS \
 *          -e VOUCHER_CODE=$VOUCHER_CODE \
 *          -e CONCURRENT_USERS=<N> \
 *          tests/load/voucher-race-condition.js
 */

import * as dotenv from 'dotenv';
import * as path from 'path';
import { prisma } from '../src/config/prisma';

dotenv.config({ path: path.resolve(__dirname, '../.env') });

const BASE_URL         = process.env['BASE_URL']      || 'http://localhost:3000';
const ACCESS_KEY       = process.env['E2E_ACCESS_KEY'];
const CONCURRENT_USERS = parseInt(process.env['CONCURRENT_USERS'] || '5', 10);
const VOUCHER_CODE     = 'RACE-TEST-001';
const BUSINESS_UNIT_ID = 1;

if (!ACCESS_KEY) { console.error('E2E_ACCESS_KEY is required'); process.exit(1); }

const HEADERS: Record<string, string> = {
  'X-Access-Key-Secret': ACCESS_KEY,
  'Content-Type': 'application/json',
};

async function apiFetch(path: string, opts: RequestInit = {}) {
  const res = await fetch(`${BASE_URL}${path}`, { ...opts, headers: { ...HEADERS, ...(opts.headers as Record<string,string> || {}) } });
  return res;
}

async function main() {
  // ── 1. Find event + schedule ──────────────────────────────────────────────
  const product = await prisma.product.findFirst({
    where: {
      business_unit_id: BUSINESS_UNIT_ID,
      is_deleted: false,
      product_type: 'EVENT',
      status: { in: ['PUBLISHED', 'PRIVATE'] },
      eventPricings: { some: { is_deleted: false } },
    },
    select: { id: true, slug: true },
  });
  if (!product) throw new Error('No published event with pricing found for business_unit_id=1');

  const schedRes  = await apiFetch(`/endpoint/v1/external/products/${product.slug}/schedules`);
  const schedData: any = await schedRes.json();
  const raw = schedData?.data;
  const schedules: any[] = raw?.schedules || raw?.data || (Array.isArray(raw) ? raw : []);
  if (!schedules.length) throw new Error('No schedules found');

  const scheduleId    = schedules[0].schedule_id ?? schedules[0].id;
  const pricedClassIds = new Set<number>((schedules[0].tickets || []).map((t: any) => t.class_id as number));

  // ── 2. Get available priced seats ─────────────────────────────────────────
  const seatRes  = await apiFetch(`/endpoint/v1/external/seat-layout/${scheduleId}`);
  const seatData: any = await seatRes.json();
  const allSeats: any[] = seatData?.data?.seats || [];
  const available = allSeats.filter(
    (s: any) => s.status === 'AVAILABLE' && s.seat_id &&
                (pricedClassIds.size === 0 || pricedClassIds.has(s.ticket_class_id))
  );
  if (available.length < CONCURRENT_USERS) {
    throw new Error(`Need ${CONCURRENT_USERS} free priced seats but only ${available.length} available.`);
  }

  // ── 3. Create/reset the test voucher ──────────────────────────────────────
  const existing = await prisma.voucher.findFirst({
    where: { code: VOUCHER_CODE, is_deleted: false },
    select: { id: true },
  });

  let voucherId: number;
  if (existing) {
    await prisma.booking_record.updateMany({
      where: { voucher_id: existing.id, is_deleted: false },
      data:  { is_deleted: true },
    });
    await prisma.offers_log.deleteMany({ where: { voucher_id: existing.id } });
    await prisma.voucher.update({
      where: { id: existing.id },
      data: {
        max_redemptions: 1,
        is_active:       true,
        is_deleted:      false,
        voucher_status:  'ACTIVE',
        valid_until:     new Date(Date.now() + 24 * 60 * 60 * 1000),
      },
    });
    voucherId = existing.id;
    process.stderr.write(`Reset voucher id=${voucherId} (booking_records cleared)\n`);
  } else {
    const now = new Date();
    const v = await prisma.voucher.create({
      data: {
        code:             VOUCHER_CODE,
        name:             'Race Condition Test Voucher (10% off)',
        product_type:     'EVENT',
        voucher_type:     'AMOUNT',
        voucher_status:   'ACTIVE',
        value_type:       'PERCENTAGE',
        value:            10,
        max_redemptions:  1,
        business_unit_id: BUSINESS_UNIT_ID,
        is_active:        true,
        is_deleted:       false,
        valid_from:       new Date(now.getTime() - 24 * 60 * 60 * 1000),
        valid_until:      new Date(now.getTime() + 24 * 60 * 60 * 1000),
        blackout_dates:   '[]',
        valid_days:       '[]',
      },
    });
    voucherId = v.id;
    process.stderr.write(`Created voucher id=${voucherId} code="${VOUCHER_CODE}" max_redemptions=1\n`);
  }

  // ── 4. Find a POS user for offers_log ────────────────────────────────────
  const posUser = await prisma.users.findFirst({
    where: { is_pos_user: true, is_deleted: false, is_active: true },
    select: { id: true, first_name: true, last_name: true },
  });
  if (!posUser) throw new Error('No active POS user found');

  // ── 5. Create N reservations + inject offers_log for each ─────────────────
  const reservationIds: string[] = [];
  let seatIdx = 0;

  while (reservationIds.length < CONCURRENT_USERS && seatIdx < available.length) {
    const seat = available[seatIdx++];
    const n    = reservationIds.length + 1;

    const reserveRes = await apiFetch('/endpoint/v1/external/booking/reserve', {
      method: 'POST',
      body: JSON.stringify({
        customer_name: `Voucher Race VU${n}`,
        email:         `voucher-race-vu${n}-${Date.now()}@test.nuvio.io`,
        phone:         '+971500000000',
        items: [{ product_id: product.id, schedule_id: scheduleId, seat_id: seat.seat_id }],
      }),
    });

    if (!reserveRes.ok) {
      process.stderr.write(`Seat ${seat.seat_id} held (${reserveRes.status}), skipping...\n`);
      continue;
    }

    const reserveBody: any = await reserveRes.json();
    const reservationId: string = reserveBody?.data?.reservation_id;
    if (!reservationId) { process.stderr.write(`No reservation_id in response, skipping...\n`); continue; }

    const subTotal: number = reserveBody?.data?.summary?.sub_total ?? 90;
    const discount = Math.round(subTotal * 0.1 * 100) / 100; // 10%

    // Inject offers_log directly — bypasses broken parseExternalPositiveIntId in apply-offer
    await prisma.offers_log.create({
      data: {
        reservation_id:  reservationId,
        voucher_id:      voucherId,
        product_id:      product.id,
        customer_name:   `Voucher Race VU${n}`,
        email:           `voucher-race-vu${n}@test.nuvio.io`,
        pos_user_id:     posUser.id,
        pos_user_name:   `${posUser.first_name ?? ''} ${posUser.last_name ?? ''}`.trim() || 'Test User',
        offer_code:      VOUCHER_CODE,
        offer_name:      'Race Condition Test Voucher (10% off)',
        value_type:      'PERCENTAGE',
        discount_amount: discount,
        booking_status:  'LOCKED',
        is_active:       true,
        is_deleted:      false,
      },
    });

    reservationIds.push(reservationId);
    process.stderr.write(`VU${n}: reservation=${reservationId} seat=${seat.seat_id} voucher injected via offers_log\n`);
  }

  await prisma.$disconnect();

  if (reservationIds.length < CONCURRENT_USERS) {
    throw new Error(`Only got ${reservationIds.length}/${CONCURRENT_USERS} reservations. Not enough free seats.`);
  }

  process.stdout.write(
    `export VOUCHER_CODE="${VOUCHER_CODE}"\n` +
    `export EVENT_SLUG="${product.slug}"\n` +
    `export RESERVATION_IDS='${JSON.stringify(reservationIds)}'\n`
  );

  process.stderr.write(
    `\nReady:\n` +
    `  Voucher: ${VOUCHER_CODE} (max_redemptions=1)\n` +
    `  Reservations: ${reservationIds.length} created with voucher in offers_log\n\n` +
    `Run:\n` +
    `  k6 run -e E2E_ACCESS_KEY="$E2E_ACCESS_KEY" \\\n` +
    `         -e VOUCHER_CODE="$VOUCHER_CODE" \\\n` +
    `         -e RESERVATION_IDS="$RESERVATION_IDS" \\\n` +
    `         -e CONCURRENT_USERS=${CONCURRENT_USERS} \\\n` +
    `         tests/load/voucher-race-condition.js\n\n`
  );
}

main().catch(err => { console.error(err.message); process.exit(1); });
