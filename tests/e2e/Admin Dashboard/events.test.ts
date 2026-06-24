import { describe, it, expect, beforeAll } from 'vitest';
import { ApiClient, createApiClient } from '../helpers/api-client';

// ─────────────────────────────────────────────────────────────────────────────
// TC-EVENT-001: GET /dashboard/event/scheduler-blocks
// ─────────────────────────────────────────────────────────────────────────────
describe('TC-EVENT-001: GET /dashboard/event/scheduler-blocks', () => {
  let api: ApiClient;
  let token: string;
  const BASE = '/endpoint/v1/dashboard/event/scheduler-blocks';

  beforeAll(() => {
    api = createApiClient();
    token = process.env.E2E_ADMIN_JWT ?? '';
  });

  it('valid params — returns 200 with scheduler blocks', async () => {
    const res = await api
      .get(`${BASE}?start_date=2026-01-01&end_date=2026-01-31&business_unit_id=1&screen_id=1`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
  });

  it('missing start_date — returns 400 validation error', async () => {
    const res = await api
      .get(`${BASE}?end_date=2026-01-31&business_unit_id=1&screen_id=1`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  }); 

  it('missing business_unit_id — returns 400 validation error', async () => {
    const res = await api
      .get(`${BASE}?start_date=2026-01-01&end_date=2026-01-31&screen_id=1`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  it('invalid date format — returns 400 validation error', async () => {
    const res = await api
      .get(`${BASE}?start_date=01-01-2026&end_date=2026-01-31&business_unit_id=1&screen_id=1`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  it('no token — returns 401', async () => {
    const res = await api.get(
      `${BASE}?start_date=2026-01-01&end_date=2026-01-31&business_unit_id=1&screen_id=1`,
    );
    expect(res.status).toBe(401);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// TC-EVENT-002: GET /dashboard/event-scheduler/events
// ─────────────────────────────────────────────────────────────────────────────
describe('TC-EVENT-002: GET /dashboard/event-scheduler/events', () => {
  let api: ApiClient;
  let token: string;
  const BASE = '/endpoint/v1/dashboard/event-scheduler/events';

  beforeAll(() => {
    api = createApiClient();
    token = process.env.E2E_ADMIN_JWT ?? '';
  });

  it('valid business_unit_id — returns 200', async () => {
    const res = await api
      .get(`${BASE}?business_unit_id=1`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
  });

  it('missing business_unit_id — returns 400 validation error', async () => {
    const res = await api
      .get(BASE)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  it('invalid business_unit_id (string) — returns 400 validation error', async () => {
    const res = await api
      .get(`${BASE}?business_unit_id=abc`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  it('no token — returns 401', async () => {
    const res = await api.get(`${BASE}?business_unit_id=1`);
    expect(res.status).toBe(401);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// TC-EVENT-003: GET /dashboard/event-scheduler/configs
// ─────────────────────────────────────────────────────────────────────────────
describe('TC-EVENT-003: GET /dashboard/event-scheduler/configs', () => {
  let api: ApiClient;
  let token: string;
  const BASE = '/endpoint/v1/dashboard/event-scheduler/configs';

  beforeAll(() => {
    api = createApiClient();
    token = process.env.E2E_ADMIN_JWT ?? '';
  });

  it('valid params — returns 200', async () => {
    const res = await api
      .get(`${BASE}?business_unit_id=1&start_date=2026-01-01&end_date=2026-01-31&screen_id=1`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
  });

  it('missing screen_id — returns 400 validation error', async () => {
    const res = await api
      .get(`${BASE}?business_unit_id=1&start_date=2026-01-01&end_date=2026-01-31`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  it('missing end_date — returns 400 validation error', async () => {
    const res = await api
      .get(`${BASE}?business_unit_id=1&start_date=2026-01-01&screen_id=1`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  it('no token — returns 401', async () => {
    const res = await api.get(
      `${BASE}?business_unit_id=1&start_date=2026-01-01&end_date=2026-01-31&screen_id=1`,
    );
    expect(res.status).toBe(401);
  });
});
