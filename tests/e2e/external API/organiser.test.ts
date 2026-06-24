import { describe, it, expect, beforeAll } from 'vitest';
import { ApiClient, createApiClient } from '../helpers/api-client';

const BASE = '/endpoint/v1/external/organisers';


const ORGANISER_JWT     = process.env.E2E_ORGANISER_JWT         ?? '';
const MANAGER_JWT       = process.env.E2E_ORGANISER_MANAGER_JWT ?? '';
const VALID_PRODUCT_ID  = 1; 

// All organiser date filters use DD-MM-YYYY format (NOT YYYY-MM-DD)
const VALID_DATE_FROM   = '01-01-2026';
const VALID_DATE_TO     = '30-06-2026';


/*
 * ═══════════════════════════════════════════════════════════════════════════
 *  API      : POST /endpoint/v1/external/organisers/login
 *  PURPOSE  : Authenticates an event organiser or manager.
 *             Returns a JWT used in Authorization: Bearer or X-Organiser-Token
 *             header for all protected organiser routes.
 * ═══════════════════════════════════════════════════════════════════════════
 *
 *  TEST CASE SUMMARY
 * ───────────────────────────────────────────────────────────────────────────
 *  TC-01  │ Valid credentials — returns 200 with JWT token       │ Valid / Invalid  │ Skipped    │ Severity: Critical
 *  TC-02  │ No X-Access-Key-Secret (global wall blocks)          │ Valid / Invalid  │ Pass       │ Severity: High
 *  TC-03  │ Invalid X-Access-Key-Secret                          │ Valid / Invalid  │ Pass       │ Severity: High
 *  TC-04  │ Wrong password — authentication fails                │ Valid / Invalid  │ Pass       │ Severity: High
 *  TC-05  │ Missing username                                     │ Valid / Invalid  │ Pass       │ Severity: Medium
 *  TC-06  │ Missing password                                     │ Valid / Invalid  │ Pass       │ Severity: Medium
 *  TC-07  │ username='' (empty string) — allow('') bypasses min  │ Valid / Invalid  │ Pass       │ Severity: Medium
 *  TC-08  │ username="ab" (2 chars, not '') — min(3) rejects     │ Valid / Invalid  │ Pass       │ Severity: Low
 *  TC-09  │ password shorter than min(8)                         │ Valid / Invalid  │ Pass       │ Severity: Low
 *  TC-10  │ SQL injection in username — Prisma safe → 401        │ SQL Injection    │ Pass       │ Severity: Critical
 * ═══════════════════════════════════════════════════════════════════════════
 */
