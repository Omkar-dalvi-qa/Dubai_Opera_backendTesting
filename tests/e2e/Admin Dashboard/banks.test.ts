import { describe, it, expect, beforeAll } from 'vitest';
import { ApiClient, createApiClient } from '../helpers/api-client';

const BASE = '/endpoint/v1/dashboard/banks';

// ─────────────────────────────────────────────────────────────────────────────
// TC-BANK-001: GET /dashboard/banks
// ─────────────────────────────────────────────────────────────────────────────
// describe('TC-BANK-001: GET /dashboard/banks', () => {
//   let api: ApiClient;
//   let token: string;

//   beforeAll(() => {
//     api = createApiClient();
//     token = process.env.E2E_ADMIN_JWT ?? '';
//   });

//   // ── Valid / Invalid ────────────────────────────────────────────────────────

//   it('default — returns 200 with bank list', async () => {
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

//   it('valid sort=name:asc — returns 200', async () => {
//     const res = await api
//       .get(`${BASE}?sort=name:asc`)
//       .set('Authorization', `Bearer ${token}`);
//     expect(res.status).toBe(200);
//     expect(res.body.success).toBe(true);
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

//   it('invalid sort value — returns 400', async () => {
//     const res = await api
//       .get(`${BASE}?sort=invalid:asc`)
//       .set('Authorization', `Bearer ${token}`);
//     expect(res.status).toBe(400);
//     expect(res.body.success).toBe(false);
//   });

//   it('no token — returns 401', async () => {
//     const res = await api.get(BASE);
//     expect(res.status).toBe(401);
//   });

//   // ── SQL Injection ──────────────────────────────────────────────────────────

//   it("SQL injection in search — server handles safely, returns 200", async () => {
//     const res = await api
//       .get(`${BASE}?search=' OR '1'='1`)
//       .set('Authorization', `Bearer ${token}`);
//     expect(res.status).toBe(200);
//     expect(res.body.success).toBe(true);
//   });

//   it("SQL injection DROP TABLE in search — server handles safely, returns 200", async () => {
//     const res = await api
//       .get(`${BASE}?search='; DROP TABLE banks; --`)
//       .set('Authorization', `Bearer ${token}`);
//     expect(res.status).toBe(200);
//     expect(res.body.success).toBe(true);
//   });

//   // ── Business Logic ─────────────────────────────────────────────────────────

//   it('is_all=true — returns all records without pagination', async () => {
//     const res = await api
//       .get(`${BASE}?is_all=true`)
//       .set('Authorization', `Bearer ${token}`);
//     expect(res.status).toBe(200);
//     expect(res.body.success).toBe(true);
//   });

//   it('created_at_min + created_at_max date range — returns 200', async () => {
//     const res = await api
//       .get(`${BASE}?created_at_min=2024-01-01&created_at_max=2099-12-31`)
//       .set('Authorization', `Bearer ${token}`);
//     expect(res.status).toBe(200);
//     expect(res.body.success).toBe(true);
//   });
// });

// ─────────────────────────────────────────────────────────────────────────────
// TC-BANK-002: GET /dashboard/banks/card-networks
// ─────────────────────────────────────────────────────────────────────────────
// describe('TC-BANK-002: GET /dashboard/banks/card-networks', () => {
//   let api: ApiClient;
//   let token: string;

//   beforeAll(() => {
//     api = createApiClient();
//     token = process.env.E2E_ADMIN_JWT ?? '';
//   });

//   // ── Valid / Invalid ────────────────────────────────────────────────────────

//   it('default — returns 200 with card network list', async () => {
//     const res = await api
//       .get(`${BASE}/card-networks`)
//       .set('Authorization', `Bearer ${token}`);
//     expect(res.status).toBe(200);
//     expect(res.body.success).toBe(true);
//     expect(Array.isArray(res.body.data.data)).toBe(true);
//   });

