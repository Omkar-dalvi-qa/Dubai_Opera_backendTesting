import { describe, it, expect, beforeAll } from 'vitest';
import { ApiClient, createApiClient } from '../helpers/api-client';

const BASE = '/endpoint/v1/dashboard/access-rules';

// ─────────────────────────────────────────────────────────────────────────────
// TC-AR-001: GET /dashboard/access-rules/:id
// ─────────────────────────────────────────────────────────────────────────────
describe('TC-AR-001: GET /dashboard/access-rules/:id', () => {
  let api: ApiClient;
  let token: string;
  let createdId: number;

  beforeAll(async () => {
    api = createApiClient();
    token = process.env.E2E_ADMIN_JWT ?? '';
    // Create a fresh access rule to use across tests
    const res = await api
      .post(BASE, { ruleType: 'USAGE_LIMIT', maxTotalUses: 100 })
      .set('Authorization', `Bearer ${token}`);
    createdId = res.body.data?.id;
  });

  // ── Valid / Invalid ────────────────────────────────────────────────────────

  it('valid ID — returns 200 with access rule details', async () => {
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

  it("SQL injection in :id param — rejected by validator, returns 400", async () => {
    const res = await api
      .get(`${BASE}/1; DROP TABLE access_rules; --`)
      .set('Authorization', `Bearer ${token}`);
    // Joi validates :id as positive integer — SQL string never reaches the DB
    expect(res.status).toBe(400);
  });

  it("SQL injection OR in :id param — rejected by validator, returns 400", async () => {
    const res = await api
      .get(`${BASE}/1 OR 1=1`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  // ── Business Logic ─────────────────────────────────────────────────────────

  it('response contains ruleType field', async () => {
    const res = await api
      .get(`${BASE}/${createdId}`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    // Access rule must always return what type of rule it is
    expect(res.body.data).toHaveProperty('ruleType');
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
// TC-AR-002: PUT /dashboard/access-rules/:id
// ─────────────────────────────────────────────────────────────────────────────
describe('TC-AR-002: PUT /dashboard/access-rules/:id', () => {
  let api: ApiClient;
  let token: string;
  let createdId: number;

  beforeAll(async () => {
    api = createApiClient();
    token = process.env.E2E_ADMIN_JWT ?? '';
    const res = await api
      .post(BASE, { ruleType: 'USAGE_LIMIT', maxTotalUses: 50 })
      .set('Authorization', `Bearer ${token}`);
    createdId = res.body.data?.id;
  });

  // ── Valid / Invalid ────────────────────────────────────────────────────────

  it('valid update (maxTotalUses) — returns 200', async () => {
    const res = await api
      .put(`${BASE}/${createdId}`, { maxTotalUses: 200 })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
  });

  it('valid update (is_active=false) — returns 200', async () => {
    const res = await api
      .put(`${BASE}/${createdId}`, { is_active: false })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
  });

  it('valid update (ruleType change) — returns 200', async () => {
    const res = await api
      .put(`${BASE}/${createdId}`, { ruleType: 'DATE_RANGE' })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
  });

  it('invalid ruleType — returns 400', async () => {
    const res = await api
      .put(`${BASE}/${createdId}`, { ruleType: 'INVALID_TYPE' })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  it('invalid validFrom format — returns 400', async () => {
    const res = await api
      .put(`${BASE}/${createdId}`, { validFrom: 'not-a-date' })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  it('maxDailyUses=-1 negative — returns 400', async () => {
    const res = await api
      .put(`${BASE}/${createdId}`, { maxDailyUses: -1 })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  it('string ID — returns 400 validation error', async () => {
    const res = await api
      .put(`${BASE}/abc`, { maxTotalUses: 10 })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  it('non-existent ID — returns 404 (bug: server returns 500)', async () => {
    const res = await api
      .put(`${BASE}/99999`, { maxTotalUses: 10 })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(404);
  });

  it('no token — returns 401', async () => {
    const res = await api.put(`${BASE}/${createdId}`, { maxTotalUses: 10 });
    expect(res.status).toBe(401);
  });

  // ── SQL Injection ──────────────────────────────────────────────────────────

  it("SQL injection in :id param — rejected by validator, returns 400", async () => {
    const res = await api
      .put(`${BASE}/1; DROP TABLE access_rules; --`, { maxTotalUses: 10 })
      .set('Authorization', `Bearer ${token}`);
    // Joi validates :id as positive integer — SQL string never reaches the DB
    expect(res.status).toBe(400);
  });

  it("SQL injection in ruleType field — rejected by Joi enum, returns 400", async () => {
    const res = await api
      .put(`${BASE}/${createdId}`, { ruleType: "'; DROP TABLE access_rules; --" })
      .set('Authorization', `Bearer ${token}`);
    // Joi validates ruleType against enum — SQL string is rejected at validation layer
    expect(res.status).toBe(400);
  });

  // ── Business Logic ─────────────────────────────────────────────────────────

  it('updated maxTotalUses is reflected in GET response', async () => {
    await api
      .put(`${BASE}/${createdId}`, { maxTotalUses: 999 })
      .set('Authorization', `Bearer ${token}`);
    const res = await api
      .get(`${BASE}/${createdId}`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body.data.maxTotalUses).toBe(999);
  });

  it('validFrom must be valid ISO date — rejects non-ISO string', async () => {
    const res = await api
      .put(`${BASE}/${createdId}`, { validFrom: '31-12-2025' })
      .set('Authorization', `Bearer ${token}`);
    // Must be ISO format (YYYY-MM-DD), not DD-MM-YYYY
    expect(res.status).toBe(400);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// TC-AR-003: DELETE /dashboard/access-rules/:id
// ─────────────────────────────────────────────────────────────────────────────
describe('TC-AR-003: DELETE /dashboard/access-rules/:id', () => {
  let api: ApiClient;
  let token: string;
  let createdId: number;

  beforeAll(async () => {
    api = createApiClient();
    token = process.env.E2E_ADMIN_JWT ?? '';
    const res = await api
      .post(BASE, { ruleType: 'FIXED_DATE', fixed_date: '2099-01-01' })
      .set('Authorization', `Bearer ${token}`);
    createdId = res.body.data?.id;
  });

  // ── Valid / Invalid ────────────────────────────────────────────────────────

  it('valid delete — returns 200', async () => {
    const res = await api
      .delete(`${BASE}/${createdId}`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
  });

  it('already-deleted ID — returns 404 (bug: server returns 500)', async () => {
    const res = await api
      .delete(`${BASE}/${createdId}`)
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

  it("SQL injection in :id param — rejected by validator, returns 400", async () => {
    const res = await api
      .delete(`${BASE}/1; DROP TABLE access_rules; --`)
      .set('Authorization', `Bearer ${token}`);
    // Joi validates :id as positive integer — SQL never reaches DB
    expect(res.status).toBe(400);
  });

  it("SQL injection OR in :id param — rejected by validator, returns 400", async () => {
    const res = await api
      .delete(`${BASE}/1 OR 1=1`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  // ── Business Logic ─────────────────────────────────────────────────────────

  it('deleted rule is no longer accessible via GET', async () => {
    // Create a fresh rule, delete it, then confirm GET returns 500 (not found)
    const createRes = await api
      .post(BASE, { ruleType: 'USAGE_LIMIT', maxTotalUses: 10 })
      .set('Authorization', `Bearer ${token}`);
    const freshId = createRes.body.data?.id;

    await api
      .delete(`${BASE}/${freshId}`)
      .set('Authorization', `Bearer ${token}`);

    const getRes = await api
      .get(`${BASE}/${freshId}`)
      .set('Authorization', `Bearer ${token}`);
    // After delete, GET should return 404 (bug: server returns 500)
    expect(getRes.status).toBe(404);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// TC-AR-004: GET /dashboard/access-rules  (list)
// ─────────────────────────────────────────────────────────────────────────────
describe('TC-AR-004: GET /dashboard/access-rules', () => {
  let api: ApiClient;
  let token: string;

  beforeAll(() => {
    api = createApiClient();
    token = process.env.E2E_ADMIN_JWT ?? '';
  });

  // ── Valid / Invalid ────────────────────────────────────────────────────────

  it('default — returns 200 with access rules list', async () => {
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

  it('is_all=true — returns all records', async () => {
    const res = await api
      .get(`${BASE}?is_all=true`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
  });

  it('is_limited=true — returns limited view', async () => {
    const res = await api
      .get(`${BASE}?is_limited=true`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
  });

  it('page=-1 — negative not allowed, returns 400', async () => {
    const res = await api
      .get(`${BASE}?page=-1`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  it('limit=-1 — negative not allowed, returns 400', async () => {
    const res = await api
      .get(`${BASE}?limit=-1`)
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

  it('no token — returns 401', async () => {
    const res = await api.get(BASE);
    expect(res.status).toBe(401);
  });

  // ── SQL Injection ──────────────────────────────────────────────────────────

  it("SQL injection in search — server handles safely, returns 200", async () => {
    const res = await api
      .get(`${BASE}?search=' OR '1'='1`)
      .set('Authorization', `Bearer ${token}`);
    // Prisma uses parameterized queries — SQL treated as plain text, not executed
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
  });

  it("SQL injection DROP TABLE in search — server handles safely, returns 200", async () => {
    const res = await api
      .get(`${BASE}?search='; DROP TABLE access_rules; --`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
  });

  // ── Business Logic ─────────────────────────────────────────────────────────

  it('search by ruleType keyword — returns 200 with filtered results', async () => {
    const res = await api
      .get(`${BASE}?search=USAGE_LIMIT`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
  });

  it('is_all=false — respects pagination, does not return everything', async () => {
    const res = await api
      .get(`${BASE}?is_all=false&limit=2`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body.data.data.length).toBeLessThanOrEqual(2);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// TC-AR-005: POST /dashboard/access-rules  (create)
// ─────────────────────────────────────────────────────────────────────────────
describe('TC-AR-005: POST /dashboard/access-rules', () => {
  let api: ApiClient;
  let token: string;

  beforeAll(() => {
    api = createApiClient();
    token = process.env.E2E_ADMIN_JWT ?? '';
  });

  // ── Valid / Invalid ────────────────────────────────────────────────────────

  it('valid USAGE_LIMIT rule — returns 201', async () => {
    const res = await api
      .post(BASE, { ruleType: 'USAGE_LIMIT', maxTotalUses: 100 })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);
    expect(res.body.data).toHaveProperty('id');
  });

  it('valid DATE_RANGE rule — returns 201', async () => {
    const res = await api
      .post(BASE, {
        ruleType: 'DATE_RANGE',
        validFrom: '2025-01-01',
        validTo: '2099-12-31',
      })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);
    expect(res.body.data).toHaveProperty('id');
  });

  it('valid FIXED_DATE rule — returns 201', async () => {
    const res = await api
      .post(BASE, { ruleType: 'FIXED_DATE', fixed_date: '2099-06-01' })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);
  });

  it('valid RELATIVE_DAYS rule — returns 201', async () => {
    const res = await api
      .post(BASE, { ruleType: 'RELATIVE_DAYS', validDaysFromIssue: 30 })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);
  });

  it('missing ruleType — returns 400 (required field)', async () => {
    const res = await api
      .post(BASE, { maxTotalUses: 100 })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  it('invalid ruleType — returns 400', async () => {
    const res = await api
      .post(BASE, { ruleType: 'INVALID_TYPE' })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  it('maxDailyUses=-1 negative — returns 400', async () => {
    const res = await api
      .post(BASE, { ruleType: 'USAGE_LIMIT', maxDailyUses: -1 })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  it('validFrom invalid date format — returns 400', async () => {
    const res = await api
      .post(BASE, { ruleType: 'DATE_RANGE', validFrom: '31-12-2025' })
      .set('Authorization', `Bearer ${token}`);
    // Must be ISO format YYYY-MM-DD not DD-MM-YYYY
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  it('no token — returns 401', async () => {
    const res = await api.post(BASE, { ruleType: 'USAGE_LIMIT' });
    expect(res.status).toBe(401);
  });

  // ── SQL Injection ──────────────────────────────────────────────────────────

  it("SQL injection in ruleType — rejected by Joi enum, returns 400", async () => {
    const res = await api
      .post(BASE, { ruleType: "'; DROP TABLE access_rules; --" })
      .set('Authorization', `Bearer ${token}`);
    // Joi validates ruleType against allowed enum — SQL string is rejected
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  it("SQL injection in validFrom — rejected by isoDate validator, returns 400", async () => {
    const res = await api
      .post(BASE, {
        ruleType: 'DATE_RANGE',
        validFrom: "' OR '1'='1",
      })
      .set('Authorization', `Bearer ${token}`);
    // Joi validates validFrom as isoDate — SQL string fails date check
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  // ── Business Logic ─────────────────────────────────────────────────────────

  it('created rule has correct ruleType in response', async () => {
    const res = await api
      .post(BASE, { ruleType: 'TIME_RANGE' })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(201);
    expect(res.body.data.ruleType).toBe('TIME_RANGE');
  });

  it('created rule is active by default', async () => {
    const res = await api
      .post(BASE, { ruleType: 'USAGE_LIMIT', maxTotalUses: 50 })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(201);
    // is_active should default to true
    expect(res.body.data.is_active).toBe(true);
  });

  it('created rule with is_active=false — saved correctly', async () => {
    const res = await api
      .post(BASE, { ruleType: 'USAGE_LIMIT', maxTotalUses: 50, is_active: false })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(201);
    expect(res.body.data.is_active).toBe(false);
  });
});
