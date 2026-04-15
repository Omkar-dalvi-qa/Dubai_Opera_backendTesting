import { prisma } from '@/config/prisma';
import {
  BankListItem,
  GetOffersParams,
  GetOffersByBankCardParams,
  Offer,
  ProductApplicability,
  ApplyVoucherPayload,
  ApplyVoucherResponse,
  RemoveVoucherPayload,
  RemoveVoucherResponse,
} from './voucher-promotion.types';
import { AuthenticatedRequest } from '@/middleware/authmiddleware';
import { DayOfWeek, Prisma } from '@prisma/client';

interface VoucherValidationParams {
  voucher: any; // Voucher with all related data (voucherValidDays, voucherBlackoutDates, voucherApplicabilities, voucherProducts, voucherValueSettings, voucherUsageLimit)
  reservationDate: Date;
  dayOfWeek: DayOfWeek | null; // Day of week enum or null
  dayOfWeekString: string | null; // Day of week string (e.g., 'MON') or null
  productIds: number[];
  ticketClassIds: number[];
  ticketTypeIds: number[];
  organizationId: number;
  reservationItems?: any[]; // Optional: full reservation items for more precise matching
  reservationSubTotal?: number; // Optional: reservation subtotal for value settings validation
  reservationId?: number; // Optional: reservation ID for usage limit checks
  customerEmail?: string | null; // Optional: customer email for per-user usage limit checks
  customerPhone?: number | null; // Optional: customer phone for per-user usage limit checks
  prismaClient?: any; // Optional: Prisma client/transaction for database queries
}

export class VoucherPromotionService {
  async listBanks(): Promise<BankListItem[]> {
    return prisma.bank.findMany({
      where: {
        is_deleted: false,
        is_active: true,
      },
      select: {
        id: true,
        name: true,
      },
      orderBy: { name: 'asc' },
    });
  }

  /**
   * Active BANK_OFFER vouchers for the user's organization that are linked to the given bank,
   * pass calendar / day / blackout / time rules, and whose BIN configuration matches the card
   * (same rules as apply voucher: if no BIN ranges are configured for that bank link, any card matches).
   */
  async getOffersByBankAndCard(
    params: GetOffersByBankCardParams,
    user: AuthenticatedRequest['user'],
  ): Promise<{ bank_offers: Offer[]; other_offers: Offer[] }> {
    await this.cleanupExpiredLocks(prisma);

    const { bank_id, card_first6, card_last4 } = params;
    const { organization } = user.data_scope;

    const bank = await prisma.bank.findFirst({
      where: { id: bank_id, is_deleted: false },
      select: { id: true },
    });
    if (!bank) {
      throw new Error('Bank was not found');
    }

    // console.log("bank======>", bank);

    // const card_number = `${card_first6}xxxx${card_last4}`;

    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const where: any = {
      is_deleted: false,
      voucher_status: 'ACTIVE',
      voucher_type: 'BANK_OFFER',
      valid_until: { gte: today },
      OR: [
        {
          voucherApplicabilities: {
            some: {
              organization_id: organization,
            },
          },
        },
        {
          voucherApplicabilities: {
            none: {},
          },
        },
      ],
      voucherBankOffers: {
        some: { bank_id },
      },
    };

    const vouchers = await prisma.voucher.findMany({
      where,
      include: {
        voucherValueSettings: {
          take: 1,
        },
        voucherValidDays: {
          select: {
            day: true,
          },
        },
        voucherBlackoutDates: {
          select: {
            date: true,
          },
        },
        voucherApplicabilities: {
          where: {
            organization_id: organization,
          },
          include: {
            product: {
              select: {
                id: true,
                name: true,
              },
            },
            ticket_class: {
              select: {
                id: true,
                name: true,
              },
            },
            ticket_type: {
              select: {
                id: true,
                name: true,
              },
            },
          },
        },
        voucherBankOffers: {
          include: {
            bin_ranges: {
              where: {
                is_active: true,
                is_deleted: false,
              },
              include: {
                bin_range: true,
              },
            },
          },
        },
      },
    });

    console.log("vouchers======>", vouchers);

    const now = new Date();
    const dayString = now
      .toLocaleDateString('en-US', { weekday: 'short' })
      .toUpperCase();
    const dayOfWeekMap: Record<string, DayOfWeek> = {
      SUN: DayOfWeek.SUN,
      MON: DayOfWeek.MON,
      TUE: DayOfWeek.TUE,
      WED: DayOfWeek.WED,
      THU: DayOfWeek.THU,
      FRI: DayOfWeek.FRI,
      SAT: DayOfWeek.SAT,
    };
    const dayOfWeek = dayOfWeekMap[dayString] ?? null;
    const currentDay = this.getCurrentDayOfWeek();

    const offers: Offer[] = [];

    for (const voucher of vouchers) {
      if (!this.voucherEligibleForBankCardCatalog(voucher, now, dayOfWeek)) {
        console.log("voucher not eligible======>", voucher);
        continue;
      }
      console.log("voucher======>");
      const bankRowsForRequestedBank = (voucher.voucherBankOffers || []).filter(
        (o: any) => Number(o.bank_id) === bank_id,
      );
      if (!this.cardMatchesBankBinsForBankOffer(card_first6,card_last4, bankRowsForRequestedBank)) {
        console.log("voucher not valid bank bins======>", voucher);
        continue;
      }
      console.log("voucher valid======>", voucher);
      offers.push(this.mapVoucherToOfferShape(voucher, currentDay));
    }

    return this.groupOffersByType(offers);
  }

  private isSameUTCDate(a: Date, b: Date): boolean {
    return (
      a.getUTCFullYear() === b.getUTCFullYear() &&
      a.getUTCMonth() === b.getUTCMonth() &&
      a.getUTCDate() === b.getUTCDate()
    );
  }

