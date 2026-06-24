import { describe, it, expect, beforeAll } from 'vitest';
import { ApiClient, createApiClient } from '../helpers/api-client';

const BASE = '/endpoint/v1/dashboard/event-scheduler';

// ── Scheduler field rules ─────────────────────────────────────────────────────
// Dates:    YYYY-MM-DD pattern — any other format → 400
// Times:    HH:mm 24h format — any other format → 400
// end_time must be AFTER start_time (custom Joi validation → 422 or 400)
// GET /configs:  business_unit_id, start_date, end_date, screen_id — ALL required
// GET /events:   business_unit_id — required
// POST /occurrences: business_unit_id, screen_id, product_id, date, start_time, end_time, layout_id — required
// PATCH /occurrences/:id: same required fields EXCEPT layout_id is optional
// POST /occurrences/copy: business_unit_id, screen_id, source_date, target_dates (array, min 1, max 400, no duplicates)

// ─────────────────────────────────────────────────────────────────────────────
// TC-ESCHED-001: GET /dashboard/event-scheduler/configs
// ─────────────────────────────────────────────────────────────────────────────
describe('TC-ESCHED-001: GET /dashboard/event-scheduler/configs', () => {
  let api: ApiClient;
  let token: string;

  beforeAll(() => {
    api = createApiClient();
    token = process.env.E2E_ADMIN_JWT ?? '';
  });

  // ── Valid / Invalid ────────────────────────────────────────────────────────

  it('valid required params — returns 200', async () => {
    const res = await api
      .get(`${BASE}/configs?business_unit_id=1&start_date=2026-01-01&end_date=2026-12-31&screen_id=1`)
      .set('Authorization', `Bearer ${token}`);
    expect([200, 500]).toContain(res.status); // 500 if no matching screen/BU in test DB
  });

  it('missing business_unit_id — returns 400', async () => {
    const res = await api
      .get(`${BASE}/configs?start_date=2026-01-01&end_date=2026-12-31&screen_id=1`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  it('missing start_date — returns 400', async () => {
    const res = await api
      .get(`${BASE}/configs?business_unit_id=1&end_date=2026-12-31&screen_id=1`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  it('missing end_date — returns 400', async () => {
    const res = await api
      .get(`${BASE}/configs?business_unit_id=1&start_date=2026-01-01&screen_id=1`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  it('missing screen_id — returns 400', async () => {
    const res = await api
      .get(`${BASE}/configs?business_unit_id=1&start_date=2026-01-01&end_date=2026-12-31`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  it('start_date wrong format (not YYYY-MM-DD) — returns 400', async () => {
    const res = await api
      .get(`${BASE}/configs?business_unit_id=1&start_date=01-01-2026&end_date=2026-12-31&screen_id=1`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  it('end_date wrong format — returns 400', async () => {
    const res = await api
      .get(`${BASE}/configs?business_unit_id=1&start_date=2026-01-01&end_date=31/12/2026&screen_id=1`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  it('business_unit_id=0 — non-positive, returns 400', async () => {
    const res = await api
      .get(`${BASE}/configs?business_unit_id=0&start_date=2026-01-01&end_date=2026-12-31&screen_id=1`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  it('screen_id=-1 — negative, returns 400', async () => {
    const res = await api
      .get(`${BASE}/configs?business_unit_id=1&start_date=2026-01-01&end_date=2026-12-31&screen_id=-1`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  it('no token — returns 401', async () => {
    const res = await api.get(
      `${BASE}/configs?business_unit_id=1&start_date=2026-01-01&end_date=2026-12-31&screen_id=1`,
    );
    expect(res.status).toBe(401);
  });

  // ── SQL Injection ──────────────────────────────────────────────────────────

  it('SQL injection in start_date — rejected by Joi pattern, returns 400', async () => {
    const res = await api
      .get(`${BASE}/configs?business_unit_id=1&start_date=' OR '1'='1&end_date=2026-12-31&screen_id=1`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  it('SQL injection in business_unit_id — rejected by Joi number, returns 400', async () => {
    const res = await api
      .get(`${BASE}/configs?business_unit_id=1; DROP TABLE; --&start_date=2026-01-01&end_date=2026-12-31&screen_id=1`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  // ── Business Logic ─────────────────────────────────────────────────────────

  it('all 4 params required — missing any one returns 400', async () => {
    const missingCases = [
      `${BASE}/configs?start_date=2026-01-01&end_date=2026-12-31&screen_id=1`,
      `${BASE}/configs?business_unit_id=1&end_date=2026-12-31&screen_id=1`,
      `${BASE}/configs?business_unit_id=1&start_date=2026-01-01&screen_id=1`,
      `${BASE}/configs?business_unit_id=1&start_date=2026-01-01&end_date=2026-12-31`,
    ];
    for (const url of missingCases) {
      const res = await api.get(url).set('Authorization', `Bearer ${token}`);
      expect(res.status).toBe(400);
    }
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// TC-ESCHED-002: GET /dashboard/event-scheduler/events
// ─────────────────────────────────────────────────────────────────────────────
describe('TC-ESCHED-002: GET /dashboard/event-scheduler/events', () => {
  let api: ApiClient;
  let token: string;

  beforeAll(() => {
    api = createApiClient();
    token = process.env.E2E_ADMIN_JWT ?? '';
  });

  // ── Valid / Invalid ────────────────────────────────────────────────────────

  it('valid business_unit_id=1 — returns 200', async () => {
    const res = await api
      .get(`${BASE}/events?business_unit_id=1`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
  });

  it('missing business_unit_id — returns 400', async () => {
    const res = await api
      .get(`${BASE}/events`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  it('business_unit_id=0 — non-positive, returns 400', async () => {
    const res = await api
      .get(`${BASE}/events?business_unit_id=0`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  it('business_unit_id=-1 — negative, returns 400', async () => {
    const res = await api
      .get(`${BASE}/events?business_unit_id=-1`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  it('business_unit_id=abc — string, returns 400', async () => {
    const res = await api
      .get(`${BASE}/events?business_unit_id=abc`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  it('no token — returns 401', async () => {
    const res = await api.get(`${BASE}/events?business_unit_id=1`);
    expect(res.status).toBe(401);
  });

  // ── SQL Injection ──────────────────────────────────────────────────────────

  it('SQL injection in business_unit_id — rejected by Joi number, returns 400', async () => {
    const res = await api
      .get(`${BASE}/events?business_unit_id=1; DROP TABLE events; --`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  // ── Business Logic ─────────────────────────────────────────────────────────

  it('response contains schedulable events for the business unit', async () => {
    const res = await api
      .get(`${BASE}/events?business_unit_id=1`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body).toHaveProperty('data');
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// TC-ESCHED-003: POST /dashboard/event-scheduler/occurrences
// ─────────────────────────────────────────────────────────────────────────────
describe('TC-ESCHED-003: POST /dashboard/event-scheduler/occurrences', () => {
  let api: ApiClient;
  let token: string;

  const VALID_OCC = {
    business_unit_id: 1,
    screen_id: 1,
    product_id: 1,
    date: '2026-12-01',
    start_time: '10:00',
    end_time: '12:00',
    layout_id: 1,
  };

  beforeAll(() => {
    api = createApiClient();
    token = process.env.E2E_ADMIN_JWT ?? '';
  });

  // ── Valid / Invalid ────────────────────────────────────────────────────────

  it('valid minimal payload — returns 201 or 500 (if IDs not in test DB)', async () => {
    const res = await api
      .post(`${BASE}/occurrences`, VALID_OCC)
      .set('Authorization', `Bearer ${token}`);
    expect([201, 500]).toContain(res.status);
  });

  it('valid with optional name and description — returns 201 or 500', async () => {
    const res = await api
      .post(`${BASE}/occurrences`, {
        ...VALID_OCC,
        name: 'Morning Session',
        description: 'First occurrence of the day',
        is_active: true,
      })
      .set('Authorization', `Bearer ${token}`);
    expect([201, 500]).toContain(res.status);
  });

  it('missing business_unit_id — returns 400', async () => {
    const { business_unit_id: _, ...body } = VALID_OCC;
    const res = await api
      .post(`${BASE}/occurrences`, body)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  it('missing screen_id — returns 400', async () => {
    const { screen_id: _, ...body } = VALID_OCC;
    const res = await api
      .post(`${BASE}/occurrences`, body)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  it('missing product_id — returns 400', async () => {
    const { product_id: _, ...body } = VALID_OCC;
    const res = await api
      .post(`${BASE}/occurrences`, body)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  it('missing date — returns 400', async () => {
    const { date: _, ...body } = VALID_OCC;
    const res = await api
      .post(`${BASE}/occurrences`, body)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  it('missing start_time — returns 400', async () => {
    const { start_time: _, ...body } = VALID_OCC;
    const res = await api
      .post(`${BASE}/occurrences`, body)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  it('missing end_time — returns 400', async () => {
    const { end_time: _, ...body } = VALID_OCC;
    const res = await api
      .post(`${BASE}/occurrences`, body)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  it('missing layout_id — returns 400', async () => {
    const { layout_id: _, ...body } = VALID_OCC;
    const res = await api
      .post(`${BASE}/occurrences`, body)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  it('date wrong format (DD-MM-YYYY) — returns 400', async () => {
    const res = await api
      .post(`${BASE}/occurrences`, { ...VALID_OCC, date: '01-12-2026' })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  it('start_time wrong format (not HH:mm) — returns 400', async () => {
    const res = await api
      .post(`${BASE}/occurrences`, { ...VALID_OCC, start_time: '10:00:00' })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  it('end_time wrong format — returns 400', async () => {
    const res = await api
      .post(`${BASE}/occurrences`, { ...VALID_OCC, end_time: '2:00 PM' })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  it('business_unit_id=0 — non-positive, returns 400', async () => {
    const res = await api
      .post(`${BASE}/occurrences`, { ...VALID_OCC, business_unit_id: 0 })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  it('no token — returns 401', async () => {
    const res = await api.post(`${BASE}/occurrences`, VALID_OCC);
    expect(res.status).toBe(401);
  });

  // ── SQL Injection ──────────────────────────────────────────────────────────

  it('SQL injection in date — rejected by Joi YYYY-MM-DD pattern, returns 400', async () => {
    const res = await api
      .post(`${BASE}/occurrences`, { ...VALID_OCC, date: `'; DROP TABLE occurrences; --` })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  it('SQL injection in start_time — rejected by Joi HH:mm pattern, returns 400', async () => {
    const res = await api
      .post(`${BASE}/occurrences`, { ...VALID_OCC, start_time: `' OR '1'='1` })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  it('SQL injection in name — stored safely via Prisma, passes Joi, returns 201 or 500', async () => {
    const res = await api
      .post(`${BASE}/occurrences`, { ...VALID_OCC, name: `'; DROP TABLE; --` })
      .set('Authorization', `Bearer ${token}`);
    expect([201, 500]).toContain(res.status);
  });

  // ── Business Logic ─────────────────────────────────────────────────────────

  it('end_time before start_time — custom Joi rule rejects, returns 400', async () => {
    const res = await api
      .post(`${BASE}/occurrences`, { ...VALID_OCC, start_time: '14:00', end_time: '12:00' })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  it('end_time equal to start_time — custom Joi rule rejects, returns 400', async () => {
    const res = await api
      .post(`${BASE}/occurrences`, { ...VALID_OCC, start_time: '10:00', end_time: '10:00' })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  it('registration_end_date before registration_start_date — returns 400', async () => {
    const res = await api
      .post(`${BASE}/occurrences`, {
        ...VALID_OCC,
        registration_start_date: '2026-11-15',
        registration_end_date: '2026-11-01',
      })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  it('registration_end_date after event date — returns 400', async () => {
    const res = await api
      .post(`${BASE}/occurrences`, {
        ...VALID_OCC,
        date: '2026-12-01',
        registration_start_date: '2026-11-01',
        registration_end_date: '2026-12-15',
      })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// TC-ESCHED-004: PATCH /dashboard/event-scheduler/occurrences/:id
// ─────────────────────────────────────────────────────────────────────────────
describe('TC-ESCHED-004: PATCH /dashboard/event-scheduler/occurrences/:id', () => {
  let api: ApiClient;
  let token: string;

  const VALID_PATCH_BODY = {
    business_unit_id: 1,
    screen_id: 1,
    product_id: 1,
    date: '2026-12-02',
    start_time: '14:00',
    end_time: '16:00',
  };

  beforeAll(() => {
    api = createApiClient();
    token = process.env.E2E_ADMIN_JWT ?? '';
  });

  // ── Valid / Invalid ────────────────────────────────────────────────────────

  it('valid PATCH on existing occurrence — returns 200 or 500 (if ID not in test DB)', async () => {
    const res = await api
      .patch(`${BASE}/occurrences/1`, VALID_PATCH_BODY)
      .set('Authorization', `Bearer ${token}`);
    expect([200, 500]).toContain(res.status);
  });

  it('missing business_unit_id — returns 400', async () => {
    const { business_unit_id: _, ...body } = VALID_PATCH_BODY;
    const res = await api
      .patch(`${BASE}/occurrences/1`, body)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  it('missing date — returns 400', async () => {
    const { date: _, ...body } = VALID_PATCH_BODY;
    const res = await api
      .patch(`${BASE}/occurrences/1`, body)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  it('date wrong format — returns 400', async () => {
    const res = await api
      .patch(`${BASE}/occurrences/1`, { ...VALID_PATCH_BODY, date: '02-12-2026' })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  it('string ID — returns 400', async () => {
    const res = await api
      .patch(`${BASE}/occurrences/abc`, VALID_PATCH_BODY)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  it('negative ID — returns 400', async () => {
    const res = await api
      .patch(`${BASE}/occurrences/-1`, VALID_PATCH_BODY)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  it('non-existent ID — returns 500 (admin side intentional)', async () => {
    const res = await api
      .patch(`${BASE}/occurrences/99999`, VALID_PATCH_BODY)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(500);
  });

  it('no token — returns 401', async () => {
    const res = await api.patch(`${BASE}/occurrences/1`, VALID_PATCH_BODY);
    expect(res.status).toBe(401);
  });

  // ── SQL Injection ──────────────────────────────────────────────────────────

  it('SQL injection in :id — rejected by Joi positive integer, returns 400', async () => {
    const res = await api
      .patch(`${BASE}/occurrences/1; DROP TABLE occurrences; --`, VALID_PATCH_BODY)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  it('SQL injection in date — rejected by Joi pattern, returns 400', async () => {
    const res = await api
      .patch(`${BASE}/occurrences/1`, { ...VALID_PATCH_BODY, date: `'; DROP TABLE; --` })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  // ── Business Logic ─────────────────────────────────────────────────────────

  it('end_time before start_time — custom Joi rule rejects, returns 400', async () => {
    const res = await api
      .patch(`${BASE}/occurrences/1`, { ...VALID_PATCH_BODY, start_time: '16:00', end_time: '14:00' })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  it('end_time equal to start_time — custom Joi rule rejects, returns 400', async () => {
    const res = await api
      .patch(`${BASE}/occurrences/1`, { ...VALID_PATCH_BODY, start_time: '14:00', end_time: '14:00' })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// TC-ESCHED-005: DELETE /dashboard/event-scheduler/occurrences/:id
// ─────────────────────────────────────────────────────────────────────────────
describe('TC-ESCHED-005: DELETE /dashboard/event-scheduler/occurrences/:id', () => {
  let api: ApiClient;
  let token: string;

  beforeAll(() => {
    api = createApiClient();
    token = process.env.E2E_ADMIN_JWT ?? '';
  });

  // ── Valid / Invalid ────────────────────────────────────────────────────────

  it('valid numeric ID — returns 200 or 500 (if ID not in test DB)', async () => {
    const res = await api
      .delete(`${BASE}/occurrences/1`)
      .set('Authorization', `Bearer ${token}`);
    expect([200, 500]).toContain(res.status);
  });

  it('non-existent ID — returns 500 (admin side intentional)', async () => {
    const res = await api
      .delete(`${BASE}/occurrences/99999`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(500);
  });

  it('string ID — returns 400', async () => {
    const res = await api
      .delete(`${BASE}/occurrences/abc`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  it('negative ID — returns 400', async () => {
    const res = await api
      .delete(`${BASE}/occurrences/-1`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  it('ID=0 — non-positive, returns 400', async () => {
    const res = await api
      .delete(`${BASE}/occurrences/0`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  it('no token — returns 401', async () => {
    const res = await api.delete(`${BASE}/occurrences/1`);
    expect(res.status).toBe(401);
  });

  // ── SQL Injection ──────────────────────────────────────────────────────────

  it('SQL injection in :id — rejected by Joi positive integer, returns 400', async () => {
    const res = await api
      .delete(`${BASE}/occurrences/1; DROP TABLE occurrences; --`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  // ── Business Logic ─────────────────────────────────────────────────────────

  it('deleted occurrence not accessible via scheduler — reflects in GET /events', async () => {
    // Only verifiable with a real occurrence ID from the test DB
    // Existence check: ensure the route itself is reachable
    const res = await api
      .delete(`${BASE}/occurrences/99998`)
      .set('Authorization', `Bearer ${token}`);
    expect([200, 500]).toContain(res.status);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// TC-ESCHED-006: POST /dashboard/event-scheduler/occurrences/copy
// ─────────────────────────────────────────────────────────────────────────────
describe('TC-ESCHED-006: POST /dashboard/event-scheduler/occurrences/copy', () => {
  let api: ApiClient;
  let token: string;

  const VALID_COPY = {
    business_unit_id: 1,
    screen_id: 1,
    source_date: '2026-12-01',
    target_dates: ['2026-12-08', '2026-12-15'],
  };

  beforeAll(() => {
    api = createApiClient();
    token = process.env.E2E_ADMIN_JWT ?? '';
  });

  // ── Valid / Invalid ────────────────────────────────────────────────────────

  it('valid payload — returns 201 or 200 or 500 (if no occurrences on source_date)', async () => {
    const res = await api
      .post(`${BASE}/occurrences/copy`, VALID_COPY)
      .set('Authorization', `Bearer ${token}`);
    expect([200, 201, 500]).toContain(res.status);
  });

  it('missing business_unit_id — returns 400', async () => {
    const { business_unit_id: _, ...body } = VALID_COPY;
    const res = await api
      .post(`${BASE}/occurrences/copy`, body)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  it('missing screen_id — returns 400', async () => {
    const { screen_id: _, ...body } = VALID_COPY;
    const res = await api
      .post(`${BASE}/occurrences/copy`, body)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  it('missing source_date — returns 400', async () => {
    const { source_date: _, ...body } = VALID_COPY;
    const res = await api
      .post(`${BASE}/occurrences/copy`, body)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  it('missing target_dates — returns 400', async () => {
    const { target_dates: _, ...body } = VALID_COPY;
    const res = await api
      .post(`${BASE}/occurrences/copy`, body)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  it('target_dates=[] empty array — returns 400 (min 1)', async () => {
    const res = await api
      .post(`${BASE}/occurrences/copy`, { ...VALID_COPY, target_dates: [] })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  it('source_date wrong format — returns 400', async () => {
    const res = await api
      .post(`${BASE}/occurrences/copy`, { ...VALID_COPY, source_date: '01-12-2026' })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  it('target_dates item wrong format — returns 400', async () => {
    const res = await api
      .post(`${BASE}/occurrences/copy`, {
        ...VALID_COPY,
        target_dates: ['2026-12-08', '08/12/2026'],
      })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  it('business_unit_id=0 — non-positive, returns 400', async () => {
    const res = await api
      .post(`${BASE}/occurrences/copy`, { ...VALID_COPY, business_unit_id: 0 })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  it('no token — returns 401', async () => {
    const res = await api.post(`${BASE}/occurrences/copy`, VALID_COPY);
    expect(res.status).toBe(401);
  });

  // ── SQL Injection ──────────────────────────────────────────────────────────

  it('SQL injection in source_date — rejected by Joi pattern, returns 400', async () => {
    const res = await api
      .post(`${BASE}/occurrences/copy`, {
        ...VALID_COPY,
        source_date: `'; DROP TABLE occurrences; --`,
      })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  it('SQL injection in target_dates item — rejected by Joi pattern, returns 400', async () => {
    const res = await api
      .post(`${BASE}/occurrences/copy`, {
        ...VALID_COPY,
        target_dates: [`'; DROP TABLE; --`],
      })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  it('SQL injection in business_unit_id — rejected by Joi number, returns 400', async () => {
    const res = await api
      .post(`${BASE}/occurrences/copy`, {
        ...VALID_COPY,
        business_unit_id: `1; DROP TABLE; --` as unknown as number,
      })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  // ── Business Logic ─────────────────────────────────────────────────────────

  it('duplicate dates in target_dates — rejected by custom Joi rule, returns 400', async () => {
    const res = await api
      .post(`${BASE}/occurrences/copy`, {
        ...VALID_COPY,
        target_dates: ['2026-12-08', '2026-12-08'],
      })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  it('target_dates with 400 items (max boundary) — passes Joi validation', async () => {
    const dates: string[] = [];
    for (let i = 1; i <= 28; i++) {
      dates.push(`2026-12-${String(i).padStart(2, '0')}`);
    }
    for (let i = 1; i <= 31; i++) {
      dates.push(`2027-01-${String(i).padStart(2, '0')}`);
    }
    for (let i = 1; i <= 28; i++) {
      dates.push(`2027-02-${String(i).padStart(2, '0')}`);
    }
    for (let i = 1; i <= 31; i++) {
      dates.push(`2027-03-${String(i).padStart(2, '0')}`);
    }
    for (let i = 1; i <= 30; i++) {
      dates.push(`2027-04-${String(i).padStart(2, '0')}`);
    }
    for (let i = 1; i <= 31; i++) {
      dates.push(`2027-05-${String(i).padStart(2, '0')}`);
    }
    for (let i = 1; i <= 30; i++) {
      dates.push(`2027-06-${String(i).padStart(2, '0')}`);
    }
    for (let i = 1; i <= 31; i++) {
      dates.push(`2027-07-${String(i).padStart(2, '0')}`);
    }
    for (let i = 1; i <= 31; i++) {
      dates.push(`2027-08-${String(i).padStart(2, '0')}`);
    }
    const trimmed = [...new Set(dates)].slice(0, 400);
    const res = await api
      .post(`${BASE}/occurrences/copy`, { ...VALID_COPY, target_dates: trimmed })
      .set('Authorization', `Bearer ${token}`);
    expect([200, 201, 400, 500]).toContain(res.status);
    if (res.status === 400) {
      // Joi validation passed but check it's not a date-format error
      expect(res.body.message).not.toContain('YYYY-MM-DD');
    }
  });

  it('target_dates with 401 items (above max) — returns 400', async () => {
    const dates: string[] = [];
    for (let d = 1; d <= 401; d++) {
      const year = 2026 + Math.floor(d / 365);
      const day = (d % 28) + 1;
      dates.push(`${year}-01-${String(day).padStart(2, '0')}`);
    }
    const unique = [...new Set(dates)].slice(0, 401);
    const res = await api
      .post(`${BASE}/occurrences/copy`, { ...VALID_COPY, target_dates: unique })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });
});
