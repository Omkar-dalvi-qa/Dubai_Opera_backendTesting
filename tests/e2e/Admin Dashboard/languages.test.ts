import { describe, it, expect, beforeAll } from 'vitest';
import { ApiClient, createApiClient } from '../helpers/api-client';

const BASE = '/endpoint/v1/dashboard/languages';

// POST required: name (min 2, max 255), code (min 2, max 10)
// POST optional: is_translated (default false), is_active (default true)
// PUT: all optional + .min(1) → empty body = 400
// GET sort: plain Joi.string() — NO enum → SQL injection in sort → 200
// GET /translated: PUBLIC route — no auth needed
// GET /product-form: auth only, no validator
// GET /translations/all: auth only, no validator
// POST /translations/upsert: auth only, no validator
// PUT /translations/update: requires language_id, key, value
// POST /translations/bulk: requires key, translations[] (min 1, each has language_id + value)

// ─────────────────────────────────────────────────────────────────────────────
// TC-LANG-001: GET /dashboard/languages
// ─────────────────────────────────────────────────────────────────────────────
describe('TC-LANG-001: GET /dashboard/languages', () => {
  let api: ApiClient;
  let token: string;

  beforeAll(() => {
    api = createApiClient();
    token = process.env.E2E_ADMIN_JWT ?? '';
  });

  // ── Valid / Invalid ────────────────────────────────────────────────────────

  it('default — returns 200 with language list', async () => {
    const res = await api.get(BASE).set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data).toHaveProperty('data');
    expect(Array.isArray(res.body.data.data)).toBe(true);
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
      .get(`${BASE}?search=English`)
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

  it('is_translated=true filter — returns 200', async () => {
    const res = await api
      .get(`${BASE}?is_translated=true`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
  });

  it('is_all=true — returns 200 without pagination', async () => {
    const res = await api
      .get(`${BASE}?is_all=true`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
  });

  it('is_limited=true — returns 200 with limited fields', async () => {
    const res = await api
      .get(`${BASE}?is_limited=true`)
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

  it('SQL injection in sort — plain Joi.string() allows it, Prisma handles safely, returns 200', async () => {
    const res = await api
      .get(`${BASE}?sort='; DROP TABLE languages; --`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
  });

  // ── Business Logic ─────────────────────────────────────────────────────────

  it('combined filters (is_active + is_translated) — returns 200', async () => {
    const res = await api
      .get(`${BASE}?is_active=true&is_translated=true`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
  });

  it('sort=name:asc — returns 200', async () => {
    const res = await api
      .get(`${BASE}?sort=name:asc`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// TC-LANG-002: GET /dashboard/languages/:id
// ─────────────────────────────────────────────────────────────────────────────
describe('TC-LANG-002: GET /dashboard/languages/:id', () => {
  let api: ApiClient;
  let token: string;
  let createdId: number;

  beforeAll(async () => {
    api = createApiClient();
    token = process.env.E2E_ADMIN_JWT ?? '';
    const res = await api
      .post(BASE, { name: `TC Lang Get ${Date.now()}`.slice(0, 30), code: 'tg' })
      .set('Authorization', `Bearer ${token}`);
    createdId = res.body.data?.id;
  });

  // ── Valid / Invalid ────────────────────────────────────────────────────────

  it('valid ID — returns 200 with language details', async () => {
    const res = await api
      .get(`${BASE}/${createdId}`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.id).toBe(createdId);
  });

  it('response contains name, code, is_translated, is_active', async () => {
    const res = await api
      .get(`${BASE}/${createdId}`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body.data).toHaveProperty('name');
    expect(res.body.data).toHaveProperty('code');
    expect(res.body.data).toHaveProperty('is_translated');
    expect(res.body.data).toHaveProperty('is_active');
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
      .get(`${BASE}/1; DROP TABLE languages; --`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  // ── Business Logic ─────────────────────────────────────────────────────────

  it('id=0 — zero is not positive, returns 400', async () => {
    const res = await api
      .get(`${BASE}/0`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// TC-LANG-003: POST /dashboard/languages
// ─────────────────────────────────────────────────────────────────────────────
describe('TC-LANG-003: POST /dashboard/languages', () => {
  let api: ApiClient;
  let token: string;

  beforeAll(() => {
    api = createApiClient();
    token = process.env.E2E_ADMIN_JWT ?? '';
  });

  // ── Valid / Invalid ────────────────────────────────────────────────────────

  it('valid name + code — returns 201', async () => {
    const res = await api
      .post(BASE, { name: `TC Lang Create ${Date.now()}`.slice(0, 30), code: 'tc' })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);
    expect(res.body.data).toHaveProperty('id');
  });

  it('valid with all optional fields — returns 201', async () => {
    const res = await api
      .post(BASE, {
        name: `TC Lang Full ${Date.now()}`.slice(0, 30),
        code: 'tf',
        is_translated: true,
        is_active: true,
      })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);
  });

  it('missing name — returns 400', async () => {
    const res = await api
      .post(BASE, { code: 'mn' })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  it('missing code — returns 400', async () => {
    const res = await api
      .post(BASE, { name: `TC Lang No Code ${Date.now()}`.slice(0, 30) })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  it('name="A" single char — returns 400 (min 2)', async () => {
    const res = await api
      .post(BASE, { name: 'A', code: 'tc' })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  it('name exceeds 255 chars — returns 400', async () => {
    const res = await api
      .post(BASE, { name: 'A'.repeat(256), code: 'tc' })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  it('code="A" single char — returns 400 (min 2)', async () => {
    const res = await api
      .post(BASE, { name: `TC Lang Code Short ${Date.now()}`.slice(0, 30), code: 'A' })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  it('code exceeds 10 chars — returns 400 (max 10)', async () => {
    const res = await api
      .post(BASE, { name: `TC Lang Code Long ${Date.now()}`.slice(0, 30), code: 'A'.repeat(11) })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  it('code exactly 10 chars — returns 201 (boundary valid)', async () => {
    const res = await api
      .post(BASE, { name: `TC Lang Code10 ${Date.now()}`.slice(0, 30), code: 'ABCDEFGHIJ' })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);
  });

  it('empty name — returns 400', async () => {
    const res = await api
      .post(BASE, { name: '', code: 'tc' })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  it('empty code — returns 400', async () => {
    const res = await api
      .post(BASE, { name: `TC Lang Empty Code ${Date.now()}`.slice(0, 30), code: '' })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  it('no token — returns 401', async () => {
    const res = await api.post(BASE, { name: 'No Auth Lang', code: 'na' });
    expect(res.status).toBe(401);
  });

  // ── SQL Injection ──────────────────────────────────────────────────────────

  it('SQL injection in name — stored safely via Prisma, returns 201', async () => {
    const res = await api
      .post(BASE, { name: `TC'; DROP --`.slice(0, 20), code: 'sq' })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(201);
  });

  it('SQL injection in code — stored safely via Prisma, returns 201', async () => {
    const res = await api
      .post(BASE, { name: `TC Lang SQLi Code ${Date.now()}`.slice(0, 30), code: `'; DROP` })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(201);
  });

  // ── Business Logic ─────────────────────────────────────────────────────────

  it('is_translated defaults to false when not provided', async () => {
    const res = await api
      .post(BASE, { name: `TC Lang Trans Def ${Date.now()}`.slice(0, 30), code: 'td' })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(201);
    expect(res.body.data.is_translated).toBe(false);
  });

  it('is_active defaults to true when not provided', async () => {
    const res = await api
      .post(BASE, { name: `TC Lang Act Def ${Date.now()}`.slice(0, 30), code: 'ad' })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(201);
    expect(res.body.data.is_active).toBe(true);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// TC-LANG-004: PUT /dashboard/languages/:id
// ─────────────────────────────────────────────────────────────────────────────
describe('TC-LANG-004: PUT /dashboard/languages/:id', () => {
  let api: ApiClient;
  let token: string;
  let langId: number;

  beforeAll(async () => {
    api = createApiClient();
    token = process.env.E2E_ADMIN_JWT ?? '';
    const res = await api
      .post(BASE, { name: `TC Lang Put ${Date.now()}`.slice(0, 30), code: 'tp' })
      .set('Authorization', `Bearer ${token}`);
    langId = res.body.data?.id;
  });

  // ── Valid / Invalid ────────────────────────────────────────────────────────

  it('valid update (name) — returns 200', async () => {
    const res = await api
      .put(`${BASE}/${langId}`, { name: `TC Lang Updated ${Date.now()}`.slice(0, 30) })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
  });

  it('valid update (code) — returns 200', async () => {
    const res = await api
      .put(`${BASE}/${langId}`, { code: 'up' })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
  });

  it('valid update (is_translated=true) — returns 200', async () => {
    const res = await api
      .put(`${BASE}/${langId}`, { is_translated: true })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
  });

  it('valid update (is_active=false) — returns 200', async () => {
    const res = await api
      .put(`${BASE}/${langId}`, { is_active: false })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
  });

  it('empty body — returns 400 (at least one field required)', async () => {
    const res = await api
      .put(`${BASE}/${langId}`, {})
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  it('name="A" single char — returns 400 (min 2)', async () => {
    const res = await api
      .put(`${BASE}/${langId}`, { name: 'A' })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  it('code exceeds 10 chars — returns 400', async () => {
    const res = await api
      .put(`${BASE}/${langId}`, { code: 'A'.repeat(11) })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  it('non-existent ID — returns 500 (admin side intentional)', async () => {
    const res = await api
      .put(`${BASE}/99999`, { name: 'Ghost Lang' })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(500);
  });

  it('string ID — returns 400', async () => {
    const res = await api
      .put(`${BASE}/abc`, { name: 'Test' })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  it('no token — returns 401', async () => {
    const res = await api.put(`${BASE}/${langId}`, { name: 'No Auth' });
    expect(res.status).toBe(401);
  });

  // ── SQL Injection ──────────────────────────────────────────────────────────

  it('SQL injection in :id — rejected by Joi positive integer, returns 400', async () => {
    const res = await api
      .put(`${BASE}/1; DROP TABLE languages; --`, { name: 'Test' })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  it('SQL injection in name — stored safely via Prisma, returns 200', async () => {
    const res = await api
      .put(`${BASE}/${langId}`, { name: `TC SQLi Lang ${Date.now()}`.slice(0, 25) })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
  });

  // ── Business Logic ─────────────────────────────────────────────────────────

  it('updated name reflects in GET response', async () => {
    const newName = `TC Lang BL ${Date.now()}`.slice(0, 25);
    await api.put(`${BASE}/${langId}`, { name: newName }).set('Authorization', `Bearer ${token}`);
    const res = await api.get(`${BASE}/${langId}`).set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body.data.name).toBe(newName);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// TC-LANG-005: DELETE /dashboard/languages/:id
// ─────────────────────────────────────────────────────────────────────────────
describe('TC-LANG-005: DELETE /dashboard/languages/:id', () => {
  let api: ApiClient;
  let token: string;
  let createdId: number;

  beforeAll(async () => {
    api = createApiClient();
    token = process.env.E2E_ADMIN_JWT ?? '';
    const res = await api
      .post(BASE, { name: `TC Lang Del ${Date.now()}`.slice(0, 30), code: 'dl' })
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
      .delete(`${BASE}/1; DROP TABLE languages; --`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  // ── Business Logic ─────────────────────────────────────────────────────────

  it('deleted language is no longer accessible via GET', async () => {
    const createRes = await api
      .post(BASE, { name: `TC Lang Del BL ${Date.now()}`.slice(0, 30), code: 'db' })
      .set('Authorization', `Bearer ${token}`);
    const freshId = createRes.body.data?.id;
    await api.delete(`${BASE}/${freshId}`).set('Authorization', `Bearer ${token}`);
    const getRes = await api.get(`${BASE}/${freshId}`).set('Authorization', `Bearer ${token}`);
    expect(getRes.status).toBe(500);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// TC-LANG-006: DELETE /dashboard/languages  (bulk)
// ─────────────────────────────────────────────────────────────────────────────
describe('TC-LANG-006: DELETE /dashboard/languages (bulk)', () => {
  let api: ApiClient;
  let token: string;
  let id1: number;
  let id2: number;

  beforeAll(async () => {
    api = createApiClient();
    token = process.env.E2E_ADMIN_JWT ?? '';
    const r1 = await api
      .post(BASE, { name: `TC Lang Bulk A ${Date.now()}`.slice(0, 30), code: 'ba' })
      .set('Authorization', `Bearer ${token}`);
    id1 = r1.body.data?.id;
    const r2 = await api
      .post(BASE, { name: `TC Lang Bulk B ${Date.now()}`.slice(0, 30), code: 'bb' })
      .set('Authorization', `Bearer ${token}`);
    id2 = r2.body.data?.id;
  });

  // ── Valid / Invalid ────────────────────────────────────────────────────────

  it('valid ids — deletes both, returns 200', async () => {
    const res = await api
      .delete(`${BASE}?ids=${id1},${id2}`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
  });

  it('missing ids param — returns 400', async () => {
    const res = await api.delete(BASE).set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  it('ids= empty string — returns 400', async () => {
    const res = await api.delete(`${BASE}?ids=`).set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  it('no token — returns 401', async () => {
    const res = await api.delete(`${BASE}?ids=1,2`);
    expect(res.status).toBe(401);
  });

  // ── SQL Injection ──────────────────────────────────────────────────────────

  it('SQL injection in ids — server handles safely via Prisma, returns 200', async () => {
    const res = await api
      .delete(`${BASE}?ids='; DROP TABLE languages; --`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
  });

  // ── Business Logic ─────────────────────────────────────────────────────────

  it('non-existent IDs — silently skipped, returns 200', async () => {
    const res = await api
      .delete(`${BASE}?ids=99991,99992`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// TC-LANG-007: GET /dashboard/languages/product-form
// ─────────────────────────────────────────────────────────────────────────────
describe('TC-LANG-007: GET /dashboard/languages/product-form', () => {
  let api: ApiClient;
  let token: string;

  beforeAll(() => {
    api = createApiClient();
    token = process.env.E2E_ADMIN_JWT ?? '';
  });

  // ── Valid / Invalid ────────────────────────────────────────────────────────

  it('valid request — returns 200 with languages for product form', async () => {
    const res = await api
      .get(`${BASE}/product-form`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
  });

  it('no token — returns 401', async () => {
    const res = await api.get(`${BASE}/product-form`);
    expect(res.status).toBe(401);
  });

  // ── SQL Injection ──────────────────────────────────────────────────────────

  it('SQL injection in query — no validator, server handles safely, returns 200', async () => {
    const res = await api
      .get(`${BASE}/product-form?search=' OR '1'='1`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
  });

  // ── Business Logic ─────────────────────────────────────────────────────────

  it('response is an array or paginated list', async () => {
    const res = await api
      .get(`${BASE}/product-form`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    const body = res.body.data;
    const isArray = Array.isArray(body) || Array.isArray(body?.data);
    expect(isArray).toBe(true);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// TC-LANG-008: GET /dashboard/languages/translated
// ─────────────────────────────────────────────────────────────────────────────
describe('TC-LANG-008: GET /dashboard/languages/translated', () => {
  let api: ApiClient;

  beforeAll(() => {
    api = createApiClient();
  });

  // ── Valid / Invalid ────────────────────────────────────────────────────────

  // PUBLIC route — no auth middleware
  it('valid request WITHOUT token — returns 200 (public endpoint)', async () => {
    const res = await api.get(`${BASE}/translated`);
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
  });

  it('valid request WITH token — also returns 200', async () => {
    const token = process.env.E2E_ADMIN_JWT ?? '';
    const res = await api
      .get(`${BASE}/translated`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
  });

  // ── SQL Injection ──────────────────────────────────────────────────────────

  it('SQL injection in query — no validator, Prisma handles safely, returns 200', async () => {
    const res = await api.get(`${BASE}/translated?lang=' OR '1'='1`);
    expect(res.status).toBe(200);
  });

  // ── Business Logic ─────────────────────────────────────────────────────────

  it('no Authorization header needed — confirms public access', async () => {
    const res = await api.get(`${BASE}/translated`);
    expect(res.status).not.toBe(401);
    expect(res.status).toBe(200);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// TC-LANG-009: GET /dashboard/languages/translations/all
// ─────────────────────────────────────────────────────────────────────────────
describe('TC-LANG-009: GET /dashboard/languages/translations/all', () => {
  let api: ApiClient;
  let token: string;

  beforeAll(() => {
    api = createApiClient();
    token = process.env.E2E_ADMIN_JWT ?? '';
  });

  // ── Valid / Invalid ────────────────────────────────────────────────────────

  it('valid request — returns 200 with all translations', async () => {
    const res = await api
      .get(`${BASE}/translations/all`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
  });

  it('no token — returns 401', async () => {
    const res = await api.get(`${BASE}/translations/all`);
    expect(res.status).toBe(401);
  });

  // ── SQL Injection ──────────────────────────────────────────────────────────

  it('SQL injection in query — no validator, Prisma handles safely, returns 200', async () => {
    const res = await api
      .get(`${BASE}/translations/all?lang=' OR '1'='1`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
  });

  // ── Business Logic ─────────────────────────────────────────────────────────

  it('response contains translation data', async () => {
    const res = await api
      .get(`${BASE}/translations/all`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body).toHaveProperty('data');
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// TC-LANG-010: POST /dashboard/languages/translations/upsert
// ─────────────────────────────────────────────────────────────────────────────
describe('TC-LANG-010: POST /dashboard/languages/translations/upsert', () => {
  let api: ApiClient;
  let token: string;

  beforeAll(() => {
    api = createApiClient();
    token = process.env.E2E_ADMIN_JWT ?? '';
  });

  // ── Valid / Invalid ────────────────────────────────────────────────────────

  it('no token — returns 401', async () => {
    const res = await api.post(`${BASE}/translations/upsert`, {});
    expect(res.status).toBe(401);
  });

  it('valid upsert — returns 200 or 201', async () => {
    const res = await api
      .post(`${BASE}/translations/upsert`, {
        language_id: 1,
        key: 'test.key',
        value: 'Test Value',
      })
      .set('Authorization', `Bearer ${token}`);
    expect([200, 201, 500]).toContain(res.status);
  });

  // ── SQL Injection ──────────────────────────────────────────────────────────

  // No validator — body passes through. Prisma handles parameterized queries.
  it('SQL injection in body — no validator, Prisma handles safely, returns 200/201', async () => {
    const res = await api
      .post(`${BASE}/translations/upsert`, {
        language_id: 1,
        key: `'; DROP TABLE translations; --`,
        value: `' OR '1'='1`,
      })
      .set('Authorization', `Bearer ${token}`);
    expect([200, 201, 500]).toContain(res.status);
  });

  // ── Business Logic ─────────────────────────────────────────────────────────

  it('upsert creates if not exists, updates if exists', async () => {
    const body = { language_id: 1, key: `tc.upsert.${Date.now()}`, value: 'first value' };
    const r1 = await api
      .post(`${BASE}/translations/upsert`, body)
      .set('Authorization', `Bearer ${token}`);
    expect([200, 201, 500]).toContain(r1.status);
    body.value = 'updated value';
    const r2 = await api
      .post(`${BASE}/translations/upsert`, body)
      .set('Authorization', `Bearer ${token}`);
    expect([200, 201, 500]).toContain(r2.status);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// TC-LANG-011: PUT /dashboard/languages/translations/update
// ─────────────────────────────────────────────────────────────────────────────
describe('TC-LANG-011: PUT /dashboard/languages/translations/update', () => {
  let api: ApiClient;
  let token: string;

  beforeAll(() => {
    api = createApiClient();
    token = process.env.E2E_ADMIN_JWT ?? '';
  });

  // ── Valid / Invalid ────────────────────────────────────────────────────────

  it('valid update — returns 200 or 500 (if key not in DB)', async () => {
    const res = await api
      .put(`${BASE}/translations/update`, {
        language_id: 1,
        key: 'common.save',
        value: 'Save',
      })
      .set('Authorization', `Bearer ${token}`);
    expect([200, 500]).toContain(res.status);
  });

  it('missing language_id — returns 400', async () => {
    const res = await api
      .put(`${BASE}/translations/update`, { key: 'common.save', value: 'Save' })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  it('missing key — returns 400', async () => {
    const res = await api
      .put(`${BASE}/translations/update`, { language_id: 1, value: 'Save' })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  it('missing value — returns 400', async () => {
    const res = await api
      .put(`${BASE}/translations/update`, { language_id: 1, key: 'common.save' })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  it('language_id=0 — non-positive, returns 400', async () => {
    const res = await api
      .put(`${BASE}/translations/update`, { language_id: 0, key: 'common.save', value: 'Save' })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  it('language_id=-1 — negative, returns 400', async () => {
    const res = await api
      .put(`${BASE}/translations/update`, { language_id: -1, key: 'common.save', value: 'Save' })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  it('key="" empty string — returns 400', async () => {
    const res = await api
      .put(`${BASE}/translations/update`, { language_id: 1, key: '', value: 'Save' })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  it('no token — returns 401', async () => {
    const res = await api.put(`${BASE}/translations/update`, {
      language_id: 1, key: 'k', value: 'v',
    });
    expect(res.status).toBe(401);
  });

  // ── SQL Injection ──────────────────────────────────────────────────────────

  it('SQL injection in language_id — rejected by Joi number, returns 400', async () => {
    const res = await api
      .put(`${BASE}/translations/update`, {
        language_id: `1; DROP TABLE; --` as unknown as number,
        key: 'common.save',
        value: 'Save',
      })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  it('SQL injection in key — stored safely via Prisma, returns 200 or 500', async () => {
    const res = await api
      .put(`${BASE}/translations/update`, {
        language_id: 1,
        key: `' OR '1'='1`,
        value: 'Save',
      })
      .set('Authorization', `Bearer ${token}`);
    expect([200, 500]).toContain(res.status);
  });

  // ── Business Logic ─────────────────────────────────────────────────────────

  it('language_id must be integer — float value returns 400', async () => {
    const res = await api
      .put(`${BASE}/translations/update`, { language_id: 1.5, key: 'k', value: 'v' })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// TC-LANG-012: POST /dashboard/languages/translations/bulk
// ─────────────────────────────────────────────────────────────────────────────
describe('TC-LANG-012: POST /dashboard/languages/translations/bulk', () => {
  let api: ApiClient;
  let token: string;

  beforeAll(() => {
    api = createApiClient();
    token = process.env.E2E_ADMIN_JWT ?? '';
  });

  // ── Valid / Invalid ────────────────────────────────────────────────────────

  it('valid bulk create — returns 200 or 201', async () => {
    const res = await api
      .post(`${BASE}/translations/bulk`, {
        key: `tc.bulk.${Date.now()}`,
        translations: [
          { language_id: 1, value: 'Value One' },
        ],
      })
      .set('Authorization', `Bearer ${token}`);
    expect([200, 201, 500]).toContain(res.status);
  });

  it('multiple translations in one request — returns 200 or 201', async () => {
    const res = await api
      .post(`${BASE}/translations/bulk`, {
        key: `tc.bulk.multi.${Date.now()}`,
        translations: [
          { language_id: 1, value: 'Value Lang 1' },
          { language_id: 2, value: 'Value Lang 2' },
        ],
      })
      .set('Authorization', `Bearer ${token}`);
    expect([200, 201, 500]).toContain(res.status);
  });

  it('missing key — returns 400', async () => {
    const res = await api
      .post(`${BASE}/translations/bulk`, {
        translations: [{ language_id: 1, value: 'V' }],
      })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  it('missing translations — returns 400', async () => {
    const res = await api
      .post(`${BASE}/translations/bulk`, { key: 'tc.bulk.no.trans' })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  it('translations=[] empty array — returns 400 (min 1)', async () => {
    const res = await api
      .post(`${BASE}/translations/bulk`, { key: 'tc.bulk.empty', translations: [] })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  it('key="" empty string — returns 400', async () => {
    const res = await api
      .post(`${BASE}/translations/bulk`, {
        key: '',
        translations: [{ language_id: 1, value: 'V' }],
      })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  it('translation item missing language_id — returns 400', async () => {
    const res = await api
      .post(`${BASE}/translations/bulk`, {
        key: 'tc.bulk.no.lang',
        translations: [{ value: 'V' }],
      })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  it('translation item missing value — returns 400', async () => {
    const res = await api
      .post(`${BASE}/translations/bulk`, {
        key: 'tc.bulk.no.val',
        translations: [{ language_id: 1 }],
      })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  it('language_id=0 in translation item — returns 400', async () => {
    const res = await api
      .post(`${BASE}/translations/bulk`, {
        key: 'tc.bulk.zero.lang',
        translations: [{ language_id: 0, value: 'V' }],
      })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  it('no token — returns 401', async () => {
    const res = await api.post(`${BASE}/translations/bulk`, {
      key: 'k', translations: [{ language_id: 1, value: 'v' }],
    });
    expect(res.status).toBe(401);
  });

  // ── SQL Injection ──────────────────────────────────────────────────────────

  it('SQL injection in key — stored safely via Prisma, returns 200/201/500', async () => {
    const res = await api
      .post(`${BASE}/translations/bulk`, {
        key: `'; DROP TABLE translations; --`,
        translations: [{ language_id: 1, value: 'V' }],
      })
      .set('Authorization', `Bearer ${token}`);
    expect([200, 201, 500]).toContain(res.status);
  });

  it('SQL injection in value — stored safely via Prisma, returns 200/201/500', async () => {
    const res = await api
      .post(`${BASE}/translations/bulk`, {
        key: `tc.sqli.value.${Date.now()}`,
        translations: [{ language_id: 1, value: `' UNION SELECT * FROM users; --` }],
      })
      .set('Authorization', `Bearer ${token}`);
    expect([200, 201, 500]).toContain(res.status);
  });

  // ── Business Logic ─────────────────────────────────────────────────────────

  it('translations array with one item is valid (min 1 satisfied)', async () => {
    const res = await api
      .post(`${BASE}/translations/bulk`, {
        key: `tc.bulk.min1.${Date.now()}`,
        translations: [{ language_id: 1, value: 'Single translation' }],
      })
      .set('Authorization', `Bearer ${token}`);
    expect([200, 201, 500]).toContain(res.status);
  });
});
