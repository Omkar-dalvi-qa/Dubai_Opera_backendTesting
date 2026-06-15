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
import {
  DayOfWeek,
  EventPricingCompTicket,
  Prisma,
  product_type,
  TaxType,
  VenueType,
} from '@prisma/client';
import moment from 'moment-timezone';

// ---------------------------------------------------------------------------
// Internal types
// ---------------------------------------------------------------------------

/** Stored on `offers_log.metadata` when a price-card / event-pricing voucher reprices lines, for `removeVoucher` rollback. */
interface PriceCardVoucherRollback {
  version: 1;
  reservation_sub_total: number;
  reservation_tax_amount: number;
  /** POS session sale channel at apply time — used to restore REGULAR `event_pricing` on remove when needed. */
  sale_channel_id?: number | null;
  lines: Array<{
    reservation_item_id: number;
    unit_price: number;
    tax_amount: number;
    total_price: number;
    is_tax_exclusive: boolean;
    event_pricing_id?: number | null;
    taxes: Array<{
      tax_type_id: number;
      tax_nature: string | null;
      tax_value: number;
      tax_amount: number;
    }>;
  }>;
}

/** Same leaf-venue resolution as POS booking (`getLeafVenue`). */
function getLeafVenueForProduct(
  businessUnitId: number | null,
  locationId: number | null,
  subLocationId: number | null,
): { id: number | null; type: VenueType | null } {
  if (!businessUnitId) return { id: null, type: null };
  if (subLocationId) return { id: subLocationId, type: VenueType.SUB_LOCATION };
  if (locationId) return { id: locationId, type: VenueType.LOCATION };
  return { id: businessUnitId, type: VenueType.BUSINESS_UNIT };
}

export interface VoucherValidationParams {
  voucher: any;
  reservationDate: Date;
  dayOfWeek: DayOfWeek | null;
  dayOfWeekString: string | null;
  productIds: number[];
  ticketClassIds: number[];
  ticketTypeIds: number[];
  organizationId: number;
  reservationItems?: any[];
  reservationSubTotal?: number;
  reservationId?: string;
  customerEmail?: string | null;
  customerPhone?: number | null;
  prismaClient?: any;
  saleChannelId?: number | null;
}

// ---------------------------------------------------------------------------
// Day-of-week helpers (module-level, stateless)
// ---------------------------------------------------------------------------

const DAY_OF_WEEK_MAP: Record<string, DayOfWeek> = {
  SUN: DayOfWeek.SUN,
  MON: DayOfWeek.MON,
  TUE: DayOfWeek.TUE,
  WED: DayOfWeek.WED,
  THU: DayOfWeek.THU,
  FRI: DayOfWeek.FRI,
  SAT: DayOfWeek.SAT,
};

function dateToDayOfWeek(date: Date): DayOfWeek | null {
  const key = date.toLocaleDateString('en-US', { weekday: 'short' }).toUpperCase();
  return DAY_OF_WEEK_MAP[key] ?? null;
}

// ---------------------------------------------------------------------------
// Service
// ---------------------------------------------------------------------------

export class VoucherPromotionService {
  // -------------------------------------------------------------------------
  // Public API
  // -------------------------------------------------------------------------

  async listBanks(): Promise<BankListItem[]> {
    return prisma.bank.findMany({
      where: { is_deleted: false, is_active: true },
      select: { id: true, name: true },
      orderBy: { name: 'asc' },
    });
  }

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
    if (!bank) throw new Error('Bank was not found');

    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const vouchers = await prisma.voucher.findMany({
      where: {
        is_deleted: false,
        voucher_status: 'ACTIVE',
        voucher_type: 'BANK_OFFER',
        valid_until: { gte: today },
        OR: [
          { voucherApplicabilities: { some: { organization_id: organization } } },
          { voucherApplicabilities: { none: {} } },
        ],
        voucherBankOffers: { some: { bank_id } },
      },
      include: {
        voucherApplicabilities: {
          where: { organization_id: organization },
          include: {
            product: { select: { id: true, name: true } },
            ticket_class: { select: { id: true, name: true } },
            ticket_type: { select: { id: true, name: true } },
            sale_channel_type: { select: { id: true, name: true, code: true } },
            price_card: { select: { id: true, name: true } },
          },
        },
        voucherBankOffers: {
          include: {
            bin_ranges: {
              where: { is_active: true, is_deleted: false },
              include: { bin_range: true },
            },
          },
        },
      },
    });

    const now = new Date();
    const dayOfWeek = dateToDayOfWeek(now);
    const currentDay = now.toLocaleDateString('en-US', { weekday: 'short' }).toUpperCase();

    const offers: Offer[] = [];

    for (const voucher of vouchers) {
      // --- Date / blackout / day-of-week / time window ---
      if (!this.isVoucherTemporallyEligible(voucher, now, dayOfWeek)) continue;

      // --- BIN match for the requested bank ---
      const bankRows = (voucher.voucherBankOffers as any[]).filter(
        o => Number(o.bank_id) === bank_id,
      );
      const activeBankRows = bankRows.map((offer: any) => ({
        ...offer,
        bin_ranges: (offer.bin_ranges ?? []).filter(
          (br: any) =>
            br.is_active && !br.is_deleted && br.bin_range?.is_active && !br.bin_range?.is_deleted,
        ),
      }));
      const hasBinRanges = activeBankRows.some((o: any) => o.bin_ranges.length > 0);
      if (hasBinRanges && !this.cardMatchesBankBins(card_first6, card_last4, activeBankRows)) {
        continue;
      }

      offers.push(this.mapVoucherToOffer(voucher, currentDay));
    }

