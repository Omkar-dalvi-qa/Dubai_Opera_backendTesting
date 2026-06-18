import { NextFunction, Response } from 'express';
import { ScannerService } from './scanner.service';
import { ScannerAddonRedeemError, ScannerTicketRedeemError } from './scanner.types';
import { AuthenticatedRequest } from '@/middleware/authmiddleware';
import { logger } from '@/config/logger';
import { capturePosthogException } from '@/services/posthog-logs.service';

const scannerService = new ScannerService();

type ScannerLogContext = {
  operation: string;
  userId?: number;
  barcode?: string;
  orderNumber?: string;
  redeemType?: 'ticket' | 'addon';
};

function logScannerBookingFetched(ctx: ScannerLogContext, resultCount?: number): void {
  logger.info(
    {
      type: 'scanner_booking_fetched',
      module: 'scanner',
      operation: ctx.operation,
      userId: ctx.userId,
      ...(ctx.barcode ? { barcode: ctx.barcode } : {}),
      ...(ctx.orderNumber ? { orderNumber: ctx.orderNumber } : {}),
      ...(resultCount != null ? { resultCount } : {}),
    },
    'Scanner booking fetched',
  );
}

function logScannerBookingFailed(ctx: ScannerLogContext, error: unknown): void {
  logger.error(
    {
      type: 'scanner_booking_failed',
      module: 'scanner',
      operation: ctx.operation,
      userId: ctx.userId,
      ...(ctx.barcode ? { barcode: ctx.barcode } : {}),
      ...(ctx.orderNumber ? { orderNumber: ctx.orderNumber } : {}),
      err: error,
    },
    'Scanner booking failed',
  );
  void capturePosthogException(error, {
    module: 'scanner',
    source: 'scanner.controller',
    operation: ctx.operation,
    userId: ctx.userId,
    ...(ctx.barcode ? { barcode: ctx.barcode } : {}),
    ...(ctx.orderNumber ? { orderNumber: ctx.orderNumber } : {}),
  });
}

function logScannerRedeemSuccess(ctx: ScannerLogContext): void {
  logger.info(
    {
      type: 'scanner_redeem_success',
      module: 'scanner',
      operation: ctx.operation,
      userId: ctx.userId,
      redeemType: ctx.redeemType,
      ...(ctx.barcode ? { barcode: ctx.barcode } : {}),
      ...(ctx.orderNumber ? { orderNumber: ctx.orderNumber } : {}),
    },
    'Scanner redeem successful',
  );
}

function logScannerRedeemFailed(ctx: ScannerLogContext, error: unknown, warnOnly = false): void {
  const payload = {
    type: 'scanner_redeem_failed',
    module: 'scanner',
    operation: ctx.operation,
    userId: ctx.userId,
    redeemType: ctx.redeemType,
    ...(ctx.barcode ? { barcode: ctx.barcode } : {}),
    ...(ctx.orderNumber ? { orderNumber: ctx.orderNumber } : {}),
  };

  if (warnOnly) {
    logger.warn(payload, 'Scanner redeem failed');
    return;
  }

  logger.error({ ...payload, err: error }, 'Scanner redeem failed');
  void capturePosthogException(error, {
    module: 'scanner',
    source: 'scanner.controller',
    operation: ctx.operation,
    userId: ctx.userId,
    redeemType: ctx.redeemType,
    ...(ctx.barcode ? { barcode: ctx.barcode } : {}),
    ...(ctx.orderNumber ? { orderNumber: ctx.orderNumber } : {}),
  });
}

function orderNumberFromDetails(details: Record<string, unknown> | undefined): string | undefined {
  const value = details?.['order_number'];
  return typeof value === 'string' && value.trim() !== '' ? value : undefined;
}

export class ScannerController {
  async getBookingDetails(
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> {
    const { barcode } = req.params as { barcode: string };
    const ctx: ScannerLogContext = {
      operation: 'getBookingDetails',
      userId: req.user?.id,
      barcode,
    };

    try {
      const data = await scannerService.getBookingDetails(req, barcode);
      const resultCount = Array.isArray(data) ? data.length : undefined;
      logScannerBookingFetched(ctx, resultCount);
      res.success(data, 'Booking details fetched successfully');
    } catch (error) {
      logScannerBookingFailed(ctx, error);
      next(error);
    }
  }

  async getBookingDetailsWithAddon(
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> {
    const { barcode } = req.params as { barcode: string };
    const ctx: ScannerLogContext = {
      operation: 'getBookingDetailsWithAddon',
      userId: req.user?.id,
      barcode,
    };

    try {
      const data = await scannerService.getBookingDetailsWithAddon(req, barcode);
      logScannerBookingFetched(ctx, 1);
      res.success(data, 'Addon booking details fetched successfully');
    } catch (error) {
      logScannerBookingFailed(ctx, error);
      next(error);
    }
  }

  async redeemAddon(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    const { barcode } = req.body as { barcode?: string };
    const ctx: ScannerLogContext = {
      operation: 'redeemAddon',
      userId: req.user?.id,
      barcode,
      redeemType: 'addon',
    };

    try {
      const data = await scannerService.redeemAddon(req);
      ctx.orderNumber = data.order_number;
      logScannerRedeemSuccess(ctx);
      res.success(data, 'Addon redeemed successfully');
    } catch (error) {
      logScannerRedeemFailed(ctx, error);
      next(error);
    }
  }

  async redeemBookings(
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> {
    const { barcode } = req.body as { barcode?: string };
    const ctx: ScannerLogContext = {
      operation: 'redeemBookings',
      userId: req.user?.id,
      barcode: String(barcode ?? '').trim() || undefined,
    };

    try {
      const data = await scannerService.redeemBookings(req);
      ctx.redeemType = data.type;
      ctx.orderNumber = orderNumberFromDetails(data.details);
      logScannerRedeemSuccess(ctx);
      const message =
        data.type === 'ticket' ? 'Ticket redeemed successfully' : 'Addon redeemed successfully';
      res.success(data, message);
    } catch (error) {
      if (error instanceof ScannerAddonRedeemError) {
        ctx.redeemType = 'addon';
        ctx.orderNumber = orderNumberFromDetails(error.addonData.details);
        logScannerRedeemFailed(ctx, error, true);
        res.fail(error.message, error.statusCode, { ...error.addonData });
        return;
      }
      if (error instanceof ScannerTicketRedeemError) {
        ctx.redeemType = 'ticket';
        ctx.orderNumber = orderNumberFromDetails(error.ticketData.details);
        logScannerRedeemFailed(ctx, error, true);
        res.fail(error.message, error.statusCode, { ...error.ticketData });
        return;
      }
      logScannerRedeemFailed(ctx, error);
      next(error);
    }
  }
}
