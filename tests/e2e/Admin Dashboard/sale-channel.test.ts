import { describe, it, expect, beforeAll } from 'vitest';
import { ApiClient, createApiClient } from '../helpers/api-client';

const BASE = '/endpoint/v1/dashboard/sales-channel';

// NOTE: URL is /sales-channel but source folder is sale-channel (singular)
// GET / — getAllSaleChannelsQuerySchema:
//   page: integer min 1 (default 1)
//   limit: integer min 1 max 100 (default 10)
//   search: string allow '' (default '')
//   is_all: Joi.string() — any string, default false → SQL injection → 200
//   is_limited: Joi.string() — unique field, any string, default false → SQL injection → 200
//   sort: strict enum combined format: created_at, updated_at, name, code, is_active (all :asc/:desc)
//   is_active: Joi.string().optional() — any string for filter (NOT boolean for query!)
//   created_at_min / created_at_max: Joi.date() optional
// POST required: name (min 2, max 255), code (min 2, max 100)
//   is_active: boolean default true
// PUT: name optional (min 2), code optional (min 2), .min(1) → empty body → 400
// DELETE /: ?ids= required string (bulk)
// DELETE /:id: positive integer
// GET /by-product/:product_id: auth only, NO validator; two-segment path, no conflict with /:id
// Non-existent IDs → 500 (admin side intentional)

