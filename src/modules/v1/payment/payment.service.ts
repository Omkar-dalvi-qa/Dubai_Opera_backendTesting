import * as forge from 'node-forge';
import { prisma } from '@/config/prisma';
import { AppError } from '@/middleware/errorHandler';
import type { Request, Response } from 'express';
import { getUpgConfig } from './payment.config';
import { BookingService } from '@/modules/v1/pos/booking/booking.service';
import { payment_status, reservation_item_seat_status, reservation_status } from '@prisma/client';
// import { AuthenticatedRequest } from '@/middleware/authmiddleware';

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

/** `order_id` for reservations is `DO` + numeric id (see `upgPaymentForReservation`). */
function parseReservationIdFromUpgOrderId(orderId: string): number {
  const trimmed = orderId.trim();
  if (/^DO\d+$/i.test(trimmed)) {
    return parseInt(trimmed.slice(2), 10);
  }
  const digits = trimmed.replace(/\D/g, '');
  return digits ? parseInt(digits, 10) : Number.NaN;
}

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

  private async upgHeaders(
    cfg: Awaited<ReturnType<typeof getUpgConfig>>,
    jwtToken?: string,
  ): Promise<Record<string, string>> {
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

  async createJwtToken(): Promise<UpgJwtTokenResponse> {
    // Default to BU=1 for generic /payment/token usage.
    const cfg = await getUpgConfig(1);
    const url = `${cfg.baseUrl}/generate/jwt`;
    const { status, headers } = await fetchJsonWithTimeout(
      url,
      { method: 'POST', headers: await this.upgHeaders(cfg) },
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
    const cfg = await getUpgConfig(1);
    const url = `${cfg.baseUrl}/paymentAPI/initiate`;

    const jwtToken =
      typeof payload['jwt_token'] === 'string' && String(payload['jwt_token']).trim() !== ''
        ? String(payload['jwt_token']).trim()
        : (await this.createJwtToken()).jwt_token;

    const { jwt_token: _dropToken, ...body } = payload;

    const { status, json } = await fetchJsonWithTimeout(
      url,
      { method: 'POST', headers: await this.upgHeaders(cfg, jwtToken), body: JSON.stringify(body) },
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
    const cfg = await getUpgConfig(1);
    const url = `${cfg.baseUrl.replace(/\/+$/, '')}/paymentAPI/GetPaymentStatus`;

    const jwtToken =
      typeof payload['jwt_token'] === 'string' && String(payload['jwt_token']).trim() !== ''
        ? String(payload['jwt_token']).trim()
        : (await this.createJwtToken()).jwt_token;

    const { jwt_token: _dropToken, ...body } = payload;
    // Postman includes AppKey in body; if caller omitted, we default it here.
    if (body['AppKey'] == null) body['AppKey'] = cfg.appKey;

    const { status, json } = await fetchJsonWithTimeout(
      url,
      { method: 'POST', headers: await this.upgHeaders(cfg, jwtToken), body: JSON.stringify(body) },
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

  /** Calls UPG GetPaymentStatus up to `attempts` times with backoff on errors. */
  private async getPaymentStatusWithRetries(
    orderId: string,
    jwt_token: string,
    appKey: string,
    attempts = 5,
  ): Promise<UpgPaymentStatusResponse | null> {
    const trimmed = orderId.trim();
    if (!trimmed) return null;
    let lastError: unknown;
    for (let i = 0; i < attempts; i++) {
      try {
        return await this.getPaymentStatus({ OrderId: trimmed, jwt_token, AppKey: appKey });
      } catch (e) {
        lastError = e;
        if (i < attempts - 1) {
          await new Promise(r => setTimeout(r, 300 * (i + 1)));
        }
      }
    }
    console.warn('[payment/callback] GetPaymentStatus failed after retries', lastError);
    return null;
  }

  /**
   * Reservation-based payment initiation.
   * - Validates reservation exists
   * - Step 1: create token
   * - Step 2: initiate payment with payload matching `initiateUpgPaymentBodySchema`
   */
  private decryptCardData(
    encryptedBase64: string,
    cardEncryptionKey: string | undefined,
  ): {
    card_number: string;
    card_holder_name: string;
    expiry_month: string;
    expiry_year: string;
    cvv: string;
  } {
    const keyHex = (cardEncryptionKey ?? '').trim();
    if (!keyHex || keyHex.length !== 64) {
      throw new AppError(
        `card_encryption_key must be a 64-char hex string (32 bytes); got ${keyHex.length} chars. Set it in the UPG_NOON_PAYMENT_POS DB setting or CARD_ENCRYPTION_KEY env var.`,
        500,
      );
    }
    const keyBytes = forge.util.hexToBytes(keyHex);
    const combined = forge.util.decode64(encryptedBase64);
    if (combined.length < 28) {
      throw new AppError(
        `Invalid encrypted card data: decoded length is ${combined.length} bytes (minimum 28)`,
        400,
      );
    }
    const iv = combined.substring(0, 12);
    const authTag = combined.substring(combined.length - 16);
    const ciphertext = combined.substring(12, combined.length - 16);
    const decipher = forge.cipher.createDecipher('AES-GCM', keyBytes);
    decipher.start({ iv, tag: forge.util.createBuffer(authTag) });
    decipher.update(forge.util.createBuffer(ciphertext));
    let ok: boolean;
    try {
      ok = decipher.finish();
    } catch (err: any) {
      throw new AppError(
        `Card AES-GCM decryption failed (wrong key or corrupted data): ${err?.message ?? 'unknown'}`,
        400,
      );
    }
    if (!ok) {
      throw new AppError('Card AES-GCM authentication failed — wrong key or tampered data', 400);
    }
    try {
      return JSON.parse(decipher.output.getBytes());
    } catch {
      throw new AppError('Card data decrypted but is not valid JSON — check frontend encryption logic', 400);
    }
  }

  private buildPem(raw: string): string {
    const unescaped = raw.replace(/\\n/g, '\n').trim();
    const headerMatch = unescaped.match(/-----BEGIN ([^-]+)-----/);
    if (headerMatch) {
      const keyType = headerMatch[1]!.trim();
      const afterHeader = unescaped.slice(
        unescaped.indexOf(headerMatch[0]) + headerMatch[0].length,
      );
      const body = afterHeader.replace(/-----END[^-]*-----[\s\S]*$/, '').replace(/\s+/g, '');
      const wrapped = body.match(/.{1,64}/g)?.join('\n') ?? body;
      return `-----BEGIN ${keyType}-----\n${wrapped}\n-----END ${keyType}-----\n`;
    }
    const body = unescaped.replace(/\s+/g, '');
    const wrapped = body.match(/.{1,64}/g)?.join('\n') ?? body;
    return `-----BEGIN PUBLIC KEY-----\n${wrapped}\n-----END PUBLIC KEY-----\n`;
  }

  private encryptCardPayload(publicKeyPem: string, cardJson: string): string {
    try {
      const pem = this.buildPem(publicKeyPem);
      const publicKey = forge.pki.publicKeyFromPem(pem);
      const encrypted = publicKey.encrypt(cardJson, 'RSAES-PKCS1-V1_5');
      return forge.util.encode64(encrypted);
    } catch (err: any) {
      throw new AppError(`RSA card encryption failed: ${err?.message ?? 'unknown error'}`, 500);
    }
  }

  async upgPaymentForReservation(
    _req: Request,
    reservationId: number,
    body: {
      customer_name?: string;
      email?: string;
      phone?: string;
      payment_mode_id: number;
      user_id: number;
      encrypted_card?: string;
    },
  ): Promise<Record<string, unknown>> {
    const reservation = await prisma.reservation.findFirst({
      where: { id: reservationId, is_deleted: false, is_active: true },
    });
    if (!reservation) {
      throw new AppError('Reservation not found', 404);
    }

    const businessUnitId = 1;
    const cfg = await getUpgConfig(businessUnitId);

    const payment_type = cfg.payment_type;
    if (!payment_type) {
      throw new AppError('UPG_PAYMENT_TYPE is required', 400);
    }

    const order_id = `DO${reservationId}`;
    const total_amount = Number(reservation.grand_total ?? 0).toFixed(2);
    const currency = cfg.currency ?? 'AED';
    const dbEmail = String((reservation as any)?.email ?? '').trim();
    const dbPhone = String((reservation as any)?.phone ?? '').trim();
    const dbName = String((reservation as any)?.customer_name ?? '').trim();

    const email = dbEmail || String(body?.email ?? '').trim();
    const phone = dbPhone || String(body?.phone ?? '').trim();
    const customer_name = dbName || String(body?.customer_name ?? '').trim();

    const customer_identifier = email;
    if (!customer_identifier) {
      throw new AppError('Missing email (customer_identifier)', 400);
    }

    const CallbackURL = cfg.callback_url;
    if (!CallbackURL) {
      throw new AppError('CallbackURL is required', 400);
    }

    const encryptedCard = String(body?.encrypted_card ?? '').trim();
    if (!encryptedCard) {
      throw new AppError('Encrypted card data is required', 400);
    }

    const cardEncryptionKey =
      (process.env['CARD_ENCRYPTION_KEY'] ?? '').replace(/^["']|["']$/g, '').trim() || undefined;
    const card = this.decryptCardData(encryptedCard, cardEncryptionKey);
    const cardNumber = card.card_number;
    const cardHolderName = card.card_holder_name;
    const expiryMonth = card.expiry_month;
    const expiryYear = card.expiry_year;
    const cvv = card.cvv;

    if (!cardNumber || !expiryMonth || !expiryYear || !cvv) {
      throw new AppError('Decrypted card data is incomplete', 400);
    }

    const rsaPublicKey = (process.env['UPG_RSA_PUBLIC_KEY'] ?? '').trim();
    if (!rsaPublicKey) {
      throw new AppError('UPG RSA public key is not configured (set UPG_RSA_PUBLIC_KEY)', 500);
    }

    const cardJson = JSON.stringify({
      Amount: total_amount,
      CardHolderName: cardHolderName,
      CardNumber: cardNumber,
      CVV: cvv,
      ExpiryMonth: expiryMonth,
      ExpiryYear: expiryYear,
      SaveCard: 'false',
      Token: '',
      Currency: currency,
    });

    const upgEncryptedCard = this.encryptCardPayload(rsaPublicKey, cardJson);
    const payload = {
      order_id,
      total_amount,
      UUId: null,
      payment_type,
      payment_data: [
        {
          type: 'CARD',
          data: upgEncryptedCard,
          //||
          //'I9VE7VOS/F2hJk627yEV65MHfTD+u1dqMMvr736FAWhFz/dzAWebsia80iRtrBnOcDwjdYa1y854yvQRrWu/meXz0tLESP3XWCUQ7daxeuzFv2WomStTMMc0QQgRa1eqDoz8L5pJ6J56y3nbturnATckoYSTQil8ejC2cju5V5pyieqDL8JVm2x946BsUGg1rjwBrgSO5VYSi/zDfMz99LUWroiJaJHf/3KY8stQIfUo44TR01WgaFgTNJLvi/99lQ9aqPr2msCZuVktXVSa9IwsBeQ3yW7EEZs6XwuD8fsxM38UV8BpMdoOXIY4EJrYfYMC6nLZSL8uoh2OcLW4VA==',
        },
      ],
      otp: null,
      otp_reference: null,
      Header: null,
      PreviousOrder_id: null,
      TokenId: null,
      customer_identifier,
      other_parameters: null,
      CallbackURL,
      ApprovalCode: '',
      PaymentDetails: null,
    };

    const { jwt_token } = await this.createJwtToken();
    const resp = await this.initiatePayment({ ...payload, jwt_token });
    console.log('resp', resp);
    await prisma.transaction_master.create({
      data: {
        reservation_id: reservationId,
        user_id: body?.user_id,
        customer_id: null,
        payment_mode_id: body?.payment_mode_id,
        terminal_id: reservation.terminal_id,
        partner_id: reservation.partner_id,
        sub_total: reservation.sub_total,
        tax_amount: reservation.tax_amount,
        discount_amount: reservation.discount_amount,
        grand_total: reservation.grand_total,
        payment_date: new Date(),
        payment_notes: null,
        receiver_notes: null,
        sale_notes: null,
        staff_notes: null,
        payment_status: payment_status.INITIATED,
        meta: { pg: { order_id: order_id, status: payment_status.INITIATED, raw: resp } } as any,
        request: {
          request: payload,
          jwt_token: jwt_token,
        },
      },
    });
    return { ...resp, order_id, customer_name, email, phone };
  }

  /**
   * Handles PG callback URL hit:
   * - validates OrderId & reservation
   * - creates transaction_master + transaction_payment on FAILURE for audit
   * - on SUCCESS uses BookingService.createTransaction and redirects to POS success page
   */
  async handleUpgCallback(req: Request, res: Response): Promise<void> {
    const q = req.query as Record<string, unknown>;
    const orderId = typeof q['OrderId'] === 'string' ? q['OrderId'] : '';

    const reservationId = parseReservationIdFromUpgOrderId(orderId);
    const existingReservation = await prisma.reservation.findFirst({
      where: { id: reservationId, is_deleted: false, is_active: true },
    });
    if (!existingReservation) {
      throw new AppError('Reservation not found', 404);
    }

    const transaction = await prisma.transaction_master.findFirst({
      where: { reservation_id: reservationId, is_deleted: false, is_active: true },
      select: {
        id: true,
        reservation_id: true,
        request: true,
      },
    });

    if (!transaction) {
      throw new AppError('Transaction not found', 404);
    }

    let jwt_token: string | undefined = undefined;
    if (
      transaction.request &&
      typeof transaction.request === 'object' &&
      transaction.request !== null
    ) {
      const request = transaction.request as any;
      if (!request.jwt_token || typeof request.jwt_token !== 'string') {
        throw new AppError('jwt_token is required', 400);
      }
      jwt_token = request.jwt_token;
    } else {
      throw new AppError('Invalid transaction request object', 400);
    }

    const businessUnitId = 1;
    const cfg = await getUpgConfig(businessUnitId);

    const verified = await this.getPaymentStatusWithRetries(
      orderId,
      jwt_token as string,
      cfg.appKey,
      5,
    );

    if (!verified) {
      throw new AppError('Payment status not found', 400);
    }

    const paymentStatus = verified ? (verified['paymentStatus'] ?? verified['PaymentStatus']) : '';
    if (paymentStatus === 'SUCCESS' || paymentStatus === 'success') {
      await prisma.transaction_master.update({
        where: { id: transaction.id, is_deleted: false, is_active: true },
        data: {
          payment_status: payment_status.PAID,
          response: { response: verified } as any,
        },
      });

      await prisma.reservation.update({
        where: { id: reservationId },
        data: {
          status: reservation_status.CONVERTED,
        },
      });

      await prisma.reservation_item.updateMany({
        where: { reservation_id: reservationId, is_deleted: false, is_active: true },
        data: { seat_status: reservation_item_seat_status.SOLD },
      });

      await this.bookingService.markEventSeatsBookedAfterCheckout(prisma, reservationId);
      await this.bookingService.createBookingRecord(prisma, transaction.id, reservationId);

      res.redirect(302, `${cfg.pos_success_url?.trim() ?? ''}/${transaction.id}`);
    } else {
      await prisma.transaction_master.update({
        where: { id: transaction.id, is_deleted: false, is_active: true },
        data: {
          payment_status: payment_status.FAILED,
          payment_notes: 'Payment failed',
          response: { response: verified } as any,
        },
      });

      const failBase = (cfg.pos_failure_url ?? '').trim();
      const failParams = new URLSearchParams({
        transaction_id: String(transaction.id),
        message: String(
          verified?.['statusMessage'] ?? verified?.['StatusMessage'] ?? 'Payment failed',
        ),
        status: String(verified?.['paymentStatus'] ?? verified?.['PaymentStatus'] ?? 'failed'),
        order_id: String(orderId),
      });
      const failUrl = failBase.replace(/\/+$/, '');
      res.redirect(302, `${failUrl}/?${failParams.toString()}`);
    }
  }
}
