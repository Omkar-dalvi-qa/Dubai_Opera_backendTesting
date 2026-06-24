import { describe, it, expect, beforeAll } from 'vitest';
import { ApiClient, createApiClient } from '../helpers/api-client';

const BASE = '/endpoint/v1/auth';

const VALID_USER = {
  username: process.env.E2E_ADMIN_USER || 'superadmin',
  password: process.env.E2E_ADMIN_PASS || 'Super@123',
};

// ─────────────────────────────────────────────────────────────────────────────
// TC-AUTH-001: POST /auth/login
// ─────────────────────────────────────────────────────────────────────────────
describe('TC-AUTH-001: POST /auth/login', () => {
  let api: ApiClient;

  beforeAll(() => {
    api = createApiClient();
  });

  it('valid credentials — returns 200 with token', async () => {
    const res = await api.post(`${BASE}/login`, VALID_USER);
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data).toHaveProperty('token');
    expect(typeof res.body.data.token).toBe('string');
  });

  it('BUG — wrong password should return 401 but returns 500', async () => {
    const res = await api.post(`${BASE}/login`, {
      username: VALID_USER.username,
      password: 'WrongPassword@999',
    });
    // BUG: service throws plain Error() with no status code → global handler returns 500
    // Expected: 401 Unauthorized
    expect(res.status).toBe(401);
  });

  it('BUG — non-existent username should return 401 but returns 500', async () => {
    const res = await api.post(`${BASE}/login`, {
      username: 'ghost_user_xyz',
      password: 'SomePass@123',
    });
    // BUG: same as above — unhandled Error() returns 500 instead of 401
    expect(res.status).toBe(401);
  });

  it('empty body — returns 400', async () => {
    const res = await api.post(`${BASE}/login`, {});
    expect(res.status).toBe(400);
  });

  it('missing password — returns 400', async () => {
    const res = await api.post(`${BASE}/login`, {
      username: VALID_USER.username,
    });
    expect(res.status).toBe(400);
  });

  it('missing username — returns 400', async () => {
    const res = await api.post(`${BASE}/login`, {
      password: VALID_USER.password,
    });
    expect(res.status).toBe(400);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// TC-AUTH-002: POST /auth/logout
// ─────────────────────────────────────────────────────────────────────────────
describe('TC-AUTH-002: POST /auth/logout', () => {
  let api: ApiClient;
  let freshToken: string;

  beforeAll(async () => {
    api = createApiClient();
    const res = await api.post(`${BASE}/login`, VALID_USER);
    freshToken = res.body.data.token;
  });

  it('valid token — returns 200', async () => {
    const res = await api
      .post(`${BASE}/logout`, {})
      .set('Authorization', `Bearer ${freshToken}`);
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
  });

  it('no token — returns 401', async () => {
    const res = await api.post(`${BASE}/logout`, {});
    expect(res.status).toBe(401);
  });

  it('BUG — invalid token should return 401 but returns 500', async () => {
    const res = await api
      .post(`${BASE}/logout`, {})
      .set('Authorization', 'Bearer invalid.token.here');
    // BUG: middleware crashes on malformed JWT instead of rejecting with 401
    expect(res.status).toBe(401);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// TC-AUTH-003: POST /auth/forgot-password
// Note: field name is email_or_username (accepts email or username)
// ─────────────────────────────────────────────────────────────────────────────
describe('TC-AUTH-003: POST /auth/forgot-password', () => {
  let api: ApiClient;

  beforeAll(() => {
    api = createApiClient();
  });

  it('non-existent user — returns 200 (does not reveal if account exists)', async () => {
    const res = await api.post(`${BASE}/forgot-password`, {
      email_or_username: 'ghost_nobody_xyz@fake.com',
    });
    // API returns 200 even for non-existent users — correct security behaviour
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
  });

  it('valid existing user — skipped (SMTP not configured in local env)', async () => {
    // When SMTP is configured (staging/prod), this should return 200
    // Locally: API finds the user, tries to send email, SMTP fails → 500
    // To test this: configure SMTP_HOST/SMTP_USER/SMTP_PASS in .env
  });

  it('too short value (under 3 chars) — returns 400 validation error', async () => {
    const res = await api.post(`${BASE}/forgot-password`, {
      email_or_username: 'ab',
    });
    expect(res.status).toBe(400);
  });

  it('empty body — returns 400', async () => {
    const res = await api.post(`${BASE}/forgot-password`, {});
    expect(res.status).toBe(400);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// TC-AUTH-004: POST /auth/reset-password
// Note: token must be a valid UUID format
// ─────────────────────────────────────────────────────────────────────────────
describe('TC-AUTH-004: POST /auth/reset-password', () => {
  let api: ApiClient;

  beforeAll(() => {
    api = createApiClient();
  });

  it('BUG — invalid/expired reset token should return 400 but returns 500', async () => {
    const res = await api.post(`${BASE}/reset-password`, {
      token: '00000000-0000-0000-0000-000000000000',
      password: 'NewPassword@123',
    });
    // BUG: service throws plain Error() with no status code → global handler returns 500
    // Expected: 400 Bad Request (token not found / expired)
    expect(res.status).toBe(400);
  });

  it('token not a UUID — returns 400 validation error', async () => {
    const res = await api.post(`${BASE}/reset-password`, {
      token: 'not-a-uuid',
      password: 'NewPassword@123',
    });
    expect(res.status).toBe(400);
  });

  it('missing token — returns 400', async () => {
    const res = await api.post(`${BASE}/reset-password`, {
      password: 'NewPassword@123',
    });
    expect(res.status).toBe(400);
  });

  it('missing password — returns 400', async () => {
    const res = await api.post(`${BASE}/reset-password`, {
      token: '00000000-0000-0000-0000-000000000000',
    });
    expect(res.status).toBe(400);
  });

  it('empty body — returns 400', async () => {
    const res = await api.post(`${BASE}/reset-password`, {});
    expect(res.status).toBe(400);
  });
});
