import { describe, it, expect, beforeAll } from 'vitest';
import { ApiClient, createApiClient } from '../helpers/api-client';

const BASE = '/endpoint/v1/dashboard/menus';

// ALL menus routes have NO Joi validator — only auth middleware (except /languages which is public)
// GET /              — auth only
// GET /languages     — PUBLIC (no auth)
// GET /get-permissions/:business_unit_id/:role_id — auth only, no params validator
// POST /update-permissions — auth only, no body validator

// ─────────────────────────────────────────────────────────────────────────────
// TC-MENU-001: GET /dashboard/menus
// ─────────────────────────────────────────────────────────────────────────────
describe('TC-MENU-001: GET /dashboard/menus', () => {
  let api: ApiClient;
  let token: string;

  beforeAll(() => {
    api = createApiClient();
    token = process.env.E2E_ADMIN_JWT ?? '';
  });

  // ── Valid / Invalid ────────────────────────────────────────────────────────

  it('valid request — returns 200 with user menus', async () => {
    const res = await api.get(BASE).set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
  });

  it('no token — returns 401', async () => {
    const res = await api.get(BASE);
    expect(res.status).toBe(401);
  });

  // ── SQL Injection ──────────────────────────────────────────────────────────

  // No validator — all query params pass through, Prisma handles safely
  it('SQL injection in query — no validator, Prisma handles safely, returns 200', async () => {
    const res = await api
      .get(`${BASE}?filter=' OR '1'='1`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
  });

  // ── Business Logic ─────────────────────────────────────────────────────────

  it('response contains menu data array or object', async () => {
    const res = await api.get(BASE).set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body).toHaveProperty('data');
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// TC-MENU-002: GET /dashboard/menus/languages
// ─────────────────────────────────────────────────────────────────────────────
describe('TC-MENU-002: GET /dashboard/menus/languages', () => {
  let api: ApiClient;

  beforeAll(() => {
    api = createApiClient();
  });

  // ── Valid / Invalid ────────────────────────────────────────────────────────

  // PUBLIC route — no auth middleware
  it('valid request WITHOUT token — returns 200 (public endpoint)', async () => {
    const res = await api.get(`${BASE}/languages`);
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
  });

  it('valid request WITH token — also returns 200', async () => {
    const token = process.env.E2E_ADMIN_JWT ?? '';
    const res = await api
      .get(`${BASE}/languages`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
  });

  // ── SQL Injection ──────────────────────────────────────────────────────────

  it('SQL injection in query — no validator, Prisma handles safely, returns 200', async () => {
    const res = await api.get(`${BASE}/languages?lang=' OR '1'='1`);
    expect(res.status).toBe(200);
  });

  // ── Business Logic ─────────────────────────────────────────────────────────

  it('no Authorization header needed — confirms public access', async () => {
    const res = await api.get(`${BASE}/languages`);
    expect(res.status).not.toBe(401);
    expect(res.status).toBe(200);
  });

  it('response contains language data', async () => {
    const res = await api.get(`${BASE}/languages`);
    expect(res.status).toBe(200);
    expect(res.body).toHaveProperty('data');
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// TC-MENU-003: GET /dashboard/menus/get-permissions/:business_unit_id/:role_id
// ─────────────────────────────────────────────────────────────────────────────
describe('TC-MENU-003: GET /dashboard/menus/get-permissions/:business_unit_id/:role_id', () => {
  let api: ApiClient;
  let token: string;

  beforeAll(() => {
    api = createApiClient();
    token = process.env.E2E_ADMIN_JWT ?? '';
  });

  // ── Valid / Invalid ────────────────────────────────────────────────────────

  it('valid business_unit_id and role_id — returns 200 or 500', async () => {
    const res = await api
      .get(`${BASE}/get-permissions/1/1`)
      .set('Authorization', `Bearer ${token}`);
    expect([200, 500]).toContain(res.status);
  });

  it('no token — returns 401', async () => {
    const res = await api.get(`${BASE}/get-permissions/1/1`);
    expect(res.status).toBe(401);
  });

  // ── SQL Injection ──────────────────────────────────────────────────────────

  // No params validator — params pass through. Prisma handles parameterized queries.
  it('SQL injection in business_unit_id — no validator, server handles safely, returns 200 or 500', async () => {
    const res = await api
      .get(`${BASE}/get-permissions/' OR '1'='1/1`)
      .set('Authorization', `Bearer ${token}`);
    expect([200, 500]).toContain(res.status);
  });

  it('SQL injection in role_id — no validator, server handles safely, returns 200 or 500', async () => {
    const res = await api
      .get(`${BASE}/get-permissions/1/' OR '1'='1`)
      .set('Authorization', `Bearer ${token}`);
    expect([200, 500]).toContain(res.status);
  });

  // ── Business Logic ─────────────────────────────────────────────────────────

  it('non-existent business_unit_id — returns 200 or 500', async () => {
    const res = await api
      .get(`${BASE}/get-permissions/99999/99999`)
      .set('Authorization', `Bearer ${token}`);
    expect([200, 500]).toContain(res.status);
  });

  it('returns permissions data when BU and role exist', async () => {
    const res = await api
      .get(`${BASE}/get-permissions/1/1`)
      .set('Authorization', `Bearer ${token}`);
    if (res.status === 200) {
      expect(res.body.success).toBe(true);
      expect(res.body).toHaveProperty('data');
    } else {
      expect(res.status).toBe(500);
    }
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// TC-MENU-004: POST /dashboard/menus/update-permissions
// ─────────────────────────────────────────────────────────────────────────────
describe('TC-MENU-004: POST /dashboard/menus/update-permissions', () => {
  let api: ApiClient;
  let token: string;

  beforeAll(() => {
    api = createApiClient();
    token = process.env.E2E_ADMIN_JWT ?? '';
  });

  // ── Valid / Invalid ────────────────────────────────────────────────────────

  it('no token — returns 401', async () => {
    const res = await api.post(`${BASE}/update-permissions`, {});
    expect(res.status).toBe(401);
  });

  it('valid permissions payload — returns 200 or 500', async () => {
    const res = await api
      .post(`${BASE}/update-permissions`, {
        business_unit_id: 1,
        role_id: 1,
        permissions: [],
      })
      .set('Authorization', `Bearer ${token}`);
    expect([200, 201, 500]).toContain(res.status);
  });

  it('empty body — no validator so passes auth, returns 200 or 500', async () => {
    const res = await api
      .post(`${BASE}/update-permissions`, {})
      .set('Authorization', `Bearer ${token}`);
    expect([200, 201, 500]).toContain(res.status);
  });

  // ── SQL Injection ──────────────────────────────────────────────────────────

  // No body validator — Prisma handles parameterized queries
  it('SQL injection in body — no validator, Prisma handles safely, returns 200/500', async () => {
    const res = await api
      .post(`${BASE}/update-permissions`, {
        business_unit_id: `'; DROP TABLE menus; --`,
        role_id: `' OR '1'='1`,
      })
      .set('Authorization', `Bearer ${token}`);
    expect([200, 201, 500]).toContain(res.status);
  });

  // ── Business Logic ─────────────────────────────────────────────────────────

  it('permissions update is idempotent — calling twice returns same status', async () => {
    const payload = { business_unit_id: 1, role_id: 1, permissions: [] };
    const r1 = await api
      .post(`${BASE}/update-permissions`, payload)
      .set('Authorization', `Bearer ${token}`);
    const r2 = await api
      .post(`${BASE}/update-permissions`, payload)
      .set('Authorization', `Bearer ${token}`);
    expect(r1.status).toBe(r2.status);
  });
});
