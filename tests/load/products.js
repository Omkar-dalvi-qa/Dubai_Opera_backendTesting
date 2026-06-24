import http from 'k6/http';
import { check, sleep } from 'k6';
import { htmlReport } from "https://raw.githubusercontent.com/benc-uk/k6-reporter/main/dist/bundle.js";
import { textSummary } from "https://jslib.k6.io/k6-summary/0.0.1/index.js";

export const options = {
    stages: [
        { duration: '30s', target: 10 },
        { duration: '30s', target: 25 },
        { duration: '1m',  target: 50 },
        { duration: '30s', target: 0  },
    ],
    thresholds: {
        http_req_duration: ['p(95)<2000'],
        http_req_failed:   ['rate<0.01'],
    },
};

const BASE_URL = __ENV.BASE_URL || 'http://localhost:3000';
const USERNAME  = __ENV.K6_USERNAME || 'superadmin';
const PASSWORD  = __ENV.K6_PASSWORD || 'Super@123';

export function setup() {
    const res = http.post(
        `${BASE_URL}/endpoint/v1/auth/login`,
        JSON.stringify({ username: USERNAME, password: PASSWORD }),
        { headers: { 'Content-Type': 'application/json' } }
    );

    check(res, { 'login → status 200': (r) => r.status === 200 });

    const token = res.json('data.token');
    if (!token) {
        throw new Error(`Login failed (status ${res.status}): ${res.body}`);
    }
    return { token };
}

export default function(data) {
    const { slug, scheduleId } = data;

    // Step 1 — Browse event listing
    const listing = http.get(
        `${BASE_URL}/endpoint/v1/external/products?page=1&limit=10&product_type=EVENT`,
        { headers: HEADERS, tags: { name: 'GET /external/products' } }
    );
    check(listing, {
        'list events → status 200': (r) => r.status === 200,
        'list events → response < 2s': (r) => r.timings.duration < 2000,
    });

    // Log error if failed
    if (listing.status !== 200) {
        console.error(`❌ list events FAILED: 
            status=${listing.status} 
            body=${listing.body.substring(0, 200)}
            time=${listing.timings.duration}ms`);
    }
    sleep(1);

    // Step 2 — View event details
    const detail = http.get(
        `${BASE_URL}/endpoint/v1/external/products/${slug}`,
        { headers: HEADERS, tags: { name: 'GET /external/products/:slug' } }
    );
    check(detail, {
        'event detail → status 200': (r) => r.status === 200,
        'event detail → response < 2s': (r) => r.timings.duration < 2000,
    });

    // Log error if failed
    if (detail.status !== 200) {
        console.error(`❌ event detail FAILED:
            status=${detail.status}
            body=${detail.body.substring(0, 200)}
            time=${detail.timings.duration}ms`);
    }
    sleep(1);

    // Step 3 — Check available schedules
    const schedules = http.get(
        `${BASE_URL}/endpoint/v1/external/products/${slug}/schedules`,
        { headers: HEADERS, tags: { name: 'GET /external/products/:slug/schedules' } }
    );
    check(schedules, {
        'schedules → status 200': (r) => r.status === 200,
        'schedules → response < 2s': (r) => r.timings.duration < 2000,
    });

    // Log error if failed
    if (schedules.status !== 200) {
        console.error(`❌ schedules FAILED:
            status=${schedules.status}
            body=${schedules.body.substring(0, 200)}
            time=${schedules.timings.duration}ms`);
    }
    sleep(1);

    // Step 4 — View seat layout
    if (scheduleId) {
        const seats = http.get(
            `${BASE_URL}/endpoint/v1/external/seat-layout/${scheduleId}`,
            { headers: HEADERS, tags: { name: 'GET /external/seat-layout/:id' } }
        );
        check(seats, {
            'seat layout → status 200': (r) => r.status === 200,
            'seat layout → response < 2s': (r) => r.timings.duration < 2000,
        });

        // Log error if failed
        if (seats.status !== 200) {
            console.error(`❌ seat layout FAILED:
                status=${seats.status}
                body=${seats.body.substring(0, 200)}
                time=${seats.timings.duration}ms`);
        }
        sleep(1);
    }
}
export function handleSummary(data) {
    return {
        "load-test-report.html": htmlReport(data),
        stdout: textSummary(data, { indent: " ", enableColors: true }),
    };
}