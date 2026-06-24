import { describe, it, expect, beforeAll } from 'vitest';
import { ApiClient, createApiClient } from '../helpers/api-client';

const BASE = '/endpoint/v1/external/search';


/*
 * ═══════════════════════════════════════════════════════════════════════════
 *  API      : GET /endpoint/v1/external/search
 *  PURPOSE  : Full-text search across products accessible to the distributor.
 *             Returns matching products with schedule, pricing, and image data.
 *  QUERY    : NO validateRequest middleware — all validation is in the controller/service.
 *    search  — REQUIRED (controller throws Error if empty/missing → 500, not 400)
 *    date    — optional, YYYY-MM-DD only (controller regex validates → 500 if wrong)
 *    page    — optional, positive integer (defaults to 1 if invalid — no error)
 *    limit   — optional, positive integer capped at 100 (defaults to 20 if invalid)
 *    locale  — optional, any string (for translation)
 * ───────────────────────────────────────────────────────────────────────────
 * ═══════════════════════════════════════════════════════════════════════════
 *
 *  TEST CASE SUMMARY
 * ───────────────────────────────────────────────────────────────────────────
 *  TC-01  │ search=jazz — valid keyword, returns matching products   │ Valid / Invalid  │ Bug Found  │ Severity: Critical
 *  TC-02  │ No auth token                                            │ Valid / Invalid  │ Pass       │ Severity: High
 *  TC-03  │ Invalid auth token                                       │ Valid / Invalid  │ Pass       │ Severity: High
 *  TC-04  │ Missing search param — controller throws → 500           │ Valid / Invalid  │ Bug Found  │ Severity: Medium
 *  TC-05  │ search="" (empty string) — controller throws → 500       │ Valid / Invalid  │ Bug Found  │ Severity: Medium
 *  TC-06  │ search=jazz + date=2026-06-01 (valid YYYY-MM-DD)         │ Valid / Invalid  │ Bug Found  │ Severity: High
 *  TC-07  │ date in DD-MM-YYYY format (wrong) → controller → 500     │ Valid / Invalid  │ Bug Found  │ Severity: Medium
 *  TC-08  │ page=abc (non-numeric) — silently defaults to 1 → 200    │ Valid / Invalid  │ Bug Found  │ Severity: Low
 *  TC-09  │ limit=200 — capped at 100 by controller → 200            │ Valid / Invalid  │ Bug Found  │ Severity: Low
 *  TC-10  │ SQL injection in search — Prisma contains → 200 (safe)   │ SQL Injection    │ Bug Found  │ Severity: Critical
 *  TC-11  │ SQL injection in date — YYYY-MM-DD regex fails → 500     │ SQL Injection    │ Bug Found  │ Severity: Critical
 *  TC-12  │ search in DD-MM-YYYY format — treated as date filter     │ Business Logic   │ Bug Found  │ Severity: Medium
 *  TC-13  │ search="blue note" — finds Blue Note Jazz product         │ Business Logic   │ Bug Found  │ Severity: High
 * ═══════════════════════════════════════════════════════════════════════════
 */
