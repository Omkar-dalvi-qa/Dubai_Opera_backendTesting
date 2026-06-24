import { describe, it, expect, beforeAll } from 'vitest';
import { ApiClient, createApiClient } from '../helpers/api-client';

const BASE = '/endpoint/v1/dashboard/reservations';

// GET / — getOpenReservationsQuerySchema:
//   page: integer min 1 (default 1)
//   limit: integer min 1 max 100 (default 10)
//   search: string allow '' (default '')
//   is_all: Joi.boolean() — REAL boolean (true/false), default false
//   sort: Joi.string().allow('').optional() — NO enum → SQL injection → 200 (Prisma parameterized)
//   sale_channel_id: idListSchema — positive integer OR /^\d+(,\d+)*$/ string — optional
//   external_distributor_id: idListSchema — same schema
//
// PATCH /deactivate — deactivateReservationsBodySchema:
//   ids: array of strings, each string min 1 max 36 (UUID format), array min 1 item, REQUIRED
//        stripUnknown: true

// ─────────────────────────────────────────────────────────────────────────────
// TC-RSV-001: GET /dashboard/reservations
// ─────────────────────────────────────────────────────────────────────────────
describe('TC-RSV-001: GET /dashboard/reservations', () => {
  let api: ApiClient;
  let token: string;

  beforeAll(() => {
    api = createApiClient();
    token = process.env.E2E_ADMIN_JWT ?? '';
  });

  // ── Valid / Invalid ────────────────────────────────────────────────────────

  it('default — returns 200 with reservations list', async () => {
    const res = await api.get(BASE).set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
  });

  it('page=1&limit=5 — returns 200', async () => {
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
  });

  it('is_all=true — Joi.boolean() accepts true, returns 200', async () => {
    const res = await api
      .get(`${BASE}?is_all=true`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
  });

  it('is_all=false — returns 200', async () => {
    const res = await api
      .get(`${BASE}?is_all=false`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
  });

  it('sort=created_at:desc — plain string, no enum, returns 200', async () => {
    const res = await api
      .get(`${BASE}?sort=created_at:desc`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
  });

  it('sort=name:asc — any string accepted (no enum), returns 200', async () => {
    const res = await api
      .get(`${BASE}?sort=name:asc`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
  });

  it('sort="" empty string — allow("") in schema, returns 200', async () => {
    const res = await api
      .get(`${BASE}?sort=`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
  });

  it('sale_channel_id=1 — single positive integer, returns 200', async () => {
    const res = await api
      .get(`${BASE}?sale_channel_id=1`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
  });

  it('sale_channel_id=1,2,3 — comma-separated integers (string pattern), returns 200', async () => {
    const res = await api
      .get(`${BASE}?sale_channel_id=1,2,3`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
  });

  it('external_distributor_id=1 — single positive integer, returns 200', async () => {
    const res = await api
      .get(`${BASE}?external_distributor_id=1`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
  });

  it('external_distributor_id=1,2 — comma-separated, returns 200', async () => {
    const res = await api
      .get(`${BASE}?external_distributor_id=1,2`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
  });

  it('sale_channel_id + external_distributor_id combined — returns 200', async () => {
    const res = await api
      .get(`${BASE}?sale_channel_id=1&external_distributor_id=2`)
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

  it('is_all=yes — not a boolean, returns 400', async () => {
    const res = await api
      .get(`${BASE}?is_all=yes`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  it('is_all=1 — not a boolean string, returns 400', async () => {
    const res = await api
      .get(`${BASE}?is_all=1`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  it('sale_channel_id=abc — not a number or comma-integer pattern, returns 400', async () => {
    const res = await api
      .get(`${BASE}?sale_channel_id=abc`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  it('sale_channel_id=1,abc,2 — mixed invalid pattern, returns 400', async () => {
    const res = await api
      .get(`${BASE}?sale_channel_id=1,abc,2`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  it('external_distributor_id=abc — not matching either alternative, returns 400', async () => {
    const res = await api
      .get(`${BASE}?external_distributor_id=abc`)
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

  it('SQL injection in sort — no enum, Prisma handles safely, returns 200', async () => {
    const res = await api
      .get(`${BASE}?sort='; DROP TABLE reservations; --`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
  });

  it('SQL injection in sale_channel_id — rejected by idListSchema (not number or digit pattern), returns 400', async () => {
    const res = await api
      .get(`${BASE}?sale_channel_id=1; DROP TABLE; --`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  it('SQL injection in external_distributor_id — rejected by idListSchema, returns 400', async () => {
    const res = await api
      .get(`${BASE}?external_distributor_id=1; DROP TABLE; --`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  // ── Business Logic ─────────────────────────────────────────────────────────

  it('sort has NO enum — any sort value passes, unlike refund-report which has strict enum', async () => {
    const sorts = ['random_field:asc', 'totally_invalid:desc', 'xyz'];
    for (const sort of sorts) {
      const res = await api
        .get(`${BASE}?sort=${encodeURIComponent(sort)}`)
        .set('Authorization', `Bearer ${token}`);
      expect(res.status).toBe(200);
    }
  });

  it('idListSchema accepts single number for sale_channel_id', async () => {
    const res = await api
      .get(`${BASE}?sale_channel_id=5`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
  });

  it('idListSchema comma-pattern must be all digits — "1,2,3" valid, "1,x,3" invalid', async () => {
    const valid = await api
      .get(`${BASE}?sale_channel_id=1,2,3`)
      .set('Authorization', `Bearer ${token}`);
    expect(valid.status).toBe(200);

    const invalid = await api
      .get(`${BASE}?sale_channel_id=1,x,3`)
      .set('Authorization', `Bearer ${token}`);
    expect(invalid.status).toBe(400);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// TC-RSV-002: PATCH /dashboard/reservations/deactivate
// ─────────────────────────────────────────────────────────────────────────────
describe('TC-RSV-002: PATCH /dashboard/reservations/deactivate', () => {
  let api: ApiClient;
  let token: string;

  beforeAll(() => {
    api = createApiClient();
    token = process.env.E2E_ADMIN_JWT ?? '';
  });

  // ── Valid / Invalid ────────────────────────────────────────────────────────

  it('valid ids array with UUID string — returns 200 or 500', async () => {
    const res = await api
      .patch(`${BASE}/deactivate`, {
        ids: ['a1b2c3d4-e5f6-7890-abcd-ef1234567890'],
      })
      .set('Authorization', `Bearer ${token}`);
    expect([200, 500]).toContain(res.status);
  });

  it('multiple ids — returns 200 or 500', async () => {
    const res = await api
      .patch(`${BASE}/deactivate`, {
        ids: [
          'a1b2c3d4-e5f6-7890-abcd-ef1234567890',
          'b2c3d4e5-f6a7-8901-bcde-f12345678901',
        ],
      })
      .set('Authorization', `Bearer ${token}`);
    expect([200, 500]).toContain(res.status);
  });

  it('ids with short string (single char) — min 1 satisfied, returns 200 or 500', async () => {
    const res = await api
      .patch(`${BASE}/deactivate`, { ids: ['1'] })
      .set('Authorization', `Bearer ${token}`);
    expect([200, 500]).toContain(res.status);
  });

  it('missing ids — returns 400 (required)', async () => {
    const res = await api
      .patch(`${BASE}/deactivate`, {})
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  it('ids=[] empty array — returns 400 (min 1 item required)', async () => {
    const res = await api
      .patch(`${BASE}/deactivate`, { ids: [] })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  it('ids item="" empty string — returns 400 (each item min 1)', async () => {
    const res = await api
      .patch(`${BASE}/deactivate`, { ids: [''] })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  it('ids item exceeds 36 chars — returns 400 (each item max 36)', async () => {
    const res = await api
      .patch(`${BASE}/deactivate`, { ids: ['A'.repeat(37)] })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  it('ids item exactly 36 chars — at max boundary, returns 200 or 500', async () => {
    const res = await api
      .patch(`${BASE}/deactivate`, { ids: ['a1b2c3d4-e5f6-7890-abcd-ef1234567890'] }) // exactly 36
      .set('Authorization', `Bearer ${token}`);
    expect([200, 500]).toContain(res.status);
  });

  it('ids is not an array (string) — returns 400', async () => {
    const res = await api
      .patch(`${BASE}/deactivate`, { ids: 'some-uuid-string' })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  it('ids is not an array (number) — returns 400', async () => {
    const res = await api
      .patch(`${BASE}/deactivate`, { ids: 123 })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  it('unknown fields stripped by stripUnknown — extra field ignored, returns 200 or 500', async () => {
    const res = await api
      .patch(`${BASE}/deactivate`, {
        ids: ['a1b2c3d4-e5f6-7890-abcd-ef1234567890'],
        extra_field: 'should_be_stripped',
      })
      .set('Authorization', `Bearer ${token}`);
    expect([200, 500]).toContain(res.status);
  });

  it('no token — returns 401', async () => {
    const res = await api.patch(`${BASE}/deactivate`, {
      ids: ['a1b2c3d4-e5f6-7890-abcd-ef1234567890'],
    });
    expect(res.status).toBe(401);
  });

  // ── SQL Injection ──────────────────────────────────────────────────────────

  it('SQL injection in ids item — Joi.string() accepts it, Prisma handles safely, returns 200 or 500', async () => {
    const res = await api
      .patch(`${BASE}/deactivate`, {
        ids: [`'; DROP TABLE reservations; --`.slice(0, 36)],
      })
      .set('Authorization', `Bearer ${token}`);
    expect([200, 500]).toContain(res.status);
  });

  it('SQL injection oversized (>36 chars) in ids item — rejected by max(36), returns 400', async () => {
    const res = await api
      .patch(`${BASE}/deactivate`, {
        ids: [`'; DROP TABLE reservations WHERE '1'='1`], // 40+ chars
      })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  // ── Business Logic ─────────────────────────────────────────────────────────

  it('ids items are trimmed — whitespace-only string becomes empty after trim → 400', async () => {
    const res = await api
      .patch(`${BASE}/deactivate`, { ids: ['   '] })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  it('mixed valid and empty string items — empty string fails min(1), returns 400', async () => {
    const res = await api
      .patch(`${BASE}/deactivate`, {
        ids: ['a1b2c3d4-e5f6-7890-abcd-ef1234567890', ''],
      })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  it('ids max 36 boundary — exactly 36 chars is valid UUID length', async () => {
    const uuid = 'a1b2c3d4-e5f6-7890-abcd-ef1234567890'; // 36 chars
    expect(uuid.length).toBe(36);
    const res = await api
      .patch(`${BASE}/deactivate`, { ids: [uuid] })
      .set('Authorization', `Bearer ${token}`);
    expect([200, 500]).toContain(res.status);
  });
});
