import supertest, { SuperAgentTest, Test } from 'supertest';

export interface ApiClientOptions {
  baseUrl?: string;
  accessKey?: string;
}

export interface TimedResponse {
  status: number;
  body: any;
  headers: any;
  durationMs: number;
}

/**
 * Thin wrapper around supertest that:
 *   - Targets a base URL (live server) so tests exercise the real Express stack
 *   - Auto-attaches the X-Access-Key-Secret header expected by `verifyExternalAccessKey`
 *   - Returns the raw supertest `Test` so callers can chain `.query()`, `.expect()`, etc.
 *   - timed() variant returns response duration for performance assertions
 */
export class ApiClient {
  private agent: SuperAgentTest;
  private accessKey: string | undefined;

  constructor(opts: ApiClientOptions = {}) {
    const baseUrl = opts.baseUrl ?? process.env.E2E_BASE_URL ?? 'http://localhost:3000';
    this.accessKey = opts.accessKey ?? process.env.E2E_ACCESS_KEY;
    this.agent = supertest.agent(baseUrl);
  }

  hasAccessKey(): boolean {
    return Boolean(this.accessKey);
  }

  get(path: string): Test {
    const req = this.agent.get(path);
    if (this.accessKey) req.set('X-Access-Key-Secret', this.accessKey);
    return req;
  }

  post(path: string, body?: unknown): Test {
    const req = this.agent.post(path).send(body as object);
    if (this.accessKey) req.set('X-Access-Key-Secret', this.accessKey);
    return req;
  }

  put(path: string, body?: unknown): Test {
    const req = this.agent.put(path).send(body as object);
    if (this.accessKey) req.set('X-Access-Key-Secret', this.accessKey);
    return req;
  }

  patch(path: string, body?: unknown): Test {
    const req = this.agent.patch(path).send(body as object);
    if (this.accessKey) req.set('X-Access-Key-Secret', this.accessKey);
    return req;
  }

  delete(path: string): Test {
    const req = this.agent.delete(path); 
    if (this.accessKey) req.set('X-Access-Key-Secret', this.accessKey);
    return req;
  }

  // Returns response with how long it took in milliseconds — use for performance assertions
  async timed(method: 'get' | 'post' | 'put' | 'patch' | 'delete', path: string, body?: unknown): Promise<TimedResponse> {
    const start = Date.now();
    const res = await this[method](path, body);
    const durationMs = Date.now() - start;
    return { status: res.status, body: res.body, headers: res.headers, durationMs };
  }
}

export const createApiClient = (opts?: ApiClientOptions): ApiClient => new ApiClient(opts);
