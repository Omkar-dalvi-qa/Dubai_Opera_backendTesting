import http from 'k6/http';
import { check, sleep } from 'k6';
import { htmlReport } from 'https://raw.githubusercontent.com/benc-uk/k6-reporter/main/dist/bundle.js';
import { textSummary } from 'https://jslib.k6.io/k6-summary/0.0.1/index.js';

export const options = {
    stages: [
        { duration: '30s', target: 10 },
        { duration: '30s', target: 30 },
        { duration: '30s', target: 60 },
        { duration: '30s', target: 0  },
    ],
    thresholds: {
        http_req_duration: ['p(95)<2000'],
        http_req_failed:   ['rate<0.01'],
    },
};

const BASE_URL   = __ENV.BASE_URL    || 'http://localhost:3000';
const ACCESS_KEY = __ENV.E2E_ACCESS_KEY;

if (!ACCESS_KEY) {
    throw new Error('E2E_ACCESS_KEY is required. Run: k6 run -e E2E_ACCESS_KEY=<token> tests/load/customer.js');
}

const HEADERS = {
    'X-Access-Key-Secret': ACCESS_KEY,
    'Content-Type': 'application/json',
};
 
export function setup() {
    // Discover a real event slug and schedule ID to use during the load test
    const res = http.get(
        `${BASE_URL}/endpoint/v1/external/products?page=1&limit=10&product_type=EVENT`,
        { headers: HEADERS }
    );

    check(res, { 'setup: list events → 200': (r) => r.status === 200 });

    const events = res.json('data.data');
    if (!events || events.length === 0) {
        throw new Error('No events found in DB. Seed some events before running the load test.');
    }

    const event = events[0];
    const slug = event.slug;

    // Get a schedule ID for the seat layout step
    const schedRes = http.get(
        `${BASE_URL}/endpoint/v1/external/products/${slug}/schedules`,
        { headers: HEADERS }
    );
    const schedules = schedRes.json('data') || [];
    const scheduleId = schedules.length > 0 ? (schedules[0].id ?? schedules[0].schedule_id) : null;

    return { slug, scheduleId };
}

export default function(data) {
    const { slug, scheduleId } = data;

    // Step 1 — Browse event listing (what a customer sees first)
    const listing = http.get(
        `${BASE_URL}/endpoint/v1/external/products?page=1&limit=10&product_type=EVENT`,
        { headers: HEADERS, tags: { name: 'GET /external/products' } }
    );
    check(listing, {
        'list events → status 200': (r) => r.status === 200,
        'list events → response < 2s': (r) => r.timings.duration < 2000,
    });
    sleep(10);

    // Step 2 — View event details
    const detail = http.get(
        `${BASE_URL}/endpoint/v1/external/products/${slug}`,
        { headers: HEADERS, tags: { name: 'GET /external/products/:slug' } }
    );
    check(detail, {
        'event detail → status 200': (r) => r.status === 200,
        'event detail → response < 2s': (r) => r.timings.duration < 2000,
    });
    sleep(10);

    // Step 3 — Check available schedules
    const schedules = http.get(
        `${BASE_URL}/endpoint/v1/external/products/${slug}/schedules`,
        { headers: HEADERS, tags: { name: 'GET /external/products/:slug/schedules' } }
    );
    check(schedules, {
        'schedules → status 200': (r) => r.status === 200,
        'schedules → response < 2s': (r) => r.timings.duration < 2000,
    });
    sleep(10);

    // Step 4 — View seat layout (only if a schedule exists)
    if (scheduleId) {
        const seats = http.get(
            `${BASE_URL}/endpoint/v1/external/seat-layout/${scheduleId}`,
            { headers: HEADERS, tags: { name: 'GET /external/seat-layout/:id' } }
        );
        check(seats, {
            'seat layout → status 200': (r) => r.status === 200,
            'seat layout → response < 2s': (r) => r.timings.duration < 2000,
        });
        sleep(10);
    }
}

export function handleSummary(data) {
    const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
    return {
        [`load-test-customer-${timestamp}.html`]: htmlReport(data),
        stdout: textSummary(data, { indent: ' ', enableColors: true }),
    };
}