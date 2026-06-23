import { prisma } from '@/config/prisma';
import {
  logPosBookingCreated,
  logPosBookingFailed,
  logPosBookingRecordsCreated,
  logPosBookingRecordsFailed,
  logPosBookingStarted,
  logPosCashPaymentCompleted,
  logPosPaymentRefund,
  logPosPaymentRefundFailed,
  resolvePosBookingChannel,
} from './booking.logging';
import {
  Prisma,
  course_schedule_transaction_status,
  event_seat_status,
  CashCardTransactionStatus,
  CashCardTransactionType,
  payment_status,
  product_type,
  product_status,
  reservation_item_seat_status,
  reservation_seat_zone_type,
  reservation_status,
  schedule_Status,
  schedule_type,
  TaxType,
  VenueType,
  EventPricingCompTicket,
  email_resend_reason,
  addon_type,
} from '@prisma/client';
import { generateUuidV7 } from '@/utils/entity-id';
import { AuthenticatedRequest } from '@/middleware/authmiddleware';
import {
  CreateTransactionPayload,
  PostCheckoutAddonLine,
  RegisterSplitPaymentPayload,
  UpsertReservationPayload,
  UpsertReservationOptions,
} from './booking.types';
import {
  bookingUpsertApplyVoucher,
  bookingUpsertRemoveVoucher,
  buildVoucherDiscountSummaryForReservation,
} from './booking-upsert-voucher';
import { getPaginationOptions } from '@/utils/pagination';
import { formatDate } from '@/utils/commonFunctions';
import { verifyPosSupervisorCredentials } from '@/utils/posSupervisorAuth';
import { AppError } from '@/middleware/errorHandler';
import { CashCardService } from '@/modules/v1/cashcard/cashcard.service';
import { assertGiftCardNotExpired } from '@/utils/gift-card.helper';
import {
  resolveScheduleAccess,
  scheduleUsesSaleChannelOverrides,
} from '@/modules/v1/external-new/utils/schedule-sale-channel-access';
import {
  getCourierAddonRow,
  resolveShowCourierAddonForReservationItems,
} from '@/modules/v1/external-new/booking/courier-addon.helper';
import moment from 'moment';
import { sendBookingConfirmedEmail } from '@/utils/booking-email';
import { generateTicketPdf } from '@/utils/generateTicketPdf';
import { generateReceiptPdf } from '@/utils/generateReceiptPdf';
// import crypto from 'crypto';

const strSeat = (v: unknown) => (v == null ? '' : String(v).trim());

function seatGridFallbackNumber(raw: unknown): string {
  const n = Number(raw);
  if (!Number.isFinite(n) || n <= 0) return '';
  return String(n);
}

function parseSeatLabelToRowAndNumber(
  rawLabelInput: string,
  fallback?: { rowRaw?: unknown; colRaw?: unknown },
): { seat_row_name: string; seat_number: string } {
  const rawLabel = strSeat(rawLabelInput);
  const normalizedLabel = rawLabel.replace(/^([A-Za-z]+)[\s_:-]+(\d+)$/i, '$1$2').trim();
  const m = normalizedLabel.match(/^([A-Za-z]+)(\d+)$/i);
  if (m?.[1] && m?.[2]) {
    return {
      seat_row_name: String(m[1]).toUpperCase(),
      seat_number: String(m[2]),
    };
  }

  const rowNumRaw = fallback?.rowRaw;
  const colNumRaw = fallback?.colRaw;
  return {
    seat_row_name: strSeat(rowNumRaw) || seatGridFallbackNumber(rowNumRaw),
    seat_number: strSeat(colNumRaw) || seatGridFallbackNumber(colNumRaw) || rawLabel,
  };
}

const RESERVATION_ALLOWED_PRODUCT_STATUSES: product_status[] = [
  product_status.PUBLISHED,
  product_status.OPEN_TO_SALE,
  product_status.PRIVATE,
];

function assertProductAvailableForReservation(
  product: { status: product_status } | null,
  productName: String,
): void {
  if (!product) {
    throw new AppError(`Product ${productName} was not found`, 404);
  }
  if (!RESERVATION_ALLOWED_PRODUCT_STATUSES.includes(product.status)) {
    throw new AppError(`Product ${productName} is not published or open to sale`, 400);
  }
}

function assertReservationLineProductsSalable(
  items: Array<{
    linked_product_id: number | null;
    private_session_display_name: string | null;
    product: { status: product_status; name: string } | null;
    linked_product: { status: product_status; name: string } | null;
  }>,
): void {
  const validatedLinkedProductIds = new Set<number>();

  for (const item of items) {
    const displayName =
      item.private_session_display_name?.trim() || item.product?.name || 'Product';

    assertProductAvailableForReservation(item.product, displayName);

    const linkedProductId = toPositiveNumberOrNull(item.linked_product_id);
    if (linkedProductId == null || validatedLinkedProductIds.has(linkedProductId)) {
      continue;
    }
    validatedLinkedProductIds.add(linkedProductId);
    assertProductAvailableForReservation(
      item.linked_product,
      item.linked_product?.name ?? displayName,
    );
  }
}

/** EVENT capacity / no seat map lines use `ga:*` slot keys — not layout seats. */
function isGaEventSeatSlotKey(slotKey: unknown): boolean {
  return strSeat(slotKey).startsWith('ga:');
}

/** True when payload/DB row represents a mapped layout seat (not GA capacity). */
function isPhysicalEventSeatPayload(seat: any): boolean {
  if (seat == null || typeof seat !== 'object') return false;
  if (isGaEventSeatSlotKey(seat.__seat_slot_key ?? seat.seat_slot_key)) return false;
  const layoutId = strSeat(
    seat.layout_seat_id ?? seat.sl_meta_data?.id ?? seat.seat_id ?? seat.seatId,
  );
  return layoutId !== '';
}

function generateOrderNumber(): string {
  const letters = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
  const numbers = '0123456789';

  // Create 6 random letters
  const chars = Array.from(
    { length: 6 },
    () => letters[Math.floor(Math.random() * letters.length)],
  );

  // Create 4 random numbers
  chars.push(
    ...Array.from({ length: 4 }, () => numbers[Math.floor(Math.random() * numbers.length)]),
  );

  // Shuffle randomly
  for (let i = chars.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [chars[i], chars[j]] = [chars[j], chars[i]];
  }

  return chars.join('');
}

/** `reservation.customer_id` is a UUID string; coerce legacy numeric `det_customer_id` when needed. */
async function resolveReservationCustomerId(
  tx: Prisma.TransactionClient,
  customerId: unknown,
): Promise<string | null> {
  if (customerId == null || customerId === '') return null;

  if (typeof customerId === 'number') {
    if (!Number.isFinite(customerId) || customerId <= 0) return null;
    const byDet = await tx.customer.findFirst({
      where: { det_customer_id: customerId, is_deleted: false, is_active: true },
      select: { id: true },
    });
    return byDet?.id ?? null;
  }

  const raw = String(customerId).trim();
  if (!raw) return null;

  const byId = await tx.customer.findFirst({
    where: { id: raw, is_deleted: false, is_active: true },
    select: { id: true },
  });
  if (byId) return byId.id;

  if (/^\d+$/.test(raw)) {
    const numeric = Number(raw);
    if (Number.isFinite(numeric) && numeric > 0) {
      const byDet = await tx.customer.findFirst({
        where: { det_customer_id: numeric, is_deleted: false, is_active: true },
        select: { id: true },
      });
      return byDet?.id ?? null;
    }
  }

  return null;
}

/** Addon id that skips product linkage and schedule stock checks (e.g. courier). */
const BYPASS_PRODUCT_ADDON_VALIDATION_ID = 99;

function isBypassProductAddonValidation(addonId: number): boolean {
  return addonId === BYPASS_PRODUCT_ADDON_VALIDATION_ID;
}

type SaveReservationItemAddonInput = {
  reservation_id: string;
  reservation_item_id: number;
  addon_id: number;
  product_id: number;
  unit_price: number;
  quantity: number;
  total_price: number;
  payment_status?: payment_status;
};

/** Paid add-ons count as sold stock for other reservations. */
const ADDON_SOLD_QUANTITY_STATUSES: payment_status[] = [payment_status.PAID];

/** Paid + unpaid pending add-ons on the same reservation (totals / same-cart stock). */
const ADDON_CART_QUANTITY_STATUSES: payment_status[] = [
  payment_status.PAID,
  payment_status.INITIATED,
];

async function softDeleteAddonsForReservationItemWhere(
  tx: Prisma.TransactionClient,
  where: Prisma.reservation_itemWhereInput,
): Promise<void> {
  const lineIds = (
    await tx.reservation_item.findMany({
      where,
      select: { id: true },
    })
  ).map(row => row.id);
  if (!lineIds.length) {
    return;
  }
  await tx.reservation_item_addons.updateMany({
    where: { reservation_item_id: { in: lineIds }, is_deleted: false },
    data: { is_deleted: true, is_active: false },
  });
}

async function saveReservationItemAddon(
  tx: Prisma.TransactionClient,
  input: SaveReservationItemAddonInput,
): Promise<void> {
  const rowPaymentStatus = input.payment_status ?? payment_status.INITIATED;
  const existing = await tx.reservation_item_addons.findFirst({
    where: {
      reservation_item_id: input.reservation_item_id,
      addon_id: input.addon_id,
      payment_status: rowPaymentStatus,
      is_deleted: false,
    },
    orderBy: { id: 'asc' },
    select: { id: true },
  });

  if (existing) {
    await tx.reservation_item_addons.update({
      where: { id: existing.id },
      data: {
        reservation_id: input.reservation_id,
        unit_price: input.unit_price,
        quantity: input.quantity,
        total_price: input.total_price,
        payment_status: rowPaymentStatus,
        is_deleted: false,
        is_active: true,
      },
    });
    return;
  }

  await tx.reservation_item_addons.create({
    data: {
      addon_barcode: generateUuidV7(),
      reservation_id: input.reservation_id,
      reservation_item_id: input.reservation_item_id,
      addon_id: input.addon_id,
      unit_price: input.unit_price,
      quantity: input.quantity,
      total_price: input.total_price,
      product_id: input.product_id,
      payment_status: rowPaymentStatus,
    },
  });
}

async function syncReservationItemAddonUnitRows(
  tx: Prisma.TransactionClient,
  input: {
    reservation_id: string;
    reservation_item_id: number;
    addon_id: number;
    product_id: number;
    unit_price: number;
    rowCount: number;
  },
): Promise<void> {
  const rowCount = Math.max(0, Math.floor(input.rowCount));
  const unitPrice = input.unit_price;

  const existing = await tx.reservation_item_addons.findMany({
    where: {
      reservation_item_id: input.reservation_item_id,
      addon_id: input.addon_id,
      payment_status: payment_status.INITIATED,
      is_deleted: false,
    },
    orderBy: { id: 'asc' },
    select: { id: true },
  });

  for (let i = 0; i < rowCount; i++) {
    const row = existing[i];
    if (row) {
      await tx.reservation_item_addons.update({
        where: { id: row.id },
        data: {
          reservation_id: input.reservation_id,
          unit_price: unitPrice,
          quantity: 1,
          total_price: unitPrice,
          payment_status: payment_status.INITIATED,
          is_deleted: false,
          is_active: true,
        },
      });
      continue;
    }

    await tx.reservation_item_addons.create({
      data: {
        addon_barcode: generateUuidV7(),
        reservation_id: input.reservation_id,
        reservation_item_id: input.reservation_item_id,
        addon_id: input.addon_id,
        unit_price: unitPrice,
        quantity: 1,
        total_price: unitPrice,
        product_id: input.product_id,
        payment_status: payment_status.INITIATED,
      },
    });
  }

  const extraRowIds = existing.slice(rowCount).map(row => row.id);
  if (extraRowIds.length > 0) {
    await tx.reservation_item_addons.updateMany({
      where: { id: { in: extraRowIds } },
      data: { is_deleted: true, is_active: false },
    });
  }
}

type EventSeatLineForCheckout = {
  schedule_id: number;
  seat_row_name: string;
  seat_number: string;
  seat_chart_id: string | null;
  zone_id: string | null;
  layout_seat_id: string | null;
};

type ReservationSeatListDetail = {
  seat_number: string;
  class_name: string;
  zone_name: string | null;
};

function formatReservationSeatLabel(rowName: string, seatNum: string): string {
  const row = strSeat(rowName);
  const num = strSeat(seatNum);
  if (row && num) return `${row}${num}`;
  return row || num || '';
}

function eventSeatMatchesTicketClass(seat: any, ticketClassId: number): boolean {
  const raw =
    seat?.seat_class_id ??
    seat?.ticket_class_id ??
    seat?.screen_seat_type_id ??
    seat?.pos_hold_ticket_class_id ??
    seat?.category;
  if (raw == null || raw === '') return false;
  return Number(raw) === Number(ticketClassId);
}

function toPositiveNumberOrNull(value: unknown): number | null {
  const n = Number(value);
  return Number.isFinite(n) && n > 0 ? n : null;
}

function eventSeatMatchesReservationItem(
  seat: any,
  item: {
    schedule_id?: number | null;
    product_id?: number | null;
    ticket_class?: { id?: number | null };
  },
): boolean {
  const ticketClassId = toPositiveNumberOrNull(item?.ticket_class?.id);
  if (!ticketClassId || !eventSeatMatchesTicketClass(seat, ticketClassId)) {
    return false;
  }

  const itemScheduleId = toPositiveNumberOrNull(item?.schedule_id);
  const seatScheduleId = toPositiveNumberOrNull(
    seat?.schedule_id ?? seat?.scheduleId ?? seat?.pos_hold_schedule_id,
  );
  // Strict: if reservation item has schedule, seat must carry and match it.
  if (itemScheduleId && seatScheduleId !== itemScheduleId) {
    return false;
  }

  const itemProductId = toPositiveNumberOrNull(item?.product_id);
  const seatProductId = toPositiveNumberOrNull(
    seat?.product_id ?? seat?.productId ?? seat?.event_product_id ?? seat?.pos_hold_product_id,
  );
  // Strict: if reservation item has product, seat must carry and match it.
  if (itemProductId && seatProductId !== itemProductId) {
    return false;
  }

  return true;
}

function ticketClassIdFromSwapSeat(seat: any): number {
  const raw =
    seat?.seat_class_id ?? seat?.ticket_class_id ?? seat?.screen_seat_type_id ?? seat?.category;
  const n = Number(raw);
  if (!Number.isFinite(n) || n <= 0) {
    throw new AppError('Selected seat is missing a ticket class', 400);
  }
  return n;
}

function roundMoney(n: number): number {
  return Math.round(n * 100) / 100;
}

function isPosSplitPaymentMeta(meta: unknown): boolean {
  if (!meta || typeof meta !== 'object' || Array.isArray(meta)) {
    return false;
  }
  return (meta as Record<string, unknown>)['pos_split_payment'] === true;
}

function isPosPostCheckoutAddonMeta(meta: unknown): boolean {
  if (!meta || typeof meta !== 'object' || Array.isArray(meta)) return false;
  return (meta as Record<string, unknown>)['pos_post_checkout_addon'] === true;
}

function isPosSplitFinalizeMeta(meta: unknown): boolean {
  if (!meta || typeof meta !== 'object' || Array.isArray(meta)) {
    return false;
  }
  return (meta as Record<string, unknown>)['pos_split_finalize'] === true;
}

function sumPosSplitChildAmountsFromRows(
  rows: Array<{ grand_total: unknown; meta: unknown }>,
): number {
  let sum = 0;
  for (const r of rows) {
    if (isPosSplitFinalizeMeta(r.meta)) continue;
    if (isPosSplitPaymentMeta(r.meta)) {
      sum += Number(r.grand_total ?? 0);
    }
  }
  return roundMoney(sum);
}

/** Parsed from `offers_log.metadata.bank_offer_checkout` (set when a BANK_OFFER voucher is applied). */
function parseBankOfferCheckoutMeta(metadata: unknown): {
  bank_id: number | null;
  bank_name: string | null;
  card_network_id: number | null;
  card_network_name: string | null;
  bin_range_id: number | null;
  bin_range_name: string | null;
  bin_range_start: string | null;
  bin_range_end: string | null;
} | null {
  if (!metadata || typeof metadata !== 'object' || Array.isArray(metadata)) {
    return null;
  }
  const raw = (metadata as { bank_offer_checkout?: unknown }).bank_offer_checkout;
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return null;
  }
  const o = raw as Record<string, unknown>;
  return {
    bank_id: typeof o['bank_id'] === 'number' ? o['bank_id'] : null,
    bank_name: typeof o['bank_name'] === 'string' ? o['bank_name'] : null,
    card_network_id: typeof o['card_network_id'] === 'number' ? o['card_network_id'] : null,
    card_network_name: typeof o['card_network_name'] === 'string' ? o['card_network_name'] : null,
    bin_range_id: typeof o['bin_range_id'] === 'number' ? o['bin_range_id'] : null,
    bin_range_name: typeof o['bin_range_name'] === 'string' ? o['bin_range_name'] : null,
    bin_range_start: typeof o['bin_range_start'] === 'string' ? o['bin_range_start'] : null,
    bin_range_end: typeof o['bin_range_end'] === 'string' ? o['bin_range_end'] : null,
  };
}

/**
 * Paid event seat swaps: same or higher unit price only (upgrade / lateral); no downgrade.
 * Uses cent rounding so API checks match DB trigger on `reservation_item`.
 */
function assertEventSeatSwapNotDowngrade(oldUnitPrice: number, newUnitPrice: number): void {
  const oldR = roundMoney(Number(oldUnitPrice));
  const newR = roundMoney(Number(newUnitPrice));
  if (!Number.isFinite(oldR) || !Number.isFinite(newR)) {
    throw new AppError('Invalid seat prices for swap', 400);
  }
  if (newR < oldR) {
    throw new AppError(
      'Seat swap not allowed: the new seat is cheaper than your current seat. Upgrades only — choose a same or higher priced seat.',
      400,
    );
  }
}

function buildEventSeatSlotKey(seat: any, chartFallback: string): string {
  const rowNumRaw = seat?.sl_row_num ?? seat?.row ?? seat?.seat_row;
  const colNumRaw = seat?.sl_col_num ?? seat?.col;
  const parsed = parseSeatLabelToRowAndNumber(
    strSeat(seat?.sl_seat_name ?? seat?.seat_number ?? seat?.label),
    { rowRaw: rowNumRaw, colRaw: colNumRaw },
  );
  const seat_row = parsed.seat_row_name;
  const seat_number = parsed.seat_number;
  const seat_chart_id = strSeat(seat?.seat_chart_id ?? seat?.chart_id) || chartFallback || '';
  const zone_id = strSeat(seat?.zone_id ?? seat?.zoneId);
  const layout_seat_id = strSeat(
    seat?.sl_meta_data?.id ??
    seat?.sl_meta_data?.seatId ??
    seat?.meta?.id ??
    seat?.id ??
    seat?.seat_uid ??
    seat?.seatUid,
  );
  // Prefer layout seat id when available (most stable across editor edits).
  return layout_seat_id
    ? `${seat_chart_id}|${zone_id}|${seat_row}|${seat_number}|${layout_seat_id}`
    : `${seat_chart_id}|${zone_id}|${seat_row}|${seat_number}`;
}

function parseEventSeatSlotKey(slotKey: string): {
  seat_chart_id: string | null;
  zone_id: string | null;
  seat_row_name: string;
  seat_number: string;
  layout_seat_id: string | null;
} | null {
  const raw = strSeat(slotKey);
  if (!raw) return null;
  const parts = raw.split('|');
  if (parts.length < 4) return null;
  const [chart, zone, row, seatNum, layoutId] = parts;
  return {
    seat_chart_id: strSeat(chart) || null,
    zone_id: strSeat(zone) || null,
    seat_row_name: strSeat(row),
    seat_number: strSeat(seatNum),
    layout_seat_id: strSeat(layoutId) || null,
  };
}

/** No seat map: client sends `{ swap_class_only: true, category: ticketClassId }`. */
function isClassOnlySwapPayload(seat: unknown): boolean {
  return Boolean(
    seat &&
    typeof seat === 'object' &&
    (seat as Record<string, unknown>)['swap_class_only'] === true,
  );
}

/**
 * GA / no-layout: multiple reservation rows can share the same base `seat_slot_key` (e.g. `ga:0`).
 * Keep slot keys unique per swapped line to avoid "That seat is already on this booking".
 */
function buildEventSeatSlotKeyForClassOnlySwap(
  baseSlotKey: string,
  reservationItemId: number,
  newTicketClassId: number,
): string {
  const base = strSeat(baseSlotKey) || 'ga';
  return `${base}|tc:${newTicketClassId}|ri:${reservationItemId}`;
}

function reservationItemHasSwappableSeatIdentity(old: {
  seat_slot_key?: string | null;
  layout_seat_id?: string | null;
  zone_id?: string | null;
  seat_row_name?: string | null;
  seat_number?: string | null;
}): boolean {
  if (strSeat(old.seat_slot_key)) return true;
  if (strSeat(old.layout_seat_id)) return true;
  if (strSeat(old.zone_id)) return true;
  if (strSeat(old.seat_row_name) && strSeat(old.seat_number)) return true;
  return false;
}

function mapOldReservationLineToSwapFields(old: {
  seat_chart_id: string | null;
  zone_type: reservation_seat_zone_type | null;
  zone_id: string | null;
  zone_name: string | null;
  gate_id: string | null;
  gate_name: string | null;
  seat_row_name: string | null;
  seat_number: string | null;
  layout_seat_id: string | null;
  seat_slot_key: string | null;
}): {
  seatFieldPayload: {
    seat_chart_id: string | null;
    zone_type: reservation_seat_zone_type;
    zone_id: string | null;
    zone_name: string | null;
    gate_id: string | null;
    gate_name: string | null;
    seat_row_name: string;
    seat_number: string;
    layout_seat_id: string | null;
  };
  slotKey: string;
  rowName: string;
  seatNum: string;
} {
  let seatFieldPayload = {
    seat_chart_id: strSeat(old.seat_chart_id) || null,
    zone_type: old.zone_type ?? reservation_seat_zone_type.SEAT,
    zone_id: old.zone_id != null ? strSeat(old.zone_id) : null,
    zone_name: old.zone_name != null ? strSeat(old.zone_name) : null,
    gate_id: old.gate_id != null ? strSeat(old.gate_id) : null,
    gate_name: old.gate_name != null ? strSeat(old.gate_name) : null,
    seat_row_name: strSeat(old.seat_row_name),
    seat_number: strSeat(old.seat_number),
    layout_seat_id: old.layout_seat_id != null ? strSeat(old.layout_seat_id) : null,
  };
  let rowName = strSeat(seatFieldPayload.seat_row_name);
  let seatNum = strSeat(seatFieldPayload.seat_number);
  const sk = strSeat(old.seat_slot_key);
  if ((!rowName || !seatNum) && sk) {
    const p = parseEventSeatSlotKey(sk);
    if (p) {
      if (!rowName) {
        seatFieldPayload = { ...seatFieldPayload, seat_row_name: p.seat_row_name };
        rowName = strSeat(p.seat_row_name);
      }
      if (!seatNum) {
        seatFieldPayload = { ...seatFieldPayload, seat_number: p.seat_number };
        seatNum = strSeat(p.seat_number);
      }
    }
  }
  const chartFb = strSeat(old.seat_chart_id) || '';
  const slotKey =
    sk ||
    buildEventSeatSlotKey(
      syntheticSeatFromDbReservationLine(
        {
          seat_slot_key: sk,
          seat_chart_id: old.seat_chart_id,
          zone_type: old.zone_type ?? null,
          zone_id: old.zone_id ?? null,
          zone_name: old.zone_name ?? null,
          gate_id: old.gate_id ?? null,
          gate_name: old.gate_name ?? null,
          seat_row_name: strSeat(old.seat_row_name),
          seat_number: strSeat(old.seat_number),
          layout_seat_id: old.layout_seat_id ?? null,
        },
        chartFb,
      ),
      chartFb,
    );
  return { seatFieldPayload, slotKey, rowName, seatNum };
}

// function parseReservationSeatZoneType(seat: any): reservation_seat_zone_type {
//   // Layout / screen_layout seats mark standing & GA with this flag but often omit zone_type.
//   if (seat?.is_open_seating_area === 'Y' || seat?.is_open_seating_area === true) {
//     return reservation_seat_zone_type.OPEN;
//   }
//   const z = String(seat?.zone_type ?? seat?.sl_zone_type ?? '').toUpperCase();
//   if (z === 'TABLE_SEAT' || z === 'TABLE') return reservation_seat_zone_type.TABLE_SEAT;
//   if (z === 'OPEN') return reservation_seat_zone_type.OPEN;
//   if (z === 'SEAT') return reservation_seat_zone_type.SEAT;
//   return reservation_seat_zone_type.SEAT;
// }

const cashCardService = new CashCardService();

/** Rehydrate client `selected_seats` shape from DB when payload omits seats (e.g. complimentary upsert). */
function syntheticSeatFromDbReservationLine(
  row: {
    seat_slot_key: string;
    seat_chart_id: string | null;
    zone_type: reservation_seat_zone_type | null;
    zone_id: string | null;
    zone_name: string | null;
    gate_id: string | null;
    gate_name: string | null;
    seat_row_name: string;
    seat_number: string;
    layout_seat_id: string | null;
  },
  chartFallback: string,
): any {
  const chart = strSeat(row.seat_chart_id) || chartFallback || '';
  return {
    seat_chart_id: chart || undefined,
    chart_id: chart || undefined,
    zone_id: strSeat(row.zone_id),
    zone_name: strSeat(row.zone_name),
    sl_zone_type: row.zone_type,
    zone_type: row.zone_type,
    gate_id: strSeat(row.gate_id),
    gate_name: strSeat(row.gate_name),
    sl_row_num: strSeat(row.seat_row_name),
    seat_row: strSeat(row.seat_row_name),
    sl_seat_name: `${strSeat(row.seat_row_name)}:${strSeat(row.seat_number)}`,
    seat_number: strSeat(row.seat_number),
    sl_meta_data: row.layout_seat_id ? { id: row.layout_seat_id } : undefined,
    __seat_slot_key: row.seat_slot_key,
  };
}

/** EVENT lines that represent a seat hold / GA zone row suitable for POS `selected_seats` rehydration. */
function reservationLineLooksLikeSeatHold(item: {
  product_type?: product_type | null;
  product?: { product_type?: product_type | null } | null;
  seat_slot_key?: string | null;
  seat_row_name?: string | null;
  seat_number?: string | null;
  layout_seat_id?: string | null;
  zone_id?: string | null;
}): boolean {
  const pt = item.product_type ?? item.product?.product_type;
  if (pt !== product_type.EVENT) return false;
  if (isGaEventSeatSlotKey(item.seat_slot_key)) return false;
  if (strSeat(item.layout_seat_id) !== '') return true;
  if (strSeat(item.seat_slot_key) !== '') return true;
  if (strSeat(item.seat_row_name) !== '' && strSeat(item.seat_number) !== '') return true;
  if (strSeat(item.zone_id) !== '') return true;
  return false;
}

/** Build client-shaped seat payloads + `pos_hold_*` tags so POS can sync holds with cart lines (see dashboard order-context). */
function buildSelectedSeatsPayloadFromReservationItems(items: any[]): any[] {
  const out: any[] = [];
  for (const item of items) {
    if (item?.is_deleted) continue;
    if (!reservationLineLooksLikeSeatHold(item)) continue;
    const chartFallback = strSeat(item.seat_chart_id) || '';
    const synthetic = syntheticSeatFromDbReservationLine(
      {
        seat_slot_key: strSeat(item.seat_slot_key),
        seat_chart_id: item.seat_chart_id,
        zone_type: item.zone_type ?? null,
        zone_id: item.zone_id ?? null,
        zone_name: item.zone_name ?? null,
        gate_id: item.gate_id ?? null,
        gate_name: item.gate_name ?? null,
        seat_row_name: item.seat_row_name ?? '',
        seat_number: item.seat_number ?? '',
        layout_seat_id: item.layout_seat_id ?? null,
      },
      chartFallback,
    );
    out.push({
      ...synthetic,
      category: item.ticket_class_id,
      pos_hold_product_id: String(item.product_id),
      pos_hold_schedule_id: item.schedule_id,
      pos_hold_ticket_class_id: Number(item.ticket_class_id),
      pos_hold_ticket_type_id: String(item.ticket_type_id),
    });
  }
  return out;
}

// function normalizeSeatLabelForDisplay(label: string): string {
//   const v = String(label ?? '').trim();
//   if (!v) return '';
//   return v.replace(/^([A-Za-z]+)[\s_-]+(\d+)$/, '$1$2');
// }

/** Single-line seat label for API (zone + seat), aligned with POS cart seat summaries. */
// function formatDbReservationSeatHumanLabel(item: {
//   zone_name?: string | null;
//   zone_id?: string | null;
//   seat_row_name?: string | null;
//   seat_number?: string | null;
// }): string | null {
//   const zone = strSeat(item.zone_name);
//   const zid = strSeat(item.zone_id);
//   const row = strSeat(item.seat_row_name);
//   const num = strSeat(item.seat_number);
//   if (!row && !num && !zone && !zid) return null;

//   let seatPart = '';
//   if (row && num) {
//     seatPart = normalizeSeatLabelForDisplay(`${row}-${num}`);
//   } else {
//     seatPart = normalizeSeatLabelForDisplay(`${row}${num}`);
//   }

//   if (!seatPart && zone) return zone;
//   if (!seatPart && zid) return zid;
//   if (!seatPart) return null;
//   if (zone) return `${seatPart}`;
//   if (zid) return `${seatPart}`;
//   return seatPart;
// }

/**
 * One shared `time_slot_label` for every EVENT line: all seated holds in the reservation,
 * comma-separated (deduped, sorted). Returns null if no seat labels could be built.
 */
// function buildGlobalEventReservationSeatTimeSlotLabel(items: any[]): string | null {
//   const labels: string[] = [];
//   for (const item of items) {
//     if (item?.is_deleted) continue;
//     const pt = item.product_type ?? item.product?.product_type;
//     if (pt !== product_type.EVENT) continue;
//     if (!reservationLineLooksLikeSeatHold(item)) continue;

//     const one = formatDbReservationSeatHumanLabel(item);
//     if (!one) continue;
//     const q = Math.max(1, Number(item.quantity) || 1);
//     for (let i = 0; i < q; i++) {
//       labels.push(one);
//     }
//   }
//   if (labels.length === 0) return null;

//   const uniqueSorted = [...new Set(labels)].sort((a, b) => a.localeCompare(b));
//   return `Seats: ${uniqueSorted.join(', ')}`;
// }

// function eventReservationItemsMergeKey(item: {
//   product_id?: unknown;
//   ticket_class_id?: unknown;
//   ticket_type_id?: unknown;
//   schedule_id?: unknown;
// }): string {
//   return [
//     String(item.product_id ?? ''),
//     String(item.ticket_class_id ?? ''),
//     String(item.ticket_type_id ?? ''),
//     item.schedule_id == null ? '' : String(item.schedule_id),
//   ].join('|');
// }

// function mergeReservationItemAddonsRows(group: any[]): any[] {
//   const byAddonId = new Map<number, any>();
//   for (const row of group) {
//     const addons = row?.reservationItemAddons ?? [];
//     for (const ra of addons) {
//       const id = Number(ra?.addon?.id);
//       if (!Number.isFinite(id)) continue;
//       const q = Number(ra.quantity ?? 0);
//       const prev = byAddonId.get(id);
//       if (!prev) {
//         byAddonId.set(id, {
//           quantity: q,
//           unit_price: ra.unit_price,
//           addon: ra.addon,
//         });
//       } else {
//         prev.quantity = Number(prev.quantity ?? 0) + q;
//       }
//     }
//   }
//   return [...byAddonId.values()].map(v => ({
//     quantity: v.quantity,
//     unit_price: v.unit_price,
//     addon: v.addon,
//   }));
// }

/**
 * Collapse multiple EVENT `reservation_item` rows that share product / class / type / schedule
 * into one row with summed quantity (API response shape before client transform).
 */
// function mergeEventReservationItemsForApiResponse(items: any[]): any[] {
//   const mergedByKey = new Map<string, any>();
//   for (const item of items) {
//     const pt = item.product_type ?? item.product?.product_type;
//     if (pt !== product_type.EVENT) continue;
//     const key = eventReservationItemsMergeKey(item);
//     const prev = mergedByKey.get(key);
//     if (!prev) {
//       mergedByKey.set(key, [item]);
//     } else {
//       prev.push(item);
//     }
//   }

//   const mergedRows = new Map<string, any>();
//   for (const [key, group] of mergedByKey) {
//     if (group.length === 1) {
//       mergedRows.set(key, group[0]);
//       continue;
//     }
//     const first = group[0];
//     const totalQty = group.reduce((s: number, i: any) => s + Number(i.quantity ?? 0), 0);
//     const qtyDen = totalQty > 0 ? totalQty : 1;
//     const weightedUnitPrice = roundMoney(
//       group.reduce(
//         (s: number, i: any) => s + Number(i.unit_price ?? 0) * Number(i.quantity ?? 0),
//         0,
//       ) / qtyDen,
//     );
//     mergedRows.set(key, {
//       ...first,
//       quantity: totalQty || first.quantity,
//       unit_price: weightedUnitPrice,
//       is_deleted: group.every((i: any) => i.is_deleted),
//       reservationItemAddons: mergeReservationItemAddonsRows(group),
//     });
//   }

//   const emitted = new Set<string>();
//   const out: any[] = [];
//   for (const item of items) {
//     const pt = item.product_type ?? item.product?.product_type;
//     if (pt !== product_type.EVENT) {
//       out.push(item);
//       continue;
//     }
//     const key = eventReservationItemsMergeKey(item);
//     if (emitted.has(key)) continue;
//     emitted.add(key);
//     out.push(mergedRows.get(key) ?? item);
//   }
//   return out;
// }

async function mapSelectedSeatToReservationFields(seat: any, chartFallback: string) {
  if (!isPhysicalEventSeatPayload(seat)) {
    return {
      seat_chart_id: strSeat(seat?.seat_chart_id ?? seat?.chart_id) || chartFallback || null,
      zone_type: null as reservation_seat_zone_type | null,
      zone_id: null as string | null,
      zone_name: null as string | null,
      gate_id: null as string | null,
      gate_name: null as string | null,
      seat_row_name: '',
      seat_number: '',
      layout_seat_id: null as string | null,
    };
  }

  let layout_seat_id;

  const rawLayoutSeatId = strSeat(
    seat?.layout_seat_id ?? seat?.sl_meta_data?.id ?? seat?.seat_id ?? seat?.seatId,
  );

  layout_seat_id = rawLayoutSeatId || null;

  if (!layout_seat_id) {
    throw new Error('layout_seat_id missing');
  }

  const seatChartId = strSeat(seat?.seat_chart_id ?? seat?.chart_id) || chartFallback || '';
  const scheduleId = toPositiveNumberOrNull(seat?.pos_hold_schedule_id ?? seat?.schedule_id);

  const layout = await prisma.screen_layout.findFirst({
    where: { chart_id: seatChartId },
    select: { id: true },
  });

  const layoutId = layout?.id;

  // Prefer schedule-specific override; fall back to master (schedule_id = null).
  // Using OR without orderBy is non-deterministic when both rows share the same seat_id.
  const dbSeat =
    (scheduleId != null
      ? await prisma.seats.findFirst({
        where: { screen_layout_id: layoutId, seat_id: layout_seat_id, schedule_id: scheduleId, is_deleted: false, is_active: true },
      })
      : null) ??
    (await prisma.seats.findFirst({
      where: { screen_layout_id: layoutId, seat_id: layout_seat_id, schedule_id: null, is_deleted: false, is_active: true },
    }));

  if (!dbSeat) {
    throw new Error(`Seat not found for layout_seat_id: ${layout_seat_id}`);
  }

  const { seat_row_name, seat_number } = parseSeatLabelToRowAndNumber(strSeat(dbSeat.name), {
    rowRaw: dbSeat.row,
    colRaw: dbSeat.col,
  });

  const zoneType = dbSeat.is_standing_section
    ? reservation_seat_zone_type.OPEN
    : reservation_seat_zone_type.SEAT;

  return {
    seat_chart_id: strSeat(seat?.seat_chart_id ?? seat?.chart_id) || chartFallback || null,

    zone_type: zoneType,

    zone_id: zoneType === 'OPEN' ? dbSeat.standing_id || null : dbSeat.zone_id || null,

    zone_name: zoneType === 'OPEN' ? dbSeat.standing_name || null : dbSeat.zone_name || null,

    gate_id: dbSeat.gate_id || null,

    gate_name: dbSeat.gate_name || null,

    seat_row_name,

    seat_number,

    layout_seat_id: dbSeat.seat_id || null,
  };
}

/** Align with editor / event_seat sync: `sl_meta_data` may be object or JSON string. */
function parseSlMetaDataForBooking(meta: unknown): Record<string, unknown> | null {
  if (meta == null) return null;
  if (typeof meta === 'string') {
    const t = meta.trim();
    if (!t) return null;
    try {
      const p = JSON.parse(t) as unknown;
      if (p && typeof p === 'object' && !Array.isArray(p)) return p as Record<string, unknown>;
      return null;
    } catch {
      return null;
    }
  }
  if (typeof meta === 'object' && !Array.isArray(meta)) return meta as Record<string, unknown>;
  return null;
}

function slugifyZoneLabelBooking(input: string): string {
  return input
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 64);
}

function layoutSeatGridCoords(sl: any): { row: number; col: number } | null {
  const row = Math.max(0, Number(sl?.sl_row_num) - 1);
  const col = Math.max(0, Number(sl?.sl_col_num) - 1);
  if (!Number.isFinite(row) || !Number.isFinite(col)) return null;
  return { row, col };
}

function layoutSeatMetaLayoutId(sl: any): string {
  const meta = parseSlMetaDataForBooking(sl?.sl_meta_data);
  return strSeat(meta?.['id'] ?? meta?.['seatId'] ?? meta?.['seat_id'] ?? meta?.['seatID']);
}

function layoutSeatParsedRowNumber(sl: any): { seat_row_name: string; seat_number: string } | null {
  const rowNumRaw = sl?.sl_row_num ?? sl?.row ?? sl?.seat_row;
  const colNumRaw = sl?.sl_col_num ?? sl?.col;
  const { seat_row_name, seat_number } = parseSeatLabelToRowAndNumber(
    strSeat(sl?.sl_seat_name ?? sl?.seat_number ?? sl?.label),
    { rowRaw: rowNumRaw, colRaw: colNumRaw },
  );
  const rn = strSeat(seat_row_name);
  const sn = strSeat(seat_number);
  if (!rn || !sn) return null;
  return { seat_row_name: rn, seat_number: sn };
}

function computedZoneIdFromLayoutSeat(sl: any, eventId: number): string {
  const meta = parseSlMetaDataForBooking(sl?.sl_meta_data);
  const znameRaw = meta?.['zoneName'] ?? meta?.['zone_name'];
  const zone_name =
    znameRaw != null && String(znameRaw).trim() !== '' ? String(znameRaw).trim() : '';
  const grid = layoutSeatGridCoords(sl);
  if (zone_name) return `Z_${eventId}_${slugifyZoneLabelBooking(zone_name)}`;
  if (grid) return `Z_${eventId}_${grid.row}_${grid.col}`;
  return '';
}

type SeatLineForBooked = {
  schedule_id: number;
  seat_row_name: string;
  seat_number: string;
  zone_id: string | null;
  layout_seat_id: string | null;
};

function matchReservationLineToLayoutSeat(
  line: SeatLineForBooked,
  eventConfigId: number,
  sl: any,
): boolean {
  if (!sl || String(sl?.is_open_seating_area ?? '').toUpperCase() === 'Y') return false;

  const layoutId = layoutSeatMetaLayoutId(sl);
  const lineLid = strSeat(line.layout_seat_id);
  if (lineLid && layoutId && lineLid === layoutId) return true;

  const rowName = strSeat(line.seat_row_name);
  const seatNum = strSeat(line.seat_number);
  if (!rowName || !seatNum) return false;

  const parsed = layoutSeatParsedRowNumber(sl);
  if (!parsed) return false;
  if (parsed.seat_row_name !== rowName.toUpperCase() || parsed.seat_number !== seatNum)
    return false;

  const lineZone = strSeat(line.zone_id);
  if (!lineZone) return true;

  const slZone = strSeat(sl?.zone_id ?? sl?.zoneId);
  if (slZone && slZone === lineZone) return true;

  return computedZoneIdFromLayoutSeat(sl, eventConfigId) === lineZone;
}

function resolveGridCoordsForBookedLine(
  line: SeatLineForBooked,
  ec: { id: number },
  layoutSeats: any[],
): { row: number; col: number } | null {
  if (!Array.isArray(layoutSeats)) return null;
  for (const sl of layoutSeats) {
    if (matchReservationLineToLayoutSeat(line, ec.id, sl)) {
      return layoutSeatGridCoords(sl);
    }
  }
  return null;
}

// const DAY_MAP: Record<string, number> = {
//   MON: 1,
//   TUE: 2,
//   WED: 3,
//   THU: 4,
//   FRI: 5,
//   SAT: 6,
//   SUN: 7,
// };

// const normalizeDays = (days: (string | number)[] = []) =>
//   days.map(d => (typeof d === "string" ? DAY_MAP[d.toUpperCase()] : d)).filter(d => d !== undefined) as number[];

// const format = (m: moment.Moment) => m.format("DD-MM-YYYY");

// const generateFixedDates = (
//   start_date: string,
//   end_date: string,
//   allowedDays: number[]
// ) => {
//   const dates: string[] = [];
//   const current = moment(start_date).startOf("day");
//   const end = moment(end_date).startOf("day");

//   while (current.isSameOrBefore(end)) {
//     if (allowedDays.includes(current.isoWeekday())) {
//       dates.push(format(current));
//     }
//     current.add(1, "day");
//   }

//   return dates;
// };

// const generateFlexibleDates = (
//   start_date: string,
//   total_days: number,
//   allowedDays: number[]
// ) => {
//   const dates: string[] = [];
//   const current = moment(start_date).startOf("day");
//   let sessionCount = 0;

//   while (sessionCount < total_days) {
//     if (allowedDays.includes(current.isoWeekday())) {
//       dates.push(format(current));
//       sessionCount++;
//     }
//     current.add(1, "day");
//   }

//   return dates;
// };

const getLeafVenue = (
  businessUnitId: number | null,
  locationId: number | null,
  subLocationId: number | null,
): { id: number | null; type: VenueType | null } => {
  if (!businessUnitId)
    return {
      id: null,
      type: null,
    };

  if (subLocationId)
    return {
      id: subLocationId,
      type: VenueType.SUB_LOCATION,
    };
  if (locationId)
    return {
      id: locationId,
      type: VenueType.LOCATION,
    };

  return {
    id: businessUnitId,
    type: VenueType.BUSINESS_UNIT,
  };
};

function resolveUnitPriceFromPriceCardClassRow(
  priceOnClass: boolean,
  classRow:
    | {
      price: Prisma.Decimal | null;
      priceCardTicketTypes: { ticket_type_id: number; price: Prisma.Decimal }[];
    }
    | undefined,
  ticketTypeId: number,
): number {
  if (!classRow) return 0;
  if (priceOnClass) {
    return Number(classRow.price ?? 0);
  }
  const byType = classRow.priceCardTicketTypes.find(tt => tt.ticket_type_id === ticketTypeId);
  let n = Number(byType?.price ?? 0);
  if (!Number.isFinite(n) || n <= 0) {
    const sorted = [...classRow.priceCardTicketTypes].sort(
      (a, b) => Number(a.price) - Number(b.price),
    );
    n = Number(sorted[0]?.price ?? 0);
  }
  return Number.isFinite(n) ? n : 0;
}

// const getPrice = async (scheduleId: number, ticketClassId: number, ticketTypeId: number) => {
//   const schedule = await prisma.schedule.findFirst({
//     where: {
//       id: scheduleId,
//       is_active: true,
//     },
//     select: {
//       product: {
//         select: {
//           is_tax_inclusive: true,
//           business_unit_id: true,
//           location_id: true,
//           sub_location_id: true,
//         },
//       },
//       schedulePriceCards: {
//         where: {
//           is_active: true,
//           is_deleted: false,
//         },
//         orderBy: [{ is_default: 'desc' }, { updated_at: 'desc' }],
//         select: {
//       price_card: {
//         select: {
//           price_on_class: true,
//           priceCardClasses: {
//             select: {
//               ticket_class_id: true,
//               price: true,
//               priceCardTicketTypes: {
//                 select: {
//                   ticket_type_id: true,
//                   price: true,},}
//                 },
//               },
//             },
//           },
//         },
//       },
//     },
//   });

//   const priceOnClass = schedule?.price_card?.price_on_class !== false;
//   const classRow = schedule?.price_card?.priceCardClasses.find(
//     card => card.ticket_class_id === ticketClassId,
//   );
//   const unitPrice = resolveUnitPriceFromPriceCardClassRow(priceOnClass, classRow, ticketTypeId);

//   const leafVenue = getLeafVenue(
//     schedule?.product?.business_unit_id ?? null,
//     schedule?.product?.location_id ?? null,
//     schedule?.product?.sub_location_id ?? null,
//   );

//   if (!leafVenue.id || !leafVenue.type) {
//     return {
//       unit_price: null,
//       venue_type: null,
//       is_tax_inclusive: null,
//     };
//   }

//   return {
//     unit_price: unitPrice,
//     venue: leafVenue,
//     is_tax_inclusive: schedule?.product?.is_tax_inclusive,
//   };
// };

const getPrice = async (scheduleId: number, ticketClassId: number, ticketTypeId: number) => {
  const schedule = await prisma.schedule.findFirst({
    where: {
      id: scheduleId,
      is_active: true,
    },
    select: {
      product: {
        select: {
          is_tax_inclusive: true,
          business_unit_id: true,
          location_id: true,
          sub_location_id: true,
        },
      },
      schedulePriceCards: {
        where: {
          is_active: true,
          is_deleted: false,
        },
        orderBy: [{ is_default: 'desc' }, { updated_at: 'desc' }],
        select: {
          price_card: {
            select: {
              price_on_class: true,
              priceCardClasses: {
                select: {
                  ticket_class_id: true,
                  price: true,
                  priceCardTicketTypes: {
                    select: {
                      ticket_type_id: true,
                      price: true,
                    },
                  },
                },
              },
            },
          },
        },
      },
    },
  });

  const priceCard = schedule?.schedulePriceCards?.[0]?.price_card;
  const priceOnClass = priceCard?.price_on_class !== false;
  const classRow = priceCard?.priceCardClasses.find(card => card.ticket_class_id === ticketClassId);
  const unitPrice = resolveUnitPriceFromPriceCardClassRow(priceOnClass, classRow, ticketTypeId);

  const leafVenue = getLeafVenue(
    schedule?.product?.business_unit_id ?? null,
    schedule?.product?.location_id ?? null,
    schedule?.product?.sub_location_id ?? null,
  );

  if (!leafVenue.id || !leafVenue.type) {
    return {
      unit_price: null,
      venue_type: null,
      is_tax_inclusive: null,
    };
  }

  return {
    unit_price: unitPrice,
    venue: leafVenue,
    is_tax_inclusive: schedule?.product?.is_tax_inclusive,
  };
};

type GetPriceForEventOptions = {
  eventPricingId?: number | null;
};

const getPriceForEvent = async (
  scheduleId: number,
  ticketClassId: number,
  ticketTypeId: number,
  saleChannelId: number,
  _tag: EventPricingCompTicket = 'REGULAR',
  distributorId?: number | null,
  priceOptions?: GetPriceForEventOptions,
) => {
  const emptyPrice = {
    unit_price: null,
    venue_type: null,
    is_tax_inclusive: null,
  } as const;

  const schedule = await prisma.schedule.findFirst({
    where: {
      id: scheduleId,
      is_active: true,
    },
    select: {
      product_id: true,
      product: {
        select: {
          is_tax_inclusive: true,
          business_unit_id: true,
          location_id: true,
          sub_location_id: true,
        },
      },
    },
  });

  if (!schedule?.product_id) {
    return { ...emptyPrice };
  }

  const usesScheduleSaleChannelOverrides = await scheduleUsesSaleChannelOverrides(scheduleId);

  if (usesScheduleSaleChannelOverrides) {
    if (distributorId != null && distributorId > 0) {
      const { allowedScheduleIds } = await resolveScheduleAccess([scheduleId], {
        saleChannelId,
        distributorId,
      });
      if (!allowedScheduleIds.has(scheduleId)) {
        return { ...emptyPrice };
      }
    } else {
      const overrideForChannel = await prisma.schedule_sale_channel_override.findFirst({
        where: {
          schedule_id: scheduleId,
          sale_channel_id: saleChannelId,
          is_deleted: false,
          is_active: true,
        },
        select: { id: true },
      });
      if (!overrideForChannel) {
        return { ...emptyPrice };
      }
    }
  }

  const eventPricingId = toPositiveNumberOrNull(priceOptions?.eventPricingId);
  const pricing = await prisma.event_pricing.findFirst({
    where: {
      product_id: schedule.product_id,
      ticket_class_id: ticketClassId,
      ticket_type_id: ticketTypeId,
      is_deleted: false,
      is_active: true,
      ...(eventPricingId != null ? { id: eventPricingId } : {}),
      eventPricingSchedules: {
        some: {
          schedule_id: scheduleId,
          is_deleted: false,
          is_active: true,
        },
      },
      eventPricingVouchers: {
        none: {
          is_active: true,
          is_deleted: false,
        },
      },
      ...(!usesScheduleSaleChannelOverrides && {
        eventPricingSaleChannels: {
          some: {
            sale_channel_id: saleChannelId,
            is_deleted: false,
            is_active: true,
            ...(distributorId != null && distributorId > 0
              ? { distributor_ids: { array_contains: [distributorId] } }
              : {}),
          },
        },
      }),
    },
    select: {
      id: true,
      ticket_class_id: true,
      ticket_class: {
        select: {
          id: true,
          name: true,
        },
      },
      price: true,
    },
  });

  // const priceOnClass = schedule?.price_card?.price_on_class !== false;
  // const classRow = schedule?.price_card?.priceCardClasses.find(
  //   card => card.ticket_class_id === ticketClassId,
  // );
  // const unitPrice = resolveUnitPriceFromPriceCardClassRow(priceOnClass, classRow, ticketTypeId);

  const leafVenue = getLeafVenue(
    schedule?.product?.business_unit_id ?? null,
    schedule?.product?.location_id ?? null,
    schedule?.product?.sub_location_id ?? null,
  );

  if (!leafVenue.id || !leafVenue.type) {
    return { ...emptyPrice };
  }

  if (!pricing) {
    return { ...emptyPrice };
  }

  return {
    event_pricing_id: pricing.id,
    unit_price: parseFloat(pricing.price.toString()),
    venue: leafVenue,
    is_tax_inclusive: schedule.product?.is_tax_inclusive,
  };
};

async function resolveEventSeatLinePrice(
  scheduleId: number,
  ticketClassId: number,
  ticketTypeId: number,
  saleChannelId: number,
  seat: any,
  distributorId?: number | null,
) {
  const eventPricingId = toPositiveNumberOrNull(
    seat?.event_pricing_id ?? seat?.price_id ?? seat?.selectedPriceOption?.id,
  );

  if (eventPricingId == null) {
    return getPriceForEvent(
      scheduleId,
      ticketClassId,
      ticketTypeId,
      saleChannelId,
      EventPricingCompTicket.REGULAR,
      distributorId,
    );
  }

  return getPriceForEvent(
    scheduleId,
    ticketClassId,
    ticketTypeId,
    saleChannelId,
    EventPricingCompTicket.REGULAR,
    distributorId,
    { eventPricingId },
  );
}

function mapClientReservationItemsWithDbUnitPrices(
  clientItems: any[] | undefined,
  dbItems: Array<{
    product_id: number;
    schedule_id: number | null;
    ticket_class_id: number;
    ticket_type_id: number;
    seat_slot_key: string;
    unit_price: Prisma.Decimal | number;
    quantity: number;
  }>,
): any[] | undefined {
  if (!Array.isArray(clientItems)) return clientItems;
  return clientItems
    .filter(item => !item.is_deleted)
    .map(clientItem => {
      const matches = dbItems.filter(
        row =>
          Number(row.product_id) === Number(clientItem.product_id) &&
          Number(row.ticket_class_id) === Number(clientItem.ticket_class?.id) &&
          Number(row.ticket_type_id) === Number(clientItem.ticket_type?.id) &&
          Number(row.schedule_id ?? 0) === Number(clientItem.schedule_id ?? 0),
      );
      if (matches.length === 0) return clientItem;

      const seatLines = matches.filter(row => strSeat(row.seat_slot_key) !== '');
      const pricedLines = seatLines.length > 0 ? seatLines : matches;
      const lineTotal = pricedLines.reduce(
        (sum, row) => sum + Number(row.unit_price ?? 0) * Number(row.quantity ?? 0),
        0,
      );
      const lineQty = pricedLines.reduce((sum, row) => sum + Number(row.quantity ?? 0), 0);
      const displayPrice =
        lineQty > 0 ? lineTotal / lineQty : Number(pricedLines[0]?.unit_price ?? 0);

      return {
        ...clientItem,
        price: displayPrice,
      };
    });
}

const getPriceFromPriceCard = async (
  priceCardId: number,
  productId: number,
  ticketClassId: number,
  ticketTypeId: number,
) => {
  const priceCard = await prisma.price_card.findFirst({
    where: {
      id: priceCardId,
      is_deleted: false,
      is_active: true,
    },
    select: {
      price_on_class: true,
      priceCardClasses: {
        where: { ticket_class_id: ticketClassId },
        select: {
          price: true,
          ticket_class_id: true,
          priceCardTicketTypes: {
            select: { ticket_type_id: true, price: true },
          },
        },
      },
    },
  });

  const priceOnClass = priceCard?.price_on_class !== false;
  const classRow = priceCard?.priceCardClasses?.[0];
  const unitPrice = resolveUnitPriceFromPriceCardClassRow(priceOnClass, classRow, ticketTypeId);

  const product = await prisma.product.findFirst({
    where: { id: productId, is_deleted: false },
    select: {
      is_tax_inclusive: true,
      business_unit_id: true,
      location_id: true,
      sub_location_id: true,
    },
  });

  const leafVenue = getLeafVenue(
    product?.business_unit_id ?? null,
    product?.location_id ?? null,
    product?.sub_location_id ?? null,
  );

  if (!leafVenue.id || !leafVenue.type) {
    return {
      unit_price: null,
      venue: null,
      is_tax_inclusive: null,
    };
  }

  return {
    unit_price: unitPrice,
    venue: leafVenue,
    is_tax_inclusive: product?.is_tax_inclusive ?? null,
  };
};

function parseSaleChannelIdFromJson(raw: unknown): number | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const o = raw as Record<string, unknown>;
  const candidates = [o['sale_channel_id'], o['saleChannelId']];
  for (const c of candidates) {
    const n = Number(c);
    if (Number.isFinite(n) && n > 0) return n;
  }
  return null;
}

async function inferSaleChannelIdForEventSwap(
  tx: Prisma.TransactionClient,
  transactionId: number,
  posSaleChannelId?: number | null,
): Promise<number | null> {
  const br = await tx.booking_record.findFirst({
    where: { transaction_id: transactionId, is_deleted: false },
    select: { sale_channel_id: true },
    orderBy: { id: 'desc' },
  });
  const fromBr = Number(br?.sale_channel_id ?? 0);
  if (Number.isFinite(fromBr) && fromBr > 0) return fromBr;

  const posId = Number(posSaleChannelId ?? 0);
  if (Number.isFinite(posId) && posId > 0) return posId;

  const txn = await tx.transaction_master.findFirst({
    where: { id: transactionId, is_deleted: false },
    select: { meta: true, request: true },
  });
  return parseSaleChannelIdFromJson(txn?.meta) ?? parseSaleChannelIdFromJson(txn?.request) ?? null;
}

async function resolveEventSwapUnitPriceFromEventPricingCatalog(
  tx: Prisma.TransactionClient,
  scheduleId: number,
  productId: number,
  ticketClassId: number,
  ticketTypeId: number,
  saleChannelId?: number | null,
): Promise<number> {
  const baseWhere: Prisma.event_pricingWhereInput = {
    product_id: productId,
    ticket_class_id: ticketClassId,
    ticket_type_id: ticketTypeId,
    is_deleted: false,
    is_active: true,
    pricing_tag: EventPricingCompTicket.REGULAR,
    eventPricingSchedules: {
      some: { schedule_id: scheduleId, is_deleted: false, is_active: true },
    },
  };

  const channelId = Number(saleChannelId ?? 0);
  if (Number.isFinite(channelId) && channelId > 0) {
    const withChannel = await tx.event_pricing.findFirst({
      where: {
        ...baseWhere,
        eventPricingSaleChannels: {
          some: { sale_channel_id: channelId, is_deleted: false, is_active: true },
        },
      },
      select: { price: true },
    });
    const ch = Number(withChannel?.price ?? 0);
    if (Number.isFinite(ch) && ch > 0) return ch;
  }

  const any = await tx.event_pricing.findFirst({
    where: baseWhere,
    select: { price: true },
  });
  return Number(any?.price ?? 0);
}

/**
 * EVENT seat swaps must price like checkout: use `event_config.price_card_id` when present
 * (`getPriceFromPriceCard` with ticket-type fallback), else schedule `price_card` via `getPrice`,
 * then `event_pricing` (same sources as POS checkout for no-layout / catalog-priced events).
 */
async function resolveEventSwapUnitPrice(
  tx: Prisma.TransactionClient,
  scheduleId: number,
  productId: number,
  ticketClassId: number,
  ticketTypeId: number,
  saleChannelId?: number | null,
): Promise<number> {
  let priceCardId: number | null = null;

  const ecBySchedule = await tx.event_config.findFirst({
    where: { schedule_id: scheduleId, is_deleted: false },
    select: { price_card_id: true },
  });
  if (ecBySchedule?.price_card_id) {
    priceCardId = ecBySchedule.price_card_id;
  }

  if (priceCardId == null) {
    const sch = await tx.schedule.findFirst({
      where: { id: scheduleId, is_deleted: false },
      select: {
        product_id: true,
        start_datetime: true,
        product_time_slot: { select: { time_slot_range_id: true } },
      },
    });
    const rangeId = sch?.product_time_slot?.time_slot_range_id;
    if (sch?.product_id && rangeId != null) {
      const ecBySlot = await tx.event_config.findFirst({
        where: {
          product_id: sch.product_id,
          start_datetime: sch.start_datetime,
          // time_slot_id: rangeId,
          is_deleted: false,
        },
        select: { price_card_id: true },
      });
      if (ecBySlot?.price_card_id) {
        priceCardId = ecBySlot.price_card_id;
      }
    }
  }

  if (priceCardId != null) {
    const r = await getPriceFromPriceCard(priceCardId, productId, ticketClassId, ticketTypeId);
    const n = Number(r.unit_price ?? 0);
    if (Number.isFinite(n) && n > 0) {
      return n;
    }
  }

  const channelId = Number(saleChannelId ?? 0);
  if (Number.isFinite(channelId) && channelId > 0) {
    const eventPrice = await getPriceForEvent(
      scheduleId,
      ticketClassId,
      ticketTypeId,
      channelId,
      EventPricingCompTicket.REGULAR,
    );
    const fromEvent = Number(eventPrice.unit_price ?? 0);
    if (Number.isFinite(fromEvent) && fromEvent > 0) {
      return fromEvent;
    }
  }

  const r2 = await getPrice(scheduleId, ticketClassId, ticketTypeId);
  const fromSchedule = Number(r2.unit_price ?? 0);
  if (Number.isFinite(fromSchedule) && fromSchedule > 0) {
    return fromSchedule;
  }

  return resolveEventSwapUnitPriceFromEventPricingCatalog(
    tx,
    scheduleId,
    productId,
    ticketClassId,
    ticketTypeId,
    saleChannelId,
  );
}

/**
 * Get or create a placeholder schedule for PRIVATE_SESSION product (used when schedule_id is 0).
 * Separate function for private session only so other flows are unchanged.
 */
/**
 * Whether to run schedule capacity validation for this reservation item.
 * Do not check capacity for private sessions or courses; use for all other product types.
 */
const shouldValidateCapacityForItem = (item: {
  product?: { product_type?: string } | null;
}): boolean => {
  const type = item.product?.product_type;
  // EVENT capacity is enforced via seat availability; do not validate schedule_capacity_record for seats.
  if (
    type === product_type.COURSE ||
    type === product_type.PRIVATE_SESSION ||
    type === product_type.EVENT ||
    type === product_type.CASH_CARD
  ) {
    return false;
  }
  return true;
};

const getOrCreatePrivateSessionScheduleId = async (tx: any, productId: number): Promise<number> => {
  const existing = await tx.schedule.findFirst({
    where: { product_id: productId, is_active: true },
    select: { id: true },
  });
  if (existing) return existing.id;

  const product = await tx.product.findFirst({
    where: { id: productId, is_deleted: false },
    select: { business_unit_id: true },
  });
  if (!product?.business_unit_id) {
    throw new Error('This product has no business unit; cannot create private session schedule');
  }

  let timeSlotRange = await tx.time_slot_range.findFirst({
    where: { is_deleted: false },
    select: { id: true },
  });
  if (!timeSlotRange) {
    const today = new Date();
    const start = new Date(today);
    start.setHours(0, 0, 0, 0);
    const end = new Date(today);
    end.setHours(23, 59, 59, 999);
    timeSlotRange = await tx.time_slot_range.create({
      data: { start_time: start, end_time: end },
      select: { id: true },
    });
  }

  let productTimeSlot = await tx.product_time_slot.findFirst({
    where: { product_id: productId, time_slot_range_id: timeSlotRange.id, is_deleted: false },
    select: { id: true },
  });
  if (!productTimeSlot) {
    productTimeSlot = await tx.product_time_slot.create({
      data: {
        product_id: productId,
        time_slot_range_id: timeSlotRange.id,
      },
      select: { id: true },
    });
  }

  const scheduleStart = new Date();
  scheduleStart.setHours(0, 0, 0, 0);
  const scheduleEnd = new Date();
  scheduleEnd.setHours(23, 59, 59, 999);
  const schedule = await tx.schedule.create({
    data: {
      business_unit_id: product.business_unit_id,
      product_id: productId,
      start_datetime: scheduleStart,
      end_datetime: scheduleEnd,
      days_of_week: 'MON',
      time_slots: productTimeSlot.id,
    },
    select: { id: true },
  });
  return schedule.id;
};

/** When collapsing per-seat EVENT lines into one receipt row, sum addon quantities by addon id. */
function mergeBookingReceiptAddonLines(
  a: Array<{ id: unknown; name?: unknown; price?: unknown; quantity?: unknown }> | undefined,
  b: Array<{ id: unknown; name?: unknown; price?: unknown; quantity?: unknown }> | undefined,
): Array<{ id: number; name: string; price: number; quantity: number }> {
  const map = new Map<number, { id: number; name: string; price: number; quantity: number }>();
  const ingest = (list: typeof a) => {
    for (const x of list ?? []) {
      const id = Number(x?.id);
      if (!Number.isFinite(id)) continue;
      const qty = Number(x?.quantity ?? 0);
      const price = Number(x?.price ?? 0);
      const name = String(x?.name ?? '');
      const prev = map.get(id);
      if (!prev) {
        map.set(id, { id, name, price, quantity: qty });
      } else {
        prev.quantity = Number(prev.quantity) + qty;
      }
    }
  };
  ingest(a);
  ingest(b);
  return [...map.values()].filter(r => r.quantity > 0);
}

class PostCheckoutAddonPreviewRollback extends Error {
  constructor(public readonly preview: Record<string, unknown>) {
    super('POST_CHECKOUT_ADDON_PREVIEW_ROLLBACK');
  }
}

export class BookingService {
  private async getEventOrganiserArrays(
    tx: Prisma.TransactionClient,
    productId: number,
  ): Promise<{ eventOrganiserIds: number[]; eventOrganiserNames: string[] }> {
    const organisers = await tx.event_organiser.findMany({
      where: {
        product_id: productId,
        is_deleted: false,
      },
      orderBy: { id: 'asc' },
      include: {
        organiser: {
          select: {
            first_name: true,
            last_name: true,
            username: true,
          },
        },
      },
    });

    const organiserIds = organisers.map(organiser => organiser.organiser_id);
    const organiserNames = organisers
      .map(organiser => {
        const fullName =
          `${organiser.organiser?.first_name ?? ''} ${organiser.organiser?.last_name ?? ''}`.trim();
        return fullName || organiser.organiser?.username || null;
      })
      .filter((name): name is string => Boolean(name));

    return {
      eventOrganiserIds: organiserIds,
      eventOrganiserNames: organiserNames,
    };
  }

  async upsertReservation(
    user: AuthenticatedRequest['user'] | null,
    data: UpsertReservationPayload,
    options?: UpsertReservationOptions,
  ): Promise<any> {
    const currentDate = new Date();
    const organization = user?.data_scope?.organization;
    const terminal_id = user?.token_record?.terminal_id;

    const saleChannelId = data.sale_channel_id;

    if (!Number.isFinite(saleChannelId) || saleChannelId <= 0) {
      throw new Error('Sale channel was not found');
    }

    const partnerId = data.external_distributor_id ?? null;
    const upsertChannel = resolvePosBookingChannel(partnerId);

    logPosBookingStarted({
      operation: 'upsertReservation',
      channel: upsertChannel,
      distributorId: upsertChannel === 'external_api' ? partnerId : null,
      terminalId: upsertChannel === 'pos' ? terminal_id ?? null : null,
      reservationId: data.reservation_id,
    });

    return prisma
      .$transaction(async tx => {
        const resolvedCustomerId = await resolveReservationCustomerId(
          tx,
          (data as { customer_id?: unknown }).customer_id,
        );

        let final_reservation_id: string;
        // let order_number: string;
        let expire_date: Date | null = null;

        let sub_total = 0;
        let tax_amount = 0;
        let discount_amount = 0;
        let grand_total = 0;

        let taxesSummaryFinalList: {
          reservation_item_tax_id: number;
          tax_name: string;
          tax_amount: number;
        }[] = [];

        /* ------------------------------------------------------------------ */
        /* RESERVATION CREATE / FETCH                                          */
        /* ----------------
      -------------------------------------------------- */

        if (data.reservation_id) {
          const existingReservation = await tx.reservation.findFirst({
            where: {
              id: data.reservation_id,
              is_deleted: false,
              is_active: true,
              expires_at: { gt: currentDate },
            },
            select: { id: true, expires_at: true, order_number: true },
          });

          if (!existingReservation) {
            throw new Error('Reservation was not found or has expired');
          }

          final_reservation_id = existingReservation.id;
          expire_date = existingReservation.expires_at;
          // order_number = existingReservation.order_number;
        } else {
          let orgRecord = null;

          if (organization) {
            orgRecord = await tx.organization.findFirst({
              where: { id: organization, is_deleted: false, is_active: true },
              select: { reservation_expire_duration_mins: true },
            });
          } else if (data.source === 'EXTERNAL' && data.external_distributor_id) {
            const distributor = await tx.distributor.findFirst({
              where: { id: data.external_distributor_id, is_deleted: false },
              include: {
                distributorBusinessUnits: {
                  take: 1,
                },
              },
            });

            const buId = distributor?.distributorBusinessUnits?.[0]?.business_unit_id;
            if (buId) {
              const bu = await tx.business_unit.findFirst({
                where: { id: buId, is_deleted: false },
                select: { organization_id: true },
              });

              if (bu?.organization_id) {
                orgRecord = await tx.organization.findFirst({
                  where: {
                    id: bu.organization_id,
                    is_deleted: false,
                    is_active: true,
                  },
                  select: { reservation_expire_duration_mins: true },
                });
              }
            }
          }

          if (!orgRecord) throw new Error('Organization was not found');
          let newReservation: { id: string; expires_at: Date | null; order_number: string } | null =
            null;
          while (!newReservation) {
            // const orderNumber = crypto.randomBytes(3).toString('hex').toUpperCase().slice(0, 6);
            const orderNumber = generateOrderNumber();
            try {
              newReservation = await tx.reservation.create({
                data: {
                  id: generateUuidV7(),
                  order_number: orderNumber,
                  terminal_id,
                  customer_id: resolvedCustomerId,
                  customer_name: data.customer_name,
                  email: data.email,
                  phone: data.phone,
                  expires_at: new Date(
                    currentDate.getTime() +
                    (orgRecord.reservation_expire_duration_mins ?? 0) * 60000,
                  ),
                  user_id: user?.id ?? null,
                  external_user_id: data.external_user_id ?? null,
                  source: data.source ?? 'DIRECT',
                  external_distributor_id: data.external_distributor_id ?? null,
                  sale_channel_id: saleChannelId,
                  partner_id:
                    data.partner_id != null && Number(data.partner_id) > 0
                      ? Number(data.partner_id)
                      : null,
                } as Prisma.reservationUncheckedCreateInput,
                select: { id: true, expires_at: true, order_number: true },
              });
            } catch (err) {
              if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2002') {
                continue;
              }

              throw err;
            }
          }

          final_reservation_id = newReservation.id;
          //order_number = newReservation.order_number;
          expire_date = newReservation.expires_at;
        }

        /* ------------------------------------------------------------------ */
        /* ITEMS PROCESSING                                                    */
        /* ------------------------------------------------------------------ */

        if (data.reservation_items?.length) {
          const selectedSeatsGlobal = Array.isArray((data as any).selected_seats)
            ? ((data as any).selected_seats as any[])
            : [];
          const externalDistributorId =
            data.source === 'EXTERNAL' && data.external_distributor_id != null
              ? Number(data.external_distributor_id)
              : null;

          for (const item of data.reservation_items) {
            const productRecord = await tx.product.findFirst({
              where: { id: item.product_id, is_deleted: false },
              select: {
                product_type: true,
                course_type: true,
                base_price_card_id: true,
                status: true,
              },
            });

            assertProductAvailableForReservation(productRecord, String(item.name));

            const linkedProductId = toPositiveNumberOrNull(
              (item as { linked_product_id?: unknown }).linked_product_id,
            );
            if (linkedProductId != null) {
              const linkedProduct = await tx.product.findFirst({
                where: { id: linkedProductId, is_deleted: false },
                select: { status: true },
              });
              assertProductAvailableForReservation(linkedProduct, String(item.name));
            }

            switch (productRecord?.product_type) {
              case 'COURSE':
                const courseTaxesSummary = await this.processCourseItem(
                  tx,
                  item,
                  productRecord,
                  data,
                  final_reservation_id,
                );
                taxesSummaryFinalList.push(...courseTaxesSummary);
                break;
              case 'EVENT':
                const eventTaxesSummary = await this.processEventItem(
                  tx,
                  item,
                  selectedSeatsGlobal,
                  final_reservation_id,
                  saleChannelId,
                  externalDistributorId,
                );
                taxesSummaryFinalList.push(...eventTaxesSummary);
                break;
              case 'PRIVATE_SESSION':
                const privateSessionTaxesSummary = await this.processPrivateSessionItem(
                  tx,
                  item,
                  final_reservation_id,
                );
                taxesSummaryFinalList.push(...privateSessionTaxesSummary);
                break;
              case 'CASH_CARD':
                const cashCardTaxesSummary = await this.processCashCardItem(
                  tx,
                  item,
                  final_reservation_id,
                  productRecord,
                );
                taxesSummaryFinalList.push(...cashCardTaxesSummary);
                break;
              default:
                const singleItemTaxesSummary = await this.processSingleItem(
                  tx,
                  item,
                  final_reservation_id,
                  productRecord,
                );
                taxesSummaryFinalList.push(...singleItemTaxesSummary);
                break;
            }
          }
        } else if (Array.isArray(data.reservation_items) && data.reservation_items.length === 0) {
          const activeLines = await tx.reservation_item.findMany({
            where: { reservation_id: final_reservation_id, is_deleted: false },
            select: { id: true },
          });
          const lineIds = activeLines.map(i => i.id);
          if (lineIds.length > 0) {
            await tx.reservation_item_tax.updateMany({
              where: { reservation_item_id: { in: lineIds }, is_deleted: false },
              data: { is_deleted: true, is_active: false },
            });
            await tx.reservation_item_addons.updateMany({
              where: { reservation_item_id: { in: lineIds }, is_deleted: false },
              data: { is_deleted: true, is_active: false },
            });
            await tx.reservation_item.updateMany({
              where: { id: { in: lineIds } },
              data: { is_deleted: true, is_active: false },
            });
          }
        }

        // Ensure tax/addon rows for deleted reservation lines are excluded from
        // totals and tax breakdown (covers per-item `is_deleted: true` updates).
        const deletedLineRows = await tx.reservation_item.findMany({
          where: { reservation_id: final_reservation_id, is_deleted: true },
          select: { id: true },
        });
        const deletedLineIds = deletedLineRows.map(r => r.id);
        if (deletedLineIds.length > 0) {
          await tx.reservation_item_tax.updateMany({
            where: { reservation_item_id: { in: deletedLineIds }, is_deleted: false },
            data: { is_deleted: true, is_active: false },
          });
          await tx.reservation_item_addons.updateMany({
            where: { reservation_item_id: { in: deletedLineIds }, is_deleted: false },
            data: { is_deleted: true, is_active: false },
          });
        }

        /* ------------------------------------------------------------------ */
        /* FINAL TOTALS                                                        */
        /* ------------------------------------------------------------------ */

        if (data.partner_id != null && Number(data.partner_id) > 0) {
          await this.zeroOutReservationForComplimentary(tx, final_reservation_id);
          const refreshedTaxRows = await tx.reservation_item_tax.findMany({
            where: {
              reservation_id: final_reservation_id,
              is_deleted: false,
              is_active: true,
            },
            include: {
              tax_type: { select: { name: true, type: true, value: true } },
            },
          });
          taxesSummaryFinalList.length = 0;
          for (const row of refreshedTaxRows) {
            const nature = row.tax_nature ?? row.tax_type?.type;
            const labelValue =
              row.tax_type?.value != null && row.tax_type?.value !== undefined
                ? Number(row.tax_type.value)
                : Number(row.tax_value ?? 0);
            const taxNameBase = row.tax_type?.name ?? 'Tax';
            taxesSummaryFinalList.push({
              reservation_item_tax_id: row.id,
              tax_name: taxNameBase + ' ' + labelValue + (nature === TaxType.PERCENTAGE ? '%' : ''),
              tax_amount: Number(row.tax_amount ?? 0),
            });
          }
        }

        const finalItems = await tx.reservation_item.findMany({
          where: { reservation_id: final_reservation_id, is_deleted: false },
          select: {
            quantity: true,
            unit_price: true,
            addon_amount: true,
            tax_amount: true,
            is_tax_exclusive: true,
            date: true,
            schedule: {
              select: {
                start_datetime: true,
              },
            },
            product: {
              select: {
                enable_courier: true,
              },
            },
          },
        });

        sub_total = finalItems.reduce((acc, item) => {
          const base =
            Number(item.unit_price) * Number(item.quantity) + Number(item.addon_amount || 0);

          return item.is_tax_exclusive ? acc + base : acc + (base - Number(item.tax_amount || 0));
        }, 0);

        const ticket_sub_total = finalItems.reduce(
          (sum, item) => sum + Number(item.unit_price ?? 0) * Number(item.quantity ?? 0),
          0,
        );
        const addon_subtotal = finalItems.reduce(
          (sum, item) => sum + Number(item.addon_amount ?? 0),
          0,
        );

        tax_amount = finalItems.reduce((acc, item) => acc + Number(item.tax_amount || 0), 0);

        discount_amount = 0;
        grand_total = sub_total + tax_amount - discount_amount;

        // ----------------- voucher code handling -----------------

        let summaryDiscountEntries: unknown[] = [];
        let totalsAlreadyGiftAdjusted = false;

        const complimentaryPartnerUpsert = data.partner_id != null && Number(data.partner_id) > 0;

        const voucherCtx =
          // options?.sale_channel_id != null &&
          //   options?.organization_id != null &&
          options &&
            options.is_pos !== true &&
            options.sale_channel_id != null &&
            options.organization_id != null &&
            Number(options.sale_channel_id) > 0
            ? options
            : null;

        if (!complimentaryPartnerUpsert && voucherCtx) {
          if (
            data.voucher?.voucher_code != null &&
            String(data.voucher.voucher_code).trim() !== ''
          ) {
            const voucherResult = await this.applyVoucher(
              tx,
              final_reservation_id,
              data.voucher,
              voucherCtx,
            );
            sub_total = voucherResult.sub_total;
            tax_amount = voucherResult.tax_amount;
            discount_amount = voucherResult.discount_amount;
            grand_total = voucherResult.grand_total;
            summaryDiscountEntries = voucherResult.discounts;
            totalsAlreadyGiftAdjusted = true;
          } else if (
            data.reservation_id != null &&
            typeof data.reservation_id === 'string' &&
            data.reservation_id.length > 0
          ) {
            const cleared = await this.removeVoucher(tx, final_reservation_id);
            if (cleared) {
              sub_total = cleared.sub_total;
              tax_amount = cleared.tax_amount;
              discount_amount = cleared.discount_amount;
              grand_total = cleared.grand_total;
              summaryDiscountEntries = cleared.discounts;
              totalsAlreadyGiftAdjusted = true;
            }
          }
        }

        // ----------------- gift card handling -----------------

        const giftSnap = await tx.reservation.findFirst({
          where: { id: final_reservation_id },
          select: { gift_card_applied: true, gift_card_amount: true },
        });
        if (!totalsAlreadyGiftAdjusted && giftSnap?.gift_card_applied) {
          const pendingGiftCards = await tx.cash_card_transaction.findMany({
            where: {
              reservation_id: final_reservation_id,
              transaction_type: 'DEBIT' as any,
              status: CashCardTransactionStatus.PENDING,
            } as any,
            include: {
              cash_card: {
                select: { id: true, card_number: true, expires_at: true },
              },
            },
          });
          for (const row of pendingGiftCards) {
            if (row.cash_card) {
              assertGiftCardNotExpired(row.cash_card);
            }
          }
        }
        // if (giftSnap?.gift_card_applied) {
        if (!totalsAlreadyGiftAdjusted && giftSnap?.gift_card_applied) {
          const giftRaw = Number(giftSnap.gift_card_amount ?? 0);
          if (Number.isFinite(giftRaw) && giftRaw > 0.001) {
            const applied = Math.min(giftRaw, Math.max(grand_total, 0));
            grand_total = roundMoney(Math.max(grand_total - applied, 0));
          }
        }

        await tx.reservation.update({
          where: { id: final_reservation_id },
          data: {
            sub_total,
            tax_amount,
            discount_amount,
            grand_total,
            customer_id: resolvedCustomerId,
            customer_name: data.customer_name,
            email: data.email,
            phone: data.phone,
            ...(data.partner_id !== undefined
              ? {
                partner_id:
                  data.partner_id != null && Number(data.partner_id) > 0
                    ? Number(data.partner_id)
                    : null,
              }
              : {}),
            ...(data.external_user_id !== undefined
              ? { external_user_id: data.external_user_id ?? null }
              : {}),
          } as Prisma.reservationUncheckedUpdateInput,
        });

        // Build final tax breakdown from persisted active tax rows so summary
        // stays accurate for multi-line / multi-tax tax-exclusive reservations.
        const refreshedTaxRows = await tx.reservation_item_tax.findMany({
          where: {
            reservation_id: final_reservation_id,
            is_deleted: false,
            is_active: true,
          },
          include: {
            tax_type: { select: { id: true, name: true, type: true, value: true } },
          },
        });
        const taxSummaryMap = new Map<
          string,
          { reservation_item_tax_id: number; tax_name: string; tax_amount: number }
        >();
        for (const row of refreshedTaxRows) {
          const nature = row.tax_nature ?? row.tax_type?.type;
          const labelValue =
            row.tax_type?.value != null && row.tax_type?.value !== undefined
              ? Number(row.tax_type.value)
              : Number(row.tax_value ?? 0);
          const taxNameBase = row.tax_type?.name ?? 'Tax';
          const taxName =
            taxNameBase + ' ' + labelValue + (nature === TaxType.PERCENTAGE ? '%' : '');
          const taxKey = `${row.tax_type_id}:${labelValue}:${String(nature ?? '')}`;
          const existingTax = taxSummaryMap.get(taxKey);
          if (existingTax) {
            existingTax.tax_amount += Number(row.tax_amount ?? 0);
          } else {
            taxSummaryMap.set(taxKey, {
              reservation_item_tax_id: row.id,
              tax_name: taxName,
              tax_amount: Number(row.tax_amount ?? 0),
            });
          }
        }
        taxesSummaryFinalList = Array.from(taxSummaryMap.values());

        /* ------------------------------------------------------------------ */
        /* EVENT SEAT GRID: mark RESERVED on event_seat when seats were picked */
        /* ------------------------------------------------------------------ */

        const selectedSeatsForGrid = Array.isArray((data as any).selected_seats)
          ? ((data as any).selected_seats as any[])
          : [];

        if (selectedSeatsForGrid.length > 0) {
          const seatIds = selectedSeatsForGrid
            .map(s => Number((s as any)?.seat_id ?? (s as any)?.seatId))
            .filter(n => Number.isFinite(n) && n > 0) as number[];

          if (seatIds.length > 0) {
            await tx.event_seat.updateMany({
              where: {
                id: { in: seatIds },
                is_deleted: false,
                status: 'AVAILABLE',
              },
              data: { status: 'RESERVED' },
            });
          }
        }

        /* ------------------------------------------------------------------ */
        /* PARTNER AND PAYLATER HANDLING                                      */
        /* ------------------------------------------------------------------ */

        const partnerSnap = await tx.reservation.findFirst({
          where: { id: final_reservation_id },
          select: { partner_id: true },
        });
        const reservationSnap = await tx.reservation.findFirst({
          where: { id: final_reservation_id },
          select: { terminal_id: true },
        });
        let payLaterBusinessUnitId: number | null = null;
        if (reservationSnap?.terminal_id) {
          const terminalSnap = await tx.terminal.findFirst({
            where: { id: reservationSnap.terminal_id, is_deleted: false },
            select: { business_unit_id: true },
          });
          payLaterBusinessUnitId = terminalSnap?.business_unit_id ?? null;
        }
        if (
          !payLaterBusinessUnitId &&
          user?.data_scope?.business_unit &&
          Array.isArray(user.data_scope.business_unit) &&
          user.data_scope.business_unit.length > 0
        ) {
          const scopedBusinessUnitId = Number(user.data_scope.business_unit[0]);
          if (Number.isFinite(scopedBusinessUnitId) && scopedBusinessUnitId > 0) {
            payLaterBusinessUnitId = scopedBusinessUnitId;
          }
        }
        let isPayLaterAllowed: boolean | undefined = undefined;
        if (payLaterBusinessUnitId) {
          const businessUnitSnap = await tx.business_unit.findFirst({
            where: { id: payLaterBusinessUnitId, is_deleted: false, is_active: true },
            select: { is_paylater_allowed: true },
          });
          isPayLaterAllowed = businessUnitSnap?.is_paylater_allowed;
        }

        const showCourierAddon = resolveShowCourierAddonForReservationItems(
          finalItems,
          currentDate.getTime(),
        );
        const courierAddon = showCourierAddon ? await getCourierAddonRow() : null;

        const dbReservationLines = await tx.reservation_item.findMany({
          where: { reservation_id: final_reservation_id, is_deleted: false },
          select: {
            product_id: true,
            schedule_id: true,
            ticket_class_id: true,
            ticket_type_id: true,
            seat_slot_key: true,
            unit_price: true,
            quantity: true,
          },
        });

        return {
          reservation_id: final_reservation_id,
          //order_number: order_number,
          partner_id: partnerSnap?.partner_id ?? null,
          is_paylater_allowed: isPayLaterAllowed,
          expiry_time: expire_date,
          reservation_items: mapClientReservationItemsWithDbUnitPrices(
            data.reservation_items,
            dbReservationLines,
          ),
          summary: {
            sub_total,
            ticket_sub_total,
            addon_subtotal,
            taxes: taxesSummaryFinalList,
            // discounts: [],
            discounts: summaryDiscountEntries,
            grand_total,
          },
          show_courier_addon: showCourierAddon,
          courier_price: courierAddon != null ? Number(courierAddon.price) : null,
          courier_addon:
            courierAddon != null
              ? {
                id: courierAddon.id,
                name: courierAddon.name,
                price: Number(courierAddon.price),
                quantity: 1,
              }
              : null,
        };
      })
      .catch(error => {
        const message = error instanceof Error ? error.message : String(error);
        if (message.includes('check_remaining_capacity_non_negative')) {
          throw new Error(
            'Insufficient capacity. The requested quantity exceeds the available seats for this schedule.',
          );
        }
        logPosBookingFailed(
          {
            operation: 'upsertReservation',
            channel: upsertChannel,
            distributorId: upsertChannel === 'external_api' ? partnerId : null,
            terminalId: upsertChannel === 'pos' ? terminal_id ?? null : null,
            reservationId: data.reservation_id,
          },
          error,
        );
        throw error;
      });
  }

  async getTaxRateByLeafVenue(tx: Prisma.TransactionClient, venue: any): Promise<any> {
    let taxDefs: {
      tax_type_id: number;
      tax_type: TaxType;
      tax_value: number;
      tax_name: string;
    }[] = [];

    switch (venue?.type) {
      case VenueType.BUSINESS_UNIT: {
        const businessUnitTaxes = await tx.business_unit_tax_type.findMany({
          where: {
            business_unit_id: venue.id,
            is_deleted: false,
            is_active: true,
          },
          select: {
            tax_type_id: true,
            tax_type: {
              select: {
                type: true,
                value: true,
                name: true,
              },
            },
          },
        });

        const taxes = businessUnitTaxes.map((tax: any) => ({
          tax_type_id: tax.tax_type_id,
          tax_type: tax.tax_type.type,
          tax_value: tax.tax_type.value,
          tax_name: tax.tax_type.name,
        }));

        taxDefs = taxes;

        break;
      }
      case VenueType.LOCATION: {
        const locationTaxes = await tx.location_tax_type.findMany({
          where: {
            location_id: venue.id,
            is_deleted: false,
            is_active: true,
          },
          select: {
            tax_type_id: true,
            tax_type: {
              select: {
                type: true,
                value: true,
                name: true,
              },
            },
          },
        });

        const taxes = locationTaxes.map((tax: any) => ({
          tax_type_id: tax.tax_type_id,
          tax_type: tax.tax_type.type,
          tax_value: tax.tax_type.value,
          tax_name: tax.tax_type.name,
        }));

        taxDefs = taxes;

        break;
      }
      case VenueType.SUB_LOCATION: {
        const subLocationTaxes = await tx.sub_location_tax_type.findMany({
          where: {
            sub_location_id: venue.id,
            is_deleted: false,
            is_active: true,
          },
          select: {
            tax_type_id: true,
            tax_type: {
              select: {
                type: true,
                value: true,
                name: true,
              },
            },
          },
        });

        const taxes = subLocationTaxes.map((tax: any) => ({
          tax_type_id: tax.tax_type_id,
          tax_type: tax.tax_type.type,
          tax_value: tax.tax_type.value,
          tax_name: tax.tax_type.name,
        }));

        taxDefs = taxes;

        break;
      }
    }

    return taxDefs;
  }

  async processEventItem(
    tx: Prisma.TransactionClient,
    item: any,
    selectedSeatsGlobal: any[],
    final_reservation_id: string,
    saleChannelId: number,
    distributorId?: number | null,
  ): Promise<any> {
    let unit_price: number | null = null;
    let venue: any = null;
    let is_tax_inclusive: boolean | null = null;
    let event_pricing_id: number | null = null;
    let addonAmount = 0;
    const taxesSummary: {
      reservation_item_tax_id: number;
      tax_name: string;
      tax_amount: number;
    }[] = [];

    // ----------------------------------------------
    // get price from schedule
    // ----------------------------------------------
    const priceResult = await getPriceForEvent(
      item.schedule_id ?? 0,
      item.ticket_class.id,
      item.ticket_type.id,
      saleChannelId,
      'REGULAR',
      distributorId,
    );

    unit_price = priceResult.unit_price ?? null;
    venue = priceResult.venue;
    is_tax_inclusive = priceResult.is_tax_inclusive ?? null;
    event_pricing_id = priceResult.event_pricing_id ?? null;

    let baseItemPrice = unit_price != null ? unit_price * item.quantity : 0;
    let finalUnitPrice = unit_price;

    if (item.selected_addons?.length) {
      const regularAddonIds = item.selected_addons
        .map((a: any) => Number(a.id))
        .filter(
          (id: number) => Number.isFinite(id) && id > 0 && !isBypassProductAddonValidation(id),
        );
      const bypassAddonIds = item.selected_addons
        .map((a: any) => Number(a.id))
        .filter(
          (id: number) => Number.isFinite(id) && id > 0 && isBypassProductAddonValidation(id),
        );

      const [regularAddons, bypassAddons] = await Promise.all([
        regularAddonIds.length > 0
          ? tx.addon.findMany({
            where: {
              id: { in: regularAddonIds },
              show_on_product_page: true,
            },
          })
          : Promise.resolve([]),
        bypassAddonIds.length > 0
          ? tx.addon.findMany({
            where: {
              id: { in: bypassAddonIds },
              is_deleted: false,
            },
          })
          : Promise.resolve([]),
      ]);

      const addons = [...regularAddons, ...bypassAddons];
      addonAmount = item.selected_addons.reduce((sum: number, sel: any) => {
        const qty = Number(sel.quantity ?? 0);
        if (!Number.isFinite(qty) || qty <= 0) {
          return sum;
        }
        const dbAddon = addons.find(a => a.id === Number(sel.id));
        if (!dbAddon && !isBypassProductAddonValidation(Number(sel.id))) {
          return sum;
        }
        const unitPrice = dbAddon ? Number(dbAddon.price) : Number(sel.price ?? 0);
        return sum + unitPrice * qty;
      }, 0);
    }

    // ----------------------------------------------
    // get applicable tax rate by leaf venue
    // ----------------------------------------------
    const product = await tx.product.findFirst({
      where: { id: item.product_id, is_deleted: false },
      select: {
        is_tax_inclusive: true,
        business_unit_id: true,
        location_id: true,
        sub_location_id: true,
      },
    });

    const eventOrganiserArrays = await this.getEventOrganiserArrays(tx, item.product_id);

    const leafVenue = getLeafVenue(
      product?.business_unit_id ?? null,
      product?.location_id ?? null,
      product?.sub_location_id ?? null,
    );

    if (leafVenue.id && leafVenue.type) {
      venue = leafVenue;
      is_tax_inclusive = product?.is_tax_inclusive ?? null;
    }

    if (!venue?.id || !venue?.type) {
      throw new Error('Product venue was not found');
    }

    const taxDefs = await this.getTaxRateByLeafVenue(tx, venue);

    // ----------------------------------------------
    // get schedule date, start time, end time
    // ----------------------------------------------
    let scheduleDate = null;
    let scheduleStartTime = null;
    let scheduleEndTime = null;

    if (item.schedule_id) {
      const schedule = await tx.schedule.findFirst({
        where: { id: item.schedule_id, is_active: true },
        select: {
          start_datetime: true,
          end_datetime: true,
        },
      });

      if (schedule) {
        scheduleDate = schedule.start_datetime;
        scheduleStartTime = schedule.start_datetime;
        scheduleEndTime = schedule.end_datetime;
      }
    }

    // ----------------------------------------------
    // get matching event seats
    // ----------------------------------------------

    let effectiveScheduleId = item.schedule_id ?? 0;
    const matchingEventSeats =
      effectiveScheduleId > 0
        ? selectedSeatsGlobal
          .filter(s => eventSeatMatchesReservationItem(s, item))
          .filter(isPhysicalEventSeatPayload)
        : [];

    let effectiveMatchingEventSeats: any[] = matchingEventSeats;
    if (matchingEventSeats.length === 0 && final_reservation_id && effectiveScheduleId > 0) {
      const existingSeatLines = await tx.reservation_item.findMany({
        where: {
          reservation_id: final_reservation_id,
          schedule_id: effectiveScheduleId,
          product_id: item.product_id,
          ticket_class_id: item.ticket_class.id,
          ticket_type_id: item.ticket_type.id,
          is_deleted: false,
          is_active: true,
          NOT: { seat_slot_key: '' },
        },
        select: {
          seat_slot_key: true,
          seat_chart_id: true,
          zone_type: true,
          zone_id: true,
          zone_name: true,
          gate_id: true,
          gate_name: true,
          seat_row_name: true,
          seat_number: true,
          layout_seat_id: true,
        },
      });
      const physicalExistingLines = existingSeatLines.filter(
        row =>
          !isGaEventSeatSlotKey(row.seat_slot_key) &&
          (strSeat(row.layout_seat_id) !== '' ||
            (strSeat(row.seat_row_name) !== '' && strSeat(row.seat_number) !== '')),
      );
      if (physicalExistingLines.length > 0) {
        const cf = strSeat(physicalExistingLines[0]?.seat_chart_id) || '';
        effectiveMatchingEventSeats = physicalExistingLines.map(r =>
          syntheticSeatFromDbReservationLine(r, cf),
        );
      }
    }

    const physicalEventSeats = effectiveMatchingEventSeats.filter(isPhysicalEventSeatPayload);

    const chartFallback =
      physicalEventSeats.length > 0
        ? strSeat(physicalEventSeats[0]?.seat_chart_id ?? physicalEventSeats[0]?.chart_id)
        : '';

    type SeatPlan = {
      slotKey: string;
      seat: any | null;
      lineAddon: number;
      /** EVENT GA / no seat map: one DB row per ticket, priced per unit (qty 1 each). */
      oneUnitPriceLine?: boolean;
    };
    const gaLineCount = Math.max(1, Number(item.quantity) || 1);
    const gaSlotPrefix = `ga:${item.ticket_class.id}:${item.ticket_type.id}:`;
    const seatPlans: SeatPlan[] =
      physicalEventSeats.length > 0
        ? physicalEventSeats.map((s, i) => ({
          slotKey:
            strSeat((s as any).__seat_slot_key) !== ''
              ? strSeat((s as any).__seat_slot_key)
              : buildEventSeatSlotKey(s, chartFallback),
          seat: s,
          lineAddon: i === 0 ? addonAmount : 0,
        }))
        : effectiveScheduleId > 0
          ? Array.from({ length: gaLineCount }, (_, i) => ({
            slotKey: `${gaSlotPrefix}${i}`,
            seat: null,
            lineAddon: i === 0 ? addonAmount : 0,
            oneUnitPriceLine: true,
          }))
          : [{ slotKey: '', seat: null, lineAddon: addonAmount }];

    const addonsForStockCheck = (item.selected_addons ?? []).filter(
      (a: any) => !isBypassProductAddonValidation(Number(a.id)),
    );
    if (addonsForStockCheck.length > 0 && effectiveScheduleId > 0) {
      await this.validateEventAddonScheduleStock(tx, {
        productId: item.product_id,
        scheduleId: effectiveScheduleId,
        reservationId: final_reservation_id,
        excludeReservationItemSlotKey: seatPlans[0]?.slotKey ?? '',
        selectedAddons: addonsForStockCheck,
      });
    }

    if (effectiveScheduleId > 0) {
      if (physicalEventSeats.length > 0) {
        const compositeOr: Prisma.reservation_itemWhereInput[] = [];
        for (const s of physicalEventSeats) {
          const f = await mapSelectedSeatToReservationFields(s, chartFallback);
          if (!f.seat_row_name || !f.seat_number) continue;
          const andClauses: Prisma.reservation_itemWhereInput[] = [
            { schedule_id: effectiveScheduleId },
            { is_deleted: false },
            { seat_row_name: f.seat_row_name },
            { seat_number: f.seat_number },
            {
              OR: [
                { seat_status: reservation_item_seat_status.SOLD },
                // { seat_status: reservation_item_seat_status.RESERVED },
                {
                  seat_status: reservation_item_seat_status.RESERVED,
                  OR: [{ seat_release_time: null }, { seat_release_time: { gt: new Date() } }],
                },
                {
                  seat_status: reservation_item_seat_status.HOLD,
                  seat_release_time: { gt: new Date() },
                },
              ],
            },
            { reservation_id: { not: final_reservation_id } },
          ];
          if (f.seat_chart_id) {
            andClauses.push({ seat_chart_id: f.seat_chart_id });
          }
          if (f.zone_id) {
            andClauses.push({ zone_id: f.zone_id });
          }
          if (f.layout_seat_id) {
            andClauses.push({ layout_seat_id: f.layout_seat_id });
          }
          compositeOr.push({ AND: andClauses });
        }
        if (compositeOr.length > 0) {
          const hit = await tx.reservation_item.findFirst({
            where: { OR: compositeOr },
            select: {
              id: true,
              seat_row_name: true,
              seat_number: true,
              layout_seat_id: true,
              seat_status: true,
              seat_release_time: true,
            },
          });
          if (hit) {
            const hitRow = strSeat(hit.seat_row_name);
            const hitNumber = strSeat(hit.seat_number);
            const hitLayoutId = strSeat((hit as any).layout_seat_id);
            let payloadSeatLabel = '';
            for (const selectedSeat of physicalEventSeats) {
              const mappedSeat = await mapSelectedSeatToReservationFields(
                selectedSeat,
                chartFallback,
              );
              const mappedLayoutId = strSeat(mappedSeat.layout_seat_id);
              const mappedRow = strSeat(mappedSeat.seat_row_name);
              const mappedNumber = strSeat(mappedSeat.seat_number);
              if (
                (hitLayoutId && mappedLayoutId && hitLayoutId === mappedLayoutId) ||
                (hitRow && hitNumber && mappedRow === hitRow && mappedNumber === hitNumber)
              ) {
                payloadSeatLabel = strSeat(selectedSeat?.sl_seat_name ?? selectedSeat?.label);
                if (payloadSeatLabel) break;
              }
            }
            const preferredSubmittedSeatLabel =
              physicalEventSeats
                .map(seat => strSeat(seat?.sl_seat_name ?? seat?.seat_name ?? seat?.label))
                .find(label => label.length > 0 && /[A-Za-z]/.test(label)) ||
              physicalEventSeats
                .map(seat => strSeat(seat?.sl_seat_name ?? seat?.seat_name ?? seat?.label))
                .find(label => label.length > 0) ||
              '';
            const isUsefulSeatLabel = (label: string): boolean => {
              const v = strSeat(label);
              if (!v) return false;
              if (/[A-Za-z]/.test(v)) return true;
              if (v.includes('-') && /[A-Za-z]/.test(v)) return true;
              return false;
            };
            const blockedSeatCandidate =
              payloadSeatLabel ||
              preferredSubmittedSeatLabel ||
              (hitRow && hitNumber ? `${hitRow}-${hitNumber}` : '');
            const blockedSeat = isUsefulSeatLabel(blockedSeatCandidate) ? blockedSeatCandidate : '';
            const statusText = String(hit.seat_status ?? '').toUpperCase();
            const releaseAt =
              (statusText === reservation_item_seat_status.RESERVED ||
                statusText === reservation_item_seat_status.HOLD) &&
                hit.seat_release_time
                ? ` until ${new Date(hit.seat_release_time).toISOString()}`
                : '';
            throw new AppError(
              blockedSeat
                ? `Selected seat ${blockedSeat} is ${String(hit.seat_status).toLowerCase()}${releaseAt}`
                : `One or more selected seats are already reserved for this schedule`,
              409,
            );
          }
        }

        await softDeleteAddonsForReservationItemWhere(tx, {
          reservation_id: final_reservation_id,
          schedule_id: effectiveScheduleId,
          product_id: item.product_id,
          ticket_class_id: item.ticket_class.id,
          ticket_type_id: item.ticket_type.id,
          seat_slot_key: '',
        });
        await tx.reservation_item.updateMany({
          where: {
            reservation_id: final_reservation_id,
            schedule_id: effectiveScheduleId,
            product_id: item.product_id,
            ticket_class_id: item.ticket_class.id,
            ticket_type_id: item.ticket_type.id,
            seat_slot_key: '',
          },
          data: { is_deleted: true },
        });

        const keys = seatPlans.map(p => p.slotKey).filter(k => k !== '');
        await softDeleteAddonsForReservationItemWhere(tx, {
          reservation_id: final_reservation_id,
          schedule_id: effectiveScheduleId,
          product_id: item.product_id,
          ticket_class_id: item.ticket_class.id,
          ticket_type_id: item.ticket_type.id,
          seat_slot_key: { not: '' },
          NOT: { seat_slot_key: { in: keys } },
        });
        await tx.reservation_item.updateMany({
          where: {
            reservation_id: final_reservation_id,
            schedule_id: effectiveScheduleId,
            product_id: item.product_id,
            ticket_class_id: item.ticket_class.id,
            ticket_type_id: item.ticket_type.id,
            seat_slot_key: { not: '' },
            NOT: { seat_slot_key: { in: keys } },
          },
          data: { is_deleted: true },
        });
      } else {
        const allowedGaKeys = seatPlans.map(p => p.slotKey);
        await softDeleteAddonsForReservationItemWhere(tx, {
          reservation_id: final_reservation_id,
          schedule_id: effectiveScheduleId,
          product_id: item.product_id,
          ticket_class_id: item.ticket_class.id,
          ticket_type_id: item.ticket_type.id,
          NOT: { seat_slot_key: { in: allowedGaKeys } },
        });
        await tx.reservation_item.updateMany({
          where: {
            reservation_id: final_reservation_id,
            schedule_id: effectiveScheduleId,
            product_id: item.product_id,
            ticket_class_id: item.ticket_class.id,
            ticket_type_id: item.ticket_type.id,
            NOT: { seat_slot_key: { in: allowedGaKeys } },
          },
          data: { is_deleted: true },
        });
      }
    }

    // ----------------------------------------------
    // insert reservation item, tax and addons
    // ----------------------------------------------

    for (let planIdx = 0; planIdx < seatPlans.length; planIdx++) {
      const plan = seatPlans[planIdx];
      if (plan == null) continue;
      const isPerUnitEventLine = !!plan.seat || !!plan.oneUnitPriceLine;

      let lineUnitPrice = unit_price;
      let lineEventPricingId = event_pricing_id;
      if (plan.seat && isPhysicalEventSeatPayload(plan.seat) && effectiveScheduleId > 0) {
        const seatPriceResult = await resolveEventSeatLinePrice(
          effectiveScheduleId,
          item.ticket_class.id,
          item.ticket_type.id,
          saleChannelId,
          plan.seat,
          distributorId,
        );
        if (seatPriceResult.unit_price != null) {
          lineUnitPrice = seatPriceResult.unit_price;
        }
        if (seatPriceResult.event_pricing_id != null) {
          lineEventPricingId = seatPriceResult.event_pricing_id;
        }
        if (seatPriceResult.venue) {
          venue = seatPriceResult.venue;
        }
        if (seatPriceResult.is_tax_inclusive != null) {
          is_tax_inclusive = seatPriceResult.is_tax_inclusive;
        }
      }

      if (lineUnitPrice === null) {
        throw new Error('Price was not found for this event');
      }

      const lineBaseItemPrice = isPerUnitEventLine ? lineUnitPrice : baseItemPrice;
      const lineQty = isPerUnitEventLine ? 1 : item.quantity;
      const lineAddon = plan.lineAddon;

      const taxesArrLine = taxDefs.map((t: any) => ({
        ...t,
        tax_amount: undefined as number | undefined,
      }));

      let taxableAmount = lineBaseItemPrice + lineAddon;
      let totalTaxAmount = 0;
      let totalPrice = 0;

      if (is_tax_inclusive) {
        const percentageTaxes = taxesArrLine.filter((t: any) => t.tax_type === TaxType.PERCENTAGE);
        const fixedTaxes = taxesArrLine.filter((t: any) => t.tax_type === TaxType.FIXED);

        const totalPercent = percentageTaxes.reduce((a: any, t: any) => a + t.tax_value, 0);
        const totalFixed = fixedTaxes.reduce((a: any, t: any) => a + t.tax_value, 0);

        const baseAmount =
          totalPercent > 0
            ? (taxableAmount - totalFixed) / (1 + totalPercent / 100)
            : taxableAmount - totalFixed;

        taxableAmount = baseAmount;

        for (const tax of taxesArrLine) {
          tax.tax_amount =
            tax.tax_type === TaxType.PERCENTAGE
              ? (tax.tax_value / 100) * baseAmount
              : tax.tax_value;
        }

        totalTaxAmount = taxesArrLine.reduce((a: any, t: any) => a + (t.tax_amount ?? 0), 0);
        totalPrice = baseAmount + totalTaxAmount;
      } else {
        for (const tax of taxesArrLine) {
          tax.tax_amount =
            tax.tax_type === TaxType.PERCENTAGE
              ? (tax.tax_value / 100) * taxableAmount
              : tax.tax_value;
        }

        totalTaxAmount = taxesArrLine.reduce((a: any, t: any) => a + (t.tax_amount ?? 0), 0);
        totalPrice = taxableAmount + totalTaxAmount;
      }

      const lineFinalUnitPrice = isPerUnitEventLine ? lineUnitPrice : finalUnitPrice;

      const seatReleaseTime = plan.seat ? new Date(Date.now() + 10 * 60 * 1000) : null;

      const seatFieldPayload =
        plan.seat && isPhysicalEventSeatPayload(plan.seat)
          ? await mapSelectedSeatToReservationFields(plan.seat, chartFallback)
          : {
            seat_chart_id: null as string | null,
            zone_type: null as reservation_seat_zone_type | null,
            zone_id: null as string | null,
            zone_name: null as string | null,
            gate_id: null as string | null,
            gate_name: null as string | null,
            seat_row_name: '',
            seat_number: '',
            layout_seat_id: null as string | null,
          };

      const reservationItem = await tx.reservation_item.upsert({
        where: {
          reservation_item_unique: {
            reservation_id: final_reservation_id,
            schedule_id: effectiveScheduleId,
            product_id: item.product_id,
            ticket_class_id: item.ticket_class.id,
            ticket_type_id: item.ticket_type.id,
            seat_slot_key: plan.slotKey,
          },
        },
        update: {
          quantity: lineQty,
          unit_price: lineFinalUnitPrice ?? 0,
          total_price: totalPrice,
          tax_amount: totalTaxAmount,
          addon_amount: lineAddon,
          ...({
            event_organiser_id: eventOrganiserArrays.eventOrganiserIds,
            event_organiser_name: eventOrganiserArrays.eventOrganiserNames,
          } as any),
          date: scheduleDate,
          start_time: scheduleStartTime,
          end_time: scheduleEndTime,
          is_deleted: (item as any).is_deleted ?? false,
          is_tax_exclusive: !is_tax_inclusive,
          linked_product_id: (item as any).linked_product_id ?? undefined,
          seat_slot_key: plan.slotKey,
          product_type: 'EVENT',
          seat_chart_id: seatFieldPayload.seat_chart_id,
          zone_type: seatFieldPayload.zone_type,
          zone_id: seatFieldPayload.zone_id,
          zone_name: seatFieldPayload.zone_name,
          gate_id: seatFieldPayload.gate_id,
          gate_name: seatFieldPayload.gate_name,
          seat_row_name: seatFieldPayload.seat_row_name,
          seat_number: seatFieldPayload.seat_number,
          seat_release_time: seatReleaseTime,
          layout_seat_id: seatFieldPayload.layout_seat_id,
          seat_status: plan.seat ? reservation_item_seat_status.HOLD : null,
          event_pricing:
            lineEventPricingId != null && lineEventPricingId > 0
              ? { connect: { id: lineEventPricingId } }
              : { disconnect: true },
          course_days: [],
          event_organiser_id: [],
          event_organiser_name: [],
        },
        create: (() => {
          const createData: any = {
            reservation: {
              connect: { id: final_reservation_id },
            },
            product: {
              connect: { id: item.product_id },
            },
            ticket_class: {
              connect: { id: item.ticket_class.id },
            },
            ticket_type: {
              connect: { id: item.ticket_type.id },
            },
            quantity: lineQty,
            unit_price: lineFinalUnitPrice ?? 0,
            total_price: totalPrice,
            tax_amount: totalTaxAmount,
            addon_amount: lineAddon,
            ...({
              event_organiser_id: eventOrganiserArrays.eventOrganiserIds,
              event_organiser_name: eventOrganiserArrays.eventOrganiserNames,
            } as any),
            date: scheduleDate,
            start_time: scheduleStartTime,
            end_time: scheduleEndTime,
            is_deleted: (item as any).is_deleted ?? false,
            is_tax_exclusive: !is_tax_inclusive,
            private_session_display_name: (item as any).private_session_display_name ?? undefined,
            seat_slot_key: plan.slotKey,
            product_type: 'EVENT',
            seat_chart_id: seatFieldPayload.seat_chart_id ?? undefined,
            zone_type: seatFieldPayload.zone_type ?? undefined,
            zone_id: seatFieldPayload.zone_id ?? undefined,
            zone_name: seatFieldPayload.zone_name ?? undefined,
            gate_id: seatFieldPayload.gate_id ?? undefined,
            gate_name: seatFieldPayload.gate_name ?? undefined,
            seat_row_name: seatFieldPayload.seat_row_name,
            seat_number: seatFieldPayload.seat_number,
            seat_release_time: seatReleaseTime ?? undefined,
            layout_seat_id: seatFieldPayload.layout_seat_id ?? undefined,
            seat_status: plan.seat ? reservation_item_seat_status.HOLD : undefined,
            course_days: [],
            event_organiser_id: [],
            event_organiser_name: [],
          };

          if (lineEventPricingId != null && lineEventPricingId > 0) {
            createData.event_pricing = { connect: { id: lineEventPricingId } };
          }

          if ((item as any).linked_product_id) {
            createData.linked_product = { connect: { id: (item as any).linked_product_id } };
          }
          if ((item as any).private_session_config_id) {
            createData.private_session_config = {
              connect: { id: (item as any).private_session_config_id },
            };
          }

          if (effectiveScheduleId > 0) {
            createData.schedule = {
              connect: { id: effectiveScheduleId },
            };
          } else {
            const firstScheduleId =
              (item as any).course_schedule_ids &&
                Array.isArray((item as any).course_schedule_ids) &&
                (item as any).course_schedule_ids.length > 0
                ? (item as any).course_schedule_ids[0]
                : null;

            if (firstScheduleId && firstScheduleId > 0) {
              createData.schedule = {
                connect: { id: firstScheduleId },
              };
            } else {
              throw new Error(
                'Schedule is required for this reservation item. For date-based courses, ensure course schedule IDs contain valid schedule IDs',
              );
            }
          }

          return createData;
        })(),
        select: { id: true },
      });

      for (const tax of taxesArrLine) {
        const savedTax = await tx.reservation_item_tax.upsert({
          where: {
            reservation_item_tax_unique: {
              reservation_item_id: reservationItem.id,
              tax_type_id: tax.tax_type_id,
            },
          },
          create: {
            reservation_id: final_reservation_id,
            reservation_item_id: reservationItem.id,
            tax_type_id: tax.tax_type_id,
            tax_nature: tax.tax_type,
            tax_value: tax.tax_value,
            tax_amount: tax.tax_amount,
          },
          update: {
            tax_value: tax.tax_value,
            tax_amount: tax.tax_amount,
            is_active: true,
            is_deleted: false,
          },
        });

        taxesSummary.push({
          reservation_item_tax_id: savedTax.id,
          tax_name:
            tax.tax_name + ' ' + tax.tax_value + (tax.tax_type === TaxType.PERCENTAGE ? '%' : ''),
          tax_amount: Number(savedTax.tax_amount ?? 0),
        });
      }

      const bypassAddonId = BYPASS_PRODUCT_ADDON_VALIDATION_ID;
      const bypassSel = (item.selected_addons ?? []).find(
        (a: any) => Number(a.id) === bypassAddonId,
      );
      const bypassQty = Number(bypassSel?.quantity ?? 0);

      if (bypassSel && Number.isFinite(bypassQty) && bypassQty > 0) {
        let bypassUnitPrice = Number(bypassSel.price ?? 0);
        if (!Number.isFinite(bypassUnitPrice) || bypassUnitPrice < 0) {
          const bypassRow = await tx.addon.findFirst({
            where: { id: bypassAddonId, is_deleted: false },
            select: { price: true },
          });
          bypassUnitPrice = Number(bypassRow?.price ?? 0);
        }

        await saveReservationItemAddon(tx, {
          reservation_id: final_reservation_id,
          reservation_item_id: reservationItem.id,
          addon_id: bypassAddonId,
          product_id: item.product_id,
          unit_price: bypassUnitPrice,
          quantity: bypassQty,
          total_price: bypassUnitPrice * bypassQty,
        });
      } else {
        await tx.reservation_item_addons.updateMany({
          where: {
            reservation_item_id: reservationItem.id,
            addon_id: bypassAddonId,
            is_deleted: false,
          },
          data: { is_deleted: true, is_active: false },
        });
      }

      const selectedAddons = item.selected_addons ?? [];

      const addonIds = selectedAddons
        .map((a: any) => Number(a.id))
        .filter(
          (id: number) => Number.isFinite(id) && id > 0 && !isBypassProductAddonValidation(id),
        );

      const addonConfigs =
        addonIds.length > 0
          ? await tx.addon.findMany({
            where: {
              id: {
                in: addonIds,
              },
            },
            select: {
              id: true,
              quantity_equals_ticket_count: true,
            },
          })
          : [];

      for (const addon of selectedAddons) {
        if (isBypassProductAddonValidation(Number(addon.id))) {
          continue;
        }

        const qty = Number(addon.quantity ?? 0);

        if (!Number.isFinite(qty) || qty <= 0) {
          continue;
        }

        const addonConfig = addonConfigs.find(a => a.id === Number(addon.id));

        const quantityEqualsTicketCount = Boolean(addonConfig?.quantity_equals_ticket_count);

        // ------------------------------------------
        // PER TICKET ADDON
        // ------------------------------------------
        if (quantityEqualsTicketCount) {
          const shouldAttachAddon = planIdx < qty;

          if (!shouldAttachAddon) {
            continue;
          }

          await saveReservationItemAddon(tx, {
            reservation_id: final_reservation_id,
            reservation_item_id: reservationItem.id,
            addon_id: Number(addon.id),
            product_id: item.product_id,
            unit_price: addon.price,
            quantity: 1,
            total_price: addon.price,
          });
        }

        // ------------------------------------------
        // NORMAL SINGLE ROW
        // ------------------------------------------
        else {
          if (planIdx !== 0) {
            continue;
          }

          if (effectiveScheduleId > 0) {
            await tx.reservation_item_addons.updateMany({
              where: {
                reservation_id: final_reservation_id,
                addon_id: Number(addon.id),
                is_deleted: false,
                NOT: { reservation_item_id: reservationItem.id },
                reservation_item: {
                  product_id: item.product_id,
                  schedule_id: effectiveScheduleId,
                  ticket_class_id: item.ticket_class.id,
                  ticket_type_id: item.ticket_type.id,
                  is_deleted: false,
                },
              },
              data: { is_deleted: true, is_active: false },
            });
          }

          await syncReservationItemAddonUnitRows(tx, {
            reservation_id: final_reservation_id,
            reservation_item_id: reservationItem.id,
            addon_id: Number(addon.id),
            product_id: item.product_id,
            unit_price: addon.price,
            rowCount: qty,
          });
        }
      }

      const activeAddonIdsForThisLine = new Set<number>();
      for (const addon of selectedAddons) {
        if (isBypassProductAddonValidation(Number(addon.id))) {
          continue;
        }
        const qty = Number(addon.quantity ?? 0);
        if (!Number.isFinite(qty) || qty <= 0) {
          continue;
        }
        const addonConfig = addonConfigs.find(a => a.id === Number(addon.id));
        const quantityEqualsTicketCount = Boolean(addonConfig?.quantity_equals_ticket_count);
        if (quantityEqualsTicketCount) {
          if (planIdx < qty) {
            activeAddonIdsForThisLine.add(Number(addon.id));
          }
        } else if (planIdx === 0) {
          activeAddonIdsForThisLine.add(Number(addon.id));
        }
      }

      await tx.reservation_item_addons.updateMany({
        where: {
          reservation_item_id: reservationItem.id,
          is_deleted: false,
          addon_id: {
            notIn: [bypassAddonId, ...activeAddonIdsForThisLine],
          },
        },
        data: { is_deleted: true, is_active: false },
      });
    }

    return taxesSummary;
  }

  async processCourseItem(
    tx: Prisma.TransactionClient,
    item: any,
    productRecord: any,
    data: any,
    final_reservation_id: string,
  ): Promise<any> {
    let unit_price: number | null = null;
    let venue: any = null;
    let is_tax_inclusive: boolean | null = null;
    let isSessionBased = false;
    let addonAmount = 0;
    const taxesSummary: {
      reservation_item_tax_id: number;
      tax_name: string;
      tax_amount: number;
    }[] = [];

    const coursePricingForProduct = await tx.course_pricing.findMany({
      where: {
        product_id: item.product_id,
        is_deleted: false,
        is_active: true,
      },
      select: {
        id: true,
        pricing_type: true,
        days_per_week: true,
        session_count: true,
      },
    });
    const isWeekly = coursePricingForProduct.some(
      (cp: any) => cp.pricing_type === 'WEEKLY' || (!cp.pricing_type && cp.days_per_week),
    );
    isSessionBased = coursePricingForProduct.some(
      (cp: any) => cp.pricing_type === 'SESSION_BASED' || cp.session_count,
    );

    if (item.base_price_card_id) {
      const priceResult = await getPriceFromPriceCard(
        item.base_price_card_id,
        item.product_id,
        item.ticket_class.id,
        item.ticket_type.id,
      );
      unit_price = priceResult.unit_price;
      venue = priceResult.venue;
      is_tax_inclusive = priceResult.is_tax_inclusive;
    } else if (!isWeekly) {
      const courseScheduleIds = (item as any).course_schedule_ids;
      const firstScheduleId =
        courseScheduleIds && Array.isArray(courseScheduleIds) && courseScheduleIds.length > 0
          ? courseScheduleIds[0]
          : (item.schedule_id ?? 0);

      if (firstScheduleId > 0) {
        const priceResult = await getPrice(
          firstScheduleId,
          item.ticket_class.id,
          item.ticket_type.id,
        );
        unit_price = priceResult.unit_price ?? null;
        venue = priceResult.venue;
        is_tax_inclusive = priceResult.is_tax_inclusive ?? null;
      } else {
        unit_price = null;
      }
    } else {
      if (item.base_price_card_id) {
        const priceResult = await getPriceFromPriceCard(
          item.base_price_card_id,
          item.product_id,
          item.ticket_class.id,
          item.ticket_type.id,
        );
        unit_price = priceResult.unit_price;
        venue = priceResult.venue;
        is_tax_inclusive = priceResult.is_tax_inclusive;
      } else {
        const productRecord = await tx.product.findFirst({
          where: { id: item.product_id, is_deleted: false },
          select: { base_price_card_id: true },
        });

        if (productRecord?.base_price_card_id) {
          const priceResult = await getPriceFromPriceCard(
            productRecord.base_price_card_id,
            item.product_id,
            item.ticket_class.id,
            item.ticket_type.id,
          );
          unit_price = priceResult.unit_price;
          venue = priceResult.venue;
          is_tax_inclusive = priceResult.is_tax_inclusive;
        } else {
          const priceResult = await getPrice(
            item.schedule_id ?? 0,
            item.ticket_class.id,
            item.ticket_type.id,
          );
          unit_price = priceResult.unit_price ?? null;
          venue = priceResult.venue;
          is_tax_inclusive = priceResult.is_tax_inclusive ?? null;
        }
      }
    }

    if (unit_price === null || unit_price === 0) {
      throw new Error('Price was not found for this product with the selected price card');
    }

    const product = await tx.product.findFirst({
      where: { id: item.product_id, is_deleted: false },
      select: {
        is_tax_inclusive: true,
        business_unit_id: true,
        location_id: true,
        sub_location_id: true,
      },
    });
    const leafVenue = getLeafVenue(
      product?.business_unit_id ?? null,
      product?.location_id ?? null,
      product?.sub_location_id ?? null,
    );
    if (leafVenue.id && leafVenue.type) {
      venue = leafVenue;
      is_tax_inclusive = product?.is_tax_inclusive ?? null;
    }

    if (!venue?.id || !venue?.type) {
      throw new Error('Product venue was not found');
    }

    const taxDefs = await this.getTaxRateByLeafVenue(tx, venue);

    let baseItemPrice = unit_price * item.quantity;
    let finalUnitPrice = unit_price;

    if (isSessionBased && (item as any).course_session_count) {
      const sessionCount = (item as any).course_session_count;
      baseItemPrice = unit_price * sessionCount;
      finalUnitPrice = baseItemPrice;
    }

    let scheduleDate = null;
    let scheduleStartTime = null;
    let scheduleEndTime = null;

    if (item.schedule_id) {
      const schedule = await tx.schedule.findFirst({
        where: { id: item.schedule_id, is_active: true },
        select: {
          start_datetime: true,
          product_time_slot: {
            select: {
              time_slot_range: {
                select: { start_time: true, end_time: true },
              },
            },
          },
        },
      });

      if (schedule) {
        scheduleDate = schedule.start_datetime;
        scheduleStartTime = schedule.product_time_slot?.time_slot_range?.start_time;
        scheduleEndTime = schedule.product_time_slot?.time_slot_range?.end_time;
      }
    }

    if (item.schedule_id && item.schedule_id > 0) {
      const isSessionBasedCourse = (item as any).course_session_count;
      if (!isSessionBasedCourse) {
        await this.ensureInstructorAvailable(tx, item.product_id, item.schedule_id);
      }
    }

    const isFlexibleCourse = productRecord?.course_type === 'FLEXIBLE';
    const courseFlexibleStartDate =
      isFlexibleCourse && data.selected_date ? new Date(data.selected_date as string | Date) : null;

    if (item.selected_addons?.length) {
      const addons = await tx.addon.findMany({
        where: {
          id: { in: item.selected_addons.map((a: any) => a.id) },
          show_on_product_page: true,
        },
      });

      addonAmount = addons.reduce((sum: any, addon: any) => {
        const qty = item.selected_addons.find((a: any) => a.id === addon.id)?.quantity ?? 0;
        return sum + Number(addon.price) * qty;
      }, 0);
    }

    let effectiveScheduleId = item.schedule_id ?? 0;

    const taxesArrLine = taxDefs.map((t: any) => ({
      ...t,
      tax_amount: undefined as number | undefined,
    }));

    let taxableAmount = baseItemPrice + addonAmount;
    let totalTaxAmount = 0;
    let totalPrice = 0;

    if (is_tax_inclusive) {
      const percentageTaxes = taxesArrLine.filter((t: any) => t.tax_type === TaxType.PERCENTAGE);
      const fixedTaxes = taxesArrLine.filter((t: any) => t.tax_type === TaxType.FIXED);

      const totalPercent = percentageTaxes.reduce((a: any, t: any) => a + t.tax_value, 0);
      const totalFixed = fixedTaxes.reduce((a: any, t: any) => a + t.tax_value, 0);

      const baseAmount =
        totalPercent > 0
          ? (taxableAmount - totalFixed) / (1 + totalPercent / 100)
          : taxableAmount - totalFixed;

      taxableAmount = baseAmount;

      for (const tax of taxesArrLine) {
        tax.tax_amount =
          tax.tax_type === TaxType.PERCENTAGE ? (tax.tax_value / 100) * baseAmount : tax.tax_value;
      }

      totalTaxAmount = taxesArrLine.reduce((a: any, t: any) => a + (t.tax_amount ?? 0), 0);
      totalPrice = baseAmount + totalTaxAmount;
    } else {
      for (const tax of taxesArrLine) {
        tax.tax_amount =
          tax.tax_type === TaxType.PERCENTAGE
            ? (tax.tax_value / 100) * taxableAmount
            : tax.tax_value;
      }

      totalTaxAmount = taxesArrLine.reduce((a: any, t: any) => a + (t.tax_amount ?? 0), 0);
      totalPrice = taxableAmount + totalTaxAmount;
    }

    const reservationItem = await tx.reservation_item.upsert({
      where: {
        reservation_item_unique: {
          reservation_id: item.reservation_id,
          schedule_id: effectiveScheduleId,
          product_id: item.product_id,
          ticket_class_id: item.ticket_class.id,
          ticket_type_id: item.ticket_type.id,
          seat_slot_key: '',
        },
      },
      update: {
        quantity: item.quantity,
        unit_price: finalUnitPrice ?? 0,
        total_price: totalPrice,
        tax_amount: totalTaxAmount,
        addon_amount: addonAmount,
        date: scheduleDate,
        start_time: scheduleStartTime,
        end_time: scheduleEndTime,
        course_flexible_start_date: courseFlexibleStartDate,
        course_days: (item as any).course_days || [],
        course_session_count: (item as any).course_session_count || null,
        is_deleted: (item as any).is_deleted ?? false,
        is_tax_exclusive: !is_tax_inclusive,
        private_session_display_name: (item as any).private_session_display_name ?? undefined,
        linked_product_id: (item as any).linked_product_id ?? undefined,
        private_session_config_id: (item as any).private_session_config_id ?? undefined,
        ...(Array.isArray((item as any).private_session_slots) && {
          private_session_slots: (item as any).private_session_slots as object,
        }),

        product_type: productRecord?.product_type ?? null,
      },
      create: (() => {
        const createData: any = {
          reservation: {
            connect: { id: final_reservation_id },
          },
          product: {
            connect: { id: item.product_id },
          },
          ticket_class: {
            connect: { id: item.ticket_class.id },
          },
          ticket_type: {
            connect: { id: item.ticket_type.id },
          },
          quantity: item.quantity,
          unit_price: finalUnitPrice ?? 0,
          total_price: totalPrice,
          tax_amount: totalTaxAmount,
          addon_amount: addonAmount,
          date: scheduleDate,
          start_time: scheduleStartTime,
          end_time: scheduleEndTime,
          course_flexible_start_date: courseFlexibleStartDate,
          course_days: (item as any).course_days || [],
          course_session_count: (item as any).course_session_count || null,
          is_deleted: (item as any).is_deleted ?? false,
          is_tax_exclusive: !is_tax_inclusive,
          private_session_display_name: (item as any).private_session_display_name ?? undefined,
          product_type: productRecord?.product_type ?? undefined,
        };

        if ((item as any).linked_product_id) {
          createData.linked_product = { connect: { id: (item as any).linked_product_id } };
        }
        if ((item as any).private_session_config_id) {
          createData.private_session_config = {
            connect: { id: (item as any).private_session_config_id },
          };
        }

        if (effectiveScheduleId > 0) {
          createData.schedule = {
            connect: { id: effectiveScheduleId },
          };
        } else {
          const firstScheduleId =
            (item as any).course_schedule_ids &&
              Array.isArray((item as any).course_schedule_ids) &&
              (item as any).course_schedule_ids.length > 0
              ? (item as any).course_schedule_ids[0]
              : null;

          if (firstScheduleId && firstScheduleId > 0) {
            createData.schedule = {
              connect: { id: firstScheduleId },
            };
          } else {
            throw new Error(
              'Schedule is required for this reservation item. For date-based courses, ensure course schedule IDs contain valid schedule IDs',
            );
          }
        }

        return createData;
      })(),
      select: { id: true },
    });

    for (const tax of taxesArrLine) {
      const savedTax = await tx.reservation_item_tax.upsert({
        where: {
          reservation_item_tax_unique: {
            reservation_item_id: reservationItem.id,
            tax_type_id: tax.tax_type_id,
          },
        },
        create: {
          reservation_id: final_reservation_id,
          reservation_item_id: reservationItem.id,
          tax_type_id: tax.tax_type_id,
          tax_nature: tax.tax_type,
          tax_value: tax.tax_value,
          tax_amount: tax.tax_amount,
        },
        update: {
          tax_value: tax.tax_value,
          tax_amount: tax.tax_amount,
          is_active: true,
          is_deleted: false,
        },
      });

      taxesSummary.push({
        reservation_item_tax_id: savedTax.id,
        tax_name:
          tax.tax_name + ' ' + tax.tax_value + (tax.tax_type === TaxType.PERCENTAGE ? '%' : ''),
        tax_amount: Number(savedTax.tax_amount ?? 0),
      });
    }

    if (item.selected_addons?.length > 0) {
      for (const addon of item.selected_addons) {
        await saveReservationItemAddon(tx, {
          reservation_id: final_reservation_id,
          reservation_item_id: reservationItem.id,
          addon_id: Number(addon.id),
          product_id: item.product_id,
          unit_price: addon.price,
          quantity: addon.quantity,
          total_price: addon.price * addon.quantity,
        });
      }
    }

    return taxesSummary;
  }

  async processPrivateSessionItem(
    tx: Prisma.TransactionClient,
    item: any,
    final_reservation_id: string,
  ): Promise<any> {
    let unit_price: number | null = null;
    let venue: any = null;
    let is_tax_inclusive: boolean | null = null;
    let isSessionBased = false;
    let addonAmount = 0;
    const taxesSummary: {
      reservation_item_tax_id: number;
      tax_name: string;
      tax_amount: number;
    }[] = [];

    const priceResult = await getPriceFromPriceCard(
      item.base_price_card_id,
      item.product_id,
      item.ticket_class.id,
      item.ticket_type.id,
    );
    unit_price = priceResult.unit_price ?? null;
    venue = priceResult.venue;
    is_tax_inclusive = priceResult.is_tax_inclusive ?? null;

    if (unit_price === null || unit_price === 0) {
      throw new Error('Price was not found for this product with the selected price card');
    }

    if (!venue?.id || !venue?.type) {
      throw new Error('Product venue was not found');
    }

    let baseItemPrice = unit_price * item.quantity;
    let finalUnitPrice = unit_price;

    let scheduleDate = null;
    let scheduleStartTime = null;
    let scheduleEndTime = null;

    if (item.schedule_id) {
      const schedule = await tx.schedule.findFirst({
        where: { id: item.schedule_id, is_active: true },
        select: {
          start_datetime: true,
          product_time_slot: {
            select: {
              time_slot_range: {
                select: { start_time: true, end_time: true },
              },
            },
          },
        },
      });

      if (schedule) {
        scheduleDate = schedule.start_datetime;
        scheduleStartTime = schedule.product_time_slot?.time_slot_range?.start_time;
        scheduleEndTime = schedule.product_time_slot?.time_slot_range?.end_time;
      }
    }

    if (isSessionBased && (item as any).course_session_count) {
      const sessionCount = (item as any).course_session_count;
      baseItemPrice = unit_price * sessionCount;
      finalUnitPrice = baseItemPrice;
    }

    const privateSlotsForPricing = (item as any).private_session_slots as
      | Array<{ date: string | Date; fromTime?: string; toTime?: string }>
      | undefined;

    if (Array.isArray(privateSlotsForPricing) && privateSlotsForPricing.length > 0) {
      const configId = (item as any).private_session_config_id;
      let pricingType: string = 'FIXED';
      if (configId) {
        const config = await tx.private_session_config.findFirst({
          where: { id: configId, is_deleted: false },
          select: { pricing_type: true },
        });
        if (config?.pricing_type) pricingType = config.pricing_type;
      }
      let multiplier: number;
      if (pricingType === 'PER_HOUR') {
        let totalMinutes = 0;
        for (const s of privateSlotsForPricing) {
          const from = s.fromTime != null ? this.parseTimeToMinutes(String(s.fromTime)) : 0;
          const to = s.toTime != null ? this.parseTimeToMinutes(String(s.toTime)) : 0;
          totalMinutes += Math.max(0, to - from);
        }
        multiplier = totalMinutes / 60;
      } else if (pricingType === 'PER_MINUTE') {
        let totalMinutes = 0;
        for (const s of privateSlotsForPricing) {
          const from = s.fromTime != null ? this.parseTimeToMinutes(String(s.fromTime)) : 0;
          const to = s.toTime != null ? this.parseTimeToMinutes(String(s.toTime)) : 0;
          totalMinutes += Math.max(0, to - from);
        }
        multiplier = totalMinutes;
      } else {
        // FIXED: price per slot (per date)
        multiplier = privateSlotsForPricing.length;
      }
      baseItemPrice = unit_price * multiplier;
      finalUnitPrice = baseItemPrice;
    }

    const taxDefs = await this.getTaxRateByLeafVenue(tx, venue);

    if (item.selected_addons?.length) {
      const addons = await tx.addon.findMany({
        where: {
          id: { in: item.selected_addons.map((a: any) => a.id) },
          show_on_product_page: true,
        },
      });

      addonAmount = addons.reduce((sum: any, addon: any) => {
        const qty = item.selected_addons.find((a: any) => a.id === addon.id)?.quantity ?? 0;
        return sum + Number(addon.price) * qty;
      }, 0);
    }

    let effectiveScheduleId = item.schedule_id ?? 0;
    if (effectiveScheduleId === 0 && (item as any).private_session_config_id) {
      effectiveScheduleId = await getOrCreatePrivateSessionScheduleId(tx, item.product_id);
    }

    const taxesArrLine = taxDefs.map((t: any) => ({
      ...t,
      tax_amount: undefined as number | undefined,
    }));

    let taxableAmount = baseItemPrice + addonAmount;
    let totalTaxAmount = 0;
    let totalPrice = 0;

    if (is_tax_inclusive) {
      const percentageTaxes = taxesArrLine.filter((t: any) => t.tax_type === TaxType.PERCENTAGE);
      const fixedTaxes = taxesArrLine.filter((t: any) => t.tax_type === TaxType.FIXED);

      const totalPercent = percentageTaxes.reduce((a: any, t: any) => a + t.tax_value, 0);
      const totalFixed = fixedTaxes.reduce((a: any, t: any) => a + t.tax_value, 0);

      const baseAmount =
        totalPercent > 0
          ? (taxableAmount - totalFixed) / (1 + totalPercent / 100)
          : taxableAmount - totalFixed;

      taxableAmount = baseAmount;

      for (const tax of taxesArrLine) {
        tax.tax_amount =
          tax.tax_type === TaxType.PERCENTAGE ? (tax.tax_value / 100) * baseAmount : tax.tax_value;
      }

      totalTaxAmount = taxesArrLine.reduce((a: any, t: any) => a + (t.tax_amount ?? 0), 0);
      totalPrice = baseAmount + totalTaxAmount;
    } else {
      for (const tax of taxesArrLine) {
        tax.tax_amount =
          tax.tax_type === TaxType.PERCENTAGE
            ? (tax.tax_value / 100) * taxableAmount
            : tax.tax_value;
      }

      totalTaxAmount = taxesArrLine.reduce((a: any, t: any) => a + (t.tax_amount ?? 0), 0);
      totalPrice = taxableAmount + totalTaxAmount;
    }

    const reservationItem = await tx.reservation_item.upsert({
      where: {
        reservation_item_unique: {
          reservation_id: final_reservation_id,
          schedule_id: effectiveScheduleId,
          product_id: item.product_id,
          ticket_class_id: item.ticket_class.id,
          ticket_type_id: item.ticket_type.id,
          seat_slot_key: '',
        },
      },
      update: {
        quantity: item.quantity,
        unit_price: finalUnitPrice ?? 0,
        total_price: totalPrice,
        tax_amount: totalTaxAmount,
        addon_amount: addonAmount,
        date: scheduleDate,
        start_time: scheduleStartTime,
        end_time: scheduleEndTime,
        course_days: (item as any).course_days || [],
        course_session_count: (item as any).course_session_count || null,
        is_deleted: (item as any).is_deleted ?? false,
        is_tax_exclusive: !is_tax_inclusive,
        private_session_display_name: (item as any).private_session_display_name ?? undefined,
        linked_product_id: (item as any).linked_product_id ?? undefined,
        private_session_config_id: (item as any).private_session_config_id ?? undefined,
        ...(Array.isArray((item as any).private_session_slots) && {
          private_session_slots: (item as any).private_session_slots as object,
        }),
      },
      create: (() => {
        const createData: any = {
          reservation: {
            connect: { id: final_reservation_id },
          },
          product: {
            connect: { id: item.product_id },
          },
          ticket_class: {
            connect: { id: item.ticket_class.id },
          },
          ticket_type: {
            connect: { id: item.ticket_type.id },
          },
          quantity: item.quantity,
          unit_price: finalUnitPrice ?? 0,
          total_price: totalPrice,
          tax_amount: totalTaxAmount,
          addon_amount: addonAmount,
          date: scheduleDate,
          start_time: scheduleStartTime,
          end_time: scheduleEndTime,

          course_days: (item as any).course_days || [],
          course_session_count: (item as any).course_session_count || null,
          is_deleted: (item as any).is_deleted ?? false,
          is_tax_exclusive: !is_tax_inclusive,
          private_session_display_name: (item as any).private_session_display_name ?? undefined,
        };

        if ((item as any).linked_product_id) {
          createData.linked_product = { connect: { id: (item as any).linked_product_id } };
        }
        if ((item as any).private_session_config_id) {
          createData.private_session_config = {
            connect: { id: (item as any).private_session_config_id },
          };
        }

        if (effectiveScheduleId > 0) {
          createData.schedule = {
            connect: { id: effectiveScheduleId },
          };
        } else {
          const firstScheduleId =
            (item as any).course_schedule_ids &&
              Array.isArray((item as any).course_schedule_ids) &&
              (item as any).course_schedule_ids.length > 0
              ? (item as any).course_schedule_ids[0]
              : null;

          if (firstScheduleId && firstScheduleId > 0) {
            createData.schedule = {
              connect: { id: firstScheduleId },
            };
          } else {
            throw new Error(
              'Schedule is required for this reservation item. For date-based courses, ensure course schedule IDs contain valid schedule IDs',
            );
          }
        }

        return createData;
      })(),
      select: { id: true },
    });

    for (const tax of taxesArrLine) {
      const savedTax = await tx.reservation_item_tax.upsert({
        where: {
          reservation_item_tax_unique: {
            reservation_item_id: reservationItem.id,
            tax_type_id: tax.tax_type_id,
          },
        },
        create: {
          reservation_id: final_reservation_id,
          reservation_item_id: reservationItem.id,
          tax_type_id: tax.tax_type_id,
          tax_nature: tax.tax_type,
          tax_value: tax.tax_value,
          tax_amount: tax.tax_amount,
        },
        update: {
          tax_value: tax.tax_value,
          tax_amount: tax.tax_amount,
          is_active: true,
          is_deleted: false,
        },
      });

      taxesSummary.push({
        reservation_item_tax_id: savedTax.id,
        tax_name:
          tax.tax_name + ' ' + tax.tax_value + (tax.tax_type === TaxType.PERCENTAGE ? '%' : ''),
        tax_amount: Number(savedTax.tax_amount ?? 0),
      });
    }

    if (item.selected_addons?.length > 0) {
      for (const addon of item.selected_addons) {
        await saveReservationItemAddon(tx, {
          reservation_id: final_reservation_id,
          reservation_item_id: reservationItem.id,
          addon_id: Number(addon.id),
          product_id: item.product_id,
          unit_price: addon.price,
          quantity: addon.quantity,
          total_price: addon.price * addon.quantity,
        });
      }
    }

    if (
      Array.isArray((item as any).private_session_slots) &&
      (item as any).private_session_slots.length > 0 &&
      reservationItem.id
    ) {
      await tx.reservation_item.update({
        where: { id: reservationItem.id },
        data: { private_session_slots: (item as any).private_session_slots as object },
      });
    }

    return taxesSummary;
  }

  async processSingleItem(
    tx: Prisma.TransactionClient,
    item: any,
    final_reservation_id: string,
    productRecord: any,
  ): Promise<any> {
    let unit_price: number | null = null;
    let venue: any = null;
    let is_tax_inclusive: boolean | null = null;
    let addonAmount = 0;
    const taxesSummary: {
      reservation_item_tax_id: number;
      tax_name: string;
      tax_amount: number;
    }[] = [];

    const priceResult = await getPrice(
      item.schedule_id ?? 0,
      item.ticket_class.id,
      item.ticket_type.id,
    );
    unit_price = priceResult.unit_price ?? null;
    venue = priceResult.venue;
    is_tax_inclusive = priceResult.is_tax_inclusive ?? null;

    if (unit_price === null || unit_price === 0) {
      throw new Error('Price was not found for this product with the selected price card');
    }

    if (!venue?.id || !venue?.type) {
      throw new Error('Product venue was not found');
    }

    let baseItemPrice = unit_price * item.quantity;
    let finalUnitPrice = unit_price;

    let scheduleDate = null;
    let scheduleStartTime = null;
    let scheduleEndTime = null;

    if (item.schedule_id) {
      const schedule = await tx.schedule.findFirst({
        where: { id: item.schedule_id, is_active: true },
        select: {
          start_datetime: true,
          end_datetime: true,
          product_time_slot: {
            select: {
              time_slot_range: {
                select: { start_time: true, end_time: true },
              },
            },
          },
        },
      });

      if (schedule?.start_datetime) {
        const startBaseDate = new Date(schedule.start_datetime);
        const endBaseDate = new Date(schedule.end_datetime ?? schedule.start_datetime);

        const startTime = schedule.product_time_slot?.time_slot_range?.start_time;

        const endTime = schedule.product_time_slot?.time_slot_range?.end_time;

        scheduleDate = startBaseDate;

        // START TIME
        if (startTime) {
          const start = new Date(startTime);

          scheduleStartTime = new Date(startBaseDate);

          scheduleStartTime.setHours(start.getHours(), start.getMinutes(), start.getSeconds(), 0);
        } else {
          scheduleStartTime = startBaseDate;
        }

        // END TIME
        if (endTime) {
          const end = new Date(endTime);

          scheduleEndTime = new Date(endBaseDate);

          scheduleEndTime.setHours(end.getHours(), end.getMinutes(), end.getSeconds(), 0);
        } else if (schedule.end_datetime) {
          scheduleEndTime = endBaseDate;
        }
      }
    }

    const taxDefs = await this.getTaxRateByLeafVenue(tx, venue);

    if (item.selected_addons?.length) {
      const addons = await tx.addon.findMany({
        where: {
          id: { in: item.selected_addons.map((a: any) => a.id) },
          show_on_product_page: true,
        },
      });

      addonAmount = addons.reduce((sum: any, addon: any) => {
        const qty = item.selected_addons.find((a: any) => a.id === addon.id)?.quantity ?? 0;
        return sum + Number(addon.price) * qty;
      }, 0);
    }

    const taxesArrLine = taxDefs.map((t: any) => ({
      ...t,
      tax_amount: undefined as number | undefined,
    }));

    let taxableAmount = baseItemPrice + addonAmount;
    let totalTaxAmount = 0;
    let totalPrice = 0;

    if (is_tax_inclusive) {
      const percentageTaxes = taxesArrLine.filter((t: any) => t.tax_type === TaxType.PERCENTAGE);
      const fixedTaxes = taxesArrLine.filter((t: any) => t.tax_type === TaxType.FIXED);

      const totalPercent = percentageTaxes.reduce((a: any, t: any) => a + t.tax_value, 0);
      const totalFixed = fixedTaxes.reduce((a: any, t: any) => a + t.tax_value, 0);

      const baseAmount =
        totalPercent > 0
          ? (taxableAmount - totalFixed) / (1 + totalPercent / 100)
          : taxableAmount - totalFixed;

      taxableAmount = baseAmount;

      for (const tax of taxesArrLine) {
        tax.tax_amount =
          tax.tax_type === TaxType.PERCENTAGE ? (tax.tax_value / 100) * baseAmount : tax.tax_value;
      }

      totalTaxAmount = taxesArrLine.reduce((a: any, t: any) => a + (t.tax_amount ?? 0), 0);
      totalPrice = baseAmount + totalTaxAmount;
    } else {
      for (const tax of taxesArrLine) {
        tax.tax_amount =
          tax.tax_type === TaxType.PERCENTAGE
            ? (tax.tax_value / 100) * taxableAmount
            : tax.tax_value;
      }

      totalTaxAmount = taxesArrLine.reduce((a: any, t: any) => a + (t.tax_amount ?? 0), 0);
      totalPrice = taxableAmount + totalTaxAmount;
    }

    const reservationItem = await tx.reservation_item.upsert({
      where: {
        reservation_item_unique: {
          reservation_id: final_reservation_id,
          schedule_id: item.schedule_id,
          product_id: item.product_id,
          ticket_class_id: item.ticket_class.id,
          ticket_type_id: item.ticket_type.id,
          seat_slot_key: '',
        },
      },
      update: {
        quantity: item.quantity,
        unit_price: finalUnitPrice ?? 0,
        total_price: totalPrice,
        tax_amount: totalTaxAmount,
        addon_amount: addonAmount,
        date: scheduleDate,
        start_time: scheduleStartTime,
        end_time: scheduleEndTime,
        is_deleted: (item as any).is_deleted ?? false,
        is_tax_exclusive: !is_tax_inclusive,
        linked_product_id: (item as any).linked_product_id ?? undefined,
        product_type: productRecord?.product_type ?? null,
      },
      create: (() => {
        const createData: any = {
          reservation: {
            connect: { id: final_reservation_id },
          },
          product: {
            connect: { id: item.product_id },
          },
          ticket_class: {
            connect: { id: item.ticket_class.id },
          },
          ticket_type: {
            connect: { id: item.ticket_type.id },
          },
          quantity: item.quantity,
          unit_price: finalUnitPrice ?? 0,
          total_price: totalPrice,
          tax_amount: totalTaxAmount,
          addon_amount: addonAmount,
          date: scheduleDate,
          start_time: scheduleStartTime,
          end_time: scheduleEndTime,
          is_deleted: (item as any).is_deleted ?? false,
          is_tax_exclusive: !is_tax_inclusive,
          product_type: productRecord?.product_type ?? undefined,
          course_days: [],
          event_organiser_id: [],
          event_organiser_name: [],
        };

        if ((item as any).linked_product_id) {
          createData.linked_product = { connect: { id: (item as any).linked_product_id } };
        }

        if (item.schedule_id > 0) {
          createData.schedule = {
            connect: { id: item.schedule_id },
          };
        } else {
          const firstScheduleId =
            (item as any).course_schedule_ids &&
              Array.isArray((item as any).course_schedule_ids) &&
              (item as any).course_schedule_ids.length > 0
              ? (item as any).course_schedule_ids[0]
              : null;

          if (firstScheduleId && firstScheduleId > 0) {
            createData.schedule = {
              connect: { id: firstScheduleId },
            };
          } else {
            throw new Error(
              'Schedule is required for this reservation item. For date-based courses, ensure course schedule IDs contain valid schedule IDs',
            );
          }
        }

        return createData;
      })(),
      select: { id: true },
    });

    for (const tax of taxesArrLine) {
      const savedTax = await tx.reservation_item_tax.upsert({
        where: {
          reservation_item_tax_unique: {
            reservation_item_id: reservationItem.id,
            tax_type_id: tax.tax_type_id,
          },
        },
        create: {
          reservation_id: final_reservation_id,
          reservation_item_id: reservationItem.id,
          tax_type_id: tax.tax_type_id,
          tax_nature: tax.tax_type,
          tax_value: tax.tax_value,
          tax_amount: tax.tax_amount,
        },
        update: {
          tax_value: tax.tax_value,
          tax_amount: tax.tax_amount,
          is_active: true,
          is_deleted: false,
        },
      });

      taxesSummary.push({
        reservation_item_tax_id: savedTax.id,
        tax_name:
          tax.tax_name + ' ' + tax.tax_value + (tax.tax_type === TaxType.PERCENTAGE ? '%' : ''),
        tax_amount: Number(savedTax.tax_amount ?? 0),
      });
    }

    if (item.selected_addons?.length > 0) {
      for (const addon of item.selected_addons) {
        await saveReservationItemAddon(tx, {
          reservation_id: final_reservation_id,
          reservation_item_id: reservationItem.id,
          addon_id: Number(addon.id),
          product_id: item.product_id,
          unit_price: addon.price,
          quantity: addon.quantity,
          total_price: addon.price * addon.quantity,
        });
      }
    }

    return taxesSummary;
  }

  async processCashCardItem(
    tx: Prisma.TransactionClient,
    item: any,
    final_reservation_id: string,
    productRecord: any,
  ): Promise<any> {
    const cashCardQty = Math.max(Number(item.quantity || 0), 0);
    if (cashCardQty > 0) {
      await cashCardService.assertMaxCardsPerTransaction(Number(item.product_id), cashCardQty, {
        tx,
      });
    }

    let addonAmount = 0;
    const taxesSummary: {
      reservation_item_tax_id: number;
      tax_name: string;
      tax_amount: number;
    }[] = [];

    const basePriceCardId = productRecord?.base_price_card_id ?? null;
    if (!basePriceCardId) {
      throw new Error('Price card was not found for this gift card product');
    }

    const priceResult = await getPriceFromPriceCard(
      basePriceCardId,
      item.product_id,
      item.ticket_class.id,
      item.ticket_type.id,
    );

    const unit_price = priceResult.unit_price ?? null;
    let venue = priceResult.venue;
    let is_tax_inclusive = priceResult.is_tax_inclusive ?? null;

    if (unit_price === null || unit_price === 0) {
      throw new Error('Price was not found for this product with the selected price card');
    }

    let effectiveScheduleId = item.schedule_id ?? 0;
    if (effectiveScheduleId <= 0) {
      effectiveScheduleId = await getOrCreatePrivateSessionScheduleId(tx, item.product_id);
    }

    const schedule = await tx.schedule.findFirst({
      where: { id: effectiveScheduleId, is_active: true },
      select: {
        start_datetime: true,
        product_time_slot: {
          select: {
            time_slot_range: {
              select: { start_time: true, end_time: true },
            },
          },
        },
      },
    });

    const scheduleDate = schedule?.start_datetime ?? null;
    const scheduleStartTime = schedule?.product_time_slot?.time_slot_range?.start_time ?? null;
    const scheduleEndTime = schedule?.product_time_slot?.time_slot_range?.end_time ?? null;

    const product = await tx.product.findFirst({
      where: { id: item.product_id, is_deleted: false },
      select: {
        is_tax_inclusive: true,
        business_unit_id: true,
        location_id: true,
        sub_location_id: true,
      },
    });
    const leafVenue = getLeafVenue(
      product?.business_unit_id ?? null,
      product?.location_id ?? null,
      product?.sub_location_id ?? null,
    );
    if (leafVenue.id && leafVenue.type) {
      venue = leafVenue;
      is_tax_inclusive = product?.is_tax_inclusive ?? null;
    }

    if (!venue?.id || !venue?.type) {
      throw new Error('Product venue was not found');
    }

    const taxDefs = await this.getTaxRateByLeafVenue(tx, venue);

    if (item.selected_addons?.length) {
      const addons = await tx.addon.findMany({
        where: {
          id: { in: item.selected_addons.map((a: any) => a.id) },
          show_on_product_page: true,
        },
      });
      addonAmount = addons.reduce((sum: any, addon: any) => {
        const qty = item.selected_addons.find((a: any) => a.id === addon.id)?.quantity ?? 0;
        return sum + Number(addon.price) * qty;
      }, 0);
    }

    const taxesArrLine = taxDefs.map((t: any) => ({
      ...t,
      tax_amount: undefined as number | undefined,
    }));

    const baseItemPrice = Number(unit_price) * item.quantity;
    let taxableAmount = baseItemPrice + addonAmount;
    let totalTaxAmount = 0;
    let totalPrice = 0;

    if (is_tax_inclusive) {
      const percentageTaxes = taxesArrLine.filter((t: any) => t.tax_type === TaxType.PERCENTAGE);
      const fixedTaxes = taxesArrLine.filter((t: any) => t.tax_type === TaxType.FIXED);
      const totalPercent = percentageTaxes.reduce((a: any, t: any) => a + t.tax_value, 0);
      const totalFixed = fixedTaxes.reduce((a: any, t: any) => a + t.tax_value, 0);
      const baseAmount =
        totalPercent > 0
          ? (taxableAmount - totalFixed) / (1 + totalPercent / 100)
          : taxableAmount - totalFixed;

      taxableAmount = baseAmount;
      for (const tax of taxesArrLine) {
        tax.tax_amount =
          tax.tax_type === TaxType.PERCENTAGE ? (tax.tax_value / 100) * baseAmount : tax.tax_value;
      }
      totalTaxAmount = taxesArrLine.reduce((a: any, t: any) => a + (t.tax_amount ?? 0), 0);
      totalPrice = baseAmount + totalTaxAmount;
    } else {
      for (const tax of taxesArrLine) {
        tax.tax_amount =
          tax.tax_type === TaxType.PERCENTAGE
            ? (tax.tax_value / 100) * taxableAmount
            : tax.tax_value;
      }
      totalTaxAmount = taxesArrLine.reduce((a: any, t: any) => a + (t.tax_amount ?? 0), 0);
      totalPrice = taxableAmount + totalTaxAmount;
    }

    const reservationItem = await tx.reservation_item.upsert({
      where: {
        reservation_item_unique: {
          reservation_id: final_reservation_id,
          schedule_id: effectiveScheduleId,
          product_id: item.product_id,
          ticket_class_id: item.ticket_class.id,
          ticket_type_id: item.ticket_type.id,
          seat_slot_key: '',
        },
      },
      update: {
        quantity: item.quantity,
        unit_price: unit_price ?? 0,
        total_price: totalPrice,
        tax_amount: totalTaxAmount,
        addon_amount: addonAmount,
        date: scheduleDate,
        start_time: scheduleStartTime,
        end_time: scheduleEndTime,
        is_deleted: (item as any).is_deleted ?? false,
        is_tax_exclusive: !is_tax_inclusive,
        linked_product_id: (item as any).linked_product_id ?? undefined,
        product_type: productRecord?.product_type ?? null,
      },
      create: {
        reservation: { connect: { id: final_reservation_id } },
        schedule: { connect: { id: effectiveScheduleId } },
        product: { connect: { id: item.product_id } },
        ticket_class: { connect: { id: item.ticket_class.id } },
        ticket_type: { connect: { id: item.ticket_type.id } },
        quantity: item.quantity,
        unit_price: unit_price ?? 0,
        total_price: totalPrice,
        tax_amount: totalTaxAmount,
        addon_amount: addonAmount,
        date: scheduleDate,
        start_time: scheduleStartTime,
        end_time: scheduleEndTime,
        is_deleted: (item as any).is_deleted ?? false,
        is_tax_exclusive: !is_tax_inclusive,
        product_type: productRecord?.product_type ?? undefined,
        course_days: [],
        event_organiser_id: [],
        event_organiser_name: [],
      },
      select: { id: true },
    });

    for (const tax of taxesArrLine) {
      const savedTax = await tx.reservation_item_tax.upsert({
        where: {
          reservation_item_tax_unique: {
            reservation_item_id: reservationItem.id,
            tax_type_id: tax.tax_type_id,
          },
        },
        create: {
          reservation_id: final_reservation_id,
          reservation_item_id: reservationItem.id,
          tax_type_id: tax.tax_type_id,
          tax_nature: tax.tax_type,
          tax_value: tax.tax_value,
          tax_amount: tax.tax_amount,
        },
        update: {
          tax_value: tax.tax_value,
          tax_amount: tax.tax_amount,
          is_active: true,
          is_deleted: false,
        },
      });
      taxesSummary.push({
        reservation_item_tax_id: savedTax.id,
        tax_name:
          tax.tax_name + ' ' + tax.tax_value + (tax.tax_type === TaxType.PERCENTAGE ? '%' : ''),
        tax_amount: Number(savedTax.tax_amount ?? 0),
      });
    }

    if (item.selected_addons?.length > 0) {
      for (const addon of item.selected_addons) {
        await saveReservationItemAddon(tx, {
          reservation_id: final_reservation_id,
          reservation_item_id: reservationItem.id,
          addon_id: Number(addon.id),
          product_id: item.product_id,
          unit_price: addon.price,
          quantity: addon.quantity,
          total_price: addon.price * addon.quantity,
        });
      }
    }

    return taxesSummary;
  }

  private async ensureInstructorAvailable(
    tx: any,
    productId: number,
    scheduleId: number,
  ): Promise<void> {
    const schedule = await tx.schedule.findFirst({
      where: { id: scheduleId },
      select: {
        date: true,
        product_time_slot: {
          select: {
            time_slot_range_id: true,
            time_slot_range: { select: { start_time: true, end_time: true } },
          },
        },
        product: {
          select: { product_type: true },
        },
      },
    });

    if (!schedule || schedule.product.product_type !== 'COURSE') return;

    const dayStart = moment(schedule.date).startOf('day');
    const startMin =
      moment(schedule.product_time_slot.time_slot_range.start_time).hours() * 60 +
      moment(schedule.product_time_slot.time_slot_range.start_time).minutes();
    const endMin =
      moment(schedule.product_time_slot.time_slot_range.end_time).hours() * 60 +
      moment(schedule.product_time_slot.time_slot_range.end_time).minutes();

    const courseInstructors = await tx.course_instructor.findMany({
      where: { product_id: productId },
      select: { instructor_id: true },
    });

    const instructorIds = courseInstructors.map((i: any) => i.instructor_id);

    const instructors = await tx.users.findMany({
      where: { id: { in: instructorIds }, is_active: true, is_deleted: false, is_instructor: true },
      select: { id: true, shift_start_time: true, shift_end_time: true },
    });

    const toMinutes = (d: Date) => moment(d).hours() * 60 + moment(d).minutes();

    const shiftValid = instructors.filter((inst: any) => {
      if (!inst.shift_start_time || !inst.shift_end_time) return true;

      const shiftStartMin = toMinutes(inst.shift_start_time);
      const shiftEndMin = toMinutes(inst.shift_end_time);

      if (shiftStartMin <= shiftEndMin) {
        return startMin >= shiftStartMin && endMin <= shiftEndMin;
      }
      return startMin >= shiftStartMin || endMin <= shiftEndMin;
    });

    if (!shiftValid.length) {
      console.log(
        `No instructors available for this slot (schedule ${scheduleId}, product ${productId}) - continuing without instructor check`,
      );
      return;
    }

    const busy = await tx.course_schedule.findMany({
      where: {
        instructor_id: { in: shiftValid.map((i: any) => i.id) },
        date: { gte: dayStart.toDate(), lt: dayStart.clone().endOf('day').toDate() },
        is_deleted: false,
        is_active: true,
        time_slot_id: schedule.product_time_slot.time_slot_range_id,
      },
      select: { instructor_id: true },
    });

    const busySet = new Set(busy.map((b: any) => b.instructor_id));
    const availableExists = shiftValid.some((i: any) => !busySet.has(i.id));

    if (!availableExists) {
      console.log(
        `No available instructors for this slot (schedule ${scheduleId}, product ${productId}) - continuing without instructor check`,
      );
      return;
    }
  }

  async holdReservation(user: AuthenticatedRequest['user'], reservationId: string): Promise<any> {
    const currentDate = new Date();
    const { organization } = user.data_scope;
    const existingReservation = await prisma.reservation.findFirst({
      where: {
        id: reservationId,
        is_deleted: false,
        is_active: true,
        expires_at: {
          gte: currentDate,
        },
      },
      select: {
        id: true,
        hold_count: true,
        expires_at: true,
      },
    });

    if (!existingReservation) {
      throw new Error('Reservation was not found or has expired');
    }

    const orgRecord = await prisma.organization.findFirst({
      where: {
        id: organization,
        is_deleted: false,
        is_active: true,
      },
      select: {
        reservation_hold_duration_mins: true,
      },
    });

    if (!orgRecord) {
      throw new Error('Organization was not found');
    }

    const holdDurationMins = orgRecord.reservation_hold_duration_mins ?? 0;
    const holdExpiresAt = new Date(currentDate.getTime() + holdDurationMins * 60000);

    const updatedReservation = await prisma.$transaction(async tx => {
      const updated = await tx.reservation.update({
        where: { id: existingReservation.id },
        data: {
          status: reservation_status.ON_HOLD,
          hold_count: {
            increment: 1,
          },
          expires_at: holdExpiresAt,
        },
      });

      await tx.reservation_item.updateMany({
        where: {
          reservation_id: existingReservation.id,
          is_deleted: false,
          is_active: true,
          seat_slot_key: { not: '' },
          seat_status: {
            in: [reservation_item_seat_status.RESERVED, reservation_item_seat_status.HOLD],
          },
        },
        data: {
          seat_status: reservation_item_seat_status.HOLD,
          seat_release_time: holdExpiresAt,
        },
      });

      return updated;
    });

    return {
      reservation_id: updatedReservation.id,
      expire_date: updatedReservation.expires_at,
    };
  }

  async activateReservation(reservationId: string): Promise<any> {
    const currentDate = new Date();
    const existingReservation = await prisma.reservation.findFirst({
      where: {
        id: reservationId,
        is_deleted: false,
        is_active: true,
        status: reservation_status.ON_HOLD,
        expires_at: {
          gte: currentDate,
        },
      },
      select: {
        id: true,
      },
    });

    if (!existingReservation) {
      throw new Error('Reservation was not found, already active or expired');
    }

    const updatedReservation = await prisma.reservation.update({
      where: { id: existingReservation.id },
      data: {
        status: reservation_status.ACTIVE,
      },
      select: {
        id: true,
        status: true,
        expires_at: true,
      },
    });

    return {
      reservation_id: updatedReservation.id,
      status: updatedReservation.status,
      expire_date: updatedReservation.expires_at,
    };
  }

  async cancelReservation(reservationId: string): Promise<any> {
    // const currentDate = new Date();
    const existingReservation = await prisma.reservation.findFirst({
      where: {
        id: reservationId,
        is_deleted: false,
        is_active: true,
        // expires_at: {
        //   gte: currentDate,
        // },
      },
      select: {
        id: true,
        hold_count: true,
        expires_at: true,
      },
    });

    if (!existingReservation) {
      throw new Error('Reservation was not found, has expired, or was already cancelled');
    }

    await prisma.$transaction(async tx => {
      await tx.reservation_item.updateMany({
        where: {
          reservation_id: existingReservation.id,
        },
        data: {
          is_deleted: true,
          is_active: false,
        },
      });

      await tx.reservation.update({
        where: { id: existingReservation.id },
        data: {
          status: reservation_status.CANCELLED,
          is_active: false,
        },
      });
    });
  }

  async releaseReservationEventSeats(reservationId: string): Promise<{
    reservation_id: string;
    released_seat_cells: number;
    cleared_reservation_item_lines: number;
  }> {
    const rid = reservationId;
    if (
      !rid ||
      typeof rid !== 'string' ||
      !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(rid)
    ) {
      throw new Error('Reservation ID must be a valid number');
    }

    return await prisma.$transaction(async tx => {
      const seatLines = await tx.reservation_item.findMany({
        where: {
          reservation_id: rid,
          is_deleted: false,
          is_active: true,
          seat_slot_key: { not: '' },
          product: { product_type: product_type.EVENT, is_deleted: false },
          seat_status: {
            in: [reservation_item_seat_status.RESERVED, reservation_item_seat_status.HOLD],
          },
        },
        select: {
          schedule_id: true,
          seat_row_name: true,
          seat_number: true,
          seat_chart_id: true,
          zone_id: true,
          layout_seat_id: true,
        },
      });

      const bySchedule = new Map<number, SeatLineForBooked[]>();
      for (const raw of seatLines) {
        const rowName = strSeat(raw.seat_row_name);
        const seatNum = strSeat(raw.seat_number);
        const lid = strSeat(raw.layout_seat_id);
        if (!lid && (!rowName || !seatNum)) continue;

        const line: SeatLineForBooked = {
          schedule_id: raw.schedule_id,
          seat_row_name: rowName,
          seat_number: seatNum,
          zone_id: raw.zone_id != null ? strSeat(raw.zone_id) : null,
          layout_seat_id: lid || null,
        };
        const arr = bySchedule.get(raw.schedule_id) ?? [];
        arr.push(line);
        bySchedule.set(raw.schedule_id, arr);
      }

      await this.releaseEventSeatsForReservedHoldLines(tx, bySchedule);

      const cleared = await tx.reservation_item.updateMany({
        where: {
          reservation_id: rid,
          is_deleted: false,
          is_active: true,
          seat_slot_key: { not: '' },
          product: { product_type: product_type.EVENT, is_deleted: false },
          seat_status: {
            in: [reservation_item_seat_status.RESERVED, reservation_item_seat_status.HOLD],
          },
        },
        data: {
          seat_status: null,
          seat_release_time: null,
        },
      });

      let releasedCells = 0;
      for (const [, scheduleLines] of bySchedule) {
        releasedCells += scheduleLines.length;
      }

      return {
        reservation_id: rid,
        released_seat_cells: releasedCells,
        cleared_reservation_item_lines: cleared.count,
      };
    });
  }

  private async releaseEventSeatsForReservedHoldLines(
    tx: Prisma.TransactionClient,
    linesBySchedule: Map<number, SeatLineForBooked[]>,
  ): Promise<void> {
    for (const [scheduleId, scheduleLines] of linesBySchedule) {
      const ec = await tx.event_config.findFirst({
        where: { schedule_id: scheduleId, is_deleted: false },
        select: { id: true, layout_id: true },
      });
      if (!ec?.layout_id) continue;

      const screenLayout = await tx.screen_layout.findFirst({
        where: { id: ec.layout_id, is_deleted: false },
        select: { layout_seats: true },
      });
      const layoutSeats = screenLayout?.layout_seats as unknown;
      if (!Array.isArray(layoutSeats)) continue;

      const coordsToRelease = new Set<string>();
      for (const line of scheduleLines) {
        const coords = resolveGridCoordsForBookedLine(line, ec, layoutSeats);
        if (coords) coordsToRelease.add(`${coords.row}_${coords.col}`);
      }

      for (const key of coordsToRelease) {
        const [rs, cs] = key.split('_');
        const row = Number(rs);
        const col = Number(cs);
        if (!Number.isFinite(row) || !Number.isFinite(col)) continue;

        await tx.event_seat.updateMany({
          where: {
            event_id: ec.id,
            row,
            col,
            is_deleted: false,
            status: event_seat_status.RESERVED,
          },
          data: { status: event_seat_status.AVAILABLE },
        });
      }
    }
  }

  private async loadEventSeatLinesForReservation(
    tx: Prisma.TransactionClient,
    reservationId: string,
  ): Promise<EventSeatLineForCheckout[]> {
    const rows = await tx.reservation_item.findMany({
      where: {
        reservation_id: reservationId,
        is_deleted: false,
        is_active: true,
        seat_slot_key: { not: '' },
        product: { product_type: product_type.EVENT, is_deleted: false },
      },
      select: {
        schedule_id: true,
        seat_row_name: true,
        seat_number: true,
        seat_chart_id: true,
        zone_id: true,
        layout_seat_id: true,
      },
    });

    return rows.filter(
      (row): row is typeof row & { schedule_id: number } => row.schedule_id != null,
    );
  }

  private async buildSeatDetailsByReservationIds(
    reservationIds: string[],
  ): Promise<Map<string, ReservationSeatListDetail[]>> {
    const uniqueIds = [
      ...new Set(reservationIds.map(id => String(id ?? '').trim()).filter(Boolean)),
    ];
    if (uniqueIds.length === 0) return new Map();

    const items = await prisma.reservation_item.findMany({
      where: {
        reservation_id: { in: uniqueIds },
        is_deleted: false,
        is_active: true,
        seat_slot_key: { not: '' },
      },
      select: {
        reservation_id: true,
        seat_row_name: true,
        seat_number: true,
        zone_name: true,
        ticket_class: { select: { name: true } },
      },
      orderBy: [{ seat_row_name: 'asc' }, { seat_number: 'asc' }],
    });

    const map = new Map<string, ReservationSeatListDetail[]>();
    for (const item of items) {
      const seatLabel = formatReservationSeatLabel(item.seat_row_name, item.seat_number);
      if (!seatLabel) continue;

      const detail: ReservationSeatListDetail = {
        seat_number: seatLabel,
        class_name: strSeat(item.ticket_class?.name) || '—',
        zone_name: strSeat(item.zone_name) || null,
      };
      const list = map.get(item.reservation_id) ?? [];
      list.push(detail);
      map.set(item.reservation_id, list);
    }

    return map;
  }

  private async assertNoConflictingReservationSeatLinesAtCheckout(
    tx: Prisma.TransactionClient,
    reservationId: string,
    seatLines: EventSeatLineForCheckout[],
  ): Promise<void> {
    const compositeOr: Prisma.reservation_itemWhereInput[] = [];

    for (const line of seatLines) {
      const rowName = strSeat(line.seat_row_name);
      const seatNum = strSeat(line.seat_number);
      if (!rowName || !seatNum) continue;

      const andClauses: Prisma.reservation_itemWhereInput[] = [
        { schedule_id: line.schedule_id },
        { is_deleted: false },
        { is_active: true },
        { seat_row_name: rowName },
        { seat_number: seatNum },
        {
          OR: [
            { seat_status: reservation_item_seat_status.SOLD },
            {
              seat_status: reservation_item_seat_status.RESERVED,
              OR: [{ seat_release_time: null }, { seat_release_time: { gt: new Date() } }],
            },
            {
              seat_status: reservation_item_seat_status.HOLD,
              seat_release_time: { gt: new Date() },
            },
          ],
        },
        { reservation_id: { not: reservationId } },
        {
          reservation: {
            is_deleted: false,
            is_active: true,
            status: {
              in: [reservation_status.ACTIVE, reservation_status.ON_HOLD, reservation_status.CONVERTED],
            },
          },
        },
      ];

      const chart = strSeat(line.seat_chart_id);
      if (chart) andClauses.push({ seat_chart_id: chart });
      const z = strSeat(line.zone_id);
      if (z) andClauses.push({ zone_id: z });
      const lid = strSeat(line.layout_seat_id);
      if (lid) andClauses.push({ layout_seat_id: lid });

      compositeOr.push({ AND: andClauses });
    }

    if (compositeOr.length === 0) return;

    const hit = await tx.reservation_item.findFirst({
      where: { OR: compositeOr },
      select: {
        id: true,
        seat_row_name: true,
        seat_number: true,
        seat_status: true,
        seat_release_time: true,
      },
    });

    if (hit) {
      const hitRow = strSeat(hit.seat_row_name);
      const hitNumber = strSeat(hit.seat_number);
      const blockedSeat = hitRow && hitNumber ? `${hitRow}-${hitNumber}` : '';
      const statusText = String(hit.seat_status ?? '').toLowerCase();
      const releaseAt =
        (hit.seat_status === reservation_item_seat_status.RESERVED ||
          hit.seat_status === reservation_item_seat_status.HOLD) &&
          hit.seat_release_time
          ? ` until ${new Date(hit.seat_release_time).toISOString()}`
          : '';
      throw new AppError(
        blockedSeat
          ? `Seat ${blockedSeat} is already ${statusText}${releaseAt}`
          : 'One or more selected seats are already reserved, on hold, or booked by another customer',
        409,
      );
    }
  }

  private async assertEventSeatGridNotBookedAtCheckout(
    tx: Prisma.TransactionClient,
    seatLines: EventSeatLineForCheckout[],
  ): Promise<void> {
    const bySchedule = new Map<number, SeatLineForBooked[]>();

    for (const raw of seatLines) {
      const rowName = strSeat(raw.seat_row_name);
      const seatNum = strSeat(raw.seat_number);
      const lid = strSeat(raw.layout_seat_id);
      if (!lid && (!rowName || !seatNum)) continue;

      const line: SeatLineForBooked = {
        schedule_id: raw.schedule_id,
        seat_row_name: rowName,
        seat_number: seatNum,
        zone_id: raw.zone_id != null ? strSeat(raw.zone_id) : null,
        layout_seat_id: lid || null,
      };
      const arr = bySchedule.get(raw.schedule_id) ?? [];
      arr.push(line);
      bySchedule.set(raw.schedule_id, arr);
    }

    for (const [scheduleId, scheduleLines] of bySchedule) {
      const ec = await tx.event_config.findFirst({
        where: { schedule_id: scheduleId, is_deleted: false },
        select: { id: true, layout_id: true },
      });
      if (!ec?.layout_id) continue;

      const screenLayout = await tx.screen_layout.findFirst({
        where: { id: ec.layout_id, is_deleted: false },
        select: { layout_seats: true },
      });
      const layoutSeats = screenLayout?.layout_seats as unknown;
      if (!Array.isArray(layoutSeats)) continue;

      for (const line of scheduleLines) {
        const coords = resolveGridCoordsForBookedLine(line, ec, layoutSeats);
        if (!coords) continue;

        const booked = await tx.event_seat.findFirst({
          where: {
            event_id: ec.id,
            row: coords.row,
            col: coords.col,
            is_deleted: false,
            status: event_seat_status.BOOKED,
          },
          select: { id: true },
        });

        if (booked) {
          const rowName = strSeat(line.seat_row_name);
          const seatNum = strSeat(line.seat_number);
          const blockedSeat = rowName && seatNum ? `${rowName}-${seatNum}` : '';
          throw new AppError(
            blockedSeat
              ? `Seat ${blockedSeat} is already booked on the event layout`
              : 'One or more selected seats are already booked on the event layout',
            409,
          );
        }
      }
    }
  }

  async assertCheckoutSeatsAvailable(
    tx: Prisma.TransactionClient,
    reservationId: string,
  ): Promise<void> {
    const seatLines = await this.loadEventSeatLinesForReservation(tx, reservationId);
    if (seatLines.length === 0) return;

    await this.assertNoConflictingReservationSeatLinesAtCheckout(tx, reservationId, seatLines);
    await this.assertEventSeatGridNotBookedAtCheckout(tx, seatLines);
  }

  /**
   * After successful payment, set `event_seat` rows to BOOKED so the grid matches sold inventory.
   * Resolves row/col via `event_config` → `screen_layout.layout_seats` (same rules as seat sync).
   */
  async markEventSeatsBookedAfterCheckout(
    tx: Prisma.TransactionClient,
    reservationId: string,
  ): Promise<void> {
    const dbLines = await tx.reservation_item.findMany({
      where: {
        reservation_id: reservationId,
        is_deleted: false,
        is_active: true,
        seat_slot_key: { not: '' },
        product: { product_type: product_type.EVENT, is_deleted: false },
      },
      select: {
        schedule_id: true,
        seat_row_name: true,
        seat_number: true,
        zone_id: true,
        layout_seat_id: true,
      },
    });

    const bySchedule = new Map<number, SeatLineForBooked[]>();

    for (const raw of dbLines) {
      const rowName = strSeat(raw.seat_row_name);
      const seatNum = strSeat(raw.seat_number);
      const lid = strSeat(raw.layout_seat_id);
      if (!lid && (!rowName || !seatNum)) continue;

      const line: SeatLineForBooked = {
        schedule_id: raw.schedule_id,
        seat_row_name: rowName,
        seat_number: seatNum,
        zone_id: raw.zone_id != null ? strSeat(raw.zone_id) : null,
        layout_seat_id: lid || null,
      };
      const arr = bySchedule.get(raw.schedule_id) ?? [];
      arr.push(line);
      bySchedule.set(raw.schedule_id, arr);
    }

    for (const [scheduleId, scheduleLines] of bySchedule) {
      const ec = await tx.event_config.findFirst({
        where: { schedule_id: scheduleId, is_deleted: false },
        select: { id: true, layout_id: true },
      });
      if (!ec?.layout_id) continue;

      const screenLayout = await tx.screen_layout.findFirst({
        where: { id: ec.layout_id, is_deleted: false },
        select: { layout_seats: true },
      });
      const layoutSeats = screenLayout?.layout_seats as unknown;
      if (!Array.isArray(layoutSeats)) continue;

      const coordsToBook = new Set<string>();
      for (const line of scheduleLines) {
        const coords = resolveGridCoordsForBookedLine(line, ec, layoutSeats);
        if (coords) coordsToBook.add(`${coords.row}_${coords.col}`);
      }

      for (const key of coordsToBook) {
        const [rs, cs] = key.split('_');
        const row = Number(rs);
        const col = Number(cs);
        if (!Number.isFinite(row) || !Number.isFinite(col)) continue;

        await tx.event_seat.updateMany({
          where: {
            event_id: ec.id,
            row,
            col,
            is_deleted: false,
            status: { in: [event_seat_status.AVAILABLE, event_seat_status.RESERVED] },
          },
          data: { status: event_seat_status.BOOKED },
        });
      }
    }
  }

  /**
   * After a swap, release grid cells for seats that are no longer on the reservation.
   */
  private async releaseEventSeatsForBookedLines(
    tx: Prisma.TransactionClient,
    linesBySchedule: Map<number, SeatLineForBooked[]>,
  ): Promise<void> {
    for (const [scheduleId, scheduleLines] of linesBySchedule) {
      const ec = await tx.event_config.findFirst({
        where: { schedule_id: scheduleId, is_deleted: false },
        select: { id: true, layout_id: true },
      });
      if (!ec?.layout_id) continue;

      const screenLayout = await tx.screen_layout.findFirst({
        where: { id: ec.layout_id, is_deleted: false },
        select: { layout_seats: true },
      });
      const layoutSeats = screenLayout?.layout_seats as unknown;
      if (!Array.isArray(layoutSeats)) continue;

      const coordsToRelease = new Set<string>();
      for (const line of scheduleLines) {
        const coords = resolveGridCoordsForBookedLine(line, ec, layoutSeats);
        if (coords) coordsToRelease.add(`${coords.row}_${coords.col}`);
      }

      for (const key of coordsToRelease) {
        const [rs, cs] = key.split('_');
        const row = Number(rs);
        const col = Number(cs);
        if (!Number.isFinite(row) || !Number.isFinite(col)) continue;

        await tx.event_seat.updateMany({
          where: {
            event_id: ec.id,
            row,
            col,
            is_deleted: false,
            status: event_seat_status.BOOKED,
          },
          data: { status: event_seat_status.AVAILABLE },
        });
      }
    }
  }

  /**
   * Zeroes all reservation line pricing and header totals for complimentary (partner-sponsored) bookings.
   */
  private async zeroOutReservationForComplimentary(
    tx: Prisma.TransactionClient,
    reservationId: string,
  ): Promise<void> {
    const activeItems = await tx.reservation_item.findMany({
      where: { reservation_id: reservationId, is_deleted: false },
      select: { id: true },
    });
    const itemIds = activeItems.map(i => i.id);

    if (itemIds.length > 0) {
      await tx.reservation_item.updateMany({
        where: { id: { in: itemIds } },
        data: {
          unit_price: 0,
          tax_amount: 0,
          total_price: 0,
          addon_amount: 0,
        },
      });
      await tx.reservation_item_addons.updateMany({
        where: { reservation_item_id: { in: itemIds }, is_deleted: false },
        data: {
          unit_price: 0,
          total_price: 0,
        },
      });
      await tx.reservation_item_tax.updateMany({
        where: { reservation_item_id: { in: itemIds }, is_deleted: false },
        data: {
          tax_amount: 0,
          tax_value: 0,
        },
      });
    }

    await tx.reservation.update({
      where: { id: reservationId },
      data: {
        sub_total: 0,
        tax_amount: 0,
        discount_amount: 0,
        grand_total: 0,
      },
    });
  }

  /**
   * Loads active reservation items and validates capacity + event seats before checkout.
   */
  // private async loadReservationItemsWithCheckoutValidation(
  //   tx: Prisma.TransactionClient,
  //   reservationId: string,
  // ): Promise<
  //   Array<{
  //     id: number;
  //     schedule_id: number | null;
  //     product_id: number;
  //     product: { product_type: product_type } | null;
  //     ticket_class_id: number | null;
  //     quantity: number;
  //   }>
  // > {
  //   const reservationItems = await tx.reservation_item.findMany({
  //     where: {
  //       reservation_id: reservationId,
  //       is_deleted: false,
  //       is_active: true,
  //     },
  //     select: {
  //       id: true,
  //       schedule_id: true,
  //       product_id: true,
  //       product: {
  //         select: {
  //           product_type: true,
  //         },
  //       },
  //       ticket_class_id: true,
  //       quantity: true,
  //     },
  //   });

  //   if (reservationItems.length === 0) {
  //     throw new Error('This reservation has no items');
  //   }

  //   const scheduleIds = reservationItems.map(item => item.schedule_id);
  //   const productIds = [...new Set(reservationItems.map(item => item.product_id))];
  //   const ticketClassIds = [...new Set(reservationItems.map(item => item.ticket_class_id))];

  //   const capacityRecords = await tx.schedule_capacity_record.findMany({
  //     where: {
  //       schedule_id: { in: scheduleIds },
  //       product_id: { in: productIds },
  //       ticket_class_id: { in: ticketClassIds },
  //       is_deleted: false,
  //       is_active: true,
  //     },
  //     select: {
  //       schedule_id: true,
  //       product_id: true,
  //       ticket_class_id: true,
  //       remaining_capacity: true,
  //       is_flexible: true,
  //     },
  //   });

  //   const capacityMap = new Map<string, any>();
  //   for (const record of capacityRecords) {
  //     const key = `${record.schedule_id}_${record.product_id}_${record.ticket_class_id}`;
  //     capacityMap.set(key, record);
  //   }

  //   for (const item of reservationItems) {
  //     if (!shouldValidateCapacityForItem(item)) {
  //       continue;
  //     }
  //     const key = `${item.schedule_id}_${item.product_id}_${item.ticket_class_id}`;
  //     const capacityRecord = capacityMap.get(key);

  //     if (!capacityRecord) {
  //       throw new Error('Capacity record was not found for this schedule and product');
  //     }

  //     if (capacityRecord.is_flexible) {
  //       const flexibleCapacityRecords = capacityRecords.filter(
  //         r => r.schedule_id === item.schedule_id && r.product_id === item.product_id,
  //       );

  //       const totalRemainingCapacity = flexibleCapacityRecords.reduce(
  //         (sum, record) => sum + (record.remaining_capacity ?? 0),
  //         0,
  //       );

  //       if (totalRemainingCapacity < item.quantity) {
  //         throw new Error(
  //           `Insufficient capacity. Required: ${item.quantity}, Available: ${totalRemainingCapacity}`,
  //         );
  //       }
  //     } else {
  //       if (capacityRecord.remaining_capacity < item.quantity) {
  //         throw new Error(
  //           `Insufficient capacity for this ticket class. Required: ${item.quantity}, Available: ${capacityRecord.remaining_capacity}`,
  //         );
  //       }
  //     }
  //   }

  //   await this.assertCheckoutSeatsAvailable(tx, reservationId);
  //   return reservationItems;
  // }

  private async loadReservationItemsWithCheckoutValidation(
    tx: Prisma.TransactionClient,
    reservationId: string,
  ): Promise<
    Array<{
      id: number;
      schedule_id: number | null;
      product_id: number;
      product: { product_type: product_type } | null;
      ticket_class_id: number | null;
      quantity: number;
    }>
  > {
    const reservationItems = await tx.reservation_item.findMany({
      where: {
        reservation_id: reservationId,
        is_deleted: false,
        is_active: true,
      },
      select: {
        id: true,
        schedule_id: true,
        product_id: true,
        linked_product_id: true,
        private_session_display_name: true,
        product: {
          select: {
            product_type: true,
            status: true,
            name: true,
          },
        },
        linked_product: {
          select: {
            status: true,
            name: true,
          },
        },
        ticket_class_id: true,
        quantity: true,
      },
    });

    if (reservationItems.length === 0) {
      throw new Error('This reservation has no items');
    }

    assertReservationLineProductsSalable(reservationItems);

    const scheduleIds = reservationItems.map(item => item.schedule_id);
    const productIds = [...new Set(reservationItems.map(item => item.product_id))];
    const ticketClassIds = [...new Set(reservationItems.map(item => item.ticket_class_id))];

    const capacityRecords = await tx.schedule_capacity_record.findMany({
      where: {
        schedule_id: { in: scheduleIds },
        product_id: { in: productIds },
        ticket_class_id: { in: ticketClassIds },
        is_deleted: false,
        is_active: true,
      },
      select: {
        schedule_id: true,
        product_id: true,
        ticket_class_id: true,
        remaining_capacity: true,
        reserved_capacity: true,
        is_flexible: true,
      },
    });

    const capacityMap = new Map<string, any>();
    for (const record of capacityRecords) {
      const key = `${record.schedule_id}_${record.product_id}_${record.ticket_class_id}`;
      capacityMap.set(key, record);
    }

    for (const item of reservationItems) {
      if (!shouldValidateCapacityForItem(item)) {
        continue;
      }
      if (!item.schedule_id || !item.ticket_class_id) {
        continue;
      }
      const key = `${item.schedule_id}_${item.product_id}_${item.ticket_class_id}`;
      let capacityRecord = capacityMap.get(key);
      const scheduleProductCapacityRecords = capacityRecords.filter(
        r => r.schedule_id === item.schedule_id && r.product_id === item.product_id,
      );

      if (!capacityRecord) {
        const flexibleFallback = scheduleProductCapacityRecords.find(r => r.is_flexible);
        if (flexibleFallback) {
          capacityRecord = flexibleFallback;
        } else if (scheduleProductCapacityRecords.length === 1) {
          capacityRecord = scheduleProductCapacityRecords[0];
        } else {
          throw new Error('Capacity record was not found for this schedule and product');
        }
      }

      if (capacityRecord.is_flexible) {
        const flexibleCapacityRecords = scheduleProductCapacityRecords;

        const totalAvailableCapacity = flexibleCapacityRecords.reduce(
          (sum, record) => sum + (record.remaining_capacity ?? 0) + (record.reserved_capacity ?? 0),
          0,
        );

        if (totalAvailableCapacity < item.quantity) {
          throw new Error(
            `Insufficient capacity. Required: ${item.quantity}, Available: ${totalAvailableCapacity}`,
          );
        }
      } else {
        const totalAvailableCapacity =
          (capacityRecord.remaining_capacity ?? 0) + (capacityRecord.reserved_capacity ?? 0);

        if (totalAvailableCapacity < item.quantity) {
          throw new Error(
            `Insufficient capacity for this ticket class. Required: ${item.quantity}, Available: ${totalAvailableCapacity}`,
          );
        }
      }
    }

    return reservationItems;
  }

  async createTransaction(
    user: AuthenticatedRequest['user'],
    reservationId: string,
    payload: CreateTransactionPayload,
  ): Promise<any> {
    const currentDate = new Date();
    const reservationMeta = await prisma.reservation.findFirst({
      where: { id: reservationId, is_deleted: false },
      select: { external_distributor_id: true, order_number: true },
    });
    const partnerId = reservationMeta?.external_distributor_id ?? null;
    const checkoutChannel = resolvePosBookingChannel(partnerId);

    const currency_id = user?.token_record?.currency_id;
    const terminal_id =
      user?.token_record?.terminal_id ??
      (payload.terminal_id != null && Number(payload.terminal_id) > 0
        ? Number(payload.terminal_id)
        : null);

    const checkoutLogCtx = {
      operation: 'createTransaction',
      channel: checkoutChannel,
      distributorId: checkoutChannel === 'external_api' ? partnerId : null,
      terminalId: checkoutChannel === 'pos' ? terminal_id : null,
      reservationId,
      orderNumber: reservationMeta?.order_number,
    };

    try {
      if (!terminal_id) {
        throw new Error('No terminal is assigned to the user');
      }
      const transactionResult = await prisma.$transaction(async tx => {
        let existingReservation = await tx.reservation.findFirst({
          where: {
            id: reservationId,
            is_deleted: false,
            is_active: true,
            status: { in: [reservation_status.ACTIVE, reservation_status.ON_HOLD] },
            expires_at: {
              gte: currentDate,
            },
          },
        });

        if (!existingReservation) {
          throw new Error('Reservation was not found, has expired, or was already cancelled');
        }

        const existingBookingRecord = await tx.booking_record.findFirst({
          where: {
            reservation_id: reservationId,
            is_deleted: false,
            is_active: true,
          },
          select: {
            id: true,
            transaction_id: true,
            booking_status: true,
            payment_status: true,
          },
        });

        if (existingBookingRecord) {
          throw new Error(
            `Booking record already exists for this reservation (booking_record_id: ${existingBookingRecord.id}, transaction_id: ${existingBookingRecord.transaction_id ?? 'N/A'}, booking_status: ${existingBookingRecord.booking_status ?? 'N/A'}, payment_status: ${existingBookingRecord.payment_status ?? 'N/A'})`,
          );
        }

        const splitCheckpointRows = await tx.transaction_master.findMany({
          where: {
            reservation_id: reservationId,
            is_deleted: false,
            is_active: true,
            payment_status: payment_status.PAID,
          },
          select: { grand_total: true, meta: true },
        });
        const splitPaidRunning = sumPosSplitChildAmountsFromRows(splitCheckpointRows);
        if (splitPaidRunning > 0.001) {
          throw new Error(
            'This reservation has split payments in progress. Complete checkout using Split payment when the paid total matches the grand total.',
          );
        }

        const payloadPartnerIdRaw = payload.partner_id ?? existingReservation.partner_id;
        const payloadPartnerId =
          payloadPartnerIdRaw != null && Number(payloadPartnerIdRaw) > 0
            ? Number(payloadPartnerIdRaw)
            : null;

        if (payloadPartnerId && Number(existingReservation.grand_total) > 0) {
          await this.zeroOutReservationForComplimentary(tx, reservationId);
          existingReservation = (await tx.reservation.findFirst({
            where: { id: reservationId },
          }))!;
        }

        const partnerForTransaction = payloadPartnerId
          ? await tx.event_partner.findFirst({
            where: { id: payloadPartnerId, is_deleted: false, is_active: true },
            select: { id: true, name: true },
          })
          : null;

        if (payloadPartnerId && !partnerForTransaction) {
          throw new Error('Event partner was not found or is inactive');
        }

        const paymentModeRow = await tx.payment_mode.findFirst({
          where: { id: Number(payload.payment_mode_id), is_deleted: false },
          select: { code: true },
        });
        if (paymentModeRow?.code === 'COMPLIMENTARY' && !payloadPartnerId) {
          throw new Error('Complimentary checkout requires an event partner');
        }

        const reservationItems = await this.loadReservationItemsWithCheckoutValidation(
          tx,
          reservationId,
        );

        let customerId = null;
        let customerData: any = null;
        const existingCustomer = await tx.customer.findFirst({
          where: {
            email: payload.email,
            phone: payload.phone,
            is_deleted: false,
            is_active: true,
          },
        });

        if (!existingCustomer) {
          const newCustomer = await tx.customer.create({
            data: {
              id: generateUuidV7(),
              email: payload.email,
              phone: payload.phone,
              name: payload.customer_name ?? '',
            },
          });
          customerId = newCustomer.id;
          customerData = newCustomer;
        } else {
          customerId = existingCustomer.id;
          customerData = existingCustomer;
        }

        const giftCardDeduction = existingReservation.gift_card_applied
          ? { total_deducted: 0, applied_cards: [] as Array<{ card_id: number; amount: number }> }
          : await this.applyGiftCardPayments(tx, payload.gift_card_payments, user?.id);

        const giftPaidAtCheckout = Number(giftCardDeduction.total_deducted || 0);
        const reservationGrand = roundMoney(Number(existingReservation.grand_total ?? 0));
        const lineOrderTotal = roundMoney(
          Number(existingReservation.sub_total ?? 0) +
          Number(existingReservation.tax_amount ?? 0) -
          Number(existingReservation.discount_amount ?? 0),
        );
        const resGiftAmount = roundMoney(
          Number((existingReservation as { gift_card_amount?: unknown }).gift_card_amount ?? 0),
        );
        /**
         * Amount charged to the selected payment mode.
         * When the reservation already had gift applied, prefer line − gift so we never store
         * the full order total if `reservation.grand_total` was not reduced.
         */
        let transactionGrandTotal: number;
        if (existingReservation.gift_card_applied && resGiftAmount > 0.001) {
          transactionGrandTotal = roundMoney(Math.max(lineOrderTotal - resGiftAmount, 0));
        } else if (existingReservation.gift_card_applied) {
          transactionGrandTotal = reservationGrand;
        } else {
          transactionGrandTotal = roundMoney(Math.max(reservationGrand - giftPaidAtCheckout, 0));
        }
        const checkoutGiftMeta =
          !existingReservation.gift_card_applied && giftPaidAtCheckout > 0.001
            ? ({ gift_card_checkout_amount: giftPaidAtCheckout } as Prisma.InputJsonValue)
            : undefined;

        await this.assertCheckoutSeatsAvailable(tx, reservationId);

        const transaction = await tx.transaction_master.create({
          data: {
            reservation_id: reservationId,
            user_id: user.id,
            customer_id: customerId,
            payment_mode_id: payload.payment_mode_id,
            terminal_id: terminal_id,
            currency_id: currency_id,
            partner_id: partnerForTransaction?.id ?? null,
            sub_total: existingReservation.sub_total,
            tax_amount: existingReservation.tax_amount,
            discount_amount: existingReservation.discount_amount,
            grand_total: transactionGrandTotal,
            payment_date: currentDate,
            transaction_number: payload.transaction_number ?? null,
            payment_notes: payload.payment_notes,
            receiver_notes: payload.receiver_notes,
            sale_notes: payload.sale_notes,
            staff_notes: payload.staff_notes,
            payment_status: payment_status.PAID,
            ...(checkoutGiftMeta != null ? { meta: checkoutGiftMeta } : {}),
          },
          include: {
            reservation: {
              select: {
                order_number: true,
              },
            },
          },
        });

        // await tx.transaction_payment.create({
        //   data: {
        //     transaction_id: transaction.id,
        //     payment_mode_id: payload.payment_mode_id,
        //     amount: existingReservation.grand_total,
        //     currency_id: currency_id ?? undefined,
        //     status: 'PAID',
        //     meta: {
        //       kind: 'CHECKOUT',
        //       reservation_id: reservationId,
        //       grand_total: Number(existingReservation.grand_total),
        //     },
        //   },
        // });

        await tx.reservation.update({
          where: { id: reservationId },
          data: {
            status: reservation_status.CONVERTED,
            customer_id: customerId,
            customer_name: customerData.name,
            email: customerData.email,
            phone: customerData.phone,
            ...(partnerForTransaction?.id != null ? { partner_id: partnerForTransaction.id } : {}),
          } as Prisma.reservationUncheckedUpdateInput,
        });

        await tx.reservation_item.updateMany({
          where: { reservation_id: reservationId, is_deleted: false, is_active: true },
          data: { seat_status: reservation_item_seat_status.SOLD },
        });

        await this.markEventSeatsBookedAfterCheckout(tx, reservationId);

        await this.markReservationItemAddonsPaidInTx(tx, reservationId);

        // Create booking record
        const bookingRecord = await this.createBookingRecord(tx, transaction.id, reservationId);
        if (reservationItems.length > 0 && bookingRecord.length === 0) {
          throw new Error('Checkout failed: booking records were not created');
        }
        await this.createCourseEnrollment(tx, transaction.id);
        await this.createPrivateSessionEnrollment(tx, transaction.id);

        const reservationGiftCardDeduction = existingReservation.gift_card_applied
          ? await this.updateGiftCardBalanceForReservation(tx, reservationId, user?.id)
          : { total_deducted: 0, applied_cards: [] as Array<{ card_id: number; amount: number }> };

        const cashCardItems = reservationItems.filter(
          item => item.product?.product_type === product_type.CASH_CARD,
        );

        return {
          transaction,
          cashCardItems,
          customerData,
          bookingRecord,
          paymentModeCode: paymentModeRow?.code ?? null,
          appliedGiftCards: [
            ...giftCardDeduction.applied_cards,
            ...reservationGiftCardDeduction.applied_cards,
          ],
          giftCardDeductedAmount:
            Number(giftCardDeduction.total_deducted || 0) +
            Number(reservationGiftCardDeduction.total_deducted || 0),
        };
      });

      const createdCashCards = await this.createCashCardsFromReservationItems(
        transactionResult.cashCardItems,
        transactionResult.customerData,
        transactionResult.transaction.id,
        transactionResult.transaction.reservation_id,
        user,
        payload.cash_card_recharges,
      );

      const result = {
        ...transactionResult.transaction,
        bookingRecord: transactionResult.bookingRecord,
        created_cash_cards: createdCashCards.created_cards,
        recharged_cash_cards: createdCashCards.recharged_cards,
        applied_gift_cards: transactionResult.appliedGiftCards,
        gift_card_amount_deducted: transactionResult.giftCardDeductedAmount,
      };

      const createTxnLogCtx = {
        ...checkoutLogCtx,
        transactionId: transactionResult.transaction.id,
      };

      logPosBookingCreated(createTxnLogCtx);
      logPosCashPaymentCompleted({
        ...createTxnLogCtx,
        amount: Number(transactionResult.transaction.grand_total ?? 0),
        paymentModeCode: transactionResult.paymentModeCode,
      });

      return result;
    } catch (error) {
      logPosBookingFailed(checkoutLogCtx, error);
      throw error;
    }
  }

  async listSplitPaymentsForReservation(
    user: AuthenticatedRequest['user'],
    reservationId: string,
  ): Promise<
    Array<{
      id: number;
      grand_total: number;
      sub_total: number;
      tax_amount: number;
      payment_mode_id: number;
      payment_mode: { id: number; name: string; code: string | null } | null;
      payment_date: Date;
      payment_notes: string | null;
      created_at: Date;
    }>
  > {
    const { terminal_id } = user.token_record;
    if (!terminal_id) {
      throw new Error('No terminal is assigned to the user');
    }
    const rows = await prisma.transaction_master.findMany({
      where: {
        reservation_id: reservationId,
        is_deleted: false,
        is_active: true,
        payment_status: payment_status.PAID,
      },
      include: {
        payment_mode: { select: { id: true, name: true, code: true } },
      },
      orderBy: { id: 'asc' },
    });
    return rows
      .filter(r => isPosSplitPaymentMeta(r.meta))
      .map(r => ({
        id: r.id,
        grand_total: Number(r.grand_total ?? 0),
        sub_total: Number(r.sub_total ?? 0),
        tax_amount: Number(r.tax_amount ?? 0),
        payment_mode_id: r.payment_mode_id,
        payment_mode: r.payment_mode,
        payment_date: r.payment_date,
        payment_notes: r.payment_notes ?? null,
        created_at: r.created_at,
      }));
  }

  async registerSplitPayment(
    user: AuthenticatedRequest['user'],
    reservationId: string,
    payload: RegisterSplitPaymentPayload,
  ): Promise<any> {
    const currentDate = new Date();
    const { currency_id, terminal_id } = user.token_record;
    if (!terminal_id) {
      throw new Error('No terminal is assigned to the user');
    }
    const amount = roundMoney(Number(payload.amount));
    if (!Number.isFinite(amount) || amount <= 0) {
      throw new Error('Split amount must be greater than zero');
    }

    const reservationMeta = await prisma.reservation.findFirst({
      where: { id: reservationId, is_deleted: false },
      select: { external_distributor_id: true, order_number: true },
    });
    const splitChannel = resolvePosBookingChannel(reservationMeta?.external_distributor_id);
    const splitPaymentMode = await prisma.payment_mode.findFirst({
      where: { id: Number(payload.payment_mode_id), is_deleted: false },
      select: { code: true },
    });

    const splitTxn = await prisma.$transaction(async tx => {
      const existingReservation = await tx.reservation.findFirst({
        where: {
          id: reservationId,
          is_deleted: false,
          is_active: true,
          status: { in: [reservation_status.ACTIVE, reservation_status.ON_HOLD] },
          expires_at: { gte: currentDate },
        },
      });
      if (!existingReservation) {
        throw new Error('Reservation was not found, has expired, or was already cancelled');
      }

      const finalizeRows = await tx.transaction_master.findMany({
        where: {
          reservation_id: reservationId,
          is_deleted: false,
          is_active: true,
          payment_status: payment_status.PAID,
        },
        select: { meta: true },
      });
      if (finalizeRows.some(r => isPosSplitFinalizeMeta(r.meta))) {
        throw new Error('Split checkout is already complete for this reservation');
      }

      const existingBookingRecord = await tx.booking_record.findFirst({
        where: { reservation_id: reservationId, is_deleted: false, is_active: true },
        select: { id: true },
      });
      if (existingBookingRecord) {
        throw new Error('Booking already exists for this reservation');
      }

      const pm = await tx.payment_mode.findFirst({
        where: { id: Number(payload.payment_mode_id), is_deleted: false },
        select: { code: true },
      });
      if (!pm || pm.code === 'SPLIT' || pm.code === 'COMPLIMENTARY') {
        throw new Error('Invalid payment mode for a split line payment');
      }

      const paidRows = await tx.transaction_master.findMany({
        where: {
          reservation_id: reservationId,
          is_deleted: false,
          is_active: true,
          payment_status: payment_status.PAID,
        },
        select: { grand_total: true, meta: true },
      });
      const paidSoFar = sumPosSplitChildAmountsFromRows(paidRows);
      const resGrand = roundMoney(Number(existingReservation.grand_total ?? 0));
      const remaining = roundMoney(resGrand - paidSoFar);
      if (amount > remaining + 0.02) {
        throw new Error(
          `Split amount exceeds remaining balance (remaining: ${remaining.toFixed(2)})`,
        );
      }

      const payloadPartnerIdRaw = payload.partner_id ?? existingReservation.partner_id;
      const payloadPartnerId =
        payloadPartnerIdRaw != null && Number(payloadPartnerIdRaw) > 0
          ? Number(payloadPartnerIdRaw)
          : null;
      const partnerForTransaction = payloadPartnerId
        ? await tx.event_partner.findFirst({
          where: { id: payloadPartnerId, is_deleted: false, is_active: true },
          select: { id: true },
        })
        : null;
      if (payloadPartnerId && !partnerForTransaction) {
        throw new Error('Event partner was not found or is inactive');
      }

      let customerId: string | null = null;
      const existingCustomer = await tx.customer.findFirst({
        where: {
          email: payload.email,
          phone: payload.phone,
          is_deleted: false,
          is_active: true,
        },
      });
      if (!existingCustomer) {
        const newCustomer = await tx.customer.create({
          data: {
            id: generateUuidV7(),
            email: payload.email,
            phone: payload.phone,
            name: payload.customer_name ?? '',
          },
        });
        customerId = newCustomer.id;
      } else {
        customerId = existingCustomer.id;
      }

      const ratio = resGrand > 0 ? amount / resGrand : 1;
      const subTotal = roundMoney(Number(existingReservation.sub_total ?? 0) * ratio);
      const taxAmt = roundMoney(Number(existingReservation.tax_amount ?? 0) * ratio);
      const discAmt = roundMoney(Number(existingReservation.discount_amount ?? 0) * ratio);

      return tx.transaction_master.create({
        data: {
          reservation_id: reservationId,
          user_id: user.id,
          customer_id: customerId,
          payment_mode_id: payload.payment_mode_id,
          terminal_id: terminal_id,
          currency_id: currency_id,
          partner_id: partnerForTransaction?.id ?? null,
          sub_total: subTotal,
          tax_amount: taxAmt,
          discount_amount: discAmt,
          grand_total: amount,
          payment_date: currentDate,
          transaction_number: payload.transaction_number ?? null,
          payment_notes: payload.payment_notes ?? null,
          receiver_notes: payload.receiver_notes ?? null,
          sale_notes: payload.sale_notes ?? null,
          staff_notes: payload.staff_notes ?? null,
          payment_status: payment_status.PAID,
          meta: {
            pos_split_payment: true,
            reservation_grand_total_snapshot: resGrand,
          } as Prisma.InputJsonValue,
        },
      });
    });

    logPosCashPaymentCompleted({
      operation: 'registerSplitPayment',
      channel: splitChannel,
      terminalId: splitChannel === 'pos' ? terminal_id : null,
      distributorId:
        splitChannel === 'external_api' ? reservationMeta?.external_distributor_id ?? null : null,
      reservationId,
      orderNumber: reservationMeta?.order_number,
      transactionId: splitTxn.id,
      amount,
      paymentModeCode: splitPaymentMode?.code,
    });

    return splitTxn;
  }

  /**
   * Completes a reservation that was paid via multiple split `transaction_master` rows.
   * Creates a zero-amount capstone SPLIT transaction for booking_record linkage and converts the reservation.
   */
  async finalizeSplitCheckout(
    user: AuthenticatedRequest['user'],
    reservationId: string,
    payload: CreateTransactionPayload,
  ): Promise<any> {
    const currentDate = new Date();
    const { currency_id, terminal_id } = user.token_record;
    if (!terminal_id) {
      throw new Error('No terminal is assigned to the user');
    }

    const reservationMeta = await prisma.reservation.findFirst({
      where: { id: reservationId, is_deleted: false },
      select: { external_distributor_id: true, order_number: true },
    });
    const finalizeChannel = resolvePosBookingChannel(reservationMeta?.external_distributor_id);
    const finalizePartnerId = reservationMeta?.external_distributor_id ?? null;

    const transactionResult = await prisma.$transaction(async tx => {
      const existingReservation = await tx.reservation.findFirst({
        where: {
          id: reservationId,
          is_deleted: false,
          is_active: true,
          status: { in: [reservation_status.ACTIVE, reservation_status.ON_HOLD] },
          expires_at: { gte: currentDate },
        },
      });
      if (!existingReservation) {
        throw new Error('Reservation was not found, has expired, or was already cancelled');
      }

      const finalizeRows = await tx.transaction_master.findMany({
        where: {
          reservation_id: reservationId,
          is_deleted: false,
          is_active: true,
          payment_status: payment_status.PAID,
        },
        select: { meta: true },
      });
      if (finalizeRows.some(r => isPosSplitFinalizeMeta(r.meta))) {
        throw new Error('Split checkout is already complete for this reservation');
      }

      const existingBookingRecord = await tx.booking_record.findFirst({
        where: { reservation_id: reservationId, is_deleted: false, is_active: true },
        select: { id: true },
      });
      if (existingBookingRecord) {
        throw new Error('Booking record already exists for this reservation');
      }

      const paidRows = await tx.transaction_master.findMany({
        where: {
          reservation_id: reservationId,
          is_deleted: false,
          is_active: true,
          payment_status: payment_status.PAID,
        },
        select: { id: true, grand_total: true, meta: true },
      });
      const splitPaid = sumPosSplitChildAmountsFromRows(paidRows);
      const resGrand = roundMoney(Number(existingReservation.grand_total ?? 0));
      if (splitPaid <= 0.001) {
        throw new Error('No split payments were recorded for this reservation');
      }
      if (Math.abs(splitPaid - resGrand) > 0.02) {
        throw new Error(
          `Paid splits (${splitPaid.toFixed(2)}) must equal reservation grand total (${resGrand.toFixed(2)}) before checkout`,
        );
      }

      const splitMode = await tx.payment_mode.findFirst({
        where: { code: 'SPLIT', is_deleted: false },
        select: { id: true },
      });
      if (!splitMode) {
        throw new Error('SPLIT payment mode is not configured');
      }

      const payloadPartnerIdRaw = payload.partner_id ?? existingReservation.partner_id;
      const payloadPartnerId =
        payloadPartnerIdRaw != null && Number(payloadPartnerIdRaw) > 0
          ? Number(payloadPartnerIdRaw)
          : null;
      const partnerForTransaction = payloadPartnerId
        ? await tx.event_partner.findFirst({
          where: { id: payloadPartnerId, is_deleted: false, is_active: true },
          select: { id: true, name: true },
        })
        : null;
      if (payloadPartnerId && !partnerForTransaction) {
        throw new Error('Event partner was not found or is inactive');
      }

      const childIds = paidRows.filter(r => isPosSplitPaymentMeta(r.meta)).map(r => r.id);

      const reservationItems = await this.loadReservationItemsWithCheckoutValidation(
        tx,
        reservationId,
      );

      let customerId: string | null = null;
      let customerData: any = null;
      const existingCustomer = await tx.customer.findFirst({
        where: {
          email: payload.email,
          phone: payload.phone,
          is_deleted: false,
          is_active: true,
        },
      });
      if (!existingCustomer) {
        const newCustomer = await tx.customer.create({
          data: {
            id: generateUuidV7(),
            email: payload.email,
            phone: payload.phone,
            name: payload.customer_name ?? '',
          },
        });
        customerId = newCustomer.id;
        customerData = newCustomer;
      } else {
        customerId = existingCustomer.id;
        customerData = existingCustomer;
      }

      const giftCardDeduction = existingReservation.gift_card_applied
        ? { total_deducted: 0, applied_cards: [] as Array<{ card_id: number; amount: number }> }
        : await this.applyGiftCardPayments(tx, payload.gift_card_payments, user?.id);

      await this.assertCheckoutSeatsAvailable(tx, reservationId);

      const capstone = await tx.transaction_master.create({
        data: {
          reservation_id: reservationId,
          user_id: user.id,
          customer_id: customerId,
          payment_mode_id: splitMode.id,
          terminal_id: terminal_id,
          currency_id: currency_id,
          partner_id: partnerForTransaction?.id ?? null,
          sub_total: 0,
          tax_amount: 0,
          discount_amount: 0,
          grand_total: 0,
          payment_date: currentDate,
          payment_notes: payload.payment_notes ?? null,
          receiver_notes: payload.receiver_notes ?? null,
          sale_notes: payload.sale_notes ?? null,
          staff_notes: payload.staff_notes ?? null,
          payment_status: payment_status.PAID,
          meta: {
            pos_split_finalize: true,
            pos_split_child_transaction_ids: childIds,
            reservation_grand_total: resGrand,
          } as Prisma.InputJsonValue,
        },
      });

      await tx.reservation.update({
        where: { id: reservationId },
        data: {
          status: reservation_status.CONVERTED,
          customer_name: customerData.name,
          email: customerData.email,
          phone: customerData.phone,
          ...(partnerForTransaction?.id != null ? { partner_id: partnerForTransaction.id } : {}),
        } as Prisma.reservationUncheckedUpdateInput,
      });

      await tx.reservation_item.updateMany({
        where: { reservation_id: reservationId, is_deleted: false, is_active: true },
        data: { seat_status: reservation_item_seat_status.SOLD },
      });

      await this.markEventSeatsBookedAfterCheckout(tx, reservationId);

      await this.markReservationItemAddonsPaidInTx(tx, reservationId);

      await this.createBookingRecord(tx, capstone.id, reservationId);
      await this.createCourseEnrollment(tx, capstone.id);
      await this.createPrivateSessionEnrollment(tx, capstone.id);

      const reservationGiftCardDeduction = existingReservation.gift_card_applied
        ? await this.updateGiftCardBalanceForReservation(tx, reservationId, user?.id)
        : { total_deducted: 0, applied_cards: [] as Array<{ card_id: number; amount: number }> };

      const cashCardItems = reservationItems.filter(
        item => item.product?.product_type === product_type.CASH_CARD,
      );

      return {
        transaction: capstone,
        cashCardItems,
        customerData,
        appliedGiftCards: [
          ...giftCardDeduction.applied_cards,
          ...reservationGiftCardDeduction.applied_cards,
        ],
        giftCardDeductedAmount:
          Number(giftCardDeduction.total_deducted || 0) +
          Number(reservationGiftCardDeduction.total_deducted || 0),
      };
    });

    const createdCashCards = await this.createCashCardsFromReservationItems(
      transactionResult.cashCardItems,
      transactionResult.customerData,
      transactionResult.transaction.id,
      transactionResult.transaction.reservation_id,
      user,
      payload.cash_card_recharges,
    );

    logPosBookingCreated({
      operation: 'finalizeSplitCheckout',
      channel: finalizeChannel,
      distributorId: finalizeChannel === 'external_api' ? finalizePartnerId : null,
      terminalId: finalizeChannel === 'pos' ? terminal_id : null,
      reservationId,
      orderNumber: reservationMeta?.order_number,
      transactionId: transactionResult.transaction.id,
    });

    return {
      ...transactionResult.transaction,
      created_cash_cards: createdCashCards.created_cards,
      recharged_cash_cards: createdCashCards.recharged_cards,
      applied_gift_cards: transactionResult.appliedGiftCards,
      gift_card_amount_deducted: transactionResult.giftCardDeductedAmount,
    };
  }

  private async applyGiftCardPayments(
    tx: Prisma.TransactionClient,
    giftCardPayments: Array<{ card_id: number; pin_code: string; amount?: number }> | undefined,
    processedBy?: number,
  ): Promise<{
    total_deducted: number;
    applied_cards: Array<{ card_id: number; amount: number }>;
  }> {
    if (!Array.isArray(giftCardPayments) || giftCardPayments.length === 0) {
      return { total_deducted: 0, applied_cards: [] };
    }

    let totalDeducted = 0;
    const requestedTotal = giftCardPayments.reduce((sum, row) => {
      const value = Number(row.amount ?? 0);
      return sum + (value > 0 ? value : 0);
    }, 0);
    let remainingRequested = Math.max(requestedTotal, 0);
    const appliedCards: Array<{ card_id: number; amount: number }> = [];
    const seen = new Set<number>();

    for (const item of giftCardPayments) {
      const cardId = Number(item.card_id);
      if (!cardId || seen.has(cardId)) {
        continue;
      }
      seen.add(cardId);

      if (remainingRequested <= 0) {
        break;
      }

      const card = await tx.cash_card.findFirst({
        where: {
          id: cardId,
          is_deleted: false,
          is_active: true,
          status: 'active',
        },
      });
      if (!card) {
        throw new Error(`Gift card ${cardId} was not found`);
      }
      assertGiftCardNotExpired(card);
      const cardAny = card as any;
      if (String(cardAny.pin_code) !== String(item.pin_code)) {
        throw new Error(`Invalid PIN for gift card ${card.card_number}`);
      }

      const requestedAmount =
        item.amount != null && Number(item.amount) > 0 ? Number(item.amount) : remainingRequested;
      const availableBalance = Number(card.balance || 0);
      const deductionAmount = Math.min(remainingRequested, requestedAmount, availableBalance);

      if (deductionAmount <= 0) {
        continue;
      }

      const balanceBefore = Number(card.balance || 0);
      const balanceAfter = Math.max(balanceBefore - deductionAmount, 0);

      await tx.cash_card.update({
        where: { id: card.id },
        data: {
          balance: balanceAfter,
          total_spent: Number(card.total_spent || 0) + deductionAmount,
          last_used_at: new Date(),
        },
      });

      await tx.cash_card_transaction.create({
        data: {
          cash_card_id: card.id,
          transaction_type: CashCardTransactionType.SWIPE,
          status: CashCardTransactionStatus.COMPLETED,
          amount: deductionAmount,
          balance_before: balanceBefore,
          balance_after: balanceAfter,
          customer_name: card.holder_name ?? undefined,
          customer_email: card.holder_email ?? undefined,
          customer_phone: card.holder_phone ?? undefined,
          description: 'Gift card applied on POS checkout',
          processed_by: processedBy,
        },
      });

      totalDeducted += deductionAmount;
      remainingRequested = Math.max(remainingRequested - deductionAmount, 0);
      appliedCards.push({ card_id: card.id, amount: deductionAmount });
    }

    return { total_deducted: totalDeducted, applied_cards: appliedCards };
  }

  async updateReservationGiftCardAdjustment(
    reservationId: string,
    payload: { gift_card_ids?: number[] },
  ): Promise<any> {
    return prisma.$transaction(async tx => {
      const reservation = await tx.reservation.findFirst({
        where: {
          id: reservationId,
          is_deleted: false,
          is_active: true,
          status: reservation_status.ACTIVE,
        },
        select: {
          id: true,
          sub_total: true,
          tax_amount: true,
          discount_amount: true,
          customer_name: true,
          email: true,
          phone: true,
        },
      });

      if (!reservation) {
        throw new Error('Reservation was not found');
      }

      const baseTotal =
        Number(reservation.sub_total || 0) +
        Number(reservation.tax_amount || 0) -
        Number(reservation.discount_amount || 0);
      const cardIds = Array.isArray(payload.gift_card_ids)
        ? [...new Set(payload.gift_card_ids.map(id => Number(id)).filter(id => id > 0))]
        : [];
      const cards = cardIds.length
        ? await tx.cash_card.findMany({
          where: {
            id: { in: cardIds },
            is_deleted: false,
            is_active: true,
            status: 'active',
          },
          select: { id: true, balance: true, expires_at: true, card_number: true },
        })
        : [];
      for (const card of cards) {
        assertGiftCardNotExpired(card);
      }
      const { appliedAmount, grandTotal, appliedCardIds } =
        await this.applyGiftCardAdjustmentToReservation(
          tx,
          reservation.id,
          baseTotal,
          {
            name: reservation.customer_name,
            email: reservation.email,
            phone: reservation.phone,
          },
          cards.map(card => ({ id: card.id, balance: card.balance })),
        );

      const taxes = await tx.reservation_item_tax.findMany({
        where: { reservation_id: reservation.id, is_deleted: false, is_active: true },
        include: {
          tax_type: { select: { name: true, type: true, value: true } },
        },
      });

      return {
        reservation_id: reservation.id,
        summary: {
          sub_total: Number(reservation.sub_total || 0),
          taxes: taxes.map(tax => ({
            reservation_item_tax_id: tax.id,
            tax_name:
              (tax.tax_type?.name ?? 'Tax') +
              ' ' +
              Number(tax.tax_type?.value ?? tax.tax_value ?? 0) +
              ((tax.tax_nature ?? tax.tax_type?.type) === TaxType.PERCENTAGE ? '%' : ''),
            tax_amount: Number(tax.tax_amount ?? 0),
          })),
          discounts: [],
          gift_card_applied: appliedAmount > 0,
          gift_card_amount: appliedAmount,
          gift_card_applied_amount: appliedAmount,
          gift_card_ids: appliedCardIds,
          grand_total: grandTotal,
        },
      };
    });
  }

  async removeGiftCardFromReservation(reservationId: string, giftCardId: number): Promise<any> {
    const currentRows = await prisma.cash_card_transaction.findMany({
      where: {
        reservation_id: reservationId,
        transaction_type: 'DEBIT' as any,
        status: CashCardTransactionStatus.PENDING,
      } as any,
      select: { cash_card_id: true },
    });
    const currentIds = [
      ...new Set(currentRows.map(row => Number(row.cash_card_id)).filter(id => id > 0)),
    ];
    const nextIds = currentIds.filter(id => id !== Number(giftCardId));
    return this.updateReservationGiftCardAdjustment(reservationId, {
      gift_card_ids: nextIds,
    });
  }

  async addGiftCardToReservation(reservationId: string, giftCardId: number): Promise<any> {
    const currentRows = await prisma.cash_card_transaction.findMany({
      where: {
        reservation_id: reservationId,
        transaction_type: 'DEBIT' as any,
        status: CashCardTransactionStatus.PENDING,
      } as any,
      select: { cash_card_id: true },
    });
    const currentIds = [
      ...new Set(currentRows.map(row => Number(row.cash_card_id)).filter(id => id > 0)),
    ];
    const nextIds = [...new Set([...currentIds, Number(giftCardId)].filter(id => id > 0))];
    return this.updateReservationGiftCardAdjustment(reservationId, {
      gift_card_ids: nextIds,
    });
  }

  private async applyGiftCardAdjustmentToReservation(
    tx: Prisma.TransactionClient,
    reservationId: string,
    baseTotal: number,
    customer: { name?: string | null; email?: string | null; phone?: string | null },
    cards: Array<{ id: number; balance: unknown }>,
  ): Promise<{ appliedAmount: number; grandTotal: number; appliedCardIds: number[] }> {
    let remaining = Math.max(baseTotal, 0);
    const debitRows: Array<{
      cash_card_id: number;
      amount: number;
      balance_before: number;
      balance_after: number;
    }> = [];

    for (const card of cards) {
      if (remaining <= 0) {
        break;
      }
      const balance = Math.max(Number(card.balance || 0), 0);
      if (balance <= 0) {
        continue;
      }
      const amount = Math.min(balance, remaining);
      if (amount <= 0) {
        continue;
      }
      debitRows.push({
        cash_card_id: Number(card.id),
        amount,
        balance_before: balance,
        balance_after: Math.max(balance - amount, 0),
      });
      remaining -= amount;
    }

    const appliedAmount = debitRows.reduce((sum, row) => sum + row.amount, 0);
    const grandTotal = Math.max(baseTotal - appliedAmount, 0);

    await tx.reservation.update({
      where: { id: reservationId },
      data: {
        grand_total: grandTotal,
        gift_card_applied: appliedAmount > 0,
        gift_card_amount: appliedAmount,
      } as any,
    });

    const appliedCardIdSet = new Set(debitRows.map(row => Number(row.cash_card_id)));
    const appliedCardIds = Array.from(appliedCardIdSet);

    if (appliedCardIds.length > 0) {
      await tx.cash_card_transaction.deleteMany({
        where: {
          reservation_id: reservationId,
          transaction_type: 'DEBIT' as any,
          cash_card_id: { in: appliedCardIds },
        } as any,
      });
    }

    await tx.cash_card_transaction.deleteMany({
      where: {
        reservation_id: reservationId,
        transaction_type: 'DEBIT' as any,
        ...(appliedCardIds.length > 0 ? { cash_card_id: { notIn: appliedCardIds } } : {}),
      } as any,
    });

    if (debitRows.length > 0) {
      await tx.cash_card_transaction.createMany({
        data: debitRows.map(row => ({
          cash_card_id: row.cash_card_id,
          reservation_id: reservationId,
          transaction_type: 'DEBIT' as any,
          status: CashCardTransactionStatus.PENDING,
          amount: row.amount,
          balance_before: row.balance_before,
          balance_after: row.balance_after,
          customer_name: customer.name ?? undefined,
          customer_email: customer.email ?? undefined,
          customer_phone: customer.phone ?? undefined,
          description: 'Gift card applied on reservation',
        })) as any,
      });
    }

    return { appliedAmount, grandTotal, appliedCardIds };
  }

  /**
   * Settles PENDING gift-card DEBIT rows for this reservation (deducts `cash_card.balance`, marks rows COMPLETED).
   * Use after checkout when `gift_card_applied` was set during reservation (e.g. external / PIN flow).
   */
  async settlePendingGiftCardDebitsForReservation(
    tx: Prisma.TransactionClient,
    reservationId: string,
    processedBy?: number,
  ): Promise<{
    total_deducted: number;
    applied_cards: Array<{ card_id: number; amount: number }>;
  }> {
    return this.updateGiftCardBalanceForReservation(tx, reservationId, processedBy);
  }

  private async updateGiftCardBalanceForReservation(
    tx: Prisma.TransactionClient,
    reservationId: string,
    processedBy?: number,
  ): Promise<{
    total_deducted: number;
    applied_cards: Array<{ card_id: number; amount: number }>;
  }> {
    const pendingDebitRows = await tx.cash_card_transaction.findMany({
      where: {
        reservation_id: reservationId,
        transaction_type: 'DEBIT' as any,
        status: CashCardTransactionStatus.PENDING,
      } as any,
      orderBy: { id: 'asc' },
    });

    if (!pendingDebitRows.length) {
      return { total_deducted: 0, applied_cards: [] };
    }

    const appliedCards: Array<{ card_id: number; amount: number }> = [];
    let totalDeducted = 0;

    for (const row of pendingDebitRows) {
      const card = await tx.cash_card.findFirst({
        where: {
          id: Number(row.cash_card_id),
          is_deleted: false,
          is_active: true,
          status: 'active',
        },
      });

      if (!card) {
        throw new Error(`Gift card ${row.cash_card_id} was not found`);
      }
      assertGiftCardNotExpired(card);

      const balanceBefore = Number(card.balance || 0);
      const deductionAmount = Number(row.amount || 0);

      if (deductionAmount <= 0) {
        continue;
      }

      if (balanceBefore < deductionAmount) {
        throw new Error(`Insufficient balance for gift card ${card.card_number}`);
      }

      const balanceAfter = Math.max(balanceBefore - deductionAmount, 0);

      await tx.cash_card.update({
        where: { id: card.id },
        data: {
          balance: balanceAfter,
          total_spent: Number(card.total_spent || 0) + deductionAmount,
          last_used_at: new Date(),
        },
      });

      await tx.cash_card_transaction.update({
        where: { id: row.id },
        data: {
          status: CashCardTransactionStatus.COMPLETED,
          balance_before: balanceBefore,
          balance_after: balanceAfter,
          processed_by: processedBy ?? row.processed_by ?? undefined,
        },
      });

      totalDeducted += deductionAmount;
      appliedCards.push({ card_id: card.id, amount: deductionAmount });
    }

    return { total_deducted: totalDeducted, applied_cards: appliedCards };
  }

  private getDayOfWeek(date: Date): string {
    const dayNames = ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'];
    return dayNames[date.getDay()] || 'MON';
  }

  private async createCashCardsFromReservationItems(
    reservationItems: Array<{
      product_id: number;
      quantity: number;
      product?: { product_type?: string } | null;
    }>,
    customerData: { name?: string | null; email?: string | null; phone?: string | null } | null,
    transactionId: number,
    reservationId: string | null,
    user: AuthenticatedRequest['user'],
    rechargeIntents?: Array<{
      product_id: number;
      quantity?: number;
      card_id?: number;
      card_number?: string;
      card_serial?: string;
      rfid_tag?: string;
      barcode?: string;
    }>,
  ): Promise<{ created_cards: any[]; recharged_cards: any[] }> {
    if (!Array.isArray(reservationItems) || reservationItems.length === 0) {
      return { created_cards: [], recharged_cards: [] };
    }

    const cashCardProductIds = [...new Set(reservationItems.map(item => Number(item.product_id)))];
    const products = await prisma.product.findMany({
      where: {
        id: { in: cashCardProductIds },
        is_deleted: false,
      },
      select: {
        id: true,
        business_unit_id: true,
        location_id: true,
        sub_location_id: true,
      },
    });
    const productMap = new Map(products.map(product => [product.id, product]));

    const createdCards: any[] = [];
    const rechargedCards: any[] = [];
    const rechargeQueue = (rechargeIntents || [])
      .map(item => ({
        ...item,
        product_id: Number(item.product_id),
        remaining: Math.max(Number(item.quantity || 0), 0),
      }))
      .filter(item => item.product_id > 0 && item.remaining > 0);

    const takeRechargeIntent = (productId: number) => {
      const idx = rechargeQueue.findIndex(
        item => Number(item.product_id) === Number(productId) && item.remaining > 0,
      );
      if (idx < 0) return null;
      const intent = rechargeQueue[idx];
      if (!intent) return null;
      intent.remaining -= 1;
      return intent;
    };

    for (const item of reservationItems) {
      const qty = Math.max(Number(item.quantity || 0), 0);
      if (qty === 0) {
        continue;
      }

      const product = productMap.get(Number(item.product_id));
      const createPayload = {
        card_type: 'standard',
        business_unit_id: product?.business_unit_id ?? undefined,
        location_id: product?.location_id ?? undefined,
        sub_location_id: product?.sub_location_id ?? undefined,
        holder_name: customerData?.name ?? undefined,
        holder_email: customerData?.email ?? undefined,
        holder_phone: customerData?.phone ?? undefined,
        product_ids: [Number(item.product_id)],
        transaction_id: transactionId,
        reservation_id: reservationId,
      };

      const newCardsToIssue = Math.max(
        qty -
        rechargeQueue
          .filter(intent => Number(intent.product_id) === Number(item.product_id))
          .reduce((sum, intent) => sum + Math.max(Number(intent.remaining || 0), 0), 0),
        0,
      );
      if (newCardsToIssue > 0) {
        await cashCardService.assertMaxCardsPerTransaction(
          Number(item.product_id),
          newCardsToIssue,
          {
            transactionId,
            reservationId: reservationId ?? undefined,
          },
        );
      }

      for (let i = 0; i < qty; i += 1) {
        const rechargeIntent = takeRechargeIntent(Number(item.product_id));
        if (rechargeIntent) {
          const recharged = await cashCardService.rechargeCard(
            {
              card_id: rechargeIntent.card_id ? Number(rechargeIntent.card_id) : undefined,
              card_number: rechargeIntent.card_number,
              card_serial: rechargeIntent.card_serial,
              rfid_tag: rechargeIntent.rfid_tag,
              barcode: rechargeIntent.barcode,
              product_ids: [Number(item.product_id)],
              customer_name: customerData?.name ?? undefined,
              customer_email: customerData?.email ?? undefined,
              customer_phone: customerData?.phone ?? undefined,
            },
            user,
          );
          rechargedCards.push(recharged);
        } else {
          const card = await cashCardService.createCashCard(createPayload, user);
          createdCards.push(card);
        }
      }
    }

    return { created_cards: createdCards, recharged_cards: rechargedCards };
  }

  private async createScheduleAndMapper(
    tx: any,
    product: any,
    date: Date,
    dateTimeSlotId: number,
    attributeId: number | null,
    instructorIds: number[],
    transactionId: number,
    customerId: string,
    dateToWeekMap: Map<string, number>,
    quantity: number = 1,
  ): Promise<void> {
    const dayStart = moment(date).startOf('day');
    const dateKey = dayStart.format('YYYY-MM-DD');
    const dayName = this.getDayOfWeek(date);

    console.log(`Processing date: ${dateKey} (${dayName})`);

    const slotRange = await tx.time_slot_range.findUnique({
      where: { id: dateTimeSlotId },
      select: { start_time: true, end_time: true },
    });

    if (!slotRange) {
      console.log(`Time slot range ${dateTimeSlotId} not found for date ${dateKey} - SKIPPING`);
      return;
    }

    const scheduleStart = dayStart.clone().set({
      hour: moment(slotRange.start_time).hour(),
      minute: moment(slotRange.start_time).minute(),
    });
    const scheduleEnd = dayStart.clone().set({
      hour: moment(slotRange.end_time).hour(),
      minute: moment(slotRange.end_time).minute(),
    });

    const attributeIdFromMap = dateToWeekMap.get(dateKey);
    const attributeIdToUse = attributeIdFromMap !== undefined ? attributeIdFromMap : attributeId;

    if (!attributeIdToUse) {
      console.log(`WARNING: No attribute assigned for date ${dateKey} - will use null`);
    }

    // First, try to find an existing SCHEDULED entry to update
    let schedule = await tx.course_schedule.findFirst({
      where: {
        course_id: product.id,
        business_unit_id: product.business_unit_id!,
        time_slot_id: dateTimeSlotId,
        date: { gte: dayStart.toDate(), lt: dayStart.clone().endOf('day').toDate() },
        schedule_type: schedule_type.COURSE,
        schedule_Status: schedule_Status.SCHEDULED,
        is_deleted: false,
        is_active: true,
        ...(attributeIdToUse !== null
          ? { attribute_id: attributeIdToUse }
          : { attribute_id: null }),
      },
    });

    if (schedule) {
      // Update existing SCHEDULED entry to BOOKED
      console.log(
        `Updating existing SCHEDULED schedule ${schedule.id} to BOOKED for date ${dateKey}`,
      );

      let chosenInstructor: number | null = schedule.instructor_id;

      // If no instructor assigned, try to assign one
      if (!chosenInstructor && instructorIds.length > 0) {
        const instructors = await tx.users.findMany({
          where: {
            id: { in: instructorIds },
            is_active: true,
            is_deleted: false,
            is_instructor: true,
          },
          select: { id: true, shift_start_time: true, shift_end_time: true },
        });

        if (instructors.length > 0) {
          const toMinutes = (m: moment.Moment) => m.hours() * 60 + m.minutes();

          const shiftValid = instructors.filter((inst: any) => {
            if (!inst.shift_start_time || !inst.shift_end_time) return true;

            const shiftStart = moment(inst.shift_start_time);
            const shiftEnd = moment(inst.shift_end_time);

            const scheduleStartMin = toMinutes(scheduleStart);
            const scheduleEndMin = toMinutes(scheduleEnd);

            const shiftStartMin = toMinutes(shiftStart);
            const shiftEndMin = toMinutes(shiftEnd);

            if (shiftStartMin <= shiftEndMin) {
              return scheduleStartMin >= shiftStartMin && scheduleEndMin <= shiftEndMin;
            }

            return scheduleStartMin >= shiftStartMin || scheduleEndMin <= shiftEndMin;
          });

          const busy =
            shiftValid.length > 0
              ? await tx.course_schedule.findMany({
                where: {
                  instructor_id: { in: shiftValid.map((i: any) => i.id) },
                  date: { gte: dayStart.toDate(), lt: dayStart.clone().endOf('day').toDate() },
                  is_deleted: false,
                  is_active: true,
                  time_slot_id: dateTimeSlotId,
                  id: { not: schedule.id }, // Exclude current schedule
                },
                select: { instructor_id: true },
              })
              : [];

          const busySet = new Set(busy.map((b: any) => b.instructor_id));
          const available = shiftValid.filter((i: any) => !busySet.has(i.id));

          if (available && available.length) {
            const rotation = await tx.instructor_rotation.findUnique({
              where: { course_id: product.id },
            });

            if (!rotation) {
              chosenInstructor = available[0]?.id ?? null;
            } else {
              const idx = available.findIndex((i: any) => i.id === rotation.last_instructor_id);
              chosenInstructor = available[(idx + 1) % available.length]?.id ?? null;
            }

            if (chosenInstructor) {
              await tx.instructor_rotation.upsert({
                where: { course_id: product.id },
                update: { last_instructor_id: chosenInstructor },
                create: { course_id: product.id, last_instructor_id: chosenInstructor },
              });
            }
          }
        }
      }

      schedule = await tx.course_schedule.update({
        where: { id: schedule.id },
        data: {
          schedule_Status: schedule_Status.BOOKED,
          ...(chosenInstructor !== null && chosenInstructor !== schedule.instructor_id
            ? { instructor_id: chosenInstructor }
            : {}),
          ...(attributeIdToUse !== null && attributeIdToUse !== schedule.attribute_id
            ? { attribute_id: attributeIdToUse }
            : {}),
        },
      });

      console.log(`Successfully updated schedule ${schedule.id} from SCHEDULED to BOOKED`);
    } else {
      // No SCHEDULED entry found, check if there's already a BOOKED entry
      schedule = await tx.course_schedule.findFirst({
        where: {
          course_id: product.id,
          business_unit_id: product.business_unit_id!,
          time_slot_id: dateTimeSlotId,
          date: { gte: dayStart.toDate(), lt: dayStart.clone().endOf('day').toDate() },
          schedule_type: schedule_type.COURSE,
          schedule_Status: schedule_Status.BOOKED,
          is_deleted: false,
          is_active: true,
          ...(attributeIdToUse !== null
            ? { attribute_id: attributeIdToUse }
            : { attribute_id: null }),
        },
      });

      if (!schedule) {
        let chosenInstructor: number | null = null;

        if (instructorIds.length > 0) {
          const instructors = await tx.users.findMany({
            where: {
              id: { in: instructorIds },
              is_active: true,
              is_deleted: false,
              is_instructor: true,
            },
            select: { id: true, shift_start_time: true, shift_end_time: true },
          });

          if (instructors.length > 0) {
            const toMinutes = (m: moment.Moment) => m.hours() * 60 + m.minutes();

            const shiftValid = instructors.filter((inst: any) => {
              if (!inst.shift_start_time || !inst.shift_end_time) return true;

              const shiftStart = moment(inst.shift_start_time);
              const shiftEnd = moment(inst.shift_end_time);

              const scheduleStartMin = toMinutes(scheduleStart);
              const scheduleEndMin = toMinutes(scheduleEnd);

              const shiftStartMin = toMinutes(shiftStart);
              const shiftEndMin = toMinutes(shiftEnd);

              if (shiftStartMin <= shiftEndMin) {
                return scheduleStartMin >= shiftStartMin && scheduleEndMin <= shiftEndMin;
              }

              return scheduleStartMin >= shiftStartMin || scheduleEndMin <= shiftEndMin;
            });

            const busy =
              shiftValid.length > 0
                ? await tx.course_schedule.findMany({
                  where: {
                    instructor_id: { in: shiftValid.map((i: any) => i.id) },
                    date: { gte: dayStart.toDate(), lt: dayStart.clone().endOf('day').toDate() },
                    is_deleted: false,
                    is_active: true,
                    time_slot_id: dateTimeSlotId,
                  },
                  select: { instructor_id: true },
                })
                : [];

            const busySet = new Set(busy.map((b: any) => b.instructor_id));
            const available = shiftValid.filter((i: any) => !busySet.has(i.id));

            if (available && available.length) {
              const rotation = await tx.instructor_rotation.findUnique({
                where: { course_id: product.id },
              });

              if (!rotation) {
                chosenInstructor = available[0]?.id ?? null;
              } else {
                const idx = available.findIndex((i: any) => i.id === rotation.last_instructor_id);
                chosenInstructor = available[(idx + 1) % available.length]?.id ?? null;
              }

              if (chosenInstructor) {
                await tx.instructor_rotation.upsert({
                  where: { course_id: product.id },
                  update: { last_instructor_id: chosenInstructor },
                  create: { course_id: product.id, last_instructor_id: chosenInstructor },
                });
              }
            }

            if (!chosenInstructor) {
              console.log(
                `WARNING: No instructor available for course ${product.id} on ${dayStart.format('YYYY-MM-DD')} - creating schedule without instructor`,
              );
            }
          } else {
            console.log(
              `WARNING: No active instructors found for course ${product.id} - proceeding without instructor assignment`,
            );
          }
        } else {
          console.log(
            `No instructors assigned to course ${product.id} - creating schedule without instructor`,
          );
        }

        schedule = await tx.course_schedule.create({
          data: {
            course_id: product.id,
            business_unit_id: product.business_unit_id!,
            time_slot_id: dateTimeSlotId,
            date: dayStart.toDate(),
            schedule_type: schedule_type.COURSE,
            schedule_Status: schedule_Status.BOOKED,
            instructor_id: chosenInstructor,
            attribute_id: attributeIdToUse,
          },
        });
      }
    }

    const scheduleDate = schedule.date;
    const scheduleDayName = this.getDayOfWeek(scheduleDate);

    if (!customerId) {
      console.error(
        `ERROR: customer_id is null for transaction ${transactionId} - cannot create mapper entry`,
      );
      throw new Error('Customer ID is missing for this transaction');
    }

    console.log(
      `Creating mapper entry for schedule ${schedule.id}, date: ${scheduleDate}, day: ${scheduleDayName}, attribute: ${attributeIdToUse}, customer_id: ${customerId}`,
    );

    try {
      // Check how many mapper entries already exist for this schedule, transaction, and customer
      const existingMappers = await tx.course_schedule_customer_mapper.findMany({
        where: {
          course_schedule_id: schedule.id,
          transaction_id: transactionId,
          customer_id: customerId,
          is_deleted: false,
        },
      });

      const existingCount = existingMappers.length;
      const neededCount = quantity;

      if (existingCount >= neededCount) {
        console.log(
          `Mapper entries already exist (${existingCount}) for schedule ${schedule.id}, transaction ${transactionId}, customer ${customerId} - skipping`,
        );
      } else {
        const entriesToCreate = neededCount - existingCount;
        console.log(
          `Creating ${entriesToCreate} mapper entry/entries for date ${dateKey} (schedule ${schedule.id}, customer ${customerId}, quantity: ${quantity})`,
        );

        for (let i = 0; i < entriesToCreate; i++) {
          await tx.course_schedule_customer_mapper.create({
            data: {
              course_schedule_id: schedule.id,
              transaction_id: transactionId,
              customer_id: customerId,
              status: course_schedule_transaction_status.PENDING,
              attribute_id: attributeIdToUse,
              date: scheduleDate,
              day: scheduleDayName,
            },
          });
        }

        console.log(
          `Successfully created ${entriesToCreate} mapper entry/entries for date ${dateKey} (schedule ${schedule.id}, customer ${customerId})`,
        );
      }
    } catch (mapperError: any) {
      console.error(`Error creating mapper entry for date ${dateKey}:`, mapperError.message);
      console.error(`Mapper error details:`, mapperError);
      throw mapperError;
    }
  }

  private async createSessionBasedEnrollment(
    tx: any,
    item: any,
    product: any,
    allProductSessions: any[],
    timeSlotRangeId: number | null,
    instructorIds: number[],
    allAttributeIds: number[],
    transactionId: number,
    customerId: string,
  ): Promise<void> {
    const sessionCount = (item as any).course_session_count;
    const selectedDaysForSessions = item.course_days || [];

    console.log(
      `Processing SESSION_BASED course enrollment for product ${product.id}, session count: ${sessionCount}, selected days:`,
      selectedDaysForSessions,
    );

    if (selectedDaysForSessions.length === 0) {
      console.log(`No days selected for session-based enrollment - SKIPPING`);
      return;
    }

    let relevantSessions = allProductSessions;

    if (timeSlotRangeId) {
      const sessionsForTimeSlot = allProductSessions.filter(
        (s: any) => s.time_slot_id === timeSlotRangeId,
      );
      if (sessionsForTimeSlot.length > 0) {
        relevantSessions = sessionsForTimeSlot;
        console.log(
          `Filtering by time slot ${timeSlotRangeId}: found ${relevantSessions.length} sessions`,
        );
      } else {
        console.log(
          `No sessions found for time slot ${timeSlotRangeId}, using all ${allProductSessions.length} sessions`,
        );
      }
    }

    console.log(
      `Checking ${relevantSessions.length} sessions for dates matching selected days:`,
      selectedDaysForSessions,
    );

    const allIncludedDates: Date[] = [];
    const dateToTimeSlotMap = new Map<string, number>();

    for (const session of relevantSessions) {
      if (session.session_dates && session.session_dates.length > 0 && session.time_slot_id) {
        for (const date of session.session_dates) {
          const dateObj = typeof date === 'string' ? new Date(date + 'T00:00:00') : new Date(date);
          if (!isNaN(dateObj.getTime())) {
            const dayOfWeek = this.getDayOfWeek(dateObj);
            if (selectedDaysForSessions.includes(dayOfWeek)) {
              const dateKey = dateObj.toISOString().split('T')[0];
              if (
                dateKey &&
                !allIncludedDates.some(d => d.toISOString().split('T')[0] === dateKey)
              ) {
                allIncludedDates.push(dateObj);
                if (session.time_slot_id) {
                  dateToTimeSlotMap.set(dateKey, session.time_slot_id);
                }
                console.log(
                  `  - Found date ${dateKey} (${dayOfWeek}) from session ${session.id}, time slot: ${session.time_slot_id}`,
                );
              }
            }
          }
        }
      }
    }

    allIncludedDates.sort((a, b) => a.getTime() - b.getTime());

    const sessionDates = allIncludedDates.slice(0, sessionCount);

    console.log(
      `Using ${sessionDates.length} included dates from session_dates for ${sessionCount} sessions:`,
      sessionDates.map(d => d.toISOString().split('T')[0]),
    );

    if (sessionDates.length === 0) {
      console.log(`No session dates found for SESSION_BASED course enrollment`);
      return;
    }

    const dateToWeekMap = this.assignAttributesByWeek(
      sessionDates,
      allAttributeIds,
      product.start_date,
    );

    for (const sessionDate of sessionDates) {
      const dateKey = sessionDate.toISOString().split('T')[0];
      if (!dateKey) continue;

      const dateTimeSlotId = dateToTimeSlotMap.get(dateKey) || timeSlotRangeId;

      if (!dateTimeSlotId) {
        console.log(`No time slot found for date ${dateKey} - SKIPPING`);
        continue;
      }

      const attributeId = dateToWeekMap.get(dateKey) || null;

      await this.createScheduleAndMapper(
        tx,
        product,
        sessionDate,
        dateTimeSlotId,
        attributeId,
        instructorIds,
        transactionId,
        customerId,
        dateToWeekMap,
        item.quantity || 1,
      );
    }
  }

  private async createDateBasedEnrollment(
    tx: any,
    item: any,
    product: any,
    allProductSessions: any[],
    timeSlotRangeId: number | null,
    instructorIds: number[],
    allAttributeIds: number[],
    transactionId: number,
    customerId: string,
  ): Promise<void> {
    console.log(
      `Processing DATE_BASED course (no course pricing) for product ${product.id}, time slot: ${timeSlotRangeId}`,
    );

    console.log(
      `All product sessions:`,
      allProductSessions.map((s: any) => ({
        id: s.id,
        time_slot_id: s.time_slot_id,
        session_dates_count: s.session_dates?.length || 0,
        session_dates: s.session_dates,
      })),
    );

    if (allProductSessions.length === 0) {
      console.log(`No course sessions found for product ${product.id} - SKIPPING`);
      return;
    }

    const selectedSessionDates: Date[] = [];
    const dateToTimeSlotMap = new Map<string, number>();

    for (const session of allProductSessions) {
      if (session.session_dates && session.session_dates.length > 0) {
        console.log(
          `Processing session ${session.id} (time_slot_id: ${session.time_slot_id}) with ${session.session_dates.length} dates:`,
          session.session_dates,
        );
        for (const date of session.session_dates) {
          const dateObj = typeof date === 'string' ? new Date(date + 'T00:00:00') : new Date(date);
          if (!isNaN(dateObj.getTime())) {
            const dateKey = dateObj.toISOString().split('T')[0];
            if (!dateKey) continue;

            const existingDate = selectedSessionDates.find(
              d => d.toISOString().split('T')[0] === dateKey,
            );
            if (!existingDate) {
              selectedSessionDates.push(dateObj);
              if (session.time_slot_id) {
                dateToTimeSlotMap.set(dateKey, session.time_slot_id);
              }
              console.log(
                `  - Added date: ${dateKey} from session ${session.id}, time slot: ${session.time_slot_id}`,
              );
            } else {
              console.log(`  - Skipped duplicate date: ${dateKey}`);
            }
          } else {
            console.log(`  - Skipped invalid date: ${date}`);
          }
        }
        console.log(
          `Processed ${session.session_dates.length} dates from session ${session.id} for DATE_BASED course`,
        );
      } else {
        console.log(`Session ${session.id} has no session_dates, skipping`);
      }
    }

    console.log(
      `Total ${selectedSessionDates.length} unique dates collected for DATE_BASED course from all sessions:`,
      selectedSessionDates.map(d => d.toISOString().split('T')[0]),
    );

    if (selectedSessionDates.length === 0) {
      console.log(`No session dates found for DATE_BASED course enrollment`);
      return;
    }

    const dateToWeekMap = this.assignAttributesByWeek(
      selectedSessionDates,
      allAttributeIds,
      product.start_date,
    );

    for (const sessionDate of selectedSessionDates) {
      const dateKey = sessionDate.toISOString().split('T')[0];
      if (!dateKey) continue;

      const dateTimeSlotId = dateToTimeSlotMap.get(dateKey) || timeSlotRangeId;

      if (!dateTimeSlotId) {
        console.log(`No time slot found for date ${dateKey} - SKIPPING`);
        continue;
      }

      const attributeId = dateToWeekMap.get(dateKey) || null;

      await this.createScheduleAndMapper(
        tx,
        product,
        sessionDate,
        dateTimeSlotId,
        attributeId,
        instructorIds,
        transactionId,
        customerId,
        dateToWeekMap,
        item.quantity || 1,
      );
    }
  }

  private async createWeeklyEnrollment(
    tx: any,
    item: any,
    product: any,
    allProductSessions: any[],
    timeSlotRangeId: number | null,
    instructorIds: number[],
    allAttributeIds: number[],
    transactionId: number,
    customerId: string,
  ): Promise<void> {
    const selectedDays = item.course_days || [];
    console.log(
      `Processing WEEKLY course enrollment for product ${product.id}, time slot: ${timeSlotRangeId}, selected days:`,
      selectedDays,
    );

    let courseSessions = allProductSessions;

    if (timeSlotRangeId) {
      const sessionsForTimeSlot = allProductSessions.filter(
        (s: any) => s.time_slot_id === timeSlotRangeId,
      );
      if (sessionsForTimeSlot.length > 0) {
        courseSessions = sessionsForTimeSlot;
        console.log(
          `Filtering by time slot ${timeSlotRangeId}: found ${courseSessions.length} sessions`,
        );
      } else {
        console.log(
          `No sessions found for time slot ${timeSlotRangeId}, using all ${allProductSessions.length} sessions`,
        );
      }
    }

    console.log(
      `Found ${allProductSessions.length} total course sessions for product ${product.id}`,
    );
    console.log(`Using ${courseSessions.length} course sessions for processing`);
    console.log(
      `Course sessions details:`,
      courseSessions.map((s: any) => ({
        id: s.id,
        time_slot_id: s.time_slot_id,
        days_of_week: s.days_of_week,
        attribute_id: s.attribute_id,
        session_dates_count: s.session_dates?.length || 0,
      })),
    );

    if (courseSessions.length === 0) {
      console.log(`No course sessions found for product ${product.id}`);
      return;
    }

    const selectedSessionDates: Date[] = [];
    const dateToTimeSlotMap = new Map<string, number>();

    for (const selectedDay of selectedDays) {
      console.log(`Processing selected day: ${selectedDay}`);

      const sessionsForDay = courseSessions.filter(
        (session: any) => session.days_of_week && session.days_of_week.includes(selectedDay),
      );

      console.log(`Found ${sessionsForDay.length} sessions for day ${selectedDay}`);

      if (sessionsForDay.length === 0) {
        console.log(`No course sessions found for selected day ${selectedDay} - SKIPPING`);
        continue;
      }

      for (const session of sessionsForDay) {
        if (session.session_dates && session.session_dates.length > 0) {
          for (const date of session.session_dates) {
            const dateObj =
              typeof date === 'string' ? new Date(date + 'T00:00:00') : new Date(date);
            if (isNaN(dateObj.getTime())) continue;

            const dayOfWeek = this.getDayOfWeek(dateObj);

            if (dayOfWeek === selectedDay) {
              const dateKey = dateObj.toISOString().split('T')[0];
              if (
                dateKey &&
                !selectedSessionDates.some(d => d.toISOString().split('T')[0] === dateKey)
              ) {
                selectedSessionDates.push(dateObj);
                if (session.time_slot_id) {
                  dateToTimeSlotMap.set(dateKey, session.time_slot_id);
                }
                console.log(
                  `  - Added date: ${dateKey} (${dayOfWeek}) from session ${session.id}, time slot: ${session.time_slot_id}`,
                );
              }
            }
          }
          console.log(
            `Using ${session.session_dates.length} included dates from session ${session.id} for day ${selectedDay}`,
          );
        } else {
          console.log(
            `Session ${session.id} has no session_dates (included dates) for day ${selectedDay} - SKIPPING`,
          );
        }
      }
    }

    console.log(
      `Total ${selectedSessionDates.length} unique dates collected for WEEKLY course from selected days [${selectedDays.join(', ')}]:`,
      selectedSessionDates.map(d => d.toISOString().split('T')[0]),
    );

    if (selectedSessionDates.length === 0) {
      console.log(`No session dates found for WEEKLY course enrollment`);
      return;
    }

    const dateToWeekMap = this.assignAttributesByWeek(
      selectedSessionDates,
      allAttributeIds,
      product.start_date,
    );

    for (const sessionDate of selectedSessionDates) {
      const dateKey = sessionDate.toISOString().split('T')[0];
      if (!dateKey) continue;

      const dateTimeSlotId = dateToTimeSlotMap.get(dateKey) || timeSlotRangeId;

      if (!dateTimeSlotId) {
        console.log(`No time slot found for date ${dateKey} - SKIPPING`);
        continue;
      }

      const attributeId = dateToWeekMap.get(dateKey) || null;

      await this.createScheduleAndMapper(
        tx,
        product,
        sessionDate,
        dateTimeSlotId,
        attributeId,
        instructorIds,
        transactionId,
        customerId,
        dateToWeekMap,
        item.quantity || 1,
      );
    }
  }

  private assignAttributesByWeek(
    dates: Date[],
    allAttributeIds: number[],
    startDate: Date | null,
  ): Map<string, number> {
    const dateToWeekMap = new Map<string, number>();

    if (dates.length > 0 && allAttributeIds.length > 0 && startDate) {
      const start = new Date(startDate);
      start.setHours(0, 0, 0, 0);

      const datesByWeek = new Map<number, Date[]>();

      for (const date of dates) {
        const daysDiff = Math.floor((date.getTime() - start.getTime()) / (1000 * 60 * 60 * 24));
        const weekNumber = Math.floor(daysDiff / 7) + 1;

        if (!datesByWeek.has(weekNumber)) {
          datesByWeek.set(weekNumber, []);
        }
        datesByWeek.get(weekNumber)!.push(date);
      }

      const sortedWeekNumbers = Array.from(datesByWeek.keys()).sort((a, b) => a - b);

      for (const weekNumber of sortedWeekNumbers) {
        const weekDates = datesByWeek.get(weekNumber) || [];
        weekDates.sort((a, b) => a.getTime() - b.getTime());

        const attributeIndex = (weekNumber - 1) % allAttributeIds.length;
        const attributeId = allAttributeIds[attributeIndex];

        if (attributeId !== undefined) {
          console.log(
            `Week ${weekNumber}: Assigning attribute ${attributeId} to ${weekDates.length} date(s)`,
          );
          for (const date of weekDates) {
            const dateKey = date.toISOString().split('T')[0] || '';
            if (dateKey) {
              dateToWeekMap.set(dateKey, attributeId);
              const dayName = this.getDayOfWeek(date);
              console.log(
                `  - Date ${dateKey} (${dayName}, Week ${weekNumber}) assigned attribute ${attributeId}`,
              );
            }
          }
        }
      }
    }

    return dateToWeekMap;
  }

  async createCourseEnrollment(tx: any, transactionId: number): Promise<void> {
    const transaction = await tx.transaction_master.findFirst({
      where: {
        id: transactionId,
        is_active: true,
        is_deleted: false,
        payment_status: payment_status.PAID,
      },
      select: {
        customer_id: true,
        reservation: {
          select: {
            reservation_items: {
              select: {
                id: true,
                course_flexible_start_date: true,
                quantity: true,
                schedule_id: true,
                course_days: true,
                course_session_count: true,
                schedule: {
                  select: {
                    time_slots: true,
                    product_time_slot: {
                      select: {
                        time_slot_range_id: true,
                      },
                    },
                  },
                },
                product: {
                  select: {
                    id: true,
                    product_type: true,
                    course_type: true,
                    start_date: true,
                    end_date: true,
                    total_days: true,
                    days_of_week: true,
                    business_unit_id: true,
                    max_capacity: true,
                    courseInstructors: { select: { instructor: { select: { id: true } } } },
                  },
                },
              },
            },
          },
        },
      },
    });

    if (!transaction?.reservation) return;

    const courseItems = transaction.reservation.reservation_items.filter(
      (i: any) => i.product?.product_type === product_type.COURSE,
    );

    for (const item of courseItems) {
      const product = item.product!;
      const instructorIds = product.courseInstructors.map((i: any) => i.instructor.id);

      if (instructorIds.length === 0) {
        console.log(
          `No instructors found for course ${product.id} - proceeding without instructor assignment`,
        );
      }

      const timeSlotRangeId = item.schedule?.product_time_slot?.time_slot_range_id;
      if (!timeSlotRangeId) {
        console.log(`No time slot range found for reservation item ${item.id}`);
        continue;
      }

      const coursePricing = await tx.course_pricing.findMany({
        where: {
          product_id: product.id,
          is_deleted: false,
          is_active: true,
        },
        select: {
          id: true,
          pricing_type: true,
          days_per_week: true,
          session_count: true,
        },
      });

      const allProductSessions = await tx.course_session.findMany({
        where: {
          product_id: product.id,
          is_deleted: false,
          is_active: true,
        },
        select: {
          id: true,
          session_dates: true,
          days_of_week: true,
          time_slot_id: true,
          attribute_id: true,
        },
      });

      const allAttributeIds: number[] = [];
      for (const session of allProductSessions) {
        if (session.attribute_id && !allAttributeIds.includes(session.attribute_id)) {
          allAttributeIds.push(session.attribute_id);
        }
      }

      allAttributeIds.sort((a, b) => a - b);
      console.log(`All attribute IDs found across all sessions: [${allAttributeIds.join(', ')}]`);

      if (allAttributeIds.length === 0) {
        console.log(`No attributes found in course sessions - cannot assign attributes by week`);
      }

      const isWeekly = coursePricing.some(
        (cp: any) => cp.pricing_type === 'WEEKLY' || (!cp.pricing_type && cp.days_per_week),
      );
      const isSessionBased = coursePricing.some(
        (cp: any) => cp.pricing_type === 'SESSION_BASED' || cp.session_count,
      );

      if (!transaction.customer_id) {
        console.error(`ERROR: transaction.customer_id is null for transaction ${transactionId}`);
        throw new Error('Customer ID is missing for this transaction');
      }

      if (isSessionBased && (item as any).course_session_count) {
        await this.createSessionBasedEnrollment(
          tx,
          item,
          product,
          allProductSessions,
          timeSlotRangeId,
          instructorIds,
          allAttributeIds,
          transactionId,
          transaction.customer_id,
        );
      } else if (!isWeekly) {
        await this.createDateBasedEnrollment(
          tx,
          item,
          product,
          allProductSessions,
          timeSlotRangeId,
          instructorIds,
          allAttributeIds,
          transactionId,
          transaction.customer_id,
        );
      } else {
        await this.createWeeklyEnrollment(
          tx,
          item,
          product,
          allProductSessions,
          timeSlotRangeId,
          instructorIds,
          allAttributeIds,
          transactionId,
          transaction.customer_id,
        );
      }

      console.log(`Completed processing all dates for product ${product.id}`);
    }
  }

  /** Parse "HH:mm" to minutes since midnight */
  private parseTimeToMinutes(timeStr: string | undefined): number {
    if (timeStr == null || typeof timeStr !== 'string') return 0;
    const parts = timeStr.trim().split(':');
    const h = parseInt(String(parts[0] ?? 0), 10);
    const m = parts.length > 1 ? parseInt(String(parts[1] ?? 0), 10) : 0;
    if (Number.isNaN(h)) return 0;
    return (h || 0) * 60 + (Number.isNaN(m) ? 0 : m);
  }

  /**
   * Creates course_schedule and course_schedule_customer_mapper entries for private session items:
   * - PRIVATE_SESSION product type, or
   * - Any reservation item with private_session_config_id (e.g. "Run Private Sessions" on a course).
   * One course_schedule + one mapper per selected date/time slot. Does not touch regular COURSE flow.
   */
  async createPrivateSessionEnrollment(tx: any, transactionId: number): Promise<void> {
    const transaction = await tx.transaction_master.findFirst({
      where: {
        id: transactionId,
        is_active: true,
        is_deleted: false,
        payment_status: payment_status.PAID,
      },
      select: {
        customer_id: true,
        reservation: {
          select: {
            customer_name: true,
            email: true,
            phone: true,
            reservation_items: {
              where: { is_deleted: false },
              select: {
                id: true,
                date: true,
                start_time: true,
                end_time: true,
                private_session_slots: true,
                product_id: true,
                linked_product_id: true,
                private_session_config_id: true,
                private_session_config: {
                  select: {
                    instructor_id: true,
                    attribute_id: true,
                    pricing_type: true,
                    min_duration: true,
                    max_duration: true,
                  },
                },
                product: {
                  select: {
                    id: true,
                    business_unit_id: true,
                    product_type: true,
                  },
                },
              },
            },
          },
        },
        customer: {
          select: {
            id: true,
            name: true,
            email: true,
            phone: true,
          },
        },
      },
    });

    if (!transaction?.reservation) return;

    const privateItems = transaction.reservation.reservation_items.filter(
      (i: any) =>
        i.product?.product_type === product_type.PRIVATE_SESSION ||
        (i as any).private_session_config_id,
    );

    if (privateItems.length === 0) return;

    const customerName =
      transaction.reservation.customer_name ??
      (transaction.customer as { name?: string } | null)?.name ??
      'Customer';
    const customerEmail =
      transaction.reservation.email ??
      (transaction.customer as { email?: string } | null)?.email ??
      null;
    const customerPhone =
      transaction.reservation.phone ??
      (transaction.customer as { phone?: string } | null)?.phone ??
      null;
    const customerCountryCode: string | null = null;
    const customerId = transaction.customer_id;

    for (const item of privateItems) {
      const product = item.product;
      const businessUnitId = product?.business_unit_id;
      if (!businessUnitId) {
        console.log(`Private session item ${item.id}: product has no business_unit_id - skipping`);
        continue;
      }

      const courseId = item.linked_product_id ?? item.product_id;

      const configInstructorId =
        (item.private_session_config as { instructor_id?: number | null } | null)?.instructor_id ??
        null;

      const courseInstructors = await tx.course_instructor.findMany({
        where: {
          product_id: courseId,
          is_active: true,
          is_deleted: false,
          instructor: {
            is_active: true,
            is_deleted: false,
            is_instructor: true,
          },
        },
        select: { instructor_id: true },
      });
      const instructorIds = courseInstructors.map(
        (ci: { instructor_id: number }) => ci.instructor_id,
      );
      const chosenInstructorId: number | null =
        configInstructorId ??
        (instructorIds.length > 0
          ? instructorIds[Math.floor(Math.random() * instructorIds.length)]
          : null);

      type Slot = { date: string | Date; fromTime?: string; toTime?: string };
      let slots: Slot[] = [];
      const rawSlots = item.private_session_slots;
      if (Array.isArray(rawSlots) && rawSlots.length > 0) {
        slots = rawSlots as Slot[];
      } else if (item.date != null) {
        const fromTime =
          item.start_time != null ? moment(item.start_time).format('HH:mm') : undefined;
        const toTime = item.end_time != null ? moment(item.end_time).format('HH:mm') : undefined;
        slots = [{ date: item.date, fromTime, toTime }];
      }

      if (slots.length === 0) {
        console.log(`Private session item ${item.id}: no date/slots - skipping`);
        continue;
      }

      const config = item.private_session_config as {
        pricing_type?: string;
        min_duration?: number | null;
        max_duration?: number | null;
      } | null;
      const minDur = config?.min_duration ?? null;
      const maxDur = config?.max_duration ?? null;
      if (minDur != null || maxDur != null) {
        const pt = config?.pricing_type ?? 'PER_HOUR';
        if (pt === 'FIXED') {
          const expected = minDur ?? maxDur ?? 0;
          for (let i = 0; i < slots.length; i++) {
            const s = slots[i];
            if (s == null) continue;
            const from = this.parseTimeToMinutes(s.fromTime);
            const to = this.parseTimeToMinutes(s.toTime);
            const slotMinutes = Math.max(0, to - from);
            if (slotMinutes !== expected) {
              throw new Error(
                `Private session: each slot must be exactly ${expected} minutes. This slot has ${slotMinutes} minutes`,
              );
            }
          }
        } else {
          let totalMinutes = 0;
          for (const s of slots) {
            const from = this.parseTimeToMinutes(s?.fromTime);
            const to = this.parseTimeToMinutes(s?.toTime);
            totalMinutes += Math.max(0, to - from);
          }
          const duration = pt === 'PER_HOUR' ? totalMinutes / 60 : totalMinutes;
          if (minDur != null && duration < minDur) {
            throw new Error('Private session duration is below the minimum allowed');
          }
          if (maxDur != null && duration > maxDur) {
            throw new Error('Private session duration exceeds the maximum allowed');
          }
        }
      }

      for (const slot of slots) {
        const dateObj =
          typeof slot.date === 'string'
            ? moment(slot.date).startOf('day').toDate()
            : moment(slot.date).startOf('day').toDate();
        let startTime: Date | null = null;
        let endTime: Date | null = null;
        if (slot.fromTime != null) {
          const parts = String(slot.fromTime).split(':');
          const h = Number(parts[0]) || 0;
          const m = Number(parts[1]) || 0;
          startTime = moment(dateObj).hour(h).minute(m).second(0).millisecond(0).toDate();
        } else if (item.start_time) {
          startTime = moment(item.start_time).toDate();
        }
        if (slot.toTime != null) {
          const parts = String(slot.toTime).split(':');
          const h = Number(parts[0]) || 0;
          const m = Number(parts[1]) || 0;
          endTime = moment(dateObj).hour(h).minute(m).second(0).millisecond(0).toDate();
        } else if (item.end_time) {
          endTime = moment(item.end_time).toDate();
        }

        const configAttributeId =
          (item.private_session_config as { attribute_id?: number | null } | null)?.attribute_id ??
          null;

        const schedule = await tx.course_schedule.create({
          data: {
            business_unit_id: businessUnitId,
            course_id: courseId,
            date: dateObj,
            start_time: startTime,
            end_time: endTime,
            schedule_type: schedule_type.PRIVATE_SESSION,
            schedule_Status: schedule_Status.BOOKED,
            instructor_id: chosenInstructorId,
            attribute_id: configAttributeId,
            customer_name: customerName,
            customer_email: customerEmail,
            customer_phone: customerPhone,
            customer_country_code: customerCountryCode,
            is_paid: true,
          },
        });

        if (customerId) {
          await tx.course_schedule_customer_mapper.create({
            data: {
              course_schedule_id: schedule.id,
              transaction_id: transactionId,
              customer_id: customerId,
              status: course_schedule_transaction_status.PENDING,
              date: dateObj,
              day: this.getDayOfWeek(dateObj),
            },
          });
        }
      }
    }
  }

  /**
        
        if (selectedDaysForSessions.length === 0) {
          console.log(`No days selected for session-based enrollment - SKIPPING`);
          continue;
        }
        
        let relevantSessions = allProductSessions;
        
        if (timeSlotRangeId) {
          const sessionsForTimeSlot = allProductSessions.filter((s: any) => s.time_slot_id === timeSlotRangeId);
          if (sessionsForTimeSlot.length > 0) {
            relevantSessions = sessionsForTimeSlot;
            console.log(`Filtering by time slot ${timeSlotRangeId}: found ${relevantSessions.length} sessions`);
          } else {
            console.log(`No sessions found for time slot ${timeSlotRangeId}, using all ${allProductSessions.length} sessions`);
          }
        }
        
        console.log(`Checking ${relevantSessions.length} sessions for dates matching selected days:`, selectedDaysForSessions);
        
        const allIncludedDates: Date[] = [];
        for (const session of relevantSessions) {
          if (session.session_dates && session.session_dates.length > 0 && session.time_slot_id) {
            for (const date of session.session_dates) {
              const dateObj = typeof date === 'string' ? new Date(date + 'T00:00:00') : new Date(date);
              if (!isNaN(dateObj.getTime())) {
                const dayOfWeek = getDayOfWeek(dateObj);
                if (selectedDaysForSessions.includes(dayOfWeek)) {
                  const dateKey = dateObj.toISOString().split('T')[0];
                  if (!allIncludedDates.some(d => d.toISOString().split('T')[0] === dateKey)) {
                    allIncludedDates.push(dateObj);
                    dateToTimeSlotMap.set(dateKey, session.time_slot_id);
                    console.log(`  - Found date ${dateKey} (${dayOfWeek}) from session ${session.id}, time slot: ${session.time_slot_id}`);
                  }
                }
              }
            }
          }
        }
        
        allIncludedDates.sort((a, b) => a.getTime() - b.getTime());
        
        const sessionDates = allIncludedDates.slice(0, sessionCount);
        
        console.log(`Using ${sessionDates.length} included dates from session_dates for ${sessionCount} sessions:`, sessionDates.map(d => d.toISOString().split('T')[0]));
        
        selectedSessionDates.push(...sessionDates);
        selectedDays = selectedDaysForSessions;
      } else if (!isWeekly) {
        selectedDays = ['DATE_BASED'];
        console.log(`Processing DATE_BASED course (no course pricing) for product ${product.id}, time slot: ${timeSlotRangeId}`);
        
        console.log(`All product sessions:`, allProductSessions.map((s: any) => ({
          id: s.id,
          time_slot_id: s.time_slot_id,
          session_dates_count: s.session_dates?.length || 0,
          session_dates: s.session_dates
        })));
        
        if (allProductSessions.length === 0) {
          console.log(`No course sessions found for product ${product.id} - SKIPPING`);
          continue;
        }
        
        for (const session of allProductSessions) {
          if (session.session_dates && session.session_dates.length > 0) {
            console.log(`Processing session ${session.id} (time_slot_id: ${session.time_slot_id}) with ${session.session_dates.length} dates:`, session.session_dates);
            for (const date of session.session_dates) {
              const dateObj = typeof date === 'string' ? new Date(date + 'T00:00:00') : new Date(date);
              if (!isNaN(dateObj.getTime())) {
                const dateKey = dateObj.toISOString().split('T')[0];
                const existingDate = selectedSessionDates.find(d => d.toISOString().split('T')[0] === dateKey);
                if (!existingDate) {
                  selectedSessionDates.push(dateObj);
                  if (session.time_slot_id) {
                    dateToTimeSlotMap.set(dateKey, session.time_slot_id);
                  }
                  console.log(`  - Added date: ${dateKey} from session ${session.id}, time slot: ${session.time_slot_id}`);
                } else {
                  console.log(`  - Skipped duplicate date: ${dateKey}`);
                }
              } else {
                console.log(`  - Skipped invalid date: ${date}`);
              }
            }
            console.log(`Processed ${session.session_dates.length} dates from session ${session.id} for DATE_BASED course`);
          } else {
            console.log(`Session ${session.id} has no session_dates, skipping`);
          }
        }
        
        console.log(`Total ${selectedSessionDates.length} unique dates collected for DATE_BASED course from all sessions:`, selectedSessionDates.map(d => d.toISOString().split('T')[0]));
        selectedDays = ['DATE_BASED'];
      } else {
        selectedDays = item.course_days || [];
        console.log(`Processing WEEKLY course enrollment for product ${product.id}, time slot: ${timeSlotRangeId}, selected days:`, selectedDays);

        let courseSessions = allProductSessions;
        
        if (timeSlotRangeId) {
          const sessionsForTimeSlot = allProductSessions.filter((s: any) => s.time_slot_id === timeSlotRangeId);
          if (sessionsForTimeSlot.length > 0) {
            courseSessions = sessionsForTimeSlot;
            console.log(`Filtering by time slot ${timeSlotRangeId}: found ${courseSessions.length} sessions`);
          } else {
            console.log(`No sessions found for time slot ${timeSlotRangeId}, using all ${allProductSessions.length} sessions`);
          }
        }
        
        console.log(`Found ${allProductSessions.length} total course sessions for product ${product.id}`);
        console.log(`Using ${courseSessions.length} course sessions for processing`);
        console.log(`Course sessions details:`, courseSessions.map((s: any) => ({
          id: s.id,
          time_slot_id: s.time_slot_id,
          days_of_week: s.days_of_week,
          attribute_id: s.attribute_id,
          session_dates_count: s.session_dates?.length || 0
        })));

        if (courseSessions.length === 0) {
          console.log(`No course sessions found for product ${product.id}`);
          continue;
        }
        
        for (const selectedDay of selectedDays) {
          console.log(`Processing selected day: ${selectedDay}`);
          
          const sessionsForDay = courseSessions.filter((session: any) => 
            session.days_of_week && session.days_of_week.includes(selectedDay)
          );
          
          console.log(`Found ${sessionsForDay.length} sessions for day ${selectedDay}`);
          
          if (sessionsForDay.length === 0) {
            console.log(`No course sessions found for selected day ${selectedDay} - SKIPPING`);
            continue;
          }
          
          for (const session of sessionsForDay) {
            if (session.session_dates && session.session_dates.length > 0) {
              for (const date of session.session_dates) {
                const dateObj = typeof date === 'string' ? new Date(date + 'T00:00:00') : new Date(date);
                if (isNaN(dateObj.getTime())) continue;
                
                const dayOfWeek = getDayOfWeek(dateObj);
                
                if (dayOfWeek === selectedDay) {
                  const dateKey = dateObj.toISOString().split('T')[0];
                  if (!selectedSessionDates.some(d => d.toISOString().split('T')[0] === dateKey)) {
                    selectedSessionDates.push(dateObj);
                    if (session.time_slot_id) {
                      dateToTimeSlotMap.set(dateKey, session.time_slot_id);
                    }
                    console.log(`  - Added date: ${dateKey} (${dayOfWeek}) from session ${session.id}, time slot: ${session.time_slot_id}`);
                  }
                }
              }
              console.log(`Using ${session.session_dates.length} included dates from session ${session.id} for day ${selectedDay}`);
            } else {
              console.log(`Session ${session.id} has no session_dates (included dates) for day ${selectedDay} - SKIPPING`);
            }
          }
        }
        
        console.log(`Total ${selectedSessionDates.length} unique dates collected for WEEKLY course from selected days [${selectedDays.join(', ')}]:`, selectedSessionDates.map(d => d.toISOString().split('T')[0]));
      }
      
      selectedSessionDates.sort((a, b) => a.getTime() - b.getTime());
      
      if (selectedSessionDates.length > 0 && allAttributeIds.length > 0 && product.start_date) {
        const startDate = new Date(product.start_date);
        startDate.setHours(0, 0, 0, 0);
        
        const datesByWeek = new Map<number, Date[]>();
        
        for (const date of selectedSessionDates) {
          const daysDiff = Math.floor((date.getTime() - startDate.getTime()) / (1000 * 60 * 60 * 24));
          const weekNumber = Math.floor(daysDiff / 7) + 1;
          
          if (!datesByWeek.has(weekNumber)) {
            datesByWeek.set(weekNumber, []);
          }
          datesByWeek.get(weekNumber)!.push(date);
        }
        
        const sortedWeekNumbers = Array.from(datesByWeek.keys()).sort((a, b) => a - b);
        
        for (const weekNumber of sortedWeekNumbers) {
          const weekDates = datesByWeek.get(weekNumber) || [];
          weekDates.sort((a, b) => a.getTime() - b.getTime());
          
          const attributeIndex = (weekNumber - 1) % allAttributeIds.length;
          const attributeId = allAttributeIds[attributeIndex];
          
          if (attributeId !== undefined) {
            console.log(`Week ${weekNumber}: Assigning attribute ${attributeId} to ${weekDates.length} date(s)`);
            for (const date of weekDates) {
              const dateKey = date.toISOString().split('T')[0] || '';
              if (dateKey) {
                dateToWeekMap.set(dateKey, attributeId);
                const dayName = getDayOfWeek(date);
                console.log(`  - Date ${dateKey} (${dayName}, Week ${weekNumber}) assigned attribute ${attributeId}`);
              }
            }
          }
        }
      }

      if (selectedSessionDates.length === 0) {
        console.log(`No session dates found for course sessions of product ${product.id} matching selected days [${selectedDays.join(', ')}]`);
        continue;
      }

      console.log(`Found ${selectedSessionDates.length} session dates before deduplication for selected days [${selectedDays.join(', ')}]`);

      const uniqueDates = Array.from(new Set(selectedSessionDates.map(d => {
        const dateStr = typeof d === 'string' ? d : d.toISOString().split('T')[0];
        return dateStr || '';
      }))).filter(dateStr => dateStr.length > 0).map(dateStr => {
        const date = new Date(dateStr + 'T00:00:00');
        return date;
      }).filter(d => !isNaN(d.getTime()));

      console.log(`After deduplication, processing ${uniqueDates.length} unique dates:`, uniqueDates.map(d => moment(d).format('YYYY-MM-DD (ddd)')).join(', '));

      const instructors = instructorIds.length > 0
        ? await tx.users.findMany({
            where: { id: { in: instructorIds }, is_active: true, is_deleted: false, is_instructor: true },
            select: { id: true, shift_start_time: true, shift_end_time: true }
          })
        : [];

      if (instructors.length === 0 && instructorIds.length > 0) {
        console.log(`WARNING: No active instructors found for course ${product.id} - proceeding without instructor assignment`);
      }

      console.log(`Processing ${uniqueDates.length} unique dates for product ${product.id}, selected days: [${selectedDays.join(', ')}]`);
      
      for (const sessionDate of uniqueDates) {
        try {
          const dayStart = moment(sessionDate).startOf("day");
          const dateKey = dayStart.format('YYYY-MM-DD');
          const dayName = getDayOfWeek(sessionDate);
          
          console.log(`Processing date: ${dateKey} (${dayName})`);
          
          const dateTimeSlotId = dateToTimeSlotMap.get(dateKey) || timeSlotRangeId;
          
          if (!dateTimeSlotId) {
            console.log(`No time slot found for date ${dateKey} - SKIPPING`);
            continue;
          }
          
          const slotRange = await tx.time_slot_range.findUnique({
            where: { id: dateTimeSlotId },
            select: { start_time: true, end_time: true }
          });

          if (!slotRange) {
            console.log(`Time slot range ${dateTimeSlotId} not found for date ${dateKey} - SKIPPING`);
            continue;
          }
          
        const scheduleStart = dayStart.clone().set({
            hour: moment(slotRange.start_time).hour(),
            minute: moment(slotRange.start_time).minute(),
        });
        const scheduleEnd = dayStart.clone().set({
            hour: moment(slotRange.end_time).hour(),
            minute: moment(slotRange.end_time).minute(),
          });

        const attributeIdFromMap = dateToWeekMap.get(dateKey);
        const attributeIdToUse = attributeIdFromMap !== undefined ? attributeIdFromMap : null;
        
        if (!attributeIdToUse) {
          console.log(`WARNING: No attribute assigned for date ${dateKey} - will use null`);
        }

        let schedule = await tx.course_schedule.findFirst({
          where: {
            course_id: product.id,
            business_unit_id: product.business_unit_id!,
            time_slot_id: dateTimeSlotId,
            date: { gte: dayStart.toDate(), lt: dayStart.clone().endOf('day').toDate() },
            schedule_type: schedule_type.COURSE,
            is_deleted: false,
              is_active: true,
              ...(attributeIdToUse !== null ? { attribute_id: attributeIdToUse } : { attribute_id: null })
          }
        });

        if (!schedule) {
          let chosenInstructor: number | null = null;

          if (instructors.length > 0) {
            const toMinutes = (m: moment.Moment) => m.hours() * 60 + m.minutes();

            const shiftValid = instructors.filter((inst: any) => {
              if (!inst.shift_start_time || !inst.shift_end_time) return true;

              const shiftStart = moment(inst.shift_start_time);
              const shiftEnd = moment(inst.shift_end_time);

              const scheduleStartMin = toMinutes(scheduleStart);
              const scheduleEndMin = toMinutes(scheduleEnd);

              const shiftStartMin = toMinutes(shiftStart);
              const shiftEndMin = toMinutes(shiftEnd);

              if (shiftStartMin <= shiftEndMin) {
                return scheduleStartMin >= shiftStartMin && scheduleEndMin <= shiftEndMin;
              }

              return (
                scheduleStartMin >= shiftStartMin || scheduleEndMin <= shiftEndMin
              );
            });

            const busy = shiftValid.length > 0
              ? await tx.course_schedule.findMany({
                  where: {
                    instructor_id: { in: shiftValid.map((i: any) => i.id) },
                    date: { gte: dayStart.toDate(), lt: dayStart.clone().endOf('day').toDate() },
                    is_deleted: false,
                    is_active: true,
                    time_slot_id: dateTimeSlotId
                  },
                  select: { instructor_id: true }
                })
              : [];

            const busySet = new Set(busy.map((b: any) => b.instructor_id));
            const available = shiftValid.filter((i: any) => !busySet.has(i.id));

            if (available && available.length) {
              const rotation = await tx.instructor_rotation.findUnique({ where: { course_id: product.id } });

              if (!rotation) {
                chosenInstructor = available[0]?.id ?? null;
              } else {
                const idx = available.findIndex((i: any) => i.id === rotation.last_instructor_id);
                chosenInstructor = available[(idx + 1) % available.length]?.id ?? null;
              }

              if (chosenInstructor) {
                await tx.instructor_rotation.upsert({
                  where: { course_id: product.id },
                  update: { last_instructor_id: chosenInstructor },
                  create: { course_id: product.id, last_instructor_id: chosenInstructor }
                });
              }
            }

            if (!chosenInstructor) {
              console.log(`WARNING: No instructor available for course ${product.id} on ${dayStart.format('YYYY-MM-DD')} - creating schedule without instructor`);
            }
          } else {
            console.log(`No instructors assigned to course ${product.id} - creating schedule without instructor`);
          }

          schedule = await tx.course_schedule.create({
            data: {
              course_id: product.id,
              business_unit_id: product.business_unit_id!,
              time_slot_id: dateTimeSlotId,
              date: dayStart.toDate(),
              schedule_type: schedule_type.COURSE,
              schedule_Status: schedule_Status.BOOKED,
                instructor_id: chosenInstructor,
                attribute_id: attributeIdToUse
            }
          });
        }

          const scheduleDate = schedule.date;
          const scheduleDayName = getDayOfWeek(scheduleDate);
          
          if (!transaction.customer_id) {
            console.error(`ERROR: transaction.customer_id is null for transaction ${transactionId} - cannot create mapper entry`);
            throw new Error('Customer ID is missing for this transaction');
          }
          
          console.log(`Creating mapper entry for schedule ${schedule.id}, date: ${scheduleDate}, day: ${scheduleDayName}, attribute: ${attributeIdToUse}, customer_id: ${transaction.customer_id}`);
          
          try {
            const existingMapper = await tx.course_schedule_customer_mapper.findFirst({
              where: {
                course_schedule_id: schedule.id,
                transaction_id: transactionId,
                customer_id: transaction.customer_id,
                is_deleted: false,
              },
            });
            
            if (existingMapper) {
              console.log(`Mapper entry already exists for schedule ${schedule.id}, transaction ${transactionId}, customer ${transaction.customer_id} - skipping`);
            } else {
        await tx.course_schedule_customer_mapper.create({
          data: {
            course_schedule_id: schedule.id,
            transaction_id: transactionId,
                  customer_id: transaction.customer_id,
            status: course_schedule_transaction_status.PENDING,
                  attribute_id: attributeIdToUse,
                  date: scheduleDate,
                  day: scheduleDayName
                }
              });
              
              console.log(`Successfully created mapper entry for date ${dateKey} (schedule ${schedule.id}, customer ${transaction.customer_id})`);
            }
          } catch (mapperError: any) {
            console.error(`Error creating mapper entry for date ${dateKey}:`, mapperError.message);
            console.error(`Mapper error details:`, mapperError);
            throw mapperError;
          }
        } catch (error: any) {
          console.error(`Error processing date ${sessionDate} for product ${product.id}:`, error.message);
          console.error(error);
          throw error;
        }
      }
      
      console.log(`Completed processing all dates for product ${product.id}`);
    }

  }


  /**
   * Denormalized POS payment reference for booking_record (from transaction_number).
   * Split finalize capstone rows aggregate non-empty refs from child split transactions.
   */
  private async resolveRefTransactionNumberForBooking(
    tx: {
      transaction_master: {
        findMany: (args: unknown) => Promise<Array<{ transaction_number: string | null }>>;
      };
    },
    transaction: { transaction_number?: string | null; meta?: unknown },
  ): Promise<string | null> {
    const direct = String(transaction.transaction_number ?? '').trim();
    if (direct) return direct;

    if (!isPosSplitFinalizeMeta(transaction.meta)) {
      return null;
    }

    const metaObj =
      transaction.meta && typeof transaction.meta === 'object' && !Array.isArray(transaction.meta)
        ? (transaction.meta as Record<string, unknown>)
        : null;
    const childIdsRaw = metaObj?.['pos_split_child_transaction_ids'];
    const childIds = Array.isArray(childIdsRaw)
      ? childIdsRaw.map(x => Number(x)).filter(x => Number.isFinite(x) && x > 0)
      : [];
    if (childIds.length === 0) return null;

    const children = await tx.transaction_master.findMany({
      where: { id: { in: childIds }, is_deleted: false, is_active: true },
      select: { transaction_number: true },
    });
    const refs = children.map(c => String(c.transaction_number ?? '').trim()).filter(Boolean);
    return refs.length > 0 ? refs.join(', ') : null;
  }

  /**
   * Create a denormalized booking record for reporting purposes
   * This function aggregates all reservation and transaction data into a single table
   * to avoid joins when generating reports
   */

  async createBookingRecord(tx: any, transactionId: number, reservationId: string): Promise<any[]> {
    let bookingRecords: any[] = [];
    try {
      const transaction = await tx.transaction_master.findFirst({
        where: { id: transactionId, is_deleted: false },
        include: {
          partner: { select: { id: true, name: true } },
          reservation: {
            include: {
              partner: { select: { id: true, name: true } },
              cash_card_transactions: {
                where: {
                  is_deleted: false,
                  transaction_type: 'DEBIT',
                },
                include: {
                  cash_card: true,
                },
              },
              sale_channel: {
                select: {
                  id: true,
                  name: true,
                  code: true,
                },
              },
              external_distributor: {
                select: {
                  id: true,
                  name: true,
                  det_seller_code: true,
                },
              },
              reservation_items: {
                where: { is_deleted: false, is_active: true },
                include: {
                  product: {
                    include: {
                      category: true,
                      business_unit: true,
                      location: true,
                      sub_location: true,
                      base_price_card: true,
                      eventOrganisers: {
                        where: { is_deleted: false },
                        orderBy: { id: 'asc' },
                        include: {
                          organiser: {
                            select: {
                              first_name: true,
                              last_name: true,
                              username: true,
                            },
                          },
                        },
                      },
                    },
                  },
                  schedule: {
                    include: {
                      product_time_slot: { include: { time_slot_range: true } },
                    },
                  },
                  ticket_class: true,
                  ticket_type: true,
                  reservationItemTaxes: {
                    where: { is_deleted: false },
                    include: { tax_type: true },
                  },
                  reservationItemAddons: {
                    where: { is_deleted: false, payment_status: payment_status.PAID },
                    include: { addon: true },
                  },
                  event_pricing: {
                    select: {
                      det_section_code: true,
                      det_section: true,
                      display_det_section_code: true,
                    },
                  },
                },
              },
              offers_logs: {
                where: { is_deleted: false },
                include: { voucher: true },
              },
            },
          },
          customer: true,
          user: true,
          terminal: {
            include: {
              business_unit: true,
              location: true,
              sub_location: true,
            },
          },
          payment_mode: true,
          currency: true,
          payments: { where: { is_deleted: false } },
        },
      });

      if (!transaction || !transaction.reservation) return [];

      const reservation = transaction.reservation;
      const items = reservation.reservation_items || [];

      const refTransactionNumber = await this.resolveRefTransactionNumberForBooking(
        tx,
        transaction,
      );

      const organizationId =
        transaction.user?.organization_id ??
        transaction.terminal?.business_unit?.organization_id ??
        items.find((i: { product?: { organization_id?: number } }) => i.product?.organization_id)
          ?.product?.organization_id ??
        null;

      if (organizationId == null) {
        throw new Error('Organization was not found for booking record creation');
      }

      let sellerCodeFromDetIntegration: string | null = null;
      if (String(reservation.source ?? '') === 'DIRECT' && organizationId != null) {
        const detIntegration = await tx.integration.findFirst({
          where: {
            organization_id: organizationId,
            title: 'DET',
            is_deleted: false,
            is_active: true,
          },
          orderBy: { updated_at: 'desc' },
          select: { settings: true },
        });
        // sellerCodeFromDetIntegration = detSellerFromIntegrationSettingsJson(
        //   detIntegration?.settings ?? null,
        // );

        sellerCodeFromDetIntegration = detIntegration?.settings?.DET_SELLER ?? null;
      }

      const sellerCodeForBooking =
        String(reservation.source ?? '') === 'DIRECT'
          ? sellerCodeFromDetIntegration
          : reservation.external_distributor?.det_seller_code?.trim() || null;

      const organization = organizationId
        ? await tx.organization.findFirst({
          where: { id: organizationId, is_deleted: false },
          select: { name: true },
        })
        : null;

      const offerLog = reservation.offers_logs?.[0];
      const voucher = offerLog?.voucher;
      const bankOfferSnap =
        voucher?.voucher_type === 'BANK_OFFER'
          ? parseBankOfferCheckoutMeta(offerLog?.metadata)
          : null;

      let offerAlreadyApplied = false;
      const existingOfferRecord = await tx.booking_record.findFirst({
        where: { transaction_id: transactionId, offer_applied: true, is_deleted: false },
        select: { id: true },
      });
      if (existingOfferRecord) offerAlreadyApplied = true;

      /* -----------------------------------------------------------------------
       * GIFT CARD POOL
       * runningBalance tracks the card's live balance as slices are allocated.
       * It starts at balance_before and decrements with each allocation.
       * --------------------------------------------------------------------- */
      const giftCardApplied = reservation.gift_card_applied === true;

      interface GcPoolEntry {
        id: number;
        cardNumber: string;
        appliedAmount: number;
        remaining: number; // unallocated portion of appliedAmount
        runningBalance: number; // live card balance, decremented per slice
      }

      const gcPool: GcPoolEntry[] = [];

      if (giftCardApplied && reservation.cash_card_transactions?.length) {
        for (const cct of reservation.cash_card_transactions) {
          if (!cct.cash_card) continue;
          const applied = Number(cct.amount ?? 0);
          gcPool.push({
            id: cct.cash_card.id,
            cardNumber: cct.cash_card.card_number ?? '',
            appliedAmount: applied,
            remaining: applied,
            runningBalance: Number(cct.balance_before ?? 0), // starts at balance_before
          });
        }
      }

      /* -----------------------------------------------------------------------
       * ALLOCATE gift cards for one product.
       * balanceBefore / balanceAfter are computed dynamically from runningBalance
       * so split-card rows show the correct per-slice before/after values.
       * --------------------------------------------------------------------- */
      const allocateGiftCards = (
        productTotal: number,
      ): {
        hasAllocation: boolean;
        ids: number[];
        numbers: string[];
        appliedAmounts: number[];
        balancesBefore: number[];
        balancesAfter: number[];
      } => {
        const ids: number[] = [];
        const numbers: string[] = [];
        const appliedAmounts: number[] = [];
        const balancesBefore: number[] = [];
        const balancesAfter: number[] = [];

        let needed = productTotal;

        for (const card of gcPool) {
          if (needed <= 0) break;
          if (card.remaining <= 0) continue;

          const allocate = Math.min(card.remaining, needed);

          const sliceBalanceBefore = card.runningBalance;
          const sliceBalanceAfter = Number((card.runningBalance - allocate).toFixed(2));

          ids.push(card.id);
          numbers.push(card.cardNumber);
          appliedAmounts.push(Number(allocate.toFixed(2)));
          balancesBefore.push(sliceBalanceBefore);
          balancesAfter.push(sliceBalanceAfter);

          card.remaining -= allocate;
          card.runningBalance = sliceBalanceAfter; // update for next product
          needed -= allocate;
        }

        return {
          hasAllocation: ids.length > 0,
          ids,
          numbers,
          appliedAmounts,
          balancesBefore,
          balancesAfter,
        };
      };

      /* ---------------- ITERATE RESERVATION ITEMS ------------------------- */
      for (const item of items) {
        const existingBr = await tx.booking_record.findFirst({
          where: { reservation_item_id: item.id, transaction_id: transactionId, is_deleted: false },
          select: { id: true },
        });
        if (existingBr) continue;

        /* ---------------- ADDONS ----------------------------------------- */
        const addonIds: number[] = [];
        const addonNames: string[] = [];
        const addonQuantities: number[] = [];
        const addonUnitPrices: any[] = [];
        const addonTotalPrices: any[] = [];

        for (const addon of item.reservationItemAddons || []) {
          if (!addon.addon) continue;
          addonIds.push(addon.addon.id);
          addonNames.push(addon.addon.name);
          addonQuantities.push(addon.quantity);
          addonUnitPrices.push(addon.unit_price ?? addon.addon.price ?? 0);
          addonTotalPrices.push(addon.total_price ?? 0);
        }

        /* ---------------- TAXES ------------------------------------------ */
        const taxTypeIds: number[] = [];
        const taxTypeNames: string[] = [];
        const taxNatures: string[] = [];
        const taxValues: any[] = [];
        const taxAmounts: any[] = [];

        for (const tax of item.reservationItemTaxes || []) {
          if (!tax.tax_type) continue;
          taxTypeIds.push(tax.tax_type.id);
          taxTypeNames.push(tax.tax_type.name);
          taxNatures.push(tax.tax_nature ?? '');
          taxValues.push(tax.tax_value ?? 0);
          taxAmounts.push(tax.tax_amount ?? 0);
        }

        /* ---------------- PAYMENTS --------------------------------------- */
        const paymentReferenceNumbers: string[] = [];
        const paymentAmounts: any[] = [];
        const paymentGatewayNames: string[] = [];
        const paymentGatewayTransactionIds: string[] = [];

        for (const payment of transaction.payments || []) {
          paymentReferenceNumbers.push(payment.reference_number ?? '');
          paymentAmounts.push(payment.amount ?? 0);
          paymentGatewayNames.push(payment.gateway_name ?? '');
          paymentGatewayTransactionIds.push(payment.gateway_transaction_id ?? '');
        }

        const fallbackOrganiserIds: number[] = (item.product?.eventOrganisers ?? [])
          .map((o: any) => o.organiser_id)
          .filter((id: any) => typeof id === 'number' && Number.isFinite(id));

        const fallbackOrganiserNames: string[] = (item.product?.eventOrganisers ?? [])
          .map((o: any) => {
            const name = `${o.organiser?.first_name ?? ''} ${o.organiser?.last_name ?? ''}`.trim();
            return name || o.organiser?.username || null;
          })
          .filter((n: any) => typeof n === 'string' && n.trim().length > 0);

        const eventOrganiserId =
          Array.isArray(item.event_organiser_id) && item.event_organiser_id.length > 0
            ? item.event_organiser_id
            : fallbackOrganiserIds;

        const eventOrganiserName =
          Array.isArray(item.event_organiser_name) && item.event_organiser_name.length > 0
            ? item.event_organiser_name
            : fallbackOrganiserNames;

        const eventConfig = item.schedule?.id
          ? await tx.event_config.findFirst({
            where: { schedule_id: item.schedule.id, is_deleted: false },
            select: { screen: { select: { name: true } } },
          })
          : null;

        const shouldApplyOffer = !offerAlreadyApplied && !!offerLog;
        if (shouldApplyOffer) offerAlreadyApplied = true;

        const currentOfferLog = shouldApplyOffer ? offerLog : null;
        const currentDiscountAmount = currentOfferLog
          ? Number(currentOfferLog.discount_amount ?? 0)
          : 0;

        const detPerformanceCode = item.schedule?.det_performance_code ?? null;

        /* ── GIFT CARD ALLOCATION FOR THIS ITEM ───────────────────────────
         * Uses item.total_price as the ceiling.
         * If pool is exhausted → hasAllocation=false → gift_card_applied=false,
         * no gc fields written for this row.
         * ---------------------------------------------------------------- */
        const productTotal = Number(item.total_price ?? 0);
        const gc = giftCardApplied
          ? allocateGiftCards(productTotal)
          : { hasAllocation: false as const };

        /* ---------------- CREATE BOOKING RECORD ROW ---------------------- */
        let record: Awaited<ReturnType<typeof tx.booking_record.create>> | undefined;

        while (true) {
          const internalBarcode = generateUuidV7();

          try {
            record = await tx.booking_record.create({
              data: {
                det_status: detPerformanceCode ? 'DET' : 'NON_DET',
                reservation_id: reservationId,
                transaction_id: transactionId,
                order_number: reservation.order_number,
                internal_barcode: internalBarcode,
                reservation_item_id: item.id,
                external_distributor_id: reservation.external_distributor_id ?? null,
                external_distributor_name: reservation.external_distributor?.name ?? null,
                sale_channel_id: reservation.sale_channel_id ?? null,
                sale_channel_name: reservation.sale_channel?.name ?? null,
                sale_channel_code: reservation.sale_channel?.code ?? null,

                organization_id: organizationId,
                organization_name: organization?.name ?? null,
                business_unit_id: transaction.terminal?.business_unit_id ?? null,
                business_unit_name: transaction.terminal?.business_unit?.name ?? null,
                location_id: transaction.terminal?.location_id ?? null,
                location_name: transaction.terminal?.location?.name ?? null,
                sub_location_id: transaction.terminal?.sub_location_id ?? null,
                sub_location_name: transaction.terminal?.sub_location?.name ?? null,

                customer_id: transaction.customer_id,
                customer_name: transaction.customer?.name ?? reservation.customer_name ?? null,
                customer_email: transaction.customer?.email ?? reservation.email ?? null,
                customer_phone: transaction.customer?.phone ?? reservation.phone ?? null,
                customer_nationality: transaction.customer?.nationality ?? null,
                customer_dob: transaction.customer?.dateOfBirth ?? null,
                customer_address: transaction.customer?.address ?? null,
                customer_city: transaction.customer?.city ?? null,
                customer_state: transaction.customer?.state ?? null,
                customer_country: transaction.customer?.country ?? null,
                customer_zip: transaction.customer?.zip ?? null,

                user_id: transaction.user_id,
                user_name: transaction.user
                  ? `${transaction.user.first_name ?? ''} ${transaction.user.last_name ?? ''}`.trim()
                  : null,
                user_username: transaction.user?.username ?? null,
                user_email: transaction.user?.email ?? null,

                terminal_id: transaction.terminal_id,
                terminal_name: transaction.terminal?.name ?? null,
                terminal_code: transaction.terminal?.code ?? null,
                terminal_type: transaction.terminal?.terminal_type ?? null,

                /* PRODUCT */
                product_id: item.product!.id,
                product_name: item.product!.name,
                product_sku: item.product?.sku ?? null,
                product_type: item.product?.product_type ?? null,
                product_category: item.product?.category?.name ?? null,
                product_business_unit_id: item.product?.business_unit_id ?? null,
                product_business_unit_name: item.product?.business_unit?.name ?? null,
                product_location_id: item.product?.location_id ?? null,
                product_location_name: item.product?.location?.name ?? null,
                product_sub_location_id: item.product?.sub_location_id ?? null,
                product_sub_location_name: item.product?.sub_location?.name ?? null,
                price_card_id: item.product?.base_price_card_id ?? null,
                price_card_name: item.product?.base_price_card?.name ?? null,
                event_thumbnail_url: item.product?.event_thumbnail_url ?? null,

                /* SCHEDULE */
                schedule_id: item.schedule?.id ?? null,
                schedule_date: item.schedule?.start_datetime ?? null,
                schedule_day: item.schedule?.days_of_week ?? null,
                schedule_start:
                  item.start_time ??
                  item.schedule?.product_time_slot?.time_slot_range?.start_time ??
                  null,
                schedule_end:
                  item.end_time ??
                  item.schedule?.product_time_slot?.time_slot_range?.end_time ??
                  null,

                /* TICKETS */
                ticket_class_id: item.ticket_class?.id ?? null,
                ticket_class_name: item.ticket_class?.name ?? null,
                ticket_type_id: item.ticket_type?.id ?? null,
                ticket_type_name: item.ticket_type?.name ?? null,
                event_organiser_id: eventOrganiserId,
                event_organiser_name: eventOrganiserName,
                screen_name: eventConfig?.screen?.name ?? null,

                /* SEAT */
                seat_id: item.layout_seat_id ?? null,
                seat_name: item.seat_row_name ?? null,
                seat_number: item.seat_number ?? null,
                zone_type: item.zone_type ?? null,
                zone_name: item.zone_name ?? null,
                gate_name: item.gate_name ?? null,
                seat_chart_id: item.seat_chart_id ?? null,
                det_section_code: item.event_pricing?.det_section_code ?? null,
                det_section:
                  item.event_pricing?.display_det_section_code?.trim() ||
                  item.event_pricing?.det_section ||
                  null,
                seller_code: sellerCodeForBooking,

                /* ITEM PRICING */
                quantity: item.quantity,
                unit_price: item.unit_price,
                sub_total: item.quantity * Number(item.unit_price),
                addon_amount: item.addon_amount ?? 0,
                tax_amount: item.tax_amount ?? 0,
                discount_amount: currentDiscountAmount,
                total_price: Number(item.total_price ?? 0) - currentDiscountAmount,

                /* ADDONS */
                addon_ids: addonIds,
                addon_names: addonNames,
                addon_quantities: addonQuantities,
                addon_unit_prices: addonUnitPrices,
                addon_total_prices: addonTotalPrices,
                addon_unit_taxes: [],
                is_addon_purchased: addonIds.length > 0,

                /* TAXES */
                tax_type_ids: taxTypeIds,
                tax_type_names: taxTypeNames,
                tax_natures: taxNatures,
                tax_values: taxValues,
                tax_amounts: taxAmounts,

                /* PAYMENT */
                payment_mode_id: transaction.payment_mode_id,
                payment_mode_name: transaction.payment_mode?.name ?? null,
                payment_mode_code: transaction.payment_mode?.code ?? null,
                payment_status: transaction.payment_status ?? null,
                payment_date: transaction.payment_date,
                payment_reference_numbers: paymentReferenceNumbers,
                payment_amounts: paymentAmounts,
                payment_gateway_names: paymentGatewayNames,
                payment_gateway_transaction_ids: paymentGatewayTransactionIds,
                payment_notes: transaction.payment_notes ?? null,
                ref_transaction_number: refTransactionNumber,

                /* CURRENCY */
                currency_id: transaction.currency_id,
                currency_code: transaction.currency?.code ?? null,
                currency_name: transaction.currency?.name ?? null,
                currency_symbol: transaction.currency?.symbol ?? null,

                /* VOUCHER */
                voucher_id: voucher?.id ?? null,
                voucher_code: voucher?.code ?? null,
                voucher_name: voucher?.name ?? null,
                voucher_type: voucher?.voucher_type ?? null,
                offer_applied: !!currentOfferLog,
                offer_discount_amount: currentOfferLog?.discount_amount ?? null,
                ...(voucher?.voucher_type === 'BANK_OFFER'
                  ? {
                    bank_id: bankOfferSnap?.bank_id ?? null,
                    bank_name: bankOfferSnap?.bank_name ?? null,
                    card_network_id: bankOfferSnap?.card_network_id ?? null,
                    card_network_name: bankOfferSnap?.card_network_name ?? null,
                    bin_range_id: bankOfferSnap?.bin_range_id ?? null,
                    bin_range_name: bankOfferSnap?.bin_range_name ?? null,
                    bin_range_start: bankOfferSnap?.bin_range_start ?? null,
                    bin_range_end: bankOfferSnap?.bin_range_end ?? null,
                    amount_collectable_from_bank: currentOfferLog?.discount_amount ?? null,
                  }
                  : {}),

                source: reservation.source ?? null,

                /* ── GIFT CARD — per-item slice ───────────────────────────────
                 * hasAllocation=true  → pool had remaining balance for this item
                 * hasAllocation=false → pool exhausted, no gc fields saved
                 * ------------------------------------------------------------ */
                ...(gc.hasAllocation
                  ? {
                    gift_card_applied: true,
                    gift_card_ids: gc.ids,
                    gift_card_numbers: gc.numbers,
                    gift_card_applied_amounts: gc.appliedAmounts,
                    gift_card_amounts: gc.balancesBefore, // balance_before per slice
                    gift_card_balances: gc.balancesAfter, // balance_after per slice
                  }
                  : {
                    gift_card_applied: false,
                  }),

                partner_id: transaction.partner_id ?? reservation.partner_id ?? null,
                partner_name: transaction.partner?.name ?? reservation.partner?.name ?? null,

                /* STATUS */
                booking_status: reservation_status.CONVERTED,
                reservation_hold_count: transaction.reservation?.hold_count ?? null,
                reservation_expires_at: transaction.reservation?.expires_at ?? null,
                booking_date: new Date(),

                meta: transaction.meta as any,
              },
            });
            break;
          } catch (error: any) {
            if (error?.code === 'P2002') {
              continue;
            }
            throw error;
          }
        }

        bookingRecords.push(record);
      }

      if (items.length > 0 && bookingRecords.length === 0) {
        throw new Error('No booking records were created for reservation items');
      }

      logPosBookingRecordsCreated(
        {
          operation: 'createBookingRecord',
          channel: resolvePosBookingChannel(reservation.external_distributor_id),
          distributorId: reservation.external_distributor_id ?? null,
          terminalId: transaction.terminal_id ?? null,
          reservationId,
          transactionId,
        },
        bookingRecords.length,
      );

      return bookingRecords;
    } catch (error) {
      logPosBookingRecordsFailed(
        {
          operation: 'createBookingRecord',
          channel: 'pos',
          reservationId,
          transactionId,
        },
        error,
      );
      throw error;
    }
  }

  /**
   * After a seat swap, reuses the same booking_record row: points it at the new reservation_item
   * and refreshes denormalized seat, ticket class, tax, and price fields. No insert.
   */
  private async repointBookingRecordAfterSeatSwap(
    tx: Prisma.TransactionClient,
    params: {
      transactionId: number;
      reservationId: string;
      oldReservationItemId: number;
      newReservationItemId: number;
      newTicketClassId: number;
      ticketTypeId: number;
      seat_row_name: string;
      seat_number: string;
      zone_name: string | null;
      gate_name: string | null;
      quantity: number;
      unitPrice: number;
      taxAmount: number;
      totalPrice: number;
      addonAmount: Prisma.Decimal | null | undefined;
    },
  ): Promise<void> {
    const br = await tx.booking_record.findFirst({
      where: {
        reservation_item_id: params.oldReservationItemId,
        transaction_id: params.transactionId,
        is_deleted: false,
      },
      select: { id: true, discount_amount: true },
    });
    if (!br) return;

    const [newTc, newTt, newTaxes, newAddons] = await Promise.all([
      tx.ticket_class.findFirst({
        where: { id: params.newTicketClassId },
        select: { id: true, name: true },
      }),
      tx.ticket_type.findFirst({
        where: { id: params.ticketTypeId },
        select: { id: true, name: true },
      }),
      tx.reservation_item_tax.findMany({
        where: { reservation_item_id: params.newReservationItemId, is_deleted: false },
        include: { tax_type: true },
      }),
      tx.reservation_item_addons.findMany({
        where: { reservation_item_id: params.newReservationItemId, is_deleted: false },
        include: { addon: true },
      }),
    ]);

    const addonIds: number[] = [];
    const addonNames: string[] = [];
    const addonQuantities: number[] = [];
    const addonUnitPrices: unknown[] = [];
    const addonTotalPrices: unknown[] = [];
    for (const row of newAddons) {
      if (!row.addon) continue;
      addonIds.push(row.addon.id);
      addonNames.push(row.addon.name);
      addonQuantities.push(row.quantity);
      addonUnitPrices.push(row.unit_price ?? row.addon.price ?? 0);
      addonTotalPrices.push(row.total_price ?? 0);
    }

    const taxTypeIds: number[] = [];
    const taxTypeNames: string[] = [];
    const taxNatures: string[] = [];
    const taxValues: unknown[] = [];
    const taxAmounts: unknown[] = [];
    for (const row of newTaxes) {
      if (!row.tax_type) continue;
      taxTypeIds.push(row.tax_type.id);
      taxTypeNames.push(row.tax_type.name);
      taxNatures.push(row.tax_nature ?? '');
      taxValues.push(row.tax_value ?? 0);
      taxAmounts.push(row.tax_amount ?? 0);
    }

    const offerDisc = Number(br.discount_amount ?? 0);

    await tx.booking_record.update({
      where: { id: br.id },
      data: {
        reservation_item_id: params.newReservationItemId,
        ticket_class_id: newTc?.id ?? params.newTicketClassId,
        ticket_class_name: newTc?.name ?? null,
        ticket_type_id: newTt?.id ?? params.ticketTypeId,
        ticket_type_name: newTt?.name ?? null,
        seat_name: params.seat_row_name || null,
        seat_number: params.seat_number || null,
        zone_name: params.zone_name,
        gate_name: params.gate_name,
        quantity: params.quantity,
        unit_price: params.unitPrice,
        sub_total: params.quantity * params.unitPrice,
        addon_amount: params.addonAmount ?? 0,
        tax_amount: params.taxAmount,
        discount_amount: offerDisc,
        total_price: Number(params.totalPrice) - offerDisc,
        addon_ids: addonIds,
        addon_names: addonNames,
        addon_quantities: addonQuantities,
        addon_unit_prices: addonUnitPrices as any,
        addon_total_prices: addonTotalPrices as any,
        tax_type_ids: taxTypeIds,
        tax_type_names: taxTypeNames,
        tax_natures: taxNatures,
        tax_values: taxValues as any,
        tax_amounts: taxAmounts as any,
        booking_status: 'CONVERTED',
      },
    });
  }

  /** Same validation and per-line pricing as swap; no DB writes. */
  async previewEventSeatSwap(
    _user: AuthenticatedRequest['user'],
    orderNumber: string,
    body: { swaps: Array<{ from_reservation_item_id: number; selected_seat: any }> },
    posSaleChannelId?: number | null,
  ): Promise<{
    delta_grand_total: number;
    current_grand_total: number;
    projected_grand_total: number;
    currency_symbol: string | null;
    currency_code: string | null;
    lines: Array<{
      from_reservation_item_id: number;
      old_unit_price: number;
      new_unit_price: number;
      line_total_before: number;
      line_total_after: number;
      line_delta: number;
    }>;
  }> {
    void _user;
    const swaps = body?.swaps;
    if (!Array.isArray(swaps) || swaps.length === 0) {
      throw new AppError('swaps must be a non-empty array', 400);
    }

    const reservation = await prisma.reservation.findFirst({
      where: { order_number: orderNumber },
      select: {
        id: true,
      },
    });

    const transaction = await prisma.transaction_master.findFirst({
      where: {
        reservation_id: reservation?.id,
        is_deleted: false,
        is_active: true,
      },
      orderBy: {
        created_at: 'desc',
      },
      select: {
        id: true,
      },
    });

    const transactionId = transaction?.id;

    if (!transactionId) {
      throw new Error('Transaction was not found for the given order number');
    }

    const txnMeta = await prisma.transaction_master.findFirst({
      where: { id: transactionId, is_deleted: false, is_active: true },
      select: {
        id: true,
        payment_status: true,
        reservation_id: true,
        grand_total: true,
        currency: { select: { symbol: true, code: true } },
      },
    });
    if (!txnMeta?.reservation_id) throw new AppError('Transaction not found', 404);
    if (txnMeta.payment_status !== payment_status.PAID) {
      throw new AppError('Only paid transactions can swap seats', 400);
    }

    const reservationId = txnMeta.reservation_id;

    const soldSeatLines = await prisma.reservation_item.findMany({
      where: {
        reservation_id: reservationId,
        is_deleted: false,
        is_active: true,
        product_type: product_type.EVENT,
        seat_status: reservation_item_seat_status.SOLD,
        OR: [
          { seat_slot_key: { not: '' } },
          { layout_seat_id: { not: null } },
          { zone_id: { not: null } },
          { AND: [{ seat_row_name: { not: '' } }, { seat_number: { not: '' } }] },
        ],
      },
      select: { id: true },
    });
    const soldSeatCount = soldSeatLines.length;
    const soldSet = new Set(soldSeatLines.map(l => l.id));

    if (swaps.length > soldSeatCount) {
      throw new AppError(`You can swap at most ${soldSeatCount} seat(s) for this booking`, 400);
    }

    const fromIds = swaps.map(s => Number(s.from_reservation_item_id));
    if (new Set(fromIds).size !== fromIds.length) {
      throw new AppError('Duplicate seat line in swap request', 400);
    }
    for (const id of fromIds) {
      if (!soldSet.has(id)) {
        throw new AppError(`Reservation item ${id} is not part of this paid seat booking`, 400);
      }
    }

    return prisma.$transaction(async tx => {
      const saleChannelId = await inferSaleChannelIdForEventSwap(
        tx,
        transactionId,
        posSaleChannelId,
      );
      const pendingSlotKeys = new Set<string>();
      let deltaGrandTotal = 0;
      const lines: Array<{
        from_reservation_item_id: number;
        old_unit_price: number;
        new_unit_price: number;
        line_total_before: number;
        line_total_after: number;
        line_delta: number;
      }> = [];

      for (const sw of swaps) {
        const fromId = Number(sw.from_reservation_item_id);
        const seat = sw.selected_seat;
        if (!seat || typeof seat !== 'object') {
          throw new AppError('selected_seat is required for each swap', 400);
        }

        const old = await tx.reservation_item.findFirst({
          where: {
            id: fromId,
            reservation_id: reservationId,
            is_deleted: false,
            is_active: true,
          },
          include: {
            product: { select: { product_type: true } },
          },
        });

        if (!old || old.product?.product_type !== product_type.EVENT) {
          throw new AppError('Invalid seat line for swap', 400);
        }
        if (!reservationItemHasSwappableSeatIdentity(old)) {
          throw new AppError('Seat line has no seat assignment', 400);
        }
        if (old.seat_status !== reservation_item_seat_status.SOLD) {
          throw new AppError('Only sold seats can be swapped', 400);
        }

        const classOnlySwap = isClassOnlySwapPayload(seat);
        const newClassId = ticketClassIdFromSwapSeat(seat);
        const newUnit = await resolveEventSwapUnitPrice(
          tx,
          old.schedule_id,
          old.product_id,
          newClassId,
          old.ticket_type_id,
          saleChannelId,
        );
        if (!Number.isFinite(newUnit) || newUnit <= 0) {
          throw new AppError('Could not resolve price for the selected seat', 400);
        }
        const oldUnit = Number(old.unit_price);
        assertEventSeatSwapNotDowngrade(oldUnit, newUnit);

        const chartFallback = strSeat(old.seat_chart_id);
        let seatFieldPayload: any;
        let rowName = '';
        let seatNum = '';
        let slotKey = '';
        if (classOnlySwap) {
          const mapped = mapOldReservationLineToSwapFields(old as any);
          seatFieldPayload = mapped.seatFieldPayload;
          rowName = mapped.rowName;
          seatNum = mapped.seatNum;
          slotKey = buildEventSeatSlotKeyForClassOnlySwap(mapped.slotKey, old.id, newClassId);
        } else {
          seatFieldPayload = await mapSelectedSeatToReservationFields(seat, chartFallback || '');
          rowName = strSeat(seatFieldPayload.seat_row_name);
          seatNum = strSeat(seatFieldPayload.seat_number);
          if (!rowName || !seatNum) {
            throw new AppError('Invalid seat selection (row/seat)', 400);
          }
          slotKey = buildEventSeatSlotKey(seat, chartFallback || '');
        }

        if (pendingSlotKeys.has(slotKey)) {
          throw new AppError('Duplicate target seat in this swap request', 400);
        }

        if (!classOnlySwap) {
          const andClauses: Prisma.reservation_itemWhereInput[] = [
            { schedule_id: old.schedule_id },
            { is_deleted: false },
            { is_active: true },
            { seat_row_name: rowName },
            { seat_number: seatNum },
            {
              OR: [
                { seat_status: reservation_item_seat_status.SOLD },
                // { seat_status: reservation_item_seat_status.RESERVED },
                {
                  seat_status: reservation_item_seat_status.RESERVED,
                  OR: [{ seat_release_time: null }, { seat_release_time: { gt: new Date() } }],
                },
                {
                  seat_status: reservation_item_seat_status.HOLD,
                  seat_release_time: { gt: new Date() },
                },
              ],
            },
            { reservation_id: { not: reservationId } },
          ];
          if (seatFieldPayload.seat_chart_id) {
            andClauses.push({ seat_chart_id: strSeat(seatFieldPayload.seat_chart_id) });
          }
          if (seatFieldPayload.zone_id) {
            andClauses.push({ zone_id: strSeat(seatFieldPayload.zone_id) });
          }
          if (seatFieldPayload.layout_seat_id) {
            andClauses.push({ layout_seat_id: strSeat(seatFieldPayload.layout_seat_id) });
          }

          const conflict = await tx.reservation_item.findFirst({
            where: { AND: andClauses },
            select: { id: true },
          });
          if (conflict) {
            throw new AppError('One or more target seats are no longer available', 409);
          }

          const dupSameRes = await tx.reservation_item.findFirst({
            where: {
              reservation_id: reservationId,
              is_deleted: false,
              is_active: true,
              seat_slot_key: slotKey,
              id: { not: old.id },
            },
            select: { id: true },
          });
          if (dupSameRes) {
            throw new AppError('That seat is already on this booking', 400);
          }
        }

        pendingSlotKeys.add(slotKey);

        const qty = Number(old.quantity) || 1;
        const addonAmt = Number(old.addon_amount ?? 0);
        const oldTotal = Number(old.total_price ?? 0);
        const oldBase = oldUnit * qty + addonAmt;
        const newBase = newUnit * qty + addonAmt;
        const ratio = oldBase > 0 ? newBase / oldBase : 1;
        const newTotal = roundMoney(oldTotal * ratio);
        const lineDelta = roundMoney(newTotal - oldTotal);

        deltaGrandTotal += newTotal - oldTotal;
        lines.push({
          from_reservation_item_id: fromId,
          old_unit_price: oldUnit,
          new_unit_price: newUnit,
          line_total_before: oldTotal,
          line_total_after: newTotal,
          line_delta: lineDelta,
        });
      }

      const currentGrand = Number(txnMeta.grand_total ?? 0);
      const deltaRounded = roundMoney(deltaGrandTotal);
      return {
        delta_grand_total: deltaRounded,
        current_grand_total: currentGrand,
        projected_grand_total: roundMoney(currentGrand + deltaRounded),
        currency_symbol: txnMeta.currency?.symbol ?? null,
        currency_code: txnMeta.currency?.code ?? null,
        lines,
      };
    });
  }

  async swapEventSeats(
    user: AuthenticatedRequest['user'],
    orderNumber: string,
    body: {
      swaps: Array<{ from_reservation_item_id: number; selected_seat: any }>;
      supervisor_username: string;
      supervisor_password: string;
    },
    posSaleChannelId?: number | null,
  ): Promise<any> {
    await verifyPosSupervisorCredentials(user, {
      username: body.supervisor_username,
      password: body.supervisor_password,
    });

    const swaps = body?.swaps;
    if (!Array.isArray(swaps) || swaps.length === 0) {
      throw new AppError('swaps must be a non-empty array', 400);
    }

    const reservation = await prisma.reservation.findFirst({
      where: { order_number: orderNumber },
      select: {
        id: true,
      },
    });

    const transaction = await prisma.transaction_master.findFirst({
      where: {
        reservation_id: reservation?.id,
        is_deleted: false,
        is_active: true,
      },
      orderBy: {
        created_at: 'desc',
      },
      select: {
        id: true,
      },
    });

    const transactionId = transaction?.id;

    if (!transactionId) {
      throw new Error('Transaction was not found for the given order number');
    }

    const txn = await prisma.transaction_master.findFirst({
      where: { id: transactionId, is_deleted: false, is_active: true },
      select: {
        id: true,
        payment_status: true,
        reservation_id: true,
      },
    });
    if (!txn?.reservation_id) throw new AppError('Transaction not found', 404);
    if (txn.payment_status !== payment_status.PAID) {
      throw new AppError('Only paid transactions can swap seats', 400);
    }

    const reservationId = txn.reservation_id;

    const soldSeatLines = await prisma.reservation_item.findMany({
      where: {
        reservation_id: reservationId,
        is_deleted: false,
        is_active: true,
        product_type: product_type.EVENT,
        seat_status: reservation_item_seat_status.SOLD,
        OR: [
          { seat_slot_key: { not: '' } },
          { layout_seat_id: { not: null } },
          { zone_id: { not: null } },
          { AND: [{ seat_row_name: { not: '' } }, { seat_number: { not: '' } }] },
        ],
      },
      select: { id: true },
    });
    const soldSeatCount = soldSeatLines.length;
    const soldSet = new Set(soldSeatLines.map(l => l.id));

    if (swaps.length > soldSeatCount) {
      throw new AppError(`You can swap at most ${soldSeatCount} seat(s) for this booking`, 400);
    }

    const fromIds = swaps.map(s => Number(s.from_reservation_item_id));
    if (new Set(fromIds).size !== fromIds.length) {
      throw new AppError('Duplicate seat line in swap request', 400);
    }
    for (const id of fromIds) {
      if (!soldSet.has(id)) {
        throw new AppError(`Reservation item ${id} is not part of this paid seat booking`, 400);
      }
    }

    return prisma.$transaction(async tx => {
      const saleChannelId = await inferSaleChannelIdForEventSwap(
        tx,
        transactionId,
        posSaleChannelId,
      );
      const txnForPayment = await tx.transaction_master.findFirst({
        where: { id: transactionId, is_deleted: false, is_active: true },
        select: { payment_mode_id: true, currency_id: true },
      });

      const toReleaseBySchedule = new Map<number, SeatLineForBooked[]>();
      const pendingSlotKeys = new Set<string>();
      const createdItemIds: number[] = [];
      let deltaGrandTotal = 0;

      for (const sw of swaps) {
        const fromId = Number(sw.from_reservation_item_id);
        const seat = sw.selected_seat;
        if (!seat || typeof seat !== 'object') {
          throw new AppError('selected_seat is required for each swap', 400);
        }

        const old = await tx.reservation_item.findFirst({
          where: {
            id: fromId,
            reservation_id: reservationId,
            is_deleted: false,
            is_active: true,
          },
          include: {
            product: { select: { product_type: true } },
          },
        });

        if (!old || old.product?.product_type !== product_type.EVENT) {
          throw new AppError('Invalid seat line for swap', 400);
        }
        if (!reservationItemHasSwappableSeatIdentity(old)) {
          throw new AppError('Seat line has no seat assignment', 400);
        }
        if (old.seat_status !== reservation_item_seat_status.SOLD) {
          throw new AppError('Only sold seats can be swapped', 400);
        }

        const classOnlySwap = isClassOnlySwapPayload(seat);
        const newClassId = ticketClassIdFromSwapSeat(seat);
        const newUnit = await resolveEventSwapUnitPrice(
          tx,
          old.schedule_id,
          old.product_id,
          newClassId,
          old.ticket_type_id,
          saleChannelId,
        );
        if (!Number.isFinite(newUnit) || newUnit <= 0) {
          throw new AppError('Could not resolve price for the selected seat', 400);
        }
        const oldUnit = Number(old.unit_price);
        assertEventSeatSwapNotDowngrade(oldUnit, newUnit);

        const chartFallback = strSeat(old.seat_chart_id);
        let seatFieldPayload: any;
        let rowName = '';
        let seatNum = '';
        let slotKey = '';
        if (classOnlySwap) {
          const mapped = mapOldReservationLineToSwapFields(old as any);
          seatFieldPayload = mapped.seatFieldPayload;
          rowName = mapped.rowName;
          seatNum = mapped.seatNum;
          slotKey = buildEventSeatSlotKeyForClassOnlySwap(mapped.slotKey, old.id, newClassId);
        } else {
          seatFieldPayload = await mapSelectedSeatToReservationFields(seat, chartFallback || '');
          rowName = strSeat(seatFieldPayload.seat_row_name);
          seatNum = strSeat(seatFieldPayload.seat_number);
          if (!rowName || !seatNum) {
            throw new AppError('Invalid seat selection (row/seat)', 400);
          }
          slotKey = buildEventSeatSlotKey(seat, chartFallback || '');
        }

        if (pendingSlotKeys.has(slotKey)) {
          throw new AppError('Duplicate target seat in this swap request', 400);
        }

        if (!classOnlySwap) {
          const andClauses: Prisma.reservation_itemWhereInput[] = [
            { schedule_id: old.schedule_id },
            { is_deleted: false },
            { is_active: true },
            { seat_row_name: rowName },
            { seat_number: seatNum },
            {
              OR: [
                { seat_status: reservation_item_seat_status.SOLD },
                // { seat_status: reservation_item_seat_status.RESERVED },
                {
                  seat_status: reservation_item_seat_status.RESERVED,
                  OR: [{ seat_release_time: null }, { seat_release_time: { gt: new Date() } }],
                },
                {
                  seat_status: reservation_item_seat_status.HOLD,
                  seat_release_time: { gt: new Date() },
                },
              ],
            },
            { reservation_id: { not: reservationId } },
          ];
          if (seatFieldPayload.seat_chart_id) {
            andClauses.push({ seat_chart_id: strSeat(seatFieldPayload.seat_chart_id) });
          }
          if (seatFieldPayload.zone_id) {
            andClauses.push({ zone_id: strSeat(seatFieldPayload.zone_id) });
          }
          if (seatFieldPayload.layout_seat_id) {
            andClauses.push({ layout_seat_id: strSeat(seatFieldPayload.layout_seat_id) });
          }

          const conflict = await tx.reservation_item.findFirst({
            where: { AND: andClauses },
            select: { id: true },
          });
          if (conflict) {
            throw new AppError('One or more target seats are no longer available', 409);
          }

          const dupSameRes = await tx.reservation_item.findFirst({
            where: {
              reservation_id: reservationId,
              is_deleted: false,
              is_active: true,
              seat_slot_key: slotKey,
              id: { not: old.id },
            },
            select: { id: true },
          });
          if (dupSameRes) {
            throw new AppError('That seat is already on this booking', 400);
          }
        }

        pendingSlotKeys.add(slotKey);

        const qty = Number(old.quantity) || 1;
        const addonAmt = Number(old.addon_amount ?? 0);
        const oldTax = Number(old.tax_amount ?? 0);
        const oldTotal = Number(old.total_price ?? 0);
        const oldBase = oldUnit * qty + addonAmt;
        const newBase = newUnit * qty + addonAmt;
        const ratio = oldBase > 0 ? newBase / oldBase : 1;
        const newTax = roundMoney(oldTax * ratio);
        const newTotal = roundMoney(oldTotal * ratio);

        deltaGrandTotal += newTotal - oldTotal;

        const oldRow = strSeat(old.seat_row_name);
        const oldSeatNum = strSeat(old.seat_number);
        const oldLid = strSeat(old.layout_seat_id);
        if (oldLid || (oldRow && oldSeatNum)) {
          const arr = toReleaseBySchedule.get(old.schedule_id) ?? [];
          arr.push({
            schedule_id: old.schedule_id,
            seat_row_name: oldRow,
            seat_number: oldSeatNum,
            zone_id: old.zone_id != null ? strSeat(old.zone_id) : null,
            layout_seat_id: oldLid || null,
          });
          toReleaseBySchedule.set(old.schedule_id, arr);
        }

        const created = await tx.reservation_item.create({
          data: {
            reservation_id: reservationId,
            schedule_id: old.schedule_id,
            product_id: old.product_id,
            ticket_class_id: newClassId,
            ticket_type_id: old.ticket_type_id,
            quantity: qty,
            unit_price: newUnit,
            addon_amount: old.addon_amount,
            tax_amount: newTax,
            total_price: newTotal,
            is_tax_exclusive: old.is_tax_exclusive,
            date: old.date,
            start_time: old.start_time,
            end_time: old.end_time,
            product_type: product_type.EVENT,
            seat_slot_key: slotKey,
            seat_chart_id: seatFieldPayload.seat_chart_id,
            zone_type: seatFieldPayload.zone_type,
            zone_id: seatFieldPayload.zone_id,
            zone_name: seatFieldPayload.zone_name,
            gate_id: seatFieldPayload.gate_id,
            gate_name: seatFieldPayload.gate_name,
            seat_row_name: seatFieldPayload.seat_row_name,
            seat_number: seatFieldPayload.seat_number,
            layout_seat_id: seatFieldPayload.layout_seat_id,
            seat_status: reservation_item_seat_status.SOLD,
            seat_release_time: null,
            swap_from_id: old.id,
            course_days: [],
            event_organiser_id: [],
            event_organiser_name: [],
          },
        });
        createdItemIds.push(created.id);

        await tx.reservation_item.update({
          where: { id: old.id },
          data: {
            seat_status: reservation_item_seat_status.SWAP,
            is_deleted: true,
            is_active: false,
          },
        });

        const oldTaxes = await tx.reservation_item_tax.findMany({
          where: { reservation_item_id: old.id, is_deleted: false },
        });
        for (const t of oldTaxes) {
          const nt = roundMoney(Number(t.tax_amount ?? 0) * ratio);
          await tx.reservation_item_tax.create({
            data: {
              reservation_id: reservationId,
              reservation_item_id: created.id,
              tax_type_id: t.tax_type_id ?? undefined,
              tax_nature: t.tax_nature ?? undefined,
              tax_value: t.tax_value ?? undefined,
              tax_amount: nt,
            },
          });
        }

        const oldAddons = await tx.reservation_item_addons.findMany({
          where: { reservation_item_id: old.id, is_deleted: false },
        });
        for (const a of oldAddons) {
          await tx.reservation_item_addons.create({
            data: {
              addon_barcode: generateUuidV7(),
              reservation_id: reservationId,
              reservation_item_id: created.id,
              addon_id: a.addon_id,
              product_id: a.product_id,
              unit_price: a.unit_price,
              quantity: a.quantity,
              total_price: a.total_price,
              payment_status: a.payment_status,
            },
          });
        }

        await this.repointBookingRecordAfterSeatSwap(tx, {
          transactionId,
          reservationId,
          oldReservationItemId: old.id,
          newReservationItemId: created.id,
          newTicketClassId: newClassId,
          ticketTypeId: old.ticket_type_id,
          seat_row_name: seatFieldPayload.seat_row_name,
          seat_number: seatFieldPayload.seat_number,
          zone_name: seatFieldPayload.zone_name,
          gate_name: seatFieldPayload.gate_name,
          quantity: qty,
          unitPrice: newUnit,
          taxAmount: newTax,
          totalPrice: newTotal,
          addonAmount: old.addon_amount,
        });
      }

      const finalItems = await tx.reservation_item.findMany({
        where: { reservation_id: reservationId, is_deleted: false },
        select: {
          quantity: true,
          unit_price: true,
          addon_amount: true,
          tax_amount: true,
          is_tax_exclusive: true,
        },
      });

      let sub_total = 0;
      let tax_amount = 0;
      for (const item of finalItems) {
        const base =
          Number(item.unit_price) * Number(item.quantity) + Number(item.addon_amount || 0);
        sub_total += item.is_tax_exclusive ? base : base - Number(item.tax_amount || 0);
        tax_amount += Number(item.tax_amount || 0);
      }

      const txDiscountRow = await tx.transaction_master.findFirst({
        where: { id: transactionId },
        select: { discount_amount: true },
      });
      const discount_amount = Number(txDiscountRow?.discount_amount ?? 0);
      const grand_total = sub_total + tax_amount - discount_amount;

      await tx.reservation.update({
        where: { id: reservationId },
        data: { sub_total, tax_amount, grand_total },
      });

      await tx.transaction_master.update({
        where: { id: transactionId },
        data: {
          sub_total,
          tax_amount,
          grand_total,
          is_swapped: true,
        },
      });

      await this.releaseEventSeatsForBookedLines(tx, toReleaseBySchedule);
      await this.markEventSeatsBookedAfterCheckout(tx, reservationId);

      const deltaRounded = roundMoney(deltaGrandTotal);
      let supplementalPaymentId: number | null = null;
      if (deltaRounded > 0) {
        const payRow = await tx.transaction_payment.create({
          data: {
            transaction_id: transactionId,
            payment_mode_id: txnForPayment?.payment_mode_id ?? undefined,
            amount: deltaRounded,
            currency_id: txnForPayment?.currency_id ?? undefined,
            status: 'PAID',
            reference_number: `SWAP-SUPPLEMENT-${transactionId}-${Date.now()}`,
            meta: {
              kind: 'SEAT_SWAP_SUPPLEMENT',
              delta_grand_total: deltaRounded,
              swap_count: swaps.length,
              new_reservation_item_ids: createdItemIds,
            },
          },
        });
        supplementalPaymentId = payRow.id;
      }

      // update email flag to resend email for updated swapped seats
      await tx.reservation.update({
        where: { order_number: orderNumber },
        data: {
          is_swapped: true,
          email_resend_reason: email_resend_reason.SEAT_SWAP,
          email_sent: false,
          pdf_generated: false,
        },
      });

      const updatedTxn = await tx.transaction_master.findFirst({
        where: { id: transactionId },
        select: {
          sub_total: true,
          tax_amount: true,
          discount_amount: true,
          grand_total: true,
          is_swapped: true,
        },
      });

      return {
        delta_grand_total: deltaRounded,
        reservation: { sub_total, tax_amount, discount_amount, grand_total },
        transaction: updatedTxn,
        new_reservation_item_ids: createdItemIds,
        supplemental_payment_id: supplementalPaymentId,
      };
    });
  }

  /** Same sub_total / tax / grand rules as after seat swap (non-deleted lines only). */
  private computeTotalsForActiveReservationItems(
    items: Array<{
      quantity: unknown;
      unit_price: unknown;
      addon_amount: unknown;
      tax_amount: unknown;
      is_tax_exclusive: boolean;
    }>,
    discount_amount: number,
  ): { sub_total: number; tax_amount: number; grand_total: number } {
    let sub_total = 0;
    let tax_amount = 0;
    for (const item of items) {
      const base = Number(item.unit_price) * Number(item.quantity) + Number(item.addon_amount || 0);
      sub_total += item.is_tax_exclusive ? base : base - Number(item.tax_amount || 0);
      tax_amount += Number(item.tax_amount || 0);
    }
    const grand_total = sub_total + tax_amount - discount_amount;
    return { sub_total, tax_amount, grand_total };
  }

  async previewPartialCancelEventSeats(
    _user: AuthenticatedRequest['user'],
    orderNumber: string,
    body: { reservation_item_ids: number[] },
  ): Promise<{
    refund_grand_total: number;
    current_grand_total: number;
    projected_grand_total: number;
    currency_symbol: string | null;
    currency_code: string | null;
    seats_remaining_after: number;
    seats_selected_for_cancel: number;
    full_cancellation?: boolean;
  }> {
    void _user;
    const rawIds = body?.reservation_item_ids;
    if (!Array.isArray(rawIds) || rawIds.length === 0) {
      throw new AppError('reservation_item_ids must be a non-empty array', 400);
    }
    const uniqueIds = [
      ...new Set(rawIds.map(id => Number(id)).filter(n => Number.isFinite(n) && n > 0)),
    ];
    if (uniqueIds.length !== rawIds.length) {
      throw new AppError('Duplicate or invalid reservation_item_ids', 400);
    }

    const reservation = await prisma.reservation.findFirst({
      where: { order_number: orderNumber },
      select: {
        id: true,
      },
    });

    const transaction = await prisma.transaction_master.findFirst({
      where: {
        reservation_id: reservation?.id,
        is_deleted: false,
        is_active: true,
      },
      orderBy: {
        created_at: 'desc',
      },
      select: {
        id: true,
      },
    });

    const transactionId = transaction?.id;

    if (!transactionId) {
      throw new Error('Transaction was not found for the given order number');
    }

    const txn = await prisma.transaction_master.findFirst({
      where: { id: transactionId, is_deleted: false, is_active: true },
      select: {
        grand_total: true,
        discount_amount: true,
        payment_status: true,
        reservation_id: true,
        currency: { select: { symbol: true, code: true } },
      },
    });
    if (!txn?.reservation_id) throw new AppError('Transaction not found', 404);
    if (txn.payment_status !== payment_status.PAID) {
      throw new AppError('Only paid transactions support partial cancellation', 400);
    }

    const reservationId = txn.reservation_id;
    const soldSeatLines = await prisma.reservation_item.findMany({
      where: {
        reservation_id: reservationId,
        is_deleted: false,
        is_active: true,
        seat_slot_key: { not: '' },
        product_type: product_type.EVENT,
        seat_status: reservation_item_seat_status.SOLD,
      },
      select: { id: true },
    });
    const soldSet = new Set(soldSeatLines.map(l => l.id));
    const soldCount = soldSeatLines.length;

    if (soldCount === 0) {
      throw new AppError('No cancellable sold event seats on this booking', 400);
    }
    for (const id of uniqueIds) {
      if (!soldSet.has(id)) {
        throw new AppError(
          `Reservation item ${id} is not a cancellable sold event seat on this booking`,
          400,
        );
      }
    }

    const currentGrand = Number(txn.grand_total ?? 0);
    const isFullCancellation = uniqueIds.length >= soldCount;

    if (isFullCancellation) {
      return {
        refund_grand_total: currentGrand,
        current_grand_total: currentGrand,
        projected_grand_total: currentGrand,
        currency_symbol: txn.currency?.symbol ?? null,
        currency_code: txn.currency?.code ?? null,
        seats_remaining_after: 0,
        seats_selected_for_cancel: uniqueIds.length,
        full_cancellation: true,
      };
    }

    const cancelSet = new Set(uniqueIds);
    const allItems = await prisma.reservation_item.findMany({
      where: { reservation_id: reservationId, is_deleted: false },
      select: {
        id: true,
        quantity: true,
        unit_price: true,
        addon_amount: true,
        tax_amount: true,
        is_tax_exclusive: true,
      },
    });
    const itemsAfter = allItems.filter(i => !cancelSet.has(i.id));
    const discount_amount = Number(txn.discount_amount ?? 0);
    const { grand_total } = this.computeTotalsForActiveReservationItems(
      itemsAfter,
      discount_amount,
    );

    const refundGrand = roundMoney(currentGrand - grand_total);

    return {
      refund_grand_total: refundGrand,
      current_grand_total: currentGrand,
      projected_grand_total: grand_total,
      currency_symbol: txn.currency?.symbol ?? null,
      currency_code: txn.currency?.code ?? null,
      seats_remaining_after: soldCount - uniqueIds.length,
      seats_selected_for_cancel: uniqueIds.length,
      full_cancellation: false,
    };
  }

  async partialCancelEventSeats(
    user: AuthenticatedRequest['user'],
    orderNumber: string,
    body: {
      reservation_item_ids: number[];
      supervisor_username?: string;
      supervisor_password?: string;
    },
    options?: { requireSupervisorAuth?: boolean },
  ): Promise<any> {
    if (options?.requireSupervisorAuth !== false) {
      await verifyPosSupervisorCredentials(user, {
        username: body.supervisor_username ?? '',
        password: body.supervisor_password ?? '',
      });
    }

    const rawIds = body?.reservation_item_ids;
    if (!Array.isArray(rawIds) || rawIds.length === 0) {
      throw new AppError('reservation_item_ids must be a non-empty array', 400);
    }
    const uniqueIds = [
      ...new Set(rawIds.map(id => Number(id)).filter(n => Number.isFinite(n) && n > 0)),
    ];
    if (uniqueIds.length !== rawIds.length) {
      throw new AppError('Duplicate or invalid reservation_item_ids', 400);
    }

    const reservation = await prisma.reservation.findFirst({
      where: { order_number: orderNumber },
      select: {
        id: true,
        external_distributor_id: true,
      },
    });

    const transaction = await prisma.transaction_master.findFirst({
      where: {
        reservation_id: reservation?.id,
        is_deleted: false,
        is_active: true,
      },
      orderBy: {
        created_at: 'desc',
      },
      select: {
        id: true,
        grand_total: true,
      },
    });

    const transactionId = transaction?.id;

    if (!transactionId) {
      throw new Error('Transaction was not found for the given order number');
    }

    const partnerId = reservation?.external_distributor_id ?? null;
    const refundChannel = resolvePosBookingChannel(partnerId);
    const refundAmount = Number(transaction.grand_total ?? 0);
    const terminalId = user?.token_record?.terminal_id ?? null;

    logPosPaymentRefund(
      {
        operation: 'partialCancelEventSeats',
        channel: refundChannel,
        distributorId: refundChannel === 'external_api' ? partnerId : null,
        terminalId: refundChannel === 'pos' ? terminalId : null,
        orderNumber,
        reservationId: reservation?.id,
      },
      refundAmount,
    );

    try {
      return await prisma.$transaction(async tx => {
        const txnRow = await tx.transaction_master.findFirst({
          where: { id: transactionId, is_deleted: false, is_active: true },
          select: {
            sub_total: true,
            tax_amount: true,
            grand_total: true,
            discount_amount: true,
            payment_status: true,
            reservation_id: true,
            payment_mode_id: true,
            currency_id: true,
          },
        });
        if (!txnRow?.reservation_id) throw new AppError('Transaction not found', 404);
        if (txnRow.payment_status !== payment_status.PAID) {
          throw new AppError('Only paid transactions support partial cancellation', 400);
        }

        const reservationId = txnRow.reservation_id;
        const oldGrand = Number(txnRow.grand_total ?? 0);

        const soldSeatLines = await tx.reservation_item.findMany({
          where: {
            reservation_id: reservationId,
            is_deleted: false,
            is_active: true,
            seat_slot_key: { not: '' },
            product_type: product_type.EVENT,
            seat_status: reservation_item_seat_status.SOLD,
          },
          select: { id: true },
        });
        const soldSet = new Set(soldSeatLines.map(l => l.id));
        const soldCount = soldSeatLines.length;

        if (soldCount === 0) {
          throw new AppError('No cancellable sold event seats on this booking', 400);
        }
        for (const id of uniqueIds) {
          if (!soldSet.has(id)) {
            throw new AppError(`Reservation item ${id} is not a cancellable sold event seat`, 400);
          }
        }

        const isFullCancellation = uniqueIds.length >= soldCount;

        const toCancelRows = await tx.reservation_item.findMany({
          where: {
            id: { in: uniqueIds },
            reservation_id: reservationId,
            is_deleted: false,
            is_active: true,
            product_type: product_type.EVENT,
            seat_status: reservation_item_seat_status.SOLD,
            seat_slot_key: { not: '' },
          },
          select: {
            id: true,
            schedule_id: true,
            seat_row_name: true,
            seat_number: true,
            zone_id: true,
            layout_seat_id: true,
          },
        });
        if (toCancelRows.length !== uniqueIds.length) {
          throw new AppError('One or more seat lines could not be loaded for cancellation', 400);
        }

        const toReleaseBySchedule = new Map<number, SeatLineForBooked[]>();
        for (const line of toCancelRows) {
          const rowName = strSeat(line.seat_row_name);
          const seatNum = strSeat(line.seat_number);
          const lid = strSeat(line.layout_seat_id);
          if (!lid && (!rowName || !seatNum)) continue;
          const arr = toReleaseBySchedule.get(line.schedule_id) ?? [];
          arr.push({
            schedule_id: line.schedule_id,
            seat_row_name: rowName,
            seat_number: seatNum,
            zone_id: line.zone_id != null ? strSeat(line.zone_id) : null,
            layout_seat_id: lid || null,
          });
          toReleaseBySchedule.set(line.schedule_id, arr);
        }

        for (const lineId of uniqueIds) {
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

        const bookingRecordUpdate = await tx.booking_record.updateMany({
          where: {
            reservation_id: reservationId,
            reservation_item_id: { in: uniqueIds },
          },
          data: {
            is_deleted: false,
            is_active: true,
            payment_status: payment_status.REFUNDED,
            booking_status: reservation_status.CANCELLED,
          },
        });
        if (bookingRecordUpdate.count === 0) {
          throw new AppError(
            'No booking records were found for the canceled seats. Ensure checkout created booking records before partial cancellation.',
            409,
          );
        }

        await this.releaseEventSeatsForBookedLines(tx, toReleaseBySchedule);
        await this.markEventSeatsBookedAfterCheckout(tx, reservationId);

        const discount_amount = Number(txnRow.discount_amount ?? 0);
        let sub_total = Number(txnRow.sub_total ?? 0);
        let tax_amount = Number(txnRow.tax_amount ?? 0);
        let grand_total = oldGrand;
        let refundRounded: number;

        if (isFullCancellation) {
          refundRounded = roundMoney(oldGrand);

          await tx.reservation.update({
            where: { id: reservationId },
            data: { status: reservation_status.CANCELLED },
          });

          await tx.transaction_master.update({
            where: { id: transactionId },
            data: {
              payment_status: payment_status.REFUNDED,
              is_refunded: true,
              refunded_amount: refundRounded,
            },
          });

          await tx.booking_record.updateMany({
            where: { transaction_id: transactionId, is_deleted: false },
            data: {
              payment_status: payment_status.REFUNDED,
              booking_status: reservation_status.CANCELLED,
            },
          });
        } else {
          const finalItems = await tx.reservation_item.findMany({
            where: { reservation_id: reservationId, is_deleted: false },
            select: {
              quantity: true,
              unit_price: true,
              addon_amount: true,
              tax_amount: true,
              is_tax_exclusive: true,
            },
          });
          const totals = this.computeTotalsForActiveReservationItems(finalItems, discount_amount);
          sub_total = totals.sub_total;
          tax_amount = totals.tax_amount;
          grand_total = totals.grand_total;

          await tx.reservation.update({
            where: { id: reservationId },
            data: { sub_total, tax_amount, grand_total },
          });

          await tx.transaction_master.update({
            where: { id: transactionId },
            data: {
              sub_total,
              tax_amount,
              grand_total,
            },
          });

          // update email flag to resend email for partial or fully cancelled seats
          await tx.reservation.update({
            where: { order_number: orderNumber },
            data: {
              is_partially_cancelled: true,
            },
          });

          refundRounded = roundMoney(oldGrand - grand_total);
        }
        let partialCancelPaymentId: number | null = null;
        if (refundRounded > 0) {
          const payRow = await tx.transaction_payment.create({
            data: {
              transaction_id: transactionId,
              payment_mode_id: txnRow.payment_mode_id ?? undefined,
              amount: refundRounded,
              currency_id: txnRow.currency_id ?? undefined,
              status: 'PAID',
              reference_number: `PARTIAL-CANCEL-${transactionId}-${Date.now()}`,
              meta: {
                kind: 'PARTIAL_CANCEL_REFUND',
                refund_grand_total: refundRounded,
                canceled_reservation_item_ids: uniqueIds,
              },
            },
          });
          partialCancelPaymentId = payRow.id;
        }

        const canceledLineItems = await tx.reservation_item.findMany({
          where: { id: { in: uniqueIds }, reservation_id: reservationId },
          select: {
            id: true,
            quantity: true,
            unit_price: true,
            addon_amount: true,
            tax_amount: true,
            is_tax_exclusive: true,
          },
        });
        const lineWeights = canceledLineItems.map(item => {
          const { grand_total: lineGrand } = this.computeTotalsForActiveReservationItems([item], 0);
          return { id: item.id, weight: lineGrand };
        });
        const weightSum = lineWeights.reduce((sum, line) => sum + line.weight, 0);

        const refundRows: { id: number; reservation_item_id: number; refund_amount: number }[] = [];
        let refundRemaining = refundRounded;

        for (let i = 0; i < lineWeights.length; i++) {
          const line = lineWeights[i];
          if (!line) {
            // Should be impossible with the loop bounds, but keeps TS happy under noUncheckedIndexedAccess.
            throw new Error(`Invariant failed: lineWeights[${i}] is undefined`);
          }
          const isLast = i === lineWeights.length - 1;
          const lineRefund = isLast
            ? refundRemaining
            : weightSum > 0
              ? roundMoney(refundRounded * (line.weight / weightSum))
              : roundMoney(refundRounded / lineWeights.length);

          refundRemaining = roundMoney(refundRemaining - lineRefund);

          const refundRow = await tx.refund_transaction.create({
            data: {
              reservation_id: reservationId,
              transaction_id: transactionId,
              reservation_item_id: line.id,
              user_id: user.id,
              refund_amount: lineRefund,
            },
          });
          refundRows.push({
            id: refundRow.id,
            reservation_item_id: line.id,
            refund_amount: lineRefund,
          });
        }

        // update email flag to resend email for partial or fully cancelled seats
        await tx.reservation.update({
          where: { order_number: orderNumber },
          data: {
            email_sent: false,
            pdf_generated: false,
            email_resend_reason: isFullCancellation
              ? email_resend_reason.FULL_CANCELLATION
              : email_resend_reason.PARTIAL_CANCELLATION,
          },
        });

        const updatedTxn = await tx.transaction_master.findFirst({
          where: { id: transactionId },
          select: {
            sub_total: true,
            tax_amount: true,
            discount_amount: true,
            grand_total: true,
          },
        });

        return {
          refund_grand_total: refundRounded,
          full_cancellation: isFullCancellation,
          reservation: { sub_total, tax_amount, discount_amount, grand_total },
          transaction: updatedTxn,
          canceled_reservation_item_ids: uniqueIds,
          partial_cancel_payment_id: partialCancelPaymentId,
          refund_transactions: refundRows,
        };
      });
    } catch (error) {
      logPosPaymentRefundFailed(
        {
          operation: 'partialCancelEventSeats',
          channel: refundChannel,
          distributorId: refundChannel === 'external_api' ? partnerId : null,
          terminalId: refundChannel === 'pos' ? terminalId : null,
          orderNumber,
          reservationId: reservation?.id,
        },
        error,
      );
      throw error;
    }
  }

  /** Applicable add-ons for a paid order (reservation may be CONVERTED / expired). */
  async getAddonsByOrderNumber(order_number: string): Promise<{
    reservation_id: string;
    addons: any[];
  }> {
    const orderNumber = String(order_number ?? '').trim();
    if (!orderNumber) throw new AppError('order_number is required', 400);

    const reservation = await prisma.reservation.findFirst({
      where: { order_number: orderNumber, is_deleted: false },
      select: { id: true },
    });
    if (!reservation?.id) throw new AppError('Reservation not found', 404);

    const txn = await prisma.transaction_master.findFirst({
      where: {
        reservation_id: reservation.id,
        is_deleted: false,
        is_active: true,
        payment_status: payment_status.PAID,
      },
      select: { id: true },
    });
    if (!txn) throw new AppError('Only paid orders support add-ons', 400);

    const addons = await this.getAddons(reservation.id);
    return { reservation_id: reservation.id, addons };
  }

  private async sumPaidAmountsOnReservation(
    tx: Prisma.TransactionClient,
    reservationId: string,
  ): Promise<{ paid_grand_total: number; paid_sub_total: number; paid_tax_amount: number }> {
    const paidRows = await tx.transaction_master.findMany({
      where: {
        reservation_id: reservationId,
        is_deleted: false,
        is_active: true,
        payment_status: payment_status.PAID,
      },
      select: { grand_total: true, sub_total: true, tax_amount: true },
    });
    return {
      paid_grand_total: roundMoney(paidRows.reduce((s, r) => s + Number(r.grand_total ?? 0), 0)),
      paid_sub_total: roundMoney(paidRows.reduce((s, r) => s + Number(r.sub_total ?? 0), 0)),
      paid_tax_amount: roundMoney(paidRows.reduce((s, r) => s + Number(r.tax_amount ?? 0), 0)),
    };
  }

  private async recalcReservationTotalsInTx(
    tx: Prisma.TransactionClient,
    reservationId: string,
    discountAmount: number,
  ): Promise<{ sub_total: number; tax_amount: number; grand_total: number; addon_amount: number }> {
    const finalItems = await tx.reservation_item.findMany({
      where: { reservation_id: reservationId, is_deleted: false },
      select: {
        quantity: true,
        unit_price: true,
        addon_amount: true,
        tax_amount: true,
        is_tax_exclusive: true,
      },
    });

    const sub_total = finalItems.reduce((acc, item) => {
      const base = Number(item.unit_price) * Number(item.quantity) + Number(item.addon_amount || 0);
      return item.is_tax_exclusive ? acc + base : acc + (base - Number(item.tax_amount || 0));
    }, 0);

    const tax_amount = finalItems.reduce((acc, item) => acc + Number(item.tax_amount || 0), 0);

    const addon_amount = roundMoney(
      finalItems.reduce((acc, item) => acc + Number(item.addon_amount || 0), 0),
    );

    const grand_total = roundMoney(
      Math.max(sub_total + tax_amount - Number(discountAmount ?? 0), 0),
    );

    await tx.reservation.update({
      where: { id: reservationId },
      data: {
        sub_total: roundMoney(sub_total),
        tax_amount: roundMoney(tax_amount),
        grand_total,
        addon_amount,
      },
    });

    return {
      sub_total: roundMoney(sub_total),
      tax_amount: roundMoney(tax_amount),
      grand_total,
      addon_amount,
    };
  }

  private async refreshReservationItemAddonTotalsInTx(
    tx: Prisma.TransactionClient,
    reservationItemId: number,
  ): Promise<number> {
    const dbItem = await tx.reservation_item.findFirst({
      where: { id: reservationItemId, is_deleted: false },
      select: {
        quantity: true,
        unit_price: true,
        addon_amount: true,
        total_price: true,
      },
    });
    if (!dbItem) return 0;

    const addonRows = await tx.reservation_item_addons.findMany({
      where: {
        reservation_item_id: reservationItemId,
        is_deleted: false,
        is_active: true,
        payment_status: { in: ADDON_CART_QUANTITY_STATUSES },
      },
      select: { total_price: true },
    });

    const addonSum = roundMoney(
      addonRows.reduce((sum, row) => sum + Number(row.total_price ?? 0), 0),
    );
    const qty = Number(dbItem.quantity) || 1;
    const baseTicket = Number(dbItem.unit_price) * qty;
    const oldAddon = Number(dbItem.addon_amount ?? 0);
    const oldTotal = Number(dbItem.total_price ?? 0);
    const taxAndOther = oldTotal - baseTicket - oldAddon;
    const newTotal = roundMoney(baseTicket + addonSum + taxAndOther);

    await tx.reservation_item.update({
      where: { id: reservationItemId },
      data: {
        addon_amount: addonSum,
        total_price: newTotal,
      },
    });

    return addonSum;
  }

  async markReservationItemAddonsPaidInTx(
    tx: Prisma.TransactionClient,
    reservationId: string,
  ): Promise<void> {
    await tx.reservation_item_addons.updateMany({
      where: {
        reservation_id: reservationId,
        payment_status: payment_status.INITIATED,
        is_deleted: false,
        is_active: true,
      },
      data: { payment_status: payment_status.PAID },
    });

    const itemIds = await tx.reservation_item.findMany({
      where: { reservation_id: reservationId, is_deleted: false, is_active: true },
      select: { id: true },
    });
    for (const item of itemIds) {
      await this.refreshReservationItemAddonTotalsInTx(tx, item.id);
    }
  }

  private async applyAddonLinesToReservationInTx(
    tx: Prisma.TransactionClient,
    reservationId: string,
    items: PostCheckoutAddonLine[],
    options?: { addonPaymentStatus?: payment_status },
  ): Promise<void> {
    const targetStatus = options?.addonPaymentStatus ?? payment_status.INITIATED;
    const isPendingCheckout = targetStatus === payment_status.INITIATED;

    for (const line of items ?? []) {
      const productId = Number(line.product_id);
      const scheduleId = Number(line.schedule_id);
      const ticketClassId =
        line.ticket_class_id != null ? Number(line.ticket_class_id) : Number.NaN;
      const ticketTypeId = line.ticket_type_id != null ? Number(line.ticket_type_id) : Number.NaN;
      if (!Number.isFinite(productId) || !Number.isFinite(scheduleId)) {
        continue;
      }
      const productRecord = await tx.product.findFirst({
        where: { id: productId, is_deleted: false },
        select: { product_type: true },
      });
      const isEventProduct = productRecord?.product_type === product_type.EVENT;

      const itemWhere: Prisma.reservation_itemWhereInput = {
        reservation_id: reservationId,
        is_deleted: false,
        is_active: true,
        product_id: productId,
        schedule_id: scheduleId,
      };
      if (Number.isFinite(ticketClassId) && ticketClassId > 0) {
        itemWhere.ticket_class_id = ticketClassId;
      }
      if (Number.isFinite(ticketTypeId) && ticketTypeId > 0) {
        itemWhere.ticket_type_id = ticketTypeId;
      }

      const dbItems = await tx.reservation_item.findMany({
        where: itemWhere,
        select: {
          id: true,
          quantity: true,
          unit_price: true,
          addon_amount: true,
          total_price: true,
          tax_amount: true,
          is_tax_exclusive: true,
          seat_slot_key: true,
          product_id: true,
          schedule_id: true,
        },
      });
      if (dbItems.length === 0) continue;

      const requestedAddons = (line.selected_addons ?? []).filter(
        a => Number(a.quantity ?? 0) > 0 && Number.isFinite(Number(a.id)),
      );

      if (requestedAddons.length > 0) {
        await this.validatePostCheckoutAddonQuantitiesInTx(tx, {
          dbItems,
          selectedAddons: requestedAddons.map(a => ({
            id: Number(a.id),
            quantity: Number(a.quantity ?? 0),
          })),
        });
      }

      if (requestedAddons.length > 0 && scheduleId > 0 && isEventProduct) {
        await this.validateEventAddonScheduleStock(tx, {
          productId,
          scheduleId,
          reservationId,
          selectedAddons: requestedAddons.map(a => ({
            id: Number(a.id),
            quantity: Number(a.quantity ?? 0),
          })),
        });
      }

      const n = dbItems.length;
      const requestedAddonIds = new Set(
        requestedAddons.map(sel => Number(sel.id)).filter(id => Number.isFinite(id) && id > 0),
      );

      for (let itemIdx = 0; itemIdx < dbItems.length; itemIdx++) {
        const dbItem = dbItems[itemIdx];
        if (!dbItem) continue;

        if (isPendingCheckout) {
          await tx.reservation_item_addons.updateMany({
            where: {
              reservation_item_id: dbItem.id,
              payment_status: payment_status.INITIATED,
              is_deleted: false,
              ...(requestedAddonIds.size > 0
                ? { addon_id: { notIn: [...requestedAddonIds] } }
                : {}),
            },
            data: { is_deleted: true, is_active: false },
          });

          const paidRows = await tx.reservation_item_addons.findMany({
            where: {
              reservation_item_id: dbItem.id,
              payment_status: payment_status.PAID,
              is_deleted: false,
              is_active: true,
            },
            select: { addon_id: true, quantity: true },
          });
          const paidQtyByAddonId = new Map<number, number>();
          for (const row of paidRows) {
            paidQtyByAddonId.set(
              row.addon_id,
              (paidQtyByAddonId.get(row.addon_id) ?? 0) + Number(row.quantity ?? 0),
            );
          }

          for (const sel of requestedAddons) {
            const addonId = Number(sel.id);
            const totalQty = Math.max(0, Number(sel.quantity ?? 0));
            const baseQty = Math.floor(totalQty / n);
            const extra = itemIdx < totalQty % n ? 1 : 0;
            const perLineQty = baseQty + extra;
            const paidQty = paidQtyByAddonId.get(addonId) ?? 0;
            const pendingQty = Math.max(0, perLineQty - paidQty);
            if (pendingQty <= 0) continue;

            const dbAddon = await tx.addon.findFirst({
              where: { id: addonId, is_deleted: false },
              select: { id: true, price: true },
            });
            if (!dbAddon || isBypassProductAddonValidation(addonId)) continue;

            const unitPrice = Number(sel.price ?? dbAddon.price ?? 0);
            const lineTotal = roundMoney(unitPrice * pendingQty);
            await saveReservationItemAddon(tx, {
              reservation_id: reservationId,
              reservation_item_id: dbItem.id,
              addon_id: addonId,
              product_id: productId,
              unit_price: unitPrice,
              quantity: pendingQty,
              total_price: lineTotal,
              payment_status: payment_status.INITIATED,
            });
          }

          await this.refreshReservationItemAddonTotalsInTx(tx, dbItem.id);
          continue;
        }

        const addonRows: Array<{ id: number; quantity: number; price: number }> = [];
        for (const sel of requestedAddons) {
          const addonId = Number(sel.id);
          const totalQty = Math.max(0, Number(sel.quantity ?? 0));
          const baseQty = Math.floor(totalQty / n);
          const extra = itemIdx < totalQty % n ? 1 : 0;
          const perLineQty = baseQty + extra;
          if (perLineQty <= 0) continue;
          const dbAddon = await tx.addon.findFirst({
            where: { id: addonId, is_deleted: false },
            select: { id: true, price: true },
          });
          if (!dbAddon) continue;
          const unitPrice = Number(sel.price ?? dbAddon.price ?? 0);
          addonRows.push({ id: addonId, quantity: perLineQty, price: unitPrice });
        }

        const keepAddonIds = new Set(addonRows.map(a => a.id));
        await tx.reservation_item_addons.updateMany({
          where: {
            reservation_item_id: dbItem.id,
            payment_status: payment_status.PAID,
            is_deleted: false,
            ...(keepAddonIds.size > 0 ? { addon_id: { notIn: [...keepAddonIds] } } : {}),
          },
          data: { is_deleted: true, is_active: false },
        });

        for (const addon of addonRows) {
          if (isBypassProductAddonValidation(addon.id)) continue;
          const lineTotal = roundMoney(addon.price * addon.quantity);
          await saveReservationItemAddon(tx, {
            reservation_id: reservationId,
            reservation_item_id: dbItem.id,
            addon_id: addon.id,
            product_id: productId,
            unit_price: addon.price,
            quantity: addon.quantity,
            total_price: lineTotal,
            payment_status: payment_status.PAID,
          });
        }

        await this.refreshReservationItemAddonTotalsInTx(tx, dbItem.id);
      }
    }
  }

  private async resolvePostCheckoutOrderInTx(
    tx: Prisma.TransactionClient,
    orderNumber: string,
  ): Promise<{
    reservationId: string;
    discount_amount: number;
    customer_id: string | null;
    partner_id: number | null;
    currency_id: number | null;
    terminal_id: number | null;
    user_id: number | null;
    previous_grand_total: number;
  }> {
    const reservation = await tx.reservation.findFirst({
      where: { order_number: orderNumber, is_deleted: false },
      select: { id: true, discount_amount: true, grand_total: true },
    });
    if (!reservation?.id) throw new AppError('Reservation not found', 404);

    const txnRow = await tx.transaction_master.findFirst({
      where: {
        reservation_id: reservation.id,
        is_deleted: false,
        is_active: true,
        payment_status: payment_status.PAID,
      },
      orderBy: { created_at: 'desc' },
      select: {
        customer_id: true,
        partner_id: true,
        currency_id: true,
        terminal_id: true,
        user_id: true,
        discount_amount: true,
      },
    });
    if (!txnRow) throw new AppError('Paid transaction not found', 404);

    return {
      reservationId: reservation.id,
      discount_amount: Number(txnRow.discount_amount ?? reservation.discount_amount ?? 0),
      customer_id: txnRow.customer_id ?? null,
      partner_id: txnRow.partner_id ?? null,
      currency_id: txnRow.currency_id ?? null,
      terminal_id: txnRow.terminal_id ?? null,
      user_id: txnRow.user_id ?? null,
      previous_grand_total: roundMoney(Number(reservation.grand_total ?? 0)),
    };
  }

  async reservePostCheckoutAddons(
    order_number: string,
    body: { items: PostCheckoutAddonLine[] },
  ): Promise<{
    amount_due: number;
    paid_so_far: number;
    previous_grand_total: number;
    new_grand_total: number;
    delta_grand_total: number;
    delta_sub_total: number;
    delta_tax_amount: number;
  }> {
    const orderNumber = String(order_number ?? '').trim();
    if (!orderNumber) throw new AppError('order_number is required', 400);

    try {
      await prisma.$transaction(async tx => {
        const ctx = await this.resolvePostCheckoutOrderInTx(tx, orderNumber);
        const paid = await this.sumPaidAmountsOnReservation(tx, ctx.reservationId);
        await this.applyAddonLinesToReservationInTx(tx, ctx.reservationId, body.items ?? [], {
          addonPaymentStatus: payment_status.INITIATED,
        });
        const totals = await this.recalcReservationTotalsInTx(
          tx,
          ctx.reservationId,
          ctx.discount_amount,
        );
        const deltaGrand = roundMoney(Math.max(totals.grand_total - ctx.previous_grand_total, 0));
        const deltaSub = roundMoney(Math.max(totals.sub_total - paid.paid_sub_total, 0));
        const deltaTax = roundMoney(Math.max(totals.tax_amount - paid.paid_tax_amount, 0));
        const balanceDue = roundMoney(Math.max(totals.grand_total - paid.paid_grand_total, 0));
        const amountDue = balanceDue;
        throw new PostCheckoutAddonPreviewRollback({
          amount_due: amountDue,
          paid_so_far: paid.paid_grand_total,
          previous_grand_total: ctx.previous_grand_total,
          new_grand_total: totals.grand_total,
          delta_grand_total: deltaGrand,
          delta_sub_total: deltaSub,
          delta_tax_amount: deltaTax,
        });
      });
    } catch (err) {
      const isPreviewRollback =
        err instanceof PostCheckoutAddonPreviewRollback ||
        (err instanceof Error && err.message === 'POST_CHECKOUT_ADDON_PREVIEW_ROLLBACK');
      if (isPreviewRollback) {
        const previewErr = err as PostCheckoutAddonPreviewRollback;
        return previewErr.preview as {
          amount_due: number;
          paid_so_far: number;
          previous_grand_total: number;
          new_grand_total: number;
          delta_grand_total: number;
          delta_sub_total: number;
          delta_tax_amount: number;
        };
      }
      throw err;
    }

    throw new AppError('Unable to preview add-on totals', 500);
  }

  /** Applies add-on lines and recalculates reservation totals (committed). Used before UPG add-on payment. */
  async persistPostCheckoutAddons(
    order_number: string,
    body: { items: PostCheckoutAddonLine[] },
  ): Promise<{
    amount_due: number;
    paid_so_far: number;
    previous_grand_total: number;
    new_grand_total: number;
    delta_grand_total: number;
    delta_sub_total: number;
    delta_tax_amount: number;
  }> {
    const orderNumber = String(order_number ?? '').trim();
    if (!orderNumber) throw new AppError('order_number is required', 400);

    return prisma.$transaction(async tx => {
      const ctx = await this.resolvePostCheckoutOrderInTx(tx, orderNumber);
      const paid = await this.sumPaidAmountsOnReservation(tx, ctx.reservationId);
      await this.applyAddonLinesToReservationInTx(tx, ctx.reservationId, body.items ?? [], {
        addonPaymentStatus: payment_status.INITIATED,
      });
      const totals = await this.recalcReservationTotalsInTx(
        tx,
        ctx.reservationId,
        ctx.discount_amount,
      );
      const deltaGrand = roundMoney(Math.max(totals.grand_total - ctx.previous_grand_total, 0));
      const deltaSub = roundMoney(Math.max(totals.sub_total - paid.paid_sub_total, 0));
      const deltaTax = roundMoney(Math.max(totals.tax_amount - paid.paid_tax_amount, 0));
      const balanceDue = roundMoney(Math.max(totals.grand_total - paid.paid_grand_total, 0));

      return {
        amount_due: balanceDue,
        paid_so_far: paid.paid_grand_total,
        previous_grand_total: ctx.previous_grand_total,
        new_grand_total: totals.grand_total,
        delta_grand_total: deltaGrand,
        delta_sub_total: deltaSub,
        delta_tax_amount: deltaTax,
      };
    });
  }

  async checkoutPostCheckoutAddons(
    user: AuthenticatedRequest['user'] | null,
    order_number: string,
    body: CreateTransactionPayload & { items: PostCheckoutAddonLine[] },
    options?: { isExternalApi?: boolean },
  ): Promise<{
    transaction_id: number;
    order_number: string;
    amount_paid: number;
    new_grand_total: number;
    delta_grand_total: number;
  }> {
    const orderNumber = String(order_number ?? '').trim();
    if (!orderNumber) throw new AppError('order_number is required', 400);
    const isExternalApi = options?.isExternalApi === true;

    let currency_id: number | null | undefined;
    let terminal_id: number | null | undefined;

    if (isExternalApi) {
      currency_id = null;
      terminal_id = null;
    } else {
      if (!user?.id) throw new AppError('Unauthorized', 401);
      ({ currency_id, terminal_id } = user.token_record ?? {});
      if (!terminal_id) throw new AppError('No terminal is assigned to the user', 400);
      if (!currency_id) throw new AppError('No currency is assigned to the user', 400);
    }

    const preview = await this.reservePostCheckoutAddons(order_number, { items: body.items });
    if (preview.delta_grand_total <= 0 && preview.amount_due <= 0) {
      throw new AppError(
        'These add-ons are already on this order and fully paid. Increase quantities to add more.',
        400,
      );
    }
    const amountDue = roundMoney(preview.amount_due);
    if (amountDue <= 0) {
      throw new AppError('No payment is due for the selected add-ons', 400);
    }

    const paymentModeRow = await prisma.payment_mode.findFirst({
      where: { id: Number(body.payment_mode_id), is_deleted: false },
      select: { code: true },
    });
    const payCode = String(paymentModeRow?.code ?? '').toUpperCase();
    if (!['CASH', 'CREDIT_CARD', 'DEBIT_CARD'].includes(payCode)) {
      throw new AppError('Post-checkout add-ons support cash or card payment only', 400);
    }
    if (
      (payCode === 'CREDIT_CARD' || payCode === 'DEBIT_CARD') &&
      !String(body.transaction_number ?? '').trim()
    ) {
      throw new AppError('Reference transaction number is required for card payment', 400);
    }

    const currentDate = new Date();

    return prisma.$transaction(async tx => {
      const ctx = await this.resolvePostCheckoutOrderInTx(tx, orderNumber);
      await this.applyAddonLinesToReservationInTx(tx, ctx.reservationId, body.items ?? [], {
        addonPaymentStatus: payment_status.INITIATED,
      });
      const totals = await this.recalcReservationTotalsInTx(
        tx,
        ctx.reservationId,
        ctx.discount_amount,
      );

      const paidBefore = await this.sumPaidAmountsOnReservation(tx, ctx.reservationId);
      const remainingDue = roundMoney(
        Math.max(totals.grand_total - paidBefore.paid_grand_total, 0),
      );
      if (Math.abs(remainingDue - amountDue) > 0.02) {
        throw new AppError('Add-on totals changed; please preview again', 409);
      }

      let customerId = ctx.customer_id;
      if (!customerId && body.email && body.phone) {
        const existingCustomer = await tx.customer.findFirst({
          where: {
            email: body.email,
            phone: body.phone,
            is_deleted: false,
            is_active: true,
          },
        });
        if (existingCustomer) {
          customerId = existingCustomer.id;
        } else {
          const created = await tx.customer.create({
            data: {
              id: generateUuidV7(),
              email: body.email,
              phone: body.phone,
              name: body.customer_name ?? '',
            },
          });
          customerId = created.id;
        }
      }

      const deltaSub = roundMoney(Math.max(totals.sub_total - paidBefore.paid_sub_total, 0));
      const deltaTax = roundMoney(Math.max(totals.tax_amount - paidBefore.paid_tax_amount, 0));

      const txnUserId = isExternalApi ? ctx.user_id : user?.id;
      if (!txnUserId) {
        throw new AppError(
          isExternalApi ? 'Paid transaction user context is missing' : 'Unauthorized',
          isExternalApi ? 400 : 401,
        );
      }

      const supplemental = await tx.transaction_master.create({
        data: {
          reservation_id: ctx.reservationId,
          user_id: txnUserId,
          customer_id: customerId,
          payment_mode_id: body.payment_mode_id,
          terminal_id: isExternalApi
            ? null
            : terminal_id != null && Number.isFinite(Number(terminal_id)) && Number(terminal_id) > 0
              ? Number(terminal_id)
              : null,
          currency_id: isExternalApi
            ? null
            : currency_id != null && Number.isFinite(Number(currency_id)) && Number(currency_id) > 0
              ? Number(currency_id)
              : null,
          partner_id: ctx.partner_id,
          sub_total: deltaSub,
          tax_amount: deltaTax,
          discount_amount: 0,
          grand_total: amountDue,
          payment_date: currentDate,
          transaction_number: body.transaction_number ?? null,
          payment_notes: body.payment_notes ?? null,
          receiver_notes: body.receiver_notes ?? null,
          sale_notes: body.sale_notes ?? null,
          staff_notes: body.staff_notes ?? null,
          payment_status: payment_status.PAID,
          meta: {
            pos_post_checkout_addon: true,
            order_number: orderNumber,
            reservation_grand_total_snapshot: totals.grand_total,
            paid_before_snapshot: paidBefore.paid_grand_total,
          } as Prisma.InputJsonValue,
        },
      });

      await this.markReservationItemAddonsPaidInTx(tx, ctx.reservationId);
      const totalsAfterPay = await this.recalcReservationTotalsInTx(
        tx,
        ctx.reservationId,
        ctx.discount_amount,
      );

      // resend email with new add-on details
      await tx.reservation.update({
        where: { id: ctx.reservationId },
        data: {
          email_sent: false,
          pdf_generated: false,
          email_resend_reason: email_resend_reason.ADDON_ADDED,
        },
      });

      return {
        transaction_id: supplemental.id,
        order_number: orderNumber,
        amount_paid: amountDue,
        new_grand_total: totalsAfterPay.grand_total,
        delta_grand_total: roundMoney(totalsAfterPay.grand_total - ctx.previous_grand_total),
      };
    });
  }

  async buildPostCheckoutAddonItemsFromReservation(
    reservationId: string,
  ): Promise<PostCheckoutAddonLine[]> {
    const rows = await prisma.reservation_item.findMany({
      where: {
        reservation_id: reservationId,
        is_deleted: false,
        is_active: true,
      },
      select: {
        product_id: true,
        schedule_id: true,
        reservationItemAddons: {
          where: {
            is_deleted: false,
            is_active: true,
            payment_status: payment_status.INITIATED,
          },
          select: { addon_id: true, quantity: true },
        },
      },
    });

    const lineMap = new Map<
      string,
      {
        product_id: number;
        schedule_id: number;
        addonQty: Map<number, number>;
      }
    >();

    for (const row of rows) {
      const key = `${row.product_id}:${row.schedule_id}`;
      let line = lineMap.get(key);
      if (!line) {
        line = {
          product_id: row.product_id,
          schedule_id: row.schedule_id,
          addonQty: new Map(),
        };
        lineMap.set(key, line);
      }
      for (const addon of row.reservationItemAddons) {
        const addonId = Number(addon.addon_id);
        const qty = Number(addon.quantity ?? 0);
        if (!Number.isFinite(addonId) || addonId <= 0 || qty <= 0) continue;
        line.addonQty.set(addonId, (line.addonQty.get(addonId) ?? 0) + qty);
      }
    }

    return Array.from(lineMap.values())
      .map(line => ({
        product_id: line.product_id,
        schedule_id: line.schedule_id,
        selected_addons: Array.from(line.addonQty.entries()).map(([id, quantity]) => ({
          id,
          quantity,
        })),
      }))
      .filter(line => line.selected_addons.length > 0);
  }

  async finalizePostCheckoutAddonsAfterUpgInTx(
    tx: Prisma.TransactionClient,
    args: {
      reservationId: string;
      orderNumber: string;
      transactionId: number;
      items: PostCheckoutAddonLine[];
      expectedAmountDue: number;
    },
  ): Promise<void> {
    const orderNumber = String(args.orderNumber ?? '').trim();
    if (!orderNumber) throw new AppError('order_number is required', 400);

    const ctx = await this.resolvePostCheckoutOrderInTx(tx, orderNumber);
    if (ctx.reservationId !== args.reservationId) {
      throw new AppError('Reservation mismatch for add-on payment', 400);
    }

    await this.markReservationItemAddonsPaidInTx(tx, args.reservationId);
    const totals = await this.recalcReservationTotalsInTx(
      tx,
      ctx.reservationId,
      ctx.discount_amount,
    );

    const paidBefore = await this.sumPaidAmountsOnReservation(tx, ctx.reservationId);
    const remainingDue = roundMoney(Math.max(totals.grand_total - paidBefore.paid_grand_total, 0));
    if (Math.abs(remainingDue - roundMoney(args.expectedAmountDue)) > 0.02) {
      throw new AppError('Add-on totals changed; payment could not be finalized', 409);
    }

    await tx.reservation.update({
      where: { id: ctx.reservationId },
      data: {
        email_sent: false,
        pdf_generated: false,
        email_resend_reason: email_resend_reason.ADDON_ADDED,
      },
    });

    const existingTxn = await tx.transaction_master.findFirst({
      where: { id: args.transactionId, is_deleted: false, is_active: true },
      select: { meta: true },
    });
    const prevMeta =
      existingTxn?.meta && typeof existingTxn.meta === 'object' && !Array.isArray(existingTxn.meta)
        ? (existingTxn.meta as Record<string, unknown>)
        : {};

    await tx.transaction_master.update({
      where: { id: args.transactionId },
      data: {
        meta: {
          ...prevMeta,
          post_checkout_addon_upg_pending: false,
          pos_post_checkout_addon: true,
          order_number: orderNumber,
          reservation_grand_total_snapshot: totals.grand_total,
          paid_before_snapshot: paidBefore.paid_grand_total,
        } as Prisma.InputJsonValue,
      },
    });
  }

  /** @deprecated Use checkoutPostCheckoutAddons — does not collect payment */
  async getBookingDetails(order_number: string): Promise<any> {
    const reservation = await prisma.reservation.findFirst({
      where: { order_number: order_number },
      select: {
        id: true,
      },
    });

    if (!reservation) {
      throw new Error('Reservation not found for given order number');
    }

    const transaction = await prisma.transaction_master.findFirst({
      where: {
        reservation_id: reservation?.id,
        is_deleted: false,
        is_active: true,
      },
      orderBy: {
        created_at: 'desc',
      },
      select: {
        id: true,
      },
    });

    const transaction_id = transaction?.id;

    if (!transaction_id) {
      throw new Error('Transaction was not found for the given order number');
    }

    const existingTransaction = await prisma.transaction_master.findFirst({
      where: {
        id: transaction_id,
        is_deleted: false,
        is_active: true,
      },
      select: {
        id: true,
        sub_total: true,
        tax_amount: true,
        discount_amount: true,
        grand_total: true,
        meta: true,
        payment_status: true,
        payment_date: true,
        created_at: true,
        is_swapped: true,
        is_refunded: true,
        customer: {
          select: {
            name: true,
            email: true,
            phone: true,
          },
        },
        payment_mode: {
          select: {
            name: true,
          },
        },
        reservation: {
          select: {
            id: true,
            order_number: true,
            created_at: true,
            sub_total: true,
            tax_amount: true,
            discount_amount: true,
            grand_total: true,
            customer_name: true,
            email: true,
            phone: true,
            gift_card_applied: true,
            gift_card_amount: true,
            ticket_pdf_url: true,
            reservation_items: {
              where: { is_deleted: false, is_active: true },
              select: {
                id: true,
                date: true,
                start_time: true,
                end_time: true,
                private_session_display_name: true,
                linked_product_id: true,
                private_session_config_id: true,
                schedule_id: true,
                seat_slot_key: true,
                product_type: true,
                seat_chart_id: true,
                zone_type: true,
                zone_id: true,
                zone_name: true,
                gate_id: true,
                gate_name: true,
                seat_row_name: true,
                seat_number: true,
                seat_status: true,
                layout_seat_id: true,
                product: {
                  select: {
                    id: true,
                    name: true,
                    product_type: true,
                    sku: true,
                  },
                },
                linked_product: {
                  select: {
                    id: true,
                    name: true,
                    product_type: true,
                    sku: true,
                  },
                },
                private_session_config: {
                  select: {
                    id: true,
                    pricing_type: true,
                    min_duration: true,
                    max_duration: true,
                    min_enrollment: true,
                    max_enrollment: true,
                    linked_product_id: true,
                  },
                },
                ticket_class_id: true,
                ticket_class: {
                  select: {
                    name: true,
                    color: true,
                  },
                },
                ticket_type_id: true,
                ticket_type: {
                  select: {
                    name: true,
                  },
                },
                event_pricing_id: true,
                event_pricing: {
                  select: {
                    det_section: true,
                    display_det_section_code: true,
                  },
                },
                quantity: true,
                unit_price: true,
                tax_amount: true,
                total_price: true,
                reservationItemAddons: {
                  where: {
                    is_deleted: false,
                    is_active: true,
                    payment_status: payment_status.PAID,
                  },
                  select: {
                    unit_price: true,
                    addon: {
                      select: {
                        id: true,
                        price: true,
                        name: true,
                      },
                    },
                    quantity: true,
                  },
                },
              },
            },
          },
        },
      },
    });

    const booking_record = await prisma.booking_record.findFirst({
      where: { transaction_id: transaction_id },
      select: { det_status: true, det_barcode: true, det_order_id: true },
    });

    if (!existingTransaction) {
      throw new Error('Transaction was not found');
    }

    let txnSubTotal = Number(existingTransaction.sub_total ?? 0);
    let txnTaxAmount = Number(existingTransaction.tax_amount ?? 0);
    let txnDiscountAmount = Number(existingTransaction.discount_amount ?? 0);
    let txnGrandTotal = Number(existingTransaction.grand_total ?? 0);

    const splitMeta = existingTransaction.meta;
    if (isPosPostCheckoutAddonMeta(splitMeta) && existingTransaction.reservation) {
      txnSubTotal = Number(existingTransaction.reservation.sub_total ?? txnSubTotal);
      txnTaxAmount = Number(existingTransaction.reservation.tax_amount ?? txnTaxAmount);
      txnDiscountAmount = Number(
        existingTransaction.reservation.discount_amount ?? txnDiscountAmount,
      );
      txnGrandTotal = Number(existingTransaction.reservation.grand_total ?? txnGrandTotal);
    } else if (isPosSplitFinalizeMeta(splitMeta)) {
      const metaObj =
        splitMeta && typeof splitMeta === 'object' && !Array.isArray(splitMeta)
          ? (splitMeta as Record<string, unknown>)
          : null;
      const childIdsRaw = metaObj?.['pos_split_child_transaction_ids'];
      const childIds = Array.isArray(childIdsRaw)
        ? childIdsRaw.map(x => Number(x)).filter(x => Number.isFinite(x) && x > 0)
        : [];

      let splitRows: Array<{
        sub_total: unknown;
        tax_amount: unknown;
        discount_amount: unknown;
        grand_total: unknown;
      }> = [];

      if (childIds.length > 0) {
        splitRows = await prisma.transaction_master.findMany({
          where: { id: { in: childIds }, is_deleted: false, is_active: true },
          select: {
            sub_total: true,
            tax_amount: true,
            discount_amount: true,
            grand_total: true,
          },
        });
      }

      const resId = existingTransaction.reservation?.id;
      if (splitRows.length === 0 && resId != null) {
        const paidOnReservation = await prisma.transaction_master.findMany({
          where: {
            reservation_id: resId,
            is_deleted: false,
            is_active: true,
            payment_status: payment_status.PAID,
            id: { not: transaction_id },
          },
          select: {
            sub_total: true,
            tax_amount: true,
            discount_amount: true,
            grand_total: true,
            meta: true,
          },
        });
        splitRows = paidOnReservation.filter(r => isPosSplitPaymentMeta(r.meta));
      }

      txnSubTotal = roundMoney(splitRows.reduce((s, r) => s + Number(r.sub_total ?? 0), 0));
      txnTaxAmount = roundMoney(splitRows.reduce((s, r) => s + Number(r.tax_amount ?? 0), 0));
      txnDiscountAmount = roundMoney(
        splitRows.reduce((s, r) => s + Number(r.discount_amount ?? 0), 0),
      );
      txnGrandTotal = roundMoney(splitRows.reduce((s, r) => s + Number(r.grand_total ?? 0), 0));

      const snapRaw = metaObj?.['reservation_grand_total'];
      const snapGrand =
        typeof snapRaw === 'number' ? snapRaw : typeof snapRaw === 'string' ? Number(snapRaw) : NaN;
      if (
        Number.isFinite(snapGrand) &&
        snapGrand > 0 &&
        Math.abs(txnGrandTotal - snapGrand) > 0.05
      ) {
        txnGrandTotal = roundMoney(snapGrand);
      }
    }

    const metaRaw = existingTransaction.meta;
    const metaObj =
      metaRaw && typeof metaRaw === 'object' && !Array.isArray(metaRaw)
        ? (metaRaw as Record<string, unknown>)
        : null;
    const checkoutGiftFromMeta = Number(metaObj?.['gift_card_checkout_amount'] ?? 0);
    const resGiftApplied = Boolean(existingTransaction.reservation?.gift_card_applied);
    const resGiftAmount = Number(existingTransaction.reservation?.gift_card_amount ?? 0);
    const giftCardCredit =
      resGiftApplied && resGiftAmount > 0.001 ? resGiftAmount : checkoutGiftFromMeta;

    const lineOrderTotal = roundMoney(txnSubTotal + txnTaxAmount - txnDiscountAmount);
    if (giftCardCredit > 0.001 && lineOrderTotal > 0.001) {
      const expectedNet = roundMoney(Math.max(lineOrderTotal - giftCardCredit, 0));
      // Legacy rows: grand_total still equals full order while gift_card_amount is set
      if (Math.abs(txnGrandTotal - lineOrderTotal) <= 0.02) {
        txnGrandTotal = expectedNet;
      }
    }

    const bookingRecords = await prisma.booking_record.findMany({
      where: {
        reservation_id: existingTransaction.reservation?.id ?? '',
        is_deleted: false,
      },
      select: {
        ticket_pdf_url: true,
        receipt_pdf_url: true,
      },
    });

    const normalizePdfUrls = (value: unknown): string[] => {
      if (Array.isArray(value)) return value.filter(Boolean) as string[];
      if (typeof value === 'string' && value.trim()) return [value];
      return [];
    };

    const ticket_pdf_urls = normalizePdfUrls(existingTransaction.reservation?.ticket_pdf_url);

    const receipt_pdf_url =
      bookingRecords
        .map(record => record.receipt_pdf_url)
        .find(url => {
          return typeof url === 'string' && url.trim();
        }) ?? '';

    const transformedTransaction = {
      det_barcode: '',
      det_status: '',
      det_order_id: '',
      order_number: existingTransaction.reservation?.order_number ?? null,
      transaction_id: existingTransaction.id,
      customer:
        existingTransaction.customer ??
        (existingTransaction.reservation
          ? {
            name: existingTransaction.reservation.customer_name ?? null,
            email: existingTransaction.reservation.email ?? null,
            phone: existingTransaction.reservation.phone ?? null,
          }
          : null),
      payment_mode: existingTransaction.payment_mode?.name,
      payment_status: existingTransaction.payment_status,
      ticket_pdf_urls,
      receipt_pdf_url,
      sub_total: txnSubTotal,
      tax_amount: txnTaxAmount,
      discount_amount: txnDiscountAmount,
      grand_total: txnGrandTotal,
      /** Subtotal + tax − discount on the transaction (for receipts; does not subtract gift). */
      order_total_gross: lineOrderTotal,
      /** Amount covered by gift card for this booking (reservation adjustment or checkout-time gift payments). */
      gift_card_amount: giftCardCredit > 0.001 ? roundMoney(giftCardCredit) : 0,
      is_swapped: existingTransaction.is_swapped,
      is_refunded: existingTransaction.is_refunded,
      booking_date: existingTransaction.reservation?.created_at ?? null,
      transaction_date: existingTransaction.payment_date ?? null,
      created_at: existingTransaction.created_at ?? null,
      reservation_id: existingTransaction.reservation?.id ?? null,
      reservation_items: existingTransaction.reservation?.reservation_items.map((item: any) => ({
        id: item.id,
        product: item.private_session_display_name ?? item.product?.name,
        product_id: item.product_id ?? item.product?.id,
        product_name: item.product?.name ?? null,
        product_type: item.product_type ?? item.product?.product_type ?? null,
        linked_product_id: item.linked_product_id ?? null,
        linked_product_name: item.linked_product?.name ?? null,
        private_session_config_id: item.private_session_config_id ?? null,
        private_session_display_name: item.private_session_display_name ?? null,
        schedule_id: item.schedule_id ?? null,
        private_session_config: item.private_session_config
          ? {
            id: item.private_session_config.id,
            pricing_type: item.private_session_config.pricing_type,
            min_duration: item.private_session_config.min_duration ?? null,
            max_duration: item.private_session_config.max_duration ?? null,
            min_enrollment: item.private_session_config.min_enrollment,
            max_enrollment: item.private_session_config.max_enrollment,
          }
          : null,
        ticket_class_id: item.ticket_class_id ?? null,
        ticket_class: item.ticket_class.name,
        ticket_class_color: item.ticket_class?.color ?? null,
        event_pricing_id: item.event_pricing_id ?? null,
        pricing_section:
          item.event_pricing?.display_det_section_code?.trim() ||
          item.event_pricing?.det_section ||
          null,
        ticket_type_id: item.ticket_type_id ?? null,
        ticket_type: item.ticket_type.name,
        quantity: item.quantity,
        unit_price: item.unit_price,
        total_price: item.total_price,
        selected_addons: (item.reservationItemAddons ?? []).map((addon: any) => ({
          id: addon.addon.id,
          name: addon.addon.name,
          price: Number(addon.unit_price ?? addon.addon.price),
          quantity: Number(addon.quantity),
        })),
        seat_id: item.layout_seat_id ?? null,
        seat_slot_key: item.seat_slot_key ?? '',
        seat_chart_id: item.seat_chart_id ?? null,
        zone_type: item.zone_type ?? null,
        zone_id: item.zone_id ?? null,
        zone_name: item.zone_name ?? null,
        gate_id: item.gate_id ?? null,
        gate_name: item.gate_name ?? null,
        seat_row_name: item.seat_row_name ?? '',
        seat_number: item.seat_number ?? '',
        seat_status: item.seat_status ?? null,
        is_booked: item.seat_status === reservation_item_seat_status.SOLD,
        is_reserved:
          item.seat_status === reservation_item_seat_status.HOLD ||
          item.seat_status === reservation_item_seat_status.RESERVED,
        date: item.date ?? null,
        start_time: item.start_time ?? null,
        end_time: item.end_time ?? null,
      })),
    };

    // Group per-seat rows by (product_id, schedule_id, ticket_class_id, ticket_type_id, event_pricing_id)
    // so that multiple seat rows for the same ticket class and pricing collapse into one line item.
    const groupedItems = new Map<string, any>();
    for (const item of (transformedTransaction as any).reservation_items ?? []) {
      const key = `${item.product_id ?? ''}:${item.schedule_id ?? ''}:${item.ticket_class_id ?? ''}:${item.ticket_type_id ?? ''}:${item.event_pricing_id ?? ''}`;
      if (groupedItems.has(key)) {
        const existing = groupedItems.get(key)!;
        existing.quantity = (Number(existing.quantity) || 0) + (Number(item.quantity) || 0);
        existing.total_price =
          (Number(existing.total_price) || 0) + (Number(item.total_price) || 0);
        existing.selected_addons = mergeBookingReceiptAddonLines(
          existing.selected_addons,
          item.selected_addons,
        );
        if (item.id != null) {
          const sourceIds: number[] = existing._source_item_ids ?? (existing.id != null ? [existing.id] : []);
          if (!sourceIds.includes(item.id)) {
            sourceIds.push(item.id);
          }
          existing._source_item_ids = sourceIds;
        }
      } else {
        groupedItems.set(key, {
          ...item,
          _source_item_ids: item.id != null ? [item.id] : [],
          selected_addons: mergeBookingReceiptAddonLines(item.selected_addons, []),
        });
      }
    }
    (transformedTransaction as any).reservation_items = Array.from(groupedItems.values());

    const reservationId = existingTransaction.reservation?.id ?? null;
    if (reservationId) {
      const seatLineRows = await prisma.reservation_item.findMany({
        where: {
          reservation_id: reservationId,
          is_deleted: false,
          seat_slot_key: { not: '' },
          OR: [
            { seat_status: reservation_item_seat_status.SOLD },
            { seat_status: reservation_item_seat_status.RESERVED },
            { seat_status: reservation_item_seat_status.HOLD },
          ],
        },
        select: {
          id: true,
          schedule_id: true,
          ticket_class_id: true,
          seat_row_name: true,
          seat_number: true,
          zone_name: true,
          gate_name: true,
          gate_id: true,
          zone_type: true,
          ticket_class: { select: { color: true } },
        },
        orderBy: [{ zone_name: 'asc' }, { seat_row_name: 'asc' }, { seat_number: 'asc' }],
      });

      const mapSeatRow = (s: (typeof seatLineRows)[number]) => ({
        schedule_id: s.schedule_id,
        seat_class_id: s.ticket_class_id,
        seat_class_color: s.ticket_class?.color ?? null,
        seat_row: s.seat_row_name,
        seat_number: s.seat_number,
        seat_zone: s.zone_name,
        gate_name: s.gate_name,
        gate_id: s.gate_id,
        zone_type: s.zone_type,
      });

      const reservationSeats = seatLineRows.map(mapSeatRow);

      const seatByReservationItemId = new Map<number, ReturnType<typeof mapSeatRow>>();
      for (const row of seatLineRows) {
        seatByReservationItemId.set(row.id, mapSeatRow(row));
      }

      (transformedTransaction as any).reservation_seats = reservationSeats;
      (transformedTransaction as any).reservation_items = (
        transformedTransaction as any
      ).reservation_items.map((it: any) => {
        if (it?.product_type !== 'EVENT') {
          const { _source_item_ids, ...rest } = it ?? {};
          return rest;
        }

        const sourceIds: number[] = it._source_item_ids?.length
          ? it._source_item_ids
          : (it.id != null ? [it.id] : []);

        const itemSeats = sourceIds
          .map((id: number) => seatByReservationItemId.get(id))
          .filter((seat): seat is ReturnType<typeof mapSeatRow> => seat != null);

        const { _source_item_ids, ...rest } = it;
        return {
          ...rest,
          reservation_seats: itemSeats,
        };
      });
    } else {
      (transformedTransaction as any).reservation_seats = [];
    }

    if (reservationId) {
      const swapLines = await prisma.reservation_item.findMany({
        where: {
          reservation_id: reservationId,
          is_deleted: false,
          is_active: true,
          product_type: product_type.EVENT,
          seat_status: reservation_item_seat_status.SOLD,
          OR: [
            { seat_slot_key: { not: '' } },
            { layout_seat_id: { not: null } },
            { zone_id: { not: null } },
            { AND: [{ seat_row_name: { not: '' } }, { seat_number: { not: '' } }] },
          ],
        },
        select: {
          id: true,
          schedule_id: true,
          product_id: true,
          ticket_class_id: true,
          ticket_type_id: true,
          unit_price: true,
          total_price: true,
          tax_amount: true,
          seat_slot_key: true,
          seat_row_name: true,
          seat_number: true,
          zone_name: true,
          gate_name: true,
          ticket_class: { select: { name: true, color: true } },
          ticket_type: { select: { name: true } },
        },
        orderBy: [{ zone_name: 'asc' }, { seat_row_name: 'asc' }, { seat_number: 'asc' }],
      });

      (transformedTransaction as any).seat_line_items = swapLines.map((row: any) => ({
        id: row.id,
        schedule_id: row.schedule_id,
        product_id: row.product_id,
        ticket_class_id: row.ticket_class_id,
        ticket_type_id: row.ticket_type_id,
        ticket_class_name: row.ticket_class?.name ?? null,
        ticket_class_color: row.ticket_class?.color ?? null,
        ticket_type_name: row.ticket_type?.name ?? null,
        unit_price: row.unit_price,
        total_price: row.total_price,
        tax_amount: row.tax_amount,
        seat_slot_key: row.seat_slot_key,
        seat_row_name: row.seat_row_name,
        seat_number: row.seat_number,
        zone_name: row.zone_name,
        gate_name: row.gate_name,
      }));

      const firstSched = swapLines.length > 0 ? (swapLines[0]?.schedule_id ?? null) : null;
      let swap_layout: {
        schedule_id: number | null;
        event_config_id: number | null;
        layout_chart_id: string | null;
        is_seat_booking_enabled: boolean;
      } = {
        schedule_id: firstSched,
        event_config_id: null,
        layout_chart_id: null,
        is_seat_booking_enabled: false,
      };
      if (firstSched) {
        const ec = await prisma.event_config.findFirst({
          where: { schedule_id: firstSched, is_deleted: false },
          select: {
            id: true,
            is_seat_booking_enabled: true,
            layout: { select: { chart_id: true } },
          },
        });
        const seatBookingEnabled = Boolean(ec?.is_seat_booking_enabled);
        const layoutChartId =
          seatBookingEnabled && ec?.layout?.chart_id
            ? String(ec.layout.chart_id).trim() || null
            : null;
        swap_layout = {
          schedule_id: firstSched,
          event_config_id: ec?.id ?? null,
          layout_chart_id: layoutChartId,
          is_seat_booking_enabled: seatBookingEnabled,
        };
        (transformedTransaction as any).swap_seats_available = Boolean(
          seatBookingEnabled && ec?.id && layoutChartId,
        );
      } else {
        (transformedTransaction as any).swap_seats_available = false;
      }
      (transformedTransaction as any).swap_layout = swap_layout;

      // No seat layout: provide ticket classes so POS can do a class swap flow.
      let swap_ticket_classes: Array<{
        id: number;
        name: string;
        color: string | null;
        unit_price: number;
      }> = [];
      if (!swap_layout.layout_chart_id && swapLines.length > 0) {
        const head = swapLines[0];
        const prodId = head?.product_id;
        const schedId = head?.schedule_id;
        const ttId = head?.ticket_type_id;
        if (prodId && schedId && ttId != null) {
          const epRows = await prisma.event_pricing.findMany({
            where: {
              product_id: prodId,
              ticket_type_id: ttId,
              is_deleted: false,
              is_active: true,
              pricing_tag: EventPricingCompTicket.REGULAR,
              eventPricingSchedules: {
                some: { schedule_id: schedId, is_deleted: false, is_active: true },
              },
            },
            select: {
              ticket_class: { select: { id: true, name: true, color: true } },
              price: true,
            },
          });
          const byClass = new Map<
            number,
            { id: number; name: string; color: string | null; unit_price: number }
          >();
          for (const r of epRows) {
            const tc = r.ticket_class;
            if (!tc) continue;
            const up = Number(r.price);
            if (!Number.isFinite(up)) continue;
            byClass.set(tc.id, {
              id: tc.id,
              name: tc.name,
              color: tc.color ?? null,
              unit_price: up,
            });
          }
          swap_ticket_classes = Array.from(byClass.values()).sort((a, b) =>
            a.name.localeCompare(b.name),
          );
        }
      }
      (transformedTransaction as any).swap_ticket_classes = swap_ticket_classes;
    } else {
      (transformedTransaction as any).seat_line_items = [];
      (transformedTransaction as any).swap_layout = {
        schedule_id: null,
        event_config_id: null,
        layout_chart_id: null,
        is_seat_booking_enabled: false,
      };
      (transformedTransaction as any).swap_seats_available = false;
      (transformedTransaction as any).swap_ticket_classes = [];
    }

    if (booking_record && booking_record.det_status != 'NON_DET') {
      transformedTransaction.det_status =
        booking_record.det_status == 'DET_PROGRESS' ? 'DET Booking Pending' : 'DET Booking Success';
      transformedTransaction.det_barcode = '-';
      transformedTransaction.det_order_id = booking_record.det_order_id ?? '';
    }

    return transformedTransaction;
  }

  async getTransactionByOrderNumber(
    user: AuthenticatedRequest['user'],
    order_number: string,
  ): Promise<any> {
    const user_id = user.id;
    const token_record = user.token_record;
    const currentTerminalId = token_record.terminal_id;

    const reservation = await prisma.reservation.findFirst({
      where: { order_number: order_number },
      select: {
        id: true,
      },
    });

    const foundTransaction = await prisma.transaction_master.findFirst({
      where: {
        reservation_id: reservation?.id,
        is_deleted: false,
        is_active: true,
      },
      orderBy: {
        created_at: 'desc',
      },
      select: {
        id: true,
      },
    });

    const transaction_id = foundTransaction?.id;

    if (!transaction_id) {
      throw new Error('Transaction was not found for the given order number');
    }

    const session = await prisma.pos_session.findFirst({
      where: {
        user_id: user_id,
        terminal_id: currentTerminalId,
        is_deleted: false,
        is_active: true,
      },
    });

    if (!session) throw new Error('Session not found');

    const transaction = await prisma.transaction_master.findFirst({
      where: {
        id: transaction_id,
        is_deleted: false,
        is_active: true,
        payment_status: 'PAID',
      },
      select: {
        id: true,
        user: {
          select: {
            first_name: true,
            last_name: true,
          },
        },
        customer: {
          select: {
            name: true,
            email: true,
            phone: true,
          },
        },
        reservation: {
          select: {
            order_number: true,
          },
        },
        payment_status: true,
        payment_date: true,
      },
    });

    if (!transaction) throw new AppError('Transaction not found', 404);

    const transformedTransaction = {
      id: transaction.id,
      pos_user_name:
        transaction.user != null
          ? `${transaction.user.first_name ?? ''} ${transaction.user.last_name ?? ''}`.trim() ||
          null
          : null,
      customer_name: transaction.customer?.name,
      customer_email: transaction.customer?.email,
      customer_phone: transaction.customer?.phone,
      status: transaction.payment_status,
      order_number: transaction.reservation?.order_number ?? null,
      payment_date: formatDate(transaction.payment_date, 'dd-MM-yyyy hh:mm a'),
    };

    return transformedTransaction;
  }

  /** Sold addon qty per product/schedule/addon from active reservation lines (not EXPIRED/CANCELLED). */
  private async getEventAddonSoldQuantitiesByKey(
    productIds: number[],
    scheduleIds: number[],
    excludeReservationId?: string,
  ): Promise<Map<string, number>> {
    return this.getEventAddonSoldQuantitiesByKeyTx(
      prisma,
      productIds,
      scheduleIds,
      excludeReservationId,
    );
  }

  private async getEventAddonSoldQuantitiesByKeyTx(
    tx: Prisma.TransactionClient,
    productIds: number[],
    scheduleIds: number[],
    excludeReservationId?: string,
  ): Promise<Map<string, number>> {
    if (productIds.length === 0 || scheduleIds.length === 0) {
      return new Map();
    }

    const currentDate = new Date();
    const soldRows = await tx.reservation_item_addons.findMany({
      where: {
        is_deleted: false,
        is_active: true,
        payment_status: { in: ADDON_SOLD_QUANTITY_STATUSES },
        product_id: { in: productIds },
        reservation_item: {
          is_deleted: false,
          is_active: true,
          schedule_id: { in: scheduleIds },
          reservation: {
            is_deleted: false,
            ...(excludeReservationId != null && excludeReservationId.length > 0
              ? { id: { not: excludeReservationId } }
              : {}),
            status: { notIn: [reservation_status.EXPIRED, reservation_status.CANCELLED] },
            OR: [
              { status: { not: reservation_status.ACTIVE } },
              { expires_at: { gte: currentDate } },
            ],
          },
        },
      },
      select: {
        addon_id: true,
        product_id: true,
        quantity: true,
        reservation_item: { select: { schedule_id: true } },
      },
    });

    const soldByKey = new Map<string, number>();
    for (const row of soldRows) {
      const key = `${row.product_id}:${row.reservation_item.schedule_id}:${row.addon_id}`;
      soldByKey.set(key, (soldByKey.get(key) ?? 0) + Number(row.quantity ?? 0));
    }
    return soldByKey;
  }

  /** Validate per-ticket add-on qty does not exceed ticket count on the line. */
  private async validatePostCheckoutAddonQuantitiesInTx(
    tx: Prisma.TransactionClient,
    params: {
      dbItems: Array<{ quantity: number }>;
      selectedAddons: Array<{ id: number; quantity?: number }>;
    },
  ): Promise<void> {
    const { dbItems, selectedAddons } = params;
    const ticketCount = dbItems.reduce(
      (sum, item) => sum + Math.max(1, Number(item.quantity) || 1),
      0,
    );
    if (ticketCount <= 0) return;

    const addonIds = selectedAddons
      .map(a => Number(a.id))
      .filter(id => Number.isFinite(id) && id > 0 && !isBypassProductAddonValidation(id));
    if (addonIds.length === 0) return;

    const configs = await tx.addon.findMany({
      where: { id: { in: addonIds }, is_deleted: false },
      select: { id: true, name: true, quantity_equals_ticket_count: true },
    });
    const configById = new Map(configs.map(row => [row.id, row]));

    for (const sel of selectedAddons) {
      const addonId = Number(sel.id);
      const qty = Number(sel.quantity ?? 0);
      if (
        !Number.isFinite(addonId) ||
        addonId <= 0 ||
        isBypassProductAddonValidation(addonId) ||
        !Number.isFinite(qty) ||
        qty <= 0
      ) {
        continue;
      }
      const config = configById.get(addonId);
      if (!Boolean(config?.quantity_equals_ticket_count)) continue;
      const addonName = String(config?.name ?? '').trim() || `Addon #${addonId}`;
      if (qty > ticketCount) {
        throw new AppError(
          `Add-on "${addonName}" quantity (${qty}) cannot exceed ticket count (${ticketCount}) for this schedule.`,
          400,
        );
      }
    }
  }

  /** EVENT: ensure requested addon qty does not exceed schedule stock (stock - sold elsewhere - same cart). */
  private async validateEventAddonScheduleStock(
    tx: Prisma.TransactionClient,
    params: {
      productId: number;
      scheduleId: number;
      reservationId: string;
      /** When re-upserting a line, exclude its existing addon rows from same-cart usage. */
      excludeReservationItemSlotKey?: string;
      selectedAddons: Array<{ id: number; quantity?: number }>;
    },
  ): Promise<void> {
    const { productId, scheduleId, reservationId, selectedAddons } = params;
    const excludeSlotKey = String(params.excludeReservationItemSlotKey ?? '').trim();

    const requestedByAddonId = new Map<number, number>();
    for (const sel of selectedAddons) {
      const addonId = Number(sel.id);
      const qty = Number(sel.quantity ?? 0);
      if (
        !Number.isFinite(addonId) ||
        addonId <= 0 ||
        isBypassProductAddonValidation(addonId) ||
        !Number.isFinite(qty) ||
        qty <= 0
      ) {
        continue;
      }
      requestedByAddonId.set(addonId, (requestedByAddonId.get(addonId) ?? 0) + qty);
    }

    if (requestedByAddonId.size === 0) {
      return;
    }

    const addonIds = [...requestedByAddonId.keys()];

    const addonNameRows = await tx.addon.findMany({
      where: { id: { in: addonIds }, is_deleted: false, show_on_product_page: true },
      select: { id: true, name: true },
    });
    const addonNameById = new Map(
      addonNameRows.map(row => [row.id, String(row.name ?? '').trim() || `Addon #${row.id}`]),
    );

    const stocks = await tx.addon_schedule_stock.findMany({
      where: {
        product_id: productId,
        schedule_id: scheduleId,
        addon_id: { in: addonIds },
        is_deleted: false,
        is_active: true,
      },
      select: { addon_id: true, stock: true },
    });
    const stockByAddonId = new Map(stocks.map(row => [row.addon_id, row.stock]));

    const soldOthers = await this.getEventAddonSoldQuantitiesByKeyTx(
      tx,
      [productId],
      [scheduleId],
      reservationId,
    );

    const sameReservationRows = await tx.reservation_item_addons.findMany({
      where: {
        is_deleted: false,
        is_active: true,
        payment_status: { in: ADDON_CART_QUANTITY_STATUSES },
        product_id: productId,
        addon_id: { in: addonIds },
        reservation_id: reservationId,
        reservation_item: {
          is_deleted: false,
          is_active: true,
          schedule_id: scheduleId,
          ...(excludeSlotKey !== '' ? { NOT: { seat_slot_key: excludeSlotKey } } : {}),
        },
      },
      select: { addon_id: true, quantity: true },
    });

    const sameReservationByAddonId = new Map<number, number>();
    for (const row of sameReservationRows) {
      sameReservationByAddonId.set(
        row.addon_id,
        (sameReservationByAddonId.get(row.addon_id) ?? 0) + Number(row.quantity ?? 0),
      );
    }

    for (const [addonId, requested] of requestedByAddonId) {
      const addonName = addonNameById.get(addonId) ?? `Addon #${addonId}`;
      const stock = stockByAddonId.get(addonId);
      if (stock === undefined) {
        throw new Error(`Addon "${addonName}" is not available for this schedule`);
      }

      const key = `${productId}:${scheduleId}:${addonId}`;
      const soldOtherReservations = soldOthers.get(key) ?? 0;
      const sameCartOtherLines = sameReservationByAddonId.get(addonId) ?? 0;
      const available = stock - soldOtherReservations - sameCartOtherLines;
      const additionalRequested = Math.max(0, requested - sameCartOtherLines);

      if (additionalRequested > available) {
        throw new Error(
          `Insufficient addon stock for "${addonName}" on this schedule. Additional requested ${additionalRequested}, available ${Math.max(0, available)}.`,
        );
      }
    }
  }

  async getAddons(
    reservation_id: string,
    sort_order: 'ASC' | 'DESC' = 'ASC',
    addon_type?: addon_type,
  ): Promise<any> {
    const currentDate = new Date();
    const existingReservationItems = await prisma.reservation_item.findMany({
      where: {
        reservation_id: reservation_id,
        is_deleted: false,
        is_active: true,
        reservation: {
          is_deleted: false,
          is_active: true,
          OR: [{ expires_at: { gte: currentDate } }, { status: reservation_status.CONVERTED }],
        },
      },
      select: {
        schedule_id: true,
        schedule: {
          select: {
            start_datetime: true,
            product_time_slot: {
              select: {
                time_slot_range: {
                  select: {
                    id: true,
                    start_time: true,
                    end_time: true,
                  },
                },
              },
            },
          },
        },
        product_id: true,
        product: {
          select: {
            product_type: true,
            product_addon: {
              select: {
                addon: {
                  select: {
                    id: true,
                    name: true,
                    image_url: true,
                    price: true,
                    description: true,
                    is_required: true,
                    days_of_week: true,
                    valid_from: true,
                    valid_to: true,
                    quantity_equals_ticket_count: true,
                    sort_order: true,
                    addon_type: true,
                    default_stock_quantity: true,
                  },
                },
              },
            },
          },
        },
      },
    });

    const eventReservationItems = existingReservationItems.filter(
      item => item.product.product_type === product_type.EVENT,
    );

    const eventAddonAvailableQtyByKey = new Map<string, number>();
    const eventAddonSortByKey = new Map<string, number>();

    if (eventReservationItems.length > 0) {
      const eventScheduleIds = [...new Set(eventReservationItems.map(item => item.schedule_id))];
      const eventProductIds = [...new Set(eventReservationItems.map(item => item.product_id))];

      const [addonScheduleStocks, soldByKey, eventAddonSortRows] = await Promise.all([
        prisma.addon_schedule_stock.findMany({
          where: {
            is_deleted: false,
            is_active: true,
            schedule_id: { in: eventScheduleIds },
            product_id: { in: eventProductIds },
          },
          select: {
            product_id: true,
            addon_id: true,
            schedule_id: true,
            stock: true,
          },
        }),
        this.getEventAddonSoldQuantitiesByKey(eventProductIds, eventScheduleIds, reservation_id),
        prisma.event_addon_sort.findMany({
          where: {
            product_id: { in: eventProductIds },
          },
          select: {
            product_id: true,
            addon_id: true,
            sort_order: true,
          },
        }),
      ]);

      for (const row of addonScheduleStocks) {
        const key = `${row.product_id}:${row.schedule_id}:${row.addon_id}`;
        const sold = soldByKey.get(key) ?? 0;
        const available = Math.max(0, row.stock - sold);
        eventAddonAvailableQtyByKey.set(key, available);
      }

      for (const row of eventAddonSortRows) {
        eventAddonSortByKey.set(`${row.product_id}:${row.addon_id}`, row.sort_order);
      }
    }

    // One entry per product + schedule (not per ticket class / type).
    const itemsBySchedule = new Map<string, (typeof existingReservationItems)[number]>();
    for (const item of existingReservationItems) {
      const key = `${item.product_id}:${item.schedule_id}`;
      if (!itemsBySchedule.has(key)) {
        itemsBySchedule.set(key, item);
      }
    }

    const transformedAddons = Array.from(itemsBySchedule.values())
      .sort((a, b) => {
        const aTime = a.schedule?.start_datetime
          ? new Date(a.schedule.start_datetime).getTime()
          : a.schedule_id;
        const bTime = b.schedule?.start_datetime
          ? new Date(b.schedule.start_datetime).getTime()
          : b.schedule_id;
        return aTime - bTime;
      })
      .map(item => {
        const scheduleDate = item.schedule?.start_datetime
          ? new Date(item.schedule.start_datetime)
          : null;

        const startTime = item.schedule?.product_time_slot?.time_slot_range?.start_time;
        const endTime = item.schedule?.product_time_slot?.time_slot_range?.end_time;
        const time_slot_label =
          startTime && endTime
            ? `${startTime} - ${endTime}`
            : scheduleDate
              ? scheduleDate.toISOString().slice(0, 16).replace('T', ' ')
              : null;

        // Day of week from schedule date — match DB format (MON, TUE, WED, etc.)
        const dayAbbreviations = ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'];
        const scheduleDayName = scheduleDate ? dayAbbreviations[scheduleDate.getDay()] : null;

        const resolveEventAddonSortOrder = (addonId: number) => {
          const stored = eventAddonSortByKey.get(`${item.product_id}:${addonId}`);
          if (stored != null) {
            return stored;
          }
          const linkIndex = item.product.product_addon.findIndex(pa => pa.addon.id === addonId);
          return linkIndex >= 0 ? linkIndex + 1 : Number.MAX_SAFE_INTEGER;
        };

        // ── Filter addons by days_of_week and valid_from/valid_to ────────────
        const validAddons = item.product.product_addon
          .map(pa => pa.addon)
          .filter(addon => {
            // filter by addon_type param if provided
            if (addon_type && addon.addon_type !== addon_type) {
              return false;
            }

            // Check days_of_week — if array is empty, no restriction applies
            if (
              addon.days_of_week &&
              Array.isArray(addon.days_of_week) &&
              addon.days_of_week.length > 0 &&
              scheduleDayName
            ) {
              const normalizedDays = Array.isArray(addon.days_of_week)
                ? addon.days_of_week.map((d: any) => String(d).toUpperCase())
                : [];
              if (!normalizedDays.includes(scheduleDayName)) {
                return false;
              }
            }

            // Check valid_from — only runs if valid_from is not null
            if (addon.valid_from && scheduleDate) {
              if (scheduleDate < new Date(addon.valid_from)) {
                return false;
              }
            }

            // Check valid_to — only runs if valid_to is not null
            if (addon.valid_to && scheduleDate) {
              if (scheduleDate > new Date(addon.valid_to)) {
                return false;
              }
            }

            // Hide addons with zero default stock quantity
            if (Number(addon.default_stock_quantity ?? 0) <= 0) {
              return false;
            }

            // EVENT: schedule stock minus sold qty from reservation_item_addons must be > 0
            if (item.product.product_type === product_type.EVENT) {
              const stockKey = `${item.product_id}:${item.schedule_id}:${addon.id}`;
              if ((eventAddonAvailableQtyByKey.get(stockKey) ?? 0) <= 0) {
                return false;
              }
            }

            return true;
          })
          .sort((a, b) => {
            if (item.product.product_type === product_type.EVENT) {
              const aEventOrder = resolveEventAddonSortOrder(a.id);
              const bEventOrder = resolveEventAddonSortOrder(b.id);
              if (aEventOrder !== bEventOrder) {
                return sort_order === 'DESC' ? bEventOrder - aEventOrder : aEventOrder - bEventOrder;
              }
            }

            const aOrder = Number(a.sort_order ?? 0);
            const bOrder = Number(b.sort_order ?? 0);
            return sort_order === 'DESC' ? bOrder - aOrder : aOrder - bOrder;
          });
        // ─────────────────────────────────────────────────────────────────────

        const labelMap: Record<string, string> = {
          FNB: 'Food & Beverages',
          MERCHANDISE: 'Merchandise',
        };

        return {
          schedule_id: item.schedule_id,
          time_slot_label,
          product_id: item.product_id,
          addons: validAddons.map(addon => {
            const stockKey = `${item.product_id}:${item.schedule_id}:${addon.id}`;
            const resolvedSortOrder =
              item.product.product_type === product_type.EVENT
                ? resolveEventAddonSortOrder(addon.id)
                : Number(addon.sort_order ?? 0);
            return {
              id: addon.id,
              name: addon.name,
              image_url: addon.image_url,
              addon_type: addon.addon_type,
              description: addon.description,
              price: addon.price,
              is_required: addon.is_required,
              quantity_equals_ticket_count: addon.quantity_equals_ticket_count,
              sort_order: resolvedSortOrder,
              default_stock_quantity: Number(addon.default_stock_quantity ?? 0),
              available_quantity:
                item.product.product_type === product_type.EVENT
                  ? (eventAddonAvailableQtyByKey.get(stockKey) ?? 0)
                  : null,
            };
          }),
          addon_types: [...new Set(validAddons.map(addon => addon.addon_type).filter(Boolean))]
            .map(type => ({
              value: type,
              label: labelMap[type] ?? type,
            }))
            .sort((a, b) => a.label.localeCompare(b.label)),
        };
      });

    return transformedAddons;
  }

  // to get hold reservations or any other status
  async getAllReservationDetails(user: AuthenticatedRequest['user'], query: any): Promise<any> {
    // const user_id = user.id;
    const currencyId = user.token_record?.currency_id;

    const currencyCode = currencyId
      ? ((
        await prisma.currency.findFirst({
          where: { id: currencyId, is_deleted: false },
          select: { code: true },
        })
      )?.code ?? null)
      : null;

    const { search, status, selected_tab, selectedTab, product_type: productTypeParam } = query;
    const tab = String(selected_tab ?? selectedTab ?? productTypeParam ?? '').toUpperCase();

    const { skip, take, page, pageSize } = getPaginationOptions(query, 10);

    const allowedStatuses = ['ON_HOLD', 'EXPIRED'] as const;

    const searchTrim = search != null && search !== '' ? String(search).trim() : '';
    const searchOr: Record<string, unknown>[] = [];
    if (searchTrim) {
      searchOr.push(
        { customer_name: { contains: searchTrim } },
        { email: { contains: searchTrim } },
        { phone: { contains: searchTrim } },
        { order_number: { contains: searchTrim } },
        { id: { contains: searchTrim } },
      );
    }

    const whereClause: any = {
      // user_id: user_id,
      is_deleted: false,
      is_active: true,
      ...(searchOr.length > 0 ? { OR: searchOr } : {}),
    };

    if (status === 'ALL') {
      whereClause.status = { in: allowedStatuses };
    } else if (allowedStatuses.includes(status as any)) {
      whereClause.status = status;
    } else {
      whereClause.status = { in: allowedStatuses };
    }

    const productTypeByTab: Record<string, product_type[]> = {
      PRODUCT: [product_type.SINGLE],
      COURSE: [product_type.COURSE, product_type.PRIVATE_SESSION],
      EVENT: [product_type.EVENT],
      CASH_CARD: [product_type.CASH_CARD],
    };
    const selectedProductTypes = productTypeByTab[tab];
    if (selectedProductTypes?.length) {
      whereClause.reservation_items = {
        some: {
          is_deleted: false,
          is_active: true,
          product: {
            product_type: {
              in: selectedProductTypes,
            },
          },
        },
      };
    }

    const [reservations, total] = await Promise.all([
      prisma.reservation.findMany({
        where: whereClause,
        skip,
        take,
        orderBy: {
          created_at: 'desc',
        },
        select: {
          id: true,
          user: {
            select: {
              first_name: true,
              last_name: true,
            },
          },
          order_number: true,
          customer_name: true,
          email: true,
          phone: true,
          status: true,
          expires_at: true,
          grand_total: true,
        },
      }),

      prisma.reservation.count({
        where: whereClause,
      }),
    ]);

    const seatDetailsByReservationId = await this.buildSeatDetailsByReservationIds(
      reservations.map(reservation => reservation.id),
    );

    const transformedReservations = reservations.map(reservation => ({
      id: reservation.id,
      user_name: reservation.user
        ? reservation.user.first_name + ' ' + reservation.user.last_name
        : '',
      order_number: reservation.order_number,
      customer_name: reservation.customer_name,
      customer_email: reservation.email,
      customer_phone: reservation.phone,
      currency: currencyCode,
      grand_total: reservation.grand_total,
      expires_at: formatDate(reservation.expires_at, 'dd-MM-yyyy hh:mm a'),
      expires_at_iso: reservation.expires_at?.toISOString() ?? null,
      status: reservation.status,
      seat_details: seatDetailsByReservationId.get(reservation.id) ?? [],
    }));

    return {
      reservations: transformedReservations,
      meta: {
        total: total,
        page,
        limit: pageSize,
        total_pages: Math.ceil(total / pageSize) || 1,
      },
    };
  }

  // to get all transactions
  async getAllTransactionsDetails(user: AuthenticatedRequest['user'], query: any): Promise<any> {
    const user_id = user.id;
    const token_record = user.token_record;
    const currentTerminalId = token_record.terminal_id;

    const session = await prisma.pos_session.findFirst({
      where: {
        user_id: user_id,
        terminal_id: currentTerminalId,
        is_deleted: false,
        is_active: true,
      },
    });

    if (!session) throw new Error('Session not found');

    const { search, status, selected_tab, selectedTab, product_type: productTypeParam } = query;
    const tab = String(selected_tab ?? selectedTab ?? productTypeParam ?? '').toUpperCase();

    const { skip, take, page, pageSize } = getPaginationOptions(query, 10);

    const allowedStatuses = ['INITIATED', 'PAID', 'REFUNDED', 'VOID'] as const;
    const statusRaw =
      typeof status === 'string'
        ? status
        : Array.isArray(status) && typeof status[0] === 'string'
          ? status[0]
          : '';
    const normalizedStatus = statusRaw.trim().toUpperCase();

    const searchRaw =
      typeof search === 'string'
        ? search
        : Array.isArray(search) && typeof search[0] === 'string'
          ? search[0]
          : '';
    const searchTrimmed = searchRaw.trim();
    const hasSearch = searchTrimmed.length > 0;

    const userRelationTextOr = [
      { username: { contains: searchTrimmed } },
      { email: { contains: searchTrimmed } },
      { mobile: { contains: searchTrimmed } },
      { first_name: { contains: searchTrimmed } },
      { last_name: { contains: searchTrimmed } },
    ];

    const searchOr: Record<string, unknown>[] = hasSearch
      ? [
        { customer: { name: { contains: searchTrimmed } } },
        { customer: { email: { contains: searchTrimmed } } },
        { customer: { phone: { contains: searchTrimmed } } },
        { user: { OR: userRelationTextOr } },
        { refund_approved_by_user: { OR: userRelationTextOr } },
        {
          payment_mode: {
            OR: [{ name: { contains: searchTrimmed } }, { code: { contains: searchTrimmed } }],
          },
        },
        {
          reservation: {
            OR: [
              { order_number: { contains: searchTrimmed } },
              { id: { contains: searchTrimmed } },
              {
                external_distributor: {
                  name: { contains: searchTrimmed },
                },
              },
            ],
          },
        },
        { transaction_number: { contains: searchTrimmed } },
      ]
      : [];

    if (hasSearch && /^\d+$/.test(searchTrimmed)) {
      const idNum = Number.parseInt(searchTrimmed, 10);
      if (Number.isSafeInteger(idNum)) {
        searchOr.push({ id: idNum });
      }
    }

    const whereClause: any = {
      is_deleted: false,
      is_active: true,
      // user_id: user_id,
      ...(hasSearch && searchOr.length > 0 ? { OR: searchOr } : {}),
    };

    if (normalizedStatus === 'ALL') {
      whereClause.payment_status = { in: allowedStatuses };
    } else if (normalizedStatus === 'VOID') {
      whereClause.payment_status = {
        in: [payment_status.VOID, payment_status.REFUNDED],
      };
    } else if (allowedStatuses.includes(normalizedStatus as (typeof allowedStatuses)[number])) {
      whereClause.payment_status = normalizedStatus;
    } else {
      whereClause.payment_status = { in: allowedStatuses };
    }

    const productTypeByTab: Record<string, product_type[]> = {
      PRODUCT: [product_type.SINGLE],
      COURSE: [product_type.COURSE, product_type.PRIVATE_SESSION],
      EVENT: [product_type.EVENT],
      CASH_CARD: [product_type.CASH_CARD],
    };
    const selectedProductTypes = productTypeByTab[tab];
    if (selectedProductTypes?.length) {
      const productTypeStrings = selectedProductTypes.map(type => String(type));
      const bookingRecordTransactionIds = (
        await prisma.booking_record.findMany({
          where: {
            transaction_id: { not: null },
            is_deleted: false,
            product_type: { in: productTypeStrings },
          },
          select: { transaction_id: true },
          distinct: ['transaction_id'],
        })
      )
        .map(row => row.transaction_id)
        .filter((id): id is number => typeof id === 'number');

      const tabFilter: Record<string, unknown> = {
        OR: [
          {
            reservation: {
              is: {
                reservation_items: {
                  some: {
                    product: {
                      product_type: {
                        in: selectedProductTypes,
                      },
                    },
                  },
                },
              },
            },
          },
          ...(bookingRecordTransactionIds.length > 0
            ? [{ id: { in: bookingRecordTransactionIds } }]
            : []),
        ],
      };

      whereClause.AND = [...(Array.isArray(whereClause.AND) ? whereClause.AND : []), tabFilter];
    }

    const [transactions, total] = await Promise.all([
      await prisma.transaction_master.findMany({
        where: whereClause,
        skip,
        take,
        orderBy: {
          payment_date: 'desc',
        },
        select: {
          id: true,
          user_id: true,
          user: {
            select: {
              first_name: true,
              last_name: true,
            },
          },
          customer: {
            select: {
              name: true,
              email: true,
              phone: true,
            },
          },
          payment_status: true,
          payment_date: true,
          grand_total: true,
          reason: true,
          void_datetime: true,
          refunded_amount: true,
          payment_mode: {
            select: {
              name: true,
              code: true,
            },
          },
          refund_approved_by_user: {
            select: {
              first_name: true,
              last_name: true,
              username: true,
            },
          },
          currency: {
            select: {
              code: true,
            },
          },
          reservation: {
            select: {
              id: true,
              order_number: true,
              sale_channel: {
                select: {
                  name: true,
                  code: true,
                },
              },
              external_distributor: {
                select: {
                  name: true,
                },
              },
            },
          },
        },
      }),
      await prisma.transaction_master.count({
        where: whereClause,
      }),
    ]);

    const thirdPartyDistributorIds = [
      ...new Set(
        transactions
          .filter(
            transaction =>
              transaction.reservation?.sale_channel?.code?.trim().toUpperCase() === 'THIRD_PARTY' &&
              !transaction.reservation?.external_distributor?.name?.trim(),
          )
          .map(transaction => transaction.user_id),
      ),
    ];

    const distributorNameById =
      thirdPartyDistributorIds.length > 0
        ? new Map(
          (
            await prisma.distributor.findMany({
              where: { id: { in: thirdPartyDistributorIds }, is_deleted: false },
              select: { id: true, name: true },
            })
          ).map(distributor => [distributor.id, distributor.name]),
        )
        : new Map<number, string>();

    const seatDetailsByReservationId = await this.buildSeatDetailsByReservationIds(
      transactions
        .map(transaction => transaction.reservation?.id)
        .filter((id): id is string => typeof id === 'string' && id.trim().length > 0),
    );

    const transformedTransactions = transactions.map(transaction => {
      const approver = transaction.refund_approved_by_user;
      const approverName = approver
        ? `${approver.first_name ?? ''} ${approver.last_name ?? ''}`.trim() ||
        approver.username ||
        null
        : null;
      const saleChannel = transaction.reservation?.sale_channel;
      const isThirdParty = saleChannel?.code?.trim().toUpperCase() === 'THIRD_PARTY';
      const thirdPartyUserName =
        transaction.reservation?.external_distributor?.name?.trim() ||
        distributorNameById.get(transaction.user_id) ||
        null;
      const posUserName = transaction.user
        ? `${transaction.user.first_name ?? ''} ${transaction.user.last_name ?? ''}`.trim() || null
        : null;
      return {
        id: transaction.id,
        order_number: transaction.reservation?.order_number ?? null,
        user_name: isThirdParty ? thirdPartyUserName : posUserName,
        customer_name: transaction.customer?.name,
        customer_email: transaction.customer?.email,
        customer_phone: transaction.customer?.phone,
        sales_channel: saleChannel?.name?.trim() || saleChannel?.code?.trim() || null,
        status: transaction.payment_status,
        payment_date: formatDate(transaction.payment_date, 'dd-MM-yyyy hh:mm a'),
        currency: transaction.currency?.code,
        payment_mode: transaction.payment_mode?.code || transaction.payment_mode?.name,
        grand_total: transaction.grand_total,
        reason: transaction.reason,
        void_datetime: transaction.void_datetime
          ? formatDate(transaction.void_datetime, 'dd-MM-yyyy hh:mm a')
          : null,
        refunded_amount:
          transaction.refunded_amount != null ? Number(transaction.refunded_amount) : null,
        refund_approved_by_name: approverName,
        seat_details:
          transaction.reservation?.id != null
            ? (seatDetailsByReservationId.get(transaction.reservation.id) ?? [])
            : [],
      };
    });

    return {
      transactions: transformedTransactions,
      meta: {
        total: total,
        page,
        limit: pageSize,
        total_pages: Math.ceil(total / pageSize) || 1,
      },
    };
  }

  // to get reservation by id (use case: to get reservation which is on hold)
  async getReservationById(
    reservationId: string,
    user?: AuthenticatedRequest['user'],
  ): Promise<any> {
    const currentDate = new Date();
    const existingReservation = await prisma.reservation.findFirst({
      where: {
        id: reservationId,
        is_deleted: false,
        is_active: true,
        expires_at: {
          gte: currentDate,
        },
      },
      select: {
        id: true,
        customer_name: true,
        email: true,
        phone: true,
        status: true,
        expires_at: true,
        sub_total: true,
        tax_amount: true,
        discount_amount: true,
        gift_card_applied: true,
        gift_card_amount: true,
        grand_total: true,
        // schedule: {
        //   select: {
        //     start_datetime: true,
        //   },
        // },
        offers_logs: {
          where: {
            is_deleted: false,
            booking_status: { in: ['LOCKED', 'APPLIED'] },
          },
          orderBy: { updated_at: 'desc' },
          take: 1,
          select: {
            offer_code: true,
            offer_name: true,
            discount_amount: true,
            value_type: true,
            metadata: true,
            voucher: {
              select: {
                code: true,
                name: true,
                value_type: true,
                value: true,
                voucher_type: true,
                bxgy_type: true,
                is_price_card_based: true,
                max_discount_amount: true,
                min_transaction_amount: true,
                eventPricingVouchers: {
                  where: { is_deleted: false, is_active: true },
                  select: { id: true },
                },
              },
            },
          },
        },
        terminal: {
          select: {
            business_unit: {
              select: {
                is_paylater_allowed: true,
                paymentlink_expire_in_hours: true,
                country: {
                  select: {
                    currency: {
                      select: {
                        id: true,
                        name: true,
                        code: true,
                        symbol: true,
                      },
                    },
                  },
                },
              },
            },
          },
        },
        reservationItemTaxes: {
          select: {
            tax_amount: true,
            tax_type: {
              select: {
                name: true,
              },
            },
          },
        },
        reservation_items: {
          select: {
            id: true,
            private_session_display_name: true,
            linked_product_id: true,
            private_session_config_id: true,
            quantity: true,
            is_deleted: true,
            schedule_id: true,
            unit_price: true,
            total_price: true,
            addon_amount: true,
            date: true,
            product_type: true,
            seat_slot_key: true,
            seat_chart_id: true,
            zone_type: true,
            zone_id: true,
            zone_name: true,
            gate_id: true,
            gate_name: true,
            seat_row_name: true,
            seat_number: true,
            layout_seat_id: true,
            schedule: {
              select: {
                id: true,
                start_datetime: true,
                product_time_slot: {
                  select: {
                    time_slot_range: {
                      select: {
                        start_time: true,
                        end_time: true,
                      },
                    },
                  },
                },
              },
            },
            product_id: true,
            product: {
              select: {
                id: true,
                name: true,
                product_type: true,
                sku: true,
                description: true,
                short_description: true,
                enable_courier: true,
                images: {
                  select: {
                    imageUrl: true,
                  },
                },
                business_unit: {
                  select: {
                    country: {
                      select: {
                        currency: {
                          select: {
                            id: true,
                            name: true,
                            code: true,
                            symbol: true,
                          },
                        },
                      },
                    },
                  },
                },
              },
            },
            linked_product: {
              select: {
                id: true,
                name: true,
                product_type: true,
                sku: true,
              },
            },
            private_session_config: {
              select: {
                id: true,
                pricing_type: true,
                min_duration: true,
                max_duration: true,
                min_enrollment: true,
                max_enrollment: true,
                linked_product_id: true,
              },
            },
            ticket_class_id: true,
            ticket_class: {
              select: {
                name: true,
                color: true,
              },
            },
            ticket_type_id: true,
            ticket_type: {
              select: {
                name: true,
              },
            },
            reservationItemAddons: {
              where: {
                is_deleted: false,
                is_active: true,
                payment_status: { in: ADDON_CART_QUANTITY_STATUSES },
              },
              select: {
                quantity: true,
                unit_price: true,
                addon: {
                  select: {
                    id: true,
                    name: true,
                    image_url: true,
                  },
                },
              },
            },
          },
        },
      },
    });

    if (!existingReservation) {
      throw new Error('Reservation was not found or has expired');
    }

    let isPayLaterAllowed =
      existingReservation.terminal?.business_unit?.is_paylater_allowed ?? undefined;
    if (
      isPayLaterAllowed === undefined &&
      user?.data_scope?.business_unit &&
      Array.isArray(user.data_scope.business_unit) &&
      user.data_scope.business_unit.length > 0
    ) {
      const scopedBusinessUnitId = Number(user.data_scope.business_unit[0]);
      if (Number.isFinite(scopedBusinessUnitId) && scopedBusinessUnitId > 0) {
        const scopedBusinessUnit = await prisma.business_unit.findFirst({
          where: { id: scopedBusinessUnitId, is_deleted: false, is_active: true },
          select: { is_paylater_allowed: true },
        });
        isPayLaterAllowed = scopedBusinessUnit?.is_paylater_allowed ?? undefined;
      }
    }

    const rawReservationItems = (existingReservation.reservation_items as any[]).filter(
      (item: any) => !item.is_deleted,
    );
    const appliedOffer = (existingReservation as any).offers_logs?.[0] ?? null;
    const summaryDiscounts = buildVoucherDiscountSummaryForReservation(
      existingReservation,
      appliedOffer,
      rawReservationItems,
    );

    const msPerDay = 1000 * 60 * 60 * 24;
    const nowMs = currentDate.getTime();
    let showCourierAddon = false;
    for (const item of rawReservationItems) {
      const is_event_courier_enabled = Boolean(item.product?.enable_courier);
      const startRaw = item.schedule?.start_datetime ?? item.date ?? null;
      if (startRaw == null) {
        continue;
      }
      const eventStartDate = new Date(startRaw);
      if (Number.isNaN(eventStartDate.getTime())) {
        continue;
      }
      const remainingDays = Math.ceil((eventStartDate.getTime() - nowMs) / msPerDay);
      if (remainingDays >= 7 && is_event_courier_enabled) {
        showCourierAddon = true;
        break;
      }
    }

    const courierAddon = showCourierAddon ? await getCourierAddonRow() : null;

    const ticket_sub_total = rawReservationItems.reduce(
      (sum, item) => sum + Number(item.unit_price ?? 0) * Number(item.quantity ?? 0),
      0,
    );
    const addon_subtotal = rawReservationItems.reduce(
      (sum, item) => sum + Number(item.addon_amount ?? 0),
      0,
    );

    const transformedReservation = {
      reservation_id: existingReservation.id,
      customer_name: existingReservation.customer_name,
      email: existingReservation.email,
      phone: existingReservation.phone,
      is_gift_card: Boolean(existingReservation.gift_card_applied),
      gift_card_amount: Number(existingReservation.gift_card_amount ?? 0),
      expiry_time: existingReservation.expires_at,
      is_paylater_allowed: isPayLaterAllowed,
      status: existingReservation.status,
      paymentlink_expire_in_hours:
        existingReservation.terminal?.business_unit?.paymentlink_expire_in_hours ?? 24,
      reservation_items: rawReservationItems.map(item => {
        const pt = item.product_type ?? item.product?.product_type;
        const scheduleRange = item.schedule?.product_time_slot?.time_slot_range;
        const fallbackTimeSlotLabel =
          scheduleRange?.start_time != null && scheduleRange?.end_time != null
            ? `${String(scheduleRange.start_time)} - ${String(scheduleRange.end_time)}`
            : '';
        const seatRow = String(item.seat_row_name ?? '').trim();
        const seatNo = String(item.seat_number ?? '').trim();
        const seatDisplayLabel =
          pt === product_type.EVENT && (seatRow || seatNo)
            ? `Seat Number: ${seatRow}:${seatNo}`
            : undefined;

        const productCurrency = item.product?.business_unit?.country?.currency;

        return {
          product_id: item.product_id,
          product_type: pt ?? null,
          product_name: item.product?.name ?? null,
          schedule_id: item.schedule_id,
          name: item.private_session_display_name ?? item.product?.name ?? '',
          description: item.product?.description ?? null,
          short_description: item.product?.short_description ?? null,

          linked_product_id: item.linked_product_id ?? null,
          linked_product_name: item.linked_product?.name ?? null,
          private_session_config_id: item.private_session_config_id ?? null,
          private_session_display_name: item.private_session_display_name ?? null,
          private_session_config: item.private_session_config
            ? {
              id: item.private_session_config.id,
              pricing_type: item.private_session_config.pricing_type,
              min_duration: item.private_session_config.min_duration ?? null,
              max_duration: item.private_session_config.max_duration ?? null,
              min_enrollment: item.private_session_config.min_enrollment,
              max_enrollment: item.private_session_config.max_enrollment,
            }
            : null,
          ticket_class: {
            id: item.ticket_class_id,
            name: item.ticket_class.name,
            color: item.ticket_class.color,
          },
          ticket_type: {
            id: item.ticket_type_id,
            name: item.ticket_type.name,
          },
          currency: productCurrency ?? null,
          price: Number(item.unit_price ?? 0),
          images: (item.product?.images ?? []).map((image: any) => image.imageUrl),
          quantity: item.quantity,
          is_deleted: (item as any).is_deleted ?? false,
          time_slot_label: fallbackTimeSlotLabel,
          seat_row_name: seatRow || null,
          seat_number: seatNo || null,
          seat_display_label: seatDisplayLabel,
          ...(pt === product_type.EVENT
            ? {
              zone_id: item.zone_id ?? null,
              zone_name: item.zone_name ?? null,
              gate_id: item.gate_id ?? null,
              gate_name: item.gate_name ?? null,
              seat_id: item.layout_seat_id ?? null,
              layout_seat_id: item.layout_seat_id ?? null,
            }
            : {}),
          schedule_date:
            (item.schedule?.date ?? item.date) != null
              ? formatDate((item.schedule?.date ?? item.date) as Date, 'yyyy-MM-dd')
              : undefined,
          selected_addons: item.reservationItemAddons.map((addon: any) => ({
            id: addon.addon.id,
            name: addon.addon.name,
            image_url: addon.addon.image_url,
            price: Number(addon.unit_price ?? 0),
            quantity: Number(addon.quantity ?? 0),
          })),
        };
      }),
      summary: {
        sub_total: Number(existingReservation.sub_total),
        ticket_sub_total,
        addon_subtotal,
        tax_amount: Number(existingReservation.tax_amount ?? 0),
        taxes: existingReservation.reservationItemTaxes.map(tax => ({
          tax_name: tax.tax_type?.name ?? '',
          tax_amount: Number(tax.tax_amount ?? 0),
        })),
        discounts: summaryDiscounts,
        // discount_amount: Number(existingReservation.discount_amount ?? 0),
        grand_total: Number(existingReservation.grand_total),
      },
      selected_seats: buildSelectedSeatsPayloadFromReservationItems(rawReservationItems),
      tax_amount: Number((existingReservation as any).tax_amount ?? 0),
      show_courier_addon: showCourierAddon,
      courier_price: courierAddon != null ? Number(courierAddon.price) : null,
      courier_addon:
        courierAddon != null
          ? {
            id: courierAddon.id,
            name: courierAddon.name,
            price: Number(courierAddon.price),
            quantity: 1,
          }
          : null,
    };

    return transformedReservation;
  }

  // async getReservationDetailsForExternal(reservationId: string): Promise<any> {
  //   return this.getReservationById(reservationId);
  // }

  async voidTransactionBak(transactionId: number): Promise<any> {
    const existingTransaction = await prisma.transaction_master.findFirst({
      where: {
        id: transactionId,
        is_deleted: false,
        is_active: true,
      },
    });

    if (!existingTransaction) {
      throw new Error('Transaction was not found');
    }

    await prisma.transaction_master.update({
      where: { id: transactionId },
      data: {
        payment_status: payment_status.VOID,
      },
    });

    return {
      message: 'Transaction voided successfully',
    };
  }

  async voidTransaction(
    orderNumber: string,
    user: AuthenticatedRequest['user'],
    body: {
      username: string;
      password: string;
      reason?: string | null;
    },
  ): Promise<any> {
    const reasonTrimmed = typeof body.reason === 'string' ? body.reason.trim() : '';
    if (!reasonTrimmed) {
      throw new Error('Void reason is required');
    }
    if (reasonTrimmed.length > 5000) {
      throw new Error('Void reason is too long');
    }

    const reservation = await prisma.reservation.findFirst({
      where: { order_number: orderNumber },
      select: {
        id: true,
      },
    });

    const transaction = await prisma.transaction_master.findFirst({
      where: {
        reservation_id: reservation?.id,
        is_deleted: false,
        is_active: true,
      },
      orderBy: {
        created_at: 'desc',
      },
      select: {
        id: true,
      },
    });

    const transactionId = transaction?.id;

    if (!transactionId) {
      throw new Error('Transaction was not found for the given order number');
    }

    const { supervisorUserId } = await verifyPosSupervisorCredentials(user, {
      username: body.username,
      password: body.password,
    });

    const existingTransaction = await prisma.transaction_master.findFirst({
      where: {
        id: transactionId,
        is_deleted: false,
        is_active: true,
      },
    });

    if (!existingTransaction) {
      throw new Error('Transaction was not found');
    }

    await prisma.transaction_master.update({
      where: { id: transactionId },
      data: {
        payment_status: payment_status.VOID,
        reason: reasonTrimmed,
        void_datetime: new Date(),
        refunded_amount: existingTransaction.grand_total,
        refund_approved_by_user_id: supervisorUserId,
        is_refunded: true,
      },
    });

    await prisma.booking_record.updateMany({
      where: { transaction_id: transactionId },
      data: {
        payment_status: payment_status.VOID,
        booking_status: reservation_status.CANCELLED,
      },
    });

    return {
      message: 'Transaction voided successfully',
    };
  }

  /** POS reservation upsert — voucher removal (no imports from voucher-promotion). */
  private async removeVoucher(tx: Prisma.TransactionClient, reservation_id: string) {
    return bookingUpsertRemoveVoucher(this, tx, reservation_id);
  }

  /** Reservation upsert — voucher apply (no imports from voucher-promotion). */
  private async applyVoucher(
    tx: Prisma.TransactionClient,
    reservation_id: string,
    payload: NonNullable<UpsertReservationPayload['voucher']>,
    ctx: UpsertReservationOptions,
  ) {
    return bookingUpsertApplyVoucher(this, tx, reservation_id, payload, ctx);
  }

  async getVoidReason(): Promise<any> {
    const reasons = [
      'Customer cancelled the order',
      'Customer requested a refund',
      'Event was cancelled',
      'Event was rescheduled',
      'Duplicate booking',
      'Incorrect tickets booked',
      'Customer unable to attend',
      'Technical issue during booking',
    ];

    return reasons;
  }

  async sendBookingConfirmationEmail(orderNumber: string, email: string): Promise<void> {
    const order = String(orderNumber ?? '').trim();
    const toEmail = String(email ?? '').trim();

    if (!order) {
      throw new AppError('Order number is required', 400);
    }

    if (!toEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(toEmail)) {
      throw new AppError('Valid email address is required', 400);
    }

    const reservation = await prisma.reservation.findFirst({
      where: {
        order_number: order,
        is_deleted: false,
        status: reservation_status.CONVERTED,
      },
      select: {
        order_number: true,
        pdf_generated: true,
      },
    });

    if (!reservation) {
      throw new AppError('Booking not found or not confirmed', 404);
    }

    if (!reservation.pdf_generated) {
      const [ticketResult, receiptResult] = await Promise.allSettled([
        generateTicketPdf(order),
        generateReceiptPdf(order),
      ]);

      const pdfFailed = ticketResult.status === 'rejected' || receiptResult.status === 'rejected';

      if (pdfFailed) {
        throw new AppError('Failed to generate ticket attachments for email', 500);
      }

      await prisma.reservation.update({
        where: { order_number: order },
        data: { pdf_generated: true },
      });
    }

    await sendBookingConfirmedEmail(order, {
      toEmail,
      forceResend: true,
    });
  }
}
