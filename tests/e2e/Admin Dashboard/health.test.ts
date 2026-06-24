import { describe, it, expect } from 'vitest';
import { createApiClient } from '../helpers/api-client';

/**
 * Smoke test — verifies the framework wiring (supertest + base URL + auth header)
 * is healthy before running the dependent workflow.
 */
describe('External API — smoke', () => {
  it('rejects a protected route when no access key is provided', async () => {
    const api = createApiClient({ accessKey: '' });
    const res = await api.get('/endpoint/v1/external/products').query({ page: 1, limit: 1 });

    expect(res.status).toBeGreaterThanOrEqual(400);
    expect(res.body.success).toBe(false);
  });
});
