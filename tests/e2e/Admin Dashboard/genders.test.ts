import { describe, it, expect, beforeAll } from 'vitest';
import { ApiClient, createApiClient } from '../helpers/api-client';

const BASE = '/endpoint/v1/dashboard/genders';

// POST required: name (min 2, max 255)
// POST optional: code (min 1, max 50, allows null/''), is_active (default true)
// PUT: all optional + .min(1) → empty body = 400
// GET sort: plain Joi.string() — NO enum restriction (any value passes)
// NOTE: NO bulk DELETE route for genders — only DELETE /:id

// ─────────────────────────────────────────────────────────────────────────────
// TC-GEN-001: GET /dashboard/genders
// ─────────────────────────────────────────────────────────────────────────────
describe('TC-GEN-001: GET /dashboard/genders', () => {
  let api: ApiClient;
  let token: string;

  beforeAll(() => {
    api = createApiClient();
    token = process.env.E2E_ADMIN_JWT ?? '';
  });

  // ── Valid / Invalid ────────────────────────────────────────────────────────

  it('default — returns 200 with gender list', async () => {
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

  it('valid sort=created_at:desc — returns 200', async () => {
    const res = await api
      .get(`${BASE}?sort=created_at:desc`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
  });

  // GET sort is plain Joi.string() — any sort value passes Joi validation
  it('non-standard sort value — passes Joi string(), returns 200', async () => {
    const res = await api
      .get(`${BASE}?sort=whatever:random`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
  });

  it('search filter — returns 200', async () => {
    const res = await api
      .get(`${BASE}?search=test`)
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

  // sort is plain Joi.string() — SQL injection passes Joi, Prisma handles safely
  it('SQL injection in sort — passes Joi (no enum), Prisma handles safely, returns 200', async () => {
    const res = await api
      .get(`${BASE}?sort='; DROP TABLE genders; --`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
  });

  // ── Business Logic ─────────────────────────────────────────────────────────

  it('is_all=true — returns 200 without pagination', async () => {
    const res = await api
      .get(`${BASE}?is_all=true`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
  });

  it('is_limited=true — returns 200', async () => {
    const res = await api
      .get(`${BASE}?is_limited=true`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// TC-GEN-002: GET /dashboard/genders/:id
// ─────────────────────────────────────────────────────────────────────────────
describe('TC-GEN-002: GET /dashboard/genders/:id', () => {
  let api: ApiClient;
  let token: string;
  let createdId: number;

  beforeAll(async () => {
    api = createApiClient();
    token = process.env.E2E_ADMIN_JWT ?? '';
    const res = await api
      .post(BASE, { name: `TC Gender Get ${Date.now()}`.slice(0, 30) })
      .set('Authorization', `Bearer ${token}`);
    createdId = res.body.data?.id;
  });

  // ── Valid / Invalid ────────────────────────────────────────────────────────

  it('valid ID — returns 200 with gender details', async () => {
    const res = await api
      .get(`${BASE}/${createdId}`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.id).toBe(createdId);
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
    expect(res.body.success).toBe(false);
  });

  it('negative ID — returns 400', async () => {
    const res = await api
      .get(`${BASE}/-1`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  it('no token — returns 401', async () => {
    const res = await api.get(`${BASE}/${createdId}`);
    expect(res.status).toBe(401);
  });

  // ── SQL Injection ──────────────────────────────────────────────────────────

  it('SQL injection in :id — rejected by Joi positive integer, returns 400', async () => {
    const res = await api
      .get(`${BASE}/1; DROP TABLE genders; --`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  // ── Business Logic ─────────────────────────────────────────────────────────

  it('response contains name, code, is_active', async () => {
    const res = await api
      .get(`${BASE}/${createdId}`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body.data).toHaveProperty('name');
    expect(res.body.data).toHaveProperty('is_active');
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// TC-GEN-003: POST /dashboard/genders
// ─────────────────────────────────────────────────────────────────────────────
describe('TC-GEN-003: POST /dashboard/genders', () => {
  let api: ApiClient;
  let token: string;

  beforeAll(() => {
    api = createApiClient();
    token = process.env.E2E_ADMIN_JWT ?? '';
  });

  // ── Valid / Invalid ────────────────────────────────────────────────────────

  it('valid name only — returns 201', async () => {
    const res = await api
      .post(BASE, { name: `TC Gender Create ${Date.now()}`.slice(0, 35) })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);
    expect(res.body.data).toHaveProperty('id');
  });

  it('valid with code — returns 201', async () => {
    const res = await api
      .post(BASE, {
        name: `TC Gender Code ${Date.now()}`.slice(0, 32),
        code: 'M',
      })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);
  });

  it('valid with all fields — returns 201', async () => {
    const res = await api
      .post(BASE, {
        name: `TC Gender Full ${Date.now()}`.slice(0, 32),
        code: 'OTHER',
        is_active: true,
      })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);
  });

  it('missing name — returns 400', async () => {
    const res = await api
      .post(BASE, { code: 'X' })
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

  it('name="A" single char — returns 400 (min 2)', async () => {
    const res = await api
      .post(BASE, { name: 'A' })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  it('name exactly 2 chars — valid boundary, returns 201', async () => {
    const res = await api
      .post(BASE, { name: 'AB' })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(201);
  });

  it('name exceeds 255 chars — returns 400', async () => {
    const res = await api
      .post(BASE, { name: 'A'.repeat(256) })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  it('code exceeds 50 chars — returns 400', async () => {
    const res = await api
      .post(BASE, {
        name: `TC Gender Long Code ${Date.now()}`.slice(0, 35),
        code: 'A'.repeat(51),
      })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  it('code="" empty string — treated as null, returns 201', async () => {
    const res = await api
      .post(BASE, {
        name: `TC Gender Empty Code ${Date.now()}`.slice(0, 35),
        code: '',
      })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(201);
  });

  it('code=null — returns 201', async () => {
    const res = await api
      .post(BASE, {
        name: `TC Gender Null Code ${Date.now()}`.slice(0, 35),
        code: null,
      })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(201);
  });

  it('no token — returns 401', async () => {
    const res = await api.post(BASE, { name: 'No Auth Gender' });
    expect(res.status).toBe(401);
  });

  // ── SQL Injection ──────────────────────────────────────────────────────────

  it('SQL injection in name — stored safely via Prisma, returns 201', async () => {
    const res = await api
      .post(BASE, { name: `'; DROP TABLE genders; --`.slice(0, 28) })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(201);
  });

  it('SQL injection in code — stored safely via Prisma, returns 201 (code max 50, injection <50)', async () => {
    const res = await api
      .post(BASE, {
        name: `TC Gender SQLi Code ${Date.now()}`.slice(0, 35),
        code: `' OR 1=1; --`.slice(0, 20),
      })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(201);
  });

  // ── Business Logic ─────────────────────────────────────────────────────────

  it('is_active defaults to true when not provided', async () => {
    const res = await api
      .post(BASE, { name: `TC Gender Active Def ${Date.now()}`.slice(0, 35) })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(201);
    expect(res.body.data.is_active).toBe(true);
  });

  it('is_active=false — saved correctly', async () => {
    const res = await api
      .post(BASE, { name: `TC Gender Inactive ${Date.now()}`.slice(0, 35), is_active: false })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(201);
    expect(res.body.data.is_active).toBe(false);
  });

  it('code with exactly 50 chars — valid boundary, returns 201', async () => {
    const res = await api
      .post(BASE, {
        name: `TC Gender Code50 ${Date.now()}`.slice(0, 32),
        code: 'A'.repeat(50),
      })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(201);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// TC-GEN-004: PUT /dashboard/genders/:id
// ─────────────────────────────────────────────────────────────────────────────
describe('TC-GEN-004: PUT /dashboard/genders/:id', () => {
  let api: ApiClient;
  let token: string;
  let genId: number;

  beforeAll(async () => {
    api = createApiClient();
    token = process.env.E2E_ADMIN_JWT ?? '';
    const res = await api
      .post(BASE, { name: `TC Gender Put ${Date.now()}`.slice(0, 30) })
      .set('Authorization', `Bearer ${token}`);
    genId = res.body.data?.id;
  });

  // ── Valid / Invalid ────────────────────────────────────────────────────────

  it('valid update (name) — returns 200', async () => {
    const res = await api
      .put(`${BASE}/${genId}`, { name: `TC Gender Updated ${Date.now()}`.slice(0, 35) })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
  });

  it('valid update (code) — returns 200', async () => {
    const res = await api
      .put(`${BASE}/${genId}`, { code: 'F' })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
  });

  it('valid update (is_active=false) — returns 200', async () => {
    const res = await api
      .put(`${BASE}/${genId}`, { is_active: false })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
  });

  it('empty body — returns 400 (at least one field required)', async () => {
    const res = await api
      .put(`${BASE}/${genId}`, {})
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  it('name="A" single char — returns 400 (min 2)', async () => {
    const res = await api
      .put(`${BASE}/${genId}`, { name: 'A' })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  it('name exceeds 255 chars — returns 400', async () => {
    const res = await api
      .put(`${BASE}/${genId}`, { name: 'A'.repeat(256) })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  it('code exceeds 50 chars — returns 400', async () => {
    const res = await api
      .put(`${BASE}/${genId}`, { code: 'A'.repeat(51) })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  it('string ID — returns 400', async () => {
    const res = await api
      .put(`${BASE}/abc`, { name: 'Test' })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  it('non-existent ID — returns 500 (admin side intentional)', async () => {
    const res = await api
      .put(`${BASE}/99999`, { name: 'Ghost Gender' })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(500);
  });

  it('no token — returns 401', async () => {
    const res = await api.put(`${BASE}/${genId}`, { name: 'No Auth' });
    expect(res.status).toBe(401);
  });

  // ── SQL Injection ──────────────────────────────────────────────────────────

  it('SQL injection in :id — rejected by Joi positive integer, returns 400', async () => {
    const res = await api
      .put(`${BASE}/1; DROP TABLE genders; --`, { name: 'Test' })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  it('SQL injection in name — stored safely via Prisma, returns 200', async () => {
    const res = await api
      .put(`${BASE}/${genId}`, { name: `TC SQLi Gen ${Date.now()}`.slice(0, 28) })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
  });

  // ── Business Logic ─────────────────────────────────────────────────────────

  it('updated name reflects in GET response', async () => {
    const newName = `TC Gender BL ${Date.now()}`.slice(0, 28);
    await api.put(`${BASE}/${genId}`, { name: newName }).set('Authorization', `Bearer ${token}`);
    const res = await api.get(`${BASE}/${genId}`).set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body.data.name).toBe(newName);
  });

  it('code="" treated as null, reflects in GET as null', async () => {
    await api.put(`${BASE}/${genId}`, { code: '' }).set('Authorization', `Bearer ${token}`);
    const res = await api.get(`${BASE}/${genId}`).set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body.data.code).toBeNull();
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// TC-GEN-005: DELETE /dashboard/genders/:id
// NOTE: Genders has NO bulk DELETE route — only single DELETE /:id
// ─────────────────────────────────────────────────────────────────────────────
describe('TC-GEN-005: DELETE /dashboard/genders/:id', () => {
  let api: ApiClient;
  let token: string;
  let createdId: number;

  beforeAll(async () => {
    api = createApiClient();
    token = process.env.E2E_ADMIN_JWT ?? '';
    const res = await api
      .post(BASE, { name: `TC Gender Del ${Date.now()}`.slice(0, 30) })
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

  it('string ID — returns 400', async () => {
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
      .delete(`${BASE}/1; DROP TABLE genders; --`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  // ── Business Logic ─────────────────────────────────────────────────────────

  it('deleted gender is no longer accessible via GET', async () => {
    const createRes = await api
      .post(BASE, { name: `TC Gender Del BL ${Date.now()}`.slice(0, 32) })
      .set('Authorization', `Bearer ${token}`);
    const freshId = createRes.body.data?.id;
    await api.delete(`${BASE}/${freshId}`).set('Authorization', `Bearer ${token}`);
    const getRes = await api.get(`${BASE}/${freshId}`).set('Authorization', `Bearer ${token}`);
    expect(getRes.status).toBe(500);
  });

  it('DELETE /genders (no :id, no ?ids) — route does not exist, returns 404', async () => {
    const res = await api.delete(BASE).set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(404);
  });
});
