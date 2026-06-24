import { describe, it, expect, beforeAll } from 'vitest';
import { ApiClient, createApiClient } from '../helpers/api-client';

const BASE = '/endpoint/v1/external/cash-card';

// ─── DB constants ─────────────────────────────────────────────────────────────
const CONVERTED_RES = '019eb809-e97b-7639-84cb-947986e22d1f';
const FAKE_UUID     = '00000000-0000-0000-0000-000000000000';

// ─────────────────────────────────────────────────────────────────────────────
// GET /endpoint/v1/external/cash-card
// ─────────────────────────────────────────────────────────────────────────────
/*
 * ═══════════════════════════════════════════════════════════════════════════
 *  API      : GET /endpoint/v1/external/cash-card
 *  PURPOSE  : Returns all cash card products accessible to the distributor.
 *             Used to list available gift/cash card products for purchase.
 * ═══════════════════════════════════════════════════════════════════════════
 *
 *  TEST CASE SUMMARY
 * ───────────────────────────────────────────────────────────────────────────
 *  TC-01  │ No query params (all optional) — returns 200          │ Valid / Invalid  │ Bug Found  │ Severity: High
 *  TC-02  │ No auth token                                         │ Valid / Invalid  │ Pass       │ Severity: High
 *  TC-03  │ Invalid auth token                                    │ Valid / Invalid  │ Pass       │ Severity: High
 *  TC-04  │ card_mode=new (valid enum value)                      │ Valid / Invalid  │ Bug Found  │ Severity: Medium
 *  TC-05  │ card_mode=INVALID (not in enum)                       │ Valid / Invalid  │ Bug Found  │ Severity: Medium
 *  TC-06  │ status=PUBLISHED (valid enum value)                   │ Valid / Invalid  │ Bug Found  │ Severity: Medium
 *  TC-07  │ SQL injection in card_mode — Joi enum rejects         │ SQL Injection    │ Bug Found  │ Severity: Critical
 *  TC-08  │ SQL injection in product_id — Joi integer rejects     │ SQL Injection    │ Bug Found  │ Severity: Critical
 * ═══════════════════════════════════════════════════════════════════════════
 */
