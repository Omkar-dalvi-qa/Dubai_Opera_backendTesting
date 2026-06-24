import { describe, it, expect, beforeAll } from 'vitest';
import { ApiClient, createApiClient } from '../helpers/api-client';

const BASE = '/endpoint/v1/dashboard/roles';

// GET / — getAllRolesQuerySchema:
//   page: integer min 1 (default 1)
//   limit: integer min 1 max 100 (default 10)
//   search: string allow '' (default '')
//   is_all: Joi.boolean() — REAL boolean (true/false), default false
//   is_active: Joi.boolean() — OPTIONAL (no default); is_active=1 → 400
//   sort: strict enum combined format: created_at, updated_at, name, is_active (all :asc/:desc)
//   sortOrder: Joi.string().valid('asc','desc') — SEPARATE field! default 'desc'
//              only 'asc' or 'desc' accepted; invalid → 400
//   organization_id: optionalNumberSchema — positive int, allows null/'' ('' → null)
// POST required: name (min 3, max 100)
//   organization_id: optional ('' → null)
//   description: max 255, allow null/'' ('' → null)
//   is_active: boolean default true
// PUT: name optional (min 3 when given), .min(1) → empty body → 400
// Bulk DELETE: ?ids= required string
// Non-existent IDs → 500 (admin side intentional)

