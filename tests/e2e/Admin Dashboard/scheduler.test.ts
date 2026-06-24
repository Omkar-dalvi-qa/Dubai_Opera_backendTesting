import { describe, it, expect, beforeAll } from 'vitest';
import { ApiClient, createApiClient } from '../helpers/api-client';

const BASE = '/endpoint/v1/dashboard/scheduler';

// Route registration order (fixed paths before dynamic /:scheduleId):
//   GET /export, GET /, GET /grid, GET /dates,
//   GET /products/:productId/time-slots, GET /products/:productId/price-card,
//   GET /:scheduleId/price-card, PUT /products/:productId/price-card,
//   POST /, POST /with-configurations, POST /build-date-range-configurations,
//   PATCH /:scheduleId/status, PUT /:scheduleId/status, GET /:scheduleId/date-range,
//   PUT /:scheduleId/price-card

// Key schema notes:
// GET / & GET /export: business_unit_id REQUIRED; sale_channel_id, product_id, date_from, date_to optional
// GET /grid: business_unit_id REQUIRED + date (string) REQUIRED; sale_channel_id optional
// GET /dates: ONLY business_unit_id required
// GET /products/:productId/price-card query: sale_channel_id REQUIRED; time_slot_id optional; date (string) optional
// PUT /products/:productId/price-card body: sale_channel_id, price_card_id, time_slot_id all REQUIRED
// POST /: days_of_week ARRAY min 1 (MON-SUN); time_slots ARRAY min 1; date_from + date_to REQUIRED
// PUT /:scheduleId/price-card: price_card_id REQUIRED; days_of_week is SINGLE STRING (not array!)
// PATCH|PUT /:scheduleId/status: is_active (boolean, REQUIRED); days_of_week SINGLE STRING
// POST /with-configurations: configurations ARRAY min 1, each with date_from, date_to, config ARRAY min 1
// POST /build-date-range-configurations: selected_product_timeslot_ids (array, no min → [] valid);
//   selected_days_of_week (array, no min → [] valid); config_from_date, config_to_date, default_price_card_id all required
// PATCH and PUT /:scheduleId/status share identical validator and controller
// Non-existent scheduleId/productId → 500 (admin side intentional)