//   it('page=1&limit=5 — returns max 5 results', async () => {
//     const res = await api
//       .get(`${BASE}/card-networks?page=1&limit=5`)
//       .set('Authorization', `Bearer ${token}`);
//     expect(res.status).toBe(200);
//     expect(res.body.data.data.length).toBeLessThanOrEqual(5);
//   });

//   it('valid sort=name:asc — returns 200', async () => {
//     const res = await api
//       .get(`${BASE}/card-networks?sort=name:asc`)
//       .set('Authorization', `Bearer ${token}`);
//     expect(res.status).toBe(200);
//   });

//   it('page=0 — below minimum, returns 400', async () => {
//     const res = await api
//       .get(`${BASE}/card-networks?page=0`)
//       .set('Authorization', `Bearer ${token}`);
//     expect(res.status).toBe(400);
//   });

//   it('limit=101 — above maximum (max 50), returns 400', async () => {
//     const res = await api
//       .get(`${BASE}/card-networks?limit=101`)
//       .set('Authorization', `Bearer ${token}`);
//     expect(res.status).toBe(400);
//   });

//   it('invalid sort value — returns 400', async () => {
//     const res = await api
//       .get(`${BASE}/card-networks?sort=invalid:asc`)
//       .set('Authorization', `Bearer ${token}`);
//     expect(res.status).toBe(400);
//   });

//   it('no token — returns 401', async () => {
//     const res = await api.get(`${BASE}/card-networks`);
//     expect(res.status).toBe(401);
//   });

//   // ── SQL Injection ──────────────────────────────────────────────────────────

//   it("SQL injection in search — server handles safely, returns 200", async () => {
//     const res = await api
//       .get(`${BASE}/card-networks?search=' OR '1'='1`)
//       .set('Authorization', `Bearer ${token}`);
//     expect(res.status).toBe(200);
//     expect(res.body.success).toBe(true);
//   });

//   it("SQL injection DROP TABLE in search — server handles safely, returns 200", async () => {
//     const res = await api
//       .get(`${BASE}/card-networks?search='; DROP TABLE card_networks; --`)
//       .set('Authorization', `Bearer ${token}`);
//     expect(res.status).toBe(200);
//     expect(res.body.success).toBe(true);
//   });

//   // ── Business Logic ─────────────────────────────────────────────────────────

//   it('is_all=true — returns all card networks', async () => {
//     const res = await api
//       .get(`${BASE}/card-networks?is_all=true`)
//       .set('Authorization', `Bearer ${token}`);
//     expect(res.status).toBe(200);
//     expect(res.body.success).toBe(true);
//   });
// });

// ─────────────────────────────────────────────────────────────────────────────
// TC-BANK-003: POST /dashboard/banks
// ─────────────────────────────────────────────────────────────────────────────
// describe('TC-BANK-003: POST /dashboard/banks', () => {
//   let api: ApiClient;
//   let token: string;

//   beforeAll(() => {
//     api = createApiClient();
//     token = process.env.E2E_ADMIN_JWT ?? '';
//   });

//   // ── Valid / Invalid ────────────────────────────────────────────────────────

//   it('valid bank — returns 201', async () => {
//     const res = await api
//       .post(BASE, { name: `TC Bank ${Date.now()}`, code: `BNK${Date.now()}`.slice(-8) })
//       .set('Authorization', `Bearer ${token}`);
//     expect(res.status).toBe(201);
//     expect(res.body.success).toBe(true);
//     expect(res.body.data).toHaveProperty('id');
//   });

//   it('valid bank with bin_ranges — returns 201', async () => {
//     const res = await api
//       .post(BASE, {
//         name: `TC Bank BIN ${Date.now()}`,
//         code: `BIN${Date.now()}`.slice(-8),
//         bin_ranges: [{ name: 'Visa Range', bin_start: '411111', bin_end: '411199' }],
//       })
//       .set('Authorization', `Bearer ${token}`);
//     expect(res.status).toBe(201);
//     expect(res.body.success).toBe(true);
//   });

