/**
 * Checkout Race Condition — Concurrency Test
 *
 * Scenario: 1 reservation is created, then N VUs all try to checkout the
 * SAME reservation_id simultaneously.
 *
 * Expected (correct behaviour):
 *   → Exactly 1 VU gets 200/201 (transaction created)
 *   → All other VUs get rejected (409/422/5xx — reservation already used)
 *
 * Bug signals:
 *   → 2+ VUs get 200/201 → same reservation checked out twice (double charge)
 *   → 0 VUs get 200/201 → checkout is broken
 *
 * Progression:
 *   Step 1:  CONCURRENT_USERS=1   (smoke test)
 *   Step 2:  CONCURRENT_USERS=5
 *   Step 3:  CONCURRENT_USERS=20
 *   Step 4:  CONCURRENT_USERS=50  (full race)
 *
 * Run:
 *   k6 run \
 *     -e E2E_ACCESS_KEY=<token> \
 *     [-e BASE_URL=http://localhost:3000] \
 *     [-e CONCURRENT_USERS=1] \
 *     tests/load/checkout-race-condition.js
 */

import http from 'k6/http';
import { check, sleep } from 'k6';
import { Counter, Trend } from 'k6/metrics';
import { htmlReport } from 'https://raw.githubusercontent.com/benc-uk/k6-reporter/main/dist/bundle.js';
import { textSummary } from 'https://jslib.k6.io/k6-summary/0.0.1/index.js';

// ─── Custom metrics ────────────────────────────────────────────────────────────
const checkoutWins      = new Counter('checkout_wins');       // must be exactly 1
const checkoutRejected  = new Counter('checkout_rejected');   // all non-win responses
const checkoutRejectBy409 = new Counter('checkout_reject_409'); // clean app-level rejection
const checkoutRejectBy5xx = new Counter('checkout_reject_5xx'); // DB-level rollback under load

const checkoutTrend = new Trend('checkout_race_ms', true);

// ─── Config ────────────────────────────────────────────────────────────────────
const BASE_URL         = __ENV.BASE_URL         || 'http://localhost:3000';
const ACCESS_KEY       = __ENV.E2E_ACCESS_KEY;
const CONCURRENT_USERS = parseInt(__ENV.CONCURRENT_USERS || '1', 10);

if (!ACCESS_KEY) {
    throw new Error('E2E_ACCESS_KEY is required. Run: k6 run -e E2E_ACCESS_KEY=<token> ...');
}

const HEADERS = {
    'X-Access-Key-Secret': ACCESS_KEY,
    'Content-Type': 'application/json',
};

// ─── Options ──────────────────────────────────────────────────────────────────
export const options = {
    scenarios: {
        checkout_race: {
            executor: 'shared-iterations',
            vus: CONCURRENT_USERS,
            iterations: CONCURRENT_USERS,   // 1 iteration per VU — pure race
            maxDuration: '2m',
        },
    },
    thresholds: {
        // Exactly 1 checkout must succeed — 0 = system broken, >1 = DOUBLE CHARGE BUG
        checkout_wins:  ['count==1'],
        // Every checkout attempt must respond within 3s under load
        checkout_race_ms: ['p(95)<3000'],
    },
};

// ─── Setup — create ONE reservation that all VUs will race to checkout ────────
export function setup() {
    // 1. Find an event with schedules and priced seats
    const productsRes = http.get(
        `${BASE_URL}/endpoint/v1/external/products?page=1&limit=20&product_type=EVENT`,
        { headers: HEADERS }
    );
    check(productsRes, { 'setup: products → 200': (r) => r.status === 200 });
    const events = productsRes.json('data.data') || [];
    if (events.length === 0) throw new Error('No events found. Seed events first.');

    let slug, productId, scheduleId, pricedClassIds = new Set();
    for (const event of events) {
        const schedRes = http.get(
            `${BASE_URL}/endpoint/v1/external/products/${event.slug}/schedules`,
            { headers: HEADERS }
        );
        if (schedRes.status !== 200) continue;
        const raw = schedRes.json('data');
        let schedules = [];
        if (Array.isArray(raw))                       schedules = raw;
        else if (raw && Array.isArray(raw.data))      schedules = raw.data;
        else if (raw && Array.isArray(raw.schedules)) schedules = raw.schedules;
        if (schedules.length === 0) continue;

        slug       = event.slug;
        productId  = event.id;
        scheduleId = schedules[0].schedule_id ?? schedules[0].id;
        pricedClassIds = new Set((schedules[0].tickets || []).map((t) => t.class_id));
        break;
    }
    if (!scheduleId) throw new Error('No event with schedules found.');

    // 2. Get seat layout and find a free priced seat
    const seatLayoutRes = http.get(
        `${BASE_URL}/endpoint/v1/external/seat-layout/${scheduleId}`,
        { headers: HEADERS }
    );
    if (seatLayoutRes.status !== 200) throw new Error(`Seat layout not available for schedule ${scheduleId}.`);

    const allSeats  = seatLayoutRes.json('data.seats') || [];
    const candidates = allSeats.filter(
        (s) => s.status === 'AVAILABLE' && s.seat_id &&
               (pricedClassIds.size === 0 || pricedClassIds.has(s.ticket_class_id))
    );
    if (candidates.length === 0) throw new Error('No available priced seats found.');

    // 3. Reserve one seat — probe to ensure it is genuinely free
    let reservationId = null;
    let seatName      = null;

    for (const seat of candidates) {
        const reserveRes = http.post(
            `${BASE_URL}/endpoint/v1/external/booking/reserve`,
            JSON.stringify({
                customer_name: 'Checkout Race Setup',
                email:         `setup-${Date.now()}@test.nuvio.io`,
                phone:         '+971500000000',
                items: [{ product_id: productId, schedule_id: scheduleId, seat_id: seat.seat_id }],
            }),
            { headers: HEADERS, tags: { name: 'POST /booking/reserve (setup)' } }
        );

        if (reserveRes.status === 200 || reserveRes.status === 201) {
            reservationId = reserveRes.json('data.reservation_id') ?? reserveRes.json('data.id');
            seatName      = seat.name || seat.seat_id;
            break;
        }
        // 409 = seat still held — try next
        console.warn(`Setup: seat "${seat.name}" held (${reserveRes.status}), trying next...`);
    }

    if (!reservationId) throw new Error('Could not create a reservation. All seats held or reserve failed.');

    // 4. Get a valid payment mode
    const modesRes       = http.get(`${BASE_URL}/endpoint/v1/external/master/payment-modes`, { headers: HEADERS });
    const modes          = (modesRes.status === 200 ? modesRes.json('data') : null) || [];
    const paymentModeId  = modes.length > 0 ? modes[0].id : null;
    if (!paymentModeId) throw new Error('No payment modes available.');

    console.log(
        `Setup complete — reservation: ${reservationId} | seat: "${seatName}" | ` +
        `paymentMode: ${paymentModeId} | concurrent: ${CONCURRENT_USERS}`
    );

    return { reservationId, seatName, paymentModeId };
}

