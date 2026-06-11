import {
  payment_status,
  PrismaClient,
  reservation_item_seat_status,
  reservation_status,
  seat_status,
} from '@prisma/client';

/**
 * Schedules on this event product that have at least one booking
 * (paid booking record, sold/reserved seat line, layout seat status, or sold addon).
 */
export async function getEventScheduleIdsWithBookings(
  prisma: PrismaClient,
  productId: number,
  scheduleIds: number[],
  addonSoldByKey: Map<string, number> = new Map(),
): Promise<Set<number>> {
  const withBookings = new Set<number>();
  const uniqueScheduleIds = [
    ...new Set(scheduleIds.filter((id) => Number.isFinite(id) && id > 0)),
  ];

  const paidBookingRows = await prisma.booking_record.findMany({
    where: {
      product_id: productId,
      is_deleted: false,
      payment_status: payment_status.PAID,
      ...(uniqueScheduleIds.length > 0
        ? { schedule_id: { in: uniqueScheduleIds } }
        : {}),
    },
    select: { schedule_id: true },
    distinct: ['schedule_id'],
  });
  for (const row of paidBookingRows) {
    if (typeof row.schedule_id === 'number' && row.schedule_id > 0) {
      withBookings.add(row.schedule_id);
    }
  }

  // Any paid booking on this product (even if schedule_id missing on the row).
  if (withBookings.size === 0) {
    const anyPaid = await prisma.booking_record.findFirst({
      where: {
        product_id: productId,
        is_deleted: false,
        payment_status: payment_status.PAID,
      },
      select: { schedule_id: true },
    });
    if (anyPaid) {
      if (anyPaid.schedule_id && anyPaid.schedule_id > 0) {
        withBookings.add(anyPaid.schedule_id);
      } else if (uniqueScheduleIds.length > 0) {
        for (const id of uniqueScheduleIds) withBookings.add(id);
      }
    }
  }

  const now = new Date();
  const soldSeatRows = await prisma.reservation_item.findMany({
    where: {
      product_id: productId,
      is_deleted: false,
      OR: [
        { seat_status: reservation_item_seat_status.SOLD },
        { seat_status: reservation_item_seat_status.RESERVED },
        {
          seat_status: reservation_item_seat_status.HOLD,
          seat_release_time: { gt: now },
        },
      ],
      ...(uniqueScheduleIds.length > 0
        ? { schedule_id: { in: uniqueScheduleIds } }
        : {}),
    },
    select: { schedule_id: true },
    distinct: ['schedule_id'],
  });
  for (const row of soldSeatRows) {
    if (row.schedule_id > 0) {
      withBookings.add(row.schedule_id);
    }
  }

  // GA / non-seat ticket lines on active or completed reservations.
  const ticketRows = await prisma.reservation_item.findMany({
    where: {
      product_id: productId,
      is_deleted: false,
      is_active: true,
      ...(uniqueScheduleIds.length > 0
        ? { schedule_id: { in: uniqueScheduleIds } }
        : {}),
      reservation: {
        is_deleted: false,
        status: {
          in: [
            reservation_status.CONVERTED,
            reservation_status.ON_HOLD,
            reservation_status.ACTIVE,
          ],
        },
      },
    },
    select: { schedule_id: true },
    distinct: ['schedule_id'],
  });
  for (const row of ticketRows) {
    if (row.schedule_id > 0) {
      withBookings.add(row.schedule_id);
    }
  }

  // Layout `seats` rows marked booked/reserved/hold for this schedule.
  if (uniqueScheduleIds.length > 0) {
    const layoutSeatRows = await prisma.seats.findMany({
      where: {
        schedule_id: { in: uniqueScheduleIds },
        is_deleted: false,
        status: {
          in: [seat_status.BOOKED, seat_status.RESERVED, seat_status.HOLD],
        },
      },
      select: { schedule_id: true },
      distinct: ['schedule_id'],
    });
    for (const row of layoutSeatRows) {
      if (row.schedule_id != null && row.schedule_id > 0) {
        withBookings.add(row.schedule_id);
      }
    }
  }

  for (const [key, qty] of addonSoldByKey) {
    if (qty <= 0) continue;
    const parts = key.split(':');
    if (parts.length < 2) continue;
    const scheduleId = Number(parts[1]);
    if (Number.isFinite(scheduleId) && scheduleId > 0) {
      withBookings.add(scheduleId);
    }
  }

  return withBookings;
}

