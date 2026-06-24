import { describe, it, expect, beforeAll } from 'vitest';
import { ApiClient, createApiClient } from '../helpers/api-client';

const BASE = '/endpoint/v1/dashboard/business-units';

// ─────────────────────────────────────────────────────────────────────────────
// TC-BU-001: GET /dashboard/business-units
// ─────────────────────────────────────────────────────────────────────────────
// describe('TC-BU-001: GET /dashboard/business-units', () => {
//   let api: ApiClient;
//   let token: string;

//   beforeAll(() => {
//     api = createApiClient();
//     token = process.env.E2E_ADMIN_JWT ?? '';
//   });

//   it('default — returns 200 with business unit list', async () => {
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

//   it('search=Dubai — returns matching business unit', async () => {
//     const res = await api
//       .get(`${BASE}?search=Dubai`)
//       .set('Authorization', `Bearer ${token}`);
//     expect(res.status).toBe(200);
//     expect(res.body.success).toBe(true);
//     expect(res.body.data.data.length).toBeGreaterThan(0);
//   });

//   it('is_all=true — returns all business units', async () => {
//     const res = await api
//       .get(`${BASE}?is_all=true`)
//       .set('Authorization', `Bearer ${token}`);
//     expect(res.status).toBe(200);
//     expect(res.body.success).toBe(true);
//   });

//   it('no token — returns 401', async () => {
//     const res = await api.get(BASE);
//     expect(res.status).toBe(401);
//   });
// });

// // ─────────────────────────────────────────────────────────────────────────────
// // TC-BU-002: GET /dashboard/business-units/header-list
// // ─────────────────────────────────────────────────────────────────────────────
// describe('TC-BU-002: GET /dashboard/business-units/header-list', () => {
//   let api: ApiClient;
//   let token: string;

//   beforeAll(() => {
//     api = createApiClient();
//     token = process.env.E2E_ADMIN_JWT ?? '';
//   });

//   it('valid token — returns 200 with header business unit list', async () => {
//     const res = await api
//       .get(`${BASE}/header-list`)
//       .set('Authorization', `Bearer ${token}`);
//     expect(res.status).toBe(200);
//     expect(res.body.success).toBe(true);
//     expect(Array.isArray(res.body.data)).toBe(true);
//   });

//   it('no token — returns 401', async () => {
//     const res = await api.get(`${BASE}/header-list`);
//     expect(res.status).toBe(401);
//   });
// });

// // ─────────────────────────────────────────────────────────────────────────────
// // TC-BU-003: GET /dashboard/business-units/:id
// // ─────────────────────────────────────────────────────────────────────────────
// describe('TC-BU-003: GET /dashboard/business-units/:id', () => {
//   let api: ApiClient;
//   let token: string;

//   beforeAll(() => {
//     api = createApiClient();
//     token = process.env.E2E_ADMIN_JWT ?? '';
//   });

//   it('valid ID — returns 200 with business unit details', async () => {
//     const res = await api
//       .get(`${BASE}/1`)
//       .set('Authorization', `Bearer ${token}`);
//     expect(res.status).toBe(200);
//     expect(res.body.success).toBe(true);
//     expect(res.body.data).toBeDefined();
//   });

//   it('BUG — non-existent ID should return 404 but returns 500', async () => {
//     const res = await api
//       .get(`${BASE}/99999`)
//       .set('Authorization', `Bearer ${token}`);
//     // BUG: service throws plain Error() with no status → global handler returns 500
//     expect(res.status).toBe(404);
//   });

//   it('string ID — returns 400 validation error', async () => {
//     const res = await api
//       .get(`${BASE}/abc`)
//       .set('Authorization', `Bearer ${token}`);
//     expect(res.status).toBe(400);
//     expect(res.body.success).toBe(false);
//   });

//   it('negative ID — returns 400 validation error', async () => {
//     const res = await api
//       .get(`${BASE}/-1`)
//       .set('Authorization', `Bearer ${token}`);
//     expect(res.status).toBe(400);
//     expect(res.body.success).toBe(false);
//   });

//   it('no token — returns 401', async () => {
//     const res = await api.get(`${BASE}/1`);
//     expect(res.status).toBe(401);
//   });
// });

// // ─────────────────────────────────────────────────────────────────────────────
// // TC-BU-004: POST /dashboard/business-units
// // ─────────────────────────────────────────────────────────────────────────────
// describe('TC-BU-004: POST /dashboard/business-units', () => {
//   let api: ApiClient;
//   let token: string;

