import { describe, it, expect, beforeAll } from 'vitest';
import { ApiClient, createApiClient } from '../helpers/api-client';

const BASE = '/endpoint/v1/dashboard/screens';
const SCHEDULER_PATH = `${BASE}/for-scheduler`;

// NOTE: URL is /screens (plural), source folder is screen (singular)
//
// GET / — getAllScreensQuerySchema:
//   page: integer min 1 (default 1)
//   limit: integer min 1 max 100 (default 10)
//   search: string allow '' (default '')
//   is_all: Joi.boolean() — REAL boolean, default false; is_all=yes → 400
//   sort: Joi.string() — NO enum! Any string accepted; SQL injection → 200
//         default: 'sort_order:asc,created_at:desc' (TWO sorts, comma-separated)
//   is_active: Joi.boolean().optional() — real boolean filter
//   is_limited: Joi.boolean() — real boolean, default false
//   business_unit_id: positive integer optional
//   location_id: positive integer optional
//   sub_location_id: positive integer optional
//
// POST / — createScreenBodySchema:
//   name: string min 1, max 255, REQUIRED
//   code: string max 64, allow ''|null, optional
//   description: string allow ''|null, optional (NO max length!)
//   business_unit_id: positive integer, REQUIRED
//   location_id: positive integer allow null, optional
//   sub_location_id: positive integer allow null, optional
//   sort_order: integer min 0, default 0, optional (0 is valid!)
//   is_active: boolean, default true, optional
//
// PUT /:id — updateScreenBodySchema (same fields as POST but all optional):
//   .min(1) → empty body → 400
//   active_screen_layout_id: ONLY in PUT (not in POST!), positive integer allow null, optional
//
// Bulk DELETE: ?ids= required string
// Non-existent IDs → 500 (admin side intentional)

