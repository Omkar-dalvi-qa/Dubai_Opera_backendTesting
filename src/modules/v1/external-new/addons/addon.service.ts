import { prisma } from '@/config/prisma';
import { logger } from '@/config/logger';
import { capturePosthogException } from '@/services/posthog-logs.service';
import { ExternalRequest } from '@/middleware/externalAuth';
import { AppError } from '@/middleware/errorHandler';
import { BookingService } from '@/modules/v1/pos/booking/booking.service';
import { addon_type } from '@prisma/client';
import type { PostCheckoutAddonLine } from '@/modules/v1/pos/booking/booking.types';
import type {
  PostCheckoutAddonsCheckoutPayload,
  PostCheckoutAddonsReservePayload,
} from './addon.types';

const bookingService = new BookingService();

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
    source: 'addon.service',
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
    source: 'addon.service',
    operation: ctx.operation,
    distributorId: ctx.distributorId,
    ...(ctx.reservationId ? { reservationId: ctx.reservationId } : {}),
    ...(ctx.orderNumber ? { orderNumber: ctx.orderNumber } : {}),
  });
}

function normalizePostCheckoutItems(items: PostCheckoutAddonLine[]): PostCheckoutAddonLine[] {
  return items.map(item => ({
    product_id: item.product_id,
    schedule_id: item.schedule_id,
    selected_addons: (item.selected_addons ?? []).map(({ id, quantity }) => ({ id, quantity })),
  }));
}

export class AddonService {
  async getValidReservationAddons(req: ExternalRequest) {
    const { reservation_id } = req.params as { reservation_id: string };
    const ctx: AddonLogContext = {
      operation: 'getValidReservationAddons',
      distributorId: req.distributor?.id,
      reservationId: String(reservation_id ?? '').trim() || undefined,
    };

    try {
    if (!req.distributor) {
      throw new Error('The distributor is not authenticated');
    }

    const distributorId = Number(req.distributor.id);
    const addonType = req.query['addon_type'] as addon_type;
    const sortOrder = req.query['sort_order'] as 'ASC' | 'DESC';

    if (!reservation_id) {
      throw new Error('Reservation is required');
    }

    const reservationId = String(reservation_id ?? '').trim();
    ctx.reservationId = reservationId;

    const reservation = await prisma.reservation.findFirst({
      where: {
        id: reservationId,
        is_deleted: false,
        is_active: true,
        expires_at: { gt: new Date() },
        OR: [{ is_pay_later: true }, { external_distributor_id: distributorId }],
      },
      select: { id: true },
    });

    if (!reservation) {
      throw new Error(
        'Reservation was not found, has expired, or does not belong to this distributor',
      );
    }

    const addons = await bookingService.getAddons(reservationId, sortOrder, addonType);
    const resultCount = Array.isArray(addons) ? addons.length : undefined;
    logAddonFetched(ctx, resultCount);
    return addons;
    } catch (error) {
      logAddonFailed(ctx, error);
      throw error;
    }
  }

  private async resolveExternalPaidOrder(
    req: ExternalRequest,
    orderId: string,
  ): Promise<{
    reservation_id: string;
    order_id: string;
  }> {
    if (!req.distributor) {
      throw new Error('The distributor is not authenticated');
    }

    const distributorId = Number(req.distributor.id);
    const orderNumber = String(orderId ?? '').trim();
    if (!orderNumber) {
      throw new AppError('Order ID is required', 400);
    }

    const reservation = await prisma.reservation.findFirst({
      where: {
        order_number: orderNumber,
        is_deleted: false,
        OR: [{ is_pay_later: true }, { external_distributor_id: distributorId }],
        transactions: {
          some: {
            is_deleted: false,
            is_active: true,
            payment_status: 'PAID',
          },
        },
      },
      select: {
        id: true,
        order_number: true,
      },
    });

    if (!reservation?.id) {
      throw new AppError('Paid order was not found or does not belong to this distributor', 404);
    }

    return {
      reservation_id: reservation.id,
      order_id: reservation.order_number,
    };
  }

