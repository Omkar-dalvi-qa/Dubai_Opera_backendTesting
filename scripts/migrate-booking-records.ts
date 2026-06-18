import 'dotenv/config';
import * as fs from 'fs';
import * as path from 'path';
import {
  payment_status,
  Prisma,
  product_type,
  reservation_item_seat_status,
  reservation_seat_zone_type,
  reservation_status,
  SourceEnum,
} from '@prisma/client';
import { prisma } from '../src/config/prisma';
import { generateUuidV7 } from '../src/utils/entity-id';
import {
  collectPricingLabels,
  hasAssignedSeat,
  mapCsvRowToBookingRecord,
  matchesPricingLabel,
  parseBookingCsvContent,
  parseCsvDate,
  parseCsvDecimal,
  parseLegacySeatForReservationItem,
  parseSeatRowAndNumber,
  resolveTicketClassDisplayName,
  seatRowNumberMatches,
  isDetSectionCode,
  type CsvRow,
} from './booking_record_mapping';

const DEFAULT_CSV = path.join(__dirname, 'migrate.csv');

type CliOptions = {
  csvPath: string;
  dryRun: boolean;
  limit: number | null;
  organizationId: number | null;
};

type ProductCacheEntry = {
  id: number;
  name: string;
  sku: string | null;
  product_type: string | null;
  category_name: string | null;
  business_unit_id: number | null;
  business_unit_name: string | null;
  location_id: number | null;
  location_name: string | null;
  event_thumbnail_url: string | null;
};

type MigrationContext = {
  organizationId: number;
  organizationName: string;
  businessUnitId: number | null;
  businessUnitName: string | null;
  locationId: number | null;
  locationName: string | null;
  currencyId: number | null;
  currencyName: string | null;
  currencyCode: string | null;
  currencySymbol: string | null;
  userId: number;
  paymentModeId: number;
  productCache: Map<string, ProductCacheEntry>;
  ticketClassCache: Map<string, { id: number; name: string }>;
  ticketTypeCache: Map<string, { id: number; name: string }>;
  saleChannelCache: Map<string, number | null>;
  scheduleCache: Map<string, number | null>;
  layoutSeatCache: Map<string, LayoutSeatResolution | null>;
  pricingCache: Map<string, ResolvedTicketPricing>;
  dryRun: boolean;
};

type ResolvedTicketPricing = {
  ticket_class_id: number;
  ticket_class_name: string;
  ticket_type_id: number;
  ticket_type_name: string;
  event_pricing_id: number | null;
  det_section: string | null;
  det_section_code: string | null;
};

type LayoutSeatResolution = {
  layout_seat_id: string;
  seat_slot_key: string;
  seat_chart_id: string;
  zone_id: string | null;
  zone_name: string | null;
  gate_id: string | null;
  gate_name: string | null;
  seat_row_name: string;
  seat_number: string;
  ticket_class_id: number | null;
  ticket_class_name: string | null;
};

function parseCliArgs(): CliOptions {
  const args = process.argv.slice(2);
  let csvPath = DEFAULT_CSV;
  let dryRun = false;
  let limit: number | null = null;
  let organizationId: number | null = null;

  for (const arg of args) {
    if (arg === '--dry-run') {
      dryRun = true;
    } else if (arg.startsWith('--file=')) {
      csvPath = path.resolve(arg.split('=')[1] || DEFAULT_CSV);
    } else if (arg.startsWith('--limit=')) {
      limit = Math.max(1, Number.parseInt(arg.split('=')[1] || '0', 10) || 0);
    } else if (arg.startsWith('--org-id=')) {
      organizationId = Number.parseInt(arg.split('=')[1] || '0', 10) || null;
    }
  }

  return { csvPath, dryRun, limit, organizationId };
}

function normalizeProductName(name: string): string {
  return name
    .trim()
    .replace(/\s+/g, ' ')
    .replace(/[–—−]/g, '-')
    .toLowerCase();
}

function normalizeLookupKey(value: string): string {
  return value.trim().toLowerCase();
}

function layoutSeatRowNumberMatches(
  layoutSeat: { name: string | null; row: number | null; col: number | null },
  targetRow: string,
  targetNumber: string,
): boolean {
  const target = { seat_row_name: targetRow, seat_number: targetNumber };
  const fromName = parseSeatRowAndNumber(layoutSeat.name ?? '');
  if (fromName && seatRowNumberMatches(fromName, target)) {
    return true;
  }

  if (layoutSeat.row != null && layoutSeat.col != null) {
    return seatRowNumberMatches(
      { seat_row_name: String(layoutSeat.row), seat_number: String(layoutSeat.col) },
      target,
    );
  }

  return false;
}