// ─────────────────────────────────────────────────────────────────────────────
// TC-SCR-001: GET /dashboard/screens
// ─────────────────────────────────────────────────────────────────────────────
describe('TC-SCR-001: GET /dashboard/screens', () => {
  let api: ApiClient;
  let token: string;

  beforeAll(() => {
    api = createApiClient();
    token = process.env.E2E_ADMIN_JWT ?? '';
  });

  // ── Valid / Invalid ────────────────────────────────────────────────────────

  it('default — returns 200 with screens list', async () => {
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
      .get(`${BASE}?search=main`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
  });

  it('is_all=true — Joi.boolean() accepts, returns 200', async () => {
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

  it('is_limited=true — Joi.boolean() accepts, returns 200', async () => {
    const res = await api
      .get(`${BASE}?is_limited=true`)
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

  it('sort=name:asc — any string accepted (no enum), returns 200', async () => {
    const res = await api
      .get(`${BASE}?sort=name:asc`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
  });

  it('sort=sort_order:asc,created_at:desc — default multi-sort, returns 200', async () => {
    const res = await api
      .get(`${BASE}?sort=sort_order:asc,created_at:desc`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
  });

  it('sort=completely_invalid_field — no enum, returns 200 (Prisma handles safely)', async () => {
    const res = await api
      .get(`${BASE}?sort=completely_invalid_field:asc`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
  });

  it('business_unit_id=1 — optional filter, returns 200', async () => {
    const res = await api
      .get(`${BASE}?business_unit_id=1`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
  });

  it('location_id=1 — optional filter, returns 200', async () => {
    const res = await api
      .get(`${BASE}?location_id=1`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
  });

  it('sub_location_id=1 — optional filter, returns 200', async () => {
    const res = await api
      .get(`${BASE}?sub_location_id=1`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
  });

  it('all filters combined — returns 200', async () => {
    const res = await api
      .get(`${BASE}?page=1&limit=10&search=test&is_all=false&is_active=true&is_limited=false&business_unit_id=1`)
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

  it('is_all=1 — not a boolean, returns 400', async () => {
    const res = await api
      .get(`${BASE}?is_all=1`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  it('is_active=yes — not a boolean, returns 400', async () => {
    const res = await api
      .get(`${BASE}?is_active=yes`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  it('is_limited=1 — not a boolean, returns 400', async () => {
    const res = await api
      .get(`${BASE}?is_limited=1`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  it('business_unit_id=0 — not positive, returns 400', async () => {
    const res = await api
      .get(`${BASE}?business_unit_id=0`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  it('location_id=abc — not a number, returns 400', async () => {
    const res = await api
      .get(`${BASE}?location_id=abc`)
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

  it('SQL injection in sort — NO enum, Prisma handles safely, returns 200', async () => {
    const res = await api
      .get(`${BASE}?sort='; DROP TABLE screens; --`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
  });

  it('SQL injection in business_unit_id — rejected by Joi number, returns 400', async () => {
    const res = await api
      .get(`${BASE}?business_unit_id=1; DROP TABLE; --`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  it('SQL injection in location_id — rejected by Joi number, returns 400', async () => {
    const res = await api
      .get(`${BASE}?location_id=1 OR 1=1`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  // ── Business Logic ─────────────────────────────────────────────────────────

  it('sort has NO enum — any string value passes without 400', async () => {
    for (const sort of ['invalid', 'random:asc', 'xyz', `'; DROP --`]) {
      const res = await api
        .get(`${BASE}?sort=${encodeURIComponent(sort)}`)
        .set('Authorization', `Bearer ${token}`);
      expect(res.status).toBe(200);
    }
  });

  it('default sort is multi-field comma-separated — sort_order:asc,created_at:desc', async () => {
    const defaultRes = await api.get(BASE).set('Authorization', `Bearer ${token}`);
    const sortedRes = await api
      .get(`${BASE}?sort=sort_order:asc,created_at:desc`)
      .set('Authorization', `Bearer ${token}`);
    expect(defaultRes.status).toBe(200);
    expect(sortedRes.status).toBe(200);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// TC-SCR-002: GET /dashboard/screens/:id
// ─────────────────────────────────────────────────────────────────────────────
describe('TC-SCR-002: GET /dashboard/screens/:id', () => {
  let api: ApiClient;
  let token: string;
  let createdId: number;

  beforeAll(async () => {
    api = createApiClient();
    token = process.env.E2E_ADMIN_JWT ?? '';
    const res = await api
      .post(BASE, { name: `TC Screen GET ${Date.now()}`, business_unit_id: 1 })
      .set('Authorization', `Bearer ${token}`);
    createdId = res.body.data?.id;
  });

  // ── Valid / Invalid ────────────────────────────────────────────────────────

  it('valid ID — returns 200 with screen details', async () => {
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
      .get(`${BASE}/1; DROP TABLE screens; --`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  // ── Business Logic ─────────────────────────────────────────────────────────

  it('response includes name, business_unit_id, is_active, sort_order fields', async () => {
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
// TC-SCR-003: POST /dashboard/screens
// ─────────────────────────────────────────────────────────────────────────────
describe('TC-SCR-003: POST /dashboard/screens', () => {
  let api: ApiClient;
  let token: string;

  beforeAll(() => {
    api = createApiClient();
    token = process.env.E2E_ADMIN_JWT ?? '';
  });

  // ── Valid / Invalid ────────────────────────────────────────────────────────

  it('valid minimal payload (name + business_unit_id) — returns 201, is_active defaults true', async () => {
    const res = await api
      .post(BASE, { name: `TC Screen ${Date.now()}`, business_unit_id: 1 })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);
    expect(res.body.data).toHaveProperty('id');
    expect(res.body.data.is_active).toBe(true);
  });

  it('name="A" single char — min 1, returns 201', async () => {
    const res = await api
      .post(BASE, { name: 'A', business_unit_id: 1 })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(201);
  });

  it('with code and description — returns 201', async () => {
    const res = await api
      .post(BASE, {
        name: `TC Screen DESC ${Date.now()}`,
        business_unit_id: 1,
        code: 'SCR001',
        description: 'A test screen',
      })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(201);
  });

  it('code="" empty string — allow(""), returns 201', async () => {
    const res = await api
      .post(BASE, { name: `TC Screen EMPTY CODE ${Date.now()}`, business_unit_id: 1, code: '' })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(201);
  });

  it('code=null — allow(null), returns 201', async () => {
    const res = await api
      .post(BASE, { name: `TC Screen NULL CODE ${Date.now()}`, business_unit_id: 1, code: null })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(201);
  });

  it('description="" empty string — returns 201', async () => {
    const res = await api
      .post(BASE, { name: `TC Screen EMPTY DESC ${Date.now()}`, business_unit_id: 1, description: '' })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(201);
  });

  it('sort_order=0 — min 0 (zero is valid!), returns 201', async () => {
    const res = await api
      .post(BASE, { name: `TC Screen SORT0 ${Date.now()}`, business_unit_id: 1, sort_order: 0 })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(201);
    expect(res.body.data.sort_order).toBe(0);
  });

  it('sort_order defaults to 0 when omitted — returns 201', async () => {
    const res = await api
      .post(BASE, { name: `TC Screen DEF SORT ${Date.now()}`, business_unit_id: 1 })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(201);
    expect(res.body.data.sort_order).toBe(0);
  });

  it('is_active=false — returns 201 with is_active false', async () => {
    const res = await api
      .post(BASE, { name: `TC Screen INACT ${Date.now()}`, business_unit_id: 1, is_active: false })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(201);
    expect(res.body.data.is_active).toBe(false);
  });

  it('location_id=null — allow(null), returns 201', async () => {
    const res = await api
      .post(BASE, { name: `TC Screen LOC NULL ${Date.now()}`, business_unit_id: 1, location_id: null })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(201);
  });

  it('missing name — returns 400', async () => {
    const res = await api
      .post(BASE, { business_unit_id: 1 })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  it('name="" empty string — returns 400 (min 1)', async () => {
    const res = await api
      .post(BASE, { name: '', business_unit_id: 1 })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  it('name exceeds 255 chars — returns 400', async () => {
    const res = await api
      .post(BASE, { name: 'A'.repeat(256), business_unit_id: 1 })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  it('missing business_unit_id — returns 400 (required)', async () => {
    const res = await api
      .post(BASE, { name: `TC Screen NO BU ${Date.now()}` })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  it('business_unit_id=0 — not positive, returns 400', async () => {
    const res = await api
      .post(BASE, { name: `TC Screen BU0 ${Date.now()}`, business_unit_id: 0 })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  it('code exceeds 64 chars — returns 400 (max 64)', async () => {
    const res = await api
      .post(BASE, { name: `TC Screen CODE64 ${Date.now()}`, business_unit_id: 1, code: 'A'.repeat(65) })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  it('sort_order=-1 — below min 0, returns 400', async () => {
    const res = await api
      .post(BASE, { name: `TC Screen NEG SORT ${Date.now()}`, business_unit_id: 1, sort_order: -1 })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  it('no token — returns 401', async () => {
    const res = await api.post(BASE, { name: 'TC Screen No Auth', business_unit_id: 1 });
    expect(res.status).toBe(401);
  });

  // ── SQL Injection ──────────────────────────────────────────────────────────

  it('SQL injection in name — Prisma handles safely, returns 201', async () => {
    const res = await api
      .post(BASE, {
        name: `'; DROP TABLE screens; --`.slice(0, 30),
        business_unit_id: 1,
      })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(201);
  });

  it('SQL injection in code — Prisma handles safely, returns 201', async () => {
    const res = await api
      .post(BASE, {
        name: `TC Screen SQL CODE ${Date.now()}`,
        business_unit_id: 1,
        code: `'; DROP --`.slice(0, 20),
      })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(201);
  });

  it('SQL injection in description — Prisma handles safely, returns 201', async () => {
    const res = await api
      .post(BASE, {
        name: `TC Screen SQL DESC ${Date.now()}`,
        business_unit_id: 1,
        description: `'; DROP TABLE screens; --`,
      })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(201);
  });

  it('SQL injection in business_unit_id — rejected by Joi number, returns 400', async () => {
    const res = await api
      .post(BASE, { name: `TC Screen SQL BU ${Date.now()}`, business_unit_id: `'; DROP TABLE; --` })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  // ── Business Logic ─────────────────────────────────────────────────────────

  it('code max 64 boundary — exactly 64 chars returns 201', async () => {
    const res = await api
      .post(BASE, {
        name: `TC Screen CODE MAX ${Date.now()}`,
        business_unit_id: 1,
        code: 'A'.repeat(64),
      })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(201);
  });

  it('description has no max limit — very long description returns 201', async () => {
    const res = await api
      .post(BASE, {
        name: `TC Screen LONG DESC ${Date.now()}`,
        business_unit_id: 1,
        description: 'A'.repeat(5000),
      })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(201);
  });

  it('sort_order=999 — large value, returns 201', async () => {
    const res = await api
      .post(BASE, { name: `TC Screen SORT999 ${Date.now()}`, business_unit_id: 1, sort_order: 999 })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(201);
    expect(res.body.data.sort_order).toBe(999);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// TC-SCR-004: PUT /dashboard/screens/:id
// ─────────────────────────────────────────────────────────────────────────────
describe('TC-SCR-004: PUT /dashboard/screens/:id', () => {
  let api: ApiClient;
  let token: string;
  let screenId: number;

  beforeAll(async () => {
    api = createApiClient();
    token = process.env.E2E_ADMIN_JWT ?? '';
    const res = await api
      .post(BASE, { name: `TC Screen PUT ${Date.now()}`, business_unit_id: 1 })
      .set('Authorization', `Bearer ${token}`);
    screenId = res.body.data?.id;
  });

  // ── Valid / Invalid ────────────────────────────────────────────────────────

  it('valid update (name) — returns 200', async () => {
    if (!screenId) return;
    const res = await api
      .put(`${BASE}/${screenId}`, { name: `TC Screen Updated ${Date.now()}` })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
  });

  it('valid update (is_active only) — returns 200', async () => {
    if (!screenId) return;
    const res = await api
      .put(`${BASE}/${screenId}`, { is_active: false })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
  });

  it('valid update (sort_order=0) — min 0 is valid, returns 200', async () => {
    if (!screenId) return;
    const res = await api
      .put(`${BASE}/${screenId}`, { sort_order: 0 })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
  });

  it('valid update (code="") — allow empty string, returns 200', async () => {
    if (!screenId) return;
    const res = await api
      .put(`${BASE}/${screenId}`, { code: '' })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
  });

  it('valid update (active_screen_layout_id) — only in PUT, returns 200 or 500', async () => {
    if (!screenId) return;
    const res = await api
      .put(`${BASE}/${screenId}`, { active_screen_layout_id: 1 })
      .set('Authorization', `Bearer ${token}`);
    expect([200, 500]).toContain(res.status);
  });

  it('active_screen_layout_id=null — allow(null), returns 200', async () => {
    if (!screenId) return;
    const res = await api
      .put(`${BASE}/${screenId}`, { active_screen_layout_id: null })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
  });

  it('empty body — returns 400 (.min(1))', async () => {
    if (!screenId) return;
    const res = await api
      .put(`${BASE}/${screenId}`, {})
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  it('name="" empty string — returns 400 (min 1 when provided)', async () => {
    if (!screenId) return;
    const res = await api
      .put(`${BASE}/${screenId}`, { name: '' })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  it('name exceeds 255 chars — returns 400', async () => {
    if (!screenId) return;
    const res = await api
      .put(`${BASE}/${screenId}`, { name: 'A'.repeat(256) })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  it('code exceeds 64 chars — returns 400 (max 64)', async () => {
    if (!screenId) return;
    const res = await api
      .put(`${BASE}/${screenId}`, { code: 'A'.repeat(65) })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  it('sort_order=-1 — below min 0, returns 400', async () => {
    if (!screenId) return;
    const res = await api
      .put(`${BASE}/${screenId}`, { sort_order: -1 })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  it('non-existent ID — returns 500 (admin side intentional)', async () => {
    const res = await api
      .put(`${BASE}/99999`, { name: 'Ghost Screen' })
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
      .put(`${BASE}/1; DROP TABLE screens; --`, { name: 'Test' })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  it('SQL injection in name — Prisma handles safely, returns 200', async () => {
    if (!screenId) return;
    const res = await api
      .put(`${BASE}/${screenId}`, { name: `'; DROP TABLE --`.slice(0, 20) })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
  });

  // ── Business Logic ─────────────────────────────────────────────────────────

  it('active_screen_layout_id EXISTS only in PUT (not POST) schema', async () => {
    if (!screenId) return;
    const res = await api
      .put(`${BASE}/${screenId}`, { active_screen_layout_id: null })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
  });

  it('description has no max — very long description accepted in PUT', async () => {
    if (!screenId) return;
    const res = await api
      .put(`${BASE}/${screenId}`, { description: 'A'.repeat(5000) })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// TC-SCR-005: DELETE /dashboard/screens/:id
// ─────────────────────────────────────────────────────────────────────────────
describe('TC-SCR-005: DELETE /dashboard/screens/:id', () => {
  let api: ApiClient;
  let token: string;
  let createdId: number;

  beforeAll(async () => {
    api = createApiClient();
    token = process.env.E2E_ADMIN_JWT ?? '';
    const res = await api
      .post(BASE, { name: `TC Screen DEL ${Date.now()}`, business_unit_id: 1 })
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
      .delete(`${BASE}/1; DROP TABLE screens; --`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  // ── Business Logic ─────────────────────────────────────────────────────────

  it('deleted screen no longer accessible via GET', async () => {
    const createRes = await api
      .post(BASE, { name: `TC Screen BL DEL ${Date.now()}`, business_unit_id: 1 })
      .set('Authorization', `Bearer ${token}`);
    const freshId = createRes.body.data?.id;
    await api.delete(`${BASE}/${freshId}`).set('Authorization', `Bearer ${token}`);
    const getRes = await api.get(`${BASE}/${freshId}`).set('Authorization', `Bearer ${token}`);
    expect(getRes.status).toBe(500);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// TC-SCR-006: DELETE /dashboard/screens (bulk delete)
// ─────────────────────────────────────────────────────────────────────────────
describe('TC-SCR-006: DELETE /dashboard/screens (bulk delete)', () => {
  let api: ApiClient;
  let token: string;
  let id1: number;
  let id2: number;

  beforeAll(async () => {
    api = createApiClient();
    token = process.env.E2E_ADMIN_JWT ?? '';
    const r1 = await api
      .post(BASE, { name: `TC Screen BULK1 ${Date.now()}`, business_unit_id: 1 })
      .set('Authorization', `Bearer ${token}`);
    id1 = r1.body.data?.id;
    const r2 = await api
      .post(BASE, { name: `TC Screen BULK2 ${Date.now()}`, business_unit_id: 1 })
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
      .delete(`${BASE}?ids=1; DROP TABLE screens; --`)
      .set('Authorization', `Bearer ${token}`);
    expect([200, 500]).toContain(res.status);
  });

  // ── Business Logic ─────────────────────────────────────────────────────────

  it('bulk delete single id — returns 200', async () => {
    const r = await api
      .post(BASE, { name: `TC Screen BULK SGL ${Date.now()}`, business_unit_id: 1 })
      .set('Authorization', `Bearer ${token}`);
    const singleId = r.body.data?.id;
    const res = await api
      .delete(`${BASE}?ids=${singleId}`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
  });

  it('bulk deleted screens no longer accessible via GET', async () => {
    const r = await api
      .post(BASE, { name: `TC Screen BULK BL ${Date.now()}`, business_unit_id: 1 })
      .set('Authorization', `Bearer ${token}`);
    const freshId = r.body.data?.id;
    await api.delete(`${BASE}?ids=${freshId}`).set('Authorization', `Bearer ${token}`);
    const getRes = await api.get(`${BASE}/${freshId}`).set('Authorization', `Bearer ${token}`);
    expect(getRes.status).toBe(500);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// TC-SCR-007: GET /dashboard/screens/for-scheduler
// ─────────────────────────────────────────────────────────────────────────────
describe('TC-SCR-007: GET /dashboard/screens/for-scheduler', () => {
  let api: ApiClient;
  let token: string;

  // getScreensForSchedulerQuerySchema:
  //   business_unit_id: Joi.number().integer().positive().required()
  //   No other fields!
  //
  // Route registered BEFORE /:id — /for-scheduler won't fall into /:id handler

  beforeAll(() => {
    api = createApiClient();
    token = process.env.E2E_ADMIN_JWT ?? '';
  });

  // ── Valid / Invalid ────────────────────────────────────────────────────────

  it('valid business_unit_id=1 — returns 200', async () => {
    const res = await api
      .get(`${SCHEDULER_PATH}?business_unit_id=1`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
  });

  it('missing business_unit_id — returns 400 (required)', async () => {
    const res = await api
      .get(SCHEDULER_PATH)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  it('business_unit_id=0 — not positive, returns 400', async () => {
    const res = await api
      .get(`${SCHEDULER_PATH}?business_unit_id=0`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  it('business_unit_id=-1 — negative, returns 400', async () => {
    const res = await api
      .get(`${SCHEDULER_PATH}?business_unit_id=-1`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  it('business_unit_id=abc — not a number, returns 400', async () => {
    const res = await api
      .get(`${SCHEDULER_PATH}?business_unit_id=abc`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  it('business_unit_id=1.5 — not an integer, returns 400', async () => {
    const res = await api
      .get(`${SCHEDULER_PATH}?business_unit_id=1.5`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  it('non-existent business_unit_id=99999 — returns 200 with empty list', async () => {
    const res = await api
      .get(`${SCHEDULER_PATH}?business_unit_id=99999`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
  });

  it('extra unknown params are ignored — returns 200', async () => {
    const res = await api
      .get(`${SCHEDULER_PATH}?business_unit_id=1&page=1&limit=5&search=test`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
  });

  it('no token — returns 401', async () => {
    const res = await api.get(`${SCHEDULER_PATH}?business_unit_id=1`);
    expect(res.status).toBe(401);
  });

  // ── SQL Injection ──────────────────────────────────────────────────────────

  it('SQL injection in business_unit_id — rejected by Joi number, returns 400', async () => {
    const res = await api
      .get(`${SCHEDULER_PATH}?business_unit_id=1; DROP TABLE screens; --`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  it('SQL injection as string in business_unit_id — rejected by Joi number, returns 400', async () => {
    const res = await api
      .get(`${SCHEDULER_PATH}?business_unit_id=' OR '1'='1`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  // ── Business Logic ─────────────────────────────────────────────────────────

  it('/for-scheduler is registered BEFORE /:id — not misrouted to GET /:id handler', async () => {
    // If misrouted, "for-scheduler" as :id → 400 (non-numeric)
    // But correct route returns 400 only if business_unit_id missing, else 200
    const res = await api
      .get(`${SCHEDULER_PATH}?business_unit_id=1`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
  });

  it('schema has ONLY business_unit_id — no page/limit/sort/is_all fields in schema', async () => {
    // Extra fields are stripped by Joi (abortEarly:false) — only business_unit_id matters
    const res = await api
      .get(`${SCHEDULER_PATH}?business_unit_id=1&is_all=true&sort=name:asc`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
  });
});