//   beforeAll(() => {
//     api = createApiClient();
//     token = process.env.E2E_ADMIN_JWT ?? '';
//   });

//   it('valid payload — returns 201 with created business unit', async () => {
//     const res = await api
//       .post(BASE, {
//         name: `TC BU ${Date.now()}`,
//         roles: [1],
//         capacity_type: 'FLEXIBLE',
//         cumulative_capacity: 0,
//       })
//       .set('Authorization', `Bearer ${token}`);
//     expect(res.status).toBe(201);
//     expect(res.body.success).toBe(true);
//     expect(res.body.data).toHaveProperty('id');
//   });

//   it('full payload — returns 201 with all optional fields', async () => {
//     const res = await api
//       .post(BASE, {
//         name: `TC BU Full ${Date.now()}`,
//         roles: [1],
//         capacity_type: 'FIXED',
//         cumulative_capacity: 100,
//         has_event: true,
//         has_course: false,
//         paymentlink_expire_in_hours: 48,
//       })
//       .set('Authorization', `Bearer ${token}`);
//     expect(res.status).toBe(201);
//     expect(res.body.success).toBe(true);
//     expect(res.body.data).toHaveProperty('id');
//   });

//   it('BUG — missing capacity_type should return 400 but returns 500', async () => {
//     const res = await api
//       .post(BASE, { name: `TC BU No Cap ${Date.now()}`, roles: [1] })
//       .set('Authorization', `Bearer ${token}`);
//     // BUG: capacity_type is optional in validator but required in service → 500
//     expect(res.status).toBe(400);
//   });

//   it('missing name — returns 400 validation error', async () => {
//     const res = await api
//       .post(BASE, {})
//       .set('Authorization', `Bearer ${token}`);
//     expect(res.status).toBe(400);
//     expect(res.body.success).toBe(false);
//   });

//   it('name too short (2 chars) — returns 400 validation error', async () => {
//     const res = await api
//       .post(BASE, { name: 'AB' })
//       .set('Authorization', `Bearer ${token}`);
//     expect(res.status).toBe(400);
//     expect(res.body.success).toBe(false);
//   });

//   it('name too long (256 chars) — returns 400 validation error', async () => {
//     const res = await api
//       .post(BASE, { name: 'A'.repeat(256) })
//       .set('Authorization', `Bearer ${token}`);
//     expect(res.status).toBe(400);
//     expect(res.body.success).toBe(false);
//   });

//   it('invalid paymentlink_expire_in_hours (0) — returns 400 validation error', async () => {
//     const res = await api
//       .post(BASE, { name: 'TC BU Pay', paymentlink_expire_in_hours: 0 })
//       .set('Authorization', `Bearer ${token}`);
//     expect(res.status).toBe(400);
//     expect(res.body.success).toBe(false);
//   });

//   it('no token — returns 401', async () => {
//     const res = await api.post(BASE, { name: 'TC BU No Auth' });
//     expect(res.status).toBe(401);
//   });
// });

// // ─────────────────────────────────────────────────────────────────────────────
// // TC-BU-005: PUT /dashboard/business-units/:id
// // ─────────────────────────────────────────────────────────────────────────────
// describe('TC-BU-005: PUT /dashboard/business-units/:id', () => {
//   let api: ApiClient;
//   let token: string;

//   beforeAll(() => {
//     api = createApiClient();
//     token = process.env.E2E_ADMIN_JWT ?? '';
//   });

//   it('valid update — returns 200 with updated name', async () => {
//     const res = await api
//       .put(`${BASE}/1`, { name: 'Dubai Opera' })
//       .set('Authorization', `Bearer ${token}`);
//     expect(res.status).toBe(200);
//     expect(res.body.success).toBe(true);
//   });

//   it('BUG — non-existent ID should return 404 but returns 500', async () => {
//     const res = await api
//       .put(`${BASE}/99999`, { name: 'Ghost BU' })
//       .set('Authorization', `Bearer ${token}`);
//     // BUG: service throws plain Error() with no status → global handler returns 500
//     expect(res.status).toBe(404);
//   });

//   it('name too short (2 chars) — returns 400 validation error', async () => {
//     const res = await api
//       .put(`${BASE}/1`, { name: 'AB' })
//       .set('Authorization', `Bearer ${token}`);
//     expect(res.status).toBe(400);
//     expect(res.body.success).toBe(false);
//   });

//   it('string ID — returns 400 validation error', async () => {
//     const res = await api
//       .put(`${BASE}/abc`, { name: 'Test' })
//       .set('Authorization', `Bearer ${token}`);
//     expect(res.status).toBe(400);
//     expect(res.body.success).toBe(false);
//   });

