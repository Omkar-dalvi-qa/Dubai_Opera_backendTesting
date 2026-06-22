import { prisma } from '@/config/prisma';
import { AppError } from '@/middleware/errorHandler';
import type { Request, Response } from 'express';
import { BookingService } from '@/modules/v1/pos/booking/booking.service';
import { payment_status, reservation_item_seat_status, reservation_status } from '@prisma/client';
import { emailService } from '@/utils/email.service';
import { generateUuidV7 } from '@/utils/entity-id';
import { createCipheriv, createHash, randomBytes } from 'crypto';
import { encryptUpgHash } from './upg-hash';
import {
  callbackQueryScalars,
  gatewayResponseScalars,
  logPayLaterInitiatedWide,
  logPaymentCallbackWide,
  logPaymentGatewayWideEvent,
  logPaymentGatewayWideFailure,
  logPaymentInitiatedWide,
  type PaymentLogContext,
} from './payment.logging';
// import { AuthenticatedRequest } from '@/middleware/authmiddleware';

type UpgJwtTokenResponse = {
  jwt_token: string;
};

type UpgInitiateResponse = {
  paymentUrl?: string;
  [k: string]: unknown;
};

type UpgRedirectInitiateResponse = {
  status: string;
  error: string;
  paymentUrl: string;
};

type UpgPaymentStatusResponse = Record<string, unknown>;

type UpgConfig = {
  baseUrl: string;
  apiKey: string;
  appKey: string;
  language?: string;
  country?: string;
  appVersion?: string;
  callback_url?: string;
  payment_type?: string;
  currency?: string;
};

const EVENT_BOOKING_PAYMENT_CAPTION = 'Event Booking Payment';

function resolveReservationEventPaymentTitle(
  items: Array<{
    private_session_display_name?: string | null;
    product?: { name: string | null; product_type?: string | null } | null;
  }>,
): string {
  const names: string[] = [];
  const seen = new Set<string>();
  for (const item of items) {
    const display = String(item.private_session_display_name ?? '').trim();
    const productName = String(item.product?.name ?? '').trim();
    const productType = String(item.product?.product_type ?? '').toUpperCase();
    const name = display || (productType === 'EVENT' ? productName : '') || productName;
    if (!name) continue;
    const key = name.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    names.push(name);
  }
  return names.length > 0 ? names.join(', ') : 'Booking Payment';
}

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

/** Reservation id embedded in UPG order id: `DO-{uuid}-...` or legacy `DO-{numeric}-...`. */
// function parseReservationIdFromUpgOrderId(orderId: string): string | null {
//   const raw = String(orderId).trim();
//   const uuidMatch = raw.match(
//     /^DO-?([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})/i,
//   );
//   if (uuidMatch?.[1]) return uuidMatch[1].toLowerCase();
//   const legacy = raw.match(/^DO-?(\d+)/i);
//   return legacy?.[1] ?? null;
// }

function roundMoneyPay(n: number): number {
  return Math.round(n * 100) / 100;
}

function isPosSplitUpgPendingMeta(meta: unknown): boolean {
  if (!meta || typeof meta !== 'object' || Array.isArray(meta)) return false;
  return (meta as Record<string, unknown>)['pos_split_upg_pending'] === true;
}

function isPosSplitPaymentMetaPay(meta: unknown): boolean {
  if (!meta || typeof meta !== 'object' || Array.isArray(meta)) return false;
  return (meta as Record<string, unknown>)['pos_split_payment'] === true;
}

const UPG_ADDON_ORDER_SUFFIX = '$addons';

function normalizeUpgCallbackOrderId(raw: string): string {
  let value = String(raw ?? '').trim();
  if (!value) return value;
  try {
    value = decodeURIComponent(value);
  } catch {
    // keep raw value when not URI-encoded
  }
  return value.trim();
}

export function isUpgAddonCallbackOrderId(orderId: string): boolean {
  return normalizeUpgCallbackOrderId(orderId).toLowerCase().endsWith(UPG_ADDON_ORDER_SUFFIX);
}

function parseUpgCallbackOrderId(orderId: string): { reservationId: string; isAddons: boolean } {
  const trimmed = normalizeUpgCallbackOrderId(orderId);
  if (isUpgAddonCallbackOrderId(trimmed)) {
    return {
      reservationId: trimmed.slice(0, trimmed.length - UPG_ADDON_ORDER_SUFFIX.length),
      isAddons: true,
    };
  }
  return { reservationId: trimmed, isAddons: false };
}

function getStoredUpgOrderId(transaction: { request: unknown }): string {
  const req = (transaction.request as { request?: { order_id?: unknown } } | null)?.request;
  return req ? String(req.order_id ?? '').trim() : '';
}

function isPostCheckoutAddonUpgPendingMeta(meta: unknown): boolean {
  if (!meta || typeof meta !== 'object' || Array.isArray(meta)) return false;
  return (meta as Record<string, unknown>)['post_checkout_addon_upg_pending'] === true;
}

import type { PostCheckoutAddonLine } from '@/modules/v1/pos/booking/booking.types';

type PostCheckoutAddonUpgItem = PostCheckoutAddonLine;

// function amountStringFromUpgGetPaymentStatus(json: Record<string, unknown>): string {
//   const pd = json['paymentDetails'];
//   if (pd && typeof pd === 'object' && pd !== null) {
//     const o = pd as Record<string, unknown>;
//     const a = o['amount'] ?? o['Amount'];
//     if (typeof a === 'string' && a.trim() !== '') return a.trim();
//   }
//   const auth = json['authorizedAmount'] ?? json['AuthorizedAmount'];
//   if (typeof auth === 'string' && auth.trim() !== '') return auth.trim();
//   return '';
// }

// function isUpgGetPaymentStatusSuccess(json: Record<string, unknown>): boolean {
//   const ps = json['paymentStatus'] ?? json['PaymentStatus'];
//   if (typeof ps !== 'string') return false;
//   return ps.trim().toLowerCase() === 'success';
// }

export class PaymentService {
  private readonly bookingService = new BookingService();

