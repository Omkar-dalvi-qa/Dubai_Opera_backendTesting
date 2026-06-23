import { prisma } from '@/config/prisma';
import type { ExternalRequest } from '@/middleware/externalAuth';
import {
  CheckoutPayload,
  RedeemBookingsPayload,
  ReserveAddon,
  ReserveNewItem,
  ReserveNewPayload,
  ReservePayload,
  ReserveSeat,
} from './booking.types';
import {
  payment_status,
  product_type,
  reservation_item_seat_status,
  reservation_status,
} from '@prisma/client';
import type {
  CreateTransactionPayload,
  // CreateTransactionPayload,
  ReservationItem,
  UpsertReservationPayload,
} from '@/modules/v1/pos/booking/booking.types';
import { BookingService as PosBookingService } from '@/modules/v1/pos/booking/booking.service';
import { generateTicketPdf } from '@/utils/generateTicketPdf';
import {
  fetchAddonsForReservation,
  mapPayloadAddonsToReservationSelected,
} from '@/utils/booking-addon-bypass.helper';
import {
  type BookingLogContext,
  logBookingCreated,
  logBookingFailed,
  logBookingFetched,
  logBookingStarted,
  logPdfGenerationFailed,
  logReservationFetched,
  logTransactionFetched,
} from './booking.logging';

const bookingService = new PosBookingService();

function validateReserveNewItemsByProductType(
  items: ReserveNewItem[],
  productTypeById: Map<number, product_type>,
  eventConfigByScheduleId: Map<number, { is_seat_booking_enabled: boolean }>,
): void {
  items.forEach((item, index) => {
    if (item.is_deleted) {
      return;
    }

    const pid = Number(item.product_id);
    const productType = productTypeById.get(pid);
    const itemLabel = `items[${index}]`;

    if (!productType) {
      throw new Error(`${itemLabel}: product ${pid} was not found`);
    }

    if (productType === product_type.SINGLE) {
      const tcId = Number(item.ticket_class_id);
      if (!Number.isInteger(tcId) || tcId <= 0) {
        throw new Error(`${itemLabel}: ticket_class_id is required for products`);
      }

      const ttId = Number(item.ticket_type_id);
      if (!Number.isInteger(ttId) || ttId <= 0) {
        throw new Error(`${itemLabel}: ticket_type_id is required for products`);
      }

      const qty = Number(item.quantity);
      if (!Number.isInteger(qty) || qty < 1) {
        throw new Error(`${itemLabel}: quantity is required and must be at least 1 for products`);
      }
      return;
    }

    if (productType === product_type.EVENT) {
      const scheduleId = Number(item.schedule_id);
      const eventConfig = eventConfigByScheduleId.get(scheduleId);
      if (!eventConfig) {
        throw new Error(`${itemLabel}: event_config not found for schedule_id ${scheduleId}`);
      }

      if (eventConfig.is_seat_booking_enabled) {
        const seatId = typeof item.seat_id === 'string' ? item.seat_id.trim() : '';
        if (!seatId) {
          throw new Error(`${itemLabel}: seat_id is required for events with seat booking enabled`);
        }
      } else {
        const seatId = typeof item.seat_id === 'string' ? item.seat_id.trim() : '';
        if (seatId) {
          throw new Error(
            `${itemLabel}: seat_id must not be provided when seat booking is disabled`,
          );
        }

        const tcId = Number(item.ticket_class_id);
        if (!Number.isInteger(tcId) || tcId <= 0) {
          throw new Error(
            `${itemLabel}: ticket_class_id is required when seat booking is disabled`,
          );
        }

        const ttId = Number(item.ticket_type_id);
        if (!Number.isInteger(ttId) || ttId <= 0) {
          throw new Error(`${itemLabel}: ticket_type_id is required when seat booking is disabled`);
        }

        const qty = Number(item.quantity);
        if (!Number.isInteger(qty) || qty < 1) {
          throw new Error(`${itemLabel}: quantity is required when seat booking is disabled`);
        }
      }
    }
  });
}

type LayoutSeatRow = {
  seat_id: string;
  row: number | null;
  col: number | null;
  name: string | null;
  ticket_class_id: number | null;
  zone_id: string | null;
  zone_name: string | null;
};

/** POS upsert expects `product_id` / `schedule_id` / `sl_meta_data` on each seat (not on ReserveSeat). */
type SelectedSeatPayload = ReserveSeat & {
  product_id: number;
  schedule_id: number;
  layout_seat_id: string;
  sl_meta_data: { id: string };
};

function layoutSeatToReserveSeat(
  seat: LayoutSeatRow,
  item: { product_id: number; schedule_id: number },
  chartId: string,
): SelectedSeatPayload {
  const ticketClassId = seat.ticket_class_id ?? undefined;
  return {
    sl_row_num: seat.row ?? undefined,
    row: seat.row ?? undefined,
    sl_col_num: seat.col ?? undefined,
    col: seat.col ?? undefined,
    sl_seat_name: seat.name ?? undefined,
    seat_number: seat.name ?? undefined,
    label: seat.name ?? undefined,
    seat_class_id: ticketClassId,
    ticket_class_id: ticketClassId,
    ticket_class: ticketClassId ? { id: ticketClassId } : undefined,
    zone_id: seat.zone_id ?? undefined,
    zoneId: seat.zone_id ?? undefined,
    sl_zone_name: seat.zone_name ?? undefined,
    zone_name: seat.zone_name ?? undefined,
    seat_chart_id: chartId || undefined,
    chart_id: chartId || undefined,
    product_id: Number(item.product_id),
    schedule_id: Number(item.schedule_id),
    layout_seat_id: seat.seat_id,
    sl_meta_data: { id: seat.seat_id },
  };
}

