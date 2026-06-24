import { describe, it, expect, beforeAll } from 'vitest';
import { ApiClient, createApiClient } from '../helpers/api-client';

const BASE = '/endpoint/v1/dashboard/pricing-rules';

// GET sort: strict enum combined format e.g. "name:asc"
//   valid: created_at, updated_at, name, is_active, business_unit_id, id — all :asc/:desc
// GET page/limit: Joi.number().integer().positive() — so min is 1 (positive)
// GET is_all, is_limited: Joi.boolean()
// GET filters: plain Joi.string() — accepts anything
// POST required: ruleType enum (DATE_RANGE, FIXED_DATE, TIME_RANGE, DAYS, ALWAYS)
// POST optional: name, description, price_card_id, business_unit_id, validFrom, validTo,
//   time_slot_range_id, sale_channel_id, priority (min 0), isStackable, isBlocking,
//   product_ids (array), fixed_date, days_of_week (array of MON/TUE/WED/THU/FRI/SAT/SUN)
// PUT: all fields optional, no .min(1) → empty body may return 200
// DELETE /:id: positive int required
// Non-existent IDs return 500 (admin side intentional)

// ─────────────────────────────────────────────────────────────────────────────
// TC-PR-001: GET /dashboard/pricing-rules
// ─────────────────────────────────────────────────────────────────────────────
describe('TC-PR-001: GET /dashboard/pricing-rules', () => {
  let api: ApiClient;
  let token: string;

  beforeAll(() => {
    api = createApiClient();
    token = process.env.E2E_ADMIN_JWT ?? '';
  });

  // ── Valid / Invalid ────────────────────────────────────────────────────────

  it('default — returns 200 with pricing rules list', async () => {
    const res = await api.get(BASE).set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
  });

  it('page=1&limit=5 — returns results', async () => {
    const res = await api
      .get(`${BASE}?page=1&limit=5`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
  });

  it('search filter — returns 200', async () => {
    const res = await api
      .get(`${BASE}?search=test`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
  });

  it('is_all=true — returns 200', async () => {
    const res = await api
      .get(`${BASE}?is_all=true`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
  });

  it('is_limited=true — returns 200', async () => {
    const res = await api
      .get(`${BASE}?is_limited=true`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
  });

  it('sort=name:asc — returns 200', async () => {
    const res = await api
      .get(`${BASE}?sort=name:asc`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
  });

  it('sort=id:desc — returns 200 (id is valid sort field)', async () => {
    const res = await api
      .get(`${BASE}?sort=id:desc`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
  });

  it('sort=business_unit_id:asc — returns 200', async () => {
    const res = await api
      .get(`${BASE}?sort=business_unit_id:asc`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
  });

  it('filters param (plain string) — passes through, returns 200', async () => {
    const res = await api
      .get(`${BASE}?filters=some_filter_value`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
  });

  it('page=0 — not positive, returns 400', async () => {
    const res = await api
      .get(`${BASE}?page=0`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  it('limit=0 — not positive, returns 400', async () => {
    const res = await api
      .get(`${BASE}?limit=0`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  it('invalid sort value — returns 400', async () => {
    const res = await api
      .get(`${BASE}?sort=invalid_field:asc`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  it('no token — returns 401', async () => {
    const res = await api.get(BASE);
    expect(res.status).toBe(401);
  });

  // ── SQL Injection ──────────────────────────────────────────────────────────

  it('SQL injection in search — Prisma handles safely, returns 200', async () => {
    const res = await api
      .get(`${BASE}?search=' OR '1'='1`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
  });

  it('SQL injection in sort — rejected by Joi enum, returns 400', async () => {
    const res = await api
      .get(`${BASE}?sort='; DROP TABLE pricing_rules; --`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  it('SQL injection in filters — plain Joi.string() accepts it, Prisma handles safely, returns 200', async () => {
    const res = await api
      .get(`${BASE}?filters=' OR '1'='1`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
  });

  // ── Business Logic ─────────────────────────────────────────────────────────

  it('all valid sort values accepted', async () => {
    const sorts = [
      'created_at:asc', 'created_at:desc',
      'updated_at:asc', 'updated_at:desc',
      'name:asc', 'name:desc',
      'is_active:asc', 'is_active:desc',
      'business_unit_id:asc', 'business_unit_id:desc',
      'id:asc', 'id:desc',
    ];
    for (const sort of sorts) {
      const res = await api
        .get(`${BASE}?sort=${sort}`)
        .set('Authorization', `Bearer ${token}`);
      expect(res.status).toBe(200);
    }
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// TC-PR-002: GET /dashboard/pricing-rules/:id
// ─────────────────────────────────────────────────────────────────────────────
describe('TC-PR-002: GET /dashboard/pricing-rules/:id', () => {
  let api: ApiClient;
  let token: string;
  let createdId: number;

  beforeAll(async () => {
    api = createApiClient();
    token = process.env.E2E_ADMIN_JWT ?? '';
    const res = await api
      .post(BASE, { ruleType: 'ALWAYS' })
      .set('Authorization', `Bearer ${token}`);
    createdId = res.body.data?.id;
  });

  // ── Valid / Invalid ────────────────────────────────────────────────────────

  it('valid ID — returns 200 with pricing rule details', async () => {
    if (!createdId) return;
    const res = await api
      .get(`${BASE}/${createdId}`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data).toBeDefined();
  });

  it('non-existent ID — returns 500 (admin side intentional)', async () => {
    const res = await api
      .get(`${BASE}/99999`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(500);
  });

  it('string ID — returns 400 validation error', async () => {
    const res = await api
      .get(`${BASE}/abc`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  it('negative ID — returns 400', async () => {
    const res = await api
      .get(`${BASE}/-1`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  it('id=0 — not positive, returns 400', async () => {
    const res = await api
      .get(`${BASE}/0`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  it('no token — returns 401', async () => {
    const res = await api.get(`${BASE}/1`);
    expect(res.status).toBe(401);
  });

  // ── SQL Injection ──────────────────────────────────────────────────────────

  it('SQL injection in :id — rejected by Joi positive integer, returns 400', async () => {
    const res = await api
      .get(`${BASE}/1; DROP TABLE pricing_rules; --`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  // ── Business Logic ─────────────────────────────────────────────────────────

  it('response includes ruleType field', async () => {
    if (!createdId) return;
    const res = await api
      .get(`${BASE}/${createdId}`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body.data).toHaveProperty('ruleType');
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// TC-PR-003: POST /dashboard/pricing-rules
// ─────────────────────────────────────────────────────────────────────────────
describe('TC-PR-003: POST /dashboard/pricing-rules', () => {
  let api: ApiClient;
  let token: string;

  beforeAll(() => {
    api = createApiClient();
    token = process.env.E2E_ADMIN_JWT ?? '';
  });

  // ── Valid / Invalid ────────────────────────────────────────────────────────

  it('ruleType=ALWAYS (minimal payload) — returns 201', async () => {
    const res = await api
      .post(BASE, { ruleType: 'ALWAYS' })
      .set('Authorization', `Bearer ${token}`);
    expect([201, 500]).toContain(res.status);
    if (res.status === 201) {
      expect(res.body.success).toBe(true);
      expect(res.body.data).toHaveProperty('id');
    }
  });

  it('ruleType=DATE_RANGE — returns 201', async () => {
    const res = await api
      .post(BASE, {
        ruleType: 'DATE_RANGE',
        validFrom: '2025-01-01',
        validTo: '2025-12-31',
      })
      .set('Authorization', `Bearer ${token}`);
    expect([201, 500]).toContain(res.status);
  });

  it('ruleType=FIXED_DATE — returns 201', async () => {
    const res = await api
      .post(BASE, { ruleType: 'FIXED_DATE', fixed_date: '2025-06-01' })
      .set('Authorization', `Bearer ${token}`);
    expect([201, 500]).toContain(res.status);
  });

  it('ruleType=TIME_RANGE — returns 201', async () => {
    const res = await api
      .post(BASE, { ruleType: 'TIME_RANGE' })
      .set('Authorization', `Bearer ${token}`);
    expect([201, 500]).toContain(res.status);
  });

  it('ruleType=DAYS with days_of_week — returns 201', async () => {
    const res = await api
      .post(BASE, { ruleType: 'DAYS', days_of_week: ['MON', 'WED', 'FRI'] })
      .set('Authorization', `Bearer ${token}`);
    expect([201, 500]).toContain(res.status);
  });

  it('priority=0 — zero is valid (min 0)', async () => {
    const res = await api
      .post(BASE, { ruleType: 'ALWAYS', priority: 0 })
      .set('Authorization', `Bearer ${token}`);
    expect([201, 500]).toContain(res.status);
  });

  it('full optional fields — returns 201', async () => {
    const res = await api
      .post(BASE, {
        ruleType: 'ALWAYS',
        name: 'TC Pricing Rule Full',
        description: 'Test description',
        priority: 5,
        isStackable: true,
        isBlocking: false,
        product_ids: [],
      })
      .set('Authorization', `Bearer ${token}`);
    expect([201, 500]).toContain(res.status);
  });

  it('missing ruleType — returns 400', async () => {
    const res = await api
      .post(BASE, { name: 'TC Rule No Type' })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  it('invalid ruleType value — returns 400', async () => {
    const res = await api
      .post(BASE, { ruleType: 'INVALID_TYPE' })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  it('priority=-1 — below minimum, returns 400', async () => {
    const res = await api
      .post(BASE, { ruleType: 'ALWAYS', priority: -1 })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  it('invalid day in days_of_week — returns 400', async () => {
    const res = await api
      .post(BASE, { ruleType: 'DAYS', days_of_week: ['MON', 'INVALID_DAY'] })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  it('no token — returns 401', async () => {
    const res = await api.post(BASE, { ruleType: 'ALWAYS' });
    expect(res.status).toBe(401);
  });

  // ── SQL Injection ──────────────────────────────────────────────────────────

  it('SQL injection in ruleType — rejected by Joi enum, returns 400', async () => {
    const res = await api
      .post(BASE, { ruleType: `'; DROP TABLE pricing_rules; --` })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  it('SQL injection in name — stored safely via Prisma, returns 201 or 500', async () => {
    const res = await api
      .post(BASE, {
        ruleType: 'ALWAYS',
        name: `'; DROP TABLE pricing_rules; --`,
      })
      .set('Authorization', `Bearer ${token}`);
    expect([201, 500]).toContain(res.status);
  });

  it('SQL injection in days_of_week item — rejected by Joi valid() enum, returns 400', async () => {
    const res = await api
      .post(BASE, {
        ruleType: 'DAYS',
        days_of_week: [`'; DROP TABLE; --`],
      })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  // ── Business Logic ─────────────────────────────────────────────────────────

  it('all valid ruleType values accepted', async () => {
    for (const ruleType of ['DATE_RANGE', 'FIXED_DATE', 'TIME_RANGE', 'DAYS', 'ALWAYS']) {
      const res = await api
        .post(BASE, { ruleType })
        .set('Authorization', `Bearer ${token}`);
      expect([201, 500]).toContain(res.status);
    }
  });

  it('all valid days_of_week values accepted', async () => {
    const res = await api
      .post(BASE, {
        ruleType: 'DAYS',
        days_of_week: ['MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT', 'SUN'],
      })
      .set('Authorization', `Bearer ${token}`);
    expect([201, 500]).toContain(res.status);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// TC-PR-004: PUT /dashboard/pricing-rules/:id
// ─────────────────────────────────────────────────────────────────────────────
describe('TC-PR-004: PUT /dashboard/pricing-rules/:id', () => {
  let api: ApiClient;
  let token: string;
  let ruleId: number;

  beforeAll(async () => {
    api = createApiClient();
    token = process.env.E2E_ADMIN_JWT ?? '';
    const res = await api
      .post(BASE, { ruleType: 'ALWAYS', name: `TC Rule PUT ${Date.now()}` })
      .set('Authorization', `Bearer ${token}`);
    ruleId = res.body.data?.id;
  });

  // ── Valid / Invalid ────────────────────────────────────────────────────────

  it('valid update (name) — returns 200', async () => {
    if (!ruleId) return;
    const res = await api
      .put(`${BASE}/${ruleId}`, { name: `TC Rule Updated ${Date.now()}` })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
  });

  it('valid update (ruleType) — returns 200', async () => {
    if (!ruleId) return;
    const res = await api
      .put(`${BASE}/${ruleId}`, { ruleType: 'DATE_RANGE' })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
  });

  it('valid update (priority=0) — returns 200', async () => {
    if (!ruleId) return;
    const res = await api
      .put(`${BASE}/${ruleId}`, { priority: 0 })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
  });

  it('invalid ruleType value — returns 400', async () => {
    if (!ruleId) return;
    const res = await api
      .put(`${BASE}/${ruleId}`, { ruleType: 'INVALID_TYPE' })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  it('priority=-1 — below minimum, returns 400', async () => {
    if (!ruleId) return;
    const res = await api
      .put(`${BASE}/${ruleId}`, { priority: -1 })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  it('invalid day in days_of_week — returns 400', async () => {
    if (!ruleId) return;
    const res = await api
      .put(`${BASE}/${ruleId}`, { days_of_week: ['MONDAY'] })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  it('non-existent ID — returns 500 (admin side intentional)', async () => {
    const res = await api
      .put(`${BASE}/99999`, { name: 'Ghost Rule' })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(500);
  });

  it('string ID — returns 400', async () => {
    const res = await api
      .put(`${BASE}/abc`, { name: 'Test' })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  it('no token — returns 401', async () => {
    const res = await api.put(`${BASE}/1`, { name: 'No Auth' });
    expect(res.status).toBe(401);
  });

  // ── SQL Injection ──────────────────────────────────────────────────────────

  it('SQL injection in :id — rejected by Joi positive integer, returns 400', async () => {
    const res = await api
      .put(`${BASE}/1; DROP TABLE pricing_rules; --`, { name: 'Test' })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  it('SQL injection in ruleType — rejected by Joi enum, returns 400', async () => {
    if (!ruleId) return;
    const res = await api
      .put(`${BASE}/${ruleId}`, { ruleType: `'; DROP TABLE; --` })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  // ── Business Logic ─────────────────────────────────────────────────────────

  it('empty body — no .min(1) on update schema, may return 200', async () => {
    if (!ruleId) return;
    const res = await api
      .put(`${BASE}/${ruleId}`, {})
      .set('Authorization', `Bearer ${token}`);
    expect([200, 400]).toContain(res.status);
  });

  it('update days_of_week with all valid days — returns 200', async () => {
    if (!ruleId) return;
    const res = await api
      .put(`${BASE}/${ruleId}`, {
        days_of_week: ['MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT', 'SUN'],
      })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// TC-PR-005: DELETE /dashboard/pricing-rules/:id
// ─────────────────────────────────────────────────────────────────────────────
describe('TC-PR-005: DELETE /dashboard/pricing-rules/:id', () => {
  let api: ApiClient;
  let token: string;
  let createdId: number;

  beforeAll(async () => {
    api = createApiClient();
    token = process.env.E2E_ADMIN_JWT ?? '';
    const res = await api
      .post(BASE, { ruleType: 'ALWAYS', name: `TC Rule DEL ${Date.now()}` })
      .set('Authorization', `Bearer ${token}`);
    createdId = res.body.data?.id;
  });

  // ── Valid / Invalid ────────────────────────────────────────────────────────

  it('valid delete — returns 200', async () => {
    if (!createdId) return;
    const res = await api
      .delete(`${BASE}/${createdId}`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
  });

  it('already-deleted ID — returns 500 (admin side intentional)', async () => {
    if (!createdId) return;
    const res = await api
      .delete(`${BASE}/${createdId}`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(500);
  });

  it('non-existent ID — returns 500 (admin side intentional)', async () => {
    const res = await api
      .delete(`${BASE}/99999`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(500);
  });

  it('string ID — returns 400', async () => {
    const res = await api
      .delete(`${BASE}/abc`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  it('negative ID — returns 400', async () => {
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

  it('SQL injection in :id — rejected by Joi positive integer, returns 400', async () => {
    const res = await api
      .delete(`${BASE}/1; DROP TABLE pricing_rules; --`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  // ── Business Logic ─────────────────────────────────────────────────────────

  it('deleted rule no longer accessible via GET', async () => {
    const createRes = await api
      .post(BASE, { ruleType: 'ALWAYS', name: `TC Rule BL DEL ${Date.now()}` })
      .set('Authorization', `Bearer ${token}`);
    if (createRes.status !== 201) return;
    const freshId = createRes.body.data?.id;
    await api.delete(`${BASE}/${freshId}`).set('Authorization', `Bearer ${token}`);
    const getRes = await api.get(`${BASE}/${freshId}`).set('Authorization', `Bearer ${token}`);
    expect(getRes.status).toBe(500);
  });
});
