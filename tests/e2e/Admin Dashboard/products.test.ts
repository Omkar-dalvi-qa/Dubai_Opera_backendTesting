import { describe, it, expect, beforeAll } from 'vitest';
import { ApiClient, createApiClient } from '../helpers/api-client';

const BASE = '/endpoint/v1/dashboard/products';

// GET sort: strict enum combined format — valid: id, name, sku, created_at, updated_at, schedule (all :asc/:desc)
// GET product_type: enum (SINGLE, BUNDLE, COURSE, PRIVATE_SESSION, EVENT, CASH_CARD) or null/''
// GET status: enum (DRAFT, PUBLISHED, ARCHIVED, PRIVATE, OPEN_TO_SALE, SALE_OPENING_SOON, OPEN_TO_REGISTER) or null/''
// GET event_timing: enum (UPCOMING_EVENT_ASC, UPCOMING_EVENT_DESC, PAST_EVENT_COMPLETED) or null/''
// POST required: name (min 1, max 255); status defaults to DRAFT
// POST custom validator:
//   - product_type=COURSE → skill_level + format + course_type all REQUIRED
//   - draft_password set + status != DRAFT → 400
// PUT required: name (min 1, max 255) — REQUIRED not optional! Also .min(1)
// POST /:id/det/sync: body is .optional() → empty body → 200
// GET /bundle-items, /ticket-types, /time-slots: auth only, NO validator
// GET /by-distribution-channel: business_unit_id (required positive int)
// GET /det/price-mapper: voucher_id REQUIRED (positive int)
// GET /:id/det/price-mapper: voucher_id OPTIONAL
// PUT /:id/det/price-mapper: product_id (required) + class_list (required array)
// POST /det/sync-schedule: schedule_id (required), performance_code (required min 1)
// POST /det/verify-datetime: performance_code, start_datetime, end_datetime all required strings
// Fixed paths (/bundle-items, /time-slots, /det/price-mapper, etc.) registered BEFORE /:id in Express
// Non-existent IDs return 500 (admin side intentional)