  /** Date, blackout, valid weekday, time-of-day, and non–product-scoped applicability for catalog-style lookup. */
  private voucherEligibleForBankCardCatalog(
    voucher: any,
    at: Date,
    dayOfWeek: DayOfWeek | null,
  ): boolean {
    if (
      !this.isSameUTCDate(voucher.valid_from, at) &&
      voucher.valid_from > at
    ) {
      console.log("voucher not valid from======>", voucher);
      return false;
    }
    if (
      !this.isSameUTCDate(voucher.valid_until, at) &&
      voucher.valid_until < at
    ) {
      console.log("voucher not valid until======>", voucher);
      return false;
    }

    const isBlackoutDate = (voucher.voucherBlackoutDates || []).some((blackout: any) =>
      this.isSameUTCDate(blackout.date, at),
    );
    if (isBlackoutDate) {
      console.log("voucher is blackout date======>", voucher);
      return false;
    }

    const validDaysRecords = voucher.voucherValidDays || [];
    if (validDaysRecords.length > 0 && dayOfWeek) {
      const validDays = validDaysRecords.map((vd: any) => vd.day);
      if (!validDays.includes(dayOfWeek)) {
        console.log("voucher not valid day of week======>", voucher);
        return false;
      }
    }

    if (voucher.time_start && voucher.time_end) {
      const timeStart = new Date(voucher.time_start);
      const timeEnd = new Date(voucher.time_end);
      const todayStart = new Date(at);
      todayStart.setHours(
        timeStart.getHours(),
        timeStart.getMinutes(),
        timeStart.getSeconds(),
        0,
      );
      const todayEnd = new Date(at);
      todayEnd.setHours(
        timeEnd.getHours(),
        timeEnd.getMinutes(),
        timeEnd.getSeconds(),
        0,
      );
      if (at < todayStart || at > todayEnd) {
        console.log("voucher not valid time of day======>", voucher);
        return false;
      }
    }

    return true;
  }

  /** Aligns with applyVoucher BIN logic for the given bank's voucher_bank_offer rows. */
  private cardMatchesBankBinsForBankOffer(
    card_first6: string,
    card_last4: string,
    voucherBankOffers: any[],
  ): boolean {
    const activeBankOffers = voucherBankOffers.map((offer: any) => ({
      ...offer,
      bin_ranges: (offer.bin_ranges || []).filter(
        (br: any) =>
          br.is_active &&
          !br.is_deleted &&
          br.bin_range &&
          br.bin_range.is_active &&
          !br.bin_range.is_deleted,
      ),
    }));

    const hasAnyBINRanges = activeBankOffers.some(
      (offer: any) => offer.bin_ranges && offer.bin_ranges.length > 0,
    );

    console.log("hasAnyBINRanges======>", hasAnyBINRanges);

    if (!hasAnyBINRanges) {
      return true;
    }

    return this.validateCardBIN(card_first6, card_last4, activeBankOffers);
  }