function mergeReserveNewAddonInputs(items: ReserveNewItem[]): ReserveAddon[] {
  const byId = new Map<number, ReserveAddon>();
  for (const item of items) {
    if (item.is_deleted) {
      continue;
    }
    const raw = item.selected_addons ?? item.addons ?? [];
    for (const addon of raw) {
      const id = Number(addon.id);
      const quantity = Number(addon.quantity);
      if (!Number.isFinite(id) || id <= 0 || !Number.isFinite(quantity) || quantity <= 0) {
        continue;
      }
      const existing = byId.get(id);
      if (existing) {
        existing.quantity += quantity;
      } else {
        byId.set(id, { id, quantity });
      }
    }
  }
  return Array.from(byId.values());
}

/**
 * reserveNew receives one payload row per seat. upsertReservation calls processEventItem
 * once per row; a later row with no addons clears addons saved by an earlier row.
 * Merge seat rows that share product/schedule/class/type into one cart line for upsert.
 */
function consolidateEventSeatBookingItems(
  items: ReserveNewItem[],
  productTypeById: Map<number, product_type>,
  eventConfigByScheduleId: Map<number, { is_seat_booking_enabled: boolean }>,
  seatByMetaId: Map<string, LayoutSeatRow>,
  adultTicketTypeId: number,
): ReserveNewItem[] {
  const result: ReserveNewItem[] = [];
  const eventSeatBuckets = new Map<string, ReserveNewItem[]>();

  for (const item of items) {
    const pid = Number(item.product_id);
    const scheduleId = Number(item.schedule_id);
    const productType = productTypeById.get(pid);
    const eventConfig = eventConfigByScheduleId.get(scheduleId);

    if (productType === product_type.EVENT && eventConfig?.is_seat_booking_enabled) {
      const seatMetaId = typeof item.seat_id === 'string' ? item.seat_id.trim() : '';
      const seat = seatByMetaId.get(seatMetaId);
      const tcId = Number(seat?.ticket_class_id ?? item.ticket_class_id ?? 0);
      const key = `${pid}:${scheduleId}:${tcId}:${adultTicketTypeId}`;
      const bucket = eventSeatBuckets.get(key) ?? [];
      bucket.push(item);
      eventSeatBuckets.set(key, bucket);
      continue;
    }

    result.push(item);
  }

  for (const bucket of eventSeatBuckets.values()) {
    const activeItems = bucket.filter(i => !i.is_deleted);
    const template = activeItems[0] ?? bucket[0];
    if (!template) {
      continue;
    }

    result.push({
      ...template,
      quantity: activeItems.length,
      is_deleted: activeItems.length === 0,
      addons: mergeReserveNewAddonInputs(bucket),
      selected_addons: undefined,
    });
  }

  return result;
}

function buildSelectedSeatsFromEventItems(
  items: ReserveNewItem[],
  productTypeById: Map<number, product_type>,
  seatByMetaId: Map<string, LayoutSeatRow>,
  chartIdByScheduleId: Map<number, string>,
): SelectedSeatPayload[] {
  const selectedSeats: SelectedSeatPayload[] = [];

  for (const item of items) {
    if (item.is_deleted) {
      continue;
    }

    const pid = Number(item.product_id);
    if (productTypeById.get(pid) !== product_type.EVENT) {
      continue;
    }

    const seatMetaId = typeof item.seat_id === 'string' ? item.seat_id.trim() : '';
    const seat = seatByMetaId.get(seatMetaId);
    if (!seat) {
      continue;
    }

    const scheduleId = Number(item.schedule_id);
    const chartId = chartIdByScheduleId.get(scheduleId) ?? '';
    selectedSeats.push(
      layoutSeatToReserveSeat(seat, { product_id: pid, schedule_id: scheduleId }, chartId),
    );
  }

  return selectedSeats;
}

export class BookingService {
  async extendTime(req: ExternalRequest, reservationId: string) {
    if (!req.distributor) {
      throw new Error('The distributor is not authenticated');
    }

    const distributorId = Number(req.distributor.id);
    const allowedBusinessUnitIds = [...new Set(req.distributor.business_unit_ids.map(Number))];

    if (!allowedBusinessUnitIds.length) {
      throw new Error('No allowed business units are configured for this distributor');
    }

    const currentDate = new Date();

    const existingReservation = await prisma.reservation.findFirst({
      where: {
        id: reservationId,
        is_deleted: false,
        is_active: true,
        expires_at: { gt: currentDate },
        OR: [{ is_pay_later: true }, { external_distributor_id: distributorId }],
      },
      select: {
        id: true,
        expires_at: true,
      },
    });

    if (!existingReservation) {
      throw new Error(
        'Reservation was not found, has expired, or does not belong to this distributor',
      );
    }

    const businessUnit = await prisma.business_unit.findFirst({
      where: {
        id: { in: allowedBusinessUnitIds },
        is_deleted: false,
        is_active: true,
      },
      select: { organization_id: true },
    });

    const organizationId = businessUnit?.organization_id;
    if (!organizationId) {
      throw new Error('Organization was not found for this distributor');
    }

    const orgRecord = await prisma.organization.findFirst({
      where: {
        id: organizationId,
        is_deleted: false,
        is_active: true,
      },
      select: { reservation_expire_duration_mins: true },
    });

    if (!orgRecord) {
      throw new Error('Organization was not found');
    }

    const extensionMins = orgRecord.reservation_expire_duration_mins ?? 0;
    const baseExpiresAt = existingReservation.expires_at ?? currentDate;
    const newExpiresAt = new Date(baseExpiresAt.getTime() + extensionMins * 60_000);

    const updatedReservation = await prisma.reservation.update({
      where: { id: existingReservation.id },
      data: { expires_at: newExpiresAt },
      select: {
        id: true,
        expires_at: true,
        order_number: true,
      },
    });

    return {
      reservation_id: updatedReservation.id,
      // order_number: updatedReservation.order_number,
      expire_date: updatedReservation.expires_at,
      extended_by_mins: extensionMins,
    };
  }