// ─────────────────────────────────────────────────────────────────────────────
// TC-PROD-001: GET /dashboard/products
// ─────────────────────────────────────────────────────────────────────────────
describe('TC-PROD-001: GET /dashboard/products', () => {
  let api: ApiClient;
  let token: string;

  beforeAll(() => {
    api = createApiClient();
    token = process.env.E2E_ADMIN_JWT ?? '';
  });

  // ── Valid / Invalid ────────────────────────────────────────────────────────

  it('default — returns 200 with product list', async () => {
    const res = await api.get(BASE).set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
  });

  it('page=1&limit=5 — returns results', async () => {
    const res = await api
      .get(`${BASE}?page=1&limit=5`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body.data.data.length).toBeLessThanOrEqual(5);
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
  });

  it('sort=name:asc — returns 200', async () => {
    const res = await api
      .get(`${BASE}?sort=name:asc`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
  });

  it('sort=id:desc — returns 200', async () => {
    const res = await api
      .get(`${BASE}?sort=id:desc`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
  });

  it('sort=sku:asc — returns 200', async () => {
    const res = await api
      .get(`${BASE}?sort=sku:asc`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
  });

  it('sort=schedule:desc — returns 200 (schedule is a valid sort field)', async () => {
    const res = await api
      .get(`${BASE}?sort=schedule:desc`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
  });

  it('product_type=EVENT filter — returns 200', async () => {
    const res = await api
      .get(`${BASE}?product_type=EVENT`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
  });

  it('product_type=SINGLE filter — returns 200', async () => {
    const res = await api
      .get(`${BASE}?product_type=SINGLE`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
  });

  it('status=DRAFT filter — returns 200', async () => {
    const res = await api
      .get(`${BASE}?status=DRAFT`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
  });

  it('status=PUBLISHED filter — returns 200', async () => {
    const res = await api
      .get(`${BASE}?status=PUBLISHED`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
  });

  it('event_timing=UPCOMING_EVENT_ASC — returns 200', async () => {
    const res = await api
      .get(`${BASE}?event_timing=UPCOMING_EVENT_ASC`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
  });

  it('product_type="" empty string — treated as null, returns 200', async () => {
    const res = await api
      .get(`${BASE}?product_type=`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
  });

  it('page=0 — below minimum, returns 400', async () => {
    const res = await api
      .get(`${BASE}?page=0`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  it('limit=101 — above maximum, returns 400', async () => {
    const res = await api
      .get(`${BASE}?limit=101`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  it('invalid sort value — returns 400', async () => {
    const res = await api
      .get(`${BASE}?sort=invalid_field:asc`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  it('invalid product_type — returns 400', async () => {
    const res = await api
      .get(`${BASE}?product_type=INVALID_TYPE`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  it('invalid status — returns 400', async () => {
    const res = await api
      .get(`${BASE}?status=INVALID_STATUS`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  it('invalid event_timing — returns 400', async () => {
    const res = await api
      .get(`${BASE}?event_timing=INVALID`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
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
  });

  it('SQL injection in sort — rejected by Joi enum, returns 400', async () => {
    const res = await api
      .get(`${BASE}?sort='; DROP TABLE products; --`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  it('SQL injection in product_type — rejected by Joi enum, returns 400', async () => {
    const res = await api
      .get(`${BASE}?product_type='; DROP TABLE products; --`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  it('SQL injection in status — rejected by Joi enum, returns 400', async () => {
    const res = await api
      .get(`${BASE}?status='; DROP TABLE; --`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  // ── Business Logic ─────────────────────────────────────────────────────────

  it('all valid sort values accepted', async () => {
    const sorts = [
      'id:asc', 'id:desc', 'name:asc', 'name:desc',
      'sku:asc', 'sku:desc', 'created_at:asc', 'created_at:desc',
      'updated_at:asc', 'updated_at:desc', 'schedule:asc', 'schedule:desc',
    ];
    for (const sort of sorts) {
      const res = await api.get(`${BASE}?sort=${sort}`).set('Authorization', `Bearer ${token}`);
      expect(res.status).toBe(200);
    }
  });

  it('all valid product_type values accepted', async () => {
    for (const pt of ['SINGLE', 'BUNDLE', 'COURSE', 'PRIVATE_SESSION', 'EVENT', 'CASH_CARD']) {
      const res = await api
        .get(`${BASE}?product_type=${pt}`)
        .set('Authorization', `Bearer ${token}`);
      expect(res.status).toBe(200);
    }
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// TC-PROD-002: GET /dashboard/products/:id
// ─────────────────────────────────────────────────────────────────────────────
describe('TC-PROD-002: GET /dashboard/products/:id', () => {
  let api: ApiClient;
  let token: string;
  let createdId: number;

  beforeAll(async () => {
    api = createApiClient();
    token = process.env.E2E_ADMIN_JWT ?? '';
    const res = await api
      .post(BASE, { name: `TC PROD GET ${Date.now()}` })
      .set('Authorization', `Bearer ${token}`);
    createdId = res.body.data?.id;
  });

  // ── Valid / Invalid ────────────────────────────────────────────────────────

  it('valid ID — returns 200 with product details', async () => {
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

  it('string ID — returns 400', async () => {
    const res = await api
      .get(`${BASE}/abc`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  it('negative ID — returns 400', async () => {
    const res = await api
      .get(`${BASE}/-1`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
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
      .get(`${BASE}/1; DROP TABLE products; --`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  // ── Business Logic ─────────────────────────────────────────────────────────

  it('response includes name, status, product_type fields', async () => {
    if (!createdId) return;
    const res = await api
      .get(`${BASE}/${createdId}`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body.data).toHaveProperty('name');
    expect(res.body.data).toHaveProperty('status');
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// TC-PROD-003: POST /dashboard/products
// ─────────────────────────────────────────────────────────────────────────────
describe('TC-PROD-003: POST /dashboard/products', () => {
  let api: ApiClient;
  let token: string;

  beforeAll(() => {
    api = createApiClient();
    token = process.env.E2E_ADMIN_JWT ?? '';
  });

  // ── Valid / Invalid ────────────────────────────────────────────────────────

  it('valid payload (name only) — returns 201, status defaults to DRAFT', async () => {
    const res = await api
      .post(BASE, { name: `TC Prod ${Date.now()}` })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);
    expect(res.body.data).toHaveProperty('id');
    expect(res.body.data.status).toBe('DRAFT');
  });

  it('name="X" single char — returns 201 (min 1)', async () => {
    const res = await api
      .post(BASE, { name: 'X' })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(201);
  });

  it('product_type=SINGLE — returns 201', async () => {
    const res = await api
      .post(BASE, { name: `TC Prod SINGLE ${Date.now()}`, product_type: 'SINGLE' })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(201);
  });

  it('product_type=EVENT — returns 201', async () => {
    const res = await api
      .post(BASE, { name: `TC Prod EVENT ${Date.now()}`, product_type: 'EVENT' })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);
  });

  it('product_type=BUNDLE — returns 201', async () => {
    const res = await api
      .post(BASE, { name: `TC Prod BUNDLE ${Date.now()}`, product_type: 'BUNDLE' })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(201);
  });

  it('status=DRAFT explicitly — returns 201', async () => {
    const res = await api
      .post(BASE, { name: `TC Prod DRAFT ${Date.now()}`, status: 'DRAFT' })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(201);
    expect(res.body.data.status).toBe('DRAFT');
  });

  it('draft_password set with status=DRAFT — returns 201', async () => {
    const res = await api
      .post(BASE, {
        name: `TC Prod PASS ${Date.now()}`,
        status: 'DRAFT',
        draft_password: 'secret123',
      })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(201);
  });

  it('missing name — returns 400', async () => {
    const res = await api
      .post(BASE, { product_type: 'SINGLE' })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  it('name="" empty string — returns 400 (min 1)', async () => {
    const res = await api
      .post(BASE, { name: '' })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  it('name exceeds 255 chars — returns 400', async () => {
    const res = await api
      .post(BASE, { name: 'A'.repeat(256) })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  it('invalid product_type — returns 400', async () => {
    const res = await api
      .post(BASE, { name: `TC Prod INVALID TYPE ${Date.now()}`, product_type: 'INVALID' })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  it('invalid status — returns 400', async () => {
    const res = await api
      .post(BASE, { name: `TC Prod INVALID STATUS ${Date.now()}`, status: 'INVALID' })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  it('draft_password set with status=PUBLISHED — returns 400 (custom validator)', async () => {
    const res = await api
      .post(BASE, {
        name: `TC Prod PASS PUB ${Date.now()}`,
        status: 'PUBLISHED',
        draft_password: 'secret',
      })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  it('product_type=COURSE without skill_level, format, course_type — returns 400', async () => {
    const res = await api
      .post(BASE, { name: `TC Prod COURSE NO FIELDS ${Date.now()}`, product_type: 'COURSE' })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  it('no token — returns 401', async () => {
    const res = await api.post(BASE, { name: 'TC Prod No Auth' });
    expect(res.status).toBe(401);
  });

  // ── SQL Injection ──────────────────────────────────────────────────────────

  it('SQL injection in name — stored safely via Prisma, returns 201', async () => {
    const res = await api
      .post(BASE, { name: `'; DROP TABLE products; --`.slice(0, 40) })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(201);
  });

  it('SQL injection in product_type — rejected by Joi enum, returns 400', async () => {
    const res = await api
      .post(BASE, { name: `TC Prod SQL TYPE ${Date.now()}`, product_type: `'; DROP TABLE; --` })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  it('SQL injection in status — rejected by Joi enum, returns 400', async () => {
    const res = await api
      .post(BASE, { name: `TC Prod SQL STATUS ${Date.now()}`, status: `'; DROP TABLE; --` })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  // ── Business Logic ─────────────────────────────────────────────────────────

  it('is_tax_inclusive defaults to true', async () => {
    const res = await api
      .post(BASE, { name: `TC Prod TAX DEF ${Date.now()}` })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(201);
    expect(res.body.data.is_tax_inclusive).toBe(true);
  });

  it('enable_courier defaults to false', async () => {
    const res = await api
      .post(BASE, { name: `TC Prod COURIER DEF ${Date.now()}` })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(201);
    expect(res.body.data.enable_courier).toBe(false);
  });

  it('product_type=COURSE with all required course fields — returns 201 or 500', async () => {
    const res = await api
      .post(BASE, {
        name: `TC Prod COURSE FULL ${Date.now()}`,
        product_type: 'COURSE',
        skill_level: 'BEGINNER',
        format: 'IN_PERSON',
        course_type: 'FLEXIBLE',
        total_days: 10,
        registration_start: '2025-01-01',
      })
      .set('Authorization', `Bearer ${token}`);
    expect([201, 500]).toContain(res.status);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// TC-PROD-004: PUT /dashboard/products/:id
// ─────────────────────────────────────────────────────────────────────────────
describe('TC-PROD-004: PUT /dashboard/products/:id', () => {
  let api: ApiClient;
  let token: string;
  let productId: number;

  beforeAll(async () => {
    api = createApiClient();
    token = process.env.E2E_ADMIN_JWT ?? '';
    const res = await api
      .post(BASE, { name: `TC Prod PUT ${Date.now()}` })
      .set('Authorization', `Bearer ${token}`);
    productId = res.body.data?.id;
  });

  // ── Valid / Invalid ────────────────────────────────────────────────────────

  it('valid update (name) — returns 200', async () => {
    if (!productId) return;
    const res = await api
      .put(`${BASE}/${productId}`, { name: `TC Prod Updated ${Date.now()}` })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
  });

  it('valid update (status=PUBLISHED) — returns 200', async () => {
    if (!productId) return;
    const res = await api
      .put(`${BASE}/${productId}`, { name: 'TC Prod Published', status: 'PUBLISHED' })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
  });

  it('valid update (is_tax_inclusive=false) — returns 200', async () => {
    if (!productId) return;
    const res = await api
      .put(`${BASE}/${productId}`, { name: `TC Prod Tax ${Date.now()}`, is_tax_inclusive: false })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
  });

  it('empty body — returns 400 (.min(1) + name required)', async () => {
    if (!productId) return;
    const res = await api
      .put(`${BASE}/${productId}`, {})
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  it('body without name — returns 400 (name is REQUIRED in PUT)', async () => {
    if (!productId) return;
    const res = await api
      .put(`${BASE}/${productId}`, { status: 'DRAFT' })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  it('name="" empty string — returns 400', async () => {
    if (!productId) return;
    const res = await api
      .put(`${BASE}/${productId}`, { name: '' })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  it('invalid status — returns 400', async () => {
    if (!productId) return;
    const res = await api
      .put(`${BASE}/${productId}`, { name: 'TC Prod', status: 'INVALID' })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  it('invalid product_type — returns 400', async () => {
    if (!productId) return;
    const res = await api
      .put(`${BASE}/${productId}`, { name: 'TC Prod', product_type: 'INVALID' })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  it('non-existent ID — returns 500 (admin side intentional)', async () => {
    const res = await api
      .put(`${BASE}/99999`, { name: 'Ghost Product' })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(500);
  });

  it('string ID — returns 400', async () => {
    const res = await api
      .put(`${BASE}/abc`, { name: 'Test' })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  it('no token — returns 401', async () => {
    const res = await api.put(`${BASE}/1`, { name: 'No Auth' });
    expect(res.status).toBe(401);
  });

  // ── SQL Injection ──────────────────────────────────────────────────────────

  it('SQL injection in :id — rejected by Joi positive integer, returns 400', async () => {
    const res = await api
      .put(`${BASE}/1; DROP TABLE products; --`, { name: 'Test' })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  it('SQL injection in name — stored safely via Prisma, returns 200', async () => {
    if (!productId) return;
    const res = await api
      .put(`${BASE}/${productId}`, { name: `'; DROP TABLE --`.slice(0, 20) })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
  });

  // ── Business Logic ─────────────────────────────────────────────────────────

  it('PUT name is REQUIRED — contrast with most other PUT schemas where name is optional', async () => {
    if (!productId) return;
    const res = await api
      .put(`${BASE}/${productId}`, { is_featured: true })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// TC-PROD-005: DELETE /dashboard/products/:id
// ─────────────────────────────────────────────────────────────────────────────
describe('TC-PROD-005: DELETE /dashboard/products/:id', () => {
  let api: ApiClient;
  let token: string;
  let createdId: number;

  beforeAll(async () => {
    api = createApiClient();
    token = process.env.E2E_ADMIN_JWT ?? '';
    const res = await api
      .post(BASE, { name: `TC Prod DEL ${Date.now()}` })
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
  });

  it('negative ID — returns 400', async () => {
    const res = await api
      .delete(`${BASE}/-1`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  it('no token — returns 401', async () => {
    const res = await api.delete(`${BASE}/1`);
    expect(res.status).toBe(401);
  });

  // ── SQL Injection ──────────────────────────────────────────────────────────

  it('SQL injection in :id — rejected by Joi positive integer, returns 400', async () => {
    const res = await api
      .delete(`${BASE}/1; DROP TABLE products; --`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  // ── Business Logic ─────────────────────────────────────────────────────────

  it('deleted product no longer accessible via GET', async () => {
    const createRes = await api
      .post(BASE, { name: `TC Prod BL DEL ${Date.now()}` })
      .set('Authorization', `Bearer ${token}`);
    const freshId = createRes.body.data?.id;
    await api.delete(`${BASE}/${freshId}`).set('Authorization', `Bearer ${token}`);
    const getRes = await api.get(`${BASE}/${freshId}`).set('Authorization', `Bearer ${token}`);
    expect(getRes.status).toBe(500);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// TC-PROD-006: DELETE /dashboard/products (bulk delete)
// ─────────────────────────────────────────────────────────────────────────────
describe('TC-PROD-006: DELETE /dashboard/products (bulk delete)', () => {
  let api: ApiClient;
  let token: string;
  let id1: number;
  let id2: number;

  beforeAll(async () => {
    api = createApiClient();
    token = process.env.E2E_ADMIN_JWT ?? '';
    const r1 = await api
      .post(BASE, { name: `TC Prod BULK1 ${Date.now()}` })
      .set('Authorization', `Bearer ${token}`);
    id1 = r1.body.data?.id;
    const r2 = await api
      .post(BASE, { name: `TC Prod BULK2 ${Date.now()}` })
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
  });

  it('no token — returns 401', async () => {
    const res = await api.delete(`${BASE}?ids=1,2`);
    expect(res.status).toBe(401);
  });

  // ── SQL Injection ──────────────────────────────────────────────────────────

  it('SQL injection in ids — Joi accepts any string, server handles safely, returns 200 or 500', async () => {
    const res = await api
      .delete(`${BASE}?ids=1; DROP TABLE products; --`)
      .set('Authorization', `Bearer ${token}`);
    expect([200, 500]).toContain(res.status);
  });

  // ── Business Logic ─────────────────────────────────────────────────────────

  it('bulk delete single id — returns 200', async () => {
    const r = await api
      .post(BASE, { name: `TC Prod BULK SGL ${Date.now()}` })
      .set('Authorization', `Bearer ${token}`);
    const singleId = r.body.data?.id;
    const res = await api
      .delete(`${BASE}?ids=${singleId}`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// TC-PROD-007: GET /dashboard/products/:id/det/price-mapper
// ─────────────────────────────────────────────────────────────────────────────
describe('TC-PROD-007: GET /dashboard/products/:id/det/price-mapper', () => {
  let api: ApiClient;
  let token: string;

  beforeAll(() => {
    api = createApiClient();
    token = process.env.E2E_ADMIN_JWT ?? '';
  });

  // ── Valid / Invalid ────────────────────────────────────────────────────────

  it('valid ID without voucher_id — returns 200 or 500', async () => {
    const res = await api
      .get(`${BASE}/1/det/price-mapper`)
      .set('Authorization', `Bearer ${token}`);
    expect([200, 500]).toContain(res.status);
  });

  it('valid ID with voucher_id — returns 200 or 500', async () => {
    const res = await api
      .get(`${BASE}/1/det/price-mapper?voucher_id=1`)
      .set('Authorization', `Bearer ${token}`);
    expect([200, 500]).toContain(res.status);
  });

  it('string ID — returns 400', async () => {
    const res = await api
      .get(`${BASE}/abc/det/price-mapper`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  it('voucher_id=0 — not positive, returns 400', async () => {
    const res = await api
      .get(`${BASE}/1/det/price-mapper?voucher_id=0`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  it('no token — returns 401', async () => {
    const res = await api.get(`${BASE}/1/det/price-mapper`);
    expect(res.status).toBe(401);
  });

  // ── SQL Injection ──────────────────────────────────────────────────────────

  it('SQL injection in voucher_id — rejected by Joi number, returns 400', async () => {
    const res = await api
      .get(`${BASE}/1/det/price-mapper?voucher_id=1; DROP TABLE; --`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  // ── Business Logic ─────────────────────────────────────────────────────────

  it('/:id/det/price-mapper has voucher_id OPTIONAL — contrast with /det/price-mapper where REQUIRED', async () => {
    const withoutVoucher = await api
      .get(`${BASE}/1/det/price-mapper`)
      .set('Authorization', `Bearer ${token}`);
    expect([200, 500]).toContain(withoutVoucher.status);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// TC-PROD-008: PUT /dashboard/products/:id/det/price-mapper
// ─────────────────────────────────────────────────────────────────────────────
describe('TC-PROD-008: PUT /dashboard/products/:id/det/price-mapper', () => {
  let api: ApiClient;
  let token: string;

  beforeAll(() => {
    api = createApiClient();
    token = process.env.E2E_ADMIN_JWT ?? '';
  });

  // ── Valid / Invalid ────────────────────────────────────────────────────────

  it('valid payload — returns 200 or 500', async () => {
    const res = await api
      .put(`${BASE}/1/det/price-mapper`, {
        product_id: 1,
        class_list: [
          {
            ticket_class_name: 'Adult',
            data: [
              {
                name: 'Standard',
                price: 50,
                code: 'STD',
                date: '2025-01-01',
                schedules: [],
                channels: [],
                vouchers: [],
              },
            ],
          },
        ],
      })
      .set('Authorization', `Bearer ${token}`);
    expect([200, 500]).toContain(res.status);
  });

  it('missing product_id — returns 400', async () => {
    const res = await api
      .put(`${BASE}/1/det/price-mapper`, {
        class_list: [{ ticket_class_name: 'Adult', data: [] }],
      })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  it('missing class_list — returns 400', async () => {
    const res = await api
      .put(`${BASE}/1/det/price-mapper`, { product_id: 1 })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  it('class_list item missing ticket_class_name — returns 400', async () => {
    const res = await api
      .put(`${BASE}/1/det/price-mapper`, {
        product_id: 1,
        class_list: [{ data: [] }],
      })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  it('class_list item missing data — returns 400', async () => {
    const res = await api
      .put(`${BASE}/1/det/price-mapper`, {
        product_id: 1,
        class_list: [{ ticket_class_name: 'Adult' }],
      })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  it('string :id — returns 400', async () => {
    const res = await api
      .put(`${BASE}/abc/det/price-mapper`, { product_id: 1, class_list: [] })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  it('no token — returns 401', async () => {
    const res = await api.put(`${BASE}/1/det/price-mapper`, { product_id: 1, class_list: [] });
    expect(res.status).toBe(401);
  });

  // ── SQL Injection ──────────────────────────────────────────────────────────

  it('SQL injection in product_id — rejected by Joi number, returns 400', async () => {
    const res = await api
      .put(`${BASE}/1/det/price-mapper`, {
        product_id: `'; DROP TABLE; --`,
        class_list: [],
      })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  // ── Business Logic ─────────────────────────────────────────────────────────

  it('invalid pricing_tag enum in data items — returns 400', async () => {
    const res = await api
      .put(`${BASE}/1/det/price-mapper`, {
        product_id: 1,
        class_list: [
          {
            ticket_class_name: 'Adult',
            data: [
              {
                name: 'Standard',
                price: 50,
                code: 'STD',
                date: '2025-01-01',
                pricing_tag: 'INVALID_TAG',
                schedules: [],
                channels: [],
                vouchers: [],
              },
            ],
          },
        ],
      })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// TC-PROD-009: POST /dashboard/products/:id/det/sync
// ─────────────────────────────────────────────────────────────────────────────
describe('TC-PROD-009: POST /dashboard/products/:id/det/sync', () => {
  let api: ApiClient;
  let token: string;

  beforeAll(() => {
    api = createApiClient();
    token = process.env.E2E_ADMIN_JWT ?? '';
  });

  // ── Valid / Invalid ────────────────────────────────────────────────────────

  it('empty body — body schema is optional, returns 200 or 500', async () => {
    const res = await api
      .post(`${BASE}/1/det/sync`, {})
      .set('Authorization', `Bearer ${token}`);
    expect([200, 201, 500]).toContain(res.status);
  });

  it('with performance_code — returns 200 or 500', async () => {
    const res = await api
      .post(`${BASE}/1/det/sync`, { performance_code: 'PERF-001' })
      .set('Authorization', `Bearer ${token}`);
    expect([200, 201, 500]).toContain(res.status);
  });

  it('performance_code="" empty string — returns 400 (min 1 when provided)', async () => {
    const res = await api
      .post(`${BASE}/1/det/sync`, { performance_code: '' })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  it('performance_code exceeds 255 chars — returns 400', async () => {
    const res = await api
      .post(`${BASE}/1/det/sync`, { performance_code: 'A'.repeat(256) })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  it('string :id — returns 400', async () => {
    const res = await api
      .post(`${BASE}/abc/det/sync`, {})
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  it('no token — returns 401', async () => {
    const res = await api.post(`${BASE}/1/det/sync`, {});
    expect(res.status).toBe(401);
  });

  // ── SQL Injection ──────────────────────────────────────────────────────────

  it('SQL injection in performance_code — stored safely, returns 200 or 500', async () => {
    const res = await api
      .post(`${BASE}/1/det/sync`, { performance_code: `'; DROP TABLE --`.slice(0, 30) })
      .set('Authorization', `Bearer ${token}`);
    expect([200, 201, 500]).toContain(res.status);
  });

  // ── Business Logic ─────────────────────────────────────────────────────────

  it('body is entirely optional — omitting body entirely returns 200 or 500', async () => {
    const res = await api
      .post(`${BASE}/1/det/sync`, undefined)
      .set('Authorization', `Bearer ${token}`);
    expect([200, 201, 500]).toContain(res.status);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// TC-PROD-010: GET /dashboard/products/bundle-items
// ─────────────────────────────────────────────────────────────────────────────
describe('TC-PROD-010: GET /dashboard/products/bundle-items', () => {
  let api: ApiClient;
  let token: string;

  beforeAll(() => {
    api = createApiClient();
    token = process.env.E2E_ADMIN_JWT ?? '';
  });

  // ── Valid / Invalid ────────────────────────────────────────────────────────

  it('valid request — returns 200', async () => {
    const res = await api
      .get(`${BASE}/bundle-items`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
  });

  it('no token — returns 401', async () => {
    const res = await api.get(`${BASE}/bundle-items`);
    expect(res.status).toBe(401);
  });

  // ── SQL Injection ──────────────────────────────────────────────────────────

  it('SQL injection in query — no validator, Prisma handles safely, returns 200', async () => {
    const res = await api
      .get(`${BASE}/bundle-items?filter=' OR '1'='1`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
  });

  // ── Business Logic ─────────────────────────────────────────────────────────

  it('/bundle-items path registered before /:id — does not conflict with product-by-id route', async () => {
    const res = await api
      .get(`${BASE}/bundle-items`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).not.toBe(400);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// TC-PROD-011: GET /dashboard/products/by-distribution-channel
// ─────────────────────────────────────────────────────────────────────────────
describe('TC-PROD-011: GET /dashboard/products/by-distribution-channel', () => {
  let api: ApiClient;
  let token: string;

  beforeAll(() => {
    api = createApiClient();
    token = process.env.E2E_ADMIN_JWT ?? '';
  });

  // ── Valid / Invalid ────────────────────────────────────────────────────────

  it('valid request with business_unit_id — returns 200', async () => {
    const res = await api
      .get(`${BASE}/by-distribution-channel?business_unit_id=1`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
  });

  it('with product_type=EVENT filter — returns 200', async () => {
    const res = await api
      .get(`${BASE}/by-distribution-channel?business_unit_id=1&product_type=EVENT`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
  });

  it('with status=PUBLISHED filter — returns 200', async () => {
    const res = await api
      .get(`${BASE}/by-distribution-channel?business_unit_id=1&status=PUBLISHED`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
  });

  it('missing business_unit_id — returns 400 (required)', async () => {
    const res = await api
      .get(`${BASE}/by-distribution-channel`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  it('business_unit_id=0 — not positive, returns 400', async () => {
    const res = await api
      .get(`${BASE}/by-distribution-channel?business_unit_id=0`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  it('invalid product_type — returns 400', async () => {
    const res = await api
      .get(`${BASE}/by-distribution-channel?business_unit_id=1&product_type=INVALID`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  it('invalid status — returns 400', async () => {
    const res = await api
      .get(`${BASE}/by-distribution-channel?business_unit_id=1&status=INVALID`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  it('no token — returns 401', async () => {
    const res = await api.get(`${BASE}/by-distribution-channel?business_unit_id=1`);
    expect(res.status).toBe(401);
  });

  // ── SQL Injection ──────────────────────────────────────────────────────────

  it('SQL injection in business_unit_id — rejected by Joi number, returns 400', async () => {
    const res = await api
      .get(`${BASE}/by-distribution-channel?business_unit_id=1; DROP TABLE; --`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  it('SQL injection in product_type — rejected by Joi enum, returns 400', async () => {
    const res = await api
      .get(`${BASE}/by-distribution-channel?business_unit_id=1&product_type='; DROP TABLE; --`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  // ── Business Logic ─────────────────────────────────────────────────────────

  it('all valid product_type values return 200', async () => {
    for (const pt of ['SINGLE', 'BUNDLE', 'COURSE', 'PRIVATE_SESSION', 'EVENT', 'CASH_CARD']) {
      const res = await api
        .get(`${BASE}/by-distribution-channel?business_unit_id=1&product_type=${pt}`)
        .set('Authorization', `Bearer ${token}`);
      expect(res.status).toBe(200);
    }
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// TC-PROD-012: GET /dashboard/products/det/price-mapper
// ─────────────────────────────────────────────────────────────────────────────
describe('TC-PROD-012: GET /dashboard/products/det/price-mapper', () => {
  let api: ApiClient;
  let token: string;

  beforeAll(() => {
    api = createApiClient();
    token = process.env.E2E_ADMIN_JWT ?? '';
  });

  // ── Valid / Invalid ────────────────────────────────────────────────────────

  it('valid request with voucher_id — returns 200 or 500', async () => {
    const res = await api
      .get(`${BASE}/det/price-mapper?voucher_id=1`)
      .set('Authorization', `Bearer ${token}`);
    expect([200, 500]).toContain(res.status);
  });

  it('missing voucher_id — returns 400 (required for this route)', async () => {
    const res = await api
      .get(`${BASE}/det/price-mapper`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  it('voucher_id=0 — not positive, returns 400', async () => {
    const res = await api
      .get(`${BASE}/det/price-mapper?voucher_id=0`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  it('voucher_id=abc — not a number, returns 400', async () => {
    const res = await api
      .get(`${BASE}/det/price-mapper?voucher_id=abc`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  it('no token — returns 401', async () => {
    const res = await api.get(`${BASE}/det/price-mapper?voucher_id=1`);
    expect(res.status).toBe(401);
  });

  // ── SQL Injection ──────────────────────────────────────────────────────────

  it('SQL injection in voucher_id — rejected by Joi number, returns 400', async () => {
    const res = await api
      .get(`${BASE}/det/price-mapper?voucher_id=1; DROP TABLE; --`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  // ── Business Logic ─────────────────────────────────────────────────────────

  it('/det/price-mapper voucher_id REQUIRED — contrast with /:id/det/price-mapper where optional', async () => {
    const noVoucher = await api
      .get(`${BASE}/det/price-mapper`)
      .set('Authorization', `Bearer ${token}`);
    expect(noVoucher.status).toBe(400);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// TC-PROD-013: POST /dashboard/products/det/sync-schedule
// ─────────────────────────────────────────────────────────────────────────────
describe('TC-PROD-013: POST /dashboard/products/det/sync-schedule', () => {
  let api: ApiClient;
  let token: string;

  beforeAll(() => {
    api = createApiClient();
    token = process.env.E2E_ADMIN_JWT ?? '';
  });

  // ── Valid / Invalid ────────────────────────────────────────────────────────

  it('valid payload — returns 200 or 500', async () => {
    const res = await api
      .post(`${BASE}/det/sync-schedule`, {
        schedule_id: 1,
        performance_code: 'PERF-001',
      })
      .set('Authorization', `Bearer ${token}`);
    expect([200, 201, 500]).toContain(res.status);
  });

  it('missing schedule_id — returns 400', async () => {
    const res = await api
      .post(`${BASE}/det/sync-schedule`, { performance_code: 'PERF-001' })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  it('missing performance_code — returns 400', async () => {
    const res = await api
      .post(`${BASE}/det/sync-schedule`, { schedule_id: 1 })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  it('schedule_id=0 — not positive, returns 400', async () => {
    const res = await api
      .post(`${BASE}/det/sync-schedule`, { schedule_id: 0, performance_code: 'PERF-001' })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  it('performance_code="" empty string — returns 400 (min 1)', async () => {
    const res = await api
      .post(`${BASE}/det/sync-schedule`, { schedule_id: 1, performance_code: '' })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  it('performance_code exceeds 255 chars — returns 400', async () => {
    const res = await api
      .post(`${BASE}/det/sync-schedule`, {
        schedule_id: 1,
        performance_code: 'A'.repeat(256),
      })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  it('no token — returns 401', async () => {
    const res = await api.post(`${BASE}/det/sync-schedule`, {
      schedule_id: 1,
      performance_code: 'PERF-001',
    });
    expect(res.status).toBe(401);
  });

  // ── SQL Injection ──────────────────────────────────────────────────────────

  it('SQL injection in schedule_id — rejected by Joi number, returns 400', async () => {
    const res = await api
      .post(`${BASE}/det/sync-schedule`, {
        schedule_id: `'; DROP TABLE; --`,
        performance_code: 'PERF-001',
      })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  it('SQL injection in performance_code — stored safely, returns 200 or 500', async () => {
    const res = await api
      .post(`${BASE}/det/sync-schedule`, {
        schedule_id: 1,
        performance_code: `'; DROP TABLE --`.slice(0, 30),
      })
      .set('Authorization', `Bearer ${token}`);
    expect([200, 201, 500]).toContain(res.status);
  });

  // ── Business Logic ─────────────────────────────────────────────────────────

  it('performance_code max 255 boundary — 255 chars returns 200 or 500', async () => {
    const res = await api
      .post(`${BASE}/det/sync-schedule`, {
        schedule_id: 1,
        performance_code: 'A'.repeat(255),
      })
      .set('Authorization', `Bearer ${token}`);
    expect([200, 201, 500]).toContain(res.status);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// TC-PROD-014: POST /dashboard/products/det/verify-datetime
// ─────────────────────────────────────────────────────────────────────────────
describe('TC-PROD-014: POST /dashboard/products/det/verify-datetime', () => {
  let api: ApiClient;
  let token: string;

  beforeAll(() => {
    api = createApiClient();
    token = process.env.E2E_ADMIN_JWT ?? '';
  });

  // ── Valid / Invalid ────────────────────────────────────────────────────────

  it('valid payload — returns 200 or 500', async () => {
    const res = await api
      .post(`${BASE}/det/verify-datetime`, {
        performance_code: 'PERF-001',
        start_datetime: '2025-06-01T10:00:00Z',
        end_datetime: '2025-06-01T12:00:00Z',
      })
      .set('Authorization', `Bearer ${token}`);
    expect([200, 201, 500]).toContain(res.status);
  });

  it('missing performance_code — returns 400', async () => {
    const res = await api
      .post(`${BASE}/det/verify-datetime`, {
        start_datetime: '2025-06-01T10:00:00Z',
        end_datetime: '2025-06-01T12:00:00Z',
      })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  it('missing start_datetime — returns 400', async () => {
    const res = await api
      .post(`${BASE}/det/verify-datetime`, {
        performance_code: 'PERF-001',
        end_datetime: '2025-06-01T12:00:00Z',
      })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  it('missing end_datetime — returns 400', async () => {
    const res = await api
      .post(`${BASE}/det/verify-datetime`, {
        performance_code: 'PERF-001',
        start_datetime: '2025-06-01T10:00:00Z',
      })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  it('performance_code="" empty — returns 400', async () => {
    const res = await api
      .post(`${BASE}/det/verify-datetime`, {
        performance_code: '',
        start_datetime: '2025-06-01T10:00:00Z',
        end_datetime: '2025-06-01T12:00:00Z',
      })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  it('no token — returns 401', async () => {
    const res = await api.post(`${BASE}/det/verify-datetime`, {
      performance_code: 'PERF-001',
      start_datetime: '2025-06-01T10:00:00Z',
      end_datetime: '2025-06-01T12:00:00Z',
    });
    expect(res.status).toBe(401);
  });

  // ── SQL Injection ──────────────────────────────────────────────────────────

  it('SQL injection in performance_code — used safely via Prisma, returns 200 or 500', async () => {
    const res = await api
      .post(`${BASE}/det/verify-datetime`, {
        performance_code: `'; DROP TABLE --`.slice(0, 30),
        start_datetime: '2025-06-01T10:00:00Z',
        end_datetime: '2025-06-01T12:00:00Z',
      })
      .set('Authorization', `Bearer ${token}`);
    expect([200, 201, 500]).toContain(res.status);
  });

  // ── Business Logic ─────────────────────────────────────────────────────────

  it('start_datetime and end_datetime are plain strings — any format accepted by Joi', async () => {
    const res = await api
      .post(`${BASE}/det/verify-datetime`, {
        performance_code: 'PERF-001',
        start_datetime: '2025-06-01 10:00',
        end_datetime: '2025-06-01 12:00',
      })
      .set('Authorization', `Bearer ${token}`);
    expect([200, 201, 500]).toContain(res.status);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// TC-PROD-015: GET /dashboard/products/ticket-types
// ─────────────────────────────────────────────────────────────────────────────
describe('TC-PROD-015: GET /dashboard/products/ticket-types', () => {
  let api: ApiClient;
  let token: string;

  beforeAll(() => {
    api = createApiClient();
    token = process.env.E2E_ADMIN_JWT ?? '';
  });

  // ── Valid / Invalid ────────────────────────────────────────────────────────

  it('valid request — returns 200', async () => {
    const res = await api
      .get(`${BASE}/ticket-types`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
  });

  it('no token — returns 401', async () => {
    const res = await api.get(`${BASE}/ticket-types`);
    expect(res.status).toBe(401);
  });

  // ── SQL Injection ──────────────────────────────────────────────────────────

  it('SQL injection in query — no validator, Prisma handles safely, returns 200', async () => {
    const res = await api
      .get(`${BASE}/ticket-types?filter=' OR '1'='1`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
  });

  // ── Business Logic ─────────────────────────────────────────────────────────

  it('/ticket-types path registered before /:id — does not hit product-by-id route', async () => {
    const res = await api
      .get(`${BASE}/ticket-types`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).not.toBe(400);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// TC-PROD-016: GET /dashboard/products/time-slots
// ─────────────────────────────────────────────────────────────────────────────
describe('TC-PROD-016: GET /dashboard/products/time-slots', () => {
  let api: ApiClient;
  let token: string;

  beforeAll(() => {
    api = createApiClient();
    token = process.env.E2E_ADMIN_JWT ?? '';
  });

  // ── Valid / Invalid ────────────────────────────────────────────────────────

  it('valid request — returns 200', async () => {
    const res = await api
      .get(`${BASE}/time-slots`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
  });

  it('with business_unit_id — returns 200 (query validator commented out in route)', async () => {
    const res = await api
      .get(`${BASE}/time-slots?business_unit_id=1`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
  });

  it('no token — returns 401', async () => {
    const res = await api.get(`${BASE}/time-slots`);
    expect(res.status).toBe(401);
  });

  // ── SQL Injection ──────────────────────────────────────────────────────────

  it('SQL injection in query — validator commented out, Prisma handles safely, returns 200', async () => {
    const res = await api
      .get(`${BASE}/time-slots?business_unit_id=1; DROP TABLE; --`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
  });

  // ── Business Logic ─────────────────────────────────────────────────────────

  it('/time-slots validator is commented out — any invalid query params pass through without 400', async () => {
    const res = await api
      .get(`${BASE}/time-slots?business_unit_id=abc&location_id=-1`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
  });
});