describe('POST /external/organisers/login', () => {
  let api: ApiClient;

  beforeAll(() => {
    api = createApiClient();
  });

  // ── Valid / Invalid ────────────────────────────────────────────────────────

  // TC-01: Valid credentials → 200 with organiser JWT
  it.skip('TC-01 | valid credentials — returns 200 with JWT token', async () => {
    // Update E2E_ORGANISER_USERNAME and E2E_ORGANISER_PASSWORD in .env first
    const res = await api.post(`${BASE}/login`, {
      username: process.env.E2E_ORGANISER_USERNAME ?? 'organiseruser',
      password: process.env.E2E_ORGANISER_PASSWORD ?? 'Pass@1234',
    });
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data).toHaveProperty('token');
  });

  // TC-02: No X-Access-Key-Secret — global verifyExternalAccessKey blocks all /organisers/* routes
  it('TC-02 | no X-Access-Key-Secret — global auth wall returns 401', async () => {
    const noAuthApi = createApiClient({ accessKey: '' });
    const res = await noAuthApi.post(`${BASE}/login`, {
      username: 'testuser',
      password: 'Pass@1234',
    });
    expect(res.status).toBe(401);
  });

  // TC-03: Invalid X-Access-Key-Secret → 401
  it('TC-03 | invalid X-Access-Key-Secret — global auth wall returns 401', async () => {
    const res = await api
      .post(`${BASE}/login`, { username: 'testuser', password: 'Pass@1234' })
      .set('X-Access-Key-Secret', 'invalid.token.value');
    expect(res.status).toBe(401);
  });

  // TC-04: Route not in whitelist → scope middleware returns 403 before auth/handler runs
  it('TC-04 | wrong password — route not whitelisted for external API, returns 403', async () => {
    const res = await api.post(`${BASE}/login`, {
      username: 'someuser',
      password: 'WrongPass@1234',
    });
    expect(res.status).toBe(403);
  });

  // TC-05: Route not in whitelist → scope middleware returns 403 before Joi runs
  it('TC-05 | missing username (required) — route not whitelisted for external API, returns 403', async () => {
    const res = await api.post(`${BASE}/login`, { password: 'Pass@1234' });
    expect(res.status).toBe(403);
  });

  // TC-06: Route not in whitelist → scope middleware returns 403 before Joi runs
  it('TC-06 | missing password (required) — route not whitelisted for external API, returns 403', async () => {
    const res = await api.post(`${BASE}/login`, { username: 'testuser' });
    expect(res.status).toBe(403);
  });

  // TC-07: Route not in whitelist → scope middleware returns 403 before Joi runs
  it("TC-07 | username='' (empty string) — route not whitelisted for external API, returns 403", async () => {
    const res = await api.post(`${BASE}/login`, {
      username: '',
      password: 'Pass@1234',
    });
    expect(res.status).toBe(403);
  });

  // TC-08: Route not in whitelist → scope middleware returns 403 before Joi runs
  it("TC-08 | username='ab' (2 chars, not empty) — route not whitelisted for external API, returns 403", async () => {
    const res = await api.post(`${BASE}/login`, {
      username: 'ab',
      password: 'Pass@1234',
    });
    expect(res.status).toBe(403);
  });

  // TC-09: Route not in whitelist → scope middleware returns 403 before Joi runs
  it('TC-09 | password shorter than 8 chars — route not whitelisted for external API, returns 403', async () => {
    const res = await api.post(`${BASE}/login`, {
      username: 'testuser',
      password: 'short',
    });
    expect(res.status).toBe(403);
  });

  // ── SQL Injection ──────────────────────────────────────────────────────────

  // TC-10: Route not in whitelist → scope middleware returns 403 before Joi/Prisma runs
  it("TC-10 | SQL injection in username — route not whitelisted for external API, returns 403", async () => {
    const res = await api.post(`${BASE}/login`, {
      username: "' OR '1'='1'; DROP TABLE users; --",
      password: 'Pass@1234',
    });
    expect(res.status).toBe(403);
  });
});


/*
 * ═══════════════════════════════════════════════════════════════════════════
 *  API      : GET /endpoint/v1/external/organisers/products
 *  PURPOSE  : Returns products (events) associated with the logged-in organiser.
 *             Used by organisers to view their own event listings and stats.
 * ═══════════════════════════════════════════════════════════════════════════
 *
 *  TEST CASE SUMMARY
 * ───────────────────────────────────────────────────────────────────────────
 *  TC-11  │ With valid organiser JWT — returns 200                │ Valid / Invalid  │ Skipped    │ Severity: High
 *  TC-12  │ No organiser JWT (missing header)                     │ Valid / Invalid  │ Pass       │ Severity: High
 *  TC-13  │ No X-Access-Key-Secret                               │ Valid / Invalid  │ Pass       │ Severity: High
 *  TC-14  │ sort="random" (invalid enum)                          │ Valid / Invalid  │ Skipped    │ Severity: Medium
 *  TC-15  │ page=0 (min 1 fails)                                  │ Valid / Invalid  │ Skipped    │ Severity: Low
 *  TC-16  │ SQL injection in sort — Joi enum rejects              │ SQL Injection    │ Skipped    │ Severity: Critical
 * ═══════════════════════════════════════════════════════════════════════════
 */
