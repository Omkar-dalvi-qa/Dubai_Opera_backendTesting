import { describe, it, expect, beforeAll } from 'vitest';
import { ApiClient, createApiClient } from '../helpers/api-client';

const BASE = '/endpoint/v1/dashboard/refund-report';

// GET / — getRefundReportQuerySchema:
//   page: integer min 1 (default 1)
//   limit: integer min 1 max 100 (default 10)
//   search: string allow '' (default '')
//   is_all: Joi.string() — any string accepted, defaults to 'false'
//            NOT boolean; NOT valid('true','false') — any string passes
//   sort: strict enum combined format (26 fields × :asc/:desc, default refund_date:desc)
//         → SQL injection in sort → 400 (Joi enum rejects)
//   business_unit_id: positive integer, optional
//   user_id: positive integer, optional
//   created_at_min / created_at_max: Joi.date() optional — accepts parseable date strings
// GET /excel — auth only, NO validator → any query params pass through

// ─────────────────────────────────────────────────────────────────────────────
// TC-RR-001: GET /dashboard/refund-report
// ─────────────────────────────────────────────────────────────────────────────
describe('TC-RR-001: GET /dashboard/refund-report', () => {
  let api: ApiClient;
  let token: string;

  beforeAll(() => {
    api = createApiClient();
    token = process.env.E2E_ADMIN_JWT ?? '';
  });

  // ── Valid / Invalid ────────────────────────────────────────────────────────

  it('default — returns 200 with refund report list', async () => {
    const res = await api.get(BASE).set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
  });

  it('page=1&limit=5 — returns 200', async () => {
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
  });

  it('is_all="true" — accepted (Joi.string accepts any string), returns 200', async () => {
    const res = await api
      .get(`${BASE}?is_all=true`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
  });

  it('is_all="false" — accepted, returns 200', async () => {
    const res = await api
      .get(`${BASE}?is_all=false`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
  });

  it('is_all="anything" — Joi.string() accepts any string, returns 200', async () => {
    const res = await api
      .get(`${BASE}?is_all=anything`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
  });

  it('sort=refund_date:asc — returns 200', async () => {
    const res = await api
      .get(`${BASE}?sort=refund_date:asc`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
  });

  it('sort=transaction_id:desc — returns 200', async () => {
    const res = await api
      .get(`${BASE}?sort=transaction_id:desc`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
  });

  it('sort=customer_name:asc — returns 200', async () => {
    const res = await api
      .get(`${BASE}?sort=customer_name:asc`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
  });

  it('sort=net_amount:desc — returns 200', async () => {
    const res = await api
      .get(`${BASE}?sort=net_amount:desc`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
  });

  it('sort=status:asc — returns 200', async () => {
    const res = await api
      .get(`${BASE}?sort=status:asc`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
  });

  it('business_unit_id=1 — returns 200', async () => {
    const res = await api
      .get(`${BASE}?business_unit_id=1`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
  });

  it('user_id=1 — returns 200', async () => {
    const res = await api
      .get(`${BASE}?user_id=1`)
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

  it('limit=0 — below minimum, returns 400', async () => {
    const res = await api
      .get(`${BASE}?limit=0`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  it('invalid sort value — returns 400 (strict enum)', async () => {
    const res = await api
      .get(`${BASE}?sort=invalid_field:asc`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  it('sort=name:asc — not in enum, returns 400', async () => {
    const res = await api
      .get(`${BASE}?sort=name:asc`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  it('business_unit_id=0 — not positive, returns 400', async () => {
    const res = await api
      .get(`${BASE}?business_unit_id=0`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  it('user_id=0 — not positive, returns 400', async () => {
    const res = await api
      .get(`${BASE}?user_id=0`)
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

  it('SQL injection in sort — rejected by Joi enum, returns 400', async () => {
    const res = await api
      .get(`${BASE}?sort='; DROP TABLE refund_report; --`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  it('SQL injection in business_unit_id — rejected by Joi number, returns 400', async () => {
    const res = await api
      .get(`${BASE}?business_unit_id=1; DROP TABLE; --`)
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

  it('all valid sort fields accepted', async () => {
    const sorts = [
      'transaction_id:asc', 'refund_amount:desc', 'refund_reason:asc',
      'approved_by:desc', 'refund_date:asc', 'transaction_date:desc',
      'product_name:asc', 'customer_name:desc', 'visit_date:asc',
      'sku:desc', 'ticket_class:asc', 'quantity:desc',
      'sold_price:asc', 'sub_total:desc', 'tax_amount:asc',
      'discount_amount:desc', 'gross_amount:asc', 'addon_amount:desc',
      'net_amount:asc', 'payment_mode:desc', 'terminal_name:asc',
      'business_unit:desc', 'location:asc', 'sub_location:desc',
      'cashier_name:asc', 'status:desc',
    ];
    for (const sort of sorts) {
      const res = await api
        .get(`${BASE}?sort=${encodeURIComponent(sort)}`)
        .set('Authorization', `Bearer ${token}`);
      expect(res.status).toBe(200);
    }
  });

  it('is_all is Joi.string() — boolean true coerced to string, returns 200', async () => {
    const res = await api
      .get(`${BASE}?is_all=1`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
  });

  it('all filters combined — returns 200', async () => {
    const res = await api
      .get(`${BASE}?page=1&limit=10&search=test&is_all=false&sort=refund_date:desc&business_unit_id=1`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// TC-RR-002: GET /dashboard/refund-report/excel
// ─────────────────────────────────────────────────────────────────────────────
describe('TC-RR-002: GET /dashboard/refund-report/excel', () => {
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
      .get(`${BASE}/excel?business_unit_id=1&search=test`)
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

  it('SQL injection in sort — no validator on /excel, returns 200 (no enum to reject)', async () => {
    const res = await api
      .get(`${BASE}/excel?sort='; DROP TABLE refund_report; --`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
  });

  // ── Business Logic ─────────────────────────────────────────────────────────

  it('/excel has no validator — any sort value (even invalid for GET /) passes with 200', async () => {
    const res = await api
      .get(`${BASE}/excel?sort=invalid_sort_field:asc`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
  });

  it('/excel response is a file download (excel or json with data)', async () => {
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