  /** Applicable add-ons for a paid booking (post-checkout). Same payload as GET /addons/list/:reservation_id. */
  async getAddonsByOrderId(req: ExternalRequest, orderId: string): Promise<any> {
    const ctx: AddonLogContext = {
      operation: 'getAddonsByOrderId',
      distributorId: req.distributor?.id,
      orderNumber: String(orderId ?? '').trim() || undefined,
    };

    try {
    const resolved = await this.resolveExternalPaidOrder(req, orderId);
    ctx.reservationId = resolved.reservation_id;
    ctx.orderNumber = resolved.order_id;
    const addonType = req.query['addon_type'] as addon_type;
    const sortOrder = req.query['sort_order'] as 'ASC' | 'DESC';
    const addons = await bookingService.getAddons(resolved.reservation_id, sortOrder, addonType);
    const resultCount = Array.isArray(addons) ? addons.length : undefined;
    logAddonFetched(ctx, resultCount);
    return addons;
    } catch (error) {
      logAddonFailed(ctx, error);
      throw error;
    }
  }

  /** Stage add-on lines on a paid order (persisted) before UPG payment. */
  async reservePostCheckoutAddons(
    req: ExternalRequest,
    orderId: string,
    payload: PostCheckoutAddonsReservePayload,
  ): Promise<any> {
    const ctx: AddonLogContext = {
      operation: 'reservePostCheckoutAddons',
      distributorId: req.distributor?.id,
      orderNumber: String(orderId ?? '').trim() || undefined,
    };

    try {
    const resolved = await this.resolveExternalPaidOrder(req, orderId);
    ctx.reservationId = resolved.reservation_id;
    ctx.orderNumber = resolved.order_id;
    const result = await bookingService.persistPostCheckoutAddons(resolved.order_id, {
      items: normalizePostCheckoutItems(payload.items),
    });
    logAddonBookingStarted(ctx);
    return {
      ...result,
      order_id: resolved.order_id,
      reservation_id: resolved.reservation_id,
    };
    } catch (error) {
      logAddonBookingFailed(ctx, error);
      throw error;
    }
  }

  /** Pay for post-checkout add-ons on an existing reservation. */
  async checkoutPostCheckoutAddons(
    req: ExternalRequest,
    orderId: string,
    payload: PostCheckoutAddonsCheckoutPayload,
  ): Promise<any> {
    const ctx: AddonLogContext = {
      operation: 'checkoutPostCheckoutAddons',
      distributorId: req.distributor?.id,
      orderNumber: String(orderId ?? '').trim() || undefined,
    };

    try {
    const resolved = await this.resolveExternalPaidOrder(req, orderId);
    ctx.reservationId = resolved.reservation_id;
    ctx.orderNumber = resolved.order_id;

    const checkoutBody = {
      items: normalizePostCheckoutItems(payload.items),
      customer_name: payload.customer_name ?? '',
      email: payload.email ?? '',
      phone: payload.phone ?? '',
      payment_mode_id: payload.payment_mode_id,
      terminal_id: 0,
      transaction_number: payload.transaction_number,
      payment_notes: payload.payment_notes ?? '',
      receiver_notes: payload.receiver_notes ?? '',
      sale_notes: payload.sale_notes ?? '',
      staff_notes: payload.staff_notes ?? '',
    };

    const result = await bookingService.checkoutPostCheckoutAddons(null, resolved.order_id, checkoutBody, {
      isExternalApi: true,
    });
    logAddonBookingCreated(ctx);
    return result;
    } catch (error) {
      logAddonBookingFailed(ctx, error);
      throw error;
    }
  }

  async getPostCheckoutAddonItemsByReservationId(reservationId: string) {
    const items = await bookingService.buildPostCheckoutAddonItemsFromReservation(reservationId);
    if (!items.length) {
      throw new AppError(
        'No add-ons found on this reservation. Reserve add-ons before initiating payment.',
        400,
      );
    }
    return items;
  }
}