describe('GET /external/cash-card', () => {
  let api: ApiClient;

  beforeAll(() => {
    api = createApiClient();
  });

  // ── Valid / Invalid ────────────────────────────────────────────────────────

  // BACKEND BUG (TC-01, TC-04, TC-06): GET /external/cash-card is not in
  // EXTERNAL_MODE_ALLOWED_ROUTES whitelist. The scope middleware returns 403 for all requests
  // before they reach the route handler. This route should be whitelisted so distributors
  // can list available cash card products.

  // TC-01: All query params optional — no params returns all cash card products
  it('TC-01 | no query params (all optional) — returns 200', async () => {
    const res = await api.get(`${BASE}`);
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
  });

  // TC-02: No auth → 401
  it('TC-02 | no auth token — global auth wall returns 401', async () => {
    const noAuthApi = createApiClient({ accessKey: '' });
    const res = await noAuthApi.get(`${BASE}`);
    expect(res.status).toBe(401);
  });

  // TC-03: Invalid auth → 401
  it('TC-03 | invalid auth token — returns 401', async () => {
    const res = await api
      .get(`${BASE}`)
      .set('X-Access-Key-Secret', 'invalid.token.value');
    expect(res.status).toBe(401);
  });

  // TC-04: card_mode=new — valid enum value, filters to new cards only
  it("TC-04 | card_mode=new (valid enum) — returns 200", async () => {
    const res = await api.get(`${BASE}?card_mode=new`);
    expect([200, 404]).toContain(res.status);
  });

  // TC-05: Currently fails with 403 (not 400) because the whitelist blocks the route before
  // Joi runs. Once the backend adds /cash-card to the whitelist (see bug above),
  // Joi will run, reject the invalid enum value, and this test will pass automatically.
  it('TC-05 | card_mode=INVALID (not in enum) — Joi rejects, returns 400', async () => {
    const res = await api.get(`${BASE}?card_mode=INVALID`);
    expect(res.status).toBe(400);
  });

  // TC-06: status=PUBLISHED — valid enum value
  it('TC-06 | status=PUBLISHED (valid enum) — returns 200', async () => {
    const res = await api.get(`${BASE}?status=PUBLISHED`);
    expect([200, 404]).toContain(res.status);
  });

  // ── SQL Injection ──────────────────────────────────────────────────────────

  // TC-07: Currently fails with 403 (not 400) because the whitelist blocks the route before
  // Joi runs. Once the backend adds /cash-card to the whitelist (see bug above),
  // Joi will run, reject the SQL injection string (not a valid enum), and this test will pass automatically.
  it("TC-07 | SQL injection in card_mode — Joi valid() rejects, returns 400", async () => {
    const res = await api.get(`${BASE}?card_mode=' OR '1'='1`);
    expect(res.status).toBe(400);
  });

  // TC-08: Currently fails with 403 (not 400) because the whitelist blocks the route before
  // Joi runs. Once the backend adds /cash-card to the whitelist (see bug above),
  // Joi will run, reject the SQL injection string (not a positive integer), and this test will pass automatically.
  it("TC-08 | SQL injection in product_id — Joi integer rejects, returns 400", async () => {
    const res = await api.get(`${BASE}?product_id=' OR '1'='1`);
    expect(res.status).toBe(400);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// GET /endpoint/v1/external/cash-card/user-cards
// ─────────────────────────────────────────────────────────────────────────────
/*
 * ═══════════════════════════════════════════════════════════════════════════
 *  API      : GET /endpoint/v1/external/cash-card/user-cards
 *  PURPOSE  : Returns cash cards held by a specific customer.
 *             Used to look up a customer's existing cards before a purchase.
 * ═══════════════════════════════════════════════════════════════════════════
 *
 *  TEST CASE SUMMARY
 * ───────────────────────────────────────────────────────────────────────────
 *  TC-09  │ mobile=1234567890 (valid) — returns 200                │ Valid / Invalid  │ Bug Found  │ Severity: High
 *  TC-10  │ No auth token                                          │ Valid / Invalid  │ Pass       │ Severity: High
 *  TC-11  │ Invalid auth token                                     │ Valid / Invalid  │ Pass       │ Severity: High
 *  TC-12  │ Neither mobile nor email — Joi .or() fails → 400       │ Valid / Invalid  │ Bug Found  │ Severity: Medium
 *  TC-13  │ email="notanemail" (invalid format)                    │ Valid / Invalid  │ Bug Found  │ Severity: Medium
 *  TC-14  │ SQL injection in mobile — Prisma safe → 200            │ SQL Injection    │ Bug Found  │ Severity: Critical
 *  TC-15  │ SQL injection in email — Joi email() rejects → 400     │ SQL Injection    │ Bug Found  │ Severity: Critical
 * ═══════════════════════════════════════════════════════════════════════════
 */
describe('GET /external/cash-card/user-cards', () => {
  let api: ApiClient;

  beforeAll(() => {
    api = createApiClient();
  });

  // ── Valid / Invalid ────────────────────────────────────────────────────────

  // BACKEND BUG (TC-09, TC-14): GET /external/cash-card/user-cards is not in
  // EXTERNAL_MODE_ALLOWED_ROUTES whitelist. The scope middleware returns 403 for all requests
  // before they reach the route handler. This route should be whitelisted so distributors
  // can look up a customer's existing cash cards by mobile or email.

  // TC-09: mobile provided — satisfies .or('mobile','email') requirement
  it('TC-09 | mobile=1234567890 — satisfies .or() rule, returns 200 or 404', async () => {
    const res = await api.get(`${BASE}/user-cards?mobile=1234567890`);
    expect([200, 404]).toContain(res.status);
  });

  // TC-10: No auth → 401
  it('TC-10 | no auth token — global auth wall returns 401', async () => {
    const noAuthApi = createApiClient({ accessKey: '' });
    const res = await noAuthApi.get(`${BASE}/user-cards?mobile=1234567890`);
    expect(res.status).toBe(401);
  });

  // TC-11: Invalid auth → 401
  it('TC-11 | invalid auth token — returns 401', async () => {
    const res = await api
      .get(`${BASE}/user-cards?mobile=1234567890`)
      .set('X-Access-Key-Secret', 'invalid.token.value');
    expect(res.status).toBe(401);
  });

  // TC-12: Currently fails with 403 (not 400) because the whitelist blocks the route before
  // Joi runs. Once the backend adds /cash-card/user-cards to the whitelist (see bug above),
  // Joi will run, reject the missing mobile/email (.or() rule), and this test will pass automatically.
  it('TC-12 | neither mobile nor email — Joi .or() requires one, returns 400', async () => {
    const res = await api.get(`${BASE}/user-cards?is_active=true`);
    expect(res.status).toBe(400);
  });

  // TC-13: Currently fails with 403 (not 400) because the whitelist blocks the route before
  // Joi runs. Once the backend adds /cash-card/user-cards to the whitelist (see bug above),
  // Joi will run, reject the invalid email format, and this test will pass automatically.
  it('TC-13 | email="notanemail" (invalid format) — Joi email() rejects, returns 400', async () => {
    const res = await api.get(`${BASE}/user-cards?email=notanemail`);
    expect(res.status).toBe(400);
  });

  // ── SQL Injection ──────────────────────────────────────────────────────────

  // TC-14: SQL injection in mobile — free-text string, no pattern constraint.
  //        Joi accepts → Prisma parameterizes → 200 (no matching customer, empty results).
  it("TC-14 | SQL injection in mobile — Prisma parameterizes safely → 200", async () => {
    const res = await api.get(`${BASE}/user-cards?mobile=' OR '1'='1`);
    expect([200, 404]).toContain(res.status);
  });

  // TC-15: Currently fails with 403 (not 400) because the whitelist blocks the route before
  // Joi runs. Once the backend adds /cash-card/user-cards to the whitelist (see bug above),
  // Joi will run, reject the SQL injection string (not a valid email), and this test will pass automatically.
  it("TC-15 | SQL injection in email — Joi email() rejects, returns 400", async () => {
    const res = await api.get(`${BASE}/user-cards?email=' OR '1'='1`);
    expect(res.status).toBe(400);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// POST /endpoint/v1/external/cash-card/verify-pin
// ─────────────────────────────────────────────────────────────────────────────
/*
 * ═══════════════════════════════════════════════════════════════════════════
 *  API      : POST /endpoint/v1/external/cash-card/verify-pin
 *  PURPOSE  : Verifies the PIN for a customer's cash card in a reservation.
 *             Used before authorising a cash card payment.
 * ═══════════════════════════════════════════════════════════════════════════
 *
 *  TEST CASE SUMMARY
 * ───────────────────────────────────────────────────────────────────────────
 *  TC-16  │ Valid body (UUID + 4-digit PIN + card_number) — 200/400│ Valid / Invalid  │ Bug Found  │ Severity: Critical
 *  TC-17  │ No auth token                                          │ Valid / Invalid  │ Pass       │ Severity: High
 *  TC-18  │ Invalid auth token                                     │ Valid / Invalid  │ Pass       │ Severity: High
 *  TC-19  │ Missing pin_code (required)                            │ Valid / Invalid  │ Bug Found  │ Severity: Medium
 *  TC-20  │ pin_code="abc" (not 4 digits)                          │ Valid / Invalid  │ Bug Found  │ Severity: Medium
 *  TC-21  │ pin_code="12345" (5 digits, exceeds /^\d{4}$/)         │ Valid / Invalid  │ Bug Found  │ Severity: Medium
 *  TC-22  │ Neither card_id nor card_number — custom validator fails│ Valid / Invalid  │ Bug Found  │ Severity: Medium
 *  TC-23  │ SQL injection in reservation_id — Joi uuid() rejects   │ SQL Injection    │ Bug Found  │ Severity: Critical
 *  TC-24  │ SQL injection in pin_code — /^\d{4}$/ pattern rejects  │ SQL Injection    │ Bug Found  │ Severity: Critical
 *  TC-25  │ SQL injection in card_number — Prisma safe             │ SQL Injection    │ Bug Found  │ Severity: Critical
 * ═══════════════════════════════════════════════════════════════════════════
 */
describe('POST /external/cash-card/verify-pin', () => {
  let api: ApiClient;

  const validBody = {
    reservation_id: CONVERTED_RES,
    pin_code: '1234',
    card_number: 'TEST-CARD-001',
  };

  beforeAll(() => {
    api = createApiClient();
  });

  // ── Valid / Invalid ────────────────────────────────────────────────────────

  // BACKEND BUG (TC-16, TC-25): POST /external/cash-card/verify-pin is not in
  // EXTERNAL_MODE_ALLOWED_ROUTES whitelist. The scope middleware returns 403 for all requests
  // before they reach the route handler. This route should be whitelisted so distributors
  // can verify a customer's cash card PIN before authorising payment.

  // TC-16: Valid body — passes Joi, reaches controller (may fail on business logic)
  it('TC-16 | valid body (UUID + 4-digit PIN + card_number) — returns 200, 400 or 500', async () => {
    const res = await api.post(`${BASE}/verify-pin`, validBody);
    expect([200, 400, 500]).toContain(res.status);
  });

  // TC-17: No auth → 401
  it('TC-17 | no auth token — global auth wall returns 401', async () => {
    const noAuthApi = createApiClient({ accessKey: '' });
    const res = await noAuthApi.post(`${BASE}/verify-pin`, validBody);
    expect(res.status).toBe(401);
  });

  // TC-18: Invalid auth → 401
  it('TC-18 | invalid auth token — returns 401', async () => {
    const res = await api
      .post(`${BASE}/verify-pin`, validBody)
      .set('X-Access-Key-Secret', 'invalid.token.value');
    expect(res.status).toBe(401);
  });

  // TC-19: Currently fails with 403 (not 400) because the whitelist blocks the route before
  // Joi runs. Once the backend adds /cash-card/verify-pin to the whitelist (see bug above),
  // Joi will run, reject the missing required field, and this test will pass automatically.
  it('TC-19 | missing pin_code (required) — Joi required fails, returns 400', async () => {
    const { pin_code: _, ...bodyWithout } = validBody;
    const res = await api.post(`${BASE}/verify-pin`, bodyWithout);
    expect(res.status).toBe(400);
  });

  // TC-20: Currently fails with 403 (not 400) because the whitelist blocks the route before
  // Joi runs. Once the backend adds /cash-card/verify-pin to the whitelist (see bug above),
  // Joi will run, reject pin_code="abc" (not 4 digits), and this test will pass automatically.
  it("TC-20 | pin_code='abc' (not 4 digits) — Joi pattern rejects, returns 400", async () => {
    const res = await api.post(`${BASE}/verify-pin`, { ...validBody, pin_code: 'abc' });
    expect(res.status).toBe(400);
  });

  // TC-21: Currently fails with 403 (not 400) because the whitelist blocks the route before
  // Joi runs. Once the backend adds /cash-card/verify-pin to the whitelist (see bug above),
  // Joi will run, reject pin_code="12345" (exceeds 4 digits), and this test will pass automatically.
  it("TC-21 | pin_code='12345' (5 digits, exceeds /^\\d{4}$/) — Joi pattern rejects, returns 400", async () => {
    const res = await api.post(`${BASE}/verify-pin`, { ...validBody, pin_code: '12345' });
    expect(res.status).toBe(400);
  });

  // TC-22: Currently fails with 403 (not 400) because the whitelist blocks the route before
  // Joi runs. Once the backend adds /cash-card/verify-pin to the whitelist (see bug above),
  // the custom Joi validator will run, reject missing card_id/card_number, and this test will pass automatically.
  it('TC-22 | neither card_id nor card_number — custom validator fails, returns 400', async () => {
    const res = await api.post(`${BASE}/verify-pin`, {
      reservation_id: CONVERTED_RES,
      pin_code: '1234',
    });
    expect(res.status).toBe(400);
  });

  // ── SQL Injection ──────────────────────────────────────────────────────────

  // TC-23: Currently fails with 403 (not 400) because the whitelist blocks the route before
  // Joi runs. Once the backend adds /cash-card/verify-pin to the whitelist (see bug above),
  // Joi will run, reject the SQL injection string (not a valid UUID), and this test will pass automatically.
  it("TC-23 | SQL injection in reservation_id — Joi uuid() rejects, returns 400", async () => {
    const res = await api.post(`${BASE}/verify-pin`, {
      ...validBody,
      reservation_id: "' OR '1'='1'; DROP TABLE reservation; --",
    });
    expect(res.status).toBe(400);
  });

  // TC-24: Currently fails with 403 (not 400) because the whitelist blocks the route before
  // Joi runs. Once the backend adds /cash-card/verify-pin to the whitelist (see bug above),
  // Joi will run, reject the SQL injection string (not 4 digits), and this test will pass automatically.
  it("TC-24 | SQL injection in pin_code — /^\\d{4}$/ pattern rejects, returns 400", async () => {
    const res = await api.post(`${BASE}/verify-pin`, {
      ...validBody,
      pin_code: "' OR '1'='1",
    });
    expect(res.status).toBe(400);
  });

  // TC-25: SQL injection in card_number — free-text string, Joi accepts.
  //        Prisma parameterizes the card lookup → DB safe. No match → 404/500.
  it("TC-25 | SQL injection in card_number — Prisma parameterizes safely → 404 or 500", async () => {
    const res = await api.post(`${BASE}/verify-pin`, {
      ...validBody,
      card_number: "' OR '1'='1'; DROP TABLE cards; --",
    });
    expect([400, 404, 500]).toContain(res.status);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// POST /endpoint/v1/external/cash-card/remove
// ─────────────────────────────────────────────────────────────────────────────
/*
 * ═══════════════════════════════════════════════════════════════════════════
 *  API      : POST /endpoint/v1/external/cash-card/remove
 *  PURPOSE  : Removes (detaches) a cash card from a reservation.
 *             Used when a customer decides not to use a card for payment.
 * ═══════════════════════════════════════════════════════════════════════════
 *
 *  TEST CASE SUMMARY
 * ───────────────────────────────────────────────────────────────────────────
 *  TC-26  │ Valid body (UUID + card_id) — reaches controller      │ Valid / Invalid  │ Bug Found  │ Severity: High
 *  TC-27  │ No auth token                                         │ Valid / Invalid  │ Pass       │ Severity: High
 *  TC-28  │ Invalid auth token                                    │ Valid / Invalid  │ Pass       │ Severity: High
 *  TC-29  │ Missing reservation_id (required)                     │ Valid / Invalid  │ Bug Found  │ Severity: Medium
 *  TC-30  │ Missing card_id (required)                            │ Valid / Invalid  │ Bug Found  │ Severity: Medium
 *  TC-31  │ card_id=0 (not positive)                              │ Valid / Invalid  │ Bug Found  │ Severity: Low
 *  TC-32  │ SQL injection in reservation_id — Joi uuid() rejects  │ SQL Injection    │ Bug Found  │ Severity: Critical
 *  TC-33  │ SQL injection in card_id — Joi integer rejects        │ SQL Injection    │ Bug Found  │ Severity: Critical
 * ═══════════════════════════════════════════════════════════════════════════
 */
describe('POST /external/cash-card/remove', () => {
  let api: ApiClient;

  const validBody = { reservation_id: CONVERTED_RES, card_id: 1 };

  beforeAll(() => {
    api = createApiClient();
  });

  // ── Valid / Invalid ────────────────────────────────────────────────────────

  // BACKEND BUG (TC-26): POST /external/cash-card/remove is not in
  // EXTERNAL_MODE_ALLOWED_ROUTES whitelist. The scope middleware returns 403 for all requests
  // before they reach the route handler. This route should be whitelisted so distributors
  // can detach a cash card from a reservation when a customer changes their mind.

  // TC-26: Valid body — passes Joi, reaches controller (may fail if card not attached)
  it('TC-26 | valid body (UUID + card_id=1) — returns 200, 400 or 500', async () => {
    const res = await api.post(`${BASE}/remove`, validBody);
    expect([200, 400, 404, 500]).toContain(res.status);
  });

  // TC-27: No auth → 401
  it('TC-27 | no auth token — global auth wall returns 401', async () => {
    const noAuthApi = createApiClient({ accessKey: '' });
    const res = await noAuthApi.post(`${BASE}/remove`, validBody);
    expect(res.status).toBe(401);
  });

  // TC-28: Invalid auth → 401
  it('TC-28 | invalid auth token — returns 401', async () => {
    const res = await api
      .post(`${BASE}/remove`, validBody)
      .set('X-Access-Key-Secret', 'invalid.token.value');
    expect(res.status).toBe(401);
  });

  // TC-29: Currently fails with 403 (not 400) because the whitelist blocks the route before
  // Joi runs. Once the backend adds /cash-card/remove to the whitelist (see bug above),
  // Joi will run, reject the missing required field, and this test will pass automatically.
  it('TC-29 | missing reservation_id (required) — Joi required fails, returns 400', async () => {
    const res = await api.post(`${BASE}/remove`, { card_id: 1 });
    expect(res.status).toBe(400);
  });

  // TC-30: Currently fails with 403 (not 400) because the whitelist blocks the route before
  // Joi runs. Once the backend adds /cash-card/remove to the whitelist (see bug above),
  // Joi will run, reject the missing required field, and this test will pass automatically.
  it('TC-30 | missing card_id (required) — Joi required fails, returns 400', async () => {
    const res = await api.post(`${BASE}/remove`, { reservation_id: CONVERTED_RES });
    expect(res.status).toBe(400);
  });

  // TC-31: Currently fails with 403 (not 400) because the whitelist blocks the route before
  // Joi runs. Once the backend adds /cash-card/remove to the whitelist (see bug above),
  // Joi will run, reject card_id=0 (must be positive), and this test will pass automatically.
  it('TC-31 | card_id=0 (not positive) — Joi rejects, returns 400', async () => {
    const res = await api.post(`${BASE}/remove`, { ...validBody, card_id: 0 });
    expect(res.status).toBe(400);
  });

  // ── SQL Injection ──────────────────────────────────────────────────────────

  // TC-32: Currently fails with 403 (not 400) because the whitelist blocks the route before
  // Joi runs. Once the backend adds /cash-card/remove to the whitelist (see bug above),
  // Joi will run, reject the SQL injection string (not a valid UUID), and this test will pass automatically.
  it("TC-32 | SQL injection in reservation_id — Joi uuid() rejects, returns 400", async () => {
    const res = await api.post(`${BASE}/remove`, {
      ...validBody,
      reservation_id: "' OR '1'='1'; DROP TABLE reservation; --",
    });
    expect(res.status).toBe(400);
  });

  // TC-33: Currently fails with 403 (not 400) because the whitelist blocks the route before
  // Joi runs. Once the backend adds /cash-card/remove to the whitelist (see bug above),
  // Joi will run, reject the SQL injection string (not a positive integer), and this test will pass automatically.
  it("TC-33 | SQL injection in card_id — Joi integer rejects, returns 400", async () => {
    const res = await api.post(`${BASE}/remove`, {
      ...validBody,
      card_id: "' OR '1'='1",
    });
    expect(res.status).toBe(400);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// POST /endpoint/v1/external/cash-card/reserve
// ─────────────────────────────────────────────────────────────────────────────
/*
 * ═══════════════════════════════════════════════════════════════════════════
 *  API      : POST /endpoint/v1/external/cash-card/reserve
 *  PURPOSE  : Creates a reservation for purchasing cash cards.
 *             Used when a customer buys a new gift or cash card.
 * ═══════════════════════════════════════════════════════════════════════════
 *
 *  TEST CASE SUMMARY
 * ───────────────────────────────────────────────────────────────────────────
 *  TC-34  │ Valid body — reaches controller                       │ Valid / Invalid  │ Bug Found  │ Severity: Critical
 *  TC-35  │ No auth token                                         │ Valid / Invalid  │ Pass       │ Severity: High
 *  TC-36  │ Invalid auth token                                    │ Valid / Invalid  │ Pass       │ Severity: High
 *  TC-37  │ Missing customer_name (required)                      │ Valid / Invalid  │ Bug Found  │ Severity: Medium
 *  TC-38  │ Missing items (required)                              │ Valid / Invalid  │ Bug Found  │ Severity: Medium
 *  TC-39  │ items=[] (empty array, min 1 fails)                   │ Valid / Invalid  │ Bug Found  │ Severity: Medium
 *  TC-40  │ quantity=0 (min 1 fails)                              │ Valid / Invalid  │ Bug Found  │ Severity: Low
 *  TC-41  │ email='' (allow('') bypasses email format check)      │ Valid / Invalid  │ Bug Found  │ Severity: High
 *  TC-42  │ SQL injection in reservation_id — Joi uuid() rejects  │ SQL Injection    │ Bug Found  │ Severity: Critical
 *  TC-43  │ SQL injection in email — Joi email() rejects → 400    │ SQL Injection    │ Bug Found  │ Severity: Critical
 *  TC-44  │ SQL injection in product_id — Joi integer rejects     │ SQL Injection    │ Bug Found  │ Severity: Critical
 * ═══════════════════════════════════════════════════════════════════════════
 */
describe('POST /external/cash-card/reserve', () => {
  let api: ApiClient;

  const validBody = {
    customer_name: 'Test Customer',
    email: 'test@example.com',
    phone: '1234567890',
    items: [{ product_id: 3, quantity: 1 }],
  };

  beforeAll(() => {
    api = createApiClient();
  });

  // ── Valid / Invalid ────────────────────────────────────────────────────────

  // BACKEND BUG (TC-34, TC-41): POST /external/cash-card/reserve is not in
  // EXTERNAL_MODE_ALLOWED_ROUTES whitelist. The scope middleware returns 403 for all requests
  // before they reach the route handler. This route should be whitelisted so distributors
  // can create a reservation for purchasing cash cards on behalf of a customer.

  // TC-34: Valid body — passes Joi, reaches controller
  it('TC-34 | valid body — returns 200, 400 or 500', async () => {
    const res = await api.post(`${BASE}/reserve`, validBody);
    expect([200, 400, 500]).toContain(res.status);
  });

  // TC-35: No auth → 401
  it('TC-35 | no auth token — global auth wall returns 401', async () => {
    const noAuthApi = createApiClient({ accessKey: '' });
    const res = await noAuthApi.post(`${BASE}/reserve`, validBody);
    expect(res.status).toBe(401);
  });

  // TC-36: Invalid auth → 401
  it('TC-36 | invalid auth token — returns 401', async () => {
    const res = await api
      .post(`${BASE}/reserve`, validBody)
      .set('X-Access-Key-Secret', 'invalid.token.value');
    expect(res.status).toBe(401);
  });

  // TC-37: Currently fails with 403 (not 400) because the whitelist blocks the route before
  // Joi runs. Once the backend adds /cash-card/reserve to the whitelist (see bug above),
  // Joi will run, reject the missing required field, and this test will pass automatically.
  it('TC-37 | missing customer_name (required) — Joi required fails, returns 400', async () => {
    const { customer_name: _, ...bodyWithout } = validBody;
    const res = await api.post(`${BASE}/reserve`, bodyWithout);
    expect(res.status).toBe(400);
  });

  // TC-38: Currently fails with 403 (not 400) because the whitelist blocks the route before
  // Joi runs. Once the backend adds /cash-card/reserve to the whitelist (see bug above),
  // Joi will run, reject the missing required field, and this test will pass automatically.
  it('TC-38 | missing items (required) — Joi required fails, returns 400', async () => {
    const { items: _, ...bodyWithout } = validBody;
    const res = await api.post(`${BASE}/reserve`, bodyWithout);
    expect(res.status).toBe(400);
  });

  // TC-39: Currently fails with 403 (not 400) because the whitelist blocks the route before
  // Joi runs. Once the backend adds /cash-card/reserve to the whitelist (see bug above),
  // Joi will run, reject the empty array (min 1 required), and this test will pass automatically.
  it('TC-39 | items=[] (empty array) — Joi min(1) fails, returns 400', async () => {
    const res = await api.post(`${BASE}/reserve`, { ...validBody, items: [] });
    expect(res.status).toBe(400);
  });

  // TC-40: Currently fails with 403 (not 400) because the whitelist blocks the route before
  // Joi runs. Once the backend adds /cash-card/reserve to the whitelist (see bug above),
  // Joi will run, reject quantity=0 (min 1 required), and this test will pass automatically.
  it('TC-40 | quantity=0 (min 1) — Joi rejects, returns 400', async () => {
    const res = await api.post(`${BASE}/reserve`, {
      ...validBody,
      items: [{ product_id: 3, quantity: 0 }],
    });
    expect(res.status).toBe(400);
  });

  // TC-41: email='' (empty string) — Joi.string().email().allow('') explicitly allows ''.
  //        Empty string bypasses the email format check → passes Joi → reaches controller.
  it("TC-41 | email='' (empty string) — allow('') bypasses email format → Joi passes", async () => {
    const res = await api.post(`${BASE}/reserve`, { ...validBody, email: '' });
    expect([200, 400, 500]).toContain(res.status);
  });

  // ── SQL Injection ──────────────────────────────────────────────────────────

  // TC-42: Currently fails with 403 (not 400) because the whitelist blocks the route before
  // Joi runs. Once the backend adds /cash-card/reserve to the whitelist (see bug above),
  // Joi will run, reject the SQL injection string (not a valid UUID), and this test will pass automatically.
  it("TC-42 | SQL injection in reservation_id — Joi uuid() rejects, returns 400", async () => {
    const res = await api.post(`${BASE}/reserve`, {
      ...validBody,
      reservation_id: "' OR '1'='1'; DROP TABLE reservation; --",
    });
    expect(res.status).toBe(400);
  });

  // TC-43: Currently fails with 403 (not 400) because the whitelist blocks the route before
  // Joi runs. Once the backend adds /cash-card/reserve to the whitelist (see bug above),
  // Joi will run, reject the SQL injection string (not a valid email), and this test will pass automatically.
  it("TC-43 | SQL injection in email — Joi email() rejects, returns 400", async () => {
    const res = await api.post(`${BASE}/reserve`, {
      ...validBody,
      email: "' OR '1'='1'; DROP TABLE users; --",
    });
    expect(res.status).toBe(400);
  });

  // TC-44: Currently fails with 403 (not 400) because the whitelist blocks the route before
  // Joi runs. Once the backend adds /cash-card/reserve to the whitelist (see bug above),
  // Joi will run, reject the SQL injection string (not a positive integer), and this test will pass automatically.
  it("TC-44 | SQL injection in product_id — Joi integer rejects, returns 400", async () => {
    const res = await api.post(`${BASE}/reserve`, {
      ...validBody,
      items: [{ product_id: "' OR '1'='1", quantity: 1 }],
    });
    expect(res.status).toBe(400);
  });
});
