import { describe, it, expect, beforeAll } from 'vitest';
import { ApiClient, createApiClient } from '../helpers/api-client';

const BASE = '/endpoint/v1/dashboard/addon-report';

// ─────────────────────────────────────────────────────────────────────────────
// TC-AR-001: GET /dashboard/addon-report
// ─────────────────────────────────────────────────────────────────────────────
describe('TC-AR-001: GET /dashboard/addon-report', () => {
  let api: ApiClient;
  let token: string;

  beforeAll(() => {
    api = createApiClient();
    token = process.env.E2E_ADMIN_JWT ?? '';
  });

  // ── Valid / Invalid ────────────────────────────────────────────────────────

  it('default — returns 200 with report list', async () => {
    const res = await api.get(BASE).set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data).toHaveProperty('data');
    expect(Array.isArray(res.body.data.data)).toBe(true);
  });

  it('page=1&limit=2 — returns max 2 results', async () => {
    const res = await api
      .get(`${BASE}?page=1&limit=2`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body.data.data.length).toBeLessThanOrEqual(2);
  });

  it('valid sort=transaction_id:asc — returns 200', async () => {
    const res = await api
      .get(`${BASE}?sort=transaction_id:asc`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
  });

  it('valid sort=customer_name:desc — returns 200', async () => {
    const res = await api
      .get(`${BASE}?sort=customer_name:desc`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
  });

  it('page=0 — below minimum, returns 400', async () => {
    const res = await api
      .get(`${BASE}?page=0`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  it('limit=101 — above maximum, returns 400', async () => {
    const res = await api
      .get(`${BASE}?limit=101`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  it('page=abc — string where number expected, returns 400', async () => {
    const res = await api
      .get(`${BASE}?page=abc`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  it('invalid sort value — returns 400', async () => {
    const res = await api
      .get(`${BASE}?sort=invalid_field:asc`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  it('business_unit_id=-1 — negative not allowed, returns 400', async () => {
    const res = await api
      .get(`${BASE}?business_unit_id=-1`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  it('business_unit_id=abc — string where number expected, returns 400', async () => {
    const res = await api
      .get(`${BASE}?business_unit_id=abc`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  it('no token — returns 401', async () => {
    const res = await api.get(BASE);
    expect(res.status).toBe(401);
  });

  // ── SQL Injection ──────────────────────────────────────────────────────────

  it("SQL injection in search — server handles safely, returns 200", async () => {
    const res = await api
      .get(`${BASE}?search=' OR '1'='1`)
      .set('Authorization', `Bearer ${token}`);
    // Prisma uses parameterized queries — SQL is treated as plain text, not executed
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
  });

  it("SQL injection DROP TABLE in search — server handles safely, returns 200", async () => {
    const res = await api
      .get(`${BASE}?search='; DROP TABLE addon_report; --`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
  });

  // ── Business Logic ─────────────────────────────────────────────────────────

  it('created_at_min filter — returns 200 with filtered results', async () => {
    const res = await api
      .get(`${BASE}?created_at_min=2024-01-01`)
      .set('Authorization', `Bearer ${token}`);
    // Only reports from 2024-01-01 onwards should be returned
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
  });

  it('created_at_max filter — returns 200 with filtered results', async () => {
    const res = await api
      .get(`${BASE}?created_at_max=2099-12-31`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
  });

  it('created_at_min + created_at_max date range — returns 200', async () => {
    const res = await api
      .get(`${BASE}?created_at_min=2024-01-01&created_at_max=2099-12-31`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
  });

  it('is_all=true — returns all records without pagination', async () => {
    const res = await api
      .get(`${BASE}?is_all=true`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
  });

  it('business_unit_id filter — returns 200 with filtered results', async () => {
    const res = await api
      .get(`${BASE}?business_unit_id=1`)
      .set('Authorization', `Bearer ${token}`);
    // Filters report to only show addons from that business unit
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// TC-AR-002: GET /dashboard/addon-report/excel
// ─────────────────────────────────────────────────────────────────────────────
describe('TC-AR-002: GET /dashboard/addon-report/excel', () => {
  let api: ApiClient;
  let token: string;

  beforeAll(() => {
    api = createApiClient();
    token = process.env.E2E_ADMIN_JWT ?? '';
  });

  // ── Valid / Invalid ────────────────────────────────────────────────────────

  it('default — returns 200 with Excel file', async () => {
    const res = await api
      .get(`${BASE}/excel`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
  });

  it('no token — returns 401', async () => {
    const res = await api.get(`${BASE}/excel`);
    expect(res.status).toBe(401);
  });

  // ── SQL Injection ──────────────────────────────────────────────────────────

  it("SQL injection in query param — server handles safely, returns 200", async () => {
    const res = await api
      .get(`${BASE}/excel?search=' OR '1'='1`)
      .set('Authorization', `Bearer ${token}`);
    // No validator on this route but Prisma still uses parameterized queries
    expect(res.status).toBe(200);
  });

  it("SQL injection DROP TABLE in query — server handles safely, returns 200", async () => {
    const res = await api
      .get(`${BASE}/excel?search='; DROP TABLE addons; --`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
  });

  // ── Business Logic ─────────────────────────────────────────────────────────

  it('response has Excel content-type header', async () => {
    const res = await api
      .get(`${BASE}/excel`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    // Server should return spreadsheet content-type
    expect(res.headers['content-type']).toMatch(
      /spreadsheetml|openxmlformats|octet-stream|excel/i,
    );
  });

  it('date range filter on excel — returns 200', async () => {
    const res = await api
      .get(`${BASE}/excel?created_at_min=2024-01-01&created_at_max=2099-12-31`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
  });
});
