import { describe, it, expect, beforeAll } from 'vitest';
import { ApiClient, createApiClient } from '../helpers/api-client';

const BASE = '/endpoint/v1/external/event';

// ─── DB constants ─────────────────────────────────────────────────────────────

const VALID_SERIES_SLUG  = 'test-series-1782198999697';
const VALID_SEASON_SLUG  = 'tc-season-get-1782199004713';
const NONEXISTENT_SLUG   = 'this-slug-does-not-exist-999';


/*
 * ═══════════════════════════════════════════════════════════════════════════
 *  API      : GET /endpoint/v1/external/event/series
 *  PURPOSE  : Returns all event series accessible to the distributor.
 *             Series group related events (e.g. "Jazz Night Series 2026").
 * ═══════════════════════════════════════════════════════════════════════════
 *
 *  TEST CASE SUMMARY
 * ───────────────────────────────────────────────────────────────────────────
 *  TC-01  │ Valid request — returns series list                  │ Valid / Invalid  │ Bug Found  │ Severity: High
 *  TC-02  │ No auth token                                        │ Valid / Invalid  │ Pass       │ Severity: High
 *  TC-03  │ Invalid auth token                                   │ Valid / Invalid  │ Pass       │ Severity: High
 * ═══════════════════════════════════════════════════════════════════════════
 */
describe('GET /external/event/series', () => {
  let api: ApiClient;

  beforeAll(() => {
    api = createApiClient();
  });

  // ── Valid / Invalid ────────────────────────────────────────────────────────

  // BACKEND BUG (TC-01): GET /external/event/series is not in EXTERNAL_MODE_ALLOWED_ROUTES
  // whitelist. The scope middleware returns 403 before the route handler runs.
  // This route should be whitelisted so distributors can list all event series.
  it('TC-01 | valid request — returns 200 with event series list', async () => {
    const res = await api.get(`${BASE}/series`);
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
  });

  // TC-02: No auth → 401
  it('TC-02 | no auth token — global auth wall returns 401', async () => {
    const noAuthApi = createApiClient({ accessKey: '' });
    const res = await noAuthApi.get(`${BASE}/series`);
    expect(res.status).toBe(401);
  });

  // TC-03: Invalid auth → 401
  it('TC-03 | invalid auth token — returns 401', async () => {
    const res = await api
      .get(`${BASE}/series`)
      .set('X-Access-Key-Secret', 'invalid.token.value');
    expect(res.status).toBe(401);
  });
});


/*
 * ═══════════════════════════════════════════════════════════════════════════
 *  API      : GET /endpoint/v1/external/event/series/:slug
 *  PURPOSE  : Returns details for a specific event series by slug.
 * ═══════════════════════════════════════════════════════════════════════════
 *
 *  TEST CASE SUMMARY
 * ───────────────────────────────────────────────────────────────────────────
 *  TC-04  │ Valid series slug — returns 200 with series data      │ Valid / Invalid  │ Bug Found  │ Severity: High
 *  TC-05  │ No auth token                                         │ Valid / Invalid  │ Pass       │ Severity: High
 *  TC-06  │ Invalid auth token                                    │ Valid / Invalid  │ Pass       │ Severity: High
 *  TC-07  │ Non-existent slug — 404 or 500                        │ Valid / Invalid  │ Bug Found  │ Severity: Medium
 *  TC-08  │ SQL injection in slug — no Joi, Prisma safe → 404/500 │ SQL Injection    │ Bug Found  │ Severity: Critical
 * ═══════════════════════════════════════════════════════════════════════════
 */
describe('GET /external/event/series/:slug', () => {
  let api: ApiClient;

  beforeAll(() => {
    api = createApiClient();
  });

  // ── Valid / Invalid ────────────────────────────────────────────────────────

  // BACKEND BUG (TC-04): GET /external/event/series/:slug is not in EXTERNAL_MODE_ALLOWED_ROUTES
  // whitelist. The scope middleware returns 403 before the route handler runs.
  // This route should be whitelisted so distributors can fetch individual series details.
  it('TC-04 | valid series slug — returns 200 with series data', async () => {
    const res = await api.get(`${BASE}/series/${VALID_SERIES_SLUG}`);
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
  });

  // TC-05: No auth → 401
  it('TC-05 | no auth token — global auth wall returns 401', async () => {
    const noAuthApi = createApiClient({ accessKey: '' });
    const res = await noAuthApi.get(`${BASE}/series/some-slug`);
    expect(res.status).toBe(401);
  });

  // TC-06: Invalid auth → 401
  it('TC-06 | invalid auth token — returns 401', async () => {
    const res = await api
      .get(`${BASE}/series/some-slug`)
      .set('X-Access-Key-Secret', 'invalid.token.value');
    expect(res.status).toBe(401);
  });

  // TC-07: Currently fails with 403 (not 404/500) because the whitelist blocks the route before
  // the controller runs. Once the backend adds /event/series/:slug to the whitelist (see bug above),
  // the controller will run and return 404 for a non-existent slug, and this test will pass automatically.
  it('TC-07 | non-existent slug — no Joi validation, controller returns 404 or 500', async () => {
    const res = await api.get(`${BASE}/series/${NONEXISTENT_SLUG}`);
    expect([404, 500]).toContain(res.status);
  });

  // ── SQL Injection ──────────────────────────────────────────────────────────

  // TC-08: Currently fails with 403 (not 404/500) because the whitelist blocks the route before
  // the controller runs. Once the backend adds /event/series/:slug to the whitelist (see bug above),
  // the controller will run and Prisma will parameterize the query safely, returning 404/500.
  it("TC-08 | SQL injection in slug — no Joi, Prisma parameterizes → 404 or 500", async () => {
    const res = await api.get(`${BASE}/series/'; DROP TABLE event_series; --`);
    expect([404, 500]).toContain(res.status);
  });
});