  async reserve(req: ExternalRequest, data: ReservePayload) {
    if (!req.distributor) {
      throw new Error('The distributor is not authenticated');
    }

    const distributorId = Number(req.distributor.id);

    const allowedBusinessUnitIds = [...new Set(req.distributor.business_unit_ids.map(Number))];
    const allowedProductIds = [...new Set(req.distributor.product_ids.map(Number))];

    if (!allowedBusinessUnitIds.length || !allowedProductIds.length) {
      throw new Error('No allowed business units or products are configured for this distributor');
    }

    const filtereditems = data.items?.filter(item => {
      const pid = Number(item.product_id);
      return allowedProductIds.includes(pid);
    });

    if (!filtereditems?.length) {
      throw new Error('No items are allowed for this distributor');
    }

    data = {
      ...data,
      items: filtereditems ?? [],
    };

    const business_unit = await prisma.business_unit.findFirst({
      where: {
        id: { in: allowedBusinessUnitIds },
        is_deleted: false,
        is_active: true,
      },
      select: {
        organization_id: true,
        country: {
          select: {
            currency_id: true,
          },
        },
      },
    });

    const currency_id = business_unit?.country?.currency_id;

    if (!currency_id) {
      throw new Error('Currency not found');
    }

    const items = filtereditems ?? [];
    const tcIds = [...new Set(items.map(i => Number(i.ticket_class_id)).filter(id => id > 0))];
    const ttIds = [...new Set(items.map(i => Number(i.ticket_type_id)).filter(id => id > 0))];

    const rawAddonRows = items.flatMap(i => {
      const addonFromPayload = i.selected_addons || i.addons || [];
      const list =
        Array.isArray(addonFromPayload) && addonFromPayload.length ? addonFromPayload : [];
      return list;
    });

    const addonIds = [
      ...new Set(rawAddonRows.map(a => Number(a.id)).filter(id => Number.isFinite(id) && id > 0)),
    ];

    const productIds = [...new Set(items.map(i => Number(i.product_id)).filter(id => id > 0))];

    const [ticketClasses, ticketTypes, addonRows, productAddonLinks] = await Promise.all([
      tcIds.length
        ? prisma.ticket_class.findMany({
          where: { id: { in: tcIds }, is_deleted: false },
          select: { id: true, name: true },
        })
        : Promise.resolve([]),
      ttIds.length
        ? prisma.ticket_type.findMany({
          where: { id: { in: ttIds }, is_deleted: false },
          select: { id: true, name: true },
        })
        : Promise.resolve([]),
      addonIds.length ? fetchAddonsForReservation(addonIds) : Promise.resolve([]),
      productIds.length
        ? prisma.product_addon.findMany({
          where: { product_id: { in: productIds } },
          select: { product_id: true, addon_id: true },
        })
        : Promise.resolve([]),
    ]);

    const tcNameById = new Map(ticketClasses.map(t => [t.id, t.name]));
    const ttNameById = new Map(ticketTypes.map(t => [t.id, t.name]));
    const addonById = new Map(addonRows.map(a => [a.id, { price: Number(a.price), name: a.name }]));
    const productAddonAllowed = new Set(
      productAddonLinks.map(l => `${l.product_id}:${l.addon_id}`),
    );

    const reservation_items: ReservationItem[] = items.map(item => {
      const pid = Number(item.product_id);
      const addonFromPayload = item.selected_addons || item.addons || [];
      const addonInput =
        Array.isArray(addonFromPayload) && addonFromPayload.length ? addonFromPayload : [];
      const selected_addons = mapPayloadAddonsToReservationSelected(
        pid,
        addonInput,
        productAddonAllowed,
        addonById,
      );

      const tcId = Number(item.ticket_class_id);
      const ttId = Number(item.ticket_type_id);

      const row: ReservationItem = {
        product_id: pid,
        schedule_id: Number(item.schedule_id),
        name: '',
        description: null,
        short_description: null,
        ticket_class: {
          id: tcId,
          name: tcNameById.get(tcId) ?? `Class #${tcId}`,
        },
        ticket_type: {
          id: ttId,
          name: ttNameById.get(ttId) ?? `Type #${ttId}`,
        },
        price: 0,
        images: [],
        currency: {
          id: currency_id,
          name: '',
          code: '',
          symbol: '',
        },
        quantity: Number(item.quantity),
        is_deleted: Boolean(item.is_deleted),
        selected_addons,
      };
      return row;
    });

    const reservation_payload: UpsertReservationPayload = {
      customer_id: null,
      customer_name: data.customer_name,
      email: data.email,
      phone: data.phone,
      reservation_items,
      source: 'EXTERNAL',
      external_distributor_id: distributorId,
      sale_channel_id: Number(req.distributor.sale_channel.id),
      selected_seats: data.selected_seats,
      voucher: data.voucher ?? undefined,
    };

    if (
      data.reservation_id != null &&
      typeof data.reservation_id === 'string' &&
      data.reservation_id.length > 0
    ) {
      reservation_payload.reservation_id = data.reservation_id;
    }

    const saleChannelId = Number(req.distributor.sale_channel.id);
    const organizationId = business_unit?.organization_id;
    if (!organizationId) {
      throw new Error('Organization was not found for this distributor');
    }
    if (!Number.isFinite(saleChannelId) || saleChannelId <= 0) {
      throw new Error('Sale channel was not found for this distributor');
    }

    return await bookingService.upsertReservation(null, reservation_payload, {
      sale_channel_id: saleChannelId,
      organization_id: organizationId,
      pos_user_id: null,
      pos_user_name: req.distributor.name,
      is_pos: false,
    });
  }

