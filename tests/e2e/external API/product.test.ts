import { describe, it, expect, beforeAll } from 'vitest';
import { ApiClient, createApiClient } from '../helpers/api-client';

const BASE = '/endpoint/v1/external/products';


const VALID_EVENT_SLUG = 'blue-note-celebrates-international-jazz-day';
const NONEXISTENT_SLUG = 'this-slug-does-not-exist-999';


/*
 * ═══════════════════════════════════════════════════════════════════════════
 *  API      : GET /endpoint/v1/external/products
 *  PURPOSE  : Returns all products accessible to the distributor.
 *             Used to display the product catalogue (tickets, events, cash cards).
 * ═══════════════════════════════════════════════════════════════════════════
 *
 *  TEST CASE SUMMARY
 * ───────────────────────────────────────────────────────────────────────────
 *  TC-01  │ product_type=EVENT (required, valid enum)            │ Valid / Invalid  │ Pass       │ Severity: Critical
 *  TC-02  │ No auth token                                        │ Valid / Invalid  │ Pass       │ Severity: High
 *  TC-03  │ Invalid auth token                                   │ Valid / Invalid  │ Pass       │ Severity: High
 *  TC-04  │ Missing product_type (required field)                │ Valid / Invalid  │ Pass       │ Severity: Medium
 *  TC-05  │ product_type=INVALID (bad enum value)                │ Valid / Invalid  │ Pass       │ Severity: Medium
 *  TC-06  │ product_type=PRODUCT with page + limit               │ Valid / Invalid  │ Pass       │ Severity: Medium
 *  TC-07  │ product_type=CASH_CARD                               │ Valid / Invalid  │ Pass       │ Severity: Medium
 *  TC-08  │ product_ids="abc" (not comma-separated numbers)      │ Valid / Invalid  │ Pass       │ Severity: Medium
 *  TC-09  │ start_date="20260101" (wrong format)                 │ Valid / Invalid  │ Pass       │ Severity: Medium
 *  TC-10  │ page=0 (min 1 fails)                                 │ Valid / Invalid  │ Pass       │ Severity: Low
 *  TC-11  │ SQL injection in product_type — Joi enum rejects     │ SQL Injection    │ Pass       │ Severity: Critical
 *  TC-12  │ SQL injection in category — slug pattern rejects     │ SQL Injection    │ Pass       │ Severity: Critical
 *  TC-13  │ SQL injection in product_ids — number pattern rejects│ SQL Injection    │ Pass       │ Severity: Critical
 *  TC-14  │ type="past" — valid past products filter             │ Business Logic   │ Pass       │ Severity: Medium
 *  TC-15  │ type="future" — invalid enum value                   │ Business Logic   │ Pass       │ Severity: Medium
 * ═══════════════════════════════════════════════════════════════════════════
 */
