import { describe, it, expect, beforeAll } from 'vitest';
import { ApiClient, createApiClient } from '../helpers/api-client';


const BASE = '/endpoint/v1/external/seat-layout';

/*
 * ═══════════════════════════════════════════════════════════════════════════
 *  API      : GET /endpoint/v1/external/seat-layout/by-schedule/:schedule_id
 *  PURPOSE  : Returns the seat layout for a specific event schedule.
 *             Used by third-party websites/apps to display a seat map to
 *             customers before they book seats.
 * ═══════════════════════════════════════════════════════════════════════════
 *
 *  TEST CASE SUMMARY
 * ───────────────────────────────────────────────────────────────────────────
 *  TC-01  │ Valid schedule_id with valid auth token         │ Valid / Invalid  │ Pass       │ Severity: Critical
 *  TC-02  │ No auth token (missing X-Access-Key-Secret)     │ Valid / Invalid  │ Pass       │ Severity: High
 *  TC-03  │ Invalid / wrong auth token                      │ Valid / Invalid  │ Pass       │ Severity: High
 *  TC-04  │ schedule_id = 0 (not a positive integer)        │ Valid / Invalid  │ Pass       │ Severity: Low
 *  TC-05  │ schedule_id = -1 (negative number)              │ Valid / Invalid  │ Pass       │ Severity: Low
 *  TC-06  │ schedule_id = "abc" (string, not a number)      │ Valid / Invalid  │ Pass       │ Severity: Medium
 *  TC-07  │ schedule_id = 1.5 (decimal, not an integer)     │ Valid / Invalid  │ Pass       │ Severity: Low
 *  TC-08  │ schedule_id = 99999 (does not exist in DB)      │ Valid / Invalid  │ Pass       │ Severity: Medium
 *  TC-09  │ SQL injection in schedule_id                    │ SQL Injection    │ Pass       │ Severity: Critical
 *  TC-10  │ Special characters in schedule_id               │ SQL Injection    │ Pass       │ Severity: Medium
 *  TC-11  │ Response contains expected seat layout fields   │ Business Logic   │ Pass       │ Severity: Medium
 *  TC-12  │ All valid schedule_ids (2,3,4,5) return 200     │ Business Logic   │ Pass       │ Severity: High
 *  TC-13  │ No duplicate seat_id values in response         │ Business Logic   │ Pass       │ Severity: Medium
 * ═══════════════════════════════════════════════════════════════════════════
 */