function buildLayoutSeatSlotKey(
  chartId: string,
  zoneId: string | null | undefined,
  row: string,
  number: string,
  layoutSeatId: string,
): string {
  const zone_id = String(zoneId ?? '').trim();
  return layoutSeatId
    ? `${chartId}|${zone_id}|${row}|${number}|${layoutSeatId}`
    : `${chartId}|${zone_id}|${row}|${number}`;
}

function layoutSeatMatchesSectionHints(
  layoutSeat: {
    zone_name: string | null;
    gate_name: string | null;
    class: { name: string } | null;
  },
  sectionHints: string[],
): boolean {
  if (!sectionHints.length) {
    return false;
  }

  const candidates = [layoutSeat.zone_name, layoutSeat.gate_name, layoutSeat.class?.name].filter(
    Boolean,
  ) as string[];

  if (!candidates.length) {
    return false;
  }

  return sectionHints.some((hint) =>
    candidates.some((candidate) => matchesPricingLabel(hint, candidate)),
  );
}

async function resolveLayoutSeat(
  scheduleId: number,
  seatRaw: string,
  sectionHints: string[],
  cache: Map<string, LayoutSeatResolution | null>,
): Promise<LayoutSeatResolution | null> {
  if (!hasAssignedSeat(seatRaw)) {
    return null;
  }

  const seat = parseLegacySeatForReservationItem(seatRaw);
  const cacheKey = `${scheduleId}:${sectionHints.map(normalizeLookupKey).join('|')}:${seat.seat_row_name}:${seat.seat_number}`;
  if (cache.has(cacheKey)) {
    return cache.get(cacheKey) ?? null;
  }

  const eventConfig = await prisma.event_config.findFirst({
    where: {
      schedule_id: scheduleId,
      is_deleted: false,
      is_active: true,
      is_seat_booking_enabled: true,
    },
    select: {
      layout: {
        select: {
          id: true,
          chart_id: true,
        },
      },
    },
  });

  const chartId = String(eventConfig?.layout?.chart_id ?? '').trim();
  const layoutId = eventConfig?.layout?.id;
  if (!chartId || !layoutId) {
    cache.set(cacheKey, null);
    return null;
  }

  const layoutSeats = await prisma.seats.findMany({
    where: {
      screen_layout_id: layoutId,
      is_deleted: false,
      is_active: true,
      OR: [{ schedule_id: scheduleId }, { schedule_id: null }],
    },
    select: {
      seat_id: true,
      name: true,
      row: true,
      col: true,
      zone_id: true,
      zone_name: true,
      gate_id: true,
      gate_name: true,
      schedule_id: true,
      ticket_class_id: true,
      class: { select: { id: true, name: true } },
    },
  });

  const seatById = new Map<string, (typeof layoutSeats)[number]>();
  for (const layoutSeat of layoutSeats) {
    if (layoutSeat.schedule_id == null) {
      seatById.set(layoutSeat.seat_id, layoutSeat);
    }
  }
  for (const layoutSeat of layoutSeats) {
    if (layoutSeat.schedule_id === scheduleId) {
      seatById.set(layoutSeat.seat_id, layoutSeat);
    }
  }

  const targetRow = seat.seat_row_name.toUpperCase();
  const targetNumber = seat.seat_number;
  const rowNumberMatches = Array.from(seatById.values()).filter((layoutSeat) =>
    layoutSeatRowNumberMatches(layoutSeat, targetRow, targetNumber),
  );

  let match: (typeof layoutSeats)[number] | undefined;
  if (rowNumberMatches.length === 1) {
    match = rowNumberMatches[0];
  } else if (rowNumberMatches.length > 1) {
    const sectionMatches = rowNumberMatches.filter((layoutSeat) =>
      layoutSeatMatchesSectionHints(layoutSeat, sectionHints),
    );
    if (sectionMatches.length === 1) {
      match = sectionMatches[0];
    } else {
      console.warn(
        `   Warning: ambiguous layout seat for "${seatRaw}" on schedule ${scheduleId} (${rowNumberMatches.length} row matches${sectionHints.length ? `, section hints: ${sectionHints.join(' / ')}` : ''})`,
      );
      cache.set(cacheKey, null);
      return null;
    }
  }

  if (!match) {
    cache.set(cacheKey, null);
    return null;
  }

  const parsed = parseSeatRowAndNumber(match.name);
  const row = parsed?.seat_row_name ?? targetRow;
  const number = parsed?.seat_number ?? targetNumber;
  const result: LayoutSeatResolution = {
    layout_seat_id: match.seat_id,
    seat_slot_key: buildLayoutSeatSlotKey(chartId, match.zone_id, row, number, match.seat_id),
    seat_chart_id: chartId,
    zone_id: match.zone_id,
    zone_name: match.zone_name,
    gate_id: match.gate_id,
    gate_name: match.gate_name,
    seat_row_name: row,
    seat_number: number,
    ticket_class_id: match.ticket_class_id,
    ticket_class_name: match.class?.name ?? match.zone_name,
  };

  cache.set(cacheKey, result);
  return result;
}