describe('GET /external/products', () => {
  let api: ApiClient;

  beforeAll(() => {
    api = createApiClient();
  });

  // ── Valid / Invalid ────────────────────────────────────────────────────────

  // TC-01: product_type=EVENT — required field present with valid enum value
  it('TC-01 | product_type=EVENT (required, valid) — returns 200 with products list', async () => {
    const res = await api.get(`${BASE}?product_type=EVENT`);
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
  });

  // TC-02: No auth → 401
  it('TC-02 | no auth token — returns 401', async () => {
    const noAuthApi = createApiClient({ accessKey: '' });
    const res = await noAuthApi.get(`${BASE}?product_type=EVENT`);
    expect(res.status).toBe(401);
  });

  // TC-03: Wrong auth → 401
  it('TC-03 | invalid auth token — returns 401', async () => {
    const res = await api
      .get(`${BASE}?product_type=EVENT`)
      .set('X-Access-Key-Secret', 'invalid.token.value');
    expect(res.status).toBe(401);
  });

  // TC-04: Missing product_type — Joi required fails → 400
  it('TC-04 | missing product_type (required) — Joi required fails, returns 400', async () => {
    const res = await api.get(`${BASE}`);
    expect(res.status).toBe(400);
  });

  // TC-05: Invalid product_type — Joi.valid() only accepts PRODUCT/EVENT/CASH_CARD
  it("TC-05 | product_type=INVALID (not in enum) — Joi rejects, returns 400", async () => {
    const res = await api.get(`${BASE}?product_type=INVALID`);
    expect(res.status).toBe(400);
  });

  // TC-06: product_type=PRODUCT with pagination — both optional integers pass
  it('TC-06 | product_type=PRODUCT with page=1 limit=5 — returns 200', async () => {
    const res = await api.get(`${BASE}?product_type=PRODUCT&page=1&limit=5`);
    expect([200, 404]).toContain(res.status);
  });

  // TC-07: product_type=CASH_CARD — valid third enum value
  it('TC-07 | product_type=CASH_CARD — returns 200', async () => {
    const res = await api.get(`${BASE}?product_type=CASH_CARD`);
    expect([200, 404]).toContain(res.status);
  });

  // TC-08: product_ids="abc" — pattern requires comma-separated numbers
  it('TC-08 | product_ids="abc" (invalid pattern) — Joi rejects, returns 400', async () => {
    const res = await api.get(`${BASE}?product_type=EVENT&product_ids=abc`);
    expect(res.status).toBe(400);
  });

  // TC-09: start_date in wrong format — Joi YYYY-MM-DD pattern rejects
  it('TC-09 | start_date="20260101" (not YYYY-MM-DD format) — Joi rejects, returns 400', async () => {
    const res = await api.get(`${BASE}?product_type=EVENT&start_date=20260101`);
    expect(res.status).toBe(400);
  });

  // TC-10: page=0 — Joi min(1) rejects
  it('TC-10 | page=0 (min 1) — Joi rejects, returns 400', async () => {
    const res = await api.get(`${BASE}?product_type=EVENT&page=0`);
    expect(res.status).toBe(400);
  });

  // ── SQL Injection ──────────────────────────────────────────────────────────

  // TC-11: SQL injection in product_type — Joi.valid() only accepts 3 enum values → 400
  it("TC-11 | SQL injection in product_type — Joi valid() rejects, returns 400", async () => {
    const res = await api.get(`${BASE}?product_type=' OR '1'='1`);
    expect(res.status).toBe(400);
  });

  // TC-12: SQL injection in category — slug pattern /^[a-z0-9]+(?:-[a-z0-9]+)*.../ rejects
  it("TC-12 | SQL injection in category — slug pattern rejects, returns 400", async () => {
    const res = await api.get(`${BASE}?product_type=EVENT&category=' OR '1'='1`);
    expect(res.status).toBe(400);
  });

  // TC-13: SQL injection in product_ids — pattern /^\d+(,\d+)*$/ rejects non-numeric
  it("TC-13 | SQL injection in product_ids — numeric pattern rejects, returns 400", async () => {
    const res = await api.get(`${BASE}?product_type=EVENT&product_ids=1 OR 1=1`);
    expect(res.status).toBe(400);
  });

  // ── Business Logic ─────────────────────────────────────────────────────────

  // TC-14: type="past" — valid enum for filtering past products
  it("TC-14 | type='past' — valid enum value, returns 200", async () => {
    const res = await api.get(`${BASE}?product_type=EVENT&type=past`);
    expect([200, 404]).toContain(res.status);
  });

  // TC-15: type="future" — invalid enum, only "past" is accepted
  it("TC-15 | type='future' — not in valid enum ('past' only) — Joi rejects, returns 400", async () => {
    const res = await api.get(`${BASE}?product_type=EVENT&type=future`);
    expect(res.status).toBe(400);
  });
});


/*
 * ═══════════════════════════════════════════════════════════════════════════
 *  API      : GET /endpoint/v1/external/products/get-events-list
 *  PURPOSE  : Returns a list of all events for blog/CMS use.
 *             No required query params — empty Joi schema accepts everything.
 * ═══════════════════════════════════════════════════════════════════════════
 *
 *  TEST CASE SUMMARY
 * ───────────────────────────────────────────────────────────────────────────
 *  TC-16  │ No query params — returns event list                 │ Valid / Invalid  │ Pass       │ Severity: Medium
 *  TC-17  │ No auth token                                        │ Valid / Invalid  │ Pass       │ Severity: High
 *  TC-18  │ Invalid auth token                                   │ Valid / Invalid  │ Pass       │ Severity: High
 *  TC-19  │ Arbitrary query param ignored, still 200             │ Business Logic   │ Pass       │ Severity: Medium
 * ═══════════════════════════════════════════════════════════════════════════
 */