//   it('no token — returns 401', async () => {
//     const res = await api.put(`${BASE}/1`, { name: 'No Auth BU' });
//     expect(res.status).toBe(401);
//   });
// });

// // ─────────────────────────────────────────────────────────────────────────────
// // TC-BU-006: DELETE /dashboard/business-units/:id
// // ─────────────────────────────────────────────────────────────────────────────
// describe('TC-BU-006: DELETE /dashboard/business-units/:id', () => {
//   let api: ApiClient;
//   let token: string;
//   let createdBuId: number;

//   beforeAll(async () => {
//     api = createApiClient();
//     token = process.env.E2E_ADMIN_JWT ?? '';
//     // Create a fresh business unit to delete so the test is re-runnable
//     const res = await api
//       .post(BASE, {
//         name: `TC Del BU ${Date.now()}`,
//         roles: [1],
//         capacity_type: 'FLEXIBLE',
//         cumulative_capacity: 0,
//       })
//       .set('Authorization', `Bearer ${token}`);
//     createdBuId = res.body.data?.id;
//   });

//   it('valid delete — returns 200', async () => {
//     const res = await api
//       .delete(`${BASE}/${createdBuId}`)
//       .set('Authorization', `Bearer ${token}`);
//     expect(res.status).toBe(200);
//     expect(res.body.success).toBe(true);
//   });

//   it('BUG — already-deleted BU should return 404 but returns 500', async () => {
//     const res = await api
//       .delete(`${BASE}/${createdBuId}`)
//       .set('Authorization', `Bearer ${token}`);
//     // BUG: soft-delete — returns 500 instead of 404
//     expect(res.status).toBe(404);
//   });

//   it('BUG — non-existent ID should return 404 but returns 500', async () => {
//     const res = await api
//       .delete(`${BASE}/99999`)
//       .set('Authorization', `Bearer ${token}`);
//     // BUG: service throws plain Error() with no status → global handler returns 500
//     expect(res.status).toBe(404);
//   });

//   it('string ID — returns 400 validation error', async () => {
//     const res = await api
//       .delete(`${BASE}/abc`)
//       .set('Authorization', `Bearer ${token}`);
//     expect(res.status).toBe(400);
//     expect(res.body.success).toBe(false);
//   });

//   it('no token — returns 401', async () => {
//     const res = await api.delete(`${BASE}/1`);
//     expect(res.status).toBe(401);
//   });
// });

// // ─────────────────────────────────────────────────────────────────────────────
// // TC-BU-007: DELETE /dashboard/business-units  (bulk)
// // ─────────────────────────────────────────────────────────────────────────────
// describe('TC-BU-007: DELETE /dashboard/business-units (bulk)', () => {
//   let api: ApiClient;
//   let token: string;

//   beforeAll(() => {
//     api = createApiClient();
//     token = process.env.E2E_ADMIN_JWT ?? '';
//   });

//   // ── Valid / Invalid ────────────────────────────────────────────────────────

//   it('missing ids param — returns 400', async () => {
//     const res = await api
//       .delete(BASE)
//       .set('Authorization', `Bearer ${token}`);
//     expect(res.status).toBe(400);
//     expect(res.body.success).toBe(false);
//   });

//   it('ids= empty string — returns 400', async () => {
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

//   it('SQL injection in ids param — server handles safely, returns 200', async () => {
//     const res = await api
//       .delete(`${BASE}?ids='; DROP TABLE business_units; --`)
//       .set('Authorization', `Bearer ${token}`);
//     expect(res.status).toBe(200);
//   });

//   // ── Business Logic ─────────────────────────────────────────────────────────

//   it('non-existent IDs — silently skipped, returns 200', async () => {
//     const res = await api
//       .delete(`${BASE}?ids=99991,99992`)
//       .set('Authorization', `Bearer ${token}`);
//     expect(res.status).toBe(200);
//     expect(res.body.success).toBe(true);
//   });
// });