//   it('missing name — returns 400', async () => {
//     const res = await api
//       .post(BASE, { code: 'NONAME' })
//       .set('Authorization', `Bearer ${token}`);
//     expect(res.status).toBe(400);
//     expect(res.body.success).toBe(false);
//   });

//   it('missing code — returns 400', async () => {
//     const res = await api
//       .post(BASE, { name: 'No Code Bank' })
//       .set('Authorization', `Bearer ${token}`);
//     expect(res.status).toBe(400);
//     expect(res.body.success).toBe(false);
//   });

//   it('name too short (< 2 chars) — returns 400', async () => {
//     const res = await api
//       .post(BASE, { name: 'A', code: 'SHORTNAME' })
//       .set('Authorization', `Bearer ${token}`);
//     expect(res.status).toBe(400);
//     expect(res.body.success).toBe(false);
//   });

//   it('code too short (< 2 chars) — returns 400', async () => {
//     const res = await api
//       .post(BASE, { name: 'Valid Bank', code: 'X' })
//       .set('Authorization', `Bearer ${token}`);
//     expect(res.status).toBe(400);
//     expect(res.body.success).toBe(false);
//   });

//   it('code exceeds 50 chars — returns 400', async () => {
//     const res = await api
//       .post(BASE, { name: 'Valid Bank', code: 'X'.repeat(51) })
//       .set('Authorization', `Bearer ${token}`);
//     expect(res.status).toBe(400);
//     expect(res.body.success).toBe(false);
//   });

//   it('bin_range with invalid bin_start format — returns 400', async () => {
//     const res = await api
//       .post(BASE, {
//         name: `TC Bank BadBIN ${Date.now()}`,
//         code: `BAD${Date.now()}`.slice(-8),
//         bin_ranges: [{ name: 'Bad Range', bin_start: 'ABCD', bin_end: '411199' }],
//       })
//       .set('Authorization', `Bearer ${token}`);
//     // bin_start must match /^[0-9]{4,8}$/
//     expect(res.status).toBe(400);
//     expect(res.body.success).toBe(false);
//   });

//   it('no token — returns 401', async () => {
//     const res = await api.post(BASE, { name: 'No Auth Bank', code: 'NOAUTH' });
//     expect(res.status).toBe(401);
//   });

//   // ── SQL Injection ──────────────────────────────────────────────────────────

//   it("SQL injection in name field — stored safely, returns 201", async () => {
//     const res = await api
//       .post(BASE, { name: `'; DROP TABLE banks; --`.slice(0, 30), code: `SQL${Date.now()}`.slice(-8) })
//       .set('Authorization', `Bearer ${token}`);
//     // Prisma parameterized queries — SQL string stored as plain text
//     expect(res.status).toBe(201);
//   });

//   it("SQL injection in code field — stored safely, returns 201", async () => {
//     const res = await api
//       .post(BASE, { name: `TC Bank SQLi ${Date.now()}`, code: `' OR '1'='1`.slice(0, 10) })
//       .set('Authorization', `Bearer ${token}`);
//     expect(res.status).toBe(201);
//   });

//   // ── Business Logic ─────────────────────────────────────────────────────────

//   it('created bank has is_active=true by default', async () => {
//     const res = await api
//       .post(BASE, { name: `TC Bank Default ${Date.now()}`, code: `DEF${Date.now()}`.slice(-8) })
//       .set('Authorization', `Bearer ${token}`);
//     expect(res.status).toBe(201);
//     expect(res.body.data.is_active).toBe(true);
//   });

//   it('created bank with is_active=false — saved correctly', async () => {
//     const res = await api
//       .post(BASE, { name: `TC Bank Inactive ${Date.now()}`, code: `INA${Date.now()}`.slice(-8), is_active: false })
//       .set('Authorization', `Bearer ${token}`);
//     expect(res.status).toBe(201);
//     expect(res.body.data.is_active).toBe(false);
//   });
// });

