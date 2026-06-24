import { describe, it, expect, beforeAll } from 'vitest';
import { ApiClient, createApiClient } from '../helpers/api-client';

const BASE = '/endpoint/v1/dashboard/hold-session-report';

// is_all: Joi.string().valid('true','false') — NOT a boolean, string only
// user_id / terminal_id: idListSchema — accepts positive int OR comma-separated string "1,2,3"
//   'abc' → 400  |  '1,abc' → 400  |  '1,2' → 200  |  1 → 200
// sort: strict enum (id, order_number, terminal, pos_user, customer_name, email, phone,
//       created_at, expires_at, hold_count, sub_total, discount_amount, tax_amount,
//       grand_total, source — all :asc/:desc)
// Excel: no validator — only auth

// ─────────────────────────────────────────────────────────────────────────────
// TC-HSR-001: GET /dashboard/hold-session-report
// ─────────────────────────────────────────────────────────────────────────────
describe('TC-HSR-001: GET /dashboard/hold-session-report', () => {
  let api: ApiClient;
  let token: string;

  beforeAll(() => {
    api = createApiClient();
    token = process.env.E2E_ADMIN_JWT ?? '';
  });

  // ── Valid / Invalid ────────────────────────────────────────────────────────

  it('default — returns 200 with hold session report data', async () => {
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

  it('valid sort=order_number:asc — returns 200', async () => {
    const res = await api
      .get(`${BASE}?sort=order_number:asc`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
  });

  it('valid sort=expires_at:desc — returns 200', async () => {
    const res = await api
      .get(`${BASE}?sort=expires_at:desc`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
  });

  it('valid sort=grand_total:asc — returns 200', async () => {
    const res = await api
      .get(`${BASE}?sort=grand_total:asc`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
  });

  it('user_id=1 (single integer) — returns 200', async () => {
    const res = await api
      .get(`${BASE}?user_id=1`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
  });

  it('user_id=1,2,3 (comma-separated string) — returns 200', async () => {
    const res = await api
      .get(`${BASE}?user_id=1,2,3`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
  });

  it('terminal_id=1 (single integer) — returns 200', async () => {
    const res = await api
      .get(`${BASE}?terminal_id=1`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
  });

  it('terminal_id=2,5,8 (comma-separated string) — returns 200', async () => {
    const res = await api
      .get(`${BASE}?terminal_id=2,5,8`)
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

  it('user_id=abc — non-numeric string, returns 400', async () => {
    const res = await api
      .get(`${BASE}?user_id=abc`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  it('terminal_id=1,abc — mixed invalid string, returns 400', async () => {
    const res = await api
      .get(`${BASE}?terminal_id=1,abc`)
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
      .get(`${BASE}?sort='; DROP TABLE hold_sessions; --`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  it('SQL injection in user_id — fails idListSchema pattern, returns 400', async () => {
    const res = await api
      .get(`${BASE}?user_id=1; DROP TABLE; --`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  it('SQL injection in terminal_id — fails idListSchema pattern, returns 400', async () => {
    const res = await api
      .get(`${BASE}?terminal_id=' OR '1'='1`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  // ── Business Logic ─────────────────────────────────────────────────────────

  it('user_id accepts both single int and comma list — both return 200', async () => {
    const r1 = await api.get(`${BASE}?user_id=1`).set('Authorization', `Bearer ${token}`);
    expect(r1.status).toBe(200);
    const r2 = await api.get(`${BASE}?user_id=1,2`).set('Authorization', `Bearer ${token}`);
    expect(r2.status).toBe(200);
  });

  it('terminal_id accepts both single int and comma list — both return 200', async () => {
    const r1 = await api.get(`${BASE}?terminal_id=1`).set('Authorization', `Bearer ${token}`);
    expect(r1.status).toBe(200);
    const r2 = await api.get(`${BASE}?terminal_id=1,2,3`).set('Authorization', `Bearer ${token}`);
    expect(r2.status).toBe(200);
  });

  it('all valid sort values accepted', async () => {
    const sorts = [
      'id:asc', 'id:desc',
      'order_number:asc', 'order_number:desc',
      'terminal:asc', 'terminal:desc',
      'pos_user:asc', 'pos_user:desc',
      'customer_name:asc', 'customer_name:desc',
      'email:asc', 'email:desc',
      'phone:asc', 'phone:desc',
      'created_at:asc', 'created_at:desc',
      'expires_at:asc', 'expires_at:desc',
      'hold_count:asc', 'hold_count:desc',
      'sub_total:asc', 'sub_total:desc',
      'discount_amount:asc', 'discount_amount:desc',
      'tax_amount:asc', 'tax_amount:desc',
      'grand_total:asc', 'grand_total:desc',
      'source:asc', 'source:desc',
    ];
    for (const sort of sorts) {
      const res = await api
        .get(`${BASE}?sort=${sort}`)
        .set('Authorization', `Bearer ${token}`);
      expect(res.status).toBe(200);
    }
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// TC-HSR-002: GET /dashboard/hold-session-report/excel
// ─────────────────────────────────────────────────────────────────────────────
describe('TC-HSR-002: GET /dashboard/hold-session-report/excel', () => {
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