  /** Same Offer DTO as getOffers (reservation_id 0) mapping. */
  private mapVoucherToOfferShape(voucher: any, currentDay: string): Offer {
    const valueSettings = voucher.voucherValueSettings[0];

    const applicability: ProductApplicability[] = (voucher.voucherApplicabilities || []).map(
      (app: any) => ({
        product_id: app.product_id,
        product_name: app.product?.name || null,
        ticket_class_id: app.ticket_class_id,
        ticket_class_name: app.ticket_class?.name || null,
        ticket_type_id: app.ticket_type_id,
        ticket_type_name: app.ticket_type?.name || null,
        business_unit_id: app.business_unit_id,
        sale_channel_type_id: app.sale_channel_type_id,
      }),
    );

    const validDays = (voucher.voucherValidDays || []).map((vd: any) =>
      this.dayOfWeekToString(vd.day),
    );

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
      applicability: applicability,
      valid_days: validDays,
      current_day: currentDay,
      bank_ids: this.collectVoucherBankIds(voucher),
    };
  }

  // Helper function to get current day of week
  private getCurrentDayOfWeek(): string {
    const dayMap: Record<number, string> = {
      0: 'SUN',
      1: 'MON',
      2: 'TUE',
      3: 'WED',
      4: 'THU',
      5: 'FRI',
      6: 'SAT',
    };
    const today = new Date();
    const dayIndex = today.getDay();
    return dayMap[dayIndex] || 'SUN';
  }

  // Helper function to convert DayOfWeek enum to string
  private dayOfWeekToString(day: DayOfWeek): string {
    return day.toString();
  }

  private collectVoucherBankIds(voucher: any): number[] {
    const rows = voucher.voucherBankOffers as { bank_id: number }[] | undefined;
    if (!rows?.length) return [];
    return [...new Set(rows.map(r => Number(r.bank_id)))];
  }

  private async cleanupExpiredLocks(tx: any) {
    const expiryMinutes = 15;

    const expiryTime = new Date(Date.now() - expiryMinutes * 60 * 1000);

    await tx.offers_log.updateMany({
      where: {
        booking_status: 'LOCKED',
        created_at: { lt: expiryTime },
        is_deleted: false,
      },
      data: {
        booking_status: 'EXPIRED',
      },
    });
  }

  private async validateVoucherForReservation(params: VoucherValidationParams): Promise<void> {
    const {
      voucher,
      reservationDate,
      dayOfWeek,
      dayOfWeekString,
      productIds,
      ticketClassIds,
      ticketTypeIds,
      organizationId,
      reservationItems,
      reservationSubTotal,
      reservationId,
      customerEmail,
      customerPhone,
      prismaClient,
    } = params;

    // 1. Check voucher status
    if (voucher.is_deleted) {
      throw new Error('This voucher was deleted');
    }

    if (voucher.voucher_status !== 'ACTIVE') {
      throw new Error(`This voucher is not active. Current status: ${voucher.voucher_status}`);
    }

    function isSameUTCDate(a: Date, b: Date): boolean {
      return (
        a.getUTCFullYear() === b.getUTCFullYear() &&
        a.getUTCMonth() === b.getUTCMonth() &&
        a.getUTCDate() === b.getUTCDate()
      );
    }



    // 2. Check date validity
    const reservationDateUTC = reservationDate;

    if (
      isSameUTCDate(voucher.valid_from, reservationDateUTC) === false &&
      voucher.valid_from > reservationDateUTC
    ) {
      throw new Error(
        `This voucher is not valid yet. Valid from: ${voucher.valid_from.toISOString()}`
      );
    }

    if (
      isSameUTCDate(voucher.valid_until, reservationDateUTC) === false &&
      voucher.valid_until < reservationDateUTC
    ) {
      throw new Error(
        `This voucher has expired. Valid until: ${voucher.valid_until.toISOString()}`
      );
    }

    // 3. Check blackout dates

    const isBlackoutDate = (voucher.voucherBlackoutDates || []).some(
      (blackout: any) => isSameUTCDate(blackout.date, reservationDate)
    );

    console.log("isblackoutDate: ", isBlackoutDate);

    if (isBlackoutDate) {
      throw new Error('This voucher is not valid on this date (blackout date)');
    }

    // 4. Check valid days (day of week)
    const validDaysRecords = voucher.voucherValidDays || [];
    if (validDaysRecords.length > 0 && dayOfWeek) {
      const validDays = validDaysRecords.map((vd: any) => vd.day);
      if (!validDays.includes(dayOfWeek)) {
        const validDaysString = validDays
          .map((d: DayOfWeek) => this.dayOfWeekToString(d))
          .join(', ');
        throw new Error(
          `Voucher is not valid on ${dayOfWeekString || 'this day'}. Valid days: ${validDaysString}`,
        );
      }
    }

    // 5. Check applicability rules
    const applicabilities = voucher.voucherApplicabilities || [];

    // If voucher has no applicability rules, it applies to all (skip this check)
    if (applicabilities.length > 0) {
      // Check if any applicability rule matches the organization
      const orgApplicabilities = applicabilities.filter(
        (app: any) => app.organization_id === organizationId,
      );

      if (orgApplicabilities.length === 0) {
        throw new Error('This voucher is not applicable for this organization');
      }

      // Check if any applicability rule matches the reservation details
      // An applicability rule matches if ALL specified fields match the reservation
      const matchingApplicability = orgApplicabilities.find((app: any) => {
        // If all restrictions are null, it applies to all products/tickets
        if (
          app.product_id === null &&
          app.ticket_class_id === null &&
          app.ticket_type_id === null
        ) {
          return true;
        }

        // If we have reservation items, check for exact matches (all fields in same item)
        if (reservationItems && reservationItems.length > 0) {
          // Check if any reservation item matches ALL specified fields
          const hasMatchingItem = reservationItems.some((item: any) => {
            let productMatches = true;
            let ticketClassMatches = true;
            let ticketTypeMatches = true;

            // Check product match - if specified, must match this item
            if (app.product_id !== null) {
              productMatches = item.product_id === app.product_id;
            }

            // Check ticket class match - if specified, must match this item
            if (app.ticket_class_id !== null) {
              ticketClassMatches = item.ticket_class_id === app.ticket_class_id;
            }

            // Check ticket type match - if specified, must match this item
            if (app.ticket_type_id !== null) {
              ticketTypeMatches = item.ticket_type_id === app.ticket_type_id;
            }

            // All specified fields must match this item
            return productMatches && ticketClassMatches && ticketTypeMatches;
          });

          if (hasMatchingItem) {
            return true;
          }
        }

        // Fallback: Check if ALL specified fields exist in reservation (separate items)
        // This is less strict but still requires all specified fields to be present
        let productMatches = true;
        let ticketClassMatches = true;
        let ticketTypeMatches = true;

        // Check product match - if specified, must be in reservation
        if (app.product_id !== null) {
          productMatches = productIds.includes(app.product_id);
        }

        // Check ticket class match - if specified, must be in reservation
        if (app.ticket_class_id !== null) {
          ticketClassMatches = ticketClassIds.includes(app.ticket_class_id);
        }

        // Check ticket type match - if specified, must be in reservation
        if (app.ticket_type_id !== null) {
          ticketTypeMatches = ticketTypeIds.includes(app.ticket_type_id);
        }

        // All specified fields must match
        return productMatches && ticketClassMatches && ticketTypeMatches;
      });

      if (!matchingApplicability) {
        throw new Error(
          'This voucher is not applicable for the selected products, ticket classes, or ticket types',
        );
      }
    }

    // 6. Check time validity (if time_start and time_end are set)
    if (voucher.time_start && voucher.time_end) {
      const now = new Date();
      const timeStart = new Date(voucher.time_start);
      const timeEnd = new Date(voucher.time_end);

      // Set the date part to today for comparison
      const todayStart = new Date(now);
      todayStart.setHours(timeStart.getHours(), timeStart.getMinutes(), timeStart.getSeconds(), 0);

      const todayEnd = new Date(now);
      todayEnd.setHours(timeEnd.getHours(), timeEnd.getMinutes(), timeEnd.getSeconds(), 0);

      if (now < todayStart || now > todayEnd) {
        throw new Error(
          `This voucher is only valid between ${timeStart.toLocaleTimeString()} and ${timeEnd.toLocaleTimeString()}`,
        );
      }
    }

    // 7. Check value settings
    const valueSettings = voucher.voucherValueSettings?.[0];
    if (!valueSettings) {
      throw new Error('Voucher value settings were not found');
    }

    // Validate min transaction amount if reservation subtotal is provided
    if (reservationSubTotal !== undefined && valueSettings.min_transaction_amount) {
      const minTransactionAmount = Number(valueSettings.min_transaction_amount);
      if (reservationSubTotal < minTransactionAmount) {
        throw new Error(
          `Minimum transaction amount of ${minTransactionAmount} is required for this voucher`,
        );
      }
    }

    // 8. Check usage limits (if prisma client and reservation info are provided)
    if (prismaClient && reservationId !== undefined) {
      const usageLimit = voucher.voucherUsageLimit?.[0];
      if (usageLimit) {
        // Check total redemptions
        if (usageLimit.max_redemptions !== null && usageLimit.max_redemptions !== undefined) {
          const totalRedemptions = await prismaClient.offers_log.count({
            where: {
              voucher_id: voucher.id,
              booking_status: 'COMPLETED',
              is_deleted: false,
            },
          });

          if (totalRedemptions >= usageLimit.max_redemptions) {
            throw new Error(
              `Voucher has reached maximum redemptions limit (${usageLimit.max_redemptions})`,
            );
          }
        }

        // Check per-user redemptions (if customer email or phone is provided)
        if (
          usageLimit.max_redemptions_per_user !== null &&
          usageLimit.max_redemptions_per_user !== undefined &&
          (customerEmail || customerPhone)
        ) {
          const userRedemptionsWhere: any = {
            voucher_id: voucher.id,
            booking_status: 'COMPLETED',
            is_deleted: false,
          };

          // Match by email or phone
          if (customerEmail) {
            userRedemptionsWhere.email = customerEmail;
          } else if (customerPhone) {
            userRedemptionsWhere.phone = customerPhone;
          }

          const userRedemptions = await prismaClient.offers_log.count({
            where: userRedemptionsWhere,
          });

          if (userRedemptions >= usageLimit.max_redemptions_per_user) {
            throw new Error(
              `You have reached the maximum redemptions per user limit (${usageLimit.max_redemptions_per_user}) for this voucher`,
            );
          }
        }

        // Check per-day redemptions
        if (
          usageLimit.max_redemptions_per_day !== null &&
          usageLimit.max_redemptions_per_day !== undefined
        ) {
          const todayStart = new Date(reservationDate);
          todayStart.setHours(0, 0, 0, 0);
          const todayEnd = new Date(reservationDate);
          todayEnd.setHours(23, 59, 59, 999);

          const dayRedemptions = await prismaClient.offers_log.count({
            where: {
              voucher_id: voucher.id,
              booking_status: 'COMPLETED',
              is_deleted: false,
              created_at: {
                gte: todayStart,
                lte: todayEnd,
              },
            },
          });

          if (dayRedemptions >= usageLimit.max_redemptions_per_day) {
            throw new Error(
              `Voucher has reached maximum redemptions per day limit (${usageLimit.max_redemptions_per_day})`,
            );
          }
        }

        // Check per-week redemptions
        if (
          usageLimit.max_redemptions_per_week !== null &&
          usageLimit.max_redemptions_per_week !== undefined
        ) {
          const weekStart = new Date(reservationDate);
          weekStart.setDate(weekStart.getDate() - weekStart.getDay()); // Start of week (Sunday)
          weekStart.setHours(0, 0, 0, 0);
          const weekEnd = new Date(weekStart);
          weekEnd.setDate(weekEnd.getDate() + 6);
          weekEnd.setHours(23, 59, 59, 999);

          const weekRedemptions = await prismaClient.offers_log.count({
            where: {
              voucher_id: voucher.id,
              booking_status: 'COMPLETED',
              is_deleted: false,
              created_at: {
                gte: weekStart,
                lte: weekEnd,
              },
            },
          });

          if (weekRedemptions >= usageLimit.max_redemptions_per_week) {
            throw new Error(
              `Voucher has reached maximum redemptions per week limit (${usageLimit.max_redemptions_per_week})`,
            );
          }
        }

        // Check per-month redemptions
        if (
          usageLimit.max_redemptions_per_month !== null &&
          usageLimit.max_redemptions_per_month !== undefined
        ) {
          const monthStart = new Date(reservationDate.getFullYear(), reservationDate.getMonth(), 1);
          monthStart.setHours(0, 0, 0, 0);
          const monthEnd = new Date(
            reservationDate.getFullYear(),
            reservationDate.getMonth() + 1,
            0,
          );
          monthEnd.setHours(23, 59, 59, 999);

          const monthRedemptions = await prismaClient.offers_log.count({
            where: {
              voucher_id: voucher.id,
              booking_status: 'COMPLETED',
              is_deleted: false,
              created_at: {
                gte: monthStart,
                lte: monthEnd,
              },
            },
          });

          if (monthRedemptions >= usageLimit.max_redemptions_per_month) {
            throw new Error(
              `Voucher has reached maximum redemptions per month limit (${usageLimit.max_redemptions_per_month})`,
            );
          }
        }

        // Check per-year redemptions
        if (
          usageLimit.max_redemptions_per_year !== null &&
          usageLimit.max_redemptions_per_year !== undefined
        ) {
          const yearStart = new Date(reservationDate.getFullYear(), 0, 1);
          yearStart.setHours(0, 0, 0, 0);
          const yearEnd = new Date(reservationDate.getFullYear(), 11, 31);
          yearEnd.setHours(23, 59, 59, 999);

          const yearRedemptions = await prismaClient.offers_log.count({
            where: {
              voucher_id: voucher.id,
              booking_status: 'COMPLETED',
              is_deleted: false,
              created_at: {
                gte: yearStart,
                lte: yearEnd,
              },
            },
          });

          if (yearRedemptions >= usageLimit.max_redemptions_per_year) {
            throw new Error(
              `Voucher has reached maximum redemptions per year limit (${usageLimit.max_redemptions_per_year})`,
            );
          }
        }

        // Check min amount per redemption
        if (
          reservationSubTotal !== undefined &&
          usageLimit.min_amount_per_redemption !== null &&
          usageLimit.min_amount_per_redemption !== undefined
        ) {
          const minAmount = Number(usageLimit.min_amount_per_redemption);
          if (reservationSubTotal < minAmount) {
            throw new Error(
              `Minimum amount of ${minAmount} per redemption is required for this voucher`,
            );
          }
        }

        // Check min tickets per redemption
        if (
          reservationItems &&
          usageLimit.min_tickets_per_redemption !== null &&
          usageLimit.min_tickets_per_redemption !== undefined
        ) {
          const totalTickets = reservationItems.reduce(
            (sum, item) => sum + (item.quantity || 0),
            0,
          );
          if (totalTickets < usageLimit.min_tickets_per_redemption) {
            throw new Error(
              `Minimum ${usageLimit.min_tickets_per_redemption} ticket(s) per redemption is required for this voucher`,
            );
          }
        }

        // Check combinable_with_offers
        if (!usageLimit.combinable_with_offers) {
          const existingOffers = await prismaClient.offers_log.findFirst({
            where: {
              reservation_id: reservationId,
              booking_status: {
                in: ['LOCKED', 'APPLIED', 'COMPLETED'],
              },
              is_deleted: false,
              voucher_id: {
                not: voucher.id, // Exclude current voucher
              },
            },
          });

          if (existingOffers) {
            throw new Error('This voucher cannot be combined with other offers');
          }
        }
      }
    }
  }

  async getOffers(params: GetOffersParams, user: AuthenticatedRequest['user']) {

    await this.cleanupExpiredLocks(prisma);

    const { reservation_id } = params;
    const { organization } = user.data_scope;

    // If reservation_id is 0, return all active offers for today and future
    if (reservation_id === 0) {
      const today = new Date();
      today.setHours(0, 0, 0, 0); // Start of today
      const currentDay = this.getCurrentDayOfWeek();

      const where: any = {
        is_deleted: false,
        voucher_status: 'ACTIVE',
        valid_until: { gte: today }, // Valid until is today or future
        OR: [
          // Vouchers with applicability rules for this organization
          {
            voucherApplicabilities: {
              some: {
                organization_id: organization,
              },
            },
          },
          // Vouchers with no applicability rules (applies to all)
          {
            voucherApplicabilities: {
              none: {},
            },
          },
        ],
      };

      const vouchers = await prisma.voucher.findMany({
        where,
        include: {
          voucherValueSettings: {
            take: 1,
          },
          voucherValidDays: {
            select: {
              day: true,
            },
          },
          voucherApplicabilities: {
            where: {
              organization_id: organization,
            },
            include: {
              product: {
                select: {
                  id: true,
                  name: true,
                },
              },
              ticket_class: {
                select: {
                  id: true,
                  name: true,
                },
              },
              ticket_type: {
                select: {
                  id: true,
                  name: true,
                },
              },
            },
          },
          voucherBankOffers: {
            select: {
              bank_id: true,
            },
          },
        },
      });

      // Transform to Offer format (no day filtering needed for reservation_id = 0)
      const offers: Offer[] = vouchers.map(voucher => {
        const valueSettings = voucher.voucherValueSettings[0];

        // Transform applicability rules
        const applicability: ProductApplicability[] = (voucher.voucherApplicabilities || []).map(
          (app: any) => ({
            product_id: app.product_id,
            product_name: app.product?.name || null,
            ticket_class_id: app.ticket_class_id,
            ticket_class_name: app.ticket_class?.name || null,
            ticket_type_id: app.ticket_type_id,
            ticket_type_name: app.ticket_type?.name || null,
            business_unit_id: app.business_unit_id,
            sale_channel_type_id: app.sale_channel_type_id,
          }),
        );

        // Get valid days
        const validDays = (voucher.voucherValidDays || []).map(vd =>
          this.dayOfWeekToString(vd.day),
        );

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
          applicability: applicability,
          valid_days: validDays,
          current_day: currentDay,
          bank_ids: this.collectVoucherBankIds(voucher),
        };
      });

      // Group offers by voucher_type
      const groupedOffers = this.groupOffersByType(offers);
      return groupedOffers;
    }

    // Get reservation details for non-zero reservation_id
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
                business_unit_id: true,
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
      throw new Error('Reservation was not found');
    }

    // console.log("reservation: ", JSON.stringify(reservation, null, 2));
    if (!reservation.reservation_items || reservation.reservation_items.length === 0) {
      return this.groupOffersByType([]);
    }

    // --------------------
    // BUSINESS UNIT VALIDATION (STRICT)
    // --------------------

    // Collect unique product business unit IDs
    const productBusinessUnitIds = [
      ...new Set(
        reservation.reservation_items.map(item => {
          if (!item.product?.business_unit_id) {
            throw new Error('This product is not mapped to any business unit');
          }
          return item.product.business_unit_id;
        })
      ),
    ];

    // If reservation has mixed business units → DO NOT FETCH ANY OFFER
    if (productBusinessUnitIds.length !== 1) {
      return this.groupOffersByType([]);
    }

    const reservationBusinessUnitId = productBusinessUnitIds[0];


    // Extract unique values from reservation items
    const reservationDate = reservation.created_at;
    if (!reservationDate) {
      // Return empty grouped offers
      return this.groupOffersByType([]);
    }

    // Get day of week from schedule table (days_of_week field)
    // The schedule.days_of_week is a string like "MON", "TUE", etc.
    // Get day string like "MON", "TUE"
    const dayString = reservationDate
      .toLocaleDateString('en-US', { weekday: 'short' })
      .toUpperCase(); // e.g. "MON"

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

    const dayOfWeek = dayOfWeekMap[dayString];
    if (!dayOfWeek) {
      // Return empty grouped offers
      return this.groupOffersByType([]);
    }

    if (!dayOfWeek) {
      // Return empty grouped offers
      return this.groupOffersByType([]);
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

    // Build initial query to fetch candidate vouchers
    // We'll do comprehensive validation later to ensure ALL conditions are met
    const where: any = {
      is_deleted: false,
      voucher_status: 'ACTIVE',
      valid_from: { lte: reservationDate },
      valid_until: { gte: reservationDate },
      business_unit_id: reservationBusinessUnitId,
      // Include vouchers that might be applicable (we'll validate all conditions later)
      OR: [
        // Vouchers with applicability rules for this organization
        {
          voucherApplicabilities: {
            some: {
              organization_id: organization,
            },
          },
        },
        // Vouchers with no applicability rules (applies to all)
        {
          voucherApplicabilities: {
            none: {},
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
          select: {
            day: true,
          },
        },
        voucherBlackoutDates: {
          select: {
            date: true,
          }
        },
        voucherApplicabilities: {
          where: {
            organization_id: organization,
          },
          include: {
            product: {
              select: {
                id: true,
                name: true,
              },
            },
            ticket_class: {
              select: {
                id: true,
                name: true,
              },
            },
            ticket_type: {
              select: {
                id: true,
                name: true,
              },
            },
          },
        },
        voucherBankOffers: {
          select: {
            bank_id: true,
          },
        },
      },
    });

    // Filter vouchers using comprehensive validation
    // This ensures ALL conditions are met, not just any one condition
    const filteredVouchers = await Promise.all(
      vouchers.map(async voucher => {
        try {
          // Use the validation helper to check ALL conditions
          // Note: For getOffers, we skip usage limit checks as we don't have reservation subtotal/user info
          await this.validateVoucherForReservation({
            voucher,
            reservationDate,
            dayOfWeek,
            dayOfWeekString: dayOfWeek.toUpperCase(),
            productIds,
            ticketClassIds,
            ticketTypeIds,
            organizationId: organization,
            reservationItems: reservation.reservation_items,
          });
          // If validation passes (no error thrown), include this voucher
          return voucher;
        } catch (error) {
          // If validation fails, exclude this voucher
          return null;
        }
      }),
    );

    // Filter out null values
    const validVouchers = filteredVouchers.filter((v): v is any => v !== null);

    // Transform to Offer format
    const offers: Offer[] = validVouchers.map(voucher => {
      const valueSettings = voucher.voucherValueSettings[0];

      // Transform applicability rules
      const applicability: ProductApplicability[] = (voucher.voucherApplicabilities || []).map(
        (app: any) => ({
          product_id: app.product_id,
          product_name: app.product?.name || null,
          ticket_class_id: app.ticket_class_id,
          ticket_class_name: app.ticket_class?.name || null,
          ticket_type_id: app.ticket_type_id,
          ticket_type_name: app.ticket_type?.name || null,
          business_unit_id: app.business_unit_id,
          sale_channel_type_id: app.sale_channel_type_id,
        }),
      );

      // Get valid days
      const validDays = (voucher.voucherValidDays || []).map((vd: any) =>
        this.dayOfWeekToString(vd.day),
      );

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
        applicability: applicability,
        valid_days: validDays,
        current_day: dayOfWeek.toUpperCase(),
        bank_ids: this.collectVoucherBankIds(voucher),
      };
    });

    // Group offers by voucher_type
    const groupedOffers = this.groupOffersByType(offers);
    return groupedOffers;
  }

  private groupOffersByType(offers: Offer[]): { bank_offers: Offer[]; other_offers: Offer[] } {
    const bankOffers: Offer[] = [];
    const otherOffers: Offer[] = [];

    // Group offers into bank_offers and other_offers
    offers.forEach(offer => {
      if (offer.voucher_type === 'BANK_OFFER') {
        bankOffers.push(offer);
      } else {
        otherOffers.push(offer);
      }
    });

    return {
      bank_offers: bankOffers,
      other_offers: otherOffers,
    };
  }

  private validateCardBIN(card_first6: string, card_last4: string, voucherBankOffers: any[]): boolean {



    console.log("card_first6======>", card_first6);
    console.log("card_last4======>", card_last4);
    console.log("voucherBankOffers======>", JSON.stringify(voucherBankOffers, null, 2));



    // Check if card BIN matches any BIN range in any bank offer
    for (const bankOffer of voucherBankOffers) {
      if (!bankOffer.bin_ranges || bankOffer.bin_ranges.length === 0) {
        // If no BIN ranges specified, accept all cards for this bank offer
        continue;
      }

      for (const binRangeRelation of bankOffer.bin_ranges) {
        if (!binRangeRelation.is_active || binRangeRelation.is_deleted) {
          continue;
        }

        const binRange = binRangeRelation.bin_range;
        if (!binRange || !binRange.is_active || binRange.is_deleted) {
          continue;
        }

        const binStart = binRange.bin_start;
        if (!binStart) {
          continue;
        }

        const binEnd = binRange.bin_end || null;

        // If no end range, check if BIN starts with bin_start
        if (!binEnd) {
          console.log("binEnd not found======>");

          if(card_first6 === binStart) {
            return true;
          }
          return false;
        } else {
          if(card_first6 === binStart && card_last4 === binEnd) {
            return true;
          }
        }
      }
    }

    console.log("no matching BIN found======>");
    return false;
  }

  async applyVoucher(params: ApplyVoucherPayload, user: AuthenticatedRequest['user']): Promise<ApplyVoucherResponse> {
    const { reservation_id, voucher_id, voucher_code, card_number } = params;
    const { organization } = user.data_scope;

    if (!voucher_id && !voucher_code) {
      throw new Error('Either voucher_id or voucher_code is required');
    }

    return await prisma.$transaction(async tx => {

      await this.cleanupExpiredLocks(tx);

      // Check if a voucher is already applied to this reservation
      const existingOffer = await tx.offers_log.findFirst({
        where: {
          reservation_id,
          booking_status: { in: ['LOCKED', 'APPLIED'] },
          is_deleted: false,
        },
      });

      if (existingOffer) {
        throw new Error('A voucher has already been applied to this reservation');
      }

      // Get reservation with items
      const reservation = await tx.reservation.findFirst({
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
                  business_unit_id: true,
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
        throw new Error('Reservation was not found');
      }

      if (!reservation.reservation_items || reservation.reservation_items.length === 0) {
        throw new Error('This reservation has no items');
      }



      // Extract reservation details for validation
      const reservationDate = reservation.created_at;
      if (!reservationDate) {
        throw new Error('Reservation date was not found');
      }

      // Get day string like "MON", "TUE"
      const dayString = reservationDate
        .toLocaleDateString('en-US', { weekday: 'short' })
        .toUpperCase(); // e.g. "MON"

      // Map to enum
      const dayOfWeekMap: Record<string, DayOfWeek> = {
        SUN: DayOfWeek.SUN,
        MON: DayOfWeek.MON,
        TUE: DayOfWeek.TUE,
        WED: DayOfWeek.WED,
        THU: DayOfWeek.THU,
        FRI: DayOfWeek.FRI,
        SAT: DayOfWeek.SAT,
      };

      const dayOfWeek = dayOfWeekMap[dayString];

      if (!dayOfWeek) {
        throw new Error('Invalid reservation day');
      }

      const productIds = [...new Set(reservation.reservation_items.map(item => item.product_id))];
      const ticketClassIds = [
        ...new Set(reservation.reservation_items.map(item => item.ticket_class_id)),
      ];
      const ticketTypeIds = [
        ...new Set(reservation.reservation_items.map(item => item.ticket_type_id)),
      ];

      // Get product_id from reservation items (use first product if single, null if multiple different products)
      const productIdForLog = productIds.length === 1 ? productIds[0] : null;

      // Build voucher query - support both voucher_id and voucher_code
      const voucherWhere: any = {
        is_deleted: false,
        voucher_status: 'ACTIVE',
      };

      if (voucher_id) {
        voucherWhere.id = voucher_id;
      } else if (voucher_code) {
        voucherWhere.code = voucher_code;
      }

      // Get voucher with all necessary relations for validation
      const voucher = await tx.voucher.findFirst({
        where: voucherWhere,
        include: {
          voucherValueSettings: {
            take: 1,
          },
          voucherValidDays: true,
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
          voucherUsageLimit: {
            take: 1,
          },
          voucherBankOffers: {
            include: {
              bin_ranges: {
                where: {
                  is_active: true,
                  is_deleted: false,
                },
                include: {
                  bin_range: true,
                },
              },
            },
          },
        },
      });

      if (!voucher) {
        throw new Error('Voucher was not found or is not active');
      }

      // --------------------
      // BUSINESS UNIT VALIDATION
      // --------------------

      // Voucher must have business_unit_id
      if (!voucher.business_unit_id) {
        throw new Error('This voucher is not mapped to any business unit');
      }

      // Collect unique product business unit IDs
      const productBusinessUnitIds = [
        ...new Set(
          reservation.reservation_items
            .map(item => item.product?.business_unit_id)
            .filter(Boolean)
        ),
      ];

      // If products belong to multiple BUs → reject
      if (productBusinessUnitIds.length !== 1) {
        throw new Error('Reservation contains products from multiple business units');
      }

      // Compare voucher BU with product BU
      if (voucher.business_unit_id !== productBusinessUnitIds[0]) {
        throw new Error('This voucher is not applicable for this product business unit');
      }

      const userMatch: any[] = [];
      if (reservation.email) userMatch.push({ email: reservation.email });
      if (reservation.phone) userMatch.push({ phone: reservation.phone });

      if (userMatch.length > 0) {
        const activeUserLock = await tx.offers_log.findFirst({
          where: {
            voucher_id: voucher.id,
            booking_status: { in: ['LOCKED', 'APPLIED', 'COMPLETED'] },
            is_deleted: false,
            OR: userMatch,
          },
        });

        if (activeUserLock) {
          throw new Error('This voucher is already being used by you');
        }
      }

      // Validate card number for bank offers
      if (voucher.voucher_type === 'BANK_OFFER') {
        if (!card_number) {
          throw new Error('Card number is required for bank offer vouchers');
        }

        // Validate card number format
        if (!/^\d{6}xxxx\d{4}$/.test(card_number)) {
          throw new Error('The card number format is invalid. Expected format: 123456xxxx1234');
        }

        // Validate BIN range if bank offers have BIN ranges configured
        if (voucher.voucherBankOffers && voucher.voucherBankOffers.length > 0) {
          // Filter out inactive/deleted BIN ranges and their bin_range relations
          // const activeBankOffers = voucher.voucherBankOffers.map((offer: any) => ({
          //   ...offer,
          //   bin_ranges: offer.bin_ranges
          //     .filter((br: any) => br.is_active && !br.is_deleted && br.bin_range && br.bin_range.is_active && !br.bin_range.is_deleted)
          //     .map((br: any) => ({
          //       ...br,
          //       bin_range: br.bin_range,
          //     })),
          // }));

          // const hasMatchingBIN = this.validateCardBIN(card_first6, card_last4, activeBankOffers);

          // if (!hasMatchingBIN) {
          //   // Check if any bank offer has BIN ranges configured
          //   const hasAnyBINRanges = activeBankOffers.some(
          //     (offer: any) => offer.bin_ranges && offer.bin_ranges.length > 0
          //   );

          //   if (hasAnyBINRanges) {
          //     throw new Error('Card number does not match any BIN range configured for this bank offer');
          //   }
          //   // If no BIN ranges are configured, accept any card
          // }
        }
      } else if (card_number) {
        // Card number provided but voucher is not a bank offer
        throw new Error('Card number is only required for bank offer vouchers');
      }

      const subTotal = Number(reservation.sub_total);

      const lockEntry = await tx.offers_log.create({
        data: {
          reservation_id,
          voucher_id: voucher.id,
          product_id: productIdForLog,
          customer_name: reservation.customer_name,
          email: reservation.email,
          phone: reservation.phone,
          pos_user_id: user.id,
          pos_user_name: `${user.first_name || ''} ${user.last_name || ''}`.trim(),
          offer_code: voucher.code,
          offer_name: voucher.name,
          booking_status: 'LOCKED',
        },
      });

      // Validate voucher using helper function (with full validation including usage limits)
      await this.validateVoucherForReservation({
        voucher,
        reservationDate,
        dayOfWeek,
        dayOfWeekString: dayOfWeek?.toUpperCase() || null,
        productIds,
        ticketClassIds,
        ticketTypeIds,
        organizationId: organization,
        reservationItems: reservation.reservation_items,
        reservationSubTotal: subTotal,
        reservationId: reservation_id,
        customerEmail: reservation.email,
        customerPhone: reservation.phone ? Number(reservation.phone) : null,
        prismaClient: tx,
      });

      // Calculate discount based on voucher value type
      const valueSettings = voucher.voucherValueSettings[0];
      if (!valueSettings) {
        throw new Error('Voucher value settings were not found');
      }
      const taxAmount = Number(reservation.tax_amount);
      let discountAmount = 0;
      let discountBasis = valueSettings.value_type || '';
      let percentage: number | undefined;
      let fixedAmount: number | undefined;
      let maxDiscountCap: number | undefined;
      let minTransactionAmount: number | undefined;

      switch (valueSettings.value_type) {
        case 'FIXED_AMOUNT':
          // Fixed amount discount
          fixedAmount = Number(valueSettings.discount_amount || 0);
          discountAmount = fixedAmount;
          minTransactionAmount = valueSettings.min_transaction_amount
            ? Number(valueSettings.min_transaction_amount)
            : undefined;
          // Check min transaction amount
          if (minTransactionAmount && subTotal < minTransactionAmount) {
            throw new Error(
              `Minimum transaction amount of ${minTransactionAmount} is required for this voucher`,
            );
          }
          // Discount cannot exceed subtotal
          discountAmount = Math.min(discountAmount, subTotal);
          break;

        case 'PERCENTAGE':
          // Percentage discount
          percentage = Number(valueSettings.percent || 0);
          discountAmount = (subTotal * percentage) / 100;
          maxDiscountCap = valueSettings.max_discount_amount
            ? Number(valueSettings.max_discount_amount)
            : undefined;
          minTransactionAmount = valueSettings.min_transaction_amount
            ? Number(valueSettings.min_transaction_amount)
            : undefined;
          // Apply max discount if specified
          if (maxDiscountCap) {
            discountAmount = Math.min(discountAmount, maxDiscountCap);
          }
          // Check min transaction amount
          if (minTransactionAmount && subTotal < minTransactionAmount) {
            throw new Error(
              `Minimum transaction amount of ${minTransactionAmount} is required for this voucher`,
            );
          }
          // Discount cannot exceed subtotal
          discountAmount = Math.min(discountAmount, subTotal);
          break;

        case 'COMPLEMENTARY':
          // Complementary - 100% discount (free)
          percentage = 100;
          discountAmount = subTotal;
          break;

        case 'BXGY':
          // Buy X Get Y - calculate based on quantity
          // For now, apply a percentage discount if custom_discount_percent is set
          if (valueSettings.custom_discount_percent) {
            percentage = Number(valueSettings.custom_discount_percent);
            discountAmount = (subTotal * percentage) / 100;
          } else {
            // Calculate based on buy_quantity and get_quantity
            // This is a simplified calculation - you may need to adjust based on your business logic
            const buyQty = valueSettings.buy_quantity || 1;
            const getQty = valueSettings.get_quantity || 1;
            const totalQty = reservation.reservation_items.reduce(
              (sum, item) => sum + item.quantity,
              0,
            );
            const freeQty = Math.floor(totalQty / (buyQty + getQty)) * getQty;
            // Calculate average price per item
            const avgPrice = subTotal / totalQty;
            discountAmount = freeQty * avgPrice;
          }
          // Discount cannot exceed subtotal
          discountAmount = Math.min(discountAmount, subTotal);
          break;

        default:
          throw new Error('This voucher value type is not supported');
      }

      // Calculate final amounts
      const discountedAmount = subTotal - discountAmount;
      const newGrandTotal = subTotal + taxAmount - discountAmount;

      // Update reservation discount_amount and grand_total
      const newDiscountAmount = new Prisma.Decimal(discountAmount);
      const newGrandTotalDecimal = new Prisma.Decimal(newGrandTotal);

      await tx.reservation.update({
        where: { id: reservation_id },
        data: {
          discount_amount: newDiscountAmount,
          grand_total: newGrandTotalDecimal,
        },
      });

      await tx.offers_log.update({
        where: { id: lockEntry.id },
        data: {
          booking_status: 'APPLIED',
          value_type: valueSettings.value_type,
          discount_amount: newDiscountAmount,
        },
      });

      return {
        success: true,
        message: 'Voucher applied successfully',
        discount_details: {
          discount_amount: discountAmount,
          value_type: valueSettings.value_type || '',
          discount_basis: discountBasis,
          original_amount: subTotal,
          discounted_amount: discountedAmount,
          percentage: percentage,
          fixed_amount: fixedAmount,
          max_discount_cap: maxDiscountCap,
          min_transaction_amount: minTransactionAmount,
        },
        voucher_info: {
          voucher_id: voucher.id,
          voucher_code: voucher.code,
          voucher_name: voucher.name,
        },
        reservation_info: {
          reservation_id: reservation.id,
          sub_total: subTotal,
          tax_amount: taxAmount,
          discount_amount: discountAmount,
          grand_total: newGrandTotal,
        },
      };
    });
  }

  async removeVoucher(params: RemoveVoucherPayload, _user: AuthenticatedRequest['user']): Promise<RemoveVoucherResponse> {
    const { reservation_id } = params;

    return await prisma.$transaction(async tx => {
      // Get reservation
      const reservation = await tx.reservation.findFirst({
        where: {
          id: reservation_id,
          is_deleted: false,
        },
      });

      if (!reservation) {
        throw new Error('Reservation was not found');
      }

      // Find the applied voucher for this reservation
      const appliedOffer = await tx.offers_log.findFirst({
        where: {
          reservation_id: reservation_id,
          booking_status: { in: ['LOCKED', 'APPLIED', 'COMPLETED'] },
          is_deleted: false,
        },
        include: {
          voucher: {
            select: {
              id: true,
              code: true,
              name: true,
            },
          },
        },
      });

      if (!appliedOffer) {
        throw new Error('No voucher is currently applied to this reservation');
      }

      // Get the discount amount that was applied
      const discountAmount = Number(appliedOffer.discount_amount);

      // Calculate new totals (remove discount)
      const subTotal = Number(reservation.sub_total);
      const taxAmount = Number(reservation.tax_amount);
      const newDiscountAmount = new Prisma.Decimal(0);
      const newGrandTotal = new Prisma.Decimal(subTotal + taxAmount);

      // Update reservation to remove discount
      await tx.reservation.update({
        where: { id: reservation_id },
        data: {
          discount_amount: newDiscountAmount,
          grand_total: newGrandTotal,
        },
      });

      // Update offers_log to mark as CANCELLED
      await tx.offers_log.update({
        where: { id: appliedOffer.id },
        data: {
          booking_status: 'CANCELLED',
        },
      });

      return {
        success: true,
        message: 'Voucher removed successfully',
        reservation_info: {
          reservation_id: reservation.id,
          sub_total: subTotal,
          tax_amount: taxAmount,
          discount_amount: 0,
          grand_total: Number(newGrandTotal),
        },
        removed_voucher: {
          voucher_id: appliedOffer.voucher.id,
          voucher_code: appliedOffer.voucher.code,
          voucher_name: appliedOffer.voucher.name,
          discount_amount: discountAmount,
        },
      };
    });
  }
}
