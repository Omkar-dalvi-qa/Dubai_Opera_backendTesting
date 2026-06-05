import {
  EventBookingRecordEmailRow,
  GroupedEventProductInfo,
  GroupedSingleProductInfo,
  SingleBookingRecordEmailRow,
} from './types';
import moment from 'moment';
import { safeBucketUrl } from './assests';

export const BOOKED_EMAIL_TEMPLATE_BY_PRODUCT_TYPE: Record<string, string> = {
  EVENT: 'booked-email.event.ejs',
  CASH_CARD: 'booked-email.cashcard.ejs',
  SINGLE: 'booked-email.single.ejs',
};

export function normalizeProductType(value: string | null | undefined): string {
  return String(value ?? '').trim().toUpperCase();
}

export function resolveBookedEmailTemplateFile(productType: string): string | null {
  return BOOKED_EMAIL_TEMPLATE_BY_PRODUCT_TYPE[productType] ?? null;
}

async function fetchAddonsByReservationItemId(
  reservationItemId: number,
): Promise<Array<{ id: number; name: string; type: string; quantity: number; price: number }>> {
  const { prisma } = await import('@/config/prisma');

  const rows = await prisma.reservation_item_addons.findMany({
    where: {
      reservation_item_id: reservationItemId,
      is_active: true,
      is_deleted: false,
    },
    select: {
      quantity: true,
      unit_price: true,
      addon: {
        select: {
          id: true,
          name: true,
          addon_type: true,
        },
      },
    },
  });

  return rows.map((row) => ({
    id: row.addon.id,
    name: String(row.addon.name ?? '').trim(),
    type: String(row.addon.addon_type ?? '').trim(),
    quantity: Number(row.quantity ?? 0),
    price: Number(row.unit_price ?? 0),
  }));
}

export async function groupBookingEventProductInfo(
  bookingRecords: EventBookingRecordEmailRow[],
): Promise<GroupedEventProductInfo[]> {
  const grouped = new Map<string, GroupedEventProductInfo>();

  for (const record of bookingRecords) {
    const productName = String(record.product_name ?? '').trim() || 'Product';
    const productClass = String(record.ticket_class_name ?? '').trim() || '-';
    const productType = normalizeProductType(record.product_type) || 'EVENT';
    const screenName = String(record.screen_name ?? '').trim() || '-';
    const eventThumbnailUrl =
      safeBucketUrl(String(record.event_thumbnail_url ?? '').trim()) || null;

    const eventStartValue = record.schedule_start ? new Date(record.schedule_start) : null;

    const eventStartTime =
      eventStartValue && !Number.isNaN(eventStartValue.getTime())
        ? moment(eventStartValue).format('ddd, DD MMM, YYYY hh:mm A')
        : '-';

    const totalPrice = Number(record.total_price ?? 0);
    const ticketCount = Math.max(1, Number(record.quantity ?? 0) || 1);

    const seatName = String(record.seat_name ?? '').trim();
    const seatNumber = String(record.seat_number ?? '').trim();

    const seatLabel =
      seatName && seatNumber
        ? `${seatName}:${seatNumber}`
        : (seatName || seatNumber || '-').trim();

    const groupKey = [productName, eventStartTime, productClass].join('|');
    const existing = grouped.get(groupKey);

    if (existing) {
      if (seatLabel && seatLabel !== '-') {
        existing.seats.push(seatLabel);
      }
      existing.ticket_count += ticketCount;
      existing.total_price += totalPrice;
      continue;
    }

    const entry: GroupedEventProductInfo = {
      product_name: productName,
      product_type: productType,
      screen_name: screenName,
      event_thumbnail_url: eventThumbnailUrl,
      product_class: productClass,
      event_start_time: eventStartTime,
      ticket_count: ticketCount,
      seats: seatLabel && seatLabel !== '-' ? [seatLabel] : [],
      total_price: totalPrice,
    };

    if (record.is_addon_purchased && record.reservation_item_id) {
      const addons = await fetchAddonsByReservationItemId(record.reservation_item_id);
      if (addons.length > 0) entry.addons = addons;
    }

    grouped.set(groupKey, entry);
  }

  return Array.from(grouped.values());
}

export async function groupBookingSingleProductInfo(
  bookingRecords: SingleBookingRecordEmailRow[],
): Promise<GroupedSingleProductInfo[]> {
  const ticketInfoList: GroupedSingleProductInfo[] = [];

  for (const record of bookingRecords) {
    const productName = String(record.product_name ?? '').trim() || 'Product';
    const productClass = String(record.ticket_class_name ?? '').trim() || '-';
    const productType = normalizeProductType(record.product_type) || 'SINGLE';
    const screenName = String(record.screen_name ?? '').trim() || '-';
    const ticketCount = Number(record.quantity ?? 0);

    const eventStartValue = record.schedule_start ? new Date(record.schedule_start) : null;

    const eventStartTime =
      eventStartValue && !Number.isNaN(eventStartValue.getTime())
        ? moment(eventStartValue).format('MMMM DD, h:mmA')
        : '-';

    const doorOpenTime =
      eventStartValue && !Number.isNaN(eventStartValue.getTime())
        ? moment(eventStartValue).subtract(30, 'minutes').format('h:mmA')
        : '-';

    const totalPrice = Number(record.total_price ?? 0);

    const entry: GroupedSingleProductInfo = {
      product_name: productName,
      product_type: productType,
      screen_name: screenName,
      event_thumbnail_url: null,
      product_class: productClass,
      event_start_time: eventStartTime,
      doors_open_time: doorOpenTime,
      ticket_count: ticketCount,
      total_price: totalPrice,
    };

    if (record.is_addon_purchased && record.reservation_item_id) {
      const addons = await fetchAddonsByReservationItemId(record.reservation_item_id);
      if (addons.length > 0) entry.addons = addons;
    }

    ticketInfoList.push(entry);
  }

  return ticketInfoList;
}

export function buildTaxBreakdown(
  bookingRecords: EventBookingRecordEmailRow[],
): Array<{ name: string; nature: string; value: string; amount: string }> {
  const taxMap = new Map<string, { nature: string; value: number; amount: number }>();

  for (const record of bookingRecords) {
    const typeNames = Array.isArray(record.tax_type_names) ? record.tax_type_names : [];
    const natures = Array.isArray(record.tax_natures) ? record.tax_natures : [];
    const values = Array.isArray(record.tax_values) ? record.tax_values : [];
    const amounts = Array.isArray(record.tax_amounts) ? record.tax_amounts : [];

    for (let i = 0; i < typeNames.length; i++) {
      const name = typeNames[i] ?? 'Tax';
      const nature = natures[i] ?? 'PERCENTAGE';
      const value = Number(values[i] ?? 0);
      const amount = Number(amounts[i] ?? 0);

      if (taxMap.has(name)) {
        taxMap.get(name)!.amount += amount;
      } else {
        taxMap.set(name, { nature, value, amount });
      }
    }
  }

  return Array.from(taxMap.entries()).map(([name, { nature, value, amount }]) => ({
    name,
    nature,
    value: value.toFixed(2),
    amount: amount.toFixed(2),
  }));
}