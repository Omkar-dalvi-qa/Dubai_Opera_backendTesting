/**
 * Voucher Race Condition — Concurrency Test
 *
 * Scenario: A voucher with max_redemptions=1 is applied to N reservations.
 * All N VUs checkout simultaneously. Only 1 should receive the discount.
 *
 * Why this is likely a bug:
 *   validateVoucher() checks booking_record.count() against max_redemptions.
 *   booking_record is only created AFTER checkout completes.
 *   If N checkouts happen simultaneously, all read count=0, all pass → all get discount.
 *
 * Expected (correct):
 *   → max 1 VU receives the voucher discount
 *   → all others: checkout succeeds but at full price (voucher limit enforced)
 *   OR → others get 400/409 "voucher limit reached"
 *
 * Bug if:
 *   → 2+ VUs get a discount on the same voucher → max_redemptions violated
 *
 * Progression:
 *   CONCURRENT_USERS=1  (smoke)
 *   CONCURRENT_USERS=5  (race)
 *
 * Prerequisites (run once per test):
 *   source <(npx ts-node scripts/seed-race-voucher.ts 2>/dev/null)
 *
 * Run:
 *   k6 run \
 *     -e E2E_ACCESS_KEY=$E2E_ACCESS_KEY \
 *     -e VOUCHER_CODE=$VOUCHER_CODE \
 *     -e EVENT_SLUG=$EVENT_SLUG \
 *     [-e CONCURRENT_USERS=1] \
 *     tests/load/voucher-race-condition.js
 */

import http from 'k6/http';
import { check } from 'k6';
import { Counter, Trend } from 'k6/metrics';
import { htmlReport } from 'https://raw.githubusercontent.com/benc-uk/k6-reporter/main/dist/bundle.js';
import { textSummary } from 'https://jslib.k6.io/k6-summary/0.0.1/index.js';

// ─── Metrics ───────────────────────────────────────────────────────────────────
const voucherApplied   = new Counter('voucher_applied');    // checkouts that received a discount > 0
const voucherNotApplied= new Counter('voucher_not_applied');// checkouts at full price (limit enforced)
const checkoutFailed   = new Counter('checkout_failed');    // non-200 responses
const checkoutTrend    = new Trend('voucher_checkout_ms', true);

// ─── Config ────────────────────────────────────────────────────────────────────
const BASE_URL          = __ENV.BASE_URL          || 'http://localhost:3000';
const ACCESS_KEY        = __ENV.E2E_ACCESS_KEY;
const VOUCHER_CODE      = __ENV.VOUCHER_CODE;
const RESERVATION_IDS   = __ENV.RESERVATION_IDS;   // JSON array from seed script
const CONCURRENT_USERS  = parseInt(__ENV.CONCURRENT_USERS || '1', 10);

if (!ACCESS_KEY)      throw new Error('E2E_ACCESS_KEY is required.');
if (!VOUCHER_CODE)    throw new Error('VOUCHER_CODE is required. Run: source <(npx ts-node scripts/seed-race-voucher.ts)');
if (!RESERVATION_IDS) throw new Error('RESERVATION_IDS is required. Run: source <(npx ts-node scripts/seed-race-voucher.ts)');

const HEADERS = {
    'X-Access-Key-Secret': ACCESS_KEY,
    'Content-Type': 'application/json',
};

// ─── Options ──────────────────────────────────────────────────────────────────
export const options = {
    scenarios: {
        voucher_race: {
            executor: 'shared-iterations',
            vus: CONCURRENT_USERS,
            iterations: CONCURRENT_USERS,
            maxDuration: '3m',
        },
    },
    thresholds: {
        // max_redemptions=1 means at most 1 checkout should receive the discount
        voucher_applied: ['count<=1'],
        voucher_checkout_ms: ['p(95)<3000'],
    },
};

// ─── Setup — read pre-created reservations from seed script ───────────────────
// The seed script (scripts/seed-race-voucher.ts) already:
//   - created N reservations
//   - injected offers_log for each (voucher linked)
// So setup here just parses the IDs and gets a payment mode.
export function setup() {
    let reservationIds = [];
    try {
        reservationIds = JSON.parse(RESERVATION_IDS);
    } catch (e) {
        throw new Error(`RESERVATION_IDS is not valid JSON: "${RESERVATION_IDS}"`);
    }
    if (!Array.isArray(reservationIds) || reservationIds.length < CONCURRENT_USERS) {
        throw new Error(
            `Need ${CONCURRENT_USERS} reservation IDs but got ${reservationIds.length}. ` +
            `Re-run: source <(CONCURRENT_USERS=${CONCURRENT_USERS} npx ts-node scripts/seed-race-voucher.ts)`
        );
    }

    const modesRes      = http.get(`${BASE_URL}/endpoint/v1/external/master/payment-modes`, { headers: HEADERS });
    const modes         = (modesRes.status === 200 ? modesRes.json('data') : null) || [];
    const paymentModeId = modes.length > 0 ? modes[0].id : null;
    if (!paymentModeId) throw new Error('No payment modes available.');

    console.log(
        `Setup: ${reservationIds.length} reservations ready | ` +
        `voucher=${VOUCHER_CODE} (max_redemptions=1) | paymentMode=${paymentModeId}`
    );

    return { reservationIds: reservationIds.slice(0, CONCURRENT_USERS), paymentModeId };
}

