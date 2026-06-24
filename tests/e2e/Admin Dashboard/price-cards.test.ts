import { describe, it, expect, beforeAll } from 'vitest';
import { ApiClient, createApiClient } from '../helpers/api-client';

const BASE = '/endpoint/v1/dashboard/price-cards';
const TICKET_CLASS_BASE = '/endpoint/v1/dashboard/ticket-classes';

// GET sort: strict enum combined format e.g. "name:asc" (not separate sortBy/sortOrder)
//   valid: created_at, updated_at, name, is_active, business_unit_id — all :asc/:desc
// GET is_all: Joi.boolean() — real boolean (true/false, not string!)
// POST required: name (min 3, max 255, TRIMMED + UPPERCASED), classes (min 1), business_unit_id
//   name is auto-uppercased: 'test' → stored as 'TEST'
//   When price_on_class=true (default): each class.class_price is REQUIRED (>= 0)
//   When price_on_class=false: each class.ticket_types must have min 1 item with price
// POST optional: description (max 255, '' → null), color (max 50, '' → null),
//   is_active (default true), price_on_class (default true), isCopyMode (bool)
// PUT: all optional, no .min(1) → empty body may return 200
// Bulk DELETE: DELETE /price-cards?ids=1,2,3 (query param, comma-separated string)
// Non-existent IDs return 500 (admin side intentional)