/*
 * ═══════════════════════════════════════════════════════════════════════════
 *  API      : GET /endpoint/v1/external/event/seasons
 *  PURPOSE  : Returns all event seasons accessible to the distributor.
 *             Seasons group events by time period (e.g. "2025-2026 Season").
 * ═══════════════════════════════════════════════════════════════════════════
 *
 *  TEST CASE SUMMARY
 * ───────────────────────────────────────────────────────────────────────────
 *  TC-09  │ Valid request — returns seasons list                 │ Valid / Invalid  │ Bug Found  │ Severity: High
 *  TC-10  │ No auth token                                        │ Valid / Invalid  │ Pass       │ Severity: High
 *  TC-11  │ Invalid auth token                                   │ Valid / Invalid  │ Pass       │ Severity: High
 * ═══════════════════════════════════════════════════════════════════════════
 */
describe('GET /external/event/seasons', () => {
  let api: ApiClient;

  beforeAll(() => {
    api = createApiClient();
  });

  // ── Valid / Invalid ────────────────────────────────────────────────────────

  // BACKEND BUG (TC-09): GET /external/event/seasons is not in EXTERNAL_MODE_ALLOWED_ROUTES
  // whitelist. The scope middleware returns 403 before the route handler runs.
  // This route should be whitelisted so distributors can list all event seasons.
  it('TC-09 | valid request — returns 200 with event seasons list', async () => {
    const res = await api.get(`${BASE}/seasons`);
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
  });

  // TC-10: No auth → 401
  it('TC-10 | no auth token — global auth wall returns 401', async () => {
    const noAuthApi = createApiClient({ accessKey: '' });
    const res = await noAuthApi.get(`${BASE}/seasons`);
    expect(res.status).toBe(401);
  });

  // TC-11: Invalid auth → 401
  it('TC-11 | invalid auth token — returns 401', async () => {
    const res = await api
      .get(`${BASE}/seasons`)
      .set('X-Access-Key-Secret', 'invalid.token.value');
    expect(res.status).toBe(401);
  });
});


/*
 * ═══════════════════════════════════════════════════════════════════════════
 *  API      : GET /endpoint/v1/external/event/seasons/:slug
 *  PURPOSE  : Returns details for a specific event season by slug.
 * ═══════════════════════════════════════════════════════════════════════════
 *
 *  TEST CASE SUMMARY
 * ───────────────────────────────────────────────────────────────────────────
 *  TC-12  │ Valid season slug — returns 200 with season data      │ Valid / Invalid  │ Bug Found  │ Severity: High
 *  TC-13  │ No auth token                                         │ Valid / Invalid  │ Pass       │ Severity: High
 *  TC-14  │ Invalid auth token                                    │ Valid / Invalid  │ Pass       │ Severity: High
 *  TC-15  │ Non-existent slug — 404 or 500                        │ Valid / Invalid  │ Bug Found  │ Severity: Medium
 *  TC-16  │ SQL injection in slug — no Joi, Prisma safe → 404/500 │ SQL Injection    │ Bug Found  │ Severity: Critical
 * ═══════════════════════════════════════════════════════════════════════════
 */
describe('GET /external/event/seasons/:slug', () => {
  let api: ApiClient;

  beforeAll(() => {
    api = createApiClient();
  });

  // ── Valid / Invalid ────────────────────────────────────────────────────────

  // BACKEND BUG (TC-12): GET /external/event/seasons/:slug is not in EXTERNAL_MODE_ALLOWED_ROUTES
  // whitelist. The scope middleware returns 403 before the route handler runs.
  // This route should be whitelisted so distributors can fetch individual season details.
  it('TC-12 | valid season slug — returns 200 with season data', async () => {
    const res = await api.get(`${BASE}/seasons/${VALID_SEASON_SLUG}`);
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
  });

  // TC-13: No auth → 401
  it('TC-13 | no auth token — global auth wall returns 401', async () => {
    const noAuthApi = createApiClient({ accessKey: '' });
    const res = await noAuthApi.get(`${BASE}/seasons/some-slug`);
    expect(res.status).toBe(401);
  });

  // TC-14: Invalid auth → 401
  it('TC-14 | invalid auth token — returns 401', async () => {
    const res = await api
      .get(`${BASE}/seasons/some-slug`)
      .set('X-Access-Key-Secret', 'invalid.token.value');
    expect(res.status).toBe(401);
  });

  // TC-15: Currently fails with 403 (not 404/500) because the whitelist blocks the route before
  // the controller runs. Once the backend adds /event/seasons/:slug to the whitelist (see bug above),
  // the controller will run and return 404 for a non-existent slug, and this test will pass automatically.
  it('TC-15 | non-existent slug — no Joi validation, controller returns 404 or 500', async () => {
    const res = await api.get(`${BASE}/seasons/${NONEXISTENT_SLUG}`);
    expect([404, 500]).toContain(res.status);
  });

  // ── SQL Injection ──────────────────────────────────────────────────────────

  // TC-16: Currently fails with 403 (not 404/500) because the whitelist blocks the route before
  // the controller runs. Once the backend adds /event/seasons/:slug to the whitelist (see bug above),
  // the controller will run and Prisma will parameterize the query safely, returning 404/500.
  it("TC-16 | SQL injection in slug — no Joi, Prisma parameterizes → 404 or 500", async () => {
    const res = await api.get(`${BASE}/seasons/'; DROP TABLE event_seasons; --`);
    expect([404, 500]).toContain(res.status);
  });
});
