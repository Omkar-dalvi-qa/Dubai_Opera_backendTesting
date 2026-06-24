import { describe, it, expect, beforeAll } from 'vitest';
import { ApiClient, createApiClient } from '../helpers/api-client';

const BASE = '/endpoint/v1/dashboard/vouchers';

// ─────────────────────────────────────────────────────────────────────────────
// TC-VOU-001: GET /dashboard/vouchers
// ─────────────────────────────────────────────────────────────────────────────
describe('TC-VOU-001: GET /dashboard/vouchers', () => {
  let api: ApiClient;
  let token: string;

  beforeAll(() => {
    api = createApiClient();
    token = process.env.E2E_ADMIN_JWT ?? '';
  });

  it('default — returns 200 with voucher list', async () => {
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

  it('voucher_status=ACTIVE — filters by status', async () => {
    const res = await api
      .get(`${BASE}?voucher_status=ACTIVE`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
  });

  it('voucher_type=AMOUNT — filters by type', async () => {
    const res = await api
      .get(`${BASE}?voucher_type=AMOUNT`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
  });

  it('invalid voucher_status — returns 400 validation error', async () => {
    const res = await api
      .get(`${BASE}?voucher_status=INVALID`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  it('no token — returns 401', async () => {
    const res = await api.get(BASE);
    expect(res.status).toBe(401);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// TC-VOU-002: GET /dashboard/vouchers/:id
// ─────────────────────────────────────────────────────────────────────────────
describe('TC-VOU-002: GET /dashboard/vouchers/:id', () => {
  let api: ApiClient;
  let token: string;
  let createdId: number;

  beforeAll(async () => {
    api = createApiClient();
    token = process.env.E2E_ADMIN_JWT ?? '';
    const ts = Date.now();
    const res = await api
      .post(BASE, { code: `TC${ts}`.slice(-10), name: `TC Voucher Get ${ts}` })
      .set('Authorization', `Bearer ${token}`);
    createdId = res.body.data?.id;
  });

  it('valid ID — returns 200 with voucher details', async () => {
    const res = await api
      .get(`${BASE}/${createdId}`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data).toBeDefined();
  });

  it('BUG — non-existent ID should return 404 but returns 500', async () => {
    const res = await api
      .get(`${BASE}/99999`)
      .set('Authorization', `Bearer ${token}`);
    // BUG: service throws plain Error() with no status → global handler returns 500
    expect(res.status).toBe(404);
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
});

// ─────────────────────────────────────────────────────────────────────────────
// TC-VOU-003: POST /dashboard/vouchers
// ─────────────────────────────────────────────────────────────────────────────
describe('TC-VOU-003: POST /dashboard/vouchers', () => {
  let api: ApiClient;
  let token: string;

  beforeAll(() => {
    api = createApiClient();
    token = process.env.E2E_ADMIN_JWT ?? '';
  });

  it('valid payload (code + name) — returns 201', async () => {
    const ts = Date.now();
    const res = await api
      .post(BASE, { code: `TC${ts}`.slice(-10), name: `TC Voucher ${ts}` })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);
    expect(res.body.data).toHaveProperty('id');
  });

  it('full payload — returns 201 with all optional fields', async () => {
    const ts = Date.now();
    const res = await api
      .post(BASE, {
        code: `TF${ts}`.slice(-10),
        name: `TC Voucher Full ${ts}`,
        description: 'Test voucher with all fields',
        business_unit_id: 1,
        voucher_type: 'AMOUNT',
      })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);
    expect(res.body.data).toHaveProperty('id');
  });

  it('missing code — returns 400 validation error', async () => {
    const res = await api
      .post(BASE, { name: `TC Voucher No Code ${Date.now()}` })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  it('missing name — returns 400 validation error', async () => {
    const res = await api
      .post(BASE, { code: 'TCNONAME' })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  it('no token — returns 401', async () => {
    const res = await api.post(BASE, { code: 'NOAUTH', name: 'No Auth Voucher' });
    expect(res.status).toBe(401);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// TC-VOU-004: PUT /dashboard/vouchers/:id
// ─────────────────────────────────────────────────────────────────────────────
describe('TC-VOU-004: PUT /dashboard/vouchers/:id', () => {
  let api: ApiClient;
  let token: string;
  let voucherId: number;

  beforeAll(async () => {
    api = createApiClient();
    token = process.env.E2E_ADMIN_JWT ?? '';
    const ts = Date.now();
    const res = await api
      .post(BASE, { code: `TP${ts}`.slice(-10), name: `TC Voucher Put ${ts}` })
      .set('Authorization', `Bearer ${token}`);
    voucherId = res.body.data?.id;
  });

  it('valid update (name) — returns 200', async () => {
    const res = await api
      .put(`${BASE}/${voucherId}`, { name: `TC Voucher Updated ${Date.now()}` })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
  });

  it('BUG — non-existent ID should return 404 but returns 500', async () => {
    const res = await api
      .put(`${BASE}/99999`, { name: 'Ghost Voucher' })
      .set('Authorization', `Bearer ${token}`);
    // BUG: service throws plain Error() with no status → global handler returns 500
    expect(res.status).toBe(404);
  });

  it('string ID — returns 400 validation error', async () => {
    const res = await api
      .put(`${BASE}/abc`, { name: 'Test' })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  it('no token — returns 401', async () => {
    const res = await api.put(`${BASE}/${voucherId}`, { name: 'No Auth' });
    expect(res.status).toBe(401);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// TC-VOU-005: DELETE /dashboard/vouchers/:id
// ─────────────────────────────────────────────────────────────────────────────
describe('TC-VOU-005: DELETE /dashboard/vouchers/:id', () => {
  let api: ApiClient;
  let token: string;
  let createdVoucherId: number;

  beforeAll(async () => {
    api = createApiClient();
    token = process.env.E2E_ADMIN_JWT ?? '';
    const ts = Date.now();
    const res = await api
      .post(BASE, { code: `TD${ts}`.slice(-10), name: `TC Voucher Del ${ts}` })
      .set('Authorization', `Bearer ${token}`);
    createdVoucherId = res.body.data?.id;
  });

  it('valid delete — returns 200', async () => {
    const res = await api
      .delete(`${BASE}/${createdVoucherId}`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
  });

  it('BUG — already-deleted voucher should return 404 but returns 500', async () => {
    const res = await api
      .delete(`${BASE}/${createdVoucherId}`)
      .set('Authorization', `Bearer ${token}`);
    // BUG: soft-delete → second delete finds nothing → throws Error() → 500
    expect(res.status).toBe(404);
  });

  it('BUG — non-existent ID should return 404 but returns 500', async () => {
    const res = await api
      .delete(`${BASE}/99999`)
      .set('Authorization', `Bearer ${token}`);
    // BUG: service throws plain Error() with no status → global handler returns 500
    expect(res.status).toBe(404);
  });

  it('string ID — returns 400 validation error', async () => {
    const res = await api
      .delete(`${BASE}/abc`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  it('no token — returns 401', async () => {
    const res = await api.delete(`${BASE}/1`);
    expect(res.status).toBe(401);
  });
});