  private createOrderId(reservationId: string): string {
    const environment = String(process.env['NODE_ENV'] ?? 'dev')
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9]/g, '')
      .slice(0, 8);
    const ts = Date.now().toString(36);
    const nonce = randomBytes(3).toString('hex');
    return `DO-${reservationId}-${environment}-${ts}-${nonce}`;
  }

  private getPayLaterFrontendUrl(
    reservationId: string,
    query?: { link_status?: string; message?: string; token?: string },
  ): string {
    const frontendBaseUrl = String(process.env['WEBSITE_URL'] ?? '').trim();
    if (!frontendBaseUrl) {
      throw new AppError('WEBSITE_URL is required for pay later flow', 500);
    }
    const base = frontendBaseUrl.replace(/\/+$/, '');
    const url = new URL(`${base}/en/paylater/${reservationId}`);
    if (query?.link_status) {
      url.searchParams.set('link_status', query.link_status);
    }
    if (query?.message) {
      url.searchParams.set('message', query.message);
    }
    if (query?.token) {
      url.searchParams.set('token', query.token);
    }
    return url.toString();
  }

  private getPayLaterSharedKey(): string {
    const key = String(process.env['PAY_LATER_SHARED_KEY'] ?? '').trim();
    if (!key) {
      throw new AppError('PAY_LATER_SHARED_KEY is required for pay later flow', 500);
    }
    return key;
  }

  private toBase64Url(buf: Buffer): string {
    return buf.toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
  }

  private encryptPayLaterToken(payload: { reservation_id: string; exp: number }): string {
    const sharedKey = this.getPayLaterSharedKey();
    const key = createHash('sha256').update(sharedKey, 'utf8').digest();
    const iv = randomBytes(12);
    const cipher = createCipheriv('aes-256-gcm', key, iv);
    const encrypted = Buffer.concat([
      cipher.update(JSON.stringify(payload), 'utf8'),
      cipher.final(),
    ]);
    const authTag = cipher.getAuthTag();
    return `${this.toBase64Url(iv)}.${this.toBase64Url(encrypted)}.${this.toBase64Url(authTag)}`;
  }

  private getUpgConfigFromEnv(): UpgConfig {
    const baseUrl = String(process.env['UPG_BASE_URL'] ?? '').trim();
    const apiKey = String(process.env['UPG_API_KEY'] ?? '').trim();
    const appKey = String(process.env['UPG_APP_KEY'] ?? '').trim();

    if (!baseUrl) throw new AppError('UPG_BASE_URL is required', 500);
    if (!apiKey) throw new AppError('UPG_API_KEY is required', 500);
    if (!appKey) throw new AppError('UPG_APP_KEY is required', 500);
    return {
      baseUrl,
      apiKey,
      appKey,
      language: String(process.env['UPG_LANGUAGE'] ?? '').trim() || undefined,
      country: String(process.env['UPG_COUNTRY'] ?? '').trim() || undefined,
      appVersion: String(process.env['UPG_APP_VERSION'] ?? '').trim() || undefined,
      callback_url: String(process.env['UPG_CALLBACK_URL'] ?? '').trim() || undefined,
      payment_type: String(process.env['UPG_PAYMENT_TYPE'] ?? '').trim() || undefined,
      currency: String(process.env['UPG_CURRENCY'] ?? '').trim() || 'AED',
    };
  }

  private buildPayLaterEmailHtml(args: {
    customerName: string;
    orderId: string;
    amount: string;
    currency: string;
    paymentUrl: string;
  }): string {
    return `
      <!DOCTYPE html>
      <html>
        <head>
          <meta charset="utf-8">
          <meta name="viewport" content="width=device-width, initial-scale=1.0">
          <title>Complete Your Payment</title>
        </head>
        <body style="font-family: Arial, sans-serif; line-height: 1.6; color: #333; max-width: 640px; margin: 0 auto; padding: 20px;">
          <div style="background-color: #f7f7f7; border-radius: 8px; padding: 24px;">
            <h2 style="margin: 0 0 12px;">Complete Your Payment</h2>
            <p style="margin: 0 0 16px;">Hi ${args.customerName || 'Customer'},</p>
            <p style="margin: 0 0 10px;">Your reservation is ready. Use the link below to complete payment.</p>
            <p style="margin: 0 0 6px;"><strong>Order ID:</strong> ${args.orderId}</p>
            <p style="margin: 0 0 16px;"><strong>Amount:</strong> ${args.currency} ${args.amount}</p>
            <div style="margin: 20px 0; text-align: center;">
              <a href="${args.paymentUrl}" style="display: inline-block; background: #6f42c1; color: #fff; text-decoration: none; padding: 12px 24px; border-radius: 6px; font-weight: 600;">Pay Now</a>
            </div>
          </div>
        </body>
      </html>
    `;
  }

  private async upgHeaders(cfg: UpgConfig, jwtToken?: string): Promise<Record<string, string>> {
    const h: Record<string, string> = {
      'Content-Type': 'application/json',
      'x-api-key': cfg.apiKey,
      AppKey: cfg.appKey,
    };
    if (cfg.language) h['Language'] = cfg.language;
    if (cfg.country) h['Country'] = cfg.country;
    if (cfg.appVersion) h['AppVersion'] = cfg.appVersion;
    if (jwtToken) h['jwt-token'] = jwtToken;
    return h;
  }

  private buildRedirectHeaders(
    cfg: UpgConfig,
    jwtToken: string,
    meta: Record<string, unknown>,
  ): Record<string, string> {
    return {
      'Content-Type': 'application/json',
      'x-api-key': cfg.apiKey,
      AppKey: cfg.appKey,
      'jwt-token': jwtToken,
      Language: String(meta['language'] ?? cfg.language ?? 'EN').trim(),
      Country: String(meta['country'] ?? cfg.country ?? 'AE').trim(),
      Browser: String(meta['browser'] ?? process.env['UPG_BROWSER'] ?? 'Chrome').trim(),
      ClientIP: String(meta['client_ip'] ?? process.env['UPG_CLIENT_IP'] ?? '127.0.0.1').trim(),
      Device: String(meta['device'] ?? process.env['UPG_DEVICE'] ?? 'Apple').trim(),
      OS: String(meta['os'] ?? process.env['UPG_OS'] ?? 'iOS').trim(),
      OSVersion: String(meta['os_version'] ?? process.env['UPG_OS_VERSION'] ?? '15').trim(),
      AppVersion: String(meta['app_version'] ?? cfg.appVersion ?? '6.1.1').trim(),
    };
  }

  private buildUpgCallbackUrls(args: {
    channel: string;
    reservationId: string;
    splitLeg: number | null;
    cfg: UpgConfig;
  }): { CallbackURL: string; SuccessURL: string; FailureURL: string } {
    const callbackUrl = String(args.cfg.callback_url ?? '').trim();
    if (!callbackUrl) {
      throw new AppError('CallbackURL is required', 400);
    }

    const channel = args.channel.trim().toLowerCase();
    let successUrl = '';
    let failureUrl = '';

    if (channel === 'web') {
      const websiteBaseUrl = String(process.env['WEBSITE_URL'] ?? '').trim();
      if (!websiteBaseUrl) {
        throw new AppError('WEBSITE_URL is required for web channel', 400);
      }
      const base = websiteBaseUrl.replace(/\/+$/, '');
      successUrl = `${base}/en/booking/confirmation?transactionId=`;
      failureUrl = `${base}/en/booking/booking-failed`;
    } else if (channel === 'pos') {
      const posUrl = String(process.env['FRONTEND_URL'] ?? '').trim();
      if (!posUrl) {
        throw new AppError('FRONTEND_URL is required for pos channel', 400);
      }
      const posBase = posUrl.replace(/\/+$/, '');
      if (args.splitLeg != null) {
        successUrl = `${posBase}/pos?is_split_payment=true&to_open_reservation_id=${args.reservationId}`;
        failureUrl = `${posBase}/pos/fail`;
      } else {
        successUrl = `${posBase}/pos/success`;
        failureUrl = `${posBase}/pos/fail`;
      }
    } else {
      throw new AppError('channel must be either pos or web', 400);
    }

    return { CallbackURL: callbackUrl, SuccessURL: successUrl, FailureURL: failureUrl };
  }

  private buildRedirectInitiateBody(
    payload: Record<string, unknown>,
    cfg: UpgConfig,
  ): Record<string, unknown> {
    const totalAmount = String(payload['total_amount'] ?? '').trim();
    const paymentTitle = String(payload['payment_title'] ?? 'Booking Payment').trim();
    const paymentDescription = String(payload['payment_description'] ?? 'Booking').trim();

    let paymentSummary = payload['payment_summary'];
    if (!Array.isArray(paymentSummary) || paymentSummary.length === 0) {
      paymentSummary = [
        {
          title: paymentTitle,
          caption: EVENT_BOOKING_PAYMENT_CAPTION,
          description: paymentDescription,
          amount: totalAmount,
          image_url: '',
        },
      ];
    }

    const customerIdentifier = String(payload['customer_identifier'] ?? '').trim();
    const providedUpgHash = String(payload['upg_hash'] ?? '').trim();

    const body: Record<string, unknown> = {
      order_id: payload['order_id'],
      payment_type: payload['payment_type'] || 'DUBAI OPERA',
      total_amount: totalAmount,
      currency: String(payload['currency'] ?? cfg.currency ?? 'AED').trim(),
      payment_title: paymentTitle,
      payment_description: paymentDescription,
      payment_summary: paymentSummary,
    };

    const callbackUrl = String(payload['CallbackURL'] ?? cfg.callback_url ?? '').trim();
    if (callbackUrl) {
      body['callback_url'] = callbackUrl;
      body['CallbackURL'] = callbackUrl;
    }

    const successUrl = String(payload['SuccessURL'] ?? '').trim();
    if (successUrl) {
      body['SuccessURL'] = successUrl;
    }

    const failureUrl = String(payload['FailureURL'] ?? '').trim();
    if (failureUrl) {
      body['FailureURL'] = failureUrl;
    }

    if (customerIdentifier) {
      body['customer_identifier'] = customerIdentifier;
    }

    const channel = String(payload['channel'] ?? '').trim();
    if (channel) {
      body['channel'] = channel;
    }

    const customerDetails = payload['customer_details'];
    if (customerDetails != null && String(customerDetails).trim() !== '') {
      body['customer_details'] = customerDetails;
    }

    if (!providedUpgHash) {
      body['upg_hash'] = encryptUpgHash({
        appKey: cfg.appKey,
        orderId: String(body['order_id'] ?? ''),
        totalAmount: String(body['total_amount'] ?? ''),
        paymentType: String(body['payment_type'] ?? ''),
      });
    } else {
      body['upg_hash'] = providedUpgHash;
    }

    return body;
  }

  private buildPciInitiatePayload(args: {
    order_id: string;
    total_amount: string;
    payment_type: string;
    customer_identifier: string;
    encrypted_card: string;
    CallbackURL: string;
    SuccessURL: string;
    FailureURL: string;
    channel: string;
  }): Record<string, unknown> {
    return {
      order_id: args.order_id,
      total_amount: args.total_amount,
      UUId: null,
      payment_type: args.payment_type,
      payment_data: [
        {
          type: 'CARD',
          data: args.encrypted_card,
        },
      ],
      otp: null,
      otp_reference: null,
      Header: null,
      PreviousOrder_id: null,
      TokenId: null,
      customer_identifier: args.customer_identifier,
      other_parameters: null,
      CallbackURL: args.CallbackURL,
      ApprovalCode: '',
      PaymentDetails: null,
      SuccessURL: args.SuccessURL,
      FailureURL: args.FailureURL,
      channel: args.channel,
    };
  }

  async createJwtToken(): Promise<UpgJwtTokenResponse> {
    const cfg = this.getUpgConfigFromEnv();
    const operation = 'createJwtToken';
    const url = `${cfg.baseUrl}/generate/jwt`;
    const gatewayCtx: PaymentLogContext = { operation };
    const started = Date.now();

    try {
      const { status, headers } = await fetchJsonWithTimeout(
        url,
        { method: 'POST', headers: await this.upgHeaders(cfg) },
        10_000,
      );

      const jwtReceived = headers.has('jwt-token');
      logPaymentGatewayWideEvent(gatewayCtx, {
        event: 'payment.gateway.jwt',
        url,
        method: 'POST',
        durationMs: Date.now() - started,
        httpStatus: status,
        status: status >= 200 && status < 300 && jwtReceived ? 'success' : 'failed',
        scalars: { jwt_received: jwtReceived },
      });

      if (status < 200 || status >= 300) {
        throw new AppError('Failed to generate payment jwt-token', 502);
      }

      const token = headers.get('jwt-token') || headers.get('jwt-token'.toLowerCase());
      if (!token) {
        throw new AppError('Payment gateway did not return jwt-token header', 502);
      }

      return { jwt_token: token };
    } catch (error) {
      logPaymentGatewayWideFailure(
        gatewayCtx,
        {
          event: 'payment.gateway.jwt',
          url,
          method: 'POST',
          durationMs: Date.now() - started,
        },
        error,
      );
      throw error;
    }
  }

  async initiatePayment(payload: Record<string, unknown>): Promise<UpgInitiateResponse> {
    const cfg = this.getUpgConfigFromEnv();
    const url = `${cfg.baseUrl}/paymentAPI/initiate`;
    const orderId =
      typeof payload['order_id'] === 'string' ? String(payload['order_id']).trim() : undefined;
    const gatewayCtx: PaymentLogContext = { operation: 'initiatePayment', orderId };
    const started = Date.now();

    const jwtToken =
      typeof payload['jwt_token'] === 'string' && String(payload['jwt_token']).trim() !== ''
        ? String(payload['jwt_token']).trim()
        : (await this.createJwtToken()).jwt_token;

    const { jwt_token: _dropToken, ...body } = payload;

    try {
      const { status, json } = await fetchJsonWithTimeout(
        url,
        { method: 'POST', headers: await this.upgHeaders(cfg, jwtToken), body: JSON.stringify(body) },
        20_000,
      );

      const ok = status >= 200 && status < 300;
      logPaymentGatewayWideEvent(gatewayCtx, {
        event: 'payment.gateway.initiate',
        url,
        method: 'POST',
        durationMs: Date.now() - started,
        httpStatus: status,
        status: ok ? 'success' : 'failed',
        scalars: {
          payment_flow: 'pci',
          ...gatewayResponseScalars(json),
        },
      });

      if (!ok) {
        throw new AppError(
          typeof (json as any)?.message === 'string' && (json as any).message.trim()
            ? String((json as any).message)
            : 'Payment initiation failed',
          502,
        );
      }

      return json as UpgInitiateResponse;
    } catch (error) {
      if (!(error instanceof AppError)) {
        logPaymentGatewayWideFailure(
          gatewayCtx,
          {
            event: 'payment.gateway.initiate',
            url,
            method: 'POST',
            durationMs: Date.now() - started,
            scalars: { payment_flow: 'pci' },
          },
          error,
        );
      }
      throw error;
    }
  }

  async initiateRedirectPayment(
    payload: Record<string, unknown>,
  ): Promise<UpgRedirectInitiateResponse & { auth_url?: string }> {
    const cfg = this.getUpgConfigFromEnv();
    const url = `${cfg.baseUrl.replace(/\/+$/, '')}/payment/initiate`;
    const orderId =
      typeof payload['order_id'] === 'string' ? String(payload['order_id']).trim() : undefined;
    const gatewayCtx: PaymentLogContext = { operation: 'initiateRedirectPayment', orderId };
    const started = Date.now();

    const jwtToken = String(payload['jwt_token'] ?? '').trim();
    if (!jwtToken) {
      throw new AppError('jwt_token is required', 400);
    }

    const body = this.buildRedirectInitiateBody(payload, cfg);

    try {
      const { status, json } = await fetchJsonWithTimeout(
        url,
        {
          method: 'POST',
          headers: this.buildRedirectHeaders(cfg, jwtToken, payload),
          body: JSON.stringify(body),
        },
        20_000,
      );

      const parsed = (json ?? {}) as UpgRedirectInitiateResponse;
      const providerOk = String(parsed.status ?? '').toUpperCase() === 'SUCCESS';
      const ok = status >= 200 && status < 300 && providerOk;

      logPaymentGatewayWideEvent(gatewayCtx, {
        event: 'payment.gateway.initiate_redirect',
        url,
        method: 'POST',
        durationMs: Date.now() - started,
        httpStatus: status,
        status: ok ? 'success' : 'failed',
        scalars: {
          payment_flow: 'redirect',
          ...gatewayResponseScalars(json),
        },
      });

      if (!ok) {
        throw new AppError(
          String(parsed.error ?? '').trim() || 'Payment redirect initiation failed',
          502,
        );
      }

      if (!parsed.paymentUrl?.trim()) {
        throw new AppError('Payment gateway did not return paymentUrl', 400);
      }

      return { ...parsed, auth_url: parsed.paymentUrl };
    } catch (error) {
      if (!(error instanceof AppError)) {
        logPaymentGatewayWideFailure(
          gatewayCtx,
          {
            event: 'payment.gateway.initiate_redirect',
            url,
            method: 'POST',
            durationMs: Date.now() - started,
            scalars: { payment_flow: 'redirect' },
          },
          error,
        );
      }
      throw error;
    }
  }

  async getPaymentStatus(payload: Record<string, unknown>): Promise<UpgPaymentStatusResponse> {
    const cfg = this.getUpgConfigFromEnv();
    const url = `${cfg.baseUrl.replace(/\/+$/, '')}/paymentAPI/GetPaymentStatus`;
    const orderId =
      typeof payload['OrderId'] === 'string'
        ? String(payload['OrderId']).trim()
        : typeof payload['order_id'] === 'string'
          ? String(payload['order_id']).trim()
          : undefined;
    const gatewayCtx: PaymentLogContext = { operation: 'getPaymentStatus', orderId };
    const started = Date.now();

    const jwtToken =
      typeof payload['jwt_token'] === 'string' && String(payload['jwt_token']).trim() !== ''
        ? String(payload['jwt_token']).trim()
        : (await this.createJwtToken()).jwt_token;

    const { jwt_token: _dropToken, ...body } = payload;
    if (body['AppKey'] == null) body['AppKey'] = cfg.appKey;

    try {
      const { status, json } = await fetchJsonWithTimeout(
        url,
        { method: 'POST', headers: await this.upgHeaders(cfg, jwtToken), body: JSON.stringify(body) },
        20_000,
      );

      const ok = status >= 200 && status < 300;
      logPaymentGatewayWideEvent(gatewayCtx, {
        event: 'payment.gateway.status',
        url,
        method: 'POST',
        durationMs: Date.now() - started,
        httpStatus: status,
        status: ok ? 'success' : 'failed',
        scalars: gatewayResponseScalars(json),
      });

      if (!ok) {
        throw new AppError(
          typeof (json as any)?.message === 'string' && (json as any).message.trim()
            ? String((json as any).message)
            : 'Failed to fetch payment status',
          502,
        );
      }

      return json as UpgPaymentStatusResponse;
    } catch (error) {
      if (!(error instanceof AppError)) {
        logPaymentGatewayWideFailure(
          gatewayCtx,
          {
            event: 'payment.gateway.status',
            url,
            method: 'POST',
            durationMs: Date.now() - started,
          },
          error,
        );
      }
      throw error;
    }
  }

  /** Calls UPG GetPaymentStatus up to `attempts` times with backoff on errors. */
  private async getPaymentStatusWithRetries(
    orderId: string,
    jwt_token: string,
    appKey: string,
    attempts = 5,
  ): Promise<UpgPaymentStatusResponse | null> {
    const trimmed = orderId.trim();
    if (!trimmed) return null;
    for (let i = 0; i < attempts; i++) {
      try {
        return await this.getPaymentStatus({ OrderId: trimmed, jwt_token, AppKey: appKey });
      } catch {
        if (i < attempts - 1) {
          await new Promise(r => setTimeout(r, 300 * (i + 1)));
        }
      }
    }
    return null;
  }

  /**
   * Reservation-based payment initiation.
   * - Validates reservation exists
   * - Step 1: create token
   * - Step 2: initiate payment with payload matching `initiateUpgPaymentBodySchema`
   */
  async upgPaymentForReservation(
    _req: Request,
    reservationId: string,
    body: {
      emaar_customer_id?: string;
      customer_name?: string;
      email?: string;
      phone?: string;
      payment_mode_id: number;
      user_id: number;
      encrypted_card?: string;
      channel?: 'pos' | 'web';
      /** When set, charge this amount (split leg) and return to POS split flow after gateway success. */
      split_leg_amount?: number;
      receiver_notes?: string;
      payment_notes?: string;
      sale_notes?: string;
      staff_notes?: string;
      currency_id?: number | null;
    },
  ): Promise<Record<string, unknown>> {
    try {
    const reservation = await prisma.reservation.findFirst({
      where: { id: reservationId, is_deleted: false, is_active: true },
      select: {
        id: true,
        customer_name: true,
        email: true,
        phone: true,
        terminal_id: true,
        partner_id: true,
        sub_total: true,
        tax_amount: true,
        discount_amount: true,
        grand_total: true,
        is_pay_later: true,
        expires_at: true,
        reservation_items: {
          where: { is_deleted: false, is_active: true },
          select: {
            private_session_display_name: true,
            product: {
              select: {
                name: true,
                product_type: true,
              },
            },
          },
        },
      },
    });
    if (!reservation) {
      throw new AppError('Reservation not found', 404);
    }
    if (
      reservation.is_pay_later &&
      reservation.expires_at &&
      new Date(reservation.expires_at).getTime() < Date.now()
    ) {
      throw new AppError('Link expired', 410);
    }

    const cfg = this.getUpgConfigFromEnv();

    const payment_type = cfg.payment_type;
    if (!payment_type) {
      throw new AppError('UPG_PAYMENT_TYPE is required', 400);
    }
    const channel = String(body?.channel ?? '')
      .trim()
      .toLowerCase();
    if (!channel) {
      throw new AppError('channel is required', 400);
    }
    if (channel !== 'pos' && channel !== 'web') {
      throw new AppError('channel must be either pos or web', 400);
    }

    const splitLegRaw = body?.split_leg_amount;
    const splitLeg =
      splitLegRaw != null &&
      String(splitLegRaw).trim() !== '' &&
      Number.isFinite(Number(splitLegRaw)) &&
      Number(splitLegRaw) > 0
        ? roundMoneyPay(Number(splitLegRaw))
        : null;

    if (splitLeg != null && channel !== 'pos') {
      throw new AppError('Split card payments are only supported for the POS channel', 400);
    }

    if (splitLeg != null) {
      const resGrandCap = roundMoneyPay(Number(reservation.grand_total ?? 0));
      if (splitLeg > resGrandCap + 0.02) {
        throw new AppError('Split leg amount cannot exceed reservation grand total', 400);
      }
      const paidRows = await prisma.transaction_master.findMany({
        where: {
          reservation_id: reservationId,
          is_deleted: false,
          is_active: true,
          payment_status: payment_status.PAID,
        },
        select: { grand_total: true, meta: true },
      });
      const paidSplits = paidRows
        .filter(r => isPosSplitPaymentMetaPay(r.meta))
        .reduce((s, r) => s + Number(r.grand_total ?? 0), 0);
      const remaining = roundMoneyPay(resGrandCap - paidSplits);
      if (splitLeg > remaining + 0.02) {
        throw new AppError(
          `Split leg exceeds remaining balance (remaining ${remaining.toFixed(2)})`,
          400,
        );
      }
    }

    const order_id = reservationId;
    const total_amount =
      splitLeg != null ? splitLeg.toFixed(2) : Number(reservation.grand_total ?? 0).toFixed(2);
    const dbEmail = String((reservation as any)?.email ?? '').trim();
    const dbPhone = String((reservation as any)?.phone ?? '').trim();
    const dbName = String((reservation as any)?.customer_name ?? '').trim();

    const email = dbEmail || String(body?.email ?? '').trim();
    const phone = dbPhone || String(body?.phone ?? '').trim();
    const customer_name = dbName || String(body?.customer_name ?? '').trim();

    const reservationUpdateData: Record<string, unknown> = {};
    if (!dbName && customer_name) reservationUpdateData['customer_name'] = customer_name;
    if (!dbEmail && email) reservationUpdateData['email'] = email;
    if (!dbPhone && phone) reservationUpdateData['phone'] = phone;
    if (Object.keys(reservationUpdateData).length > 0) {
      await prisma.reservation.update({
        where: { id: reservationId },
        data: reservationUpdateData,
      });
    }

    const customer_identifier = email;
    if (!customer_identifier) {
      throw new AppError('Missing email (customer_identifier)', 400);
    }

    const { CallbackURL, SuccessURL, FailureURL } = this.buildUpgCallbackUrls({
      channel,
      reservationId,
      splitLeg,
      cfg,
    });

    const eventPaymentTitle = resolveReservationEventPaymentTitle(
      reservation.reservation_items ?? [],
    );

    const redirectPayload: Record<string, unknown> = {
      order_id,
      payment_type,
      total_amount,
      currency: cfg.currency ?? 'AED',
      customer_identifier,
      CallbackURL,
      SuccessURL,
      FailureURL,
      payment_title: eventPaymentTitle,
      payment_description: `Reservation ${reservationId}`,
      payment_summary: [
        {
          title: eventPaymentTitle,
          caption: EVENT_BOOKING_PAYMENT_CAPTION,
          description: `Reservation ${reservationId}`,
          amount: total_amount,
          image_url: '',
        },
      ],
      channel,
    };

    const encryptedCard = String(body?.encrypted_card ?? '').trim();
    const paymentFlowStarted = Date.now();

    const { jwt_token } = await this.createJwtToken();

    let payload: Record<string, unknown>;
    let resp: UpgInitiateResponse | (UpgRedirectInitiateResponse & { auth_url?: string });

    if (encryptedCard) {
      payload = this.buildPciInitiatePayload({
        order_id,
        total_amount,
        payment_type,
        customer_identifier,
        encrypted_card: encryptedCard,
        CallbackURL,
        SuccessURL,
        FailureURL,
        channel,
      });
      resp = await this.initiatePayment({ ...payload, jwt_token });
    } else {
      payload = redirectPayload;
      resp = await this.initiateRedirectPayment({ ...payload, jwt_token });
    }

    let customerId: string | null = null;
    const customerWhere =
      email && phone
        ? {
            OR: [{ email }, { phone }],
            is_deleted: false,
            is_active: true,
          }
        : email
          ? { email, is_deleted: false, is_active: true }
          : phone
            ? { phone, is_deleted: false, is_active: true }
            : null;
    if (customerWhere) {
      const existingCustomer = await prisma.customer.findFirst({
        where: customerWhere as any,
      });
      if (!existingCustomer) {
        const created = await prisma.customer.create({
          data: {
            id: generateUuidV7(),
            email: email || null,
            phone: phone || null,
            name: customer_name || '',
          },
        });
        customerId = created.id;
      } else {
        customerId = existingCustomer.id;
      }
    }

    const resGrandNum = Number(reservation.grand_total ?? 0);
    const ratio =
      splitLeg != null && resGrandNum > 0 ? splitLeg / resGrandNum : splitLeg != null ? 1 : 1;
    const lineSub =
      splitLeg != null
        ? roundMoneyPay(Number(reservation.sub_total ?? 0) * ratio)
        : Number(reservation.sub_total ?? 0);
    const lineTax =
      splitLeg != null
        ? roundMoneyPay(Number(reservation.tax_amount ?? 0) * ratio)
        : Number(reservation.tax_amount ?? 0);
    const lineDisc =
      splitLeg != null
        ? roundMoneyPay(Number(reservation.discount_amount ?? 0) * ratio)
        : Number(reservation.discount_amount ?? 0);
    const lineGrand = splitLeg != null ? splitLeg : Number(reservation.grand_total ?? 0);

    await prisma.$transaction(async tx => {
      await this.bookingService.assertCheckoutSeatsAvailable(tx, reservationId);
    });

    await prisma.transaction_master.create({
      data: {
        reservation_id: reservationId,
        user_id: body?.user_id,
        customer_id: body?.emaar_customer_id ? body?.emaar_customer_id : customerId,
        payment_mode_id: body?.payment_mode_id,
        terminal_id: reservation.terminal_id,
        partner_id: reservation.partner_id,
        currency_id:
          body.currency_id != null && Number(body.currency_id) > 0
            ? Number(body.currency_id)
            : undefined,
        sub_total: lineSub,
        tax_amount: lineTax,
        discount_amount: lineDisc,
        grand_total: lineGrand,
        payment_date: new Date(),
        payment_notes: splitLeg != null ? String(body.payment_notes ?? '').trim() || null : null,
        receiver_notes: splitLeg != null ? String(body.receiver_notes ?? '').trim() || null : null,
        sale_notes: splitLeg != null ? String(body.sale_notes ?? '').trim() || null : null,
        staff_notes: splitLeg != null ? String(body.staff_notes ?? '').trim() || null : null,
        payment_status: payment_status.INITIATED,
        meta: (splitLeg != null
          ? {
              pos_split_upg_pending: true,
              split_amount: splitLeg,
              pg: { order_id, status: payment_status.INITIATED, raw: resp },
            }
          : { pg: { order_id, status: payment_status.INITIATED, raw: resp } }) as any,
        request: {
          request: payload as any,
          jwt_token: jwt_token,
        } as any,
      },
    });
    logPaymentInitiatedWide(
      { operation: 'upgPaymentForReservation', orderId: order_id, reservationId },
      {
        amount_cents: Math.round(Number(total_amount) * 100),
        currency: cfg.currency ?? 'AED',
        payment_method: encryptedCard ? 'card' : 'redirect',
        channel,
        duration_ms: Date.now() - paymentFlowStarted,
        split_payment: splitLeg != null,
      },
    );
    return { ...resp, order_id, customer_name, email, phone };
    } catch (error) {
      logPaymentCallbackWide(
        { operation: 'upgPaymentForReservation', orderId: reservationId, reservationId },
        {
          status: 'failed',
          error_type: error instanceof Error ? error.name : 'Error',
          error_message: error instanceof Error ? error.message : String(error),
        },
        error,
      );
      throw error;
    }
  }

  /**
   * Post-checkout add-on UPG payment.
   * Uses the same callback URLs as reservation payment; gateway order_id is `{reservationId}$addons`.
   */
  async upgPaymentForAddons(
    _req: Request,
    reservationId: string,
    body: {
      customer_name?: string;
      email?: string;
      phone?: string;
      payment_mode_id?: number;
      user_id: number;
      encrypted_card?: string;
      channel?: 'pos' | 'web';
      currency_id?: number | null;
    },
  ): Promise<Record<string, unknown>> {
    try {
    const addonItems =
      await this.bookingService.buildPostCheckoutAddonItemsFromReservation(reservationId);
    if (!addonItems.length) {
      throw new AppError(
        'No add-ons found on this reservation. Reserve add-ons before initiating payment.',
        400,
      );
    }

    const reservation = await prisma.reservation.findFirst({
      where: { id: reservationId, is_deleted: false },
      select: {
        id: true,
        order_number: true,
        customer_name: true,
        email: true,
        phone: true,
        terminal_id: true,
        partner_id: true,
        sub_total: true,
        tax_amount: true,
        discount_amount: true,
        grand_total: true,
        reservation_items: {
          where: { is_deleted: false, is_active: true },
          select: {
            private_session_display_name: true,
            product: {
              select: {
                name: true,
                product_type: true,
              },
            },
          },
        },
      },
    });
    if (!reservation) {
      throw new AppError('Reservation not found', 404);
    }

    const paidTxn = await prisma.transaction_master.findFirst({
      where: {
        reservation_id: reservationId,
        is_deleted: false,
        is_active: true,
        payment_status: payment_status.PAID,
      },
      orderBy: { id: 'desc' },
      select: { id: true, payment_mode_id: true },
    });
    if (!paidTxn) {
      throw new AppError('Only paid orders support add-on payment', 400);
    }

    const paymentModeId = Number(body?.payment_mode_id ?? paidTxn.payment_mode_id ?? 0);

    const paidRows = await prisma.transaction_master.findMany({
      where: {
        reservation_id: reservationId,
        is_deleted: false,
        is_active: true,
        payment_status: payment_status.PAID,
      },
      select: { grand_total: true, sub_total: true, tax_amount: true },
    });
    const paidSubTotal = roundMoneyPay(
      paidRows.reduce((sum, row) => sum + Number(row.sub_total ?? 0), 0),
    );
    const paidTaxAmount = roundMoneyPay(
      paidRows.reduce((sum, row) => sum + Number(row.tax_amount ?? 0), 0),
    );
    const paidGrand = roundMoneyPay(
      paidRows.reduce((sum, row) => sum + Number(row.grand_total ?? 0), 0),
    );
    const amountDue = roundMoneyPay(Math.max(Number(reservation.grand_total ?? 0) - paidGrand, 0));
    if (amountDue <= 0) {
      throw new AppError('No payment is due for add-ons on this reservation', 400);
    }

    const cfg = this.getUpgConfigFromEnv();
    const payment_type = cfg.payment_type;
    if (!payment_type) {
      throw new AppError('UPG_PAYMENT_TYPE is required', 400);
    }

    const channel = String(body?.channel ?? '')
      .trim()
      .toLowerCase();
    if (!channel) {
      throw new AppError('channel is required', 400);
    }
    if (channel !== 'pos' && channel !== 'web') {
      throw new AppError('channel must be either pos or web', 400);
    }

    const order_id = `${reservationId}${UPG_ADDON_ORDER_SUFFIX}`;
    const total_amount = amountDue.toFixed(2);

    const dbEmail = String(reservation.email ?? '').trim();
    const dbPhone = String(reservation.phone ?? '').trim();
    const dbName = String(reservation.customer_name ?? '').trim();
    const email = dbEmail || String(body?.email ?? '').trim();
    const phone = dbPhone || String(body?.phone ?? '').trim();
    const customer_name = dbName || String(body?.customer_name ?? '').trim();

    const customer_identifier = email;
    if (!customer_identifier) {
      throw new AppError('Missing email (customer_identifier)', 400);
    }

    const { CallbackURL, SuccessURL, FailureURL } = this.buildUpgCallbackUrls({
      channel,
      reservationId,
      splitLeg: null,
      cfg,
    });

    const redirectPayload: Record<string, unknown> = {
      order_id,
      payment_type,
      total_amount,
      currency: cfg.currency ?? 'AED',
      customer_identifier,
      CallbackURL,
      SuccessURL,
      FailureURL,
      payment_title: 'Add-on Payment',
      payment_description: `Add-ons for order ${reservation.order_number}`,
      payment_summary: [
        {
          title: 'Add-on Payment',
          caption: 'Add-on Payment',
          description: `Add-ons for order ${reservation.order_number}`,
          amount: total_amount,
          image_url: '',
        },
      ],
      channel,
    };

    const encryptedCard = String(body?.encrypted_card ?? '').trim();
    const paymentFlowStarted = Date.now();

    const { jwt_token } = await this.createJwtToken();

    let payload: Record<string, unknown>;
    let resp: UpgInitiateResponse | (UpgRedirectInitiateResponse & { auth_url?: string });

    if (encryptedCard) {
      payload = this.buildPciInitiatePayload({
        order_id,
        total_amount,
        payment_type,
        customer_identifier,
        encrypted_card: encryptedCard,
        CallbackURL,
        SuccessURL,
        FailureURL,
        channel,
      });
      resp = await this.initiatePayment({ ...payload, jwt_token });
    } else {
      payload = redirectPayload;
      resp = await this.initiateRedirectPayment({ ...payload, jwt_token });
    }

    let customerId: string | null = null;
    const customerWhere =
      email && phone
        ? {
            OR: [{ email }, { phone }],
            is_deleted: false,
            is_active: true,
          }
        : email
          ? { email, is_deleted: false, is_active: true }
          : phone
            ? { phone, is_deleted: false, is_active: true }
            : null;
    if (customerWhere) {
      const existingCustomer = await prisma.customer.findFirst({
        where: customerWhere as any,
      });
      if (!existingCustomer) {
        const created = await prisma.customer.create({
          data: {
            id: generateUuidV7(),
            email: email || null,
            phone: phone || null,
            name: customer_name || '',
          },
        });
        customerId = created.id;
      } else {
        customerId = existingCustomer.id;
      }
    }

    const lineSub = roundMoneyPay(Math.max(Number(reservation.sub_total ?? 0) - paidSubTotal, 0));
    const lineTax = roundMoneyPay(Math.max(Number(reservation.tax_amount ?? 0) - paidTaxAmount, 0));

    await prisma.transaction_master.create({
      data: {
        reservation_id: reservationId,
        user_id: body?.user_id,
        customer_id: customerId,
        payment_mode_id: paymentModeId,
        terminal_id: reservation.terminal_id,
        partner_id: reservation.partner_id,
        currency_id:
          body.currency_id != null && Number(body.currency_id) > 0
            ? Number(body.currency_id)
            : undefined,
        sub_total: lineSub,
        tax_amount: lineTax,
        discount_amount: 0,
        grand_total: amountDue,
        payment_date: new Date(),
        payment_status: payment_status.INITIATED,
        meta: {
          post_checkout_addon_upg_pending: true,
          payment_flow: 'addons',
          order_number: reservation.order_number,
          addon_items: addonItems,
          pg: { order_id, status: payment_status.INITIATED, raw: resp },
        } as any,
        request: {
          request: payload as any,
          jwt_token: jwt_token,
        } as any,
      },
    });

    logPaymentInitiatedWide(
      { operation: 'upgPaymentForAddons', orderId: order_id, reservationId },
      {
        amount_cents: Math.round(amountDue * 100),
        currency: cfg.currency ?? 'AED',
        payment_method: encryptedCard ? 'card' : 'redirect',
        channel,
        duration_ms: Date.now() - paymentFlowStarted,
        payment_flow: 'addons',
      },
    );

    return { ...resp, order_id, customer_name, email, phone, amount_due: amountDue };
    } catch (error) {
      logPaymentCallbackWide(
        {
          operation: 'upgPaymentForAddons',
          orderId: `${reservationId}${UPG_ADDON_ORDER_SUFFIX}`,
          reservationId,
        },
        {
          status: 'failed',
          error_type: error instanceof Error ? error.name : 'Error',
          error_message: error instanceof Error ? error.message : String(error),
        },
        error,
      );
      throw error;
    }
  }

  async payLaterForReservation(
    _req: Request,
    reservationId: string,
    body: {
      customer_name?: string;
      email?: string;
      phone?: string;
      payment_mode_id?: number;
      user_id?: number;
    },
  ): Promise<Record<string, unknown>> {
    try {
    const reservation = await prisma.reservation.findFirst({
      where: { id: reservationId, is_deleted: false, is_active: true },
      select: {
        id: true,
        customer_name: true,
        email: true,
        phone: true,
        terminal_id: true,
        grand_total: true,
      },
    });
    if (!reservation) {
      throw new AppError('Reservation not found', 404);
    }
    const businessUnitId = reservation.terminal_id
      ? (
          await prisma.terminal.findFirst({
            where: { id: reservation.terminal_id, is_deleted: false, is_active: true },
            select: { business_unit_id: true },
          })
        )?.business_unit_id
      : null;
    if (!businessUnitId) {
      throw new AppError('Business unit not found for reservation', 400);
    }
    const businessUnit = (await prisma.business_unit.findFirst({
      where: { id: businessUnitId, is_deleted: false, is_active: true },
    })) as any;
    if (!businessUnit?.is_paylater_allowed) {
      throw new AppError('Pay later is not allowed for this business unit', 400);
    }
    const expiryMinutes = businessUnit.paymentlink_expire_in_hours ?? 24;
    const expiresAt = new Date(Date.now() + expiryMinutes * 60 * 1000);

    const order_id = this.createOrderId(reservationId);
    const total_amount = Number(reservation.grand_total ?? 0).toFixed(2);

    const dbEmail = String((reservation as any)?.email ?? '').trim();
    const dbPhone = String((reservation as any)?.phone ?? '').trim();
    const dbName = String((reservation as any)?.customer_name ?? '').trim();

    const email = dbEmail || String(body?.email ?? '').trim();
    const phone = dbPhone || String(body?.phone ?? '').trim();
    const customer_name = dbName || String(body?.customer_name ?? '').trim();

    if (!email) {
      throw new AppError('Customer email is required for pay later', 400);
    }

    const payLaterToken = this.encryptPayLaterToken({
      reservation_id: reservationId,
      exp: expiresAt.getTime(),
    });
    const payLaterUrl = this.getPayLaterFrontendUrl(reservationId, { token: payLaterToken });

    logPayLaterInitiatedWide(
      { operation: 'payLaterForReservation', orderId: order_id, reservationId },
      {
        amount_cents: Math.round(Number(total_amount) * 100),
        currency: 'AED',
        expires_in_hours: expiryMinutes,
      },
    );

    await emailService.sendEmail({
      to: email,
      subject: `Complete your payment - ${order_id}`,
      html: this.buildPayLaterEmailHtml({
        customerName: customer_name,
        orderId: order_id,
        amount: total_amount,
        currency: 'AED',
        paymentUrl: payLaterUrl,
      }),
    });

    await prisma.$transaction(async tx => {
      await tx.reservation.update({
        where: { id: reservationId },
        data: { is_pay_later: true, expires_at: expiresAt },
      });
      await tx.reservation_item.updateMany({
        where: {
          reservation_id: reservationId,
          is_deleted: false,
          is_active: true,
          seat_status: {
            in: [reservation_item_seat_status.HOLD, reservation_item_seat_status.RESERVED],
          },
        },
        data: {
          seat_release_time: expiresAt,
        },
      });
    });

    return {
      order_id,
      pay_later_url: payLaterUrl,
      email,
      phone,
      customer_name,
      expires_at: expiresAt,
      paymentlink_expire_in_hours: expiryMinutes,
    };
    } catch (error) {
      logPaymentCallbackWide(
        { operation: 'payLaterForReservation', orderId: reservationId, reservationId },
        {
          status: 'failed',
          error_type: error instanceof Error ? error.name : 'Error',
          error_message: error instanceof Error ? error.message : String(error),
        },
        error,
      );
      throw error;
    }
  }

  async validatePayLaterLink(reservationId: string): Promise<Record<string, unknown>> {
    const reservation = await prisma.reservation.findFirst({
      where: {
        id: reservationId,
        is_deleted: false,
        is_active: true,
        is_pay_later: true,
      },
      select: {
        id: true,
        expires_at: true,
        status: true,
      },
    });
    if (!reservation) {
      throw new AppError('Invalid pay later link', 404);
    }
    if (reservation.status === reservation_status.CONVERTED) {
      throw new AppError('Reservation already converted', 409);
    }
    const expiresAt = new Date(reservation.expires_at);
    if (expiresAt.getTime() < Date.now()) {
      throw new AppError('Link expired', 410);
    }
    return {
      reservation_id: reservation.id,
      is_valid: true,
      expires_at: reservation.expires_at,
    };
  }

  async getPayLaterRedirectUrl(reservationId: string, token?: string): Promise<string> {
    const reservation = await prisma.reservation.findFirst({
      where: {
        id: reservationId,
        is_deleted: false,
        is_active: true,
        is_pay_later: true,
      },
      select: {
        id: true,
        expires_at: true,
      },
    });
    if (!reservation) {
      return this.getPayLaterFrontendUrl(reservationId, {
        link_status: 'invalid',
        message: 'Invalid pay later link',
        token,
      });
    }
    const expiresAt = new Date(reservation.expires_at);
    if (expiresAt.getTime() < Date.now()) {
      return this.getPayLaterFrontendUrl(reservationId, {
        link_status: 'expired',
        message: 'Link expired',
        token,
      });
    }
    return this.getPayLaterFrontendUrl(reservationId, { token });
  }

  /**
   * Handles PG callback URL hit:
   * - Finds INITIATED transaction where stored `request.order_id` matches callback OrderId
   * - Split leg (meta.pos_split_upg_pending): marks PAID split line, redirects to POS split UI (no booking)
   * - Full pay: converts reservation + booking_record as before
   */
  async handleUpgCallback(req: Request, res: Response): Promise<void> {
    const q = req.query as Record<string, unknown>;
    const orderId = typeof q['OrderId'] === 'string' ? q['OrderId'] : '';
    const orderIdNorm = normalizeUpgCallbackOrderId(orderId);
    let transactionId = '';
    let successRedirectUrl = '';
    let failBase = '';

    if (isUpgAddonCallbackOrderId(orderIdNorm)) {
      return this.handleUpgAddonCallback(req, res);
    }

    try {
      const reservationId = orderIdNorm;
      if (!reservationId) {
        throw new AppError('Invalid OrderId', 400);
      }

      const existingReservation = await prisma.reservation.findFirst({
        where: { id: reservationId, is_deleted: false, is_active: true },
      });

      if (!existingReservation) {
        throw new AppError('Reservation not found', 404);
      }
      const initiatedRows = await prisma.transaction_master.findMany({
        where: {
          reservation_id: reservationId,
          is_deleted: false,
          is_active: true,
          payment_status: payment_status.INITIATED,
        },
        orderBy: { id: 'desc' },
        take: 40,
        select: { id: true, reservation_id: true, request: true, meta: true, payment_notes: true },
      });

      const transaction = initiatedRows.find(r => {
        const req = (r.request as any)?.request;
        const oid = req && String(req.order_id ?? '').trim();
        return oid === orderIdNorm;
      });

      if (!transaction) {
        throw new AppError('Transaction not found', 404);
      }

      transactionId = String(transaction.id);
      const callbackStarted = Date.now();

      const requestPayload = ((transaction.request as any)?.request ?? {}) as Record<
        string,
        unknown
      >;
      const rawSuccessUrl =
        typeof requestPayload['SuccessURL'] === 'string'
          ? String(requestPayload['SuccessURL']).trim()
          : '';
      const rawFailureUrl =
        typeof requestPayload['FailureURL'] === 'string'
          ? String(requestPayload['FailureURL']).trim()
          : '';
      const channel =
        typeof requestPayload['channel'] === 'string'
          ? String(requestPayload['channel']).trim().toLowerCase()
          : '';
      failBase = rawFailureUrl;
      if (
        existingReservation.status === reservation_status.CONVERTED ||
        existingReservation.status === reservation_status.CANCELLED ||
        existingReservation.status === reservation_status.EXPIRED ||
        existingReservation.status === reservation_status.ON_HOLD
      ) {
        const statusMessageByReservationStatus: Record<string, string> = {
          [reservation_status.CONVERTED]: 'Booking already initiated',
          [reservation_status.CANCELLED]: 'Booking already cancelled',
          [reservation_status.EXPIRED]: 'Booking already expired',
          [reservation_status.ON_HOLD]: 'Booking already on hold',
        };
        const failParams = new URLSearchParams({
          transaction_id: String(transaction.id),
          message:
            statusMessageByReservationStatus[String(existingReservation.status)] ??
            'Reservation status does not allow callback processing',
          status: String(existingReservation.status).toLowerCase(),
          order_id: String(orderIdNorm),
        });
        if (!failBase) {
          throw new AppError('FailureURL is required for callback redirects', 500);
        }
        res.redirect(302, `${failBase}?${failParams.toString()}`);
        return;
      }

      const isSplitReturnUrl =
        channel === 'pos' &&
        typeof rawSuccessUrl === 'string' &&
        rawSuccessUrl.includes('is_split_payment=true');

      if (rawSuccessUrl) {
        if (channel === 'web') {
          if (/[?&]transactionId=/i.test(rawSuccessUrl)) {
            successRedirectUrl = rawSuccessUrl.replace(
              /([?&]transactionId=)([^&]*)/i,
              `$1${encodeURIComponent(String(existingReservation.order_number))}`,
            );
          } else {
            successRedirectUrl = `${rawSuccessUrl}${rawSuccessUrl.includes('?') ? '&' : '?'}transactionId=${encodeURIComponent(String(transaction.id))}`;
          }
        } else if (channel === 'pos') {
          if (isSplitReturnUrl) {
            successRedirectUrl = rawSuccessUrl;
          } else if (/\{transactionId\}|:transactionId/i.test(rawSuccessUrl)) {
            successRedirectUrl = rawSuccessUrl.replace(
              /\{transactionId\}|:transactionId/gi,
              encodeURIComponent(String(existingReservation.order_number)),
            );
          } else {
            successRedirectUrl = `${rawSuccessUrl.replace(/\/+$/, '')}/${encodeURIComponent(String(existingReservation.order_number))}`;
          }
        } else {
          successRedirectUrl = rawSuccessUrl;
        }
      }

      const cfg = this.getUpgConfigFromEnv();
      const splitPending = isPosSplitUpgPendingMeta(transaction.meta);
      const metaObj =
        transaction.meta && typeof transaction.meta === 'object' && !Array.isArray(transaction.meta)
          ? (transaction.meta as Record<string, unknown>)
          : {};
      const expectedSplitAmount = splitPending
        ? roundMoneyPay(Number(metaObj['split_amount'] ?? 0))
        : null;

      const callbackAmountRaw = typeof q['Amount'] === 'string' ? q['Amount'].trim() : '';
      const callbackCurrencyRaw = typeof q['Currency'] === 'string' ? q['Currency'].trim() : '';
      const callbackAmount = Number(callbackAmountRaw.replace(/,/g, ''));
      const expectedAmount = splitPending
        ? Number(expectedSplitAmount ?? 0)
        : Number(existingReservation.grand_total ?? 0);
      const expectedAmountFixed = expectedAmount.toFixed(2);
      const expectedCurrency = String(cfg.currency ?? 'AED')
        .trim()
        .toUpperCase();
      const callbackCurrency = callbackCurrencyRaw.toUpperCase();
      const amountMatches =
        Number.isFinite(callbackAmount) && Math.abs(callbackAmount - expectedAmount) < 0.001;
      const currencyMatches = !!callbackCurrency && callbackCurrency === expectedCurrency;

      if (!amountMatches || !currencyMatches) {
        const mismatch = {
          reason: 'callback_amount_currency_mismatch',
          expected: {
            amount: expectedAmountFixed,
            currency: expectedCurrency,
          },
          received: {
            amount: callbackAmountRaw,
            currency: callbackCurrencyRaw,
          },
          matches: {
            amount: amountMatches,
            currency: currencyMatches,
          },
          callback: q,
        };

        await prisma.transaction_master.update({
          where: { id: transaction.id, is_deleted: false, is_active: true },
          data: {
            payment_status: payment_status.FAILED,
            payment_notes: 'Payment callback mismatch',
            response: { response: mismatch } as any,
          },
        });

        logPaymentCallbackWide(
          {
            operation: 'handleUpgCallback',
            orderId: orderIdNorm,
            transactionId,
            reservationId,
          },
          {
            status: 'failed',
            duration_ms: Date.now() - callbackStarted,
            failure_reason: 'amount_currency_mismatch',
            expected_amount: expectedAmountFixed,
            expected_currency: expectedCurrency,
            amount_match: amountMatches,
            currency_match: currencyMatches,
            ...callbackQueryScalars(q),
          },
          new AppError('Payment callback mismatch: amount/currency validation failed', 400),
        );

        const failParams = new URLSearchParams({
          transaction_id: String(transaction.id),
          message: 'Payment callback mismatch: amount/currency validation failed',
          status: 'mismatch',
          order_id: String(orderIdNorm),
        });
        if (!failBase) {
          throw new AppError('FailureURL is required for callback redirects', 500);
        }
        res.redirect(302, `${failBase}?${failParams.toString()}`);
        return;
      }

      const { jwt_token } = await this.createJwtToken();

      const verified = await this.getPaymentStatusWithRetries(
        orderIdNorm,
        jwt_token as string,
        cfg.appKey,
        5,
      );

      if (!verified) {
        const statusError = new AppError('Payment status not found', 400);
        logPaymentCallbackWide(
          {
            operation: 'handleUpgCallback',
            orderId: orderIdNorm,
            transactionId,
            reservationId,
          },
          {
            status: 'failed',
            duration_ms: Date.now() - callbackStarted,
            failure_reason: 'status_not_found',
            ...callbackQueryScalars(q),
          },
          statusError,
        );
        throw statusError;
      }

      const paymentStatus = verified
        ? (verified['paymentStatus'] ?? verified['PaymentStatus'])
        : '';
      if (paymentStatus === 'SUCCESS' || paymentStatus === 'success') {
        if (splitPending) {
          const prevNotes = String(
            (transaction as { payment_notes?: string | null }).payment_notes ?? '',
          ).trim();
          await prisma.transaction_master.update({
            where: { id: transaction.id, is_deleted: false, is_active: true },
            data: {
              payment_status: payment_status.PAID,
              response: { response: verified } as any,
              payment_notes: prevNotes ? `${prevNotes} | UPG split leg` : 'UPG split leg',
              meta: {
                ...metaObj,
                pos_split_upg_pending: false,
                pos_split_payment: true,
                reservation_grand_total_snapshot: Number(existingReservation.grand_total ?? 0),
              } as any,
            },
          });
          logPaymentCallbackWide(
            {
              operation: 'handleUpgCallback',
              orderId: orderIdNorm,
              transactionId,
              reservationId,
            },
            {
              status: 'success',
              duration_ms: Date.now() - callbackStarted,
              split_payment: true,
              channel,
              ...callbackQueryScalars(q),
              ...gatewayResponseScalars(verified),
            },
          );
        } else {
          await prisma.$transaction(async tx => {
            await this.bookingService.assertCheckoutSeatsAvailable(tx, reservationId);

            await tx.transaction_master.update({
              where: { id: transaction.id, is_deleted: false, is_active: true },
              data: {
                payment_status: payment_status.PAID,
                response: { response: verified } as any,
              },
            });

            await tx.reservation.update({
              where: { id: reservationId },
              data: {
                status: reservation_status.CONVERTED,
              },
            });

            await tx.reservation_item.updateMany({
              where: { reservation_id: reservationId, is_deleted: false, is_active: true },
              data: { seat_status: reservation_item_seat_status.SOLD },
            });

            await this.bookingService.markEventSeatsBookedAfterCheckout(tx, reservationId);
            await this.bookingService.markReservationItemAddonsPaidInTx(tx, reservationId);
            await this.bookingService.createBookingRecord(tx, transaction.id, reservationId);

            if (existingReservation.gift_card_applied) {
              await this.bookingService.settlePendingGiftCardDebitsForReservation(
                tx,
                reservationId,
                undefined,
              );
            }
          });

          logPaymentCallbackWide(
            {
              operation: 'handleUpgCallback',
              orderId: orderIdNorm,
              transactionId,
              reservationId,
            },
            {
              status: 'success',
              duration_ms: Date.now() - callbackStarted,
              split_payment: false,
              channel,
              ...callbackQueryScalars(q),
              ...gatewayResponseScalars(verified),
            },
          );
        }

        if (!successRedirectUrl) {
          throw new AppError('SuccessURL is required for callback redirects', 500);
        }
        res.redirect(302, successRedirectUrl);
        return;
      }

      await prisma.transaction_master.update({
        where: { id: transaction.id, is_deleted: false, is_active: true },
        data: {
          payment_status: payment_status.FAILED,
          payment_notes: 'Payment failed',
          response: { response: verified } as any,
        },
      });

      const gatewayFailStatus = String(
        verified?.['paymentStatus'] ?? verified?.['PaymentStatus'] ?? 'failed',
      );
      const gatewayFailError = new AppError('Payment gateway returned non-success status', 400);
      logPaymentCallbackWide(
        {
          operation: 'handleUpgCallback',
          orderId: orderIdNorm,
          transactionId,
          reservationId,
        },
        {
          status: 'failed',
          duration_ms: Date.now() - callbackStarted,
          failure_reason: 'gateway_non_success',
          gateway_status: gatewayFailStatus,
          ...callbackQueryScalars(q),
          ...gatewayResponseScalars(verified),
        },
        gatewayFailError,
      );

      const failParams = new URLSearchParams({
        transaction_id: String(transaction.id),
        message: String(
          verified?.['statusMessage'] ?? verified?.['StatusMessage'] ?? 'Payment failed',
        ),
        status: gatewayFailStatus,
        order_id: String(orderIdNorm),
      });
      if (!failBase) {
        throw new AppError('FailureURL is required for callback redirects', 500);
      }
      res.redirect(302, `${failBase}?${failParams.toString()}`);
      return;
    } catch (error: any) {
      logPaymentCallbackWide(
        {
          operation: 'handleUpgCallback',
          orderId: orderIdNorm,
          transactionId: transactionId || undefined,
          reservationId: orderIdNorm || undefined,
        },
        {
          status: 'failed',
          error_type: error instanceof Error ? error.name : 'Error',
          error_message: error instanceof Error ? error.message : String(error?.message ?? error),
        },
        error,
      );

      const message =
        error instanceof AppError
          ? error.message
          : String(error?.message ?? 'Payment callback processing failed');
      const status = error instanceof AppError ? String(error.statusCode) : 'failed';

      if (transactionId) {
        try {
          await prisma.transaction_master.update({
            where: { id: Number(transactionId), is_deleted: false, is_active: true },
            data: {
              payment_status: payment_status.FAILED,
              payment_notes: message,
              response: { response: { error: message, callback: q } } as any,
            },
          });
        } catch {}
      }

      if (failBase) {
        const failParams = new URLSearchParams({
          transaction_id: transactionId,
          message,
          status,
          order_id: String(orderId),
        });
        res.redirect(302, `${failBase}?${failParams.toString()}`);
        return;
      }

      res.status(400).json({
        success: false,
        message,
        status,
        order_id: String(orderId),
        transaction_id: transactionId || undefined,
      });
      return;
    }
  }

  private async findInitiatedAddonTransaction(
    orderIdNorm: string,
    reservationIdHint?: string,
  ): Promise<{
    id: number;
    reservation_id: string | null;
    request: unknown;
    meta: unknown;
    payment_notes: string | null;
    grand_total: unknown;
  } | null> {
    const select = {
      id: true,
      reservation_id: true,
      request: true,
      meta: true,
      payment_notes: true,
      grand_total: true,
    } as const;

    const matchesOrderId = (row: { request: unknown }) =>
      getStoredUpgOrderId(row) === orderIdNorm;

    if (reservationIdHint) {
      const scopedRows = await prisma.transaction_master.findMany({
        where: {
          reservation_id: reservationIdHint,
          is_deleted: false,
          is_active: true,
          payment_status: payment_status.INITIATED,
        },
        orderBy: { id: 'desc' },
        take: 40,
        select,
      });
      const scopedMatch = scopedRows.find(
        row => matchesOrderId(row) && isPostCheckoutAddonUpgPendingMeta(row.meta),
      );
      if (scopedMatch) return scopedMatch;
    }

    const fallbackRows = await prisma.transaction_master.findMany({
      where: {
        is_deleted: false,
        is_active: true,
        payment_status: payment_status.INITIATED,
      },
      orderBy: { id: 'desc' },
      take: 100,
      select,
    });

    return (
      fallbackRows.find(
        row => matchesOrderId(row) && isPostCheckoutAddonUpgPendingMeta(row.meta),
      ) ?? null
    );
  }

  /**
   * Handles UPG callback for post-checkout add-on payments (OrderId ends with `$addons`).
   */
  async handleUpgAddonCallback(req: Request, res: Response): Promise<void> {
    const q = req.query as Record<string, unknown>;
    const orderId = typeof q['OrderId'] === 'string' ? q['OrderId'] : '';
    const orderIdNorm = normalizeUpgCallbackOrderId(orderId);
    let transactionId = '';
    let reservationId = '';
    let successRedirectUrl = '';
    let failBase = '';

    try {
      const parsed = parseUpgCallbackOrderId(orderIdNorm);
      if (!orderIdNorm || !parsed.isAddons) {
        throw new AppError('Invalid add-on OrderId', 400);
      }

      const transaction = await this.findInitiatedAddonTransaction(
        orderIdNorm,
        parsed.reservationId || undefined,
      );

      if (!transaction) {
        throw new AppError('Transaction not found', 404);
      }

      transactionId = String(transaction.id);
      reservationId = String(transaction.reservation_id ?? parsed.reservationId).trim();
      if (!reservationId) {
        throw new AppError('Reservation not found', 404);
      }

      const requestPayload = ((transaction.request as any)?.request ?? {}) as Record<
        string,
        unknown
      >;
      const rawSuccessUrl =
        typeof requestPayload['SuccessURL'] === 'string'
          ? String(requestPayload['SuccessURL']).trim()
          : '';
      const rawFailureUrl =
        typeof requestPayload['FailureURL'] === 'string'
          ? String(requestPayload['FailureURL']).trim()
          : '';
      const channel =
        typeof requestPayload['channel'] === 'string'
          ? String(requestPayload['channel']).trim().toLowerCase()
          : '';
      failBase = rawFailureUrl;

      const existingReservation = await prisma.reservation.findFirst({
        where: { id: reservationId, is_deleted: false },
        select: {
          id: true,
          order_number: true,
          status: true,
        },
      });

      if (!existingReservation) {
        throw new AppError('Reservation not found', 404);
      }

      const callbackStarted = Date.now();

      if (rawSuccessUrl) {
        if (channel === 'web') {
          if (/[?&]transactionId=/i.test(rawSuccessUrl)) {
            successRedirectUrl = rawSuccessUrl.replace(
              /([?&]transactionId=)([^&]*)/i,
              `$1${encodeURIComponent(String(existingReservation.order_number))}`,
            );
          } else {
            successRedirectUrl = `${rawSuccessUrl}${rawSuccessUrl.includes('?') ? '&' : '?'}transactionId=${encodeURIComponent(String(transaction.id))}`;
          }
        } else if (channel === 'pos') {
          if (/\{transactionId\}|:transactionId/i.test(rawSuccessUrl)) {
            successRedirectUrl = rawSuccessUrl.replace(
              /\{transactionId\}|:transactionId/gi,
              encodeURIComponent(String(existingReservation.order_number)),
            );
          } else {
            successRedirectUrl = `${rawSuccessUrl.replace(/\/+$/, '')}/${encodeURIComponent(String(existingReservation.order_number))}`;
          }
        } else {
          successRedirectUrl = rawSuccessUrl;
        }
      }

      const cfg = this.getUpgConfigFromEnv();
      const metaObj =
        transaction.meta && typeof transaction.meta === 'object' && !Array.isArray(transaction.meta)
          ? (transaction.meta as Record<string, unknown>)
          : {};

      const callbackAmountRaw = typeof q['Amount'] === 'string' ? q['Amount'].trim() : '';
      const callbackCurrencyRaw = typeof q['Currency'] === 'string' ? q['Currency'].trim() : '';
      const callbackAmount = Number(callbackAmountRaw.replace(/,/g, ''));
      const expectedAmount = Number(transaction.grand_total ?? 0);
      const expectedAmountFixed = expectedAmount.toFixed(2);
      const expectedCurrency = String(cfg.currency ?? 'AED')
        .trim()
        .toUpperCase();
      const callbackCurrency = callbackCurrencyRaw.toUpperCase();
      const amountMatches =
        Number.isFinite(callbackAmount) && Math.abs(callbackAmount - expectedAmount) < 0.001;
      const currencyMatches = !!callbackCurrency && callbackCurrency === expectedCurrency;

      if (!amountMatches || !currencyMatches) {
        const mismatch = {
          reason: 'callback_amount_currency_mismatch',
          expected: {
            amount: expectedAmountFixed,
            currency: expectedCurrency,
          },
          received: {
            amount: callbackAmountRaw,
            currency: callbackCurrencyRaw,
          },
          matches: {
            amount: amountMatches,
            currency: currencyMatches,
          },
          callback: q,
        };

        await prisma.transaction_master.update({
          where: { id: transaction.id, is_deleted: false, is_active: true },
          data: {
            payment_status: payment_status.FAILED,
            payment_notes: 'Payment callback mismatch',
            response: { response: mismatch } as any,
          },
        });

        logPaymentCallbackWide(
          {
            operation: 'handleUpgAddonCallback',
            orderId: orderIdNorm,
            transactionId,
            reservationId,
          },
          {
            status: 'failed',
            duration_ms: Date.now() - callbackStarted,
            failure_reason: 'amount_currency_mismatch',
            expected_amount: expectedAmountFixed,
            expected_currency: expectedCurrency,
            amount_match: amountMatches,
            currency_match: currencyMatches,
            payment_flow: 'addons',
            ...callbackQueryScalars(q),
          },
          new AppError('Payment callback mismatch: amount/currency validation failed', 400),
        );

        const failParams = new URLSearchParams({
          transaction_id: String(transaction.id),
          message: 'Payment callback mismatch: amount/currency validation failed',
          status: 'mismatch',
          order_id: String(orderIdNorm),
        });
        if (!failBase) {
          throw new AppError('FailureURL is required for callback redirects', 500);
        }
        res.redirect(302, `${failBase}?${failParams.toString()}`);
        return;
      }

      const { jwt_token } = await this.createJwtToken();

      const verified = await this.getPaymentStatusWithRetries(
        orderIdNorm,
        jwt_token as string,
        cfg.appKey,
        5,
      );

      if (!verified) {
        const statusError = new AppError('Payment status not found', 400);
        logPaymentCallbackWide(
          {
            operation: 'handleUpgAddonCallback',
            orderId: orderIdNorm,
            transactionId,
            reservationId,
          },
          {
            status: 'failed',
            duration_ms: Date.now() - callbackStarted,
            failure_reason: 'status_not_found',
            payment_flow: 'addons',
            ...callbackQueryScalars(q),
          },
          statusError,
        );
        throw statusError;
      }

      const paymentStatus = verified
        ? (verified['paymentStatus'] ?? verified['PaymentStatus'])
        : '';
      if (paymentStatus === 'SUCCESS' || paymentStatus === 'success') {
        const addonItems = Array.isArray(metaObj['addon_items'])
          ? (metaObj['addon_items'] as PostCheckoutAddonUpgItem[])
          : [];
        const orderNumber = String(
          metaObj['order_number'] ?? existingReservation.order_number ?? '',
        ).trim();
        if (!orderNumber || addonItems.length === 0) {
          throw new AppError('Add-on payment metadata is incomplete', 400);
        }

        await prisma.$transaction(async tx => {
          await this.bookingService.finalizePostCheckoutAddonsAfterUpgInTx(tx, {
            reservationId,
            orderNumber,
            transactionId: transaction.id,
            items: addonItems,
            expectedAmountDue: Number(transaction.grand_total ?? 0),
          });
          await tx.transaction_master.update({
            where: { id: transaction.id, is_deleted: false, is_active: true },
            data: {
              payment_status: payment_status.PAID,
              response: { response: verified } as any,
            },
          });
        });

        logPaymentCallbackWide(
          {
            operation: 'handleUpgAddonCallback',
            orderId: orderIdNorm,
            transactionId,
            reservationId,
          },
          {
            status: 'success',
            duration_ms: Date.now() - callbackStarted,
            payment_flow: 'addons',
            channel,
            ...callbackQueryScalars(q),
            ...gatewayResponseScalars(verified),
          },
        );

        if (!successRedirectUrl) {
          throw new AppError('SuccessURL is required for callback redirects', 500);
        }
        res.redirect(302, successRedirectUrl);
        return;
      }

      await prisma.transaction_master.update({
        where: { id: transaction.id, is_deleted: false, is_active: true },
        data: {
          payment_status: payment_status.FAILED,
          payment_notes: 'Payment failed',
          response: { response: verified } as any,
        },
      });

      const addonGatewayFailStatus = String(
        verified?.['paymentStatus'] ?? verified?.['PaymentStatus'] ?? 'failed',
      );
      const addonGatewayFailError = new AppError('Payment gateway returned non-success status', 400);
      logPaymentCallbackWide(
        {
          operation: 'handleUpgAddonCallback',
          orderId: orderIdNorm,
          transactionId,
          reservationId,
        },
        {
          status: 'failed',
          duration_ms: Date.now() - callbackStarted,
          failure_reason: 'gateway_non_success',
          gateway_status: addonGatewayFailStatus,
          payment_flow: 'addons',
          ...callbackQueryScalars(q),
          ...gatewayResponseScalars(verified),
        },
        addonGatewayFailError,
      );

      const failParams = new URLSearchParams({
        transaction_id: String(transaction.id),
        message: String(
          verified?.['statusMessage'] ?? verified?.['StatusMessage'] ?? 'Payment failed',
        ),
        status: addonGatewayFailStatus,
        order_id: String(orderIdNorm),
      });
      if (!failBase) {
        throw new AppError('FailureURL is required for callback redirects', 500);
      }
      res.redirect(302, `${failBase}?${failParams.toString()}`);
      return;
    } catch (error: any) {
      logPaymentCallbackWide(
        {
          operation: 'handleUpgAddonCallback',
          orderId: orderIdNorm,
          transactionId: transactionId || undefined,
          reservationId: reservationId || parseUpgCallbackOrderId(orderIdNorm).reservationId || undefined,
        },
        {
          status: 'failed',
          duration_ms: Date.now(),
          failure_reason: 'unknown_error',
          payment_flow: 'addons',
          ...callbackQueryScalars(q),
        },
        error,
      );

      const message =
        error instanceof AppError
          ? error.message
          : String(error?.message ?? 'Payment callback processing failed');
      const status = error instanceof AppError ? String(error.statusCode) : 'failed';

      if (transactionId) {
        try {
          await prisma.transaction_master.update({
            where: { id: Number(transactionId), is_deleted: false, is_active: true },
            data: {
              payment_status: payment_status.FAILED,
              payment_notes: message,
              response: { response: { error: message, callback: q } } as any,
            },
          });
        } catch {}
      }

      if (failBase) {
        const failParams = new URLSearchParams({
          transaction_id: transactionId,
          message,
          status,
          order_id: String(orderId),
        });
        res.redirect(302, `${failBase}?${failParams.toString()}`);
        return;
      }

      res.status(400).json({
        success: false,
        message,
        status,
        order_id: String(orderId),
        transaction_id: transactionId || undefined,
      });
      return;
    }
  }
}
