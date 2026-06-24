import { describe, it, beforeAll, expect } from 'vitest';
import { ApiClient, createApiClient } from '../helpers/api-client';
import {
  EventWorkflowContext,
  createEventWorkflowContext,
} from '../helpers/workflow-context';

/**
 * Nested event workflow:
 *   1. List events                  -> pick a slug
 *   2. Get event details by slug    -> verify shape
 *   3. Get schedules for that event -> pick a schedule_id
 *   4. Get seat layout for schedule -> verify shape
 *
 * Each step depends on data discovered by the previous one, so we run them
 * sequentially and share state through `ctx`.
 *
 * Requires a running server. Set:
 *   E2E_BASE_URL    (default http://localhost:3000)
 *   E2E_ACCESS_KEY  (JWT used as X-Access-Key-Secret)
 */
describe('External API — event workflow', () => {
  let api: ApiClient;
  const ctx: EventWorkflowContext = createEventWorkflowContext();

  beforeAll(() => {
    api = createApiClient();
    if (!api.hasAccessKey()) {
      throw new Error(
        'E2E_ACCESS_KEY is not set. Export a distributor JWT before running e2e tests.',
      );
    }
  });

  describe('step 1: list events', () => {
    it('returns a paginated list of products', async () => {
      const res = await api.get('/endpoint/v1/external/products').query({ page: 1, limit: 10, product_type: 'EVENT' });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      // Response is paginated: { data: { data: [...], total, page, limit } }
      expect(Array.isArray(res.body.data.data)).toBe(true);

      // If events exist, save slug for later steps. Fresh DB may have 0 events — that's ok.
      const first = res.body.data.data[0];
      if (first) {
        ctx.eventSlug = first.slug;
        ctx.eventId = first.id;
      }
    });

    it('responds within 2000ms', async () => {
      const { status, durationMs } = await api.timed('get', '/endpoint/v1/external/products?product_type=EVENT&page=1&limit=10');
      expect(status).toBe(200);
      expect(durationMs).toBeLessThan(2000);
    });
  });

  describe('step 2: get event details', () => {
    it('returns details for the slug discovered in step 1', async () => {
      if (!ctx.eventSlug) return; // no events in DB yet — skip

      const res = await api.get(`/endpoint/v1/external/products/${ctx.eventSlug}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data).toBeDefined();
      expect(res.body.data.slug).toBe(ctx.eventSlug);
    });

    it('responds within 1000ms', async () => {
      if (!ctx.eventSlug) return;
      const { status, durationMs } = await api.timed('get', `/endpoint/v1/external/products/${ctx.eventSlug}?product_type=EVENT`);
      expect(status).toBe(200);
      expect(durationMs).toBeLessThan(1000);
    });

    it('returns 4xx for an unknown slug', async () => {
      const res = await api.get('/endpoint/v1/external/products/__definitely-not-a-real-slug__').query({ product_type: 'EVENT' });
      expect(res.status).toBeGreaterThanOrEqual(400);
      expect(res.body.success).toBe(false);
    });
  });

  describe('step 3: get schedules for the event', () => {
    it('returns schedules for the slug', async () => {
      if (!ctx.eventSlug) return;

      const res = await api.get(`/endpoint/v1/external/products/${ctx.eventSlug}/schedules`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(Array.isArray(res.body.data)).toBe(true);

      const firstSchedule = res.body.data[0];
      if (firstSchedule) {
        ctx.scheduleId = firstSchedule.id ?? firstSchedule.schedule_id;
      }
    });

    it('responds within 1000ms', async () => {
      if (!ctx.eventSlug) return;
      const { status, durationMs } = await api.timed('get', `/endpoint/v1/external/products/${ctx.eventSlug}/schedules`);
      expect(status).toBe(200);
      expect(durationMs).toBeLessThan(1000);
    });
  });

  describe('step 4: get seat layout for the schedule', () => {
    it('returns a seat layout for the schedule discovered in step 3', async () => {
      if (ctx.scheduleId === undefined) {
        return;
      }

      const res = await api.get(`/endpoint/v1/external/seat-layout/${ctx.scheduleId}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data).toBeDefined();
    });

    it('rejects an invalid schedule id with 400', async () => {
      const res = await api.get('/endpoint/v1/external/seat-layout/not-a-number');
      expect([400, 404, 422]).toContain(res.status);
      expect(res.body.success).toBe(false);
    });
  });
});
