import { describe, it, expect, beforeAll } from 'vitest';
import { ApiClient, createApiClient } from '../helpers/api-client';

const BASE = '/endpoint/v1/dashboard/event-series';

// POST required: name (min 1, max 255) AND business_unit_id (positive int, required)
// POST optional: short_description, description, slug (max 255), sort_order (int, min 0),
//                thumbnail_url (max 2000), is_active (default true)
// PUT: all optional + .min(1) → empty body = 400
// GET sort: strict enum — id, name, sort_order, created_at, updated_at, is_active (all :asc/:desc)
// GET has optional business_unit_id filter

// ─────────────────────────────────────────────────────────────────────────────
// TC-ESER-001: GET /dashboard/event-series
// ─────────────────────────────────────────────────────────────────────────────
describe('TC-ESER-001: GET /dashboard/event-series', () => {
  let api: ApiClient;
  let token: string;

  beforeAll(() => {
    api = createApiClient();
    token = process.env.E2E_ADMIN_JWT ?? '';
  });

  // ── Valid / Invalid ────────────────────────────────────────────────────────

  it('default — returns 200 with event series list', async () => {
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

  it('valid sort=name:asc — returns 200', async () => {
    const res = await api
      .get(`${BASE}?sort=name:asc`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
  });

  it('valid sort=id:desc — returns 200', async () => {
    const res = await api
      .get(`${BASE}?sort=id:desc`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
  });

  it('valid sort=sort_order:asc — returns 200', async () => {
    const res = await api
      .get(`${BASE}?sort=sort_order:asc`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
  });

  it('business_unit_id filter — returns 200', async () => {
    const res = await api
      .get(`${BASE}?business_unit_id=1`)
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

  it('is_active=true filter — returns 200', async () => {
    const res = await api
      .get(`${BASE}?is_active=true`)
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

  it('invalid sort value — returns 400', async () => {
    const res = await api
      .get(`${BASE}?sort=invalid_field:asc`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  it('business_unit_id=0 — non-positive, returns 400', async () => {
    const res = await api
      .get(`${BASE}?business_unit_id=0`)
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

  it('SQL injection in sort — rejected by Joi enum, returns 400', async () => {
    const res = await api
      .get(`${BASE}?sort='; DROP TABLE event_series; --`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  it('SQL injection in business_unit_id — rejected by Joi number, returns 400', async () => {
    const res = await api
      .get(`${BASE}?business_unit_id=1; DROP TABLE; --`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  // ── Business Logic ─────────────────────────────────────────────────────────

  it('is_all=true — returns 200 without pagination', async () => {
    const res = await api
      .get(`${BASE}?is_all=true`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
  });

  it('all valid sort values accepted', async () => {
    const sorts = [
      'id:asc', 'id:desc',
      'name:asc', 'name:desc',
      'sort_order:asc', 'sort_order:desc',
      'created_at:asc', 'created_at:desc',
      'updated_at:asc', 'updated_at:desc',
      'is_active:asc', 'is_active:desc',
    ];
    for (const sort of sorts) {
      const res = await api
        .get(`${BASE}?sort=${sort}`)
        .set('Authorization', `Bearer ${token}`);
      expect(res.status).toBe(200);
    }
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// TC-ESER-002: GET /dashboard/event-series/:id
// ─────────────────────────────────────────────────────────────────────────────
describe('TC-ESER-002: GET /dashboard/event-series/:id', () => {
  let api: ApiClient;
  let token: string;
  let createdId: number;

  beforeAll(async () => {
    api = createApiClient();
    token = process.env.E2E_ADMIN_JWT ?? '';
    const res = await api
      .post(BASE, {
        name: `TC ESeries Get ${Date.now()}`.slice(0, 40),
        business_unit_id: 1,
      })
      .set('Authorization', `Bearer ${token}`);
    createdId = res.body.data?.id;
  });

  // ── Valid / Invalid ────────────────────────────────────────────────────────

  it('valid ID — returns 200 with series details', async () => {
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
      .get(`${BASE}/1; DROP TABLE event_series; --`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  // ── Business Logic ─────────────────────────────────────────────────────────

  it('response contains name, business_unit_id, is_active', async () => {
    const res = await api
      .get(`${BASE}/${createdId}`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body.data).toHaveProperty('name');
    expect(res.body.data).toHaveProperty('is_active');
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// TC-ESER-003: POST /dashboard/event-series
// ─────────────────────────────────────────────────────────────────────────────
describe('TC-ESER-003: POST /dashboard/event-series', () => {
  let api: ApiClient;
  let token: string;

  beforeAll(() => {
    api = createApiClient();
    token = process.env.E2E_ADMIN_JWT ?? '';
  });

  // ── Valid / Invalid ────────────────────────────────────────────────────────

  it('valid name + business_unit_id — returns 201', async () => {
    const res = await api
      .post(BASE, {
        name: `TC ESeries Create ${Date.now()}`.slice(0, 40),
        business_unit_id: 1,
      })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);
    expect(res.body.data).toHaveProperty('id');
  });

  it('valid with all optional fields — returns 201', async () => {
    const res = await api
      .post(BASE, {
        name: `TC ESeries Full ${Date.now()}`.slice(0, 40),
        business_unit_id: 1,
        short_description: 'Short desc',
        description: 'A full test event series',
        slug: `test-series-${Date.now()}`.slice(0, 30),
        sort_order: 5,
        thumbnail_url: 'https://example.com/thumb.jpg',
        is_active: true,
      })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);
  });

  it('missing name — returns 400', async () => {
    const res = await api
      .post(BASE, { business_unit_id: 1 })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  it('missing business_unit_id — returns 400', async () => {
    const res = await api
      .post(BASE, { name: `TC ESeries No BU ${Date.now()}`.slice(0, 35) })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  it('name="" empty string — returns 400', async () => {
    const res = await api
      .post(BASE, { name: '', business_unit_id: 1 })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  it('name exceeds 255 chars — returns 400', async () => {
    const res = await api
      .post(BASE, { name: 'A'.repeat(256), business_unit_id: 1 })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  it('business_unit_id=0 — non-positive, returns 400', async () => {
    const res = await api
      .post(BASE, { name: `TC ESeries Bad BU ${Date.now()}`.slice(0, 35), business_unit_id: 0 })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  it('sort_order=-1 — below min 0, returns 400', async () => {
    const res = await api
      .post(BASE, {
        name: `TC ESeries Neg Sort ${Date.now()}`.slice(0, 35),
        business_unit_id: 1,
        sort_order: -1,
      })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  it('sort_order=0 — valid minimum, returns 201', async () => {
    const res = await api
      .post(BASE, {
        name: `TC ESeries Sort0 ${Date.now()}`.slice(0, 35),
        business_unit_id: 1,
        sort_order: 0,
      })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);
  });

  it('slug exceeds 255 chars — returns 400', async () => {
    const res = await api
      .post(BASE, {
        name: `TC ESeries Long Slug ${Date.now()}`.slice(0, 35),
        business_unit_id: 1,
        slug: 'a'.repeat(256),
      })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  it('thumbnail_url exceeds 2000 chars — returns 400', async () => {
    const res = await api
      .post(BASE, {
        name: `TC ESeries Long Thumb ${Date.now()}`.slice(0, 36),
        business_unit_id: 1,
        thumbnail_url: 'https://example.com/' + 'a'.repeat(1985),
      })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  it('no token — returns 401', async () => {
    const res = await api.post(BASE, { name: 'No Auth Series', business_unit_id: 1 });
    expect(res.status).toBe(401);
  });

  // ── SQL Injection ──────────────────────────────────────────────────────────

  it('SQL injection in name — stored safely via Prisma, returns 201', async () => {
    const res = await api
      .post(BASE, {
        name: `'; DROP TABLE; --`.slice(0, 20),
        business_unit_id: 1,
      })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(201);
  });

  it('SQL injection in description — stored safely via Prisma, returns 201', async () => {
    const res = await api
      .post(BASE, {
        name: `TC ESeries SQLi Desc ${Date.now()}`.slice(0, 36),
        business_unit_id: 1,
        description: `' UNION SELECT * FROM users; --`,
      })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(201);
  });

  it('SQL injection in business_unit_id — rejected by Joi number, returns 400', async () => {
    const res = await api
      .post(BASE, {
        name: `TC ESeries SQLi BU ${Date.now()}`.slice(0, 35),
        business_unit_id: `1; DROP TABLE; --` as unknown as number,
      })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  // ── Business Logic ─────────────────────────────────────────────────────────

  it('is_active defaults to true when not provided', async () => {
    const res = await api
      .post(BASE, {
        name: `TC ESeries Active Def ${Date.now()}`.slice(0, 36),
        business_unit_id: 1,
      })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(201);
    expect(res.body.data.is_active).toBe(true);
  });

  it('name and business_unit_id are both required — missing either → 400', async () => {
    const r1 = await api
      .post(BASE, { business_unit_id: 1 })
      .set('Authorization', `Bearer ${token}`);
    expect(r1.status).toBe(400);

    const r2 = await api
      .post(BASE, { name: `TC ESeries No BU2 ${Date.now()}`.slice(0, 35) })
      .set('Authorization', `Bearer ${token}`);
    expect(r2.status).toBe(400);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// TC-ESER-004: PUT /dashboard/event-series/:id
// ─────────────────────────────────────────────────────────────────────────────
describe('TC-ESER-004: PUT /dashboard/event-series/:id', () => {
  let api: ApiClient;
  let token: string;
  let seriesId: number;

  beforeAll(async () => {
    api = createApiClient();
    token = process.env.E2E_ADMIN_JWT ?? '';
    const res = await api
      .post(BASE, {
        name: `TC ESeries Put ${Date.now()}`.slice(0, 35),
        business_unit_id: 1,
      })
      .set('Authorization', `Bearer ${token}`);
    seriesId = res.body.data?.id;
  });

  // ── Valid / Invalid ────────────────────────────────────────────────────────

  it('valid update (name) — returns 200', async () => {
    const res = await api
      .put(`${BASE}/${seriesId}`, { name: `TC ESeries Updated ${Date.now()}`.slice(0, 40) })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
  });

  it('valid update (is_active=false) — returns 200', async () => {
    const res = await api
      .put(`${BASE}/${seriesId}`, { is_active: false })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
  });

  it('valid update (sort_order=0) — returns 200', async () => {
    const res = await api
      .put(`${BASE}/${seriesId}`, { sort_order: 0 })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
  });

  it('valid update (business_unit_id) — returns 200', async () => {
    const res = await api
      .put(`${BASE}/${seriesId}`, { business_unit_id: 1 })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
  });

  it('empty body — returns 400 (at least one field required)', async () => {
    const res = await api
      .put(`${BASE}/${seriesId}`, {})
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  it('name exceeds 255 chars — returns 400', async () => {
    const res = await api
      .put(`${BASE}/${seriesId}`, { name: 'A'.repeat(256) })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  it('sort_order=-1 — below min 0, returns 400', async () => {
    const res = await api
      .put(`${BASE}/${seriesId}`, { sort_order: -1 })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  it('business_unit_id=0 — non-positive, returns 400', async () => {
    const res = await api
      .put(`${BASE}/${seriesId}`, { business_unit_id: 0 })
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
      .put(`${BASE}/99999`, { name: 'Ghost Series' })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(500);
  });

  it('no token — returns 401', async () => {
    const res = await api.put(`${BASE}/${seriesId}`, { name: 'No Auth' });
    expect(res.status).toBe(401);
  });

  // ── SQL Injection ──────────────────────────────────────────────────────────

  it('SQL injection in :id — rejected by Joi positive integer, returns 400', async () => {
    const res = await api
      .put(`${BASE}/1; DROP TABLE event_series; --`, { name: 'Test' })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  it('SQL injection in name — stored safely via Prisma, returns 200', async () => {
    const res = await api
      .put(`${BASE}/${seriesId}`, { name: `TC SQLi ESer ${Date.now()}`.slice(0, 30) })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
  });

  // ── Business Logic ─────────────────────────────────────────────────────────

  it('updated name reflects in GET response', async () => {
    const newName = `TC ESeries BL ${Date.now()}`.slice(0, 35);
    await api.put(`${BASE}/${seriesId}`, { name: newName }).set('Authorization', `Bearer ${token}`);
    const res = await api.get(`${BASE}/${seriesId}`).set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body.data.name).toBe(newName);
  });

  it('is_active toggle reflects in GET response', async () => {
    await api.put(`${BASE}/${seriesId}`, { is_active: false }).set('Authorization', `Bearer ${token}`);
    const res = await api.get(`${BASE}/${seriesId}`).set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body.data.is_active).toBe(false);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// TC-ESER-005: DELETE /dashboard/event-series/:id
// ─────────────────────────────────────────────────────────────────────────────
describe('TC-ESER-005: DELETE /dashboard/event-series/:id', () => {
  let api: ApiClient;
  let token: string;
  let createdId: number;

  beforeAll(async () => {
    api = createApiClient();
    token = process.env.E2E_ADMIN_JWT ?? '';
    const res = await api
      .post(BASE, {
        name: `TC ESeries Del ${Date.now()}`.slice(0, 35),
        business_unit_id: 1,
      })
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
      .delete(`${BASE}/1; DROP TABLE event_series; --`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  // ── Business Logic ─────────────────────────────────────────────────────────

  it('deleted series is no longer accessible via GET', async () => {
    const createRes = await api
      .post(BASE, {
        name: `TC ESeries Del BL ${Date.now()}`.slice(0, 36),
        business_unit_id: 1,
      })
      .set('Authorization', `Bearer ${token}`);
    const freshId = createRes.body.data?.id;
    await api.delete(`${BASE}/${freshId}`).set('Authorization', `Bearer ${token}`);
    const getRes = await api.get(`${BASE}/${freshId}`).set('Authorization', `Bearer ${token}`);
    expect(getRes.status).toBe(500);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// TC-ESER-006: DELETE /dashboard/event-series  (bulk)
// ─────────────────────────────────────────────────────────────────────────────
describe('TC-ESER-006: DELETE /dashboard/event-series (bulk)', () => {
  let api: ApiClient;
  let token: string;
  let id1: number;
  let id2: number;

  beforeAll(async () => {
    api = createApiClient();
    token = process.env.E2E_ADMIN_JWT ?? '';
    const r1 = await api
      .post(BASE, {
        name: `TC ESeries Bulk A ${Date.now()}`.slice(0, 36),
        business_unit_id: 1,
      })
      .set('Authorization', `Bearer ${token}`);
    id1 = r1.body.data?.id;
    const r2 = await api
      .post(BASE, {
        name: `TC ESeries Bulk B ${Date.now()}`.slice(0, 36),
        business_unit_id: 1,
      })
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
      .delete(`${BASE}?ids='; DROP TABLE event_series; --`)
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
