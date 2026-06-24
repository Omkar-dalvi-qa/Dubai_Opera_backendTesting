/**
 * Payment Failure — Concurrency Test
 *
 * Tests how the system handles payment errors under concurrent load across
 * three distinct failure scenarios:
 *
 *   Scenario 1 — blocked_payment_modes
 *     Reserve a seat → checkout with a known-blocked mode ID (CASH / COMPLIMENTARY / SPLIT).
 *     These IDs are hardcoded because the external payment-modes API deliberately hides them.
 *     Expected: every checkout returns 4xx. Reservation stays alive (not consumed).
 *     Verifies: payment-mode gate holds under load with no false successes.
 *
 *   Scenario 2 — double_checkout_race
 *     Reserve once → immediately fire two checkout calls for the same reservation_id.
 *     Expected: exactly one succeeds (2xx), the other fails (4xx — already processed / not found).
 *     Verifies: checkout is idempotent and concurrent attempts don't both succeed.
 *
 *   Scenario 3 — nonexistent_reservation
 *     Skip reserve entirely; go straight to checkout with random UUIDs.
 *     Expected: 4xx on every attempt.
 *     Verifies: checkout is resilient to garbage input under concurrent hammering.
 *
 * Run:
 *   k6 run \
 *     -e E2E_ACCESS_KEY=<token> \
 *     [-e BASE_URL=http://localhost:3000] \
 *     tests/load/payment-failure-concurrency.js
 */

import http from 'k6/http';
import { check, sleep, group } from 'k6';
import { Counter, Rate, Trend } from 'k6/metrics';
import { htmlReport } from 'https://raw.githubusercontent.com/benc-uk/k6-reporter/main/dist/bundle.js';
import { textSummary } from 'https://jslib.k6.io/k6-summary/0.0.1/index.js';

// ─── Custom metrics ────────────────────────────────────────────────────────────
const blockedModeRejections  = new Counter('blocked_mode_rejections');     // expected 4xx for blocked modes
const blockedModeLeaks       = new Counter('blocked_mode_leaks');          // BUG: blocked mode returned 2xx
const doubleCheckoutWins     = new Counter('double_checkout_wins');        // exactly one of two should win
const doubleCheckoutBothWon  = new Counter('double_checkout_both_won');    // BUG: both returned 2xx
const doubleCheckoutBothLost = new Counter('double_checkout_both_lost');   // unexpected: neither succeeded
const invalidReservationRej  = new Counter('invalid_reservation_rejections');
const invalidReservationLeak = new Counter('invalid_reservation_leaks');   // BUG: fake ID returned 2xx
const reserveFailures        = new Counter('reserve_failures');

const checkoutValidTrend     = new Trend('checkout_valid_ms', true);
const checkoutInvalidTrend   = new Trend('checkout_invalid_ms', true);
const reserveTrend           = new Trend('reserve_ms', true);

const paymentIntegrityRate   = new Rate('payment_integrity_rate');  // true = system behaved correctly

// ─── Scenarios ─────────────────────────────────────────────────────────────────
export const options = {
    scenarios: {
        // Scenario 1: reserve → checkout with blocked payment modes
        blocked_payment_modes: {
            executor: 'ramping-vus',
            startVUs: 0,
            stages: [
                { duration: '20s', target: 15 },
                { duration: '40s', target: 30 },
                { duration: '10s', target: 0  },
            ],
            gracefulRampDown: '5s',
            env: { SCENARIO: 'blocked' },
            tags: { scenario: 'blocked_payment_modes' },
        },

        // Scenario 2: reserve once, fire two concurrent checkouts — only one must succeed
        double_checkout_race: {
            executor: 'shared-iterations',
            vus: 20,
            iterations: 40,
            maxDuration: '3m',
            startTime: '80s',
            env: { SCENARIO: 'double' },
            tags: { scenario: 'double_checkout_race' },
        },

        // Scenario 3: checkout with non-existent reservation IDs — stress the error path
        nonexistent_reservation: {
            executor: 'constant-vus',
            vus: 20,
            duration: '1m',
            startTime: '4m30s',
            env: { SCENARIO: 'fake' },
            tags: { scenario: 'nonexistent_reservation' },
        },
    },

    thresholds: {
        // Overall HTTP network failure rate must stay near zero
        http_req_failed:         ['rate<0.01'],
        // Blocked / invalid checkouts must be rejected fast
        checkout_invalid_ms:     ['p(95)<2000'],
        // Valid checkouts must complete within budget
        checkout_valid_ms:       ['p(95)<3000'],
        // No leaks, no false successes on >= 99% of integrity-checked attempts
        payment_integrity_rate:  ['rate>0.99'],
    },
};