function groupRowsByOrder(rows: CsvRow[]): Map<string, CsvRow[]> {
  const grouped = new Map<string, CsvRow[]>();
  for (const row of rows) {
    const orderNumber = row['Booking ID (Booking) (Booking)']?.trim() ?? '';
    if (!orderNumber) {
      continue;
    }
    const list = grouped.get(orderNumber) ?? [];
    list.push(row);
    grouped.set(orderNumber, list);
  }
  return grouped;
}

async function loadProducts(organizationId: number): Promise<Map<string, ProductCacheEntry>> {
  const products = await prisma.product.findMany({
    where: {
      organization_id: organizationId,
      is_deleted: false,
    },
    select: {
      id: true,
      name: true,
      sku: true,
      product_type: true,
      event_thumbnail_url: true,
      business_unit_id: true,
      location_id: true,
      category: { select: { name: true } },
      business_unit: { select: { name: true } },
      location: { select: { name: true } },
    },
  });

  const cache = new Map<string, ProductCacheEntry>();
  for (const product of products) {
    cache.set(normalizeProductName(product.name), {
      id: product.id,
      name: product.name,
      sku: product.sku,
      product_type: product.product_type,
      category_name: product.category?.name ?? null,
      business_unit_id: product.business_unit_id,
      business_unit_name: product.business_unit?.name ?? null,
      location_id: product.location_id,
      location_name: product.location?.name ?? null,
      event_thumbnail_url: product.event_thumbnail_url,
    });
  }
  return cache;
}

async function resolveProduct(
  cache: Map<string, ProductCacheEntry>,
  productName: string,
): Promise<ProductCacheEntry | null> {
  const normalized = normalizeProductName(productName);
  const exact = cache.get(normalized);
  if (exact) {
    return exact;
  }

  for (const [key, product] of cache.entries()) {
    if (key.includes(normalized) || normalized.includes(key)) {
      return product;
    }
  }

  const dbMatch = await prisma.product.findFirst({
    where: {
      is_deleted: false,
      OR: [
        { name: { equals: productName.trim() } },
        { name: { contains: productName.trim().slice(0, 40) } },
      ],
    },
    select: {
      id: true,
      name: true,
      sku: true,
      product_type: true,
      event_thumbnail_url: true,
      business_unit_id: true,
      location_id: true,
      category: { select: { name: true } },
      business_unit: { select: { name: true } },
      location: { select: { name: true } },
    },
  });

  if (!dbMatch) {
    return null;
  }

  const entry: ProductCacheEntry = {
    id: dbMatch.id,
    name: dbMatch.name,
    sku: dbMatch.sku,
    product_type: dbMatch.product_type,
    category_name: dbMatch.category?.name ?? null,
    business_unit_id: dbMatch.business_unit_id,
    business_unit_name: dbMatch.business_unit?.name ?? null,
    location_id: dbMatch.location_id,
    location_name: dbMatch.location?.name ?? null,
    event_thumbnail_url: dbMatch.event_thumbnail_url,
  };
  cache.set(normalizeProductName(dbMatch.name), entry);
  return entry;
}

async function resolveScheduleId(
  productId: number,
  startDate: Date | null,
  cache: Map<string, number | null>,
): Promise<number | null> {
  const cacheKey = `${productId}:${startDate?.toISOString() ?? 'none'}`;
  if (cache.has(cacheKey)) {
    return cache.get(cacheKey) ?? null;
  }

  let scheduleId: number | null = null;
  if (startDate) {
    const windowStart = new Date(startDate);
    windowStart.setHours(0, 0, 0, 0);
    const windowEnd = new Date(startDate);
    windowEnd.setHours(23, 59, 59, 999);

    const schedule = await prisma.schedule.findFirst({
      where: {
        product_id: productId,
        is_deleted: false,
        start_datetime: {
          gte: windowStart,
          lte: windowEnd,
        },
      },
      orderBy: { start_datetime: 'asc' },
      select: { id: true },
    });
    scheduleId = schedule?.id ?? null;
  }

  if (!scheduleId) {
    const fallback = await prisma.schedule.findFirst({
      where: { product_id: productId, is_deleted: false },
      orderBy: { start_datetime: 'asc' },
      select: { id: true },
    });
    scheduleId = fallback?.id ?? null;
  }

  cache.set(cacheKey, scheduleId);
  return scheduleId;
}