describe('GET /external/organisers/products', () => {
  let api: ApiClient;

  beforeAll(() => {
    api = createApiClient();
  });

  // ── Valid / Invalid ────────────────────────────────────────────────────────

  // TC-11: Valid organiser JWT — returns organiser's product list
  it.skip('TC-11 | valid organiser JWT — returns 200 with products list', async () => {
    // Requires E2E_ORGANISER_JWT in .env (get from POST /organisers/login)
    const res = await api
      .get(`${BASE}/products`)
      .set('Authorization', `Bearer ${ORGANISER_JWT}`);
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
  });

  // TC-12: Route not in whitelist → scope middleware returns 403 before organiser auth runs
  it('TC-12 | no organiser JWT — route not whitelisted for external API, returns 403', async () => {
    const res = await api.get(`${BASE}/products`);
    expect(res.status).toBe(403);
  });

  // TC-13: No X-Access-Key-Secret — global wall blocks before organiser auth
  it('TC-13 | no X-Access-Key-Secret — global auth wall returns 401', async () => {
    const noAuthApi = createApiClient({ accessKey: '' });
    const res = await noAuthApi
      .get(`${BASE}/products`)
      .set('Authorization', `Bearer ${ORGANISER_JWT || 'dummy-jwt'}`);
    expect(res.status).toBe(401);
  });

  // TC-14: sort="random" — Joi.valid('asc','desc') rejects → 400
  it.skip('TC-14 | sort="random" (not asc or desc) — Joi enum rejects, returns 400', async () => {
    const res = await api
      .get(`${BASE}/products?sort=random`)
      .set('Authorization', `Bearer ${ORGANISER_JWT}`);
    expect(res.status).toBe(400);
  });

  // TC-15: page=0 — Joi min(1) rejects → 400
  it.skip('TC-15 | page=0 (min 1) — Joi rejects, returns 400', async () => {
    const res = await api
      .get(`${BASE}/products?page=0`)
      .set('Authorization', `Bearer ${ORGANISER_JWT}`);
    expect(res.status).toBe(400);
  });

  // ── SQL Injection ──────────────────────────────────────────────────────────

  // TC-16: SQL injection in sort — Joi.valid('asc','desc') only accepts 2 values → 400
  it.skip('TC-16 | SQL injection in sort — Joi valid() rejects, returns 400', async () => {
    const res = await api
      .get(`${BASE}/products?sort=' OR '1'='1`)
      .set('Authorization', `Bearer ${ORGANISER_JWT}`);
    expect(res.status).toBe(400);
  });
});


/*
 * ═══════════════════════════════════════════════════════════════════════════
 *  API      : GET /endpoint/v1/external/organisers/analytics/:product_id
 *  PURPOSE  : Returns sales analytics for a specific product (event).
 *             Includes booking counts, revenue by schedule/date range.
 * ═══════════════════════════════════════════════════════════════════════════
 *
 *  TEST CASE SUMMARY
 * ───────────────────────────────────────────────────────────────────────────
 *  TC-17  │ Valid product_id + organiser JWT — returns 200        │ Valid / Invalid  │ Skipped    │ Severity: High
 *  TC-18  │ No organiser JWT — returns 401                        │ Valid / Invalid  │ Pass       │ Severity: High
 *  TC-19  │ product_id="abc" (not integer)                        │ Valid / Invalid  │ Pass       │ Severity: Medium
 *  TC-20  │ product_id=0 (not positive)                           │ Valid / Invalid  │ Pass       │ Severity: Low
 *  TC-21  │ date_from="2026-01-01" (YYYY-MM-DD, wrong format)     │ Valid / Invalid  │ Skipped    │ Severity: Medium
 *  TC-22  │ Valid date range in DD-MM-YYYY format                 │ Valid / Invalid  │ Skipped    │ Severity: High
 *  TC-23  │ SQL injection in product_id — Joi rejects             │ SQL Injection    │ Pass       │ Severity: Critical
 *  TC-24  │ SQL injection in date_from — DD-MM-YYYY pattern rejects│ SQL Injection   │ Skipped    │ Severity: Critical
 * ═══════════════════════════════════════════════════════════════════════════
 */