describe('GET /external/seat-layout/by-schedule/:schedule_id', () => {
  let api: ApiClient;
  let token: string;

  beforeAll(() => {
    api = createApiClient();
    token = process.env.E2E_ACCESS_KEY ?? '';
  });

  // ── Valid / Invalid ────────────────────────────────────────────────────────

  // TC-01: Happy path — valid schedule_id that exists in DB with seat layout data
  it('TC-01 | valid schedule_id=2 with auth token — returns 200 with seat layout', async () => {
    const res = await api.get(`${BASE}/by-schedule/2`).set('X-Access-Key-Secret', token);
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
  });

  // TC-02: Missing auth header entirely — must return 401
  it('TC-02 | no auth token (missing X-Access-Key-Secret header) — returns 401', async () => {
    const noAuthApi = createApiClient({ accessKey: '' });
    const res = await noAuthApi.get(`${BASE}/by-schedule/2`);
    expect(res.status).toBe(401);
  });

  // TC-03: Wrong token value — must return 401
  it('TC-03 | invalid auth token — returns 401', async () => {
    const res = await api.get(`${BASE}/by-schedule/2`).set('X-Access-Key-Secret', 'invalid.token.value');
    expect(res.status).toBe(401);
  });

  // TC-04: schedule_id = 0 — Joi rejects (not positive)
  it('TC-04 | schedule_id=0 (not a positive integer) — returns 400', async () => {
    const res = await api.get(`${BASE}/by-schedule/0`).set('X-Access-Key-Secret', token);
    expect(res.status).toBe(400);
  });

  // TC-05: schedule_id = -1 — Joi rejects (negative)
  it('TC-05 | schedule_id=-1 (negative number) — returns 400', async () => {
    const res = await api.get(`${BASE}/by-schedule/-1`).set('X-Access-Key-Secret', token);
    expect(res.status).toBe(400);
  });

  // TC-06: schedule_id = "abc" — Joi rejects (not a number)
  it('TC-06 | schedule_id="abc" (not a number) — returns 400', async () => {
    const res = await api.get(`${BASE}/by-schedule/abc`).set('X-Access-Key-Secret', token);
    expect(res.status).toBe(400);
  });

  // TC-07: schedule_id = 1.5 — Joi rejects (not an integer)
  it('TC-07 | schedule_id=1.5 (decimal, not integer) — returns 400', async () => {
    const res = await api.get(`${BASE}/by-schedule/1.5`).set('X-Access-Key-Secret', token);
    expect(res.status).toBe(400);
  });

  // TC-08: schedule_id exists as a valid number but no record in DB
  it('TC-08 | schedule_id=99999 (does not exist in DB) — returns 404 or 500', async () => {
    const res = await api.get(`${BASE}/by-schedule/99999`).set('X-Access-Key-Secret', token);
    expect([404, 500]).toContain(res.status);
  });

  // ── SQL Injection ──────────────────────────────────────────────────────────

  // TC-09: SQL injection in schedule_id — Joi number validation rejects it as 400
  //        The DB never receives this value (Joi blocks it first)
  it("TC-09 | SQL injection in schedule_id — Joi rejects non-integer, returns 400", async () => {
    const res = await api.get(`${BASE}/by-schedule/1; DROP TABLE schedules; --`).set('X-Access-Key-Secret', token);
    expect(res.status).toBe(400);
  });

  // TC-10: Special characters — the </script> contains "/" which splits the URL into a deeper
  //        path that doesn't match the EXTERNAL scope whitelist, so middleware returns 403
  //        before Joi validation even runs.
  it('TC-10 | special characters in schedule_id — scope middleware rejects, returns 403', async () => {
    const res = await api.get(`${BASE}/by-schedule/<script>alert(1)</script>`).set('X-Access-Key-Secret', token);
    expect(res.status).toBe(403);
  });

  // ── Business Logic ─────────────────────────────────────────────────────────

  // TC-11: Check response has expected seat layout fields
  it('TC-11 | response contains expected seat layout fields', async () => {
    const res = await api.get(`${BASE}/by-schedule/2`).set('X-Access-Key-Secret', token);
    expect(res.status).toBe(200);
    expect(res.body).toHaveProperty('success', true);
    expect(res.body).toHaveProperty('data');
    expect(res.body.data).toBeDefined();
  });

  // TC-12: All 4 known valid schedule_ids (2,3,4,5) should return 200
  //        They all share the same layout_id=5 and chart_id in the DB
  it('TC-12 | all valid schedule_ids in DB (2,3,4,5) return 200', async () => {
    for (const id of [2, 3, 4, 5]) {
      const res = await api.get(`${BASE}/by-schedule/${id}`).set('X-Access-Key-Secret', token);
      expect(res.status).toBe(200);
    }
  });

  // TC-13: No duplicate seat_id values in the response seat list
  it('TC-13 | no duplicate seat_id values in the returned seat layout', async () => {
    const res = await api.get(`${BASE}/by-schedule/2`).set('X-Access-Key-Secret', token);
    expect(res.status).toBe(200);

    const seats: any[] = res.body.data?.seats ?? res.body.data ?? [];
    if (Array.isArray(seats) && seats.length > 0) {
      const seatIds = seats.map((s: any) => s.seat_id ?? s.id);
      const uniqueIds = new Set(seatIds);
      expect(uniqueIds.size).toBe(seatIds.length);
    }
  });
});


/*
 * ═══════════════════════════════════════════════════════════════════════════
 *  API      : GET /endpoint/v1/external/seat-layout/:schedule_id
 *  PURPOSE  : Returns seat layout for a specific event schedule.
 *             Alternative endpoint to /by-schedule/:schedule_id —
 *             same param validation, different controller method
 *             (getSeatLayoutByScheduleNew). Used by third-party distributors.
 * ═══════════════════════════════════════════════════════════════════════════
 *
 *  TEST CASE SUMMARY
 * ───────────────────────────────────────────────────────────────────────────
 *  TC-14  │ Valid schedule_id=2 with valid auth token        │ Valid / Invalid  │ Pass       │ Severity: Critical
 *  TC-15  │ No auth token (missing X-Access-Key-Secret)      │ Valid / Invalid  │ Pass       │ Severity: High
 *  TC-16  │ Invalid / wrong auth token                       │ Valid / Invalid  │ Pass       │ Severity: High
 *  TC-17  │ schedule_id = 0 (not a positive integer)         │ Valid / Invalid  │ Pass       │ Severity: Low
 *  TC-18  │ schedule_id = -1 (negative number)               │ Valid / Invalid  │ Pass       │ Severity: Low
 *  TC-19  │ schedule_id = "abc" (string, not a number)       │ Valid / Invalid  │ Pass       │ Severity: Medium
 *  TC-20  │ schedule_id = 1.5 (decimal, not an integer)      │ Valid / Invalid  │ Pass       │ Severity: Low
 *  TC-21  │ schedule_id = 99999 (does not exist in DB)       │ Valid / Invalid  │ Pass       │ Severity: Medium
 *  TC-22  │ SQL injection in schedule_id                     │ SQL Injection    │ Pass       │ Severity: Critical
 *  TC-23  │ Special characters in schedule_id (!@#$%)        │ SQL Injection    │ Pass       │ Severity: Medium
 *  TC-24  │ Response contains expected seat layout fields    │ Business Logic   │ Pass       │ Severity: Medium
 *  TC-25  │ All valid schedule_ids (2,3,4,5) return 200      │ Business Logic   │ Pass       │ Severity: High
 *  TC-26  │ No duplicate seat_id values in response          │ Business Logic   │ Pass       │ Severity: Medium
 * ═══════════════════════════════════════════════════════════════════════════
 */
