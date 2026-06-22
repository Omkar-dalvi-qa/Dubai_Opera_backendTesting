import {
  payment_status,
  Prisma,
  product_type,
  reservation_item_seat_status,
  reservation_seat_zone_type,
  reservation_status,
  SourceEnum,
} from '@prisma/client';
import { prisma } from '@/config/prisma';
import { generateUuidV7 } from '@/utils/entity-id';
import {
  collectPricingLabels,
  hasAssignedSeat,
  mapCsvRowToBookingRecord,
  matchesPricingLabel,
  parseBookingCsvContent,
  parseCsvDate,
  parseCsvDecimal,
  parseCsvExternalDistributorId,
  saleChannelCodeFromDistributorId,
  parseLegacySeatForReservationItem,
  resolveTicketClassDisplayName,
  isDetSectionCode,
  type CsvRow,
} from '@/lib/booking-record-mapping';

// ─── Types ───────────────────────────────────────────────────────────────────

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
  saleChannelCache: Map<string, SaleChannelCacheEntry | null>;
  distributorCache: Map<number, string | null>;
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

export type ImportOptions = {
  csvContent: string;
  organizationId?: number | null;
  scheduleId?: number | null;
  dryRun?: boolean;
  limit?: number | null;
};

export type ImportResult = {
  orders: number;
  inserted: number;
  updated: number;
  skipped: number;
  errors: { orderNumber: string; message: string }[];
};

// ─── Helpers ─────────────────────────────────────────────────────────────────

function normalizeProductName(name: string): string {
  return name.trim().replace(/\s+/g, ' ').replace(/[–—−]/g, '-').toLowerCase();
}

function normalizeLookupKey(value: string): string {
  return value.trim().toLowerCase();
}