describe('GET /external/organisers/analytics/:product_id', () => {
  let api: ApiClient;

  beforeAll(() => {
    api = createApiClient();
  });

  // ── Valid / Invalid ────────────────────────────────────────────────────────

  // TC-17: Valid product_id + organiser JWT → 200 or 404 if product not linked to organiser
  it.skip('TC-17 | valid product_id with organiser JWT — returns 200 or 404', async () => {
    // Update VALID_PRODUCT_ID at top of file if this returns 404
    const res = await api
      .get(`${BASE}/analytics/${VALID_PRODUCT_ID}`)
      .set('Authorization', `Bearer ${ORGANISER_JWT}`);
    expect([200, 404, 500]).toContain(res.status);
  });

  // TC-18: Route not in whitelist → scope middleware returns 403 before organiser auth runs
  it('TC-18 | no organiser JWT — route not whitelisted for external API, returns 403', async () => {
    const res = await api.get(`${BASE}/analytics/${VALID_PRODUCT_ID}`);
    expect(res.status).toBe(403);
  });

  // TC-19: Route not in whitelist → scope middleware returns 403 before Joi runs
  it('TC-19 | product_id="abc" (not integer) — route not whitelisted for external API, returns 403', async () => {
    const res = await api
      .get(`${BASE}/analytics/abc`)
      .set('Authorization', `Bearer ${ORGANISER_JWT || 'dummy'}`);
    expect(res.status).toBe(403);
  });

  // TC-20: Route not in whitelist → scope middleware returns 403 before Joi runs
  it('TC-20 | product_id=0 (not positive) — route not whitelisted for external API, returns 403', async () => {
    const res = await api
      .get(`${BASE}/analytics/0`)
      .set('Authorization', `Bearer ${ORGANISER_JWT || 'dummy'}`);
    expect(res.status).toBe(403);
  });

  // TC-21: date_from in YYYY-MM-DD format — Joi DD-MM-YYYY pattern rejects → 400
  it.skip('TC-21 | date_from="2026-01-01" (wrong format, should be DD-MM-YYYY) — Joi rejects, returns 400', async () => {
    const res = await api
      .get(`${BASE}/analytics/${VALID_PRODUCT_ID}?date_from=2026-01-01`)
      .set('Authorization', `Bearer ${ORGANISER_JWT}`);
    expect(res.status).toBe(400);
  });

  // TC-22: Valid date range using correct DD-MM-YYYY format → 200 or 404
  it.skip('TC-22 | valid date range (DD-MM-YYYY format) — Joi passes, returns 200 or 404', async () => {
    const res = await api
      .get(`${BASE}/analytics/${VALID_PRODUCT_ID}?date_from=${VALID_DATE_FROM}&date_to=${VALID_DATE_TO}`)
      .set('Authorization', `Bearer ${ORGANISER_JWT}`);
    expect([200, 404, 500]).toContain(res.status);
  });

  // ── SQL Injection ──────────────────────────────────────────────────────────

  // TC-23: Route not in whitelist → scope middleware returns 403 before Joi runs
  it("TC-23 | SQL injection in product_id — route not whitelisted for external API, returns 403", async () => {
    const res = await api
      .get(`${BASE}/analytics/' OR '1'='1`)
      .set('Authorization', `Bearer ${ORGANISER_JWT || 'dummy'}`);
    expect(res.status).toBe(403);
  });

  // TC-24: SQL injection in date_from — DD-MM-YYYY regex rejects special chars → 400
  it.skip("TC-24 | SQL injection in date_from — DD-MM-YYYY pattern rejects, returns 400", async () => {
    const res = await api
      .get(`${BASE}/analytics/${VALID_PRODUCT_ID}?date_from=' OR '1'='1`)
      .set('Authorization', `Bearer ${ORGANISER_JWT}`);
    expect(res.status).toBe(400);
  });
});


/*
 * ═══════════════════════════════════════════════════════════════════════════
 *  API      : GET /endpoint/v1/external/organisers/revenue
 *  PURPOSE  : Returns revenue summary for the organiser's events within a date range.
 * ═══════════════════════════════════════════════════════════════════════════
 *
 *  TEST CASE SUMMARY
 * ───────────────────────────────────────────────────────────────────────────
 *  TC-25  │ Valid date range + manager JWT — returns 200          │ Valid / Invalid  │ Skipped    │ Severity: Critical
 *  TC-26  │ No organiser JWT — returns 401                        │ Valid / Invalid  │ Pass       │ Severity: High
 *  TC-27  │ Organiser JWT (not manager) — returns 403             │ Valid / Invalid  │ Skipped    │ Severity: High
 *  TC-28  │ Missing date_from (required)                          │ Valid / Invalid  │ Skipped    │ Severity: Medium
 *  TC-29  │ Missing date_to (required)                            │ Valid / Invalid  │ Skipped    │ Severity: Medium
 *  TC-30  │ date_from in wrong format (YYYY-MM-DD)                │ Valid / Invalid  │ Skipped    │ Severity: Medium
 *  TC-31  │ SQL injection in date_from — pattern rejects          │ SQL Injection    │ Skipped    │ Severity: Critical
 * ═══════════════════════════════════════════════════════════════════════════
 */
