import { describe, it, expect, beforeAll } from 'vitest';
import { ApiClient, createApiClient } from '../helpers/api-client';

// Both routes share the same validator (getDashboardDataQuerySchema)
const DATA_URL    = '/endpoint/v1/dashboard/dashboard/data';
const FILTERS_URL = '/endpoint/v1/dashboard/dashboard/filters';

// ─────────────────────────────────────────────────────────────────────────────
// TC-DD-001: GET /dashboard/dashboard/data
// ─────────────────────────────────────────────────────────────────────────────
describe('TC-DD-001: GET /dashboard/dashboard/data', () => {
  let api: ApiClient;
  let token: string;

  beforeAll(() => {
    api = createApiClient();
    token = process.env.E2E_ADMIN_JWT ?? '';
  });

  // ── Valid / Invalid ────────────────────────────────────────────────────────

  it('no query params — returns 200 with dashboard data', async () => {
    const res = await api.get(DATA_URL).set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
  });

  it('valid date_range=today — returns 200', async () => {
    const res = await api
      .get(`${DATA_URL}?date_range=today`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
  });

  it('valid date_range=this_week — returns 200', async () => {
    const res = await api
      .get(`${DATA_URL}?date_range=this_week`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
  });

  it('valid date_range=this_month — returns 200', async () => {
    const res = await api
      .get(`${DATA_URL}?date_range=this_month`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
  });

  it('valid date_range=custom with min/max dates — returns 200', async () => {
    const res = await api
      .get(`${DATA_URL}?date_range=custom&min_date=2024-01-01&max_date=2024-12-31`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
  });

  it('valid business_unit_id filter — returns 200', async () => {
    const res = await api
      .get(`${DATA_URL}?business_unit_id=1`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
  });

  it('invalid date_range value — returns 400', async () => {
    const res = await api
      .get(`${DATA_URL}?date_range=invalid_range`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  it('business_unit_id=0 — non-positive, returns 400', async () => {
    const res = await api
      .get(`${DATA_URL}?business_unit_id=0`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  it('business_unit_id=-1 — negative, returns 400', async () => {
    const res = await api
      .get(`${DATA_URL}?business_unit_id=-1`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  it('location_id=abc — string where number expected, returns 400', async () => {
    const res = await api
      .get(`${DATA_URL}?location_id=abc`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  it('no token — returns 401', async () => {
    const res = await api.get(DATA_URL);
    expect(res.status).toBe(401);
  });

  // ── SQL Injection ──────────────────────────────────────────────────────────

  it('SQL injection in date_range — rejected by Joi enum, returns 400', async () => {
    const res = await api
      .get(`${DATA_URL}?date_range='; DROP TABLE bookings; --`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  it('SQL injection in business_unit_id — rejected by Joi number, returns 400', async () => {
    const res = await api
      .get(`${DATA_URL}?business_unit_id=1; DROP TABLE users; --`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  // ── Business Logic ─────────────────────────────────────────────────────────

  it('all valid date_range values accepted', async () => {
    const validRanges = ['today', 'yesterday', 'this_week', 'last_week', 'this_month', 'last_month', 'custom'];
    for (const range of validRanges) {
      const res = await api
        .get(`${DATA_URL}?date_range=${range}`)
        .set('Authorization', `Bearer ${token}`);
      expect(res.status).toBe(200);
    }
  });

  it('combining business_unit_id + date_range — returns 200', async () => {
    const res = await api
      .get(`${DATA_URL}?business_unit_id=1&date_range=this_month`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// TC-DD-002: GET /dashboard/dashboard/filters
// ─────────────────────────────────────────────────────────────────────────────
describe('TC-DD-002: GET /dashboard/dashboard/filters', () => {
  let api: ApiClient;
  let token: string;

  beforeAll(() => {
    api = createApiClient();
    token = process.env.E2E_ADMIN_JWT ?? '';
  });

  // ── Valid / Invalid ────────────────────────────────────────────────────────

  it('no query params — returns 200 with filter options', async () => {
    const res = await api.get(FILTERS_URL).set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
  });

  it('valid date_range=last_month — returns 200', async () => {
    const res = await api
      .get(`${FILTERS_URL}?date_range=last_month`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
  });

  it('valid business_unit_id filter — returns 200', async () => {
    const res = await api
      .get(`${FILTERS_URL}?business_unit_id=1`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
  });

  it('invalid date_range value — returns 400', async () => {
    const res = await api
      .get(`${FILTERS_URL}?date_range=INVALID`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  it('sub_location_id=0 — non-positive, returns 400', async () => {
    const res = await api
      .get(`${FILTERS_URL}?sub_location_id=0`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  it('sale_channel_id=abc — string where number expected, returns 400', async () => {
    const res = await api
      .get(`${FILTERS_URL}?sale_channel_id=abc`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  it('no token — returns 401', async () => {
    const res = await api.get(FILTERS_URL);
    expect(res.status).toBe(401);
  });

  // ── SQL Injection ──────────────────────────────────────────────────────────

  it('SQL injection in date_range — rejected by Joi enum, returns 400', async () => {
    const res = await api
      .get(`${FILTERS_URL}?date_range='; DROP TABLE users; --`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  it('SQL injection in location_id — rejected by Joi number, returns 400', async () => {
    const res = await api
      .get(`${FILTERS_URL}?location_id=1; DROP TABLE locations; --`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  // ── Business Logic ─────────────────────────────────────────────────────────

  it('filters endpoint returns filter options (locations, business units, etc.)', async () => {
    const res = await api.get(FILTERS_URL).set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    // response should contain filter-related data structure
    expect(res.body.data).toBeDefined();
  });

  it('all optional params combined — returns 200', async () => {
    const res = await api
      .get(`${FILTERS_URL}?business_unit_id=1&location_id=1&date_range=today`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
  });
});
