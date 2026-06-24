import { describe, it, expect, beforeAll } from 'vitest';
import { ApiClient, createApiClient } from '../helpers/api-client';

const BASE = '/endpoint/v1/dashboard/tax-types';

// ─────────────────────────────────────────────────────────────────────────────
// TC-TAX-001: GET /dashboard/tax-types
// ─────────────────────────────────────────────────────────────────────────────
describe('TC-TAX-001: GET /dashboard/tax-types', () => {
  let api: ApiClient;
  let token: string;

  beforeAll(() => {
    api = createApiClient();
    token = process.env.E2E_ADMIN_JWT ?? '';
  });

  it('default — returns 200 with tax type list', async () => {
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

  it('search=VAT — returns matching tax types', async () => {
    const res = await api
      .get(`${BASE}?search=VAT`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
  });

  it('is_all=true — returns all tax types', async () => {
    const res = await api
      .get(`${BASE}?is_all=true`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
  });

  it('no token — returns 401', async () => {
    const res = await api.get(BASE);
    expect(res.status).toBe(401);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// TC-TAX-002: GET /dashboard/tax-types/:id
// ─────────────────────────────────────────────────────────────────────────────
describe('TC-TAX-002: GET /dashboard/tax-types/:id', () => {
  let api: ApiClient;
  let token: string;
  let createdTaxTypeId: number;

  beforeAll(async () => {
    api = createApiClient();
    token = process.env.E2E_ADMIN_JWT ?? '';
    // Create a tax type to get a valid ID
    const res = await api
      .post(BASE, {
        name: `TC Tax Get ${Date.now()}`,
        value: 5,
        type: 'PERCENTAGE',
      })
      .set('Authorization', `Bearer ${token}`);
    createdTaxTypeId = res.body.data?.id;
  });

  it('valid ID — returns 200 with tax type details', async () => {
    const res = await api
      .get(`${BASE}/${createdTaxTypeId}`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data).toBeDefined();
  });

  it('BUG — non-existent ID should return 404 but returns 500', async () => {
    const res = await api
      .get(`${BASE}/99999`)
      .set('Authorization', `Bearer ${token}`);
    // BUG: service throws plain Error() with no status → global handler returns 500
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
    const res = await api.get(`${BASE}/1`);
    expect(res.status).toBe(401);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// TC-TAX-003: POST /dashboard/tax-types
// ─────────────────────────────────────────────────────────────────────────────
describe('TC-TAX-003: POST /dashboard/tax-types', () => {
  let api: ApiClient;
  let token: string;

  beforeAll(() => {
    api = createApiClient();
    token = process.env.E2E_ADMIN_JWT ?? '';
  });

  it('valid payload — returns 201 with created tax type', async () => {
    const res = await api
      .post(BASE, {
        name: `TC Tax ${Date.now()}`,
        value: 5,
        type: 'PERCENTAGE',
      })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);
    expect(res.body.data).toHaveProperty('id');
  });

  it('full payload — returns 201 with all optional fields', async () => {
    const res = await api
      .post(BASE, {
        name: `TC Tax Full ${Date.now()}`,
        code: 'VAT5',
        description: 'Standard VAT rate',
        value: 5.5,
        type: 'PERCENTAGE',
        is_active: true,
      })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);
    expect(res.body.data).toHaveProperty('id');
  });

  it('missing name — returns 400 validation error', async () => {
    const res = await api
      .post(BASE, { value: 10, type: 'PERCENTAGE' })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  it('missing value — returns 400 validation error', async () => {
    const res = await api
      .post(BASE, { name: 'TC Tax No Val', type: 'PERCENTAGE' })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  it('missing type — returns 400 validation error', async () => {
    const res = await api
      .post(BASE, { name: 'TC Tax No Type', value: 10 })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  it('name too short (2 chars) — returns 400 validation error', async () => {
    const res = await api
      .post(BASE, { name: 'AB', value: 10, type: 'PERCENTAGE' })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  it('no token — returns 401', async () => {
    const res = await api.post(BASE, { name: 'TC Tax No Auth', value: 5, type: 'PERCENTAGE' });
    expect(res.status).toBe(401);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// TC-TAX-004: PUT /dashboard/tax-types/:id
// ─────────────────────────────────────────────────────────────────────────────
describe('TC-TAX-004: PUT /dashboard/tax-types/:id', () => {
  let api: ApiClient;
  let token: string;
  let taxTypeId: number;

  beforeAll(async () => {
    api = createApiClient();
    token = process.env.E2E_ADMIN_JWT ?? '';
    // Create a tax type to update
    const res = await api
      .post(BASE, {
        name: `TC Tax Put ${Date.now()}`,
        value: 10,
        type: 'PERCENTAGE',
      })
      .set('Authorization', `Bearer ${token}`);
    taxTypeId = res.body.data?.id;
  });

  it('valid update (name) — returns 200', async () => {
    const res = await api
      .put(`${BASE}/${taxTypeId}`, { name: `TC Tax Updated ${Date.now()}` })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
  });

  it('valid update (value) — returns 200', async () => {
    const res = await api
      .put(`${BASE}/${taxTypeId}`, { value: 15 })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
  });

  it('BUG — non-existent ID should return 404 but returns 500', async () => {
    const res = await api
      .put(`${BASE}/99999`, { name: 'Ghost Tax' })
      .set('Authorization', `Bearer ${token}`);
    // BUG: service throws plain Error() with no status → global handler returns 500
    expect(res.status).toBe(404);
  });

  it('empty body — returns 400 (at least one field required)', async () => {
    const res = await api
      .put(`${BASE}/${taxTypeId}`, {})
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  it('name too short (2 chars) — returns 400 validation error', async () => {
    const res = await api
      .put(`${BASE}/${taxTypeId}`, { name: 'AB' })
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
    const res = await api.put(`${BASE}/${taxTypeId}`, { name: 'No Auth Tax' });
    expect(res.status).toBe(401);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// TC-TAX-005: DELETE /dashboard/tax-types/:id
// ─────────────────────────────────────────────────────────────────────────────
describe('TC-TAX-005: DELETE /dashboard/tax-types/:id', () => {
  let api: ApiClient;
  let token: string;
  let createdTaxTypeId: number;

  beforeAll(async () => {
    api = createApiClient();
    token = process.env.E2E_ADMIN_JWT ?? '';
    // Create a fresh tax type to delete so the test is re-runnable
    const res = await api
      .post(BASE, {
        name: `TC Del Tax ${Date.now()}`,
        value: 7,
        type: 'PERCENTAGE',
      })
      .set('Authorization', `Bearer ${token}`);
    createdTaxTypeId = res.body.data?.id;
  });

  it('valid delete — returns 200', async () => {
    const res = await api
      .delete(`${BASE}/${createdTaxTypeId}`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
  });

  it('BUG — already-deleted tax type should return 404 but returns 500', async () => {
    const res = await api
      .delete(`${BASE}/${createdTaxTypeId}`)
      .set('Authorization', `Bearer ${token}`);
    // BUG: soft-delete sets is_deleted=true; second delete finds nothing → throws Error() → 500
    expect(res.status).toBe(404);
  });

  it('BUG — non-existent ID should return 404 but returns 500', async () => {
    const res = await api
      .delete(`${BASE}/99999`)
      .set('Authorization', `Bearer ${token}`);
    // BUG: service throws plain Error() with no status → global handler returns 500
    expect(res.status).toBe(404);
  });

  it('string ID — returns 400 validation error', async () => {
    const res = await api
      .delete(`${BASE}/abc`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  it('no token — returns 401', async () => {
    const res = await api.delete(`${BASE}/1`);
    expect(res.status).toBe(401);
  });
});
