import { prisma } from '@/config/prisma';
import { AppError } from '@/middleware/errorHandler';
import type { Request, Response } from 'express';
import { BookingService } from '@/modules/v1/pos/booking/booking.service';
import { payment_status, reservation_item_seat_status, reservation_status } from '@prisma/client';
import { emailService } from '@/utils/email.service';
// import { AuthenticatedRequest } from '@/middleware/authmiddleware';

type UpgJwtTokenResponse = {
  jwt_token: string;
};

type UpgInitiateResponse = {
  paymentUrl?: string;
  [k: string]: unknown;
};

type UpgPaymentStatusResponse = Record<string, unknown>;

type UpgConfig = {
  baseUrl: string;
  apiKey: string;
  appKey: string;
  language?: string;
  country?: string;
  appVersion?: string;
  pos_success_url?: string;
  pos_failure_url?: string;
  callback_url?: string;
  payment_type?: string;
  currency?: string;
};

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

  private getFrontendPayLaterBaseUrl(): string {
    const frontendBaseUrl = String(process.env['FRONTEND_PAYLATER_URL'] ?? '').trim();
    if (!frontendBaseUrl) {
      throw new AppError('FRONTEND_PAYLATER_URL is required for pay later flow', 500);
    }
    return frontendBaseUrl.replace(/\/+$/, '');
  }

  private getPayLaterFrontendUrl(
    reservationId: number,
    query?: { link_status?: string; message?: string },
  ): string {
    const url = new URL(`${this.getFrontendPayLaterBaseUrl()}/pay-later`);
    url.searchParams.set('reservation_id', String(reservationId));
    if (query?.link_status) {
      url.searchParams.set('link_status', query.link_status);
    }
    if (query?.message) {
      url.searchParams.set('message', query.message);
    }
    return url.toString();
  }

  private getBackendBaseUrl(req: Request): string {
    const protoHeader = req.headers['x-forwarded-proto'];
    const protoRaw = Array.isArray(protoHeader) ? protoHeader[0] : protoHeader;
    const proto = String(protoRaw ?? req.protocol).split(',')[0]?.trim() || req.protocol;
    const host = req.get('host');
    if (!host) {
      throw new AppError('Missing Host header', 400);
    }
    return `${proto}://${host}`;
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
      pos_success_url: String(process.env['UPG_POS_SUCCESS_URL'] ?? '').trim() || undefined,
      pos_failure_url: String(process.env['UPG_POS_FAILURE_URL'] ?? '').trim() || undefined,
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
            <p style="margin: 0 0 8px;">If the button does not work, copy this URL into your browser:</p>
            <p style="word-break: break-all; margin: 0; color: #6f42c1;">${args.paymentUrl}</p>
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

  async createJwtToken(): Promise<UpgJwtTokenResponse> {
    const cfg = this.getUpgConfigFromEnv();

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
    const cfg = this.getUpgConfigFromEnv();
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
    const cfg = this.getUpgConfigFromEnv();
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

    const order_id = `DO${reservationId}`;
    const total_amount = Number(reservation.grand_total ?? 0).toFixed(2);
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
      throw new AppError('encrypted_card is required', 400);
    }
    const payload = {
      order_id,
      total_amount,
      UUId: null,
      payment_type,
      payment_data: [
        {
          type: 'CARD',
          data: encryptedCard,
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

  async payLaterForReservation(
    req: Request,
    reservationId: number,
    body: {
      customer_name?: string;
      email?: string;
      phone?: string;
      payment_mode_id?: number;
      user_id?: number;
    },
  ): Promise<Record<string, unknown>> {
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
    const expiryHours = businessUnit.paymentlink_expire_in_hours ?? 24;
    const expiresAt = new Date(Date.now() + expiryHours * 60 * 60 * 1000);

    const cfg = this.getUpgConfigFromEnv();
    const order_id = `DO${reservationId}`;
    const total_amount = Number(reservation.grand_total ?? 0).toFixed(2);
    const currency = cfg.currency ?? 'AED';
    const dbEmail = String((reservation as any)?.email ?? '').trim();
    const dbPhone = String((reservation as any)?.phone ?? '').trim();
    const dbName = String((reservation as any)?.customer_name ?? '').trim();

    const email = dbEmail || String(body?.email ?? '').trim();
    const phone = dbPhone || String(body?.phone ?? '').trim();
    const customer_name = dbName || String(body?.customer_name ?? '').trim();

    if (!email) {
      throw new AppError('Customer email is required for pay later', 400);
    }

    const payLaterUrl = this.getPayLaterFrontendUrl(reservationId);
    const payLaterRedirectUrl = `${this.getBackendBaseUrl(req).replace(/\/+$/, '')}/endpoint/v1/payment/pay-later/redirect/${encodeURIComponent(String(reservationId))}`;

    await emailService.sendEmail({
      to: email,
      subject: `Complete your payment - ${order_id}`,
      html: this.buildPayLaterEmailHtml({
        customerName: customer_name,
        orderId: order_id,
        amount: total_amount,
        currency,
        paymentUrl: payLaterRedirectUrl,
      }),
    });

    await prisma.reservation.update({
      where: { id: reservationId },
      data: { is_pay_later: true, expires_at: expiresAt },
    });

    return {
      order_id,
      pay_later_url: payLaterUrl,
      email,
      phone,
      customer_name,
      expires_at: expiresAt,
      paymentlink_expire_in_hours: expiryHours,
    };
  }

  async validatePayLaterLink(reservationId: number): Promise<Record<string, unknown>> {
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
      throw new AppError('Invalid pay later link', 404);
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

  async getPayLaterRedirectUrl(reservationId: number): Promise<string> {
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
      });
    }
    const expiresAt = new Date(reservation.expires_at);
    if (expiresAt.getTime() < Date.now()) {
      return this.getPayLaterFrontendUrl(reservationId, {
        link_status: 'expired',
        message: 'Link expired',
      });
    }
    return this.getPayLaterFrontendUrl(reservationId);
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
    let transactionId = '';
    let failBase = String(process.env['UPG_POS_FAILURE_URL'] ?? '').trim();

    try {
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
        },
      });

      if (!transaction) {
        throw new AppError('Transaction not found', 404);
      }
      transactionId = String(transaction.id);

      const cfg = this.getUpgConfigFromEnv();
      failBase = (cfg.pos_failure_url ?? '').trim() || failBase;

      const callbackAmountRaw = typeof q['Amount'] === 'string' ? q['Amount'].trim() : '';
      const callbackCurrencyRaw = typeof q['Currency'] === 'string' ? q['Currency'].trim() : '';
      const callbackAmount = Number(callbackAmountRaw.replace(/,/g, ''));
      const expectedAmount = Number(existingReservation.grand_total ?? 0);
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

        const failParams = new URLSearchParams({
          transaction_id: String(transaction.id),
          message: 'Payment callback mismatch: amount/currency validation failed',
          status: 'mismatch',
          order_id: String(orderId),
        });
        const failUrl = failBase.replace(/\/+$/, '');
        res.redirect(302, `${failUrl}/?${failParams.toString()}`);
        return;
      }

      const { jwt_token } = await this.createJwtToken();

      const verified = await this.getPaymentStatusWithRetries(
        orderId,
        jwt_token as string,
        cfg.appKey,
        5,
      );

      if (!verified) {
        throw new AppError('Payment status not found', 400);
      }

      const paymentStatus = verified
        ? (verified['paymentStatus'] ?? verified['PaymentStatus'])
        : '';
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
      return;
    } catch (error: any) {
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

      const fallbackBase = failBase.replace(/\/+$/, '');
      if (fallbackBase) {
        const failParams = new URLSearchParams({
          transaction_id: transactionId,
          message,
          status,
          order_id: String(orderId),
        });
        res.redirect(302, `${fallbackBase}/?${failParams.toString()}`);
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
