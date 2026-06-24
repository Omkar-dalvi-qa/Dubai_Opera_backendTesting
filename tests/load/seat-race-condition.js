/**
 * Seat Race Condition — Concurrency Test
 *
 * Scenario: 50 VUs all try to reserve the EXACT SAME seat simultaneously.
 *
 * Expected (correct behaviour):
 *   → Exactly 1 VU gets 200/201 (reservation created)
 *   → All other VUs get 409 (conflict — seat already reserved/booked)
 *
 * Bug signals (test will fail if any of these occur):
 *   → 2+ VUs get 200/201 (double booking)
 *   → Seat shows as AVAILABLE after booking
 *   → Winner count is 0 (seat was permanently blocked by the load)
 *
 * Run:
 *   k6 run \
 *     -e E2E_ACCESS_KEY=<token> \
 *     [-e BASE_URL=http://localhost:3000] \
 *     [-e CONCURRENT_USERS=50] \
 *     tests/load/seat-race-condition.js
 */

import http from 'k6/http';
import { check, sleep } from 'k6';
import { Counter, Rate, Trend } from 'k6/metrics';
import { htmlReport } from 'https://raw.githubusercontent.com/benc-uk/k6-reporter/main/dist/bundle.js';
import { textSummary } from 'https://jslib.k6.io/k6-summary/0.0.1/index.js';

// ─── Custom metrics ────────────────────────────────────────────────────────────
// The only metric that matters for double-booking detection is race_wins.
// Exactly 1 must win. Every other VU was rejected (by app-level 409, DB rollback 5xx,
// or any other mechanism) — all of those mean no double booking occurred.
const raceWins      = new Counter('race_wins');       // must be exactly 1
const raceRejected  = new Counter('race_rejected');   // all non-win responses (409, 5xx, etc.)
const raceRejectBy409 = new Counter('race_reject_409'); // clean app-level 409 (ideal)
const raceRejectBy5xx = new Counter('race_reject_5xx'); // DB-level rollback (works but ugly UX)

const reserveTrend  = new Trend('reserve_race_ms', true);

// ─── Config ────────────────────────────────────────────────────────────────────
const BASE_URL         = __ENV.BASE_URL         || 'http://localhost:3000';
const ACCESS_KEY       = __ENV.E2E_ACCESS_KEY;
const CONCURRENT_USERS = parseInt(__ENV.CONCURRENT_USERS || '50', 10);

if (!ACCESS_KEY) {
    throw new Error(
        'E2E_ACCESS_KEY is required.\n' +
        'Run: k6 run -e E2E_ACCESS_KEY=<token> tests/load/seat-race-condition.js'
    );
}

const HEADERS = {
    'X-Access-Key-Secret': ACCESS_KEY,
    'Content-Type': 'application/json',
};

// ─── Options ──────────────────────────────────────────────────────────────────
export const options = {
    scenarios: {
        // All VUs start simultaneously and each fires exactly one reserve attempt
        seat_race: {
            executor: 'shared-iterations',
            vus: CONCURRENT_USERS,
            iterations: CONCURRENT_USERS,  // 1 iteration per VU — pure race
            maxDuration: '2m',
        },
    },
    thresholds: {
        // THE key double-booking check: exactly 1 VU must win
        // 0 wins = seat was blocked before race / all errored (setup issue)
        // >1 wins = DOUBLE BOOKING BUG
        race_wins: ['count==1'],
        // Every reserve call must respond within 3s even under full concurrency
        reserve_race_ms: ['p(95)<3000'],
    },
};

