import { describe, it, expect, beforeAll } from 'vitest';
import { ApiClient, createApiClient } from '../helpers/api-client';

const BASE = '/endpoint/v1/dashboard/ticket-types';

// ─────────────────────────────────────────────────────────────────────────────
// TC-TT-001: GET /dashboard/ticket-types
// ─────────────────────────────────────────────────────────────────────────────
describe('TC-TT-001: GET /dashboard/ticket-types', () => {
  let api: ApiClient;
  let token: string;

  beforeAll(() => {
    api = createApiClient();
    token = process.env.E2E_ADMIN_JWT ?? '';
  });

  it('default — returns 200 with ticket type list', async () => {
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

  it('search=Adult — returns matching ticket type', async () => {
    const res = await api
      .get(`${BASE}?search=Adult`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.data.length).toBeGreaterThan(0);
  });

  it('is_all=true — returns all ticket types', async () => {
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
// TC-TT-002: GET /dashboard/ticket-types/:id
// ─────────────────────────────────────────────────────────────────────────────
describe('TC-TT-002: GET /dashboard/ticket-types/:id', () => {
  let api: ApiClient;
  let token: string;

  beforeAll(() => {
    api = createApiClient();
    token = process.env.E2E_ADMIN_JWT ?? '';
  });

  it('valid ID — returns 200 with ticket type details', async () => {
    const res = await api
      .get(`${BASE}/1`)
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
// TC-TT-003: POST /dashboard/ticket-types
// ─────────────────────────────────────────────────────────────────────────────
describe('TC-TT-003: POST /dashboard/ticket-types', () => {
  let api: ApiClient;
  let token: string;

  beforeAll(() => {
    api = createApiClient();
    token = process.env.E2E_ADMIN_JWT ?? '';
  });

  it('valid payload (name only) — returns 201 with created ticket type', async () => {
    const res = await api
      .post(BASE, { name: `TC TYPE ${Date.now()}` })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);
    expect(res.body.data).toHaveProperty('id');
  });

  it('full payload — returns 201 with all optional fields', async () => {
    const res = await api
      .post(BASE, {
        name: `TC FULL TYPE ${Date.now()}`,
        description: 'A full ticket type for testing',
        refundable: true,
        transferable: true,
        allow_reschedule: false,
        default_quantity: 2,
        is_active: true,
      })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);
    expect(res.body.data).toHaveProperty('id');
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

  it('name too long (256 chars) — returns 400 validation error', async () => {
    const res = await api
      .post(BASE, { name: 'A'.repeat(256) })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  it('no token — returns 401', async () => {
    const res = await api.post(BASE, { name: 'TC NO AUTH TYPE' });
    expect(res.status).toBe(401);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// TC-TT-004: PUT /dashboard/ticket-types/:id
// ─────────────────────────────────────────────────────────────────────────────
describe('TC-TT-004: PUT /dashboard/ticket-types/:id', () => {
  let api: ApiClient;
  let token: string;
  let ticketTypeId: number;

  beforeAll(async () => {
    api = createApiClient();
    token = process.env.E2E_ADMIN_JWT ?? '';
    // Create a ticket type to update
    const res = await api
      .post(BASE, { name: `TC PUT TYPE ${Date.now()}` })
      .set('Authorization', `Bearer ${token}`);
    ticketTypeId = res.body.data?.id;
  });

  it('valid update — returns 200', async () => {
    const res = await api
      .put(`${BASE}/${ticketTypeId}`, { name: `TC UPDATED ${Date.now()}` })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
  });

  it('BUG — non-existent ID should return 404 but returns 500', async () => {
    const res = await api
      .put(`${BASE}/99999`, { name: 'GHOST TYPE' })
      .set('Authorization', `Bearer ${token}`);
    // BUG: service throws plain Error() with no status → global handler returns 500
    expect(res.status).toBe(404);
  });

  it('empty body — returns 400 (at least one field required)', async () => {
    const res = await api
      .put(`${BASE}/${ticketTypeId}`, {})
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  it('name too short (2 chars) — returns 400 validation error', async () => {
    const res = await api
      .put(`${BASE}/${ticketTypeId}`, { name: 'AB' })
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
    const res = await api.put(`${BASE}/${ticketTypeId}`, { name: 'NO AUTH' });
    expect(res.status).toBe(401);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// TC-TT-005: DELETE /dashboard/ticket-types/:id
// ─────────────────────────────────────────────────────────────────────────────
describe('TC-TT-005: DELETE /dashboard/ticket-types/:id', () => {
  let api: ApiClient;
  let token: string;
  let createdTicketTypeId: number;

  beforeAll(async () => {
    api = createApiClient();
    token = process.env.E2E_ADMIN_JWT ?? '';
    // Create a fresh ticket type to delete so the test is re-runnable
    const res = await api
      .post(BASE, { name: `TC DEL TYPE ${Date.now()}` })
      .set('Authorization', `Bearer ${token}`);
    createdTicketTypeId = res.body.data?.id;
  });

  it('valid delete — returns 200', async () => {
    const res = await api
      .delete(`${BASE}/${createdTicketTypeId}`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
  });

  it('BUG — already-deleted ticket type should return 404 but returns 500', async () => {
    const res = await api
      .delete(`${BASE}/${createdTicketTypeId}`)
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