  async reserveNew(req: ExternalRequest, data: ReserveNewPayload) {
    const ctx: BookingLogContext = {
      operation: 'reserveNew',
      distributorId: req.distributor?.id,
    };

    try {
      if (!req.distributor) {
        throw new Error('The distributor is not authenticated');
      }

      const distributorId = Number(req.distributor.id);

      const allowedBusinessUnitIds = [...new Set(req.distributor.business_unit_ids.map(Number))];
      const allowedProductIds = [...new Set(req.distributor.product_ids.map(Number))];

      if (!allowedBusinessUnitIds.length || !allowedProductIds.length) {
        throw new Error('No allowed business units or products are configured for this distributor');
      }

      const filtereditems = data.items?.filter(item => {
        const pid = Number(item.product_id);
        return allowedProductIds.includes(pid);
      });

      if (!filtereditems?.length) {
        throw new Error('No items are allowed for this distributor');
      }

      data = {
        ...data,
        items: filtereditems ?? [],
      };

      const business_unit = await prisma.business_unit.findFirst({
        where: {
          id: { in: allowedBusinessUnitIds },
          is_deleted: false,
          is_active: true,
        },
        select: {
          organization_id: true,
          country: {
            select: {
              currency_id: true,
            },
          },
        },
      });

      const currency_id = business_unit?.country?.currency_id;
      const organizationId = business_unit?.organization_id;

      if (!currency_id) {
        throw new Error('Currency not found');
      }
      if (!organizationId) {
        throw new Error('Organization was not found for this distributor');
      }

      const items = filtereditems ?? [];
      const productIds = [...new Set(items.map(i => Number(i.product_id)).filter(id => id > 0))];
      const tcIds = [
        ...new Set(items.map(i => Number(i.ticket_class_id)).filter(id => id && id > 0)),
      ];
      const ttIds = [...new Set(items.map(i => Number(i.ticket_type_id)).filter(id => id && id > 0))];
      const seatIds = [
        ...new Set(
          items
            .map(i => (typeof i.seat_id === 'string' ? i.seat_id.trim() : ''))
            .filter(id => id !== ''),
        ),
      ];
      const eventScheduleIds = [
        ...new Set(items.map(i => Number(i.schedule_id)).filter(id => id > 0)),
      ];

      const rawAddonRows = items.flatMap(i => {
        const addonFromPayload = i.selected_addons || i.addons || [];
        const list =
          Array.isArray(addonFromPayload) && addonFromPayload.length ? addonFromPayload : [];
        return list;
      });

      const addonIds = [
        ...new Set(rawAddonRows.map(a => Number(a.id)).filter(id => Number.isFinite(id) && id > 0)),
      ];

      const [
        ticketClasses,
        ticketTypes,
        addonRows,
        productAddonLinks,
        products,
        adultTicketType,
        eventConfigs,
      ] = await Promise.all([
        tcIds.length
          ? prisma.ticket_class.findMany({
            where: { id: { in: tcIds }, is_deleted: false },
            select: { id: true, name: true },
          })
          : Promise.resolve([]),
        ttIds.length
          ? prisma.ticket_type.findMany({
            where: { id: { in: ttIds }, is_deleted: false },
            select: { id: true, name: true },
          })
          : Promise.resolve([]),
        addonIds.length ? fetchAddonsForReservation(addonIds) : Promise.resolve([]),
        productIds.length
          ? prisma.product_addon.findMany({
            where: { product_id: { in: productIds } },
            select: { product_id: true, addon_id: true },
          })
          : Promise.resolve([]),
        productIds.length
          ? prisma.product.findMany({
            where: { id: { in: productIds }, is_deleted: false },
            select: { id: true, product_type: true },
          })
          : Promise.resolve([]),
        prisma.ticket_type.findFirst({
          where: {
            organization_id: organizationId,
            is_deleted: false,
            is_active: true,
            name: { equals: 'Adult' },
          },
          select: { id: true, name: true },
        }),
        eventScheduleIds.length
          ? prisma.event_config.findMany({
            where: { schedule_id: { in: eventScheduleIds }, is_deleted: false },
            select: {
              layout_id: true,
              schedule_id: true,
              is_seat_booking_enabled: true,
              layout: { select: { chart_id: true } },
            },
          })
          : Promise.resolve([]),
      ]);

      if (!eventConfigs?.length) {
        throw new Error('Event configurations not found');
      }

      const layout_id = eventConfigs?.[0]?.layout_id ?? 0;

      const seats = seatIds.length
        ? await prisma.seats.findMany({
          where: { seat_id: { in: seatIds }, is_deleted: false, is_active: true, screen_layout_id: layout_id },
          select: {
            id: true,
            seat_id: true,
            row: true,
            col: true,
            name: true,
            ticket_class_id: true,
            zone_id: true,
            zone_name: true,
            class: { select: { id: true, name: true } },
          },
        }) : [];

      const productTypeById = new Map(products.map(p => [p.id, p.product_type]));
      const eventConfigByScheduleId = new Map<number, { is_seat_booking_enabled: boolean }>();

      const chartIdByScheduleId = new Map<number, string>();
      for (const ec of eventConfigs) {
        if (ec.schedule_id == null) continue;
        const scheduleId = Number(ec.schedule_id);
        if (!Number.isFinite(scheduleId) || scheduleId <= 0) continue;
        const prev = eventConfigByScheduleId.get(scheduleId);
        const is_seat_booking_enabled =
          (prev?.is_seat_booking_enabled ?? false) || ec.is_seat_booking_enabled;
        eventConfigByScheduleId.set(scheduleId, { is_seat_booking_enabled });
        if (ec.is_seat_booking_enabled) {
          chartIdByScheduleId.set(scheduleId, String(ec.layout?.chart_id ?? '').trim());
        } else if (!chartIdByScheduleId.has(scheduleId)) {
          chartIdByScheduleId.set(scheduleId, String(ec.layout?.chart_id ?? '').trim());
        }
      }

      validateReserveNewItemsByProductType(items, productTypeById, eventConfigByScheduleId);

      const tcNameById = new Map(ticketClasses.map(t => [t.id, t.name]));
      const ttNameById = new Map(ticketTypes.map(t => [t.id, t.name]));
      const seatByMetaId = new Map(seats.map(s => [s.seat_id, s]));
      for (const seat of seats) {
        const tcId = seat.ticket_class_id;
        const tcName = seat.class?.name;
        if (tcId && tcName) {
          tcNameById.set(tcId, tcName);
        }
      }

      if (!adultTicketType) {
        throw new Error('Adult ticket type was not found for this organization');
      }

      const consolidatedItems = consolidateEventSeatBookingItems(
        items,
        productTypeById,
        eventConfigByScheduleId,
        seatByMetaId,
        adultTicketType.id,
      );

      const addonById = new Map(addonRows.map(a => [a.id, { price: Number(a.price), name: a.name }]));
      const productAddonAllowed = new Set(
        productAddonLinks.map(l => `${l.product_id}:${l.addon_id}`),
      );

      const reservation_items: ReservationItem[] = consolidatedItems.map((item, index) => {
        const pid = Number(item.product_id);
        const addonFromPayload = item.selected_addons || item.addons || [];
        const addonInput =
          Array.isArray(addonFromPayload) && addonFromPayload.length ? addonFromPayload : [];
        const selected_addons = mapPayloadAddonsToReservationSelected(
          pid,
          addonInput,
          productAddonAllowed,
          addonById,
        );

        const productType = productTypeById.get(pid);
        let tcId: number;
        let ttId: number;
        let quantity: number;

        if (productType === product_type.EVENT) {
          const scheduleId = Number(item.schedule_id);
          const eventConfig = eventConfigByScheduleId.get(scheduleId);
          const seatBookingEnabled = eventConfig?.is_seat_booking_enabled ?? false;

          if (seatBookingEnabled) {
            if (!adultTicketType) {
              throw new Error('Adult ticket type was not found for this organization');
            }

            const seatMetaId = typeof item.seat_id === 'string' ? item.seat_id.trim() : '';
            const seat = seatByMetaId.get(seatMetaId);
            if (!seat) {
              throw new Error(`items[${index}]: seat ${seatMetaId || '(empty)'} was not found`);
            }

            tcId = Number(seat.ticket_class_id);
            if (!Number.isInteger(tcId) || tcId <= 0) {
              throw new Error(`items[${index}]: seat ${seatMetaId} has no ticket class configured`);
            }

            ttId = adultTicketType.id;
            quantity = 1;
          } else {
            tcId = Number(item.ticket_class_id);
            ttId = Number(item.ticket_type_id);
            quantity = Number(item.quantity);

            if (!Number.isInteger(tcId) || tcId <= 0) {
              throw new Error(`items[${index}]: ticket_class_id is invalid`);
            }
            if (!Number.isInteger(ttId) || ttId <= 0) {
              throw new Error(`items[${index}]: ticket_type_id is invalid`);
            }
            if (!Number.isInteger(quantity) || quantity < 1) {
              throw new Error(`items[${index}]: quantity is invalid`);
            }
          }
        } else {
          tcId = Number(item.ticket_class_id);
          ttId = Number(item.ticket_type_id);
          quantity = Number(item.quantity);
        }

        const row: ReservationItem = {
          product_id: pid,
          schedule_id: Number(item.schedule_id),
          name: '',
          description: null,
          short_description: null,
          ticket_class: {
            id: tcId,
            name: tcNameById.get(tcId) ?? `Class #${tcId}`,
          },
          ticket_type: {
            id: ttId,
            name:
              productType === product_type.EVENT
                ? eventConfigByScheduleId.get(Number(item.schedule_id))?.is_seat_booking_enabled
                  ? adultTicketType!.name
                  : (ttNameById.get(ttId) ?? `Type #${ttId}`)
                : (ttNameById.get(ttId) ?? `Type #${ttId}`),
          },
          price: 0,
          images: [],
          currency: {
            id: currency_id,
            name: '',
            code: '',
            symbol: '',
          },
          quantity,
          is_deleted: Boolean(item.is_deleted),
          selected_addons,
        };
        return row;
      });

      const hasSeatBookingEventItems = consolidatedItems.some(
        item =>
          !item.is_deleted &&
          productTypeById.get(Number(item.product_id)) === product_type.EVENT &&
          eventConfigByScheduleId.get(Number(item.schedule_id))?.is_seat_booking_enabled,
      );
      const selected_seats = hasSeatBookingEventItems
        ? buildSelectedSeatsFromEventItems(items, productTypeById, seatByMetaId, chartIdByScheduleId)
        : [];

      const reservation_payload: UpsertReservationPayload = {
        customer_id: null,
        external_user_id: data.external_user_id ?? undefined,
        customer_name: data.customer_name,
        email: data.email,
        phone: data.phone,
        reservation_items,
        source: 'EXTERNAL',
        external_distributor_id: distributorId,
        selected_seats,
        sale_channel_id: Number(req.distributor.sale_channel.id),
        voucher: data.voucher ?? undefined,
      };

      if (
        data.reservation_id != null &&
        typeof data.reservation_id === 'string' &&
        data.reservation_id.length > 0
      ) {
        reservation_payload.reservation_id = data.reservation_id;
        ctx.reservationId = data.reservation_id;
      }

      const saleChannelId = Number(req.distributor.sale_channel.id);
      if (!Number.isFinite(saleChannelId) || saleChannelId <= 0) {
        throw new Error('Sale channel was not found for this distributor');
      }

      logBookingStarted('booking.service', ctx);

      return await bookingService.upsertReservation(null, reservation_payload, {
        sale_channel_id: saleChannelId,
        organization_id: organizationId,
        pos_user_id: null,
        pos_user_name: req.distributor.name,
        is_pos: false,
      });
    } catch (error) {
      logBookingFailed('booking.service', ctx, error);
      throw error;
    }
  }

