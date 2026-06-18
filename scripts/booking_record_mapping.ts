import { createHash } from 'crypto';
import { payment_status, reservation_status } from '@prisma/client';
import { generateUuidV7 } from '../src/utils/entity-id';

export type CsvRow = Record<string, string>;

export const BOOKING_CSV_HEADERS = [
  '(Do Not Modify) Ticket',
  '(Do Not Modify) Row Checksum',
  '(Do Not Modify) Modified On',
  'Ticket No',
  'Booking ID (Booking) (Booking)',
  'First Name (Ticket Holder) (Contact)',
  'Last Name (Ticket Holder) (Contact)',
  'Nationality (Ticket Holder) (Contact)',
  'D.O.B (Ticket Holder) (Contact)',
  'Address 1 (Ticket Holder) (Contact)',
  'Address 2 (Ticket Holder) (Contact)',
  'Address 1: City (Ticket Holder) (Contact)',
  'Address 1: County (Ticket Holder) (Contact)',
  'Address 1: ZIP/Postal Code (Ticket Holder) (Contact)',
  'Email (Ticket Holder) (Contact)',
  'Product',
  'Product Variant',
  'Ticket Price (Base)',
  'Final Price',
  'Final Price (Base)',
  'Final Price Excluding Tax',
  'Mobile Phone (Ticket Holder) (Contact)',
  'Created By',
  'Price List (Booking) (Booking)',
  'Activity Session',
  'Section',
  'Seat',
  'Total Amount (Booking) (Booking)',
  'Total Payment Amount (Base) (Booking) (Booking)',
  'Fulfillment Date (Booking) (Booking)',
  'Ticket Holder',
  'Start Date',
  'End Date',
  'Status Reason',
  'Last Printed On',
  'Last Valid Ticket Scan',
  'Visitor Category',
  'Created On',
  'Ticket Generation',
  'Partner (Booking) (Booking)',
  'Created By Ticket Channel (Booking) (Booking)',
  'External Ticket No',
] as const;

export type BookingImportContext = {
  organization_id: number;
  organization_name: string;
  business_unit_id?: number | null;
  business_unit_name?: string | null;
  location_id?: number | null;
  location_name?: string | null;
  currency_id?: number | null;
  currency_name?: string | null;
  currency_code?: string | null;
  currency_symbol?: string | null;
  product_id: number;
  product_type?: string | null;
  product_category?: string | null;
  product_business_unit_id?: number | null;
  product_business_unit_name?: string | null;
  product_location_id?: number | null;
  product_location_name?: string | null;
  event_thumbnail_url?: string | null;
  schedule_id?: number | null;
  reservation_id: string;
  reservation_item_id?: number;
  transaction_id?: number | null;
  ticket_class_id?: number | null;
  ticket_class_name?: string | null;
  ticket_type_id?: number | null;
  ticket_type_name?: string | null;
  event_pricing_id?: number | null;
  det_section?: string | null;
  det_section_code?: string | null;
};

export function parseCsvDecimal(val: string | undefined): number {
  const n = parseFloat(String(val ?? '').trim().replace(/,/g, '') || '0');
  return Number.isNaN(n) ? 0 : n;
}

export function parseCsvDate(val: string | undefined): Date | null {
  const trimmed = String(val ?? '').trim();
  if (!trimmed) {
    return null;
  }

  const dmy = trimmed.match(/^(\d{1,2})-(\d{1,2})-(\d{4})(?:\s+(\d{1,2}):(\d{2}))?$/);
  if (dmy) {
    const [, dd, mm, yyyy, hh = '0', min = '0'] = dmy;
    const parsed = new Date(
      Number(yyyy),
      Number(mm) - 1,
      Number(dd),
      Number(hh),
      Number(min),
      0,
      0,
    );
    return Number.isNaN(parsed.getTime()) ? null : parsed;
  }

  const mdy = trimmed.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})(?:\s+(\d{1,2}):(\d{2}))?$/);
  if (mdy) {
    const [, mm, dd, yyyy, hh = '0', min = '0'] = mdy;
    const parsed = new Date(
      Number(yyyy),
      Number(mm) - 1,
      Number(dd),
      Number(hh),
      Number(min),
      0,
      0,
    );
    return Number.isNaN(parsed.getTime()) ? null : parsed;
  }

  const dmyText = trimmed.match(/^(\d{1,2})-([A-Za-z]{3})-(\d{4})(?:\s+(\d{1,2}):(\d{2}))?$/);
  if (dmyText) {
    const parsed = new Date(trimmed);
    return Number.isNaN(parsed.getTime()) ? null : parsed;
  }

  const parsed = new Date(trimmed);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

