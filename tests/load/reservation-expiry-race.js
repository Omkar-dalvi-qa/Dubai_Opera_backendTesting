/**
 * Reservation Expiry Race Condition — Concurrency Test
 *
 * Scenario: A reservation is created and its expiry is artificially shortened to 35s.
 * All VUs sleep until 3s before expiry, then simultaneously fire checkout requests.
 *
 * This tests whether:
 *   (a) Checkout after expiry is correctly rejected (SECURITY BUG if it succeeds)
 *   (b) Checkout in the last seconds before expiry still works for the winner
 *
 * Expected (correct behaviour):
 *   → VUs that hit checkout while reservation is still valid: at most 1 wins (200/201)
 *   → VUs that hit checkout after expiry: all rejected (404/410/422)
 *   → No checkout ever succeeds on an expired reservation
 *
 * Bug signals:
 *   → Any 200/201 after EXPIRES_AT has passed → SECURITY BUG (expired reservation used)
 *   → 2+ winners at any time → double charge
 *
 * Progression:
 *   CONCURRENT_USERS=1  (smoke — does a single user checkout just before expiry?)
 *   CONCURRENT_USERS=5  (race at the boundary)
 *
 * Prerequisites — run once before each k6 invocation:
 *   source <(npx ts-node scripts/create-expiry-reservation.ts)
 *
 * Run:
 *   k6 run \
 *     -e E2E_ACCESS_KEY=$E2E_ACCESS_KEY \
 *     -e RESERVATION_ID=$RESERVATION_ID \
 *     -e EXPIRES_AT=$EXPIRES_AT \
 *     [-e CONCURRENT_USERS=1] \
 *     tests/load/reservation-expiry-race.js
 */

import http from 'k6/http';
import { check, sleep } from 'k6';
import { Counter, Trend } from 'k6/metrics';
import { htmlReport } from 'https://raw.githubusercontent.com/benc-uk/k6-reporter/main/dist/bundle.js';
import { textSummary } from 'https://jslib.k6.io/k6-summary/0.0.1/index.js';

// ─── Custom metrics ────────────────────────────────────────────────────────────
const winsBeforeExpiry  = new Counter('wins_before_expiry');   // 200/201 before EXPIRES_AT — allowed (max 1)
const winsAfterExpiry   = new Counter('wins_after_expiry');    // 200/201 after  EXPIRES_AT — SECURITY BUG
const rejectedOk        = new Counter('rejected_ok');          // all non-200/201 — correct rejections
const expiryTrend       = new Trend('checkout_expiry_race_ms', true);

// ─── Config ────────────────────────────────────────────────────────────────────
const BASE_URL         = __ENV.BASE_URL         || 'http://localhost:3000';
const ACCESS_KEY       = __ENV.E2E_ACCESS_KEY;
const RESERVATION_ID   = __ENV.RESERVATION_ID;
const EXPIRES_AT_STR   = __ENV.EXPIRES_AT;
const CONCURRENT_USERS = parseInt(__ENV.CONCURRENT_USERS || '1', 10);

if (!ACCESS_KEY)     throw new Error('E2E_ACCESS_KEY is required.');
if (!RESERVATION_ID) throw new Error('RESERVATION_ID is required. Run: source <(npx ts-node scripts/create-expiry-reservation.ts)');
if (!EXPIRES_AT_STR) throw new Error('EXPIRES_AT is required. Run: source <(npx ts-node scripts/create-expiry-reservation.ts)');

const EXPIRES_AT_MS = new Date(EXPIRES_AT_STR).getTime();
if (isNaN(EXPIRES_AT_MS)) throw new Error(`EXPIRES_AT "${EXPIRES_AT_STR}" is not a valid ISO date.`);

const HEADERS = {
    'X-Access-Key-Secret': ACCESS_KEY,
    'Content-Type': 'application/json',
};

// ─── Options ──────────────────────────────────────────────────────────────────
export const options = {
    scenarios: {
        expiry_race: {
            executor: 'shared-iterations',
            vus: CONCURRENT_USERS,
            iterations: CONCURRENT_USERS,
            maxDuration: '5m',
        },
    },
    thresholds: {
        // The security-critical check: 0 checkouts must succeed after expiry
        wins_after_expiry:  ['count==0'],
        // At most 1 checkout can succeed overall (the first valid checkout)
        wins_before_expiry: ['count<=1'],
        checkout_expiry_race_ms: ['p(95)<3000'],
    },
};