/**
 * Schedules with seat/layout bookings only (excludes addon sales and GA ticket lines).
 * Used to lock layout assignment — not general event booking state.
 */
export async function getEventScheduleIdsWithSeatLayoutBookings(
  prisma: PrismaClient,
  productId: number,
  scheduleIds: number[],
): Promise<Set<number>> {
  const withBookings = new Set<number>();
  const uniqueScheduleIds = [
    ...new Set(scheduleIds.filter((id) => Number.isFinite(id) && id > 0)),
  ];
  if (uniqueScheduleIds.length === 0) return withBookings;

  const paidBookingRows = await prisma.booking_record.findMany({
    where: {
      product_id: productId,
      is_deleted: false,
      payment_status: payment_status.PAID,
      schedule_id: { in: uniqueScheduleIds },
    },
    select: { schedule_id: true },
    distinct: ['schedule_id'],
  });
  for (const row of paidBookingRows) {
    if (typeof row.schedule_id === 'number' && row.schedule_id > 0) {
      withBookings.add(row.schedule_id);
    }
  }

  const now = new Date();
  const soldSeatRows = await prisma.reservation_item.findMany({
    where: {
      product_id: productId,
      is_deleted: false,
      OR: [
        { seat_status: reservation_item_seat_status.SOLD },
        { seat_status: reservation_item_seat_status.RESERVED },
        {
          seat_status: reservation_item_seat_status.HOLD,
          seat_release_time: { gt: now },
        },
      ],
      schedule_id: { in: uniqueScheduleIds },
    },
    select: { schedule_id: true },
    distinct: ['schedule_id'],
  });
  for (const row of soldSeatRows) {
    if (row.schedule_id > 0) {
      withBookings.add(row.schedule_id);
    }
  }

  const layoutSeatRows = await prisma.seats.findMany({
    where: {
      schedule_id: { in: uniqueScheduleIds },
      is_deleted: false,
      status: {
        in: [seat_status.BOOKED, seat_status.RESERVED, seat_status.HOLD],
      },
    },
    select: { schedule_id: true },
    distinct: ['schedule_id'],
  });
  for (const row of layoutSeatRows) {
    if (row.schedule_id != null && row.schedule_id > 0) {
      withBookings.add(row.schedule_id);
    }
  }

  return withBookings;
}

export function scheduleHasSeatLayoutBookings(
  scheduleIdsWithSeatBookings: Set<number>,
  scheduleId: number | null | undefined,
): boolean {
  return scheduleHasBookings(scheduleIdsWithSeatBookings, scheduleId);
}

export async function productHasAnyBookings(
  prisma: PrismaClient,
  productId: number,
): Promise<boolean> {
  const paid = await prisma.booking_record.findFirst({
    where: {
      product_id: productId,
      is_deleted: false,
      payment_status: payment_status.PAID,
    },
    select: { id: true },
  });
  if (paid) return true;

  const now = new Date();
  const seatLine = await prisma.reservation_item.findFirst({
    where: {
      product_id: productId,
      is_deleted: false,
      OR: [
        { seat_status: reservation_item_seat_status.SOLD },
        { seat_status: reservation_item_seat_status.RESERVED },
        {
          seat_status: reservation_item_seat_status.HOLD,
          seat_release_time: { gt: now },
        },
      ],
    },
    select: { id: true },
  });
  if (seatLine) return true;

  const ticketLine = await prisma.reservation_item.findFirst({
    where: {
      product_id: productId,
      is_deleted: false,
      is_active: true,
      reservation: {
        is_deleted: false,
        status: {
          in: [
            reservation_status.CONVERTED,
            reservation_status.ON_HOLD,
            reservation_status.ACTIVE,
          ],
        },
      },
    },
    select: { id: true },
  });
  return ticketLine != null;
}