export function reservationIdFromOrderNumber(orderNumber: string): string {
  const normalized = orderNumber.trim();
  if (!normalized) {
    return generateUuidV7();
  }

  const hash = createHash('sha256').update(normalized).digest('hex');
  return `${hash.slice(0, 8)}-${hash.slice(8, 12)}-${hash.slice(12, 16)}-${hash.slice(16, 20)}-${hash.slice(20, 32)}`;
}

export function normalizeSeatNumber(value: string): string {
  const trimmed = String(value ?? '').trim();
  if (!/^\d+$/.test(trimmed)) {
    return trimmed;
  }
  return String(Number.parseInt(trimmed, 10));
}

export function parseSeatRowAndNumber(
  seatRaw: string | undefined,
): { seat_row_name: string; seat_number: string } | null {
  const raw = String(seatRaw ?? '').trim();
  if (!raw) {
    return null;
  }

  const normalized = raw.replace(/^([A-Za-z]+)[\s_:-]+(\d+)$/i, '$1$2');
  const match = normalized.match(/^([A-Za-z]+)(\d+)$/i);
  if (!match?.[1] || !match?.[2]) {
    return null;
  }

  return {
    seat_row_name: match[1].toUpperCase(),
    seat_number: match[2],
  };
}

export function seatRowNumberMatches(
  left: { seat_row_name: string; seat_number: string },
  right: { seat_row_name: string; seat_number: string },
): boolean {
  return (
    left.seat_row_name.trim().toUpperCase() === right.seat_row_name.trim().toUpperCase() &&
    normalizeSeatNumber(left.seat_number) === normalizeSeatNumber(right.seat_number)
  );
}

export function parseLegacySeatLabel(seatRaw: string | undefined): {
  seat_name: string | null;
  seat_number: string | null;
} {
  const raw = String(seatRaw ?? '').trim();
  if (!raw) {
    return { seat_name: null, seat_number: null };
  }

  const parsed = parseSeatRowAndNumber(raw);
  if (parsed) {
    const hasSeparator = /^[A-Za-z]+[\s_:-]+\d+$/i.test(raw);
    return {
      seat_name: hasSeparator ? `${parsed.seat_row_name}:` : parsed.seat_row_name,
      seat_number: parsed.seat_number,
    };
  }

  if (/^\d+$/.test(raw)) {
    return { seat_name: null, seat_number: raw };
  }

  return { seat_name: raw, seat_number: null };
}

export function parseLegacySeatForReservationItem(seatRaw: string | undefined): {
  seat_row_name: string;
  seat_number: string;
} {
  const parsed = parseLegacySeatLabel(seatRaw);
  if (parsed.seat_name?.endsWith(':')) {
    return {
      seat_row_name: parsed.seat_name.slice(0, -1),
      seat_number: parsed.seat_number ?? '',
    };
  }

  return {
    seat_row_name: parsed.seat_name ?? '',
    seat_number: parsed.seat_number ?? '',
  };
}

