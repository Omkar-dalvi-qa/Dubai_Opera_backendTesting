import { describe, it, expect, beforeAll } from 'vitest';
import { ApiClient, createApiClient } from '../helpers/api-client';

const BASE = '/endpoint/v1/dashboard/users';

// ─────────────────────────────────────────────────────────────────────────────
// TC-USER-001: GET /dashboard/users
// ─────────────────────────────────────────────────────────────────────────────
describe('TC-USER-001: GET /dashboard/users', () => {
  let api: ApiClient;
  let token: string;

  beforeAll(() => {
    api = createApiClient();
    token = process.env.E2E_ADMIN_JWT ?? '';
  });

  it('default — returns 200 with user list', async () => {
    const res = await api.get(BASE).set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data).toHaveProperty('data');
    expect(Array.isArray(res.body.data.data)).toBe(true);
  });

  it('search=POS — returns filtered results by first_name', async () => {
    const res = await api
      .get(`${BASE}?search=POS`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.data.length).toBeGreaterThan(0);
  });

  it('page=1&limit=5 — returns max 5 results', async () => {
    const res = await api
      .get(`${BASE}?page=1&limit=5`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body.data.data.length).toBeLessThanOrEqual(5);
  });

  it('sort=username:asc — returns 200', async () => {
    const res = await api
      .get(`${BASE}?sort=username:asc`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
  });

  it('is_all=true — returns all users without pagination', async () => {
    const res = await api
      .get(`${BASE}?is_all=true`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
  });

  it('invalid sort value — returns 400', async () => {
    const res = await api
      .get(`${BASE}?sort=invalid_field:asc`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  it('no token — returns 401', async () => {
    const res = await api.get(BASE);
    expect(res.status).toBe(401);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// TC-USER-002: GET /dashboard/users/:id
// ─────────────────────────────────────────────────────────────────────────────
describe('TC-USER-002: GET /dashboard/users/:id', () => {
  let api: ApiClient;
  let token: string;

  beforeAll(() => {
    api = createApiClient();
    token = process.env.E2E_ADMIN_JWT ?? '';
  });

  it('valid ID — returns 200 with user details', async () => {
    const res = await api.get(`${BASE}/3`).set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data).toHaveProperty('id');
    expect(res.body.data.id).toBe(3);
  });

  it('BUG — non-existent ID should return 404 but returns 500', async () => {
    const res = await api.get(`${BASE}/99999`).set('Authorization', `Bearer ${token}`);
    // BUG: service throws plain Error() with no status → global handler returns 500
    expect(res.status).toBe(404);
  });

  it('string ID — returns 400 validation error', async () => {
    const res = await api.get(`${BASE}/abc`).set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  it('negative ID — returns 400 validation error', async () => {
    const res = await api.get(`${BASE}/-1`).set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  it('no token — returns 401', async () => {
    const res = await api.get(`${BASE}/3`);
    expect(res.status).toBe(401);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// TC-USER-003: POST /dashboard/users
// ─────────────────────────────────────────────────────────────────────────────
describe('TC-USER-003: POST /dashboard/users', () => {
  let api: ApiClient;
  let token: string;

  beforeAll(() => {
    api = createApiClient();
    token = process.env.E2E_ADMIN_JWT ?? '';
  });

  it('valid payload — returns 201 with created user', async () => {
    const unique = `tc_user_${Date.now()}`;
    const res = await api
      .post(BASE, {
        role_id: 1,
        username: unique,
        password: 'Test@1234',
        password_confirm: 'Test@1234',
      })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);
    expect(res.body.data).toHaveProperty('id');
  });

  it('BUG — duplicate username should return 409 but returns 500', async () => {
    // posuser already exists in DB — use it to trigger duplicate error
    const res = await api
      .post(BASE, {
        role_id: 1,
        username: 'posuser',
        password: 'Test@1234',
        password_confirm: 'Test@1234',
      })
      .set('Authorization', `Bearer ${token}`);
    // BUG: DB unique constraint error is not caught → returns 500 instead of 409
    expect(res.status).toBe(409);
  });

  it('missing required fields — returns 400', async () => {
    const res = await api
      .post(BASE, {})
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  it('password mismatch — returns 400', async () => {
    const res = await api
      .post(BASE, {
        role_id: 1,
        username: 'tc_user_mismatch',
        password: 'Test@1234',
        password_confirm: 'Different@1234',
      })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  it('weak password — returns 400', async () => {
    const res = await api
      .post(BASE, {
        role_id: 1,
        username: 'tc_user_weak',
        password: '12345678',
        password_confirm: '12345678',
      })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  it('invalid role_id — returns 400', async () => {
    const res = await api
      .post(BASE, {
        role_id: 99999,
        username: 'tc_user_badrole',
        password: 'Test@1234',
        password_confirm: 'Test@1234',
      })
      .set('Authorization', `Bearer ${token}`);
    expect([400, 404]).toContain(res.status);
  });

  it('no token — returns 401', async () => {
    const res = await api.post(BASE, {
      role_id: 1,
      username: 'tc_user_noauth',
      password: 'Test@1234',
      password_confirm: 'Test@1234',
    });
    expect(res.status).toBe(401);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// TC-USER-004: PUT /dashboard/users/:id
// ─────────────────────────────────────────────────────────────────────────────
describe('TC-USER-004: PUT /dashboard/users/:id', () => {
  let api: ApiClient;
  let token: string;

  beforeAll(() => {
    api = createApiClient();
    token = process.env.E2E_ADMIN_JWT ?? '';
  });

  it('valid update — returns 200 with updated user', async () => {
    const res = await api
      .put(`${BASE}/3`, { first_name: 'Updated' })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
  });

  it('BUG — non-existent ID should return 404 but returns 500', async () => {
    const res = await api
      .put(`${BASE}/99999`, { first_name: 'Ghost' })
      .set('Authorization', `Bearer ${token}`);
    // BUG: service throws plain Error() with no status → global handler returns 500
    expect(res.status).toBe(404);
  });

  it('string ID — returns 400 validation error', async () => {
    const res = await api
      .put(`${BASE}/abc`, { first_name: 'Test' })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  it('password mismatch — returns 400', async () => {
    const res = await api
      .put(`${BASE}/3`, {
        password: 'NewPass@1234',
        password_confirm: 'Different@1234',
      })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  it('invalid email format — returns 400', async () => {
    const res = await api
      .put(`${BASE}/3`, { email: 'not-an-email' })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  it('no token — returns 401', async () => {
    const res = await api.put(`${BASE}/3`, { first_name: 'NoAuth' });
    expect(res.status).toBe(401);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// TC-USER-005: DELETE /dashboard/users/:id
// ─────────────────────────────────────────────────────────────────────────────
describe('TC-USER-005: DELETE /dashboard/users/:id', () => {
  let api: ApiClient;
  let token: string;
  let createdUserId: number;

  beforeAll(async () => {
    api = createApiClient();
    token = process.env.E2E_ADMIN_JWT ?? '';
    // Create a user to delete
    const res = await api
      .post(BASE, {
        role_id: 1,
        username: `tc_user_del_${Date.now()}`,
        password: 'Test@1234',
        password_confirm: 'Test@1234',
      })
      .set('Authorization', `Bearer ${token}`);
    createdUserId = res.body.data?.id;
  });

  it('valid delete — returns 200', async () => {
    const res = await api
      .delete(`${BASE}/${createdUserId}`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
  });

  it('BUG — already-deleted user should return 404 but returns 500', async () => {
    const res = await api
      .delete(`${BASE}/${createdUserId}`)
      .set('Authorization', `Bearer ${token}`);
    // BUG: deleting already-deleted user returns 500 instead of 404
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
  });

  it('no token — returns 401', async () => {
    const res = await api.delete(`${BASE}/3`);
    expect(res.status).toBe(401);
  });
});