describe('GET /external/search', () => {
  let api: ApiClient;

  beforeAll(() => {
    api = createApiClient();
  });

  // ── Valid / Invalid ────────────────────────────────────────────────────────

  /* BACKEND BUG (TC-01, TC-06, TC-08, TC-09, TC-10, TC-12, TC-13): GET /external/search is not
     in EXTERNAL_MODE_ALLOWED_ROUTES whitelist. The scope middleware returns 403 for all requests
     before they reach the route handler. This route should be whitelisted so distributors
     can search for products by keyword, date, or partial name.
  */

  // TC-01: Valid search keyword — returns matching products list
  it('TC-01 | search=jazz — valid keyword, returns 200 with results', async () => {
    const res = await api.get(`${BASE}?search=jazz`);
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data).toHaveProperty('data');
  });

  // TC-02: No auth → 401
  it('TC-02 | no auth token — global auth wall returns 401', async () => {
    const noAuthApi = createApiClient({ accessKey: '' });
    const res = await noAuthApi.get(`${BASE}?search=jazz`);
    expect(res.status).toBe(401);
  });

  // TC-03: Invalid auth → 401
  it('TC-03 | invalid auth token — returns 401', async () => {
    const res = await api
      .get(`${BASE}?search=jazz`)
      .set('X-Access-Key-Secret', 'invalid.token.value');
    expect(res.status).toBe(401);
  });

  // TC-04: Currently fails with 403 (not 500) because the whitelist blocks the route before
  // the controller runs. Once the backend adds /search to the whitelist (see bug above),
  // the controller will run and throw "search is required" → 500, and this test will pass automatically.
  it('TC-04 | missing search param — controller throws "search is required" → 500', async () => {
    const res = await api.get(`${BASE}`);
    expect(res.status).toBe(500);
  });

  // TC-05: Currently fails with 403 (not 500) because the whitelist blocks the route before
  // the controller runs. Once the backend adds /search to the whitelist (see bug above),
  // the controller will trim the empty string, throw "search is required" → 500, and this test will pass automatically.
  it('TC-05 | search="" (empty string) — controller throws "search is required" → 500', async () => {
    const res = await api.get(`${BASE}?search=`);
    expect(res.status).toBe(500);
  });

  // TC-06: search=jazz + valid date filter — date passes YYYY-MM-DD regex, returns 200
  it('TC-06 | search=jazz + date=2026-06-01 (valid YYYY-MM-DD) — returns 200', async () => {
    const res = await api.get(`${BASE}?search=jazz&date=2026-06-01`);
    expect(res.status).toBe(200);
  });

  // TC-07: Currently fails with 403 (not 500) because the whitelist blocks the route before
  // the controller runs. Once the backend adds /search to the whitelist (see bug above),
  // the controller's YYYY-MM-DD regex will reject the wrong date format → 500, and this test will pass automatically.
  it('TC-07 | date="01-06-2026" (DD-MM-YYYY format) — controller regex fails → 500', async () => {
    const res = await api.get(`${BASE}?search=jazz&date=01-06-2026`);
    expect(res.status).toBe(500);
  });

  // TC-08: page=abc (non-numeric) — controller: Number("abc")=NaN, not finite → defaults to 1
  //        No error thrown, just silently defaults → 200.
  it('TC-08 | page=abc (non-numeric) — controller defaults to 1 silently → 200', async () => {
    const res = await api.get(`${BASE}?search=jazz&page=abc`);
    expect(res.status).toBe(200);
  });

  // TC-09: limit=200 — controller caps at Math.min(200, 100)=100 → 200 (no error)
  it('TC-09 | limit=200 — controller caps at 100 → 200', async () => {
    const res = await api.get(`${BASE}?search=jazz&limit=200`);
    expect(res.status).toBe(200);
    if (res.status === 200) {
      expect(res.body.data.limit).toBeLessThanOrEqual(100);
    }
  });

  // ── SQL Injection ──────────────────────────────────────────────────────────

  // TC-10: SQL injection in search — no Joi, but Prisma uses { name: { contains: query } }
  //        Prisma parameterizes all values → DB safe. No matching product name → empty results → 200.
  it("TC-10 | SQL injection in search — Prisma parameterizes contains → 200 (safe, empty results)", async () => {
    const res = await api.get(`${BASE}?search=' OR '1'='1'; DROP TABLE products; --`);
    expect(res.status).toBe(200);
    if (res.status === 200) {
      expect(res.body.data.data).toBeInstanceOf(Array);
    }
  });

  // TC-11: Currently fails with 403 (not 500) because the whitelist blocks the route before
  // the controller runs. Once the backend adds /search to the whitelist (see bug above),
  // the controller's YYYY-MM-DD regex will reject the SQL injection string → 500, and this test will pass automatically.
  it("TC-11 | SQL injection in date — YYYY-MM-DD regex in controller rejects → 500", async () => {
    const res = await api.get(`${BASE}?search=jazz&date=' OR '1'='1`);
    expect(res.status).toBe(500);
  });

  // ── Business Logic ─────────────────────────────────────────────────────────

  // TC-12: search="01-06-2026" — controller regex /^(\d{2})-(\d{2})-(\d{2}|\d{4})$/ matches
  //        DD-MM-YYYY format and converts it to a DATE FILTER instead of a text search.
  //        Returns products with schedules on 2026-06-01 → 200 (possibly empty list).
  it('TC-12 | search="01-06-2026" (DD-MM-YYYY) — treated as date filter, not text → 200', async () => {
    const res = await api.get(`${BASE}?search=01-06-2026`);
    expect(res.status).toBe(200);
    expect(res.body.data).toHaveProperty('data');
  });

  // TC-13: search="blue note" — matches "Blue Note Celebrates International Jazz Day" product
  //        Confirms text search returns real product data.
  it('TC-13 | search="blue note" — finds Blue Note Jazz product → 200 with data', async () => {
    const res = await api.get(`${BASE}?search=blue note`);
    expect(res.status).toBe(200);
    expect(res.body.data).toHaveProperty('data');
  });
});
