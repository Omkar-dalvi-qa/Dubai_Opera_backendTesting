import { describe, it, expect, beforeAll } from 'vitest';
import { ApiClient, createApiClient } from '../helpers/api-client';

const BASE = '/endpoint/v1/dashboard/sales-performance-report';

// GET / — getSalesPerformanceReportQuerySchema:
//   page: integer min 1 (default 1)
//   limit: integer min 1 max 100 (default 10)
//   search: string allow '' (default '')
//   is_all: Joi.string() — any string, default false → SQL injection → 200
//   report_type: strict enum from SALES_PERFORMANCE_REPORT_OPTIONS — default 'dsr'
//     Valid values: dsr, DOPSS, venue_hire_show, do_presented_auditorium_performance,
//                   do_presented_auditorium_category
//   created_at_min / created_at_max: Joi.date() optional
// GET /excel — auth only, NO validator → any query params pass through

// ─────────────────────────────────────────────────────────────────────────────
// TC-SPR-001: GET /dashboard/sales-performance-report
// ─────────────────────────────────────────────────────────────────────────────
describe('TC-SPR-001: GET /dashboard/sales-performance-report', () => {
  let api: ApiClient;
  let token: string;

  beforeAll(() => {
    api = createApiClient();
    token = process.env.E2E_ADMIN_JWT ?? '';
  });

  // ── Valid / Invalid ────────────────────────────────────────────────────────

  it('default — returns 200 (report_type defaults to dsr)', async () => {
    const res = await api.get(BASE).set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
  });

  it('page=1&limit=5 — returns 200', async () => {
    const res = await api
      .get(`${BASE}?page=1&limit=5`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
  });

  it('search filter — returns 200', async () => {
    const res = await api
      .get(`${BASE}?search=show`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
  });

  it('is_all="true" — Joi.string() accepts any string, returns 200', async () => {
    const res = await api
      .get(`${BASE}?is_all=true`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
  });

  it('is_all="anything" — Joi.string() accepts any string, returns 200', async () => {
    const res = await api
      .get(`${BASE}?is_all=anything`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
  });

  it('report_type=dsr — default value, returns 200', async () => {
    const res = await api
      .get(`${BASE}?report_type=dsr`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
  });

  it('report_type=DOPSS — returns 200', async () => {
    const res = await api
      .get(`${BASE}?report_type=DOPSS`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
  });

  it('report_type=venue_hire_show — returns 200', async () => {
    const res = await api
      .get(`${BASE}?report_type=venue_hire_show`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
  });

  it('report_type=do_presented_auditorium_performance — returns 200', async () => {
    const res = await api
      .get(`${BASE}?report_type=do_presented_auditorium_performance`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
  });

  it('report_type=do_presented_auditorium_category — returns 200', async () => {
    const res = await api
      .get(`${BASE}?report_type=do_presented_auditorium_category`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
  });

  it('created_at_min with valid date — returns 200', async () => {
    const res = await api
      .get(`${BASE}?created_at_min=2024-01-01`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
  });

  it('created_at_min + created_at_max date range — returns 200', async () => {
    const res = await api
      .get(`${BASE}?created_at_min=2024-01-01&created_at_max=2024-12-31`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
  });

  it('page=0 — below minimum, returns 400', async () => {
    const res = await api
      .get(`${BASE}?page=0`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  it('limit=101 — above maximum, returns 400', async () => {
    const res = await api
      .get(`${BASE}?limit=101`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  it('invalid report_type — returns 400 (strict enum)', async () => {
    const res = await api
      .get(`${BASE}?report_type=invalid_type`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  it('report_type=DSR — case-sensitive, returns 400 (valid is lowercase "dsr")', async () => {
    const res = await api
      .get(`${BASE}?report_type=DSR`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  it('report_type=dopss — case-sensitive, returns 400 (valid is uppercase "DOPSS")', async () => {
    const res = await api
      .get(`${BASE}?report_type=dopss`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  it('created_at_min with invalid date — returns 400', async () => {
    const res = await api
      .get(`${BASE}?created_at_min=not-a-date`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  it('no token — returns 401', async () => {
    const res = await api.get(BASE);
    expect(res.status).toBe(401);
  });

  // ── SQL Injection ──────────────────────────────────────────────────────────

  it('SQL injection in search — Prisma handles safely, returns 200', async () => {
    const res = await api
      .get(`${BASE}?search=' OR '1'='1`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
  });

  it('SQL injection in report_type — rejected by Joi enum, returns 400', async () => {
    const res = await api
      .get(`${BASE}?report_type='; DROP TABLE; --`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  it('SQL injection in is_all — Joi.string() accepts any string, returns 200', async () => {
    const res = await api
      .get(`${BASE}?is_all='; DROP TABLE; --`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
  });

  // ── Business Logic ─────────────────────────────────────────────────────────

  it('all valid report_type values accepted', async () => {
    const reportTypes = [
      'dsr',
      'DOPSS',
      'venue_hire_show',
      'do_presented_auditorium_performance',
      'do_presented_auditorium_category',
    ];
    for (const rt of reportTypes) {
      const res = await api
        .get(`${BASE}?report_type=${rt}`)
        .set('Authorization', `Bearer ${token}`);
      expect(res.status).toBe(200);
    }
  });

  it('report_type enum is case-sensitive — dsr valid, DSR invalid', async () => {
    const valid = await api
      .get(`${BASE}?report_type=dsr`)
      .set('Authorization', `Bearer ${token}`);
    expect(valid.status).toBe(200);

    const invalid = await api
      .get(`${BASE}?report_type=DSR`)
      .set('Authorization', `Bearer ${token}`);
    expect(invalid.status).toBe(400);
  });

  it('is_all is Joi.string() — any string passes, not just true/false', async () => {
    const res = await api
      .get(`${BASE}?is_all=yes`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// TC-SPR-002: GET /dashboard/sales-performance-report/excel
// ─────────────────────────────────────────────────────────────────────────────
describe('TC-SPR-002: GET /dashboard/sales-performance-report/excel', () => {
  let api: ApiClient;
  let token: string;

  beforeAll(() => {
    api = createApiClient();
    token = process.env.E2E_ADMIN_JWT ?? '';
  });

  // ── Valid / Invalid ────────────────────────────────────────────────────────

  it('valid request — returns 200', async () => {
    const res = await api
      .get(`${BASE}/excel`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
  });

  it('with query params — no validator, all pass through, returns 200', async () => {
    const res = await api
      .get(`${BASE}/excel?report_type=dsr&is_all=true`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
  });

  it('no token — returns 401', async () => {
    const res = await api.get(`${BASE}/excel`);
    expect(res.status).toBe(401);
  });

  // ── SQL Injection ──────────────────────────────────────────────────────────

  it('SQL injection in query — no validator on /excel, server handles safely, returns 200', async () => {
    const res = await api
      .get(`${BASE}/excel?search=' OR '1'='1`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
  });

  it('SQL injection in report_type — no validator on /excel, returns 200 (no enum to reject)', async () => {
    const res = await api
      .get(`${BASE}/excel?report_type='; DROP TABLE; --`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
  });

  // ── Business Logic ─────────────────────────────────────────────────────────

  it('/excel has no validator — invalid report_type passes (200), unlike GET / (400)', async () => {
    const res = await api
      .get(`${BASE}/excel?report_type=INVALID_REPORT_TYPE`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
  });

  it('/excel response is a file download or JSON success', async () => {
    const res = await api
      .get(`${BASE}/excel`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    const contentType = res.headers['content-type'] ?? '';
    const isExcel = contentType.includes('spreadsheetml') || contentType.includes('octet-stream');
    const isJson = contentType.includes('json');
    expect(isExcel || isJson).toBe(true);
  });
});