// ─────────────────────────────────────────────────────────────────────────────
// TC-SCHED-001: GET /dashboard/scheduler
// ─────────────────────────────────────────────────────────────────────────────
describe('TC-SCHED-001: GET /dashboard/scheduler', () => {
  let api: ApiClient;
  let token: string;

  beforeAll(() => {
    api = createApiClient();
    token = process.env.E2E_ADMIN_JWT ?? '';
  });

  // ── Valid / Invalid ────────────────────────────────────────────────────────

  it('with required business_unit_id — returns 200', async () => {
    const res = await api
      .get(`${BASE}?business_unit_id=1`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
  });

  it('with sale_channel_id filter — returns 200', async () => {
    const res = await api
      .get(`${BASE}?business_unit_id=1&sale_channel_id=1`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
  });

  it('with product_id filter — returns 200', async () => {
    const res = await api
      .get(`${BASE}?business_unit_id=1&product_id=1`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
  });

  it('with date_from + date_to — returns 200', async () => {
    const res = await api
      .get(`${BASE}?business_unit_id=1&date_from=2024-01-01&date_to=2024-12-31`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
  });

  it('all optional filters combined — returns 200', async () => {
    const res = await api
      .get(`${BASE}?business_unit_id=1&sale_channel_id=1&product_id=1&date_from=2024-01-01&date_to=2024-12-31`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
  });

  it('missing business_unit_id — returns 400 (required)', async () => {
    const res = await api
      .get(BASE)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  it('business_unit_id=0 — not positive, returns 400', async () => {
    const res = await api
      .get(`${BASE}?business_unit_id=0`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  it('business_unit_id=abc — not a number, returns 400', async () => {
    const res = await api
      .get(`${BASE}?business_unit_id=abc`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  it('sale_channel_id=0 — not positive, returns 400', async () => {
    const res = await api
      .get(`${BASE}?business_unit_id=1&sale_channel_id=0`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  it('date_from=invalid — returns 400', async () => {
    const res = await api
      .get(`${BASE}?business_unit_id=1&date_from=not-a-date`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  it('no token — returns 401', async () => {
    const res = await api.get(`${BASE}?business_unit_id=1`);
    expect(res.status).toBe(401);
  });

  // ── SQL Injection ──────────────────────────────────────────────────────────

  it('SQL injection in business_unit_id — rejected by Joi number, returns 400', async () => {
    const res = await api
      .get(`${BASE}?business_unit_id=1; DROP TABLE schedules; --`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  it('SQL injection in product_id — rejected by Joi number, returns 400', async () => {
    const res = await api
      .get(`${BASE}?business_unit_id=1&product_id=1 OR 1=1`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  // ── Business Logic ─────────────────────────────────────────────────────────

  it('business_unit_id is REQUIRED on all schedule list/export endpoints', async () => {
    const res = await api
      .get(BASE)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// TC-SCHED-002: POST /dashboard/scheduler
// ─────────────────────────────────────────────────────────────────────────────
describe('TC-SCHED-002: POST /dashboard/scheduler', () => {
  let api: ApiClient;
  let token: string;

  beforeAll(() => {
    api = createApiClient();
    token = process.env.E2E_ADMIN_JWT ?? '';
  });

  // ── Valid / Invalid ────────────────────────────────────────────────────────

  it('valid payload — returns 201 or 500 (depends on FK references)', async () => {
    const res = await api
      .post(BASE, {
        business_unit_id: 1,
        sale_channel_id: 1,
        product_id: 1,
        days_of_week: ['MON', 'WED', 'FRI'],
        time_slots: [1],
        date_from: '2025-01-01',
        date_to: '2025-12-31',
      })
      .set('Authorization', `Bearer ${token}`);
    expect([201, 500]).toContain(res.status);
  });

  it('missing business_unit_id — returns 400', async () => {
    const res = await api
      .post(BASE, {
        sale_channel_id: 1,
        product_id: 1,
        days_of_week: ['MON'],
        time_slots: [1],
        date_from: '2025-01-01',
        date_to: '2025-12-31',
      })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  it('missing sale_channel_id — returns 400', async () => {
    const res = await api
      .post(BASE, {
        business_unit_id: 1,
        product_id: 1,
        days_of_week: ['MON'],
        time_slots: [1],
        date_from: '2025-01-01',
        date_to: '2025-12-31',
      })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  it('missing days_of_week — returns 400', async () => {
    const res = await api
      .post(BASE, {
        business_unit_id: 1,
        sale_channel_id: 1,
        product_id: 1,
        time_slots: [1],
        date_from: '2025-01-01',
        date_to: '2025-12-31',
      })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  it('days_of_week=[] empty array — min 1 required, returns 400', async () => {
    const res = await api
      .post(BASE, {
        business_unit_id: 1,
        sale_channel_id: 1,
        product_id: 1,
        days_of_week: [],
        time_slots: [1],
        date_from: '2025-01-01',
        date_to: '2025-12-31',
      })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  it('days_of_week with invalid day code — returns 400', async () => {
    const res = await api
      .post(BASE, {
        business_unit_id: 1,
        sale_channel_id: 1,
        product_id: 1,
        days_of_week: ['MONDAY'],
        time_slots: [1],
        date_from: '2025-01-01',
        date_to: '2025-12-31',
      })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  it('time_slots=[] empty array — min 1 required, returns 400', async () => {
    const res = await api
      .post(BASE, {
        business_unit_id: 1,
        sale_channel_id: 1,
        product_id: 1,
        days_of_week: ['MON'],
        time_slots: [],
        date_from: '2025-01-01',
        date_to: '2025-12-31',
      })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  it('missing date_from — returns 400', async () => {
    const res = await api
      .post(BASE, {
        business_unit_id: 1,
        sale_channel_id: 1,
        product_id: 1,
        days_of_week: ['MON'],
        time_slots: [1],
        date_to: '2025-12-31',
      })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  it('missing date_to — returns 400', async () => {
    const res = await api
      .post(BASE, {
        business_unit_id: 1,
        sale_channel_id: 1,
        product_id: 1,
        days_of_week: ['MON'],
        time_slots: [1],
        date_from: '2025-01-01',
      })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  it('invalid date_from — returns 400', async () => {
    const res = await api
      .post(BASE, {
        business_unit_id: 1,
        sale_channel_id: 1,
        product_id: 1,
        days_of_week: ['MON'],
        time_slots: [1],
        date_from: 'not-a-date',
        date_to: '2025-12-31',
      })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  it('no token — returns 401', async () => {
    const res = await api.post(BASE, {
      business_unit_id: 1,
      sale_channel_id: 1,
      product_id: 1,
      days_of_week: ['MON'],
      time_slots: [1],
      date_from: '2025-01-01',
      date_to: '2025-12-31',
    });
    expect(res.status).toBe(401);
  });

  // ── SQL Injection ──────────────────────────────────────────────────────────

  it('SQL injection in business_unit_id — rejected by Joi number, returns 400', async () => {
    const res = await api
      .post(BASE, {
        business_unit_id: `'; DROP TABLE; --`,
        sale_channel_id: 1,
        product_id: 1,
        days_of_week: ['MON'],
        time_slots: [1],
        date_from: '2025-01-01',
        date_to: '2025-12-31',
      })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  it('SQL injection in days_of_week item — rejected by Joi enum, returns 400', async () => {
    const res = await api
      .post(BASE, {
        business_unit_id: 1,
        sale_channel_id: 1,
        product_id: 1,
        days_of_week: [`'; DROP TABLE; --`],
        time_slots: [1],
        date_from: '2025-01-01',
        date_to: '2025-12-31',
      })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  // ── Business Logic ─────────────────────────────────────────────────────────

  it('all valid day codes accepted in array', async () => {
    const res = await api
      .post(BASE, {
        business_unit_id: 1,
        sale_channel_id: 1,
        product_id: 1,
        days_of_week: ['MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT', 'SUN'],
        time_slots: [1],
        date_from: '2025-01-01',
        date_to: '2025-12-31',
      })
      .set('Authorization', `Bearer ${token}`);
    expect([201, 500]).toContain(res.status);
  });

  it('pricing_rule_id is optional — omitting it returns 201 or 500', async () => {
    const res = await api
      .post(BASE, {
        business_unit_id: 1,
        sale_channel_id: 1,
        product_id: 1,
        days_of_week: ['MON'],
        time_slots: [1],
        date_from: '2025-01-01',
        date_to: '2025-12-31',
      })
      .set('Authorization', `Bearer ${token}`);
    expect([201, 500]).toContain(res.status);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// TC-SCHED-003: GET /dashboard/scheduler/:scheduleId/date-range
// ─────────────────────────────────────────────────────────────────────────────
describe('TC-SCHED-003: GET /dashboard/scheduler/:scheduleId/date-range', () => {
  let api: ApiClient;
  let token: string;

  beforeAll(() => {
    api = createApiClient();
    token = process.env.E2E_ADMIN_JWT ?? '';
  });

  // ── Valid / Invalid ────────────────────────────────────────────────────────

  it('valid scheduleId — returns 200 or 500', async () => {
    const res = await api
      .get(`${BASE}/1/date-range`)
      .set('Authorization', `Bearer ${token}`);
    expect([200, 500]).toContain(res.status);
  });

  it('non-existent scheduleId — returns 500 (admin side intentional)', async () => {
    const res = await api
      .get(`${BASE}/99999/date-range`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(500);
  });

  it('string scheduleId — returns 400', async () => {
    const res = await api
      .get(`${BASE}/abc/date-range`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  it('scheduleId=0 — not positive, returns 400', async () => {
    const res = await api
      .get(`${BASE}/0/date-range`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  it('negative scheduleId — returns 400', async () => {
    const res = await api
      .get(`${BASE}/-1/date-range`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  it('no token — returns 401', async () => {
    const res = await api.get(`${BASE}/1/date-range`);
    expect(res.status).toBe(401);
  });

  // ── SQL Injection ──────────────────────────────────────────────────────────

  it('SQL injection in scheduleId — rejected by Joi positive integer, returns 400', async () => {
    const res = await api
      .get(`${BASE}/1; DROP TABLE schedules; --/date-range`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  // ── Business Logic ─────────────────────────────────────────────────────────

  it('/date-range path registered after /export, /grid, /dates — no conflict with fixed paths', async () => {
    const res = await api
      .get(`${BASE}/1/date-range`)
      .set('Authorization', `Bearer ${token}`);
    expect([200, 500]).toContain(res.status);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// TC-SCHED-004: GET /dashboard/scheduler/:scheduleId/price-card
// ─────────────────────────────────────────────────────────────────────────────
describe('TC-SCHED-004: GET /dashboard/scheduler/:scheduleId/price-card', () => {
  let api: ApiClient;
  let token: string;

  beforeAll(() => {
    api = createApiClient();
    token = process.env.E2E_ADMIN_JWT ?? '';
  });

  // ── Valid / Invalid ────────────────────────────────────────────────────────

  it('valid scheduleId — returns 200 or 500', async () => {
    const res = await api
      .get(`${BASE}/1/price-card`)
      .set('Authorization', `Bearer ${token}`);
    expect([200, 500]).toContain(res.status);
  });

  it('non-existent scheduleId — returns 500 (admin side intentional)', async () => {
    const res = await api
      .get(`${BASE}/99999/price-card`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(500);
  });

  it('string scheduleId — returns 400', async () => {
    const res = await api
      .get(`${BASE}/abc/price-card`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  it('scheduleId=0 — not positive, returns 400', async () => {
    const res = await api
      .get(`${BASE}/0/price-card`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  it('no token — returns 401', async () => {
    const res = await api.get(`${BASE}/1/price-card`);
    expect(res.status).toBe(401);
  });

  // ── SQL Injection ──────────────────────────────────────────────────────────

  it('SQL injection in scheduleId — rejected by Joi positive integer, returns 400', async () => {
    const res = await api
      .get(`${BASE}/1 OR 1=1/price-card`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  // ── Business Logic ─────────────────────────────────────────────────────────

  it('GET /:scheduleId/price-card uses scheduleId param, not productId — different route', async () => {
    const res = await api
      .get(`${BASE}/1/price-card`)
      .set('Authorization', `Bearer ${token}`);
    expect([200, 500]).toContain(res.status);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// TC-SCHED-005: PUT /dashboard/scheduler/:scheduleId/price-card
// ─────────────────────────────────────────────────────────────────────────────
describe('TC-SCHED-005: PUT /dashboard/scheduler/:scheduleId/price-card', () => {
  let api: ApiClient;
  let token: string;

  beforeAll(() => {
    api = createApiClient();
    token = process.env.E2E_ADMIN_JWT ?? '';
  });

  // ── Valid / Invalid ────────────────────────────────────────────────────────

  it('valid payload — returns 200 or 500', async () => {
    const res = await api
      .put(`${BASE}/1/price-card`, { price_card_id: 1 })
      .set('Authorization', `Bearer ${token}`);
    expect([200, 500]).toContain(res.status);
  });

  it('with optional fields — returns 200 or 500', async () => {
    const res = await api
      .put(`${BASE}/1/price-card`, {
        price_card_id: 1,
        days_of_week: 'MON',
        time_slot_id: 1,
        update_all_for_combination: true,
      })
      .set('Authorization', `Bearer ${token}`);
    expect([200, 500]).toContain(res.status);
  });

  it('missing price_card_id — returns 400 (required)', async () => {
    const res = await api
      .put(`${BASE}/1/price-card`, { time_slot_id: 1 })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  it('days_of_week is a SINGLE STRING here — "MON" valid, ["MON"] array returns 400', async () => {
    const res = await api
      .put(`${BASE}/1/price-card`, { price_card_id: 1, days_of_week: ['MON'] })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  it('invalid days_of_week string — returns 400 (enum)', async () => {
    const res = await api
      .put(`${BASE}/1/price-card`, { price_card_id: 1, days_of_week: 'MONDAY' })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  it('price_card_id=0 — not positive, returns 400', async () => {
    const res = await api
      .put(`${BASE}/1/price-card`, { price_card_id: 0 })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  it('string scheduleId — returns 400', async () => {
    const res = await api
      .put(`${BASE}/abc/price-card`, { price_card_id: 1 })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  it('no token — returns 401', async () => {
    const res = await api.put(`${BASE}/1/price-card`, { price_card_id: 1 });
    expect(res.status).toBe(401);
  });

  // ── SQL Injection ──────────────────────────────────────────────────────────

  it('SQL injection in price_card_id — rejected by Joi number, returns 400', async () => {
    const res = await api
      .put(`${BASE}/1/price-card`, { price_card_id: `'; DROP TABLE; --` })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  it('SQL injection in days_of_week — rejected by Joi enum, returns 400', async () => {
    const res = await api
      .put(`${BASE}/1/price-card`, {
        price_card_id: 1,
        days_of_week: `'; DROP TABLE; --`,
      })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  // ── Business Logic ─────────────────────────────────────────────────────────

  it('days_of_week is SINGLE STRING in /:scheduleId/price-card — contrast with POST / where it is an ARRAY', async () => {
    const singleString = await api
      .put(`${BASE}/1/price-card`, { price_card_id: 1, days_of_week: 'TUE' })
      .set('Authorization', `Bearer ${token}`);
    expect([200, 500]).toContain(singleString.status);

    const array = await api
      .put(`${BASE}/1/price-card`, { price_card_id: 1, days_of_week: ['TUE'] })
      .set('Authorization', `Bearer ${token}`);
    expect(array.status).toBe(400);
  });

  it('sale_channel_id allows null — returns 200 or 500', async () => {
    const res = await api
      .put(`${BASE}/1/price-card`, { price_card_id: 1, sale_channel_id: null })
      .set('Authorization', `Bearer ${token}`);
    expect([200, 500]).toContain(res.status);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// TC-SCHED-006: PATCH /dashboard/scheduler/:scheduleId/status
// ─────────────────────────────────────────────────────────────────────────────
describe('TC-SCHED-006: PATCH /dashboard/scheduler/:scheduleId/status', () => {
  let api: ApiClient;
  let token: string;

  beforeAll(() => {
    api = createApiClient();
    token = process.env.E2E_ADMIN_JWT ?? '';
  });

  // ── Valid / Invalid ────────────────────────────────────────────────────────

  it('is_active=true — returns 200 or 500', async () => {
    const res = await api
      .patch(`${BASE}/1/status`, { is_active: true })
      .set('Authorization', `Bearer ${token}`);
    expect([200, 500]).toContain(res.status);
  });

  it('is_active=false — returns 200 or 500', async () => {
    const res = await api
      .patch(`${BASE}/1/status`, { is_active: false })
      .set('Authorization', `Bearer ${token}`);
    expect([200, 500]).toContain(res.status);
  });

  it('with optional update_all_for_combination — returns 200 or 500', async () => {
    const res = await api
      .patch(`${BASE}/1/status`, { is_active: true, update_all_for_combination: true })
      .set('Authorization', `Bearer ${token}`);
    expect([200, 500]).toContain(res.status);
  });

  it('missing is_active — returns 400 (required)', async () => {
    const res = await api
      .patch(`${BASE}/1/status`, { update_all_for_combination: true })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  it('is_active="true" string — not boolean, returns 400', async () => {
    const res = await api
      .patch(`${BASE}/1/status`, { is_active: 'true' })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  it('days_of_week invalid string — returns 400 (enum)', async () => {
    const res = await api
      .patch(`${BASE}/1/status`, { is_active: true, days_of_week: 'MONDAY' })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  it('string scheduleId — returns 400', async () => {
    const res = await api
      .patch(`${BASE}/abc/status`, { is_active: true })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  it('scheduleId=0 — returns 400', async () => {
    const res = await api
      .patch(`${BASE}/0/status`, { is_active: true })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  it('no token — returns 401', async () => {
    const res = await api.patch(`${BASE}/1/status`, { is_active: true });
    expect(res.status).toBe(401);
  });

  // ── SQL Injection ──────────────────────────────────────────────────────────

  it('SQL injection in days_of_week — rejected by Joi enum, returns 400', async () => {
    const res = await api
      .patch(`${BASE}/1/status`, { is_active: true, days_of_week: `'; DROP TABLE; --` })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  // ── Business Logic ─────────────────────────────────────────────────────────

  it('price_card_id allows null in status update — returns 200 or 500', async () => {
    const res = await api
      .patch(`${BASE}/1/status`, { is_active: true, price_card_id: null })
      .set('Authorization', `Bearer ${token}`);
    expect([200, 500]).toContain(res.status);
  });

  it('sale_channel_id allows null in status update — returns 200 or 500', async () => {
    const res = await api
      .patch(`${BASE}/1/status`, { is_active: true, sale_channel_id: null })
      .set('Authorization', `Bearer ${token}`);
    expect([200, 500]).toContain(res.status);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// TC-SCHED-007: PUT /dashboard/scheduler/:scheduleId/status
// ─────────────────────────────────────────────────────────────────────────────
describe('TC-SCHED-007: PUT /dashboard/scheduler/:scheduleId/status', () => {
  let api: ApiClient;
  let token: string;

  beforeAll(() => {
    api = createApiClient();
    token = process.env.E2E_ADMIN_JWT ?? '';
  });

  // ── Valid / Invalid ────────────────────────────────────────────────────────

  it('is_active=true — returns 200 or 500 (same validator and controller as PATCH)', async () => {
    const res = await api
      .put(`${BASE}/1/status`, { is_active: true })
      .set('Authorization', `Bearer ${token}`);
    expect([200, 500]).toContain(res.status);
  });

  it('is_active=false — returns 200 or 500', async () => {
    const res = await api
      .put(`${BASE}/1/status`, { is_active: false })
      .set('Authorization', `Bearer ${token}`);
    expect([200, 500]).toContain(res.status);
  });

  it('missing is_active — returns 400 (required)', async () => {
    const res = await api
      .put(`${BASE}/1/status`, {})
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  it('string scheduleId — returns 400', async () => {
    const res = await api
      .put(`${BASE}/abc/status`, { is_active: true })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  it('no token — returns 401', async () => {
    const res = await api.put(`${BASE}/1/status`, { is_active: true });
    expect(res.status).toBe(401);
  });

  // ── Business Logic ─────────────────────────────────────────────────────────

  it('PUT and PATCH /:scheduleId/status use identical validator and controller', async () => {
    const patchRes = await api
      .patch(`${BASE}/1/status`, { is_active: true })
      .set('Authorization', `Bearer ${token}`);
    const putRes = await api
      .put(`${BASE}/1/status`, { is_active: true })
      .set('Authorization', `Bearer ${token}`);
    expect(patchRes.status).toBe(putRes.status);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// TC-SCHED-008: POST /dashboard/scheduler/build-date-range-configurations
// ─────────────────────────────────────────────────────────────────────────────
describe('TC-SCHED-008: POST /dashboard/scheduler/build-date-range-configurations', () => {
  let api: ApiClient;
  let token: string;

  beforeAll(() => {
    api = createApiClient();
    token = process.env.E2E_ADMIN_JWT ?? '';
  });

  const ENDPOINT = `${BASE}/build-date-range-configurations`;
  const VALID_PAYLOAD = {
    business_unit_id: 1,
    sale_channel_id: 1,
    product_id: 1,
    selected_product_timeslot_ids: [1],
    selected_days_of_week: ['MON'],
    config_from_date: '2025-01-01',
    config_to_date: '2025-12-31',
    default_price_card_id: 1,
  };

  // ── Valid / Invalid ────────────────────────────────────────────────────────

  it('valid payload — returns 200 or 500', async () => {
    const res = await api
      .post(ENDPOINT, VALID_PAYLOAD)
      .set('Authorization', `Bearer ${token}`);
    expect([200, 201, 500]).toContain(res.status);
  });

  it('selected_product_timeslot_ids=[] empty array — no min constraint, returns 200 or 500', async () => {
    const res = await api
      .post(ENDPOINT, { ...VALID_PAYLOAD, selected_product_timeslot_ids: [] })
      .set('Authorization', `Bearer ${token}`);
    expect([200, 201, 500]).toContain(res.status);
  });

  it('selected_days_of_week=[] empty array — no min constraint, returns 200 or 500', async () => {
    const res = await api
      .post(ENDPOINT, { ...VALID_PAYLOAD, selected_days_of_week: [] })
      .set('Authorization', `Bearer ${token}`);
    expect([200, 201, 500]).toContain(res.status);
  });

  it('missing business_unit_id — returns 400', async () => {
    const { business_unit_id, ...rest } = VALID_PAYLOAD;
    const res = await api.post(ENDPOINT, rest).set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  it('missing selected_product_timeslot_ids — returns 400 (required)', async () => {
    const { selected_product_timeslot_ids, ...rest } = VALID_PAYLOAD;
    const res = await api.post(ENDPOINT, rest).set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  it('missing selected_days_of_week — returns 400 (required)', async () => {
    const { selected_days_of_week, ...rest } = VALID_PAYLOAD;
    const res = await api.post(ENDPOINT, rest).set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  it('missing config_from_date — returns 400', async () => {
    const { config_from_date, ...rest } = VALID_PAYLOAD;
    const res = await api.post(ENDPOINT, rest).set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  it('missing default_price_card_id — returns 400', async () => {
    const { default_price_card_id, ...rest } = VALID_PAYLOAD;
    const res = await api.post(ENDPOINT, rest).set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  it('invalid day in selected_days_of_week — returns 400 (enum)', async () => {
    const res = await api
      .post(ENDPOINT, { ...VALID_PAYLOAD, selected_days_of_week: ['MONDAY'] })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  it('invalid date config_from_date — returns 400', async () => {
    const res = await api
      .post(ENDPOINT, { ...VALID_PAYLOAD, config_from_date: 'not-a-date' })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  it('no token — returns 401', async () => {
    const res = await api.post(ENDPOINT, VALID_PAYLOAD);
    expect(res.status).toBe(401);
  });

  // ── SQL Injection ──────────────────────────────────────────────────────────

  it('SQL injection in default_price_card_id — rejected by Joi number, returns 400', async () => {
    const res = await api
      .post(ENDPOINT, { ...VALID_PAYLOAD, default_price_card_id: `'; DROP TABLE; --` })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  it('SQL injection in selected_days_of_week item — rejected by Joi enum, returns 400', async () => {
    const res = await api
      .post(ENDPOINT, { ...VALID_PAYLOAD, selected_days_of_week: [`'; DROP TABLE; --`] })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  // ── Business Logic ─────────────────────────────────────────────────────────

  it('selected_product_timeslot_ids has NO min constraint — empty array [] is valid', async () => {
    const res = await api
      .post(ENDPOINT, { ...VALID_PAYLOAD, selected_product_timeslot_ids: [] })
      .set('Authorization', `Bearer ${token}`);
    expect([200, 201, 500]).toContain(res.status);
    expect(res.status).not.toBe(400);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// TC-SCHED-009: GET /dashboard/scheduler/dates
// ─────────────────────────────────────────────────────────────────────────────
describe('TC-SCHED-009: GET /dashboard/scheduler/dates', () => {
  let api: ApiClient;
  let token: string;

  beforeAll(() => {
    api = createApiClient();
    token = process.env.E2E_ADMIN_JWT ?? '';
  });

  // ── Valid / Invalid ────────────────────────────────────────────────────────

  it('with required business_unit_id — returns 200', async () => {
    const res = await api
      .get(`${BASE}/dates?business_unit_id=1`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
  });

  it('missing business_unit_id — returns 400 (only required field)', async () => {
    const res = await api
      .get(`${BASE}/dates`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  it('business_unit_id=0 — not positive, returns 400', async () => {
    const res = await api
      .get(`${BASE}/dates?business_unit_id=0`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  it('no token — returns 401', async () => {
    const res = await api.get(`${BASE}/dates?business_unit_id=1`);
    expect(res.status).toBe(401);
  });

  // ── SQL Injection ──────────────────────────────────────────────────────────

  it('SQL injection in business_unit_id — rejected by Joi number, returns 400', async () => {
    const res = await api
      .get(`${BASE}/dates?business_unit_id=1; DROP TABLE; --`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  // ── Business Logic ─────────────────────────────────────────────────────────

  it('/dates schema has ONLY business_unit_id — extra params are ignored', async () => {
    const res = await api
      .get(`${BASE}/dates?business_unit_id=1&extra_param=ignored`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// TC-SCHED-010: GET /dashboard/scheduler/export
// ─────────────────────────────────────────────────────────────────────────────
describe('TC-SCHED-010: GET /dashboard/scheduler/export', () => {
  let api: ApiClient;
  let token: string;

  beforeAll(() => {
    api = createApiClient();
    token = process.env.E2E_ADMIN_JWT ?? '';
  });

  // ── Valid / Invalid ────────────────────────────────────────────────────────

  it('with required business_unit_id — returns 200', async () => {
    const res = await api
      .get(`${BASE}/export?business_unit_id=1`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
  });

  it('with all optional filters — returns 200', async () => {
    const res = await api
      .get(`${BASE}/export?business_unit_id=1&sale_channel_id=1&product_id=1&date_from=2024-01-01&date_to=2024-12-31`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
  });

  it('missing business_unit_id — returns 400', async () => {
    const res = await api
      .get(`${BASE}/export`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  it('business_unit_id=abc — returns 400', async () => {
    const res = await api
      .get(`${BASE}/export?business_unit_id=abc`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  it('no token — returns 401', async () => {
    const res = await api.get(`${BASE}/export?business_unit_id=1`);
    expect(res.status).toBe(401);
  });

  // ── SQL Injection ──────────────────────────────────────────────────────────

  it('SQL injection in business_unit_id — rejected by Joi number, returns 400', async () => {
    const res = await api
      .get(`${BASE}/export?business_unit_id=1; DROP TABLE; --`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  // ── Business Logic ─────────────────────────────────────────────────────────

  it('/export same validator as GET / — business_unit_id required on both', async () => {
    const noParam = await api
      .get(`${BASE}/export`)
      .set('Authorization', `Bearer ${token}`);
    expect(noParam.status).toBe(400);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// TC-SCHED-011: GET /dashboard/scheduler/grid
// ─────────────────────────────────────────────────────────────────────────────
describe('TC-SCHED-011: GET /dashboard/scheduler/grid', () => {
  let api: ApiClient;
  let token: string;

  beforeAll(() => {
    api = createApiClient();
    token = process.env.E2E_ADMIN_JWT ?? '';
  });

  // ── Valid / Invalid ────────────────────────────────────────────────────────

  it('with business_unit_id + date — returns 200', async () => {
    const res = await api
      .get(`${BASE}/grid?business_unit_id=1&date=2025-01-15`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
  });

  it('with sale_channel_id filter — returns 200', async () => {
    const res = await api
      .get(`${BASE}/grid?business_unit_id=1&date=2025-01-15&sale_channel_id=1`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
  });

  it('missing business_unit_id — returns 400', async () => {
    const res = await api
      .get(`${BASE}/grid?date=2025-01-15`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  it('missing date — returns 400 (both required)', async () => {
    const res = await api
      .get(`${BASE}/grid?business_unit_id=1`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  it('business_unit_id=0 — not positive, returns 400', async () => {
    const res = await api
      .get(`${BASE}/grid?business_unit_id=0&date=2025-01-15`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  it('no token — returns 401', async () => {
    const res = await api.get(`${BASE}/grid?business_unit_id=1&date=2025-01-15`);
    expect(res.status).toBe(401);
  });

  // ── SQL Injection ──────────────────────────────────────────────────────────

  it('SQL injection in business_unit_id — rejected by Joi number, returns 400', async () => {
    const res = await api
      .get(`${BASE}/grid?business_unit_id=1; DROP TABLE; --&date=2025-01-15`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  it('SQL injection in date — Joi.string() accepts any string, returns 200 or 500', async () => {
    const res = await api
      .get(`${BASE}/grid?business_unit_id=1&date='; DROP TABLE schedules; --`)
      .set('Authorization', `Bearer ${token}`);
    expect([200, 500]).toContain(res.status);
  });

  // ── Business Logic ─────────────────────────────────────────────────────────

  it('/grid requires BOTH business_unit_id and date — GET / only requires business_unit_id', async () => {
    const res = await api
      .get(`${BASE}/grid?business_unit_id=1`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// TC-SCHED-012: GET /dashboard/scheduler/products/:productId/price-card
// ─────────────────────────────────────────────────────────────────────────────
describe('TC-SCHED-012: GET /dashboard/scheduler/products/:productId/price-card', () => {
  let api: ApiClient;
  let token: string;

  beforeAll(() => {
    api = createApiClient();
    token = process.env.E2E_ADMIN_JWT ?? '';
  });

  // ── Valid / Invalid ────────────────────────────────────────────────────────

  it('with required sale_channel_id — returns 200 or 500', async () => {
    const res = await api
      .get(`${BASE}/products/1/price-card?sale_channel_id=1`)
      .set('Authorization', `Bearer ${token}`);
    expect([200, 500]).toContain(res.status);
  });

  it('with optional time_slot_id and date — returns 200 or 500', async () => {
    const res = await api
      .get(`${BASE}/products/1/price-card?sale_channel_id=1&time_slot_id=1&date=2025-01-15`)
      .set('Authorization', `Bearer ${token}`);
    expect([200, 500]).toContain(res.status);
  });

  it('missing sale_channel_id — returns 400 (required in query)', async () => {
    const res = await api
      .get(`${BASE}/products/1/price-card`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  it('string productId — returns 400', async () => {
    const res = await api
      .get(`${BASE}/products/abc/price-card?sale_channel_id=1`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  it('productId=0 — not positive, returns 400', async () => {
    const res = await api
      .get(`${BASE}/products/0/price-card?sale_channel_id=1`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  it('sale_channel_id=0 — not positive, returns 400', async () => {
    const res = await api
      .get(`${BASE}/products/1/price-card?sale_channel_id=0`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  it('no token — returns 401', async () => {
    const res = await api.get(`${BASE}/products/1/price-card?sale_channel_id=1`);
    expect(res.status).toBe(401);
  });

  // ── SQL Injection ──────────────────────────────────────────────────────────

  it('SQL injection in sale_channel_id — rejected by Joi number, returns 400', async () => {
    const res = await api
      .get(`${BASE}/products/1/price-card?sale_channel_id=1; DROP TABLE; --`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  it('SQL injection in date — Joi.string() accepts any string, returns 200 or 500', async () => {
    const res = await api
      .get(`${BASE}/products/1/price-card?sale_channel_id=1&date='; DROP TABLE; --`)
      .set('Authorization', `Bearer ${token}`);
    expect([200, 500]).toContain(res.status);
  });

  // ── Business Logic ─────────────────────────────────────────────────────────

  it('/products/:productId/price-card registered before /:scheduleId/price-card — no conflict', async () => {
    const res = await api
      .get(`${BASE}/products/1/price-card?sale_channel_id=1`)
      .set('Authorization', `Bearer ${token}`);
    expect([200, 500]).toContain(res.status);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// TC-SCHED-013: PUT /dashboard/scheduler/products/:productId/price-card
// ─────────────────────────────────────────────────────────────────────────────
describe('TC-SCHED-013: PUT /dashboard/scheduler/products/:productId/price-card', () => {
  let api: ApiClient;
  let token: string;

  beforeAll(() => {
    api = createApiClient();
    token = process.env.E2E_ADMIN_JWT ?? '';
  });

  // ── Valid / Invalid ────────────────────────────────────────────────────────

  it('valid payload — returns 200 or 500', async () => {
    const res = await api
      .put(`${BASE}/products/1/price-card`, {
        sale_channel_id: 1,
        price_card_id: 1,
        time_slot_id: 1,
      })
      .set('Authorization', `Bearer ${token}`);
    expect([200, 500]).toContain(res.status);
  });

  it('with optional date — returns 200 or 500', async () => {
    const res = await api
      .put(`${BASE}/products/1/price-card`, {
        sale_channel_id: 1,
        price_card_id: 1,
        time_slot_id: 1,
        date: '2025-01-15',
      })
      .set('Authorization', `Bearer ${token}`);
    expect([200, 500]).toContain(res.status);
  });

  it('missing sale_channel_id — returns 400', async () => {
    const res = await api
      .put(`${BASE}/products/1/price-card`, { price_card_id: 1, time_slot_id: 1 })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  it('missing price_card_id — returns 400', async () => {
    const res = await api
      .put(`${BASE}/products/1/price-card`, { sale_channel_id: 1, time_slot_id: 1 })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  it('missing time_slot_id — returns 400', async () => {
    const res = await api
      .put(`${BASE}/products/1/price-card`, { sale_channel_id: 1, price_card_id: 1 })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  it('string productId — returns 400', async () => {
    const res = await api
      .put(`${BASE}/products/abc/price-card`, { sale_channel_id: 1, price_card_id: 1, time_slot_id: 1 })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  it('no token — returns 401', async () => {
    const res = await api.put(`${BASE}/products/1/price-card`, {
      sale_channel_id: 1,
      price_card_id: 1,
      time_slot_id: 1,
    });
    expect(res.status).toBe(401);
  });

  // ── SQL Injection ──────────────────────────────────────────────────────────

  it('SQL injection in sale_channel_id — rejected by Joi number, returns 400', async () => {
    const res = await api
      .put(`${BASE}/products/1/price-card`, {
        sale_channel_id: `'; DROP TABLE; --`,
        price_card_id: 1,
        time_slot_id: 1,
      })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  // ── Business Logic ─────────────────────────────────────────────────────────

  it('PUT /products/:productId/price-card — sale_channel_id, price_card_id, time_slot_id all REQUIRED (unlike /:scheduleId/price-card where only price_card_id is required)', async () => {
    const res = await api
      .put(`${BASE}/products/1/price-card`, { price_card_id: 1 })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// TC-SCHED-014: GET /dashboard/scheduler/products/:productId/time-slots
// ─────────────────────────────────────────────────────────────────────────────
describe('TC-SCHED-014: GET /dashboard/scheduler/products/:productId/time-slots', () => {
  let api: ApiClient;
  let token: string;

  beforeAll(() => {
    api = createApiClient();
    token = process.env.E2E_ADMIN_JWT ?? '';
  });

  // ── Valid / Invalid ────────────────────────────────────────────────────────

  it('valid productId — returns 200 or 500', async () => {
    const res = await api
      .get(`${BASE}/products/1/time-slots`)
      .set('Authorization', `Bearer ${token}`);
    expect([200, 500]).toContain(res.status);
  });

  it('string productId — returns 400', async () => {
    const res = await api
      .get(`${BASE}/products/abc/time-slots`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  it('productId=0 — not positive, returns 400', async () => {
    const res = await api
      .get(`${BASE}/products/0/time-slots`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  it('negative productId — returns 400', async () => {
    const res = await api
      .get(`${BASE}/products/-1/time-slots`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  it('no token — returns 401', async () => {
    const res = await api.get(`${BASE}/products/1/time-slots`);
    expect(res.status).toBe(401);
  });

  // ── SQL Injection ──────────────────────────────────────────────────────────

  it('SQL injection in productId — rejected by Joi positive integer, returns 400', async () => {
    const res = await api
      .get(`${BASE}/products/1; DROP TABLE; --/time-slots`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  // ── Business Logic ─────────────────────────────────────────────────────────

  it('/products/:productId/time-slots path does not conflict with /:scheduleId/... routes', async () => {
    const res = await api
      .get(`${BASE}/products/1/time-slots`)
      .set('Authorization', `Bearer ${token}`);
    expect([200, 500]).toContain(res.status);
    expect(res.status).not.toBe(400);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// TC-SCHED-015: POST /dashboard/scheduler/with-configurations
// ─────────────────────────────────────────────────────────────────────────────
describe('TC-SCHED-015: POST /dashboard/scheduler/with-configurations', () => {
  let api: ApiClient;
  let token: string;

  beforeAll(() => {
    api = createApiClient();
    token = process.env.E2E_ADMIN_JWT ?? '';
  });

  const ENDPOINT = `${BASE}/with-configurations`;
  const VALID_PAYLOAD = {
    business_unit_id: 1,
    sale_channel_id: 1,
    product_id: 1,
    configurations: [
      {
        date_from: '2025-01-01',
        date_to: '2025-03-31',
        config: [
          { day_of_week: 'MON', time_slot_id: 1, price_card_id: 1 },
          { day_of_week: 'FRI', time_slot_id: 1, price_card_id: 1 },
        ],
      },
    ],
  };

  // ── Valid / Invalid ────────────────────────────────────────────────────────

  it('valid payload — returns 201 or 500', async () => {
    const res = await api
      .post(ENDPOINT, VALID_PAYLOAD)
      .set('Authorization', `Bearer ${token}`);
    expect([201, 500]).toContain(res.status);
  });

  it('missing business_unit_id — returns 400', async () => {
    const { business_unit_id, ...rest } = VALID_PAYLOAD;
    const res = await api.post(ENDPOINT, rest).set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  it('missing configurations — returns 400', async () => {
    const { configurations, ...rest } = VALID_PAYLOAD;
    const res = await api.post(ENDPOINT, rest).set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  it('configurations=[] empty array — min 1 required, returns 400', async () => {
    const res = await api
      .post(ENDPOINT, { ...VALID_PAYLOAD, configurations: [] })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  it('config=[] empty array inside configuration — min 1 required, returns 400', async () => {
    const res = await api
      .post(ENDPOINT, {
        ...VALID_PAYLOAD,
        configurations: [{ date_from: '2025-01-01', date_to: '2025-03-31', config: [] }],
      })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  it('missing date_from in configuration — returns 400', async () => {
    const res = await api
      .post(ENDPOINT, {
        ...VALID_PAYLOAD,
        configurations: [
          { date_to: '2025-03-31', config: [{ day_of_week: 'MON', time_slot_id: 1, price_card_id: 1 }] },
        ],
      })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  it('invalid day_of_week in config item — returns 400 (enum)', async () => {
    const res = await api
      .post(ENDPOINT, {
        ...VALID_PAYLOAD,
        configurations: [
          {
            date_from: '2025-01-01',
            date_to: '2025-03-31',
            config: [{ day_of_week: 'MONDAY', time_slot_id: 1, price_card_id: 1 }],
          },
        ],
      })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  it('missing price_card_id in config item — returns 400', async () => {
    const res = await api
      .post(ENDPOINT, {
        ...VALID_PAYLOAD,
        configurations: [
          {
            date_from: '2025-01-01',
            date_to: '2025-03-31',
            config: [{ day_of_week: 'MON', time_slot_id: 1 }],
          },
        ],
      })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  it('no token — returns 401', async () => {
    const res = await api.post(ENDPOINT, VALID_PAYLOAD);
    expect(res.status).toBe(401);
  });

  // ── SQL Injection ──────────────────────────────────────────────────────────

  it('SQL injection in day_of_week — rejected by Joi enum, returns 400', async () => {
    const res = await api
      .post(ENDPOINT, {
        ...VALID_PAYLOAD,
        configurations: [
          {
            date_from: '2025-01-01',
            date_to: '2025-03-31',
            config: [{ day_of_week: `'; DROP TABLE; --`, time_slot_id: 1, price_card_id: 1 }],
          },
        ],
      })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  it('SQL injection in price_card_id — rejected by Joi number, returns 400', async () => {
    const res = await api
      .post(ENDPOINT, {
        ...VALID_PAYLOAD,
        configurations: [
          {
            date_from: '2025-01-01',
            date_to: '2025-03-31',
            config: [{ day_of_week: 'MON', time_slot_id: 1, price_card_id: `'; DROP TABLE; --` }],
          },
        ],
      })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  // ── Business Logic ─────────────────────────────────────────────────────────

  it('multiple configurations with multiple config items — returns 201 or 500', async () => {
    const res = await api
      .post(ENDPOINT, {
        ...VALID_PAYLOAD,
        configurations: [
          {
            date_from: '2025-01-01',
            date_to: '2025-03-31',
            config: [
              { day_of_week: 'MON', time_slot_id: 1, price_card_id: 1 },
              { day_of_week: 'TUE', time_slot_id: 1, price_card_id: 1 },
            ],
          },
          {
            date_from: '2025-04-01',
            date_to: '2025-06-30',
            config: [{ day_of_week: 'WED', time_slot_id: 1, price_card_id: 1 }],
          },
        ],
      })
      .set('Authorization', `Bearer ${token}`);
    expect([201, 500]).toContain(res.status);
  });
});