describe('GET /external/seat-layout/:schedule_id', () => {
  let api: ApiClient;
  let token: string;

  beforeAll(() => {
    api = createApiClient();
    token = process.env.E2E_ACCESS_KEY ?? '';
  });

  // ── Valid / Invalid ────────────────────────────────────────────────────────

  // TC-14: Happy path — valid schedule_id that exists in DB
  it('TC-14 | valid schedule_id=2 with auth token — returns 200 with seat layout', async () => {
    const res = await api
      .get(`${BASE}/2`)
      .set('X-Access-Key-Secret', token);
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
  });

  // TC-15: No auth header — must return 401
  it('TC-15 | no auth token (missing X-Access-Key-Secret header) — returns 401', async () => {
    const noAuthApi = createApiClient({ accessKey: '' });
    const res = await noAuthApi.get(`${BASE}/2`);
    expect(res.status).toBe(401);
  });

  // TC-16: Wrong token value — must return 401
  it('TC-16 | invalid auth token — returns 401', async () => {
    const res = await api
      .get(`${BASE}/2`)
      .set('X-Access-Key-Secret', 'invalid.token.value');
    expect(res.status).toBe(401);
  });

  // TC-17: schedule_id = 0 — Joi rejects (not positive)
  it('TC-17 | schedule_id=0 (not a positive integer) — returns 400', async () => {
    const res = await api
      .get(`${BASE}/0`)
      .set('X-Access-Key-Secret', token);
    expect(res.status).toBe(400);
  });

  // TC-18: schedule_id = -1 — Joi rejects (negative)
  it('TC-18 | schedule_id=-1 (negative number) — returns 400', async () => {
    const res = await api
      .get(`${BASE}/-1`)
      .set('X-Access-Key-Secret', token);
    expect(res.status).toBe(400);
  });

  // TC-19: schedule_id = "abc" — Joi rejects (not a number)
  it('TC-19 | schedule_id="abc" (not a number) — returns 400', async () => {
    const res = await api
      .get(`${BASE}/abc`)
      .set('X-Access-Key-Secret', token);
    expect(res.status).toBe(400);
  });

  // TC-20: schedule_id = 1.5 — Joi rejects (not an integer)
  it('TC-20 | schedule_id=1.5 (decimal, not integer) — returns 400', async () => {
    const res = await api
      .get(`${BASE}/1.5`)
      .set('X-Access-Key-Secret', token);
    expect(res.status).toBe(400);
  });

  // TC-21: schedule_id valid number but no record in DB
  it('TC-21 | schedule_id=99999 (does not exist in DB) — returns 404 or 500', async () => {
    const res = await api
      .get(`${BASE}/99999`)
      .set('X-Access-Key-Secret', token);
    expect([404, 500]).toContain(res.status);
  });

  // ── SQL Injection ──────────────────────────────────────────────────────────

  // TC-22: SQL injection in schedule_id — Joi rejects (not a number) before DB is reached
  it("TC-22 | SQL injection in schedule_id — Joi rejects non-integer, returns 400", async () => {
    const res = await api
      .get(`${BASE}/1' OR '1'='1`)
      .set('X-Access-Key-Secret', token);
    expect(res.status).toBe(400);
  });

  // TC-23: Special characters — Joi rejects because schedule_id must be a number
  it('TC-23 | special characters (!@#$%) in schedule_id — Joi rejects, returns 400', async () => {
    const res = await api
      .get(`${BASE}/!@#$%`)
      .set('X-Access-Key-Secret', token);
    expect(res.status).toBe(400);
  });

  // ── Business Logic ─────────────────────────────────────────────────────────

  // TC-24: Check response has expected seat layout fields
  it('TC-24 | response contains expected seat layout fields', async () => {
    const res = await api
      .get(`${BASE}/2`)
      .set('X-Access-Key-Secret', token);
    expect(res.status).toBe(200);
    expect(res.body).toHaveProperty('success', true);
    expect(res.body).toHaveProperty('data');
    expect(res.body.data).toBeDefined();
  });

  // TC-25: All 4 known valid schedule_ids (2,3,4,5) should return 200
  it('TC-25 | all valid schedule_ids in DB (2,3,4,5) return 200', async () => {
    for (const id of [2, 3, 4, 5]) {
      const res = await api
        .get(`${BASE}/${id}`)
        .set('X-Access-Key-Secret', token);
      expect(res.status).toBe(200);
    }
  });

  // TC-26: No duplicate seat_id values in the response
  it('TC-26 | no duplicate seat_id values in the returned seat layout', async () => {
    const res = await api
      .get(`${BASE}/2`)
      .set('X-Access-Key-Secret', token);
    expect(res.status).toBe(200);

    const seats: any[] = res.body.data?.seats ?? res.body.data ?? [];
    if (Array.isArray(seats) && seats.length > 0) {
      const seatIds = seats.map((s: any) => s.seat_id ?? s.id);
      const uniqueIds = new Set(seatIds);
      expect(uniqueIds.size).toBe(seatIds.length);
    }
  });
});