async function resolveTicketClassId(
  organizationId: number,
  labels: string[],
  cache: Map<string, { id: number; name: string }>,
): Promise<{ id: number; name: string }> {
  const key = normalizeLookupKey(labels.join('|') || 'default');
  const cached = cache.get(key);
  if (cached) {
    return cached;
  }

  const classes = await prisma.ticket_class.findMany({
    where: { organization_id: organizationId, is_deleted: false },
    select: { id: true, name: true },
    orderBy: { id: 'asc' },
  });

  let match: (typeof classes)[number] | null = null;
  for (const label of labels) {
    match =
      classes.find((item) => matchesPricingLabel(label, item.name)) ??
      classes.find((item) => normalizeLookupKey(item.name) === normalizeLookupKey(label)) ??
      null;
    if (match) {
      break;
    }
  }

  const fallback = match ?? classes[0];
  if (!fallback) {
    throw new Error('No ticket class found for organization');
  }

  cache.set(key, fallback);
  return fallback;
}

async function resolveTicketTypeId(
  organizationId: number,
  labels: string[],
  cache: Map<string, { id: number; name: string }>,
): Promise<{ id: number; name: string }> {
  const key = normalizeLookupKey(labels.join('|') || 'standard');
  const cached = cache.get(key);
  if (cached) {
    return cached;
  }

  const types = await prisma.ticket_type.findMany({
    where: { organization_id: organizationId, is_deleted: false },
    select: { id: true, name: true },
    orderBy: { id: 'asc' },
  });

  let match: (typeof types)[number] | null = null;
  for (const label of labels) {
    match =
      types.find((item) => matchesPricingLabel(label, item.name)) ??
      types.find((item) => normalizeLookupKey(item.name) === normalizeLookupKey(label)) ??
      null;
    if (match) {
      break;
    }
  }

  const fallback = match ?? types[0];
  if (!fallback) {
    throw new Error('No ticket type found for organization');
  }

  cache.set(key, fallback);
  return fallback;
}

async function resolveTicketPricing(
  organizationId: number,
  productId: number,
  scheduleId: number,
  row: CsvRow,
  layoutSeat: LayoutSeatResolution | null,
  ticketClassCache: Map<string, { id: number; name: string }>,
  ticketTypeCache: Map<string, { id: number; name: string }>,
  pricingCache: Map<string, ResolvedTicketPricing>,
): Promise<ResolvedTicketPricing> {
  const labels = collectPricingLabels(row);
  const unitPrice = parseCsvDecimal(row['Ticket Price (Base)']);
  const cacheKey = `${productId}:${scheduleId}:${labels.map(normalizeLookupKey).join('|')}:${unitPrice}`;
  const cached = pricingCache.get(cacheKey);
  if (cached) {
    return cached;
  }

  const eventPricings = await prisma.event_pricing.findMany({
    where: {
      product_id: productId,
      is_deleted: false,
      is_active: true,
      eventPricingSchedules: {
        some: {
          schedule_id: scheduleId,
          is_deleted: false,
          is_active: true,
        },
      },
    },
    select: {
      id: true,
      det_section: true,
      det_section_code: true,
      class_label: true,
      price: true,
      ticket_class: { select: { id: true, name: true } },
      ticket_type: { select: { id: true, name: true } },
    },
  });

  let pricingMatch: (typeof eventPricings)[number] | null = null;
  for (const label of labels) {
    pricingMatch =
      eventPricings.find(
        (entry) =>
          matchesPricingLabel(label, entry.det_section ?? '') ||
          matchesPricingLabel(label, entry.class_label ?? '') ||
          matchesPricingLabel(label, entry.ticket_class?.name ?? ''),
      ) ?? pricingMatch;
    if (pricingMatch) {
      break;
    }
  }

  if (!pricingMatch && unitPrice > 0) {
    pricingMatch =
      eventPricings.find((entry) => Math.abs(Number(entry.price) - unitPrice) < 0.01) ?? null;
  }

  if (pricingMatch?.ticket_class && pricingMatch.ticket_type) {
    const resolved: ResolvedTicketPricing = {
      ticket_class_id: pricingMatch.ticket_class.id,
      ticket_class_name: resolveTicketClassDisplayName(
        row,
        pricingMatch.ticket_class.name,
        pricingMatch.det_section,
        pricingMatch.class_label,
      ),
      ticket_type_id: pricingMatch.ticket_type.id,
      ticket_type_name: pricingMatch.ticket_type.name,
      event_pricing_id: pricingMatch.id,
      det_section:
        row['Section']?.trim() ||
        (pricingMatch.det_section && !isDetSectionCode(pricingMatch.det_section)
          ? pricingMatch.det_section
          : null) ||
        pricingMatch.class_label ||
        null,
      det_section_code: pricingMatch.det_section_code,
    };
    pricingCache.set(cacheKey, resolved);
    return resolved;
  }

  if (layoutSeat?.ticket_class_id) {
    const typeLabels = row['Visitor Category']?.trim()
      ? [row['Visitor Category'].trim()]
      : labels.slice(1);
    const ticketType = await resolveTicketTypeId(organizationId, typeLabels, ticketTypeCache);
    const resolved: ResolvedTicketPricing = {
      ticket_class_id: layoutSeat.ticket_class_id,
      ticket_class_name: resolveTicketClassDisplayName(row, layoutSeat.ticket_class_name),
      ticket_type_id: ticketType.id,
      ticket_type_name: ticketType.name,
      event_pricing_id: null,
      det_section: row['Section']?.trim() || labels[0] || layoutSeat.zone_name || null,
      det_section_code: null,
    };
    pricingCache.set(cacheKey, resolved);
    return resolved;
  }

  const ticketClass = await resolveTicketClassId(organizationId, labels, ticketClassCache);
  const typeLabels = row['Visitor Category']?.trim()
    ? [row['Visitor Category'].trim()]
    : labels.slice(1);
  const ticketType = await resolveTicketTypeId(organizationId, typeLabels, ticketTypeCache);
  const resolved: ResolvedTicketPricing = {
    ticket_class_id: ticketClass.id,
    ticket_class_name: resolveTicketClassDisplayName(row, ticketClass.name),
    ticket_type_id: ticketType.id,
    ticket_type_name: ticketType.name,
    event_pricing_id: null,
    det_section: row['Section']?.trim() || labels[0] || null,
    det_section_code: null,
  };
  pricingCache.set(cacheKey, resolved);
  return resolved;
}

