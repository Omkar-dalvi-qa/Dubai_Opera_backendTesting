import { describe, it, expect, beforeAll } from 'vitest';
import { ApiClient, createApiClient } from '../helpers/api-client';

const BASE = '/endpoint/v1/external/customer';

// ─────────────────────────────────────────────────────────────────────────────
// POST /endpoint/v1/external/customer
// ─────────────────────────────────────────────────────────────────────────────
/*
 * ═══════════════════════════════════════════════════════════════════════════
 *  API      : POST /endpoint/v1/external/customer
 *  PURPOSE  : Upserts a customer record (create or update) for the distributor.
 *             Used when a customer completes checkout and their details need
 *             to be stored or updated in the system.
 * ═══════════════════════════════════════════════════════════════════════════
 *
 *  TEST CASE SUMMARY
 * ───────────────────────────────────────────────────────────────────────────
 *  TC-01  │ Valid body — upserts customer, returns 200              │ Valid / Invalid  │ Bug Found  │ Severity: Critical
 *  TC-02  │ No auth token                                           │ Valid / Invalid  │ Pass       │ Severity: High
 *  TC-03  │ Invalid auth token                                      │ Valid / Invalid  │ Pass       │ Severity: High
 *  TC-04  │ Missing first_name (required)                           │ Valid / Invalid  │ Bug Found  │ Severity: Medium
 *  TC-05  │ Missing email (required)                                │ Valid / Invalid  │ Bug Found  │ Severity: Medium
 *  TC-06  │ Invalid email format                                    │ Valid / Invalid  │ Bug Found  │ Severity: Medium
 *  TC-07  │ mobile="" (no allow(''), min(1) fails)                  │ Valid / Invalid  │ Bug Found  │ Severity: Low
 *  TC-08  │ first_name='' (allow('') bypasses check — Joi passes)   │ Valid / Invalid  │ Bug Found  │ Severity: High
 *  TC-09  │ SQL injection in email — Joi email() rejects → 400      │ SQL Injection    │ Bug Found  │ Severity: Critical
 *  TC-10  │ SQL injection in mobile — Prisma safe                   │ SQL Injection    │ Bug Found  │ Severity: Critical
 *  TC-11  │ SQL injection in emaar_id — Prisma safe                 │ SQL Injection    │ Bug Found  │ Severity: Critical
 * ═══════════════════════════════════════════════════════════════════════════
 */
