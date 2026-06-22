import { logger, POSTHOG_SEND } from '@/config/logger';

export type PosBookingChannel = 'external_api' | 'pos';

export type PosBookingLogContext = {
  operation: string;
  channel: PosBookingChannel;
  distributorId?: number | null;
  terminalId?: number | null;
  reservationId?: string;
  orderNumber?: string;
  transactionId?: number;
};

const IMP_LOG = true as const;

function impLogKey(operation: string): string {
  return `pos.booking.${operation}`;
}

function channelFields(ctx: PosBookingLogContext): Record<string, unknown> {
  const isExternal = ctx.channel === 'external_api';
  return {
    booking_channel: ctx.channel,
    api_source: isExternal ? 'distributor_api' : 'pos_api',
    ...(isExternal && ctx.distributorId != null ? { distributorId: ctx.distributorId } : {}),
    ...(!isExternal && ctx.terminalId != null ? { terminalId: ctx.terminalId } : {}),
  };
}

function baseFields(ctx: PosBookingLogContext, extra?: Record<string, unknown>) {
  return {
    ...POSTHOG_SEND,
    imp_log: IMP_LOG,
    imp_log_key: impLogKey(ctx.operation),
    module: 'pos' as const,
    operation: ctx.operation,
    ...channelFields(ctx),
    ...(ctx.reservationId ? { reservationId: ctx.reservationId } : {}),
    ...(ctx.orderNumber ? { orderNumber: ctx.orderNumber } : {}),
    ...(ctx.transactionId != null ? { transactionId: ctx.transactionId } : {}),
    ...extra,
  };
}

export function resolvePosBookingChannel(
  externalDistributorId: number | null | undefined,
): PosBookingChannel {
  return externalDistributorId != null ? 'external_api' : 'pos';
}

export function logPosBookingStarted(ctx: PosBookingLogContext): void {
  logger.info(
    {
      type: ctx.channel === 'external_api' ? 'external_booking_started' : 'pos_booking_started',
      ...baseFields(ctx),
    },
    ctx.channel === 'external_api' ? 'Distributor API booking started' : 'POS booking started',
  );
}

export function logPosBookingCreated(ctx: PosBookingLogContext, extra?: Record<string, unknown>): void {
  logger.info(
    {
      type: ctx.channel === 'external_api' ? 'external_booking_created' : 'pos_booking_created',
      ...baseFields(ctx, extra),
    },
    ctx.channel === 'external_api' ? 'Distributor API booking created' : 'POS booking created',
  );
}

export function logPosBookingFailed(
  ctx: PosBookingLogContext,
  error: unknown,
  extra?: Record<string, unknown>,
): void {
  logger.error(
    {
      type: ctx.channel === 'external_api' ? 'external_booking_failed' : 'pos_booking_failed',
      ...baseFields(ctx, extra),
      err: error,
    },
    ctx.channel === 'external_api' ? 'Distributor API booking failed' : 'POS booking failed',
  );
}

export function logPosBookingRecordsCreated(
  ctx: PosBookingLogContext,
  recordCount: number,
): void {
  logger.info(
    {
      type: 'booking_records_created',
      ...baseFields(ctx, { recordCount }),
    },
    'Booking records created',
  );
}

export function logPosBookingRecordsFailed(ctx: PosBookingLogContext, error: unknown): void {
  logger.error(
    {
      type: 'booking_records_failed',
      ...baseFields(ctx),
      err: error,
    },
    'Booking record creation failed',
  );
}

export function logPosPaymentRefund(
  ctx: PosBookingLogContext,
  refundAmount?: number,
): void {
  logger.info(
    {
      type: 'payment_refund',
      ...baseFields(ctx, refundAmount != null ? { refundAmount } : {}),
    },
    'Payment refund started',
  );
}

export function logPosPaymentRefundFailed(ctx: PosBookingLogContext, error: unknown): void {
  logger.error(
    {
      type: 'payment_refund_failed',
      ...baseFields(ctx),
      err: error,
    },
    'Payment refund failed',
  );
}

/** Logs when a ticket is paid with cash on a POS terminal (not distributor API). */
export function logPosCashPaymentCompleted(
  ctx: PosBookingLogContext & {
    amount: number;
    paymentModeCode?: string | null;
  },
): void {
  if (ctx.channel !== 'pos') return;

  const code = String(ctx.paymentModeCode ?? '').toUpperCase();
  if (code !== 'CASH') return;

  logger.info(
    {
      type: 'pos_cash_payment_completed',
      ...baseFields(ctx, {
        paymentModeCode: 'CASH',
        amount: ctx.amount,
      }),
    },
    'POS cash payment completed',
  );
}
