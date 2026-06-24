/**
 * Customer Booking — Concurrency Test
 *
 * Simulates N virtual users executing the full customer booking flow simultaneously
 * to surface race conditions, seat-locking gaps, and data-integrity issues under
 * concurrent writes.
 *
 * Full flow per VU:
 *   1. Browse events (GET /products)
 *   2. View event details (GET /products/:slug)
 *   3. Check schedules (GET /products/:slug/schedules)
 *   4. View seat layout (GET /seat-layout/:schedule_id)
 *   5. Reserve tickets (POST /booking/reserve)  ← concurrency hot-spot
 *   6. Checkout (POST /booking/checkout)         ← concurrency hot-spot
 *   7. Confirm booking (GET /booking/transaction/:id)
 *
 * Run:
 *   k6 run \
 *     -e E2E_ACCESS_KEY=<token> \
 *     [-e BASE_URL=http://localhost:3000] \
 *     tests/load/customer-concurrency.js
 */

import http from 'k6/http';
import { check, sleep, group } from 'k6';
import { Counter, Rate, Trend } from 'k6/metrics';
import { htmlReport } from 'https://raw.githubusercontent.com/benc-uk/k6-reporter/main/dist/bundle.js';
import { textSummary } from 'https://jslib.k6.io/k6-summary/0.0.1/index.js';

// ─── Custom metrics ────────────────────────────────────────────────────────────
const reserveSuccesses    = new Counter('reserve_successes');
const reserveConflicts    = new Counter('reserve_conflicts');     // 409 / capacity-full
const reserveErrors       = new Counter('reserve_errors');        // 4xx / 5xx that are not conflicts
const checkoutSuccesses   = new Counter('checkout_successes');
const checkoutFailures    = new Counter('checkout_failures');
const bookingSuccessRate  = new Rate('booking_success_rate');     // end-to-end success
const reserveTrend        = new Trend('reserve_duration_ms', true);
const checkoutTrend       = new Trend('checkout_duration_ms', true);

// ─── Scenarios ─────────────────────────────────────────────────────────────────
export const options = {
    scenarios: {
        // Phase 1 — baseline read traffic (browse only, no writes)
        browse_baseline: {
            executor: 'ramping-vus',
            startVUs: 0,
            stages: [
                { duration: '20s', target: 10 },
                { duration: '20s', target: 10 },
            ],
            gracefulRampDown: '5s',
            env: { PHASE: 'browse' },
            tags: { scenario: 'browse_baseline' },
        },

        // Phase 2 — concurrency spike: all 50 VUs reserve + checkout at the same time
        // This is the core concurrency test; it starts after browse_baseline ends.
        concurrency_spike: {
            executor: 'shared-iterations',
            vus: 50,
            iterations: 150,
            maxDuration: '4m',
            startTime: '50s',
            env: { PHASE: 'full_flow' },
            tags: { scenario: 'concurrency_spike' },
        },

        // Phase 3 — sustained concurrent load after the spike
        sustained_load: {
            executor: 'constant-vus',
            vus: 20,
            duration: '2m',
            startTime: '5m',
            env: { PHASE: 'full_flow' },
            tags: { scenario: 'sustained_load' },
        },
    },

    thresholds: {
        // Overall HTTP error rate < 2% (5xx, network failures)
        http_req_failed:        ['rate<0.02'],
        // p95 of all requests < 3 s
        http_req_duration:      ['p(95)<3000'],
        // p95 of reserve calls < 3 s
        reserve_duration_ms:    ['p(95)<3000'],
        // p95 of checkout calls < 3 s
        checkout_duration_ms:   ['p(95)<3000'],
        // At least 80 % of full-flow iterations (reserve → checkout) succeed end-to-end
        booking_success_rate:   ['rate>0.80'],
    },
};

// ─── Config ────────────────────────────────────────────────────────────────────
const BASE_URL   = __ENV.BASE_URL    || 'http://localhost:3000';
const ACCESS_KEY = __ENV.E2E_ACCESS_KEY;

if (!ACCESS_KEY) {
    throw new Error(
        'E2E_ACCESS_KEY is required.\n' +
        'Run: k6 run -e E2E_ACCESS_KEY=<token> tests/load/customer-concurrency.js'
    );
}