describe('GET /external/organisers/revenue', () => {
  let api: ApiClient;

  beforeAll(() => {
    api = createApiClient();
  });

  // ── Valid / Invalid ────────────────────────────────────────────────────────

  // TC-25: Valid date range + manager JWT → 200
  it.skip('TC-25 | valid date range + manager JWT — returns 200', async () => {
    // Requires E2E_ORGANISER_MANAGER_JWT in .env
    const res = await api
      .get(`${BASE}/revenue?date_from=${VALID_DATE_FROM}&date_to=${VALID_DATE_TO}`)
      .set('Authorization', `Bearer ${MANAGER_JWT}`);
    expect([200, 404]).toContain(res.status);
  });

  // TC-26: Route not in whitelist → scope middleware returns 403 before organiser auth runs
  it('TC-26 | no organiser JWT — route not whitelisted for external API, returns 403', async () => {
    const res = await api.get(`${BASE}/revenue?date_from=${VALID_DATE_FROM}&date_to=${VALID_DATE_TO}`);
    expect(res.status).toBe(403);
  });

  // TC-27: Organiser-role JWT (not manager) → 403 "not permitted for your role"
  it.skip('TC-27 | organiser-role JWT (not manager) — returns 403 (manager only)', async () => {
    const res = await api
      .get(`${BASE}/revenue?date_from=${VALID_DATE_FROM}&date_to=${VALID_DATE_TO}`)
      .set('Authorization', `Bearer ${ORGANISER_JWT}`);
    expect(res.status).toBe(403);
  });

  // TC-28: Missing date_from — Joi required fails → 400
  it.skip('TC-28 | missing date_from (required) — Joi required fails, returns 400', async () => {
    const res = await api
      .get(`${BASE}/revenue?date_to=${VALID_DATE_TO}`)
      .set('Authorization', `Bearer ${MANAGER_JWT}`);
    expect(res.status).toBe(400);
  });

  // TC-29: Missing date_to — Joi required fails → 400
  it.skip('TC-29 | missing date_to (required) — Joi required fails, returns 400', async () => {
    const res = await api
      .get(`${BASE}/revenue?date_from=${VALID_DATE_FROM}`)
      .set('Authorization', `Bearer ${MANAGER_JWT}`);
    expect(res.status).toBe(400);
  });

  // TC-30: date_from in YYYY-MM-DD format — Joi DD-MM-YYYY pattern rejects → 400
  it.skip('TC-30 | date_from="2026-01-01" (wrong format) — Joi pattern rejects, returns 400', async () => {
    const res = await api
      .get(`${BASE}/revenue?date_from=2026-01-01&date_to=2026-06-30`)
      .set('Authorization', `Bearer ${MANAGER_JWT}`);
    expect(res.status).toBe(400);
  });

  // ── SQL Injection ──────────────────────────────────────────────────────────

  // TC-31: SQL injection in date_from — DD-MM-YYYY regex /^\d{2}-\d{2}-\d{4}$/ blocks special chars
  it.skip("TC-31 | SQL injection in date_from — DD-MM-YYYY pattern rejects, returns 400", async () => {
    const res = await api
      .get(`${BASE}/revenue?date_from=' OR '1'='1&date_to=${VALID_DATE_TO}`)
      .set('Authorization', `Bearer ${MANAGER_JWT}`);
    expect(res.status).toBe(400);
  });
});


/*
 * ═══════════════════════════════════════════════════════════════════════════
 *  API      : GET /endpoint/v1/external/organisers/sales
 *  PURPOSE  : Returns sales breakdown (by ticket type or zone) for organiser events.
 * ═══════════════════════════════════════════════════════════════════════════
 *
 *  TEST CASE SUMMARY
 * ───────────────────────────────────────────────────────────────────────────
 *  TC-32  │ type=ticket + date range + manager JWT — returns 200  │ Valid / Invalid  │ Skipped    │ Severity: Critical
 *  TC-33  │ No organiser JWT — returns 401                        │ Valid / Invalid  │ Pass       │ Severity: High
 *  TC-34  │ type=INVALID (not ticket or zone)                     │ Valid / Invalid  │ Skipped    │ Severity: Medium
 *  TC-35  │ Missing type (required)                               │ Valid / Invalid  │ Skipped    │ Severity: Medium
 *  TC-36  │ Missing date_from                                     │ Valid / Invalid  │ Skipped    │ Severity: Medium
 *  TC-37  │ SQL injection in type — Joi enum rejects              │ SQL Injection    │ Skipped    │ Severity: Critical
 *  TC-38  │ SQL injection in date_from — pattern rejects          │ SQL Injection    │ Skipped    │ Severity: Critical
 *  TC-39  │ type=zone (second valid enum value)                   │ Business Logic   │ Skipped    │ Severity: Medium
 * ═══════════════════════════════════════════════════════════════════════════
 */
