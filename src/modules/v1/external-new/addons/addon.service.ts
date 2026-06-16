import { prisma } from '@/config/prisma';
import { ExternalRequest } from '@/middleware/externalAuth';
import { AppError } from '@/middleware/errorHandler';
import { BookingService } from '@/modules/v1/pos/booking/booking.service';
import { addon_type } from '@prisma/client';
import type {
  PostCheckoutAddonsCheckoutPayload,
  PostCheckoutAddonsReservePayload,
} from './addon.types';

const bookingService = new BookingService();

type PostCheckoutAddonServiceItem = {
  product_id: number;
  schedule_id: number;
  ticket_class_id: number;
  ticket_type_id: number;
  selected_addons: Array<{ id: number; quantity?: number }>;
};

function normalizePostCheckoutItems(
  items: PostCheckoutAddonsReservePayload['items'],
): PostCheckoutAddonServiceItem[] {
  return items.map(item => ({
    product_id: item.product_id,
    schedule_id: item.schedule_id,
    ticket_class_id: item.ticket_class_id,
    ticket_type_id: item.ticket_type_id,
    selected_addons: (item.selected_addons ?? []).map(({ id, quantity }) => ({ id, quantity })),
  }));
}

export class AddonService {
  async getValidReservationAddons(req: ExternalRequest) {
    if (!req.distributor) {
      throw new Error('The distributor is not authenticated');
    }

    const distributorId = Number(req.distributor.id);
    const addonType = req.query['addon_type'] as addon_type;
    const sortOrder = req.query['sort_order'] as 'ASC' | 'DESC';
    const { reservation_id } = req.params as { reservation_id: string };

    if (!reservation_id) {
      throw new Error('Reservation is required');
    }

    const reservationId = String(reservation_id ?? '').trim();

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

    return await bookingService.getAddons(reservationId, sortOrder, addonType);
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
    const ctx = await this.resolveExternalPaidOrder(req, orderId);
    const addonType = req.query['addon_type'] as addon_type;
    const sortOrder = req.query['sort_order'] as 'ASC' | 'DESC';
    return await bookingService.getAddons(ctx.reservation_id, sortOrder, addonType);
  }

  /** Stage add-on lines on a paid order (persisted) before UPG payment. */
  async reservePostCheckoutAddons(
    req: ExternalRequest,
    orderId: string,
    payload: PostCheckoutAddonsReservePayload,
  ): Promise<any> {
    const ctx = await this.resolveExternalPaidOrder(req, orderId);
    const result = await bookingService.persistPostCheckoutAddons(ctx.order_id, {
      items: normalizePostCheckoutItems(payload.items),
    });
    return {
      ...result,
      order_id: ctx.order_id,
      reservation_id: ctx.reservation_id,
    };
  }

  /** Pay for post-checkout add-ons on an existing reservation. */
  async checkoutPostCheckoutAddons(
    req: ExternalRequest,
    orderId: string,
    payload: PostCheckoutAddonsCheckoutPayload,
  ): Promise<any> {
    const ctx = await this.resolveExternalPaidOrder(req, orderId);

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

    return await bookingService.checkoutPostCheckoutAddons(null, ctx.order_id, checkoutBody, {
      isExternalApi: true,
    });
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
