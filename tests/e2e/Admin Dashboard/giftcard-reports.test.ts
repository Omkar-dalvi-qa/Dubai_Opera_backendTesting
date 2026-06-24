import { describe, it, expect, beforeAll } from 'vitest';
import { ApiClient, createApiClient } from '../helpers/api-client';

const BUY_BASE   = '/endpoint/v1/dashboard/giftcard-buy-report';
const REDEEM_BASE = '/endpoint/v1/dashboard/giftcard-redeem-report';

// Both buy and redeem reports share the same query structure:
//   page, limit, search, is_all, sort (strict enum), business_unit_id, user_id, created_at_min/max
// Excel endpoints have NO validator — only auth

// ─────────────────────────────────────────────────────────────────────────────
// TC-GCBR-001: GET /dashboard/giftcard-buy-report
// ─────────────────────────────────────────────────────────────────────────────
describe('TC-GCBR-001: GET /dashboard/giftcard-buy-report', () => {
  let api: ApiClient;
  let token: string;

  beforeAll(() => {
    api = createApiClient();
    token = process.env.E2E_ADMIN_JWT ?? '';
  });

  // ── Valid / Invalid ────────────────────────────────────────────────────────

  it('default — returns 200 with buy report data', async () => {
    const res = await api.get(BUY_BASE).set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data).toHaveProperty('data');
  });

  it('page=1&limit=5 — returns max 5 results', async () => {
    const res = await api
      .get(`${BUY_BASE}?page=1&limit=5`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body.data.data.length).toBeLessThanOrEqual(5);
  });

  it('valid sort=transaction_date:desc — returns 200', async () => {
    const res = await api
      .get(`${BUY_BASE}?sort=transaction_date:desc`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
  });

  it('valid sort=giftcard_amount:asc — returns 200', async () => {
    const res = await api
      .get(`${BUY_BASE}?sort=giftcard_amount:asc`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
  });

  it('valid sort=transaction_status:desc — returns 200', async () => {
    const res = await api
      .get(`${BUY_BASE}?sort=transaction_status:desc`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
  });

  it('business_unit_id=1 filter — returns 200', async () => {
    const res = await api
      .get(`${BUY_BASE}?business_unit_id=1`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
  });

  it('user_id=1 filter — returns 200', async () => {
    const res = await api
      .get(`${BUY_BASE}?user_id=1`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
  });

  it('date range filter — returns 200', async () => {
    const res = await api
      .get(`${BUY_BASE}?created_at_min=2024-01-01&created_at_max=2024-12-31`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
  });

  it('page=0 — below minimum, returns 400', async () => {
    const res = await api
      .get(`${BUY_BASE}?page=0`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  it('limit=101 — above maximum, returns 400', async () => {
    const res = await api
      .get(`${BUY_BASE}?limit=101`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  it('page=abc — string where number expected, returns 400', async () => {
    const res = await api
      .get(`${BUY_BASE}?page=abc`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  it('invalid sort value — returns 400', async () => {
    const res = await api
      .get(`${BUY_BASE}?sort=invalid_field:asc`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  it('business_unit_id=0 — non-positive, returns 400', async () => {
    const res = await api
      .get(`${BUY_BASE}?business_unit_id=0`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  it('user_id=-1 — negative, returns 400', async () => {
    const res = await api
      .get(`${BUY_BASE}?user_id=-1`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  it('no token — returns 401', async () => {
    const res = await api.get(BUY_BASE);
    expect(res.status).toBe(401);
  });

  // ── SQL Injection ──────────────────────────────────────────────────────────

  it('SQL injection in search — server handles safely via Prisma, returns 200', async () => {
    const res = await api
      .get(`${BUY_BASE}?search=' OR '1'='1`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
  });

  it('SQL injection in sort — rejected by Joi enum, returns 400', async () => {
    const res = await api
      .get(`${BUY_BASE}?sort='; DROP TABLE giftcard_transactions; --`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  it('SQL injection in business_unit_id — rejected by Joi number, returns 400', async () => {
    const res = await api
      .get(`${BUY_BASE}?business_unit_id=1; DROP TABLE; --`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  // ── Business Logic ─────────────────────────────────────────────────────────

  it('is_all=true — returns 200 without pagination', async () => {
    const res = await api
      .get(`${BUY_BASE}?is_all=true`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
  });

  it('all valid sort values accepted', async () => {
    const sorts = [
      'transaction_id:asc', 'transaction_id:desc',
      'giftcard_name:asc', 'giftcard_name:desc',
      'giftcard_amount:asc', 'giftcard_amount:desc',
      'transaction_date:asc', 'transaction_date:desc',
      'customer_name:asc', 'customer_name:desc',
      'sold_price:asc', 'sold_price:desc',
      'tax_amount:asc', 'tax_amount:desc',
      'net_price:asc', 'net_price:desc',
      'gross_amount:asc', 'gross_amount:desc',
      'mode_of_payment:asc', 'mode_of_payment:desc',
      'source:asc', 'source:desc',
      'cashier_name:asc', 'cashier_name:desc',
      'transaction_status:asc', 'transaction_status:desc',
    ];
    for (const sort of sorts) {
      const res = await api
        .get(`${BUY_BASE}?sort=${sort}`)
        .set('Authorization', `Bearer ${token}`);
      expect(res.status).toBe(200);
    }
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// TC-GCBR-002: GET /dashboard/giftcard-buy-report/excel
// ─────────────────────────────────────────────────────────────────────────────
describe('TC-GCBR-002: GET /dashboard/giftcard-buy-report/excel', () => {
  let api: ApiClient;
  let token: string;

  beforeAll(() => {
    api = createApiClient();
    token = process.env.E2E_ADMIN_JWT ?? '';
  });

  // ── Valid / Invalid ────────────────────────────────────────────────────────

  it('valid request — returns 200 with file response', async () => {
    const res = await api
      .get(`${BUY_BASE}/excel`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
  });

  it('no token — returns 401', async () => {
    const res = await api.get(`${BUY_BASE}/excel`);
    expect(res.status).toBe(401);
  });

  // ── SQL Injection ──────────────────────────────────────────────────────────

  // Excel has no validator — all query params pass through, Prisma handles safely
  it('SQL injection in query — no validator, server handles safely, returns 200', async () => {
    const res = await api
      .get(`${BUY_BASE}/excel?search=' OR '1'='1`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
  });

  // ── Business Logic ─────────────────────────────────────────────────────────

  it('response Content-Type indicates file download', async () => {
    const res = await api
      .get(`${BUY_BASE}/excel`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    const ct = res.headers['content-type'] ?? '';
    const isFile =
      ct.includes('spreadsheetml') || ct.includes('octet-stream') || ct.includes('excel');
    expect(isFile).toBe(true);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// TC-GCRR-001: GET /dashboard/giftcard-redeem-report
// ─────────────────────────────────────────────────────────────────────────────
describe('TC-GCRR-001: GET /dashboard/giftcard-redeem-report', () => {
  let api: ApiClient;
  let token: string;

  beforeAll(() => {
    api = createApiClient();
    token = process.env.E2E_ADMIN_JWT ?? '';
  });

  // ── Valid / Invalid ────────────────────────────────────────────────────────

  it('default — returns 200 with redeem report data', async () => {
    const res = await api.get(REDEEM_BASE).set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data).toHaveProperty('data');
  });

  it('page=1&limit=5 — returns max 5 results', async () => {
    const res = await api
      .get(`${REDEEM_BASE}?page=1&limit=5`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body.data.data.length).toBeLessThanOrEqual(5);
  });

  it('valid sort=giftcard_number:asc — returns 200', async () => {
    const res = await api
      .get(`${REDEEM_BASE}?sort=giftcard_number:asc`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
  });

  it('valid sort=amount_applied:desc — returns 200', async () => {
    const res = await api
      .get(`${REDEEM_BASE}?sort=amount_applied:desc`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
  });

  it('valid sort=visit_date:asc — returns 200', async () => {
    const res = await api
      .get(`${REDEEM_BASE}?sort=visit_date:asc`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
  });

  it('business_unit_id=1 filter — returns 200', async () => {
    const res = await api
      .get(`${REDEEM_BASE}?business_unit_id=1`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
  });

  it('page=0 — below minimum, returns 400', async () => {
    const res = await api
      .get(`${REDEEM_BASE}?page=0`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  it('limit=101 — above maximum, returns 400', async () => {
    const res = await api
      .get(`${REDEEM_BASE}?limit=101`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  it('invalid sort value — returns 400', async () => {
    const res = await api
      .get(`${REDEEM_BASE}?sort=invalid_field:asc`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  it('business_unit_id=0 — non-positive, returns 400', async () => {
    const res = await api
      .get(`${REDEEM_BASE}?business_unit_id=0`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  it('no token — returns 401', async () => {
    const res = await api.get(REDEEM_BASE);
    expect(res.status).toBe(401);
  });

  // ── SQL Injection ──────────────────────────────────────────────────────────

  it('SQL injection in search — server handles safely via Prisma, returns 200', async () => {
    const res = await api
      .get(`${REDEEM_BASE}?search=' OR '1'='1`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
  });

  it('SQL injection in sort — rejected by Joi enum, returns 400', async () => {
    const res = await api
      .get(`${REDEEM_BASE}?sort='; DROP TABLE giftcard_redeem; --`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  it('SQL injection in business_unit_id — rejected by Joi number, returns 400', async () => {
    const res = await api
      .get(`${REDEEM_BASE}?business_unit_id=1; DROP TABLE; --`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  // ── Business Logic ─────────────────────────────────────────────────────────

  it('redeem-specific sort fields accepted — giftcard_balance, addon_amount, sub_location', async () => {
    for (const sort of ['giftcard_balance:asc', 'addon_amount:desc', 'sub_location:asc']) {
      const res = await api
        .get(`${REDEEM_BASE}?sort=${sort}`)
        .set('Authorization', `Bearer ${token}`);
      expect(res.status).toBe(200);
    }
  });

  it('buy-only sort fields (giftcard_amount) rejected by redeem endpoint — returns 400', async () => {
    const res = await api
      .get(`${REDEEM_BASE}?sort=giftcard_amount:asc`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  it('date range filter — returns 200', async () => {
    const res = await api
      .get(`${REDEEM_BASE}?created_at_min=2024-01-01&created_at_max=2024-12-31`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// TC-GCRR-002: GET /dashboard/giftcard-redeem-report/excel
// ─────────────────────────────────────────────────────────────────────────────
describe('TC-GCRR-002: GET /dashboard/giftcard-redeem-report/excel', () => {
  let api: ApiClient;
  let token: string;

  beforeAll(() => {
    api = createApiClient();
    token = process.env.E2E_ADMIN_JWT ?? '';
  });

  // ── Valid / Invalid ────────────────────────────────────────────────────────

  it('valid request — returns 200 with file response', async () => {
    const res = await api
      .get(`${REDEEM_BASE}/excel`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
  });

  it('no token — returns 401', async () => {
    const res = await api.get(`${REDEEM_BASE}/excel`);
    expect(res.status).toBe(401);
  });

  // ── SQL Injection ──────────────────────────────────────────────────────────

  it('SQL injection in query — no validator, server handles safely, returns 200', async () => {
    const res = await api
      .get(`${REDEEM_BASE}/excel?search=' OR '1'='1`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
  });

  // ── Business Logic ─────────────────────────────────────────────────────────

  it('response Content-Type indicates file download', async () => {
    const res = await api
      .get(`${REDEEM_BASE}/excel`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    const ct = res.headers['content-type'] ?? '';
    const isFile =
      ct.includes('spreadsheetml') || ct.includes('octet-stream') || ct.includes('excel');
    expect(isFile).toBe(true);
  });
});