export function mapStatusReason(statusReason: string): {
  booking_status: reservation_status | null;
  payment_status: payment_status | null;
} {
  const normalized = statusReason.trim().toLowerCase();
  if (!normalized) {
    return { booking_status: null, payment_status: null };
  }

  if (normalized === 'available' || normalized === 'confirmed' || normalized === 'converted') {
    return {
      booking_status: reservation_status.CONVERTED,
      payment_status: payment_status.PAID,
    };
  }

  if (normalized === 'cancelled' || normalized === 'canceled') {
    return {
      booking_status: reservation_status.CANCELLED,
      payment_status: payment_status.VOID,
    };
  }

  if (normalized === 'refunded') {
    return {
      booking_status: reservation_status.CANCELLED,
      payment_status: payment_status.REFUNDED,
    };
  }

  return { booking_status: reservation_status.CONVERTED, payment_status: payment_status.PAID };
}

function parseCsvLine(line: string): string[] {
  const result: string[] = [];
  let current = '';
  let inQuotes = false;

  for (let i = 0; i < line.length; i += 1) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i += 1;
      } else {
        inQuotes = !inQuotes;
      }
      continue;
    }
    if (ch === ',' && !inQuotes) {
      result.push(current);
      current = '';
      continue;
    }
    current += ch;
  }

  result.push(current);
  return result;
}

export function parseCsvRecords(content: string): string[][] {
  const rows: string[][] = [];
  let currentRow: string[] = [];
  let current = '';
  let inQuotes = false;
  const text = content.replace(/^\uFEFF/, '');

  for (let i = 0; i < text.length; i += 1) {
    const ch = text[i];

    if (ch === '"') {
      if (inQuotes && text[i + 1] === '"') {
        current += '"';
        i += 1;
      } else {
        inQuotes = !inQuotes;
      }
      continue;
    }

    if (!inQuotes && (ch === '\r' || ch === '\n')) {
      if (ch === '\r' && text[i + 1] === '\n') {
        i += 1;
      }
      currentRow.push(current);
      current = '';
      if (currentRow.some((value) => value.trim())) {
        rows.push(currentRow);
      }
      currentRow = [];
      continue;
    }

    if (ch === ',' && !inQuotes) {
      currentRow.push(current);
      current = '';
      continue;
    }

    current += ch;
  }

  if (current || currentRow.length) {
    currentRow.push(current);
    if (currentRow.some((value) => value.trim())) {
      rows.push(currentRow);
    }
  }

  return rows;
}

export function hasAssignedSeat(seatRaw: string | undefined): boolean {
  return Boolean(String(seatRaw ?? '').trim());
}

function isHeaderRow(values: string[]): boolean {
  return values[0]?.includes('(Do Not Modify) Ticket') ?? false;
}

export function rowValuesToCsvRow(values: string[]): CsvRow {
  const row: CsvRow = {};
  BOOKING_CSV_HEADERS.forEach((header, index) => {
    row[header] = values[index]?.trim() ?? '';
  });
  return row;
}

export function parseBookingCsvContent(content: string): CsvRow[] {
  const records = parseCsvRecords(content);
  if (!records.length) {
    return [];
  }

  const hasHeader = isHeaderRow(records[0]);
  const dataRecords = hasHeader ? records.slice(1) : records;
  const rows: CsvRow[] = [];

  for (const values of dataRecords) {
    if (!values.some((value) => value.trim())) {
      continue;
    }

    if (hasHeader) {
      const row: CsvRow = {};
      records[0].forEach((header, index) => {
        row[header.trim()] = values[index]?.trim() ?? '';
      });
      rows.push(row);
      continue;
    }

    rows.push(rowValuesToCsvRow(values));
  }

  return rows;
}

export function collectPricingLabels(row: CsvRow): string[] {
  const seen = new Set<string>();
  const labels: string[] = [];

  for (const value of [
    row['Section']?.trim(),
    row['Product Variant']?.trim(),
    row['Visitor Category']?.trim(),
  ]) {
    if (!value) {
      continue;
    }
    const key = value.trim().toLowerCase();
    if (seen.has(key)) {
      continue;
    }
    seen.add(key);
    labels.push(value);
  }

  return labels;
}

