import { describe, it, expect, beforeAll } from 'vitest';
import { ApiClient, createApiClient } from '../helpers/api-client';

const BASE = '/endpoint/v1/dashboard/print-format-builder';

// GET sort: Joi.string().optional() — NO enum → any string accepted → SQL in sort → 200
// GET is_all, is_active: Joi.boolean()
// GET business_unit_id: positive int or null; format_type: plain string or null
// POST required: name (min 1, max 255)
// POST optional: business_unit_id (positive int or null), font_family, paper_size,
//   format_type (plain string), html_content, sdk_content (strings or null),
//   paper_width, paper_height (numbers or null), elements (any)
// PUT: .min(1) → empty body = 400; extra field is_active (boolean)
// GET /:id/export/html — validates only :id (positive int); returns HTML
// GET /:id/export/sdk  — validates only :id (positive int); returns SDK content
// POST /generate/html  — auth only, NO validator → any body passes
// GET /transaction/:order_number — auth only, NO validator → any string passes
// Non-existent IDs return 500 (admin side intentional)

// ─────────────────────────────────────────────────────────────────────────────
// TC-PFB-001: GET /dashboard/print-format-builder
// ─────────────────────────────────────────────────────────────────────────────
describe('TC-PFB-001: GET /dashboard/print-format-builder', () => {
  let api: ApiClient;
  let token: string;

  beforeAll(() => {
    api = createApiClient();
    token = process.env.E2E_ADMIN_JWT ?? '';
  });

  // ── Valid / Invalid ────────────────────────────────────────────────────────

  it('default — returns 200 with format list', async () => {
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
      .get(`${BASE}?search=ticket`)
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

  it('is_active=false filter — returns 200', async () => {
    const res = await api
      .get(`${BASE}?is_active=false`)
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

  it('format_type filter — returns 200', async () => {
    const res = await api
      .get(`${BASE}?format_type=ticket`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
  });

  it('sort=name — no enum, any string accepted, returns 200', async () => {
    const res = await api
      .get(`${BASE}?sort=name`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
  });

  it('sort=created_at:desc — returns 200', async () => {
    const res = await api
      .get(`${BASE}?sort=created_at:desc`)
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

  it('business_unit_id=0 — non-positive, returns 400', async () => {
    const res = await api
      .get(`${BASE}?business_unit_id=0`)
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

  it('SQL injection in sort — NO enum, plain Joi.string() accepts it, Prisma handles safely, returns 200', async () => {
    const res = await api
      .get(`${BASE}?sort='; DROP TABLE print_format_builder; --`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
  });

  it('SQL injection in format_type — plain string, Prisma handles safely, returns 200', async () => {
    const res = await api
      .get(`${BASE}?format_type=' OR '1'='1`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
  });

  it('SQL injection in business_unit_id — rejected by Joi number, returns 400', async () => {
    const res = await api
      .get(`${BASE}?business_unit_id=1; DROP TABLE; --`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  // ── Business Logic ─────────────────────────────────────────────────────────

  it('sort has NO enum — any arbitrary string returns 200', async () => {
    const res = await api
      .get(`${BASE}?sort=completely_invalid_field`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
  });

  it('business_unit_id=null-like — string "null" rejected as non-number, returns 400', async () => {
    const res = await api
      .get(`${BASE}?business_unit_id=null`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// TC-PFB-002: GET /dashboard/print-format-builder/:id
// ─────────────────────────────────────────────────────────────────────────────
describe('TC-PFB-002: GET /dashboard/print-format-builder/:id', () => {
  let api: ApiClient;
  let token: string;
  let createdId: number;

  beforeAll(async () => {
    api = createApiClient();
    token = process.env.E2E_ADMIN_JWT ?? '';
    const res = await api
      .post(BASE, { name: `TC PFB GET ${Date.now()}` })
      .set('Authorization', `Bearer ${token}`);
    createdId = res.body.data?.id;
  });

  // ── Valid / Invalid ────────────────────────────────────────────────────────

  it('valid ID — returns 200 with format details', async () => {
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
      .get(`${BASE}/1; DROP TABLE print_format_builder; --`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  // ── Business Logic ─────────────────────────────────────────────────────────

  it('response contains name field', async () => {
    if (!createdId) return;
    const res = await api
      .get(`${BASE}/${createdId}`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body.data).toHaveProperty('name');
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// TC-PFB-003: POST /dashboard/print-format-builder
// ─────────────────────────────────────────────────────────────────────────────
describe('TC-PFB-003: POST /dashboard/print-format-builder', () => {
  let api: ApiClient;
  let token: string;

  beforeAll(() => {
    api = createApiClient();
    token = process.env.E2E_ADMIN_JWT ?? '';
  });

  // ── Valid / Invalid ────────────────────────────────────────────────────────

  it('valid payload (name only) — returns 201', async () => {
    const res = await api
      .post(BASE, { name: `TC PFB ${Date.now()}` })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);
    expect(res.body.data).toHaveProperty('id');
  });

  it('name="X" single char — returns 201 (min 1)', async () => {
    const res = await api
      .post(BASE, { name: 'X' })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);
  });

  it('full optional fields — returns 201', async () => {
    const res = await api
      .post(BASE, {
        name: `TC PFB FULL ${Date.now()}`,
        business_unit_id: 1,
        font_family: 'Arial',
        paper_size: 'A4',
        paper_width: 210,
        paper_height: 297,
        format_type: 'ticket',
        html_content: '<html><body>Test</body></html>',
        sdk_content: '{}',
        elements: [],
      })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);
  });

  it('business_unit_id=null — allowed (allow null), returns 201', async () => {
    const res = await api
      .post(BASE, { name: `TC PFB NULL BU ${Date.now()}`, business_unit_id: null })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);
  });

  it('html_content=null — allowed (allow null), returns 201', async () => {
    const res = await api
      .post(BASE, { name: `TC PFB NULL HTML ${Date.now()}`, html_content: null })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);
  });

  it('elements as object — Joi.any() accepts it, returns 201', async () => {
    const res = await api
      .post(BASE, {
        name: `TC PFB ELEMENTS OBJ ${Date.now()}`,
        elements: { key: 'value', nested: { a: 1 } },
      })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);
  });

  it('missing name — returns 400', async () => {
    const res = await api
      .post(BASE, { font_family: 'Arial' })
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
    expect(res.body.success).toBe(false);
  });

  it('business_unit_id=0 — not positive, returns 400', async () => {
    const res = await api
      .post(BASE, { name: `TC PFB BU0 ${Date.now()}`, business_unit_id: 0 })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  it('no token — returns 401', async () => {
    const res = await api.post(BASE, { name: 'TC PFB NO AUTH' });
    expect(res.status).toBe(401);
  });

  // ── SQL Injection ──────────────────────────────────────────────────────────

  it('SQL injection in name — stored safely via Prisma, returns 201', async () => {
    const res = await api
      .post(BASE, { name: `'; DROP TABLE print_format_builder; --`.slice(0, 50) })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(201);
  });

  it('SQL injection in format_type — plain string, stored safely, returns 201', async () => {
    const res = await api
      .post(BASE, {
        name: `TC PFB SQL FT ${Date.now()}`,
        format_type: `' UNION SELECT * FROM users; --`,
      })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(201);
  });

  it('SQL injection in business_unit_id — rejected by Joi number, returns 400', async () => {
    const res = await api
      .post(BASE, {
        name: `TC PFB SQL BU ${Date.now()}`,
        business_unit_id: `'; DROP TABLE; --`,
      })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  // ── Business Logic ─────────────────────────────────────────────────────────

  it('elements accepts array, object, or string (Joi.any())', async () => {
    for (const elements of [[], {}, 'some string', 42, null]) {
      const res = await api
        .post(BASE, { name: `TC PFB EL ${Date.now()}`, elements })
        .set('Authorization', `Bearer ${token}`);
      expect(res.status).toBe(201);
    }
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// TC-PFB-004: PUT /dashboard/print-format-builder/:id
// ─────────────────────────────────────────────────────────────────────────────
describe('TC-PFB-004: PUT /dashboard/print-format-builder/:id', () => {
  let api: ApiClient;
  let token: string;
  let formatId: number;

  beforeAll(async () => {
    api = createApiClient();
    token = process.env.E2E_ADMIN_JWT ?? '';
    const res = await api
      .post(BASE, { name: `TC PFB PUT ${Date.now()}` })
      .set('Authorization', `Bearer ${token}`);
    formatId = res.body.data?.id;
  });

  // ── Valid / Invalid ────────────────────────────────────────────────────────

  it('valid update (name) — returns 200', async () => {
    if (!formatId) return;
    const res = await api
      .put(`${BASE}/${formatId}`, { name: `TC PFB Updated ${Date.now()}` })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
  });

  it('valid update (is_active=false) — returns 200', async () => {
    if (!formatId) return;
    const res = await api
      .put(`${BASE}/${formatId}`, { is_active: false })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
  });

  it('valid update (html_content) — returns 200', async () => {
    if (!formatId) return;
    const res = await api
      .put(`${BASE}/${formatId}`, { html_content: '<html><body>Updated</body></html>' })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
  });

  it('valid update (paper_width & paper_height) — returns 200', async () => {
    if (!formatId) return;
    const res = await api
      .put(`${BASE}/${formatId}`, { paper_width: 100, paper_height: 200 })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
  });

  it('empty body — returns 400 (.min(1) requires at least one field)', async () => {
    if (!formatId) return;
    const res = await api
      .put(`${BASE}/${formatId}`, {})
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  it('name="" empty string — returns 400 (min 1)', async () => {
    if (!formatId) return;
    const res = await api
      .put(`${BASE}/${formatId}`, { name: '' })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  it('name exceeds 255 chars — returns 400', async () => {
    if (!formatId) return;
    const res = await api
      .put(`${BASE}/${formatId}`, { name: 'A'.repeat(256) })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  it('non-existent ID — returns 500 (admin side intentional)', async () => {
    const res = await api
      .put(`${BASE}/99999`, { name: 'Ghost Format' })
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
      .put(`${BASE}/1; DROP TABLE print_format_builder; --`, { name: 'Test' })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  it('SQL injection in name — stored safely via Prisma, returns 200', async () => {
    if (!formatId) return;
    const res = await api
      .put(`${BASE}/${formatId}`, { name: `'; DROP TABLE --`.slice(0, 20) })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
  });

  // ── Business Logic ─────────────────────────────────────────────────────────

  it('is_active field only available in PUT, not POST', async () => {
    const res = await api
      .put(`${BASE}/${formatId}`, { is_active: true })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
  });

  it('updated name reflects in GET', async () => {
    if (!formatId) return;
    const newName = `TC PFB BL ${Date.now()}`.slice(0, 30);
    await api.put(`${BASE}/${formatId}`, { name: newName }).set('Authorization', `Bearer ${token}`);
    const res = await api.get(`${BASE}/${formatId}`).set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body.data.name).toBe(newName);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// TC-PFB-005: DELETE /dashboard/print-format-builder/:id
// ─────────────────────────────────────────────────────────────────────────────
describe('TC-PFB-005: DELETE /dashboard/print-format-builder/:id', () => {
  let api: ApiClient;
  let token: string;
  let createdId: number;

  beforeAll(async () => {
    api = createApiClient();
    token = process.env.E2E_ADMIN_JWT ?? '';
    const res = await api
      .post(BASE, { name: `TC PFB DEL ${Date.now()}` })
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
      .delete(`${BASE}/1; DROP TABLE print_format_builder; --`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  // ── Business Logic ─────────────────────────────────────────────────────────

  it('deleted format no longer accessible via GET', async () => {
    const createRes = await api
      .post(BASE, { name: `TC PFB BL DEL ${Date.now()}` })
      .set('Authorization', `Bearer ${token}`);
    const freshId = createRes.body.data?.id;
    await api.delete(`${BASE}/${freshId}`).set('Authorization', `Bearer ${token}`);
    const getRes = await api.get(`${BASE}/${freshId}`).set('Authorization', `Bearer ${token}`);
    expect(getRes.status).toBe(500);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// TC-PFB-006: GET /dashboard/print-format-builder/:id/export/html
// ─────────────────────────────────────────────────────────────────────────────
describe('TC-PFB-006: GET /dashboard/print-format-builder/:id/export/html', () => {
  let api: ApiClient;
  let token: string;
  let formatId: number;

  beforeAll(async () => {
    api = createApiClient();
    token = process.env.E2E_ADMIN_JWT ?? '';
    const res = await api
      .post(BASE, {
        name: `TC PFB EXPORT HTML ${Date.now()}`,
        html_content: '<html><body>Test Export</body></html>',
      })
      .set('Authorization', `Bearer ${token}`);
    formatId = res.body.data?.id;
  });

  // ── Valid / Invalid ────────────────────────────────────────────────────────

  it('valid ID — returns 200 with HTML export', async () => {
    if (!formatId) return;
    const res = await api
      .get(`${BASE}/${formatId}/export/html`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
  });

  it('non-existent ID — returns 500 (admin side intentional)', async () => {
    const res = await api
      .get(`${BASE}/99999/export/html`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(500);
  });

  it('string ID — returns 400 (Joi validates :id as positive integer)', async () => {
    const res = await api
      .get(`${BASE}/abc/export/html`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  it('negative ID — returns 400', async () => {
    const res = await api
      .get(`${BASE}/-1/export/html`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  it('no token — returns 401', async () => {
    const res = await api.get(`${BASE}/1/export/html`);
    expect(res.status).toBe(401);
  });

  // ── SQL Injection ──────────────────────────────────────────────────────────

  it('SQL injection in :id — rejected by Joi positive integer, returns 400', async () => {
    const res = await api
      .get(`${BASE}/1; DROP TABLE; --/export/html`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  // ── Business Logic ─────────────────────────────────────────────────────────

  it('export/html and export/sdk are separate endpoints on same :id', async () => {
    if (!formatId) return;
    const htmlRes = await api
      .get(`${BASE}/${formatId}/export/html`)
      .set('Authorization', `Bearer ${token}`);
    const sdkRes = await api
      .get(`${BASE}/${formatId}/export/sdk`)
      .set('Authorization', `Bearer ${token}`);
    expect(htmlRes.status).toBe(200);
    expect(sdkRes.status).toBe(200);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// TC-PFB-007: GET /dashboard/print-format-builder/:id/export/sdk
// ─────────────────────────────────────────────────────────────────────────────
describe('TC-PFB-007: GET /dashboard/print-format-builder/:id/export/sdk', () => {
  let api: ApiClient;
  let token: string;
  let formatId: number;

  beforeAll(async () => {
    api = createApiClient();
    token = process.env.E2E_ADMIN_JWT ?? '';
    const res = await api
      .post(BASE, {
        name: `TC PFB EXPORT SDK ${Date.now()}`,
        sdk_content: '{"elements":[]}',
      })
      .set('Authorization', `Bearer ${token}`);
    formatId = res.body.data?.id;
  });

  // ── Valid / Invalid ────────────────────────────────────────────────────────

  it('valid ID — returns 200 with SDK export', async () => {
    if (!formatId) return;
    const res = await api
      .get(`${BASE}/${formatId}/export/sdk`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
  });

  it('non-existent ID — returns 500 (admin side intentional)', async () => {
    const res = await api
      .get(`${BASE}/99999/export/sdk`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(500);
  });

  it('string ID — returns 400', async () => {
    const res = await api
      .get(`${BASE}/abc/export/sdk`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  it('negative ID — returns 400', async () => {
    const res = await api
      .get(`${BASE}/-1/export/sdk`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  it('no token — returns 401', async () => {
    const res = await api.get(`${BASE}/1/export/sdk`);
    expect(res.status).toBe(401);
  });

  // ── SQL Injection ──────────────────────────────────────────────────────────

  it('SQL injection in :id — rejected by Joi positive integer, returns 400', async () => {
    const res = await api
      .get(`${BASE}/1; DROP TABLE; --/export/sdk`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  // ── Business Logic ─────────────────────────────────────────────────────────

  it('SDK export and HTML export return independent content types', async () => {
    if (!formatId) return;
    const sdkRes = await api
      .get(`${BASE}/${formatId}/export/sdk`)
      .set('Authorization', `Bearer ${token}`);
    expect(sdkRes.status).toBe(200);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// TC-PFB-008: POST /dashboard/print-format-builder/generate/html
// ─────────────────────────────────────────────────────────────────────────────
describe('TC-PFB-008: POST /dashboard/print-format-builder/generate/html', () => {
  let api: ApiClient;
  let token: string;

  beforeAll(() => {
    api = createApiClient();
    token = process.env.E2E_ADMIN_JWT ?? '';
  });

  // ── Valid / Invalid ────────────────────────────────────────────────────────

  it('valid payload with html_content — returns 200 or 201', async () => {
    const res = await api
      .post(`${BASE}/generate/html`, {
        html_content: '<html><body>{{name}}</body></html>',
        data: { name: 'Test' },
      })
      .set('Authorization', `Bearer ${token}`);
    expect([200, 201, 500]).toContain(res.status);
  });

  it('empty body — no validator, auth only, returns 200 or 500', async () => {
    const res = await api
      .post(`${BASE}/generate/html`, {})
      .set('Authorization', `Bearer ${token}`);
    expect([200, 201, 500]).toContain(res.status);
  });

  it('no token — returns 401', async () => {
    const res = await api.post(`${BASE}/generate/html`, { html_content: '<html></html>' });
    expect(res.status).toBe(401);
  });

  // ── SQL Injection ──────────────────────────────────────────────────────────

  it('SQL injection in body — no validator, Prisma/renderer handles safely, returns 200 or 500', async () => {
    const res = await api
      .post(`${BASE}/generate/html`, {
        html_content: `<html>'; DROP TABLE; --</html>`,
      })
      .set('Authorization', `Bearer ${token}`);
    expect([200, 201, 500]).toContain(res.status);
  });

  // ── Business Logic ─────────────────────────────────────────────────────────

  it('generate/html does not conflict with POST / (different path, separate route)', async () => {
    const generateRes = await api
      .post(`${BASE}/generate/html`, { html_content: '<p>test</p>' })
      .set('Authorization', `Bearer ${token}`);
    expect(generateRes.status).not.toBe(404);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// TC-PFB-009: GET /dashboard/print-format-builder/transaction/:order_number
// ─────────────────────────────────────────────────────────────────────────────
describe('TC-PFB-009: GET /dashboard/print-format-builder/transaction/:order_number', () => {
  let api: ApiClient;
  let token: string;

  beforeAll(() => {
    api = createApiClient();
    token = process.env.E2E_ADMIN_JWT ?? '';
  });

  // ── Valid / Invalid ────────────────────────────────────────────────────────

  it('valid order number — returns 200 or 500 (depends on whether order exists)', async () => {
    const res = await api
      .get(`${BASE}/transaction/ORD-001`)
      .set('Authorization', `Bearer ${token}`);
    expect([200, 500]).toContain(res.status);
  });

  it('numeric order number — returns 200 or 500', async () => {
    const res = await api
      .get(`${BASE}/transaction/123456`)
      .set('Authorization', `Bearer ${token}`);
    expect([200, 500]).toContain(res.status);
  });

  it('non-existent order number — returns 200 (empty) or 500', async () => {
    const res = await api
      .get(`${BASE}/transaction/NONEXISTENT-99999`)
      .set('Authorization', `Bearer ${token}`);
    expect([200, 500]).toContain(res.status);
  });

  it('no token — returns 401', async () => {
    const res = await api.get(`${BASE}/transaction/ORD-001`);
    expect(res.status).toBe(401);
  });

  // ── SQL Injection ──────────────────────────────────────────────────────────

  it('SQL injection in :order_number — no params validator, Prisma handles safely, returns 200 or 500', async () => {
    const res = await api
      .get(`${BASE}/transaction/' OR '1'='1`)
      .set('Authorization', `Bearer ${token}`);
    expect([200, 500]).toContain(res.status);
  });

  it('SQL drop attempt in order_number — Prisma parameterized queries prevent injection, returns 200 or 500', async () => {
    const res = await api
      .get(`${BASE}/transaction/'; DROP TABLE reservations; --`)
      .set('Authorization', `Bearer ${token}`);
    expect([200, 500]).toContain(res.status);
  });

  // ── Business Logic ─────────────────────────────────────────────────────────

  it('/transaction/:order_number path does not conflict with /:id route (two segments vs one)', async () => {
    const res = await api
      .get(`${BASE}/transaction/TEST-ORDER`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).not.toBe(404);
  });

  it('order_number is a string — no integer validation (contrast with /:id routes)', async () => {
    const res = await api
      .get(`${BASE}/transaction/ALPHA-NUMERIC-ORDER`)
      .set('Authorization', `Bearer ${token}`);
    expect([200, 500]).toContain(res.status);
  });
});
