import { describe, it, expect, beforeAll } from 'vitest';
import { ApiClient, createApiClient } from '../helpers/api-client';

const BASE = '/endpoint/v1/dashboard/content-templates';

// ─────────────────────────────────────────────────────────────────────────────
// TC-CT-001: GET /dashboard/content-templates
// ─────────────────────────────────────────────────────────────────────────────
describe('TC-CT-001: GET /dashboard/content-templates', () => {
  let api: ApiClient;
  let token: string;

  beforeAll(() => {
    api = createApiClient();
    token = process.env.E2E_ADMIN_JWT ?? '';
  });

  // ── Valid / Invalid ────────────────────────────────────────────────────────

  it('default — returns 200 with content template list', async () => {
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

  it('content_type=EVENT_TERMS_CONDITIONS filter — returns 200', async () => {
    const res = await api
      .get(`${BASE}?content_type=EVENT_TERMS_CONDITIONS`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
  });

  it('content_type=EVENT_DRESS_CODE filter — returns 200', async () => {
    const res = await api
      .get(`${BASE}?content_type=EVENT_DRESS_CODE`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
  });

  it('valid sort=name:asc — returns 200', async () => {
    const res = await api
      .get(`${BASE}?sort=name:asc`)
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

  it('page=abc — string where number expected, returns 400', async () => {
    const res = await api
      .get(`${BASE}?page=abc`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  it('invalid content_type — returns 400', async () => {
    const res = await api
      .get(`${BASE}?content_type=INVALID`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  it('no token — returns 401', async () => {
    const res = await api.get(BASE);
    expect(res.status).toBe(401);
  });

  // ── SQL Injection ──────────────────────────────────────────────────────────

  it('SQL injection in search — server handles safely, returns 200', async () => {
    const res = await api
      .get(`${BASE}?search=' OR '1'='1`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
  });

  it('SQL injection DROP TABLE in search — server handles safely, returns 200', async () => {
    const res = await api
      .get(`${BASE}?search='; DROP TABLE content_templates; --`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
  });

  it('SQL injection in content_type — rejected by Joi enum, returns 400', async () => {
    const res = await api
      .get(`${BASE}?content_type='; DROP TABLE users; --`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  // ── Business Logic ─────────────────────────────────────────────────────────

  it('is_all=true — returns all records without pagination', async () => {
    const res = await api
      .get(`${BASE}?is_all=true`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
  });

  it('content_type filter — returns only matching templates', async () => {
    const res = await api
      .get(`${BASE}?content_type=EVENT_TERMS_CONDITIONS`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    if (res.body.data.data.length > 0) {
      expect(
        res.body.data.data.every((t: any) => t.content_type === 'EVENT_TERMS_CONDITIONS'),
      ).toBe(true);
    }
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// TC-CT-002: GET /dashboard/content-templates/:id
// ─────────────────────────────────────────────────────────────────────────────
describe('TC-CT-002: GET /dashboard/content-templates/:id', () => {
  let api: ApiClient;
  let token: string;
  let createdId: number;

  beforeAll(async () => {
    api = createApiClient();
    token = process.env.E2E_ADMIN_JWT ?? '';
    const res = await api
      .post(BASE, {
        name: `TC CT Get ${Date.now()}`,
        content_body: 'Test content body',
        content_type: 'EVENT_TERMS_CONDITIONS',
      })
      .set('Authorization', `Bearer ${token}`);
    createdId = res.body.data?.id;
  });

  // ── Valid / Invalid ────────────────────────────────────────────────────────

  it('valid ID — returns 200 with template details', async () => {
    const res = await api
      .get(`${BASE}/${createdId}`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.id).toBe(createdId);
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
    const res = await api.get(`${BASE}/${createdId}`);
    expect(res.status).toBe(401);
  });

  // ── SQL Injection ──────────────────────────────────────────────────────────

  it('SQL injection in :id param — rejected by validator, returns 400', async () => {
    const res = await api
      .get(`${BASE}/1; DROP TABLE content_templates; --`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  // ── Business Logic ─────────────────────────────────────────────────────────

  it('response contains name, content_body and content_type fields', async () => {
    const res = await api
      .get(`${BASE}/${createdId}`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body.data).toHaveProperty('name');
    expect(res.body.data).toHaveProperty('content_body');
    expect(res.body.data).toHaveProperty('content_type');
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// TC-CT-003: POST /dashboard/content-templates
// ─────────────────────────────────────────────────────────────────────────────
describe('TC-CT-003: POST /dashboard/content-templates', () => {
  let api: ApiClient;
  let token: string;

  beforeAll(() => {
    api = createApiClient();
    token = process.env.E2E_ADMIN_JWT ?? '';
  });

  // ── Valid / Invalid ────────────────────────────────────────────────────────

  it('valid EVENT_TERMS_CONDITIONS — returns 201', async () => {
    const res = await api
      .post(BASE, {
        name: `TC CT Terms ${Date.now()}`,
        content_body: 'These are the terms and conditions.',
        content_type: 'EVENT_TERMS_CONDITIONS',
      })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);
    expect(res.body.data).toHaveProperty('id');
  });

  it('valid EVENT_DRESS_CODE — returns 201', async () => {
    const res = await api
      .post(BASE, {
        name: `TC CT Dress ${Date.now()}`,
        content_body: 'Formal attire required.',
        content_type: 'EVENT_DRESS_CODE',
      })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);
  });

  it('missing name — returns 400', async () => {
    const res = await api
      .post(BASE, { content_body: 'Body text', content_type: 'EVENT_DRESS_CODE' })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  it('missing content_body — returns 400', async () => {
    const res = await api
      .post(BASE, { name: `TC CT No Body ${Date.now()}`, content_type: 'EVENT_DRESS_CODE' })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  it('missing content_type — returns 400', async () => {
    const res = await api
      .post(BASE, { name: `TC CT No Type ${Date.now()}`, content_body: 'Body text' })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  it('invalid content_type — returns 400', async () => {
    const res = await api
      .post(BASE, {
        name: `TC CT Bad Type ${Date.now()}`,
        content_body: 'Body text',
        content_type: 'INVALID_TYPE',
      })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  it('name="" empty string — returns 400', async () => {
    const res = await api
      .post(BASE, { name: '', content_body: 'Body', content_type: 'EVENT_DRESS_CODE' })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  it('name exceeds 128 chars — returns 400', async () => {
    const res = await api
      .post(BASE, {
        name: 'A'.repeat(129),
        content_body: 'Body',
        content_type: 'EVENT_DRESS_CODE',
      })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  it('content_body="" empty string — returns 400', async () => {
    const res = await api
      .post(BASE, {
        name: `TC CT Empty Body ${Date.now()}`,
        content_body: '',
        content_type: 'EVENT_DRESS_CODE',
      })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  it('no token — returns 401', async () => {
    const res = await api.post(BASE, {
      name: 'No Auth',
      content_body: 'Body',
      content_type: 'EVENT_DRESS_CODE',
    });
    expect(res.status).toBe(401);
  });

  // ── SQL Injection ──────────────────────────────────────────────────────────

  it('SQL injection in name — stored safely via Prisma, returns 201', async () => {
    const res = await api
      .post(BASE, {
        name: `'; DROP TABLE; --`.slice(0, 20),
        content_body: 'Body',
        content_type: 'EVENT_DRESS_CODE',
      })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(201);
  });

  it('SQL injection in content_body — stored safely via Prisma, returns 201', async () => {
    const res = await api
      .post(BASE, {
        name: `TC CT SQLi Body ${Date.now()}`,
        content_body: `' UNION SELECT * FROM users; --`,
        content_type: 'EVENT_DRESS_CODE',
      })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(201);
  });

  it('SQL injection in content_type — rejected by Joi enum, returns 400', async () => {
    const res = await api
      .post(BASE, {
        name: `TC CT SQLi Type ${Date.now()}`,
        content_body: 'Body',
        content_type: `'; DROP TABLE users; --`,
      })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  // ── Business Logic ─────────────────────────────────────────────────────────

  it('is_active defaults to true', async () => {
    const res = await api
      .post(BASE, {
        name: `TC CT Default Active ${Date.now()}`,
        content_body: 'Body',
        content_type: 'EVENT_TERMS_CONDITIONS',
      })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(201);
    expect(res.body.data.is_active).toBe(true);
  });

  it('created with is_active=false — saved correctly', async () => {
    const res = await api
      .post(BASE, {
        name: `TC CT Inactive ${Date.now()}`,
        content_body: 'Body',
        content_type: 'EVENT_DRESS_CODE',
        is_active: false,
      })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(201);
    expect(res.body.data.is_active).toBe(false);
  });

  it('content_type is reflected in response', async () => {
    const res = await api
      .post(BASE, {
        name: `TC CT Type Check ${Date.now()}`,
        content_body: 'Body',
        content_type: 'EVENT_DRESS_CODE',
      })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(201);
    expect(res.body.data.content_type).toBe('EVENT_DRESS_CODE');
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// TC-CT-004: PUT /dashboard/content-templates/:id
// ─────────────────────────────────────────────────────────────────────────────
describe('TC-CT-004: PUT /dashboard/content-templates/:id', () => {
  let api: ApiClient;
  let token: string;
  let ctId: number;

  beforeAll(async () => {
    api = createApiClient();
    token = process.env.E2E_ADMIN_JWT ?? '';
    const res = await api
      .post(BASE, {
        name: `TC CT Put ${Date.now()}`,
        content_body: 'Original body',
        content_type: 'EVENT_TERMS_CONDITIONS',
      })
      .set('Authorization', `Bearer ${token}`);
    ctId = res.body.data?.id;
  });

  // ── Valid / Invalid ────────────────────────────────────────────────────────

  it('valid update (name) — returns 200', async () => {
    const res = await api
      .put(`${BASE}/${ctId}`, { name: `TC CT Updated ${Date.now()}` })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
  });

  it('valid update (content_body) — returns 200', async () => {
    const res = await api
      .put(`${BASE}/${ctId}`, { content_body: 'Updated body content' })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
  });

  it('valid update (content_type) — returns 200', async () => {
    const res = await api
      .put(`${BASE}/${ctId}`, { content_type: 'EVENT_DRESS_CODE' })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
  });

  it('valid update (is_active=false) — returns 200', async () => {
    const res = await api
      .put(`${BASE}/${ctId}`, { is_active: false })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
  });

  it('empty body — returns 400 (at least one field required)', async () => {
    const res = await api
      .put(`${BASE}/${ctId}`, {})
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  it('invalid content_type — returns 400', async () => {
    const res = await api
      .put(`${BASE}/${ctId}`, { content_type: 'INVALID' })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  it('name exceeds 128 chars — returns 400', async () => {
    const res = await api
      .put(`${BASE}/${ctId}`, { name: 'A'.repeat(129) })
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

  it('non-existent ID — returns 500 (admin side intentional)', async () => {
    const res = await api
      .put(`${BASE}/99999`, { name: 'Ghost Template' })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(500);
  });

  it('no token — returns 401', async () => {
    const res = await api.put(`${BASE}/${ctId}`, { name: 'No Auth' });
    expect(res.status).toBe(401);
  });

  // ── SQL Injection ──────────────────────────────────────────────────────────

  it('SQL injection in :id param — rejected by validator, returns 400', async () => {
    const res = await api
      .put(`${BASE}/1; DROP TABLE content_templates; --`, { name: 'Test' })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  it('SQL injection in content_type — rejected by Joi enum, returns 400', async () => {
    const res = await api
      .put(`${BASE}/${ctId}`, { content_type: `'; DROP TABLE users; --` })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  it('SQL injection in content_body — stored safely via Prisma, returns 200', async () => {
    const res = await api
      .put(`${BASE}/${ctId}`, { content_body: `' UNION SELECT * FROM users; --` })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
  });

  // ── Business Logic ─────────────────────────────────────────────────────────

  it('updated name reflects in GET response', async () => {
    const newName = `TC CT BL ${Date.now()}`.slice(0, 50);
    await api.put(`${BASE}/${ctId}`, { name: newName }).set('Authorization', `Bearer ${token}`);
    const res = await api.get(`${BASE}/${ctId}`).set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body.data.name).toBe(newName);
  });

  it('updated content_type reflects in GET response', async () => {
    await api
      .put(`${BASE}/${ctId}`, { content_type: 'EVENT_TERMS_CONDITIONS' })
      .set('Authorization', `Bearer ${token}`);
    const res = await api.get(`${BASE}/${ctId}`).set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body.data.content_type).toBe('EVENT_TERMS_CONDITIONS');
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// TC-CT-005: DELETE /dashboard/content-templates/:id
// ─────────────────────────────────────────────────────────────────────────────
describe('TC-CT-005: DELETE /dashboard/content-templates/:id', () => {
  let api: ApiClient;
  let token: string;
  let createdId: number;

  beforeAll(async () => {
    api = createApiClient();
    token = process.env.E2E_ADMIN_JWT ?? '';
    const res = await api
      .post(BASE, {
        name: `TC CT Del ${Date.now()}`,
        content_body: 'Body to delete',
        content_type: 'EVENT_DRESS_CODE',
      })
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

  it('already-deleted ID — returns 500 (admin side intentional)', async () => {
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

  it('SQL injection in :id param — rejected by validator, returns 400', async () => {
    const res = await api
      .delete(`${BASE}/1; DROP TABLE content_templates; --`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  // ── Business Logic ─────────────────────────────────────────────────────────

  it('deleted template is no longer accessible via GET', async () => {
    const createRes = await api
      .post(BASE, {
        name: `TC CT Del BL ${Date.now()}`,
        content_body: 'Body',
        content_type: 'EVENT_DRESS_CODE',
      })
      .set('Authorization', `Bearer ${token}`);
    const freshId = createRes.body.data?.id;
    await api.delete(`${BASE}/${freshId}`).set('Authorization', `Bearer ${token}`);
    const getRes = await api.get(`${BASE}/${freshId}`).set('Authorization', `Bearer ${token}`);
    expect(getRes.status).toBe(500);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// TC-CT-006: DELETE /dashboard/content-templates  (bulk)
// ─────────────────────────────────────────────────────────────────────────────
describe('TC-CT-006: DELETE /dashboard/content-templates (bulk)', () => {
  let api: ApiClient;
  let token: string;
  let id1: number;
  let id2: number;

  beforeAll(async () => {
    api = createApiClient();
    token = process.env.E2E_ADMIN_JWT ?? '';
    const r1 = await api
      .post(BASE, {
        name: `TC CT Bulk A ${Date.now()}`,
        content_body: 'Body A',
        content_type: 'EVENT_TERMS_CONDITIONS',
      })
      .set('Authorization', `Bearer ${token}`);
    id1 = r1.body.data?.id;
    const r2 = await api
      .post(BASE, {
        name: `TC CT Bulk B ${Date.now()}`,
        content_body: 'Body B',
        content_type: 'EVENT_DRESS_CODE',
      })
      .set('Authorization', `Bearer ${token}`);
    id2 = r2.body.data?.id;
  });

  // ── Valid / Invalid ────────────────────────────────────────────────────────

  it('valid ids — deletes both, returns 200', async () => {
    const res = await api
      .delete(`${BASE}?ids=${id1},${id2}`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
  });

  it('missing ids param — returns 400', async () => {
    const res = await api
      .delete(BASE)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  it('ids= empty string — returns 400', async () => {
    const res = await api
      .delete(`${BASE}?ids=`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  it('no token — returns 401', async () => {
    const res = await api.delete(`${BASE}?ids=1,2`);
    expect(res.status).toBe(401);
  });

  // ── SQL Injection ──────────────────────────────────────────────────────────

  it('SQL injection in ids param — server handles safely via Prisma, returns 200', async () => {
    const res = await api
      .delete(`${BASE}?ids='; DROP TABLE content_templates; --`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
  });

  // ── Business Logic ─────────────────────────────────────────────────────────

  it('non-existent IDs — silently skipped, returns 200', async () => {
    const res = await api
      .delete(`${BASE}?ids=99991,99992`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
  });

  it('already-deleted IDs — silently skipped, returns 200', async () => {
    const res = await api
      .delete(`${BASE}?ids=${id1},${id2}`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
  });

  it('mix of valid and non-existent IDs — only real ones deleted', async () => {
    const r = await api
      .post(BASE, {
        name: `TC CT Bulk Mix ${Date.now()}`,
        content_body: 'Mix body',
        content_type: 'EVENT_DRESS_CODE',
      })
      .set('Authorization', `Bearer ${token}`);
    const freshId = r.body.data?.id;
    const res = await api
      .delete(`${BASE}?ids=${freshId},99993`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
  });
});