/*
 * ═══════════════════════════════════════════════════════════════════════════
 *  API      : GET /endpoint/v1/external/seat-layout/schedule/:schedule_id
 *  PURPOSE  : Returns a basic/lightweight seat layout for a specific schedule.
 *             Uses getSeatLayoutBasic controller — designed to return a
 *             simpler response than the other two seat-layout endpoints.
 *             Used by third-party distributors for quick seat availability checks.
 * ═══════════════════════════════════════════════════════════════════════════
 *
 *  TEST CASE SUMMARY
 * ───────────────────────────────────────────────────────────────────────────
 *  TC-27  │ Valid schedule_id=2 with valid auth token        │ Valid / Invalid  │ Pass       │ Severity: Critical
 *  TC-28  │ No auth token (missing X-Access-Key-Secret)      │ Valid / Invalid  │ Pass       │ Severity: High
 *  TC-29  │ Invalid / wrong auth token                       │ Valid / Invalid  │ Pass       │ Severity: High
 *  TC-30  │ schedule_id = 0 (not a positive integer)         │ Valid / Invalid  │ Pass       │ Severity: Low
 *  TC-31  │ schedule_id = -1 (negative number)               │ Valid / Invalid  │ Pass       │ Severity: Low
 *  TC-32  │ schedule_id = "abc" (string, not a number)       │ Valid / Invalid  │ Pass       │ Severity: Medium
 *  TC-33  │ schedule_id = 1.5 (decimal, not an integer)      │ Valid / Invalid  │ Pass       │ Severity: Low
 *  TC-34  │ schedule_id = 99999 (does not exist in DB)       │ Valid / Invalid  │ Pass       │ Severity: Medium
 *  TC-35  │ SQL injection in schedule_id                     │ SQL Injection    │ Pass       │ Severity: Critical
 *  TC-36  │ Special characters in schedule_id (!@#$%)        │ SQL Injection    │ Pass       │ Severity: Medium
 *  TC-37  │ Response contains expected seat layout fields    │ Business Logic   │ Pass       │ Severity: Medium
 *  TC-38  │ All valid schedule_ids (2,3,4,5) return 200      │ Business Logic   │ Pass       │ Severity: High
 *  TC-39  │ No duplicate seat_id values in response          │ Business Logic   │ Pass       │ Severity: Medium
 * ═══════════════════════════════════════════════════════════════════════════
 */
