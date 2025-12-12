import { prisma } from '@/config/prisma';
import { GetOffersParams, Offer } from './voucher-promotion.types';
import { AuthenticatedRequest } from '@/middleware/authmiddleware';
import { DayOfWeek } from '@prisma/client';

export class VoucherPromotionService {
  async getOffers(params: GetOffersParams, user: AuthenticatedRequest['user']) {
    const { reservation_id } = params;
    const { organization } = user.data_scope;

    // Get reservation details
    const reservation = await prisma.reservation.findFirst({
      where: {
        id: reservation_id,
        is_deleted: false,
      },
      include: {
        reservation_items: {
          where: {
            is_deleted: false,
          },
          include: {
            schedule: {
              select: {
                date: true,
                days_of_week: true,
              },
            },
            product: {
              select: {
                id: true,
              },
            },
            ticket_class: {
              select: {
                id: true,
              },
            },
            ticket_type: {
              select: {
                id: true,
              },
            },
          },
        },
      },
    });

    if (!reservation) {
      throw new Error('Reservation not found');
    }

    if (!reservation.reservation_items || reservation.reservation_items.length === 0) {
      return { offers: [] };
    }

    // Extract unique values from reservation items
    const reservationDate = reservation.reservation_items[0]?.schedule?.date;
    if (!reservationDate) {
      return { offers: [] };
    }

    // Get day of week from schedule table (days_of_week field)
    // The schedule.days_of_week is a string like "MON", "TUE", etc.
    const scheduleDayOfWeek = reservation.reservation_items[0]?.schedule?.days_of_week;
    if (!scheduleDayOfWeek) {
      return { offers: [] };
    }

    // Convert string to DayOfWeek enum
    const dayOfWeekMap: Record<string, DayOfWeek> = {
      SUN: DayOfWeek.SUN,
      MON: DayOfWeek.MON,
      TUE: DayOfWeek.TUE,
      WED: DayOfWeek.WED,
      THU: DayOfWeek.THU,
      FRI: DayOfWeek.FRI,
      SAT: DayOfWeek.SAT,
    };

    const dayOfWeek = dayOfWeekMap[scheduleDayOfWeek.toUpperCase()];
    if (!dayOfWeek) {
      return { offers: [] };
    }

    // Extract unique product IDs, ticket class IDs, and ticket type IDs
    const productIds = [...new Set(reservation.reservation_items.map(item => item.product_id))];
    const ticketClassIds = [
      ...new Set(reservation.reservation_items.map(item => item.ticket_class_id)),
    ];
    const ticketTypeIds = [
      ...new Set(reservation.reservation_items.map(item => item.ticket_type_id)),
    ];

    // Build voucher query
    // Vouchers must:
    // 1. Be active and not deleted
    // 2. Have valid_from <= reservation_date <= valid_until
    // 3. Match day of week (if valid_days specified)
    // 4. Not be in blackout dates
    // 5. Either:
    //    a. Have applicability rules matching product/ticket_class/ticket_type
    //    b. OR have no applicability rules (applies to all)
    // 6. Also check voucher_products for product matching

    const where: any = {
      is_deleted: false,
      voucher_status: 'ACTIVE',
      valid_from: { lte: reservationDate },
      valid_until: { gte: reservationDate },
      voucherBlackoutDates: {
        none: {
          date: {
            gte: new Date(reservationDate.toDateString()),
            lt: new Date(new Date(reservationDate).setDate(reservationDate.getDate() + 1)),
          },
        },
      },
      OR: [
        // Vouchers with applicability rules matching the reservation
        {
          voucherApplicabilities: {
            some: {
              organization_id: organization,
              OR: [
                { product_id: { in: productIds } },
                { ticket_class_id: { in: ticketClassIds } },
                { ticket_type_id: { in: ticketTypeIds } },
                // Also include vouchers with no specific product/ticket restrictions
                {
                  product_id: null,
                  ticket_class_id: null,
                  ticket_type_id: null,
                },
              ],
            },
          },
        },
        // Vouchers with no applicability rules (applies to all)
        {
          voucherApplicabilities: {
            none: {},
          },
        },
        // Vouchers that match products through voucher_products table
        {
          voucherProducts: {
            some: {
              product_id: { in: productIds },
            },
          },
          voucherApplicabilities: {
            some: {
              organization_id: organization,
            },
          },
        },
      ],
    };

    // Fetch all vouchers matching the criteria
    // We'll filter by valid days in the application layer since Prisma doesn't support
    // "vouchers that either have no valid_days OR have valid_days including the reservation day"

    const vouchers = await prisma.voucher.findMany({
      where,
      include: {
        voucherValueSettings: {
          take: 1,
        },
        voucherValidDays: {
          // Include all valid days for filtering
          select: {
            day: true,
          },
        },
        voucherBlackoutDates: {
          where: {
            date: {
              gte: new Date(reservationDate.toDateString()),
              lt: new Date(new Date(reservationDate).setDate(reservationDate.getDate() + 1)),
            },
          },
        },
        voucherApplicabilities: {
          where: {
            organization_id: organization,
          },
        },
        voucherProducts: {
          where: {
            product_id: { in: productIds },
          },
        },
      },
    });

    // Filter vouchers by valid days
    // Include vouchers that either:
    // 1. Have no valid_days (applies to all days) - only if explicitly no records
    // 2. Have valid_days including the reservation day
    const filteredVouchers = vouchers.filter(voucher => {
      const validDaysRecords = voucher.voucherValidDays || [];

      // If voucher has no valid days records, it applies to all days
      if (validDaysRecords.length === 0) {
        return true;
      }

      // Extract the day enum values from the valid days records
      const validDays = validDaysRecords.map(vd => vd.day);

      // Check if reservation day is in valid days - strict enum comparison
      // Both dayOfWeek and validDays elements are DayOfWeek enum values
      const isDayValid = validDays.includes(dayOfWeek);

      // Only return true if the day matches
      return isDayValid;
    });

    // Transform to Offer format
    const offers: Offer[] = filteredVouchers.map(voucher => {
      const valueSettings = voucher.voucherValueSettings[0];
      return {
        voucher_id: voucher.id,
        code: voucher.code,
        name: voucher.name,
        description: voucher.description,
        voucher_type: voucher.voucher_type,
        voucher_status: voucher.voucher_status,
        discount_amount: valueSettings?.discount_amount?.toString() || null,
        percent: valueSettings?.percent?.toString() || null,
        max_discount_amount: valueSettings?.max_discount_amount?.toString() || null,
        min_transaction_amount: valueSettings?.min_transaction_amount?.toString() || null,
        valid_from: voucher.valid_from,
        valid_until: voucher.valid_until,
        time_start: voucher.time_start,
        time_end: voucher.time_end,
        value_type: valueSettings?.value_type || null,
        is_sponsored: voucher.is_sponsored,
      };
    });

    return { offers };
  }
}