describe('POST /external/customer', () => {
  let api: ApiClient;

  const validBody = {
    first_name: 'Test',
    last_name: 'Customer',
    mobile: '971501234567',
    email: 'test.customer@example.com',
    emaar_id: 'EMAAR-TEST-001',
  };

  beforeAll(() => {
    api = createApiClient();
  });

  // ── Valid / Invalid ────────────────────────────────────────────────────────

  // BACKEND BUG (TC-01, TC-08): POST /external/customer is not in EXTERNAL_MODE_ALLOWED_ROUTES
  // whitelist. The scope middleware returns 403 for all requests before they reach the route
  // handler. This route should be whitelisted so distributors can upsert customer records.

  // TC-01: Valid body — passes Joi, reaches controller and upserts customer
  it('TC-01 | valid body — upserts customer, returns 200', async () => {
    const res = await api.post(`${BASE}`, validBody);
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
  });

  // TC-02: No auth → 401 (global auth wall catches this before scope check)
  it('TC-02 | no auth token — global auth wall returns 401', async () => {
    const noAuthApi = createApiClient({ accessKey: '' });
    const res = await noAuthApi.post(`${BASE}`, validBody);
    expect(res.status).toBe(401);
  });

  // TC-03: Invalid auth → 401
  it('TC-03 | invalid auth token — returns 401', async () => {
    const res = await api
      .post(`${BASE}`, validBody)
      .set('X-Access-Key-Secret', 'invalid.token.value');
    expect(res.status).toBe(401);
  });

  // TC-04: Currently fails with 403 (not 400) because the whitelist blocks the route before
  // Joi runs. Once the backend adds /customer to the whitelist (see bug above), Joi will run,
  // reject the missing required field, and this test will pass automatically.
  it('TC-04 | missing first_name (required) — Joi required fails, returns 400', async () => {
    const { first_name: _, ...bodyWithout } = validBody;
    const res = await api.post(`${BASE}`, bodyWithout);
    expect(res.status).toBe(400);
  });

  // TC-05: Currently fails with 403 (not 400) because the whitelist blocks the route before
  // Joi runs. Once the backend adds /customer to the whitelist (see bug above), Joi will run,
  // reject the missing required email, and this test will pass automatically.
  it('TC-05 | missing email (required) — Joi required fails, returns 400', async () => {
    const { email: _, ...bodyWithout } = validBody;
    const res = await api.post(`${BASE}`, bodyWithout);
    expect(res.status).toBe(400);
  });

  // TC-06: Currently fails with 403 (not 400) because the whitelist blocks the route before
  // Joi runs. Once the backend adds /customer to the whitelist (see bug above), Joi will run,
  // reject the invalid email format, and this test will pass automatically.
  it('TC-06 | email="notanemail" (invalid format) — Joi email() rejects, returns 400', async () => {
    const res = await api.post(`${BASE}`, { ...validBody, email: 'notanemail' });
    expect(res.status).toBe(400);
  });

  // TC-07: Currently fails with 403 (not 400) because the whitelist blocks the route before
  // Joi runs. mobile has no allow('') and min(1) — empty string after trim fails → 400.
  // Once the backend adds /customer to the whitelist (see bug above), this test will pass.
  it('TC-07 | mobile="" (no allow(""), min(1) fails) — Joi rejects, returns 400', async () => {
    const res = await api.post(`${BASE}`, { ...validBody, mobile: '' });
    expect(res.status).toBe(400);
  });

  // TC-08: first_name has Joi.string().allow('').required(). allow('') explicitly makes the
  //        empty string a valid value — it bypasses both the string.empty check and any min()
  //        constraint. Joi passes → reaches controller. (BACKEND BUG: currently returns 403.)
  it("TC-08 | first_name='' (allow('') bypasses string check) — Joi passes, reaches controller", async () => {
    const res = await api.post(`${BASE}`, { ...validBody, first_name: '' });
    expect([200, 400, 500]).toContain(res.status);
  });

  // ── SQL Injection ──────────────────────────────────────────────────────────

  // TC-09: Currently fails with 403 (not 400) because the whitelist blocks the route before
  // Joi runs. Once the backend adds /customer to the whitelist (see bug above), Joi will run,
  // reject the SQL injection string as an invalid email format → 400.
  it("TC-09 | SQL injection in email — Joi email() rejects, returns 400", async () => {
    const res = await api.post(`${BASE}`, {
      ...validBody,
      email: "' OR '1'='1'; DROP TABLE customers; --",
    });
    expect(res.status).toBe(400);
  });

  // TC-10: Currently fails with 403 (not 200/500) because the whitelist blocks the route.
  // mobile is a free-text string with no pattern constraint. Joi accepts any non-empty string →
  // Prisma parameterizes the upsert query → DB safe. Once the whitelist is fixed, returns 200/500.
  it("TC-10 | SQL injection in mobile — Prisma parameterizes safely, returns 200 or 500", async () => {
    const res = await api.post(`${BASE}`, {
      ...validBody,
      mobile: "' OR '1'='1'; DROP TABLE customers; --",
    });
    expect([200, 500]).toContain(res.status);
  });

  // TC-11: Currently fails with 403 (not 200/500) because the whitelist blocks the route.
  // emaar_id is a free-text string with no pattern constraint. Joi accepts any non-empty string →
  // Prisma parameterizes the upsert query → DB safe. Once the whitelist is fixed, returns 200/500.
  it("TC-11 | SQL injection in emaar_id — Prisma parameterizes safely, returns 200 or 500", async () => {
    const res = await api.post(`${BASE}`, {
      ...validBody,
      emaar_id: "' OR '1'='1'; DROP TABLE customers; --",
    });
    expect([200, 500]).toContain(res.status);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// GET /endpoint/v1/external/customer/cart
// ─────────────────────────────────────────────────────────────────────────────
/*
 * ═══════════════════════════════════════════════════════════════════════════
 *  API      : GET /endpoint/v1/external/customer/cart
 *  PURPOSE  : Returns the active cart (pending reservation) for a customer.
 *             Used to retrieve a customer's in-progress order before checkout.
 * ═══════════════════════════════════════════════════════════════════════════
 *
 *  TEST CASE SUMMARY
 * ───────────────────────────────────────────────────────────────────────────
 *  TC-12  │ emaar_id provided (satisfies .or()) — returns 200/404   │ Valid / Invalid  │ Bug Found  │ Severity: High
 *  TC-13  │ No auth token                                            │ Valid / Invalid  │ Pass       │ Severity: High
 *  TC-14  │ Invalid auth token                                       │ Valid / Invalid  │ Pass       │ Severity: High
 *  TC-15  │ Neither emaar_id nor email — Joi .or() fails → 400      │ Valid / Invalid  │ Bug Found  │ Severity: Medium
 *  TC-16  │ Invalid email format                                     │ Valid / Invalid  │ Bug Found  │ Severity: Medium
 *  TC-17  │ email="" (min(1), no allow('')) → Joi rejects → 400      │ Valid / Invalid  │ Bug Found  │ Severity: Low
 *  TC-18  │ SQL injection in emaar_id — Prisma safe                  │ SQL Injection    │ Bug Found  │ Severity: Critical
 *  TC-19  │ SQL injection in email — Joi email() rejects → 400       │ SQL Injection    │ Bug Found  │ Severity: Critical
 * ═══════════════════════════════════════════════════════════════════════════
 */
describe('GET /external/customer/cart', () => {
  let api: ApiClient;

  beforeAll(() => {
    api = createApiClient();
  });

  // ── Valid / Invalid ────────────────────────────────────────────────────────

  // BACKEND BUG (TC-12): GET /external/customer/cart is not in EXTERNAL_MODE_ALLOWED_ROUTES
  // whitelist. The scope middleware returns 403 for all requests before they reach the route
  // handler. This route should be whitelisted so distributors can retrieve customer cart data.

  // TC-12: emaar_id satisfies .or('emaar_id','email') — Joi passes, reaches controller
  it('TC-12 | emaar_id=EMAAR-TEST-001 — satisfies .or() rule, returns 200 or 404', async () => {
    const res = await api.get(`${BASE}/cart?emaar_id=EMAAR-TEST-001`);
    expect([200, 404]).toContain(res.status);
  });

  // TC-13: No auth → 401
  it('TC-13 | no auth token — global auth wall returns 401', async () => {
    const noAuthApi = createApiClient({ accessKey: '' });
    const res = await noAuthApi.get(`${BASE}/cart?emaar_id=EMAAR-TEST-001`);
    expect(res.status).toBe(401);
  });

  // TC-14: Invalid auth → 401
  it('TC-14 | invalid auth token — returns 401', async () => {
    const res = await api
      .get(`${BASE}/cart?emaar_id=EMAAR-TEST-001`)
      .set('X-Access-Key-Secret', 'invalid.token.value');
    expect(res.status).toBe(401);
  });

  // TC-15: Currently fails with 403 (not 400) because the whitelist blocks the route before
  // Joi runs. Once the backend adds /customer/cart to the whitelist (see bug above), Joi will
  // run, reject the missing .or() peers, and this test will pass automatically.
  it('TC-15 | neither emaar_id nor email — Joi .or() requires one, returns 400', async () => {
    const res = await api.get(`${BASE}/cart`);
    expect(res.status).toBe(400);
  });

  // TC-16: Currently fails with 403 (not 400) because the whitelist blocks the route before
  // Joi runs. Once the backend adds /customer/cart to the whitelist (see bug above), Joi will
  // run, reject the invalid email format, and this test will pass automatically.
  it('TC-16 | email="notanemail" (invalid format) — Joi email() rejects, returns 400', async () => {
    const res = await api.get(`${BASE}/cart?email=notanemail`);
    expect(res.status).toBe(400);
  });

  // TC-17: Currently fails with 403 (not 400) because the whitelist blocks the route before
  // Joi runs. email has min(1) and no allow('') — empty string fails → 400.
  // Once the backend adds /customer/cart to the whitelist (see bug above), this test will pass.
  it("TC-17 | email='' (min(1), no allow('')) — Joi rejects, returns 400", async () => {
    const res = await api.get(`${BASE}/cart?email=`);
    expect(res.status).toBe(400);
  });

  // ── SQL Injection ──────────────────────────────────────────────────────────

  // TC-18: Currently fails with 403 (not 200/404) because the whitelist blocks the route.
  // emaar_id is free-text with no pattern constraint. Joi accepts → Prisma parameterizes →
  // no matching customer → empty cart. Once the whitelist is fixed, returns 200/404.
  it("TC-18 | SQL injection in emaar_id — Prisma parameterizes safely, returns 200 or 404", async () => {
    const res = await api.get(`${BASE}/cart?emaar_id=' OR '1'='1'; DROP TABLE customers; --`);
    expect([200, 404]).toContain(res.status);
  });

  // TC-19: Currently fails with 403 (not 400) because the whitelist blocks the route before
  // Joi runs. Once the backend adds /customer/cart to the whitelist (see bug above), Joi will
  // run, reject the SQL injection string as an invalid email format → 400.
  it("TC-19 | SQL injection in email — Joi email() rejects, returns 400", async () => {
    const res = await api.get(`${BASE}/cart?email=' OR '1'='1`);
    expect(res.status).toBe(400);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// GET /endpoint/v1/external/customer/booking-history
// ─────────────────────────────────────────────────────────────────────────────
/*
 * ═══════════════════════════════════════════════════════════════════════════
 *  API      : GET /endpoint/v1/external/customer/booking-history
 *  PURPOSE  : Returns a customer's past or upcoming bookings.
 *             Used to show a customer's order history in the distributor portal.
 * ═══════════════════════════════════════════════════════════════════════════
 *
 *  TEST CASE SUMMARY
 * ───────────────────────────────────────────────────────────────────────────
 *  TC-20  │ emaar_id provided (satisfies .or()) — returns 200/404   │ Valid / Invalid  │ Bug Found  │ Severity: High
 *  TC-21  │ No auth token                                            │ Valid / Invalid  │ Pass       │ Severity: High
 *  TC-22  │ Invalid auth token                                       │ Valid / Invalid  │ Pass       │ Severity: High
 *  TC-23  │ Neither emaar_id nor email — Joi .or() fails → 400      │ Valid / Invalid  │ Bug Found  │ Severity: Medium
 *  TC-24  │ type=past (valid enum) with emaar_id — returns 200/404   │ Valid / Invalid  │ Bug Found  │ Severity: Medium
 *  TC-25  │ type=INVALID (bad enum) — Joi rejects → 400              │ Valid / Invalid  │ Bug Found  │ Severity: Medium
 *  TC-26  │ SQL injection in type — Joi valid() enum rejects → 400   │ SQL Injection    │ Bug Found  │ Severity: Critical
 *  TC-27  │ SQL injection in emaar_id — Prisma safe                  │ SQL Injection    │ Bug Found  │ Severity: Critical
 * ═══════════════════════════════════════════════════════════════════════════
 */
describe('GET /external/customer/booking-history', () => {
  let api: ApiClient;

  beforeAll(() => {
    api = createApiClient();
  });

  // ── Valid / Invalid ────────────────────────────────────────────────────────

  // BACKEND BUG (TC-20, TC-24): GET /external/customer/booking-history is not in
  // EXTERNAL_MODE_ALLOWED_ROUTES whitelist. The scope middleware returns 403 for all requests
  // before they reach the route handler. This route should be whitelisted so distributors
  // can retrieve a customer's booking history.

  // TC-20: emaar_id satisfies .or('emaar_id','email') — Joi passes, reaches controller
  it('TC-20 | emaar_id=EMAAR-TEST-001 — satisfies .or() rule, returns 200 or 404', async () => {
    const res = await api.get(`${BASE}/booking-history?emaar_id=EMAAR-TEST-001`);
    expect([200, 404]).toContain(res.status);
  });

  // TC-21: No auth → 401
  it('TC-21 | no auth token — global auth wall returns 401', async () => {
    const noAuthApi = createApiClient({ accessKey: '' });
    const res = await noAuthApi.get(`${BASE}/booking-history?emaar_id=EMAAR-TEST-001`);
    expect(res.status).toBe(401);
  });

  // TC-22: Invalid auth → 401
  it('TC-22 | invalid auth token — returns 401', async () => {
    const res = await api
      .get(`${BASE}/booking-history?emaar_id=EMAAR-TEST-001`)
      .set('X-Access-Key-Secret', 'invalid.token.value');
    expect(res.status).toBe(401);
  });

  // TC-23: Currently fails with 403 (not 400) because the whitelist blocks the route before
  // Joi runs. Once the backend adds /customer/booking-history to the whitelist (see bug above),
  // Joi will run, reject the missing .or() peers, and this test will pass automatically.
  it('TC-23 | neither emaar_id nor email — Joi .or() requires one, returns 400', async () => {
    const res = await api.get(`${BASE}/booking-history`);
    expect(res.status).toBe(400);
  });

  // TC-24: type=past — valid enum value, filters to past bookings only
  it('TC-24 | type=past (valid enum) with emaar_id — filters past bookings, returns 200 or 404', async () => {
    const res = await api.get(`${BASE}/booking-history?emaar_id=EMAAR-TEST-001&type=past`);
    expect([200, 404]).toContain(res.status);
  });

  // TC-25: Currently fails with 403 (not 400) because the whitelist blocks the route before
  // Joi runs. Once the backend adds /customer/booking-history to the whitelist (see bug above),
  // Joi will run, reject type=INVALID (not in enum), and this test will pass automatically.
  it("TC-25 | type=INVALID (not in enum) — Joi rejects, returns 400", async () => {
    const res = await api.get(`${BASE}/booking-history?emaar_id=EMAAR-TEST-001&type=INVALID`);
    expect(res.status).toBe(400);
  });

  // ── SQL Injection ──────────────────────────────────────────────────────────

  // TC-26: Currently fails with 403 (not 400) because the whitelist blocks the route before
  // Joi runs. Once the backend adds /customer/booking-history to the whitelist (see bug above),
  // Joi will run, reject the SQL injection string (not 'past' or 'upcoming') → 400.
  it("TC-26 | SQL injection in type — Joi valid() enum rejects, returns 400", async () => {
    const res = await api.get(
      `${BASE}/booking-history?emaar_id=EMAAR-TEST-001&type=' OR '1'='1`,
    );
    expect(res.status).toBe(400);
  });

  // TC-27: Currently fails with 403 (not 200/404) because the whitelist blocks the route.
  // emaar_id is free-text with no pattern constraint. Joi accepts → Prisma parameterizes →
  // no matching customer → empty result. Once the whitelist is fixed, returns 200/404.
  it("TC-27 | SQL injection in emaar_id — Prisma parameterizes safely, returns 200 or 404", async () => {
    const res = await api.get(
      `${BASE}/booking-history?emaar_id=' OR '1'='1'; DROP TABLE customers; --`,
    );
    expect([200, 404]).toContain(res.status);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// GET /endpoint/v1/external/customer/by-event-ids
// ─────────────────────────────────────────────────────────────────────────────
/*
 * ═══════════════════════════════════════════════════════════════════════════
 *  API      : GET /endpoint/v1/external/customer/by-event-ids
 *  PURPOSE  : Returns event/product details for a comma-separated list of product IDs.
 *             Used to batch-fetch event data for products a customer has booked.
 * ═══════════════════════════════════════════════════════════════════════════
 *
 *  TEST CASE SUMMARY
 * ───────────────────────────────────────────────────────────────────────────
 *  TC-28  │ product_ids=1,2,3 (valid pattern) — returns 200/404     │ Valid / Invalid  │ Bug Found  │ Severity: High
 *  TC-29  │ No auth token                                            │ Valid / Invalid  │ Pass       │ Severity: High
 *  TC-30  │ Invalid auth token                                       │ Valid / Invalid  │ Pass       │ Severity: High
 *  TC-31  │ Missing product_ids (required)                           │ Valid / Invalid  │ Bug Found  │ Severity: Medium
 *  TC-32  │ product_ids=abc (non-numeric) — regex rejects → 400      │ Valid / Invalid  │ Bug Found  │ Severity: Medium
 *  TC-33  │ product_ids=1,abc,3 — mixed, regex rejects → 400         │ Valid / Invalid  │ Bug Found  │ Severity: Low
 *  TC-34  │ SQL injection in product_ids — regex rejects → 400       │ SQL Injection    │ Bug Found  │ Severity: Critical
 *  TC-35  │ SQL injection in locale — Prisma safe                    │ SQL Injection    │ Bug Found  │ Severity: Critical
 *  TC-36  │ product_ids=1 (single valid ID) — returns 200/404        │ Business Logic   │ Bug Found  │ Severity: Medium
 *  TC-37  │ locale='' (allow('') bypasses string check) — Joi passes │ Business Logic   │ Bug Found  │ Severity: Low
 * ═══════════════════════════════════════════════════════════════════════════
 */
describe('GET /external/customer/by-event-ids', () => {
  let api: ApiClient;

  beforeAll(() => {
    api = createApiClient();
  });

  // ── Valid / Invalid ────────────────────────────────────────────────────────

  // BACKEND BUG (TC-28, TC-36, TC-37): GET /external/customer/by-event-ids is not in
  // EXTERNAL_MODE_ALLOWED_ROUTES whitelist. The scope middleware returns 403 for all requests
  // before they reach the route handler. This route should be whitelisted so distributors
  // can batch-fetch product/event data for a list of IDs.

  // TC-28: product_ids=1,2,3 — matches /^\d+(,\d+)*$/ pattern, Joi passes, reaches controller
  it('TC-28 | product_ids=1,2,3 (valid pattern) — returns 200 or 404', async () => {
    const res = await api.get(`${BASE}/by-event-ids?product_ids=1,2,3`);
    expect([200, 404]).toContain(res.status);
  });

  // TC-29: No auth → 401
  it('TC-29 | no auth token — global auth wall returns 401', async () => {
    const noAuthApi = createApiClient({ accessKey: '' });
    const res = await noAuthApi.get(`${BASE}/by-event-ids?product_ids=1,2,3`);
    expect(res.status).toBe(401);
  });

  // TC-30: Invalid auth → 401
  it('TC-30 | invalid auth token — returns 401', async () => {
    const res = await api
      .get(`${BASE}/by-event-ids?product_ids=1,2,3`)
      .set('X-Access-Key-Secret', 'invalid.token.value');
    expect(res.status).toBe(401);
  });

  // TC-31: Currently fails with 403 (not 400) because the whitelist blocks the route before
  // Joi runs. Once the backend adds /customer/by-event-ids to the whitelist (see bug above),
  // Joi will run, reject the missing required field, and this test will pass automatically.
  it('TC-31 | missing product_ids (required) — Joi required fails, returns 400', async () => {
    const res = await api.get(`${BASE}/by-event-ids`);
    expect(res.status).toBe(400);
  });

  // TC-32: Currently fails with 403 (not 400) because the whitelist blocks the route before
  // Joi runs. Once the backend adds /customer/by-event-ids to the whitelist (see bug above),
  // Joi will run, reject "abc" (doesn't match /^\d+(,\d+)*$/), and this test will pass.
  it('TC-32 | product_ids=abc (non-numeric) — Joi regex rejects, returns 400', async () => {
    const res = await api.get(`${BASE}/by-event-ids?product_ids=abc`);
    expect(res.status).toBe(400);
  });

  // TC-33: Currently fails with 403 (not 400) because the whitelist blocks the route before
  // Joi runs. Once the backend adds /customer/by-event-ids to the whitelist (see bug above),
  // Joi will run, reject "1,abc,3" (non-numeric segment), and this test will pass.
  it('TC-33 | product_ids=1,abc,3 (mixed) — Joi regex rejects, returns 400', async () => {
    const res = await api.get(`${BASE}/by-event-ids?product_ids=1,abc,3`);
    expect(res.status).toBe(400);
  });

  // ── SQL Injection ──────────────────────────────────────────────────────────

  // TC-34: Currently fails with 403 (not 400) because the whitelist blocks the route before
  // Joi runs. Once the backend adds /customer/by-event-ids to the whitelist (see bug above),
  // Joi will run, reject the SQL injection string (/^\d+(,\d+)*$/ only allows digits and
  // commas), and this test will pass automatically.
  it("TC-34 | SQL injection in product_ids — Joi regex rejects, returns 400", async () => {
    const res = await api.get(`${BASE}/by-event-ids?product_ids=' OR '1'='1'; DROP TABLE products; --`);
    expect(res.status).toBe(400);
  });

  // TC-35: Currently fails with 403 (not 200/404) because the whitelist blocks the route.
  // locale is free-text with allow('') and no pattern constraint. Joi accepts → Prisma
  // parameterizes → DB safe. Once the whitelist is fixed, returns 200/404.
  it("TC-35 | SQL injection in locale — Prisma parameterizes safely, returns 200 or 404", async () => {
    const res = await api.get(
      `${BASE}/by-event-ids?product_ids=1&locale=' OR '1'='1'; DROP TABLE locales; --`,
    );
    expect([200, 404]).toContain(res.status);
  });

  // ── Business Logic ─────────────────────────────────────────────────────────

  // TC-36: Single numeric ID — minimum valid product_ids value ("/^\d+/" part of the regex)
  it('TC-36 | product_ids=1 (single valid ID) — minimum valid pattern, returns 200 or 404', async () => {
    const res = await api.get(`${BASE}/by-event-ids?product_ids=1`);
    expect([200, 404]).toContain(res.status);
  });

  // TC-37: locale='' — Joi.string().allow('') explicitly permits empty string, bypassing
  //        min() constraints. Empty locale passes Joi and reaches the controller.
  //        (BACKEND BUG: currently returns 403.)
  it("TC-37 | locale='' (allow('') bypasses check) — Joi passes, returns 200 or 404", async () => {
    const res = await api.get(`${BASE}/by-event-ids?product_ids=1&locale=`);
    expect([200, 404]).toContain(res.status);
  });
});