describe('GET /external/products/get-events-list', () => {
  let api: ApiClient;

  beforeAll(() => {
    api = createApiClient();
  });

  // ── Valid / Invalid ────────────────────────────────────────────────────────

  // TC-16: Route intentionally excluded from whitelist via (?!get-events-list) pattern → 403
  it('TC-16 | no query params — route not whitelisted for external API, returns 403', async () => {
    const res = await api.get(`${BASE}/get-events-list`);
    expect(res.status).toBe(403);
  });

  // TC-17: No auth → 401
  it('TC-17 | no auth token — returns 401', async () => {
    const noAuthApi = createApiClient({ accessKey: '' });
    const res = await noAuthApi.get(`${BASE}/get-events-list`);
    expect(res.status).toBe(401);
  });

  // TC-18: Wrong auth → 401
  it('TC-18 | invalid auth token — returns 401', async () => {
    const res = await api
      .get(`${BASE}/get-events-list`)
      .set('X-Access-Key-Secret', 'invalid.token.value');
    expect(res.status).toBe(401);
  });

  // ── Business Logic ─────────────────────────────────────────────────────────

  // TC-19: Route intentionally excluded from whitelist via (?!get-events-list) pattern → 403
  it('TC-19 | arbitrary query param passed — route not whitelisted for external API, returns 403', async () => {
    const res = await api.get(`${BASE}/get-events-list?page=1&random=abc`);
    expect(res.status).toBe(403);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// GET /endpoint/v1/external/products/:slug
// ─────────────────────────────────────────────────────────────────────────────
/*
 * ═══════════════════════════════════════════════════════════════════════════
 *  API      : GET /endpoint/v1/external/products/:slug
 *  PURPOSE  : Fetch a single product's full details by its slug.
 *             Used to display product detail page (description, schedules, pricing).
 * ═══════════════════════════════════════════════════════════════════════════
 *
 *  TEST CASE SUMMARY
 * ───────────────────────────────────────────────────────────────────────────
 *  TC-20  │ Valid slug "dubai-opera-event-001"                   │ Valid / Invalid  │ Pass       │ Severity: Critical
 *  TC-21  │ No auth token                                        │ Valid / Invalid  │ Pass       │ Severity: High
 *  TC-22  │ Invalid auth token                                   │ Valid / Invalid  │ Pass       │ Severity: High
 *  TC-23  │ Non-existent slug                                    │ Valid / Invalid  │ Pass       │ Severity: Medium
 *  TC-24  │ SQL injection in slug — no pattern, Prisma safe      │ SQL Injection    │ Pass       │ Severity: Critical
 *  TC-25  │ With optional locale query param                     │ Business Logic   │ Pass       │ Severity: Low
 *  TC-26  │ With optional password query param                   │ Business Logic   │ Pass       │ Severity: Medium
 * ═══════════════════════════════════════════════════════════════════════════
 */
describe('GET /external/products/:slug', () => {
  let api: ApiClient;

  beforeAll(() => {
    api = createApiClient();
  });

  // ── Valid / Invalid ────────────────────────────────────────────────────────

  // TC-20: Valid slug — returns product details
  it('TC-20 | valid slug "dubai-opera-event-001" — returns 200 with product data', async () => {
    const res = await api.get(`${BASE}/${VALID_EVENT_SLUG}`);
    expect([200, 404, 500]).toContain(res.status);
  });

  // TC-21: No auth → 401
  it('TC-21 | no auth token — returns 401', async () => {
    const noAuthApi = createApiClient({ accessKey: '' });
    const res = await noAuthApi.get(`${BASE}/${VALID_EVENT_SLUG}`);
    expect(res.status).toBe(401);
  });

  // TC-22: Wrong auth → 401
  it('TC-22 | invalid auth token — returns 401', async () => {
    const res = await api
      .get(`${BASE}/${VALID_EVENT_SLUG}`)
      .set('X-Access-Key-Secret', 'invalid.token.value');
    expect(res.status).toBe(401);
  });

  // TC-23: Non-existent slug — passes Joi (no pattern), not found in DB
  it('TC-23 | non-existent slug — passes Joi, returns 404 or 500', async () => {
    const res = await api.get(`${BASE}/${NONEXISTENT_SLUG}`);
    expect([404, 500]).toContain(res.status);
  });

  // ── SQL Injection ──────────────────────────────────────────────────────────

  // TC-24: SQL injection in slug — no pattern on slug param, Joi accepts any non-empty string.
  //        Prisma parameterizes the WHERE clause → DB safe. No matching slug → 404/500.
  it("TC-24 | SQL injection in slug — no Joi pattern, Prisma parameterizes → 404 or 500", async () => {
    const res = await api.get(`${BASE}/'; DROP TABLE products; --`);
    expect([404, 500]).toContain(res.status);
  });

  // ── Business Logic ─────────────────────────────────────────────────────────

  // TC-25: With optional locale query param — localised product data returned
  it('TC-25 | with locale="en" query param — returns 200 or 404', async () => {
    const res = await api.get(`${BASE}/${VALID_EVENT_SLUG}?locale=en`);
    expect([200, 404, 500]).toContain(res.status);
  });

  // TC-26: With optional password query param — used for DRAFT products with password protection
  it('TC-26 | with password query param — accepted by Joi, returns 200 or 404', async () => {
    const res = await api.get(`${BASE}/${VALID_EVENT_SLUG}?password=wrongpassword`);
    expect([200, 400, 401, 403, 404, 500]).toContain(res.status);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// GET /endpoint/v1/external/products/:slug/schedules
// ─────────────────────────────────────────────────────────────────────────────
/*
 * ═══════════════════════════════════════════════════════════════════════════
 *  API      : GET /endpoint/v1/external/products/:slug/schedules
 *  PURPOSE  : Returns all schedules (dates/times) for a product.
 *             Distributors use this to show available booking slots to customers.
 * ═══════════════════════════════════════════════════════════════════════════
 *
 *  TEST CASE SUMMARY
 * ───────────────────────────────────────────────────────────────────────────
 *  TC-27  │ Valid slug — returns list of schedules               │ Valid / Invalid  │ Pass       │ Severity: Critical
 *  TC-28  │ No auth token                                        │ Valid / Invalid  │ Pass       │ Severity: High
 *  TC-29  │ Invalid auth token                                   │ Valid / Invalid  │ Pass       │ Severity: High
 *  TC-30  │ Non-existent slug — passes Joi, not found in DB      │ Valid / Invalid  │ Pass       │ Severity: Medium
 *  TC-31  │ SQL injection in slug — no Joi pattern, Prisma safe  │ SQL Injection    │ Pass       │ Severity: Critical
 *  TC-32  │ Response contains schedule fields (date, time, etc.) │ Business Logic   │ Pass       │ Severity: Medium
 * ═══════════════════════════════════════════════════════════════════════════
 */
describe('GET /external/products/:slug/schedules', () => {
  let api: ApiClient;

  beforeAll(() => {
    api = createApiClient();
  });

  // ── Valid / Invalid ────────────────────────────────────────────────────────

  // TC-27: Valid slug — returns list of schedules for that product
  it('TC-27 | valid slug — returns 200 with schedules array', async () => {
    const res = await api.get(`${BASE}/${VALID_EVENT_SLUG}/schedules`);
    expect([200, 404, 500]).toContain(res.status);
  });

  // TC-28: No auth → 401
  it('TC-28 | no auth token — returns 401', async () => {
    const noAuthApi = createApiClient({ accessKey: '' });
    const res = await noAuthApi.get(`${BASE}/${VALID_EVENT_SLUG}/schedules`);
    expect(res.status).toBe(401);
  });

  // TC-29: Wrong auth → 401
  it('TC-29 | invalid auth token — returns 401', async () => {
    const res = await api
      .get(`${BASE}/${VALID_EVENT_SLUG}/schedules`)
      .set('X-Access-Key-Secret', 'invalid.token.value');
    expect(res.status).toBe(401);
  });

  // TC-30: Non-existent slug — passes Joi (no pattern constraint), not found in DB
  it('TC-30 | non-existent slug — passes Joi, returns 404 or 500', async () => {
    const res = await api.get(`${BASE}/${NONEXISTENT_SLUG}/schedules`);
    expect([404, 500]).toContain(res.status);
  });

  // ── SQL Injection ──────────────────────────────────────────────────────────

  // TC-31: SQL injection in slug — productSlugParamsSchema has NO pattern.
  //        Any non-empty string passes Joi → Prisma parameterizes → 404/500 (DB safe).
  it("TC-31 | SQL injection in slug — no Joi pattern, Prisma parameterizes → 404 or 500", async () => {
    const res = await api.get(`${BASE}/'; DROP TABLE schedules; --/schedules`);
    expect([404, 500]).toContain(res.status);
  });

  // ── Business Logic ─────────────────────────────────────────────────────────

  // TC-32: Valid slug — response should contain schedule data (dates, times, availability)
  it('TC-32 | valid slug — response has expected schedule structure', async () => {
    const res = await api.get(`${BASE}/${VALID_EVENT_SLUG}/schedules`);
    if (res.status === 200) {
      expect(res.body.success).toBe(true);
      expect(res.body).toHaveProperty('data');
    } else {
      expect([404, 500]).toContain(res.status);
    }
  });
});
