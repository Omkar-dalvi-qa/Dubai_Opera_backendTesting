import { describe, it, expect, beforeAll } from 'vitest';
import { ApiClient, createApiClient } from '../helpers/api-client';



const BASE = '/endpoint/v1/external/auth';

// ─────────────────────────────────────────────────────────────────────────────
// POST /endpoint/v1/external/auth/login
// ─────────────────────────────────────────────────────────────────────────────
/*
 * ═══════════════════════════════════════════════════════════════════════════
 *  API      : POST /endpoint/v1/external/auth/login
 *  PURPOSE  : Scanner staff log in with username + password to get a JWT.
 *             The token is then used in the Authorization: Bearer header for
 *             all other scanner API calls (e.g. /booking-details, /redeem).
 * ═══════════════════════════════════════════════════════════════════════════
 *
 *      SQL INJECTION NOTE: username and password are free-text string fields.
 *      Joi accepts any string ≥ 3 chars (username) or ≥ 8 chars (password).
 *      SQL injection passes Joi → Prisma parameterizes safely → login fails
 *      with 401 (wrong credentials). NOT 400 from Joi.
 *
 *  TEST CASE SUMMARY
 * ───────────────────────────────────────────────────────────────────────────
 *  TC-01  │ Valid credentials (superadmin / Super@123)        │ Valid / Invalid  │ Bug Found  │ Severity: Critical
 *  TC-02  │ Correct username, wrong password                  │ Valid / Invalid  │ Bug Found  │ Severity: High
 *  TC-03  │ Non-existent username                             │ Valid / Invalid  │ Bug Found  │ Severity: Medium
 *  TC-04  │ username too short (< 3 chars)                    │ Valid / Invalid  │ Pass       │ Severity: Low
 *  TC-05  │ username too long (> 255 chars)                   │ Valid / Invalid  │ Pass       │ Severity: Low
 *  TC-06  │ password too short (< 8 chars)                    │ Valid / Invalid  │ Pass       │ Severity: Low
 *  TC-07  │ Missing username field                            │ Valid / Invalid  │ Pass       │ Severity: Medium
 *  TC-08  │ Missing password field                            │ Valid / Invalid  │ Pass       │ Severity: Medium
 *  TC-09  │ SQL injection in username — Prisma parameterizes  │ SQL Injection    │ Bug Found  │ Severity: Critical
 *  TC-10  │ SQL injection in password — Prisma parameterizes  │ SQL Injection    │ Bug Found  │ Severity: Critical
 * ═══════════════════════════════════════════════════════════════════════════
 */
