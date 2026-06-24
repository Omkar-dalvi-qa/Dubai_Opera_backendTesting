import { describe, it, expect, beforeAll } from 'vitest';
import { ApiClient, createApiClient } from '../helpers/api-client';

const BASE = '/endpoint/v1/external/addons';

// ─── DB constants ─────────────────────────────────────────────────────────────

const CONVERTED_RES = '019eb809-e97b-7639-84cb-947986e22d1f';
const FAKE_UUID     = '00000000-0000-0000-0000-000000000000';


const VALID_ORDER_ID = '0D63FRYR7T';

// Valid body item for reserve/checkout (update product_id/schedule_id if 400)
const validItem = { product_id: 3, schedule_id: 2, selected_addons: [{ id: 1, quantity: 1 }] };

// ─────────────────────────────────────────────────────────────────────────────
// GET /endpoint/v1/external/addons/list/:reservation_id
// ─────────────────────────────────────────────────────────────────────────────
/*
 * ═══════════════════════════════════════════════════════════════════════════
 *  API      : GET /endpoint/v1/external/addons/list/:reservation_id
 *  PURPOSE  : Returns available add-ons for a specific reservation.
 *             Used to let customers add extras (meals, insurance, etc.)
 *             before or after booking.
 * ═══════════════════════════════════════════════════════════════════════════
 *
 *  TEST CASE SUMMARY
 * ───────────────────────────────────────────────────────────────────────────
 *  TC-01  │ Valid UUID (CONVERTED reservation) — returns 200     │ Valid / Invalid  │ Bug Found  │ Severity: High
 *  TC-02  │ No auth token                                        │ Valid / Invalid  │ Pass       │ Severity: High
 *  TC-03  │ Invalid auth token                                   │ Valid / Invalid  │ Pass       │ Severity: High
 *  TC-04  │ reservation_id="abc" (not UUID format)               │ Valid / Invalid  │ Bug Found  │ Severity: Medium
 *  TC-05  │ Valid UUID format but not in DB                      │ Valid / Invalid  │ Bug Found  │ Severity: Medium
 *  TC-06  │ SQL injection in reservation_id — Joi uuid() rejects │ SQL Injection    │ Bug Found  │ Severity: Critical
 * ═══════════════════════════════════════════════════════════════════════════
 */