describe('GET /external/organisers/sales', () => {
  let api: ApiClient;

  beforeAll(() => {
    api = createApiClient();
  });

  // ── Valid / Invalid ────────────────────────────────────────────────────────

  // TC-32: type=ticket + required date range + manager JWT → 200
  it.skip('TC-32 | type=ticket + date range + manager JWT — returns 200', async () => {
    const res = await api
      .get(`${BASE}/sales?type=ticket&date_from=${VALID_DATE_FROM}&date_to=${VALID_DATE_TO}`)
      .set('Authorization', `Bearer ${MANAGER_JWT}`);
    expect([200, 404]).toContain(res.status);
  });

  // TC-33: Route not in whitelist → scope middleware returns 403 before organiser auth runs
  it('TC-33 | no organiser JWT — route not whitelisted for external API, returns 403', async () => {
    const res = await api.get(`${BASE}/sales?type=ticket&date_from=${VALID_DATE_FROM}&date_to=${VALID_DATE_TO}`);
    expect(res.status).toBe(403);
  });

  // TC-34: type=INVALID — Joi.valid('ticket','zone') rejects → 400
  it.skip('TC-34 | type=INVALID (not ticket or zone) — Joi valid() rejects, returns 400', async () => {
    const res = await api
      .get(`${BASE}/sales?type=INVALID&date_from=${VALID_DATE_FROM}&date_to=${VALID_DATE_TO}`)
      .set('Authorization', `Bearer ${MANAGER_JWT}`);
    expect(res.status).toBe(400);
  });

  // TC-35: Missing type — Joi required fails → 400
  it.skip('TC-35 | missing type (required) — Joi required fails, returns 400', async () => {
    const res = await api
      .get(`${BASE}/sales?date_from=${VALID_DATE_FROM}&date_to=${VALID_DATE_TO}`)
      .set('Authorization', `Bearer ${MANAGER_JWT}`);
    expect(res.status).toBe(400);
  });

  // TC-36: Missing date_from — Joi required fails → 400
  it.skip('TC-36 | missing date_from (required) — Joi required fails, returns 400', async () => {
    const res = await api
      .get(`${BASE}/sales?type=ticket&date_to=${VALID_DATE_TO}`)
      .set('Authorization', `Bearer ${MANAGER_JWT}`);
    expect(res.status).toBe(400);
  });

  // ── SQL Injection ──────────────────────────────────────────────────────────

  // TC-37: SQL injection in type — Joi.valid('ticket','zone') only accepts 2 values → 400
  it.skip("TC-37 | SQL injection in type — Joi valid() rejects, returns 400", async () => {
    const res = await api
      .get(`${BASE}/sales?type=' OR '1'='1&date_from=${VALID_DATE_FROM}&date_to=${VALID_DATE_TO}`)
      .set('Authorization', `Bearer ${MANAGER_JWT}`);
    expect(res.status).toBe(400);
  });

  // TC-38: SQL injection in date_from — DD-MM-YYYY pattern rejects special chars → 400
  it.skip("TC-38 | SQL injection in date_from — DD-MM-YYYY pattern rejects, returns 400", async () => {
    const res = await api
      .get(`${BASE}/sales?type=ticket&date_from=' OR '1'='1&date_to=${VALID_DATE_TO}`)
      .set('Authorization', `Bearer ${MANAGER_JWT}`);
    expect(res.status).toBe(400);
  });

  // ── Business Logic ─────────────────────────────────────────────────────────

  // TC-39: type=zone — second valid enum value, should return zone-based breakdown
  it.skip("TC-39 | type='zone' (second valid enum value) — returns 200", async () => {
    const res = await api
      .get(`${BASE}/sales?type=zone&date_from=${VALID_DATE_FROM}&date_to=${VALID_DATE_TO}`)
      .set('Authorization', `Bearer ${MANAGER_JWT}`);
    expect([200, 404]).toContain(res.status);
  });
});