export function collectSectionHints(row: CsvRow): string[] {
  const section = row['Section']?.trim();
  if (section) {
    return [section];
  }

  const variant = row['Product Variant']?.trim();
  if (variant) {
    return [variant];
  }

  const category = row['Visitor Category']?.trim();
  return category ? [category] : [];
}

export function matchesPricingLabel(left: string, right: string): boolean {
  const a = left.trim().toLowerCase();
  const b = right.trim().toLowerCase();
  if (!a || !b) {
    return false;
  }
  if (a === b) {
    return true;
  }
  if (a.includes(b) || b.includes(a)) {
    return true;
  }

  for (const word of b.split(/\s+/)) {
    if (word.length >= 3 && word === a) {
      return true;
    }
  }

  for (const word of a.split(/\s+/)) {
    if (word.length >= 3 && word === b) {
      return true;
    }
  }

  return false;
}

function tokenizeSectionLabel(value: string): string[] {
  return value
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((token) => token.length > 0);
}

export function scoreLayoutSeatSectionMatch(
  layoutSeat: {
    zone_name: string | null;
    gate_name: string | null;
    class: { name: string } | null;
  },
  sectionHints: string[],
): number {
  const primaryHint = sectionHints[0]?.trim() ?? '';
  const useClassHint = !primaryHint.includes(' ');
  const candidates = [
    { value: layoutSeat.zone_name, weight: 100 },
    { value: layoutSeat.gate_name, weight: 80 },
    ...(useClassHint ? [{ value: layoutSeat.class?.name ?? null, weight: 40 }] : []),
  ].filter((entry) => Boolean(String(entry.value ?? '').trim()));

  if (!candidates.length || !sectionHints.length) {
    return 0;
  }

  const orderedHints = [...sectionHints].sort((left, right) => right.length - left.length);
  let bestScore = 0;

  for (let hintIndex = 0; hintIndex < orderedHints.length; hintIndex += 1) {
    const hint = orderedHints[hintIndex]?.trim() ?? '';
    if (!hint) {
      continue;
    }

    const hintLower = hint.toLowerCase();
    const hintTokens = tokenizeSectionLabel(hint);
    const hintNumbers = hintTokens.filter((token) => /^\d+$/.test(token));
    const hintWeight = Math.max(1, orderedHints.length - hintIndex);

    for (const candidate of candidates) {
      const candidateValue = String(candidate.value ?? '').trim();
      const candidateLower = candidateValue.toLowerCase();
      const candidateTokens = tokenizeSectionLabel(candidateLower);
      let score = 0;

      if (candidateLower === hintLower) {
        score = 10_000;
      } else if (candidateLower.includes(hintLower)) {
        score = 8_000 + hint.length;
      } else if (hintLower.includes(candidateLower) && candidateLower.length >= 4) {
        score = 6_000 + candidateLower.length;
      } else {
        if (hintNumbers.length > 0 && !hintNumbers.every((number) => candidateTokens.includes(number))) {
          continue;
        }

        let matchedTokens = 0;
        for (const token of hintTokens) {
          if (token.length < 2 && !/^\d+$/.test(token)) {
            continue;
          }
          if (
            candidateTokens.some(
              (candidateToken) =>
                candidateToken === token ||
                (token.length >= 4 && candidateToken.includes(token)) ||
                (candidateToken.length >= 4 && token.includes(candidateToken)),
            )
          ) {
            matchedTokens += 1;
          }
        }

        if (matchedTokens === 0) {
          continue;
        }

        score = matchedTokens * 400 * hintWeight + hint.length;
      }

      score = Math.round(score * (candidate.weight / 100));
      bestScore = Math.max(bestScore, score);
    }
  }

  return bestScore;
}

