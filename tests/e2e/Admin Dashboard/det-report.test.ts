import { describe, it, expect, beforeAll } from 'vitest';
import { ApiClient, createApiClient } from '../helpers/api-client';

const BASE       = '/endpoint/v1/dashboard/det-report';
const EXCEL_URL  = `${BASE}/excel`;

// ─────────────────────────────────────────────────────────────────────────────
// TC-DR-001: GET /dashboard/det-report
// ─────────────────────────────────────────────────────────────────────────────
describe('TC-DR-001: GET /dashboard/det-report', () => {
  let api: ApiClient;
  let token: string;

  beforeAll(() => {
    api = createApiClient();
    token = process.env.E2E_ADMIN_JWT ?? '';
  });

  // ── Valid / Invalid ────────────────────────────────────────────────────────

  it('default — returns 200 with DET report data', async () => {
    const res = await api.get(BASE).set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data).toHaveProperty('data');
  });

  it('page=1&limit=5 — returns max 5 results', async () => {
    const res = await api
      .get(`${BASE}?page=1&limit=5`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body.data.data.length).toBeLessThanOrEqual(5);
  });

  it('valid sort=transaction_date:desc — returns 200', async () => {
    const res = await api
      .get(`${BASE}?sort=transaction_date:desc`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
  });

  it('valid sort=customer_name:asc — returns 200', async () => {
    const res = await api
      .get(`${BASE}?sort=customer_name:asc`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
  });

  it('valid det_status=PENDING — returns 200', async () => {
    const res = await api
      .get(`${BASE}?det_status=PENDING`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
  });

  it('valid det_status=SUCCESS — returns 200', async () => {
    const res = await api
      .get(`${BASE}?det_status=SUCCESS`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
  });

  it('valid business_unit_id filter — returns 200', async () => {
    const res = await api
      .get(`${BASE}?business_unit_id=1`)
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

  it('invalid det_status — returns 400', async () => {
    const res = await api
      .get(`${BASE}?det_status=INVALID`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  it('business_unit_id=0 — non-positive, returns 400', async () => {
    const res = await api
      .get(`${BASE}?business_unit_id=0`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  it('user_id=-1 — negative, returns 400', async () => {
    const res = await api
      .get(`${BASE}?user_id=-1`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  it('no token — returns 401', async () => {
    const res = await api.get(BASE);
    expect(res.status).toBe(401);
  });

  // ── SQL Injection ──────────────────────────────────────────────────────────

  it('SQL injection in search — server handles safely, returns 200', async () => {
    const res = await api
      .get(`${BASE}?search=' OR '1'='1`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
  });

  it('SQL injection in det_status — rejected by Joi enum, returns 400', async () => {
    const res = await api
      .get(`${BASE}?det_status='; DROP TABLE det_report; --`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  it('SQL injection in business_unit_id — rejected by Joi number, returns 400', async () => {
    const res = await api
      .get(`${BASE}?business_unit_id=1; DROP TABLE users; --`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  // ── Business Logic ─────────────────────────────────────────────────────────

  it('date range filter — created_at_min and created_at_max — returns 200', async () => {
    const res = await api
      .get(`${BASE}?created_at_min=2024-01-01&created_at_max=2024-12-31`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
  });

  it('combining business_unit_id + det_status + date filter — returns 200', async () => {
    const res = await api
      .get(`${BASE}?business_unit_id=1&det_status=SUCCESS&created_at_min=2024-01-01`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
  });

  it('both valid det_status values accepted', async () => {
    for (const status of ['PENDING', 'SUCCESS']) {
      const res = await api
        .get(`${BASE}?det_status=${status}`)
        .set('Authorization', `Bearer ${token}`);
      expect(res.status).toBe(200);
    }
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// TC-DR-002: GET /dashboard/det-report/excel
// ─────────────────────────────────────────────────────────────────────────────
describe('TC-DR-002: GET /dashboard/det-report/excel', () => {
  let api: ApiClient;
  let token: string;

  beforeAll(() => {
    api = createApiClient();
    token = process.env.E2E_ADMIN_JWT ?? '';
  });

  // ── Valid / Invalid ────────────────────────────────────────────────────────

  it('valid request — returns 200 with file response', async () => {
    const res = await api.get(EXCEL_URL).set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
  });

  it('no token — returns 401', async () => {
    const res = await api.get(EXCEL_URL);
    expect(res.status).toBe(401);
  });

  // ── SQL Injection ──────────────────────────────────────────────────────────

  it('SQL injection in query param — server handles safely, returns 200', async () => {
    const res = await api
      .get(`${EXCEL_URL}?search=' OR '1'='1`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
  });

  // ── Business Logic ─────────────────────────────────────────────────────────

  it('response Content-Type indicates file download (Excel or octet-stream)', async () => {
    const res = await api.get(EXCEL_URL).set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    const contentType = res.headers['content-type'] ?? '';
    const isExcel =
      contentType.includes('spreadsheetml') ||
      contentType.includes('octet-stream') ||
      contentType.includes('excel');
    expect(isExcel).toBe(true);
  });
});