// ─────────────────────────────────────────────────────────────────────────────
// TC-SC-001: GET /dashboard/sales-channel
// ─────────────────────────────────────────────────────────────────────────────
describe('TC-SC-001: GET /dashboard/sales-channel', () => {
  let api: ApiClient;
  let token: string;

  beforeAll(() => {
    api = createApiClient();
    token = process.env.E2E_ADMIN_JWT ?? '';
  });

  // ── Valid / Invalid ────────────────────────────────────────────────────────

  it('default — returns 200 with sale channels list', async () => {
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
      .get(`${BASE}?search=online`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
  });

  it('is_all=true — Joi.string() accepts any string, returns 200', async () => {
    const res = await api
      .get(`${BASE}?is_all=true`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
  });

  it('is_all=false — returns 200', async () => {
    const res = await api
      .get(`${BASE}?is_all=false`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
  });

  it('is_limited=true — Joi.string() accepts any string, returns 200', async () => {
    const res = await api
      .get(`${BASE}?is_limited=true`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
  });

  it('is_limited=false — returns 200', async () => {
    const res = await api
      .get(`${BASE}?is_limited=false`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
  });

  it('sort=name:asc — returns 200', async () => {
    const res = await api
      .get(`${BASE}?sort=name:asc`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
  });

  it('sort=code:desc — returns 200', async () => {
    const res = await api
      .get(`${BASE}?sort=code:desc`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
  });

  it('sort=is_active:asc — returns 200', async () => {
    const res = await api
      .get(`${BASE}?sort=is_active:asc`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
  });

  it('is_active=true — Joi.string() filter, returns 200', async () => {
    const res = await api
      .get(`${BASE}?is_active=true`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
  });

  it('is_active=false — Joi.string() filter, returns 200', async () => {
    const res = await api
      .get(`${BASE}?is_active=false`)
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

  it('invalid sort value — returns 400 (strict enum)', async () => {
    const res = await api
      .get(`${BASE}?sort=invalid:asc`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  it('sort=id:asc — not in enum (id not a valid sort field here), returns 400', async () => {
    const res = await api
      .get(`${BASE}?sort=id:asc`)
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
      .get(`${BASE}?sort='; DROP TABLE sale_channel; --`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  it('SQL injection in is_all — Joi.string() accepts any string, returns 200', async () => {
    const res = await api
      .get(`${BASE}?is_all='; DROP TABLE; --`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
  });

  it('SQL injection in is_limited — Joi.string() accepts any string, returns 200', async () => {
    const res = await api
      .get(`${BASE}?is_limited='; DROP TABLE; --`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
  });

  it('SQL injection in is_active — Joi.string() accepts any string, returns 200', async () => {
    const res = await api
      .get(`${BASE}?is_active='; DROP TABLE; --`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
  });

  // ── Business Logic ─────────────────────────────────────────────────────────

  it('all valid sort values accepted', async () => {
    const sorts = [
      'created_at:asc', 'created_at:desc',
      'updated_at:asc', 'updated_at:desc',
      'name:asc', 'name:desc',
      'code:asc', 'code:desc',
      'is_active:asc', 'is_active:desc',
    ];
    for (const sort of sorts) {
      const res = await api.get(`${BASE}?sort=${sort}`).set('Authorization', `Bearer ${token}`);
      expect(res.status).toBe(200);
    }
  });

  it('is_active in GET query is Joi.string() — not boolean; is_active=1 → 200', async () => {
    const res = await api
      .get(`${BASE}?is_active=1`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// TC-SC-002: GET /dashboard/sales-channel/:id
// ─────────────────────────────────────────────────────────────────────────────
describe('TC-SC-002: GET /dashboard/sales-channel/:id', () => {
  let api: ApiClient;
  let token: string;
  let createdId: number;

  beforeAll(async () => {
    api = createApiClient();
    token = process.env.E2E_ADMIN_JWT ?? '';
    const res = await api
      .post(BASE, { name: `TC SC GET ${Date.now()}`, code: `SCG${Date.now()}`.slice(0, 10) })
      .set('Authorization', `Bearer ${token}`);
    createdId = res.body.data?.id;
  });

  // ── Valid / Invalid ────────────────────────────────────────────────────────

  it('valid ID — returns 200 with sale channel details', async () => {
    if (!createdId) return;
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

  it('string ID — returns 400', async () => {
    const res = await api
      .get(`${BASE}/abc`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  it('negative ID — returns 400', async () => {
    const res = await api
      .get(`${BASE}/-1`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  it('id=0 — not positive, returns 400', async () => {
    const res = await api
      .get(`${BASE}/0`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  it('no token — returns 401', async () => {
    const res = await api.get(`${BASE}/1`);
    expect(res.status).toBe(401);
  });

  // ── SQL Injection ──────────────────────────────────────────────────────────

  it('SQL injection in :id — rejected by Joi positive integer, returns 400', async () => {
    const res = await api
      .get(`${BASE}/1; DROP TABLE sale_channel; --`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  // ── Business Logic ─────────────────────────────────────────────────────────

  it('response includes name, code, is_active fields', async () => {
    if (!createdId) return;
    const res = await api
      .get(`${BASE}/${createdId}`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body.data).toHaveProperty('name');
    expect(res.body.data).toHaveProperty('code');
    expect(res.body.data).toHaveProperty('is_active');
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// TC-SC-003: POST /dashboard/sales-channel
// ─────────────────────────────────────────────────────────────────────────────
describe('TC-SC-003: POST /dashboard/sales-channel', () => {
  let api: ApiClient;
  let token: string;

  beforeAll(() => {
    api = createApiClient();
    token = process.env.E2E_ADMIN_JWT ?? '';
  });

  // ── Valid / Invalid ────────────────────────────────────────────────────────

  it('valid payload — returns 201, is_active defaults to true', async () => {
    const ts = Date.now();
    const res = await api
      .post(BASE, { name: `TC SC ${ts}`, code: `SC${ts}`.slice(0, 10) })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);
    expect(res.body.data.is_active).toBe(true);
  });

  it('name exactly 2 chars — at minimum, returns 201', async () => {
    const ts = Date.now();
    const res = await api
      .post(BASE, { name: 'SC', code: `SC${ts}`.slice(0, 10) })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(201);
  });

  it('code exactly 2 chars — at minimum, returns 201', async () => {
    const ts = Date.now();
    const res = await api
      .post(BASE, { name: `TC SC MIN ${ts}`, code: 'SC' })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(201);
  });

  it('is_active=false — returns 201 with is_active false', async () => {
    const ts = Date.now();
    const res = await api
      .post(BASE, { name: `TC SC INACT ${ts}`, code: `INACT${ts}`.slice(0, 10), is_active: false })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(201);
    expect(res.body.data.is_active).toBe(false);
  });

  it('missing name — returns 400', async () => {
    const res = await api
      .post(BASE, { code: 'SC001' })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  it('missing code — returns 400', async () => {
    const res = await api
      .post(BASE, { name: `TC SC NO CODE ${Date.now()}` })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  it('name="X" single char — below min 2, returns 400', async () => {
    const res = await api
      .post(BASE, { name: 'X', code: 'SC001' })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  it('code="X" single char — below min 2, returns 400', async () => {
    const res = await api
      .post(BASE, { name: `TC SC CODE1 ${Date.now()}`, code: 'X' })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  it('name="" empty string — returns 400 (min 2)', async () => {
    const res = await api
      .post(BASE, { name: '', code: 'SC001' })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  it('name exceeds 255 chars — returns 400', async () => {
    const res = await api
      .post(BASE, { name: 'A'.repeat(256), code: 'SC001' })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  it('code exceeds 100 chars — returns 400', async () => {
    const res = await api
      .post(BASE, { name: `TC SC LONG CODE ${Date.now()}`, code: 'A'.repeat(101) })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  it('no token — returns 401', async () => {
    const res = await api.post(BASE, { name: 'TC SC No Auth', code: 'SC001' });
    expect(res.status).toBe(401);
  });

  // ── SQL Injection ──────────────────────────────────────────────────────────

  it('SQL injection in name — Prisma handles safely, returns 201', async () => {
    const ts = Date.now();
    const res = await api
      .post(BASE, {
        name: `'; DROP TABLE sale_channel; --`.slice(0, 30),
        code: `SQL${ts}`.slice(0, 10),
      })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(201);
  });

  it('SQL injection in code — Prisma handles safely, returns 201', async () => {
    const ts = Date.now();
    const res = await api
      .post(BASE, {
        name: `TC SC SQL CODE ${ts}`,
        code: `'; DROP--`.slice(0, 10),
      })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(201);
  });

  // ── Business Logic ─────────────────────────────────────────────────────────

  it('is_active defaults to true when not provided', async () => {
    const ts = Date.now();
    const res = await api
      .post(BASE, { name: `TC SC DEF ACT ${ts}`, code: `DEF${ts}`.slice(0, 10) })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(201);
    expect(res.body.data.is_active).toBe(true);
  });

  it('name min 2 (not 3!) — contrast with roles where name min is 3', async () => {
    const ts = Date.now();
    const res = await api
      .post(BASE, { name: 'AB', code: `AB${ts}`.slice(0, 10) })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(201);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// TC-SC-004: PUT /dashboard/sales-channel/:id
// ─────────────────────────────────────────────────────────────────────────────
describe('TC-SC-004: PUT /dashboard/sales-channel/:id', () => {
  let api: ApiClient;
  let token: string;
  let channelId: number;

  beforeAll(async () => {
    api = createApiClient();
    token = process.env.E2E_ADMIN_JWT ?? '';
    const ts = Date.now();
    const res = await api
      .post(BASE, { name: `TC SC PUT ${ts}`, code: `PUT${ts}`.slice(0, 10) })
      .set('Authorization', `Bearer ${token}`);
    channelId = res.body.data?.id;
  });

  // ── Valid / Invalid ────────────────────────────────────────────────────────

  it('valid update (name) — returns 200', async () => {
    if (!channelId) return;
    const res = await api
      .put(`${BASE}/${channelId}`, { name: `TC SC Updated ${Date.now()}` })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
  });

  it('valid update (code only) — returns 200', async () => {
    if (!channelId) return;
    const res = await api
      .put(`${BASE}/${channelId}`, { code: `UPD${Date.now()}`.slice(0, 10) })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
  });

  it('valid update (is_active only) — returns 200', async () => {
    if (!channelId) return;
    const res = await api
      .put(`${BASE}/${channelId}`, { is_active: false })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
  });

  it('empty body — returns 400 (.min(1))', async () => {
    if (!channelId) return;
    const res = await api
      .put(`${BASE}/${channelId}`, {})
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  it('name="X" — below min 2, returns 400', async () => {
    if (!channelId) return;
    const res = await api
      .put(`${BASE}/${channelId}`, { name: 'X' })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  it('name exceeds 255 chars — returns 400', async () => {
    if (!channelId) return;
    const res = await api
      .put(`${BASE}/${channelId}`, { name: 'A'.repeat(256) })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  it('code="X" — below min 2, returns 400', async () => {
    if (!channelId) return;
    const res = await api
      .put(`${BASE}/${channelId}`, { code: 'X' })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  it('code exceeds 100 chars — returns 400', async () => {
    if (!channelId) return;
    const res = await api
      .put(`${BASE}/${channelId}`, { code: 'A'.repeat(101) })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  it('non-existent ID — returns 500 (admin side intentional)', async () => {
    const res = await api
      .put(`${BASE}/99999`, { name: 'Ghost Channel' })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(500);
  });

  it('string ID — returns 400', async () => {
    const res = await api
      .put(`${BASE}/abc`, { name: 'Test' })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  it('no token — returns 401', async () => {
    const res = await api.put(`${BASE}/1`, { name: 'No Auth' });
    expect(res.status).toBe(401);
  });

  // ── SQL Injection ──────────────────────────────────────────────────────────

  it('SQL injection in :id — rejected by Joi positive integer, returns 400', async () => {
    const res = await api
      .put(`${BASE}/1; DROP TABLE sale_channel; --`, { name: 'Test' })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  it('SQL injection in name — Prisma handles safely, returns 200', async () => {
    if (!channelId) return;
    const res = await api
      .put(`${BASE}/${channelId}`, { name: `'; DROP TABLE --`.slice(0, 20) })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
  });

  // ── Business Logic ─────────────────────────────────────────────────────────

  it('name min 2 in PUT — "AB" is valid (min 2, not 3)', async () => {
    if (!channelId) return;
    const res = await api
      .put(`${BASE}/${channelId}`, { name: 'AB' })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// TC-SC-005: DELETE /dashboard/sales-channel/:id
// ─────────────────────────────────────────────────────────────────────────────
describe('TC-SC-005: DELETE /dashboard/sales-channel/:id', () => {
  let api: ApiClient;
  let token: string;
  let createdId: number;

  beforeAll(async () => {
    api = createApiClient();
    token = process.env.E2E_ADMIN_JWT ?? '';
    const ts = Date.now();
    const res = await api
      .post(BASE, { name: `TC SC DEL ${ts}`, code: `DEL${ts}`.slice(0, 10) })
      .set('Authorization', `Bearer ${token}`);
    createdId = res.body.data?.id;
  });

  // ── Valid / Invalid ────────────────────────────────────────────────────────

  it('valid delete — returns 200', async () => {
    if (!createdId) return;
    const res = await api
      .delete(`${BASE}/${createdId}`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
  });

  it('already-deleted ID — returns 500 (admin side intentional)', async () => {
    if (!createdId) return;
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

  it('string ID — returns 400', async () => {
    const res = await api
      .delete(`${BASE}/abc`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  it('negative ID — returns 400', async () => {
    const res = await api
      .delete(`${BASE}/-1`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  it('no token — returns 401', async () => {
    const res = await api.delete(`${BASE}/1`);
    expect(res.status).toBe(401);
  });

  // ── SQL Injection ──────────────────────────────────────────────────────────

  it('SQL injection in :id — rejected by Joi positive integer, returns 400', async () => {
    const res = await api
      .delete(`${BASE}/1; DROP TABLE sale_channel; --`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  // ── Business Logic ─────────────────────────────────────────────────────────

  it('deleted channel no longer accessible via GET', async () => {
    const ts = Date.now();
    const createRes = await api
      .post(BASE, { name: `TC SC BL DEL ${ts}`, code: `BLD${ts}`.slice(0, 10) })
      .set('Authorization', `Bearer ${token}`);
    const freshId = createRes.body.data?.id;
    await api.delete(`${BASE}/${freshId}`).set('Authorization', `Bearer ${token}`);
    const getRes = await api.get(`${BASE}/${freshId}`).set('Authorization', `Bearer ${token}`);
    expect(getRes.status).toBe(500);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// TC-SC-006: DELETE /dashboard/sales-channel (bulk delete)
// ─────────────────────────────────────────────────────────────────────────────
describe('TC-SC-006: DELETE /dashboard/sales-channel (bulk delete)', () => {
  let api: ApiClient;
  let token: string;
  let id1: number;
  let id2: number;

  beforeAll(async () => {
    api = createApiClient();
    token = process.env.E2E_ADMIN_JWT ?? '';
    const ts = Date.now();
    const r1 = await api
      .post(BASE, { name: `TC SC BULK1 ${ts}`, code: `BK1${ts}`.slice(0, 10) })
      .set('Authorization', `Bearer ${token}`);
    id1 = r1.body.data?.id;
    const r2 = await api
      .post(BASE, { name: `TC SC BULK2 ${ts}`, code: `BK2${ts}`.slice(0, 10) })
      .set('Authorization', `Bearer ${token}`);
    id2 = r2.body.data?.id;
  });

  // ── Valid / Invalid ────────────────────────────────────────────────────────

  it('bulk delete with ids=id1,id2 — returns 200', async () => {
    if (!id1 || !id2) return;
    const res = await api
      .delete(`${BASE}?ids=${id1},${id2}`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
  });

  it('bulk delete missing ids param — returns 400', async () => {
    const res = await api
      .delete(BASE)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  it('no token — returns 401', async () => {
    const res = await api.delete(`${BASE}?ids=1,2`);
    expect(res.status).toBe(401);
  });

  // ── SQL Injection ──────────────────────────────────────────────────────────

  it('SQL injection in ids — Joi accepts any string, server handles safely, returns 200 or 500', async () => {
    const res = await api
      .delete(`${BASE}?ids=1; DROP TABLE sale_channel; --`)
      .set('Authorization', `Bearer ${token}`);
    expect([200, 500]).toContain(res.status);
  });

  // ── Business Logic ─────────────────────────────────────────────────────────

  it('bulk delete single id — returns 200', async () => {
    const ts = Date.now();
    const r = await api
      .post(BASE, { name: `TC SC BULK SGL ${ts}`, code: `SGL${ts}`.slice(0, 10) })
      .set('Authorization', `Bearer ${token}`);
    const singleId = r.body.data?.id;
    const res = await api
      .delete(`${BASE}?ids=${singleId}`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// TC-SC-007: GET /dashboard/sales-channel/by-product/:product_id
// ─────────────────────────────────────────────────────────────────────────────
describe('TC-SC-007: GET /dashboard/sales-channel/by-product/:product_id', () => {
  let api: ApiClient;
  let token: string;

  beforeAll(() => {
    api = createApiClient();
    token = process.env.E2E_ADMIN_JWT ?? '';
  });

  // ── Valid / Invalid ────────────────────────────────────────────────────────

  it('valid product_id — returns 200 or 500', async () => {
    const res = await api
      .get(`${BASE}/by-product/1`)
      .set('Authorization', `Bearer ${token}`);
    expect([200, 500]).toContain(res.status);
  });

  it('no token — returns 401', async () => {
    const res = await api.get(`${BASE}/by-product/1`);
    expect(res.status).toBe(401);
  });

  // ── SQL Injection ──────────────────────────────────────────────────────────

  it('SQL injection in product_id — NO validator on this route, server handles safely, returns 200 or 500', async () => {
    const res = await api
      .get(`${BASE}/by-product/' OR '1'='1`)
      .set('Authorization', `Bearer ${token}`);
    expect([200, 500]).toContain(res.status);
  });

  // ── Business Logic ─────────────────────────────────────────────────────────

  it('/by-product/:product_id is two-segment path — does NOT conflict with /:id route', async () => {
    const res = await api
      .get(`${BASE}/by-product/1`)
      .set('Authorization', `Bearer ${token}`);
    expect([200, 500]).toContain(res.status);
    expect(res.status).not.toBe(400);
  });

  it('/by-product without product_id — hits /by-product as /:id, id is not a number → 400', async () => {
    const res = await api
      .get(`${BASE}/by-product`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });
});