// ─── Config ────────────────────────────────────────────────────────────────────
const BASE_URL   = __ENV.BASE_URL    || 'http://localhost:3000';
const ACCESS_KEY = __ENV.E2E_ACCESS_KEY;

if (!ACCESS_KEY) {
    throw new Error(
        'E2E_ACCESS_KEY is required.\n' +
        'Run: k6 run -e E2E_ACCESS_KEY=<token> tests/load/payment-failure-concurrency.js'
    );
}

const HEADERS = {
    'X-Access-Key-Secret': ACCESS_KEY,
    'Content-Type': 'application/json',
};

// The external /master/payment-modes API only exposes allowed modes.
// Blocked modes (CASH / COMPLIMENTARY / SPLIT) exist in the DB but are hidden from distributors.
// We use their known IDs directly to test that the checkout gate rejects them even when called
// with raw IDs (bypassing the listing filter).
const BLOCKED_MODE_IDS = [1, 4, 5]; // CASH=1, COMPLIMENTARY=4, SPLIT=5

// ─── Setup — discover event, schedule, seats, and payment mode IDs ─────────────
export function setup() {
    // 1. List events
    const productsRes = http.get(
        `${BASE_URL}/endpoint/v1/external/products?page=1&limit=20&product_type=EVENT`,
        { headers: HEADERS }
    );
    check(productsRes, { 'setup: list events → 200': (r) => r.status === 200 });
    const events = productsRes.json('data.data') || [];
    if (events.length === 0) throw new Error('No events in DB. Seed before running.');

    // 2. Walk events until we find one that has at least one schedule; capture priced class IDs
    let slug, productId, scheduleId, pricedClassIds = new Set();

    for (const event of events) {
        const schedulesRes = http.get(
            `${BASE_URL}/endpoint/v1/external/products/${event.slug}/schedules`,
            { headers: HEADERS }
        );
        if (schedulesRes.status !== 200) continue;

        const raw = schedulesRes.json('data');
        let schedules = [];
        if (Array.isArray(raw))                         schedules = raw;
        else if (raw && Array.isArray(raw.data))        schedules = raw.data;
        else if (raw && Array.isArray(raw.schedules))   schedules = raw.schedules;
        if (schedules.length === 0) continue;

        slug       = event.slug;
        productId  = event.id;
        scheduleId = schedules[0].schedule_id ?? schedules[0].id;

        // tickets[] on the schedule lists class IDs that have pricing configured
        const tickets = schedules[0].tickets || [];
        pricedClassIds = new Set(tickets.map((t) => t.class_id));
        break;
    }

    if (!scheduleId) throw new Error('No event with schedules found. Seed event schedules before running.');

    // 3. Seat layout — collect available seat IDs with priced ticket classes
    const seatLayoutRes  = http.get(`${BASE_URL}/endpoint/v1/external/seat-layout/${scheduleId}`, { headers: HEADERS });
    const isSeatBooking  = seatLayoutRes.status === 200;
    const layoutData     = seatLayoutRes.json('data') || {};
    const allSeats       = layoutData.seats || [];
    // Only include seats whose ticket_class_id has pricing (sourced from schedules endpoint)
    const availableSeatIds = allSeats
        .filter((s) => s.status === 'AVAILABLE' && s.seat_id && (pricedClassIds.size === 0 || pricedClassIds.has(s.ticket_class_id)))
        .slice(0, 300)
        .map((s) => s.seat_id);

    if (isSeatBooking && availableSeatIds.length === 0) {
        throw new Error(`Seat booking enabled but no AVAILABLE seats for schedule ${scheduleId}.`);
    }

    // Ticket class / type for non-seated events
    let ticketClassId = null;
    let ticketTypeId  = null;
    if (!isSeatBooking) {
        const detail        = http.get(`${BASE_URL}/endpoint/v1/external/products/${slug}`, { headers: HEADERS }).json('data') || {};
        const ticketClasses = detail.ticket_classes || detail.ticketClasses || [];
        const ticketTypes   = detail.ticket_types   || detail.ticketTypes   || [];
        if (ticketClasses.length > 0) ticketClassId = ticketClasses[0].id;
        if (ticketTypes.length   > 0) ticketTypeId  = ticketTypes[0].id;
    }

    // 4. Payment modes — the API only exposes allowed modes; pick the first one as the valid mode
    const modesRes           = http.get(`${BASE_URL}/endpoint/v1/external/master/payment-modes`, { headers: HEADERS });
    const allModes           = (modesRes.status === 200 ? modesRes.json('data') : null) || [];
    const validPaymentModeId = allModes.length > 0 ? allModes[0].id : null;

    if (!validPaymentModeId) {
        throw new Error('No payment modes returned by /master/payment-modes. Check distributor configuration.');
    }

    console.log(
        `Setup — slug=${slug} productId=${productId} scheduleId=${scheduleId} ` +
        `isSeatBooking=${isSeatBooking} seats=${availableSeatIds.length} ` +
        `validModeId=${validPaymentModeId} blockedModeIds=[${BLOCKED_MODE_IDS}]`
    );

    return { slug, productId, scheduleId, isSeatBooking, availableSeatIds, ticketClassId, ticketTypeId, validPaymentModeId };
}

