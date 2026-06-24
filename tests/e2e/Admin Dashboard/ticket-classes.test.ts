import { describe, it, expect, beforeAll } from 'vitest';
import { ApiClient, createApiClient } from '../helpers/api-client';

const BASE = '/endpoint/v1/dashboard/ticket-classes';

// ─────────────────────────────────────────────────────────────────────────────
// TC-TC-001: GET /dashboard/ticket-classes
// ─────────────────────────────────────────────────────────────────────────────
describe('TC-TC-001: GET /dashboard/ticket-classes', () => {
  let api: ApiClient;
  let token: string;

  beforeAll(() => {
    api = createApiClient();
    token = process.env.E2E_ADMIN_JWT ?? '';
  });

  it('default — returns 200 with ticket class list', async () => {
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

  it('is_all=true — returns all ticket classes', async () => {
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
// TC-TC-002: GET /dashboard/ticket-classes/:id
// ─────────────────────────────────────────────────────────────────────────────
describe('TC-TC-002: GET /dashboard/ticket-classes/:id', () => {
  let api: ApiClient;
  let token: string;
  let createdId: number;

  beforeAll(async () => {
    api = createApiClient();
    token = process.env.E2E_ADMIN_JWT ?? '';
    const res = await api
      .post(BASE, { name: `TC CLASS GET ${Date.now()}` })
      .set('Authorization', `Bearer ${token}`);
    createdId = res.body.data?.id;
  });

  it('valid ID — returns 200 with ticket class details', async () => {
    const res = await api
      .get(`${BASE}/${createdId}`)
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
// TC-TC-003: POST /dashboard/ticket-classes
// ─────────────────────────────────────────────────────────────────────────────
describe('TC-TC-003: POST /dashboard/ticket-classes', () => {
  let api: ApiClient;
  let token: string;

  beforeAll(() => {
    api = createApiClient();
    token = process.env.E2E_ADMIN_JWT ?? '';
  });

  it('valid payload (name only) — returns 201', async () => {
    const res = await api
      .post(BASE, { name: `TC CLASS ${Date.now()}` })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);
    expect(res.body.data).toHaveProperty('id');
  });

  it('full payload with valid hex color — returns 201', async () => {
    const res = await api
      .post(BASE, {
        name: `TC CLASS FULL ${Date.now()}`,
        description: 'Premium seating class',
        color: '#3b82f6',
        business_unit_id: 1,
        is_active: true,
      })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);
    expect(res.body.data).toHaveProperty('id');
  });

  it('invalid hex color — returns 400 validation error', async () => {
    const res = await api
      .post(BASE, { name: `TC CLASS COLOR ${Date.now()}`, color: 'blue' })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  it('missing name — returns 400 validation error', async () => {
    const res = await api
      .post(BASE, {})
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  it('name too short (2 chars) — returns 400 validation error', async () => {
    const res = await api
      .post(BASE, { name: 'AB' })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  it('no token — returns 401', async () => {
    const res = await api.post(BASE, { name: 'TC CLASS NO AUTH' });
    expect(res.status).toBe(401);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// TC-TC-004: PUT /dashboard/ticket-classes/:id
// ─────────────────────────────────────────────────────────────────────────────
describe('TC-TC-004: PUT /dashboard/ticket-classes/:id', () => {
  let api: ApiClient;
  let token: string;
  let classId: number;

  beforeAll(async () => {
    api = createApiClient();
    token = process.env.E2E_ADMIN_JWT ?? '';
    const res = await api
      .post(BASE, { name: `TC CLASS PUT ${Date.now()}` })
      .set('Authorization', `Bearer ${token}`);
    classId = res.body.data?.id;
  });

  it('valid update (name) — returns 200', async () => {
    const res = await api
      .put(`${BASE}/${classId}`, { name: `TC CLASS UPDATED ${Date.now()}` })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
  });

  it('valid update (color) — returns 200', async () => {
    const res = await api
      .put(`${BASE}/${classId}`, { color: '#ff5733' })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
  });

  it('BUG — non-existent ID should return 404 but returns 500', async () => {
    const res = await api
      .put(`${BASE}/99999`, { name: 'GHOST CLASS' })
      .set('Authorization', `Bearer ${token}`);
    // BUG: service throws plain Error() with no status → global handler returns 500
    expect(res.status).toBe(404);
  });

  it('empty body — returns 400 (at least one field required)', async () => {
    const res = await api
      .put(`${BASE}/${classId}`, {})
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  it('invalid hex color — returns 400 validation error', async () => {
    const res = await api
      .put(`${BASE}/${classId}`, { color: 'red' })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  it('string ID — returns 400 validation error', async () => {
    const res = await api
      .put(`${BASE}/abc`, { name: 'TEST' })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  it('no token — returns 401', async () => {
    const res = await api.put(`${BASE}/${classId}`, { name: 'NO AUTH' });
    expect(res.status).toBe(401);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// TC-TC-005: DELETE /dashboard/ticket-classes/:id
// ─────────────────────────────────────────────────────────────────────────────
describe('TC-TC-005: DELETE /dashboard/ticket-classes/:id', () => {
  let api: ApiClient;
  let token: string;
  let createdClassId: number;

  beforeAll(async () => {
    api = createApiClient();
    token = process.env.E2E_ADMIN_JWT ?? '';
    const res = await api
      .post(BASE, { name: `TC CLASS DEL ${Date.now()}` })
      .set('Authorization', `Bearer ${token}`);
    createdClassId = res.body.data?.id;
  });

  it('valid delete — returns 200', async () => {
    const res = await api
      .delete(`${BASE}/${createdClassId}`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
  });

  it('BUG — already-deleted class should return 404 but returns 500', async () => {
    const res = await api
      .delete(`${BASE}/${createdClassId}`)
      .set('Authorization', `Bearer ${token}`);
    // BUG: soft-delete → second delete finds nothing → throws Error() → 500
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
