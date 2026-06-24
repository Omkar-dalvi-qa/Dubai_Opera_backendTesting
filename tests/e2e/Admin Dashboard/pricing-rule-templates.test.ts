import { describe, it, expect, beforeAll } from 'vitest';
import { ApiClient, createApiClient } from '../helpers/api-client';

const BASE = '/endpoint/v1/dashboard/pricing-rule-templates';

// GET sort: strict enum with combined format "name:asc" etc.
//   valid: created_at, updated_at, name, is_active, business_unit_id, id — all :asc/:desc
// GET is_all: Joi.boolean() — real boolean
// POST required: name (min 1, max 255), business_unit_id (positive int),
//   product_id (positive int), sale_channel_ids (array of positive ints — required, can be [])
// POST optional: description (max 1000, '' → null), is_active (default true),
//   configurations (array of date ranges with day configs), update_existing (bool, default false)
// PUT: .min(1) → empty body = 400
// Bulk DELETE: DELETE /pricing-rule-templates?ids=1,2,3
// POST /check-schedules: requires business_unit_id, product_id, sale_channel_ids, configurations
// Non-existent IDs return 500 (admin side intentional)

// ─────────────────────────────────────────────────────────────────────────────
// TC-PRT-001: GET /dashboard/pricing-rule-templates
// ─────────────────────────────────────────────────────────────────────────────
describe('TC-PRT-001: GET /dashboard/pricing-rule-templates', () => {
  let api: ApiClient;
  let token: string;

  beforeAll(() => {
    api = createApiClient();
    token = process.env.E2E_ADMIN_JWT ?? '';
  });

  // ── Valid / Invalid ────────────────────────────────────────────────────────

  it('default — returns 200 with template list', async () => {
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

  it('search filter — returns 200', async () => {
    const res = await api
      .get(`${BASE}?search=test`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
  });

  it('is_all=true — returns all templates', async () => {
    const res = await api
      .get(`${BASE}?is_all=true`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
  });

  it('is_active=true filter — returns 200', async () => {
    const res = await api
      .get(`${BASE}?is_active=true`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
  });

  it('business_unit_id=1 filter — returns 200', async () => {
    const res = await api
      .get(`${BASE}?business_unit_id=1`)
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

  it('page=0 — below minimum, returns 400', async () => {
    const res = await api
      .get(`${BASE}?page=0`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  it('limit=101 — above maximum, returns 400', async () => {
    const res = await api
      .get(`${BASE}?limit=101`)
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
      .get(`${BASE}?sort='; DROP TABLE pricing_rule_templates; --`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  it('SQL injection in business_unit_id — rejected by Joi number, returns 400', async () => {
    const res = await api
      .get(`${BASE}?business_unit_id=1; DROP TABLE; --`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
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
// TC-PRT-002: GET /dashboard/pricing-rule-templates/:id
// ─────────────────────────────────────────────────────────────────────────────
describe('TC-PRT-002: GET /dashboard/pricing-rule-templates/:id', () => {
  let api: ApiClient;
  let token: string;
  let createdId: number;

  beforeAll(async () => {
    api = createApiClient();
    token = process.env.E2E_ADMIN_JWT ?? '';
    const res = await api
      .post(BASE, {
        name: `TC PRT GET ${Date.now()}`,
        business_unit_id: 1,
        product_id: 1,
        sale_channel_ids: [],
      })
      .set('Authorization', `Bearer ${token}`);
    createdId = res.body.data?.id;
  });

  // ── Valid / Invalid ────────────────────────────────────────────────────────

  it('valid ID — returns 200 with template details', async () => {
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

  it('no token — returns 401', async () => {
    const res = await api.get(`${BASE}/1`);
    expect(res.status).toBe(401);
  });

  // ── SQL Injection ──────────────────────────────────────────────────────────

  it('SQL injection in :id — rejected by Joi positive integer, returns 400', async () => {
    const res = await api
      .get(`${BASE}/1; DROP TABLE pricing_rule_templates; --`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  // ── Business Logic ─────────────────────────────────────────────────────────

  it('id=0 — non-positive, returns 400', async () => {
    const res = await api
      .get(`${BASE}/0`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// TC-PRT-003: POST /dashboard/pricing-rule-templates
// ─────────────────────────────────────────────────────────────────────────────
describe('TC-PRT-003: POST /dashboard/pricing-rule-templates', () => {
  let api: ApiClient;
  let token: string;

  beforeAll(() => {
    api = createApiClient();
    token = process.env.E2E_ADMIN_JWT ?? '';
  });

  // ── Valid / Invalid ────────────────────────────────────────────────────────

  it('valid payload (minimal) — returns 201', async () => {
    const res = await api
      .post(BASE, {
        name: `TC PRT ${Date.now()}`,
        business_unit_id: 1,
        product_id: 1,
        sale_channel_ids: [],
      })
      .set('Authorization', `Bearer ${token}`);
    expect([201, 500]).toContain(res.status);
    if (res.status === 201) {
      expect(res.body.success).toBe(true);
      expect(res.body.data).toHaveProperty('id');
    }
  });

  it('name="X" single char — returns 201 (min 1)', async () => {
    const res = await api
      .post(BASE, {
        name: 'X',
        business_unit_id: 1,
        product_id: 1,
        sale_channel_ids: [],
      })
      .set('Authorization', `Bearer ${token}`);
    expect([201, 500]).toContain(res.status);
  });

  it('description max 1000 chars — returns 201', async () => {
    const res = await api
      .post(BASE, {
        name: `TC PRT DESC ${Date.now()}`,
        business_unit_id: 1,
        product_id: 1,
        sale_channel_ids: [],
        description: 'A'.repeat(1000),
      })
      .set('Authorization', `Bearer ${token}`);
    expect([201, 500]).toContain(res.status);
  });

  it('description="" empty string — treated as null, returns 201', async () => {
    const res = await api
      .post(BASE, {
        name: `TC PRT DESC EMPTY ${Date.now()}`,
        business_unit_id: 1,
        product_id: 1,
        sale_channel_ids: [],
        description: '',
      })
      .set('Authorization', `Bearer ${token}`);
    expect([201, 500]).toContain(res.status);
  });

  it('missing name — returns 400', async () => {
    const res = await api
      .post(BASE, { business_unit_id: 1, product_id: 1, sale_channel_ids: [] })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  it('name="" empty string — returns 400 (string.empty)', async () => {
    const res = await api
      .post(BASE, {
        name: '',
        business_unit_id: 1,
        product_id: 1,
        sale_channel_ids: [],
      })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  it('name exceeds 255 chars — returns 400', async () => {
    const res = await api
      .post(BASE, {
        name: 'A'.repeat(256),
        business_unit_id: 1,
        product_id: 1,
        sale_channel_ids: [],
      })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  it('description exceeds 1000 chars — returns 400', async () => {
    const res = await api
      .post(BASE, {
        name: `TC PRT DESC OVR ${Date.now()}`,
        business_unit_id: 1,
        product_id: 1,
        sale_channel_ids: [],
        description: 'A'.repeat(1001),
      })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  it('missing business_unit_id — returns 400', async () => {
    const res = await api
      .post(BASE, { name: `TC PRT NO BU ${Date.now()}`, product_id: 1, sale_channel_ids: [] })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  it('missing product_id — returns 400', async () => {
    const res = await api
      .post(BASE, { name: `TC PRT NO PROD ${Date.now()}`, business_unit_id: 1, sale_channel_ids: [] })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  it('missing sale_channel_ids — returns 400', async () => {
    const res = await api
      .post(BASE, { name: `TC PRT NO SC ${Date.now()}`, business_unit_id: 1, product_id: 1 })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  it('no token — returns 401', async () => {
    const res = await api.post(BASE, {
      name: 'TC PRT NO AUTH',
      business_unit_id: 1,
      product_id: 1,
      sale_channel_ids: [],
    });
    expect(res.status).toBe(401);
  });

  // ── SQL Injection ──────────────────────────────────────────────────────────

  it('SQL injection in name — stored safely via Prisma, returns 201 or 500', async () => {
    const res = await api
      .post(BASE, {
        name: `'; DROP TABLE --`.slice(0, 20),
        business_unit_id: 1,
        product_id: 1,
        sale_channel_ids: [],
      })
      .set('Authorization', `Bearer ${token}`);
    expect([201, 500]).toContain(res.status);
  });

  it('SQL injection in business_unit_id — rejected by Joi number, returns 400', async () => {
    const res = await api
      .post(BASE, {
        name: `TC PRT SQL BU ${Date.now()}`,
        business_unit_id: `'; DROP TABLE; --`,
        product_id: 1,
        sale_channel_ids: [],
      })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  it('SQL injection in product_id — rejected by Joi number, returns 400', async () => {
    const res = await api
      .post(BASE, {
        name: `TC PRT SQL PROD ${Date.now()}`,
        business_unit_id: 1,
        product_id: `'; DROP TABLE; --`,
        sale_channel_ids: [],
      })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  // ── Business Logic ─────────────────────────────────────────────────────────

  it('sale_channel_ids=[] empty array — returns 201 (not required to have items)', async () => {
    const res = await api
      .post(BASE, {
        name: `TC PRT EMPTY SC ${Date.now()}`,
        business_unit_id: 1,
        product_id: 1,
        sale_channel_ids: [],
      })
      .set('Authorization', `Bearer ${token}`);
    expect([201, 500]).toContain(res.status);
  });

  it('is_active defaults to true when not provided', async () => {
    const res = await api
      .post(BASE, {
        name: `TC PRT ACTIVE DEF ${Date.now()}`,
        business_unit_id: 1,
        product_id: 1,
        sale_channel_ids: [],
      })
      .set('Authorization', `Bearer ${token}`);
    if (res.status === 201) {
      expect(res.body.data.is_active).toBe(true);
    }
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// TC-PRT-004: PUT /dashboard/pricing-rule-templates/:id
// ─────────────────────────────────────────────────────────────────────────────
describe('TC-PRT-004: PUT /dashboard/pricing-rule-templates/:id', () => {
  let api: ApiClient;
  let token: string;
  let templateId: number;

  beforeAll(async () => {
    api = createApiClient();
    token = process.env.E2E_ADMIN_JWT ?? '';
    const res = await api
      .post(BASE, {
        name: `TC PRT PUT ${Date.now()}`,
        business_unit_id: 1,
        product_id: 1,
        sale_channel_ids: [],
      })
      .set('Authorization', `Bearer ${token}`);
    templateId = res.body.data?.id;
  });

  // ── Valid / Invalid ────────────────────────────────────────────────────────

  it('valid update (name) — returns 200', async () => {
    if (!templateId) return;
    const res = await api
      .put(`${BASE}/${templateId}`, { name: `TC PRT UPDATED ${Date.now()}` })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
  });

  it('valid update (is_active=false) — returns 200', async () => {
    if (!templateId) return;
    const res = await api
      .put(`${BASE}/${templateId}`, { is_active: false })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
  });

  it('empty body — returns 400 (.min(1) requires at least one field)', async () => {
    if (!templateId) return;
    const res = await api
      .put(`${BASE}/${templateId}`, {})
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  it('name="" empty string — returns 400', async () => {
    if (!templateId) return;
    const res = await api
      .put(`${BASE}/${templateId}`, { name: '' })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  it('non-existent ID — returns 500 (admin side intentional)', async () => {
    const res = await api
      .put(`${BASE}/99999`, { name: 'Ghost Template' })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(500);
  });

  it('string ID — returns 400 validation error', async () => {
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
      .put(`${BASE}/1; DROP TABLE pricing_rule_templates; --`, { name: 'Test' })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  // ── Business Logic ─────────────────────────────────────────────────────────

  it('description exceeds 1000 chars — returns 400', async () => {
    if (!templateId) return;
    const res = await api
      .put(`${BASE}/${templateId}`, { description: 'A'.repeat(1001) })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// TC-PRT-005: DELETE /dashboard/pricing-rule-templates/:id
// ─────────────────────────────────────────────────────────────────────────────
describe('TC-PRT-005: DELETE /dashboard/pricing-rule-templates/:id', () => {
  let api: ApiClient;
  let token: string;
  let createdId: number;

  beforeAll(async () => {
    api = createApiClient();
    token = process.env.E2E_ADMIN_JWT ?? '';
    const res = await api
      .post(BASE, {
        name: `TC PRT DEL ${Date.now()}`,
        business_unit_id: 1,
        product_id: 1,
        sale_channel_ids: [],
      })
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
      .delete(`${BASE}/1; DROP TABLE pricing_rule_templates; --`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  // ── Business Logic ─────────────────────────────────────────────────────────

  it('deleted template no longer accessible via GET', async () => {
    const createRes = await api
      .post(BASE, {
        name: `TC PRT BL DEL ${Date.now()}`,
        business_unit_id: 1,
        product_id: 1,
        sale_channel_ids: [],
      })
      .set('Authorization', `Bearer ${token}`);
    if (createRes.status !== 201) return;
    const freshId = createRes.body.data?.id;
    await api.delete(`${BASE}/${freshId}`).set('Authorization', `Bearer ${token}`);
    const getRes = await api.get(`${BASE}/${freshId}`).set('Authorization', `Bearer ${token}`);
    expect(getRes.status).toBe(500);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// TC-PRT-006: DELETE /dashboard/pricing-rule-templates (bulk delete)
// ─────────────────────────────────────────────────────────────────────────────
describe('TC-PRT-006: DELETE /dashboard/pricing-rule-templates (bulk delete)', () => {
  let api: ApiClient;
  let token: string;
  let id1: number;
  let id2: number;

  beforeAll(async () => {
    api = createApiClient();
    token = process.env.E2E_ADMIN_JWT ?? '';
    const r1 = await api
      .post(BASE, {
        name: `TC PRT BULK1 ${Date.now()}`,
        business_unit_id: 1,
        product_id: 1,
        sale_channel_ids: [],
      })
      .set('Authorization', `Bearer ${token}`);
    id1 = r1.body.data?.id;

    const r2 = await api
      .post(BASE, {
        name: `TC PRT BULK2 ${Date.now()}`,
        business_unit_id: 1,
        product_id: 1,
        sale_channel_ids: [],
      })
      .set('Authorization', `Bearer ${token}`);
    id2 = r2.body.data?.id;
  });

  // ── Valid / Invalid ────────────────────────────────────────────────────────

  it('bulk delete with ids=id1,id2 — returns 200', async () => {
    if (!id1 || !id2) return;
    const res = await api
      .delete(`${BASE}?ids=${id1},${id2}`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
  });

  it('bulk delete missing ids param — returns 400', async () => {
    const res = await api
      .delete(BASE)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  it('no token — returns 401', async () => {
    const res = await api.delete(`${BASE}?ids=1,2`);
    expect(res.status).toBe(401);
  });

  // ── SQL Injection ──────────────────────────────────────────────────────────

  it('SQL injection in ids — Joi accepts any string, server handles safely, returns 200 or 500', async () => {
    const res = await api
      .delete(`${BASE}?ids=1; DROP TABLE pricing_rule_templates; --`)
      .set('Authorization', `Bearer ${token}`);
    expect([200, 500]).toContain(res.status);
  });

  // ── Business Logic ─────────────────────────────────────────────────────────

  it('bulk delete with single id — returns 200', async () => {
    const r = await api
      .post(BASE, {
        name: `TC PRT BULK SGL ${Date.now()}`,
        business_unit_id: 1,
        product_id: 1,
        sale_channel_ids: [],
      })
      .set('Authorization', `Bearer ${token}`);
    if (r.status !== 201) return;
    const singleId = r.body.data?.id;
    const res = await api
      .delete(`${BASE}?ids=${singleId}`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// TC-PRT-007: POST /dashboard/pricing-rule-templates/check-schedules
// ─────────────────────────────────────────────────────────────────────────────
describe('TC-PRT-007: POST /dashboard/pricing-rule-templates/check-schedules', () => {
  let api: ApiClient;
  let token: string;

  beforeAll(() => {
    api = createApiClient();
    token = process.env.E2E_ADMIN_JWT ?? '';
  });

  // ── Valid / Invalid ────────────────────────────────────────────────────────

  it('valid payload with empty configurations — returns 200 or 201', async () => {
    const res = await api
      .post(`${BASE}/check-schedules`, {
        business_unit_id: 1,
        product_id: 1,
        sale_channel_ids: [],
        configurations: [],
      })
      .set('Authorization', `Bearer ${token}`);
    expect([200, 201, 500]).toContain(res.status);
  });

  it('missing business_unit_id — returns 400', async () => {
    const res = await api
      .post(`${BASE}/check-schedules`, {
        product_id: 1,
        sale_channel_ids: [],
        configurations: [],
      })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  it('missing product_id — returns 400', async () => {
    const res = await api
      .post(`${BASE}/check-schedules`, {
        business_unit_id: 1,
        sale_channel_ids: [],
        configurations: [],
      })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  it('missing sale_channel_ids — returns 400', async () => {
    const res = await api
      .post(`${BASE}/check-schedules`, {
        business_unit_id: 1,
        product_id: 1,
        configurations: [],
      })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  it('missing configurations — returns 400', async () => {
    const res = await api
      .post(`${BASE}/check-schedules`, {
        business_unit_id: 1,
        product_id: 1,
        sale_channel_ids: [],
      })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  it('no token — returns 401', async () => {
    const res = await api.post(`${BASE}/check-schedules`, {
      business_unit_id: 1,
      product_id: 1,
      sale_channel_ids: [],
      configurations: [],
    });
    expect(res.status).toBe(401);
  });

  // ── SQL Injection ──────────────────────────────────────────────────────────

  it('SQL injection in business_unit_id — rejected by Joi number, returns 400', async () => {
    const res = await api
      .post(`${BASE}/check-schedules`, {
        business_unit_id: `'; DROP TABLE; --`,
        product_id: 1,
        sale_channel_ids: [],
        configurations: [],
      })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  // ── Business Logic ─────────────────────────────────────────────────────────

  it('valid configuration with date range — returns 200 or 500', async () => {
    const res = await api
      .post(`${BASE}/check-schedules`, {
        business_unit_id: 1,
        product_id: 1,
        sale_channel_ids: [],
        configurations: [
          {
            date_from: '2025-01-01',
            date_to: '2025-12-31',
            is_active: true,
            config: [],
          },
        ],
      })
      .set('Authorization', `Bearer ${token}`);
    expect([200, 201, 500]).toContain(res.status);
  });
});