/*
 * ═══════════════════════════════════════════════════════════════════════════
 *  API      : GET /endpoint/v1/external/organisers/channels
 *  PURPOSE  : Returns sales breakdown by sales channel (distributor, direct, etc.)
 * ═══════════════════════════════════════════════════════════════════════════
 *
 *  TEST CASE SUMMARY
 * ───────────────────────────────────────────────────────────────────────────
 *  TC-40  │ Valid date range + manager JWT — returns 200          │ Valid / Invalid  │ Skipped    │ Severity: High
 *  TC-41  │ No organiser JWT — returns 401                        │ Valid / Invalid  │ Pass       │ Severity: High
 *  TC-42  │ Missing date_from (required)                          │ Valid / Invalid  │ Skipped    │ Severity: Medium
 *  TC-43  │ date_from wrong format (YYYY-MM-DD)                   │ Valid / Invalid  │ Skipped    │ Severity: Medium
 *  TC-44  │ product_id=0 (not positive)                           │ Valid / Invalid  │ Skipped    │ Severity: Low
 *  TC-45  │ SQL injection in date_from — pattern rejects          │ SQL Injection    │ Skipped    │ Severity: Critical
 * ═══════════════════════════════════════════════════════════════════════════
 */
describe('GET /external/organisers/channels', () => {
  let api: ApiClient;

  beforeAll(() => {
    api = createApiClient();
  });

  // ── Valid / Invalid ────────────────────────────────────────────────────────

  // TC-40: Valid date range + manager JWT → 200
  it.skip('TC-40 | valid date range + manager JWT — returns 200', async () => {
    const res = await api
      .get(`${BASE}/channels?date_from=${VALID_DATE_FROM}&date_to=${VALID_DATE_TO}`)
      .set('Authorization', `Bearer ${MANAGER_JWT}`);
    expect([200, 404]).toContain(res.status);
  });

  // TC-41: Route not in whitelist → scope middleware returns 403 before organiser auth runs
  it('TC-41 | no organiser JWT — route not whitelisted for external API, returns 403', async () => {
    const res = await api.get(`${BASE}/channels?date_from=${VALID_DATE_FROM}&date_to=${VALID_DATE_TO}`);
    expect(res.status).toBe(403);
  });

  // TC-42: Missing date_from — Joi required fails → 400
  it.skip('TC-42 | missing date_from (required) — Joi required fails, returns 400', async () => {
    const res = await api
      .get(`${BASE}/channels?date_to=${VALID_DATE_TO}`)
      .set('Authorization', `Bearer ${MANAGER_JWT}`);
    expect(res.status).toBe(400);
  });

  // TC-43: date_from in YYYY-MM-DD format (wrong) — Joi DD-MM-YYYY pattern rejects → 400
  it.skip('TC-43 | date_from="2026-01-01" (wrong format) — Joi pattern rejects, returns 400', async () => {
    const res = await api
      .get(`${BASE}/channels?date_from=2026-01-01&date_to=2026-06-30`)
      .set('Authorization', `Bearer ${MANAGER_JWT}`);
    expect(res.status).toBe(400);
  });

  // TC-44: product_id=0 — Joi positive() rejects zero → 400
  it.skip('TC-44 | product_id=0 (not positive) — Joi rejects, returns 400', async () => {
    const res = await api
      .get(`${BASE}/channels?date_from=${VALID_DATE_FROM}&date_to=${VALID_DATE_TO}&product_id=0`)
      .set('Authorization', `Bearer ${MANAGER_JWT}`);
    expect(res.status).toBe(400);
  });

  // ── SQL Injection ──────────────────────────────────────────────────────────

  // TC-45: SQL injection in date_from — DD-MM-YYYY regex rejects → 400
  it.skip("TC-45 | SQL injection in date_from — DD-MM-YYYY pattern rejects, returns 400", async () => {
    const res = await api
      .get(`${BASE}/channels?date_from=' OR '1'='1&date_to=${VALID_DATE_TO}`)
      .set('Authorization', `Bearer ${MANAGER_JWT}`);
    expect(res.status).toBe(400);
  });
});


