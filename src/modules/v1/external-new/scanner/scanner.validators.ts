import Joi from 'joi';
import { DateTime } from 'luxon';
import { AppError } from '@/middleware/errorHandler';
import { buildScheduleSlotStart, nowInBusinessTimezone } from '@/utils/business-timezone.helper';

export const ADDON_REDEEM_WINDOW_MINUTES_BEFORE_EVENT_START = 5060;
export const TICKET_REDEEM_WINDOW_MINUTES_BEFORE_EVENT_START = 5060;

type RedeemScheduleKind = 'ticket' | 'addon';

export const bookingDetailsParamsSchema = Joi.object({
  barcode: Joi.string().trim().min(1).required().messages({
    'any.required': 'Barcode is required',
    'string.base': 'Barcode must be a string',
    'string.empty': 'Barcode is required',
  }),
});

export const bookingDetailsWithAddonParamsSchema = bookingDetailsParamsSchema;

export const redeemBookingsBodySchema = Joi.object({
  barcode: Joi.string().trim().min(1).required().messages({
    'any.required': 'Barcode is required',
    'string.base': 'Barcode must be a string',
    'string.empty': 'Barcode is required',
  }),
}).options({ abortEarly: false });

export const redeemAddonBodySchema = Joi.object({
  barcode: Joi.string().trim().min(1).required().messages({
    'any.required': 'Barcode is required',
    'string.base': 'Barcode must be a string',
    'string.empty': 'Barcode is required',
  }),
  addon_id: Joi.number().integer().positive().required().messages({
    'any.required': 'Addon ID is required',
    'number.base': 'Addon ID must be a number',
    'number.integer': 'Addon ID must be an integer',
    'number.positive': 'Addon ID must be a positive number',
  }),
  quantity: Joi.number().integer().min(1).required().messages({
    'any.required': 'Quantity is required',
    'number.base': 'Quantity must be a number',
    'number.integer': 'Quantity must be an integer',
    'number.min': 'Quantity must be at least 1',
  }),
}).options({ abortEarly: false });

export function assertRedeemableWithinScheduleWindow(
  scheduleDate: Date | null | undefined,
  scheduleStart: Date | null | undefined,
  scheduleEnd: Date | null | undefined,
  timezone: string,
  kind: RedeemScheduleKind = 'addon',
): void {
  const label = kind === 'ticket' ? 'Ticket' : 'Addon';
  const minutesBefore =
    kind === 'ticket'
      ? TICKET_REDEEM_WINDOW_MINUTES_BEFORE_EVENT_START
      : ADDON_REDEEM_WINDOW_MINUTES_BEFORE_EVENT_START;

  if (!scheduleDate || !scheduleStart || !scheduleEnd) {
    throw new AppError(
      `Event schedule start and end date/time are required to redeem this ${kind}`,
      400,
    );
  }

  const eventStart = buildScheduleSlotStart(scheduleDate, scheduleStart, timezone);
  const eventEnd = buildScheduleSlotStart(scheduleDate, scheduleEnd, timezone);
  if (!eventStart?.isValid || !eventEnd?.isValid) {
    throw new AppError(
      `Event schedule start and end date/time are required to redeem this ${kind}`,
      400,
    );
  }

  const windowOpens = eventStart.minus({ minutes: minutesBefore });
  const now = nowInBusinessTimezone(timezone);

  if (now < windowOpens) {
    const earlyMessage =
      minutesBefore > 0
        ? `${label} redemption opens at ${windowOpens.toFormat('dd-MM-yyyy HH:mm')} (${minutesBefore} minutes before event schedule start)`
        : `${label} redemption opens at ${windowOpens.toFormat('dd-MM-yyyy HH:mm')} (event schedule start)`;
    throw new AppError(earlyMessage, 400);
  }

  if (now >= eventEnd) {
    throw new AppError(
      `${label} redemption is closed: event schedule ended at ${eventEnd.toFormat('dd-MM-yyyy HH:mm')}`,
      400,
    );
  }
}

export function resolveEarliestEventScheduleStart(
  records: Array<{
    schedule_date: Date | null;
    schedule_start: Date | null;
  }>,
  timezone: string,
): DateTime | null {
  let earliest: DateTime | null = null;

  for (const record of records) {
    if (!record.schedule_date || !record.schedule_start) {
      continue;
    }
    const slotStart = buildScheduleSlotStart(record.schedule_date, record.schedule_start, timezone);
    if (!slotStart?.isValid) {
      continue;
    }
    if (!earliest || slotStart < earliest) {
      earliest = slotStart;
    }
  }

  return earliest;
}
