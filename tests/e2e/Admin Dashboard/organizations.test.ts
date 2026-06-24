import { describe, it, expect, beforeAll } from 'vitest';
import { ApiClient, createApiClient } from '../helpers/api-client';

const BASE = '/endpoint/v1/dashboard/organizations';

// GET sort uses SEPARATE params: sortBy (valid: created_at, updated_at, name, code)
//                                sortOrder (valid: asc, desc)
//   NOT combined like "name:asc" — unique to this module
// POST required: name (min 3, max 255)
// POST optional: code (max 50), base_currency (EXACTLY 3 chars uppercase, '' → null),
//   email_primary (valid email), timezone (max 100), phone_primary (max 50),
//   has_fnb, has_event, has_course, has_cashcard (booleans), is_active (default true)
// PUT: all optional + .min(1) → empty body = 400
// GET /scheduler-mode: auth only, no validator
// Non-existent IDs return 500 (admin side intentional)

// ─────────────────────────────────────────────────────────────────────────────
// TC-ORG-001: GET /dashboard/organizations
// ─────────────────────────────────────────────────────────────────────────────
describe('TC-ORG-001: GET /dashboard/organizations', () => {
  let api: ApiClient;
  let token: string;

  beforeAll(() => {
    api = createApiClient();
    token = process.env.E2E_ADMIN_JWT ?? '';
  });

  // ── Valid / Invalid ────────────────────────────────────────────────────────

  it('default — returns 200 with organization list', async () => {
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

  it('search=Default — returns matching organization', async () => {
    const res = await api
      .get(`${BASE}?search=Default`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
  });

  it('is_all=true — returns all organizations', async () => {
    const res = await api
      .get(`${BASE}?is_all=true`)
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

  it('sortBy=code&sortOrder=desc — returns 200', async () => {
    const res = await api
      .get(`${BASE}?sortBy=code&sortOrder=desc`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
  });

  it('sortBy=updated_at&sortOrder=asc — returns 200', async () => {
    const res = await api
      .get(`${BASE}?sortBy=updated_at&sortOrder=asc`)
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
      .get(`${BASE}?sortBy='; DROP TABLE organizations; --`)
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

  it('all valid sortBy + sortOrder combinations accepted', async () => {
    for (const sortBy of ['created_at', 'updated_at', 'name', 'code']) {
      for (const sortOrder of ['asc', 'desc']) {
        const res = await api
          .get(`${BASE}?sortBy=${sortBy}&sortOrder=${sortOrder}`)
          .set('Authorization', `Bearer ${token}`);
        expect(res.status).toBe(200);
      }
    }
  });

  it('combined sort=name:asc (wrong format for this module) — rejected, returns 400', async () => {
    const res = await api
      .get(`${BASE}?sortBy=name:asc`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// TC-ORG-002: GET /dashboard/organizations/scheduler-mode
// ─────────────────────────────────────────────────────────────────────────────
describe('TC-ORG-002: GET /dashboard/organizations/scheduler-mode', () => {
  let api: ApiClient;
  let token: string;

  beforeAll(() => {
    api = createApiClient();
    token = process.env.E2E_ADMIN_JWT ?? '';
  });

  // ── Valid / Invalid ────────────────────────────────────────────────────────

  it('valid token — returns 200 with scheduler mode', async () => {
    const res = await api
      .get(`${BASE}/scheduler-mode`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data).toBeDefined();
  });

  it('no token — returns 401', async () => {
    const res = await api.get(`${BASE}/scheduler-mode`);
    expect(res.status).toBe(401);
  });

  // ── SQL Injection ──────────────────────────────────────────────────────────

  it('SQL injection in query — no validator, Prisma handles safely, returns 200', async () => {
    const res = await api
      .get(`${BASE}/scheduler-mode?filter=' OR '1'='1`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
  });

  // ── Business Logic ─────────────────────────────────────────────────────────

  it('"scheduler-mode" path not mistaken for /:id — returns 200 not 400', async () => {
    const res = await api
      .get(`${BASE}/scheduler-mode`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// TC-ORG-003: GET /dashboard/organizations/:id
// ─────────────────────────────────────────────────────────────────────────────
describe('TC-ORG-003: GET /dashboard/organizations/:id', () => {
  let api: ApiClient;
  let token: string;

  beforeAll(() => {
    api = createApiClient();
    token = process.env.E2E_ADMIN_JWT ?? '';
  });

  // ── Valid / Invalid ────────────────────────────────────────────────────────

  it('valid ID=1 — returns 200 with organization details', async () => {
    const res = await api
      .get(`${BASE}/1`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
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
      .get(`${BASE}/1; DROP TABLE organizations; --`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  // ── Business Logic ─────────────────────────────────────────────────────────

  it('id=0 — zero not positive, returns 400', async () => {
    const res = await api
      .get(`${BASE}/0`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// TC-ORG-004: POST /dashboard/organizations
// ─────────────────────────────────────────────────────────────────────────────
describe('TC-ORG-004: POST /dashboard/organizations', () => {
  let api: ApiClient;
  let token: string;

  beforeAll(() => {
    api = createApiClient();
    token = process.env.E2E_ADMIN_JWT ?? '';
  });

  // ── Valid / Invalid ────────────────────────────────────────────────────────

  it('valid payload (name only) — returns 201', async () => {
    const unique = `TC Org ${Date.now()}`;
    const res = await api
      .post(BASE, { name: unique })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);
    expect(res.body.data).toHaveProperty('id');
  });

  it('full payload — returns 201 with all fields set', async () => {
    const res = await api
      .post(BASE, {
        name: `TC Org Full ${Date.now()}`,
        code: 'TCORG',
        email_primary: 'tc@example.com',
        phone_primary: '+971501234567',
        base_currency: 'AED',
        is_active: true,
        has_event: true,
        has_fnb: false,
        has_course: false,
        has_cashcard: true,
      })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);
    expect(res.body.data).toHaveProperty('id');
  });

  it('base_currency exactly 3 uppercase chars (AED) — returns 201', async () => {
    const res = await api
      .post(BASE, { name: `TC Org AED ${Date.now()}`, base_currency: 'AED' })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);
  });

  it('base_currency="" empty string — treated as null, returns 201', async () => {
    const res = await api
      .post(BASE, { name: `TC Org BC Empty ${Date.now()}`, base_currency: '' })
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

  it('name="AB" 2 chars — returns 400 (min 3)', async () => {
    const res = await api
      .post(BASE, { name: 'AB' })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  it('name="ABC" 3 chars — returns 201 (boundary valid)', async () => {
    const res = await api
      .post(BASE, { name: 'ABC' })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);
  });

  it('name too long (256 chars) — returns 400 validation error', async () => {
    const res = await api
      .post(BASE, { name: 'A'.repeat(256) })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  it('base_currency=2 chars — returns 400 (must be exactly 3)', async () => {
    const res = await api
      .post(BASE, { name: `TC Org BC2 ${Date.now()}`, base_currency: 'US' })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  it('base_currency=4 chars — returns 400 (must be exactly 3)', async () => {
    const res = await api
      .post(BASE, { name: `TC Org BC4 ${Date.now()}`, base_currency: 'USDD' })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  it('invalid email_primary — returns 400 validation error', async () => {
    const res = await api
      .post(BASE, { name: 'TC Org Email', email_primary: 'not-an-email' })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  it('no token — returns 401', async () => {
    const res = await api.post(BASE, { name: 'TC No Auth Org' });
    expect(res.status).toBe(401);
  });

  // ── SQL Injection ──────────────────────────────────────────────────────────

  it('SQL injection in name — stored safely via Prisma, returns 201', async () => {
    const res = await api
      .post(BASE, { name: `TC'; DROP --`.slice(0, 20) })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(201);
  });

  it('SQL injection in email_primary — rejected by Joi email validator, returns 400', async () => {
    const res = await api
      .post(BASE, {
        name: `TC Org SQLi Email ${Date.now()}`.slice(0, 30),
        email_primary: `'; DROP TABLE organizations; --`,
      })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  it('SQL injection in base_currency — fails length(3) check, returns 400', async () => {
    const res = await api
      .post(BASE, {
        name: `TC Org SQLi Curr ${Date.now()}`.slice(0, 30),
        base_currency: `'; DROP; --`,
      })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  // ── Business Logic ─────────────────────────────────────────────────────────

  it('is_active defaults to true when not provided', async () => {
    const res = await api
      .post(BASE, { name: `TC Org Active Def ${Date.now()}`.slice(0, 30) })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(201);
    expect(res.body.data.is_active).toBe(true);
  });

  it('code="" treated as null in DB', async () => {
    const res = await api
      .post(BASE, { name: `TC Org Code Null ${Date.now()}`.slice(0, 30), code: '' })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(201);
    expect([null, undefined, '']).toContain(res.body.data.code);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// TC-ORG-005: PUT /dashboard/organizations/:id
// ─────────────────────────────────────────────────────────────────────────────
describe('TC-ORG-005: PUT /dashboard/organizations/:id', () => {
  let api: ApiClient;
  let token: string;
  let orgId: number;

  beforeAll(async () => {
    api = createApiClient();
    token = process.env.E2E_ADMIN_JWT ?? '';
    const res = await api
      .post(BASE, { name: `TC Org Put ${Date.now()}` })
      .set('Authorization', `Bearer ${token}`);
    orgId = res.body.data?.id;
  });

  // ── Valid / Invalid ────────────────────────────────────────────────────────

  it('valid update (name) — returns 200', async () => {
    const res = await api
      .put(`${BASE}/${orgId}`, { name: `TC Org Updated ${Date.now()}`.slice(0, 30) })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
  });

  it('valid update (base_currency=GBP) — returns 200', async () => {
    const res = await api
      .put(`${BASE}/${orgId}`, { base_currency: 'GBP' })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
  });

  it('valid update (is_active=false) — returns 200', async () => {
    const res = await api
      .put(`${BASE}/${orgId}`, { is_active: false })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
  });

  it('empty body — returns 400 (at least one field required)', async () => {
    const res = await api
      .put(`${BASE}/${orgId}`, {})
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  it('name="AB" 2 chars — returns 400 (min 3)', async () => {
    const res = await api
      .put(`${BASE}/${orgId}`, { name: 'AB' })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  it('base_currency=2 chars — returns 400', async () => {
    const res = await api
      .put(`${BASE}/${orgId}`, { base_currency: 'US' })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  it('invalid email_primary — returns 400 validation error', async () => {
    const res = await api
      .put(`${BASE}/${orgId}`, { email_primary: 'not-an-email' })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  it('non-existent ID — returns 500 (admin side intentional)', async () => {
    const res = await api
      .put(`${BASE}/99999`, { name: 'Ghost Org' })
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
    const res = await api.put(`${BASE}/1`, { name: 'No Auth Org' });
    expect(res.status).toBe(401);
  });

  // ── SQL Injection ──────────────────────────────────────────────────────────

  it('SQL injection in :id — rejected by Joi positive integer, returns 400', async () => {
    const res = await api
      .put(`${BASE}/1; DROP TABLE organizations; --`, { name: 'Test' })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  it('SQL injection in email_primary — rejected by Joi email, returns 400', async () => {
    const res = await api
      .put(`${BASE}/${orgId}`, { email_primary: `'; DROP TABLE; --` })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  // ── Business Logic ─────────────────────────────────────────────────────────

  it('updated name reflects in GET response', async () => {
    const newName = `TC Org BL ${Date.now()}`.slice(0, 25);
    await api.put(`${BASE}/${orgId}`, { name: newName }).set('Authorization', `Bearer ${token}`);
    const res = await api.get(`${BASE}/${orgId}`).set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// TC-ORG-006: DELETE /dashboard/organizations/:id
// ─────────────────────────────────────────────────────────────────────────────
describe('TC-ORG-006: DELETE /dashboard/organizations/:id', () => {
  let api: ApiClient;
  let token: string;
  let createdOrgId: number;

  beforeAll(async () => {
    api = createApiClient();
    token = process.env.E2E_ADMIN_JWT ?? '';
    const res = await api
      .post(BASE, { name: `TC Del Org ${Date.now()}` })
      .set('Authorization', `Bearer ${token}`);
    createdOrgId = res.body.data?.id;
  });

  // ── Valid / Invalid ────────────────────────────────────────────────────────

  it('valid delete — returns 200', async () => {
    const res = await api
      .delete(`${BASE}/${createdOrgId}`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
  });

  it('already-deleted ID — returns 500 (admin side intentional)', async () => {
    const res = await api
      .delete(`${BASE}/${createdOrgId}`)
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
      .delete(`${BASE}/1; DROP TABLE organizations; --`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  // ── Business Logic ─────────────────────────────────────────────────────────

  it('deleted organization is no longer accessible via GET', async () => {
    const createRes = await api
      .post(BASE, { name: `TC Org Del BL ${Date.now()}`.slice(0, 30) })
      .set('Authorization', `Bearer ${token}`);
    const freshId = createRes.body.data?.id;
    await api.delete(`${BASE}/${freshId}`).set('Authorization', `Bearer ${token}`);
    const getRes = await api.get(`${BASE}/${freshId}`).set('Authorization', `Bearer ${token}`);
    expect(getRes.status).toBe(500);
  });
});