// ─── Setup — discover the target seat and event details ───────────────────────
export function setup() {
    // 1. Find an event accessible to this distributor
    const productsRes = http.get(
        `${BASE_URL}/endpoint/v1/external/products?page=1&limit=20&product_type=EVENT`,
        { headers: HEADERS }
    );
    check(productsRes, { 'setup: products → 200': (r) => r.status === 200 });
    const events = productsRes.json('data.data') || [];
    if (events.length === 0) throw new Error('No events found. Seed events first.');

    // 2. Find an event that has schedules; also capture priced ticket class IDs from the schedule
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

        // tickets[] on the first schedule lists class IDs that have pricing configured
        const tickets = schedules[0].tickets || [];
        pricedClassIds = new Set(tickets.map((t) => t.class_id));
        break;
    }
    if (!scheduleId) throw new Error('No event with schedules found. Seed schedules first.');
    console.log('Priced ticket class IDs:', JSON.stringify([...pricedClassIds]));

    // 3. Fetch seat layout — must be a seat-booking event
    const seatLayoutRes = http.get(
        `${BASE_URL}/endpoint/v1/external/seat-layout/${scheduleId}`,
        { headers: HEADERS }
    );
    if (seatLayoutRes.status !== 200) {
        throw new Error(`Seat layout not available for schedule ${scheduleId} (status ${seatLayoutRes.status}). Use a seat-booking event.`);
    }

    const layoutData   = seatLayoutRes.json('data') || {};
    const allSeats     = layoutData.seats || [];

    // seats.status never changes during reserve/hold — occupancy lives in reservation_item.
    // We must probe each candidate seat with a real reserve attempt and immediately release it
    // to find one that is genuinely free right now. This prevents "FAIL — 0 winners" caused
    // by a still-active hold from a previous test run.
    const candidates = allSeats.filter(
        (s) => s.status === 'AVAILABLE' && s.seat_id && pricedClassIds.has(s.ticket_class_id)
    );

    if (candidates.length === 0) {
        throw new Error(`No AVAILABLE seats with priced ticket classes for schedule ${scheduleId}.`);
    }
    if (candidates.length < CONCURRENT_USERS) {
        console.warn(
            `Only ${candidates.length} priced AVAILABLE seats — fewer than ${CONCURRENT_USERS} VUs. ` +
            `Some VUs will get 409 due to seat exhaustion, not just the race loser.`
        );
    }

    // Probe candidates until we find one with no active hold
    let targetSeatId = null;
    let targetName   = null;

    for (const seat of candidates) {
        const probeBody = JSON.stringify({
            customer_name: 'Setup Probe',
            email:         `setup-probe-${Date.now()}@test.nuvio.io`,
            phone:         '+971500000000',
            items: [{ product_id: productId, schedule_id: scheduleId, seat_id: seat.seat_id }],
        });
        const probeRes = http.post(
            `${BASE_URL}/endpoint/v1/external/booking/reserve`,
            probeBody,
            { headers: HEADERS, tags: { name: 'POST /booking/reserve (setup-probe)' } }
        );

        if (probeRes.status === 200 || probeRes.status === 201) {
            // Seat is free — release the probe reservation immediately so the race starts clean
            const reservationId = probeRes.json('data.reservation_id') || probeRes.json('data.id');
            if (reservationId) {
                http.post(
                    `${BASE_URL}/endpoint/v1/external/booking/reservations/release`,
                    JSON.stringify({ reservation_id: reservationId }),
                    { headers: HEADERS, tags: { name: 'POST /booking/reservations/release (setup-probe)' } }
                );
            }
            targetSeatId = seat.seat_id;
            targetName   = seat.name || seat.seat_id;
            console.log(`Setup probe found free seat: "${targetName}" (${targetSeatId})`);
            break;
        }
        // 409 = still held from a previous run — skip this seat and try the next one
        console.warn(`Setup probe: seat "${seat.name}" is held (${probeRes.status}), trying next...`);
    }

    if (!targetSeatId) {
        throw new Error(
            `All ${candidates.length} candidate seats are currently on hold. ` +
            `Wait ~10 minutes for reservations to expire, then re-run.`
        );
    }

    console.log(
        `Race target — slug=${slug} productId=${productId} scheduleId=${scheduleId} ` +
        `seat="${targetName}" (${targetSeatId}) | concurrent=${CONCURRENT_USERS}`
    );

    return { productId, scheduleId, targetSeatId, targetName, slug };
}