export function eventHasBookings(
  scheduleIdsWithBookings: Set<number>,
  productLevelBooking = false,
): boolean {
  return productLevelBooking || scheduleIdsWithBookings.size > 0;
}

export function scheduleHasBookings(
  scheduleIdsWithBookings: Set<number>,
  scheduleId: number | null | undefined,
): boolean {
  return (
    typeof scheduleId === 'number' &&
    scheduleId > 0 &&
    scheduleIdsWithBookings.has(scheduleId)
  );
}

/** True when any seat-booking schedule using this layout has bookings. */
export async function layoutHasBookingsOnProduct(
  prisma: PrismaClient,
  productId: number,
  layoutId: number,
  defaultLayoutId?: number | null,
): Promise<boolean> {
  const effectiveDefault = defaultLayoutId ?? layoutId;
  const eventConfigs = await prisma.event_config.findMany({
    where: {
      product_id: productId,
      is_deleted: false,
      is_seat_booking_enabled: true,
    },
    select: { schedule_id: true, layout_id: true },
  });

  const scheduleIds = [
    ...new Set(
      eventConfigs
        .map((row) => row.schedule_id)
        .filter((id): id is number => typeof id === 'number' && id > 0),
    ),
  ];
  const scheduleIdsWithSeatBookings =
    await getEventScheduleIdsWithSeatLayoutBookings(
      prisma,
      productId,
      scheduleIds,
    );

  for (const ec of eventConfigs) {
    const effectiveLayoutId = ec.layout_id ?? effectiveDefault;
    if (effectiveLayoutId !== layoutId) continue;
    if (
      typeof ec.schedule_id === 'number' &&
      ec.schedule_id > 0 &&
      scheduleIdsWithSeatBookings.has(ec.schedule_id)
    ) {
      return true;
    }
  }

  return false;
}

export async function assertScheduleLayoutChangeAllowed(
  prisma: PrismaClient,
  productId: number,
  previousLayoutId: number | null | undefined,
  defaultLayoutId?: number | null,
): Promise<void> {
  if (previousLayoutId == null) return;
  const booked = await layoutHasBookingsOnProduct(
    prisma,
    productId,
    previousLayoutId,
    defaultLayoutId,
  );
  if (booked) {
    throw new Error(
      'Cannot change seat layout while bookings exist for this layout',
    );
  }
}

/** Resolve whether this event product has any bookings that block layout edits. */
export async function resolveEventBookingDone(
  prisma: PrismaClient,
  productId: number,
): Promise<{
  eventBookingDone: boolean;
  scheduleIdsWithBookings: Set<number>;
}> {
  const eventConfigs = await prisma.event_config.findMany({
    where: { product_id: productId, is_deleted: false },
    select: { schedule_id: true },
  });
  const scheduleIds = [
    ...new Set(
      eventConfigs
        .map((row) => row.schedule_id)
        .filter((id): id is number => typeof id === 'number' && id > 0),
    ),
  ];

  const { getEventAddonSoldQuantitiesByKey } = await import(
    '@/utils/event-addon-sold-quantity.helper'
  );
  const soldByKey =
    scheduleIds.length > 0
      ? await getEventAddonSoldQuantitiesByKey(prisma, [productId], scheduleIds)
      : new Map<string, number>();

  const scheduleIdsWithBookings = await getEventScheduleIdsWithBookings(
    prisma,
    productId,
    scheduleIds,
    soldByKey,
  );
  const productLevelBooking = await productHasAnyBookings(prisma, productId);
  const eventBookingDone = eventHasBookings(
    scheduleIdsWithBookings,
    productLevelBooking,
  );

  return { eventBookingDone, scheduleIdsWithBookings };
}

export async function assertEventLayoutChangeAllowed(
  prisma: PrismaClient,
  productId: number,
): Promise<void> {
  const { eventBookingDone } = await resolveEventBookingDone(prisma, productId);
  if (eventBookingDone) {
    throw new Error(
      'Cannot change seat layout while bookings exist for this event',
    );
  }
}
