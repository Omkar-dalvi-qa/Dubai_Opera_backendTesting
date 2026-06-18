import { logger, secureLogger } from '@/config/logger';
import { capturePosthogException } from '@/services/posthog-logs.service';

export type BookingLogContext = {
  operation: string;
  distributorId?: number;
  reservationId?: string;
  orderNumber?: string;
};

export type BookingLogSource = 'booking.service' | 'booking.controller';

function baseFields(ctx: BookingLogContext, extra?: Record<string, unknown>) {
  return {
    module: 'external' as const,
    operation: ctx.operation,
    distributorId: ctx.distributorId,
    ...(ctx.reservationId ? { reservationId: ctx.reservationId } : {}),
    ...(ctx.orderNumber ? { orderNumber: ctx.orderNumber } : {}),
    ...extra,
  };
}

export function logBookingFetched(source: BookingLogSource, ctx: BookingLogContext): void {
  logger.info(
    { type: 'external_booking_fetched', source, ...baseFields(ctx) },
    'External booking fetched',
  );
}

export function logBookingUpdated(source: BookingLogSource, ctx: BookingLogContext): void {
  logger.info(
    { type: 'external_booking_updated', source, ...baseFields(ctx) },
    'External booking updated',
  );
}

export function logBookingStarted(source: BookingLogSource, ctx: BookingLogContext): void {
  logger.info(
    { type: 'external_booking_started', source, ...baseFields(ctx) },
    'External booking started',
  );
}

export function logBookingCreated(source: BookingLogSource, ctx: BookingLogContext): void {
  logger.info(
    { type: 'external_booking_created', source, ...baseFields(ctx) },
    'External booking created',
  );
}

export function logBookingFailed(
  source: BookingLogSource,
  ctx: BookingLogContext,
  error: unknown,
): void {
  logger.error(
    { type: 'external_booking_failed', ...baseFields(ctx), err: error },
    'External booking failed',
  );
  void capturePosthogException(error, { ...baseFields(ctx), source });
}

export function logBookingValidationFailed(
  source: BookingLogSource,
  ctx: BookingLogContext,
  field?: string,
): void {
  logger.warn(
    {
      type: 'external_booking_validation_failed',
      source,
      ...baseFields(ctx),
      ...(field ? { field } : {}),
    },
    'External booking validation failed',
  );
}

export function logPaymentRefund(
  source: BookingLogSource,
  ctx: BookingLogContext,
  refundAmount?: number,
): void {
  logger.info(
    {
      type: 'payment_refund',
      source,
      ...baseFields(ctx),
      ...(refundAmount != null ? { refundAmount } : {}),
    },
    'Payment refund started',
  );
}

export function logPaymentRefundFailed(
  source: BookingLogSource,
  ctx: BookingLogContext,
  error: unknown,
): void {
  logger.error(
    { type: 'payment_refund_failed', ...baseFields(ctx), err: error },
    'Payment refund failed',
  );
  void capturePosthogException(error, { ...baseFields(ctx), source });
}

export function logPdfGenerationFailed(
  source: BookingLogSource,
  ctx: BookingLogContext,
  error: unknown,
): void {
  logger.error(
    { type: 'pdf_generation_failed', ...baseFields(ctx), err: error },
    'PDF generation failed',
  );
  void capturePosthogException(error, { ...baseFields(ctx), source });
}

export function logPaymentCallbackFailed(source: BookingLogSource, error: unknown): void {
  secureLogger.error(
    {
      type: 'payment_callback_failed',
      module: 'external',
      operation: 'paymentCallback',
      err: error,
    },
    'Payment callback failed',
  );
  void capturePosthogException(error, {
    module: 'external',
    source,
    operation: 'paymentCallback',
  });
}