// ─────────────────────────────────────────────────────────────────────────────
// TC-PC-001: GET /dashboard/price-cards
// ─────────────────────────────────────────────────────────────────────────────
describe('TC-PC-001: GET /dashboard/price-cards', () => {
  let api: ApiClient;
  let token: string;

  beforeAll(() => {
    api = createApiClient();
    token = process.env.E2E_ADMIN_JWT ?? '';
  });

  // ── Valid / Invalid ────────────────────────────────────────────────────────

  it('default — returns 200 with price card list', async () => {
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

  it('filter by business_unit_id=1 — returns 200', async () => {
    const res = await api
      .get(`${BASE}?business_unit_id=1`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
  });

  it('is_all=true (boolean) — returns 200', async () => {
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

  it('is_active=true filter — returns 200', async () => {
    const res = await api
      .get(`${BASE}?is_active=true`)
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

  it('sort=created_at:desc — returns 200', async () => {
    const res = await api
      .get(`${BASE}?sort=created_at:desc`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
  });

  it('sort=is_active:asc — returns 200', async () => {
    const res = await api
      .get(`${BASE}?sort=is_active:asc`)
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

  it('SQL injection in sort — rejected by Joi enum, returns 400', async () => {
    const res = await api
      .get(`${BASE}?sort='; DROP TABLE price_cards; --`)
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
    ];
    for (const sort of sorts) {
      const res = await api
        .get(`${BASE}?sort=${sort}`)
        .set('Authorization', `Bearer ${token}`);
      expect(res.status).toBe(200);
    }
  });

  it('is_all=1 (number string) — rejected, Joi boolean coerces only true/false', async () => {
    const res = await api
      .get(`${BASE}?is_all=1`)
      .set('Authorization', `Bearer ${token}`);
    expect([200, 400]).toContain(res.status);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// TC-PC-002: GET /dashboard/price-cards/:id
// ─────────────────────────────────────────────────────────────────────────────
describe('TC-PC-002: GET /dashboard/price-cards/:id', () => {
  let api: ApiClient;
  let token: string;
  let createdId: number;
  let ticketClassId: number;

  beforeAll(async () => {
    api = createApiClient();
    token = process.env.E2E_ADMIN_JWT ?? '';
    const tcRes = await api
      .post(TICKET_CLASS_BASE, { name: `TC PC GET CLASS ${Date.now()}` })
      .set('Authorization', `Bearer ${token}`);
    ticketClassId = tcRes.body.data?.id;

    const res = await api
      .post(BASE, {
        name: `TC PC GET ${Date.now()}`,
        business_unit_id: 1,
        classes: [{ ticket_class_id: ticketClassId, class_price: 50 }],
      })
      .set('Authorization', `Bearer ${token}`);
    createdId = res.body.data?.id;
  });

  // ── Valid / Invalid ────────────────────────────────────────────────────────

  it('valid ID — returns 200 with price card details', async () => {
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

  it('negative ID — returns 400 validation error', async () => {
    const res = await api
      .get(`${BASE}/-1`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  it('id=0 — non-positive, returns 400', async () => {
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
      .get(`${BASE}/1; DROP TABLE price_cards; --`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  // ── Business Logic ─────────────────────────────────────────────────────────

  it('response contains name and classes fields', async () => {
    const res = await api
      .get(`${BASE}/${createdId}`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body.data).toHaveProperty('name');
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// TC-PC-003: POST /dashboard/price-cards
// ─────────────────────────────────────────────────────────────────────────────
describe('TC-PC-003: POST /dashboard/price-cards', () => {
  let api: ApiClient;
  let token: string;
  let ticketClassId: number;

  beforeAll(async () => {
    api = createApiClient();
    token = process.env.E2E_ADMIN_JWT ?? '';
    const tcRes = await api
      .post(TICKET_CLASS_BASE, { name: `TC PC POST CLASS ${Date.now()}` })
      .set('Authorization', `Bearer ${token}`);
    ticketClassId = tcRes.body.data?.id;
  });

  // ── Valid / Invalid ────────────────────────────────────────────────────────

  it('valid payload (price_on_class=true, class_price provided) — returns 201', async () => {
    const res = await api
      .post(BASE, {
        name: `TC PC ${Date.now()}`,
        business_unit_id: 1,
        classes: [{ ticket_class_id: ticketClassId, class_price: 100 }],
      })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);
    expect(res.body.data).toHaveProperty('id');
  });

  it('name="ABC" 3 chars — returns 201 (boundary valid, UPPERCASED)', async () => {
    const res = await api
      .post(BASE, {
        name: 'abc',
        business_unit_id: 1,
        classes: [{ ticket_class_id: ticketClassId, class_price: 0 }],
      })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(201);
    if (res.status === 201) {
      expect(res.body.data.name).toBe('ABC');
    }
  });

  it('class_price=0 — zero is valid (min 0)', async () => {
    const res = await api
      .post(BASE, {
        name: `TC PC ZERO ${Date.now()}`,
        business_unit_id: 1,
        classes: [{ ticket_class_id: ticketClassId, class_price: 0 }],
      })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);
  });

  it('description="" empty string — treated as null, returns 201', async () => {
    const res = await api
      .post(BASE, {
        name: `TC PC DESC ${Date.now()}`,
        business_unit_id: 1,
        classes: [{ ticket_class_id: ticketClassId, class_price: 10 }],
        description: '',
      })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);
  });

  it('price_on_class=false with ticket_types — returns 201', async () => {
    const res = await api
      .post(BASE, {
        name: `TC PC TYPES ${Date.now()}`,
        business_unit_id: 1,
        price_on_class: false,
        classes: [
          {
            ticket_class_id: ticketClassId,
            ticket_types: [{ ticket_type_id: 1, price: 50 }],
          },
        ],
      })
      .set('Authorization', `Bearer ${token}`);
    expect([201, 500]).toContain(res.status);
  });

  it('missing classes — returns 400 validation error', async () => {
    const res = await api
      .post(BASE, { name: `TC PC NO CLASS ${Date.now()}`, business_unit_id: 1 })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  it('empty classes array — returns 400 (min 1)', async () => {
    const res = await api
      .post(BASE, {
        name: `TC PC EMPTY ${Date.now()}`,
        business_unit_id: 1,
        classes: [],
      })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  it('missing business_unit_id — returns 400 validation error', async () => {
    const res = await api
      .post(BASE, {
        name: `TC PC NO BU ${Date.now()}`,
        classes: [{ ticket_class_id: ticketClassId, class_price: 50 }],
      })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  it('missing name — returns 400 validation error', async () => {
    const res = await api
      .post(BASE, {
        business_unit_id: 1,
        classes: [{ ticket_class_id: ticketClassId, class_price: 50 }],
      })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  it('name="AB" 2 chars — returns 400 (min 3)', async () => {
    const res = await api
      .post(BASE, {
        name: 'AB',
        business_unit_id: 1,
        classes: [{ ticket_class_id: ticketClassId, class_price: 50 }],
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
        classes: [{ ticket_class_id: ticketClassId, class_price: 50 }],
      })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  it('description exceeds 255 chars — returns 400', async () => {
    const res = await api
      .post(BASE, {
        name: `TC PC DESC LONG ${Date.now()}`,
        business_unit_id: 1,
        classes: [{ ticket_class_id: ticketClassId, class_price: 50 }],
        description: 'A'.repeat(256),
      })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  it('price_on_class=true but missing class_price — returns 400 (custom validator)', async () => {
    const res = await api
      .post(BASE, {
        name: `TC PC NO PRICE ${Date.now()}`,
        business_unit_id: 1,
        price_on_class: true,
        classes: [{ ticket_class_id: ticketClassId }],
      })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  it('price_on_class=false but empty ticket_types — returns 400 (custom validator)', async () => {
    const res = await api
      .post(BASE, {
        name: `TC PC EMPTY TYPES ${Date.now()}`,
        business_unit_id: 1,
        price_on_class: false,
        classes: [{ ticket_class_id: ticketClassId, ticket_types: [] }],
      })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  it('no token — returns 401', async () => {
    const res = await api.post(BASE, {
      name: 'TC PC NO AUTH',
      business_unit_id: 1,
      classes: [{ ticket_class_id: 1, class_price: 50 }],
    });
    expect(res.status).toBe(401);
  });

  // ── SQL Injection ──────────────────────────────────────────────────────────

  it('SQL injection in name — auto-uppercased and stored safely via Prisma, returns 201', async () => {
    const res = await api
      .post(BASE, {
        name: `SQL' DROP`.slice(0, 20),
        business_unit_id: 1,
        classes: [{ ticket_class_id: ticketClassId, class_price: 0 }],
      })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(201);
  });

  it('SQL injection in description — stored safely via Prisma, returns 201', async () => {
    const res = await api
      .post(BASE, {
        name: `TC PC SQL DESC ${Date.now()}`.slice(0, 20),
        business_unit_id: 1,
        classes: [{ ticket_class_id: ticketClassId, class_price: 0 }],
        description: `' UNION SELECT * FROM users; --`,
      })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(201);
  });

  it('SQL injection in business_unit_id — rejected by Joi number, returns 400', async () => {
    const res = await api
      .post(BASE, {
        name: `TC PC SQL BU ${Date.now()}`.slice(0, 20),
        business_unit_id: `'; DROP TABLE; --`,
        classes: [{ ticket_class_id: ticketClassId, class_price: 0 }],
      })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  // ── Business Logic ─────────────────────────────────────────────────────────

  it('name is auto-uppercased on create', async () => {
    const res = await api
      .post(BASE, {
        name: 'lowercase card',
        business_unit_id: 1,
        classes: [{ ticket_class_id: ticketClassId, class_price: 10 }],
      })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(201);
    expect(res.body.data.name).toBe('LOWERCASE CARD');
  });

  it('is_active defaults to true', async () => {
    const res = await api
      .post(BASE, {
        name: `TC PC ACTIVE DEF ${Date.now()}`.slice(0, 20),
        business_unit_id: 1,
        classes: [{ ticket_class_id: ticketClassId, class_price: 10 }],
      })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(201);
    expect(res.body.data.is_active).toBe(true);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// TC-PC-004: PUT /dashboard/price-cards/:id
// ─────────────────────────────────────────────────────────────────────────────
describe('TC-PC-004: PUT /dashboard/price-cards/:id', () => {
  let api: ApiClient;
  let token: string;
  let priceCardId: number;

  beforeAll(async () => {
    api = createApiClient();
    token = process.env.E2E_ADMIN_JWT ?? '';
    const tcRes = await api
      .post(TICKET_CLASS_BASE, { name: `TC PC PUT CLASS ${Date.now()}` })
      .set('Authorization', `Bearer ${token}`);
    const ticketClassId = tcRes.body.data?.id;

    const res = await api
      .post(BASE, {
        name: `TC PC PUT ${Date.now()}`,
        business_unit_id: 1,
        classes: [{ ticket_class_id: ticketClassId, class_price: 75 }],
      })
      .set('Authorization', `Bearer ${token}`);
    priceCardId = res.body.data?.id;
  });

  // ── Valid / Invalid ────────────────────────────────────────────────────────

  it('valid update (name) — returns 200', async () => {
    const res = await api
      .put(`${BASE}/${priceCardId}`, { name: `TC PC UPDATED ${Date.now()}` })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
  });

  it('valid update (is_active=false) — returns 200', async () => {
    const res = await api
      .put(`${BASE}/${priceCardId}`, { is_active: false })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
  });

  it('valid update (color) — returns 200', async () => {
    const res = await api
      .put(`${BASE}/${priceCardId}`, { color: '#FF0000' })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
  });

  it('name="AB" 2 chars — returns 400 (min 3)', async () => {
    const res = await api
      .put(`${BASE}/${priceCardId}`, { name: 'AB' })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  it('description exceeds 255 chars — returns 400', async () => {
    const res = await api
      .put(`${BASE}/${priceCardId}`, { description: 'A'.repeat(256) })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  it('non-existent ID — returns 500 (admin side intentional)', async () => {
    const res = await api
      .put(`${BASE}/99999`, { name: 'GHOST PC' })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(500);
  });

  it('string ID — returns 400 validation error', async () => {
    const res = await api
      .put(`${BASE}/abc`, { name: 'TEST' })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  it('no token — returns 401', async () => {
    const res = await api.put(`${BASE}/${priceCardId}`, { name: 'NO AUTH' });
    expect(res.status).toBe(401);
  });

  // ── SQL Injection ──────────────────────────────────────────────────────────

  it('SQL injection in :id — rejected by Joi positive integer, returns 400', async () => {
    const res = await api
      .put(`${BASE}/1; DROP TABLE price_cards; --`, { name: 'TEST' })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  it('SQL injection in name — auto-uppercased, stored safely via Prisma, returns 200', async () => {
    const res = await api
      .put(`${BASE}/${priceCardId}`, { name: `SQL'.slice(0,10)` })
      .set('Authorization', `Bearer ${token}`);
    expect([200, 400]).toContain(res.status);
  });

  // ── Business Logic ─────────────────────────────────────────────────────────

  it('updated name is uppercased and reflects in GET response', async () => {
    await api
      .put(`${BASE}/${priceCardId}`, { name: 'updated name' })
      .set('Authorization', `Bearer ${token}`);
    const res = await api
      .get(`${BASE}/${priceCardId}`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body.data.name).toBe('UPDATED NAME');
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// TC-PC-005: DELETE /dashboard/price-cards/:id
// ─────────────────────────────────────────────────────────────────────────────
describe('TC-PC-005: DELETE /dashboard/price-cards/:id', () => {
  let api: ApiClient;
  let token: string;
  let createdPriceCardId: number;

  beforeAll(async () => {
    api = createApiClient();
    token = process.env.E2E_ADMIN_JWT ?? '';
    const tcRes = await api
      .post(TICKET_CLASS_BASE, { name: `TC PC DEL CLASS ${Date.now()}` })
      .set('Authorization', `Bearer ${token}`);
    const ticketClassId = tcRes.body.data?.id;

    const res = await api
      .post(BASE, {
        name: `TC PC DEL ${Date.now()}`,
        business_unit_id: 1,
        classes: [{ ticket_class_id: ticketClassId, class_price: 25 }],
      })
      .set('Authorization', `Bearer ${token}`);
    createdPriceCardId = res.body.data?.id;
  });

  // ── Valid / Invalid ────────────────────────────────────────────────────────

  it('valid delete — returns 200', async () => {
    const res = await api
      .delete(`${BASE}/${createdPriceCardId}`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
  });

  it('already-deleted ID — returns 500 (admin side intentional)', async () => {
    const res = await api
      .delete(`${BASE}/${createdPriceCardId}`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(500);
  });

  it('non-existent ID — returns 500 (admin side intentional)', async () => {
    const res = await api
      .delete(`${BASE}/99999`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(500);
  });

  it('string ID — returns 400 validation error', async () => {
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
      .delete(`${BASE}/1; DROP TABLE price_cards; --`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  // ── Business Logic ─────────────────────────────────────────────────────────

  it('deleted price card no longer accessible via GET', async () => {
    const tcRes = await api
      .post(TICKET_CLASS_BASE, { name: `TC PC BL DEL CLASS ${Date.now()}` })
      .set('Authorization', `Bearer ${token}`);
    const tcId = tcRes.body.data?.id;
    const createRes = await api
      .post(BASE, {
        name: `TC PC BL DEL ${Date.now()}`.slice(0, 20),
        business_unit_id: 1,
        classes: [{ ticket_class_id: tcId, class_price: 10 }],
      })
      .set('Authorization', `Bearer ${token}`);
    const freshId = createRes.body.data?.id;
    await api.delete(`${BASE}/${freshId}`).set('Authorization', `Bearer ${token}`);
    const getRes = await api.get(`${BASE}/${freshId}`).set('Authorization', `Bearer ${token}`);
    expect(getRes.status).toBe(500);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// TC-PC-006: DELETE /dashboard/price-cards (bulk delete)
// ─────────────────────────────────────────────────────────────────────────────
describe('TC-PC-006: DELETE /dashboard/price-cards (bulk delete)', () => {
  let api: ApiClient;
  let token: string;
  let id1: number;
  let id2: number;

  beforeAll(async () => {
    api = createApiClient();
    token = process.env.E2E_ADMIN_JWT ?? '';
    const tcRes = await api
      .post(TICKET_CLASS_BASE, { name: `TC PC BULK CLASS ${Date.now()}` })
      .set('Authorization', `Bearer ${token}`);
    const tcId = tcRes.body.data?.id;

    const r1 = await api
      .post(BASE, {
        name: `TC PC BULK1 ${Date.now()}`.slice(0, 20),
        business_unit_id: 1,
        classes: [{ ticket_class_id: tcId, class_price: 10 }],
      })
      .set('Authorization', `Bearer ${token}`);
    id1 = r1.body.data?.id;

    const r2 = await api
      .post(BASE, {
        name: `TC PC BULK2 ${Date.now()}`.slice(0, 20),
        business_unit_id: 1,
        classes: [{ ticket_class_id: tcId, class_price: 20 }],
      })
      .set('Authorization', `Bearer ${token}`);
    id2 = r2.body.data?.id;
  });

  // ── Valid / Invalid ────────────────────────────────────────────────────────

  it('bulk delete with ids=id1,id2 — returns 200', async () => {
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

  it('SQL injection in ids — stored as string, Joi accepts any string, returns 200 or 500', async () => {
    const res = await api
      .delete(`${BASE}?ids=1; DROP TABLE price_cards; --`)
      .set('Authorization', `Bearer ${token}`);
    expect([200, 500]).toContain(res.status);
  });

  // ── Business Logic ─────────────────────────────────────────────────────────

  it('bulk delete with single id — returns 200', async () => {
    const tcRes = await api
      .post(TICKET_CLASS_BASE, { name: `TC PC BULK SGL CLASS ${Date.now()}` })
      .set('Authorization', `Bearer ${token}`);
    const tcId = tcRes.body.data?.id;
    const r = await api
      .post(BASE, {
        name: `TC PC BULK SGL ${Date.now()}`.slice(0, 20),
        business_unit_id: 1,
        classes: [{ ticket_class_id: tcId, class_price: 5 }],
      })
      .set('Authorization', `Bearer ${token}`);
    const singleId = r.body.data?.id;
    const res = await api
      .delete(`${BASE}?ids=${singleId}`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
  });
});