export function pickBestLayoutSeatBySection<T extends {
  zone_name: string | null;
  gate_name: string | null;
  class: { name: string } | null;
  seat_id: string;
}>(candidates: T[], sectionHints: string[]): T | null {
  if (!candidates.length) {
    return null;
  }
  if (candidates.length === 1) {
    return candidates[0] ?? null;
  }

  const scored = candidates
    .map((seat) => ({
      seat,
      score: scoreLayoutSeatSectionMatch(seat, sectionHints),
    }))
    .filter((entry) => entry.score > 0)
    .sort((left, right) => {
      if (right.score !== left.score) {
        return right.score - left.score;
      }
      return left.seat.seat_id.localeCompare(right.seat.seat_id);
    });

  if (!scored.length) {
    return null;
  }

  const topScore = scored[0]?.score ?? 0;
  const topMatches = scored.filter((entry) => entry.score === topScore);
  if (topMatches.length === 1) {
    return topMatches[0]?.seat ?? null;
  }

  const primaryHint = sectionHints[0]?.trim().toLowerCase() ?? '';
  if (primaryHint) {
    const exactZoneMatches = topMatches.filter((entry) => {
      const zoneName = String(entry.seat.zone_name ?? '').trim().toLowerCase();
      const gateName = String(entry.seat.gate_name ?? '').trim().toLowerCase();
      return (
        zoneName === primaryHint ||
        gateName === primaryHint ||
        zoneName.includes(primaryHint) ||
        gateName.includes(primaryHint)
      );
    });
    if (exactZoneMatches.length === 1) {
      return exactZoneMatches[0]?.seat ?? null;
    }
    if (exactZoneMatches.length > 1) {
      const zoneKeys = new Set(
        exactZoneMatches.map((entry) => String(entry.seat.zone_name ?? '').trim().toLowerCase()),
      );
      if (zoneKeys.size === 1) {
        return exactZoneMatches[0]?.seat ?? null;
      }
    }
  }

  const zoneKeys = new Set(
    topMatches.map((entry) => String(entry.seat.zone_name ?? '').trim().toLowerCase()),
  );
  if (zoneKeys.size === 1) {
    return topMatches[0]?.seat ?? null;
  }

  return null;
}

export function isDetSectionCode(value: string): boolean {
  const trimmed = value.trim();
  return trimmed.length > 0 && /^[A-Z0-9]{2,12}$/.test(trimmed) && !/\s/.test(trimmed);
}

export function resolveTicketClassDisplayName(
  row: CsvRow,
  ticketClassName?: string | null,
  detSection?: string | null,
  classLabel?: string | null,
): string {
  const masterName = ticketClassName?.trim();
  if (masterName) {
    return masterName;
  }

  const variant = row['Product Variant']?.trim();
  if (variant) {
    return variant;
  }

  const label = classLabel?.trim();
  if (label) {
    return label;
  }

  const section = detSection?.trim();
  if (section && !isDetSectionCode(section)) {
    return section;
  }

  const csvSection = row['Section']?.trim();
  if (csvSection && !isDetSectionCode(csvSection)) {
    return csvSection;
  }

  return row['Visitor Category']?.trim() || section || csvSection || '';
}

