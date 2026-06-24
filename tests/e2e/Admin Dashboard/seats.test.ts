import { describe, it, expect, beforeAll } from 'vitest';
import { ApiClient, createApiClient } from '../helpers/api-client';

const BASE = '/endpoint/v1/dashboard/seats';

// Source folder: event-seats (URL is /seats, folder is event-seats)
//
// Auth: verifyUserToken on /summary, /sync-from-layout, /sync-world-from-layout, /world-viewport, /
// Public (no auth): /public/* equivalents — same validators + controllers
//
// listEventSeatsQuerySchema (GET /):
//   eventId: positive int REQUIRED
//   rowStart, rowEnd, colStart, colEnd: integer min(0) ALL REQUIRED
//   CROSS-FIELD validator:
//     rowEnd >= rowStart   (else 400)
//     colEnd >= colStart   (else 400)
//     (rowEnd-rowStart+1)*(colEnd-colStart+1) <= 5000   MAX_CELLS (else 400)
//
// eventSeatSummaryQuerySchema (GET /summary, GET /public/summary):
//   eventId: positive int REQUIRED
//
// syncEventSeatsFromLayoutBodySchema (POST /sync-from-layout, POST /public/sync-from-layout):
//   eventId: positive int REQUIRED
//   layoutId: positive int REQUIRED
//   mode: 'replace_all' | 'insert_only'  default 'insert_only'; stripUnknown
//
// syncWorldPositionsFromLayoutBodySchema (POST /sync-world-from-layout, POST /public/sync-world-from-layout):
//   eventId: positive int REQUIRED
//   layoutId: positive int REQUIRED
//   stripUnknown
//
// listEventSeatsWorldViewportQuerySchema (GET /world-viewport, GET /public/world-viewport):
//   eventId: positive int REQUIRED
//   minX, maxX, minY, maxY: Joi.number() REQUIRED (can be negative/decimal, NOT integer)
//   CROSS-FIELD validator:
//     maxX >= minX   (else 400)
//     maxY >= minY   (else 400)
//     span <= 1e12   (else 400)

