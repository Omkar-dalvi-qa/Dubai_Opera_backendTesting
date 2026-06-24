import { describe, it, expect, beforeAll } from 'vitest';
import { ApiClient, createApiClient } from '../helpers/api-client';

const BASE = '/endpoint/v1/dashboard/addons';

// ─────────────────────────────────────────────────────────────────────────────
// TC-ADDON-001: GET /dashboard/addons
// ─────────────────────────────────────────────────────────────────────────────
// describe('TC-ADDON-001: GET /dashboard/addons', () => {
//   let api: ApiClient;
//   let token: string;

//   beforeAll(() => {
//     api = createApiClient();
//     token = process.env.E2E_ADMIN_JWT ?? '';
//   });

//   it('default — returns 200 with addon list', async () => {
//     const res = await api.get(BASE).set('Authorization', `Bearer ${token}`);
//     expect(res.status).toBe(200);
//     expect(res.body.success).toBe(true);
//     expect(res.body.data).toHaveProperty('data');
//     expect(Array.isArray(res.body.data.data)).toBe(true);
//   });

//   it('page=1&limit=2 — returns max 2 results', async () => {
//     const res = await api
//       .get(`${BASE}?page=1&limit=2`)
//       .set('Authorization', `Bearer ${token}`);
//     expect(res.status).toBe(200);
//     expect(res.body.data.data.length).toBeLessThanOrEqual(2);
//   });

//   it('addon_type=FNB — filters by addon type', async () => {
//     const res = await api
//       .get(`${BASE}?addon_type=FNB`)
//       .set('Authorization', `Bearer ${token}`);
//     expect(res.status).toBe(200);
//     expect(res.body.success).toBe(true);
//   });

//   it('product_type=EVENT — filters by product type', async () => {
//     const res = await api
//       .get(`${BASE}?product_type=EVENT`)
//       .set('Authorization', `Bearer ${token}`);
//     expect(res.status).toBe(200);
//     expect(res.body.success).toBe(true);
//   });

//   it('invalid addon_type — returns 400 validation error', async () => {
//     const res = await api
//       .get(`${BASE}?addon_type=INVALID`)
//       .set('Authorization', `Bearer ${token}`);
//     expect(res.status).toBe(400);
//     expect(res.body.success).toBe(false);
//   });

//   it('page=0 — below minimum, returns 400', async () => {
//     const res = await api
//       .get(`${BASE}?page=0`)
//       .set('Authorization', `Bearer ${token}`);
//     expect(res.status).toBe(400);
//     expect(res.body.success).toBe(false);
//   });

//   it('limit=101 — above maximum, returns 400', async () => {
//     const res = await api
//       .get(`${BASE}?limit=101`)
//       .set('Authorization', `Bearer ${token}`);
//     expect(res.status).toBe(400);
//     expect(res.body.success).toBe(false);
//   });

//   it('page=abc — string where number expected, returns 400', async () => {
//     const res = await api
//       .get(`${BASE}?page=abc`)
//       .set('Authorization', `Bearer ${token}`);
//     expect(res.status).toBe(400);
//     expect(res.body.success).toBe(false);
//   });

//   it('no token — returns 401', async () => {
//     const res = await api.get(BASE);
//     expect(res.status).toBe(401);
//   });

//   // SQL Injection — search param
//   it("SQL injection in search — server handles safely, returns 200", async () => {
//     const res = await api
//       .get(`${BASE}?search=' OR '1'='1`)
//       .set('Authorization', `Bearer ${token}`);
//     // Prisma uses parameterized queries — SQL is treated as plain text, not executed
//     expect(res.status).toBe(200);
//     expect(res.body.success).toBe(true);
//   });

//   it("SQL injection DROP TABLE in search — server handles safely, returns 200", async () => {
//     const res = await api
//       .get(`${BASE}?search='; DROP TABLE addons; --`)
//       .set('Authorization', `Bearer ${token}`);
//     expect(res.status).toBe(200);
//     expect(res.body.success).toBe(true);
//   });
// });

