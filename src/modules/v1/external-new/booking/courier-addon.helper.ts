import { prisma } from '@/config/prisma';

export const COURIER_ADDON_NAME = 'Courier';

const SHOW_COURIER_LEAD_MS = 7 * 24 * 60 * 60 * 1000;

export async function getCourierAddonId(): Promise<number | null> {
  const row = await getCourierAddonRow();
  return row?.id ?? null;
}

export async function getCourierAddonPrice(): Promise<number | null> {
  const row = await getCourierAddonRow();
  return row != null ? Number(row.price) : null;
}

export async function getCourierAddonRow(): Promise<{
  id: number;
  name: string;
  price: unknown;
} | null> {
  return await prisma.addon.findFirst({
    where: {
      name: COURIER_ADDON_NAME,
      is_deleted: false,
      is_active: true,
    },
    select: { id: true, name: true, price: true },
  });
}

/** True when any schedule/event date is on or after today (calendar day). */
export function resolveShowCourierAddonFromEventDates(
  eventDates: Array<Date | string | null | undefined>,
): boolean {
  const todayStart = new Date();
  todayStart.setHours(0, 0, 0, 0);

  return eventDates.some(raw => {
    if (raw == null) {
      return false;
    }
    const eventDate = new Date(raw);
    if (Number.isNaN(eventDate.getTime())) {
      return false;
    }
    eventDate.setHours(0, 0, 0, 0);
    return eventDate.getTime() >= todayStart.getTime();
  });
}

/** True when any event start is at least 7 days in the future (courier addon window). */
export function resolveShowCourierAddonMoreThanSevenDays(
  eventDates: Array<Date | string | null | undefined>,
): boolean {
  const threshold = Date.now() + SHOW_COURIER_LEAD_MS;
  return eventDates.some(raw => {
    if (raw == null) {
      return false;
    }
    const eventDate = new Date(raw);
    if (Number.isNaN(eventDate.getTime())) {
      return false;
    }
    return eventDate.getTime() >= threshold;
  });
}

export function resolveShowCourierAddonForReservationItems(
  items: Array<{
    date?: Date | string | null;
    schedule?: { start_datetime?: Date | string | null } | null;
    product?: { enable_courier?: boolean | null } | null;
  }>,
  nowMs: number = Date.now(),
): boolean {
  const msPerDay = 1000 * 60 * 60 * 24;

  return items.some(item => {
    if (!item.product?.enable_courier) {
      return false;
    }

    const startRaw = item.schedule?.start_datetime ?? item.date ?? null;
    if (startRaw == null) {
      return false;
    }

    const eventStartDate = new Date(startRaw);
    if (Number.isNaN(eventStartDate.getTime())) {
      return false;
    }

    const remainingDays = Math.ceil((eventStartDate.getTime() - nowMs) / msPerDay);
    return remainingDays >= 7;
  });
}

export async function resolveShowCourierFromScheduleIds(scheduleIds: number[]): Promise<boolean> {
  const uniqueIds = [...new Set(scheduleIds.filter(id => Number.isFinite(id) && id > 0))];
  if (!uniqueIds.length) {
    return false;
  }

  const schedules = await prisma.schedule.findMany({
    where: {
      id: { in: uniqueIds },
      is_deleted: false,
      is_active: true,
    },
    select: { start_datetime: true },
  });

  if (!schedules.length) {
    return false;
  }

  const threshold = Date.now() + SHOW_COURIER_LEAD_MS;
  return schedules.some(
    schedule => schedule.start_datetime != null && schedule.start_datetime.getTime() >= threshold,
  );
}
