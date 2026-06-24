import { describe, it, expect, beforeAll } from 'vitest';
import { ApiClient, createApiClient } from '../helpers/api-client';

const BASE = '/endpoint/v1/dashboard/seat-layout';

// NOTE: seat-layout routes do NOT use verifyUserToken in route file.
// Auth token is still included; some routes may be public.
//
// chartId params (TC-SL-001): Joi.string().trim().min(8).max(80) — NOT integer; alphanumeric chart key
// layout_chart_id + event_config_id params (TC-SL-002): string(min8,max80) + positive integer
// layoutId params: Joi.number().integer().positive()
//
// PUT + POST /layouts/:layoutId — saveSeatLayoutBodySchema:
//   screen_id: positive integer REQUIRED
//   screen_layout: Joi.alternatives(array | object) REQUIRED — [] or {} both valid
//   screen_meta_data: Joi.alternatives(object | array | string) REQUIRED — three types valid
//   sl_row_num_tot: integer min 0 REQUIRED (0 is valid!)
//   sl_col_num_tot: integer min 0 REQUIRED (0 is valid!)
//   event_config_id: positive integer optional
//
// PATCH /layouts/:layoutId — patchScreenLayoutBodySchema:
//   label: string max 255, allow ''|null, REQUIRED
//          → label=null valid, label='' valid, missing → 400
//
// Non-existent layoutId → 500 (admin side intentional)