// ─── Default — each VU checkouts its own reservation simultaneously ────────────
export default function (data) {
    const { reservationIds, paymentModeId } = data;
    const reservationId = reservationIds[__VU - 1];
    if (!reservationId) {
        console.error(`VU${__VU} has no reservation ID — skipping`);
        return;
    }

    const body = JSON.stringify({
        reservation_id:  reservationId,
        customer_name:   `Voucher Race VU${__VU}`,
        email:           `voucher-vu${__VU}-${Date.now()}@test.nuvio.io`,
        phone:           `+9715${String(__VU).padStart(8, '0')}`,
        payment_mode_id: paymentModeId,
    });

    const t0  = Date.now();
    const res = http.post(
        `${BASE_URL}/endpoint/v1/external/booking/checkout`,
        body,
        {
            headers: HEADERS,
            tags: { name: 'POST /booking/checkout (voucher-race)' },
            responseCallback: http.expectedStatuses(200, 201, 400, 409, 422, 500),
        }
    );
    const dur = Date.now() - t0;
    checkoutTrend.add(dur);

    check(res, { 'checkout → response < 3s': () => dur < 3000 });

    if (res.status !== 200 && res.status !== 201) {
        checkoutFailed.add(1);
        console.warn(`VU${__VU} checkout failed ${res.status}: ${res.body.substring(0, 150)}`);
        return;
    }

    // Detect whether the discount was applied in the response
    const summary    = res.json('data.summary') ?? {};
    const discounts  = summary.discounts ?? res.json('data.discounts') ?? [];
    const discountAmt= summary.discount_amount ?? res.json('data.discount_amount') ?? 0;
    const hasDiscount = Number(discountAmt) > 0 || (Array.isArray(discounts) && discounts.length > 0);

    if (hasDiscount) {
        voucherApplied.add(1);
        console.log(`VU${__VU} checkout 200 WITH DISCOUNT — discount=${discountAmt} (${dur}ms) ← voucher used`);
    } else {
        voucherNotApplied.add(1);
        console.log(`VU${__VU} checkout 200 no discount — full price (${dur}ms)`);
    }
}

// ─── Summary ──────────────────────────────────────────────────────────────────
export function handleSummary(data) {
    const applied    = data.metrics.voucher_applied?.values?.count    ?? 0;
    const notApplied = data.metrics.voucher_not_applied?.values?.count ?? 0;
    const failed     = data.metrics.checkout_failed?.values?.count    ?? 0;
    const concurrent = parseInt(__ENV.CONCURRENT_USERS || '1', 10);

    let verdict = '';
    let detail  = '';

    if (applied === 0 && failed < concurrent) {
        verdict = `INFO  — 0/${concurrent} got the discount (maybe discount not detectable in response)`;
        detail  = 'Check booking_record table: SELECT COUNT(*) FROM booking_record WHERE voucher_id=(SELECT id FROM voucher WHERE code="RACE-TEST-001") AND is_deleted=0;';
    } else if (applied <= 1) {
        verdict = `PASS  — ${applied}/${concurrent} got the discount → max_redemptions=1 enforced`;
        detail  = 'Voucher was used at most once. No race condition exploited.';
    } else {
        verdict = `BUG   — ${applied}/${concurrent} got the discount but max_redemptions=1 → RACE CONDITION CONFIRMED`;
        detail  = `Voucher used ${applied} times concurrently. Redemption limit was bypassed!`;
    }

    console.log(
        `\n${'='.repeat(62)}\n` +
        `VOUCHER RACE RESULT: ${verdict}\n` +
        `${detail}\n` +
        `Got discount: ${applied} | Full price: ${notApplied} | Failed: ${failed}\n` +
        `\nVerify in DB:\n` +
        `  mysql -u root galaxy_dev -e "SELECT COUNT(*) as redemptions FROM booking_record WHERE voucher_id=(SELECT id FROM voucher WHERE code='RACE-TEST-001' LIMIT 1) AND is_deleted=0;"\n` +
        `${'='.repeat(62)}\n`
    );

    const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
    return {
        [`load-test-voucher-race-${timestamp}.html`]: htmlReport(data),
        stdout: textSummary(data, { indent: ' ', enableColors: true }),
    };
}