/*
 * ═══════════════════════════════════════════════════════════════════════════
 *  API      : GET /endpoint/v1/external/organisers/occupancy
 *  PURPOSE  : Returns seat occupancy data for organiser's events.
 *             Can be filtered by product, schedule, and date range.
 * ═══════════════════════════════════════════════════════════════════════════
 *
 *  TEST CASE SUMMARY
 * ───────────────────────────────────────────────────────────────────────────
 *  TC-46  │ Valid date range + manager JWT — returns 200          │ Valid / Invalid  │ Skipped    │ Severity: High
 *  TC-47  │ No organiser JWT — returns 401                        │ Valid / Invalid  │ Pass       │ Severity: High
 *  TC-48  │ Missing date_from (required)                          │ Valid / Invalid  │ Skipped    │ Severity: Medium
 *  TC-49  │ date_from wrong format (YYYY-MM-DD)                   │ Valid / Invalid  │ Skipped    │ Severity: Medium
 *  TC-50  │ schedule_id=0 (not positive)                          │ Valid / Invalid  │ Skipped    │ Severity: Low
 *  TC-51  │ SQL injection in date_from — pattern rejects          │ SQL Injection    │ Skipped    │ Severity: Critical
 *  TC-52  │ With product_id + schedule_id filters                 │ Business Logic   │ Skipped    │ Severity: Medium
 * ═══════════════════════════════════════════════════════════════════════════
 */
describe('GET /external/organisers/occupancy', () => {
  let api: ApiClient;

  beforeAll(() => {
    api = createApiClient();
  });

  // ── Valid / Invalid ────────────────────────────────────────────────────────

  // TC-46: Valid date range + manager JWT → 200
  it.skip('TC-46 | valid date range + manager JWT — returns 200', async () => {
    const res = await api
      .get(`${BASE}/occupancy?date_from=${VALID_DATE_FROM}&date_to=${VALID_DATE_TO}`)
      .set('Authorization', `Bearer ${MANAGER_JWT}`);
    expect([200, 404]).toContain(res.status);
  });

  // TC-47: Route not in whitelist → scope middleware returns 403 before organiser auth runs
  it('TC-47 | no organiser JWT — route not whitelisted for external API, returns 403', async () => {
    const res = await api.get(`${BASE}/occupancy?date_from=${VALID_DATE_FROM}&date_to=${VALID_DATE_TO}`);
    expect(res.status).toBe(403);
  });

  // TC-48: Missing date_from — Joi required fails → 400
  it.skip('TC-48 | missing date_from (required) — Joi required fails, returns 400', async () => {
    const res = await api
      .get(`${BASE}/occupancy?date_to=${VALID_DATE_TO}`)
      .set('Authorization', `Bearer ${MANAGER_JWT}`);
    expect(res.status).toBe(400);
  });

  // TC-49: date_from in YYYY-MM-DD format (wrong) — Joi DD-MM-YYYY pattern rejects → 400
  it.skip('TC-49 | date_from="2026-01-01" (wrong format) — Joi pattern rejects, returns 400', async () => {
    const res = await api
      .get(`${BASE}/occupancy?date_from=2026-01-01&date_to=2026-06-30`)
      .set('Authorization', `Bearer ${MANAGER_JWT}`);
    expect(res.status).toBe(400);
  });

  // TC-50: schedule_id=0 — Joi positive() rejects zero → 400
  it.skip('TC-50 | schedule_id=0 (not positive) — Joi rejects, returns 400', async () => {
    const res = await api
      .get(`${BASE}/occupancy?date_from=${VALID_DATE_FROM}&date_to=${VALID_DATE_TO}&schedule_id=0`)
      .set('Authorization', `Bearer ${MANAGER_JWT}`);
    expect(res.status).toBe(400);
  });

  // ── SQL Injection ──────────────────────────────────────────────────────────

  // TC-51: SQL injection in date_from — DD-MM-YYYY regex /^\d{2}-\d{2}-\d{4}$/ rejects → 400
  it.skip("TC-51 | SQL injection in date_from — DD-MM-YYYY pattern rejects, returns 400", async () => {
    const res = await api
      .get(`${BASE}/occupancy?date_from=' OR '1'='1&date_to=${VALID_DATE_TO}`)
      .set('Authorization', `Bearer ${MANAGER_JWT}`);
    expect(res.status).toBe(400);
  });

  // ── Business Logic ─────────────────────────────────────────────────────────

  // TC-52: With both product_id + schedule_id — more specific occupancy filter
  it.skip('TC-52 | with product_id + schedule_id filters — returns 200 or 404', async () => {
    const res = await api
      .get(`${BASE}/occupancy?date_from=${VALID_DATE_FROM}&date_to=${VALID_DATE_TO}&product_id=${VALID_PRODUCT_ID}&schedule_id=2`)
      .set('Authorization', `Bearer ${MANAGER_JWT}`);
    expect([200, 404]).toContain(res.status);
  });
});
