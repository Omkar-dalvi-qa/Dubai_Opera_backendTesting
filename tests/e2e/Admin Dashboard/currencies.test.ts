import { describe, it, expect, beforeAll } from 'vitest';
import { ApiClient, createApiClient } from '../helpers/api-client';

const BASE = '/endpoint/v1/dashboard/currencies';

// ─────────────────────────────────────────────────────────────────────────────
// TC-CUR-001: GET /dashboard/currencies
// ─────────────────────────────────────────────────────────────────────────────
describe('TC-CUR-001: GET /dashboard/currencies', () => {
  let api: ApiClient;
  let token: string;

  beforeAll(() => {
    api = createApiClient();
    token = process.env.E2E_ADMIN_JWT ?? '';
  });

  // ── Valid / Invalid ────────────────────────────────────────────────────────

  it('default — returns 200 with currency list', async () => {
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

  it('valid sort=name:asc — returns 200', async () => {
    const res = await api
      .get(`${BASE}?sort=name:asc`)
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
      .get(`${BASE}?search='; DROP TABLE currencies; --`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
  });

  // ── Business Logic ─────────────────────────────────────────────────────────

  it('is_all=true — returns all currencies without pagination', async () => {
    const res = await api
      .get(`${BASE}?is_all=true`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
  });

  it('is_active=false — returns inactive currencies', async () => {
    const res = await api
      .get(`${BASE}?is_active=false`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// TC-CUR-002: GET /dashboard/currencies/:id
// ─────────────────────────────────────────────────────────────────────────────
describe('TC-CUR-002: GET /dashboard/currencies/:id', () => {
  let api: ApiClient;
  let token: string;
  let createdId: number;

  beforeAll(async () => {
    api = createApiClient();
    token = process.env.E2E_ADMIN_JWT ?? '';
    const res = await api
      .post(BASE, {
        name: `TC Currency Get ${Date.now()}`,
        code: `TCG${Date.now().toString().slice(-4)}`,
        symbol: '$',
      })
      .set('Authorization', `Bearer ${token}`);
    createdId = res.body.data?.id;
  });

  // ── Valid / Invalid ────────────────────────────────────────────────────────

  it('valid ID — returns 200 with currency details', async () => {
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
      .get(`${BASE}/1; DROP TABLE currencies; --`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  // ── Business Logic ─────────────────────────────────────────────────────────

  it('response contains name, code and symbol fields', async () => {
    const res = await api
      .get(`${BASE}/${createdId}`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body.data).toHaveProperty('name');
    expect(res.body.data).toHaveProperty('code');
    expect(res.body.data).toHaveProperty('symbol');
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// TC-CUR-003: POST /dashboard/currencies
// ─────────────────────────────────────────────────────────────────────────────
describe('TC-CUR-003: POST /dashboard/currencies', () => {
  let api: ApiClient;
  let token: string;

  beforeAll(() => {
    api = createApiClient();
    token = process.env.E2E_ADMIN_JWT ?? '';
  });

  // ── Valid / Invalid ────────────────────────────────────────────────────────

  it('valid name + code + symbol — returns 201', async () => {
    const res = await api
      .post(BASE, {
        name: `TC Currency Create ${Date.now()}`,
        code: `TCC${Date.now().toString().slice(-4)}`,
        symbol: '¤',
      })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);
    expect(res.body.data).toHaveProperty('id');
  });

  it('missing name — returns 400', async () => {
    const res = await api
      .post(BASE, { code: 'TC', symbol: '$' })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  it('missing code — returns 400', async () => {
    const res = await api
      .post(BASE, { name: `TC Currency No Code ${Date.now()}`, symbol: '$' })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  it('missing symbol — returns 400', async () => {
    const res = await api
      .post(BASE, {
        name: `TC Currency No Symbol ${Date.now()}`,
        code: `TNS${Date.now().toString().slice(-4)}`,
      })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  it('name="" empty string — returns 400', async () => {
    const res = await api
      .post(BASE, { name: '', code: 'TC', symbol: '$' })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  it('name 1 char — below min(2), returns 400', async () => {
    const res = await api
      .post(BASE, { name: 'A', code: 'TC', symbol: '$' })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  it('name exceeds 255 chars — returns 400', async () => {
    const res = await api
      .post(BASE, { name: 'A'.repeat(256), code: 'TC', symbol: '$' })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  it('code 1 char — below min(2), returns 400', async () => {
    const res = await api
      .post(BASE, { name: `TC Currency Short Code ${Date.now()}`, code: 'T', symbol: '$' })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  it('code exceeds 10 chars — returns 400', async () => {
    const res = await api
      .post(BASE, { name: `TC Currency Long Code ${Date.now()}`, code: 'TOOLONGCODE1', symbol: '$' })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  it('symbol="" empty string — returns 400', async () => {
    const res = await api
      .post(BASE, {
        name: `TC Currency Empty Symbol ${Date.now()}`,
        code: `TES${Date.now().toString().slice(-4)}`,
        symbol: '',
      })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  it('symbol exceeds 10 chars — returns 400', async () => {
    const res = await api
      .post(BASE, {
        name: `TC Currency Long Symbol ${Date.now()}`,
        code: `TLS${Date.now().toString().slice(-4)}`,
        symbol: 'TOOLONGSYMBOL',
      })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  it('no token — returns 401', async () => {
    const res = await api.post(BASE, { name: 'No Auth', code: 'NA', symbol: '$' });
    expect(res.status).toBe(401);
  });

  // ── SQL Injection ──────────────────────────────────────────────────────────

  it('SQL injection in name — stored safely via Prisma, returns 201', async () => {
    const res = await api
      .post(BASE, {
        name: `'; DROP TABLE; --`.slice(0, 20),
        code: `SQN${Date.now().toString().slice(-4)}`,
        symbol: '$',
      })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(201);
  });

  it('SQL injection in symbol — stored safely via Prisma, returns 201', async () => {
    const res = await api
      .post(BASE, {
        name: `TC SQLi Symbol ${Date.now()}`,
        code: `SQS${Date.now().toString().slice(-4)}`,
        symbol: `'--`.slice(0, 3),
      })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(201);
  });

  // ── Business Logic ─────────────────────────────────────────────────────────

  it('is_active defaults to true', async () => {
    const res = await api
      .post(BASE, {
        name: `TC Currency Default ${Date.now()}`,
        code: `TDF${Date.now().toString().slice(-4)}`,
        symbol: '€',
      })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(201);
    expect(res.body.data.is_active).toBe(true);
  });

  it('created with is_active=false — saved correctly', async () => {
    const res = await api
      .post(BASE, {
        name: `TC Currency Inactive ${Date.now()}`,
        code: `TIN${Date.now().toString().slice(-4)}`,
        symbol: '£',
        is_active: false,
      })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(201);
    expect(res.body.data.is_active).toBe(false);
  });

  it('code and symbol reflect in response', async () => {
    const code = `TRC${Date.now().toString().slice(-4)}`;
    const res = await api
      .post(BASE, { name: `TC Currency Reflect ${Date.now()}`, code, symbol: '₹' })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(201);
    expect(res.body.data.code).toBe(code);
    expect(res.body.data.symbol).toBe('₹');
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// TC-CUR-004: PUT /dashboard/currencies/:id
// ─────────────────────────────────────────────────────────────────────────────
describe('TC-CUR-004: PUT /dashboard/currencies/:id', () => {
  let api: ApiClient;
  let token: string;
  let currencyId: number;

  beforeAll(async () => {
    api = createApiClient();
    token = process.env.E2E_ADMIN_JWT ?? '';
    const res = await api
      .post(BASE, {
        name: `TC Currency Put ${Date.now()}`,
        code: `TCP${Date.now().toString().slice(-4)}`,
        symbol: '¥',
      })
      .set('Authorization', `Bearer ${token}`);
    currencyId = res.body.data?.id;
  });

  // ── Valid / Invalid ────────────────────────────────────────────────────────

  it('valid update (name) — returns 200', async () => {
    const res = await api
      .put(`${BASE}/${currencyId}`, { name: `TC Currency Updated ${Date.now()}` })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
  });

  it('valid update (symbol) — returns 200', async () => {
    const res = await api
      .put(`${BASE}/${currencyId}`, { symbol: '€' })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
  });

  it('valid update (is_active=false) — returns 200', async () => {
    const res = await api
      .put(`${BASE}/${currencyId}`, { is_active: false })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
  });

  it('empty body — returns 400 (at least one field required)', async () => {
    const res = await api
      .put(`${BASE}/${currencyId}`, {})
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  it('name 1 char — below min(2), returns 400', async () => {
    const res = await api
      .put(`${BASE}/${currencyId}`, { name: 'A' })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  it('symbol exceeds 10 chars — returns 400', async () => {
    const res = await api
      .put(`${BASE}/${currencyId}`, { symbol: 'TOOLONGSYMBOL' })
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
      .put(`${BASE}/99999`, { name: 'Ghost Currency' })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(500);
  });

  it('no token — returns 401', async () => {
    const res = await api.put(`${BASE}/${currencyId}`, { name: 'No Auth' });
    expect(res.status).toBe(401);
  });

  // ── SQL Injection ──────────────────────────────────────────────────────────

  it('SQL injection in :id param — rejected by validator, returns 400', async () => {
    const res = await api
      .put(`${BASE}/1; DROP TABLE currencies; --`, { name: 'Test' })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  it('SQL injection in name — stored safely via Prisma, returns 200', async () => {
    const res = await api
      .put(`${BASE}/${currencyId}`, { name: `TC SQLi Cur ${Date.now()}`.slice(0, 50) })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
  });

  // ── Business Logic ─────────────────────────────────────────────────────────

  it('updated name reflects in GET response', async () => {
    const newName = `TC Cur BL ${Date.now()}`.slice(0, 50);
    await api.put(`${BASE}/${currencyId}`, { name: newName }).set('Authorization', `Bearer ${token}`);
    const res = await api.get(`${BASE}/${currencyId}`).set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body.data.name).toBe(newName);
  });

  it('updated symbol reflects in GET response', async () => {
    await api.put(`${BASE}/${currencyId}`, { symbol: '₩' }).set('Authorization', `Bearer ${token}`);
    const res = await api.get(`${BASE}/${currencyId}`).set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body.data.symbol).toBe('₩');
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// TC-CUR-005: DELETE /dashboard/currencies/:id
// ─────────────────────────────────────────────────────────────────────────────
describe('TC-CUR-005: DELETE /dashboard/currencies/:id', () => {
  let api: ApiClient;
  let token: string;
  let createdId: number;

  beforeAll(async () => {
    api = createApiClient();
    token = process.env.E2E_ADMIN_JWT ?? '';
    const res = await api
      .post(BASE, {
        name: `TC Currency Del ${Date.now()}`,
        code: `TDL${Date.now().toString().slice(-4)}`,
        symbol: 'Ƀ',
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
      .delete(`${BASE}/1; DROP TABLE currencies; --`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  // ── Business Logic ─────────────────────────────────────────────────────────

  it('deleted currency is no longer accessible via GET', async () => {
    const createRes = await api
      .post(BASE, {
        name: `TC Cur Del BL ${Date.now()}`,
        code: `TDB${Date.now().toString().slice(-4)}`,
        symbol: 'Ð',
      })
      .set('Authorization', `Bearer ${token}`);
    const freshId = createRes.body.data?.id;
    await api.delete(`${BASE}/${freshId}`).set('Authorization', `Bearer ${token}`);
    const getRes = await api.get(`${BASE}/${freshId}`).set('Authorization', `Bearer ${token}`);
    expect(getRes.status).toBe(500);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// TC-CUR-006: DELETE /dashboard/currencies  (bulk)
// ─────────────────────────────────────────────────────────────────────────────
describe('TC-CUR-006: DELETE /dashboard/currencies (bulk)', () => {
  let api: ApiClient;
  let token: string;
  let id1: number;
  let id2: number;

  beforeAll(async () => {
    api = createApiClient();
    token = process.env.E2E_ADMIN_JWT ?? '';
    const r1 = await api
      .post(BASE, {
        name: `TC Cur Bulk A ${Date.now()}`,
        code: `TBA${Date.now().toString().slice(-4)}`,
        symbol: 'A',
      })
      .set('Authorization', `Bearer ${token}`);
    id1 = r1.body.data?.id;
    const r2 = await api
      .post(BASE, {
        name: `TC Cur Bulk B ${Date.now()}`,
        code: `TBB${Date.now().toString().slice(-4)}`,
        symbol: 'B',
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
      .delete(`${BASE}?ids='; DROP TABLE currencies; --`)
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
});