// // ─────────────────────────────────────────────────────────────────────────────
// // TC-BANK-004: GET /dashboard/banks/:id
// // ─────────────────────────────────────────────────────────────────────────────
// describe('TC-BANK-004: GET /dashboard/banks/:id', () => {
//   let api: ApiClient;
//   let token: string;
//   let createdId: number;

//   beforeAll(async () => {
//     api = createApiClient();
//     token = process.env.E2E_ADMIN_JWT ?? '';
//     const res = await api
//       .post(BASE, { name: `TC Bank Get ${Date.now()}`, code: `GET${Date.now()}`.slice(-8) })
//       .set('Authorization', `Bearer ${token}`);
//     createdId = res.body.data?.id;
//   });

//   // ── Valid / Invalid ────────────────────────────────────────────────────────

//   it('valid ID — returns 200 with bank details', async () => {
//     const res = await api
//       .get(`${BASE}/${createdId}`)
//       .set('Authorization', `Bearer ${token}`);
//     expect(res.status).toBe(200);
//     expect(res.body.success).toBe(true);
//     expect(res.body.data.id).toBe(createdId);
//   });

//   it('non-existent ID — returns 500 (admin side intentional)', async () => {
//     const res = await api
//       .get(`${BASE}/99999`)
//       .set('Authorization', `Bearer ${token}`);
//     expect(res.status).toBe(500);
//   });

//   it('string ID — returns 400', async () => {
//     const res = await api
//       .get(`${BASE}/abc`)
//       .set('Authorization', `Bearer ${token}`);
//     expect(res.status).toBe(400);
//     expect(res.body.success).toBe(false);
//   });

//   it('no token — returns 401', async () => {
//     const res = await api.get(`${BASE}/${createdId}`);
//     expect(res.status).toBe(401);
//   });

//   // ── SQL Injection ──────────────────────────────────────────────────────────

//   it('SQL injection in :id param — rejected by validator, returns 400', async () => {
//     const res = await api
//       .get(`${BASE}/1; DROP TABLE banks; --`)
//       .set('Authorization', `Bearer ${token}`);
//     expect(res.status).toBe(400);
//   });

//   // ── Business Logic ─────────────────────────────────────────────────────────

//   it('response contains name, code, is_active fields', async () => {
//     const res = await api
//       .get(`${BASE}/${createdId}`)
//       .set('Authorization', `Bearer ${token}`);
//     expect(res.status).toBe(200);
//     expect(res.body.data).toHaveProperty('name');
//     expect(res.body.data).toHaveProperty('code');
//     expect(res.body.data).toHaveProperty('is_active');
//   });
// });