// ─────────────────────────────────────────────────────────────────────────────
// TC-SEAT-001: GET /dashboard/seats
// ─────────────────────────────────────────────────────────────────────────────
describe('TC-SEAT-001: GET /dashboard/seats', () => {
  let api: ApiClient;
  let token: string;

  beforeAll(() => {
    api = createApiClient();
    token = process.env.E2E_ADMIN_JWT ?? '';
  });

  // ── Valid / Invalid ────────────────────────────────────────────────────────

  it('valid all params — returns 200 or 500', async () => {
    const res = await api
      .get(`${BASE}?eventId=1&rowStart=0&rowEnd=9&colStart=0&colEnd=9`)
      .set('Authorization', `Bearer ${token}`);
    expect([200, 500]).toContain(res.status);
  });

  it('rowStart=rowEnd=colStart=colEnd=0 — single cell (1 seat), returns 200 or 500', async () => {
    const res = await api
      .get(`${BASE}?eventId=1&rowStart=0&rowEnd=0&colStart=0&colEnd=0`)
      .set('Authorization', `Bearer ${token}`);
    expect([200, 500]).toContain(res.status);
  });

  it('exactly 5000 cells — max boundary (100×50), returns 200 or 500', async () => {
    const res = await api
      .get(`${BASE}?eventId=1&rowStart=0&rowEnd=99&colStart=0&colEnd=49`)
      .set('Authorization', `Bearer ${token}`);
    expect([200, 500]).toContain(res.status);
  });

  it('missing eventId — returns 400 (required)', async () => {
    const res = await api
      .get(`${BASE}?rowStart=0&rowEnd=9&colStart=0&colEnd=9`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  it('eventId=0 — not positive, returns 400', async () => {
    const res = await api
      .get(`${BASE}?eventId=0&rowStart=0&rowEnd=9&colStart=0&colEnd=9`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  it('missing rowStart — returns 400 (required)', async () => {
    const res = await api
      .get(`${BASE}?eventId=1&rowEnd=9&colStart=0&colEnd=9`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  it('missing rowEnd — returns 400 (required)', async () => {
    const res = await api
      .get(`${BASE}?eventId=1&rowStart=0&colStart=0&colEnd=9`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  it('missing colStart — returns 400 (required)', async () => {
    const res = await api
      .get(`${BASE}?eventId=1&rowStart=0&rowEnd=9&colEnd=9`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  it('missing colEnd — returns 400 (required)', async () => {
    const res = await api
      .get(`${BASE}?eventId=1&rowStart=0&rowEnd=9&colStart=0`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  it('rowStart=-1 — below min(0), returns 400', async () => {
    const res = await api
      .get(`${BASE}?eventId=1&rowStart=-1&rowEnd=9&colStart=0&colEnd=9`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  it('rowEnd < rowStart — cross-field validation fails, returns 400', async () => {
    const res = await api
      .get(`${BASE}?eventId=1&rowStart=10&rowEnd=5&colStart=0&colEnd=9`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  it('colEnd < colStart — cross-field validation fails, returns 400', async () => {
    const res = await api
      .get(`${BASE}?eventId=1&rowStart=0&rowEnd=9&colStart=10&colEnd=5`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  it('5001 cells (101×50) — exceeds MAX_CELLS=5000, returns 400', async () => {
    const res = await api
      .get(`${BASE}?eventId=1&rowStart=0&rowEnd=100&colStart=0&colEnd=49`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  it('rowStart=abc — not an integer, returns 400', async () => {
    const res = await api
      .get(`${BASE}?eventId=1&rowStart=abc&rowEnd=9&colStart=0&colEnd=9`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  it('no token — returns 401', async () => {
    const res = await api.get(`${BASE}?eventId=1&rowStart=0&rowEnd=9&colStart=0&colEnd=9`);
    expect(res.status).toBe(401);
  });

  // ── SQL Injection ──────────────────────────────────────────────────────────

  it('SQL injection in eventId — rejected by Joi number, returns 400', async () => {
    const res = await api
      .get(`${BASE}?eventId=1%3BDROP&rowStart=0&rowEnd=9&colStart=0&colEnd=9`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  it('SQL injection in rowStart — rejected by Joi integer, returns 400', async () => {
    const res = await api
      .get(`${BASE}?eventId=1&rowStart=0%3BDROP&rowEnd=9&colStart=0&colEnd=9`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  // ── Business Logic ─────────────────────────────────────────────────────────

  it('rowStart=rowEnd — valid (range of 1 row)', async () => {
    const res = await api
      .get(`${BASE}?eventId=1&rowStart=5&rowEnd=5&colStart=0&colEnd=9`)
      .set('Authorization', `Bearer ${token}`);
    expect([200, 500]).toContain(res.status);
  });

  it('MAX_CELLS boundary: 5000 valid, 5001 invalid', async () => {
    const valid = await api
      .get(`${BASE}?eventId=1&rowStart=0&rowEnd=99&colStart=0&colEnd=49`)
      .set('Authorization', `Bearer ${token}`);
    expect([200, 500]).toContain(valid.status);

    const invalid = await api
      .get(`${BASE}?eventId=1&rowStart=0&rowEnd=100&colStart=0&colEnd=49`)
      .set('Authorization', `Bearer ${token}`);
    expect(invalid.status).toBe(400);
  });

  it('rowStart=0 (min boundary) — min(0) allows zero', async () => {
    const res = await api
      .get(`${BASE}?eventId=1&rowStart=0&rowEnd=0&colStart=0&colEnd=0`)
      .set('Authorization', `Bearer ${token}`);
    expect([200, 500]).toContain(res.status);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// TC-SEAT-002: GET /dashboard/seats/summary
// ─────────────────────────────────────────────────────────────────────────────
describe('TC-SEAT-002: GET /dashboard/seats/summary', () => {
  let api: ApiClient;
  let token: string;

  const ROUTE = `${BASE}/summary`;

  beforeAll(() => {
    api = createApiClient();
    token = process.env.E2E_ADMIN_JWT ?? '';
  });

  it('valid eventId — returns 200 or 500', async () => {
    const res = await api.get(`${ROUTE}?eventId=1`).set('Authorization', `Bearer ${token}`);
    expect([200, 500]).toContain(res.status);
  });

  it('missing eventId — returns 400 (required)', async () => {
    const res = await api.get(ROUTE).set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  it('eventId=0 — not positive, returns 400', async () => {
    const res = await api.get(`${ROUTE}?eventId=0`).set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  it('eventId=abc — not a number, returns 400', async () => {
    const res = await api.get(`${ROUTE}?eventId=abc`).set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  it('no token — returns 401', async () => {
    const res = await api.get(`${ROUTE}?eventId=1`);
    expect(res.status).toBe(401);
  });

  it('SQL injection in eventId — rejected by Joi number, returns 400', async () => {
    const res = await api.get(`${ROUTE}?eventId=1%3BDROP`).set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// TC-SEAT-003: POST /dashboard/seats/sync-from-layout
// ─────────────────────────────────────────────────────────────────────────────
describe('TC-SEAT-003: POST /dashboard/seats/sync-from-layout', () => {
  let api: ApiClient;
  let token: string;

  const ROUTE = `${BASE}/sync-from-layout`;

  // syncEventSeatsFromLayoutBodySchema:
  //   eventId: positive int REQUIRED
  //   layoutId: positive int REQUIRED
  //   mode: 'replace_all' | 'insert_only' — default 'insert_only'; stripUnknown

  beforeAll(() => {
    api = createApiClient();
    token = process.env.E2E_ADMIN_JWT ?? '';
  });

  it('valid eventId + layoutId — returns 200 or 500', async () => {
    const res = await api
      .post(ROUTE, { eventId: 1, layoutId: 1 })
      .set('Authorization', `Bearer ${token}`);
    expect([200, 500]).toContain(res.status);
  });

  it('mode="replace_all" — valid enum, returns 200 or 500', async () => {
    const res = await api
      .post(ROUTE, { eventId: 1, layoutId: 1, mode: 'replace_all' })
      .set('Authorization', `Bearer ${token}`);
    expect([200, 500]).toContain(res.status);
  });

  it('mode="insert_only" — valid enum (default), returns 200 or 500', async () => {
    const res = await api
      .post(ROUTE, { eventId: 1, layoutId: 1, mode: 'insert_only' })
      .set('Authorization', `Bearer ${token}`);
    expect([200, 500]).toContain(res.status);
  });

  it('mode omitted — defaults to "insert_only", returns 200 or 500', async () => {
    const res = await api
      .post(ROUTE, { eventId: 1, layoutId: 1 })
      .set('Authorization', `Bearer ${token}`);
    expect([200, 500]).toContain(res.status);
  });

  it('missing eventId — returns 400 (required)', async () => {
    const res = await api.post(ROUTE, { layoutId: 1 }).set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  it('missing layoutId — returns 400 (required)', async () => {
    const res = await api.post(ROUTE, { eventId: 1 }).set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  it('eventId=0 — not positive, returns 400', async () => {
    const res = await api.post(ROUTE, { eventId: 0, layoutId: 1 }).set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  it('layoutId=0 — not positive, returns 400', async () => {
    const res = await api.post(ROUTE, { eventId: 1, layoutId: 0 }).set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  it('mode="REPLACE_ALL" — case-sensitive enum, returns 400', async () => {
    const res = await api
      .post(ROUTE, { eventId: 1, layoutId: 1, mode: 'REPLACE_ALL' })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  it('mode="invalid" — not in enum, returns 400', async () => {
    const res = await api
      .post(ROUTE, { eventId: 1, layoutId: 1, mode: 'invalid' })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  it('no token — returns 401', async () => {
    const res = await api.post(ROUTE, { eventId: 1, layoutId: 1 });
    expect(res.status).toBe(401);
  });

  it('SQL injection in eventId — rejected by Joi number, returns 400', async () => {
    const res = await api
      .post(ROUTE, { eventId: `'; DROP TABLE; --`, layoutId: 1 })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  it('unknown fields stripped by stripUnknown — extra field ignored, returns 200 or 500', async () => {
    const res = await api
      .post(ROUTE, { eventId: 1, layoutId: 1, extra: 'stripped' })
      .set('Authorization', `Bearer ${token}`);
    expect([200, 500]).toContain(res.status);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// TC-SEAT-004: POST /dashboard/seats/sync-world-from-layout
// ─────────────────────────────────────────────────────────────────────────────
describe('TC-SEAT-004: POST /dashboard/seats/sync-world-from-layout', () => {
  let api: ApiClient;
  let token: string;

  const ROUTE = `${BASE}/sync-world-from-layout`;

  // syncWorldPositionsFromLayoutBodySchema: eventId + layoutId REQUIRED; stripUnknown
  // No mode field (unlike sync-from-layout)

  beforeAll(() => {
    api = createApiClient();
    token = process.env.E2E_ADMIN_JWT ?? '';
  });

  it('valid eventId + layoutId — returns 200 or 500', async () => {
    const res = await api
      .post(ROUTE, { eventId: 1, layoutId: 1 })
      .set('Authorization', `Bearer ${token}`);
    expect([200, 500]).toContain(res.status);
  });

  it('missing eventId — returns 400 (required)', async () => {
    const res = await api.post(ROUTE, { layoutId: 1 }).set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  it('missing layoutId — returns 400 (required)', async () => {
    const res = await api.post(ROUTE, { eventId: 1 }).set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  it('eventId=0 — not positive, returns 400', async () => {
    const res = await api.post(ROUTE, { eventId: 0, layoutId: 1 }).set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  it('layoutId=-1 — negative, returns 400', async () => {
    const res = await api.post(ROUTE, { eventId: 1, layoutId: -1 }).set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  it('no token — returns 401', async () => {
    const res = await api.post(ROUTE, { eventId: 1, layoutId: 1 });
    expect(res.status).toBe(401);
  });

  it('SQL injection in layoutId — rejected by Joi number, returns 400', async () => {
    const res = await api
      .post(ROUTE, { eventId: 1, layoutId: `'; DROP TABLE; --` })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  it('unknown fields stripped — no mode field in this schema', async () => {
    const res = await api
      .post(ROUTE, { eventId: 1, layoutId: 1, mode: 'replace_all' })
      .set('Authorization', `Bearer ${token}`);
    expect([200, 500]).toContain(res.status);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// TC-SEAT-005: GET /dashboard/seats/world-viewport
// ─────────────────────────────────────────────────────────────────────────────
describe('TC-SEAT-005: GET /dashboard/seats/world-viewport', () => {
  let api: ApiClient;
  let token: string;

  const ROUTE = `${BASE}/world-viewport`;

  // listEventSeatsWorldViewportQuerySchema:
  //   eventId: positive int REQUIRED
  //   minX, maxX, minY, maxY: Joi.number() REQUIRED (NOT integer! can be decimal/negative)
  //   CROSS-FIELD: maxX >= minX, maxY >= minY, span <= 1e12

  beforeAll(() => {
    api = createApiClient();
    token = process.env.E2E_ADMIN_JWT ?? '';
  });

  it('valid viewport — returns 200 or 500', async () => {
    const res = await api
      .get(`${ROUTE}?eventId=1&minX=0&maxX=100&minY=0&maxY=100`)
      .set('Authorization', `Bearer ${token}`);
    expect([200, 500]).toContain(res.status);
  });

  it('negative world coordinates — Joi.number() accepts negatives, returns 200 or 500', async () => {
    const res = await api
      .get(`${ROUTE}?eventId=1&minX=-500&maxX=500&minY=-300&maxY=300`)
      .set('Authorization', `Bearer ${token}`);
    expect([200, 500]).toContain(res.status);
  });

  it('decimal coordinates — Joi.number() accepts decimals (NOT integer), returns 200 or 500', async () => {
    const res = await api
      .get(`${ROUTE}?eventId=1&minX=10.5&maxX=20.5&minY=5.5&maxY=15.5`)
      .set('Authorization', `Bearer ${token}`);
    expect([200, 500]).toContain(res.status);
  });

  it('minX=maxX — same point (span uses max(dx,1)=1), returns 200 or 500', async () => {
    const res = await api
      .get(`${ROUTE}?eventId=1&minX=50&maxX=50&minY=0&maxY=100`)
      .set('Authorization', `Bearer ${token}`);
    expect([200, 500]).toContain(res.status);
  });

  it('missing eventId — returns 400', async () => {
    const res = await api
      .get(`${ROUTE}?minX=0&maxX=100&minY=0&maxY=100`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  it('eventId=0 — not positive, returns 400', async () => {
    const res = await api
      .get(`${ROUTE}?eventId=0&minX=0&maxX=100&minY=0&maxY=100`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  it('missing minX — returns 400', async () => {
    const res = await api
      .get(`${ROUTE}?eventId=1&maxX=100&minY=0&maxY=100`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  it('missing maxX — returns 400', async () => {
    const res = await api
      .get(`${ROUTE}?eventId=1&minX=0&minY=0&maxY=100`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  it('maxX < minX — cross-field fails, returns 400', async () => {
    const res = await api
      .get(`${ROUTE}?eventId=1&minX=100&maxX=50&minY=0&maxY=100`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  it('maxY < minY — cross-field fails, returns 400', async () => {
    const res = await api
      .get(`${ROUTE}?eventId=1&minX=0&maxX=100&minY=100&maxY=50`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  it('span > 1e12 — too large, returns 400', async () => {
    const res = await api
      .get(`${ROUTE}?eventId=1&minX=0&maxX=1000000&minY=0&maxY=1000000000`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  it('minX=abc — not a number, returns 400', async () => {
    const res = await api
      .get(`${ROUTE}?eventId=1&minX=abc&maxX=100&minY=0&maxY=100`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  it('no token — returns 401', async () => {
    const res = await api.get(`${ROUTE}?eventId=1&minX=0&maxX=100&minY=0&maxY=100`);
    expect(res.status).toBe(401);
  });

  it('SQL injection in eventId — rejected by Joi number, returns 400', async () => {
    const res = await api
      .get(`${ROUTE}?eventId=1%3BDROP&minX=0&maxX=100&minY=0&maxY=100`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  it('world coordinates are Joi.number() NOT integer — decimal values valid', async () => {
    const res = await api
      .get(`${ROUTE}?eventId=1&minX=0.1&maxX=99.9&minY=0.1&maxY=99.9`)
      .set('Authorization', `Bearer ${token}`);
    expect([200, 500]).toContain(res.status);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// TC-SEAT-006: GET /dashboard/seats/public/summary  (PUBLIC — no auth)
// ─────────────────────────────────────────────────────────────────────────────
describe('TC-SEAT-006: GET /dashboard/seats/public/summary', () => {
  let api: ApiClient;
  let token: string;

  const ROUTE = `${BASE}/public/summary`;

  // Same eventSeatSummaryQuerySchema as /summary but NO verifyUserToken

  beforeAll(() => {
    api = createApiClient();
    token = process.env.E2E_ADMIN_JWT ?? '';
  });

  it('valid eventId — returns 200 or 500', async () => {
    const res = await api.get(`${ROUTE}?eventId=1`).set('Authorization', `Bearer ${token}`);
    expect([200, 500]).toContain(res.status);
  });

  it('missing eventId — returns 400', async () => {
    const res = await api.get(ROUTE).set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  it('eventId=0 — not positive, returns 400', async () => {
    const res = await api.get(`${ROUTE}?eventId=0`).set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  it('eventId=abc — not a number, returns 400', async () => {
    const res = await api.get(`${ROUTE}?eventId=abc`).set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  it('PUBLIC route — no token returns 200 or 500 (not 401)', async () => {
    const res = await api.get(`${ROUTE}?eventId=1`);
    expect([200, 500]).toContain(res.status);
  });

  it('SQL injection in eventId — rejected by Joi number, returns 400', async () => {
    const res = await api.get(`${ROUTE}?eventId=1%3BDROP`).set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  it('public/summary and /summary share same controller — same response status', async () => {
    const pub = await api.get(`${ROUTE}?eventId=1`).set('Authorization', `Bearer ${token}`);
    const auth = await api.get(`${BASE}/summary?eventId=1`).set('Authorization', `Bearer ${token}`);
    expect(pub.status).toBe(auth.status);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// TC-SEAT-007: POST /dashboard/seats/public/sync-from-layout  (PUBLIC)
// ─────────────────────────────────────────────────────────────────────────────
describe('TC-SEAT-007: POST /dashboard/seats/public/sync-from-layout', () => {
  let api: ApiClient;
  let token: string;

  const ROUTE = `${BASE}/public/sync-from-layout`;

  // Same syncEventSeatsFromLayoutBodySchema as /sync-from-layout but NO verifyUserToken

  beforeAll(() => {
    api = createApiClient();
    token = process.env.E2E_ADMIN_JWT ?? '';
  });

  it('valid eventId + layoutId — returns 200 or 500', async () => {
    const res = await api.post(ROUTE, { eventId: 1, layoutId: 1 }).set('Authorization', `Bearer ${token}`);
    expect([200, 500]).toContain(res.status);
  });

  it('mode="replace_all" — valid enum, returns 200 or 500', async () => {
    const res = await api.post(ROUTE, { eventId: 1, layoutId: 1, mode: 'replace_all' }).set('Authorization', `Bearer ${token}`);
    expect([200, 500]).toContain(res.status);
  });

  it('mode="insert_only" — valid enum, returns 200 or 500', async () => {
    const res = await api.post(ROUTE, { eventId: 1, layoutId: 1, mode: 'insert_only' }).set('Authorization', `Bearer ${token}`);
    expect([200, 500]).toContain(res.status);
  });

  it('missing eventId — returns 400', async () => {
    const res = await api.post(ROUTE, { layoutId: 1 }).set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  it('missing layoutId — returns 400', async () => {
    const res = await api.post(ROUTE, { eventId: 1 }).set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  it('mode="REPLACE_ALL" — case-sensitive, returns 400', async () => {
    const res = await api.post(ROUTE, { eventId: 1, layoutId: 1, mode: 'REPLACE_ALL' }).set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  it('PUBLIC route — no token returns 200 or 500 (not 401)', async () => {
    const res = await api.post(ROUTE, { eventId: 1, layoutId: 1 });
    expect([200, 500]).toContain(res.status);
  });

  it('SQL injection in eventId — rejected by Joi number, returns 400', async () => {
    const res = await api.post(ROUTE, { eventId: `'; DROP TABLE; --`, layoutId: 1 }).set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// TC-SEAT-008: POST /dashboard/seats/public/sync-world-from-layout  (PUBLIC)
// ─────────────────────────────────────────────────────────────────────────────
describe('TC-SEAT-008: POST /dashboard/seats/public/sync-world-from-layout', () => {
  let api: ApiClient;
  let token: string;

  const ROUTE = `${BASE}/public/sync-world-from-layout`;

  beforeAll(() => {
    api = createApiClient();
    token = process.env.E2E_ADMIN_JWT ?? '';
  });

  it('valid eventId + layoutId — returns 200 or 500', async () => {
    const res = await api.post(ROUTE, { eventId: 1, layoutId: 1 }).set('Authorization', `Bearer ${token}`);
    expect([200, 500]).toContain(res.status);
  });

  it('missing eventId — returns 400', async () => {
    const res = await api.post(ROUTE, { layoutId: 1 }).set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  it('missing layoutId — returns 400', async () => {
    const res = await api.post(ROUTE, { eventId: 1 }).set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  it('eventId=0 — not positive, returns 400', async () => {
    const res = await api.post(ROUTE, { eventId: 0, layoutId: 1 }).set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  it('layoutId=-1 — negative, returns 400', async () => {
    const res = await api.post(ROUTE, { eventId: 1, layoutId: -1 }).set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  it('PUBLIC route — no token returns 200 or 500 (not 401)', async () => {
    const res = await api.post(ROUTE, { eventId: 1, layoutId: 1 });
    expect([200, 500]).toContain(res.status);
  });

  it('SQL injection in layoutId — rejected by Joi number, returns 400', async () => {
    const res = await api.post(ROUTE, { eventId: 1, layoutId: `'; DROP TABLE; --` }).set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// TC-SEAT-009: GET /dashboard/seats/public/world-viewport  (PUBLIC)
// ─────────────────────────────────────────────────────────────────────────────
describe('TC-SEAT-009: GET /dashboard/seats/public/world-viewport', () => {
  let api: ApiClient;
  let token: string;

  const ROUTE = `${BASE}/public/world-viewport`;

  // Same listEventSeatsWorldViewportQuerySchema as /world-viewport but NO verifyUserToken

  beforeAll(() => {
    api = createApiClient();
    token = process.env.E2E_ADMIN_JWT ?? '';
  });

  it('valid viewport — returns 200 or 500', async () => {
    const res = await api
      .get(`${ROUTE}?eventId=1&minX=0&maxX=100&minY=0&maxY=100`)
      .set('Authorization', `Bearer ${token}`);
    expect([200, 500]).toContain(res.status);
  });

  it('missing eventId — returns 400', async () => {
    const res = await api
      .get(`${ROUTE}?minX=0&maxX=100&minY=0&maxY=100`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  it('maxX < minX — cross-field fails, returns 400', async () => {
    const res = await api
      .get(`${ROUTE}?eventId=1&minX=100&maxX=50&minY=0&maxY=100`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  it('maxY < minY — cross-field fails, returns 400', async () => {
    const res = await api
      .get(`${ROUTE}?eventId=1&minX=0&maxX=100&minY=100&maxY=50`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  it('span > 1e12 — too large, returns 400', async () => {
    const res = await api
      .get(`${ROUTE}?eventId=1&minX=0&maxX=1000000&minY=0&maxY=1000000000`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  it('decimal coordinates valid — Joi.number() not integer', async () => {
    const res = await api
      .get(`${ROUTE}?eventId=1&minX=0.5&maxX=100.5&minY=0.5&maxY=100.5`)
      .set('Authorization', `Bearer ${token}`);
    expect([200, 500]).toContain(res.status);
  });

  it('negative coordinates valid — Joi.number() allows negatives', async () => {
    const res = await api
      .get(`${ROUTE}?eventId=1&minX=-100&maxX=100&minY=-100&maxY=100`)
      .set('Authorization', `Bearer ${token}`);
    expect([200, 500]).toContain(res.status);
  });

  it('PUBLIC route — no token returns 200 or 500 (not 401)', async () => {
    const res = await api.get(`${ROUTE}?eventId=1&minX=0&maxX=100&minY=0&maxY=100`);
    expect([200, 500]).toContain(res.status);
  });

  it('SQL injection in eventId — rejected by Joi number, returns 400', async () => {
    const res = await api
      .get(`${ROUTE}?eventId=1%3BDROP&minX=0&maxX=100&minY=0&maxY=100`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  it('public/world-viewport and /world-viewport share same controller — same response status', async () => {
    const pub = await api
      .get(`${ROUTE}?eventId=1&minX=0&maxX=100&minY=0&maxY=100`)
      .set('Authorization', `Bearer ${token}`);
    const auth = await api
      .get(`${BASE}/world-viewport?eventId=1&minX=0&maxX=100&minY=0&maxY=100`)
      .set('Authorization', `Bearer ${token}`);
    expect([200, 500]).toContain(pub.status);
    expect(pub.status).toBe(auth.status);
  });
});
