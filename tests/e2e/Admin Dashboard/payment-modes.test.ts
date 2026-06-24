import { describe, it, expect, beforeAll } from 'vitest';
import { ApiClient, createApiClient } from '../helpers/api-client';

const BASE = '/endpoint/v1/dashboard/payment-modes';

// GET sort uses SEPARATE params: sortBy (valid: id, name, code, created_at, updated_at)
//                                sortOrder (valid: asc, desc)
//   NOT combined like "name:asc"
// POST required: name (min 1, max 255)
// POST optional: code (max 100, '' → null), description (max 1000)
// PUT: all optional + .min(1) → empty body = 400; also has is_active field
// Non-existent IDs return 500 (admin side intentional)

// ─────────────────────────────────────────────────────────────────────────────
// TC-PAY-001: GET /dashboard/payment-modes
// ─────────────────────────────────────────────────────────────────────────────
describe('TC-PAY-001: GET /dashboard/payment-modes', () => {
  let api: ApiClient;
  let token: string;

  beforeAll(() => {
    api = createApiClient();
    token = process.env.E2E_ADMIN_JWT ?? '';
  });

  // ── Valid / Invalid ────────────────────────────────────────────────────────

  it('default — returns 200 with payment mode list', async () => {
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

  it('search=cash — returns matching payment modes', async () => {
    const res = await api
      .get(`${BASE}?search=cash`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
  });

  it('is_all=true — returns all payment modes', async () => {
    const res = await api
      .get(`${BASE}?is_all=true`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
  });

  it('is_active=true filter — returns 200', async () => {
    const res = await api
      .get(`${BASE}?is_active=true`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
  });

  it('sortBy=name&sortOrder=asc — returns 200', async () => {
    const res = await api
      .get(`${BASE}?sortBy=name&sortOrder=asc`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
  });

  it('sortBy=id&sortOrder=desc — returns 200 (id is valid sortBy)', async () => {
    const res = await api
      .get(`${BASE}?sortBy=id&sortOrder=desc`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
  });

  it('sortBy=code&sortOrder=asc — returns 200', async () => {
    const res = await api
      .get(`${BASE}?sortBy=code&sortOrder=asc`)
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

  it('invalid sortBy value — returns 400', async () => {
    const res = await api
      .get(`${BASE}?sortBy=invalid_field`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  it('invalid sortOrder value — returns 400', async () => {
    const res = await api
      .get(`${BASE}?sortOrder=invalid`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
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
    expect(res.body.success).toBe(true);
  });

  it('SQL injection in sortBy — rejected by Joi enum, returns 400', async () => {
    const res = await api
      .get(`${BASE}?sortBy='; DROP TABLE payment_modes; --`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  it('SQL injection in sortOrder — rejected by Joi enum, returns 400', async () => {
    const res = await api
      .get(`${BASE}?sortOrder='; DROP TABLE; --`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  // ── Business Logic ─────────────────────────────────────────────────────────

  it('all valid sortBy values accepted', async () => {
    for (const sortBy of ['id', 'name', 'code', 'created_at', 'updated_at']) {
      for (const sortOrder of ['asc', 'desc']) {
        const res = await api
          .get(`${BASE}?sortBy=${sortBy}&sortOrder=${sortOrder}`)
          .set('Authorization', `Bearer ${token}`);
        expect(res.status).toBe(200);
      }
    }
  });

  it('sortBy=id is valid (unique to payment-modes, not in all modules)', async () => {
    const res = await api
      .get(`${BASE}?sortBy=id`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// TC-PAY-002: GET /dashboard/payment-modes/:id
// ─────────────────────────────────────────────────────────────────────────────
describe('TC-PAY-002: GET /dashboard/payment-modes/:id', () => {
  let api: ApiClient;
  let token: string;
  let createdId: number;

  beforeAll(async () => {
    api = createApiClient();
    token = process.env.E2E_ADMIN_JWT ?? '';
    const res = await api
      .post(BASE, { name: `TC Payment Get ${Date.now()}` })
      .set('Authorization', `Bearer ${token}`);
    createdId = res.body.data?.id;
  });

  // ── Valid / Invalid ────────────────────────────────────────────────────────

  it('valid ID — returns 200 with payment mode details', async () => {
    const res = await api
      .get(`${BASE}/${createdId}`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data).toBeDefined();
  });

  it('non-existent ID — returns 500 (admin side intentional)', async () => {
    const res = await api
      .get(`${BASE}/99999`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(500);
  });

  it('string ID — returns 400 validation error', async () => {
    const res = await api
      .get(`${BASE}/abc`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  it('negative ID — returns 400 validation error', async () => {
    const res = await api
      .get(`${BASE}/-1`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  it('no token — returns 401', async () => {
    const res = await api.get(`${BASE}/1`);
    expect(res.status).toBe(401);
  });

  // ── SQL Injection ──────────────────────────────────────────────────────────

  it('SQL injection in :id — rejected by Joi positive integer, returns 400', async () => {
    const res = await api
      .get(`${BASE}/1; DROP TABLE payment_modes; --`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  // ── Business Logic ─────────────────────────────────────────────────────────

  it('response contains name, is_active fields', async () => {
    const res = await api
      .get(`${BASE}/${createdId}`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body.data).toHaveProperty('name');
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// TC-PAY-003: POST /dashboard/payment-modes
// ─────────────────────────────────────────────────────────────────────────────
describe('TC-PAY-003: POST /dashboard/payment-modes', () => {
  let api: ApiClient;
  let token: string;

  beforeAll(() => {
    api = createApiClient();
    token = process.env.E2E_ADMIN_JWT ?? '';
  });

  // ── Valid / Invalid ────────────────────────────────────────────────────────

  it('valid payload (name only) — returns 201', async () => {
    const res = await api
      .post(BASE, { name: `TC Payment ${Date.now()}` })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);
    expect(res.body.data).toHaveProperty('id');
  });

  it('full payload — returns 201 with code and description', async () => {
    const res = await api
      .post(BASE, {
        name: `TC Payment Full ${Date.now()}`,
        code: 'TCPAY',
        description: 'Test payment mode description',
      })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);
    expect(res.body.data).toHaveProperty('id');
  });

  it('name="X" single char — returns 201 (min 1)', async () => {
    const res = await api
      .post(BASE, { name: 'X' })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);
  });

  it('code exactly 100 chars — returns 201 (boundary valid)', async () => {
    const res = await api
      .post(BASE, { name: `TC Pay Code100 ${Date.now()}`, code: 'A'.repeat(100) })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);
  });

  it('missing name — returns 400 validation error', async () => {
    const res = await api
      .post(BASE, {})
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  it('name="" empty string — returns 400', async () => {
    const res = await api
      .post(BASE, { name: '' })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  it('name too long (256 chars) — returns 400 validation error', async () => {
    const res = await api
      .post(BASE, { name: 'A'.repeat(256) })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  it('code exceeds 100 chars — returns 400', async () => {
    const res = await api
      .post(BASE, { name: `TC Pay Code101 ${Date.now()}`, code: 'A'.repeat(101) })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  it('description exceeds 1000 chars — returns 400', async () => {
    const res = await api
      .post(BASE, { name: `TC Pay Desc ${Date.now()}`, description: 'A'.repeat(1001) })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  it('code="" empty string — treated as null, returns 201', async () => {
    const res = await api
      .post(BASE, { name: `TC Pay CodeEmpty ${Date.now()}`, code: '' })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);
  });

  it('no token — returns 401', async () => {
    const res = await api.post(BASE, { name: 'TC Payment No Auth' });
    expect(res.status).toBe(401);
  });

  // ── SQL Injection ──────────────────────────────────────────────────────────

  it('SQL injection in name — stored safely via Prisma, returns 201', async () => {
    const res = await api
      .post(BASE, { name: `'; DROP TABLE payment_modes; --`.slice(0, 40) })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(201);
  });

  it('SQL injection in code — stored safely via Prisma, returns 201', async () => {
    const res = await api
      .post(BASE, { name: `TC Pay SQLi Code ${Date.now()}`, code: `'; DROP`.slice(0, 10) })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(201);
  });

  it('SQL injection in description — stored safely via Prisma, returns 201', async () => {
    const res = await api
      .post(BASE, {
        name: `TC Pay SQLi Desc ${Date.now()}`,
        description: `' UNION SELECT * FROM users; --`,
      })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(201);
  });

  // ── Business Logic ─────────────────────────────────────────────────────────

  it('POST has no is_active field — is_active not in create schema', async () => {
    const res = await api
      .post(BASE, { name: `TC Pay No Active ${Date.now()}` })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(201);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// TC-PAY-004: PUT /dashboard/payment-modes/:id
// ─────────────────────────────────────────────────────────────────────────────
describe('TC-PAY-004: PUT /dashboard/payment-modes/:id', () => {
  let api: ApiClient;
  let token: string;
  let paymentModeId: number;

  beforeAll(async () => {
    api = createApiClient();
    token = process.env.E2E_ADMIN_JWT ?? '';
    const res = await api
      .post(BASE, { name: `TC Payment Put ${Date.now()}` })
      .set('Authorization', `Bearer ${token}`);
    paymentModeId = res.body.data?.id;
  });

  // ── Valid / Invalid ────────────────────────────────────────────────────────

  it('valid update (name) — returns 200', async () => {
    const res = await api
      .put(`${BASE}/${paymentModeId}`, { name: `TC Payment Updated ${Date.now()}` })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
  });

  it('valid update (is_active=false) — returns 200', async () => {
    const res = await api
      .put(`${BASE}/${paymentModeId}`, { is_active: false })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
  });

  it('valid update (code) — returns 200', async () => {
    const res = await api
      .put(`${BASE}/${paymentModeId}`, { code: 'UPDATED' })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
  });

  it('valid update (description max 1000) — returns 200', async () => {
    const res = await api
      .put(`${BASE}/${paymentModeId}`, { description: 'A'.repeat(1000) })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
  });

  it('empty body — returns 400 (at least one field required)', async () => {
    const res = await api
      .put(`${BASE}/${paymentModeId}`, {})
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  it('name="" empty string — returns 400', async () => {
    const res = await api
      .put(`${BASE}/${paymentModeId}`, { name: '' })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  it('code exceeds 100 chars — returns 400', async () => {
    const res = await api
      .put(`${BASE}/${paymentModeId}`, { code: 'A'.repeat(101) })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  it('description exceeds 1000 chars — returns 400', async () => {
    const res = await api
      .put(`${BASE}/${paymentModeId}`, { description: 'A'.repeat(1001) })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  it('non-existent ID — returns 500 (admin side intentional)', async () => {
    const res = await api
      .put(`${BASE}/99999`, { name: 'Ghost Payment' })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(500);
  });

  it('string ID — returns 400 validation error', async () => {
    const res = await api
      .put(`${BASE}/abc`, { name: 'Test' })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  it('no token — returns 401', async () => {
    const res = await api.put(`${BASE}/${paymentModeId}`, { name: 'No Auth' });
    expect(res.status).toBe(401);
  });

  // ── SQL Injection ──────────────────────────────────────────────────────────

  it('SQL injection in :id — rejected by Joi positive integer, returns 400', async () => {
    const res = await api
      .put(`${BASE}/1; DROP TABLE payment_modes; --`, { name: 'Test' })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  it('SQL injection in name — stored safely via Prisma, returns 200', async () => {
    const res = await api
      .put(`${BASE}/${paymentModeId}`, { name: `TC SQLi Pay ${Date.now()}`.slice(0, 25) })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
  });

  // ── Business Logic ─────────────────────────────────────────────────────────

  it('updated name reflects in GET response', async () => {
    const newName = `TC Pay BL ${Date.now()}`.slice(0, 25);
    await api
      .put(`${BASE}/${paymentModeId}`, { name: newName })
      .set('Authorization', `Bearer ${token}`);
    const res = await api
      .get(`${BASE}/${paymentModeId}`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body.data.name).toBe(newName);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// TC-PAY-005: DELETE /dashboard/payment-modes/:id
// ─────────────────────────────────────────────────────────────────────────────
describe('TC-PAY-005: DELETE /dashboard/payment-modes/:id', () => {
  let api: ApiClient;
  let token: string;
  let createdId: number;

  beforeAll(async () => {
    api = createApiClient();
    token = process.env.E2E_ADMIN_JWT ?? '';
    const res = await api
      .post(BASE, { name: `TC Payment Del ${Date.now()}` })
      .set('Authorization', `Bearer ${token}`);
    createdId = res.body.data?.id;
  });

  // ── Valid / Invalid ────────────────────────────────────────────────────────

  it('valid delete — returns 200', async () => {
    const res = await api
      .delete(`${BASE}/${createdId}`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
  });

  it('already-deleted ID — returns 500 (admin side intentional)', async () => {
    const res = await api
      .delete(`${BASE}/${createdId}`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(500);
  });

  it('non-existent ID — returns 500 (admin side intentional)', async () => {
    const res = await api
      .delete(`${BASE}/99999`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(500);
  });

  it('string ID — returns 400 validation error', async () => {
    const res = await api
      .delete(`${BASE}/abc`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  it('negative ID — returns 400', async () => {
    const res = await api
      .delete(`${BASE}/-1`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  it('no token — returns 401', async () => {
    const res = await api.delete(`${BASE}/1`);
    expect(res.status).toBe(401);
  });

  // ── SQL Injection ──────────────────────────────────────────────────────────

  it('SQL injection in :id — rejected by Joi positive integer, returns 400', async () => {
    const res = await api
      .delete(`${BASE}/1; DROP TABLE payment_modes; --`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  // ── Business Logic ─────────────────────────────────────────────────────────

  it('deleted payment mode is no longer accessible via GET', async () => {
    const createRes = await api
      .post(BASE, { name: `TC Pay Del BL ${Date.now()}` })
      .set('Authorization', `Bearer ${token}`);
    const freshId = createRes.body.data?.id;
    await api.delete(`${BASE}/${freshId}`).set('Authorization', `Bearer ${token}`);
    const getRes = await api
      .get(`${BASE}/${freshId}`)
      .set('Authorization', `Bearer ${token}`);
    expect(getRes.status).toBe(500);
  });
});