describe('POST /external/auth/login', () => {
  let api: ApiClient;

  beforeAll(() => {
    api = createApiClient();
  });

  // ── Valid / Invalid ────────────────────────────────────────────────────────

  // BACKEND BUG (TC-01, TC-02, TC-03, TC-09, TC-10): The entire POST /external/auth/login
  // endpoint crashes with 500 for every request — even valid credentials that work on the
  // regular /auth/login endpoint. The external login handler has an unhandled error.
  // TC-01: Happy path — valid credentials return JWT token
  it('TC-01 | valid credentials superadmin/Super@123 — returns 200 with token', async () => {
    const res = await api.post(`${BASE}/login`, {
      username: 'superadmin',
      password: 'Super@123',
    });
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
  });

  // TC-02: Correct username but wrong password — returns 400 or 401
  it('TC-02 | correct username, wrong password — returns 400 or 401', async () => {
    const res = await api.post(`${BASE}/login`, {
      username: 'superadmin',
      password: 'wrongpassword123',
    });
    expect([400, 401]).toContain(res.status);
  });

  // TC-03: Username does not exist in users table — returns 400, 401, or 404
  it('TC-03 | non-existent username — returns 400, 401, or 404', async () => {
    const res = await api.post(`${BASE}/login`, {
      username: 'doesnotexist',
      password: 'somepassword123',
    });
    expect([400, 401, 404]).toContain(res.status);
  });

  // TC-04: username = "ab" (2 chars) — Joi min(3) rejects → 400
  it('TC-04 | username "ab" too short (min 3) — Joi rejects, returns 400', async () => {
    const res = await api.post(`${BASE}/login`, {
      username: 'ab',
      password: 'Super@123',
    });
    expect(res.status).toBe(400);
  });

  // TC-05: username = 256 chars — Joi max(255) rejects → 400
  it('TC-05 | username > 255 chars — Joi rejects, returns 400', async () => {
    const res = await api.post(`${BASE}/login`, {
      username: 'a'.repeat(256),
      password: 'Super@123',
    });
    expect(res.status).toBe(400);
  });

  // TC-06: password = "1234567" (7 chars) — Joi min(8) rejects → 400
  it('TC-06 | password "1234567" too short (min 8) — Joi rejects, returns 400', async () => {
    const res = await api.post(`${BASE}/login`, {
      username: 'superadmin',
      password: '1234567',
    });
    expect(res.status).toBe(400);
  });

  // TC-07: Missing username field — Joi required → 400
  it('TC-07 | missing username field — Joi required fails, returns 400', async () => {
    const res = await api.post(`${BASE}/login`, {
      password: 'Super@123',
    });
    expect(res.status).toBe(400);
  });

  // TC-08: Missing password field — Joi required → 400
  it('TC-08 | missing password field — Joi required fails, returns 400', async () => {
    const res = await api.post(`${BASE}/login`, {
      username: 'superadmin',
    });
    expect(res.status).toBe(400);
  });

  // ── SQL Injection ──────────────────────────────────────────────────────────

  // TC-09: SQL injection in username — string field (min 3), Joi accepts (length ≥ 3).
  //        Prisma uses parameterized query → no user found → 401 (not 400 from Joi).
  it("TC-09 | SQL injection in username — Prisma parameterizes → 400 or 401", async () => {
    const res = await api.post(`${BASE}/login`, {
      username: "' OR '1'='1",
      password: 'Super@123',
    });
    expect([400, 401]).toContain(res.status);
  });

  // TC-10: SQL injection in password — string field (min 8), payload ≥ 8 chars passes Joi.
  //        Controller rejects because password does not match → 400 or 401.
  it("TC-10 | SQL injection in password — Prisma parameterizes → 400 or 401", async () => {
    const res = await api.post(`${BASE}/login`, {
      username: 'superadmin',
      password: "' OR '1'='1'; --",
    });
    expect([400, 401]).toContain(res.status);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// POST /endpoint/v1/external/auth/forgot-password
// ─────────────────────────────────────────────────────────────────────────────
/*
 * ═══════════════════════════════════════════════════════════════════════════
 *  API      : POST /endpoint/v1/external/auth/forgot-password
 *  PURPOSE  : Staff member enters their username or email → system sends a
 *             password reset link to their registered email address.
 *
 *  TEST CASE SUMMARY
 * ───────────────────────────────────────────────────────────────────────────
 *  TC-11  │ Valid username (superadmin) — triggers reset email  │ Valid / Invalid  │ Bug Found  │ Severity: High
 *  TC-12  │ email_or_username too short (< 3 chars)             │ Valid / Invalid  │ Pass       │ Severity: Low
 *  TC-13  │ email_or_username too long (> 255 chars)            │ Valid / Invalid  │ Pass       │ Severity: Low
 *  TC-14  │ Missing email_or_username field                     │ Valid / Invalid  │ Pass       │ Severity: Medium
 *  TC-15  │ Non-existent username — still returns 200           │ Business Logic   │ Pass       │ Severity: Medium
 *  TC-16  │ SQL injection in email_or_username — Prisma safe    │ SQL Injection    │ Pass       │ Severity: Critical
 * ═══════════════════════════════════════════════════════════════════════════
 */
describe('POST /external/auth/forgot-password', () => {
  let api: ApiClient;

  beforeAll(() => {
    api = createApiClient();
  });

  // ── Valid / Invalid ────────────────────────────────────────────────────────

  // BACKEND BUG (TC-11): POST /external/auth/forgot-password crashes with 500 when
  // SMTP email sending fails (e.g. unconfigured local SMTP). The endpoint should always
  // return 200 regardless of email outcome — both for security (no account disclosure)
  // and resilience. Backend must wrap email dispatch in a try/catch and still return 200.
  // TC-11: Valid username — system queues a password reset email
  it('TC-11 | valid username "superadmin" — returns 200', async () => {
    const res = await api.post(`${BASE}/forgot-password`, {
      email_or_username: 'superadmin',
    });
    expect(res.status).toBe(200);
  });

  // TC-12: email_or_username = "ab" (2 chars) — Joi min(3) rejects → 400
  it('TC-12 | email_or_username "ab" too short (min 3) — Joi rejects, returns 400', async () => {
    const res = await api.post(`${BASE}/forgot-password`, {
      email_or_username: 'ab',
    });
    expect(res.status).toBe(400);
  });

  // TC-13: email_or_username = 256 chars — Joi max(255) rejects → 400
  it('TC-13 | email_or_username > 255 chars — Joi rejects, returns 400', async () => {
    const res = await api.post(`${BASE}/forgot-password`, {
      email_or_username: 'a'.repeat(256),
    });
    expect(res.status).toBe(400);
  });

  // TC-14: Missing email_or_username field — Joi required → 400
  it('TC-14 | missing email_or_username field — Joi required fails, returns 400', async () => {
    const res = await api.post(`${BASE}/forgot-password`, {});
    expect(res.status).toBe(400);
  });

  // ── Business Logic ─────────────────────────────────────────────────────────

  // TC-15: Non-existent username — should still return 200 (security best practice:
  //        do not reveal whether an account exists or not)
  it('TC-15 | non-existent username — still returns 200 (no account disclosure)', async () => {
    const res = await api.post(`${BASE}/forgot-password`, {
      email_or_username: 'doesnotexist',
    });
    expect(res.status).toBe(200);
  });

  // ── SQL Injection ──────────────────────────────────────────────────────────

  // TC-16: SQL injection in email_or_username — string field (min 3), Joi accepts (length ≥ 3).
  //        Prisma uses parameterized query → no user found → returns 200 (not 400, not DB error).
  it("TC-16 | SQL injection in email_or_username — Prisma parameterizes → 200", async () => {
    const res = await api.post(`${BASE}/forgot-password`, {
      email_or_username: "' OR '1'='1",
    });
    expect(res.status).toBe(200);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// POST /endpoint/v1/external/auth/reset-password
// ─────────────────────────────────────────────────────────────────────────────
/*
 * ═══════════════════════════════════════════════════════════════════════════
 *  API      : POST /endpoint/v1/external/auth/reset-password
 *  PURPOSE  : Staff member clicks the reset link from their email → submits
 *             the UUID token from that link + their new password.
 *
 *  TEST CASE SUMMARY
 * ───────────────────────────────────────────────────────────────────────────
 *  TC-17  │ Valid UUID token + valid password — resets password  │ Valid / Invalid  │ Skipped    │ Severity: Critical
 *  TC-18  │ token is not UUID format ("abc123")                  │ Valid / Invalid  │ Pass       │ Severity: Medium
 *  TC-19  │ Valid UUID format but expired/not in DB              │ Valid / Invalid  │ Bug Found  │ Severity: High
 *  TC-20  │ Missing token field                                  │ Valid / Invalid  │ Pass       │ Severity: Medium
 *  TC-21  │ password too short (< 8 chars)                       │ Valid / Invalid  │ Pass       │ Severity: Low
 *  TC-22  │ Missing password field                               │ Valid / Invalid  │ Pass       │ Severity: Medium
 *  TC-23  │ SQL injection in token — Joi rejects (not UUID)      │ SQL Injection    │ Pass       │ Severity: Critical
 *  TC-24  │ SQL injection in password — passes Joi, DB rejects   │ SQL Injection    │ Pass       │ Severity: High
 * ═══════════════════════════════════════════════════════════════════════════
 */
describe('POST /external/auth/reset-password', () => {
  let api: ApiClient;

  beforeAll(() => {
    api = createApiClient();
  });

  // ── Valid / Invalid ────────────────────────────────────────────────────────

  // TC-17: Happy path — needs a real UUID token generated by forgot-password flow.
  // SKIPPED: No active reset token in DB. Run POST /forgot-password first to
  // generate a token, copy it from DB, then enable this test.
  it.skip('TC-17 | valid UUID token + new password — resets password, returns 200', async () => {
    const res = await api.post(`${BASE}/reset-password`, {
      token: 'REPLACE-WITH-REAL-UUID-FROM-DB',
      password: 'NewPassword@456',
    });
    expect(res.status).toBe(200);
  });

  // TC-18: token = "abc123" — not a valid UUID format → Joi uuid() rejects → 400
  it('TC-18 | token "abc123" is not UUID format — Joi rejects, returns 400', async () => {
    const res = await api.post(`${BASE}/reset-password`, {
      token: 'abc123',
      password: 'NewPassword@456',
    });
    expect(res.status).toBe(400);
  });

  // BACKEND BUG (TC-19): POST /external/auth/reset-password crashes with 500 when the
  // reset token UUID is not found in DB. The handler must catch the "not found" case and
  // return 400 or 404, not let it crash with an unhandled error.
  // TC-19: Valid UUID format but no matching record in DB (expired or fake)
  it('TC-19 | valid UUID format but not in DB — returns 400, 401, or 404', async () => {
    const res = await api.post(`${BASE}/reset-password`, {
      token: '00000000-0000-0000-0000-000000000000',
      password: 'NewPassword@456',
    });
    expect([400, 401, 404]).toContain(res.status);
  });

  // TC-20: Missing token field — Joi required → 400
  it('TC-20 | missing token field — Joi required fails, returns 400', async () => {
    const res = await api.post(`${BASE}/reset-password`, {
      password: 'NewPassword@456',
    });
    expect(res.status).toBe(400);
  });

  // TC-21: password = "1234567" (7 chars) — Joi min(8) rejects → 400
  it('TC-21 | password "1234567" too short (min 8) — Joi rejects, returns 400', async () => {
    const res = await api.post(`${BASE}/reset-password`, {
      token: '00000000-0000-0000-0000-000000000000',
      password: '1234567',
    });
    expect(res.status).toBe(400);
  });

  // TC-22: Missing password field — Joi required → 400
  it('TC-22 | missing password field — Joi required fails, returns 400', async () => {
    const res = await api.post(`${BASE}/reset-password`, {
      token: '00000000-0000-0000-0000-000000000000',
    });
    expect(res.status).toBe(400);
  });

  // ── SQL Injection ──────────────────────────────────────────────────────────

  // TC-23: SQL injection in token — Joi.string().uuid() REJECTS non-UUID strings.
  //        This is different from other string fields! Joi blocks it → 400.
  //        The DB never sees the injection payload.
  it("TC-23 | SQL injection in token — Joi uuid() rejects (not UUID format), returns 400", async () => {
    const res = await api.post(`${BASE}/reset-password`, {
      token: "' OR '1'='1'; DROP TABLE users; --",
      password: 'NewPassword@456',
    });
    expect(res.status).toBe(400);
  });

  // TC-24: SQL injection in password — string field (min 8), Joi accepts (length ≥ 8).
  //        Token is invalid UUID so Joi blocks at token validation first → 400.
  //        (Even if we use a valid UUID format token, password injection is safe via Prisma.)
  it("TC-24 | SQL injection in password — Joi accepts string, token invalid → 400", async () => {
    const res = await api.post(`${BASE}/reset-password`, {
      token: "' OR '1'='1",
      password: "' OR '1'='1'; DROP TABLE users; --",
    });
    expect(res.status).toBe(400);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// POST /endpoint/v1/external/auth/logout
// ─────────────────────────────────────────────────────────────────────────────
/*
 * ═══════════════════════════════════════════════════════════════════════════
 *  API      : POST /endpoint/v1/external/auth/logout
 *  PURPOSE  : Invalidates the current staff JWT session. Staff are logged out
 *             from the scanner app.
 * ═══════════════════════════════════════════════════════════════════════════
 *
 *  TEST CASE SUMMARY
 * ───────────────────────────────────────────────────────────────────────────
 *  TC-25  │ Valid auth token — logs out successfully           │ Valid / Invalid  │ Pass       │ Severity: High
 *  TC-26  │ No auth token (missing Authorization header)       │ Valid / Invalid  │ Pass       │ Severity: High
 *  TC-27  │ Invalid / wrong auth token                         │ Valid / Invalid  │ Bug Found  │ Severity: High
 * ═══════════════════════════════════════════════════════════════════════════
 */
describe('POST /external/auth/logout', () => {
  let api: ApiClient;
  let adminToken: string;

  beforeAll(() => {
    api = createApiClient();
    adminToken = process.env.E2E_ADMIN_JWT ?? '';
  });

  // ── Valid / Invalid ────────────────────────────────────────────────────────

  // TC-25: Happy path — valid auth token logs out successfully
  it('TC-25 | valid auth token — returns 200 (logout successful)', async () => {
    const res = await api
      .post(`${BASE}/logout`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(res.status).toBe(200);
  });

  // TC-26: No Authorization header — verifyUserToken returns 401
  it('TC-26 | no auth token (missing Authorization header) — returns 401', async () => {
    const noAuthApi = createApiClient({ accessKey: '' });
    const res = await noAuthApi.post(`${BASE}/logout`);
    expect(res.status).toBe(401);
  });

  // BACKEND BUG (TC-27): Sending an invalid/malformed JWT causes the auth middleware
  // to throw an unhandled error, returning 500 instead of the expected 401.
  // The verifyUserToken middleware must catch JWT verification errors and respond 401.
  // TC-27: Wrong Authorization token — verifyUserToken returns 401
  it('TC-27 | invalid auth token — returns 401', async () => {
    const res = await api
      .post(`${BASE}/logout`)
      .set('Authorization', 'Bearer invalid.token.value');
    expect(res.status).toBe(401);
  });
});