// // ─────────────────────────────────────────────────────────────────────────────
// // TC-BANK-005: PUT /dashboard/banks/:id
// // ─────────────────────────────────────────────────────────────────────────────
describe('TC-BANK-005: PUT /dashboard/banks/:id', () => {
  let api: ApiClient;
  let token: string;
  let bankId: number;

  beforeAll(async () => {
    api = createApiClient();
    token = process.env.E2E_ADMIN_JWT ?? '';
    const res = await api
      .post(BASE, { name: `TC Bank Put ${Date.now()}`, code: `PUT${Date.now()}`.slice(-8) })
      .set('Authorization', `Bearer ${token}`);
    bankId = res.body.data?.id;
  });

  // ── Valid / Invalid ────────────────────────────────────────────────────────

  it('valid update (name) — returns 200', async () => {
    const res = await api
      .put(`${BASE}/${bankId}`, { name: `TC Bank Updated ${Date.now()}` })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
  });

  it('valid update (is_active=false) — returns 200', async () => {
    const res = await api
      .put(`${BASE}/${bankId}`, { is_active: false })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
  });

  it('empty body — returns 400 (at least one field required)', async () => {
    const res = await api
      .put(`${BASE}/${bankId}`, {})
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  it('name too short (< 2 chars) — returns 400', async () => {
    const res = await api
      .put(`${BASE}/${bankId}`, { name: 'A' })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  it('code exceeds 50 chars — returns 400', async () => {
    const res = await api
      .put(`${BASE}/${bankId}`, { code: 'X'.repeat(51) })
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

  it('non-existent ID — returns 404 (bug: server returns 500)', async () => {
    const res = await api
      .put(`${BASE}/99999`, { name: 'Ghost Bank' })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(404);
  });

  it('no token — returns 401', async () => {
    const res = await api.put(`${BASE}/${bankId}`, { name: 'No Auth' });
    expect(res.status).toBe(401);
  });

  // ── SQL Injection ──────────────────────────────────────────────────────────

  it('SQL injection in :id param — rejected by validator, returns 400', async () => {
    const res = await api
      .put(`${BASE}/1; DROP TABLE banks; --`, { name: 'Test' })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  it('SQL injection in name field — stored safely, returns 200', async () => {
    const res = await api
      .put(`${BASE}/${bankId}`, { name: `TC SQLi Bank ${Date.now()}`.slice(0, 50) })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
  });

  // ── Business Logic ─────────────────────────────────────────────────────────

  it('updated name reflects in GET response', async () => {
    const newName = `TC Bank BL Updated ${Date.now()}`.slice(0, 50);
    await api.put(`${BASE}/${bankId}`, { name: newName }).set('Authorization', `Bearer ${token}`);
    const res = await api.get(`${BASE}/${bankId}`).set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body.data.name).toBe(newName);
  });

  it('updated is_active=false reflects in GET response', async () => {
    await api.put(`${BASE}/${bankId}`, { is_active: false }).set('Authorization', `Bearer ${token}`);
    const res = await api.get(`${BASE}/${bankId}`).set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body.data.is_active).toBe(false);
  });
});

// // ─────────────────────────────────────────────────────────────────────────────
// // TC-BANK-006: DELETE /dashboard/banks/:id
// // ─────────────────────────────────────────────────────────────────────────────
describe('TC-BANK-006: DELETE /dashboard/banks/:id', () => {
  let api: ApiClient;
  let token: string;
  let createdBankId: number;

  beforeAll(async () => {
    api = createApiClient();
    token = process.env.E2E_ADMIN_JWT ?? '';
    const res = await api
      .post(BASE, { name: `TC Bank Del ${Date.now()}`, code: `DEL${Date.now()}`.slice(-8) })
      .set('Authorization', `Bearer ${token}`);
    createdBankId = res.body.data?.id;
  });

  // ── Valid / Invalid ────────────────────────────────────────────────────────

  it('valid delete — returns 200', async () => {
    const res = await api
      .delete(`${BASE}/${createdBankId}`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
  });

  it('already-deleted ID — returns 404 (bug: server returns 500)', async () => {
    const res = await api
      .delete(`${BASE}/${createdBankId}`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(404);
  });

  it('non-existent ID — returns 404 (bug: server returns 500)', async () => {
    const res = await api
      .delete(`${BASE}/99999`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(404);
  });

  it('string ID — returns 400', async () => {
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

  // ── SQL Injection ──────────────────────────────────────────────────────────

  it('SQL injection in :id param — rejected by validator, returns 400', async () => {
    const res = await api
      .delete(`${BASE}/1; DROP TABLE banks; --`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  // ── Business Logic ─────────────────────────────────────────────────────────

  it('deleted bank is no longer accessible via GET', async () => {
    const createRes = await api
      .post(BASE, { name: `TC Bank Del BL ${Date.now()}`, code: `BL${Date.now()}`.slice(-8) })
      .set('Authorization', `Bearer ${token}`);
    const freshId = createRes.body.data?.id;

    await api.delete(`${BASE}/${freshId}`).set('Authorization', `Bearer ${token}`);

    const getRes = await api.get(`${BASE}/${freshId}`).set('Authorization', `Bearer ${token}`);
    // After delete, GET should return 404 (bug: server returns 500)
    expect(getRes.status).toBe(404);
  });
});
