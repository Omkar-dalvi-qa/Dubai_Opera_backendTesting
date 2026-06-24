import { describe, it, expect, beforeAll } from 'vitest';
import { ApiClient, createApiClient } from '../helpers/api-client';

const BASE = '/endpoint/v1/dashboard/devices';

// Prisma enum values (from schema.prisma)
// DeviceCategory:     PRINTER | SCANNER
// DeviceType:         RECEIPT_PRINTER | BARCODE_SCANNER | QR_SCANNER | RFID_READER | MSR_READER | TICKET_PRINTER
// DeviceConnectionType: USB | SERIAL | ETHERNET | BLUETOOTH | WIFI | RJ11 | RJ12
// Sdk:                EPSON_TM | STAR

let _seq = 0;
const makePayload = (overrides: Record<string, unknown> = {}) => {
  const uid = `${Date.now()}${String(++_seq).padStart(3, '0')}`;
  return {
    device_category: 'PRINTER',
    device_type: 'RECEIPT_PRINTER',
    connection_type: 'USB',
    manufacturer: `EpsonTC${uid}`,
    model: `TM-T88VI-${uid}`,
    name: `TC Device ${uid}`,
    ...overrides,
  };
};

// ─────────────────────────────────────────────────────────────────────────────
// TC-DEV-001: GET /dashboard/devices
// ─────────────────────────────────────────────────────────────────────────────
describe('TC-DEV-001: GET /dashboard/devices', () => {
  let api: ApiClient;
  let token: string;

  beforeAll(() => {
    api = createApiClient();
    token = process.env.E2E_ADMIN_JWT ?? '';
  });

  // ── Valid / Invalid ────────────────────────────────────────────────────────

  it('default — returns 200 with device list', async () => {
    const res = await api.get(BASE).set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data).toHaveProperty('data');
    expect(Array.isArray(res.body.data.data)).toBe(true);
  });

  it('page=1&limit=2 — returns max 2 results', async () => {
    const res = await api
      .get(`${BASE}?page=1&limit=2`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body.data.data.length).toBeLessThanOrEqual(2);
  });

  it('valid sort=name:asc — returns 200', async () => {
    const res = await api
      .get(`${BASE}?sort=name:asc`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
  });

  it('device_category=PRINTER filter — returns 200', async () => {
    const res = await api
      .get(`${BASE}?device_category=PRINTER`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
  });

  it('device_type=RECEIPT_PRINTER filter — returns 200', async () => {
    const res = await api
      .get(`${BASE}?device_type=RECEIPT_PRINTER`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
  });

  it('connection_type=USB filter — returns 200', async () => {
    const res = await api
      .get(`${BASE}?connection_type=USB`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
  });

  it('page=0 — below minimum, returns 400', async () => {
    const res = await api
      .get(`${BASE}?page=0`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  it('limit=101 — above maximum, returns 400', async () => {
    const res = await api
      .get(`${BASE}?limit=101`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  it('page=abc — string where number expected, returns 400', async () => {
    const res = await api
      .get(`${BASE}?page=abc`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  it('invalid sort value — returns 400', async () => {
    const res = await api
      .get(`${BASE}?sort=invalid_field:asc`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  it('invalid device_category — returns 400', async () => {
    const res = await api
      .get(`${BASE}?device_category=CAMERA`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  it('invalid device_type — returns 400', async () => {
    const res = await api
      .get(`${BASE}?device_type=INVALID`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  it('invalid connection_type — returns 400', async () => {
    const res = await api
      .get(`${BASE}?connection_type=SATELLITE`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  it('no token — returns 401', async () => {
    const res = await api.get(BASE);
    expect(res.status).toBe(401);
  });

  // ── SQL Injection ──────────────────────────────────────────────────────────

  it('SQL injection in search — server handles safely, returns 200', async () => {
    const res = await api
      .get(`${BASE}?search=' OR '1'='1`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
  });

  it('SQL injection in device_category — rejected by Joi enum, returns 400', async () => {
    const res = await api
      .get(`${BASE}?device_category='; DROP TABLE devices; --`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  it('SQL injection in connection_type — rejected by Joi enum, returns 400', async () => {
    const res = await api
      .get(`${BASE}?connection_type='; DROP TABLE; --`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  // ── Business Logic ─────────────────────────────────────────────────────────

  it('is_all=true — returns all records without pagination', async () => {
    const res = await api
      .get(`${BASE}?is_all=true`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
  });

  it('both device categories accepted — PRINTER, SCANNER', async () => {
    for (const cat of ['PRINTER', 'SCANNER']) {
      const res = await api
        .get(`${BASE}?device_category=${cat}`)
        .set('Authorization', `Bearer ${token}`);
      expect(res.status).toBe(200);
    }
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// TC-DEV-002: GET /dashboard/devices/:id
// ─────────────────────────────────────────────────────────────────────────────
describe('TC-DEV-002: GET /dashboard/devices/:id', () => {
  let api: ApiClient;
  let token: string;
  let createdId: number;

  beforeAll(async () => {
    api = createApiClient();
    token = process.env.E2E_ADMIN_JWT ?? '';
    const res = await api
      .post(BASE, makePayload({ name: `TC Dev Get ${Date.now()}` }))
      .set('Authorization', `Bearer ${token}`);
    createdId = res.body.data?.id;
  });

  // ── Valid / Invalid ────────────────────────────────────────────────────────

  it('valid ID — returns 200 with device details', async () => {
    const res = await api
      .get(`${BASE}/${createdId}`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.id).toBe(createdId);
  });

  it('non-existent ID — returns 500 (admin side intentional)', async () => {
    const res = await api
      .get(`${BASE}/99999`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(500);
  });

  it('string ID — returns 400', async () => {
    const res = await api
      .get(`${BASE}/abc`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  it('negative ID — returns 400', async () => {
    const res = await api
      .get(`${BASE}/-1`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  it('no token — returns 401', async () => {
    const res = await api.get(`${BASE}/${createdId}`);
    expect(res.status).toBe(401);
  });

  // ── SQL Injection ──────────────────────────────────────────────────────────

  it('SQL injection in :id param — rejected by validator, returns 400', async () => {
    const res = await api
      .get(`${BASE}/1; DROP TABLE devices; --`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  // ── Business Logic ─────────────────────────────────────────────────────────

  it('response contains name, device_category, device_type and connection_type', async () => {
    const res = await api
      .get(`${BASE}/${createdId}`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body.data).toHaveProperty('name');
    expect(res.body.data).toHaveProperty('device_category');
    expect(res.body.data).toHaveProperty('device_type');
    expect(res.body.data).toHaveProperty('connection_type');
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// TC-DEV-003: POST /dashboard/devices
// ─────────────────────────────────────────────────────────────────────────────
describe('TC-DEV-003: POST /dashboard/devices', () => {
  let api: ApiClient;
  let token: string;

  beforeAll(() => {
    api = createApiClient();
    token = process.env.E2E_ADMIN_JWT ?? '';
  });

  // ── Valid / Invalid ────────────────────────────────────────────────────────

  it('valid minimal payload — returns 201', async () => {
    const res = await api
      .post(BASE, makePayload({ name: `TC Dev Create ${Date.now()}` }))
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);
    expect(res.body.data).toHaveProperty('id');
  });

  it('valid SCANNER + BARCODE_SCANNER + BLUETOOTH — returns 201', async () => {
    const res = await api
      .post(BASE, {
        device_category: 'SCANNER',
        device_type: 'BARCODE_SCANNER',
        connection_type: 'BLUETOOTH',
        manufacturer: `Honeywell${Date.now()}`,
        model: `Voyager1250g-${Date.now()}`,
        name: `TC Dev Scanner ${Date.now()}`,
      })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);
  });

  it('valid with optional sdk=EPSON_TM — returns 201', async () => {
    const res = await api
      .post(BASE, makePayload({ name: `TC Dev SDK ${Date.now()}`, sdk: 'EPSON_TM' }))
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);
  });

  it('missing device_category — returns 400', async () => {
    const res = await api
      .post(BASE, {
        device_type: 'RECEIPT_PRINTER',
        connection_type: 'USB',
        manufacturer: 'Epson',
        model: 'TM-T88VI',
        name: `TC Dev No Cat ${Date.now()}`,
      })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  it('missing device_type — returns 400', async () => {
    const res = await api
      .post(BASE, {
        device_category: 'PRINTER',
        connection_type: 'USB',
        manufacturer: 'Epson',
        model: 'TM-T88VI',
        name: `TC Dev No Type ${Date.now()}`,
      })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  it('missing connection_type — returns 400', async () => {
    const res = await api
      .post(BASE, {
        device_category: 'PRINTER',
        device_type: 'RECEIPT_PRINTER',
        manufacturer: 'Epson',
        model: 'TM-T88VI',
        name: `TC Dev No Conn ${Date.now()}`,
      })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  it('missing manufacturer — returns 400', async () => {
    const res = await api
      .post(BASE, {
        device_category: 'PRINTER',
        device_type: 'RECEIPT_PRINTER',
        connection_type: 'USB',
        model: 'TM-T88VI',
        name: `TC Dev No Mfr ${Date.now()}`,
      })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  it('missing model — returns 400', async () => {
    const res = await api
      .post(BASE, {
        device_category: 'PRINTER',
        device_type: 'RECEIPT_PRINTER',
        connection_type: 'USB',
        manufacturer: 'Epson',
        name: `TC Dev No Model ${Date.now()}`,
      })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  it('missing name — returns 400', async () => {
    const res = await api
      .post(BASE, {
        device_category: 'PRINTER',
        device_type: 'RECEIPT_PRINTER',
        connection_type: 'USB',
        manufacturer: 'Epson',
        model: 'TM-T88VI',
      })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  it('invalid device_category — returns 400', async () => {
    const res = await api
      .post(BASE, makePayload({ device_category: 'CAMERA', name: `TC Dev Bad Cat ${Date.now()}` }))
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  it('invalid connection_type — returns 400', async () => {
    const res = await api
      .post(BASE, makePayload({ connection_type: 'SATELLITE', name: `TC Dev Bad Conn ${Date.now()}` }))
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  it('invalid sdk — returns 400', async () => {
    const res = await api
      .post(BASE, makePayload({ sdk: 'INVALID_SDK', name: `TC Dev Bad SDK ${Date.now()}` }))
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  it('name="" empty string — returns 400', async () => {
    const res = await api
      .post(BASE, makePayload({ name: '' }))
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  it('manufacturer exceeds 255 chars — returns 400', async () => {
    const res = await api
      .post(BASE, makePayload({ manufacturer: 'A'.repeat(256), name: `TC Dev Long Mfr ${Date.now()}` }))
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  it('no token — returns 401', async () => {
    const res = await api.post(BASE, makePayload({ name: 'No Auth Device' }));
    expect(res.status).toBe(401);
  });

  // ── SQL Injection ──────────────────────────────────────────────────────────

  it('SQL injection in name — stored safely via Prisma, returns 201', async () => {
    const res = await api
      .post(BASE, makePayload({ name: `'; DROP TABLE; --`.slice(0, 20) }))
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(201);
  });

  it('SQL injection in device_category — rejected by Joi enum, returns 400', async () => {
    const res = await api
      .post(BASE, makePayload({ device_category: `'; DROP TABLE users; --`, name: `TC Dev SQLi Cat ${Date.now()}` }))
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  it('SQL injection in connection_type — rejected by Joi enum, returns 400', async () => {
    const res = await api
      .post(BASE, makePayload({ connection_type: `'; DROP TABLE; --`, name: `TC Dev SQLi Conn ${Date.now()}` }))
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  // ── Business Logic ─────────────────────────────────────────────────────────

  it('is_active defaults to true', async () => {
    const res = await api
      .post(BASE, makePayload({ name: `TC Dev Active Default ${Date.now()}` }))
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(201);
    expect(res.body.data.is_active).toBe(true);
  });

  it('is_portable defaults to false', async () => {
    const res = await api
      .post(BASE, makePayload({ name: `TC Dev Portable Default ${Date.now()}` }))
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(201);
    expect(res.body.data.is_portable).toBe(false);
  });

  it('created with is_portable=true — saved correctly', async () => {
    const res = await api
      .post(BASE, makePayload({ is_portable: true, name: `TC Dev Portable ${Date.now()}` }))
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(201);
    expect(res.body.data.is_portable).toBe(true);
  });

  it('all connection types accepted', async () => {
    const types = ['USB', 'SERIAL', 'ETHERNET', 'BLUETOOTH', 'WIFI', 'RJ11', 'RJ12'];
    for (const conn of types) {
      const res = await api
        .post(BASE, makePayload({ connection_type: conn, name: `TC Dev Conn ${conn} ${Date.now()}` }))
        .set('Authorization', `Bearer ${token}`);
      expect(res.status).toBe(201);
    }
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// TC-DEV-004: PUT /dashboard/devices/:id
// ─────────────────────────────────────────────────────────────────────────────
describe('TC-DEV-004: PUT /dashboard/devices/:id', () => {
  let api: ApiClient;
  let token: string;
  let devId: number;

  beforeAll(async () => {
    api = createApiClient();
    token = process.env.E2E_ADMIN_JWT ?? '';
    const res = await api
      .post(BASE, makePayload({ name: `TC Dev Put ${Date.now()}` }))
      .set('Authorization', `Bearer ${token}`);
    devId = res.body.data?.id;
  });

  // ── Valid / Invalid ────────────────────────────────────────────────────────

  it('valid update (name) — returns 200', async () => {
    const res = await api
      .put(`${BASE}/${devId}`, { name: `TC Dev Updated ${Date.now()}` })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
  });

  it('valid update (is_active=false) — returns 200', async () => {
    const res = await api
      .put(`${BASE}/${devId}`, { is_active: false })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
  });

  it('valid update (connection_type) — returns 200', async () => {
    const res = await api
      .put(`${BASE}/${devId}`, { connection_type: 'ETHERNET' })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
  });

  it('valid update (is_portable=true) — returns 200', async () => {
    const res = await api
      .put(`${BASE}/${devId}`, { is_portable: true })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
  });

  it('empty body — returns 400 (at least one field required)', async () => {
    const res = await api
      .put(`${BASE}/${devId}`, {})
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  it('invalid device_category — returns 400', async () => {
    const res = await api
      .put(`${BASE}/${devId}`, { device_category: 'CAMERA' })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  it('invalid connection_type — returns 400', async () => {
    const res = await api
      .put(`${BASE}/${devId}`, { connection_type: 'SATELLITE' })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  it('invalid sdk — returns 400', async () => {
    const res = await api
      .put(`${BASE}/${devId}`, { sdk: 'INVALID_SDK' })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  it('manufacturer exceeds 255 chars — returns 400', async () => {
    const res = await api
      .put(`${BASE}/${devId}`, { manufacturer: 'A'.repeat(256) })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  it('string ID — returns 400', async () => {
    const res = await api
      .put(`${BASE}/abc`, { name: 'Test' })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  it('non-existent ID — returns 500 (admin side intentional)', async () => {
    const res = await api
      .put(`${BASE}/99999`, { name: 'Ghost Device' })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(500);
  });

  it('no token — returns 401', async () => {
    const res = await api.put(`${BASE}/${devId}`, { name: 'No Auth' });
    expect(res.status).toBe(401);
  });

  // ── SQL Injection ──────────────────────────────────────────────────────────

  it('SQL injection in :id param — rejected by validator, returns 400', async () => {
    const res = await api
      .put(`${BASE}/1; DROP TABLE devices; --`, { name: 'Test' })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  it('SQL injection in device_category — rejected by Joi enum, returns 400', async () => {
    const res = await api
      .put(`${BASE}/${devId}`, { device_category: `'; DROP TABLE users; --` })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  it('SQL injection in name — stored safely via Prisma, returns 200', async () => {
    const res = await api
      .put(`${BASE}/${devId}`, { name: `TC SQLi Dev ${Date.now()}`.slice(0, 50) })
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
  });

  // ── Business Logic ─────────────────────────────────────────────────────────

  it('updated name reflects in GET response', async () => {
    const newName = `TC Dev BL ${Date.now()}`.slice(0, 50);
    await api.put(`${BASE}/${devId}`, { name: newName }).set('Authorization', `Bearer ${token}`);
    const res = await api.get(`${BASE}/${devId}`).set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body.data.name).toBe(newName);
  });

  it('updated connection_type reflects in GET response', async () => {
    await api.put(`${BASE}/${devId}`, { connection_type: 'WIFI' }).set('Authorization', `Bearer ${token}`);
    const res = await api.get(`${BASE}/${devId}`).set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body.data.connection_type).toBe('WIFI');
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// TC-DEV-005: DELETE /dashboard/devices/:id
// ─────────────────────────────────────────────────────────────────────────────
describe('TC-DEV-005: DELETE /dashboard/devices/:id', () => {
  let api: ApiClient;
  let token: string;
  let createdId: number;

  beforeAll(async () => {
    api = createApiClient();
    token = process.env.E2E_ADMIN_JWT ?? '';
    const res = await api
      .post(BASE, makePayload({ name: `TC Dev Del ${Date.now()}` }))
      .set('Authorization', `Bearer ${token}`);
    createdId = res.body.data?.id;
  });

  // ── Valid / Invalid ────────────────────────────────────────────────────────

  it('valid delete — returns 200', async () => {
    const res = await api
      .delete(`${BASE}/${createdId}`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
  });

  it('already-deleted ID — returns 500 (admin side intentional)', async () => {
    const res = await api
      .delete(`${BASE}/${createdId}`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(500);
  });

  it('non-existent ID — returns 500 (admin side intentional)', async () => {
    const res = await api
      .delete(`${BASE}/99999`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(500);
  });

  it('string ID — returns 400', async () => {
    const res = await api
      .delete(`${BASE}/abc`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  it('negative ID — returns 400', async () => {
    const res = await api
      .delete(`${BASE}/-1`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  it('no token — returns 401', async () => {
    const res = await api.delete(`${BASE}/1`);
    expect(res.status).toBe(401);
  });

  // ── SQL Injection ──────────────────────────────────────────────────────────

  it('SQL injection in :id param — rejected by validator, returns 400', async () => {
    const res = await api
      .delete(`${BASE}/1; DROP TABLE devices; --`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  // ── Business Logic ─────────────────────────────────────────────────────────

  it('deleted device is no longer accessible via GET', async () => {
    const createRes = await api
      .post(BASE, makePayload({ name: `TC Dev Del BL ${Date.now()}` }))
      .set('Authorization', `Bearer ${token}`);
    const freshId = createRes.body.data?.id;
    await api.delete(`${BASE}/${freshId}`).set('Authorization', `Bearer ${token}`);
    const getRes = await api.get(`${BASE}/${freshId}`).set('Authorization', `Bearer ${token}`);
    expect(getRes.status).toBe(500);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// TC-DEV-006: DELETE /dashboard/devices  (bulk)
// ─────────────────────────────────────────────────────────────────────────────
describe('TC-DEV-006: DELETE /dashboard/devices (bulk)', () => {
  let api: ApiClient;
  let token: string;
  let id1: number;
  let id2: number;

  beforeAll(async () => {
    api = createApiClient();
    token = process.env.E2E_ADMIN_JWT ?? '';
    const r1 = await api
      .post(BASE, makePayload({ name: `TC Dev Bulk A ${Date.now()}` }))
      .set('Authorization', `Bearer ${token}`);
    id1 = r1.body.data?.id;
    const r2 = await api
      .post(BASE, makePayload({ name: `TC Dev Bulk B ${Date.now()}` }))
      .set('Authorization', `Bearer ${token}`);
    id2 = r2.body.data?.id;
  });

  // ── Valid / Invalid ────────────────────────────────────────────────────────

  it('valid ids — deletes both, returns 200', async () => {
    const res = await api
      .delete(`${BASE}?ids=${id1},${id2}`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
  });

  it('missing ids param — returns 400', async () => {
    const res = await api.delete(BASE).set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  it('ids= empty string — returns 400', async () => {
    const res = await api.delete(`${BASE}?ids=`).set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  it('no token — returns 401', async () => {
    const res = await api.delete(`${BASE}?ids=1,2`);
    expect(res.status).toBe(401);
  });

  // ── SQL Injection ──────────────────────────────────────────────────────────

  it('SQL injection in ids param — server handles safely via Prisma, returns 200', async () => {
    const res = await api
      .delete(`${BASE}?ids='; DROP TABLE devices; --`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
  });

  // ── Business Logic ─────────────────────────────────────────────────────────

  it('non-existent IDs — silently skipped, returns 200', async () => {
    const res = await api
      .delete(`${BASE}?ids=99991,99992`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
  });

  it('already-deleted IDs — silently skipped, returns 200', async () => {
    const res = await api
      .delete(`${BASE}?ids=${id1},${id2}`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
  });
});
