import { DateTime } from 'luxon';

export function escapeIcsText(value: string): string {
  return value
    .replace(/\\/g, '\\\\')
    .replace(/\r?\n/g, '\\n')
    .replace(/;/g, '\\;')
    .replace(/,/g, '\\,');
}

export function formatUtcForIcs(value: DateTime | Date): string {
  const dt = value instanceof Date ? DateTime.fromJSDate(value, { zone: 'utc' }) : value.toUTC();
  return dt.toFormat("yyyyMMdd'T'HHmmss'Z'");
}

export type BookingCalendarEventInput = {
  uid: string;
  summary: string;
  description: string;
  location: string;
  startAt: DateTime;
  endAt: DateTime;
};

export function buildBookingCalendarIcs(event: BookingCalendarEventInput): string {
  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Dubai Opera//EN',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    'BEGIN:VEVENT',
    `UID:${escapeIcsText(event.uid)}`,
    `DTSTAMP:${formatUtcForIcs(new Date())}`,
    `DTSTART:${formatUtcForIcs(event.startAt)}`,
    `DTEND:${formatUtcForIcs(event.endAt)}`,
    `SUMMARY:${escapeIcsText(event.summary)}`,
    `DESCRIPTION:${escapeIcsText(event.description)}`,
    `LOCATION:${escapeIcsText(event.location)}`,
    'END:VEVENT',
    'END:VCALENDAR',
  ];

  return `${lines.join('\r\n')}\r\n`;
}

export function slugifyIcsFilename(value: string, fallback: string): string {
  const slug = value
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');

  return `${slug || fallback}.ics`;
}

const APPLE_CALENDAR_ICS_PATH = '/endpoint/v1/pos/common/apple-calender-ics';

export function resolveApiBaseUrl(): string {
  const candidate = process.env['API_BASE_URL'];
  if (!candidate) {
    return '';
  }

  return String(candidate).trim().replace(/\/$/, '');
}

export function buildAppleCalendarIcsUrl(barcode: string): string | null {
  const normalizedBarcode = String(barcode ?? '').trim();
  if (!normalizedBarcode) {
    return null;
  }

  const baseUrl = resolveApiBaseUrl();
  if (!baseUrl) {
    return null;
  }

  return `${baseUrl}${APPLE_CALENDAR_ICS_PATH}/${encodeURIComponent(normalizedBarcode)}`;
}
