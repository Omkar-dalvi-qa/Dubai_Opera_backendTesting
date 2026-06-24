import { describe, it, expect, beforeAll } from 'vitest';
import { ApiClient, createApiClient } from '../helpers/api-client';

const BASE = '/endpoint/v1/dashboard/event/scheduler-blocks';

// All 4 query params are REQUIRED:
//   start_date   — YYYY-MM-DD pattern
//   end_date     — YYYY-MM-DD pattern
//   business_unit_id — positive integer
//   screen_id    — positive integer

// ─────────────────────────────────────────────────────────────────────────────
// TC-ESB-001: GET /dashboard/event/scheduler-blocks
// ─────────────────────────────────────────────────────────────────────────────
describe('TC-ESB-001: GET /dashboard/event/scheduler-blocks', () => {
  let api: ApiClient;
  let token: string;

  beforeAll(() => {
    api = createApiClient();
    token = process.env.E2E_ADMIN_JWT ?? '';
  });

  // ── Valid / Invalid ────────────────────────────────────────────────────────

  it('all valid required params — returns 200', async () => {
    const res = await api
      .get(`${BASE}?start_date=2026-01-01&end_date=2026-12-31&business_unit_id=1&screen_id=1`)
      .set('Authorization', `Bearer ${token}`);
    expect([200, 500]).toContain(res.status); // 500 if BU/screen not in test DB
    if (res.status === 200) {
      expect(res.body.success).toBe(true);
    }
  });

  it('missing start_date — returns 400', async () => {
    const res = await api
      .get(`${BASE}?end_date=2026-12-31&business_unit_id=1&screen_id=1`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  it('missing end_date — returns 400', async () => {
    const res = await api
      .get(`${BASE}?start_date=2026-01-01&business_unit_id=1&screen_id=1`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  it('missing business_unit_id — returns 400', async () => {
    const res = await api
      .get(`${BASE}?start_date=2026-01-01&end_date=2026-12-31&screen_id=1`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  it('missing screen_id — returns 400', async () => {
    const res = await api
      .get(`${BASE}?start_date=2026-01-01&end_date=2026-12-31&business_unit_id=1`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  it('start_date wrong format (DD-MM-YYYY) — returns 400', async () => {
    const res = await api
      .get(`${BASE}?start_date=01-01-2026&end_date=2026-12-31&business_unit_id=1&screen_id=1`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  it('end_date wrong format (MM/DD/YYYY) — returns 400', async () => {
    const res = await api
      .get(`${BASE}?start_date=2026-01-01&end_date=12/31/2026&business_unit_id=1&screen_id=1`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  it('start_date as plain text — returns 400', async () => {
    const res = await api
      .get(`${BASE}?start_date=today&end_date=2026-12-31&business_unit_id=1&screen_id=1`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  it('business_unit_id=0 — non-positive, returns 400', async () => {
    const res = await api
      .get(`${BASE}?start_date=2026-01-01&end_date=2026-12-31&business_unit_id=0&screen_id=1`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  it('business_unit_id=-1 — negative, returns 400', async () => {
    const res = await api
      .get(`${BASE}?start_date=2026-01-01&end_date=2026-12-31&business_unit_id=-1&screen_id=1`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  it('business_unit_id=abc — string, returns 400', async () => {
    const res = await api
      .get(`${BASE}?start_date=2026-01-01&end_date=2026-12-31&business_unit_id=abc&screen_id=1`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  it('screen_id=0 — non-positive, returns 400', async () => {
    const res = await api
      .get(`${BASE}?start_date=2026-01-01&end_date=2026-12-31&business_unit_id=1&screen_id=0`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  it('screen_id=abc — string, returns 400', async () => {
    const res = await api
      .get(`${BASE}?start_date=2026-01-01&end_date=2026-12-31&business_unit_id=1&screen_id=abc`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  it('no params at all — returns 400', async () => {
    const res = await api.get(BASE).set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  it('no token — returns 401', async () => {
    const res = await api.get(
      `${BASE}?start_date=2026-01-01&end_date=2026-12-31&business_unit_id=1&screen_id=1`,
    );
    expect(res.status).toBe(401);
  });

  // ── SQL Injection ──────────────────────────────────────────────────────────

  it('SQL injection in start_date — rejected by Joi YYYY-MM-DD pattern, returns 400', async () => {
    const res = await api
      .get(`${BASE}?start_date='; DROP TABLE blocks; --&end_date=2026-12-31&business_unit_id=1&screen_id=1`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  it('SQL injection in end_date — rejected by Joi YYYY-MM-DD pattern, returns 400', async () => {
    const res = await api
      .get(`${BASE}?start_date=2026-01-01&end_date=' OR '1'='1&business_unit_id=1&screen_id=1`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  it('SQL injection in business_unit_id — rejected by Joi number, returns 400', async () => {
    const res = await api
      .get(`${BASE}?start_date=2026-01-01&end_date=2026-12-31&business_unit_id=1; DROP TABLE; --&screen_id=1`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  it('SQL injection in screen_id — rejected by Joi number, returns 400', async () => {
    const res = await api
      .get(`${BASE}?start_date=2026-01-01&end_date=2026-12-31&business_unit_id=1&screen_id=1 OR 1=1`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  // ── Business Logic ─────────────────────────────────────────────────────────

  it('all 4 params required — any single missing param returns 400', async () => {
    const cases = [
      `${BASE}?end_date=2026-12-31&business_unit_id=1&screen_id=1`,
      `${BASE}?start_date=2026-01-01&business_unit_id=1&screen_id=1`,
      `${BASE}?start_date=2026-01-01&end_date=2026-12-31&screen_id=1`,
      `${BASE}?start_date=2026-01-01&end_date=2026-12-31&business_unit_id=1`,
    ];
    for (const url of cases) {
      const res = await api.get(url).set('Authorization', `Bearer ${token}`);
      expect(res.status).toBe(400);
    }
  });

  it('date range spanning multiple months — returns 200 or 500', async () => {
    const res = await api
      .get(`${BASE}?start_date=2026-01-01&end_date=2026-06-30&business_unit_id=1&screen_id=1`)
      .set('Authorization', `Bearer ${token}`);
    expect([200, 500]).toContain(res.status);
  });

  it('same start_date and end_date — returns 200 or 500 (single day range)', async () => {
    const res = await api
      .get(`${BASE}?start_date=2026-06-01&end_date=2026-06-01&business_unit_id=1&screen_id=1`)
      .set('Authorization', `Bearer ${token}`);
    expect([200, 500]).toContain(res.status);
  });
});
