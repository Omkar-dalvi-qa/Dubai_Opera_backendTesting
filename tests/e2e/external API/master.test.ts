import { describe, it, expect, beforeAll } from 'vitest';
import { ApiClient, createApiClient } from '../helpers/api-client';

const BASE = '/endpoint/v1/external/master';


/*
 * ═══════════════════════════════════════════════════════════════════════════
 *  API      : GET /endpoint/v1/external/master/categories
 *  PURPOSE  : Returns all event categories for the given product type.
 *             Used to populate category filter dropdowns in distributor UIs.
 * ═══════════════════════════════════════════════════════════════════════════
 *
 *  TEST CASE SUMMARY
 * ───────────────────────────────────────────────────────────────────────────
 *  TC-01  │ product_type=EVENT (required, valid enum)            │ Valid / Invalid  │ Bug Found  │ Severity: High
 *  TC-02  │ No auth token                                        │ Valid / Invalid  │ Pass       │ Severity: High
 *  TC-03  │ Invalid auth token                                   │ Valid / Invalid  │ Pass       │ Severity: High
 *  TC-04  │ Missing product_type (required)                      │ Valid / Invalid  │ Bug Found  │ Severity: Medium
 *  TC-05  │ product_type=INVALID (bad enum value)                │ Valid / Invalid  │ Bug Found  │ Severity: Medium
 *  TC-06  │ product_type=COURSE (second enum value)              │ Valid / Invalid  │ Bug Found  │ Severity: Medium
 *  TC-07  │ SQL injection in product_type — Joi enum rejects     │ SQL Injection    │ Bug Found  │ Severity: Critical
 *  TC-08  │ product_type=CASH_CARD — returns categories list     │ Business Logic   │ Bug Found  │ Severity: Medium
 * ═══════════════════════════════════════════════════════════════════════════
 */
describe('GET /external/master/categories', () => {
  let api: ApiClient;

  beforeAll(() => {
    api = createApiClient();
  });

  // ── Valid / Invalid ────────────────────────────────────────────────────────

  // BACKEND BUG (TC-01, TC-06, TC-08): GET /external/master/categories is not in
  // EXTERNAL_MODE_ALLOWED_ROUTES whitelist. The scope middleware returns 403 for all requests
  // before they reach the route handler. This route should be whitelisted so distributors
  // can fetch category data for product filtering.

  // TC-01: product_type=EVENT — required field with valid enum value
  it('TC-01 | product_type=EVENT (required, valid) — returns 200 with categories list', async () => {
    const res = await api.get(`${BASE}/categories?product_type=EVENT`);
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
  });

  // TC-02: No auth → 401
  it('TC-02 | no auth token — global auth wall returns 401', async () => {
    const noAuthApi = createApiClient({ accessKey: '' });
    const res = await noAuthApi.get(`${BASE}/categories?product_type=EVENT`);
    expect(res.status).toBe(401);
  });

  // TC-03: Invalid auth → 401
  it('TC-03 | invalid auth token — returns 401', async () => {
    const res = await api
      .get(`${BASE}/categories?product_type=EVENT`)
      .set('X-Access-Key-Secret', 'invalid.token.value');
    expect(res.status).toBe(401);
  });

  // TC-04: Currently fails with 403 (not 400) because the whitelist blocks the route before
  // Joi runs. Once the backend adds /master/categories to the whitelist (see bug above),
  // Joi will run, reject the missing required field, and this test will pass automatically.
  it('TC-04 | missing product_type (required) — Joi required fails, returns 400', async () => {
    const res = await api.get(`${BASE}/categories`);
    expect(res.status).toBe(400);
  });

  // TC-05: Currently fails with 403 (not 400) because the whitelist blocks the route before
  // Joi runs. Once the backend adds /master/categories to the whitelist (see bug above),
  // Joi will run, reject the invalid enum value, and this test will pass automatically.
  it('TC-05 | product_type=INVALID (not in enum) — Joi rejects, returns 400', async () => {
    const res = await api.get(`${BASE}/categories?product_type=INVALID`);
    expect(res.status).toBe(400);
  });

  // TC-06: product_type=COURSE — second valid enum value
  it('TC-06 | product_type=COURSE — valid enum, returns 200', async () => {
    const res = await api.get(`${BASE}/categories?product_type=COURSE`);
    expect([200, 404]).toContain(res.status);
  });

  // ── SQL Injection ──────────────────────────────────────────────────────────

  // TC-07: Currently fails with 403 (not 400) because the whitelist blocks the route before
  // Joi runs. Once the backend adds /master/categories to the whitelist (see bug above),
  // Joi will run, reject the SQL injection string (not a valid enum value), and this test
  // will pass automatically.
  it("TC-07 | SQL injection in product_type — Joi valid() rejects, returns 400", async () => {
    const res = await api.get(`${BASE}/categories?product_type=' OR '1'='1`);
    expect(res.status).toBe(400);
  });

  // ── Business Logic ─────────────────────────────────────────────────────────

  // TC-08: product_type=CASH_CARD — valid enum, returns categories for cash card products
  it('TC-08 | product_type=CASH_CARD — valid enum, returns 200 with data', async () => {
    const res = await api.get(`${BASE}/categories?product_type=CASH_CARD`);
    expect([200, 404]).toContain(res.status);
    if (res.status === 200) {
      expect(res.body.success).toBe(true);
    }
  });
});


