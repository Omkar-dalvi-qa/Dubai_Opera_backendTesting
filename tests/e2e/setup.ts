import 'dotenv/config';
import supertest from 'supertest';

if (!process.env.E2E_BASE_URL) {
  process.env.E2E_BASE_URL = 'http://localhost:3000';
}

// Auto-login before all tests run.
// Saves token to E2E_ADMIN_JWT so every test file can use it.
// Jenkins only needs to provide E2E_ADMIN_USER and E2E_ADMIN_PASS
// in its credentials store — no manual token copying needed.
const baseUrl = process.env.E2E_BASE_URL;
const username = process.env.E2E_ADMIN_USER || 'superadmin';
const password = process.env.E2E_ADMIN_PASS || 'Super@123';

export async function setup() {
  if (process.env.E2E_ADMIN_JWT) {
    // already provided (e.g. passed manually) — skip auto-login
    return;
  }

  const res = await supertest(baseUrl)
    .post('/endpoint/v1/auth/login')
    .send({ username, password });

  if (res.status !== 200 || !res.body?.data?.token) {
    throw new Error(
      `Auto-login failed (status ${res.status}). ` +
      `Check E2E_ADMIN_USER and E2E_ADMIN_PASS are correct.`
    );
  }

  process.env.E2E_ADMIN_JWT = res.body.data.token;
  console.log('✓ Auto-login successful — admin token ready');
}