// ─── Setup ─────────────────────────────────────────────────────────────────────
export function setup() {
    // Verify the reservation exists and get a payment mode
    const modesRes      = http.get(`${BASE_URL}/endpoint/v1/external/master/payment-modes`, { headers: HEADERS });
    const modes         = (modesRes.status === 200 ? modesRes.json('data') : null) || [];
    const paymentModeId = modes.length > 0 ? modes[0].id : null;
    if (!paymentModeId) throw new Error('No payment modes available.');

    const msUntilExpiry = EXPIRES_AT_MS - Date.now();
    const msUntilRace   = msUntilExpiry - 3000; // fire 3s before expiry

    console.log(
        `Reservation: ${RESERVATION_ID}\n` +
        `Expires at:  ${EXPIRES_AT_STR}\n` +
        `Time until expiry: ${(msUntilExpiry / 1000).toFixed(1)}s\n` +
        `VUs will fire at:  ${(msUntilRace   / 1000).toFixed(1)}s from now (3s before expiry)\n` +
        `Concurrent users:  ${CONCURRENT_USERS}`
    );

    if (msUntilExpiry <= 3000) {
        throw new Error(
            `Reservation has already expired (or expires in < 3s). ` +
            `Re-run: source <(npx ts-node scripts/create-expiry-reservation.ts)`
        );
    }

    return { reservationId: RESERVATION_ID, paymentModeId, fireAtMs: EXPIRES_AT_MS - 3000 };
}

// ─── Default function — VU waits until 3s before expiry then attempts checkout ─
export default function (data) {
    const { reservationId, paymentModeId, fireAtMs } = data;

    // All VUs synchronise to fire at the same millisecond window
    const msToWait = fireAtMs - Date.now();
    if (msToWait > 0) {
        sleep(msToWait / 1000);
    }

    const body = JSON.stringify({
        reservation_id:  reservationId,
        customer_name:   `Expiry Race VU${__VU}`,
        email:           `expiry-vu${__VU}-${Date.now()}@test.nuvio.io`,
        phone:           `+9715${String(__VU).padStart(8, '0')}`,
        payment_mode_id: paymentModeId,
    });

    const sentAt = Date.now();
    const res = http.post(
        `${BASE_URL}/endpoint/v1/external/booking/checkout`,
        body,
        {
            headers: HEADERS,
            tags: { name: 'POST /booking/checkout (expiry-race)' },
            responseCallback: http.expectedStatuses(200, 201, 404, 409, 410, 422, 500),
        }
    );
    const dur         = Date.now() - sentAt;
    const receivedAt  = Date.now();

    expiryTrend.add(dur);
    check(res, { 'checkout → response < 3s': () => dur < 3000 });

    const won      = res.status === 200 || res.status === 201;
    const expired  = receivedAt > EXPIRES_AT_MS; // response arrived after expiry

    if (won && !expired) {
        winsBeforeExpiry.add(1);
        console.log(`VU${__VU} WON checkout ${res.status} — reservation was still valid (${dur}ms)`);
    } else if (won && expired) {
        winsAfterExpiry.add(1);
        console.error(`VU${__VU} SECURITY BUG — checkout ${res.status} but reservation expired at ${EXPIRES_AT_STR}!`);
    } else {
        rejectedOk.add(1);
        const timing = expired ? 'after expiry' : 'before expiry (lost race)';
        console.log(`VU${__VU} rejected ${res.status} ${timing}: ${res.body.substring(0, 80)}`);
    }
}

// ─── Summary ──────────────────────────────────────────────────────────────────
export function handleSummary(data) {
    const beforeWins  = data.metrics.wins_before_expiry?.values?.count  ?? 0;
    const afterWins   = data.metrics.wins_after_expiry?.values?.count   ?? 0;
    const rejected    = data.metrics.rejected_ok?.values?.count         ?? 0;
    const concurrent  = parseInt(__ENV.CONCURRENT_USERS || '1', 10);

    let verdict = '';
    let detail  = '';

    if (afterWins > 0) {
        verdict = `SECURITY BUG — ${afterWins} checkout(s) succeeded on an EXPIRED reservation!`;
        detail  = 'Expired reservation was usable. This is a real security issue.';
    } else if (beforeWins > 1) {
        verdict = `BUG — ${beforeWins} checkouts succeeded for the same reservation → DOUBLE CHARGE`;
        detail  = 'Reservation was charged multiple times.';
    } else if (beforeWins === 1) {
        verdict = `PASS — 1 checkout succeeded (valid window), ${concurrent - 1} rejected → NO security issue`;
        detail  = 'Exactly 1 winner before expiry, 0 after. Expiry enforcement is correct.';
    } else {
        verdict = `FAIL — 0 checkouts succeeded (reservation may have expired before VUs fired)`;
        detail  = 'Try increasing EXPIRY_SECS in the setup script (default: 35).';
    }

    console.log(
        `\n${'='.repeat(62)}\n` +
        `EXPIRY RACE RESULT: ${verdict}\n` +
        `${detail}\n` +
        `Wins before expiry: ${beforeWins} | After expiry: ${afterWins} | Rejected: ${rejected}\n` +
        `${'='.repeat(62)}\n`
    );

    const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
    return {
        [`load-test-expiry-race-${timestamp}.html`]: htmlReport(data),
        stdout: textSummary(data, { indent: ' ', enableColors: true }),
    };
}