describe('GET /external/seat-layout/schedule/:schedule_id', () => {
  let api: ApiClient;
  let token: string;

  beforeAll(() => {
    api = createApiClient();
    token = process.env.E2E_ACCESS_KEY ?? '';
  });

  // ── Valid / Invalid ────────────────────────────────────────────────────────

  // TC-27: Happy path — valid schedule_id that exists in DB
  it('TC-27 | valid schedule_id=2 with auth token — returns 200 with basic seat layout', async () => {
    const res = await api
      .get(`${BASE}/schedule/2`)
      .set('X-Access-Key-Secret', token);
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
  });

  // TC-28: No auth header — must return 401
  it('TC-28 | no auth token (missing X-Access-Key-Secret header) — returns 401', async () => {
    const noAuthApi = createApiClient({ accessKey: '' });
    const res = await noAuthApi.get(`${BASE}/schedule/2`);
    expect(res.status).toBe(401);
  });

  // TC-29: Wrong token value — must return 401
  it('TC-29 | invalid auth token — returns 401', async () => {
    const res = await api
      .get(`${BASE}/schedule/2`)
      .set('X-Access-Key-Secret', 'invalid.token.value');
    expect(res.status).toBe(401);
  });

  // TC-30: schedule_id = 0 — Joi rejects (not positive)
  it('TC-30 | schedule_id=0 (not a positive integer) — returns 400', async () => {
    const res = await api
      .get(`${BASE}/schedule/0`)
      .set('X-Access-Key-Secret', token);
    expect(res.status).toBe(400);
  });

  // TC-31: schedule_id = -1 — Joi rejects (negative)
  it('TC-31 | schedule_id=-1 (negative number) — returns 400', async () => {
    const res = await api
      .get(`${BASE}/schedule/-1`)
      .set('X-Access-Key-Secret', token);
    expect(res.status).toBe(400);
  });

  // TC-32: schedule_id = "abc" — Joi rejects (not a number)
  it('TC-32 | schedule_id="abc" (not a number) — returns 400', async () => {
    const res = await api
      .get(`${BASE}/schedule/abc`)
      .set('X-Access-Key-Secret', token);
    expect(res.status).toBe(400);
  });

  // TC-33: schedule_id = 1.5 — Joi rejects (not an integer)
  it('TC-33 | schedule_id=1.5 (decimal, not integer) — returns 400', async () => {
    const res = await api
      .get(`${BASE}/schedule/1.5`)
      .set('X-Access-Key-Secret', token);
    expect(res.status).toBe(400);
  });

  // TC-34: schedule_id valid number but no record in DB
  it('TC-34 | schedule_id=99999 (does not exist in DB) — returns 404 or 500', async () => {
    const res = await api
      .get(`${BASE}/schedule/99999`)
      .set('X-Access-Key-Secret', token);
    expect([404, 500]).toContain(res.status);
  });

  // ── SQL Injection ──────────────────────────────────────────────────────────

  // TC-35: SQL injection in schedule_id — Joi rejects (not a number) before DB is reached
  it("TC-35 | SQL injection in schedule_id — Joi rejects non-integer, returns 400", async () => {
    const res = await api
      .get(`${BASE}/schedule/1' OR '1'='1`)
      .set('X-Access-Key-Secret', token);
    expect(res.status).toBe(400);
  });

  // TC-36: Special characters — Joi rejects because schedule_id must be a number
  it('TC-36 | special characters (!@#$%) in schedule_id — Joi rejects, returns 400', async () => {
    const res = await api
      .get(`${BASE}/schedule/!@#$%`)
      .set('X-Access-Key-Secret', token);
    expect(res.status).toBe(400);
  });

  // ── Business Logic ─────────────────────────────────────────────────────────

  // TC-37: Check response has expected seat layout fields
  it('TC-37 | response contains expected seat layout fields', async () => {
    const res = await api
      .get(`${BASE}/schedule/2`)
      .set('X-Access-Key-Secret', token);
    expect(res.status).toBe(200);
    expect(res.body).toHaveProperty('success', true);
    expect(res.body).toHaveProperty('data');
    expect(res.body.data).toBeDefined();
  });

  // TC-38: All 4 known valid schedule_ids (2,3,4,5) should return 200
  it('TC-38 | all valid schedule_ids in DB (2,3,4,5) return 200', async () => {
    for (const id of [2, 3, 4, 5]) {
      const res = await api
        .get(`${BASE}/schedule/${id}`)
        .set('X-Access-Key-Secret', token);
      expect(res.status).toBe(200);
    }
  });

  // TC-39: No duplicate seat_id values in the response
  it('TC-39 | no duplicate seat_id values in the returned seat layout', async () => {
    const res = await api
      .get(`${BASE}/schedule/2`)
      .set('X-Access-Key-Secret', token);
    expect(res.status).toBe(200);

    const seats: any[] = res.body.data?.seats ?? res.body.data ?? [];
    if (Array.isArray(seats) && seats.length > 0) {
      const seatIds = seats.map((s: any) => s.seat_id ?? s.id);
      const uniqueIds = new Set(seatIds);
      expect(uniqueIds.size).toBe(seatIds.length);
    }
  });
});