function parseSeatNameToRowNumber(
  name: string | null | undefined,
): { row: string; number: string } | null {
  const raw = String(name ?? '').trim();
  if (!raw) return null;
  const normalized = raw.replace(/^([A-Za-z]+)[\s_:-]+(\d+)$/i, '$1$2');
  const match = normalized.match(/^([A-Za-z]+)(\d+)$/i);
  if (!match) return null;
  return { row: match[1]!.toUpperCase(), number: match[2]! };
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

function groupRowsByOrder(rows: CsvRow[]): Map<string, CsvRow[]> {
  const grouped = new Map<string, CsvRow[]>();
  for (const row of rows) {
    const orderNumber = row['Booking ID (Booking) (Booking)']?.trim() ?? '';
    if (!orderNumber) continue;
    const list = grouped.get(orderNumber) ?? [];
    list.push(row);
    grouped.set(orderNumber, list);
  }
  return grouped;
}

function resolveSource(externalDistributorId: number | null): SourceEnum {
  return externalDistributorId != null ? SourceEnum.EXTERNAL : SourceEnum.DIRECT;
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

  const bookingTotal = parseCsvDecimal(rows[0]!['Total Amount (Booking) (Booking)']);
  const paymentTotal = parseCsvDecimal(
    rows[0]!['Total Payment Amount (Base) (Booking) (Booking)'],
  );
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

// ─── Resolvers ────────────────────────────────────────────────────────────────

async function loadProducts(organizationId: number): Promise<Map<string, ProductCacheEntry>> {
  const products = await prisma.product.findMany({
    where: { organization_id: organizationId, is_deleted: false },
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
  if (exact) return exact;

  for (const [key, product] of cache.entries()) {
    if (key.includes(normalized) || normalized.includes(key)) return product;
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

  if (!dbMatch) return null;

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
  if (cache.has(cacheKey)) return cache.get(cacheKey) ?? null;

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
        start_datetime: { gte: windowStart, lte: windowEnd },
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
  if (cached) return cached;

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
    if (match) break;
  }

  const fallback = match ?? classes[0];
  if (!fallback) throw new Error('No ticket class found for organization');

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
  if (cached) return cached;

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
    if (match) break;
  }

  const fallback = match ?? types[0];
  if (!fallback) throw new Error('No ticket type found for organization');

  cache.set(key, fallback);
  return fallback;
}

/**
 * Derives the zone name from the CSV Section column.
 * e.g. "STALLS GOLD" → "STALLS", "GOLD CIRCLE" → "GOLD", "STALLS" → "STALLS"
 */
function sectionToZoneName(section: string | null | undefined): string | null {
  const raw = section?.trim();
  if (!raw) return null;
  const parts = raw.split(/\s+/);
  if (parts.length <= 1) return raw.toUpperCase();
  return parts.slice(0, -1).join(' ').toUpperCase();
}

async function resolveLayoutSeat(
  scheduleId: number,
  seatRaw: string,
  cache: Map<string, LayoutSeatResolution | null>,
  sectionRaw?: string | null,
): Promise<LayoutSeatResolution | null> {
  if (!hasAssignedSeat(seatRaw)) return null;

  const seat = parseLegacySeatForReservationItem(seatRaw);
  const zoneName = sectionToZoneName(sectionRaw);
  const cacheKey = `${scheduleId}:${seat.seat_row_name}:${seat.seat_number}:${zoneName ?? ''}`;
  if (cache.has(cacheKey)) return cache.get(cacheKey) ?? null;

  const eventConfig = await prisma.event_config.findFirst({
    where: {
      schedule_id: scheduleId,
      is_deleted: false,
      is_active: true,
      is_seat_booking_enabled: true,
    },
    select: { layout: { select: { id: true, chart_id: true } } },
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
      status: { not: 'HIDDEN' },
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
    if (layoutSeat.schedule_id == null) seatById.set(layoutSeat.seat_id, layoutSeat);
  }
  for (const layoutSeat of layoutSeats) {
    if (layoutSeat.schedule_id === scheduleId) seatById.set(layoutSeat.seat_id, layoutSeat);
  }

  const targetRow = seat.seat_row_name.toUpperCase();
  const targetNumber = seat.seat_number;

  const rowMatches = Array.from(seatById.values()).filter((layoutSeat) => {
    const parsed = parseSeatNameToRowNumber(layoutSeat.name);
    if (parsed) return parsed.row === targetRow && parsed.number === targetNumber;
    if (layoutSeat.row != null && layoutSeat.col != null) {
      return (
        String(layoutSeat.row).toUpperCase() === targetRow &&
        String(layoutSeat.col) === targetNumber
      );
    }
    return false;
  });

  // If we have a zone name from the Section column, prefer the seat whose zone_name
  // matches. Fall back to the first row match if none match the zone.
  let match = rowMatches[0] ?? null;
  if (zoneName && rowMatches.length > 1) {
    const zoneMatch = rowMatches.find(
      (s) => s.zone_name?.toUpperCase() === zoneName,
    );
    if (zoneMatch) match = zoneMatch;
  } else if (zoneName && rowMatches.length === 1) {
    // Single match — still verify zone for warning purposes (handled by caller).
    match = rowMatches[0] ?? null;
  }

  if (!match) {
    cache.set(cacheKey, null);
    return null;
  }

  const parsed = parseSeatNameToRowNumber(match.name);
  const row = parsed?.row ?? targetRow;
  const number = parsed?.number ?? targetNumber;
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
  if (cached) return cached;

  const eventPricings = await prisma.event_pricing.findMany({
    where: {
      product_id: productId,
      is_deleted: false,
      is_active: true,
      eventPricingSchedules: {
        some: { schedule_id: scheduleId, is_deleted: false, is_active: true },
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
    if (pricingMatch) break;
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

type SaleChannelCacheEntry = { id: number; name: string; code: string };

async function resolveSaleChannelByCode(
  code: 'POS' | 'THIRD_PARTY',
  cache: Map<string, SaleChannelCacheEntry | null>,
): Promise<SaleChannelCacheEntry | null> {
  const key = normalizeLookupKey(code);
  if (cache.has(key)) return cache.get(key) ?? null;

  const channel = await prisma.sale_channel.findFirst({
    where: { is_deleted: false, code },
    select: { id: true, name: true, code: true },
  });

  cache.set(key, channel);
  return channel;
}

async function resolveDistributorName(
  distributorId: number | null,
  cache: Map<number, string | null>,
): Promise<string | null> {
  if (distributorId == null) return null;
  if (cache.has(distributorId)) return cache.get(distributorId) ?? null;

  const distributor = await prisma.distributor.findFirst({
    where: { id: distributorId, is_deleted: false },
    select: { name: true },
  });

  const name = distributor?.name ?? null;
  cache.set(distributorId, name);
  return name;
}

// ─── Order import ────────────────────────────────────────────────────────────

async function importOrder(
  orderNumber: string,
  rows: CsvRow[],
  ctx: MigrationContext,
): Promise<{ inserted: number; updated: number; skipped: number }> {
  if (!rows.length) return { inserted: 0, updated: 0, skipped: 0 };

  const firstRow = rows[0]!;
  const customer = buildCustomerFields(firstRow);
  const totals = aggregateOrderTotals(rows);
  const bookingDate = parseCsvDate(firstRow['Created On']) ?? new Date();
  const paymentDate =
    parseCsvDate(firstRow['Fulfillment Date (Booking) (Booking)']) ?? bookingDate;
  const externalDistributorId = parseCsvExternalDistributorId(firstRow);
  const saleChannelCode = saleChannelCodeFromDistributorId(externalDistributorId);
  const saleChannel = await resolveSaleChannelByCode(saleChannelCode, ctx.saleChannelCache);
  const source = resolveSource(externalDistributorId);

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
      external_distributor_id: externalDistributorId,
      sale_channel_id: saleChannel?.id ?? null,
      is_active: true,
      is_deleted: false,
      email_sent: true,
    };

    if (reservation) {
      await tx.reservation.update({ where: { id: reservation.id }, data: reservationData });
    } else {
      reservation = await tx.reservation.create({
        data: { id: generateUuidV7(), ...reservationData },
        select: { id: true },
      });
    }

    let transaction = await tx.transaction_master.findFirst({
      where: { reservation_id: reservation.id, is_deleted: false },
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
      const layoutSeat = hasAssignedSeat(seatLabel)
        ? await resolveLayoutSeat(scheduleId, seatLabel, ctx.layoutSeatCache, row['Section'])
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

      const rowDistributorId = parseCsvExternalDistributorId(row);
      const rowSaleChannelCode = saleChannelCodeFromDistributorId(rowDistributorId);
      const rowSaleChannel = await resolveSaleChannelByCode(rowSaleChannelCode, ctx.saleChannelCache);
      const rowDistributorName = await resolveDistributorName(rowDistributorId, ctx.distributorCache);
      const partnerName = row['Partner (Booking) (Booking)']?.trim() || null;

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
        sale_channel_id: rowSaleChannel?.id ?? null,
        sale_channel_name: rowSaleChannel?.name ?? null,
        sale_channel_code: rowSaleChannel?.code ?? rowSaleChannelCode,
        external_distributor_id: rowDistributorId,
        external_distributor_name: rowDistributorName ?? partnerName,
      });

      const existingBooking = await tx.booking_record.findFirst({
        where: {
          OR: [
            { internal_barcode: bookingPayload.internal_barcode },
            legacyTicketId
              ? {
                order_number: orderNumber,
                meta: { path: '$.legacy_ticket_id', equals: legacyTicketId },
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
        seat_name: layoutSeat ? `${layoutSeat.seat_row_name}:` : bookingPayload.seat_name,
        seat_number: layoutSeat?.seat_number ?? bookingPayload.seat_number,
        zone_name: layoutSeat?.zone_name ?? bookingPayload.zone_name,
      };

      if (existingBooking) {
        await tx.booking_record.update({ where: { id: existingBooking.id }, data: bookingData as any });
        updated += 1;
      } else {
        await tx.booking_record.create({ data: bookingData as any });
        inserted += 1;
      }
    }
  });

  return { inserted, updated, skipped };
}

// ─── Public API ──────────────────────────────────────────────────────────────

export async function runBookingImport(options: ImportOptions): Promise<ImportResult> {
  const { csvContent, organizationId, scheduleId, dryRun = false, limit } = options;

  let rows = parseBookingCsvContent(csvContent);
  if (limit) rows = rows.slice(0, limit);

  const grouped = groupRowsByOrder(rows);
  if (!grouped.size) {
    return { orders: 0, inserted: 0, updated: 0, skipped: 0, errors: [] };
  }

  const organization = organizationId
    ? await prisma.organization.findUnique({ where: { id: organizationId } })
    : await prisma.organization.findFirst();

  if (!organization) {
    throw new Error('No organization found. Pass organizationId or seed the database first.');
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

  if (!user) throw new Error('No active user found to attach migrated transactions.');
  if (!paymentMode) throw new Error('No active payment mode found to attach migrated transactions.');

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
    distributorCache: new Map(),
    scheduleCache: new Map(),
    layoutSeatCache: new Map(),
    pricingCache: new Map(),
    dryRun,
  };

  // Delete existing bookings for the schedule before re-importing
  if (!dryRun && scheduleId) {
    await deleteScheduleBookings(scheduleId);
  }

  let inserted = 0;
  let updated = 0;
  let skipped = 0;
  const errors: { orderNumber: string; message: string }[] = [];

  for (const [orderNumber, orderRows] of grouped.entries()) {
    try {
      const result = await importOrder(orderNumber, orderRows, ctx);
      inserted += result.inserted;
      updated += result.updated;
      skipped += result.skipped;
    } catch (err: unknown) {
      skipped += orderRows.length;
      const message = err instanceof Error ? err.message : String(err);
      errors.push({ orderNumber, message });
    }
  }

  return { orders: grouped.size, inserted, updated, skipped, errors };
}

// ─── Pre-import cleanup ───────────────────────────────────────────────────────

export async function deleteScheduleBookings(scheduleId: number): Promise<{
  bookingRecords: number;
  reservationItems: number;
  transactions: number;
  reservations: number;
}> {
  return prisma.$transaction(
    async (tx) => {
      // Collect reservation_items for this schedule
      const items = await tx.reservation_item.findMany({
        where: { schedule_id: scheduleId },
        select: { id: true, reservation_id: true },
      });

      const reservationItemIds = items.map((i) => i.id);
      const reservationIds = [...new Set(items.map((i) => i.reservation_id))];

      if (reservationItemIds.length === 0) {
        return { bookingRecords: 0, reservationItems: 0, transactions: 0, reservations: 0 };
      }

      // ── Leaf records that reference reservation_item ──────────────────────
      await tx.reservation_item_tax.deleteMany({
        where: { reservation_item_id: { in: reservationItemIds } },
      });
      await tx.reservation_item_addons.deleteMany({
        where: { reservation_item_id: { in: reservationItemIds } },
      });
      await tx.refund_transaction.deleteMany({
        where: { reservation_item_id: { in: reservationItemIds } },
      });

      // ── booking_record ────────────────────────────────────────────────────
      const deletedBookings = await tx.booking_record.deleteMany({
        where: {
          OR: [
            { reservation_item_id: { in: reservationItemIds } },
            { schedule_id: scheduleId },
          ],
        },
      });

      // ── reservation_item ──────────────────────────────────────────────────
      const deletedItems = await tx.reservation_item.deleteMany({
        where: { schedule_id: scheduleId },
      });

      // ── Per-reservation cleanup (only if no items remain) ─────────────────
      let deletedTxCount = 0;
      let deletedResCount = 0;

      for (const reservationId of reservationIds) {
        const remaining = await tx.reservation_item.count({
          where: { reservation_id: reservationId },
        });
        if (remaining > 0) continue;

        // Collect transaction ids for this reservation
        const transactions = await tx.transaction_master.findMany({
          where: { reservation_id: reservationId },
          select: { id: true },
        });
        const txIds = transactions.map((t) => t.id);

        // offers_log → reservation
        await tx.offers_log.deleteMany({ where: { reservation_id: reservationId } });

        // cash_card_log → reservation (optional FK)
        await tx.cash_card_transaction.deleteMany({ where: { reservation_id: reservationId } });

        if (txIds.length > 0) {
          // payment_gateway_log → transaction_master (direct FK)
          await tx.payment_gateway_log.deleteMany({ where: { transaction_id: { in: txIds } } });
          // ticket → transaction_master
          await tx.ticket.deleteMany({ where: { transaction_id: { in: txIds } } });
          // loyalty_point_ledger → transaction_master (optional FK)
          await tx.loyalty_point_ledger.deleteMany({ where: { transaction_id: { in: txIds } } });
          // transaction_payment → transaction_master
          await tx.transaction_payment.deleteMany({ where: { transaction_id: { in: txIds } } });
        }

        const deletedTx = await tx.transaction_master.deleteMany({
          where: { reservation_id: reservationId },
        });
        deletedTxCount += deletedTx.count;

        const deletedRes = await tx.reservation.deleteMany({
          where: { id: reservationId },
        });
        deletedResCount += deletedRes.count;
      }

      return {
        bookingRecords: deletedBookings.count,
        reservationItems: deletedItems.count,
        transactions: deletedTxCount,
        reservations: deletedResCount,
      };
    },
    { timeout: 60000 },
  );
}

// ─── Product / Schedule lookups for the UI ───────────────────────────────────

export type ProductOption = {
  id: number;
  name: string;
  sku: string | null;
};

export type ScheduleOption = {
  id: number;
  name: string;
  start_datetime: string;
};

export async function listImportProducts(): Promise<ProductOption[]> {
  const products = await prisma.product.findMany({
    where: { is_deleted: false, product_type: 'EVENT' },
    select: { id: true, name: true, sku: true },
    orderBy: { name: 'asc' },
  });
  return products;
}

export async function listImportSchedules(productId: number): Promise<ScheduleOption[]> {
  const schedules = await prisma.schedule.findMany({
    where: { product_id: productId, is_deleted: false },
    select: { id: true, name: true, start_datetime: true },
    orderBy: { start_datetime: 'desc' },
  });
  return schedules.map((s) => ({
    id: s.id,
    name: s.name ?? `Schedule ${s.id}`,
    start_datetime: s.start_datetime?.toISOString() ?? '',
  }));
}

// ─── CSV Verification (dry-run with per-row detail) ──────────────────────────

export type VerifyRowResult = {
  orderNumber: string;
  rowIndex: number;
  seat: string;
  resolvedSeat: string | null;   // e.g. "A12" as resolved from layout
  zone: string | null;           // zone_name from the layout seat
  seatClass: string | null;      // ticket_class name resolved for this row
  product: string;
  status: 'ok' | 'warning' | 'error';
  issues: string[];
};

export type VerifyResult = {
  totalOrders: number;
  totalRows: number;
  okRows: number;
  warnRows: number;
  errorRows: number;
  rows: VerifyRowResult[];
};

export async function verifyBookingCsv(options: ImportOptions): Promise<VerifyResult> {
  const { csvContent, organizationId, limit } = options;

  let rows = parseBookingCsvContent(csvContent);
  if (limit) rows = rows.slice(0, limit);

  const grouped = groupRowsByOrder(rows);

  const organization = organizationId
    ? await prisma.organization.findUnique({ where: { id: organizationId } })
    : await prisma.organization.findFirst();

  if (!organization) {
    throw new Error('No organization found.');
  }

  const productCache = await loadProducts(organization.id);
  const scheduleCache = new Map<string, number | null>();
  const layoutSeatCache = new Map<string, LayoutSeatResolution | null>();
  const ticketClassCache = new Map<string, { id: number; name: string }>();
  const ticketTypeCache = new Map<string, { id: number; name: string }>();
  const pricingCache = new Map<string, ResolvedTicketPricing>();

  type RowStatus = 'ok' | 'warning' | 'error';
  const bump = (cur: RowStatus, next: RowStatus): RowStatus =>
    cur === 'error' || next === 'error' ? 'error' : next;

  const results: VerifyRowResult[] = [];
  let rowIndex = 0;

  for (const [orderNumber, orderRows] of grouped.entries()) {
    for (const row of orderRows) {
      const issues: string[] = [];
      const productName = row['Product']?.trim() ?? '';
      const seat = row['Seat']?.trim() ?? '';
      let rowStatus: RowStatus = 'ok';
      let resolvedSeat: string | null = null;
      let zone: string | null = null;
      let seatClass: string | null = null;

      const product = await resolveProduct(productCache, productName).catch(() => null);
      if (!product) {
        issues.push(`Product not found: "${productName}"`);
        rowStatus = bump(rowStatus, 'error');
      } else {
        const startDate = parseCsvDate(row['Start Date']);
        const scheduleId = await resolveScheduleId(product.id, startDate, scheduleCache).catch(() => null);
        if (!scheduleId) {
          issues.push(`No schedule found for "${productName}" on ${row['Start Date'] ?? 'any date'}`);
          rowStatus = bump(rowStatus, 'warning');
        } else {
          if (hasAssignedSeat(seat)) {
            const layoutSeat = await resolveLayoutSeat(scheduleId, seat, layoutSeatCache, row['Section']).catch(() => null);
            if (!layoutSeat) {
              issues.push(`Seat not found in layout: "${seat}"`);
              rowStatus = bump(rowStatus, 'warning');
            } else {
              resolvedSeat = `${layoutSeat.seat_row_name}${layoutSeat.seat_number}`;
              zone = layoutSeat.zone_name ?? null;
              const expectedZone = sectionToZoneName(row['Section']);
              if (
                expectedZone &&
                zone &&
                zone.toUpperCase() !== expectedZone.toUpperCase()
              ) {
                issues.push(
                  `Zone mismatch: CSV section implies zone "${expectedZone}" but seat is in "${zone}" — please correct the zone name`,
                );
                rowStatus = bump(rowStatus, 'error');
              }
            }
          }

          const pricing = await resolveTicketPricing(
            organization.id, product.id, scheduleId, row, null,
            ticketClassCache, ticketTypeCache, pricingCache,
          ).catch((err: unknown) => {
            issues.push(`Pricing error: ${err instanceof Error ? err.message : String(err)}`);
            rowStatus = bump(rowStatus, 'error');
            return null;
          });

          if (!pricing) {
            if (!issues.some((i) => i.startsWith('Pricing'))) {
              issues.push('Could not resolve ticket class / pricing');
              rowStatus = bump(rowStatus, 'warning');
            }
          } else {
            seatClass = pricing.ticket_class_name ?? null;
          }
        }
      }

      results.push({ orderNumber, rowIndex, seat, resolvedSeat, zone, seatClass, product: productName, status: rowStatus, issues });
      rowIndex += 1;
    }
  }

  return {
    totalOrders: grouped.size,
    totalRows: results.length,
    okRows: results.filter((r) => r.status === 'ok').length,
    warnRows: results.filter((r) => r.status === 'warning').length,
    errorRows: results.filter((r) => r.status === 'error').length,
    rows: results,
  };
}