async function resolveSaleChannelId(
  saleChannelName: string,
  cache: Map<string, number | null>,
): Promise<number | null> {
  const key = normalizeLookupKey(saleChannelName || 'default');
  if (cache.has(key)) {
    return cache.get(key) ?? null;
  }

  const channels = await prisma.sale_channel.findMany({
    where: { is_deleted: false },
    select: { id: true, name: true, code: true },
    orderBy: { id: 'asc' },
  });

  const match = saleChannelName
    ? channels.find(
        (item) =>
          normalizeLookupKey(item.name) === key || normalizeLookupKey(item.code) === key,
      )
    : null;

  cache.set(key, match?.id ?? null);
  return match?.id ?? null;
}

function resolveSource(channel: string): SourceEnum {
  const normalized = channel.trim().toLowerCase();
  if (normalized.includes('ota') || normalized.includes('webapi') || normalized.includes('external')) {
    return SourceEnum.EXTERNAL;
  }
  return SourceEnum.DIRECT;
}

function buildCustomerFields(row: CsvRow) {
  const firstName = row['First Name (Ticket Holder) (Contact)']?.trim() ?? '';
  const lastName = row['Last Name (Ticket Holder) (Contact)']?.trim() ?? '';
  const ticketHolder = row['Ticket Holder']?.trim() ?? '';
  return {
    customer_name: [firstName, lastName].filter(Boolean).join(' ') || ticketHolder || null,
    email: row['Email (Ticket Holder) (Contact)']?.trim() || null,
    phone: row['Mobile Phone (Ticket Holder) (Contact)']?.trim() || null,
  };
}

function aggregateOrderTotals(rows: CsvRow[]) {
  let subTotal = 0;
  let taxAmount = 0;
  let grandTotal = 0;

  for (const row of rows) {
    subTotal += parseCsvDecimal(row['Final Price Excluding Tax']);
    const finalPrice = parseCsvDecimal(row['Final Price']);
    const finalPriceExTax = parseCsvDecimal(row['Final Price Excluding Tax']);
    taxAmount += parseFloat((finalPrice - finalPriceExTax).toFixed(2));
    grandTotal += finalPrice;
  }

  const bookingTotal = parseCsvDecimal(rows[0]['Total Amount (Booking) (Booking)']);
  const paymentTotal = parseCsvDecimal(rows[0]['Total Payment Amount (Base) (Booking) (Booking)']);
  if (bookingTotal > 0) {
    grandTotal = bookingTotal;
  } else if (paymentTotal > 0) {
    grandTotal = paymentTotal;
  }

  return {
    sub_total: parseFloat(subTotal.toFixed(2)),
    tax_amount: parseFloat(taxAmount.toFixed(2)),
    grand_total: parseFloat(grandTotal.toFixed(2)),
  };
}

