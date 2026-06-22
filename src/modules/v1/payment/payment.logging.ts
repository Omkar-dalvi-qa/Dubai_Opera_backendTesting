import { secureLogger, POSTHOG_SEND } from '@/config/logger';
import {
  gatewayPathFromUrl,
  paymentStatusFromGateway,
  toWideScalars,
  truncateScalar,
  wideErrorMessage,
  wideErrorType,
  type WideEventAttributes,
} from '@/config/wide-event';

export type PaymentLogContext = {
  operation: string;
  orderId?: string;
  reservationId?: string;
  transactionId?: string;
};

function paymentWideBase(event: string, ctx: PaymentLogContext): Record<string, unknown> {
  return {
    ...POSTHOG_SEND,
    event,
    imp_log_key: `payment.${ctx.operation}`,
    module: 'payment',
    provider: 'UPG',
    operation: ctx.operation,
    ...(ctx.orderId ? { order_id: ctx.orderId } : {}),
    ...(ctx.reservationId ? { reservation_id: ctx.reservationId } : {}),
    ...(ctx.transactionId ? { transaction_id: ctx.transactionId } : {}),
  };
}

/** Scalar metadata extracted from a gateway JSON body — never log the full payload. */
export function gatewayResponseScalars(json: unknown): WideEventAttributes {
  if (!json || typeof json !== 'object' || Array.isArray(json)) {
    return {};
  }
  const record = json as Record<string, unknown>;
  return toWideScalars({
    provider_status: String(record['status'] ?? record['Status'] ?? '').toUpperCase() || undefined,
    payment_status: paymentStatusFromGateway(json),
    provider_error: truncateScalar(record['error'] ?? record['Error']),
    payment_url_present:
      typeof record['paymentUrl'] === 'string' ? record['paymentUrl'].trim().length > 0 : undefined,
    auth_url_present:
      typeof record['auth_url'] === 'string' ? record['auth_url'].trim().length > 0 : undefined,
  });
}

/**
 * One wide event per gateway round-trip (request + response metadata, no bodies).
 */
export function logPaymentGatewayWideEvent(
  ctx: PaymentLogContext,
  meta: {
    event: string;
    url: string;
    method: string;
    durationMs: number;
    httpStatus: number;
    status: 'success' | 'failed';
    scalars?: WideEventAttributes;
  },
): void {
  secureLogger.info(
    {
      ...paymentWideBase(meta.event, ctx),
      gateway_path: gatewayPathFromUrl(meta.url),
      http_method: meta.method,
      duration_ms: meta.durationMs,
      http_status: meta.httpStatus,
      status: meta.status,
      ...meta.scalars,
    },
    `${meta.event} completed`,
  );
}

export function logPaymentGatewayWideFailure(
  ctx: PaymentLogContext,
  meta: {
    event: string;
    url: string;
    method: string;
    durationMs: number;
    httpStatus?: number;
    scalars?: WideEventAttributes;
  },
  error: unknown,
): void {
  secureLogger.error(
    {
      ...paymentWideBase(meta.event, ctx),
      gateway_path: gatewayPathFromUrl(meta.url),
      http_method: meta.method,
      duration_ms: meta.durationMs,
      http_status: meta.httpStatus,
      status: 'failed',
      error_type: wideErrorType(error),
      error_message: wideErrorMessage(error),
      ...meta.scalars,
      err: error,
    },
    `${meta.event} failed`,
  );
}

/** One wide event when a payment session / redirect is created. */
export function logPaymentInitiatedWide(
  ctx: PaymentLogContext,
  fields: WideEventAttributes,
): void {
  secureLogger.info(
    {
      ...paymentWideBase('payment.initiated', ctx),
      status: 'success',
      ...fields,
    },
    'payment.initiated',
  );
}

export function logPayLaterInitiatedWide(
  ctx: PaymentLogContext,
  fields: WideEventAttributes,
): void {
  secureLogger.info(
    {
      ...paymentWideBase('payment.pay_later_initiated', ctx),
      status: 'success',
      ...fields,
    },
    'payment.pay_later_initiated',
  );
}

/** Scalar callback query fields only — never log the full query object. */
export function callbackQueryScalars(q: Record<string, unknown>): WideEventAttributes {
  return toWideScalars({
    callback_amount: typeof q['Amount'] === 'string' ? q['Amount'].trim() : undefined,
    callback_currency: typeof q['Currency'] === 'string' ? q['Currency'].trim() : undefined,
  });
}

/** One wide event when a PG callback is fully processed. */
export function logPaymentCallbackWide(
  ctx: PaymentLogContext,
  fields: WideEventAttributes & { status: 'success' | 'failed' },
  error?: unknown,
): void {
  const event = fields.status === 'success' ? 'payment.completed' : 'payment.callback_failed';
  const level = fields.status === 'success' ? 'info' : 'error';
  const payload = {
    ...paymentWideBase(event, ctx),
    ...fields,
  };

  if (level === 'info') {
    secureLogger.info(payload, event);
    return;
  }

  secureLogger.error({ ...payload, err: error }, event);
}