// ─────────────────────────────────────────────────────────────────────────────
// TC-ADDON-002: GET /dashboard/addons/:id
// ─────────────────────────────────────────────────────────────────────────────
describe('TC-ADDON-002: GET /dashboard/addons/:id', () => {
  let api: ApiClient;
  let token: string;
  let createdId: number;

  beforeAll(async () => {
    api = createApiClient();
    token = process.env.E2E_ADMIN_JWT ?? '';
    const res = await api
      .post(BASE, { name: `TC Addon Get ${Date.now()}`, product_type: 'EVENT' })
      .set('Authorization', `Bearer ${token}`);
    createdId = res.body.data?.id;
  });

  // ── Valid / Invalid ────────────────────────────────────────────────────────

  it('valid ID — returns 200 with addon details', async () => {
    const res = await api
      .get(`${BASE}/${createdId}`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data).toBeDefined();
    expect(res.body.data.id).toBe(createdId);
  });

  it('non-existent ID — returns 404 (bug: server returns 500)', async () => {
    const res = await api
      .get(`${BASE}/99999`)
      .set('Authorization', `Bearer ${token}`);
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
    const res = await api.get(`${BASE}/${createdId}`);
    expect(res.status).toBe(401);
  });

  // ── SQL Injection ──────────────────────────────────────────────────────────

  it('SQL injection in :id param — rejected by validator, returns 400', async () => {
    const res = await api
      .get(`${BASE}/1; DROP TABLE addons; --`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  it('SQL injection OR in :id param — rejected by validator, returns 400', async () => {
    const res = await api
      .get(`${BASE}/1 OR 1=1`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  // ── Business Logic ─────────────────────────────────────────────────────────

  it('response contains name and product_type fields', async () => {
    const res = await api
      .get(`${BASE}/${createdId}`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body.data).toHaveProperty('name');
    expect(res.body.data).toHaveProperty('product_type');
  });

  it('response contains is_active field', async () => {
    const res = await api
      .get(`${BASE}/${createdId}`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body.data).toHaveProperty('is_active');
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// TC-ADDON-003: POST /dashboard/addons
// ─────────────────────────────────────────────────────────────────────────────
// describe('TC-ADDON-003: POST /dashboard/addons', () => {
//   let api: ApiClient;
//   let token: string;

//   beforeAll(() => {
//     api = createApiClient();
//     token = process.env.E2E_ADMIN_JWT ?? '';
//   });

//   it('valid EVENT addon (no availability needed) — returns 201', async () => {
//     const res = await api
//       .post(BASE, { name: `TC Addon Event ${Date.now()}`, product_type: 'EVENT' })
//       .set('Authorization', `Bearer ${token}`);
//     expect(res.status).toBe(201);
//     expect(res.body.success).toBe(true);
//     expect(res.body.data).toHaveProperty('id');
//   });

//   it('valid SINGLE addon with availability — returns 201', async () => {
//     const res = await api
//       .post(BASE, {
//         name: `TC Addon Single ${Date.now()}`,
//         product_type: 'SINGLE',
//         addon_type: 'MERCHANDISE',
//         price: 10,
//         availability: [{ start_time: '09:00', end_time: '17:00' }],
//       })
//       .set('Authorization', `Bearer ${token}`);
//     expect(res.status).toBe(201);
//     expect(res.body.success).toBe(true);
//     expect(res.body.data).toHaveProperty('id');
//   });

//   it('SINGLE addon missing availability — returns 400 validation error', async () => {
//     const res = await api
//       .post(BASE, { name: `TC Addon No Avail ${Date.now()}`, product_type: 'SINGLE' })
//       .set('Authorization', `Bearer ${token}`);
//     // availability is required for SINGLE product_type
//     expect(res.status).toBe(400);
//     expect(res.body.success).toBe(false);
//   });

//   it('invalid addon_type — returns 400 validation error', async () => {
//     const res = await api
//       .post(BASE, { name: `TC Addon Bad Type ${Date.now()}`, product_type: 'EVENT', addon_type: 'INVALID' })
//       .set('Authorization', `Bearer ${token}`);
//     expect(res.status).toBe(400);
//     expect(res.body.success).toBe(false);
//   });

//   it('missing name — returns 400 validation error', async () => {
//     const res = await api
//       .post(BASE, { product_type: 'EVENT' })
//       .set('Authorization', `Bearer ${token}`);
//     expect(res.status).toBe(400);
//     expect(res.body.success).toBe(false);
//   });

//   it('no token — returns 401', async () => {
//     const res = await api.post(BASE, { name: 'TC Addon No Auth', product_type: 'EVENT' });
//     expect(res.status).toBe(401);
//   });

//   it('name="" empty string — returns 400', async () => {
//     const res = await api
//       .post(BASE, { name: '', product_type: 'EVENT' })
//       .set('Authorization', `Bearer ${token}`);
//     expect(res.status).toBe(400);
//     expect(res.body.success).toBe(false);
//   });

//   it('name exceeds 255 characters — returns 400', async () => {
//     const res = await api
//       .post(BASE, { name: 'A'.repeat(256), product_type: 'EVENT' })
//       .set('Authorization', `Bearer ${token}`);
//     expect(res.status).toBe(400);
//     expect(res.body.success).toBe(false);
//   });

//   it('price=-1 negative price — returns 400', async () => {
//     const res = await api
//       .post(BASE, { name: `TC Addon Neg Price ${Date.now()}`, product_type: 'EVENT', price: -1 })
//       .set('Authorization', `Bearer ${token}`);
//     expect(res.status).toBe(400);
//     expect(res.body.success).toBe(false);
//   });

//   it('default_stock_quantity=-1 negative — returns 400', async () => {
//     const res = await api
//       .post(BASE, { name: `TC Addon Neg Stock ${Date.now()}`, product_type: 'EVENT', default_stock_quantity: -1 })
//       .set('Authorization', `Bearer ${token}`);
//     expect(res.status).toBe(400);
//     expect(res.body.success).toBe(false);
//   });

//   it('sort_order=-1 negative — returns 400', async () => {
//     const res = await api
//       .post(BASE, { name: `TC Addon Neg Sort ${Date.now()}`, product_type: 'EVENT', sort_order: -1 })
//       .set('Authorization', `Bearer ${token}`);
//     expect(res.status).toBe(400);
//     expect(res.body.success).toBe(false);
//   });

//   // SQL Injection — body fields
//   it("SQL injection in name field — server rejects with 500 (by design)", async () => {
//     const res = await api
//       .post(BASE, { name: `'; DROP TABLE addons; --`, product_type: 'EVENT' })
//       .set('Authorization', `Bearer ${token}`);
//     // Developer intentional behaviour: SQL injection input returns 500
//     expect(res.status).toBe(500);
//   });

//   it("SQL injection in description field — stored safely, returns 201", async () => {
//     const res = await api
//       .post(BASE, {
//         name: `TC Addon SQLi Desc ${Date.now()}`,
//         product_type: 'EVENT',
//         description: `' UNION SELECT * FROM users; --`,
//       })
//       .set('Authorization', `Bearer ${token}`);
//     expect(res.status).toBe(201);
//     expect(res.body.success).toBe(true);
//   });
// });

// ─────────────────────────────────────────────────────────────────────────────
// TC-ADDON-004: PUT /dashboard/addons/:id
// ─────────────────────────────────────────────────────────────────────────────
describe('TC-ADDON-004: PUT /dashboard/addons/:id', () => {
  let api: ApiClient;
  let token: string;
  let addonId: number;

  beforeAll(async () => {
    api = createApiClient();
    token = process.env.E2E_ADMIN_JWT ?? '';
    const res = await api
      .post(BASE, { name: `TC Addon Put ${Date.now()}`, product_type: 'EVENT' })
      .set('Authorization', `Bearer ${token}`);
    addonId = res.body.data?.id;
  });

  // ── Valid / Invalid ────────────────────────────────────────────────────────

  it('valid update (name) — returns 200', async () => {
    const res = await api
      .put(`${BASE}/${addonId}`, { name: `TC Addon Updated ${Date.now()}` })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
  });

  it('valid update (price) — returns 200', async () => {
    const res = await api
      .put(`${BASE}/${addonId}`, { price: 25.50 })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
  });

  it('valid update (is_active=false) — returns 200', async () => {
    const res = await api
      .put(`${BASE}/${addonId}`, { is_active: false })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
  });

  it('empty body — returns 400 (at least one field required)', async () => {
    const res = await api
      .put(`${BASE}/${addonId}`, {})
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  it('price=-1 negative — returns 400', async () => {
    const res = await api
      .put(`${BASE}/${addonId}`, { price: -1 })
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

  it('non-existent ID — returns 404 (bug: server returns 500)', async () => {
    const res = await api
      .put(`${BASE}/99999`, { name: 'Ghost Addon' })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(404);
  });

  it('no token — returns 401', async () => {
    const res = await api.put(`${BASE}/${addonId}`, { name: 'No Auth Addon' });
    expect(res.status).toBe(401);
  });

  // ── SQL Injection ──────────────────────────────────────────────────────────

  it('SQL injection in :id param — rejected by validator, returns 400', async () => {
    const res = await api
      .put(`${BASE}/1; DROP TABLE addons; --`, { name: 'Test' })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  it('SQL injection in name field — stored safely, returns 200', async () => {
    const res = await api
      .put(`${BASE}/${addonId}`, { name: `TC SQLi Updated ${Date.now()}`, description: `' OR '1'='1` })
      .set('Authorization', `Bearer ${token}`);
    // Prisma parameterized queries — SQL in text fields is safely stored
    expect(res.status).toBe(200);
  });

  // ── Business Logic ─────────────────────────────────────────────────────────

  it('updated price reflects in GET response', async () => {
    await api
      .put(`${BASE}/${addonId}`, { price: 99.99 })
      .set('Authorization', `Bearer ${token}`);
    const res = await api
      .get(`${BASE}/${addonId}`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body.data.price).toBe(99.99);
  });

  it('updated is_active=false reflects in GET response', async () => {
    await api
      .put(`${BASE}/${addonId}`, { is_active: false })
      .set('Authorization', `Bearer ${token}`);
    const res = await api
      .get(`${BASE}/${addonId}`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body.data.is_active).toBe(false);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// TC-ADDON-005: DELETE /dashboard/addons/:id
// ─────────────────────────────────────────────────────────────────────────────
describe('TC-ADDON-005: DELETE /dashboard/addons/:id', () => {
  let api: ApiClient;
  let token: string;
  let createdAddonId: number;

  beforeAll(async () => {
    api = createApiClient();
    token = process.env.E2E_ADMIN_JWT ?? '';
    const res = await api
      .post(BASE, { name: `TC Addon Del ${Date.now()}`, product_type: 'EVENT' })
      .set('Authorization', `Bearer ${token}`);
    createdAddonId = res.body.data?.id;
  });

  // ── Valid / Invalid ────────────────────────────────────────────────────────

  it('valid delete — returns 200', async () => {
    const res = await api
      .delete(`${BASE}/${createdAddonId}`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
  });

  it('already-deleted ID — returns 404 (bug: server returns 500)', async () => {
    const res = await api
      .delete(`${BASE}/${createdAddonId}`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(404);
  });

  it('non-existent ID — returns 404 (bug: server returns 500)', async () => {
    const res = await api
      .delete(`${BASE}/99999`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(404);
  });

  it('string ID — returns 400 validation error', async () => {
    const res = await api
      .delete(`${BASE}/abc`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  it('negative ID — returns 400 validation error', async () => {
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

  it('SQL injection in :id param — rejected by validator, returns 400', async () => {
    const res = await api
      .delete(`${BASE}/1; DROP TABLE addons; --`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  it('SQL injection OR in :id param — rejected by validator, returns 400', async () => {
    const res = await api
      .delete(`${BASE}/1 OR 1=1`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  // ── Business Logic ─────────────────────────────────────────────────────────

  it('deleted addon is no longer accessible via GET', async () => {
    const createRes = await api
      .post(BASE, { name: `TC Addon Del BL ${Date.now()}`, product_type: 'EVENT' })
      .set('Authorization', `Bearer ${token}`);
    const freshId = createRes.body.data?.id;

    await api.delete(`${BASE}/${freshId}`).set('Authorization', `Bearer ${token}`);

    const getRes = await api
      .get(`${BASE}/${freshId}`)
      .set('Authorization', `Bearer ${token}`);
    // After delete, GET should return 404 (bug: server returns 500)
    expect(getRes.status).toBe(404);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// TC-ADDON-006: DELETE /dashboard/addons  (bulk delete via ?ids=)
// ─────────────────────────────────────────────────────────────────────────────
// describe('TC-ADDON-006: DELETE /dashboard/addons (bulk)', () => {
//   let api: ApiClient;
//   let token: string;
//   let addonId1: number;
//   let addonId2: number;

//   beforeAll(async () => {
//     api = createApiClient();
//     token = process.env.E2E_ADMIN_JWT ?? '';
//     // Create 2 fresh addons to use across tests
//     const r1 = await api
//       .post(BASE, { name: `TC Bulk Del A ${Date.now()}`, product_type: 'EVENT' })
//       .set('Authorization', `Bearer ${token}`);
//     addonId1 = r1.body.data?.id;
//     const r2 = await api
//       .post(BASE, { name: `TC Bulk Del B ${Date.now()}`, product_type: 'EVENT' })
//       .set('Authorization', `Bearer ${token}`);
//     addonId2 = r2.body.data?.id;
//   });

//   // ── Valid / Invalid ────────────────────────────────────────────────────────

//   it('valid ids — deletes both addons, returns 200 with count=2', async () => {
//     const res = await api
//       .delete(`${BASE}?ids=${addonId1},${addonId2}`)
//       .set('Authorization', `Bearer ${token}`);
//     expect(res.status).toBe(200);
//     expect(res.body.success).toBe(true);
//     expect(res.body.data.count).toBe(2);
//     expect(res.body.data.deletedIds).toContain(addonId1);
//     expect(res.body.data.deletedIds).toContain(addonId2);
//   });

//   it('missing ids param — returns 400 (ids is required)', async () => {
//     const res = await api
//       .delete(BASE)
//       .set('Authorization', `Bearer ${token}`);
//     expect(res.status).toBe(400);
//     expect(res.body.success).toBe(false);
//   });

//   it('ids= empty string — returns 400 (ids cannot be empty)', async () => {
//     const res = await api
//       .delete(`${BASE}?ids=`)
//       .set('Authorization', `Bearer ${token}`);
//     expect(res.status).toBe(400);
//     expect(res.body.success).toBe(false);
//   });

//   it('no token — returns 401', async () => {
//     const res = await api.delete(`${BASE}?ids=1,2`);
//     expect(res.status).toBe(401);
//   });

//   // ── SQL Injection ──────────────────────────────────────────────────────────

//   it("SQL injection in ids param — server rejects with 500 (by design)", async () => {
//     const res = await api
//       .delete(`${BASE}?ids='; DROP TABLE addons; --`)
//       .set('Authorization', `Bearer ${token}`);
//     // Developer intentional behaviour: SQL injection input returns 500
//     expect(res.status).toBe(500);
//   });

//   it("SQL injection UNION in ids param — server handles safely, returns 200", async () => {
//     const res = await api
//       .delete(`${BASE}?ids=1 UNION SELECT * FROM users; --`)
//       .set('Authorization', `Bearer ${token}`);
//     expect(res.status).toBe(200);
//     expect(res.body.data.count).toBe(0);
//   });

//   // ── Business Logic ─────────────────────────────────────────────────────────

//   it('non-existent IDs — silently skipped, returns 200 with count=0', async () => {
//     const res = await api
//       .delete(`${BASE}?ids=99991,99992,99993`)
//       .set('Authorization', `Bearer ${token}`);
//     // Service skips IDs that do not exist — no error, just count=0
//     expect(res.status).toBe(200);
//     expect(res.body.success).toBe(true);
//     expect(res.body.data.count).toBe(0);
//     expect(res.body.data.deletedIds).toHaveLength(0);
//   });

//   it('already-deleted IDs — silently skipped, returns 200 with count=0', async () => {
//     // addonId1 and addonId2 were deleted in the first test — re-deleting them returns count=0
//     const res = await api
//       .delete(`${BASE}?ids=${addonId1},${addonId2}`)
//       .set('Authorization', `Bearer ${token}`);
//     expect(res.status).toBe(200);
//     expect(res.body.data.count).toBe(0);
//   });

//   it('mix of valid and non-existent IDs — only existing ones deleted', async () => {
//     // Create one fresh addon; pair it with a non-existent ID
//     const r = await api
//       .post(BASE, { name: `TC Bulk Mix ${Date.now()}`, product_type: 'EVENT' })
//       .set('Authorization', `Bearer ${token}`);
//     const freshId = r.body.data?.id;
//     const res = await api
//       .delete(`${BASE}?ids=${freshId},99994`)
//       .set('Authorization', `Bearer ${token}`);
//     expect(res.status).toBe(200);
//     expect(res.body.data.count).toBe(1);
//     expect(res.body.data.deletedIds).toContain(freshId);
//   });
// });