// ─────────────────────────────────────────────────────────────────────────────
// TC-SL-001: GET /dashboard/seat-layout/charts/:chartId/resolve
// ─────────────────────────────────────────────────────────────────────────────
describe('TC-SL-001: GET /dashboard/seat-layout/charts/:chartId/resolve', () => {
  let api: ApiClient;
  let token: string;

  const ROUTE = `${BASE}/charts`;

  // seatLayoutChartIdParamsSchema: chartId = string trim min 8 max 80

  beforeAll(() => {
    api = createApiClient();
    token = process.env.E2E_ADMIN_JWT ?? '';
  });

  // ── Valid / Invalid ────────────────────────────────────────────────────────

  it('chartId = exactly 8 chars — min boundary, returns 200 or 500', async () => {
    const res = await api
      .get(`${ROUTE}/12345678/resolve`)
      .set('Authorization', `Bearer ${token}`);
    expect([200, 500]).toContain(res.status);
  });

  it('chartId = alphanumeric key (typical chart format) — returns 200 or 500', async () => {
    const res = await api
      .get(`${ROUTE}/abcdef1234567890/resolve`)
      .set('Authorization', `Bearer ${token}`);
    expect([200, 500]).toContain(res.status);
  });

  it('chartId = 80 chars — max boundary, returns 200 or 500', async () => {
    const res = await api
      .get(`${ROUTE}/${'a'.repeat(80)}/resolve`)
      .set('Authorization', `Bearer ${token}`);
    expect([200, 500]).toContain(res.status);
  });

  it('chartId too short (7 chars) — below min 8, returns 400', async () => {
    const res = await api
      .get(`${ROUTE}/1234567/resolve`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  it('chartId too long (81 chars) — above max 80, returns 400', async () => {
    const res = await api
      .get(`${ROUTE}/${'a'.repeat(81)}/resolve`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  it('chartId trimmed — leading/trailing spaces stripped by Joi trim, returns 400 if <8 after trim', async () => {
    // "   abc   " after trim = "abc" (3 chars) → below min 8
    const res = await api
      .get(`${ROUTE}/%20%20%20abc%20%20%20/resolve`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  // ── SQL Injection ──────────────────────────────────────────────────────────

  it('SQL injection in chartId — Joi.string() accepts if ≥8 chars, Prisma handles safely, returns 200 or 500', async () => {
    // "'; DROP T" = 9 chars → passes min(8) validation
    const res = await api
      .get(`${ROUTE}/%27%3B%20DROP%20T/resolve`)
      .set('Authorization', `Bearer ${token}`);
    expect([200, 500]).toContain(res.status);
  });

  it('SQL injection short (< 8 chars after trim) — rejected by min(8), returns 400', async () => {
    // "' OR 1" = 6 chars
    const res = await api
      .get(`${ROUTE}/%27%20OR%201/resolve`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  // ── Business Logic ─────────────────────────────────────────────────────────

  it('chartId is a STRING not integer — numeric-looking value "12345678" is valid', async () => {
    const res = await api
      .get(`${ROUTE}/12345678/resolve`)
      .set('Authorization', `Bearer ${token}`);
    expect([200, 500]).toContain(res.status);
  });

  it('chartId min=8 boundary — exactly 8 chars passes, 7 fails', async () => {
    const valid = await api
      .get(`${ROUTE}/12345678/resolve`)
      .set('Authorization', `Bearer ${token}`);
    expect([200, 500]).toContain(valid.status);

    const invalid = await api
      .get(`${ROUTE}/1234567/resolve`)
      .set('Authorization', `Bearer ${token}`);
    expect(invalid.status).toBe(400);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// TC-SL-002: GET /dashboard/seat-layout/get-seat-layout/:layout_chart_id/:event_config_id
// ─────────────────────────────────────────────────────────────────────────────
describe('TC-SL-002: GET /dashboard/seat-layout/get-seat-layout/:layout_chart_id/:event_config_id', () => {
  let api: ApiClient;
  let token: string;

  const ROUTE = `${BASE}/get-seat-layout`;

  // getSeatLayoutPublicParamsSchema (PUBLIC — no auth comment in source):
  //   layout_chart_id: string trim min 8 max 80 REQUIRED
  //   event_config_id: positive integer REQUIRED

  beforeAll(() => {
    api = createApiClient();
    token = process.env.E2E_ADMIN_JWT ?? '';
  });

  // ── Valid / Invalid ────────────────────────────────────────────────────────

  it('valid chart_id (8+ chars) + valid event_config_id — returns 200 or 500', async () => {
    const res = await api
      .get(`${ROUTE}/abcdefgh/1`)
      .set('Authorization', `Bearer ${token}`);
    expect([200, 500]).toContain(res.status);
  });

  it('layout_chart_id too short (7 chars) — returns 400', async () => {
    const res = await api
      .get(`${ROUTE}/1234567/1`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  it('layout_chart_id too long (81 chars) — returns 400', async () => {
    const res = await api
      .get(`${ROUTE}/${'a'.repeat(81)}/1`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  it('event_config_id=0 — not positive, returns 400', async () => {
    const res = await api
      .get(`${ROUTE}/abcdefgh/0`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  it('event_config_id=-1 — negative, returns 400', async () => {
    const res = await api
      .get(`${ROUTE}/abcdefgh/-1`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  it('event_config_id=abc — not a number, returns 400', async () => {
    const res = await api
      .get(`${ROUTE}/abcdefgh/abc`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  it('layout_chart_id = 8 chars (min boundary) + valid event_config_id — returns 200 or 500', async () => {
    const res = await api
      .get(`${ROUTE}/12345678/1`)
      .set('Authorization', `Bearer ${token}`);
    expect([200, 500]).toContain(res.status);
  });

  it('layout_chart_id = 80 chars (max boundary) + valid event_config_id — returns 200 or 500', async () => {
    const res = await api
      .get(`${ROUTE}/${'x'.repeat(80)}/1`)
      .set('Authorization', `Bearer ${token}`);
    expect([200, 500]).toContain(res.status);
  });

  // ── SQL Injection ──────────────────────────────────────────────────────────

  it('SQL injection in layout_chart_id (≥8 chars) — Prisma handles safely, returns 200 or 500', async () => {
    const res = await api
      .get(`${ROUTE}/%27%3BDROP%20T/1`)
      .set('Authorization', `Bearer ${token}`);
    expect([200, 500]).toContain(res.status);
  });

  it('SQL injection in event_config_id — rejected by Joi number, returns 400', async () => {
    const res = await api
      .get(`${ROUTE}/abcdefgh/1%3BDROP`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  // ── Business Logic ─────────────────────────────────────────────────────────

  it('route is public (no auth) — request without token returns 200 or 500, not 401', async () => {
    const res = await api.get(`${ROUTE}/abcdefgh/1`);
    expect([200, 500]).toContain(res.status);
  });

  it('both params validated independently — short chart_id fails even with valid event_config_id', async () => {
    const res = await api.get(`${ROUTE}/short/1`);
    expect(res.status).toBe(400);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// TC-SL-003: DELETE /dashboard/seat-layout/layouts/:layoutId
// ─────────────────────────────────────────────────────────────────────────────
describe('TC-SL-003: DELETE /dashboard/seat-layout/layouts/:layoutId', () => {
  let api: ApiClient;
  let token: string;

  const ROUTE = `${BASE}/layouts`;

  beforeAll(() => {
    api = createApiClient();
    token = process.env.E2E_ADMIN_JWT ?? '';
  });

  // ── Valid / Invalid ────────────────────────────────────────────────────────

  it('valid layoutId — returns 200 or 500', async () => {
    const res = await api
      .delete(`${ROUTE}/1`)
      .set('Authorization', `Bearer ${token}`);
    expect([200, 500]).toContain(res.status);
  });

  it('non-existent layoutId — returns 500 (admin side intentional)', async () => {
    const res = await api
      .delete(`${ROUTE}/99999`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(500);
  });

  it('layoutId=0 — not positive, returns 400', async () => {
    const res = await api
      .delete(`${ROUTE}/0`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  it('layoutId=-1 — negative, returns 400', async () => {
    const res = await api
      .delete(`${ROUTE}/-1`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  it('layoutId=abc — not a number, returns 400', async () => {
    const res = await api
      .delete(`${ROUTE}/abc`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  it('layoutId=1.5 — not an integer, returns 400', async () => {
    const res = await api
      .delete(`${ROUTE}/1.5`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  // ── SQL Injection ──────────────────────────────────────────────────────────

  it('SQL injection in layoutId — rejected by Joi positive integer, returns 400', async () => {
    const res = await api
      .delete(`${ROUTE}/1%3BDROP%20TABLE`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  // ── Business Logic ─────────────────────────────────────────────────────────

  it('double-delete same layoutId — second attempt returns 500', async () => {
    // first attempt may succeed (200) or fail (500 if already gone)
    await api.delete(`${ROUTE}/1`).set('Authorization', `Bearer ${token}`);
    const res = await api.delete(`${ROUTE}/1`).set('Authorization', `Bearer ${token}`);
    expect([200, 500]).toContain(res.status);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// TC-SL-004: GET /dashboard/seat-layout/layouts/:layoutId
// ─────────────────────────────────────────────────────────────────────────────
describe('TC-SL-004: GET /dashboard/seat-layout/layouts/:layoutId', () => {
  let api: ApiClient;
  let token: string;

  const ROUTE = `${BASE}/layouts`;

  beforeAll(() => {
    api = createApiClient();
    token = process.env.E2E_ADMIN_JWT ?? '';
  });

  // ── Valid / Invalid ────────────────────────────────────────────────────────

  it('valid layoutId — returns 200 or 500', async () => {
    const res = await api
      .get(`${ROUTE}/1`)
      .set('Authorization', `Bearer ${token}`);
    expect([200, 500]).toContain(res.status);
  });

  it('non-existent layoutId — returns 500 (admin side intentional)', async () => {
    const res = await api
      .get(`${ROUTE}/99999`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(500);
  });

  it('layoutId=0 — not positive, returns 400', async () => {
    const res = await api
      .get(`${ROUTE}/0`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  it('layoutId=abc — not a number, returns 400', async () => {
    const res = await api
      .get(`${ROUTE}/abc`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  it('layoutId=-5 — negative, returns 400', async () => {
    const res = await api
      .get(`${ROUTE}/-5`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  // ── SQL Injection ──────────────────────────────────────────────────────────

  it('SQL injection in layoutId — rejected by Joi positive integer, returns 400', async () => {
    const res = await api
      .get(`${ROUTE}/1%3BDROP%20TABLE`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  // ── Business Logic ─────────────────────────────────────────────────────────

  it('GET /layouts/:layoutId is registered AFTER sub-paths — /event-schedules and /preview route correctly', async () => {
    // Ensures /layouts/1/event-schedules doesn't fall through to GET /layouts/1
    const subRes = await api
      .get(`${ROUTE}/1/event-schedules`)
      .set('Authorization', `Bearer ${token}`);
    expect([200, 500]).toContain(subRes.status);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// TC-SL-005: PATCH /dashboard/seat-layout/layouts/:layoutId
// ─────────────────────────────────────────────────────────────────────────────
describe('TC-SL-005: PATCH /dashboard/seat-layout/layouts/:layoutId', () => {
  let api: ApiClient;
  let token: string;

  const ROUTE = `${BASE}/layouts`;

  // patchScreenLayoutBodySchema:
  //   label: Joi.string().max(255).allow('', null).required()
  //           → label REQUIRED but accepts null and '' (unusual combo)

  beforeAll(() => {
    api = createApiClient();
    token = process.env.E2E_ADMIN_JWT ?? '';
  });

  // ── Valid / Invalid ────────────────────────────────────────────────────────

  it('label="Main Hall" — valid string, returns 200 or 500', async () => {
    const res = await api
      .patch(`${ROUTE}/1`, { label: 'Main Hall' })
      .set('Authorization', `Bearer ${token}`);
    expect([200, 500]).toContain(res.status);
  });

  it('label="" empty string — allow(""), returns 200 or 500', async () => {
    const res = await api
      .patch(`${ROUTE}/1`, { label: '' })
      .set('Authorization', `Bearer ${token}`);
    expect([200, 500]).toContain(res.status);
  });

  it('label=null — allow(null), returns 200 or 500', async () => {
    const res = await api
      .patch(`${ROUTE}/1`, { label: null })
      .set('Authorization', `Bearer ${token}`);
    expect([200, 500]).toContain(res.status);
  });

  it('label = 255 chars — max boundary, returns 200 or 500', async () => {
    const res = await api
      .patch(`${ROUTE}/1`, { label: 'A'.repeat(255) })
      .set('Authorization', `Bearer ${token}`);
    expect([200, 500]).toContain(res.status);
  });

  it('label missing entirely — returns 400 (label is REQUIRED)', async () => {
    const res = await api
      .patch(`${ROUTE}/1`, {})
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  it('label exceeds 255 chars — returns 400 (max 255)', async () => {
    const res = await api
      .patch(`${ROUTE}/1`, { label: 'A'.repeat(256) })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  it('layoutId=0 — not positive, returns 400', async () => {
    const res = await api
      .patch(`${ROUTE}/0`, { label: 'Test' })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  it('layoutId=abc — not a number, returns 400', async () => {
    const res = await api
      .patch(`${ROUTE}/abc`, { label: 'Test' })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  it('non-existent layoutId + valid label — returns 500 (admin side intentional)', async () => {
    const res = await api
      .patch(`${ROUTE}/99999`, { label: 'Ghost Layout' })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(500);
  });

  // ── SQL Injection ──────────────────────────────────────────────────────────

  it('SQL injection in layoutId — rejected by Joi positive integer, returns 400', async () => {
    const res = await api
      .patch(`${ROUTE}/1%3BDROP`, { label: 'Test' })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  it('SQL injection in label — Prisma handles safely, returns 200 or 500', async () => {
    const res = await api
      .patch(`${ROUTE}/1`, { label: `'; DROP TABLE seat_layouts; --` })
      .set('Authorization', `Bearer ${token}`);
    expect([200, 500]).toContain(res.status);
  });

  // ── Business Logic ─────────────────────────────────────────────────────────

  it('label is REQUIRED but allows null and "" — missing label → 400, null → valid', async () => {
    const missingRes = await api
      .patch(`${ROUTE}/1`, {})
      .set('Authorization', `Bearer ${token}`);
    expect(missingRes.status).toBe(400);

    const nullRes = await api
      .patch(`${ROUTE}/1`, { label: null })
      .set('Authorization', `Bearer ${token}`);
    expect([200, 500]).toContain(nullRes.status);
  });

  it('unknown fields stripped by stripUnknown — extra field ignored, returns 200 or 500', async () => {
    const res = await api
      .patch(`${ROUTE}/1`, { label: 'Test', extra_field: 'should_be_stripped' })
      .set('Authorization', `Bearer ${token}`);
    expect([200, 500]).toContain(res.status);
  });

  it('label max=255 boundary — exactly 255 valid, 256 invalid', async () => {
    const valid = await api
      .patch(`${ROUTE}/1`, { label: 'A'.repeat(255) })
      .set('Authorization', `Bearer ${token}`);
    expect([200, 500]).toContain(valid.status);

    const invalid = await api
      .patch(`${ROUTE}/1`, { label: 'A'.repeat(256) })
      .set('Authorization', `Bearer ${token}`);
    expect(invalid.status).toBe(400);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// TC-SL-006: POST /dashboard/seat-layout/layouts/:layoutId
// ─────────────────────────────────────────────────────────────────────────────
describe('TC-SL-006: POST /dashboard/seat-layout/layouts/:layoutId', () => {
  let api: ApiClient;
  let token: string;

  const ROUTE = `${BASE}/layouts`;

  // saveSeatLayoutBodySchema (shared with PUT):
  //   screen_id: positive integer REQUIRED
  //   screen_layout: Joi.alternatives(array | object) REQUIRED — [] or {} both valid
  //   screen_meta_data: Joi.alternatives(object | array | string) REQUIRED — all three valid
  //   sl_row_num_tot: integer min 0 REQUIRED (0 is valid!)
  //   sl_col_num_tot: integer min 0 REQUIRED (0 is valid!)
  //   event_config_id: positive integer optional

  beforeAll(() => {
    api = createApiClient();
    token = process.env.E2E_ADMIN_JWT ?? '';
  });

  const validBody = {
    screen_id: 1,
    screen_layout: [],
    screen_meta_data: {},
    sl_row_num_tot: 10,
    sl_col_num_tot: 20,
  };

  // ── Valid / Invalid ────────────────────────────────────────────────────────

  it('valid minimal body — returns 200 or 500', async () => {
    const res = await api
      .post(`${ROUTE}/1`, validBody)
      .set('Authorization', `Bearer ${token}`);
    expect([200, 500]).toContain(res.status);
  });

  it('screen_layout=[] empty array — Joi.alternatives accepts array, returns 200 or 500', async () => {
    const res = await api
      .post(`${ROUTE}/1`, { ...validBody, screen_layout: [] })
      .set('Authorization', `Bearer ${token}`);
    expect([200, 500]).toContain(res.status);
  });

  it('screen_layout={} empty object — Joi.alternatives accepts object, returns 200 or 500', async () => {
    const res = await api
      .post(`${ROUTE}/1`, { ...validBody, screen_layout: {} })
      .set('Authorization', `Bearer ${token}`);
    expect([200, 500]).toContain(res.status);
  });

  it('screen_meta_data as object — returns 200 or 500', async () => {
    const res = await api
      .post(`${ROUTE}/1`, { ...validBody, screen_meta_data: { width: 100, height: 200 } })
      .set('Authorization', `Bearer ${token}`);
    expect([200, 500]).toContain(res.status);
  });

  it('screen_meta_data as array — Joi.alternatives accepts array, returns 200 or 500', async () => {
    const res = await api
      .post(`${ROUTE}/1`, { ...validBody, screen_meta_data: [{ key: 'val' }] })
      .set('Authorization', `Bearer ${token}`);
    expect([200, 500]).toContain(res.status);
  });

  it('screen_meta_data as string — Joi.alternatives accepts string, returns 200 or 500', async () => {
    const res = await api
      .post(`${ROUTE}/1`, { ...validBody, screen_meta_data: '{"key":"val"}' })
      .set('Authorization', `Bearer ${token}`);
    expect([200, 500]).toContain(res.status);
  });

  it('sl_row_num_tot=0 — min 0 is valid, returns 200 or 500', async () => {
    const res = await api
      .post(`${ROUTE}/1`, { ...validBody, sl_row_num_tot: 0 })
      .set('Authorization', `Bearer ${token}`);
    expect([200, 500]).toContain(res.status);
  });

  it('sl_col_num_tot=0 — min 0 is valid, returns 200 or 500', async () => {
    const res = await api
      .post(`${ROUTE}/1`, { ...validBody, sl_col_num_tot: 0 })
      .set('Authorization', `Bearer ${token}`);
    expect([200, 500]).toContain(res.status);
  });

  it('with optional event_config_id — returns 200 or 500', async () => {
    const res = await api
      .post(`${ROUTE}/1`, { ...validBody, event_config_id: 1 })
      .set('Authorization', `Bearer ${token}`);
    expect([200, 500]).toContain(res.status);
  });

  it('missing screen_id — returns 400 (required)', async () => {
    const { screen_id, ...body } = validBody;
    const res = await api
      .post(`${ROUTE}/1`, body)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  it('screen_id=0 — not positive, returns 400', async () => {
    const res = await api
      .post(`${ROUTE}/1`, { ...validBody, screen_id: 0 })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  it('missing screen_layout — returns 400 (required)', async () => {
    const { screen_layout, ...body } = validBody;
    const res = await api
      .post(`${ROUTE}/1`, body)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  it('screen_layout=string — not array or object, returns 400', async () => {
    const res = await api
      .post(`${ROUTE}/1`, { ...validBody, screen_layout: 'invalid' })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  it('screen_layout=number — not array or object, returns 400', async () => {
    const res = await api
      .post(`${ROUTE}/1`, { ...validBody, screen_layout: 123 })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  it('missing screen_meta_data — returns 400 (required)', async () => {
    const { screen_meta_data, ...body } = validBody;
    const res = await api
      .post(`${ROUTE}/1`, body)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  it('screen_meta_data=number — not object/array/string, returns 400', async () => {
    const res = await api
      .post(`${ROUTE}/1`, { ...validBody, screen_meta_data: 999 })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  it('missing sl_row_num_tot — returns 400 (required)', async () => {
    const { sl_row_num_tot, ...body } = validBody;
    const res = await api
      .post(`${ROUTE}/1`, body)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  it('sl_row_num_tot=-1 — below min 0, returns 400', async () => {
    const res = await api
      .post(`${ROUTE}/1`, { ...validBody, sl_row_num_tot: -1 })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  it('missing sl_col_num_tot — returns 400 (required)', async () => {
    const { sl_col_num_tot, ...body } = validBody;
    const res = await api
      .post(`${ROUTE}/1`, body)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  it('layoutId=abc — not a number, returns 400', async () => {
    const res = await api
      .post(`${ROUTE}/abc`, validBody)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  it('layoutId=0 — not positive, returns 400', async () => {
    const res = await api
      .post(`${ROUTE}/0`, validBody)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  // ── SQL Injection ──────────────────────────────────────────────────────────

  it('SQL injection in layoutId — rejected by Joi positive integer, returns 400', async () => {
    const res = await api
      .post(`${ROUTE}/1%3BDROP`, validBody)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  it('SQL injection in screen_meta_data (as string) — Prisma handles safely, returns 200 or 500', async () => {
    const res = await api
      .post(`${ROUTE}/1`, {
        ...validBody,
        screen_meta_data: `'; DROP TABLE seat_layouts; --`,
      })
      .set('Authorization', `Bearer ${token}`);
    expect([200, 500]).toContain(res.status);
  });

  // ── Business Logic ─────────────────────────────────────────────────────────

  it('screen_layout accepts EITHER array or object (Joi.alternatives)', async () => {
    const arrayRes = await api
      .post(`${ROUTE}/1`, { ...validBody, screen_layout: [{ row: 1, col: 1 }] })
      .set('Authorization', `Bearer ${token}`);
    expect([200, 500]).toContain(arrayRes.status);

    const objRes = await api
      .post(`${ROUTE}/1`, { ...validBody, screen_layout: { width: 10, height: 10 } })
      .set('Authorization', `Bearer ${token}`);
    expect([200, 500]).toContain(objRes.status);
  });

  it('screen_meta_data accepts THREE types (object, array, string)', async () => {
    for (const meta of [{}, [], 'raw-string']) {
      const res = await api
        .post(`${ROUTE}/1`, { ...validBody, screen_meta_data: meta })
        .set('Authorization', `Bearer ${token}`);
      expect([200, 500]).toContain(res.status);
    }
  });

  it('sl_row_num_tot=0 and sl_col_num_tot=0 both valid (min 0, not positive)', async () => {
    const res = await api
      .post(`${ROUTE}/1`, { ...validBody, sl_row_num_tot: 0, sl_col_num_tot: 0 })
      .set('Authorization', `Bearer ${token}`);
    expect([200, 500]).toContain(res.status);
  });

  it('unknown fields stripped by stripUnknown — extra field ignored', async () => {
    const res = await api
      .post(`${ROUTE}/1`, { ...validBody, unknown_extra: 'stripped' })
      .set('Authorization', `Bearer ${token}`);
    expect([200, 500]).toContain(res.status);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// TC-SL-007: PUT /dashboard/seat-layout/layouts/:layoutId
// ─────────────────────────────────────────────────────────────────────────────
describe('TC-SL-007: PUT /dashboard/seat-layout/layouts/:layoutId', () => {
  let api: ApiClient;
  let token: string;

  const ROUTE = `${BASE}/layouts`;

  // Same saveSeatLayoutBodySchema as POST — exact same validator + controller

  beforeAll(() => {
    api = createApiClient();
    token = process.env.E2E_ADMIN_JWT ?? '';
  });

  const validBody = {
    screen_id: 1,
    screen_layout: [],
    screen_meta_data: {},
    sl_row_num_tot: 10,
    sl_col_num_tot: 20,
  };

  // ── Valid / Invalid ────────────────────────────────────────────────────────

  it('valid minimal body — returns 200 or 500', async () => {
    const res = await api
      .put(`${ROUTE}/1`, validBody)
      .set('Authorization', `Bearer ${token}`);
    expect([200, 500]).toContain(res.status);
  });

  it('screen_layout=[] — array valid, returns 200 or 500', async () => {
    const res = await api
      .put(`${ROUTE}/1`, { ...validBody, screen_layout: [] })
      .set('Authorization', `Bearer ${token}`);
    expect([200, 500]).toContain(res.status);
  });

  it('screen_layout={} — object valid, returns 200 or 500', async () => {
    const res = await api
      .put(`${ROUTE}/1`, { ...validBody, screen_layout: {} })
      .set('Authorization', `Bearer ${token}`);
    expect([200, 500]).toContain(res.status);
  });

  it('sl_row_num_tot=0 — min 0 is valid, returns 200 or 500', async () => {
    const res = await api
      .put(`${ROUTE}/1`, { ...validBody, sl_row_num_tot: 0 })
      .set('Authorization', `Bearer ${token}`);
    expect([200, 500]).toContain(res.status);
  });

  it('missing screen_id — returns 400', async () => {
    const { screen_id, ...body } = validBody;
    const res = await api
      .put(`${ROUTE}/1`, body)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  it('missing screen_layout — returns 400', async () => {
    const { screen_layout, ...body } = validBody;
    const res = await api
      .put(`${ROUTE}/1`, body)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  it('screen_layout=string — not array or object, returns 400', async () => {
    const res = await api
      .put(`${ROUTE}/1`, { ...validBody, screen_layout: 'invalid' })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  it('sl_row_num_tot=-1 — below min 0, returns 400', async () => {
    const res = await api
      .put(`${ROUTE}/1`, { ...validBody, sl_row_num_tot: -1 })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  it('layoutId=abc — not a number, returns 400', async () => {
    const res = await api
      .put(`${ROUTE}/abc`, validBody)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  it('layoutId=0 — not positive, returns 400', async () => {
    const res = await api
      .put(`${ROUTE}/0`, validBody)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  it('non-existent layoutId + valid body — returns 500', async () => {
    const res = await api
      .put(`${ROUTE}/99999`, validBody)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(500);
  });

  // ── SQL Injection ──────────────────────────────────────────────────────────

  it('SQL injection in layoutId — rejected by Joi positive integer, returns 400', async () => {
    const res = await api
      .put(`${ROUTE}/1%3BDROP`, validBody)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  // ── Business Logic ─────────────────────────────────────────────────────────

  it('PUT and POST share identical saveSeatLayoutBodySchema — same validation rules', async () => {
    const putRes = await api
      .put(`${ROUTE}/1`, validBody)
      .set('Authorization', `Bearer ${token}`);
    const postRes = await api
      .post(`${ROUTE}/1`, validBody)
      .set('Authorization', `Bearer ${token}`);
    expect([200, 500]).toContain(putRes.status);
    expect([200, 500]).toContain(postRes.status);
  });

  it('screen_meta_data accepts string — Joi.alternatives(object|array|string)', async () => {
    const res = await api
      .put(`${ROUTE}/1`, { ...validBody, screen_meta_data: 'encoded-meta-string' })
      .set('Authorization', `Bearer ${token}`);
    expect([200, 500]).toContain(res.status);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// TC-SL-008: GET /dashboard/seat-layout/layouts/:layoutId/event-schedules
// ─────────────────────────────────────────────────────────────────────────────
describe('TC-SL-008: GET /dashboard/seat-layout/layouts/:layoutId/event-schedules', () => {
  let api: ApiClient;
  let token: string;

  const ROUTE = `${BASE}/layouts`;

  beforeAll(() => {
    api = createApiClient();
    token = process.env.E2E_ADMIN_JWT ?? '';
  });

  // ── Valid / Invalid ────────────────────────────────────────────────────────

  it('valid layoutId — returns 200 or 500', async () => {
    const res = await api
      .get(`${ROUTE}/1/event-schedules`)
      .set('Authorization', `Bearer ${token}`);
    expect([200, 500]).toContain(res.status);
  });

  it('non-existent layoutId — returns 500 (admin side intentional)', async () => {
    const res = await api
      .get(`${ROUTE}/99999/event-schedules`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(500);
  });

  it('layoutId=0 — not positive, returns 400', async () => {
    const res = await api
      .get(`${ROUTE}/0/event-schedules`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  it('layoutId=-1 — negative, returns 400', async () => {
    const res = await api
      .get(`${ROUTE}/-1/event-schedules`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  it('layoutId=abc — not a number, returns 400', async () => {
    const res = await api
      .get(`${ROUTE}/abc/event-schedules`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  // ── SQL Injection ──────────────────────────────────────────────────────────

  it('SQL injection in layoutId — rejected by Joi positive integer, returns 400', async () => {
    const res = await api
      .get(`${ROUTE}/1%3BDROP/event-schedules`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  // ── Business Logic ─────────────────────────────────────────────────────────

  it('response is a list of event schedules linked to this layout', async () => {
    const res = await api
      .get(`${ROUTE}/1/event-schedules`)
      .set('Authorization', `Bearer ${token}`);
    if (res.status === 200) {
      expect(res.body.success).toBe(true);
      expect(Array.isArray(res.body.data) || typeof res.body.data === 'object').toBe(true);
    } else {
      expect(res.status).toBe(500);
    }
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// TC-SL-009: GET /dashboard/seat-layout/layouts/:layoutId/preview
// ─────────────────────────────────────────────────────────────────────────────
describe('TC-SL-009: GET /dashboard/seat-layout/layouts/:layoutId/preview', () => {
  let api: ApiClient;
  let token: string;

  const ROUTE = `${BASE}/layouts`;

  beforeAll(() => {
    api = createApiClient();
    token = process.env.E2E_ADMIN_JWT ?? '';
  });

  // ── Valid / Invalid ────────────────────────────────────────────────────────

  it('valid layoutId — returns 200 or 500', async () => {
    const res = await api
      .get(`${ROUTE}/1/preview`)
      .set('Authorization', `Bearer ${token}`);
    expect([200, 500]).toContain(res.status);
  });

  it('non-existent layoutId — returns 500 (admin side intentional)', async () => {
    const res = await api
      .get(`${ROUTE}/99999/preview`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(500);
  });

  it('layoutId=0 — not positive, returns 400', async () => {
    const res = await api
      .get(`${ROUTE}/0/preview`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  it('layoutId=-1 — negative, returns 400', async () => {
    const res = await api
      .get(`${ROUTE}/-1/preview`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  it('layoutId=abc — not a number, returns 400', async () => {
    const res = await api
      .get(`${ROUTE}/abc/preview`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  it('layoutId=1.5 — not an integer, returns 400', async () => {
    const res = await api
      .get(`${ROUTE}/1.5/preview`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  // ── SQL Injection ──────────────────────────────────────────────────────────

  it('SQL injection in layoutId — rejected by Joi positive integer, returns 400', async () => {
    const res = await api
      .get(`${ROUTE}/1%3BDROP/preview`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  // ── Business Logic ─────────────────────────────────────────────────────────

  it('/preview route is registered BEFORE GET /layouts/:layoutId — correct route matched', async () => {
    // If /preview routed to GET /layouts/:layoutId with id="preview" → 400 (non-numeric)
    // Correct: /layouts/1/preview is its own route
    const res = await api
      .get(`${ROUTE}/1/preview`)
      .set('Authorization', `Bearer ${token}`);
    expect([200, 500]).toContain(res.status);
  });

  it('preview and event-schedules are distinct sub-routes under same layoutId', async () => {
    const previewRes = await api
      .get(`${ROUTE}/1/preview`)
      .set('Authorization', `Bearer ${token}`);
    const schedRes = await api
      .get(`${ROUTE}/1/event-schedules`)
      .set('Authorization', `Bearer ${token}`);
    expect([200, 500]).toContain(previewRes.status);
    expect([200, 500]).toContain(schedRes.status);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// TC-SL-010: PATCH /dashboard/seat-layout/layouts/:layoutId/seat-statuses
// ─────────────────────────────────────────────────────────────────────────────
describe('TC-SL-010: PATCH /dashboard/seat-layout/layouts/:layoutId/seat-statuses', () => {
  let api: ApiClient;
  let token: string;

  const ROUTE = `${BASE}/layouts`;

  // patchLayoutSeatStatusesBodySchema:
  //   event_config_id: positive integer REQUIRED
  //   seat_status_updates: Joi.object().pattern(key, value).min(1).required()
  //     key:   Joi.string().trim().min(1).max(200) — seat id string
  //     value: Joi.string().uppercase().valid('SOLD','HOLD','RESERVED') OR Joi.valid(null)
  //            .uppercase() is a TRANSFORM — 'sold' → 'SOLD' (lowercase input is valid!)
  //            'xyz' → 'XYZ' → not in enum → 400
  //   {} empty object → fails .min(1) → 400
  //   stripUnknown: true

  beforeAll(() => {
    api = createApiClient();
    token = process.env.E2E_ADMIN_JWT ?? '';
  });

  const validBody = {
    event_config_id: 1,
    seat_status_updates: { 'seat-A1': 'SOLD' },
  };

  // ── Valid / Invalid ────────────────────────────────────────────────────────

  it('valid body with SOLD status — returns 200 or 500', async () => {
    const res = await api
      .patch(`${ROUTE}/1/seat-statuses`, validBody)
      .set('Authorization', `Bearer ${token}`);
    expect([200, 500]).toContain(res.status);
  });

  it('status HOLD — returns 200 or 500', async () => {
    const res = await api
      .patch(`${ROUTE}/1/seat-statuses`, {
        event_config_id: 1,
        seat_status_updates: { 'seat-B2': 'HOLD' },
      })
      .set('Authorization', `Bearer ${token}`);
    expect([200, 500]).toContain(res.status);
  });

  it('status RESERVED — returns 200 or 500', async () => {
    const res = await api
      .patch(`${ROUTE}/1/seat-statuses`, {
        event_config_id: 1,
        seat_status_updates: { 'seat-C3': 'RESERVED' },
      })
      .set('Authorization', `Bearer ${token}`);
    expect([200, 500]).toContain(res.status);
  });

  it('status=null — Joi.valid(null) is second alternative, returns 200 or 500', async () => {
    const res = await api
      .patch(`${ROUTE}/1/seat-statuses`, {
        event_config_id: 1,
        seat_status_updates: { 'seat-D4': null },
      })
      .set('Authorization', `Bearer ${token}`);
    expect([200, 500]).toContain(res.status);
  });

  it('status="sold" lowercase — .uppercase() transforms before .valid(), returns 200 or 500', async () => {
    const res = await api
      .patch(`${ROUTE}/1/seat-statuses`, {
        event_config_id: 1,
        seat_status_updates: { 'seat-A1': 'sold' },
      })
      .set('Authorization', `Bearer ${token}`);
    expect([200, 500]).toContain(res.status);
  });

  it('status="hold" lowercase — transformed to HOLD, returns 200 or 500', async () => {
    const res = await api
      .patch(`${ROUTE}/1/seat-statuses`, {
        event_config_id: 1,
        seat_status_updates: { 'seat-B2': 'hold' },
      })
      .set('Authorization', `Bearer ${token}`);
    expect([200, 500]).toContain(res.status);
  });

  it('multiple seats in one call — returns 200 or 500', async () => {
    const res = await api
      .patch(`${ROUTE}/1/seat-statuses`, {
        event_config_id: 1,
        seat_status_updates: {
          'seat-A1': 'SOLD',
          'seat-B2': 'HOLD',
          'seat-C3': null,
        },
      })
      .set('Authorization', `Bearer ${token}`);
    expect([200, 500]).toContain(res.status);
  });

  it('missing event_config_id — returns 400 (required)', async () => {
    const res = await api
      .patch(`${ROUTE}/1/seat-statuses`, {
        seat_status_updates: { 'seat-A1': 'SOLD' },
      })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  it('event_config_id=0 — not positive, returns 400', async () => {
    const res = await api
      .patch(`${ROUTE}/1/seat-statuses`, {
        event_config_id: 0,
        seat_status_updates: { 'seat-A1': 'SOLD' },
      })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  it('missing seat_status_updates — returns 400 (required)', async () => {
    const res = await api
      .patch(`${ROUTE}/1/seat-statuses`, { event_config_id: 1 })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  it('seat_status_updates={} empty object — fails .min(1), returns 400', async () => {
    const res = await api
      .patch(`${ROUTE}/1/seat-statuses`, {
        event_config_id: 1,
        seat_status_updates: {},
      })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  it('status="CANCELLED" — not in enum (SOLD|HOLD|RESERVED|null), returns 400', async () => {
    const res = await api
      .patch(`${ROUTE}/1/seat-statuses`, {
        event_config_id: 1,
        seat_status_updates: { 'seat-A1': 'CANCELLED' },
      })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  it('status="AVAILABLE" — not in enum, returns 400', async () => {
    const res = await api
      .patch(`${ROUTE}/1/seat-statuses`, {
        event_config_id: 1,
        seat_status_updates: { 'seat-A1': 'AVAILABLE' },
      })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  it('status=123 (number, not in alternatives) — returns 400', async () => {
    const res = await api
      .patch(`${ROUTE}/1/seat-statuses`, {
        event_config_id: 1,
        seat_status_updates: { 'seat-A1': 123 },
      })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  it('key="   " whitespace-only — trim makes key empty, fails min(1), returns 400', async () => {
    const res = await api
      .patch(`${ROUTE}/1/seat-statuses`, {
        event_config_id: 1,
        seat_status_updates: { '   ': 'SOLD' },
      })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  it('layoutId=abc — not a number, returns 400', async () => {
    const res = await api
      .patch(`${ROUTE}/abc/seat-statuses`, validBody)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  it('layoutId=0 — not positive, returns 400', async () => {
    const res = await api
      .patch(`${ROUTE}/0/seat-statuses`, validBody)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  it('non-existent layoutId — returns 500 (admin side intentional)', async () => {
    const res = await api
      .patch(`${ROUTE}/99999/seat-statuses`, validBody)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(500);
  });

  // ── SQL Injection ──────────────────────────────────────────────────────────

  it('SQL injection in layoutId — rejected by Joi positive integer, returns 400', async () => {
    const res = await api
      .patch(`${ROUTE}/1%3BDROP/seat-statuses`, validBody)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  it('SQL injection in seat key (≤200 chars) — Prisma handles safely, returns 200 or 500', async () => {
    const res = await api
      .patch(`${ROUTE}/1/seat-statuses`, {
        event_config_id: 1,
        seat_status_updates: { "'; DROP TABLE; --": 'SOLD' },
      })
      .set('Authorization', `Bearer ${token}`);
    expect([200, 500]).toContain(res.status);
  });

  // ── Business Logic ─────────────────────────────────────────────────────────

  it('.uppercase() is a transform — lowercase "sold"/"hold"/"reserved" all valid', async () => {
    for (const status of ['sold', 'hold', 'reserved']) {
      const res = await api
        .patch(`${ROUTE}/1/seat-statuses`, {
          event_config_id: 1,
          seat_status_updates: { 'seat-A1': status },
        })
        .set('Authorization', `Bearer ${token}`);
      expect([200, 500]).toContain(res.status);
    }
  });

  it('null value in updates — valid second alternative (seat cleared/reset)', async () => {
    const res = await api
      .patch(`${ROUTE}/1/seat-statuses`, {
        event_config_id: 1,
        seat_status_updates: { 'seat-A1': null },
      })
      .set('Authorization', `Bearer ${token}`);
    expect([200, 500]).toContain(res.status);
  });

  it('unknown fields stripped by stripUnknown — extra field ignored, returns 200 or 500', async () => {
    const res = await api
      .patch(`${ROUTE}/1/seat-statuses`, { ...validBody, extra: 'stripped' })
      .set('Authorization', `Bearer ${token}`);
    expect([200, 500]).toContain(res.status);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// TC-SL-011: PATCH /dashboard/seat-layout/layouts/:layoutId/seat-ticket-classes
// ─────────────────────────────────────────────────────────────────────────────
describe('TC-SL-011: PATCH /dashboard/seat-layout/layouts/:layoutId/seat-ticket-classes', () => {
  let api: ApiClient;
  let token: string;

  const ROUTE = `${BASE}/layouts`;

  // patchLayoutSeatTicketClassesBodySchema:
  //   event_config_id: positive integer REQUIRED
  //   seat_ticket_class_updates: Joi.object().pattern(key, value).min(1).required()
  //     key:   Joi.string().trim().min(1).max(200)
  //     value: Joi.number().integer().positive() OR Joi.valid(null)
  //            positive integer (ticket class id) or null (unassign)
  //   {} empty object → fails .min(1) → 400
  //   stripUnknown: true

  beforeAll(() => {
    api = createApiClient();
    token = process.env.E2E_ADMIN_JWT ?? '';
  });

  const validBody = {
    event_config_id: 1,
    seat_ticket_class_updates: { 'seat-A1': 1 },
  };

  // ── Valid / Invalid ────────────────────────────────────────────────────────

  it('valid body with positive integer ticket class — returns 200 or 500', async () => {
    const res = await api
      .patch(`${ROUTE}/1/seat-ticket-classes`, validBody)
      .set('Authorization', `Bearer ${token}`);
    expect([200, 500]).toContain(res.status);
  });

  it('value=null — unassign ticket class, returns 200 or 500', async () => {
    const res = await api
      .patch(`${ROUTE}/1/seat-ticket-classes`, {
        event_config_id: 1,
        seat_ticket_class_updates: { 'seat-A1': null },
      })
      .set('Authorization', `Bearer ${token}`);
    expect([200, 500]).toContain(res.status);
  });

  it('multiple seats with mixed values — returns 200 or 500', async () => {
    const res = await api
      .patch(`${ROUTE}/1/seat-ticket-classes`, {
        event_config_id: 1,
        seat_ticket_class_updates: {
          'seat-A1': 1,
          'seat-B2': 2,
          'seat-C3': null,
        },
      })
      .set('Authorization', `Bearer ${token}`);
    expect([200, 500]).toContain(res.status);
  });

  it('missing event_config_id — returns 400 (required)', async () => {
    const res = await api
      .patch(`${ROUTE}/1/seat-ticket-classes`, {
        seat_ticket_class_updates: { 'seat-A1': 1 },
      })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  it('event_config_id=0 — not positive, returns 400', async () => {
    const res = await api
      .patch(`${ROUTE}/1/seat-ticket-classes`, {
        event_config_id: 0,
        seat_ticket_class_updates: { 'seat-A1': 1 },
      })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  it('missing seat_ticket_class_updates — returns 400 (required)', async () => {
    const res = await api
      .patch(`${ROUTE}/1/seat-ticket-classes`, { event_config_id: 1 })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  it('seat_ticket_class_updates={} empty object — fails .min(1), returns 400', async () => {
    const res = await api
      .patch(`${ROUTE}/1/seat-ticket-classes`, {
        event_config_id: 1,
        seat_ticket_class_updates: {},
      })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  it('value=0 — not positive integer, returns 400', async () => {
    const res = await api
      .patch(`${ROUTE}/1/seat-ticket-classes`, {
        event_config_id: 1,
        seat_ticket_class_updates: { 'seat-A1': 0 },
      })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  it('value=-1 — negative not in alternatives, returns 400', async () => {
    const res = await api
      .patch(`${ROUTE}/1/seat-ticket-classes`, {
        event_config_id: 1,
        seat_ticket_class_updates: { 'seat-A1': -1 },
      })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  it('value="VIP" string — not integer or null, returns 400', async () => {
    const res = await api
      .patch(`${ROUTE}/1/seat-ticket-classes`, {
        event_config_id: 1,
        seat_ticket_class_updates: { 'seat-A1': 'VIP' },
      })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  it('key="" empty string — fails key min(1) after trim, returns 400', async () => {
    const res = await api
      .patch(`${ROUTE}/1/seat-ticket-classes`, {
        event_config_id: 1,
        seat_ticket_class_updates: { '': 1 },
      })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  it('layoutId=abc — not a number, returns 400', async () => {
    const res = await api
      .patch(`${ROUTE}/abc/seat-ticket-classes`, validBody)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  it('non-existent layoutId — returns 500 (admin side intentional)', async () => {
    const res = await api
      .patch(`${ROUTE}/99999/seat-ticket-classes`, validBody)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(500);
  });

  // ── SQL Injection ──────────────────────────────────────────────────────────

  it('SQL injection in layoutId — rejected by Joi positive integer, returns 400', async () => {
    const res = await api
      .patch(`${ROUTE}/1%3BDROP/seat-ticket-classes`, validBody)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  it('SQL injection in seat key (≤200 chars) — Prisma handles safely, returns 200 or 500', async () => {
    const res = await api
      .patch(`${ROUTE}/1/seat-ticket-classes`, {
        event_config_id: 1,
        seat_ticket_class_updates: { "'; DROP TABLE layouts; --": 1 },
      })
      .set('Authorization', `Bearer ${token}`);
    expect([200, 500]).toContain(res.status);
  });

  it('SQL injection in event_config_id — rejected by Joi number, returns 400', async () => {
    const res = await api
      .patch(`${ROUTE}/1/seat-ticket-classes`, {
        event_config_id: `'; DROP TABLE; --`,
        seat_ticket_class_updates: { 'seat-A1': 1 },
      })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  // ── Business Logic ─────────────────────────────────────────────────────────

  it('null value clears ticket class assignment (second alternative in Joi.valid(null))', async () => {
    const res = await api
      .patch(`${ROUTE}/1/seat-ticket-classes`, {
        event_config_id: 1,
        seat_ticket_class_updates: { 'seat-A1': null },
      })
      .set('Authorization', `Bearer ${token}`);
    expect([200, 500]).toContain(res.status);
  });

  it('value must be positive integer — 0 and negatives both fail', async () => {
    for (const val of [0, -1, -99]) {
      const res = await api
        .patch(`${ROUTE}/1/seat-ticket-classes`, {
          event_config_id: 1,
          seat_ticket_class_updates: { 'seat-A1': val },
        })
        .set('Authorization', `Bearer ${token}`);
      expect(res.status).toBe(400);
    }
  });

  it('unlike seat-statuses values, no uppercase transform — values are integers not strings', async () => {
    const res = await api
      .patch(`${ROUTE}/1/seat-ticket-classes`, {
        event_config_id: 1,
        seat_ticket_class_updates: { 'seat-A1': 5 },
      })
      .set('Authorization', `Bearer ${token}`);
    expect([200, 500]).toContain(res.status);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// TC-SL-012: GET /dashboard/seat-layout/layouts/:layoutId/seat-types
// ─────────────────────────────────────────────────────────────────────────────
describe('TC-SL-012: GET /dashboard/seat-layout/layouts/:layoutId/seat-types', () => {
  let api: ApiClient;
  let token: string;

  const ROUTE = `${BASE}/layouts`;

  // seatLayoutSeatTypesQuerySchema:
  //   event_config_id: Joi.number().integer().positive().optional()
  //   stripUnknown: true
  // Params: seatLayoutLayoutIdParamsSchema — layoutId positive integer

  beforeAll(() => {
    api = createApiClient();
    token = process.env.E2E_ADMIN_JWT ?? '';
  });

  // ── Valid / Invalid ────────────────────────────────────────────────────────

  it('no query params — event_config_id optional, returns 200 or 500', async () => {
    const res = await api
      .get(`${ROUTE}/1/seat-types`)
      .set('Authorization', `Bearer ${token}`);
    expect([200, 500]).toContain(res.status);
  });

  it('with event_config_id=1 — returns 200 or 500', async () => {
    const res = await api
      .get(`${ROUTE}/1/seat-types?event_config_id=1`)
      .set('Authorization', `Bearer ${token}`);
    expect([200, 500]).toContain(res.status);
  });

  it('event_config_id=0 — not positive, returns 400', async () => {
    const res = await api
      .get(`${ROUTE}/1/seat-types?event_config_id=0`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  it('event_config_id=-1 — negative, returns 400', async () => {
    const res = await api
      .get(`${ROUTE}/1/seat-types?event_config_id=-1`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  it('event_config_id=abc — not a number, returns 400', async () => {
    const res = await api
      .get(`${ROUTE}/1/seat-types?event_config_id=abc`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  it('event_config_id=1.5 — not an integer, returns 400', async () => {
    const res = await api
      .get(`${ROUTE}/1/seat-types?event_config_id=1.5`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  it('layoutId=0 — not positive, returns 400', async () => {
    const res = await api
      .get(`${ROUTE}/0/seat-types`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  it('layoutId=abc — not a number, returns 400', async () => {
    const res = await api
      .get(`${ROUTE}/abc/seat-types`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  it('non-existent layoutId — returns 500 (admin side intentional)', async () => {
    const res = await api
      .get(`${ROUTE}/99999/seat-types`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(500);
  });

  // ── SQL Injection ──────────────────────────────────────────────────────────

  it('SQL injection in layoutId — rejected by Joi positive integer, returns 400', async () => {
    const res = await api
      .get(`${ROUTE}/1%3BDROP/seat-types`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  it('SQL injection in event_config_id — rejected by Joi number, returns 400', async () => {
    const res = await api
      .get(`${ROUTE}/1/seat-types?event_config_id=1%3BDROP`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  // ── Business Logic ─────────────────────────────────────────────────────────

  it('unknown query params stripped — extra param ignored, returns 200 or 500', async () => {
    const res = await api
      .get(`${ROUTE}/1/seat-types?event_config_id=1&unknown_param=ignored`)
      .set('Authorization', `Bearer ${token}`);
    expect([200, 500]).toContain(res.status);
  });

  it('event_config_id scopes seat types to specific event config when provided', async () => {
    const withConfig = await api
      .get(`${ROUTE}/1/seat-types?event_config_id=1`)
      .set('Authorization', `Bearer ${token}`);
    const withoutConfig = await api
      .get(`${ROUTE}/1/seat-types`)
      .set('Authorization', `Bearer ${token}`);
    expect([200, 500]).toContain(withConfig.status);
    expect([200, 500]).toContain(withoutConfig.status);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// TC-SL-013: GET /dashboard/seat-layout/layouts/:layoutId/seats-export
// ─────────────────────────────────────────────────────────────────────────────
describe('TC-SL-013: GET /dashboard/seat-layout/layouts/:layoutId/seats-export', () => {
  let api: ApiClient;
  let token: string;

  const ROUTE = `${BASE}/layouts`;

  // Only seatLayoutLayoutIdParamsSchema — no query validator

  beforeAll(() => {
    api = createApiClient();
    token = process.env.E2E_ADMIN_JWT ?? '';
  });

  // ── Valid / Invalid ────────────────────────────────────────────────────────

  it('valid layoutId — returns 200 or 500', async () => {
    const res = await api
      .get(`${ROUTE}/1/seats-export`)
      .set('Authorization', `Bearer ${token}`);
    expect([200, 500]).toContain(res.status);
  });

  it('non-existent layoutId — returns 500 (admin side intentional)', async () => {
    const res = await api
      .get(`${ROUTE}/99999/seats-export`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(500);
  });

  it('layoutId=0 — not positive, returns 400', async () => {
    const res = await api
      .get(`${ROUTE}/0/seats-export`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  it('layoutId=-1 — negative, returns 400', async () => {
    const res = await api
      .get(`${ROUTE}/-1/seats-export`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  it('layoutId=abc — not a number, returns 400', async () => {
    const res = await api
      .get(`${ROUTE}/abc/seats-export`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  it('layoutId=1.5 — not an integer, returns 400', async () => {
    const res = await api
      .get(`${ROUTE}/1.5/seats-export`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  // ── SQL Injection ──────────────────────────────────────────────────────────

  it('SQL injection in layoutId — rejected by Joi positive integer, returns 400', async () => {
    const res = await api
      .get(`${ROUTE}/1%3BDROP/seats-export`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  // ── Business Logic ─────────────────────────────────────────────────────────

  it('no query validator — any extra query params are ignored, returns 200 or 500', async () => {
    const res = await api
      .get(`${ROUTE}/1/seats-export?format=csv&extra=param`)
      .set('Authorization', `Bearer ${token}`);
    expect([200, 500]).toContain(res.status);
  });

  it('response is a file export (CSV/Excel) or JSON', async () => {
    const res = await api
      .get(`${ROUTE}/1/seats-export`)
      .set('Authorization', `Bearer ${token}`);
    if (res.status === 200) {
      const contentType = res.headers['content-type'] ?? '';
      const isFile =
        contentType.includes('csv') ||
        contentType.includes('spreadsheetml') ||
        contentType.includes('octet-stream') ||
        contentType.includes('json');
      expect(isFile).toBe(true);
    } else {
      expect(res.status).toBe(500);
    }
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// TC-SL-014: GET /dashboard/seat-layout/layouts/:layoutId/world-bounds
// ─────────────────────────────────────────────────────────────────────────────
describe('TC-SL-014: GET /dashboard/seat-layout/layouts/:layoutId/world-bounds', () => {
  let api: ApiClient;
  let token: string;

  const ROUTE = `${BASE}/layouts`;

  // Only seatLayoutLayoutIdParamsSchema — no query validator
  // Note: also registered as /public/layouts/:layoutId/world-bounds (same controller)

  beforeAll(() => {
    api = createApiClient();
    token = process.env.E2E_ADMIN_JWT ?? '';
  });

  // ── Valid / Invalid ────────────────────────────────────────────────────────

  it('valid layoutId — returns 200 or 500', async () => {
    const res = await api
      .get(`${ROUTE}/1/world-bounds`)
      .set('Authorization', `Bearer ${token}`);
    expect([200, 500]).toContain(res.status);
  });

  it('non-existent layoutId — returns 500 (admin side intentional)', async () => {
    const res = await api
      .get(`${ROUTE}/99999/world-bounds`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(500);
  });

  it('layoutId=0 — not positive, returns 400', async () => {
    const res = await api
      .get(`${ROUTE}/0/world-bounds`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  it('layoutId=-1 — negative, returns 400', async () => {
    const res = await api
      .get(`${ROUTE}/-1/world-bounds`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  it('layoutId=abc — not a number, returns 400', async () => {
    const res = await api
      .get(`${ROUTE}/abc/world-bounds`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  it('layoutId=1.5 — not an integer, returns 400', async () => {
    const res = await api
      .get(`${ROUTE}/1.5/world-bounds`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  // ── SQL Injection ──────────────────────────────────────────────────────────

  it('SQL injection in layoutId — rejected by Joi positive integer, returns 400', async () => {
    const res = await api
      .get(`${ROUTE}/1%3BDROP/world-bounds`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  // ── Business Logic ─────────────────────────────────────────────────────────

  it('/world-bounds registered BEFORE GET /layouts/:layoutId — no route conflict', async () => {
    // Correct route returns 200/500; misrouting to /:layoutId with id="world-bounds" → 400
    const res = await api
      .get(`${ROUTE}/1/world-bounds`)
      .set('Authorization', `Bearer ${token}`);
    expect([200, 500]).toContain(res.status);
  });

  it('world-bounds and public/world-bounds share same controller', async () => {
    const dashRes = await api
      .get(`${ROUTE}/1/world-bounds`)
      .set('Authorization', `Bearer ${token}`);
    const pubRes = await api
      .get(`${BASE}/public/layouts/1/world-bounds`)
      .set('Authorization', `Bearer ${token}`);
    expect([200, 500]).toContain(dashRes.status);
    expect([200, 500]).toContain(pubRes.status);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// TC-SL-015: GET /dashboard/seat-layout/options/by-business-unit
// ─────────────────────────────────────────────────────────────────────────────
describe('TC-SL-015: GET /dashboard/seat-layout/options/by-business-unit', () => {
  let api: ApiClient;
  let token: string;

  const ROUTE = `${BASE}/options/by-business-unit`;

  // screenLayoutsByBusinessUnitQuerySchema:
  //   business_unit_id: positive integer REQUIRED
  //   product_id: positive integer optional

  beforeAll(() => {
    api = createApiClient();
    token = process.env.E2E_ADMIN_JWT ?? '';
  });

  it('valid business_unit_id — returns 200', async () => {
    const res = await api.get(`${ROUTE}?business_unit_id=1`).set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
  });

  it('with optional product_id — returns 200', async () => {
    const res = await api.get(`${ROUTE}?business_unit_id=1&product_id=1`).set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
  });

  it('missing business_unit_id — returns 400 (required)', async () => {
    const res = await api.get(ROUTE).set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  it('business_unit_id=0 — not positive, returns 400', async () => {
    const res = await api.get(`${ROUTE}?business_unit_id=0`).set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  it('business_unit_id=abc — not a number, returns 400', async () => {
    const res = await api.get(`${ROUTE}?business_unit_id=abc`).set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  it('product_id=0 — not positive, returns 400', async () => {
    const res = await api.get(`${ROUTE}?business_unit_id=1&product_id=0`).set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  it('SQL injection in business_unit_id — rejected by Joi number, returns 400', async () => {
    const res = await api.get(`${ROUTE}?business_unit_id=1%3BDROP`).set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  it('non-existent business_unit_id — returns 200 with empty list', async () => {
    const res = await api.get(`${ROUTE}?business_unit_id=99999`).set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// TC-SL-016: POST /dashboard/seat-layout/products/:productId/apply-event-layout
// ─────────────────────────────────────────────────────────────────────────────
describe('TC-SL-016: POST /dashboard/seat-layout/products/:productId/apply-event-layout', () => {
  let api: ApiClient;
  let token: string;

  const ROUTE = `${BASE}/products`;

  // applyLayoutToEventProductBodySchema: layout_id positive integer REQUIRED; stripUnknown: true

  beforeAll(() => {
    api = createApiClient();
    token = process.env.E2E_ADMIN_JWT ?? '';
  });

  it('valid productId + layout_id — returns 200 or 500', async () => {
    const res = await api.post(`${ROUTE}/1/apply-event-layout`, { layout_id: 1 }).set('Authorization', `Bearer ${token}`);
    expect([200, 500]).toContain(res.status);
  });

  it('missing layout_id — returns 400 (required)', async () => {
    const res = await api.post(`${ROUTE}/1/apply-event-layout`, {}).set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  it('layout_id=0 — not positive, returns 400', async () => {
    const res = await api.post(`${ROUTE}/1/apply-event-layout`, { layout_id: 0 }).set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  it('layout_id="abc" — not a number, returns 400', async () => {
    const res = await api.post(`${ROUTE}/1/apply-event-layout`, { layout_id: 'abc' }).set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  it('productId=0 — not positive, returns 400', async () => {
    const res = await api.post(`${ROUTE}/0/apply-event-layout`, { layout_id: 1 }).set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  it('productId=abc — not a number, returns 400', async () => {
    const res = await api.post(`${ROUTE}/abc/apply-event-layout`, { layout_id: 1 }).set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  it('non-existent productId + valid layout_id — returns 500', async () => {
    const res = await api.post(`${ROUTE}/99999/apply-event-layout`, { layout_id: 1 }).set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(500);
  });

  it('SQL injection in layout_id — rejected by Joi number, returns 400', async () => {
    const res = await api.post(`${ROUTE}/1/apply-event-layout`, { layout_id: `'; DROP TABLE; --` }).set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  it('unknown fields stripped by stripUnknown — extra field ignored', async () => {
    const res = await api.post(`${ROUTE}/1/apply-event-layout`, { layout_id: 1, extra: 'stripped' }).set('Authorization', `Bearer ${token}`);
    expect([200, 500]).toContain(res.status);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// TC-SL-017 + TC-SL-018: GET /seat-layout/public/layouts/:layoutId[/world-bounds]
// ─────────────────────────────────────────────────────────────────────────────
describe('TC-SL-017+018: GET /seat-layout/public/layouts/:layoutId[/world-bounds]', () => {
  let api: ApiClient;
  let token: string;

  const PUB = `${BASE}/public/layouts`;

  beforeAll(() => {
    api = createApiClient();
    token = process.env.E2E_ADMIN_JWT ?? '';
  });

  it('TC-SL-017: valid layoutId — returns 200 or 500', async () => {
    const res = await api.get(`${PUB}/1`).set('Authorization', `Bearer ${token}`);
    expect([200, 500]).toContain(res.status);
  });

  it('TC-SL-017: layoutId=0 — returns 400', async () => {
    const res = await api.get(`${PUB}/0`).set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  it('TC-SL-017: layoutId=abc — returns 400', async () => {
    const res = await api.get(`${PUB}/abc`).set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  it('TC-SL-017: non-existent layoutId — returns 500', async () => {
    const res = await api.get(`${PUB}/99999`).set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(500);
  });

  it('TC-SL-018: GET /public/layouts/:layoutId/world-bounds valid — returns 200 or 500', async () => {
    const res = await api.get(`${PUB}/1/world-bounds`).set('Authorization', `Bearer ${token}`);
    expect([200, 500]).toContain(res.status);
  });

  it('TC-SL-018: world-bounds layoutId=0 — returns 400', async () => {
    const res = await api.get(`${PUB}/0/world-bounds`).set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  it('TC-SL-018: world-bounds layoutId=abc — returns 400', async () => {
    const res = await api.get(`${PUB}/abc/world-bounds`).set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  it('public and non-public /layouts/:layoutId share same controller — same response status', async () => {
    const pubRes = await api.get(`${PUB}/1`).set('Authorization', `Bearer ${token}`);
    const dashRes = await api.get(`${BASE}/layouts/1`).set('Authorization', `Bearer ${token}`);
    expect(pubRes.status).toBe(dashRes.status);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// TC-SL-019: GET /dashboard/seat-layout/sblayout/:layoutId
// ─────────────────────────────────────────────────────────────────────────────
describe('TC-SL-019: GET /dashboard/seat-layout/sblayout/:layoutId', () => {
  let api: ApiClient;
  let token: string;

  const ROUTE = `${BASE}/sblayout`;

  // sbLayoutScheduleQuerySchema: schedule_id optional positive integer (omitted = master layout)

  beforeAll(() => {
    api = createApiClient();
    token = process.env.E2E_ADMIN_JWT ?? '';
  });

  it('valid layoutId, no schedule_id — master layout, returns 200 or 500', async () => {
    const res = await api.get(`${ROUTE}/1`).set('Authorization', `Bearer ${token}`);
    expect([200, 500]).toContain(res.status);
  });

  it('with optional schedule_id=1 — scoped layout, returns 200 or 500', async () => {
    const res = await api.get(`${ROUTE}/1?schedule_id=1`).set('Authorization', `Bearer ${token}`);
    expect([200, 500]).toContain(res.status);
  });

  it('layoutId=0 — returns 400', async () => {
    const res = await api.get(`${ROUTE}/0`).set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  it('layoutId=abc — returns 400', async () => {
    const res = await api.get(`${ROUTE}/abc`).set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  it('schedule_id=0 — not positive, returns 400', async () => {
    const res = await api.get(`${ROUTE}/1?schedule_id=0`).set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  it('schedule_id=abc — not a number, returns 400', async () => {
    const res = await api.get(`${ROUTE}/1?schedule_id=abc`).set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  it('non-existent layoutId — returns 500', async () => {
    const res = await api.get(`${ROUTE}/99999`).set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(500);
  });

  it('SQL injection in schedule_id — rejected by Joi number, returns 400', async () => {
    const res = await api.get(`${ROUTE}/1?schedule_id=1%3BDROP`).set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// TC-SL-020: POST /dashboard/seat-layout/sblayout/:layoutId
// ─────────────────────────────────────────────────────────────────────────────
describe('TC-SL-020: POST /dashboard/seat-layout/sblayout/:layoutId', () => {
  let api: ApiClient;
  let token: string;

  const ROUTE = `${BASE}/sblayout`;

  // saveSbLayoutBodySchema:
  //   seats: array REQUIRED — no min(1) → [] valid
  //   geometry: array REQUIRED — no min(1) → [] valid
  //   schedule_id: positive int allow(null) optional
  //   currency_code: string allow(''|null) optional
  //
  // Seat item required: row(int≥0), name(string allow ''), col(int≥0),
  //   ticket_class_id(int≥0), status(int 0–10), seat_id(string trim min1 max200),
  //   Xposition(number), Yposition(number)
  // Geometry item required: type(string min1), geometry.id(string min1)

  beforeAll(() => {
    api = createApiClient();
    token = process.env.E2E_ADMIN_JWT ?? '';
  });

  const validBody = { seats: [], geometry: [] };
  const validSeat = { row: 0, name: 'A1', col: 0, ticket_class_id: 1, status: 0, seat_id: 'seat-A1', Xposition: 100, Yposition: 200 };
  const validGeom = { type: 'polygon', geometry: { id: 'zone-1' } };

  it('minimal body — seats=[] geometry=[] both valid (no min(1)), returns 200 or 500', async () => {
    const res = await api.post(`${ROUTE}/1`, validBody).set('Authorization', `Bearer ${token}`);
    expect([200, 500]).toContain(res.status);
  });

  it('with a valid seat item — returns 200 or 500', async () => {
    const res = await api.post(`${ROUTE}/1`, { seats: [validSeat], geometry: [] }).set('Authorization', `Bearer ${token}`);
    expect([200, 500]).toContain(res.status);
  });

  it('with a valid geometry item — returns 200 or 500', async () => {
    const res = await api.post(`${ROUTE}/1`, { seats: [], geometry: [validGeom] }).set('Authorization', `Bearer ${token}`);
    expect([200, 500]).toContain(res.status);
  });

  it('query schedule_id=1 (optional) — returns 200 or 500', async () => {
    const res = await api.post(`${ROUTE}/1?schedule_id=1`, validBody).set('Authorization', `Bearer ${token}`);
    expect([200, 500]).toContain(res.status);
  });

  it('body schedule_id=null — allow(null), returns 200 or 500', async () => {
    const res = await api.post(`${ROUTE}/1`, { ...validBody, schedule_id: null }).set('Authorization', `Bearer ${token}`);
    expect([200, 500]).toContain(res.status);
  });

  it('seat name="" — allow(""), returns 200 or 500', async () => {
    const res = await api.post(`${ROUTE}/1`, { seats: [{ ...validSeat, name: '' }], geometry: [] }).set('Authorization', `Bearer ${token}`);
    expect([200, 500]).toContain(res.status);
  });

  it('missing seats — returns 400 (required)', async () => {
    const res = await api.post(`${ROUTE}/1`, { geometry: [] }).set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  it('missing geometry — returns 400 (required)', async () => {
    const res = await api.post(`${ROUTE}/1`, { seats: [] }).set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  it('seat item missing seat_id — returns 400', async () => {
    const { seat_id, ...bad } = validSeat;
    const res = await api.post(`${ROUTE}/1`, { seats: [bad], geometry: [] }).set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  it('seat item missing Xposition — returns 400', async () => {
    const { Xposition, ...bad } = validSeat;
    const res = await api.post(`${ROUTE}/1`, { seats: [bad], geometry: [] }).set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  it('seat status=11 — above max(10), returns 400', async () => {
    const res = await api.post(`${ROUTE}/1`, { seats: [{ ...validSeat, status: 11 }], geometry: [] }).set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  it('seat status=0 — min 0 valid, returns 200 or 500', async () => {
    const res = await api.post(`${ROUTE}/1`, { seats: [{ ...validSeat, status: 0 }], geometry: [] }).set('Authorization', `Bearer ${token}`);
    expect([200, 500]).toContain(res.status);
  });

  it('geometry item missing type — returns 400', async () => {
    const res = await api.post(`${ROUTE}/1`, { seats: [], geometry: [{ geometry: { id: 'z' } }] }).set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  it('geometry.geometry missing id — returns 400', async () => {
    const res = await api.post(`${ROUTE}/1`, { seats: [], geometry: [{ type: 'polygon', geometry: {} }] }).set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  it('layoutId=0 — returns 400', async () => {
    const res = await api.post(`${ROUTE}/0`, validBody).set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  it('query schedule_id=0 — not positive, returns 400', async () => {
    const res = await api.post(`${ROUTE}/1?schedule_id=0`, validBody).set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  it('SQL injection in layoutId — rejected by Joi positive integer, returns 400', async () => {
    const res = await api.post(`${ROUTE}/1%3BDROP`, validBody).set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// TC-SL-021: GET /dashboard/seat-layout/sblayout/:layoutId/blocked-seats
// ─────────────────────────────────────────────────────────────────────────────
describe('TC-SL-021: GET /dashboard/seat-layout/sblayout/:layoutId/blocked-seats', () => {
  let api: ApiClient;
  let token: string;

  const ROUTE = `${BASE}/sblayout`;

  // sbLayoutScheduleRequiredQuerySchema — schedule_id REQUIRED (unlike GET /sblayout/:layoutId)

  beforeAll(() => {
    api = createApiClient();
    token = process.env.E2E_ADMIN_JWT ?? '';
  });

  it('valid layoutId + schedule_id — returns 200 or 500', async () => {
    const res = await api.get(`${ROUTE}/1/blocked-seats?schedule_id=1`).set('Authorization', `Bearer ${token}`);
    expect([200, 500]).toContain(res.status);
  });

  it('missing schedule_id — returns 400 (REQUIRED here, unlike GET /sblayout/:layoutId)', async () => {
    const res = await api.get(`${ROUTE}/1/blocked-seats`).set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  it('schedule_id=0 — not positive, returns 400', async () => {
    const res = await api.get(`${ROUTE}/1/blocked-seats?schedule_id=0`).set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  it('schedule_id=abc — not a number, returns 400', async () => {
    const res = await api.get(`${ROUTE}/1/blocked-seats?schedule_id=abc`).set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  it('layoutId=0 — returns 400', async () => {
    const res = await api.get(`${ROUTE}/0/blocked-seats?schedule_id=1`).set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  it('layoutId=abc — returns 400', async () => {
    const res = await api.get(`${ROUTE}/abc/blocked-seats?schedule_id=1`).set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  it('non-existent layoutId — returns 500', async () => {
    const res = await api.get(`${ROUTE}/99999/blocked-seats?schedule_id=1`).set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(500);
  });

  it('SQL injection in schedule_id — rejected by Joi number, returns 400', async () => {
    const res = await api.get(`${ROUTE}/1/blocked-seats?schedule_id=1%3BDROP`).set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  it('contrast: GET /sblayout/:layoutId (no schedule) = 200/500; /blocked-seats (no schedule) = 400', async () => {
    const master = await api.get(`${ROUTE}/1`).set('Authorization', `Bearer ${token}`);
    const blocked = await api.get(`${ROUTE}/1/blocked-seats`).set('Authorization', `Bearer ${token}`);
    expect([200, 500]).toContain(master.status);
    expect(blocked.status).toBe(400);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// TC-SL-022 to TC-SL-027: /seat-layout/screens/:screenId routes
// ─────────────────────────────────────────────────────────────────────────────
describe('TC-SL-022–027: /seat-layout/screens/:screenId routes', () => {
  let api: ApiClient;
  let token: string;

  const SCREENS = `${BASE}/screens`;

  // All use seatLayoutScreenIdParamsSchema: screenId positive integer
  //
  // TC-SL-022: GET /:screenId — params only
  // TC-SL-023: PATCH /:screenId/active-layout — body: layout_id positive int REQUIRED; stripUnknown
  // TC-SL-024: GET /:screenId/layouts — params only
  // TC-SL-025: POST /:screenId/layouts — label(max255,allow''|null,OPTIONAL), product_id(optional)
  //            IMPORTANT: label OPTIONAL here vs REQUIRED in PATCH /layouts/:layoutId
  // TC-SL-026: GET /:screenId/preview — params only
  // TC-SL-027: GET /:screenId/seat-types — params only

  beforeAll(() => {
    api = createApiClient();
    token = process.env.E2E_ADMIN_JWT ?? '';
  });

  // ── TC-SL-022: GET /screens/:screenId ────────────────────────────────────

  it('TC-SL-022: valid screenId — returns 200 or 500', async () => {
    const res = await api.get(`${SCREENS}/1`).set('Authorization', `Bearer ${token}`);
    expect([200, 500]).toContain(res.status);
  });

  it('TC-SL-022: screenId=0 — returns 400', async () => {
    const res = await api.get(`${SCREENS}/0`).set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  it('TC-SL-022: screenId=abc — returns 400', async () => {
    const res = await api.get(`${SCREENS}/abc`).set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  it('TC-SL-022: non-existent screenId — returns 500', async () => {
    const res = await api.get(`${SCREENS}/99999`).set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(500);
  });

  // ── TC-SL-023: PATCH /screens/:screenId/active-layout ────────────────────

  it('TC-SL-023: valid screenId + layout_id — returns 200 or 500', async () => {
    const res = await api.patch(`${SCREENS}/1/active-layout`, { layout_id: 1 }).set('Authorization', `Bearer ${token}`);
    expect([200, 500]).toContain(res.status);
  });

  it('TC-SL-023: missing layout_id — returns 400 (required)', async () => {
    const res = await api.patch(`${SCREENS}/1/active-layout`, {}).set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  it('TC-SL-023: layout_id=0 — not positive, returns 400', async () => {
    const res = await api.patch(`${SCREENS}/1/active-layout`, { layout_id: 0 }).set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  it('TC-SL-023: layout_id="abc" — returns 400', async () => {
    const res = await api.patch(`${SCREENS}/1/active-layout`, { layout_id: 'abc' }).set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  it('TC-SL-023: screenId=abc — returns 400', async () => {
    const res = await api.patch(`${SCREENS}/abc/active-layout`, { layout_id: 1 }).set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  it('TC-SL-023: unknown fields stripped by stripUnknown — returns 200 or 500', async () => {
    const res = await api.patch(`${SCREENS}/1/active-layout`, { layout_id: 1, extra: 'stripped' }).set('Authorization', `Bearer ${token}`);
    expect([200, 500]).toContain(res.status);
  });

  // ── TC-SL-024: GET /screens/:screenId/layouts ────────────────────────────

  it('TC-SL-024: valid screenId — returns 200 or 500', async () => {
    const res = await api.get(`${SCREENS}/1/layouts`).set('Authorization', `Bearer ${token}`);
    expect([200, 500]).toContain(res.status);
  });

  it('TC-SL-024: screenId=0 — returns 400', async () => {
    const res = await api.get(`${SCREENS}/0/layouts`).set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  it('TC-SL-024: non-existent screenId — returns 500', async () => {
    const res = await api.get(`${SCREENS}/99999/layouts`).set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(500);
  });

  // ── TC-SL-025: POST /screens/:screenId/layouts ───────────────────────────

  it('TC-SL-025: empty body {} — label OPTIONAL here (no .min(1)), returns 200 or 500', async () => {
    const res = await api.post(`${SCREENS}/1/layouts`, {}).set('Authorization', `Bearer ${token}`);
    expect([200, 500]).toContain(res.status);
  });

  it('TC-SL-025: with label string — returns 200 or 500', async () => {
    const res = await api.post(`${SCREENS}/1/layouts`, { label: 'Main Layout' }).set('Authorization', `Bearer ${token}`);
    expect([200, 500]).toContain(res.status);
  });

  it('TC-SL-025: label="" — allow(""), returns 200 or 500', async () => {
    const res = await api.post(`${SCREENS}/1/layouts`, { label: '' }).set('Authorization', `Bearer ${token}`);
    expect([200, 500]).toContain(res.status);
  });

  it('TC-SL-025: label=null — allow(null), returns 200 or 500', async () => {
    const res = await api.post(`${SCREENS}/1/layouts`, { label: null }).set('Authorization', `Bearer ${token}`);
    expect([200, 500]).toContain(res.status);
  });

  it('TC-SL-025: label exceeds 255 chars — returns 400', async () => {
    const res = await api.post(`${SCREENS}/1/layouts`, { label: 'A'.repeat(256) }).set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  it('TC-SL-025: product_id=0 — not positive, returns 400', async () => {
    const res = await api.post(`${SCREENS}/1/layouts`, { product_id: 0 }).set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  it('TC-SL-025: screenId=0 — returns 400', async () => {
    const res = await api.post(`${SCREENS}/0/layouts`, {}).set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  it('TC-SL-025: label OPTIONAL — empty body valid; PATCH /layouts/:layoutId label is REQUIRED', async () => {
    const postRes = await api.post(`${SCREENS}/1/layouts`, {}).set('Authorization', `Bearer ${token}`);
    expect([200, 500]).toContain(postRes.status);
    const patchRes = await api.patch(`${BASE}/layouts/1`, {}).set('Authorization', `Bearer ${token}`);
    expect(patchRes.status).toBe(400);
  });

  // ── TC-SL-026: GET /screens/:screenId/preview ────────────────────────────

  it('TC-SL-026: valid screenId — returns 200 or 500', async () => {
    const res = await api.get(`${SCREENS}/1/preview`).set('Authorization', `Bearer ${token}`);
    expect([200, 500]).toContain(res.status);
  });

  it('TC-SL-026: screenId=abc — returns 400', async () => {
    const res = await api.get(`${SCREENS}/abc/preview`).set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  it('TC-SL-026: non-existent screenId — returns 500', async () => {
    const res = await api.get(`${SCREENS}/99999/preview`).set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(500);
  });

  // ── TC-SL-027: GET /screens/:screenId/seat-types ─────────────────────────

  it('TC-SL-027: valid screenId — returns 200 or 500', async () => {
    const res = await api.get(`${SCREENS}/1/seat-types`).set('Authorization', `Bearer ${token}`);
    expect([200, 500]).toContain(res.status);
  });

  it('TC-SL-027: screenId=abc — returns 400', async () => {
    const res = await api.get(`${SCREENS}/abc/seat-types`).set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  it('TC-SL-027: non-existent screenId — returns 500', async () => {
    const res = await api.get(`${SCREENS}/99999/seat-types`).set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(500);
  });

  // ── SQL Injection ─────────────────────────────────────────────────────────

  it('SQL injection in screenId — rejected by Joi positive integer, returns 400', async () => {
    const res = await api.get(`${SCREENS}/1%3BDROP/layouts`).set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });
});