  async checkout(req: ExternalRequest) {
    const payload = req.body as CheckoutPayload;
    const ctx: BookingLogContext = {
      operation: 'checkout',
      distributorId: req.distributor?.id,
      reservationId: payload?.reservation_id,
    };

    try {
      if (!req.distributor) {
        throw new Error('The distributor is not authenticated');
      }

      const distributorId = Number(req.distributor.id);
      const allowedBusinessUnitIds = [...new Set(req.distributor.business_unit_ids.map(Number))];

      const businessUnit = await prisma.business_unit.findFirst({
        where: {
          id: { in: allowedBusinessUnitIds },
          is_deleted: false,
          is_active: true,
        },
        select: {
          organization_id: true,
          country: {
            select: {
              currency_id: true,
            },
          },
        },
      });

      const currency_id = businessUnit?.country?.currency_id;
      if (!currency_id) {
        throw new Error('Currency was not found');
      }

      const reservation = await prisma.reservation.findFirst({
        where: {
          id: payload.reservation_id,
          is_deleted: false,
          is_active: true,
          expires_at: { gt: new Date() },
          OR: [{ is_pay_later: true }, { external_distributor_id: distributorId }],
        },
      });

      if (!reservation) {
        throw new Error(
          'Reservation was not found, has expired, or does not belong to this distributor',
        );
      }

      const paymentModeId = Number(payload.payment_mode_id);

      const paymentMode = await prisma.payment_mode.findFirst({
        where: {
          id: paymentModeId,
          is_deleted: false,
          is_active: true,
        },
      });

      if (!paymentMode) {
        throw new Error('Payment mode is not available for this distributor');
      } else {
        if (['COMPLIMENTARY', 'SPLIT', 'CASH'].includes(paymentMode.code ?? '')) {
          throw new Error('Payment mode is not available for this distributor');
        }
      }

      const terminal = await prisma.terminal.findFirst({
        where: {
          is_deleted: false,
          is_active: true,
          business_unit_id: { in: allowedBusinessUnitIds },
        },
        select: {
          id: true,
        },
      });

      if (!terminal) {
        throw new Error('Terminal was not found');
      }

      const terminal_id = terminal.id;

      const createTransactionPayload: CreateTransactionPayload = {
        customer_name: payload.customer_name,
        email: payload.email,
        phone: payload.phone,
        payment_mode_id: payload.payment_mode_id,
        terminal_id: terminal_id,
        payment_notes: payload.payment_notes ?? '',
        receiver_notes: '',
        sale_notes: '',
        staff_notes: '',
      };

      const posUSer = await prisma.users.findFirst({
        where: {
          is_deleted: false,
          is_active: true,
          is_pos_user: true,
        },
        select: { id: true },
      });

      if (!posUSer) {
        throw new Error('No active user was found for this distributor');
      }

      const syntheticUser: any = {
        id: posUSer.id,
        data_scope: { organization: businessUnit?.organization_id },
        token_record: {
          currency_id: currency_id,
          terminal_id: terminal_id,
        },
      };

      const transaction = await bookingService.createTransaction(
        syntheticUser,
        payload.reservation_id,
        createTransactionPayload,
      );

      logBookingCreated('booking.service', {
        ...ctx,
        orderNumber: transaction?.reservation?.order_number ?? undefined,
      });

      return transaction;
    } catch (error) {
      logBookingFailed('booking.service', ctx, error);
      throw error;
    }
  }

