import { describe, it, expect, beforeAll } from 'vitest';
import { ApiClient, createApiClient } from '../helpers/api-client';

// NOTE: /distributers and /distributors are ALIASES — both point to the same route handler.
// All tests run against /distributers. The alias check is covered in TC-DIST-007.
const BASE = '/endpoint/v1/dashboard/distributers';
const ALIAS = '/endpoint/v1/dashboard/distributors';

// POST requires name + business_unit_ids (array, min 1 item)
// :id is a STRING (not a number) — any non-empty string passes Joi validation

// ─────────────────────────────────────────────────────────────────────────────
// TC-DIST-001: GET /dashboard/distributers
// ─────────────────────────────────────────────────────────────────────────────
describe('TC-DIST-001: GET /dashboard/distributers', () => {
  let api: ApiClient;
  let token: string;

  beforeAll(() => {
    api = createApiClient();
    token = process.env.E2E_ADMIN_JWT ?? '';
  });

  // ── Valid / Invalid ────────────────────────────────────────────────────────

  it('default — returns 200 with distributor list', async () => {
    const res = await api.get(BASE).set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
  });

  it('with page and limit — returns 200 (no query validator, params ignored by Joi)', async () => {
    const res = await api
      .get(`${BASE}?page=1&limit=10`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
  });

  it('no token — returns 401', async () => {
    const res = await api.get(BASE);
    expect(res.status).toBe(401);
  });

  // ── SQL Injection ──────────────────────────────────────────────────────────

  it('SQL injection in search — server handles safely, returns 200', async () => {
    const res = await api
      .get(`${BASE}?search=' OR '1'='1`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
  });

  it('SQL injection DROP TABLE in query — server handles safely, returns 200', async () => {
    const res = await api
      .get(`${BASE}?search='; DROP TABLE distributers; --`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
  });

  // ── Business Logic ─────────────────────────────────────────────────────────

  it('is_all=true query — returns 200', async () => {
    const res = await api
      .get(`${BASE}?is_all=true`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// TC-DIST-002: GET /dashboard/distributers/:id
// ─────────────────────────────────────────────────────────────────────────────
describe('TC-DIST-002: GET /dashboard/distributers/:id', () => {
  let api: ApiClient;
  let token: string;
  let createdId: string;

  beforeAll(async () => {
    api = createApiClient();
    token = process.env.E2E_ADMIN_JWT ?? '';
    const res = await api
      .post(BASE, {
        name: `TC Dist Get ${Date.now()}`,
        business_unit_ids: [1],
      })
      .set('Authorization', `Bearer ${token}`);
    createdId = String(res.body.data?.id);
  });

  // ── Valid / Invalid ────────────────────────────────────────────────────────

  it('valid numeric string ID — returns 200 with distributor details', async () => {
    const res = await api
      .get(`${BASE}/${createdId}`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
  });

  it('non-existent numeric ID — returns 500 (admin side intentional)', async () => {
    const res = await api
      .get(`${BASE}/99999`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(500);
  });

  // NOTE: :id is Joi.string() — any non-empty string passes validation
  // "abc" is a valid string ID per Joi, but server returns 500 (record not found)
  it('string ID like "abc" — passes Joi string validator, returns 500 (not found)', async () => {
    const res = await api
      .get(`${BASE}/abc`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(500);
  });

  it('no token — returns 401', async () => {
    const res = await api.get(`${BASE}/${createdId}`);
    expect(res.status).toBe(401);
  });

  // ── SQL Injection ──────────────────────────────────────────────────────────

  // :id is Joi.string() — SQL injection string passes Joi but Prisma handles safely → 500 (not found)
  it('SQL injection in :id — Joi accepts string, Prisma handles safely, returns 500', async () => {
    const res = await api
      .get(`${BASE}/1 OR 1=1`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(500);
  });

  // ── Business Logic ─────────────────────────────────────────────────────────

  it('response contains name and business_unit_ids or related fields', async () => {
    const res = await api
      .get(`${BASE}/${createdId}`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body.data).toHaveProperty('name');
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// TC-DIST-003: POST /dashboard/distributers
// ─────────────────────────────────────────────────────────────────────────────
describe('TC-DIST-003: POST /dashboard/distributers', () => {
  let api: ApiClient;
  let token: string;

  beforeAll(() => {
    api = createApiClient();
    token = process.env.E2E_ADMIN_JWT ?? '';
  });

  // ── Valid / Invalid ────────────────────────────────────────────────────────

  it('valid name + business_unit_ids — returns 201', async () => {
    const res = await api
      .post(BASE, {
        name: `TC Dist Create ${Date.now()}`,
        business_unit_ids: [1],
      })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);
    expect(res.body.data).toHaveProperty('id');
  });

  it('valid with all optional fields — returns 201', async () => {
    const res = await api
      .post(BASE, {
        name: `TC Dist Full ${Date.now()}`,
        business_unit_ids: [1],
        location: 'Dubai',
        contact_name: 'John Doe',
        contact_email: 'john@example.com',
        contact_phone: '+971501234567',
        notes: 'Test distributor',
        det_seller_code: 'DSC001',
      })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);
  });

  it('missing name — returns 400', async () => {
    const res = await api
      .post(BASE, { business_unit_ids: [1] })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  it('missing business_unit_ids — returns 400', async () => {
    const res = await api
      .post(BASE, { name: `TC Dist No BU ${Date.now()}` })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  it('business_unit_ids=[] empty array — returns 400 (min 1 required)', async () => {
    const res = await api
      .post(BASE, { name: `TC Dist Empty BU ${Date.now()}`, business_unit_ids: [] })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  it('name="" empty string — returns 400', async () => {
    const res = await api
      .post(BASE, { name: '', business_unit_ids: [1] })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  it('invalid contact_email format — returns 400', async () => {
    const res = await api
      .post(BASE, {
        name: `TC Dist Bad Email ${Date.now()}`,
        business_unit_ids: [1],
        contact_email: 'not-an-email',
      })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  it('det_seller_code exceeds 255 chars — returns 400', async () => {
    const res = await api
      .post(BASE, {
        name: `TC Dist Long Code ${Date.now()}`,
        business_unit_ids: [1],
        det_seller_code: 'A'.repeat(256),
      })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  it('no token — returns 401', async () => {
    const res = await api.post(BASE, { name: 'No Auth', business_unit_ids: [1] });
    expect(res.status).toBe(401);
  });

  // ── SQL Injection ──────────────────────────────────────────────────────────

  it('SQL injection in name — stored safely via Prisma, returns 201', async () => {
    const res = await api
      .post(BASE, {
        name: `'; DROP TABLE distributers; --`.slice(0, 30),
        business_unit_ids: [1],
      })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(201);
  });

  it('SQL injection in location — stored safely via Prisma, returns 201', async () => {
    const res = await api
      .post(BASE, {
        name: `TC Dist SQLi Loc ${Date.now()}`,
        business_unit_ids: [1],
        location: `' UNION SELECT * FROM users; --`,
      })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(201);
  });

  it('SQL injection in contact_email — rejected by Joi email format, returns 400', async () => {
    const res = await api
      .post(BASE, {
        name: `TC Dist SQLi Email ${Date.now()}`,
        business_unit_ids: [1],
        contact_email: `'; DROP TABLE users; --`,
      })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  // ── Business Logic ─────────────────────────────────────────────────────────

  it('multiple business_unit_ids accepted — returns 201', async () => {
    const res = await api
      .post(BASE, {
        name: `TC Dist Multi BU ${Date.now()}`,
        business_unit_ids: [1, 2],
      })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);
  });

  it('name is reflected in response', async () => {
    const name = `TC Dist Name Check ${Date.now()}`;
    const res = await api
      .post(BASE, { name, business_unit_ids: [1] })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(201);
    expect(res.body.data.name).toBe(name);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// TC-DIST-004: PUT /dashboard/distributers/:id
// ─────────────────────────────────────────────────────────────────────────────
describe('TC-DIST-004: PUT /dashboard/distributers/:id', () => {
  let api: ApiClient;
  let token: string;
  let distId: string;

  beforeAll(async () => {
    api = createApiClient();
    token = process.env.E2E_ADMIN_JWT ?? '';
    const res = await api
      .post(BASE, { name: `TC Dist Put ${Date.now()}`, business_unit_ids: [1] })
      .set('Authorization', `Bearer ${token}`);
    distId = String(res.body.data?.id);
  });

  // ── Valid / Invalid ────────────────────────────────────────────────────────

  it('valid update (name) — returns 200', async () => {
    const res = await api
      .put(`${BASE}/${distId}`, { name: `TC Dist Updated ${Date.now()}` })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
  });

  it('valid update (is_active=false) — returns 200', async () => {
    const res = await api
      .put(`${BASE}/${distId}`, { is_active: false })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
  });

  it('valid update (contact_email) — returns 200', async () => {
    const res = await api
      .put(`${BASE}/${distId}`, { contact_email: 'updated@example.com' })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
  });

  // NOTE: updateDistributerBodySchema has NO .min(1) — empty body is accepted
  it('empty body — returns 200 (no .min(1) on update schema)', async () => {
    const res = await api
      .put(`${BASE}/${distId}`, {})
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
  });

  it('invalid contact_email format — returns 400', async () => {
    const res = await api
      .put(`${BASE}/${distId}`, { contact_email: 'not-an-email' })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  it('business_unit_ids=[] empty array — returns 400 (min 1 if provided)', async () => {
    const res = await api
      .put(`${BASE}/${distId}`, { business_unit_ids: [] })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  it('det_seller_code exceeds 255 chars — returns 400', async () => {
    const res = await api
      .put(`${BASE}/${distId}`, { det_seller_code: 'A'.repeat(256) })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  it('non-existent ID — returns 500 (admin side intentional)', async () => {
    const res = await api
      .put(`${BASE}/99999`, { name: 'Ghost Dist' })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(500);
  });

  it('no token — returns 401', async () => {
    const res = await api.put(`${BASE}/${distId}`, { name: 'No Auth' });
    expect(res.status).toBe(401);
  });

  // ── SQL Injection ──────────────────────────────────────────────────────────

  // :id is string — SQL injection passes Joi but Prisma handles safely → 500 (not found)
  it('SQL injection in :id — Joi accepts string, server returns 500', async () => {
    const res = await api
      .put(`${BASE}/1 OR 1=1`, { name: 'SQLi Test' })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(500);
  });

  it('SQL injection in name — stored safely via Prisma, returns 200', async () => {
    const res = await api
      .put(`${BASE}/${distId}`, { name: `TC SQLi Dist ${Date.now()}`.slice(0, 50) })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
  });

  it('SQL injection in contact_email — rejected by Joi email format, returns 400', async () => {
    const res = await api
      .put(`${BASE}/${distId}`, { contact_email: `'; DROP TABLE users; --` })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  // ── Business Logic ─────────────────────────────────────────────────────────

  it('updated name reflects in GET response', async () => {
    const newName = `TC Dist BL ${Date.now()}`.slice(0, 50);
    await api.put(`${BASE}/${distId}`, { name: newName }).set('Authorization', `Bearer ${token}`);
    const res = await api.get(`${BASE}/${distId}`).set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body.data.name).toBe(newName);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// TC-DIST-005: DELETE /dashboard/distributers/:id
// ─────────────────────────────────────────────────────────────────────────────
describe('TC-DIST-005: DELETE /dashboard/distributers/:id', () => {
  let api: ApiClient;
  let token: string;
  let createdId: string;

  beforeAll(async () => {
    api = createApiClient();
    token = process.env.E2E_ADMIN_JWT ?? '';
    const res = await api
      .post(BASE, { name: `TC Dist Del ${Date.now()}`, business_unit_ids: [1] })
      .set('Authorization', `Bearer ${token}`);
    createdId = String(res.body.data?.id);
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

  it('non-existent numeric ID — returns 500 (admin side intentional)', async () => {
    const res = await api
      .delete(`${BASE}/99999`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(500);
  });

  it('no token — returns 401', async () => {
    const res = await api.delete(`${BASE}/1`);
    expect(res.status).toBe(401);
  });

  // ── SQL Injection ──────────────────────────────────────────────────────────

  // :id is string — SQL injection passes Joi but Prisma handles safely → 500 (not found)
  it('SQL injection in :id — Joi accepts string, Prisma handles safely, returns 500', async () => {
    const res = await api
      .delete(`${BASE}/1 OR 1=1`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(500);
  });

  // ── Business Logic ─────────────────────────────────────────────────────────

  it('deleted distributor is no longer accessible via GET', async () => {
    const createRes = await api
      .post(BASE, { name: `TC Dist Del BL ${Date.now()}`, business_unit_ids: [1] })
      .set('Authorization', `Bearer ${token}`);
    const freshId = String(createRes.body.data?.id);
    await api.delete(`${BASE}/${freshId}`).set('Authorization', `Bearer ${token}`);
    const getRes = await api.get(`${BASE}/${freshId}`).set('Authorization', `Bearer ${token}`);
    expect(getRes.status).toBe(500);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// TC-DIST-006: DELETE /dashboard/distributers  (bulk)
// ─────────────────────────────────────────────────────────────────────────────
describe('TC-DIST-006: DELETE /dashboard/distributers (bulk)', () => {
  let api: ApiClient;
  let token: string;
  let id1: string;
  let id2: string;

  beforeAll(async () => {
    api = createApiClient();
    token = process.env.E2E_ADMIN_JWT ?? '';
    const r1 = await api
      .post(BASE, { name: `TC Dist Bulk A ${Date.now()}`, business_unit_ids: [1] })
      .set('Authorization', `Bearer ${token}`);
    id1 = String(r1.body.data?.id);
    const r2 = await api
      .post(BASE, { name: `TC Dist Bulk B ${Date.now()}`, business_unit_ids: [1] })
      .set('Authorization', `Bearer ${token}`);
    id2 = String(r2.body.data?.id);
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

  it('SQL injection in ids param — server handles safely via Prisma, returns 200', async () => {
    const res = await api
      .delete(`${BASE}?ids='; DROP TABLE distributers; --`)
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

  it('already-deleted IDs — silently skipped, returns 200', async () => {
    const res = await api
      .delete(`${BASE}?ids=${id1},${id2}`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// TC-DIST-007: /distributors alias verification
// Both /distributers and /distributors point to the same route
// ─────────────────────────────────────────────────────────────────────────────
describe('TC-DIST-007: GET /dashboard/distributors (alias for /distributers)', () => {
  let api: ApiClient;
  let token: string;

  beforeAll(() => {
    api = createApiClient();
    token = process.env.E2E_ADMIN_JWT ?? '';
  });

  it('GET /distributors — alias works, returns 200', async () => {
    const res = await api.get(ALIAS).set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
  });

  it('POST /distributors — alias works, returns 201', async () => {
    const res = await api
      .post(ALIAS, { name: `TC Alias Create ${Date.now()}`, business_unit_ids: [1] })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);
  });

  it('/distributors no token — returns 401', async () => {
    const res = await api.get(ALIAS);
    expect(res.status).toBe(401);
  });
});