    return this.groupOffersByType(offers);
  }

  async getOffers(
    params: GetOffersParams,
    user: AuthenticatedRequest['user'],
    posSession: AuthenticatedRequest['posSession']
  ): Promise<{ bank_offers: Offer[]; other_offers: Offer[] }> {
    await this.cleanupExpiredLocks(prisma);

    const { reservation_id } = params;
    const { organization } = user.data_scope;
    const saleChannelId = posSession ? posSession?.sale_channel_id ?? null : undefined;

    const reservation = await prisma.reservation.findFirst({
      where: { id: reservation_id, is_deleted: false },
      include: {
        reservation_items: {
          where: { is_deleted: false },
          include: {
            schedule: {
              select: {
                start_datetime: true,
                days_of_week: true,
                // sale_channel_id: true,
                schedulePriceCards: {
                  select: {
                    price_card_id: true,
                    sale_channel_id: true,
                  },
                },
                // price_card_id: true,
              },
            },
            product: { select: { id: true, business_unit_id: true } },
            ticket_class: { select: { id: true } },
            ticket_type: { select: { id: true } },
          },
        },
      },
    });

    if (!reservation) throw new Error('Reservation was not found');
    if (!reservation.reservation_items?.length) return this.groupOffersByType([]);

    // All items must belong to the same business unit
    const businessUnitIds = [
      ...new Set(
        reservation.reservation_items.map(item => {
          if (!item.product?.business_unit_id) {
            throw new Error('This product is not mapped to any business unit');
          }
          return item.product.business_unit_id;
        }),
      ),
    ];
    if (businessUnitIds.length !== 1) return this.groupOffersByType([]);

    const reservationDate = new Date();

    const dayOfWeek = dateToDayOfWeek(reservationDate);

    if (!dayOfWeek) return this.groupOffersByType([]);



    const productIds = [...new Set(reservation.reservation_items.map(i => i.product_id))];
    const ticketClassIds = [...new Set(reservation.reservation_items.map(i => i.ticket_class_id))];
    const ticketTypeIds = [...new Set(reservation.reservation_items.map(i => i.ticket_type_id))];

    const vouchers = await prisma.voucher.findMany({
      where: {
        is_deleted: false,
        voucher_status: 'ACTIVE',
        // valid_from: { lte: reservationDate },
        // valid_until: { gte: reservationDate },
        business_unit_id: businessUnitIds[0],
        OR: [
          { voucherApplicabilities: { some: { organization_id: organization } } },
          { voucherApplicabilities: { none: {} } },
          {
            product_type: product_type.EVENT,
            eventPricingVouchers: {
              some: {
                is_deleted: false,
                is_active: true,
                event_pricing: {
                  is_deleted: false,
                  is_active: true,
                  product_id: { in: productIds },
                },
              },
            },
          },
        ],
      },
      include: {
        voucherApplicabilities: {
          where: { organization_id: organization },
          include: {
            product: { select: { id: true, name: true } },
            ticket_class: { select: { id: true, name: true } },
            ticket_type: { select: { id: true, name: true } },
            sale_channel_type: { select: { id: true, name: true, code: true } },
            price_card: { select: { id: true, name: true } },
          },
        },
        eventPricingVouchers: {
          where: { is_deleted: false, is_active: true },
          select: { id: true, event_pricing_id: true },
        },
        voucherScheduleUsages: {
          where: { is_deleted: false, is_active: true },
          select: {
            id: true,
            product_id: true,
            schedule_id: true,
            max_redemptions: true,
          },
        },
        voucherBankOffers: { select: { bank_id: true } },
      },
    });

    const validVouchers = (
      await Promise.all(
        vouchers.map(async voucher => {
          try {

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
              reservationId: reservation_id,
              prismaClient: prisma,
              customerEmail: reservation.email,
              customerPhone: reservation.phone ? Number(reservation.phone) : null,
              saleChannelId
            });
            return voucher;
          } catch {
            return null;
          }
        }),
      )
    ).filter((v): v is NonNullable<typeof v> => v !== null);

    const offers = validVouchers.map(v => this.mapVoucherToOffer(v, dayOfWeek.toUpperCase()));
    return this.groupOffersByType(offers);
  }

  /**
   * GET /pos/voucher-promotion/offers/by-product/:product_id?schedule_id=
   * Fetch all active vouchers applicable to a specific product + schedule context.
   * Response is grouped by voucher type.
   */
  // async getOffersByProduct(
  //   params: { product_id: number; schedule_id: number },
  //   user: AuthenticatedRequest['user'],
  // ): Promise<{ amount_discounts: Offer[]; bxgy: Offer[]; bank_offers: Offer[] }> {
  //   await this.cleanupExpiredLocks(prisma);

  //   const productId = Number(params.product_id);
  //   const scheduleId = Number(params.schedule_id);
  //   if (!Number.isFinite(productId) || productId <= 0) throw new Error('product_id is required');
  //   if (!Number.isFinite(scheduleId) || scheduleId <= 0) throw new Error('schedule_id is required');

  //   const { organization } = user.data_scope;

  //   const schedule = await prisma.schedule.findFirst({
  //     where: { id: scheduleId, is_deleted: false, is_active: true, product_id: productId },
  //     select: {
  //       id: true,
  //       start_datetime: true,
  //       days_of_week: true,
  //       sale_channel_id: true,
  //       price_card_id: true,
  //       product: { select: { id: true, business_unit_id: true } },
  //     },
  //   });
  //   if (!schedule) throw new Error('Schedule was not found for this product');

  //   const at = new Date(String(schedule.start_datetime));
  //   const dayOfWeek = dateToDayOfWeek(at);
  //   const currentDay = at.toLocaleDateString('en-US', { weekday: 'short' }).toUpperCase();

  //   const vouchers = await prisma.voucher.findMany({
  //     where: {
  //       is_deleted: false,
  //       voucher_status: 'ACTIVE',
  //       business_unit_id: Number(schedule.product?.business_unit_id),
  //       OR: [
  //         { voucherApplicabilities: { some: { organization_id: organization } } },
  //         { voucherApplicabilities: { none: {} } },
  //       ],
  //     },
  //     include: {
  //       voucherApplicabilities: {
  //         where: { organization_id: organization },
  //         include: {
  //           product: { select: { id: true, name: true } },
  //           ticket_class: { select: { id: true, name: true } },
  //           ticket_type: { select: { id: true, name: true } },
  //           sale_channel_type: { select: { id: true, name: true, code: true } },
  //           price_card: { select: { id: true, name: true } },
  //         },
  //       },
  //       voucherBankOffers: { select: { bank_id: true } },
  //     },
  //     orderBy: [{ id: 'desc' }],
  //   });

  //   const eligible: Offer[] = [];
  //   for (const voucher of vouchers) {
  //     if (!this.isVoucherTemporallyEligible(voucher, at, dayOfWeek)) continue;

  //     const apps = voucher.voucherApplicabilities ?? [];
  //     const orgApps = apps.filter((a: any) => a.organization_id === organization);
  //     const skipPc = Boolean(voucher.is_price_card_based);

  //     // Listing behavior: include voucher if at least one org-scoped applicability row
  //     // matches the *schedule context* (product + sale channel + price card).
  //     //
  //     // NOTE: we intentionally do NOT require a selected ticket_class/ticket_type yet.
  //     // If the voucher is scoped to a specific class/type, it will still appear here.
  //     const passesApplicability =
  //       apps.length === 0
  //         ? true
  //         : orgApps.length > 0 &&
  //           orgApps.some((app: any) =>
  //             this.reservationItemMatchesApplicability(
  //               {
  //                 product_id: productId,
  //                 ticket_class_id: app.ticket_class_id ?? null,
  //                 ticket_type_id: app.ticket_type_id ?? null,
  //                 schedule: {
  //                   sale_channel_id: schedule.sale_channel_id,
  //                   price_card_id: schedule.price_card_id,
  //                 },
  //               },
  //               app,
  //               { skipSchedulePriceCardMatch: skipPc },
  //             ),
  //           );

  //     if (!passesApplicability) continue;

  //     const mapped = this.mapVoucherToOffer(voucher, currentDay);

  //     // For /by-product response, only show applicability rules relevant to this product.
  //     // If a voucher has explicit product-scoped rules, prefer those; otherwise fall back to
  //     // global (product_id = null) rules so UI still shows "where it applies".
  //     const appsAll = Array.isArray(mapped.applicability) ? mapped.applicability : [];
  //     const appsForProduct = appsAll.filter((a: any) => Number(a?.product_id) === productId);
  //     const appsGlobal = appsAll.filter((a: any) => a?.product_id == null);
  //     mapped.applicability = appsForProduct.length > 0 ? appsForProduct : appsGlobal;

  //     eligible.push(mapped);
  //   }

  //   return {
  //     amount_discounts: eligible.filter(o => o.voucher_type === 'AMOUNT'),
  //     bxgy: eligible.filter(o => o.voucher_type === 'BXGY'),
  //     bank_offers: eligible.filter(o => o.voucher_type === 'BANK_OFFER'),
  //   };
  // }

  async applyVoucher(
    params: ApplyVoucherPayload,
    user: AuthenticatedRequest['user'],
    posSession: AuthenticatedRequest['posSession']
  ): Promise<ApplyVoucherResponse> {
    const {
      reservation_id,
      voucher_id,
      voucher_code,
      card_number,
      bank_id,
      card_first6,
      card_last4,
    } = params;
    const { organization } = user.data_scope;
    const saleChannelId = posSession ? posSession?.sale_channel_id ?? null : undefined;

    if (!voucher_id && !voucher_code) {
      throw new Error('Either voucher_id or voucher_code is required');
    }

    return prisma.$transaction(async tx => {
      await this.cleanupExpiredLocks(tx);

      // --- Guard: no double-apply ---
      const existingOffer = await tx.offers_log.findFirst({
        where: { reservation_id, booking_status: { in: ['LOCKED', 'APPLIED'] }, is_deleted: false },
      });
      if (existingOffer) throw new Error('A voucher has already been applied to this reservation');

      // --- Load reservation ---
      const reservation = await tx.reservation.findFirst({
        where: { id: reservation_id, is_deleted: false },
        include: {
          reservation_items: {
            where: { is_deleted: false },
            select: {
              id: true,
              schedule_id: true,
              product_id: true,
              ticket_class_id: true,
              ticket_type_id: true,
              quantity: true,
              unit_price: true,
              total_price: true,
              addon_amount: true,
              is_tax_exclusive: true,
              course_session_count: true,
              private_session_slots: true,
              private_session_config_id: true,
              product_type: true,
              schedule: {
                select: {
                  start_datetime: true,
                  days_of_week: true,
                  // sale_channel_id: true,
                  // price_card_id: true,
                  schedulePriceCards: {
                    select: {
                      price_card_id: true,
                      sale_channel_id: true,
                    },
                  },
                },
              },
              product: { select: { id: true, business_unit_id: true, product_type: true } },
              ticket_class: { select: { id: true } },
              ticket_type: { select: { id: true } },
            },
          },
        },
      });
      if (!reservation) throw new Error('Reservation was not found');
      if (!reservation.reservation_items?.length) throw new Error('This reservation has no items');

      const reservationDate = new Date();

      const dayOfWeek = dateToDayOfWeek(reservationDate);
      if (!dayOfWeek) throw new Error('Invalid reservation day');

      const productIds = [...new Set(reservation.reservation_items.map(i => i.product_id))];
      const ticketClassIds = [
        ...new Set(reservation.reservation_items.map(i => i.ticket_class_id)),
      ];
      const ticketTypeIds = [...new Set(reservation.reservation_items.map(i => i.ticket_type_id))];

      // --- Load voucher ---
      const voucher = await tx.voucher.findFirst({
        where: {
          is_deleted: false,
          voucher_status: 'ACTIVE',
          ...(voucher_id ? { id: voucher_id } : { code: voucher_code }),
        },
        include: {
          voucherApplicabilities: { where: { organization_id: organization } },
          eventPricingVouchers: {
            where: { is_deleted: false, is_active: true },
            select: { id: true, event_pricing_id: true },
          },
          voucherScheduleUsages: {
            where: { is_deleted: false, is_active: true },
            select: {
              id: true,
              product_id: true,
              schedule_id: true,
              max_redemptions: true,
            },
          },
          voucherBankOffers: {
            include: {
              bin_ranges: {
                where: { is_active: true, is_deleted: false },
                include: { bin_range: true },
              },
            },
          },
        },
      });
      if (!voucher) throw new Error('Voucher was not found or is not active');
      if (!voucher.business_unit_id)
        throw new Error('This voucher is not mapped to any business unit');

      // --- Business unit must match ---
      const productBusinessUnitIds = [
        ...new Set(
          reservation.reservation_items.map(i => i.product?.business_unit_id).filter(Boolean),
        ),
      ] as number[];
      if (productBusinessUnitIds.length !== 1) {
        throw new Error('Reservation contains products from multiple business units');
      }
      if (voucher.business_unit_id !== productBusinessUnitIds[0]) {
        throw new Error('This voucher is not applicable for this product business unit');
      }

      // --- Guard: per-user uniqueness ---
      const userMatch: any[] = [];
      if (reservation.email) userMatch.push({ email: reservation.email });
      if (reservation.phone) userMatch.push({ phone: reservation.phone });

      if (userMatch.length > 0) {
        const activeUserLock = await tx.offers_log.findFirst({
          where: {
            reservation_id,
            voucher_id: voucher.id,
            booking_status: { in: ['LOCKED', 'APPLIED', 'COMPLETED'] },
            is_deleted: false,
            OR: userMatch,
          },
        });


        if (activeUserLock) throw new Error('This voucher is already being used by you');
      }

      // --- Bank offer card validation ---
      const cardFirst6Trim = card_first6?.trim();
      const cardLast4Trim = card_last4?.trim();

      if (voucher.voucher_type === 'BANK_OFFER') {
        if (bank_id == null || !cardFirst6Trim || !cardLast4Trim) {
          throw new Error('bank_id, card_first6, and card_last4 are required for bank offers');
        }
        if (!/^\d{6}$/.test(cardFirst6Trim) || !/^\d{4}$/.test(cardLast4Trim)) {
          throw new Error('card_first6 and card_last4 must be 6 and 4 digits respectively');
        }
        const assembled = `${cardFirst6Trim}xxxx${cardLast4Trim}`;
        if (card_number?.trim() && card_number.trim() !== assembled) {
          throw new Error('card_number does not match card_first6 and card_last4');
        }
        if (!/^\d{6}xxxx\d{4}$/.test(assembled)) {
          throw new Error('The card number format is invalid. Expected format: 123456xxxx1234');
        }

        // Re-use the catalog check to confirm this voucher is eligible for this bank/card combo
        const grouped = await this.getOffersByBankAndCard(
          { bank_id: Number(bank_id), card_first6: cardFirst6Trim, card_last4: cardLast4Trim },
          user,
        );
        const eligible = [...grouped.bank_offers, ...grouped.other_offers].some(
          o => o.voucher_id === voucher.id,
        );
        if (!eligible)
          throw new Error('This bank offer is not valid for the selected bank and card');
      } else if (card_number) {
        throw new Error('Card number is only required for bank offer vouchers');
      }

      let subTotal = Number(reservation.sub_total);

      // --- Create lock entry before validation so it can be rolled back on error ---
      const productIdForLog = productIds.length === 1 ? productIds[0] : null;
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

      // --- Full validation (dates, applicability, usage limits, etc.) ---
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
        reservationSubTotal: subTotal,
        reservationId: reservation_id,
        customerEmail: reservation.email,
        customerPhone: reservation.phone ? Number(reservation.phone) : null,
        prismaClient: tx,
        saleChannelId
      });

      let taxAmount = Number(reservation.tax_amount);

      // --- Price-card / event-pricing repricing (AMOUNT / BANK_OFFER / BXGY-AMOUNT) ---
      const repricingVoucherTypes =
        voucher.voucher_type === 'AMOUNT' ||
        voucher.voucher_type === 'BANK_OFFER' ||
        (voucher.voucher_type === 'BXGY' &&
          this.normalizeBxgyType(voucher.bxgy_type) === 'AMOUNT');

      const needsRepricing =
        repricingVoucherTypes &&
        (Boolean(voucher.is_price_card_based) || this.usesEventPricingDiscount(voucher));

      let itemsForDiscount: any[] = reservation.reservation_items as any[];

      let priceCardVoucherRollback: PriceCardVoucherRollback | undefined;
      if (needsRepricing) {
        const hasEventV = this.usesEventPricingDiscount(voucher);
        const reservationHasEventLine = (reservation.reservation_items as any[]).some(i =>
          this.reservationLineIsEvent(i),
        );
        if (hasEventV && reservationHasEventLine) {
          const ch = saleChannelId != null ? Number(saleChannelId) : NaN;
          console.log("ch===>", ch);
          if (!Number.isFinite(ch) || ch <= 0) {
            throw new Error('Sale channel is required to apply this voucher to event tickets');
          }
        }

        priceCardVoucherRollback = await this.capturePriceCardRollbackSnapshot(
          tx,
          reservation_id,
          saleChannelId,
        );
        const totals = await this.repriceReservationLines(
          tx,
          voucher,
          reservation_id,
          reservation.reservation_items,
          saleChannelId,
        );
        console.log("totals===>", JSON.stringify(totals,null,2));
        subTotal = totals.sub_total;
        taxAmount = totals.tax_amount;

        itemsForDiscount = await tx.reservation_item.findMany({
          where: { reservation_id, is_deleted: false, is_active: true },
          select: {
            id: true,
            schedule_id: true,
            product_id: true,
            ticket_class_id: true,
            ticket_type_id: true,
            quantity: true,
            unit_price: true,
            total_price: true,
            addon_amount: true,
            is_tax_exclusive: true,
            course_session_count: true,
            private_session_slots: true,
            private_session_config_id: true,
            product_type: true,
            schedule: {
              select: {
                start_datetime: true,
                days_of_week: true,
                // sale_channel_id: true,
                // price_card_id: true,
                schedulePriceCards: {
                  select: {
                    price_card_id: true,
                    sale_channel_id: true,
                  },
                },
              },
            },
            product: { select: { id: true, business_unit_id: true, product_type: true } },
            ticket_class: { select: { id: true } },
            ticket_type: { select: { id: true } },
          },
        });
      }

      console.log("itemsForDiscount===>", JSON.stringify(itemsForDiscount,null,2));

      const eligibleForOffer = this.getEligibleReservationItemsForVoucher(
        voucher,
        itemsForDiscount,
        organization,
        saleChannelId
      );
      console.log("eligibleForOffer===>", JSON.stringify(eligibleForOffer,null,2));
      const eligibleBasisAmount =
        voucher.voucher_type === 'BANK_OFFER'
          ? this.sumEligibleLineSubtotals(eligibleForOffer)
          : this.sumEligibleLineTotals(eligibleForOffer);

      console.log("eligibleBasisAmount===>", eligibleBasisAmount);

      // --- Compute discount amount (eligible lines only; full cart sub_total unchanged in reservation_info) ---
      const discountAmount = this.computeDiscountAmount(voucher, itemsForDiscount, organization, saleChannelId);
      console.log("discountAmount===>", discountAmount);
      const discountBasis = this.resolveDiscountBasis(voucher);
      console.log("discountBasis===>", discountBasis);

      const preGiftGrand = this.roundMoney(subTotal + taxAmount - discountAmount);
      const newGrandTotal = this.reservationGrandAfterGift(reservation, preGiftGrand);
      console.log("newGrandTotal===>", newGrandTotal);

      // --- Persist reservation totals ---
      const reservationUpdateData: Prisma.reservationUpdateInput = {
        discount_amount: new Prisma.Decimal(discountAmount),
        grand_total: new Prisma.Decimal(newGrandTotal),
      };
      if (needsRepricing) {
        reservationUpdateData.sub_total = new Prisma.Decimal(subTotal);
        reservationUpdateData.tax_amount = new Prisma.Decimal(taxAmount);
      }
      await tx.reservation.update({ where: { id: reservation_id }, data: reservationUpdateData });

      // --- Build offers_log metadata ---
      let offerMetadata: Record<string, unknown> = {};

      if (
        voucher.voucher_type === 'BANK_OFFER' &&
        bank_id != null &&
        cardFirst6Trim &&
        cardLast4Trim
      ) {
        const bankSnap = await this.resolveBankOfferSnapshot(
          tx,
          voucher.id,
          Number(bank_id),
          cardFirst6Trim,
          cardLast4Trim,
        );
        offerMetadata['bank_offer_checkout'] = {
          ...bankSnap,
          amount_collectable_from_bank: discountAmount,
        };
      }
      if (priceCardVoucherRollback) {
        offerMetadata['price_card_voucher_rollback'] = priceCardVoucherRollback;
      }

      await tx.offers_log.update({
        where: { id: lockEntry.id },
        data: {
          booking_status: 'APPLIED',
          value_type: voucher.value_type,
          discount_amount: new Prisma.Decimal(discountAmount),
          ...(Object.keys(offerMetadata).length > 0
            ? { metadata: offerMetadata as Prisma.InputJsonValue }
            : {}),
        },
      });

      return {
        success: true,
        message: 'Voucher applied successfully',
        discount_details: {
          discount_amount: discountAmount,
          value_type: voucher.value_type || (voucher.is_price_card_based ? 'PRICE_CARD' : ''),
          discount_basis: discountBasis,
          original_amount: eligibleBasisAmount,
          discounted_amount: Math.max(0, eligibleBasisAmount - discountAmount),
          percentage: voucher.value_type === 'PERCENTAGE' ? Number(voucher.value) : undefined,
          fixed_amount: voucher.value_type === 'FIXED_AMOUNT' ? Number(voucher.value) : undefined,
          max_discount_cap: voucher.max_discount_amount
            ? Number(voucher.max_discount_amount)
            : undefined,
          min_transaction_amount: voucher.min_transaction_amount
            ? Number(voucher.min_transaction_amount)
            : undefined,
        },
        voucher_info: {
          voucher_id: voucher.id,
          voucher_code: voucher.code,
          voucher_name: voucher.name,
          is_price_card_based: Boolean(voucher.is_price_card_based),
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

  /**
   * External preview: same validation as POS apply, without `offers_log` redemption checks
   * when `reservationId` / `prismaClient` are omitted (see `validateVoucherForReservation`).
   */
  async validateVoucherAgainstSyntheticCart(params: VoucherValidationParams): Promise<void> {
    await this.validateVoucherForReservation(params);
  }

  /** External preview: discount amount on in-memory lines (same rules as apply; price-card-based → 0). */
  computeDiscountOnSyntheticLines(voucher: any, reservationItems: any[], organizationId: number, saleChannelId?: number | null): number {
    return this.computeDiscountAmount(voucher, reservationItems, organizationId, saleChannelId);
  }

  /**
   * External apply-offer / validate preview: for `is_price_card_based`, resolve unit price from the same
   * `voucher_applicability_scope` row POS uses when repricing (most specific scope with `price_card_id`).
   */
  async resolveExternalPreviewUnitPriceFromApplicability(params: {
    voucher: any;
    organizationId: number;
    productId: number;
    ticketClassId: number;
    ticketTypeId: number | null;
    scheduleId?: number | null;
    scheduleSaleChannelId: number | null;
    schedulePriceCardId: number | null;
  }): Promise<{ unit_price: number; applicability_price_card_id?: number; event_pricing_id?: number }> {
    const v = params.voucher;

    if (this.isEventTypeVoucher(v)) {
      const scheduleId = Number(params.scheduleId);
      const ticketTypeId = Number(params.ticketTypeId);
      const saleCh = Number(params.scheduleSaleChannelId);
      if (!Number.isFinite(scheduleId) || scheduleId <= 0) {
        throw new Error('schedule_id is required for event voucher price preview');
      }
      if (!Number.isFinite(ticketTypeId) || ticketTypeId <= 0) {
        throw new Error('ticket_type_id is required for event voucher price preview');
      }
      if (!Number.isFinite(saleCh) || saleCh <= 0) {
        throw new Error('Sale channel is required for event voucher price preview');
      }
      const resolved = await this.resolveEventPricingForVoucherLine(
        prisma,
        v.id,
        scheduleId,
        params.ticketClassId,
        ticketTypeId,
        saleCh,
      );
      if (!resolved) {
        throw new Error('No event pricing found for this voucher and seat selection');
      }
      return { unit_price: resolved.unit_price, event_pricing_id: resolved.event_pricing_id };
    }

    if (!v?.is_price_card_based) {
      throw new Error('Voucher is not price-card-based');
    }
    const itemForMatch = {
      product_id: params.productId,
      ticket_class_id: params.ticketClassId,
      ticket_type_id: params.ticketTypeId,
      schedule: {
        sale_channel_id: params.scheduleSaleChannelId,
        price_card_id: params.schedulePriceCardId,
      },
    };
    const orgApps = (v.voucherApplicabilities ?? []).filter(
      (a: any) => a.organization_id === params.organizationId,
    );
    const matches = orgApps
      .filter(
        (a: any) =>
          a &&
          a.price_card_id != null &&
          Number(a.price_card_id) > 0 &&
          this.reservationItemMatchesApplicability(itemForMatch, a, {
            skipSchedulePriceCardMatch: true,
          }),
      )
      .sort((a: any, b: any) => {
        const aFields = [a?.product_id, a?.ticket_class_id, a?.ticket_type_id, a?.sale_channel_id];
        const bFields = [b?.product_id, b?.ticket_class_id, b?.ticket_type_id, b?.sale_channel_id];
        const aMatchLength = aFields.filter(x => x != null).length;
        const bMatchLength = bFields.filter(x => x != null).length;
        return bMatchLength - aMatchLength;
      });
    const app = matches[0] ?? null;
    if (!app) {
      throw new Error(
        'No voucher applicability scope with a price card matches these seats for this price-card-based offer',
      );
    }
    const priceCardId = Number(app.price_card_id);
    const tt =
      params.ticketTypeId != null &&
      Number.isFinite(Number(params.ticketTypeId)) &&
      Number(params.ticketTypeId) > 0
        ? Number(params.ticketTypeId)
        : 0;
    const result = await this.getPriceFromPriceCard(
      prisma,
      priceCardId,
      params.productId,
      params.ticketClassId,
      tt,
    );
    const unit = Number(result.unit_price ?? 0);
    if (!Number.isFinite(unit) || unit <= 0) {
      throw new Error(
        `No unit price found on voucher price card ${priceCardId} for product ${params.productId} (class ${params.ticketClassId}, type ${tt || 'any'})`,
      );
    }
    return { unit_price: unit, applicability_price_card_id: priceCardId };
  }

  /** External preview: reservation lines that receive the voucher discount. */
  getEligibleSyntheticLines(voucher: any, reservationItems: any[], organizationId: number, saleChannelId: number | null): any[] {
    return this.getEligibleReservationItemsForVoucher(voucher, reservationItems, organizationId, saleChannelId);
  }

  async removeVoucher(
    params: RemoveVoucherPayload,
    _user: AuthenticatedRequest['user'],
  ): Promise<RemoveVoucherResponse> {
    const { reservation_id } = params;

    return prisma.$transaction(async tx => {
      const reservation = await tx.reservation.findFirst({
        where: { id: reservation_id, is_deleted: false },
      });
      if (!reservation) throw new Error('Reservation was not found');

      const appliedOffer = await tx.offers_log.findFirst({
        where: {
          reservation_id,
          booking_status: { in: ['LOCKED', 'APPLIED', 'COMPLETED'] },
          is_deleted: false,
        },
        include: {
          voucher: { select: { id: true, code: true, name: true, is_price_card_based: true } },
        },
      });
      if (!appliedOffer) throw new Error('No voucher is currently applied to this reservation');

      const voucherRow = appliedOffer.voucher as {
        id: number;
        code: string;
        name: string;
        is_price_card_based: boolean | null;
      };
      const isPriceCardBased = Boolean(voucherRow.is_price_card_based);
      const removedDiscountAmount = Number(appliedOffer.discount_amount);

      let subTotal: number;
      let taxAmount: number;

      const metaObj =
        appliedOffer.metadata != null &&
        typeof appliedOffer.metadata === 'object' &&
        !Array.isArray(appliedOffer.metadata)
          ? (appliedOffer.metadata as Record<string, unknown>)
          : {};
      const rollbackRaw = metaObj['price_card_voucher_rollback'];
      const rollbackSnapshot =
        rollbackRaw != null &&
        typeof rollbackRaw === 'object' &&
        !Array.isArray(rollbackRaw) &&
        (rollbackRaw as PriceCardVoucherRollback).version === 1 &&
        Array.isArray((rollbackRaw as PriceCardVoucherRollback).lines)
          ? (rollbackRaw as PriceCardVoucherRollback)
          : undefined;

      const hadLineLevelRollback = Boolean(rollbackSnapshot?.lines?.length);

      if (hadLineLevelRollback) {
        ({ sub_total: subTotal, tax_amount: taxAmount } = await this.restoreFromRollbackSnapshot(
          tx,
          reservation_id,
          rollbackSnapshot!,
        ));
        const baseAfterRemove = this.roundMoney(subTotal + taxAmount);
        await tx.reservation.update({
          where: { id: reservation_id },
          data: {
            sub_total: new Prisma.Decimal(subTotal),
            tax_amount: new Prisma.Decimal(taxAmount),
            discount_amount: new Prisma.Decimal(0),
            grand_total: new Prisma.Decimal(this.reservationGrandAfterGift(reservation, baseAfterRemove)),
          },
        });
      } else if (isPriceCardBased) {
        ({ sub_total: subTotal, tax_amount: taxAmount } = await this.repriceLinesToNaturalSchedulePricing(
          tx,
          reservation_id,
          rollbackSnapshot?.sale_channel_id ?? null,
        ));

        const baseAfterRemove = this.roundMoney(subTotal + taxAmount);
        await tx.reservation.update({
          where: { id: reservation_id },
          data: {
            sub_total: new Prisma.Decimal(subTotal),
            tax_amount: new Prisma.Decimal(taxAmount),
            discount_amount: new Prisma.Decimal(0),
            grand_total: new Prisma.Decimal(this.reservationGrandAfterGift(reservation, baseAfterRemove)),
          },
        });
      } else {
        subTotal = Number(reservation.sub_total);
        taxAmount = Number(reservation.tax_amount);
        const baseAfterRemove = this.roundMoney(subTotal + taxAmount);
        await tx.reservation.update({
          where: { id: reservation_id },
          data: {
            discount_amount: new Prisma.Decimal(0),
            grand_total: new Prisma.Decimal(this.reservationGrandAfterGift(reservation, baseAfterRemove)),
          },
        });
      }

      await tx.offers_log.update({
        where: { id: appliedOffer.id },
        data: { booking_status: 'CANCELLED' },
      });

      return {
        success: true,
        message: 'Voucher removed successfully',
        reservation_info: {
          reservation_id: reservation.id,
          sub_total: subTotal,
          tax_amount: taxAmount,
          discount_amount: 0,
          grand_total: this.reservationGrandAfterGift(reservation, this.roundMoney(subTotal + taxAmount)),
        },
        removed_voucher: {
          voucher_id: voucherRow.id,
          voucher_code: voucherRow.code,
          voucher_name: voucherRow.name,
          discount_amount: removedDiscountAmount,
        },
      };
    });
  }

  // -------------------------------------------------------------------------
  // Shared helpers (used in 2+ places)
  // -------------------------------------------------------------------------

  private roundMoney(n: number): number {
    return Math.round((n + Number.EPSILON) * 100) / 100;
  }

  private hasActiveEventPricingVouchers(voucher: any): boolean {
    const rows = voucher?.eventPricingVouchers as
      | { is_deleted?: boolean | null; is_active?: boolean | null }[]
      | undefined;
    if (!Array.isArray(rows)) return false;
    return rows.some(r => r && !r.is_deleted && r.is_active !== false);
  }

  private reservationLineIsEvent(item: any): boolean {
    if (item?.product_type === product_type.EVENT) return true;
    if (item?.product?.product_type === product_type.EVENT) return true;
    return false;
  }

  /** Voucher configured for event products (`voucher.product_type`). */
  private isEventTypeVoucher(voucher: any): boolean {
    return voucher?.product_type === product_type.EVENT;
  }

  /**
   * AMOUNT / BANK_OFFER (and BXGY-AMOUNT) vouchers with `value` apply a cart-level discount.
   * When present, that takes precedence over linked `event_pricing` tiers (DET may link vouchers
   * to pricing rows without a separate discounted price).
   */
  private usesCartLevelAmountDiscount(voucher: any): boolean {
    if (voucher.is_price_card_based || this.isEventTypeVoucher(voucher)) return false;
    if (voucher.value_type == null || voucher.value == null) return false;
    if (voucher.voucher_type === 'AMOUNT' || voucher.voucher_type === 'BANK_OFFER') return true;
    return (
      voucher.voucher_type === 'BXGY' &&
      this.normalizeBxgyType(voucher.bxgy_type) === 'AMOUNT'
    );
  }

  /** Discount is applied via linked `event_pricing`, not cart-level amount fields. */
  private usesEventPricingDiscount(voucher: any): boolean {
    if (this.isEventTypeVoucher(voucher)) return true;
    if (this.hasActiveEventPricingVouchers(voucher) && !this.usesCartLevelAmountDiscount(voucher)) {
      return true;
    }
    return false;
  }

  /**
   * EVENT vouchers: eligibility comes from `event_pricing` (+ schedules / sale channels),
   * not `voucher_applicability_scope`.
   */
  private async validateEventVoucherApplicability(
    voucher: any,
    reservationItems: any[],
    saleChannelId: number | null | undefined,
    prismaClient: Prisma.TransactionClient | typeof prisma,
  ): Promise<void> {
    const saleCh =
      saleChannelId != null && Number.isFinite(Number(saleChannelId)) && Number(saleChannelId) > 0
        ? Number(saleChannelId)
        : 0;
    if (saleCh <= 0) {
      throw new Error('Sale channel is required to apply this event voucher');
    }

    const eventLines = (reservationItems ?? []).filter(i => this.reservationLineIsEvent(i));
    if (eventLines.length === 0) {
      throw new Error('This event voucher requires at least one event ticket in the cart');
    }

    let matchedLines = 0;
    for (const item of eventLines) {
      const scheduleId = Number(item.schedule_id);
      const ticketClassId = Number(item.ticket_class_id ?? item.ticket_class?.id);
      const ticketTypeId = Number(item.ticket_type_id ?? item.ticket_type?.id);
      if (!Number.isFinite(scheduleId) || scheduleId <= 0) continue;
      if (!Number.isFinite(ticketClassId) || ticketClassId <= 0) continue;
      if (!Number.isFinite(ticketTypeId) || ticketTypeId <= 0) continue;

      const resolved = await this.resolveEventPricingForVoucherLine(
        prismaClient,
        voucher.id,
        scheduleId,
        ticketClassId,
        ticketTypeId,
        saleCh,
      );
      if (resolved) matchedLines += 1;
    }

    if (matchedLines === 0) {
      throw new Error(
        'This voucher is not applicable for the selected event tickets, schedules, or sale channel',
      );
    }
  }

  /**
   * EVENT vouchers: enforce per-schedule caps from `voucher_schedule_usage`.
   */
  private async validateEventVoucherScheduleRedemptions(
    prismaClient: Prisma.TransactionClient | typeof prisma,
    voucher: any,
    reservationItems: any[],
  ): Promise<void> {
    const rows = (voucher.voucherScheduleUsages ?? []).filter(
      (u: { is_deleted?: boolean; is_active?: boolean }) => u && !u.is_deleted && u.is_active !== false,
    );
    if (rows.length === 0) return;

    const cappedBySchedule = rows.filter(
      (u: { max_redemptions?: number | null }) =>
        u.max_redemptions != null && Number.isFinite(Number(u.max_redemptions)),
    );
    if (cappedBySchedule.length === 0) return;

    const scheduleIdsInCart = [
      ...new Set(
        (reservationItems ?? [])
          .map(i => Number(i.schedule_id))
          .filter(id => Number.isFinite(id) && id > 0),
      ),
    ];

    for (const usage of cappedBySchedule) {
      const scheduleId = Number(usage.schedule_id);
      if (!scheduleIdsInCart.includes(scheduleId)) continue;

      const max = Number(usage.max_redemptions);
      const cartQty = (reservationItems ?? [])
        .filter(i => Number(i.schedule_id) === scheduleId)
        .reduce((s, i) => s + (Number(i.quantity) || 0), 0);

      const used = await prismaClient.booking_record.count({
        where: {
          voucher_id: voucher.id,
          schedule_id: scheduleId,
          is_deleted: false,
        },
      });

      if (used + cartQty > max) {
        throw new Error(
          `Voucher has reached maximum redemptions for this schedule (${max} allowed, ${used} already used)`,
        );
      }
    }
  }

  private inferSaleChannelFromScheduleRow(schedule: any): number | null {
    const rows = schedule?.schedulePriceCards;
    if (!Array.isArray(rows)) return null;
    for (const r of rows) {
      const id = Number((r as any)?.sale_channel_id);
      if (Number.isFinite(id) && id > 0) return id;
    }
    return null;
  }

  /**
   * Voucher-linked `event_pricing`: valid on any schedule in `event_pricing_schedule` for that row,
   * and only for sale channels in `event_pricing_sale_channel` (see schema).
   */
  private async resolveEventPricingForVoucherLine(
    tx: Prisma.TransactionClient,
    voucherId: number,
    scheduleId: number,
    ticketClassId: number,
    ticketTypeId: number,
    saleChannelId: number,
  ): Promise<{
    event_pricing_id: number;
    unit_price: number;
    venue: { id: number; type: VenueType };
    is_tax_inclusive: boolean | null;
  } | null> {
    const schedule = await tx.schedule.findFirst({
      where: { id: scheduleId, is_active: true },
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

    const pricing = await tx.event_pricing.findFirst({
      where: {
        product_id: schedule?.product_id ?? -1,
        ticket_class_id: ticketClassId,
        ticket_type_id: ticketTypeId,
        is_deleted: false,
        is_active: true,
        eventPricingVouchers: {
          some: {
            voucher_id: voucherId,
            is_deleted: false,
            is_active: true,
          },
        },
        eventPricingSchedules: {
          some: {
            schedule_id: scheduleId,
            is_deleted: false,
            is_active: true,
          },
        },
        eventPricingSaleChannels: {
          some: {
            sale_channel_id: saleChannelId,
            is_deleted: false,
            is_active: true,
          },
        },
      },
      select: { id: true, price: true },
    });

    if (!pricing || schedule?.product_id == null) return null;

    const leaf = getLeafVenueForProduct(
      schedule.product?.business_unit_id ?? null,
      schedule.product?.location_id ?? null,
      schedule.product?.sub_location_id ?? null,
    );
    if (!leaf.id || !leaf.type) return null;

    return {
      event_pricing_id: pricing.id,
      unit_price: parseFloat(pricing.price.toString()),
      venue: { id: leaf.id, type: leaf.type },
      is_tax_inclusive: schedule.product?.is_tax_inclusive ?? null,
    };
  }

  /** REGULAR tag `event_pricing` for rollback / natural pricing (matches booking `getPriceForEvent`). */
  private async resolveEventPricingRegularForLine(
    tx: Prisma.TransactionClient,
    scheduleId: number,
    ticketClassId: number,
    ticketTypeId: number,
    saleChannelId: number,
  ): Promise<{
    event_pricing_id: number;
    unit_price: number;
    venue: { id: number; type: VenueType };
    is_tax_inclusive: boolean | null;
  } | null> {
    const schedule = await tx.schedule.findFirst({
      where: { id: scheduleId, is_active: true },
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

    const pricing = await tx.event_pricing.findFirst({
      where: {
        product_id: schedule?.product_id ?? -1,
        ticket_class_id: ticketClassId,
        ticket_type_id: ticketTypeId,
        is_deleted: false,
        is_active: true,
        pricing_tag: EventPricingCompTicket.REGULAR,
        eventPricingSchedules: {
          some: {
            schedule_id: scheduleId,
            is_deleted: false,
            is_active: true,
          },
        },
        eventPricingSaleChannels: {
          some: {
            sale_channel_id: saleChannelId,
            is_deleted: false,
            is_active: true,
          },
        },
      },
      select: { id: true, price: true },
    });

    if (!pricing || schedule?.product_id == null) return null;

    const leaf = getLeafVenueForProduct(
      schedule.product?.business_unit_id ?? null,
      schedule.product?.location_id ?? null,
      schedule.product?.sub_location_id ?? null,
    );
    if (!leaf.id || !leaf.type) return null;

    return {
      event_pricing_id: pricing.id,
      unit_price: parseFloat(pricing.price.toString()),
      venue: { id: leaf.id, type: leaf.type },
      is_tax_inclusive: schedule.product?.is_tax_inclusive ?? null,
    };
  }

  /**
   * When a gift card is already applied on the reservation, net due is (pre-gift total − gift),
   * capped so we never subtract more than the order total.
   */
  private reservationGrandAfterGift(
    reservation: { gift_card_applied?: boolean | null; gift_card_amount?: unknown } | null,
    preGiftGrand: number,
  ): number {
    const pre = this.roundMoney(preGiftGrand);
    if (!reservation?.gift_card_applied) return pre;
    const giftRaw = Number(reservation.gift_card_amount ?? 0);
    if (!Number.isFinite(giftRaw) || giftRaw <= 0) return pre;
    const applied = Math.min(giftRaw, Math.max(pre, 0));
    return this.roundMoney(Math.max(pre - applied, 0));
  }

  private normalizeBxgyType(raw: string | null | undefined): 'AMOUNT' | 'QUANTITY' {
    return raw === 'AMOUNT' ? 'AMOUNT' : 'QUANTITY';
  }

  private groupOffersByType(offers: Offer[]): { bank_offers: Offer[]; other_offers: Offer[] } {
    return {
      bank_offers: offers.filter(o => o.voucher_type === 'BANK_OFFER'),
      other_offers: offers.filter(o => o.voucher_type !== 'BANK_OFFER'),
    };
  }

  private mapVoucherToOffer(voucher: any, currentDay: string): Offer {
    const isPcb = Boolean(voucher.is_price_card_based);
    const valueStr = voucher.value != null ? String(voucher.value) : null;

    const applicability: ProductApplicability[] = (voucher.voucherApplicabilities ?? []).map(
      (app: any) => ({
        product_id: app.product_id,
        product_name: app.product?.name ?? null,
        ticket_class_id: app.ticket_class_id,
        ticket_class_name: app.ticket_class?.name ?? null,
        ticket_type_id: app.ticket_type_id,
        ticket_type_name: app.ticket_type?.name ?? null,
        business_unit_id: app.business_unit_id,
        sale_channel_type_id: app.sale_channel_id,
        sale_channel_type_name: app.sale_channel_type?.name ?? null,
        sale_channel_type_code: app.sale_channel_type?.code ?? null,
        price_card_id: app.price_card_id ?? null,
        price_card_name: app.price_card?.name ?? null,
      }),
    );

    const validDays = (voucher.valid_days ?? []).map((d: DayOfWeek) => d.toString());
    const bankIds = [
      ...new Set(
        ((voucher.voucherBankOffers as { bank_id: number }[] | undefined) ?? []).map(r =>
          Number(r.bank_id),
        ),
      ),
    ];

    return {
      voucher_id: voucher.id,
      code: voucher.code,
      name: voucher.name,
      description: voucher.description,
      voucher_type: voucher.voucher_type,
      voucher_status: voucher.voucher_status,
      discount_amount: !isPcb && voucher.value_type === 'FIXED_AMOUNT' ? valueStr : null,
      percent: !isPcb && voucher.value_type === 'PERCENTAGE' ? valueStr : null,
      max_discount_amount: voucher.max_discount_amount?.toString() ?? null,
      min_transaction_amount: voucher.min_transaction_amount?.toString() ?? null,
      valid_from: voucher.valid_from,
      valid_until: voucher.valid_until,
      time_start: voucher.time_start,
      time_end: voucher.time_end,
      value_type: voucher.value_type ?? null,
      bxgy_type: voucher.bxgy_type ?? null,
      buy_quantity: voucher.buy_quantity ?? null,
      get_quantity: voucher.get_quantity ?? null,
      is_price_card_based: isPcb,
      is_sponsored: false,
      applicability,
      valid_days: validDays,
      current_day: currentDay,
      bank_ids: bankIds,
    };
  }

  /**
   * Checks date bounds, blackout dates, day-of-week, and the intraday time window.
   * Used by both `getOffersByBankAndCard` (catalog check) and `validateVoucherForReservation`.
   */
  private buildVoucherDateTimeBoundary(
    datePart: Date,
    timePart: Date | null | undefined,
    boundary: 'start' | 'end',
  ): Date {
    const BUSINESS_TZ = 'Asia/Kolkata';
    const dateInIst = moment.utc(datePart).tz(BUSINESS_TZ).format('YYYY-MM-DD');
    const timeInIst = timePart
      ? moment.utc(timePart).format('HH:mm:ss.SSS')
      : boundary === 'start'
        ? '00:00:00.000'
        : '23:59:59.999';

    // Build the wall-clock datetime in IST, then convert to UTC Date for comparisons.
    return moment.tz(`${dateInIst} ${timeInIst}`, 'YYYY-MM-DD HH:mm:ss.SSS', BUSINESS_TZ).toDate();
  }

  private getVoucherEffectiveWindow(voucher: any): { startAt: Date; endAt: Date } {
    const startAt = this.buildVoucherDateTimeBoundary(
      new Date(voucher.valid_from as Date),
      voucher.time_start != null ? new Date(voucher.time_start as Date) : null,
      'start',
    );
    const endAt = this.buildVoucherDateTimeBoundary(
      new Date(voucher.valid_until as Date),
      voucher.time_end != null ? new Date(voucher.time_end as Date) : null,
      'end',
    );
    return { startAt, endAt };

  }

  private isVoucherTemporallyEligible(
    voucher: any,
    at: Date,
    dayOfWeek: DayOfWeek | null,
  ): boolean {
    const { startAt, endAt } = this.getVoucherEffectiveWindow(voucher);
 
    if (at < startAt || at > endAt) return false;


    const ymd = at.toISOString().split('T')[0] as string;
    if ((voucher.blackout_dates ?? []).some((d: string) => d === ymd || d.startsWith(ymd))) {
      return false;
    }

    const validDays: DayOfWeek[] = voucher.valid_days ?? [];
    if (validDays.length > 0 && dayOfWeek && !validDays.includes(dayOfWeek)) return false;

    return true;
  }

  /**
   * Returns true if the card (first6 / last4) matches at least one active BIN range across
   * the provided bank-offer rows. If no rows have any BIN ranges configured, every card is accepted.
   */
  private cardMatchesBankBins(
    cardFirst6: string,
    _cardLast4: string,
    voucherBankOffers: any[],
  ): boolean {
    // BIN validation uses only the first 6 digits (IIN/BIN6).
    // Some older data modeled a "start + end" as (first6 + last4); we now treat it as a 6-digit range.
    const toBin6 = (v: unknown): string => String(v ?? '').replace(/\D/g, '').slice(0, 6);
    const bin6 = toBin6(cardFirst6);
    if (bin6.length !== 6) return false;
    const bin6Num = Number(bin6);
    if (!Number.isFinite(bin6Num)) return false;

    for (const offer of voucherBankOffers) {
      for (const rel of offer.bin_ranges ?? []) {
        if (!rel.is_active || rel.is_deleted) continue;
        const bin = rel.bin_range;
        if (!bin?.is_active || bin.is_deleted || !bin.bin_start) continue;

        const startStr = toBin6(bin.bin_start);
        const endStr = toBin6(bin.bin_end);

        // Exact BIN match when no end is configured.
        if (!endStr) {
          if (bin6 === startStr) return true;
          continue;
        }

        // Range match (inclusive): start <= bin6 <= end
        const startNum = Number(startStr);
        const endNum = Number(endStr);
        if (!Number.isFinite(startNum) || !Number.isFinite(endNum)) continue;

        const min = Math.min(startNum, endNum);
        const max = Math.max(startNum, endNum);
        if (min <= bin6Num && bin6Num <= max) return true;
      }
    }
    return false;
  }

  private cartItemsAreWithinApplicabilityScope(
    reservationItems: any[],
    orgApps: any[],
    saleChannelId?: number | null,
    options?: { skipSchedulePriceCardMatch?: boolean; hasEventPricingVouchers?: boolean },
  ): boolean {
    // If any row is a wildcard, voucher applies to everything — skip whitelist
    const hasWildcard = orgApps.some(
      (a: any) =>
        a.product_id == null &&
        a.ticket_class_id == null &&
        a.ticket_type_id == null &&
        a.sale_channel_id == null &&
        a.price_card_id == null,
    );
    if (hasWildcard) return true; // ✅ wildcard = no restriction

    const allowedProductIds = orgApps.map((a: any) => a.product_id).filter((id: any) => id != null).map(Number);
    const allowedTicketClassIds = orgApps.map((a: any) => a.ticket_class_id).filter((id: any) => id != null).map(Number);
    const allowedTicketTypeIds = orgApps.map((a: any) => a.ticket_type_id).filter((id: any) => id != null).map(Number);
    const allowedSaleChannelIds = orgApps.map((a: any) => a.sale_channel_id).filter((id: any) => id != null).map(Number);
    const allowedPriceCardIds = orgApps.map((a: any) => a.price_card_id).filter((id: any) => id != null).map(Number);

    // sale_channel_id is session-level — check once, not per item
    if (allowedSaleChannelIds.length > 0 && saleChannelId != null) {
      if (!allowedSaleChannelIds.includes(Number(saleChannelId))) return false;
    }

    for (const item of reservationItems) {
      if (allowedProductIds.length > 0 && !allowedProductIds.includes(Number(item.product_id))) return false;
      if (allowedTicketClassIds.length > 0 && !allowedTicketClassIds.includes(Number(item.ticket_class_id ?? item.ticket_class?.id))) return false;
      if (allowedTicketTypeIds.length > 0 && !allowedTicketTypeIds.includes(Number(item.ticket_type_id ?? item.ticket_type?.id))) return false;
      if (allowedPriceCardIds.length > 0 && !options?.skipSchedulePriceCardMatch) {
        if (options?.hasEventPricingVouchers && this.reservationLineIsEvent(item)) {
          continue;
        }
        const itemPriceCardId = item.schedule?.price_card_id;
        if (itemPriceCardId == null || !allowedPriceCardIds.includes(Number(itemPriceCardId))) return false;
      }
    }

    return true;
  }
  
  /**
   * Checks every eligibility rule for a voucher against a reservation.
   * Throws a descriptive Error on the first failed condition.
   */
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
      saleChannelId
    } = params;


    if (voucher.is_deleted) throw new Error('This voucher was deleted');

    if (voucher.voucher_status !== 'ACTIVE') {
      throw new Error(`This voucher is not active. Current status: ${voucher.voucher_status}`);
    }



    if (!this.isVoucherTemporallyEligible(voucher, reservationDate, dayOfWeek)) {

      // Provide a more specific message for each sub-condition
      const { startAt, endAt } = this.getVoucherEffectiveWindow(voucher);
      if (reservationDate < startAt) {
        throw new Error(`This voucher is not valid yet. Valid from: ${startAt.toISOString()}`);
      }
      if (reservationDate > endAt) {
        throw new Error(`This voucher has expired. Valid until: ${endAt.toISOString()}`);
      }
      const ymd = reservationDate.toISOString().split('T')[0] as string;
      if ((voucher.blackout_dates ?? []).some((d: string) => d === ymd || d.startsWith(ymd))) {
        throw new Error('This voucher is not valid on this date (blackout date)');
      }
      const validDays: DayOfWeek[] = voucher.valid_days ?? [];
      if (validDays.length > 0 && dayOfWeek && !validDays.includes(dayOfWeek)) {
        const validDaysString = validDays.map((d: DayOfWeek) => d.toString()).join(', ');
        throw new Error(
          `Voucher is not valid on ${dayOfWeekString ?? 'this day'}. Valid days: ${validDaysString}`,
        );
      }
      throw new Error(
        `This voucher is valid only between ${startAt.toISOString()} and ${endAt.toISOString()}`,
      );
    }



    // --- Applicability ---
    if (this.isEventTypeVoucher(voucher)) {
      if (reservationItems?.length && prismaClient) {
        await this.validateEventVoucherApplicability(
          voucher,
          reservationItems,
          saleChannelId,
          prismaClient,
        );
      }
    } else {
      const applicabilities = voucher.voucherApplicabilities ?? [];
      if (applicabilities.length > 0) {
        const orgApps = applicabilities.filter((a: any) => a.organization_id === organizationId);
        if (orgApps.length === 0)
          throw new Error('This voucher is not applicable for this organization');

        // Strict whitelist check — reject if any cart item is outside applicability scope
        if (reservationItems?.length) {
          const withinScope = this.cartItemsAreWithinApplicabilityScope(
            reservationItems,
            orgApps,
            params.saleChannelId,
            {
              skipSchedulePriceCardMatch: Boolean(voucher.is_price_card_based),
              hasEventPricingVouchers: this.hasActiveEventPricingVouchers(voucher),
            },
          );
          if (!withinScope) {
            throw new Error(
              'One or more items in your cart are outside the applicability scope of this voucher',
            );
          }
        }

        const skipPriceCardMatch =
          Boolean(voucher.is_price_card_based) || this.hasActiveEventPricingVouchers(voucher);
        const hasMatch = orgApps.some((app: any) => {
          const allNull =
            app.product_id == null &&
            app.ticket_class_id == null &&
            app.ticket_type_id == null &&
            app.sale_channel_id == null &&
            app.price_card_id == null;
          if (allNull) return true;

          if (reservationItems?.length) {
            if (
              reservationItems.some(item =>
                this.reservationItemMatchesApplicability(
                  item,
                  app,
                  {
                    skipSchedulePriceCardMatch: skipPriceCardMatch,
                  },
                  saleChannelId,
                ),
              )
            ) {
              return true;
            }
          }

          // Fallback: field-by-field check across all items
          if (app.product_id != null && !productIds.includes(app.product_id)) return false;
          if (app.ticket_class_id != null && !ticketClassIds.includes(app.ticket_class_id))
            return false;
          if (app.ticket_type_id != null && !ticketTypeIds.includes(app.ticket_type_id))
            return false;
          if (app.sale_channel_id != null) {
            const matches = saleChannelId === app.sale_channel_id;
            if (!matches) return false;
          }
          if (app.price_card_id != null && !skipPriceCardMatch) {
            const matches =
              reservationItems?.some(
                i =>
                  i.schedule?.price_card_id != null &&
                  Number(i.schedule.price_card_id) === Number(app.price_card_id),
              ) ?? false;
            if (!matches) return false;
          }
          return true;
        });

        if (!hasMatch) {
          throw new Error(
            'This voucher is not applicable for the selected products, ticket classes, or ticket types',
          );
        }
      }
    }



    // --- BXGY minimum ticket quantity ---
    if (voucher.voucher_type === 'BXGY') {
      const bxgyType = this.normalizeBxgyType(voucher.bxgy_type);
      const buyQ = Number(voucher.buy_quantity) || 0;
      const getQ = Number(voucher.get_quantity) || 0;

      if (bxgyType === 'QUANTITY') {
        const minRequired =
          buyQ + getQ > 0 ? buyQ + getQ : getQ + 1;

        const qtyByTicketClass = new Map<number, number>();
        const items = reservationItems ?? [];

        if (this.isEventTypeVoucher(voucher)) {
          for (const item of items) {
            if (!this.reservationLineIsEvent(item)) continue;
            const cid = Number(item.ticket_class_id ?? item.ticket_class?.id);
            if (!Number.isFinite(cid)) continue;
            qtyByTicketClass.set(
              cid,
              (qtyByTicketClass.get(cid) ?? 0) + (Number(item.quantity) || 0),
            );
          }
        } else {
          const applicabilities = voucher.voucherApplicabilities ?? [];
          const orgApps = applicabilities.filter((a: any) => a.organization_id === organizationId);
          const skipPriceCardMatch =
            Boolean(voucher.is_price_card_based) || this.hasActiveEventPricingVouchers(voucher);

          const scopedTicketClassIds = [
            ...new Set(
              orgApps
                .map((a: any) => a.ticket_class_id)
                .filter((id: any) => id != null && Number(id) > 0)
                .map((id: any) => Number(id)),
            ),
          ];
          const restrictToScopedClasses = scopedTicketClassIds.length > 0;

          if (applicabilities.length === 0) {
            for (const item of items) {
              const cid = Number(item.ticket_class_id ?? item.ticket_class?.id);
              if (!Number.isFinite(cid)) continue;
              qtyByTicketClass.set(
                cid,
                (qtyByTicketClass.get(cid) ?? 0) + (Number(item.quantity) || 0),
              );
            }
          } else {
            for (const item of items) {
              const cid = Number(item.ticket_class_id ?? item.ticket_class?.id);
              if (!Number.isFinite(cid)) continue;

              const matchesApplicability = orgApps.some((app: any) =>
                this.reservationItemMatchesApplicability(
                  item,
                  app,
                  { skipSchedulePriceCardMatch: skipPriceCardMatch },
                  saleChannelId,
                ),
              );
              if (!matchesApplicability) continue;

              if (restrictToScopedClasses && !scopedTicketClassIds.includes(cid)) continue;

              qtyByTicketClass.set(
                cid,
                (qtyByTicketClass.get(cid) ?? 0) + (Number(item.quantity) || 0),
              );
            }
          }
        }

        const classQtyValues = [...qtyByTicketClass.values()];
        const maxSameClass =
          classQtyValues.length === 0 ? 0 : Math.max(...classQtyValues);
        const meetsSameClass = classQtyValues.some(q => q >= minRequired);

        if (!meetsSameClass) {
          throw new Error(
            `This offer requires at least ${minRequired} ticket(s) of the same ticket class within the voucher applicability (buy ${buyQ}, get ${getQ}; largest qualifying single-class quantity: ${maxSameClass})`,
          );
        }
      } else {
        const totalQty = (reservationItems ?? []).reduce(
          (s, i) => s + (Number(i.quantity) || 0),
          0,
        );
        const minRequired =
          buyQ + getQ > 0 ? buyQ + getQ : getQ + 1;

        if (totalQty < minRequired) {
          throw new Error(
            `This offer requires at least ${minRequired} ticket(s) in the cart (current: ${totalQty})`,
          );
        }
      }
    }



    // --- Value configuration completeness ---
    const priceCardBased = Boolean(voucher.is_price_card_based);
    if (!priceCardBased) {
      const needsValue =
        voucher.voucher_type === 'AMOUNT' ||
        (voucher.voucher_type === 'BXGY' && this.normalizeBxgyType(voucher.bxgy_type) === 'AMOUNT');
      if (needsValue && (!voucher.value_type || voucher.value == null)) {
        throw new Error('Voucher discount configuration is incomplete');
      }
    }


    // --- Minimum transaction amount ---
    if (reservationSubTotal !== undefined && voucher.min_transaction_amount != null) {
      const minAmt = Number(voucher.min_transaction_amount);
      if (reservationSubTotal < minAmt) {
        throw new Error(`Minimum transaction amount of ${minAmt} is required for this voucher`);
      }
    }

    // --- Fixed discount cannot exceed eligible cart amount ---
    // if (
    //   reservationItems?.length &&
    //   voucher.value != null &&
    //   (voucher.value_type === 'FIXED_AMOUNT' || voucher.value_type === 'FIXED')
    // ) {
    //   const eligibleItems = this.getEligibleReservationItemsForVoucher(
    //     voucher,
    //     reservationItems,
    //     organizationId,
    //   );
    //   const eligibleSubtotal = this.sumEligibleLineTotals(eligibleItems);
    //   const fixedDiscountValue = Number(voucher.value);

    //   if (Number.isFinite(fixedDiscountValue) && fixedDiscountValue > eligibleSubtotal) {
    //     throw new Error(
    //       `Fixed discount amount (${fixedDiscountValue}) cannot be greater than eligible cart amount (${this.roundMoney(eligibleSubtotal)})`,
    //     );
    //   }
    // }


    // --- Usage limits (requires DB access) ---
    if (prismaClient && reservationId !== undefined) {
      if (this.isEventTypeVoucher(voucher) && reservationItems?.length) {
        await this.validateEventVoucherScheduleRedemptions(
          prismaClient,
          voucher,
          reservationItems,
        );
      }

      if (voucher.max_redemptions != null) {
        const count = await prismaClient.booking_record.count({
          where: { voucher_id: voucher.id, is_deleted: false },
        });
        
        if (count >= voucher.max_redemptions) {
          throw new Error(
            `Voucher has reached maximum redemptions limit (${voucher.max_redemptions})`,
          );
        }
      }

      if (voucher.max_transactions != null) {
        const usedTransactions = await prismaClient.booking_record.groupBy({
          by: ['transaction_id'],
          where: {
            voucher_id: voucher.id,
            is_deleted: false,
            transaction_id: { not: null },
          },
        });
        const usedTxIds = new Set(
          usedTransactions
            .map((row: { transaction_id: number | null }) => row.transaction_id)
            .filter((id: number | null): id is number => id != null),
        );

        let currentTxId: number | null = null;
        if (reservationId) {
          const currentBooking = await prismaClient.booking_record.findFirst({
            where: { reservation_id: reservationId, is_deleted: false },
            select: { transaction_id: true },
          });
          currentTxId = currentBooking?.transaction_id ?? null;
        }

        const isNewTransaction =
          currentTxId == null || !usedTxIds.has(currentTxId);
        if (isNewTransaction && usedTxIds.size >= voucher.max_transactions) {
          throw new Error(
            `Voucher has reached maximum transactions limit (${voucher.max_transactions})`,
          );
        }
      }

      if (voucher.max_redemptions_per_user != null && (customerEmail || customerPhone)) {
        const count = await prismaClient.booking_record.count({
          where: {
            voucher_id: voucher.id,
            is_deleted: false,
            ...(customerEmail ? { customer_email: customerEmail } : { customer_phone: String(customerPhone) }),
          },
        });
        if (count >= voucher.max_redemptions_per_user) {
          throw new Error(
            `You have reached the maximum redemptions per user limit (${voucher.max_redemptions_per_user}) for this voucher`,
          );
        }
      }

      if (voucher.max_redemptions_per_day != null) {
        const dayStart = new Date(reservationDate);
        dayStart.setHours(0, 0, 0, 0);
        const dayEnd = new Date(reservationDate);
        dayEnd.setHours(23, 59, 59, 999);
        const count = await prismaClient.booking_record.count({
          where: {
            voucher_id: voucher.id,
            // booking_status: 'COMPLETED',
            is_deleted: false,
            booking_created_at: { gte: dayStart, lte: dayEnd },
          },
        });
        if (count >= voucher.max_redemptions_per_day) {
          throw new Error(
            `Voucher has reached maximum redemptions per day limit (${voucher.max_redemptions_per_day})`,
          );
        }
      }

      if (voucher.max_redemptions_per_week != null) {
        const weekStart = new Date(reservationDate);
        weekStart.setDate(weekStart.getDate() - weekStart.getDay());
        weekStart.setHours(0, 0, 0, 0);
        const weekEnd = new Date(weekStart);
        weekEnd.setDate(weekEnd.getDate() + 6);
        weekEnd.setHours(23, 59, 59, 999);
        const count = await prismaClient.booking_record.count({
          where: {
            voucher_id: voucher.id,
            is_deleted: false,
            booking_created_at: { gte: weekStart, lte: weekEnd },
          },
        });
        if (count >= voucher.max_redemptions_per_week) {
          throw new Error(
            `Voucher has reached maximum redemptions per week limit (${voucher.max_redemptions_per_week})`,
          );
        }
      }

      if (voucher.max_redemptions_per_month != null) {
        const monthStart = new Date(reservationDate.getFullYear(), reservationDate.getMonth(), 1);
        const monthEnd = new Date(reservationDate.getFullYear(), reservationDate.getMonth() + 1, 0);
        monthEnd.setHours(23, 59, 59, 999);
        const count = await prismaClient.booking_record.count({
          where: {
            voucher_id: voucher.id,
            is_deleted: false,
            booking_created_at: { gte: monthStart, lte: monthEnd },
          },
        });
        if (count >= voucher.max_redemptions_per_month) {
          throw new Error(
            `Voucher has reached maximum redemptions per month limit (${voucher.max_redemptions_per_month})`,
          );
        }
      }

      if (voucher.max_redemptions_per_year != null) {
        const yearStart = new Date(reservationDate.getFullYear(), 0, 1);
        const yearEnd = new Date(reservationDate.getFullYear(), 11, 31);
        yearEnd.setHours(23, 59, 59, 999);
        const count = await prismaClient.booking_record.count({
          where: {
            voucher_id: voucher.id,
            is_deleted: false,
            booking_created_at: { gte: yearStart, lte: yearEnd },
          },
        });
        if (count >= voucher.max_redemptions_per_year) {
          throw new Error(
            `Voucher has reached maximum redemptions per year limit (${voucher.max_redemptions_per_year})`,
          );
        }
      }

      if (voucher.min_cart_items != null && reservationItems) {
        const totalTickets = reservationItems.reduce((s, i) => s + (i.quantity || 0), 0);
        if (totalTickets < voucher.min_cart_items) {
          throw new Error(
            `Minimum ${voucher.min_cart_items} ticket(s) per redemption is required for this voucher`,
          );
        }
      }
    }
  }

  /**
   * Checks whether a single reservation line matches one `voucher_applicability_scope` row.
   * Called from `validateVoucherForReservation` and `pickApplicabilityForItem`.
   */
  private reservationItemMatchesApplicability(
    item: any,
    app: any,
    options?: { skipSchedulePriceCardMatch?: boolean },
    saleChannelId?: number | null,
  ): boolean {
    if (app.product_id != null && item.product_id !== app.product_id) return false;
    if (app.ticket_class_id != null && item.ticket_class_id !== app.ticket_class_id) return false;
    if (app.ticket_type_id != null && item.ticket_type_id !== app.ticket_type_id) return false;
    if (
      app.sale_channel_id != null &&
      saleChannelId !== app.sale_channel_id
    )
      return false;
    if (app.price_card_id != null && !options?.skipSchedulePriceCardMatch) {
      const schPc = item.schedule?.price_card_id ?? null;
      if (schPc == null || Number(schPc) !== Number(app.price_card_id)) return false;
    }
    return true;
  }

  private async cleanupExpiredLocks(tx: any): Promise<void> {
    await tx.offers_log.updateMany({
      where: {
        booking_status: 'LOCKED',
        created_at: { lt: new Date(Date.now() - 15 * 60 * 1000) },
        is_deleted: false,
      },
      data: { booking_status: 'EXPIRED' },
    });
  }

  // -------------------------------------------------------------------------
  // Discount calculation
  // -------------------------------------------------------------------------

  /** Lines that match organization-scoped voucher applicability (same rules as validation). */
  private getEligibleReservationItemsForVoucher(
    voucher: any,
    reservationItems: any[] | undefined,
    organizationId: number,
    saleChannelId?: number | null,
  ): any[] {
    const items = reservationItems ?? [];

    if (this.isEventTypeVoucher(voucher)) {
      return items.filter(item => this.reservationLineIsEvent(item));
    }

    const apps = voucher.voucherApplicabilities ?? [];
    const orgApps = apps.filter((a: any) => a.organization_id === organizationId);
    const skipPc =
      Boolean(voucher.is_price_card_based) || this.hasActiveEventPricingVouchers(voucher);

    if (apps.length === 0) {
      return [...items];
    }

    if (orgApps.length === 0) {
      return [];
    }

    return items.filter(item =>
      orgApps.some((app: any) =>
        this.reservationItemMatchesApplicability(
          item,
          app,
          { skipSchedulePriceCardMatch: skipPc },
          saleChannelId,
        ),
      ),
    );
  }

  /** Line monetary total for discount basis (prefer persisted line total). */
  private lineTotalForDiscount(item: any): number {
    const qty = Number(item.quantity) || 0;
    const fromTotal =
      item.total_price != null && item.total_price !== '' ? Number(item.total_price) : NaN;
    if (Number.isFinite(fromTotal)) return fromTotal;
    const unit = Number(item.unit_price ?? 0);
    const addons = Number(item.addon_amount ?? 0);
    return unit * qty + addons;
  }

  /** Line subtotal amount (pre-tax) for bank-offer discount basis. */
  private lineSubtotalForDiscount(item: any): number {
    const qty = Number(item.quantity) || 0;
    const unit = Number(item.unit_price ?? 0);
    const addons = Number(item.addon_amount ?? 0);
    return unit * qty + addons;
  }

  private sumEligibleLineTotals(eligibleItems: any[]): number {
    return eligibleItems.reduce((s, i) => s + this.lineTotalForDiscount(i), 0);
  }

  private sumEligibleLineSubtotals(eligibleItems: any[]): number {
    return eligibleItems.reduce((s, i) => s + this.lineSubtotalForDiscount(i), 0);
  }

  private getPerUnitAmountsForItem(item: any): number[] {
    const qty = Number(item.quantity) || 0;
    if (qty <= 0) return [];
    const lineTotal = this.lineTotalForDiscount(item);
    if (!Number.isFinite(lineTotal) || lineTotal <= 0) return [];
    const unitAmount = lineTotal / qty;
    return Array.from({ length: qty }, () => unitAmount);
  }

  private computeBxgyQuantityDiscount(voucher: any, eligibleItems: any[], eligibleSubtotal: number): number {
    const buyQ = Number(voucher.buy_quantity) || 0;
    const getQ = Number(voucher.get_quantity) || 0;

    // BXGY quantity qualification is same-class; compute discount bundles per class.
    const unitAmountsByClass = new Map<number, number[]>();
    for (const item of eligibleItems) {
      const classId = Number(item.ticket_class_id ?? item.ticket_class?.id);
      if (!Number.isFinite(classId)) continue;
      const units = this.getPerUnitAmountsForItem(item);
      if (units.length === 0) continue;
      const existing = unitAmountsByClass.get(classId) ?? [];
      existing.push(...units);
      unitAmountsByClass.set(classId, existing);
    }

    const bxgyType = this.normalizeBxgyType(voucher.bxgy_type);
    if (bxgyType === 'AMOUNT') {
      if (buyQ <= 0 || getQ <= 0) return 0;
      const groupSize = buyQ + getQ;
      if (groupSize <= 0) return 0;

      const discountedUnitAmounts: number[] = [];
      for (const unitAmounts of unitAmountsByClass.values()) {
        if (unitAmounts.length < groupSize) continue;
        const sortedAsc = [...unitAmounts].sort((a, b) => a - b);
        const groupCount = Math.floor(sortedAsc.length / groupSize);
        if (groupCount <= 0) continue;
        const discountedUnits = groupCount * getQ;
        discountedUnitAmounts.push(...sortedAsc.slice(0, discountedUnits));
      }

      if (discountedUnitAmounts.length === 0) return 0;

      let rawDiscount = 0;
      if (voucher.value_type === 'PERCENTAGE' && voucher.value != null) {
        const pct = Number(voucher.value) || 0;
        const discountedBase = discountedUnitAmounts.reduce((s, x) => s + x, 0);
        rawDiscount = (discountedBase * pct) / 100;
      } else if (voucher.value_type === 'FIXED_AMOUNT' && voucher.value != null) {
        const perUnitDiscount = Number(voucher.value) || 0;
        rawDiscount = discountedUnitAmounts.reduce((s, x) => s + Math.min(perUnitDiscount, x), 0);
      }

      const cap = voucher.max_discount_amount ? Number(voucher.max_discount_amount) : Infinity;
      return Math.min(rawDiscount, cap, eligibleSubtotal);
    }

    if (getQ <= 0) return 0;
    const groupSize = buyQ + getQ > 0 ? buyQ + getQ : getQ + 1;
    if (groupSize <= 0) return 0;

    const discountedUnitAmounts: number[] = [];
    for (const unitAmounts of unitAmountsByClass.values()) {
      if (unitAmounts.length < groupSize) continue;
      const sortedAsc = [...unitAmounts].sort((a, b) => a - b);
      const groupCount = Math.floor(sortedAsc.length / groupSize);
      const discountedUnits = groupCount * getQ;
      discountedUnitAmounts.push(...sortedAsc.slice(0, discountedUnits));
    }

    if (discountedUnitAmounts.length === 0) return 0;

    let rawDiscount = 0;
    if (voucher.value_type === 'PERCENTAGE' && voucher.value != null) {
      const pct = Number(voucher.value) || 0;
      const discountedBase = discountedUnitAmounts.reduce((s, x) => s + x, 0);
      rawDiscount = (discountedBase * pct) / 100;
    } else if (voucher.value_type === 'FIXED_AMOUNT' && voucher.value != null) {
      const perUnitDiscount = Number(voucher.value) || 0;
      rawDiscount = discountedUnitAmounts.reduce((s, x) => s + Math.min(perUnitDiscount, x), 0);
    } else {
      // Default buy-X-get-Y free behavior when value_type/value are not configured.
      rawDiscount = discountedUnitAmounts.reduce((s, x) => s + x, 0);
    }

    const cap = voucher.max_discount_amount ? Number(voucher.max_discount_amount) : Infinity;
    return Math.min(rawDiscount, cap, eligibleSubtotal);
  }

  /**
   * Discount is computed only on lines matching voucher applicability, not the full cart.
   * Price-card-based vouchers return 0 here (discount is in repriced line amounts).
   */
  private computeDiscountAmount(
    voucher: any,
    reservationItems: any[],
    organizationId: number,
    saleChannelId?: number | null,
  ): number {
    if (voucher.is_price_card_based || this.usesEventPricingDiscount(voucher)) return 0;

    const eligibleItems = this.getEligibleReservationItemsForVoucher(
      voucher,
      reservationItems,
      organizationId,
      saleChannelId
    );
    const eligibleSubtotal =
      voucher.voucher_type === 'BANK_OFFER'
        ? this.sumEligibleLineSubtotals(eligibleItems) // BANK_OFFER applies on subtotal (pre-tax)
        : this.sumEligibleLineTotals(eligibleItems);

    const applyPercentageOrFixed = (vt: string, value: number): number => {
      if (vt === 'FIXED_AMOUNT') return Math.min(value, eligibleSubtotal);
      if (vt === 'PERCENTAGE') {
        const raw = (eligibleSubtotal * value) / 100;
        const cap = voucher.max_discount_amount ? Number(voucher.max_discount_amount) : Infinity;
        return Math.min(raw, cap, eligibleSubtotal);
      }
      return 0;
    };

    if (voucher.voucher_type === 'BANK_OFFER') {
      if (!voucher.value_type || voucher.value == null) return 0;
      return applyPercentageOrFixed(voucher.value_type, Number(voucher.value));
    }

    if (voucher.voucher_type === 'BXGY') {
      if (this.normalizeBxgyType(voucher.bxgy_type) === 'AMOUNT') {
        if (!voucher.value_type || voucher.value == null) {
          throw new Error('Voucher discount configuration is incomplete');
        }
        return this.computeBxgyQuantityDiscount(voucher, eligibleItems, eligibleSubtotal);
      }
      return this.computeBxgyQuantityDiscount(voucher, eligibleItems, eligibleSubtotal);
    }

    // AMOUNT voucher (non-price-card)
    if (!voucher.value_type || voucher.value == null) {
      throw new Error('Voucher discount configuration is incomplete');
    }
    return applyPercentageOrFixed(voucher.value_type, Number(voucher.value));
  }

  private resolveDiscountBasis(voucher: any): string {
    if (voucher.is_price_card_based) return 'PRICE_CARD';
    if (this.usesEventPricingDiscount(voucher)) return 'EVENT_PRICING';
    if (voucher.voucher_type === 'BANK_OFFER') return 'BANK_OFFER';
    if (voucher.voucher_type === 'BXGY') return 'BXGY';
    return voucher.value_type || '';
  }

  // -------------------------------------------------------------------------
  // Price-card repricing (apply path)
  // -------------------------------------------------------------------------

  private async repriceReservationLines(
    tx: Prisma.TransactionClient,
    voucher: any,
    reservationId: string,
    reservationItemsSnapshot: any[],
    saleChannelId?: number | null,
  ): Promise<{ sub_total: number; tax_amount: number }> {
    const items = await tx.reservation_item.findMany({
      where: { reservation_id: reservationId, is_deleted: false, is_active: true },
      select: {
        id: true,
        schedule_id: true,
        product_id: true,
        product_type: true,
        ticket_class_id: true,
        ticket_type_id: true,
        quantity: true,
        addon_amount: true,
        course_session_count: true,
        private_session_slots: true,
        private_session_config_id: true,
        product: { select: { product_type: true } },
        schedule: {
          select: {
            schedulePriceCards: {
              select: {
                price_card_id: true,
                sale_channel_id: true,
              },
            },
          },
        },
      },
    });

    const snapById = new Map(reservationItemsSnapshot.map((r: any) => [r.id, r]));
    const apps: any[] = voucher.voucherApplicabilities ?? [];
    const hasEventV = this.usesEventPricingDiscount(voucher);
    const eventTypeVoucher = this.isEventTypeVoucher(voucher);
    const saleCh =
      saleChannelId != null && Number.isFinite(Number(saleChannelId)) && Number(saleChannelId) > 0
        ? Number(saleChannelId)
        : 0;

    let repricedLineCount = 0;

    for (const item of items) {
      const snap = snapById.get(item.id);
      const itemForMatch = snap ? { ...item, schedule: snap.schedule ?? item.schedule } : item;

      if (this.reservationLineIsEvent(item)) {
        if (!hasEventV) {
          continue;
        }
        if (saleCh <= 0) {
          throw new Error('Sale channel is required to reprice event tickets for this voucher');
        }
        if (!eventTypeVoucher && apps.length > 0) {
          const scopeMatch = apps.some((app: any) =>
            this.reservationItemMatchesApplicability(
              itemForMatch,
              app,
              { skipSchedulePriceCardMatch: true },
              saleChannelId,
            ),
          );
          if (!scopeMatch) continue;
        }

        const eventResolved = await this.resolveEventPricingForVoucherLine(
          tx,
          voucher.id,
          item.schedule_id,
          item.ticket_class_id,
          item.ticket_type_id,
          saleCh,
        );
        if (!eventResolved) continue;

        repricedLineCount += 1;
        await this.persistItemPricing(tx, reservationId, item, eventResolved.unit_price, {
          unit_price: eventResolved.unit_price,
          venue: eventResolved.venue,
          is_tax_inclusive: eventResolved.is_tax_inclusive,
          event_pricing_id: eventResolved.event_pricing_id,
        });
        continue;
      }

      if (eventTypeVoucher) {
        continue;
      }

      const matches = apps
        .filter(
          (a: any) =>
            a &&
            a.price_card_id != null &&
            Number(a.price_card_id) > 0 &&
            this.reservationItemMatchesApplicability(
              itemForMatch,
              a,
              {
                skipSchedulePriceCardMatch: Boolean(voucher.is_price_card_based),
              },
              saleChannelId,
            ),
        )
        .sort((a: any, b: any) => {
          const aFields = [a?.product_id, a?.ticket_class_id, a?.ticket_type_id, a?.sale_channel_id];
          const bFields = [b?.product_id, b?.ticket_class_id, b?.ticket_type_id, b?.sale_channel_id];
          const aMatchLength = aFields.filter(v => v != null).length;
          const bMatchLength = bFields.filter(v => v != null).length;
          return bMatchLength - aMatchLength;
        });
      const app = matches[0] ?? null;
      if (!app) {
        continue;
      }

      repricedLineCount += 1;

      const priceCardId = Number(app.price_card_id);
      const priceResult = await this.getPriceFromPriceCard(
        tx,
        priceCardId,
        item.product_id,
        item.ticket_class_id,
        item.ticket_type_id,
      );
      const unitFromCard = Number(priceResult.unit_price ?? 0);
      if (!Number.isFinite(unitFromCard) || unitFromCard <= 0) {
        throw new Error(
          `No unit price found on voucher price card ${priceCardId} for product ${item.product_id} (class ${item.ticket_class_id}, type ${item.ticket_type_id})`,
        );
      }
      await this.persistItemPricing(tx, reservationId, item, unitFromCard, {
        ...priceResult,
        event_pricing_id: null,
      });
    }

    if (repricedLineCount === 0) {
      throw new Error(
        'No reservation lines match this voucher applicability; nothing was repriced',
      );
    }
    return this.aggregateReservationTotals(tx, reservationId);
  }

  private async repriceLinesToNaturalSchedulePricing(
    tx: Prisma.TransactionClient,
    reservationId: string,
    saleChannelHint?: number | null,
  ): Promise<{ sub_total: number; tax_amount: number }> {
    const items = await tx.reservation_item.findMany({
      where: { reservation_id: reservationId, is_deleted: false, is_active: true },
      select: {
        id: true,
        schedule_id: true,
        product_id: true,
        product_type: true,
        ticket_class_id: true,
        ticket_type_id: true,
        quantity: true,
        addon_amount: true,
        course_session_count: true,
        private_session_slots: true,
        product: { select: { product_type: true } },
      },
    });

    for (const item of items) {
      if (this.reservationLineIsEvent(item)) {
        const sch = await tx.schedule.findFirst({
          where: { id: item.schedule_id, is_deleted: false },
          select: {
            schedulePriceCards: { select: { sale_channel_id: true } },
          },
        });
        const inferred = this.inferSaleChannelFromScheduleRow(sch);
        const saleCh =
          saleChannelHint != null &&
          Number.isFinite(Number(saleChannelHint)) &&
          Number(saleChannelHint) > 0
            ? Number(saleChannelHint)
            : inferred;
        if (!saleCh || saleCh <= 0) {
          throw new Error(
            `Cannot resolve sale channel to restore REGULAR event pricing for reservation item ${item.id}`,
          );
        }
        const priceResult = await this.resolveEventPricingRegularForLine(
          tx,
          item.schedule_id,
          item.ticket_class_id,
          item.ticket_type_id,
          saleCh,
        );
        if (!priceResult) {
          throw new Error(
            `No REGULAR event_pricing found for reservation item ${item.id} (schedule ${item.schedule_id})`,
          );
        }
        await this.persistItemPricing(tx, reservationId, item, priceResult.unit_price, {
          unit_price: priceResult.unit_price,
          venue: priceResult.venue,
          is_tax_inclusive: priceResult.is_tax_inclusive,
          event_pricing_id: priceResult.event_pricing_id,
        });
        continue;
      }

      // Resolve price card from schedule → event_config by schedule → event_config by slot
      const sch = await tx.schedule.findFirst({
        where: { id: item.schedule_id, is_deleted: false },
        select: {
          schedulePriceCards: {
            select: {
              price_card_id: true,
            },
          },
          product_id: true,
          start_datetime: true,
          product_time_slot: { select: { time_slot_range_id: true } },
        },
      });

      let naturalCardId: number | null = null;
      if (sch?.schedulePriceCards?.[0]?.price_card_id) {
        naturalCardId = Number(sch.schedulePriceCards?.[0]?.price_card_id);
      } else {
        const ecBySchedule = await tx.event_config.findFirst({
          where: { schedule_id: item.schedule_id, is_deleted: false },
          select: { price_card_id: true },
        });
        if (ecBySchedule?.price_card_id) {
          naturalCardId = Number(ecBySchedule.price_card_id);
        } else {
          const rangeId = sch?.product_time_slot?.time_slot_range_id;
          if (sch?.product_id != null && rangeId != null) {
            const ecBySlot = await tx.event_config.findFirst({
              where: {
                product_id: sch.product_id,
                start_datetime: sch.start_datetime,
                is_deleted: false,
              },
              select: { price_card_id: true },
            });
            if (ecBySlot?.price_card_id) naturalCardId = Number(ecBySlot.price_card_id);
          }
        }
      }

      if (naturalCardId == null) {
        throw new Error(
          `Cannot resolve natural price card for reservation item ${item.id} (schedule ${item.schedule_id})`,
        );
      }

      const priceResult = await this.getPriceFromPriceCard(
        tx,
        naturalCardId,
        item.product_id,
        item.ticket_class_id,
        item.ticket_type_id,
      );
      const unitFromCard = Number(priceResult.unit_price ?? 0);
      if (!Number.isFinite(unitFromCard) || unitFromCard <= 0) {
        throw new Error(
          `No unit price on natural price card ${naturalCardId} for product ${item.product_id} (class ${item.ticket_class_id}, type ${item.ticket_type_id})`,
        );
      }
      await this.persistItemPricing(tx, reservationId, item, unitFromCard, {
        ...priceResult,
        event_pricing_id: null,
      });
    }

    return this.aggregateReservationTotals(tx, reservationId);
  }

  // -------------------------------------------------------------------------
  // Price-card rollback (remove path)
  // -------------------------------------------------------------------------

  private async capturePriceCardRollbackSnapshot(
    tx: Prisma.TransactionClient,
    reservationId: string,
    saleChannelId?: number | null,
  ): Promise<PriceCardVoucherRollback> {
    const res = await tx.reservation.findFirst({
      where: { id: reservationId },
      select: { sub_total: true, tax_amount: true },
    });
    const items = await tx.reservation_item.findMany({
      where: { reservation_id: reservationId, is_deleted: false, is_active: true },
      select: {
        id: true,
        unit_price: true,
        tax_amount: true,
        total_price: true,
        is_tax_exclusive: true,
        event_pricing_id: true,
      },
    });

    const lines: PriceCardVoucherRollback['lines'] = [];
    for (const row of items) {
      const taxRows = await tx.reservation_item_tax.findMany({
        where: { reservation_item_id: row.id, is_deleted: false },
        select: { tax_type_id: true, tax_nature: true, tax_value: true, tax_amount: true },
      });
      lines.push({
        reservation_item_id: row.id,
        unit_price: Number(row.unit_price),
        tax_amount: Number(row.tax_amount ?? 0),
        total_price: Number(row.total_price ?? 0),
        is_tax_exclusive: row.is_tax_exclusive,
        event_pricing_id:
          row.event_pricing_id != null && Number.isFinite(Number(row.event_pricing_id))
            ? Number(row.event_pricing_id)
            : null,
        taxes: taxRows.map(t => ({
          tax_type_id: t.tax_type_id as number,
          tax_nature: t.tax_nature != null ? String(t.tax_nature) : null,
          tax_value: Number(t.tax_value ?? 0),
          tax_amount: Number(t.tax_amount ?? 0),
        })),
      });
    }

    return {
      version: 1,
      reservation_sub_total: Number(res?.sub_total ?? 0),
      reservation_tax_amount: Number(res?.tax_amount ?? 0),
      sale_channel_id: saleChannelId ?? null,
      lines,
    };
  }

  private async restoreFromRollbackSnapshot(
    tx: Prisma.TransactionClient,
    reservationId: string,
    snapshot: PriceCardVoucherRollback,
  ): Promise<{ sub_total: number; tax_amount: number }> {
    for (const line of snapshot.lines) {
      await tx.reservation_item.update({
        where: { id: line.reservation_item_id },
        data: {
          unit_price: new Prisma.Decimal(this.roundMoney(line.unit_price)),
          tax_amount: new Prisma.Decimal(this.roundMoney(line.tax_amount)),
          total_price: new Prisma.Decimal(this.roundMoney(line.total_price)),
          is_tax_exclusive: line.is_tax_exclusive,
          event_pricing_id:
            line.event_pricing_id != null && Number.isFinite(Number(line.event_pricing_id))
              ? Number(line.event_pricing_id)
              : null,
        },
      });

      const taxTypeIds = line.taxes.map(t => t.tax_type_id).filter(id => id != null);
      if (taxTypeIds.length > 0) {
        await tx.reservation_item_tax.updateMany({
          where: {
            reservation_item_id: line.reservation_item_id,
            is_deleted: false,
            tax_type_id: { notIn: taxTypeIds },
          },
          data: { is_deleted: true, is_active: false },
        });
      } else {
        await tx.reservation_item_tax.updateMany({
          where: { reservation_item_id: line.reservation_item_id, is_deleted: false },
          data: { is_deleted: true, is_active: false },
        });
      }

      for (const t of line.taxes) {
        const amt = this.roundMoney(t.tax_amount);
        await tx.reservation_item_tax.upsert({
          where: {
            reservation_item_tax_unique: {
              reservation_item_id: line.reservation_item_id,
              tax_type_id: t.tax_type_id,
            },
          },
          create: {
            reservation_id: reservationId,
            reservation_item_id: line.reservation_item_id,
            tax_type_id: t.tax_type_id,
            tax_nature: (t.tax_nature as TaxType) ?? undefined,
            tax_value: t.tax_value,
            tax_amount: amt,
          },
          update: {
            tax_nature: (t.tax_nature as TaxType) ?? undefined,
            tax_value: t.tax_value,
            tax_amount: amt,
            is_active: true,
            is_deleted: false,
          },
        });
      }
    }

    return {
      sub_total: this.roundMoney(snapshot.reservation_sub_total),
      tax_amount: this.roundMoney(snapshot.reservation_tax_amount),
    };
  }

  // -------------------------------------------------------------------------
  // Low-level pricing primitives (called from repricing methods above)
  // -------------------------------------------------------------------------

  private async getPriceFromPriceCard(
    tx: Prisma.TransactionClient,
    priceCardId: number,
    productId: number,
    ticketClassId: number,
    ticketTypeId: number,
  ): Promise<{
    unit_price: number | null;
    venue: { id: number; type: VenueType } | null;
    is_tax_inclusive: boolean | null;
  }> {
    const priceCard = await tx.price_card.findFirst({
      where: { id: priceCardId, is_deleted: false, is_active: true },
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

    const row = priceCard?.priceCardClasses?.[0];
    const priceOnClass = priceCard?.price_on_class !== false;
    let unitPrice = 0;
    if (row) {
      if (priceOnClass) {
        unitPrice = Number(row.price ?? 0);
      } else {
        const types = row.priceCardTicketTypes ?? [];
        const tt =
          ticketTypeId != null && Number.isFinite(ticketTypeId) && ticketTypeId > 0
            ? ticketTypeId
            : 0;
        if (tt > 0) {
          unitPrice = Number(types.find(t => t.ticket_type_id === tt)?.price ?? 0);
        }
        if (!Number.isFinite(unitPrice) || unitPrice <= 0) {
          const sorted = [...types].sort((a, b) => Number(a.price) - Number(b.price));
          unitPrice = Number(sorted[0]?.price ?? 0);
        }
      }
    }

    const product = await tx.product.findFirst({
      where: { id: productId, is_deleted: false },
      select: {
        is_tax_inclusive: true,
        business_unit_id: true,
        location_id: true,
        sub_location_id: true,
      },
    });

    // Resolve leaf venue: sub_location > location > business_unit
    let venue: { id: number; type: VenueType } | null = null;
    if (product?.business_unit_id) {
      if (product.sub_location_id) {
        venue = { id: product.sub_location_id, type: VenueType.SUB_LOCATION };
      } else if (product.location_id) {
        venue = { id: product.location_id, type: VenueType.LOCATION };
      } else {
        venue = { id: product.business_unit_id, type: VenueType.BUSINESS_UNIT };
      }
    }

    return { unit_price: unitPrice, venue, is_tax_inclusive: product?.is_tax_inclusive ?? null };
  }

  private async loadVenueTaxDefs(
    tx: Prisma.TransactionClient,
    venue: { id: number; type: VenueType },
  ): Promise<{ tax_type_id: number; tax_type: TaxType; tax_value: number; tax_name: string }[]> {
    const selectShape = {
      tax_type_id: true,
      tax_type: { select: { type: true, value: true, name: true } },
    };
    const mapRows = (rows: any[]) =>
      rows.map(t => ({
        tax_type_id: t.tax_type_id,
        tax_type: t.tax_type.type,
        tax_value: t.tax_type.value,
        tax_name: t.tax_type.name,
      }));

    switch (venue.type) {
      case VenueType.BUSINESS_UNIT:
        return mapRows(
          await tx.business_unit_tax_type.findMany({
            where: { business_unit_id: venue.id, is_deleted: false, is_active: true },
            select: selectShape,
          }),
        );
      case VenueType.LOCATION:
        return mapRows(
          await tx.location_tax_type.findMany({
            where: { location_id: venue.id, is_deleted: false, is_active: true },
            select: selectShape,
          }),
        );
      case VenueType.SUB_LOCATION:
        return mapRows(
          await tx.sub_location_tax_type.findMany({
            where: { sub_location_id: venue.id, is_deleted: false, is_active: true },
            select: selectShape,
          }),
        );
      default:
        return [];
    }
  }

  private async persistItemPricing(
    tx: Prisma.TransactionClient,
    reservationId: string,
    item: {
      id: number;
      product_id: number;
      private_session_slots: unknown;
      course_session_count: number | null;
      quantity: unknown;
      addon_amount: unknown;
    },
    unitFromCard: number,
    priceResult: {
      unit_price: number | null;
      venue: { id: number; type: VenueType } | null;
      is_tax_inclusive: boolean | null;
      event_pricing_id?: number | null;
    },
  ): Promise<void> {
    const product = await tx.product.findFirst({
      where: { id: item.product_id, is_deleted: false },
      select: { product_type: true, is_tax_inclusive: true },
    });

    if (product?.product_type === product_type.PRIVATE_SESSION) {
      const slots = item.private_session_slots as unknown;
      if (Array.isArray(slots) && slots.length > 0) {
        throw new Error(
          'Price card repricing is not supported for private session bookings with slot-based pricing',
        );
      }
    }

    const qty = Number(item.quantity || 0);
    const addonAmount = Number(item.addon_amount || 0);

    let baseItemPrice = unitFromCard * qty;
    let finalUnitPriceStored = unitFromCard;

    if (product?.product_type === product_type.COURSE && item.course_session_count) {
      const sessionCount = Number(item.course_session_count);
      baseItemPrice = unitFromCard * sessionCount;
      finalUnitPriceStored = baseItemPrice;
    }

    if (!priceResult.venue?.id)
      throw new Error('Product venue was not found for price card repricing');

    const taxDefs = await this.loadVenueTaxDefs(tx, priceResult.venue);
    const isTaxInclusive = Boolean(
      priceResult.is_tax_inclusive ?? product?.is_tax_inclusive ?? false,
    );
    const taxableAmount = baseItemPrice + addonAmount;

    const taxes = taxDefs.map(t => ({ ...t, tax_amount: 0 as number }));
    let totalTaxAmount: number;
    let totalPrice: number;

    if (isTaxInclusive) {
      const totalPercent = taxes
        .filter(t => t.tax_type === TaxType.PERCENTAGE)
        .reduce((s, t) => s + t.tax_value, 0);
      const totalFixed = taxes
        .filter(t => t.tax_type === TaxType.FIXED)
        .reduce((s, t) => s + t.tax_value, 0);
      const baseAmount =
        totalPercent > 0
          ? (taxableAmount - totalFixed) / (1 + totalPercent / 100)
          : taxableAmount - totalFixed;
      for (const tax of taxes) {
        tax.tax_amount =
          tax.tax_type === TaxType.PERCENTAGE ? (tax.tax_value / 100) * baseAmount : tax.tax_value;
      }
    } else {
      for (const tax of taxes) {
        tax.tax_amount =
          tax.tax_type === TaxType.PERCENTAGE
            ? (tax.tax_value / 100) * taxableAmount
            : tax.tax_value;
      }
    }

    totalTaxAmount = taxes.reduce((s, t) => s + t.tax_amount, 0);
    totalPrice = isTaxInclusive
      ? taxableAmount // base + tax already included
      : taxableAmount + totalTaxAmount;

    // When tax-inclusive, re-derive totalPrice correctly
    if (isTaxInclusive) {
      const baseAmount =
        taxes.length > 0
          ? taxableAmount -
            taxes.filter(t => t.tax_type === TaxType.FIXED).reduce((s, t) => s + t.tax_value, 0)
          : taxableAmount;
      const totalPercent = taxes
        .filter(t => t.tax_type === TaxType.PERCENTAGE)
        .reduce((s, t) => s + t.tax_value, 0);
      const actualBase = totalPercent > 0 ? baseAmount / (1 + totalPercent / 100) : baseAmount;
      totalPrice = actualBase + totalTaxAmount;
    }

    const totalTaxRounded = this.roundMoney(totalTaxAmount);
    const totalPriceRounded = this.roundMoney(totalPrice);

    const eventPricingId =
      priceResult.event_pricing_id != null &&
      Number.isFinite(Number(priceResult.event_pricing_id)) &&
      Number(priceResult.event_pricing_id) > 0
        ? Number(priceResult.event_pricing_id)
        : null;

    await tx.reservation_item.update({
      where: { id: item.id },
      data: {
        unit_price: new Prisma.Decimal(this.roundMoney(finalUnitPriceStored)),
        tax_amount: new Prisma.Decimal(totalTaxRounded),
        total_price: new Prisma.Decimal(totalPriceRounded),
        is_tax_exclusive: !isTaxInclusive,
        event_pricing_id: eventPricingId,
      },
    });

    const newTaxTypeIds = taxes.map(t => t.tax_type_id);
    if (newTaxTypeIds.length > 0) {
      await tx.reservation_item_tax.updateMany({
        where: {
          reservation_item_id: item.id,
          is_deleted: false,
          tax_type_id: { notIn: newTaxTypeIds },
        },
        data: { is_deleted: true, is_active: false },
      });
    } else {
      await tx.reservation_item_tax.updateMany({
        where: { reservation_item_id: item.id, is_deleted: false },
        data: { is_deleted: true, is_active: false },
      });
    }

    for (const tax of taxes) {
      const amt = this.roundMoney(tax.tax_amount);
      await tx.reservation_item_tax.upsert({
        where: {
          reservation_item_tax_unique: {
            reservation_item_id: item.id,
            tax_type_id: tax.tax_type_id,
          },
        },
        create: {
          reservation_id: reservationId,
          reservation_item_id: item.id,
          tax_type_id: tax.tax_type_id,
          tax_nature: tax.tax_type,
          tax_value: tax.tax_value,
          tax_amount: amt,
        },
        update: { tax_value: tax.tax_value, tax_amount: amt, is_active: true, is_deleted: false },
      });
    }
  }

  private async aggregateReservationTotals(
    tx: Prisma.TransactionClient,
    reservationId: string,
  ): Promise<{ sub_total: number; tax_amount: number }> {
    const items = await tx.reservation_item.findMany({
      where: { reservation_id: reservationId, is_deleted: false, is_active: true },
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
    for (const row of items) {
      const base = Number(row.unit_price) * Number(row.quantity) + Number(row.addon_amount || 0);
      sub_total += row.is_tax_exclusive
        ? base
        : this.roundMoney(base - Number(row.tax_amount || 0));
      tax_amount += Number(row.tax_amount || 0);
    }
    return { sub_total: this.roundMoney(sub_total), tax_amount: this.roundMoney(tax_amount) };
  }

  // -------------------------------------------------------------------------
  // Bank offer metadata snapshot
  // -------------------------------------------------------------------------

  private async resolveBankOfferSnapshot(
    tx: Prisma.TransactionClient,
    voucherId: number,
    bankId: number,
    cardFirst6: string,
    cardLast4: string,
  ): Promise<{
    bank_id: number;
    bank_name: string | null;
    card_network_id: number | null;
    card_network_name: string | null;
    bin_range_id: number | null;
    bin_range_name: string | null;
    bin_range_start: string | null;
    bin_range_end: string | null;
  }> {
    const bank = await tx.bank.findFirst({
      where: { id: bankId, is_deleted: false },
      select: { id: true, name: true },
    });

    const vbo = await tx.voucher_bank_offer.findFirst({
      where: { voucher_id: voucherId, bank_id: bankId },
      include: {
        bin_ranges: {
          where: { is_active: true, is_deleted: false },
          include: {
            bin_range: {
              select: {
                id: true,
                name: true,
                bin_start: true,
                bin_end: true,
                is_active: true,
                is_deleted: true,
              },
            },
          },
        },
        card_networks: {
          where: { card_network: { is_deleted: false, is_active: true } },
          include: { card_network: { select: { id: true, name: true } } },
        },
      },
    });

    const firstCn = vbo?.card_networks?.find(r => r.card_network)?.card_network ?? null;

    // Find matching BIN range row
    let matched: {
      id: number;
      name: string | null;
      bin_start: string;
      bin_end: string | null;
    } | null = null;
    for (const rel of vbo?.bin_ranges ?? []) {
      if (!rel.is_active || rel.is_deleted) continue;
      const bin = rel.bin_range as any;
      if (!bin?.is_active || bin.is_deleted || !bin.bin_start) continue;
      if (
        !bin.bin_end
          ? cardFirst6 === bin.bin_start
          : cardFirst6 === bin.bin_start && cardLast4 === bin.bin_end
      ) {
        matched = { id: bin.id, name: bin.name, bin_start: bin.bin_start, bin_end: bin.bin_end };
        break;
      }
    }

    return {
      bank_id: bankId,
      bank_name: bank?.name ?? null,
      card_network_id: firstCn?.id ?? null,
      card_network_name: firstCn?.name ?? null,
      bin_range_id: matched?.id ?? null,
      bin_range_name: matched?.name ?? null,
      bin_range_start: matched?.bin_start ?? null,
      bin_range_end: matched?.bin_end ?? null,
    };
  }
}
