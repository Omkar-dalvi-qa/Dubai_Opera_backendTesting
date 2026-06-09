import { prisma } from '@/config/prisma';
import { Prisma } from '@prisma/client';
import { DateTime } from 'luxon';

const DEFAULT_TIMEZONE = 'UTC';

const businessUnitTimezoneCache = new Map<number, string>();

export async function resolveBusinessUnitTimezone(
  businessUnitId: number | null | undefined,
  tx?: Prisma.TransactionClient,
): Promise<string> {
  if (!businessUnitId || businessUnitId <= 0) {
    return DEFAULT_TIMEZONE;
  }

  const cached = businessUnitTimezoneCache.get(businessUnitId);
  if (cached) {
    return cached;
  }

  const db = tx ?? prisma;
  const businessUnit = await db.business_unit.findFirst({
    where: { id: businessUnitId, is_deleted: false },
    select: {
      timezone: { select: { name: true } },
      organization: { select: { timezone: { select: { name: true } } } },
    },
  });

  const timezone =
    businessUnit?.timezone?.name?.trim() ||
    businessUnit?.organization?.timezone?.name?.trim() ||
    DEFAULT_TIMEZONE;

  businessUnitTimezoneCache.set(businessUnitId, timezone);
  return timezone;
}

export async function resolveProductTimezone(
  productId: number,
  tx?: Prisma.TransactionClient,
): Promise<string> {
  const db = tx ?? prisma;
  const product = await db.product.findFirst({
    where: { id: productId, is_deleted: false },
    select: { business_unit_id: true },
  });

  return resolveBusinessUnitTimezone(product?.business_unit_id, tx);
}

export function nowInBusinessTimezone(timezone: string): DateTime {
  return DateTime.now().setZone(timezone || DEFAULT_TIMEZONE);
}

export function todayYmdInBusinessTimezone(timezone: string): string {
  return nowInBusinessTimezone(timezone).toFormat('yyyy-MM-dd');
}

export function utcBoundsForCalendarDayYmd(
  ymd: string,
  timezone: string,
): { start: Date; end: Date } {
  const zone = timezone || DEFAULT_TIMEZONE;
  const start = DateTime.fromISO(ymd, { zone }).startOf('day').toUTC();
  const end = DateTime.fromISO(ymd, { zone }).endOf('day').toUTC();
  return { start: start.toJSDate(), end: end.toJSDate() };
}

/** Calendar day + wall-clock time stored as UTC date/time components (scheduler convention). */
export function buildScheduleSlotStart(
  scheduleDate: Date | string | null | undefined,
  slotStartTime: Date | string,
  timezone: string,
): DateTime | null {
  if (!scheduleDate) {
    return null;
  }

  const dayYmd = DateTime.fromJSDate(new Date(scheduleDate), { zone: 'utc' }).toFormat('yyyy-MM-dd');
  const slotTime = DateTime.fromJSDate(new Date(slotStartTime), { zone: 'utc' });
  if (!slotTime.isValid) {
    return null;
  }

  return DateTime.fromISO(`${dayYmd}T${slotTime.toFormat('HH:mm:ss')}`, {
    zone: timezone || DEFAULT_TIMEZONE,
  });
}

export function isScheduleSlotAfterNow(
  scheduleDate: Date | string | null | undefined,
  slotStartTime: Date | string,
  timezone: string,
): boolean {
  const slotStart = buildScheduleSlotStart(scheduleDate, slotStartTime, timezone);
  if (!slotStart) {
    return false;
  }
  return slotStart > nowInBusinessTimezone(timezone);
}

export function formatScheduleDateYmd(
  value: Date | string | null | undefined,
  timezone: string,
): string | null {
  if (!value) {
    return null;
  }
  return DateTime.fromJSDate(new Date(value), { zone: 'utc' })
    .setZone(timezone || DEFAULT_TIMEZONE)
    .toFormat('yyyy-MM-dd');
}

export function formatScheduleTimeHm(
  value: Date | string | null | undefined,
  timezone: string,
): string {
  if (!value) {
    return '';
  }
  return DateTime.fromJSDate(new Date(value), { zone: 'utc' })
    .setZone(timezone || DEFAULT_TIMEZONE)
    .toFormat('HH:mm');
}

/** Wall-clock date from stored schedule datetime (UTC components, no timezone shift). */
export function formatScheduleWallDateYmd(
  value: Date | string | null | undefined,
): string | null {
  if (!value) {
    return null;
  }
  return DateTime.fromJSDate(new Date(value), { zone: 'utc' }).toFormat('yyyy-MM-dd');
}

/** Wall-clock time HH:mm from stored schedule datetime (UTC components, no timezone shift). */
export function formatScheduleWallTimeHm(value: Date | string | null | undefined): string {
  if (!value) {
    return '';
  }
  return DateTime.fromJSDate(new Date(value), { zone: 'utc' }).toFormat('HH:mm');
}