export function mapCsvRowToBookingRecord(row: CsvRow, context: BookingImportContext) {
  const firstName = row['First Name (Ticket Holder) (Contact)']?.trim() ?? '';
  const lastName = row['Last Name (Ticket Holder) (Contact)']?.trim() ?? '';
  const ticketHolder = row['Ticket Holder']?.trim() ?? '';
  const customerName =
    [firstName, lastName].filter(Boolean).join(' ') || ticketHolder || null;

  const finalPrice = parseCsvDecimal(row['Final Price']);
  const finalPriceExTax = parseCsvDecimal(row['Final Price Excluding Tax']);
  const taxAmount = parseFloat((finalPrice - finalPriceExTax).toFixed(2));

  const lastScan = row['Last Valid Ticket Scan']?.trim() ?? '';
  const isRedeemed = lastScan !== '';

  const startDate = parseCsvDate(row['Start Date']);
  const scheduleDayName = startDate
    ? startDate.toLocaleDateString('en-US', { weekday: 'long' })
    : null;

  const statusReason = row['Status Reason']?.trim() ?? '';
  const { booking_status: bookingStatus, payment_status: paymentStatusValue } =
    mapStatusReason(statusReason);

  const totalPaymentAmount = parseCsvDecimal(
    row['Total Payment Amount (Base) (Booking) (Booking)'],
  );
  const ticketNo = Number.parseInt(row['Ticket No']?.trim() ?? '0', 10);
  const externalTicketNo = row['External Ticket No']?.trim() || null;
  const legacyTicketId = row['(Do Not Modify) Ticket']?.trim() || null;
  const internalBarcode = externalTicketNo || legacyTicketId || generateUuidV7();
  const createdOn = parseCsvDate(row['Created On']) ?? new Date();
  const legacySeat = parseLegacySeatLabel(row['Seat']);

  const address1 = row['Address 1 (Ticket Holder) (Contact)']?.trim() || null;
  const address2 = row['Address 2 (Ticket Holder) (Contact)']?.trim() || null;
  const customerAddress = [address1, address2].filter(Boolean).join(', ') || null;

  return {
    reservation_id: context.reservation_id,
    order_number: row['Booking ID (Booking) (Booking)']?.trim() || null,
    internal_barcode: internalBarcode,
    transaction_id: context.transaction_id ?? null,

    organization_id: context.organization_id,
    organization_name: context.organization_name,
    business_unit_id: context.business_unit_id ?? context.product_business_unit_id ?? null,
    business_unit_name: context.business_unit_name ?? context.product_business_unit_name ?? null,
    location_id: context.location_id ?? context.product_location_id ?? null,
    location_name: context.location_name ?? context.product_location_name ?? null,
    sub_location_id: null,
    sub_location_name: null,

    customer_id: null,
    customer_name: customerName,
    customer_email: row['Email (Ticket Holder) (Contact)']?.trim() || null,
    customer_phone: row['Mobile Phone (Ticket Holder) (Contact)']?.trim() || null,
    customer_nationality: row['Nationality (Ticket Holder) (Contact)']?.trim() || null,
    customer_dob: row['D.O.B (Ticket Holder) (Contact)']?.trim() || null,
    customer_address: customerAddress,
    customer_city: row['Address 1: City (Ticket Holder) (Contact)']?.trim() || null,
    customer_state: row['Address 1: County (Ticket Holder) (Contact)']?.trim() || null,
    customer_country: row['Nationality (Ticket Holder) (Contact)']?.trim() || null,
    customer_zip: row['Address 1: ZIP/Postal Code (Ticket Holder) (Contact)']?.trim() || null,

    user_id: null,
    user_name: row['Created By']?.trim() || null,
    user_email: null,
    user_username: null,
    terminal_id: null,
    terminal_name: null,
    terminal_code: null,
    terminal_type: null,

    sub_total: finalPriceExTax,
    tax_amount: taxAmount,
    discount_amount: 0,
    addon_amount: 0,
    addon_ids: null,
    addon_names: null,
    addon_quantities: null,
    addon_unit_prices: null,
    addon_unit_taxes: null,
    addon_total_prices: null,

    tax_type_ids: null,
    tax_type_names: null,
    tax_natures: null,
    tax_values: null,
    tax_amounts: null,

    payment_mode_id: null,
    payment_mode_name: null,
    payment_mode_code: null,
    payment_status: paymentStatusValue,
    payment_date: parseCsvDate(row['Fulfillment Date (Booking) (Booking)']),
    payment_reference_numbers: null,
    payment_amounts: totalPaymentAmount ? [totalPaymentAmount] : null,
    payment_gateway_names: null,
    payment_gateway_transaction_ids: null,

    currency_id: context.currency_id ?? null,
    currency_name: context.currency_name ?? null,
    currency_code: context.currency_code ?? null,
    currency_symbol: context.currency_symbol ?? null,

    voucher_id: null,
    voucher_code: null,
    voucher_name: null,
    voucher_type: null,
    offer_applied: false,
    offer_discount_amount: null,

    source: row['Created By Ticket Channel (Booking) (Booking)']?.trim() || null,
    external_distributor_id: null,
    external_distributor_name: row['Partner (Booking) (Booking)']?.trim() || null,
    sale_channel_id: null,
    sale_channel_name: row['Price List (Booking) (Booking)']?.trim() || null,
    sale_channel_code: null,
    price_card_id: null,
    price_card_name: null,

    booking_date: createdOn,
    booking_created_at: createdOn,
    reservation_expires_at: null,
    reservation_hold_count: 0,

    booking_status: bookingStatus,
    is_tax_exclusive: false,
    meta: {
      legacy_ticket_id: legacyTicketId,
      legacy_ticket_no: Number.isNaN(ticketNo) ? null : ticketNo,
      legacy_checksum: row['(Do Not Modify) Row Checksum']?.trim() || null,
      legacy_modified_on: row['(Do Not Modify) Modified On']?.trim() || null,
      ticket_generation: row['Ticket Generation']?.trim() || null,
      activity_session: row['Activity Session']?.trim() || null,
      total_booking_amount: parseCsvDecimal(row['Total Amount (Booking) (Booking)']),
    },
    is_active: true,
    is_deleted: false,
    payment_notes: null,
    ref_transaction_number: null,

    product_business_unit_id: context.product_business_unit_id ?? null,
    product_business_unit_name: context.product_business_unit_name ?? null,
    product_category: context.product_category ?? null,
    product_id: context.product_id,
    product_location_id: context.product_location_id ?? null,
    product_location_name: context.product_location_name ?? null,
    product_name: row['Product']?.trim() ?? '',
    product_sku: row['Product Variant']?.trim() || null,
    product_sub_location_id: null,
    product_sub_location_name: null,
    product_type: context.product_type ?? null,
    quantity: 1,
    reservation_item_id: context.reservation_item_id ?? 0,

    schedule_date: startDate,
    schedule_day: scheduleDayName,
    schedule_end: parseCsvDate(row['End Date']),
    schedule_id: context.schedule_id ?? null,
    schedule_start: startDate,

    seat_id: null,
    seat_name: legacySeat.seat_name,
    seat_number: legacySeat.seat_number,

    ticket_class_id: context.ticket_class_id ?? null,
    ticket_class_name:
      context.ticket_class_name ??
      (row['Section']?.trim() ||
        row['Product Variant']?.trim() ||
        row['Visitor Category']?.trim() ||
        null),
    ticket_type_id: context.ticket_type_id ?? null,
    ticket_type_name: context.ticket_type_name ?? (row['Product Variant']?.trim() || null),

    total_price: finalPrice,
    unit_price: parseCsvDecimal(row['Ticket Price (Base)']),

    is_redeemed: isRedeemed,
    redeemed_at: isRedeemed ? parseCsvDate(lastScan) : null,
    last_printed_at: parseCsvDate(row['Last Printed On']),

    zone_name: row['Section']?.trim() || null,
    gate_name: null,

    partner_id: null,
    partner_name: null,
    amount_collectable_from_bank: null,
    bank_id: null,
    bank_name: null,
    bin_range_end: null,
    bin_range_id: null,
    bin_range_name: null,
    bin_range_start: null,
    card_network_id: null,
    card_network_name: null,

    det_status: 'NON_DET' as const,
    det_order_id: null,
    det_barcode: null,
    det_section_code: context.det_section_code ?? null,
    det_section: context.det_section ?? (row['Section']?.trim() || null),

    seller_code: null,
    event_organiser_id: null,
    event_organiser_name: null,
    event_thumbnail_url: context.event_thumbnail_url ?? null,
    event_season_name: null,
    event_series_name: null,
    screen_name: row['Activity Session']?.trim() || null,
    zone_type: null,
    seat_chart_id: null,
    screen_layout_id: null,

    gift_card_applied: false,
    gift_card_applied_amounts: null,
    gift_card_ids: null,
    gift_card_numbers: null,
    gift_card_amounts: null,
    gift_card_balances: null,
  };
}