  async getBookingDetailsByTransactionId(req: ExternalRequest, orderNumber: string, emaarId?: string) {
    const ctx: BookingLogContext = {
      operation: 'getBookingDetailsByTransactionId',
      distributorId: req.distributor?.id,
      orderNumber,
    };

    try {
      if (!req.distributor) {
        throw new Error('The distributor is not authenticated');
      }

      const distributorId = Number(req.distributor.id);
      const trimmedEmaarId = emaarId != null ? String(emaarId).trim() : '';
      if (trimmedEmaarId) {
        const reservation = await prisma.reservation.findFirst({
          where: {
            order_number: orderNumber,
            external_user_id: trimmedEmaarId,
            external_distributor_id: distributorId,
            is_deleted: false,
            is_active: true,
          },
          select: { id: true },
        });

        if (!reservation) {
          throw new Error('Reservation was not found for this emaar ID and order');
        }
      }

      const transactionMaster = await prisma.transaction_master.findFirst({
        where: {
          reservation: {
            order_number: orderNumber,
          },
          is_deleted: false,
          is_active: true,
        },
        select: {
          id: true,
        },
      });

      const transactionId = transactionMaster?.id;
      if (!transactionId) {
        throw new Error('Transaction was not found');
      }

      const transaction = await bookingService.getBookingDetails(String(orderNumber));
      logTransactionFetched('booking.service', ctx);
      return transaction;
    } catch (error) {
      logBookingFailed('booking.service', ctx, error);
      throw error;
    }
  }