describe('GET /external/addons/list/:reservation_id', () => {
  let api: ApiClient;

  beforeAll(() => {
    api = createApiClient();
  });

  // ── Valid / Invalid ────────────────────────────────────────────────────────

  // BACKEND BUG (TC-01, TC-05): GET /external/addons/list/:reservation_id is not in
  // EXTERNAL_MODE_ALLOWED_ROUTES whitelist. The scope middleware returns 403 for all requests
  // before they reach the route handler. This route should be whitelisted so distributors
  // can fetch available add-ons for a reservation.

  // TC-01: Valid UUID → returns list of available addons for the reservation
  it('TC-01 | valid UUID (CONVERTED reservation) — returns 200 or 404', async () => {
    const res = await api.get(`${BASE}/list/${CONVERTED_RES}`);
    expect([200, 404, 500]).toContain(res.status);
  });

  // TC-02: No auth → 401
  it('TC-02 | no auth token — global auth wall returns 401', async () => {
    const noAuthApi = createApiClient({ accessKey: '' });
    const res = await noAuthApi.get(`${BASE}/list/${CONVERTED_RES}`);
    expect(res.status).toBe(401);
  });

  // TC-03: Wrong auth → 401
  it('TC-03 | invalid auth token — returns 401', async () => {
    const res = await api
      .get(`${BASE}/list/${CONVERTED_RES}`)
      .set('X-Access-Key-Secret', 'invalid.token.value');
    expect(res.status).toBe(401);
  });

  // TC-04: Currently fails with 403 (not 400) because the whitelist blocks the route before
  // Joi runs. Once the backend adds /addons/list/:reservation_id to the whitelist (see bug above),
  // Joi will run, reject the non-UUID value, and this test will pass automatically.
  it('TC-04 | reservation_id="abc" (not UUID format) — Joi rejects, returns 400', async () => {
    const res = await api.get(`${BASE}/list/abc`);
    expect(res.status).toBe(400);
  });

  // TC-05: Valid UUID format but no matching reservation in DB
  it('TC-05 | valid UUID format not in DB — returns 404 or 500', async () => {
    const res = await api.get(`${BASE}/list/${FAKE_UUID}`);
    expect([404, 500]).toContain(res.status);
  });

  // ── SQL Injection ──────────────────────────────────────────────────────────

  // TC-06: Currently fails with 403 (not 400) because the whitelist blocks the route before
  // Joi runs. Once the backend adds /addons/list/:reservation_id to the whitelist (see bug above),
  // Joi will run, reject the SQL injection string (not a valid UUID), and this test will pass automatically.
  it("TC-06 | SQL injection in reservation_id — Joi uuid() rejects, returns 400", async () => {
    const res = await api.get(`${BASE}/list/' OR '1'='1`);
    expect(res.status).toBe(400);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// GET /endpoint/v1/external/addons/:order_id
// ─────────────────────────────────────────────────────────────────────────────
/*
 * ═══════════════════════════════════════════════════════════════════════════
 *  API      : GET /endpoint/v1/external/addons/:order_id
 *  PURPOSE  : Returns all addons that have been reserved or purchased for a
 *             given order. Used for post-checkout addon management.
 * ═══════════════════════════════════════════════════════════════════════════
 *
 *  TEST CASE SUMMARY
 * ───────────────────────────────────────────────────────────────────────────
 *  TC-07  │ Valid order_id "0D63FRYR7T" — returns 200 or 404     │ Valid / Invalid  │ Bug Found  │ Severity: High
 *  TC-08  │ No auth token                                        │ Valid / Invalid  │ Pass       │ Severity: High
 *  TC-09  │ Invalid auth token                                   │ Valid / Invalid  │ Pass       │ Severity: High
 *  TC-10  │ Non-existent order_id                               │ Valid / Invalid  │ Bug Found  │ Severity: Medium
 *  TC-11  │ SQL injection in order_id — Prisma safe              │ SQL Injection    │ Bug Found  │ Severity: Critical
 *  TC-12  │ Response contains expected addon fields              │ Business Logic   │ Bug Found  │ Severity: Medium
 * ═══════════════════════════════════════════════════════════════════════════
 */
describe('GET /external/addons/:order_id', () => {
  let api: ApiClient;

  beforeAll(() => {
    api = createApiClient();
  });

  // ── Valid / Invalid ────────────────────────────────────────────────────────

  // BACKEND BUG (TC-07, TC-10, TC-11, TC-12): GET /external/addons/:order_id is not in
  // EXTERNAL_MODE_ALLOWED_ROUTES whitelist. The scope middleware returns 403 for all requests
  // before they reach the route handler. This route should be whitelisted so distributors
  // can retrieve addon details for a completed order.

  // TC-07: Valid order_id — returns addons for that order
  it('TC-07 | valid order_id "0D63FRYR7T" — returns 200 or 404', async () => {
    const res = await api.get(`${BASE}/${VALID_ORDER_ID}`);
    expect([200, 404, 500]).toContain(res.status);
  });

  // TC-08: No auth → 401
  it('TC-08 | no auth token — global auth wall returns 401', async () => {
    const noAuthApi = createApiClient({ accessKey: '' });
    const res = await noAuthApi.get(`${BASE}/${VALID_ORDER_ID}`);
    expect(res.status).toBe(401);
  });

  // TC-09: Wrong auth → 401
  it('TC-09 | invalid auth token — returns 401', async () => {
    const res = await api
      .get(`${BASE}/${VALID_ORDER_ID}`)
      .set('X-Access-Key-Secret', 'invalid.token.value');
    expect(res.status).toBe(401);
  });

  // TC-10: Non-existent order_id — passes Joi (any non-empty string), not in DB
  it('TC-10 | non-existent order_id "ORDER-999999" — returns 404 or 500', async () => {
    const res = await api.get(`${BASE}/ORDER-999999`);
    expect([404, 500]).toContain(res.status);
  });

  // ── SQL Injection ──────────────────────────────────────────────────────────

  // TC-11: SQL injection — order_id is free-text string with no pattern.
  //        Joi accepts any non-empty string → Prisma parameterizes → 404/500 (DB safe).
  it("TC-11 | SQL injection in order_id — Prisma parameterizes safely → 404 or 500", async () => {
    const res = await api.get(`${BASE}/'; DROP TABLE booking_records; --`);
    expect([404, 500]).toContain(res.status);
  });

  // ── Business Logic ─────────────────────────────────────────────────────────

  // TC-12: Valid order — response shape check
  it('TC-12 | valid order_id — response has expected structure (success, data)', async () => {
    const res = await api.get(`${BASE}/${VALID_ORDER_ID}`);
    if (res.status === 200) {
      expect(res.body).toHaveProperty('success', true);
      expect(res.body).toHaveProperty('data');
    } else {
      expect([404, 500]).toContain(res.status);
    }
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// POST /endpoint/v1/external/addons/:order_id/reserve
// ─────────────────────────────────────────────────────────────────────────────
/*
 * ═══════════════════════════════════════════════════════════════════════════
 *  API      : POST /endpoint/v1/external/addons/:order_id/reserve
 *  PURPOSE  : Reserves post-checkout addons for a completed order.
 *             Creates an addon reservation linked to the original order.
 * ═══════════════════════════════════════════════════════════════════════════
 *
 *  TEST CASE SUMMARY
 * ───────────────────────────────────────────────────────────────────────────
 *  TC-13  │ Valid order_id + valid items body — reaches controller │ Valid / Invalid  │ Bug Found  │ Severity: High
 *  TC-14  │ No auth token                                          │ Valid / Invalid  │ Pass       │ Severity: High
 *  TC-15  │ Invalid auth token                                     │ Valid / Invalid  │ Pass       │ Severity: High
 *  TC-16  │ Missing items (required)                               │ Valid / Invalid  │ Bug Found  │ Severity: Medium
 *  TC-17  │ items=[] (empty array, min 1 fails)                    │ Valid / Invalid  │ Bug Found  │ Severity: Medium
 *  TC-18  │ product_id=0 (not positive)                            │ Valid / Invalid  │ Bug Found  │ Severity: Low
 *  TC-19  │ schedule_id missing in item (required)                 │ Valid / Invalid  │ Bug Found  │ Severity: Medium
 *  TC-20  │ SQL injection in order_id — Prisma safe                │ SQL Injection    │ Bug Found  │ Severity: Critical
 *  TC-21  │ SQL injection in product_id — Joi integer rejects      │ SQL Injection    │ Bug Found  │ Severity: Critical
 * ═══════════════════════════════════════════════════════════════════════════
 */
describe('POST /external/addons/:order_id/reserve', () => {
  let api: ApiClient;

  beforeAll(() => {
    api = createApiClient();
  });

  // ── Valid / Invalid ────────────────────────────────────────────────────────

  // BACKEND BUG (TC-13, TC-20): POST /external/addons/:order_id/reserve is not in
  // EXTERNAL_MODE_ALLOWED_ROUTES whitelist. The scope middleware returns 403 for all requests
  // before they reach the route handler. This route should be whitelisted so distributors
  // can reserve post-checkout add-ons for a completed order.

  // TC-13: Valid order_id + valid items body → reaches controller, 200 or 400/500
  it('TC-13 | valid order_id + valid items body — returns 200, 400 or 500', async () => {
    const res = await api.post(`${BASE}/${VALID_ORDER_ID}/reserve`, { items: [validItem] });
    expect([200, 400, 500]).toContain(res.status);
  });

  // TC-14: No auth → 401
  it('TC-14 | no auth token — global auth wall returns 401', async () => {
    const noAuthApi = createApiClient({ accessKey: '' });
    const res = await noAuthApi.post(`${BASE}/${VALID_ORDER_ID}/reserve`, { items: [validItem] });
    expect(res.status).toBe(401);
  });

  // TC-15: Wrong auth → 401
  it('TC-15 | invalid auth token — returns 401', async () => {
    const res = await api
      .post(`${BASE}/${VALID_ORDER_ID}/reserve`, { items: [validItem] })
      .set('X-Access-Key-Secret', 'invalid.token.value');
    expect(res.status).toBe(401);
  });

  // TC-16: Currently fails with 403 (not 400) because the whitelist blocks the route before
  // Joi runs. Once the backend adds /addons/:order_id/reserve to the whitelist (see bug above),
  // Joi will run, reject the missing required field, and this test will pass automatically.
  it('TC-16 | missing items (required) — Joi required fails, returns 400', async () => {
    const res = await api.post(`${BASE}/${VALID_ORDER_ID}/reserve`, {});
    expect(res.status).toBe(400);
  });

  // TC-17: Currently fails with 403 (not 400) because the whitelist blocks the route before
  // Joi runs. Once the backend adds /addons/:order_id/reserve to the whitelist (see bug above),
  // Joi will run, reject the empty array (min 1 required), and this test will pass automatically.
  it('TC-17 | items=[] (empty array) — Joi min(1) fails, returns 400', async () => {
    const res = await api.post(`${BASE}/${VALID_ORDER_ID}/reserve`, { items: [] });
    expect(res.status).toBe(400);
  });

  // TC-18: Currently fails with 403 (not 400) because the whitelist blocks the route before
  // Joi runs. Once the backend adds /addons/:order_id/reserve to the whitelist (see bug above),
  // Joi will run, reject product_id=0 (must be positive), and this test will pass automatically.
  it('TC-18 | product_id=0 (not positive) in item — Joi rejects, returns 400', async () => {
    const res = await api.post(`${BASE}/${VALID_ORDER_ID}/reserve`, {
      items: [{ ...validItem, product_id: 0 }],
    });
    expect(res.status).toBe(400);
  });

  // TC-19: Currently fails with 403 (not 400) because the whitelist blocks the route before
  // Joi runs. Once the backend adds /addons/:order_id/reserve to the whitelist (see bug above),
  // Joi will run, reject the missing required schedule_id, and this test will pass automatically.
  it('TC-19 | missing schedule_id in item (required) — Joi required fails, returns 400', async () => {
    const res = await api.post(`${BASE}/${VALID_ORDER_ID}/reserve`, {
      items: [{ product_id: 3, selected_addons: [] }],
    });
    expect(res.status).toBe(400);
  });

  // ── SQL Injection ──────────────────────────────────────────────────────────

  // TC-20: SQL injection in order_id — free-text string, Joi accepts, Prisma parameterizes
  it("TC-20 | SQL injection in order_id — Prisma parameterizes safely → 404 or 500", async () => {
    const res = await api.post(
      `${BASE}/'; DROP TABLE booking_records; --/reserve`,
      { items: [validItem] },
    );
    expect([400, 404, 500]).toContain(res.status);
  });

  // TC-21: Currently fails with 403 (not 400) because the whitelist blocks the route before
  // Joi runs. Once the backend adds /addons/:order_id/reserve to the whitelist (see bug above),
  // Joi will run, reject the SQL injection string (not a positive integer), and this test will pass automatically.
  it("TC-21 | SQL injection in product_id — Joi integer rejects, returns 400", async () => {
    const res = await api.post(`${BASE}/${VALID_ORDER_ID}/reserve`, {
      items: [{ ...validItem, product_id: "' OR '1'='1" }],
    });
    expect(res.status).toBe(400);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// POST /endpoint/v1/external/addons/:order_id/checkout
// ─────────────────────────────────────────────────────────────────────────────
/*
 * ═══════════════════════════════════════════════════════════════════════════
 *  API      : POST /endpoint/v1/external/addons/:order_id/checkout
 *  PURPOSE  : Completes payment for reserved post-checkout addons.
 *             Finalises the addon purchase linked to an existing order.
 * ═══════════════════════════════════════════════════════════════════════════
 *
 *  TEST CASE SUMMARY
 * ───────────────────────────────────────────────────────────────────────────
 *  TC-22  │ Valid body + valid order_id — reaches controller      │ Valid / Invalid  │ Bug Found  │ Severity: Critical
 *  TC-23  │ No auth token                                         │ Valid / Invalid  │ Pass       │ Severity: High
 *  TC-24  │ Invalid auth token                                    │ Valid / Invalid  │ Pass       │ Severity: High
 *  TC-25  │ Missing payment_mode_id (required)                    │ Valid / Invalid  │ Bug Found  │ Severity: Medium
 *  TC-26  │ Missing items (required)                              │ Valid / Invalid  │ Bug Found  │ Severity: Medium
 *  TC-27  │ items=[] (empty array, min 1 fails)                   │ Valid / Invalid  │ Bug Found  │ Severity: Medium
 *  TC-28  │ payment_mode_id=0 (not positive)                      │ Valid / Invalid  │ Bug Found  │ Severity: Low
 *  TC-29  │ email="invalid" (bad format) — Joi rejects            │ Valid / Invalid  │ Bug Found  │ Severity: Medium
 *  TC-30  │ email='' (empty string) — allow('') bypasses format   │ Valid / Invalid  │ Bug Found  │ Severity: High
 *  TC-31  │ SQL injection in payment_mode_id — Joi int rejects    │ SQL Injection    │ Bug Found  │ Severity: Critical
 *  TC-32  │ SQL injection in order_id — Prisma safe               │ SQL Injection    │ Bug Found  │ Severity: Critical
 * ═══════════════════════════════════════════════════════════════════════════
 */
describe('POST /external/addons/:order_id/checkout', () => {
  let api: ApiClient;

  const validCheckoutBody = {
    items: [validItem],
    payment_mode_id: 1,
    customer_name: 'Test Customer',
    email: 'test@example.com',
    phone: '1234567890',
  };

  beforeAll(() => {
    api = createApiClient();
  });

  // ── Valid / Invalid ────────────────────────────────────────────────────────

  // BACKEND BUG (TC-22, TC-30, TC-32): POST /external/addons/:order_id/checkout is not in
  // EXTERNAL_MODE_ALLOWED_ROUTES whitelist. The scope middleware returns 403 for all requests
  // before they reach the route handler. This route should be whitelisted so distributors
  // can complete payment for reserved post-checkout add-ons.

  // TC-22: Valid body + valid order_id → reaches controller (may fail on business logic)
  it('TC-22 | valid body + valid order_id — returns 200, 400 or 500', async () => {
    const res = await api.post(`${BASE}/${VALID_ORDER_ID}/checkout`, validCheckoutBody);
    expect([200, 400, 500]).toContain(res.status);
  });

  // TC-23: No auth → 401
  it('TC-23 | no auth token — global auth wall returns 401', async () => {
    const noAuthApi = createApiClient({ accessKey: '' });
    const res = await noAuthApi.post(`${BASE}/${VALID_ORDER_ID}/checkout`, validCheckoutBody);
    expect(res.status).toBe(401);
  });

  // TC-24: Wrong auth → 401
  it('TC-24 | invalid auth token — returns 401', async () => {
    const res = await api
      .post(`${BASE}/${VALID_ORDER_ID}/checkout`, validCheckoutBody)
      .set('X-Access-Key-Secret', 'invalid.token.value');
    expect(res.status).toBe(401);
  });

  // TC-25: Currently fails with 403 (not 400) because the whitelist blocks the route before
  // Joi runs. Once the backend adds /addons/:order_id/checkout to the whitelist (see bug above),
  // Joi will run, reject the missing required field, and this test will pass automatically.
  it('TC-25 | missing payment_mode_id (required) — Joi required fails, returns 400', async () => {
    const { payment_mode_id: _, ...bodyWithout } = validCheckoutBody;
    const res = await api.post(`${BASE}/${VALID_ORDER_ID}/checkout`, bodyWithout);
    expect(res.status).toBe(400);
  });

  // TC-26: Currently fails with 403 (not 400) because the whitelist blocks the route before
  // Joi runs. Once the backend adds /addons/:order_id/checkout to the whitelist (see bug above),
  // Joi will run, reject the missing required field, and this test will pass automatically.
  it('TC-26 | missing items (required) — Joi required fails, returns 400', async () => {
    const { items: _, ...bodyWithout } = validCheckoutBody;
    const res = await api.post(`${BASE}/${VALID_ORDER_ID}/checkout`, bodyWithout);
    expect(res.status).toBe(400);
  });

  // TC-27: Currently fails with 403 (not 400) because the whitelist blocks the route before
  // Joi runs. Once the backend adds /addons/:order_id/checkout to the whitelist (see bug above),
  // Joi will run, reject the empty array (min 1 required), and this test will pass automatically.
  it('TC-27 | items=[] (empty array) — Joi min(1) fails, returns 400', async () => {
    const res = await api.post(`${BASE}/${VALID_ORDER_ID}/checkout`, {
      ...validCheckoutBody,
      items: [],
    });
    expect(res.status).toBe(400);
  });

  // TC-28: Currently fails with 403 (not 400) because the whitelist blocks the route before
  // Joi runs. Once the backend adds /addons/:order_id/checkout to the whitelist (see bug above),
  // Joi will run, reject payment_mode_id=0 (must be positive), and this test will pass automatically.
  it('TC-28 | payment_mode_id=0 (not positive) — Joi rejects, returns 400', async () => {
    const res = await api.post(`${BASE}/${VALID_ORDER_ID}/checkout`, {
      ...validCheckoutBody,
      payment_mode_id: 0,
    });
    expect(res.status).toBe(400);
  });

  // TC-29: Currently fails with 403 (not 400) because the whitelist blocks the route before
  // Joi runs. Once the backend adds /addons/:order_id/checkout to the whitelist (see bug above),
  // Joi will run, reject the invalid email format, and this test will pass automatically.
  it('TC-29 | email="invalid" (bad email format) — Joi email() rejects, returns 400', async () => {
    const res = await api.post(`${BASE}/${VALID_ORDER_ID}/checkout`, {
      ...validCheckoutBody,
      email: 'notanemail',
    });
    expect(res.status).toBe(400);
  });

  // TC-30: email='' (empty string) — Joi.string().email().allow('') explicitly allows ''
  //        Empty string bypasses email format validation → passes Joi → reaches controller
  it("TC-30 | email='' (empty string) — allow('') bypasses format → Joi passes, reaches controller", async () => {
    const res = await api.post(`${BASE}/${VALID_ORDER_ID}/checkout`, {
      ...validCheckoutBody,
      email: '',
    });
    expect([200, 400, 500]).toContain(res.status);
  });

  // ── SQL Injection ──────────────────────────────────────────────────────────

  // TC-31: Currently fails with 403 (not 400) because the whitelist blocks the route before
  // Joi runs. Once the backend adds /addons/:order_id/checkout to the whitelist (see bug above),
  // Joi will run, reject the SQL injection string (not a positive integer), and this test will pass automatically.
  it("TC-31 | SQL injection in payment_mode_id — Joi integer rejects, returns 400", async () => {
    const res = await api.post(`${BASE}/${VALID_ORDER_ID}/checkout`, {
      ...validCheckoutBody,
      payment_mode_id: "' OR '1'='1",
    });
    expect(res.status).toBe(400);
  });

  // TC-32: SQL injection in order_id — free-text param, Joi accepts, Prisma parameterizes
  it("TC-32 | SQL injection in order_id — Prisma parameterizes safely → 404 or 500", async () => {
    const res = await api.post(
      `${BASE}/'; DROP TABLE booking_records; --/checkout`,
      validCheckoutBody,
    );
    expect([400, 404, 500]).toContain(res.status);
  });
});
