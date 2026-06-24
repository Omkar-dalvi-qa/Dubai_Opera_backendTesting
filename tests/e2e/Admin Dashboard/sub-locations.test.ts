import { describe, it, expect, beforeAll } from 'vitest';
import { ApiClient, createApiClient } from '../helpers/api-client';

const BASE = '/endpoint/v1/dashboard/sub-locations';
const LOCATION_BASE = '/endpoint/v1/dashboard/locations';

// ─────────────────────────────────────────────────────────────────────────────
// TC-SLOC-001: GET /dashboard/sub-locations
// ─────────────────────────────────────────────────────────────────────────────
describe('TC-SLOC-001: GET /dashboard/sub-locations', () => {
  let api: ApiClient;
  let token: string;

  beforeAll(() => {
    api = createApiClient();
    token = process.env.E2E_ADMIN_JWT ?? '';
  });

  it('default — returns 200 with sub-location list', async () => {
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

  it('is_all=true — returns all sub-locations', async () => {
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
// TC-SLOC-002: GET /dashboard/sub-locations/:id
// ─────────────────────────────────────────────────────────────────────────────
describe('TC-SLOC-002: GET /dashboard/sub-locations/:id', () => {
  let api: ApiClient;
  let token: string;
  let createdId: number;

  beforeAll(async () => {
    api = createApiClient();
    token = process.env.E2E_ADMIN_JWT ?? '';
    // Create a location, then a sub-location under it
    const locRes = await api
      .post(LOCATION_BASE, {
        name: `TC SLoc Parent ${Date.now()}`,
        business_unit_id: 1,
        capacity_type: 'FLEXIBLE',
        cumulative_capacity: 0,
      })
      .set('Authorization', `Bearer ${token}`);
    const locationId = locRes.body.data?.id;

    const res = await api
      .post(BASE, {
        name: `TC SLoc Get ${Date.now()}`,
        location_id: locationId,
        capacity_type: 'FLEXIBLE',
        cumulative_capacity: 0,
      })
      .set('Authorization', `Bearer ${token}`);
    createdId = res.body.data?.id;
  });

  it('valid ID — returns 200 with sub-location details', async () => {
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
// TC-SLOC-003: POST /dashboard/sub-locations
// ─────────────────────────────────────────────────────────────────────────────
describe('TC-SLOC-003: POST /dashboard/sub-locations', () => {
  let api: ApiClient;
  let token: string;
  let locationId: number;

  beforeAll(async () => {
    api = createApiClient();
    token = process.env.E2E_ADMIN_JWT ?? '';
    const locRes = await api
      .post(LOCATION_BASE, {
        name: `TC SLoc Post Parent ${Date.now()}`,
        business_unit_id: 1,
        capacity_type: 'FLEXIBLE',
        cumulative_capacity: 0,
      })
      .set('Authorization', `Bearer ${token}`);
    locationId = locRes.body.data?.id;
  });

  it('valid payload — returns 201 with created sub-location', async () => {
    const res = await api
      .post(BASE, {
        name: `TC SLoc ${Date.now()}`,
        location_id: locationId,
        capacity_type: 'FLEXIBLE',
        cumulative_capacity: 0,
      })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);
    expect(res.body.data).toHaveProperty('id');
  });

  it('BUG — missing capacity_type should return 400 but returns 500', async () => {
    const res = await api
      .post(BASE, {
        name: `TC SLoc NoCap ${Date.now()}`,
        location_id: locationId,
      })
      .set('Authorization', `Bearer ${token}`);
    // BUG: capacity_type optional in validator but required in service → 500
    expect(res.status).toBe(400);
  });

  it('missing name — returns 400 validation error', async () => {
    const res = await api
      .post(BASE, { location_id: locationId })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  it('missing location_id — returns 400 validation error', async () => {
    const res = await api
      .post(BASE, { name: `TC SLoc NoLoc ${Date.now()}` })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  it('name too short (2 chars) — returns 400 validation error', async () => {
    const res = await api
      .post(BASE, { name: 'AB', location_id: locationId })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  it('no token — returns 401', async () => {
    const res = await api.post(BASE, { name: 'TC SLoc No Auth', location_id: locationId });
    expect(res.status).toBe(401);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// TC-SLOC-004: PUT /dashboard/sub-locations/:id
// ─────────────────────────────────────────────────────────────────────────────
describe('TC-SLOC-004: PUT /dashboard/sub-locations/:id', () => {
  let api: ApiClient;
  let token: string;
  let subLocationId: number;

  beforeAll(async () => {
    api = createApiClient();
    token = process.env.E2E_ADMIN_JWT ?? '';
    const locRes = await api
      .post(LOCATION_BASE, {
        name: `TC SLoc Put Parent ${Date.now()}`,
        business_unit_id: 1,
        capacity_type: 'FLEXIBLE',
        cumulative_capacity: 0,
      })
      .set('Authorization', `Bearer ${token}`);
    const locationId = locRes.body.data?.id;

    const res = await api
      .post(BASE, {
        name: `TC SLoc Put ${Date.now()}`,
        location_id: locationId,
        capacity_type: 'FLEXIBLE',
        cumulative_capacity: 0,
      })
      .set('Authorization', `Bearer ${token}`);
    subLocationId = res.body.data?.id;
  });

  it('valid update (name) — returns 200', async () => {
    const res = await api
      .put(`${BASE}/${subLocationId}`, { name: `TC SLoc Updated ${Date.now()}` })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
  });

  it('BUG — non-existent ID should return 404 but returns 500', async () => {
    const res = await api
      .put(`${BASE}/99999`, { name: 'Ghost SLoc' })
      .set('Authorization', `Bearer ${token}`);
    // BUG: service throws plain Error() with no status → global handler returns 500
    expect(res.status).toBe(404);
  });

  it('empty body — returns 400 (at least one field required)', async () => {
    const res = await api
      .put(`${BASE}/${subLocationId}`, {})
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
    const res = await api.put(`${BASE}/${subLocationId}`, { name: 'No Auth' });
    expect(res.status).toBe(401);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// TC-SLOC-005: DELETE /dashboard/sub-locations/:id
// ─────────────────────────────────────────────────────────────────────────────
describe('TC-SLOC-005: DELETE /dashboard/sub-locations/:id', () => {
  let api: ApiClient;
  let token: string;
  let createdSubLocationId: number;

  beforeAll(async () => {
    api = createApiClient();
    token = process.env.E2E_ADMIN_JWT ?? '';
    const locRes = await api
      .post(LOCATION_BASE, {
        name: `TC SLoc Del Parent ${Date.now()}`,
        business_unit_id: 1,
        capacity_type: 'FLEXIBLE',
        cumulative_capacity: 0,
      })
      .set('Authorization', `Bearer ${token}`);
    const locationId = locRes.body.data?.id;

    const res = await api
      .post(BASE, {
        name: `TC SLoc Del ${Date.now()}`,
        location_id: locationId,
        capacity_type: 'FLEXIBLE',
        cumulative_capacity: 0,
      })
      .set('Authorization', `Bearer ${token}`);
    createdSubLocationId = res.body.data?.id;
  });

  it('valid delete — returns 200', async () => {
    const res = await api
      .delete(`${BASE}/${createdSubLocationId}`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
  });

  it('BUG — already-deleted sub-location should return 404 but returns 500', async () => {
    const res = await api
      .delete(`${BASE}/${createdSubLocationId}`)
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
