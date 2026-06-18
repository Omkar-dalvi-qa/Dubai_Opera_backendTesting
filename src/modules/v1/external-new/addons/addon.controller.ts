import { NextFunction, Response } from 'express';
import { ExternalRequest } from '@/middleware/externalAuth';
import { logger } from '@/config/logger';
import { capturePosthogException } from '@/services/posthog-logs.service';
import { AddonService } from './addon.service';
import type {
  PostCheckoutAddonsCheckoutPayload,
  PostCheckoutAddonsReservePayload,
} from './addon.types';

const addonService = new AddonService();

type AddonLogContext = {
  operation: string;
  distributorId?: number;
  reservationId?: string;
  orderNumber?: string;
};

function logAddonFetched(ctx: AddonLogContext, resultCount?: number): void {
  logger.info(
    {
      type: 'external_addon_fetched',
      module: 'external',
      operation: ctx.operation,
      distributorId: ctx.distributorId,
      ...(ctx.reservationId ? { reservationId: ctx.reservationId } : {}),
      ...(ctx.orderNumber ? { orderNumber: ctx.orderNumber } : {}),
      ...(resultCount != null ? { resultCount } : {}),
    },
    'External addon fetched',
  );
}

function logAddonFailed(ctx: AddonLogContext, error: unknown): void {
  logger.error(
    {
      type: 'external_addon_failed',
      module: 'external',
      operation: ctx.operation,
      distributorId: ctx.distributorId,
      ...(ctx.reservationId ? { reservationId: ctx.reservationId } : {}),
      ...(ctx.orderNumber ? { orderNumber: ctx.orderNumber } : {}),
      err: error,
    },
    'External addon failed',
  );
  void capturePosthogException(error, {
    module: 'external',
    source: 'addon.controller',
    operation: ctx.operation,
    distributorId: ctx.distributorId,
    ...(ctx.reservationId ? { reservationId: ctx.reservationId } : {}),
    ...(ctx.orderNumber ? { orderNumber: ctx.orderNumber } : {}),
  });
}

function logAddonBookingStarted(ctx: AddonLogContext): void {
  logger.info(
    {
      type: 'external_booking_started',
      module: 'external',
      operation: ctx.operation,
      distributorId: ctx.distributorId,
      ...(ctx.reservationId ? { reservationId: ctx.reservationId } : {}),
      ...(ctx.orderNumber ? { orderNumber: ctx.orderNumber } : {}),
    },
    'External booking started',
  );
}

function logAddonBookingCreated(ctx: AddonLogContext): void {
  logger.info(
    {
      type: 'external_booking_created',
      module: 'external',
      operation: ctx.operation,
      distributorId: ctx.distributorId,
      ...(ctx.reservationId ? { reservationId: ctx.reservationId } : {}),
      ...(ctx.orderNumber ? { orderNumber: ctx.orderNumber } : {}),
    },
    'External booking created',
  );
}

function logAddonBookingFailed(ctx: AddonLogContext, error: unknown): void {
  logger.error(
    {
      type: 'external_booking_failed',
      module: 'external',
      operation: ctx.operation,
      distributorId: ctx.distributorId,
      ...(ctx.reservationId ? { reservationId: ctx.reservationId } : {}),
      ...(ctx.orderNumber ? { orderNumber: ctx.orderNumber } : {}),
      err: error,
    },
    'External booking failed',
  );
  void capturePosthogException(error, {
    module: 'external',
    source: 'addon.controller',
    operation: ctx.operation,
    distributorId: ctx.distributorId,
    ...(ctx.reservationId ? { reservationId: ctx.reservationId } : {}),
    ...(ctx.orderNumber ? { orderNumber: ctx.orderNumber } : {}),
  });
}

export class AddonController {
  async getValidReservationAddons(
    req: ExternalRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> {
    const { reservation_id } = req.params as { reservation_id: string };
    const ctx: AddonLogContext = {
      operation: 'getValidReservationAddons',
      distributorId: req.distributor?.id,
      reservationId: String(reservation_id ?? '').trim() || undefined,
    };

    try {
      const data = await addonService.getValidReservationAddons(req);
      const resultCount = Array.isArray(data) ? data.length : undefined;
      logAddonFetched(ctx, resultCount);
      res.success(data, 'Valid reservation addons fetched successfully');
    } catch (error) {
      logAddonFailed(ctx, error);
      next(error);
    }
  }

  async getAddonsByOrderId(req: ExternalRequest, res: Response, next: NextFunction): Promise<void> {
    const { order_id } = req.params as { order_id: string };
    const ctx: AddonLogContext = {
      operation: 'getAddonsByOrderId',
      distributorId: req.distributor?.id,
      orderNumber: String(order_id ?? '').trim() || undefined,
    };

    try {
      const data = await addonService.getAddonsByOrderId(req, order_id);
      const resultCount = Array.isArray(data) ? data.length : undefined;
      logAddonFetched(ctx, resultCount);
      res.success(data, 'Valid reservation addons fetched successfully');
    } catch (error) {
      logAddonFailed(ctx, error);
      next(error);
    }
  }

  async reservePostCheckoutAddons(
    req: ExternalRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> {
    const { order_id } = req.params as { order_id: string };
    const ctx: AddonLogContext = {
      operation: 'reservePostCheckoutAddons',
      distributorId: req.distributor?.id,
      orderNumber: String(order_id ?? '').trim() || undefined,
    };

    try {
      const payload = req.body as PostCheckoutAddonsReservePayload;
      const result = await addonService.reservePostCheckoutAddons(req, order_id, payload);
      ctx.reservationId =
        typeof result?.reservation_id === 'string' ? result.reservation_id : ctx.reservationId;
      ctx.orderNumber = typeof result?.order_id === 'string' ? result.order_id : ctx.orderNumber;
      logAddonBookingStarted(ctx);
      res.success(result, 'Add-on amount calculated');
    } catch (error) {
      logAddonBookingFailed(ctx, error);
      next(error);
    }
  }

  async checkoutPostCheckoutAddons(
    req: ExternalRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> {
    const { order_id } = req.params as { order_id: string };
    const ctx: AddonLogContext = {
      operation: 'checkoutPostCheckoutAddons',
      distributorId: req.distributor?.id,
      orderNumber: String(order_id ?? '').trim() || undefined,
    };

    try {
      const payload = req.body as PostCheckoutAddonsCheckoutPayload;
      const result = await addonService.checkoutPostCheckoutAddons(req, order_id, payload);
      ctx.reservationId =
        typeof result?.reservation_id === 'string' ? result.reservation_id : ctx.reservationId;
      ctx.orderNumber = typeof result?.order_number === 'string' ? result.order_number : ctx.orderNumber;
      logAddonBookingCreated(ctx);
      res.success(result, 'Add-ons paid and applied successfully');
    } catch (error) {
      logAddonBookingFailed(ctx, error);
      next(error);
    }
  }
}