const HEADERS = {
    'X-Access-Key-Secret': ACCESS_KEY,
    'Content-Type': 'application/json',
};

// ─── Setup — discover real IDs from the DB ────────────────────────────────────
export function setup() {
    // 1. List events
    const productsRes = http.get(
        `${BASE_URL}/endpoint/v1/external/products?page=1&limit=10&product_type=EVENT`,
        { headers: HEADERS }
    );
    check(productsRes, { 'setup: list events → 200': (r) => r.status === 200 });

    const events = productsRes.json('data.data') || [];
    if (events.length === 0) {
        throw new Error('No events found in DB. Seed events before running the concurrency test.');
    }

    // Walk events until one with schedules is found; capture priced class IDs from schedule data
    let slug, productId, scheduleId, pricedClassIds = new Set();

    for (const event of events) {
        const schedulesRes = http.get(
            `${BASE_URL}/endpoint/v1/external/products/${event.slug}/schedules`,
            { headers: HEADERS }
        );
        if (schedulesRes.status !== 200) continue;

        const raw = schedulesRes.json('data');
        let schedules = [];
        if (Array.isArray(raw))                    schedules = raw;
        else if (raw && Array.isArray(raw.data))   schedules = raw.data;
        else if (raw && Array.isArray(raw.schedules)) schedules = raw.schedules;
        if (schedules.length === 0) continue;

        slug       = event.slug;
        productId  = event.id;
        scheduleId = schedules[0].schedule_id ?? schedules[0].id ?? schedules[0].schedule?.id;

        // tickets[] lists the class IDs that have pricing configured for this schedule
        const tickets = schedules[0].tickets || [];
        pricedClassIds = new Set(tickets.map((t) => t.class_id));
        break;
    }

    if (!scheduleId) {
        throw new Error('No event with schedules found. Add at least one schedule before running.');
    }

    // 3. Get seat layout — detect whether seat booking is enabled and collect available seat IDs
    const seatLayoutRes = http.get(
        `${BASE_URL}/endpoint/v1/external/seat-layout/${scheduleId}`,
        { headers: HEADERS }
    );
    check(seatLayoutRes, { 'setup: seat layout → 200': (r) => r.status === 200 });

    // Seat booking is enabled when the seat layout endpoint returns 200.
    // The service throws "No seat layout available" (→ non-200) when is_seat_booking_enabled=false.
    const isSeatBooking = seatLayoutRes.status === 200;

    const layoutData         = seatLayoutRes.json('data') || {};
    const allSeats           = layoutData.seats || [];
    // Only pick seats whose ticket_class_id has a pricing record (class IDs sourced from schedules endpoint)
    // status is the raw Prisma enum string: 'AVAILABLE', 'HIDDEN', 'BOOKED', 'RESERVED', etc.
    const availableSeats     = allSeats.filter(
        (s) => s.status === 'AVAILABLE' && s.seat_id && (pricedClassIds.size === 0 || pricedClassIds.has(s.ticket_class_id))
    );
    // Collect up to 200 seat IDs — VUs wrap around, intentionally causing seat contention
    const availableSeatIds   = availableSeats.slice(0, 200).map((s) => s.seat_id);

    if (isSeatBooking && availableSeatIds.length === 0) {
        throw new Error(
            `Seat booking is enabled but no AVAILABLE seats found for schedule ${scheduleId}. ` +
            `Total seats in layout: ${allSeats.length}. Free up seats before running.`
        );
    }

    // For non-seated events fall back to ticket_class / ticket_type
    let ticketClassId = null;
    let ticketTypeId  = null;

    if (!isSeatBooking) {
        const detailRes     = http.get(`${BASE_URL}/endpoint/v1/external/products/${slug}`, { headers: HEADERS });
        const detail        = detailRes.json('data') || {};
        const ticketClasses = detail.ticket_classes || detail.ticketClasses || [];
        const ticketTypes   = detail.ticket_types   || detail.ticketTypes   || [];
        if (ticketClasses.length > 0) ticketClassId = ticketClasses[0].id;
        if (ticketTypes.length   > 0) ticketTypeId  = ticketTypes[0].id;
    }

    // 4. Discover payment_mode_id
    const modesRes = http.get(`${BASE_URL}/endpoint/v1/external/master/payment-modes`, { headers: HEADERS });
    let paymentModeId = 1;
    if (modesRes.status === 200) {
        const modes = modesRes.json('data') || [];
        if (modes.length > 0) paymentModeId = modes[0].id;
    }

    console.log(
        `Setup complete — slug=${slug} productId=${productId} scheduleId=${scheduleId} ` +
        `isSeatBooking=${isSeatBooking} availableSeats=${availableSeatIds.length} ` +
        `ticketClassId=${ticketClassId} ticketTypeId=${ticketTypeId} paymentModeId=${paymentModeId}`
    );

    return { slug, productId, scheduleId, isSeatBooking, availableSeatIds, ticketClassId, ticketTypeId, paymentModeId };
}