// ─────────────────────────────────────────────────────────────────────────────
// TC-ROLE-001: GET /dashboard/roles
// ─────────────────────────────────────────────────────────────────────────────
describe('TC-ROLE-001: GET /dashboard/roles', () => {
  let api: ApiClient;
  let token: string;

  beforeAll(() => {
    api = createApiClient();
    token = process.env.E2E_ADMIN_JWT ?? '';
  });

  // ── Valid / Invalid ────────────────────────────────────────────────────────

  it('default — returns 200 with roles list', async () => {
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
      .get(`${BASE}?search=admin`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
  });

  it('is_all=true — Joi.boolean() accepts, returns 200', async () => {
    const res = await api
      .get(`${BASE}?is_all=true`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
  });

  it('is_active=true — optional boolean filter, returns 200', async () => {
    const res = await api
      .get(`${BASE}?is_active=true`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
  });

  it('is_active=false — optional boolean filter, returns 200', async () => {
    const res = await api
      .get(`${BASE}?is_active=false`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
  });

  it('sort=name:asc — returns 200', async () => {
    const res = await api
      .get(`${BASE}?sort=name:asc`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
  });

  it('sort=is_active:desc — returns 200', async () => {
    const res = await api
      .get(`${BASE}?sort=is_active:desc`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
  });

  it('sort=updated_at:asc — returns 200', async () => {
    const res = await api
      .get(`${BASE}?sort=updated_at:asc`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
  });

  it('sortOrder=asc — separate sortOrder field, returns 200', async () => {
    const res = await api
      .get(`${BASE}?sortOrder=asc`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
  });

  it('sortOrder=desc — returns 200', async () => {
    const res = await api
      .get(`${BASE}?sortOrder=desc`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
  });

  it('sort + sortOrder both — returns 200', async () => {
    const res = await api
      .get(`${BASE}?sort=name:asc&sortOrder=asc`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
  });

  it('organization_id=1 — returns 200', async () => {
    const res = await api
      .get(`${BASE}?organization_id=1`)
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

  it('is_all=yes — not a boolean, returns 400', async () => {
    const res = await api
      .get(`${BASE}?is_all=yes`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  it('is_active=1 — not a boolean, returns 400', async () => {
    const res = await api
      .get(`${BASE}?is_active=1`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  it('invalid sort value — returns 400 (strict enum)', async () => {
    const res = await api
      .get(`${BASE}?sort=invalid:asc`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  it('sortOrder=invalid — returns 400 (only asc/desc allowed)', async () => {
    const res = await api
      .get(`${BASE}?sortOrder=invalid`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  it('sortOrder=ASC — case-sensitive, returns 400', async () => {
    const res = await api
      .get(`${BASE}?sortOrder=ASC`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  it('organization_id=0 — not positive, returns 400', async () => {
    const res = await api
      .get(`${BASE}?organization_id=0`)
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
      .get(`${BASE}?sort='; DROP TABLE roles; --`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  it('SQL injection in sortOrder — rejected by Joi valid(), returns 400', async () => {
    const res = await api
      .get(`${BASE}?sortOrder='; DROP TABLE; --`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  it('SQL injection in organization_id — rejected by Joi number, returns 400', async () => {
    const res = await api
      .get(`${BASE}?organization_id=1; DROP TABLE; --`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  // ── Business Logic ─────────────────────────────────────────────────────────

  it('all valid sort values accepted', async () => {
    const sorts = [
      'created_at:asc', 'created_at:desc',
      'updated_at:asc', 'updated_at:desc',
      'name:asc', 'name:desc',
      'is_active:asc', 'is_active:desc',
    ];
    for (const sort of sorts) {
      const res = await api.get(`${BASE}?sort=${sort}`).set('Authorization', `Bearer ${token}`);
      expect(res.status).toBe(200);
    }
  });

  it('organization_id="" empty string — treated as null, returns 200', async () => {
    const res = await api
      .get(`${BASE}?organization_id=`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// TC-ROLE-002: GET /dashboard/roles/:id
// ─────────────────────────────────────────────────────────────────────────────
describe('TC-ROLE-002: GET /dashboard/roles/:id', () => {
  let api: ApiClient;
  let token: string;
  let createdId: number;

  beforeAll(async () => {
    api = createApiClient();
    token = process.env.E2E_ADMIN_JWT ?? '';
    const res = await api
      .post(BASE, { name: `TC Role GET ${Date.now()}` })
      .set('Authorization', `Bearer ${token}`);
    createdId = res.body.data?.id;
  });

  // ── Valid / Invalid ────────────────────────────────────────────────────────

  it('valid ID — returns 200 with role details', async () => {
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
      .get(`${BASE}/1; DROP TABLE roles; --`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  // ── Business Logic ─────────────────────────────────────────────────────────

  it('response includes name and is_active fields', async () => {
    if (!createdId) return;
    const res = await api
      .get(`${BASE}/${createdId}`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body.data).toHaveProperty('name');
    expect(res.body.data).toHaveProperty('is_active');
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// TC-ROLE-003: POST /dashboard/roles
// ─────────────────────────────────────────────────────────────────────────────
describe('TC-ROLE-003: POST /dashboard/roles', () => {
  let api: ApiClient;
  let token: string;

  beforeAll(() => {
    api = createApiClient();
    token = process.env.E2E_ADMIN_JWT ?? '';
  });

  // ── Valid / Invalid ────────────────────────────────────────────────────────

  it('valid payload (name only) — returns 201, is_active defaults to true', async () => {
    const res = await api
      .post(BASE, { name: `TC Role ${Date.now()}` })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);
    expect(res.body.data).toHaveProperty('id');
    expect(res.body.data.is_active).toBe(true);
  });

  it('name exactly 3 chars — at minimum, returns 201', async () => {
    const res = await api
      .post(BASE, { name: 'Ops' })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(201);
  });

  it('name exactly 100 chars — at maximum, returns 201', async () => {
    const res = await api
      .post(BASE, { name: 'A'.repeat(100) })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(201);
  });

  it('with description — returns 201', async () => {
    const res = await api
      .post(BASE, { name: `TC Role DESC ${Date.now()}`, description: 'A test role' })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(201);
  });

  it('description="" empty string — treated as null, returns 201', async () => {
    const res = await api
      .post(BASE, { name: `TC Role EMPTY D ${Date.now()}`.slice(0, 30), description: '' })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(201);
  });

  it('is_active=false — returns 201 with is_active false', async () => {
    const res = await api
      .post(BASE, { name: `TC Role INACT ${Date.now()}`.slice(0, 30), is_active: false })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(201);
    expect(res.body.data.is_active).toBe(false);
  });

  it('organization_id="" empty string — treated as null, returns 201', async () => {
    const res = await api
      .post(BASE, { name: `TC Role ORG EMPTY ${Date.now()}`.slice(0, 30), organization_id: '' })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(201);
  });

  it('missing name — returns 400', async () => {
    const res = await api
      .post(BASE, { description: 'no name' })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  it('name="" empty string — returns 400 (min 3)', async () => {
    const res = await api
      .post(BASE, { name: '' })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  it('name="AB" — below min 3, returns 400', async () => {
    const res = await api
      .post(BASE, { name: 'AB' })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  it('name exceeds 100 chars — returns 400', async () => {
    const res = await api
      .post(BASE, { name: 'A'.repeat(101) })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  it('description exceeds 255 chars — returns 400', async () => {
    const res = await api
      .post(BASE, { name: `TC Role LONG D ${Date.now()}`.slice(0, 30), description: 'A'.repeat(256) })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  it('organization_id=0 — not positive, returns 400', async () => {
    const res = await api
      .post(BASE, { name: `TC Role ORG0 ${Date.now()}`.slice(0, 30), organization_id: 0 })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  it('no token — returns 401', async () => {
    const res = await api.post(BASE, { name: 'TC Role No Auth' });
    expect(res.status).toBe(401);
  });

  // ── SQL Injection ──────────────────────────────────────────────────────────

  it('SQL injection in name — Prisma handles safely, returns 201', async () => {
    const res = await api
      .post(BASE, { name: `'; DROP TABLE roles;`.slice(0, 25) })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(201);
  });

  it('SQL injection in description — Prisma handles safely, returns 201', async () => {
    const res = await api
      .post(BASE, {
        name: `TC Role SQL DESC ${Date.now()}`.slice(0, 30),
        description: `'; DROP TABLE roles; --`,
      })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(201);
  });

  // ── Business Logic ─────────────────────────────────────────────────────────

  it('is_active defaults to true when not provided', async () => {
    const res = await api
      .post(BASE, { name: `TC Role DEF ACT ${Date.now()}`.slice(0, 30) })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(201);
    expect(res.body.data.is_active).toBe(true);
  });

  it('description max 255 boundary — exactly 255 chars returns 201', async () => {
    const res = await api
      .post(BASE, {
        name: `TC Role MAX D ${Date.now()}`.slice(0, 30),
        description: 'A'.repeat(255),
      })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(201);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// TC-ROLE-004: PUT /dashboard/roles/:id
// ─────────────────────────────────────────────────────────────────────────────
describe('TC-ROLE-004: PUT /dashboard/roles/:id', () => {
  let api: ApiClient;
  let token: string;
  let roleId: number;

  beforeAll(async () => {
    api = createApiClient();
    token = process.env.E2E_ADMIN_JWT ?? '';
    const res = await api
      .post(BASE, { name: `TC Role PUT ${Date.now()}` })
      .set('Authorization', `Bearer ${token}`);
    roleId = res.body.data?.id;
  });

  // ── Valid / Invalid ────────────────────────────────────────────────────────

  it('valid update (name) — returns 200', async () => {
    if (!roleId) return;
    const res = await api
      .put(`${BASE}/${roleId}`, { name: `TC Role Upd ${Date.now()}`.slice(0, 30) })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
  });

  it('valid update (is_active only) — returns 200', async () => {
    if (!roleId) return;
    const res = await api
      .put(`${BASE}/${roleId}`, { is_active: false })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
  });

  it('valid update (description only) — returns 200', async () => {
    if (!roleId) return;
    const res = await api
      .put(`${BASE}/${roleId}`, { description: 'Updated description' })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
  });

  it('empty body — returns 400 (.min(1))', async () => {
    if (!roleId) return;
    const res = await api
      .put(`${BASE}/${roleId}`, {})
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  it('name="AB" — below min 3, returns 400', async () => {
    if (!roleId) return;
    const res = await api
      .put(`${BASE}/${roleId}`, { name: 'AB' })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  it('name exceeds 100 chars — returns 400', async () => {
    if (!roleId) return;
    const res = await api
      .put(`${BASE}/${roleId}`, { name: 'A'.repeat(101) })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  it('description exceeds 255 chars — returns 400', async () => {
    if (!roleId) return;
    const res = await api
      .put(`${BASE}/${roleId}`, { description: 'A'.repeat(256) })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  it('non-existent ID — returns 500 (admin side intentional)', async () => {
    const res = await api
      .put(`${BASE}/99999`, { name: 'Ghost Role' })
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
      .put(`${BASE}/1; DROP TABLE roles; --`, { name: 'Test' })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  it('SQL injection in name — Prisma handles safely, returns 200', async () => {
    if (!roleId) return;
    const res = await api
      .put(`${BASE}/${roleId}`, { name: `'; DROP TABLE --`.slice(0, 20) })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
  });

  // ── Business Logic ─────────────────────────────────────────────────────────

  it('PUT name is OPTIONAL — single field update works', async () => {
    if (!roleId) return;
    const res = await api
      .put(`${BASE}/${roleId}`, { is_active: true })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
  });

  it('description="" empty string — treated as null, returns 200', async () => {
    if (!roleId) return;
    const res = await api
      .put(`${BASE}/${roleId}`, { description: '' })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// TC-ROLE-005: DELETE /dashboard/roles/:id
// ─────────────────────────────────────────────────────────────────────────────
describe('TC-ROLE-005: DELETE /dashboard/roles/:id', () => {
  let api: ApiClient;
  let token: string;
  let createdId: number;

  beforeAll(async () => {
    api = createApiClient();
    token = process.env.E2E_ADMIN_JWT ?? '';
    const res = await api
      .post(BASE, { name: `TC Role DEL ${Date.now()}` })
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
      .delete(`${BASE}/1; DROP TABLE roles; --`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  // ── Business Logic ─────────────────────────────────────────────────────────

  it('deleted role no longer accessible via GET', async () => {
    const createRes = await api
      .post(BASE, { name: `TC Role BL DEL ${Date.now()}`.slice(0, 30) })
      .set('Authorization', `Bearer ${token}`);
    const freshId = createRes.body.data?.id;
    await api.delete(`${BASE}/${freshId}`).set('Authorization', `Bearer ${token}`);
    const getRes = await api.get(`${BASE}/${freshId}`).set('Authorization', `Bearer ${token}`);
    expect(getRes.status).toBe(500);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// TC-ROLE-006: DELETE /dashboard/roles (bulk delete)
// ─────────────────────────────────────────────────────────────────────────────
describe('TC-ROLE-006: DELETE /dashboard/roles (bulk delete)', () => {
  let api: ApiClient;
  let token: string;
  let id1: number;
  let id2: number;

  beforeAll(async () => {
    api = createApiClient();
    token = process.env.E2E_ADMIN_JWT ?? '';
    const r1 = await api
      .post(BASE, { name: `TC Role BULK1 ${Date.now()}`.slice(0, 30) })
      .set('Authorization', `Bearer ${token}`);
    id1 = r1.body.data?.id;
    const r2 = await api
      .post(BASE, { name: `TC Role BULK2 ${Date.now()}`.slice(0, 30) })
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
      .delete(`${BASE}?ids=1; DROP TABLE roles; --`)
      .set('Authorization', `Bearer ${token}`);
    expect([200, 500]).toContain(res.status);
  });

  // ── Business Logic ─────────────────────────────────────────────────────────

  it('bulk delete single id — returns 200', async () => {
    const r = await api
      .post(BASE, { name: `TC Role BULK SGL ${Date.now()}`.slice(0, 30) })
      .set('Authorization', `Bearer ${token}`);
    const singleId = r.body.data?.id;
    const res = await api
      .delete(`${BASE}?ids=${singleId}`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
  });
});
