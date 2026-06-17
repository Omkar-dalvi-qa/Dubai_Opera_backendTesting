import Joi from 'joi';
import { DateTime } from 'luxon';
import { AppError } from '@/middleware/errorHandler';
import { buildScheduleSlotStart, nowInBusinessTimezone } from '@/utils/business-timezone.helper';

export const ADDON_REDEEM_WINDOW_MINUTES_BEFORE_EVENT_START = 5;

const orderNumberUuidSchema = Joi.string().uuid({ version: ['uuidv4', 'uuidv7'] });

export function parseBarcodeWithAddon(raw: string): { barcode: string; addonId: number } | null {
  const trimmed = String(raw ?? '').trim();
  const match = trimmed.match(/^(.*)[-\u2010-\u2015\u2212](\d+)$/);
  if (!match) {
    return null;
  }

  const barcodePart = match[1];
  const addonPart = match[2];
  if (!barcodePart || !addonPart) {
    return null;
  }

  const barcode = barcodePart.trim();
  const addonTrimmed = addonPart.trim();

  if (!barcode || !addonTrimmed) {
    return null;
  }

  if (orderNumberUuidSchema.validate(barcode).error) {
    return null;
  }

  const addonId = Number(addonTrimmed);
  if (!Number.isInteger(addonId) || addonId <= 0) {
    return null;
  }

  return { barcode, addonId };
}

export const bookingDetailsParamsSchema = Joi.object({
  barcode: Joi.string().trim().min(1).required().messages({
    'any.required': 'Barcode is required',
    'string.base': 'Barcode must be a string',
    'string.empty': 'Barcode is required',
  }),
});

export const bookingDetailsWithAddonParamsSchema = Joi.object({
  barcode: Joi.string()
    .trim()
    .min(1)
    .required()
    .custom((value, helpers) => {
      if (!parseBarcodeWithAddon(value)) {
        return helpers.error('barcode.addon_suffix');
      }
      return value;
    })
    .messages({
      'any.required': 'Barcode is required',
      'string.base': 'Barcode must be a string',
      'string.empty': 'Barcode is required',
      'barcode.addon_suffix':
        'Barcode must be order number UUID with addon id suffix (e.g. 550e8400-e29b-41d4-a716-446655440000-1)',
    }),
});

export const redeemBookingsBodySchema = Joi.object({
  barcode: Joi.string().required().messages({
    'any.required': 'Barcode is required',
    'string.base': 'Barcode must be a string',
    'string.empty': 'Barcode is required',
  }),
  business_unit_id: Joi.number().integer().positive().required().messages({
    'any.required': 'Business unit ID is required',
    'number.base': 'Business unit ID must be a number',
  }),
  product_id: Joi.number().integer().positive().required().messages({
    'any.required': 'Product ID is required',
    'number.base': 'Product ID must be a number',
    'number.integer': 'Product ID must be an integer',
    'number.positive': 'Product ID must be a positive number',
  }),
  booking_ids: Joi.array().items(Joi.number().integer().positive()).required().messages({
    'any.required': 'Booking IDs are required',
    'array.items': 'Booking IDs must be an array of numbers',
    'array.min': 'Booking IDs must contain at least one booking ID',
    'number.base': 'Booking ID must be a number',
    'number.integer': 'Booking ID must be an integer',
    'number.positive': 'Booking ID must be a positive number',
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
): void {
  if (!scheduleDate || !scheduleStart || !scheduleEnd) {
    throw new AppError(
      'Event schedule start and end date/time are required to redeem this addon',
      400,
    );
  }

  const eventStart = buildScheduleSlotStart(scheduleDate, scheduleStart, timezone);
  const eventEnd = buildScheduleSlotStart(scheduleDate, scheduleEnd, timezone);
  if (!eventStart?.isValid || !eventEnd?.isValid) {
    throw new AppError(
      'Event schedule start and end date/time are required to redeem this addon',
      400,
    );
  }

  const windowOpens = eventStart.minus({
    minutes: ADDON_REDEEM_WINDOW_MINUTES_BEFORE_EVENT_START,
  });
  const now = nowInBusinessTimezone(timezone);

  if (now < windowOpens) {
    throw new AppError(
      `Addon redemption opens at ${windowOpens.toFormat('dd-MM-yyyy HH:mm')} (${ADDON_REDEEM_WINDOW_MINUTES_BEFORE_EVENT_START} minutes before event schedule start)`,
      400,
    );
  }

  if (now >= eventEnd) {
    throw new AppError(
      `Addon redemption is closed: event schedule ended at ${eventEnd.toFormat('dd-MM-yyyy HH:mm')}`,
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