// ─── Helpers ──────────────────────────────────────────────────────────────────
function randomEmail() {
    return `load-test-${Date.now()}-${Math.floor(Math.random() * 100000)}@test.nuvio.io`;
}

function randomPhone() {
    return `+9715${Math.floor(10000000 + Math.random() * 89999999)}`;
}

// ─── Default function — one VU iteration ─────────────────────────────────────
export default function (data) {
    const { slug, productId, scheduleId, isSeatBooking, availableSeatIds, ticketClassId, ticketTypeId, paymentModeId } = data;
    const phase = __ENV.PHASE || 'full_flow';

    // ── Browse phase (read-only, no writes) ──────────────────────────────────
    group('browse', () => {
        // Step 1 — Event listing
        const listing = http.get(
            `${BASE_URL}/endpoint/v1/external/products?page=1&limit=10&product_type=EVENT`,
            { headers: HEADERS, tags: { name: 'GET /products' } }
        );
        check(listing, {
            'list events → 200':       (r) => r.status === 200,
            'list events → has data':  (r) => Array.isArray(r.json('data.data')),
            'list events → < 2 s':     (r) => r.timings.duration < 2000,
        });
        if (listing.status !== 200) {
            console.error(`list events FAILED status=${listing.status} body=${listing.body.substring(0, 200)}`);
        }
        sleep(1);

        // Step 2 — Event detail
        const detail = http.get(
            `${BASE_URL}/endpoint/v1/external/products/${slug}`,
            { headers: HEADERS, tags: { name: 'GET /products/:slug' } }
        );
        check(detail, {
            'event detail → 200': (r) => r.status === 200,
            'event detail → < 2 s': (r) => r.timings.duration < 2000,
        });
        sleep(1);

        // Step 3 — Schedules
        const schedules = http.get(
            `${BASE_URL}/endpoint/v1/external/products/${slug}/schedules`,
            { headers: HEADERS, tags: { name: 'GET /products/:slug/schedules' } }
        );
        check(schedules, {
            'schedules → 200':   (r) => r.status === 200,
            'schedules → < 2 s': (r) => r.timings.duration < 2000,
        });
        sleep(1);

        // Step 4 — Seat layout
        const seats = http.get(
            `${BASE_URL}/endpoint/v1/external/seat-layout/${scheduleId}`,
            { headers: HEADERS, tags: { name: 'GET /seat-layout/:id' } }
        );
        check(seats, {
            'seat layout → 200':   (r) => r.status === 200,
            'seat layout → < 2 s': (r) => r.timings.duration < 2000,
        });
    });

    // Browse-only VUs stop here
    if (phase === 'browse') return;

    sleep(1);

    // ── Reservation + checkout (the concurrency hot-spot) ────────────────────
    const customerName = `Load Test User ${__VU}`;
    const email        = randomEmail();
    const phone        = randomPhone();

    let reservationId = null;

    group('reserve', () => {
        // For seated events: each VU picks a seat by its iteration index (wraps around)
        // This intentionally causes conflicts when VUs > available seats — that's the concurrency test.
        let item;
        if (isSeatBooking) {
            const seatIdx = (__ITER + __VU) % availableSeatIds.length;
            item = {
                product_id:  productId,
                schedule_id: scheduleId,
                seat_id:     availableSeatIds[seatIdx],
            };
        } else {
            item = {
                product_id:      productId,
                schedule_id:     scheduleId,
                ticket_class_id: ticketClassId,
                ticket_type_id:  ticketTypeId,
                quantity:        1,
            };
        }

        const reserveBody = {
            customer_name: customerName,
            email,
            phone,
            items: [item],
        };

        const t0 = Date.now();
        const reserveRes = http.post(
            `${BASE_URL}/endpoint/v1/external/booking/reserve`,
            JSON.stringify(reserveBody),
            { headers: HEADERS, tags: { name: 'POST /booking/reserve' } }
        );
        reserveTrend.add(Date.now() - t0);

        const reserveOk = check(reserveRes, {
            'reserve → 200 or 201':    (r) => r.status === 200 || r.status === 201,
            'reserve → reservation_id': (r) => {
                const id = r.json('data.reservation_id') ?? r.json('data.id');
                return !!id;
            },
            'reserve → < 3 s':         (r) => r.timings.duration < 3000,
        });

        if (reserveRes.status === 200 || reserveRes.status === 201) {
            reserveSuccesses.add(1);
            reservationId = reserveRes.json('data.reservation_id') ?? reserveRes.json('data.id');
        } else if (reserveRes.status === 409 || reserveRes.status === 422) {
            // Expected under concurrency: capacity exhausted or seat already taken
            reserveConflicts.add(1);
            console.warn(`VU ${__VU} — reserve CONFLICT (${reserveRes.status}): ${reserveRes.body.substring(0, 200)}`);
        } else {
            reserveErrors.add(1);
            console.error(`VU ${__VU} — reserve ERROR (${reserveRes.status}): ${reserveRes.body.substring(0, 200)}`);
        }
    });

    // Only proceed to checkout if reservation succeeded
    if (!reservationId) {
        bookingSuccessRate.add(false);
        return;
    }

    sleep(0.5); // brief pause between reserve and checkout (realistic user behaviour)

    group('checkout', () => {
        const checkoutBody = {
            reservation_id: reservationId,
            customer_name:  customerName,
            email,
            phone,
            payment_mode_id: paymentModeId,
        };

        const t0 = Date.now();
        const checkoutRes = http.post(
            `${BASE_URL}/endpoint/v1/external/booking/checkout`,
            JSON.stringify(checkoutBody),
            { headers: HEADERS, tags: { name: 'POST /booking/checkout' } }
        );
        checkoutTrend.add(Date.now() - t0);

        const checkoutOk = check(checkoutRes, {
            'checkout → 200 or 201':     (r) => r.status === 200 || r.status === 201,
            'checkout → transaction_id': (r) => {
                const txn = r.json('data.transaction_id') ?? r.json('data.id');
                return !!txn;
            },
            'checkout → < 3 s':          (r) => r.timings.duration < 3000,
        });

        if (checkoutOk) {
            checkoutSuccesses.add(1);
            bookingSuccessRate.add(true);

            const transactionId = checkoutRes.json('data.transaction_id') ?? checkoutRes.json('data.id');

            // Step 7 — Confirm booking
            group('confirm', () => {
                const confirmRes = http.get(
                    `${BASE_URL}/endpoint/v1/external/booking/transaction/${transactionId}`,
                    { headers: HEADERS, tags: { name: 'GET /booking/transaction/:id' } }
                );
                check(confirmRes, {
                    'confirm booking → 200':     (r) => r.status === 200,
                    'confirm booking → success': (r) => r.json('success') === true,
                    'confirm booking → < 2 s':   (r) => r.timings.duration < 2000,
                });
                if (confirmRes.status !== 200) {
                    console.error(`VU ${__VU} — confirm FAILED (${confirmRes.status}): ${confirmRes.body.substring(0, 200)}`);
                }
            });
        } else {
            checkoutFailures.add(1);
            bookingSuccessRate.add(false);
            console.error(`VU ${__VU} — checkout FAILED (${checkoutRes.status}): ${checkoutRes.body.substring(0, 200)}`);
        }
    });
}

// ─── Summary report ───────────────────────────────────────────────────────────
export function handleSummary(data) {
    const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
    return {
        [`load-test-customer-concurrency-${timestamp}.html`]: htmlReport(data),
        stdout: textSummary(data, { indent: ' ', enableColors: true }),
    };
}