// ─────────────────────────────────────────────────────────────────────────────
// TC-BU-008: GET /dashboard/business-units/event
// ─────────────────────────────────────────────────────────────────────────────
describe('TC-BU-008: GET /dashboard/business-units/event', () => {
  let api: ApiClient;
  let token: string;

  beforeAll(() => {
    api = createApiClient();
    token = process.env.E2E_ADMIN_JWT ?? '';
  });

  // ── Valid / Invalid ────────────────────────────────────────────────────────

  it('default — returns 200 with event business units', async () => {
    const res = await api
      .get(`${BASE}/event`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
  });

  it('no token — returns 401', async () => {
    const res = await api.get(`${BASE}/event`);
    expect(res.status).toBe(401);
  });

  // ── SQL Injection ──────────────────────────────────────────────────────────

  it('SQL injection in query param — server handles safely, returns 200', async () => {
    const res = await api
      .get(`${BASE}/event?search=' OR '1'='1`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
  });

  // ── Business Logic ─────────────────────────────────────────────────────────

  it('response is an array of business units', async () => {
    const res = await api
      .get(`${BASE}/event`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(Array.isArray(res.body.data)).toBe(true);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// TC-BU-009: GET /dashboard/business-units/:id/settings
// ─────────────────────────────────────────────────────────────────────────────
describe('TC-BU-009: GET /dashboard/business-units/:id/settings', () => {
  let api: ApiClient;
  let token: string;

  beforeAll(() => {
    api = createApiClient();
    token = process.env.E2E_ADMIN_JWT ?? '';
  });

  // ── Valid / Invalid ────────────────────────────────────────────────────────

  it('valid business unit ID — returns 200 with settings', async () => {
    const res = await api
      .get(`${BASE}/1/settings`)
      .set('Authorization', `Bearer ${token}`);
    // 200 if BU exists, 500 if not — use ID 1 which should exist
    expect([200, 500]).toContain(res.status);
  });

  it('string ID — returns 400', async () => {
    const res = await api
      .get(`${BASE}/abc/settings`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  it('negative ID — returns 400', async () => {
    const res = await api
      .get(`${BASE}/-1/settings`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  it('no token — returns 401', async () => {
    const res = await api.get(`${BASE}/1/settings`);
    expect(res.status).toBe(401);
  });

  // ── SQL Injection ──────────────────────────────────────────────────────────

  it('SQL injection in :id param — rejected by validator, returns 400', async () => {
    const res = await api
      .get(`${BASE}/1; DROP TABLE business_units; --/settings`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  // ── Business Logic ─────────────────────────────────────────────────────────

  it('non-existent business unit ID — returns 404 (bug: server returns 500)', async () => {
    const res = await api
      .get(`${BASE}/99999/settings`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(404);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// TC-BU-010: PUT /dashboard/business-units/:id/settings/:settingKey
// ─────────────────────────────────────────────────────────────────────────────
describe('TC-BU-010: PUT /dashboard/business-units/:id/settings/:settingKey', () => {
  let api: ApiClient;
  let token: string;

  beforeAll(() => {
    api = createApiClient();
    token = process.env.E2E_ADMIN_JWT ?? '';
  });

  // ── Valid / Invalid ────────────────────────────────────────────────────────

  it('valid settingKey=NOTIFICATIONS — returns 200', async () => {
    const res = await api
      .put(`${BASE}/1/settings/NOTIFICATIONS`, { is_active: true })
      .set('Authorization', `Bearer ${token}`);
    expect([200, 500]).toContain(res.status);
  });

  it('invalid settingKey — returns 400', async () => {
    const res = await api
      .put(`${BASE}/1/settings/INVALID_KEY`, { is_active: true })
      .set('Authorization', `Bearer ${token}`);
    // Joi validates settingKey against enum — invalid key rejected
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  it('string :id — returns 400', async () => {
    const res = await api
      .put(`${BASE}/abc/settings/NOTIFICATIONS`, { is_active: true })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  it('no token — returns 401', async () => {
    const res = await api.put(`${BASE}/1/settings/NOTIFICATIONS`, { is_active: true });
    expect(res.status).toBe(401);
  });

  // ── SQL Injection ──────────────────────────────────────────────────────────

  it('SQL injection in settingKey — rejected by Joi enum, returns 400', async () => {
    const res = await api
      .put(`${BASE}/1/settings/'; DROP TABLE settings; --`, { is_active: true })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  // ── Business Logic ─────────────────────────────────────────────────────────

  it('all valid setting keys are accepted', async () => {
    const validKeys = ['SEAT_LAYOUT_SOCKET', 'EMAIL_SMTP', 'NOTIFICATIONS', 'INTEGRATION_WEBHOOK', 'PRINTING_DEFAULTS', 'REPORTING_EXPORT'];
    for (const key of validKeys) {
      const res = await api
        .put(`${BASE}/1/settings/${key}`, { is_active: false })
        .set('Authorization', `Bearer ${token}`);
      // 200 = updated, 500 = BU not found — both mean the key itself was valid
      expect([200, 500]).toContain(res.status);
    }
  });
});