  async redeemBookings(req: ExternalRequest) {
    const payload = req.body as RedeemBookingsPayload;

    if (!req.distributor) {
      throw new Error('The distributor is not authenticated');
    }

    const booking_record = await prisma.booking_record.findMany({
      where: {
        transaction_id: payload.transaction_id,
        business_unit_id: payload.business_unit_id,
        product_id: payload.product_id,
        is_deleted: false,
        is_active: true,
        id: { in: payload.booking_ids },
      },
    });

    if (booking_record.length === 0) {
      throw new Error('Booking records not found');
    }

    if (booking_record.length !== payload.booking_ids.length) {
      throw new Error('Some booking records not found');
    }

    await prisma.booking_record.updateMany({
      where: {
        id: { in: payload.booking_ids },
      },
      data: { is_redeemed: true, redeemed_at: new Date() },
    });

    return {
      success: true,
      message: 'Bookings redeemed successfully',
      data: booking_record,
    };
  }

  async getTicketPdf(req: ExternalRequest, orderNumber: string) {
    const ctx: BookingLogContext = {
      operation: 'getTicketPdf',
      distributorId: req.distributor?.id,
      orderNumber,
    };

    try {
      if (!req.distributor) {
        throw new Error('The distributor is not authenticated');
      }

      const distributorId = Number(req.distributor.id);

      const reservation = await prisma.reservation.findFirst({
        where: {
          order_number: orderNumber,
          is_deleted: false,
          is_active: true,
          external_distributor_id: distributorId,
        },
        select: {
          id: true,
          pdf_generated: true,
          ticket_pdf_url: true,
        },
      });

      if (!reservation) {
        throw new Error('Reservation was not found');
      }

      const ticketUrl = reservation?.ticket_pdf_url;

      if (reservation.pdf_generated && ticketUrl) {
        logBookingFetched('booking.service', ctx);
        return { ticket_urls: [ticketUrl] };
      }

      const result = await generateTicketPdf(orderNumber);
      logBookingFetched('booking.service', ctx);
      return { ticket_urls: [result.mergedPdfUrl] };
    } catch (error) {
      logPdfGenerationFailed('booking.service', ctx, error);
      throw error;
    }
  }

  async getReservationDetails(req: ExternalRequest, reservationId: string): Promise<any> {
    const ctx: BookingLogContext = {
      operation: 'getReservationDetails',
      distributorId: req.distributor?.id,
      reservationId,
    };

    try {
      if (!req.distributor) {
        throw new Error('The distributor is not authenticated');
      }

      const distributorId = Number(req.distributor.id);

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

      const details = await bookingService.getReservationById(reservationId);
      logReservationFetched('booking.service', ctx);
      return details;
    } catch (error) {
      logBookingFailed('booking.service', ctx, error);
      throw error;
    }
  }

  async releaseReservationSeats(req: ExternalRequest, reservationId: string): Promise<any> {
    if (!req.distributor) {
      throw new Error('The distributor is not authenticated');
    }

    const distributorId = Number(req.distributor.id);
    const rid = String(reservationId ?? '').trim();
    if (!rid || typeof rid !== 'string') {
      throw new Error('Reservation ID is required');
    }

    const reservation = await prisma.reservation.findFirst({
      where: {
        id: rid,
        is_deleted: false,
        is_active: true,
        OR: [
          { external_distributor_id: distributorId },
          { external_distributor_id: null, is_pay_later: true },
        ],
      },
      select: { id: true, status: true },
    });

    if (!reservation) {
      throw new Error('Reservation was not found or does not belong to this distributor');
    }

    if (reservation.status === reservation_status.CONVERTED) {
      throw new Error('Cannot release seats for a converted reservation');
    }

    return await bookingService.releaseReservationEventSeats(rid);
  }