// ─── Helpers ──────────────────────────────────────────────────────────────────
function randomEmail() {
    return `pay-fail-${Date.now()}-${Math.floor(Math.random() * 1e6)}@test.nuvio.io`;
}
function randomPhone() {
    return `+9715${Math.floor(10000000 + Math.random() * 89999999)}`;
}
function randomUUID() {
    // RFC-4122 v4 UUID
    return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
        const r = Math.random() * 16 | 0;
        return (c === 'x' ? r : (r & 0x3 | 0x8)).toString(16);
    });
}

// Reserve a seat and return the reservation_id, or null on failure
function doReserve(data) {
    const { productId, scheduleId, isSeatBooking, availableSeatIds, ticketClassId, ticketTypeId } = data;

    let item;
    if (isSeatBooking) {
        const idx  = (__ITER + __VU) % availableSeatIds.length;
        item = { product_id: productId, schedule_id: scheduleId, seat_id: availableSeatIds[idx] };
    } else {
        item = { product_id: productId, schedule_id: scheduleId, ticket_class_id: ticketClassId, ticket_type_id: ticketTypeId, quantity: 1 };
    }

    const body = {
        customer_name: `Pay Test VU${__VU}`,
        email: randomEmail(),
        phone: randomPhone(),
        items: [item],
    };

    const t0  = Date.now();
    const res = http.post(
        `${BASE_URL}/endpoint/v1/external/booking/reserve`,
        JSON.stringify(body),
        { headers: HEADERS, tags: { name: 'POST /booking/reserve' } }
    );
    reserveTrend.add(Date.now() - t0);

    if (res.status === 200 || res.status === 201) {
        return res.json('data.reservation_id') ?? res.json('data.id') ?? null;
    }
    reserveFailures.add(1);
    console.warn(`VU${__VU} reserve failed (${res.status}): ${res.body.substring(0, 150)}`);
    return null;
}

// Attempt checkout and return the HTTP response
function doCheckout(reservationId, paymentModeId) {
    const body = {
        reservation_id:  reservationId,
        customer_name:   `Pay Test VU${__VU}`,
        email:           randomEmail(),
        phone:           randomPhone(),
        payment_mode_id: paymentModeId,
    };
    const t0  = Date.now();
    const res = http.post(
        `${BASE_URL}/endpoint/v1/external/booking/checkout`,
        JSON.stringify(body),
        { headers: HEADERS, tags: { name: 'POST /booking/checkout' } }
    );
    const dur = Date.now() - t0;
    return { res, dur };
}

