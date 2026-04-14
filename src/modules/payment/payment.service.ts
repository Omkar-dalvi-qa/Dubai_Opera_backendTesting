import { AppError } from '@/middleware/errorHandler';
import { getUpgConfig } from './payment.config';

type UpgJwtTokenResponse = {
  jwt_token: string;
};

type UpgInitiateResponse = {
  paymentUrl?: string;
  [k: string]: unknown;
};

type UpgPaymentStatusResponse = Record<string, unknown>;

async function fetchJsonWithTimeout(
  url: string,
  init: RequestInit,
  timeoutMs: number,
): Promise<{ status: number; headers: Headers; json: unknown }> {
  const controller = new AbortController();
  const t = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, { ...init, signal: controller.signal });
    const text = await res.text();
    let json: unknown = null;
    try {
      json = text ? JSON.parse(text) : null;
    } catch {
      json = { raw: text };
    }
    return { status: res.status, headers: res.headers, json };
  } catch (err: any) {
    if (err?.name === 'AbortError') {
      throw new AppError('Payment gateway timeout', 504);
    }
    throw err;
  } finally {
    clearTimeout(t);
  }
}

export class PaymentService {
  private upgHeaders(jwtToken?: string): Record<string, string> {
    const cfg = getUpgConfig();
    const h: Record<string, string> = {
      'Content-Type': 'application/json',
      'x-api-key': cfg.apiKey,
      AppKey: cfg.appKey,
    };
    if (cfg.language) h['Language'] = cfg.language;
    if (cfg.country) h['Country'] = cfg.country;
    if (cfg.browser) h['Browser'] = cfg.browser;
    if (cfg.clientIp) h['ClientIP'] = cfg.clientIp;
    if (cfg.device) h['Device'] = cfg.device;
    if (cfg.os) h['OS'] = cfg.os;
    if (cfg.osVersion) h['OSVersion'] = cfg.osVersion;
    if (cfg.appVersion) h['AppVersion'] = cfg.appVersion;
    if (jwtToken) h['jwt-token'] = jwtToken;
    return h;
  }

  async createJwtToken(): Promise<UpgJwtTokenResponse> {
    const cfg = getUpgConfig();
    const url = `${cfg.baseUrl.replace(/\/+$/, '')}/generate/jwt`;
    const { status, headers } = await fetchJsonWithTimeout(
      url,
      { method: 'POST', headers: this.upgHeaders() },
      10_000,
    );

    if (status < 200 || status >= 300) {
      throw new AppError('Failed to generate payment jwt-token', 502);
    }

    const token = headers.get('jwt-token') || headers.get('jwt-token'.toLowerCase());
    if (!token) {
      throw new AppError('Payment gateway did not return jwt-token header', 502);
    }

    return { jwt_token: token };
  }

  async initiatePayment(payload: Record<string, unknown>): Promise<UpgInitiateResponse> {
    const cfg = getUpgConfig();
    const url = `${cfg.baseUrl.replace(/\/+$/, '')}/paymentAPI/initiate`;

    const jwtToken =
      typeof payload['jwt_token'] === 'string' && String(payload['jwt_token']).trim() !== ''
        ? String(payload['jwt_token']).trim()
        : (await this.createJwtToken()).jwt_token;

    const { jwt_token: _dropToken, ...body } = payload;

    const { status, json } = await fetchJsonWithTimeout(
      url,
      { method: 'POST', headers: this.upgHeaders(jwtToken), body: JSON.stringify(body) },
      20_000,
    );

    if (status < 200 || status >= 300) {
      throw new AppError(
        typeof (json as any)?.message === 'string' && (json as any).message.trim()
          ? String((json as any).message)
          : 'Payment initiation failed',
        502,
      );
    }

    return json as UpgInitiateResponse;
  }

  async getPaymentStatus(payload: Record<string, unknown>): Promise<UpgPaymentStatusResponse> {
    const cfg = getUpgConfig();
    const url = `${cfg.baseUrl.replace(/\/+$/, '')}/paymentAPI/GetPaymentStatus`;

    const jwtToken =
      typeof payload['jwt_token'] === 'string' && String(payload['jwt_token']).trim() !== ''
        ? String(payload['jwt_token']).trim()
        : (await this.createJwtToken()).jwt_token;

    const { jwt_token: _dropToken, ...body } = payload;
    // Postman includes AppKey in body; if caller omitted, we default it here.
    if (body['AppKey'] == null) body['AppKey'] = getUpgConfig().appKey;

    const { status, json } = await fetchJsonWithTimeout(
      url,
      { method: 'POST', headers: this.upgHeaders(jwtToken), body: JSON.stringify(body) },
      20_000,
    );

    if (status < 200 || status >= 300) {
      throw new AppError(
        typeof (json as any)?.message === 'string' && (json as any).message.trim()
          ? String((json as any).message)
          : 'Failed to fetch payment status',
        502,
      );
    }

    return json as UpgPaymentStatusResponse;
  }
}

