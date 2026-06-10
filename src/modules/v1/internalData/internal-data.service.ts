import { prisma } from '@/config/prisma';
import { AppError } from '@/middleware/errorHandler';
import { product_status, product_type } from '@prisma/client';
import moment from 'moment';

function parsePagination(query: Record<string, unknown>): {
  page: number;
  limit: number;
  skip: number;
} {
  const pageRaw = Number(query['page'] ?? 1);
  const limitRaw = Number(query['limit'] ?? 50);
  const page = Number.isFinite(pageRaw) && pageRaw > 0 ? pageRaw : 1;
  const limit =
    Number.isFinite(limitRaw) && limitRaw > 0 ? Math.min(Math.floor(limitRaw), 500) : 50;
  return { page, limit, skip: (page - 1) * limit };
}

function parseOptionalDateRange(
  query: Record<string, unknown>,
): { start?: Date; end?: Date } | null {
  const startRaw = String(query['start_date'] ?? '').trim();
  const endRaw = String(query['end_date'] ?? '').trim();

  if (!startRaw && !endRaw) {
    return null;
  }

  let start: Date | undefined;
  let end: Date | undefined;

  if (startRaw) {
    const parsedStart = moment(startRaw, moment.ISO_8601, true);
    if (!parsedStart.isValid()) {
      throw new AppError('start_date must be a valid ISO date', 400);
    }
    start = parsedStart.startOf('day').toDate();
  }

  if (endRaw) {
    const parsedEnd = moment(endRaw, moment.ISO_8601, true);
    if (!parsedEnd.isValid()) {
      throw new AppError('end_date must be a valid ISO date', 400);
    }
    end = parsedEnd.endOf('day').toDate();
  }

  if (start && end && end < start) {
    throw new AppError('end_date must be on or after start_date', 400);
  }

  return { start, end };
}

export class InternalDataService {
  async getPublishedEvents(query: Record<string, unknown>) {
    const { page, limit, skip } = parsePagination(query);

    const where = {
      is_deleted: false,
      product_type: product_type.EVENT,
      status: product_status.PUBLISHED,
    };

    const [total, rows] = await Promise.all([
      prisma.product.count({ where }),
      prisma.product.findMany({
        where,
        skip,
        take: limit,
        orderBy: { id: 'desc' },
        select: {
          id: true,
          sku: true,
          name: true,
          status: true,
          short_description: true,
          thumbnail_url: true,
          business_unit_id: true,
          location_id: true,
          sub_location_id: true,
          start_date: true,
          end_date: true,
          created_at: true,
          updated_at: true,
          category: {
            select: { id: true, name: true, slug: true },
          },
          event_series: {
            select: { id: true, name: true, slug: true },
          },
          event_season: {
            select: { id: true, name: true, slug: true },
          },
          screen: {
            select: { id: true, name: true, slug: true },
          },
        },
      }),
    ]);

    return {
      data: rows,
      pagination: {
        page,
        limit,
        total,
        total_pages: Math.ceil(total / limit) || 0,
      },
    };
  }

  async getBookingRecords(query: Record<string, unknown>) {
    const { page, limit, skip } = parsePagination(query);
    const dateRange = parseOptionalDateRange(query);

    const where = {
      is_deleted: false,
      ...(dateRange && {
        booking_date: {
          ...(dateRange.start && { gte: dateRange.start }),
          ...(dateRange.end && { lte: dateRange.end }),
        },
      }),
    };

    const [total, rows] = await Promise.all([
      prisma.booking_record.count({ where }),
      prisma.booking_record.findMany({
        where,
        skip,
        take: limit,
        orderBy: { booking_date: 'desc' },
        select: {
          id: true,
          reservation_id: true,
          order_number: true,
          transaction_id: true,
          customer_id: true,
          customer_name: true,
          customer_email: true,
          customer_phone: true,
          product_id: true,
          product_name: true,
          product_sku: true,
          product_type: true,
          schedule_id: true,
          schedule_start: true,
          schedule_end: true,
          ticket_class_name: true,
          ticket_type_name: true,
          seat_name: true,
          seat_number: true,
          quantity: true,
          unit_price: true,
          total_price: true,
          sub_total: true,
          tax_amount: true,
          discount_amount: true,
          payment_mode_name: true,
          payment_status: true,
          payment_date: true,
          booking_status: true,
          booking_date: true,
          booking_created_at: true,
          currency_code: true,
          sale_channel_name: true,
          external_distributor_name: true,
          ref_transaction_number: true,
          is_redeemed: true,
          redeemed_at: true,
        },
      }),
    ]);

    const transactionIds = [
      ...new Set(
        rows
          .map(row => row.transaction_id)
          .filter((id): id is number => id != null && Number.isFinite(id)),
      ),
    ];

    const transactions =
      transactionIds.length > 0
        ? await prisma.transaction_master.findMany({
            where: { id: { in: transactionIds }, is_deleted: false },
            select: {
              id: true,
              payment_status: true,
              is_refunded: true,
              refunded_amount: true,
              void_datetime: true,
              grand_total: true,
              transaction_number: true,
              payment_date: true,
              reason: true,
              refundTransactions: {
                where: { is_deleted: false, is_active: true },
                select: {
                  id: true,
                  refund_amount: true,
                  reservation_item_id: true,
                  created_at: true,
                },
                orderBy: { created_at: 'desc' },
              },
            },
          })
        : [];

    const transactionById = new Map(transactions.map(txn => [txn.id, txn]));

    const data = rows.map(row => {
      const txn = row.transaction_id ? transactionById.get(row.transaction_id) : undefined;
      return {
        ...row,
        transaction_status: txn?.payment_status ?? row.payment_status ?? null,
        transaction: txn
          ? {
              id: txn.id,
              status: txn.payment_status,
              is_refunded: txn.is_refunded,
              refunded_amount: txn.refunded_amount,
              void_datetime: txn.void_datetime,
              grand_total: txn.grand_total,
              transaction_number: txn.transaction_number,
              payment_date: txn.payment_date,
              reason: txn.reason,
              refunds: txn.refundTransactions,
            }
          : null,
      };
    });

    return {
      data,
      filters: dateRange
        ? {
            start_date: dateRange.start?.toISOString() ?? null,
            end_date: dateRange.end?.toISOString() ?? null,
          }
        : null,
      pagination: {
        page,
        limit,
        total,
        total_pages: Math.ceil(total / limit) || 0,
      },
    };
  }

  async getCustomers(query: Record<string, unknown>) {
    const { page, limit, skip } = parsePagination(query);

    const where = {
      is_deleted: false,
      is_active: true,
    };

    const [total, rows] = await Promise.all([
      prisma.customer.count({ where }),
      prisma.customer.findMany({
        where,
        skip,
        take: limit,
        orderBy: { created_at: 'desc' },
        select: {
          id: true,
          name: true,
          email: true,
          phone: true,
          address: true,
          city: true,
          state: true,
          zip: true,
          country: true,
          nationality: true,
          dateOfBirth: true,
          countryCode: true,
          areaCode: true,
          det_customer_id: true,
          is_active: true,
          created_at: true,
          updated_at: true,
        },
      }),
    ]);

    return {
      data: rows,
      pagination: {
        page,
        limit,
        total,
        total_pages: Math.ceil(total / limit) || 0,
      },
    };
  }
}
