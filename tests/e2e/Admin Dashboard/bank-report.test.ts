import { describe, it, expect, beforeAll } from 'vitest';
import { ApiClient, createApiClient } from '../helpers/api-client';

const BASE = '/endpoint/v1/dashboard/bank-report';

// ─────────────────────────────────────────────────────────────────────────────
// TC-BR-001: GET /dashboard/bank-report
// ─────────────────────────────────────────────────────────────────────────────
describe('TC-BR-001: GET /dashboard/bank-report', () => {
  let api: ApiClient;
  let token: string;

  beforeAll(() => {
    api = createApiClient();
    token = process.env.E2E_ADMIN_JWT ?? '';
  });

  // ── Valid / Invalid ────────────────────────────────────────────────────────

  it('default — returns 200 with bank report list', async () => {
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

  it('valid sort=bank_name:asc — returns 200', async () => {
    const res = await api
      .get(`${BASE}?sort=bank_name:asc`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
  });

  it('valid view_type=single — returns 200', async () => {
    const res = await api
      .get(`${BASE}?view_type=single`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
  });

  it('valid view_type=consolidated — returns 200', async () => {
    const res = await api
      .get(`${BASE}?view_type=consolidated`)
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

  it('invalid view_type — returns 400', async () => {
    const res = await api
      .get(`${BASE}?view_type=invalid`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  it('bank_id=-1 — negative not allowed, returns 400', async () => {
    const res = await api
      .get(`${BASE}?bank_id=-1`)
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
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
  });

  it("SQL injection DROP TABLE in search — server handles safely, returns 200", async () => {
    const res = await api
      .get(`${BASE}?search='; DROP TABLE bank_report; --`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
  });

  // ── Business Logic ─────────────────────────────────────────────────────────

  it('created_at_min filter — returns 200 with filtered results', async () => {
    const res = await api
      .get(`${BASE}?created_at_min=2024-01-01`)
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

  it('bank_id filter — returns 200 with filtered results', async () => {
    const res = await api
      .get(`${BASE}?bank_id=1`)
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
});

// ─────────────────────────────────────────────────────────────────────────────
// TC-BR-002: GET /dashboard/bank-report/excel
// ─────────────────────────────────────────────────────────────────────────────
describe('TC-BR-002: GET /dashboard/bank-report/excel', () => {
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
    expect(res.status).toBe(200);
  });

  it("SQL injection DROP TABLE in query — server handles safely, returns 200", async () => {
    const res = await api
      .get(`${BASE}/excel?search='; DROP TABLE banks; --`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
  });

  // ── Business Logic ─────────────────────────────────────────────────────────

  it('response has Excel content-type header', async () => {
    const res = await api
      .get(`${BASE}/excel`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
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
