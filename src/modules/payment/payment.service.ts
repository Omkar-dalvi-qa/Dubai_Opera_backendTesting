import { prisma } from '@/config/prisma';
import { AppError } from '@/middleware/errorHandler';
import type { Request, Response } from 'express';
import { getUpgConfig } from './payment.config';
import { BookingService } from '@/modules/pos/booking/booking.service';
import { payment_status } from '@prisma/client';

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

  /**
   * Reservation-based payment initiation.
   * - Validates reservation exists
   * - Step 1: create token
   * - Step 2: initiate payment with payload matching `initiateUpgPaymentBodySchema`
   */
  async upgPaymentForReservation(
    _req: Request,
    reservationId: number,
    body?: {
      customer_name?: string;
      email?: string;
      phone?: string;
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

    const payload = {
      order_id,
      total_amount,
      UUId: null,
      payment_type,
      payment_data: [
        {
          type: 'CARD',
          data: 'I9VE7VOS/F2hJk627yEV65MHfTD+u1dqMMvr736FAWhFz/dzAWebsia80iRtrBnOcDwjdYa1y854yvQRrWu/meXz0tLESP3XWCUQ7daxeuzFv2WomStTMMc0QQgRa1eqDoz8L5pJ6J56y3nbturnATckoYSTQil8ejC2cju5V5pyieqDL8JVm2x946BsUGg1rjwBrgSO5VYSi/zDfMz99LUWroiJaJHf/3KY8stQIfUo44TR01WgaFgTNJLvi/99lQ9aqPr2msCZuVktXVSa9IwsBeQ3yW7EEZs6XwuD8fsxM38UV8BpMdoOXIY4EJrYfYMC6nLZSL8uoh2OcLW4VA==',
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
    const status = typeof q['Status'] === 'string' ? q['Status'] : '';
    const statusCode = typeof q['StatusCode'] === 'string' ? q['StatusCode'] : '';
    const statusMessage = typeof q['StatusMessage'] === 'string' ? q['StatusMessage'] : '';
    const amountStr = typeof q['Amount'] === 'string' ? q['Amount'] : '';
    const currency = typeof q['Currency'] === 'string' ? q['Currency'] : '';
    const pgName = typeof q['PGName'] === 'string' ? q['PGName'] : '';
    const pgRef = typeof q['PGReferenceID'] === 'string' ? q['PGReferenceID'] : '';
    const trackingId = typeof q['TrackingId'] === 'string' ? q['TrackingId'] : '';

    console.log('[payment/callback] hit', {
      orderId,
      status,
      statusCode,
      currency,
      amountStr,
      pgName,
      pgRef,
      trackingId,
    });
    const businessUnitId = 1;
    const cfg = await getUpgConfig(businessUnitId);
    const failUrlRaw = cfg.pos_failure_url?.trim();
    if (!failUrlRaw) {
      throw new AppError('pos_failure_url is required', 400);
    }
    let failUrl: URL;
    try {
      failUrl = new URL(failUrlRaw);
    } catch {
      throw new AppError('pos_failure_url must be a valid absolute URL', 400);
    }

    const reservationId = parseInt(orderId.replace(/\D/g, ''), 10);

    const reservation = await prisma.reservation.findFirst({
      where: { id: reservationId, is_deleted: false, is_active: true },
      select: {
        id: true,
        user_id: true,
        terminal_id: true,
        partner_id: true,
        customer_name: true,
        email: true,
        phone: true,
        sub_total: true,
        tax_amount: true,
        discount_amount: true,
        grand_total: true,
      },
    });
    if (!reservation) {
      failUrl.searchParams.set('payment_status', 'fail');
      failUrl.searchParams.set('reason', 'reservation_not_found');
      res.redirect(302, failUrl.toString());
      return;
    }

    // Amount validation (best-effort)
    const amountNum = Number(amountStr);
    const expectedAmount = Number(reservation.grand_total ?? 0);
    if (amountStr && Number.isFinite(amountNum) && Number.isFinite(expectedAmount)) {
      if (Math.abs(amountNum - expectedAmount) > 0.01) {
        failUrl.searchParams.set('payment_status', 'fail');
        failUrl.searchParams.set('reason', 'amount_mismatch');
        res.redirect(302, failUrl.toString());
        return;
      }
    }

    const normalizedStatus = String(status || '').toLowerCase();
    const isSuccess = normalizedStatus === 'success';

    const callbackUserId =
      Number(process.env['PAYMENT_CALLBACK_USER_ID'] ?? 0) || reservation.user_id || 0;
    const terminalId =
      reservation.terminal_id ?? (Number(process.env['PAYMENT_CALLBACK_TERMINAL_ID'] ?? 0) || null);
    const paymentModeId = Number(process.env['POS_GATEWAY_PAYMENT_MODE_ID'] ?? 0);

    if (!callbackUserId || !terminalId || !paymentModeId) {
      failUrl.searchParams.set('payment_status', 'fail');
      failUrl.searchParams.set('reason', 'callback_env_missing');
      res.redirect(302, failUrl.toString());
      return;
    }

    if (!isSuccess) {
      const txn = await prisma.transaction_master.create({
        data: {
          reservation_id: reservation.id,
          user_id: callbackUserId,
          customer_id: null,
          payment_mode_id: paymentModeId,
          terminal_id: terminalId,
          currency_id: null,
          partner_id: reservation.partner_id ?? null,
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
          meta: {
            pg: { order_id: orderId, status, statusCode, statusMessage, raw: q },
          } as any,
        },
      });
      await prisma.transaction_payment.create({
        data: {
          transaction_id: txn.id,
          payment_mode_id: paymentModeId,
          reference_number: orderId,
          gateway_name: pgName || null,
          gateway_transaction_id: pgRef || trackingId || null,
          amount: reservation.grand_total,
          currency_id: undefined,
          status: 'FAILED',
          response_code: statusCode || null,
          response_message: statusMessage || status || null,
          meta: { pg: { raw: q } } as any,
        },
      });

      failUrl.searchParams.set('payment_status', 'fail');
      failUrl.searchParams.set('transaction_id', String(txn.id));
      failUrl.searchParams.set('reason', statusMessage || status || 'failure');
      res.redirect(302, failUrl.toString());
      return;
    }

    // SUCCESS: create transaction and finalize reservation
    try {
      const userForBooking: any = {
        id: callbackUserId,
        token_record: { terminal_id: terminalId, currency_id: null },
      };
      const payload: any = {
        customer_name: reservation.customer_name ?? '',
        email: reservation.email ?? '',
        phone: reservation.phone ?? '',
        payment_mode_id: paymentModeId,
        terminal_id: terminalId,
        payment_notes: '',
        receiver_notes: '',
        sale_notes: '',
        staff_notes: '',
        partner_id: reservation.partner_id ?? null,
      };
      const transaction = await this.bookingService.createTransaction(
        userForBooking,
        reservation.id,
        payload,
      );

      await prisma.transaction_payment.updateMany({
        where: { transaction_id: transaction.id, is_deleted: false },
        data: {
          reference_number: orderId,
          gateway_name: pgName || null,
          gateway_transaction_id: pgRef || trackingId || null,
          response_code: statusCode || null,
          response_message: statusMessage || 'SUCCESS',
          status: 'PAID',
          meta: { pg: { raw: q } } as any,
        },
      });

      const successBase = cfg.pos_success_url?.trim();
      if (!successBase) {
        failUrl.searchParams.set('payment_status', 'fail');
        failUrl.searchParams.set('reason', 'pos_success_url_not_configured');
        res.redirect(302, failUrl.toString());
        return;
      }
      let successUrl: URL;
      try {
        successUrl = new URL(`/pos/success/${transaction.id}`, successBase);
      } catch {
        failUrl.searchParams.set('payment_status', 'fail');
        failUrl.searchParams.set('reason', 'pos_success_url_invalid');
        res.redirect(302, failUrl.toString());
        return;
      }
      res.redirect(302, successUrl.toString());
    } catch {
      failUrl.searchParams.set('payment_status', 'fail');
      failUrl.searchParams.set('reason', 'transaction_create_failed');
      res.redirect(302, failUrl.toString());
    }
  }
}