async function importOrder(
  orderNumber: string,
  rows: CsvRow[],
  ctx: MigrationContext,
): Promise<{ inserted: number; updated: number; skipped: number }> {
  if (!rows.length) {
    return { inserted: 0, updated: 0, skipped: 0 };
  }

  const firstRow = rows[0];
  const customer = buildCustomerFields(firstRow);
  const totals = aggregateOrderTotals(rows);
  const bookingDate = parseCsvDate(firstRow['Created On']) ?? new Date();
  const paymentDate = parseCsvDate(firstRow['Fulfillment Date (Booking) (Booking)']) ?? bookingDate;
  const saleChannelName = firstRow['Price List (Booking) (Booking)']?.trim() ?? '';
  const saleChannelId = await resolveSaleChannelId(saleChannelName, ctx.saleChannelCache);
  const source = resolveSource(firstRow['Created By Ticket Channel (Booking) (Booking)'] ?? '');

  if (ctx.dryRun) {
    return { inserted: rows.length, updated: 0, skipped: 0 };
  }

  let inserted = 0;
  let updated = 0;
  let skipped = 0;

  await prisma.$transaction(async (tx) => {
    let reservation = await tx.reservation.findUnique({
      where: { order_number: orderNumber },
      select: { id: true },
    });

    const reservationData = {
      order_number: orderNumber,
      customer_name: customer.customer_name,
      email: customer.email,
      phone: customer.phone,
      status: reservation_status.CONVERTED,
      expires_at: bookingDate,
      sub_total: totals.sub_total,
      tax_amount: totals.tax_amount,
      discount_amount: 0,
      grand_total: totals.grand_total,
      source,
      sale_channel_id: saleChannelId,
      is_active: true,
      is_deleted: false,
      email_sent: true,
    };

    if (reservation) {
      await tx.reservation.update({
        where: { id: reservation.id },
        data: reservationData,
      });
    } else {
      reservation = await tx.reservation.create({
        data: {
          id: generateUuidV7(),
          ...reservationData,
        },
        select: { id: true },
      });
    }

    let transaction = await tx.transaction_master.findFirst({
      where: {
        reservation_id: reservation.id,
        is_deleted: false,
      },
      select: { id: true },
    });

    if (!transaction) {
      transaction = await tx.transaction_master.create({
        data: {
          reservation_id: reservation.id,
          user_id: ctx.userId,
          payment_mode_id: ctx.paymentModeId,
          payment_status: payment_status.PAID,
          currency_id: ctx.currencyId,
          sub_total: totals.sub_total,
          tax_amount: totals.tax_amount,
          discount_amount: 0,
          grand_total: totals.grand_total,
          payment_date: paymentDate,
          meta: { migrated_from: 'legacy_csv' },
        },
        select: { id: true },
      });
    } else {
      await tx.transaction_master.update({
        where: { id: transaction.id },
        data: {
          payment_status: payment_status.PAID,
          sub_total: totals.sub_total,
          tax_amount: totals.tax_amount,
          discount_amount: 0,
          grand_total: totals.grand_total,
          payment_date: paymentDate,
        },
      });
    }

    for (const row of rows) {
      const productName = row['Product']?.trim() ?? '';
      const product = await resolveProduct(ctx.productCache, productName);
      if (!product) {
        console.warn(`   Skipped ticket: product not found "${productName}"`);
        skipped += 1;
        continue;
      }

      const startDate = parseCsvDate(row['Start Date']);
      const endDate = parseCsvDate(row['End Date']);
      const scheduleId = await resolveScheduleId(product.id, startDate, ctx.scheduleCache);
      if (!scheduleId) {
        console.warn(`   Skipped ticket: no schedule found for "${productName}"`);
        skipped += 1;
        continue;
      }

      const seatLabel = row['Seat']?.trim() ?? '';
      const sectionHints = collectPricingLabels(row);
      const layoutSeat = hasAssignedSeat(seatLabel)
        ? await resolveLayoutSeat(scheduleId, seatLabel, sectionHints, ctx.layoutSeatCache)
        : null;
      if (hasAssignedSeat(seatLabel) && !layoutSeat) {
        console.warn(
          `   Warning: layout seat not found for "${seatLabel}" on schedule ${scheduleId}`,
        );
      }

      const ticketPricing = await resolveTicketPricing(
        ctx.organizationId,
        product.id,
        scheduleId,
        row,
        layoutSeat,
        ctx.ticketClassCache,
        ctx.ticketTypeCache,
        ctx.pricingCache,
      );

      const seat = parseLegacySeatForReservationItem(row['Seat']);
      const legacyTicketId = row['(Do Not Modify) Ticket']?.trim() || '';
      const externalTicketNo = row['External Ticket No']?.trim() || '';
      const legacySeatSlotKey =
        externalTicketNo || legacyTicketId || `legacy-${row['Ticket No']?.trim() ?? ''}`;
      const seatSlotKey = layoutSeat?.seat_slot_key ?? legacySeatSlotKey;
      const unitPrice = parseCsvDecimal(row['Ticket Price (Base)']);
      const totalPrice = parseCsvDecimal(row['Final Price']);
      const taxAmount = parseFloat(
        (totalPrice - parseCsvDecimal(row['Final Price Excluding Tax'])).toFixed(2),
      );

      const bookingPayload = mapCsvRowToBookingRecord(row, {
        organization_id: ctx.organizationId,
        organization_name: ctx.organizationName,
        business_unit_id: ctx.businessUnitId,
        business_unit_name: ctx.businessUnitName,
        location_id: ctx.locationId,
        location_name: ctx.locationName,
        currency_id: ctx.currencyId,
        currency_name: ctx.currencyName,
        currency_code: ctx.currencyCode,
        currency_symbol: ctx.currencySymbol,
        product_id: product.id,
        product_type: product.product_type,
        product_category: product.category_name,
        product_business_unit_id: product.business_unit_id,
        product_business_unit_name: product.business_unit_name,
        product_location_id: product.location_id,
        product_location_name: product.location_name,
        event_thumbnail_url: product.event_thumbnail_url,
        schedule_id: scheduleId,
        reservation_id: reservation.id,
        transaction_id: transaction.id,
        ticket_class_id: ticketPricing.ticket_class_id,
        ticket_class_name: ticketPricing.ticket_class_name,
        ticket_type_id: ticketPricing.ticket_type_id,
        ticket_type_name: ticketPricing.ticket_type_name,
        event_pricing_id: ticketPricing.event_pricing_id,
        det_section: ticketPricing.det_section,
        det_section_code: ticketPricing.det_section_code,
      });

      const existingBooking = await tx.booking_record.findFirst({
        where: {
          OR: [
            { internal_barcode: bookingPayload.internal_barcode },
            legacyTicketId
              ? {
                  order_number: orderNumber,
                  meta: {
                    path: '$.legacy_ticket_id',
                    equals: legacyTicketId,
                  },
                }
              : undefined,
          ].filter(Boolean) as Prisma.booking_recordWhereInput[],
        },
        select: { id: true },
      });

      const reservationItemData = {
        reservation_id: reservation.id,
        schedule_id: scheduleId,
        product_id: product.id,
        ticket_class_id: ticketPricing.ticket_class_id,
        ticket_type_id: ticketPricing.ticket_type_id,
        event_pricing_id: ticketPricing.event_pricing_id,
        is_tax_exclusive: false,
        quantity: 1,
        unit_price: unitPrice,
        addon_amount: 0,
        tax_amount: taxAmount,
        total_price: totalPrice,
        date: startDate,
        start_time: startDate,
        end_time: endDate,
        course_days: [] as Prisma.InputJsonValue,
        seat_slot_key: seatSlotKey,
        seat_chart_id: layoutSeat?.seat_chart_id ?? null,
        zone_type: layoutSeat ? reservation_seat_zone_type.SEAT : null,
        zone_id: layoutSeat?.zone_id ?? null,
        product_type: product_type.EVENT,
        zone_name: layoutSeat?.zone_name ?? (row['Section']?.trim() || null),
        gate_id: layoutSeat?.gate_id ?? null,
        gate_name: layoutSeat?.gate_name ?? null,
        seat_row_name: layoutSeat?.seat_row_name ?? seat.seat_row_name,
        seat_number: layoutSeat?.seat_number ?? seat.seat_number,
        layout_seat_id: layoutSeat?.layout_seat_id ?? null,
        seat_status: reservation_item_seat_status.SOLD,
        event_organiser_id: [] as Prisma.InputJsonValue,
        event_organiser_name: [] as Prisma.InputJsonValue,
        is_active: true,
        is_deleted: false,
      };

      let reservationItemId = 0;
      const existingItem = await tx.reservation_item.findFirst({
        where: {
          reservation_id: reservation.id,
          is_deleted: false,
          OR: [
            { seat_slot_key: seatSlotKey },
            { seat_slot_key: legacySeatSlotKey },
            layoutSeat?.layout_seat_id
              ? { layout_seat_id: layoutSeat.layout_seat_id, schedule_id: scheduleId }
              : undefined,
            {
              schedule_id: scheduleId,
              seat_row_name: layoutSeat?.seat_row_name ?? seat.seat_row_name,
              seat_number: layoutSeat?.seat_number ?? seat.seat_number,
            },
          ].filter(Boolean) as Prisma.reservation_itemWhereInput[],
        },
        select: { id: true },
      });

      if (existingItem) {
        reservationItemId = existingItem.id;
        await tx.reservation_item.update({
          where: { id: existingItem.id },
          data: reservationItemData,
        });
      } else {
        const createdItem = await tx.reservation_item.create({
          data: reservationItemData,
          select: { id: true },
        });
        reservationItemId = createdItem.id;
      }

      const bookingData = {
        ...bookingPayload,
        reservation_item_id: reservationItemId,
        transaction_id: transaction.id,
        seat_id: layoutSeat?.layout_seat_id ?? bookingPayload.seat_id,
        seat_chart_id: layoutSeat?.seat_chart_id ?? bookingPayload.seat_chart_id,
        seat_name: layoutSeat
          ? `${layoutSeat.seat_row_name}:`
          : bookingPayload.seat_name,
        seat_number: layoutSeat?.seat_number ?? bookingPayload.seat_number,
        zone_name: layoutSeat?.zone_name ?? bookingPayload.zone_name,
      };

      if (existingBooking) {
        await tx.booking_record.update({
          where: { id: existingBooking.id },
          data: bookingData,
        });
        updated += 1;
      } else {
        await tx.booking_record.create({ data: bookingData });
        inserted += 1;
      }
    }
  });

  return { inserted, updated, skipped };
}