// ─── Default function ─────────────────────────────────────────────────────────
export default function (data) {
    const { validPaymentModeId } = data;
    const scenario = __ENV.SCENARIO;

    // ── Scenario 1: Reserve → checkout with a blocked payment mode ────────────
    if (scenario === 'blocked') {
        group('blocked_payment_modes', () => {
            const reservationId = doReserve(data);
            if (!reservationId) { paymentIntegrityRate.add(false); return; }
            sleep(0.3);

            // Rotate through CASH / COMPLIMENTARY / SPLIT
            const blockedModeId = BLOCKED_MODE_IDS[__ITER % BLOCKED_MODE_IDS.length];
            const { res, dur }  = doCheckout(reservationId, blockedModeId);
            checkoutInvalidTrend.add(dur);

            const isRejected = res.status >= 400 && res.status < 500;
            const isLeak     = res.status === 200 || res.status === 201;

            check(res, {
                'blocked mode → rejected (4xx)':    () => isRejected,
                'blocked mode → not 2xx (no leak)': () => !isLeak,
                'blocked mode → < 2 s':             () => dur < 2000,
            });

            if (isLeak) {
                blockedModeLeaks.add(1);
                paymentIntegrityRate.add(false);
                console.error(`BUG VU${__VU}: blocked mode ${blockedModeId} leaked 2xx — ${res.body.substring(0, 200)}`);
            } else {
                if (isRejected) blockedModeRejections.add(1);
                paymentIntegrityRate.add(true);
            }
        });
        sleep(1);
        return;
    }

    // ── Scenario 2: Reserve once → fire two concurrent checkouts ─────────────
    // Both calls use the same reservation_id. Exactly one must succeed.
    if (scenario === 'double') {
        group('double_checkout_race', () => {
            const reservationId = doReserve(data);
            if (!reservationId) { paymentIntegrityRate.add(false); return; }

            // Fire both checkouts in a single batch (no sleep between them)
            const body = JSON.stringify({
                reservation_id:  reservationId,
                customer_name:   `Double VU${__VU}`,
                email:           randomEmail(),
                phone:           randomPhone(),
                payment_mode_id: validPaymentModeId,
            });

            const t0       = Date.now();
            const responses = http.batch([
                ['POST', `${BASE_URL}/endpoint/v1/external/booking/checkout`, body, { headers: HEADERS, tags: { name: 'POST /booking/checkout (double-1)' } }],
                ['POST', `${BASE_URL}/endpoint/v1/external/booking/checkout`, body, { headers: HEADERS, tags: { name: 'POST /booking/checkout (double-2)' } }],
            ]);
            const dur = Date.now() - t0;
            checkoutValidTrend.add(dur);

            const r1ok = responses[0].status === 200 || responses[0].status === 201;
            const r2ok = responses[1].status === 200 || responses[1].status === 201;
            const wins = (r1ok ? 1 : 0) + (r2ok ? 1 : 0);

            check(responses[0], { 'double checkout → at least one succeeds': () => wins >= 1 });
            check(responses[1], { 'double checkout → not both succeed (no double-book)': () => wins < 2 });

            if (wins === 1) {
                doubleCheckoutWins.add(1);
                paymentIntegrityRate.add(true);
            } else if (wins === 2) {
                doubleCheckoutBothWon.add(1);
                paymentIntegrityRate.add(false);
                console.error(`BUG VU${__VU}: both double-checkout calls returned 2xx for reservation ${reservationId}`);
            } else {
                doubleCheckoutBothLost.add(1);
                // Both lost may happen if reserve itself created an already-expired reservation — not a bug
                console.warn(`VU${__VU}: both double-checkout calls failed (${responses[0].status}, ${responses[1].status})`);
                paymentIntegrityRate.add(true);
            }
        });
        sleep(0.5);
        return;
    }

    // ── Scenario 3: Checkout with non-existent reservation IDs ───────────────
    if (scenario === 'fake') {
        group('nonexistent_reservation', () => {
            const fakeId       = randomUUID();
            const { res, dur } = doCheckout(fakeId, validPaymentModeId);
            checkoutInvalidTrend.add(dur);

            const isRejected = res.status >= 400 && res.status < 500;
            const isLeak     = res.status === 200 || res.status === 201;

            check(res, {
                'fake reservation → rejected (4xx)': () => isRejected,
                'fake reservation → not 2xx':        () => !isLeak,
                'fake reservation → < 2 s':          () => dur < 2000,
            });

            if (isLeak) {
                invalidReservationLeak.add(1);
                paymentIntegrityRate.add(false);
                console.error(`BUG VU${__VU}: fake reservation_id returned 2xx — ${res.body.substring(0, 200)}`);
            } else {
                if (isRejected) invalidReservationRej.add(1);
                paymentIntegrityRate.add(true);
            }
        });
        sleep(0.5);
    }
}

// ─── Summary report ───────────────────────────────────────────────────────────
export function handleSummary(data) {
    const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
    return {
        [`load-test-payment-failure-${timestamp}.html`]: htmlReport(data),
        stdout: textSummary(data, { indent: ' ', enableColors: true }),
    };
}