  private async resolveSyntheticPosUser(req: ExternalRequest) {
    const allowedBusinessUnitIds = [...new Set(req.distributor!.business_unit_ids.map(Number))];

    const businessUnit = await prisma.business_unit.findFirst({
      where: {
        id: { in: allowedBusinessUnitIds },
        is_deleted: false,
        is_active: true,
      },
      select: {
        organization_id: true,
        country: {
          select: {
            currency_id: true,
          },
        },
      },
    });

    const currency_id = businessUnit?.country?.currency_id;
    if (!currency_id) {
      throw new Error('Currency was not found');
    }

    const terminal = await prisma.terminal.findFirst({
      where: {
        is_deleted: false,
        is_active: true,
        business_unit_id: { in: allowedBusinessUnitIds },
      },
      select: { id: true },
    });

    if (!terminal) {
      throw new Error('Terminal was not found');
    }

    const posUser = await prisma.users.findFirst({
      where: {
        is_deleted: false,
        is_active: true,
        is_pos_user: true,
      },
      select: { id: true },
    });

    if (!posUser) {
      throw new Error('No active user was found for this distributor');
    }

    return {
      id: posUser.id,
      data_scope: { organization: businessUnit?.organization_id },
      token_record: {
        currency_id,
        terminal_id: terminal.id,
      },
    };
  }

  async refundBooking(req: ExternalRequest, orderNumberInput: string) {
    const order_number = String(orderNumberInput ?? '').trim();

    if (!req.distributor) {
      throw new Error('The distributor is not authenticated');
    }

    if (!order_number) {
      throw new Error('Order number is required');
    }

    const distributorId = Number(req.distributor.id);

    const reservation = await prisma.reservation.findFirst({
      where: {
        order_number,
        is_deleted: false,
        is_active: true,
        external_distributor_id: distributorId,
      },
      select: { id: true },
    });

    if (!reservation?.id) {
      throw new Error('Reservation was not found or does not belong to this distributor');
    }

    const transaction = await prisma.transaction_master.findFirst({
      where: {
        reservation_id: reservation.id,
        is_deleted: false,
        is_active: true,
      },
      orderBy: { created_at: 'desc' },
      select: {
        id: true,
        payment_status: true,
        is_refunded: true,
        grand_total: true,
      },
    });

    if (!transaction) {
      throw new Error('Transaction was not found for the given order number');
    }

    if (
      transaction.is_refunded ||
      transaction.payment_status === payment_status.REFUNDED ||
      transaction.payment_status === payment_status.VOID
    ) {
      throw new Error('This order has already been refunded');
    }

    if (transaction.payment_status !== payment_status.PAID) {
      throw new Error('Only paid orders can be refunded');
    }

    const now = new Date();
    const reservationItems = await prisma.reservation_item.findMany({
      where: {
        reservation_id: reservation.id,
        is_deleted: false,
        is_active: true,
      },
      select: {
        date: true,
        schedule: {
          select: {
            start_datetime: true,
          },
        },
      },
    });

    const hasPassedSchedule = reservationItems.some(item => {
      const startRaw = item.schedule?.start_datetime ?? item.date ?? null;
      if (startRaw == null) {
        return false;
      }
      const scheduleStart = new Date(startRaw);
      if (Number.isNaN(scheduleStart.getTime())) {
        return false;
      }
      return scheduleStart.getTime() <= now.getTime();
    });

    if (hasPassedSchedule) {
      throw new Error('Refund is not allowed after the scheduled date and time has passed');
    }

    const soldSeatLines = await prisma.reservation_item.findMany({
      where: {
        reservation_id: reservation.id,
        is_deleted: false,
        is_active: true,
        seat_slot_key: { not: '' },
        product_type: product_type.EVENT,
        seat_status: reservation_item_seat_status.SOLD,
      },
      select: { id: true },
    });

    const syntheticUser = await this.resolveSyntheticPosUser(req);
    const refundAmount = Number(transaction.grand_total ?? 0);

    if (soldSeatLines.length > 0) {
      await bookingService.partialCancelEventSeats(
        syntheticUser as any,
        order_number,
        {
          reservation_item_ids: soldSeatLines.map(line => line.id),
        },
        { requireSupervisorAuth: false },
      );
    } else {
      await prisma.$transaction(async tx => {
        const activeItems = await tx.reservation_item.findMany({
          where: {
            reservation_id: reservation.id,
            is_deleted: false,
            is_active: true,
          },
          select: { id: true },
        });

        if (!activeItems.length) {
          throw new Error('No refundable items were found for this order');
        }

        const itemIds = activeItems.map(item => item.id);

        for (const lineId of itemIds) {
          await tx.reservation_item_tax.updateMany({
            where: { reservation_item_id: lineId, is_deleted: false },
            data: { is_deleted: true, is_active: false },
          });
          await tx.reservation_item_addons.updateMany({
            where: { reservation_item_id: lineId, is_deleted: false },
            data: { is_deleted: true, is_active: false },
          });
          await tx.reservation_item.update({
            where: { id: lineId },
            data: {
              seat_status: reservation_item_seat_status.REFUND,
              is_deleted: true,
              is_active: false,
            },
          });
        }

        await tx.booking_record.updateMany({
          where: {
            transaction_id: transaction.id,
            is_deleted: false,
          },
          data: {
            payment_status: payment_status.REFUNDED,
            booking_status: reservation_status.CANCELLED,
          },
        });

        await tx.transaction_master.update({
          where: { id: transaction.id },
          data: {
            payment_status: payment_status.REFUNDED,
            is_refunded: true,
            refunded_amount: refundAmount,
          },
        });

        await tx.reservation.update({
          where: { id: reservation.id },
          data: { status: reservation_status.CANCELLED },
        });

        for (const lineId of itemIds) {
          await tx.refund_transaction.create({
            data: {
              reservation_id: reservation.id,
              transaction_id: transaction.id,
              reservation_item_id: lineId,
              user_id: syntheticUser.id,
              refund_amount: refundAmount / itemIds.length,
            },
          });
        }
      });
    }

    return { order_number };
  }
}
