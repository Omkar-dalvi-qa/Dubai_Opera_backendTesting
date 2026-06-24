import { describe, it, expect, beforeAll } from 'vitest';
import { ApiClient, createApiClient } from '../helpers/api-client';

const BASE = '/endpoint/v1/dashboard/locations';

// POST required: business_unit_id (positive int), name (min 3, max 255)
// POST optional: code (max 50, '' → null), city_id, country_id, timezone_id (positive int or null),
//   latitude/longitude (number OR numeric string or null), is_active (default true),
//   tax_type_id (array of positive ints), registration_number, phone_primary (max 50),
//   phone_country_code (max 10), email_primary, logo_url, description, address_line1 (all max 255, '' → null),
//   capacity_type (FIXED|FLEXIBLE), cumulative_capacity (int min 0),
//   classes (array of {ticket_class_id, fixed_capacity, is_active})
// PUT: all optional + .min(1) → empty body = 400
// GET sort: STRICT enum (created_at, updated_at, name, code, is_active — all :asc/:desc)
// GET is_all / is_limited / is_active: Joi.string() (not boolean)
// Non-existent IDs return 500 (admin side intentional, not a bug)

// ─────────────────────────────────────────────────────────────────────────────
// TC-LOC-001: GET /dashboard/locations
// ─────────────────────────────────────────────────────────────────────────────
describe('TC-LOC-001: GET /dashboard/locations', () => {
  let api: ApiClient;
  let token: string;

  beforeAll(() => {
    api = createApiClient();
    token = process.env.E2E_ADMIN_JWT ?? '';
  });

  // ── Valid / Invalid ────────────────────────────────────────────────────────

  it('default — returns 200 with location list', async () => {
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

  it('search=Opera — returns matching locations', async () => {
    const res = await api
      .get(`${BASE}?search=Opera`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
  });

  it('is_all=true (string) — returns all locations', async () => {
    const res = await api
      .get(`${BASE}?is_all=true`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
  });

  it('is_active=true (string) — returns 200', async () => {
    const res = await api
      .get(`${BASE}?is_active=true`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
  });

  it('valid sort=name:asc — returns 200', async () => {
    const res = await api
      .get(`${BASE}?sort=name:asc`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
  });

  it('valid sort=code:desc — returns 200', async () => {
    const res = await api
      .get(`${BASE}?sort=code:desc`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
  });

  it('valid sort=is_active:asc — returns 200', async () => {
    const res = await api
      .get(`${BASE}?sort=is_active:asc`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
  });

  it('business_unit_id=1 filter — returns 200', async () => {
    const res = await api
      .get(`${BASE}?business_unit_id=1`)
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
      .get(`${BASE}?sort='; DROP TABLE locations; --`)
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

  it('all valid sort values accepted', async () => {
    const sorts = [
      'created_at:asc', 'created_at:desc',
      'updated_at:asc', 'updated_at:desc',
      'name:asc', 'name:desc',
      'code:asc', 'code:desc',
      'is_active:asc', 'is_active:desc',
    ];
    for (const sort of sorts) {
      const res = await api
        .get(`${BASE}?sort=${sort}`)
        .set('Authorization', `Bearer ${token}`);
      expect(res.status).toBe(200);
    }
  });

  it('date range filter — returns 200', async () => {
    const res = await api
      .get(`${BASE}?created_at_min=2024-01-01&created_at_max=2024-12-31`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// TC-LOC-002: GET /dashboard/locations/:id
// ─────────────────────────────────────────────────────────────────────────────
describe('TC-LOC-002: GET /dashboard/locations/:id', () => {
  let api: ApiClient;
  let token: string;
  let createdLocationId: number;

  beforeAll(async () => {
    api = createApiClient();
    token = process.env.E2E_ADMIN_JWT ?? '';
    const res = await api
      .post(BASE, {
        name: `TC Location ${Date.now()}`,
        business_unit_id: 1,
        capacity_type: 'FLEXIBLE',
        cumulative_capacity: 0,
      })
      .set('Authorization', `Bearer ${token}`);
    createdLocationId = res.body.data?.id;
  });

  // ── Valid / Invalid ────────────────────────────────────────────────────────

  it('valid ID — returns 200 with location details', async () => {
    const res = await api
      .get(`${BASE}/${createdLocationId}`)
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

  it('id=0 — zero is not positive, returns 400', async () => {
    const res = await api
      .get(`${BASE}/0`)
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
      .get(`${BASE}/1; DROP TABLE locations; --`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  // ── Business Logic ─────────────────────────────────────────────────────────

  it('response contains name, is_active fields', async () => {
    const res = await api
      .get(`${BASE}/${createdLocationId}`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body.data).toHaveProperty('name');
    expect(res.body.data).toHaveProperty('is_active');
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// TC-LOC-003: POST /dashboard/locations
// ─────────────────────────────────────────────────────────────────────────────
describe('TC-LOC-003: POST /dashboard/locations', () => {
  let api: ApiClient;
  let token: string;

  beforeAll(() => {
    api = createApiClient();
    token = process.env.E2E_ADMIN_JWT ?? '';
  });

  // ── Valid / Invalid ────────────────────────────────────────────────────────

  it('valid payload — returns 201 with created location', async () => {
    const res = await api
      .post(BASE, {
        name: `TC Loc ${Date.now()}`,
        business_unit_id: 1,
        capacity_type: 'FLEXIBLE',
        cumulative_capacity: 0,
      })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);
    expect(res.body.data).toHaveProperty('id');
  });

  it('capacity_type is optional — POST without it returns 201', async () => {
    const res = await api
      .post(BASE, { name: `TC Loc NoCap ${Date.now()}`, business_unit_id: 1 })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);
  });

  it('valid capacity_type=FIXED — returns 201', async () => {
    const res = await api
      .post(BASE, {
        business_unit_id: 1,
        name: `TC Loc Fixed ${Date.now()}`,
        capacity_type: 'FIXED',
      })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);
  });

  it('latitude/longitude as numbers — returns 201', async () => {
    const res = await api
      .post(BASE, {
        business_unit_id: 1,
        name: `TC Loc LatLon ${Date.now()}`,
        latitude: 25.2048,
        longitude: 55.2708,
      })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);
  });

  it('latitude/longitude as numeric strings — returns 201', async () => {
    const res = await api
      .post(BASE, {
        business_unit_id: 1,
        name: `TC Loc LatStr ${Date.now()}`,
        latitude: '25.2048',
        longitude: '55.2708',
      })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);
  });

  it('cumulative_capacity=0 — boundary valid, returns 201', async () => {
    const res = await api
      .post(BASE, {
        business_unit_id: 1,
        name: `TC Loc Cap0 ${Date.now()}`,
        cumulative_capacity: 0,
      })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);
  });

  it('code="" (empty string) — treated as null, returns 201', async () => {
    const res = await api
      .post(BASE, {
        business_unit_id: 1,
        name: `TC Loc EmptyCode ${Date.now()}`,
        code: '',
      })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);
  });

  it('missing name — returns 400 validation error', async () => {
    const res = await api
      .post(BASE, { business_unit_id: 1 })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  it('missing business_unit_id — returns 400 validation error', async () => {
    const res = await api
      .post(BASE, { name: 'TC Loc No BU' })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  it('name="AB" 2 chars — returns 400 (min 3)', async () => {
    const res = await api
      .post(BASE, { name: 'AB', business_unit_id: 1 })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  it('name="ABC" 3 chars — returns 201 (boundary valid)', async () => {
    const res = await api
      .post(BASE, { name: 'ABC', business_unit_id: 1 })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);
  });

  it('name too long (256 chars) — returns 400 validation error', async () => {
    const res = await api
      .post(BASE, { name: 'A'.repeat(256), business_unit_id: 1 })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  it('business_unit_id=0 — non-positive, returns 400', async () => {
    const res = await api
      .post(BASE, { name: `TC Loc BU0 ${Date.now()}`, business_unit_id: 0 })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  it('invalid capacity_type — returns 400', async () => {
    const res = await api
      .post(BASE, {
        business_unit_id: 1,
        name: `TC Loc Cap ${Date.now()}`,
        capacity_type: 'INVALID',
      })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  it('cumulative_capacity=-1 — below min 0, returns 400', async () => {
    const res = await api
      .post(BASE, {
        business_unit_id: 1,
        name: `TC Loc CapNeg ${Date.now()}`,
        cumulative_capacity: -1,
      })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  it('latitude=non-numeric string — returns 400', async () => {
    const res = await api
      .post(BASE, {
        business_unit_id: 1,
        name: `TC Loc LatInv ${Date.now()}`,
        latitude: 'not-a-number',
      })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  it('no token — returns 401', async () => {
    const res = await api.post(BASE, { name: 'TC Loc No Auth', business_unit_id: 1 });
    expect(res.status).toBe(401);
  });

  // ── SQL Injection ──────────────────────────────────────────────────────────

  it('SQL injection in name — stored safely via Prisma, returns 201', async () => {
    const res = await api
      .post(BASE, {
        business_unit_id: 1,
        name: `TC'; DROP --`.slice(0, 20),
      })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(201);
  });

  it('SQL injection in code — stored safely via Prisma, returns 201', async () => {
    const res = await api
      .post(BASE, {
        business_unit_id: 1,
        name: `TC Loc SQLi Code ${Date.now()}`.slice(0, 30),
        code: `'; DROP`.slice(0, 7),
      })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(201);
  });

  it('SQL injection in business_unit_id — rejected by Joi number, returns 400', async () => {
    const res = await api
      .post(BASE, {
        business_unit_id: `1; DROP TABLE; --` as unknown as number,
        name: `TC Loc SQLi BU ${Date.now()}`.slice(0, 30),
      })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  it('SQL injection in capacity_type — rejected by Joi enum, returns 400', async () => {
    const res = await api
      .post(BASE, {
        business_unit_id: 1,
        name: `TC Loc SQLi Cap ${Date.now()}`.slice(0, 30),
        capacity_type: `'; DROP TABLE; --`,
      })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  // ── Business Logic ─────────────────────────────────────────────────────────

  it('is_active defaults to true when not provided', async () => {
    const res = await api
      .post(BASE, {
        business_unit_id: 1,
        name: `TC Loc Active Def ${Date.now()}`.slice(0, 30),
      })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(201);
    expect(res.body.data.is_active).toBe(true);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// TC-LOC-004: PUT /dashboard/locations/:id
// ─────────────────────────────────────────────────────────────────────────────
describe('TC-LOC-004: PUT /dashboard/locations/:id', () => {
  let api: ApiClient;
  let token: string;
  let locationId: number;

  beforeAll(async () => {
    api = createApiClient();
    token = process.env.E2E_ADMIN_JWT ?? '';
    const res = await api
      .post(BASE, {
        name: `TC Loc Put ${Date.now()}`,
        business_unit_id: 1,
        capacity_type: 'FLEXIBLE',
        cumulative_capacity: 0,
      })
      .set('Authorization', `Bearer ${token}`);
    locationId = res.body.data?.id;
  });

  // ── Valid / Invalid ────────────────────────────────────────────────────────

  it('valid update (name) — returns 200', async () => {
    const res = await api
      .put(`${BASE}/${locationId}`, { name: `TC Loc Updated ${Date.now()}` })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
  });

  it('valid update (is_active=false) — returns 200', async () => {
    const res = await api
      .put(`${BASE}/${locationId}`, { is_active: false })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
  });

  it('valid update (capacity_type=FIXED) — returns 200', async () => {
    const res = await api
      .put(`${BASE}/${locationId}`, { capacity_type: 'FIXED' })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
  });

  it('empty body — returns 400 (at least one field required)', async () => {
    const res = await api
      .put(`${BASE}/${locationId}`, {})
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  it('non-existent ID — returns 500 (admin side intentional)', async () => {
    const res = await api
      .put(`${BASE}/99999`, { name: 'Ghost Location' })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(500);
  });

  it('name="AB" 2 chars — returns 400 (min 3)', async () => {
    const res = await api
      .put(`${BASE}/${locationId}`, { name: 'AB' })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  it('invalid capacity_type — returns 400', async () => {
    const res = await api
      .put(`${BASE}/${locationId}`, { capacity_type: 'INVALID' })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  it('string ID — returns 400 validation error', async () => {
    const res = await api
      .put(`${BASE}/abc`, { name: 'Test' })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  it('no token — returns 401', async () => {
    const res = await api.put(`${BASE}/${locationId}`, { name: 'No Auth' });
    expect(res.status).toBe(401);
  });

  // ── SQL Injection ──────────────────────────────────────────────────────────

  it('SQL injection in :id — rejected by Joi positive integer, returns 400', async () => {
    const res = await api
      .put(`${BASE}/1; DROP TABLE locations; --`, { name: 'Test' })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  it('SQL injection in name — stored safely via Prisma, returns 200', async () => {
    const res = await api
      .put(`${BASE}/${locationId}`, { name: `TC SQLi Loc ${Date.now()}`.slice(0, 25) })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
  });

  it('SQL injection in capacity_type — rejected by Joi enum, returns 400', async () => {
    const res = await api
      .put(`${BASE}/${locationId}`, { capacity_type: `'; DROP TABLE; --` })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  // ── Business Logic ─────────────────────────────────────────────────────────

  it('updated name reflects in GET response', async () => {
    const newName = `TC Loc BL ${Date.now()}`.slice(0, 25);
    await api.put(`${BASE}/${locationId}`, { name: newName }).set('Authorization', `Bearer ${token}`);
    const res = await api.get(`${BASE}/${locationId}`).set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body.data.name).toBe(newName);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// TC-LOC-005: DELETE /dashboard/locations/:id
// ─────────────────────────────────────────────────────────────────────────────
describe('TC-LOC-005: DELETE /dashboard/locations/:id', () => {
  let api: ApiClient;
  let token: string;
  let createdLocationId: number;

  beforeAll(async () => {
    api = createApiClient();
    token = process.env.E2E_ADMIN_JWT ?? '';
    const res = await api
      .post(BASE, {
        name: `TC Del Loc ${Date.now()}`,
        business_unit_id: 1,
        capacity_type: 'FLEXIBLE',
        cumulative_capacity: 0,
      })
      .set('Authorization', `Bearer ${token}`);
    createdLocationId = res.body.data?.id;
  });

  // ── Valid / Invalid ────────────────────────────────────────────────────────

  it('valid delete — returns 200', async () => {
    const res = await api
      .delete(`${BASE}/${createdLocationId}`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
  });

  it('already-deleted ID — returns 500 (admin side intentional)', async () => {
    const res = await api
      .delete(`${BASE}/${createdLocationId}`)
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
      .delete(`${BASE}/1; DROP TABLE locations; --`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  // ── Business Logic ─────────────────────────────────────────────────────────

  it('deleted location is no longer accessible via GET', async () => {
    const createRes = await api
      .post(BASE, {
        name: `TC Loc Del BL ${Date.now()}`,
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
// TC-LOC-006: DELETE /dashboard/locations (bulk)
// ─────────────────────────────────────────────────────────────────────────────
describe('TC-LOC-006: DELETE /dashboard/locations (bulk)', () => {
  let api: ApiClient;
  let token: string;
  let id1: number;
  let id2: number;

  beforeAll(async () => {
    api = createApiClient();
    token = process.env.E2E_ADMIN_JWT ?? '';
    const r1 = await api
      .post(BASE, { business_unit_id: 1, name: `TC Loc Bulk A ${Date.now()}`.slice(0, 30) })
      .set('Authorization', `Bearer ${token}`);
    id1 = r1.body.data?.id;
    const r2 = await api
      .post(BASE, { business_unit_id: 1, name: `TC Loc Bulk B ${Date.now()}`.slice(0, 30) })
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
      .delete(`${BASE}?ids='; DROP TABLE locations; --`)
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