// ─── Default function — every VU tries to checkout the SAME reservation ───────
export default function (data) {
    const { reservationId, seatName, paymentModeId } = data;

    const body = JSON.stringify({
        reservation_id:  reservationId,
        customer_name:   `Checkout Race VU${__VU}`,
        email:           `race-vu${__VU}-${Date.now()}@test.nuvio.io`,
        phone:           `+9715${String(__VU).padStart(8, '0')}`,
        payment_mode_id: paymentModeId,
    });

    const t0  = Date.now();
    const res = http.post(
        `${BASE_URL}/endpoint/v1/external/booking/checkout`,
        body,
        {
            headers: HEADERS,
            tags: { name: 'POST /booking/checkout (race)' },
            // 409/422/5xx are all valid rejection outcomes — not network failures
            responseCallback: http.expectedStatuses(200, 201, 409, 422, 500),
        }
    );
    const dur = Date.now() - t0;
    checkoutTrend.add(dur);

    check(res, { 'checkout → response < 3s': () => dur < 3000 });

    const won = res.status === 200 || res.status === 201;

    if (won) {
        checkoutWins.add(1);
        console.log(`VU${__VU} WON checkout of reservation "${reservationId}" — ${res.status} (${dur}ms)`);
    } else {
        checkoutRejected.add(1);
        if (res.status === 409 || res.status === 422) {
            checkoutRejectBy409.add(1);
        } else if (res.status >= 500) {
            checkoutRejectBy5xx.add(1);
            console.warn(`VU${__VU} DB-level rejection ${res.status}: ${res.body.substring(0, 100)}`);
        } else {
            console.warn(`VU${__VU} rejected with ${res.status}: ${res.body.substring(0, 100)}`);
        }
    }
}

// ─── Summary ──────────────────────────────────────────────────────────────────
export function handleSummary(data) {
    const winsCount    = data.metrics.checkout_wins?.values?.count    ?? 0;
    const rejCount     = data.metrics.checkout_rejected?.values?.count ?? 0;
    const by409        = data.metrics.checkout_reject_409?.values?.count ?? 0;
    const by5xx        = data.metrics.checkout_reject_5xx?.values?.count ?? 0;
    const byOther      = rejCount - by409 - by5xx;
    const concurrent   = parseInt(__ENV.CONCURRENT_USERS || '1', 10);

    let verdict = '';
    if (winsCount === 0) verdict = `FAIL  — 0/${concurrent} won (reservation expired or checkout broken)`;
    if (winsCount === 1) verdict = `PASS  — 1/${concurrent} won, ${concurrent - 1} rejected → NO double charge`;
    if (winsCount > 1)   verdict = `BUG   — ${winsCount}/${concurrent} got 200 for the SAME reservation → DOUBLE CHARGE CONFIRMED`;

    const breakdown = `Rejection breakdown → 409: ${by409} | 5xx: ${by5xx} | other: ${byOther}`;

    console.log(`\n${'='.repeat(60)}\nCHECKOUT RACE RESULT: ${verdict}\n${breakdown}\n${'='.repeat(60)}\n`);

    const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
    return {
        [`load-test-checkout-race-${timestamp}.html`]: htmlReport(data),
        stdout: textSummary(data, { indent: ' ', enableColors: true }),
    };
}