// ─── Default function — every VU tries to book the same seat ──────────────────
export default function (data) {
    const { productId, scheduleId, targetSeatId, targetName } = data;

    const body = JSON.stringify({
        customer_name: `Race VU${__VU}`,
        email:         `race-vu${__VU}-${Date.now()}@test.nuvio.io`,
        phone:         `+9715${String(__VU).padStart(8, '0')}`,
        items: [{
            product_id:  productId,
            schedule_id: scheduleId,
            seat_id:     targetSeatId,   // ← every single VU targets the exact same seat
        }],
    });

    const t0  = Date.now();
    const res = http.post(
        `${BASE_URL}/endpoint/v1/external/booking/reserve`,
        body,
        {
            headers: HEADERS,
            tags: { name: 'POST /booking/reserve (race)' },
            // 409/422 = app-level rejection; 500 = DB transaction rolled back under concurrency.
            // All three are expected outcomes — only true network errors should count as failed.
            responseCallback: http.expectedStatuses(200, 201, 409, 422, 500),
        }
    );
    const dur = Date.now() - t0;
    reserveTrend.add(dur);

    const won = res.status === 200 || res.status === 201;

    check(res, { 'reserve → response < 3s': () => dur < 3000 });

    if (won) {
        raceWins.add(1);
        console.log(`VU${__VU} WON the race for seat "${targetName}" — ${res.status} (${dur}ms)`);
    } else {
        // Any rejection prevents double booking — log what mechanism fired
        raceRejected.add(1);
        if (res.status === 409 || res.status === 422) {
            raceRejectBy409.add(1);
        } else if (res.status >= 500) {
            raceRejectBy5xx.add(1);
            console.warn(`VU${__VU} DB-level rejection ${res.status}: ${res.body.substring(0, 100)}`);
        } else {
            console.warn(`VU${__VU} rejected with ${res.status}: ${res.body.substring(0, 100)}`);
        }
    }
}

// ─── Teardown — verify seat is locked by attempting to re-reserve it ──────────
// NOTE: seats.status in the seats table never changes during reserve/hold.
// Occupancy is tracked in reservation_item (seat_status=HOLD, seat_release_time).
// The correct proof of locking is: a second reserve attempt for the same seat must fail.
export function teardown(data) {
    const { productId, scheduleId, targetSeatId, targetName } = data;

    sleep(1); // allow any in-flight DB writes to settle

    // Attempt to reserve the race seat again — must be rejected (409) if the race winner holds it
    const body = JSON.stringify({
        customer_name: 'Teardown Verify',
        email:         `teardown-${Date.now()}@test.nuvio.io`,
        phone:         '+971500000099',
        items: [{
            product_id:  productId,
            schedule_id: scheduleId,
            seat_id:     targetSeatId,
        }],
    });

    const res = http.post(
        `${BASE_URL}/endpoint/v1/external/booking/reserve`,
        body,
        {
            headers: HEADERS,
            tags: { name: 'POST /booking/reserve (teardown-verify)' },
            // 409 is the expected/correct response here — not a failure
            responseCallback: http.expectedStatuses(200, 201, 409, 422),
        }
    );

    const isLocked  = res.status === 409 || res.status === 422;
    const isLeaked  = res.status === 200 || res.status === 201;

    check(res, {
        'post-race: re-reserve rejected (seat is locked)': () => isLocked,
        'post-race: seat not double-booked (no 2xx on retry)': () => !isLeaked,
    });

    if (isLocked) {
        console.log(`Teardown PASS: seat "${targetName}" is locked — re-reserve returned ${res.status}`);
    } else if (isLeaked) {
        console.error(`BUG: seat "${targetName}" was re-reserved after the race (${res.status}) — lock did not hold!`);
    } else {
        console.warn(`Teardown: unexpected status ${res.status} on re-reserve: ${res.body.substring(0, 150)}`);
    }
}

// ─── Summary ──────────────────────────────────────────────────────────────────
export function handleSummary(data) {
    const winsCount = data.metrics.race_wins?.values?.count ?? 0;

    const concurrent   = parseInt(__ENV.CONCURRENT_USERS || '50', 10);
    const rejectedCount = data.metrics.race_rejected?.values?.count ?? 0;
    const by409  = data.metrics.race_reject_409?.values?.count ?? 0;
    const by5xx  = data.metrics.race_reject_5xx?.values?.count ?? 0;
    const byOther = rejectedCount - by409 - by5xx;

    let raceVerdict = '';
    if (winsCount === 0)  raceVerdict = `FAIL — 0/${concurrent} won (seat was already held before race — re-run)`;
    if (winsCount === 1)  raceVerdict = `PASS — 1/${concurrent} won, ${concurrent - 1} rejected → NO double booking`;
    if (winsCount > 1)    raceVerdict = `BUG  — ${winsCount}/${concurrent} got 200 for the SAME seat → DOUBLE BOOKING CONFIRMED`;

    const rejectionBreakdown = `(409: ${by409} | 5xx: ${by5xx} | other: ${byOther})`;

    console.log(`\n${'='.repeat(60)}\nRACE RESULT: ${raceVerdict}\nRejection breakdown ${rejectionBreakdown}\n${'='.repeat(60)}\n`);

    const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
    return {
        [`load-test-seat-race-${timestamp}.html`]: htmlReport(data),
        stdout: textSummary(data, { indent: ' ', enableColors: true }),
    };
}
