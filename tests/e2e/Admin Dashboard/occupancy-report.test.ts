import { describe, it, expect, beforeAll } from 'vitest';
import { ApiClient, createApiClient } from '../helpers/api-client';

const BASE = '/endpoint/v1/dashboard/occupancy-report';

// GET /occupancy-report: has validator
//   is_all: Joi.string().valid('true','false') — NOT boolean, only string 'true'/'false'
//   active_bu_id: positive int (NOT business_unit_id!)
//   sort: strict enum (date, event_name, event_type, time, seat_type, admits, entered,
//         auto_entered, unpaid_booking, comps, available, screen, occ_percentage — all :asc/:desc)
//   created_at_min / created_at_max: date filters
// GET /excel: auth only, NO validator
// GET /pdf: auth only, NO validator

// ─────────────────────────────────────────────────────────────────────────────
// TC-OCC-001: GET /dashboard/occupancy-report
// ─────────────────────────────────────────────────────────────────────────────
describe('TC-OCC-001: GET /dashboard/occupancy-report', () => {
  let api: ApiClient;
  let token: string;

  beforeAll(() => {
    api = createApiClient();
    token = process.env.E2E_ADMIN_JWT ?? '';
  });

  // ── Valid / Invalid ────────────────────────────────────────────────────────

  it('default — returns 200 with occupancy report data', async () => {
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

  it('search filter — returns 200', async () => {
    const res = await api
      .get(`${BASE}?search=test`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
  });

  it('is_all=true (string) — returns 200', async () => {
    const res = await api
      .get(`${BASE}?is_all=true`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
  });

  it('is_all=false (string) — returns 200', async () => {
    const res = await api
      .get(`${BASE}?is_all=false`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
  });

  it('valid sort=date:desc — returns 200', async () => {
    const res = await api
      .get(`${BASE}?sort=date:desc`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
  });

  it('valid sort=event_name:asc — returns 200', async () => {
    const res = await api
      .get(`${BASE}?sort=event_name:asc`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
  });

  it('valid sort=occ_percentage:desc — returns 200', async () => {
    const res = await api
      .get(`${BASE}?sort=occ_percentage:desc`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
  });

  it('active_bu_id=1 filter — returns 200', async () => {
    const res = await api
      .get(`${BASE}?active_bu_id=1`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
  });

  it('date range filter — returns 200', async () => {
    const res = await api
      .get(`${BASE}?created_at_min=2024-01-01&created_at_max=2024-12-31`)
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

  it('active_bu_id=0 — non-positive, returns 400', async () => {
    const res = await api
      .get(`${BASE}?active_bu_id=0`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  it('active_bu_id=-1 — negative, returns 400', async () => {
    const res = await api
      .get(`${BASE}?active_bu_id=-1`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  it('no token — returns 401', async () => {
    const res = await api.get(BASE);
    expect(res.status).toBe(401);
  });

  // ── SQL Injection ──────────────────────────────────────────────────────────

  it('SQL injection in search — server handles safely via Prisma, returns 200', async () => {
    const res = await api
      .get(`${BASE}?search=' OR '1'='1`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
  });

  it('SQL injection in sort — rejected by Joi enum, returns 400', async () => {
    const res = await api
      .get(`${BASE}?sort='; DROP TABLE occupancy; --`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  it('SQL injection in active_bu_id — rejected by Joi number, returns 400', async () => {
    const res = await api
      .get(`${BASE}?active_bu_id=1; DROP TABLE; --`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  it('is_all with invalid value — rejected by Joi .valid(), returns 400', async () => {
    const res = await api
      .get(`${BASE}?is_all=' OR '1'='1`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  // ── Business Logic ─────────────────────────────────────────────────────────

  it('is_all only accepts string "true" or "false" — boolean true rejected', async () => {
    const res = await api
      .get(`${BASE}?is_all=1`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  it('all valid sort values accepted', async () => {
    const sorts = [
      'date:asc', 'date:desc',
      'event_name:asc', 'event_name:desc',
      'event_type:asc', 'event_type:desc',
      'time:asc', 'time:desc',
      'seat_type:asc', 'seat_type:desc',
      'admits:asc', 'admits:desc',
      'entered:asc', 'entered:desc',
      'auto_entered:asc', 'auto_entered:desc',
      'unpaid_booking:asc', 'unpaid_booking:desc',
      'comps:asc', 'comps:desc',
      'available:asc', 'available:desc',
      'screen:asc', 'screen:desc',
      'occ_percentage:asc', 'occ_percentage:desc',
    ];
    for (const sort of sorts) {
      const res = await api
        .get(`${BASE}?sort=${sort}`)
        .set('Authorization', `Bearer ${token}`);
      expect(res.status).toBe(200);
    }
  });

  it('business_unit_id (wrong name) — ignored/not recognized as filter', async () => {
    const res = await api
      .get(`${BASE}?business_unit_id=1`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// TC-OCC-002: GET /dashboard/occupancy-report/excel
// ─────────────────────────────────────────────────────────────────────────────
describe('TC-OCC-002: GET /dashboard/occupancy-report/excel', () => {
  let api: ApiClient;
  let token: string;

  beforeAll(() => {
    api = createApiClient();
    token = process.env.E2E_ADMIN_JWT ?? '';
  });

  // ── Valid / Invalid ────────────────────────────────────────────────────────

  it('valid request — returns 200 with file response', async () => {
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

  it('SQL injection in query — no validator, server handles safely, returns 200', async () => {
    const res = await api
      .get(`${BASE}/excel?search=' OR '1'='1`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
  });

  // ── Business Logic ─────────────────────────────────────────────────────────

  it('response Content-Type indicates file download', async () => {
    const res = await api
      .get(`${BASE}/excel`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    const ct = res.headers['content-type'] ?? '';
    const isFile =
      ct.includes('spreadsheetml') || ct.includes('octet-stream') || ct.includes('excel');
    expect(isFile).toBe(true);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// TC-OCC-003: GET /dashboard/occupancy-report/pdf
// ─────────────────────────────────────────────────────────────────────────────
describe('TC-OCC-003: GET /dashboard/occupancy-report/pdf', () => {
  let api: ApiClient;
  let token: string;

  beforeAll(() => {
    api = createApiClient();
    token = process.env.E2E_ADMIN_JWT ?? '';
  });

  // ── Valid / Invalid ────────────────────────────────────────────────────────

  it('valid request — returns 200 with file response', async () => {
    const res = await api
      .get(`${BASE}/pdf`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
  });

  it('no token — returns 401', async () => {
    const res = await api.get(`${BASE}/pdf`);
    expect(res.status).toBe(401);
  });

  // ── SQL Injection ──────────────────────────────────────────────────────────

  it('SQL injection in query — no validator, server handles safely, returns 200', async () => {
    const res = await api
      .get(`${BASE}/pdf?search=' OR '1'='1`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
  });

  // ── Business Logic ─────────────────────────────────────────────────────────

  it('response Content-Type indicates PDF file', async () => {
    const res = await api
      .get(`${BASE}/pdf`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    const ct = res.headers['content-type'] ?? '';
    const isFile = ct.includes('pdf') || ct.includes('octet-stream');
    expect(isFile).toBe(true);
  });

  it('pdf and excel endpoints both return files for same data', async () => {
    const excelRes = await api
      .get(`${BASE}/excel`)
      .set('Authorization', `Bearer ${token}`);
    const pdfRes = await api
      .get(`${BASE}/pdf`)
      .set('Authorization', `Bearer ${token}`);
    expect(excelRes.status).toBe(200);
    expect(pdfRes.status).toBe(200);
  });
});