/*
 * ═══════════════════════════════════════════════════════════════════════════
 *  API      : GET /endpoint/v1/external/master/screens
 *  PURPOSE  : Returns all event screens (venues/halls) accessible to the distributor.
 *             No query params — no validateRequest middleware on this route.
 * ═══════════════════════════════════════════════════════════════════════════
 *
 *  TEST CASE SUMMARY
 * ───────────────────────────────────────────────────────────────────────────
 *  TC-09  │ Valid request — returns screens list                 │ Valid / Invalid  │ Bug Found  │ Severity: High
 *  TC-10  │ No auth token                                        │ Valid / Invalid  │ Pass       │ Severity: High
 *  TC-11  │ Invalid auth token                                   │ Valid / Invalid  │ Pass       │ Severity: High
 *  TC-12  │ Response contains expected screen fields             │ Business Logic   │ Bug Found  │ Severity: Medium
 * ═══════════════════════════════════════════════════════════════════════════
 */
describe('GET /external/master/screens', () => {
  let api: ApiClient;

  beforeAll(() => {
    api = createApiClient();
  });

  // ── Valid / Invalid ────────────────────────────────────────────────────────

  // BACKEND BUG (TC-09, TC-12): GET /external/master/screens is not in
  // EXTERNAL_MODE_ALLOWED_ROUTES whitelist. The scope middleware returns 403 for all requests
  // before they reach the route handler. This route should be whitelisted so distributors
  // can fetch screen/venue data.

  // TC-09: No query params needed — returns all screens for distributor
  it('TC-09 | valid request — returns 200 with screens list', async () => {
    const res = await api.get(`${BASE}/screens`);
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
  });

  // TC-10: No auth → 401
  it('TC-10 | no auth token — global auth wall returns 401', async () => {
    const noAuthApi = createApiClient({ accessKey: '' });
    const res = await noAuthApi.get(`${BASE}/screens`);
    expect(res.status).toBe(401);
  });

  // TC-11: Invalid auth → 401
  it('TC-11 | invalid auth token — returns 401', async () => {
    const res = await api
      .get(`${BASE}/screens`)
      .set('X-Access-Key-Secret', 'invalid.token.value');
    expect(res.status).toBe(401);
  });

  // ── Business Logic ─────────────────────────────────────────────────────────

  // TC-12: Response contains expected screen data shape
  it('TC-12 | response contains expected screen fields (success, data)', async () => {
    const res = await api.get(`${BASE}/screens`);
    expect(res.status).toBe(200);
    expect(res.body).toHaveProperty('success', true);
    expect(res.body).toHaveProperty('data');
  });
});


/*
 * ═══════════════════════════════════════════════════════════════════════════
 *  API      : GET /endpoint/v1/external/master/payment-modes
 *  PURPOSE  : Returns all available payment modes (cash, card, UPG, etc.).
 *             Used to populate payment method dropdowns during checkout.
 *             No query params — no validateRequest middleware on this route.
 * ═══════════════════════════════════════════════════════════════════════════
 *
 *  TEST CASE SUMMARY
 * ───────────────────────────────────────────────────────────────────────────
 *  TC-13  │ Valid request — returns payment modes list           │ Valid / Invalid  │ Bug Found  │ Severity: Critical
 *  TC-14  │ No auth token                                        │ Valid / Invalid  │ Pass       │ Severity: High
 *  TC-15  │ Invalid auth token                                   │ Valid / Invalid  │ Pass       │ Severity: High
 *  TC-16  │ Response contains expected payment mode fields       │ Business Logic   │ Bug Found  │ Severity: Critical
 * ═══════════════════════════════════════════════════════════════════════════
 */
describe('GET /external/master/payment-modes', () => {
  let api: ApiClient;

  beforeAll(() => {
    api = createApiClient();
  });

  // ── Valid / Invalid ────────────────────────────────────────────────────────

  // BACKEND BUG (TC-13, TC-16): GET /external/master/payment-modes is not in
  // EXTERNAL_MODE_ALLOWED_ROUTES whitelist. The scope middleware returns 403 for all requests
  // before they reach the route handler. This route should be whitelisted so distributors
  // can fetch available payment methods during checkout.

  // TC-13: No query params needed — returns all payment modes
  it('TC-13 | valid request — returns 200 with payment modes list', async () => {
    const res = await api.get(`${BASE}/payment-modes`);
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
  });

  // TC-14: No auth → 401
  it('TC-14 | no auth token — global auth wall returns 401', async () => {
    const noAuthApi = createApiClient({ accessKey: '' });
    const res = await noAuthApi.get(`${BASE}/payment-modes`);
    expect(res.status).toBe(401);
  });

  // TC-15: Invalid auth → 401
  it('TC-15 | invalid auth token — returns 401', async () => {
    const res = await api
      .get(`${BASE}/payment-modes`)
      .set('X-Access-Key-Secret', 'invalid.token.value');
    expect(res.status).toBe(401);
  });

  // ── Business Logic ─────────────────────────────────────────────────────────

  // TC-16: Response contains expected payment mode data shape
  it('TC-16 | response contains expected payment mode fields (success, data)', async () => {
    const res = await api.get(`${BASE}/payment-modes`);
    expect(res.status).toBe(200);
    expect(res.body).toHaveProperty('success', true);
    expect(res.body).toHaveProperty('data');
  });
});
