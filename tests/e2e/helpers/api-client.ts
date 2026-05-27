import supertest, { SuperAgentTest, Test } from 'supertest';

export interface ApiClientOptions {
  baseUrl?: string;
  accessKey?: string;
}

/**
 * Thin wrapper around supertest that:
 *   - Targets a base URL (live server) so tests exercise the real Express stack
 *   - Auto-attaches the X-Access-Key-Secret header expected by `verifyExternalAccessKey`
 *   - Returns the raw supertest `Test` so callers can chain `.query()`, `.expect()`, etc.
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
    if (this.accessKey) {
      req.set('X-Access-Key-Secret', this.accessKey);
    }
    return req;
  }

  post(path: string, body?: unknown): Test {
    const req = this.agent.post(path).send(body as object);
    if (this.accessKey) {
      req.set('X-Access-Key-Secret', this.accessKey);
    }
    return req;
  }
}

export const createApiClient = (opts?: ApiClientOptions): ApiClient => new ApiClient(opts);