async function main() {
  const options = parseCliArgs();

  if (!fs.existsSync(options.csvPath)) {
    throw new Error(`CSV file not found: ${options.csvPath}`);
  }

  console.log('==================================================');
  console.log('Booking Record Migration');
  console.log('==================================================\n');
  console.log(`CSV: ${options.csvPath}`);
  console.log(`Mode: ${options.dryRun ? 'dry-run' : 'import'}\n`);

  const content = fs.readFileSync(options.csvPath, 'utf-8');
  let rows = parseBookingCsvContent(content);
  if (options.limit) {
    rows = rows.slice(0, options.limit);
  }

  const grouped = groupRowsByOrder(rows);
  console.log(`Loaded ${rows.length} ticket row(s) across ${grouped.size} order(s)\n`);
  if (!grouped.size) {
    return;
  }

  const organization = options.organizationId
    ? await prisma.organization.findUnique({ where: { id: options.organizationId } })
    : await prisma.organization.findFirst();

  if (!organization) {
    throw new Error('No organization found. Pass --org-id= or seed the database first.');
  }

  const businessUnit = await prisma.business_unit.findFirst({
    where: { organization_id: organization.id, is_deleted: false },
    select: { id: true, name: true },
  });

  const location = businessUnit
    ? await prisma.location.findFirst({
        where: { business_unit_id: businessUnit.id, is_deleted: false },
        select: { id: true, name: true },
      })
    : null;

  const currency = await prisma.currency.findFirst({
    where: { is_deleted: false },
    select: { id: true, name: true, code: true, symbol: true },
  });

  const user = await prisma.users.findFirst({
    where: { is_deleted: false, is_active: true },
    orderBy: { id: 'asc' },
    select: { id: true },
  });

  const paymentMode = await prisma.payment_mode.findFirst({
    where: { is_deleted: false, is_active: true },
    orderBy: { id: 'asc' },
    select: { id: true },
  });

  if (!user) {
    throw new Error('No active user found to attach migrated transactions.');
  }
  if (!paymentMode) {
    throw new Error('No active payment mode found to attach migrated transactions.');
  }

  const ctx: MigrationContext = {
    organizationId: organization.id,
    organizationName: organization.name,
    businessUnitId: businessUnit?.id ?? null,
    businessUnitName: businessUnit?.name ?? null,
    locationId: location?.id ?? null,
    locationName: location?.name ?? null,
    currencyId: currency?.id ?? null,
    currencyName: currency?.name ?? null,
    currencyCode: currency?.code ?? null,
    currencySymbol: currency?.symbol ?? null,
    userId: user.id,
    paymentModeId: paymentMode.id,
    productCache: await loadProducts(organization.id),
    ticketClassCache: new Map(),
    ticketTypeCache: new Map(),
    saleChannelCache: new Map(),
    scheduleCache: new Map(),
    layoutSeatCache: new Map(),
    pricingCache: new Map(),
    dryRun: options.dryRun,
  };

  let inserted = 0;
  let updated = 0;
  let skipped = 0;
  let orderIndex = 0;

  for (const [orderNumber, orderRows] of grouped.entries()) {
    orderIndex += 1;
    console.log(`[${orderIndex}/${grouped.size}] ${orderNumber} (${orderRows.length} ticket(s))`);
    try {
      const result = await importOrder(orderNumber, orderRows, ctx);
      inserted += result.inserted;
      updated += result.updated;
      skipped += result.skipped;
    } catch (err: unknown) {
      skipped += orderRows.length;
      const message = err instanceof Error ? err.message : String(err);
      console.warn(`   Failed order ${orderNumber}: ${message}`);
    }
  }

  console.log('\nMigration summary');
  console.log(`   Orders: ${grouped.size}`);
  console.log(`   Inserted booking records: ${inserted}`);
  console.log(`   Updated booking records: ${updated}`);
  console.log(`   Skipped tickets: ${skipped}`);
  console.log('\nMigration complete');
}

main()
  .catch((error: unknown) => {
    const message = error instanceof Error ? error.message : String(error);
    console.error(`\nMigration failed: ${message}`);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
