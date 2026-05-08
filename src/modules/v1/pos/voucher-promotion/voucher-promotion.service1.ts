// import { prisma } from '@/config/prisma';
// import {
//   BankListItem,
//   GetOffersParams,
//   GetOffersByBankCardParams,
//   Offer,
//   ProductApplicability,
//   ApplyVoucherPayload,
//   ApplyVoucherResponse,
//   RemoveVoucherPayload,
//   RemoveVoucherResponse,
// } from './voucher-promotion.types';
// import { AuthenticatedRequest } from '@/middleware/authmiddleware';
// import { DayOfWeek, Prisma, product_type, TaxType, VenueType } from '@prisma/client';

// /** Stored on `offers_log.metadata` when a price-card voucher reprices lines, for `removeVoucher` rollback. */
// interface PriceCardVoucherRollback {
//   version: 1;
//   reservation_sub_total: number;
//   reservation_tax_amount: number;
//   lines: Array<{
//     reservation_item_id: number;
//     unit_price: number;
//     tax_amount: number;
//     total_price: number;
//     is_tax_exclusive: boolean;
//     taxes: Array<{
//       tax_type_id: number;
//       tax_nature: string | null;
//       tax_value: number;
//       tax_amount: number;
//     }>;
//   }>;
// }

// interface VoucherValidationParams {
//   voucher: any; // Voucher row + includes (applicability, bank offers, etc.)
//   reservationDate: Date;
//   dayOfWeek: DayOfWeek | null; // Day of week enum or null
//   dayOfWeekString: string | null; // Day of week string (e.g., 'MON') or null
//   productIds: number[];
//   ticketClassIds: number[];
//   ticketTypeIds: number[];
//   organizationId: number;
//   reservationItems?: any[]; // Optional: full reservation items for more precise matching
//   reservationSubTotal?: number; // Optional: reservation subtotal for value settings validation
//   reservationId?: number; // Optional: reservation ID for usage limit checks
//   customerEmail?: string | null; // Optional: customer email for per-user usage limit checks
//   customerPhone?: number | null; // Optional: customer phone for per-user usage limit checks
//   prismaClient?: any; // Optional: Prisma client/transaction for database queries
// }

// export class VoucherPromotionService {
//   async listBanks(): Promise<BankListItem[]> {
//     return prisma.bank.findMany({
//       where: {
//         is_deleted: false,
//         is_active: true,
//       },
//       select: {
//         id: true,
//         name: true,
//       },
//       orderBy: { name: 'asc' },
//     });
//   }

//   /**
//    * Active BANK_OFFER vouchers for the user's organization that are linked to the given bank,
//    * pass calendar / day / blackout / time rules, and whose BIN configuration matches the card
//    * (same rules as apply voucher: if no BIN ranges are configured for that bank link, any card matches).
//    */
//   async getOffersByBankAndCard(
//     params: GetOffersByBankCardParams,
//     user: AuthenticatedRequest['user'],
//   ): Promise<{ bank_offers: Offer[]; other_offers: Offer[] }> {
//     await this.cleanupExpiredLocks(prisma);

//     const { bank_id, card_first6, card_last4 } = params;
//     const { organization } = user.data_scope;

//     const bank = await prisma.bank.findFirst({
//       where: { id: bank_id, is_deleted: false },
//       select: { id: true },
//     });

//     if (!bank) {
//       throw new Error('Bank was not found');
//     }

//     const today = new Date();
//     today.setHours(0, 0, 0, 0);

//     const where: Prisma.voucherWhereInput = {
//       is_deleted: false,
//       voucher_status: 'ACTIVE',
//       voucher_type: 'BANK_OFFER',
//       valid_until: { gte: today },
//       OR: [
//         {
//           voucherApplicabilities: {
//             some: {
//               organization_id: organization,
//             },
//           },
//         },
//         {
//           voucherApplicabilities: {
//             none: {},
//           },
//         },
//       ],
//       voucherBankOffers: {
//         some: { bank_id },
//       },
//     };

//     const vouchers = await prisma.voucher.findMany({
//       where,
//       include: {
//         voucherApplicabilities: {
//           where: {
//             organization_id: organization,
//           },
//           include: {
//             product: {
//               select: {
//                 id: true,
//                 name: true,
//               },
//             },
//             ticket_class: {
//               select: {
//                 id: true,
//                 name: true,
//               },
//             },
//             ticket_type: {
//               select: {
//                 id: true,
//                 name: true,
//               },
//             },
//           },
//         },
//         voucherBankOffers: {
//           include: {
//             bin_ranges: {
//               where: {
//                 is_active: true,
//                 is_deleted: false,
//               },
//               include: {
//                 bin_range: true,
//               },
//             },
//           },
//         },
//       },
//     });

//     const now = new Date();
//     const dayString = now
//       .toLocaleDateString('en-US', { weekday: 'short' })
//       .toUpperCase();
//     const dayOfWeekMap: Record<string, DayOfWeek> = {
//       SUN: DayOfWeek.SUN,
//       MON: DayOfWeek.MON,
//       TUE: DayOfWeek.TUE,
//       WED: DayOfWeek.WED,
//       THU: DayOfWeek.THU,
//       FRI: DayOfWeek.FRI,
//       SAT: DayOfWeek.SAT,
//     };
//     const dayOfWeek = dayOfWeekMap[dayString] ?? null;
//     const currentDay = this.getCurrentDayOfWeek();

//     const offers: Offer[] = [];

//     for (const voucher of vouchers) {
//       // validate voucher validity (all date time based validations)
//       if (!this.voucherEligibleForBankCardCatalog(voucher, now, dayOfWeek)) {
//         continue;
//       }
//       const bankRowsForRequestedBank = (voucher.voucherBankOffers || []).filter(
//         (o: any) => Number(o.bank_id) === bank_id,
//       );
//       // validate card matches bank bins
//       if (!this.cardMatchesBankBinsForBankOffer(card_first6,card_last4, bankRowsForRequestedBank)) {
//         continue;
//       }
//       // map voucher to offer shape
//       offers.push(this.mapVoucherToOfferShape(voucher, currentDay));
//     }

//     // group offers by type
//     return this.groupOffersByType(offers);
//   }

//   private isSameUTCDate(a: Date, b: Date): boolean {
//     return (
//       a.getUTCFullYear() === b.getUTCFullYear() &&
//       a.getUTCMonth() === b.getUTCMonth() &&
//       a.getUTCDate() === b.getUTCDate()
//     );
//   }

//   /**
//    * `time_start` / `time_end` are stored as full DateTimes (often 1970-01-01 + clock from dashboard).
//    * When both instants are equal, there is no meaningful intraday window — skipping avoids treating
//    * midnight–midnight as a zero-width range (which rejects all current times).
//    */
//   private voucherHasEffectiveTimeWindow(voucher: {
//     time_start: Date | string | null | undefined;
//     time_end: Date | string | null | undefined;
//   }): boolean {
//     if (voucher.time_start == null || voucher.time_end == null) {
//       return false;
//     }
//     return new Date(voucher.time_start).getTime() !== new Date(voucher.time_end).getTime();
//   }

//   /** Matches dashboard `normalizeBogoType`: unset → QUANTITY. */
//   private normalizeBxgyType(raw: string | null | undefined): 'AMOUNT' | 'QUANTITY' {
//     return raw === 'AMOUNT' ? 'AMOUNT' : 'QUANTITY';
//   }

//   private sumReservationQuantities(
//     items: { quantity?: number | null }[] | undefined | null,
//   ): number {
//     if (!items?.length) return 0;
//     return items.reduce((sum, row) => sum + (Number(row.quantity) || 0), 0);
//   }

//   /**
//    * BXGY minimum cart quantity:
//    * - `AMOUNT`: at least `buy_quantity` tickets (defaults to 1 if unset).
//    * - `QUANTITY`: at least `buy_quantity + get_quantity` (if that sum is 0, require at least `get_quantity + 1` like legacy “more than get” bundles).
//    */
//   private assertBxgyMinimumTicketQuantity(
//     voucher: {
//       voucher_type: string;
//       bxgy_type?: string | null;
//       buy_quantity?: number | null;
//       get_quantity?: number | null;
//     },
//     totalQty: number,
//   ): void {
//     if (voucher.voucher_type !== 'BXGY') {
//       return;
//     }

//     const bxgyType = this.normalizeBxgyType(voucher.bxgy_type);
//     const buyQ = Number(voucher.buy_quantity) || 0;
//     const getQ = Number(voucher.get_quantity) || 0;

//     if (bxgyType === 'AMOUNT') {
//       const minRequired = buyQ > 0 ? buyQ : 1;
//       if (totalQty < minRequired) {
//         throw new Error(
//           `This offer requires at least ${minRequired} ticket(s) in the cart (current: ${totalQty})`,
//         );
//       }
//       return;
//     }

//     let minRequired = buyQ + getQ;
//     if (minRequired <= 0) {
//       minRequired = getQ + 1;
//     }
//     if (totalQty < minRequired) {
//       throw new Error(
//         `This offer requires at least ${minRequired} ticket(s) in the cart (current: ${totalQty})`,
//       );
//     }
//   }

//   /** QUANTITY-mode BXGY: discount equals the cheapest line's amount (capped at subtotal). */
//   private computeBxgyQuantityDiscountFromCheapestLine(
//     items: Array<{ quantity?: number | null; unit_price?: unknown; total_price?: unknown | null }>,
//     subTotal: number,
//   ): number {
//     if (!items?.length) return 0;
//     let minLine = Infinity;
//     for (const item of items) {
//       const qty = Number(item.quantity) || 0;
//       const fromTotal =
//         item.total_price != null && item.total_price !== ''
//           ? Number(item.total_price)
//           : NaN;
//       const line = Number.isFinite(fromTotal)
//         ? fromTotal
//         : Number(item.unit_price) * qty;
//       if (Number.isFinite(line) && line < minLine) {
//         minLine = line;
//       }
//     }
//     if (!Number.isFinite(minLine) || minLine === Infinity) {
//       return 0;
//     }
//     return Math.min(minLine, subTotal);
//   }

//   /** Date, blackout, valid weekday, time-of-day, and non–product-scoped applicability for catalog-style lookup. */
//   private voucherEligibleForBankCardCatalog(
//     voucher: any,
//     at: Date,
//     dayOfWeek: DayOfWeek | null,
//   ): boolean {
//     if (
//       !this.isSameUTCDate(voucher.valid_from, at) &&
//       voucher.valid_from > at
//     ) {
//       return false;
//     }
//     if (
//       !this.isSameUTCDate(voucher.valid_until, at) &&
//       voucher.valid_until < at
//     ) {
//       return false;
//     }

//     const ymd = at.toISOString().split('T')[0] as string;
//     const isBlackoutDate = (voucher.blackout_dates || []).some(
//       (d: string) => d === ymd || d.startsWith(ymd),
//     );
//     if (isBlackoutDate) {
//       return false;
//     }

//     const validDays = voucher.valid_days || [];
//     if (validDays.length > 0 && dayOfWeek) {
//       if (!validDays.includes(dayOfWeek)) {
//         return false;
//       }
//     }

//     if (this.voucherHasEffectiveTimeWindow(voucher)) {
//       const timeStart = new Date(voucher.time_start as Date);
//       const timeEnd = new Date(voucher.time_end as Date);
//       const todayStart = new Date(at);
//       todayStart.setHours(
//         timeStart.getHours(),
//         timeStart.getMinutes(),
//         timeStart.getSeconds(),
//         0,
//       );
//       const todayEnd = new Date(at);
//       todayEnd.setHours(
//         timeEnd.getHours(),
//         timeEnd.getMinutes(),
//         timeEnd.getSeconds(),
//         0,
//       );
//       if (at < todayStart || at > todayEnd) {
//         return false;
//       }
//     }

//     return true;
//   }

//   /** Aligns with applyVoucher BIN logic for the given bank's voucher_bank_offer rows. */
//   private cardMatchesBankBinsForBankOffer(
//     card_first6: string,
//     card_last4: string,
//     voucherBankOffers: any[],
//   ): boolean {
//     const activeBankOffers = voucherBankOffers.map((offer: any) => ({
//       ...offer,
//       bin_ranges: (offer.bin_ranges || []).filter(
//         (br: any) =>
//           br.is_active &&
//           !br.is_deleted &&
//           br.bin_range &&
//           br.bin_range.is_active &&
//           !br.bin_range.is_deleted,
//       ),
//     }));

//     const hasAnyBINRanges = activeBankOffers.some(
//       (offer: any) => offer.bin_ranges && offer.bin_ranges.length > 0,
//     );

//     if (!hasAnyBINRanges) {
//       return true;
//     }

//     return this.validateCardBIN(card_first6, card_last4, activeBankOffers);
//   }

//   /** Same Offer DTO as getOffers (reservation_id 0) mapping. */
//   private mapVoucherToOfferShape(voucher: any, currentDay: string): Offer {
//     const applicability: ProductApplicability[] = (voucher.voucherApplicabilities || []).map(
//       (app: any) => ({
//         product_id: app.product_id,
//         product_name: app.product?.name || null,
//         ticket_class_id: app.ticket_class_id,
//         ticket_class_name: app.ticket_class?.name || null,
//         ticket_type_id: app.ticket_type_id,
//         ticket_type_name: app.ticket_type?.name || null,
//         business_unit_id: app.business_unit_id,
//         sale_channel_type_id: app.sale_channel_id,
//       }),
//     );

//     const validDays = (voucher.valid_days || []).map((d: DayOfWeek) => this.dayOfWeekToString(d));
//     const valueStr = voucher.value != null ? String(voucher.value) : null;
//     const isPcb = Boolean(voucher.is_price_card_based);

//     return {
//       voucher_id: voucher.id,
//       code: voucher.code,
//       name: voucher.name,
//       description: voucher.description,
//       voucher_type: voucher.voucher_type,
//       voucher_status: voucher.voucher_status,
//       discount_amount:
//         !isPcb && voucher.value_type === 'FIXED_AMOUNT' ? valueStr : null,
//       percent: !isPcb && voucher.value_type === 'PERCENTAGE' ? valueStr : null,
//       max_discount_amount: voucher.max_discount_amount?.toString() || null,
//       min_transaction_amount: voucher.min_transaction_amount?.toString() || null,
//       valid_from: voucher.valid_from,
//       valid_until: voucher.valid_until,
//       time_start: voucher.time_start,
//       time_end: voucher.time_end,
//       value_type: voucher.value_type || null,
//       is_price_card_based: isPcb,
//       is_sponsored: false,
//       applicability: applicability,
//       valid_days: validDays,
//       current_day: currentDay,
//       bank_ids: this.collectVoucherBankIds(voucher),
//     };
//   }

//   // Helper function to get current day of week
//   private getCurrentDayOfWeek(): string {
//     const dayMap: Record<number, string> = {
//       0: 'SUN',
//       1: 'MON',
//       2: 'TUE',
//       3: 'WED',
//       4: 'THU',
//       5: 'FRI',
//       6: 'SAT',
//     };
//     const today = new Date();
//     const dayIndex = today.getDay();
//     return dayMap[dayIndex] || 'SUN';
//   }

//   // Helper function to convert DayOfWeek enum to string
//   private dayOfWeekToString(day: DayOfWeek): string {
//     return day.toString();
//   }

//   private collectVoucherBankIds(voucher: any): number[] {
//     const rows = voucher.voucherBankOffers as { bank_id: number }[] | undefined;
//     if (!rows?.length) return [];
//     return [...new Set(rows.map(r => Number(r.bank_id)))];
//   }

//   /**
//    * Single reservation line vs one `voucher_applicability_scope` row
//    * (product / class / type / sale channel, and optionally schedule price card).
//    * For `is_price_card_based` vouchers, `price_card_id` on the scope is the card used
//    * when repricing — the line's schedule may use another card (e.g. EVENT/event_config),
//    * so we do not require `schedule.price_card_id === app.price_card_id` in that case.
//    */
//   private reservationItemMatchesApplicability(
//     item: any,
//     app: any,
//     options?: { skipSchedulePriceCardMatch?: boolean },
//   ): boolean {
//     let productMatches = true;
//     let ticketClassMatches = true;
//     let ticketTypeMatches = true;
//     let saleChannelMatches = true;
//     let priceCardMatches = true;

//     if (app.product_id !== null && app.product_id !== undefined) {
//       productMatches = item.product_id === app.product_id;
//     }
//     if (app.ticket_class_id !== null && app.ticket_class_id !== undefined) {
//       ticketClassMatches = item.ticket_class_id === app.ticket_class_id;
//     }
//     if (app.ticket_type_id !== null && app.ticket_type_id !== undefined) {
//       ticketTypeMatches = item.ticket_type_id === app.ticket_type_id;
//     }
//     if (app.sale_channel_id != null && app.sale_channel_id !== undefined) {
//       const schSc = item.schedule?.sale_channel_id ?? null;
//       saleChannelMatches = schSc === app.sale_channel_id;
//     }
//     if (app.price_card_id != null && app.price_card_id !== undefined) {
//       if (options?.skipSchedulePriceCardMatch) {
//         priceCardMatches = true;
//       } else {
//         const schPc = item.schedule?.price_card_id ?? null;
//         priceCardMatches =
//           schPc != null && Number(schPc) === Number(app.price_card_id);
//       }
//     }

//     return (
//       productMatches &&
//       ticketClassMatches &&
//       ticketTypeMatches &&
//       saleChannelMatches &&
//       priceCardMatches
//     );
//   }

//   private roundMoney(n: number): number {
//     return Math.round((n + Number.EPSILON) * 100) / 100;
//   }

//   private getLeafVenueFromProductHierarchy(
//     businessUnitId: number | null,
//     locationId: number | null,
//     subLocationId: number | null,
//   ): { id: number | null; type: VenueType | null } {
//     if (!businessUnitId) return { id: null, type: null };
//     if (subLocationId) return { id: subLocationId, type: VenueType.SUB_LOCATION };
//     if (locationId) return { id: locationId, type: VenueType.LOCATION };
//     return { id: businessUnitId, type: VenueType.BUSINESS_UNIT };
//   }

//   /** Same pricing lookup as `booking.service` `getPriceFromPriceCard`, scoped to a transaction. */
//   private async getPriceFromPriceCardTx(
//     tx: Prisma.TransactionClient,
//     priceCardId: number,
//     productId: number,
//     ticketClassId: number,
//     ticketTypeId: number,
//   ): Promise<{
//     unit_price: number | null;
//     venue: { id: number; type: VenueType } | null;
//     is_tax_inclusive: boolean | null;
//   }> {
//     const exact = await tx.price_card.findFirst({
//       where: { id: priceCardId, is_deleted: false, is_active: true },
//       select: {
//         priceCardClasses: {
//           where: { ticket_class_id: ticketClassId },
//           select: {
//             priceCardTicketTypes: {
//               where: { ticket_type_id: ticketTypeId },
//               select: { price: true },
//               orderBy: [{ price: 'asc' }],
//               take: 1,
//             },
//           },
//         },
//       },
//     });

//     let unitPrice = Number(exact?.priceCardClasses?.[0]?.priceCardTicketTypes?.[0]?.price ?? 0);

//     if (!Number.isFinite(unitPrice) || unitPrice <= 0) {
//       const fallback = await tx.price_card.findFirst({
//         where: { id: priceCardId, is_deleted: false, is_active: true },
//         select: {
//           priceCardClasses: {
//             where: { ticket_class_id: ticketClassId },
//             select: {
//               priceCardTicketTypes: {
//                 select: { price: true },
//                 orderBy: [{ price: 'asc' }],
//                 take: 1,
//               },
//             },
//           },
//         },
//       });
//       unitPrice = Number(fallback?.priceCardClasses?.[0]?.priceCardTicketTypes?.[0]?.price ?? 0);
//     }

//     const product = await tx.product.findFirst({
//       where: { id: productId, is_deleted: false },
//       select: {
//         is_tax_inclusive: true,
//         business_unit_id: true,
//         location_id: true,
//         sub_location_id: true,
//       },
//     });

//     const leafVenue = this.getLeafVenueFromProductHierarchy(
//       product?.business_unit_id ?? null,
//       product?.location_id ?? null,
//       product?.sub_location_id ?? null,
//     );

//     if (!leafVenue.id || !leafVenue.type) {
//       return { unit_price: null, venue: null, is_tax_inclusive: product?.is_tax_inclusive ?? null };
//     }

//     return {
//       unit_price: unitPrice,
//       venue: { id: leafVenue.id, type: leafVenue.type },
//       is_tax_inclusive: product?.is_tax_inclusive ?? null,
//     };
//   }

//   private applicabilitySpecificity(app: any): number {
//     let s = 0;
//     if (app.product_id != null) s += 1;
//     if (app.ticket_class_id != null) s += 1;
//     if (app.ticket_type_id != null) s += 1;
//     if (app.sale_channel_id != null) s += 1;
//     return s;
//   }

//   /** Pick the most specific `voucher_applicability_scope` row with a price card that matches the line. */
//   private pickApplicabilityWithPriceCardForItem(voucher: any, item: any): any | null {
//     const apps = voucher.voucherApplicabilities || [];
//     const matches = apps.filter(
//       (a: any) =>
//         a.price_card_id != null &&
//         Number(a.price_card_id) > 0 &&
//         this.reservationItemMatchesApplicability(item, a, {
//           skipSchedulePriceCardMatch: Boolean(voucher.is_price_card_based),
//         }),
//     );
//     if (!matches.length) return null;
//     return matches.sort(
//       (a: any, b: any) => this.applicabilitySpecificity(b) - this.applicabilitySpecificity(a),
//     )[0];
//   }

//   private async loadVenueTaxDefs(
//     tx: Prisma.TransactionClient,
//     venue: { id: number; type: VenueType },
//   ): Promise<{ tax_type_id: number; tax_type: TaxType; tax_value: number; tax_name: string }[]> {
//     switch (venue.type) {
//       case VenueType.BUSINESS_UNIT: {
//         const rows = await tx.business_unit_tax_type.findMany({
//           where: { business_unit_id: venue.id, is_deleted: false, is_active: true },
//           select: {
//             tax_type_id: true,
//             tax_type: { select: { type: true, value: true, name: true } },
//           },
//         });
//         return rows.map((tax: any) => ({
//           tax_type_id: tax.tax_type_id,
//           tax_type: tax.tax_type.type,
//           tax_value: tax.tax_type.value,
//           tax_name: tax.tax_type.name,
//         }));
//       }
//       case VenueType.LOCATION: {
//         const rows = await tx.location_tax_type.findMany({
//           where: { location_id: venue.id, is_deleted: false, is_active: true },
//           select: {
//             tax_type_id: true,
//             tax_type: { select: { type: true, value: true, name: true } },
//           },
//         });
//         return rows.map((tax: any) => ({
//           tax_type_id: tax.tax_type_id,
//           tax_type: tax.tax_type.type,
//           tax_value: tax.tax_type.value,
//           tax_name: tax.tax_type.name,
//         }));
//       }
//       case VenueType.SUB_LOCATION: {
//         const rows = await tx.sub_location_tax_type.findMany({
//           where: { sub_location_id: venue.id, is_deleted: false, is_active: true },
//           select: {
//             tax_type_id: true,
//             tax_type: { select: { type: true, value: true, name: true } },
//           },
//         });
//         return rows.map((tax: any) => ({
//           tax_type_id: tax.tax_type_id,
//           tax_type: tax.tax_type.type,
//           tax_value: tax.tax_type.value,
//           tax_name: tax.tax_type.name,
//         }));
//       }
//       default:
//         return [];
//     }
//   }

//   private async capturePriceCardVoucherRollbackSnapshot(
//     tx: Prisma.TransactionClient,
//     reservationId: number,
//   ): Promise<PriceCardVoucherRollback> {
//     const res = await tx.reservation.findFirst({
//       where: { id: reservationId },
//       select: { sub_total: true, tax_amount: true },
//     });
//     const items = await tx.reservation_item.findMany({
//       where: { reservation_id: reservationId, is_deleted: false, is_active: true },
//       select: {
//         id: true,
//         unit_price: true,
//         tax_amount: true,
//         total_price: true,
//         is_tax_exclusive: true,
//       },
//     });
//     const lines: PriceCardVoucherRollback['lines'] = [];
//     for (const row of items) {
//       const taxRows = await tx.reservation_item_tax.findMany({
//         where: { reservation_item_id: row.id, is_deleted: false },
//         select: {
//           tax_type_id: true,
//           tax_nature: true,
//           tax_value: true,
//           tax_amount: true,
//         },
//       });
//       lines.push({
//         reservation_item_id: row.id,
//         unit_price: Number(row.unit_price),
//         tax_amount: Number(row.tax_amount ?? 0),
//         total_price: Number(row.total_price ?? 0),
//         is_tax_exclusive: row.is_tax_exclusive,
//         taxes: taxRows.map(t => ({
//           tax_type_id: t.tax_type_id as number,
//           tax_nature: t.tax_nature != null ? String(t.tax_nature) : null,
//           tax_value: Number(t.tax_value ?? 0),
//           tax_amount: Number(t.tax_amount ?? 0),
//         })),
//       });
//     }
//     return {
//       version: 1,
//       reservation_sub_total: Number(res?.sub_total ?? 0),
//       reservation_tax_amount: Number(res?.tax_amount ?? 0),
//       lines,
//     };
//   }

//   /** Schedule FK first, then `event_config` (by schedule or slot), aligned with booking EVENT pricing. */
//   private async resolveNaturalPriceCardIdForScheduleTx(
//     tx: Prisma.TransactionClient,
//     scheduleId: number,
//   ): Promise<number | null> {
//     if (!scheduleId) return null;
//     const sch = await tx.schedule.findFirst({
//       where: { id: scheduleId, is_deleted: false },
//       select: {
//         price_card_id: true,
//         product_id: true,
//         date: true,
//         product_time_slot: { select: { time_slot_range_id: true } },
//       },
//     });
//     if (sch?.price_card_id) return Number(sch.price_card_id);
//     const ecBySchedule = await tx.event_config.findFirst({
//       where: { schedule_id: scheduleId, is_deleted: false },
//       select: { price_card_id: true },
//     });
//     if (ecBySchedule?.price_card_id) return Number(ecBySchedule.price_card_id);
//     const rangeId = sch?.product_time_slot?.time_slot_range_id;
//     if (sch?.product_id != null && rangeId != null) {
//       const ecBySlot = await tx.event_config.findFirst({
//         where: {
//           product_id: sch.product_id,
//           date: sch.date,
//           time_slot_id: rangeId,
//           is_deleted: false,
//         },
//         select: { price_card_id: true },
//       });
//       if (ecBySlot?.price_card_id) return Number(ecBySlot.price_card_id);
//     }
//     return null;
//   }

//   private async aggregateActiveReservationTotals(
//     tx: Prisma.TransactionClient,
//     reservationId: number,
//   ): Promise<{ sub_total: number; tax_amount: number }> {
//     const finalItems = await tx.reservation_item.findMany({
//       where: { reservation_id: reservationId, is_deleted: false, is_active: true },
//       select: {
//         quantity: true,
//         unit_price: true,
//         addon_amount: true,
//         tax_amount: true,
//         is_tax_exclusive: true,
//       },
//     });
//     let sub_total = 0;
//     let tax_amount = 0;
//     for (const row of finalItems) {
//       const base =
//         Number(row.unit_price) * Number(row.quantity) + Number(row.addon_amount || 0);
//       sub_total += row.is_tax_exclusive
//         ? base
//         : this.roundMoney(base - Number(row.tax_amount || 0));
//       tax_amount += Number(row.tax_amount || 0);
//     }
//     return { sub_total: this.roundMoney(sub_total), tax_amount: this.roundMoney(tax_amount) };
//   }

//   private async persistReservationItemPricingFromCardUnit(
//     tx: Prisma.TransactionClient,
//     reservationId: number,
//     item: {
//       id: number;
//       product_id: number;
//       private_session_slots: unknown;
//       course_session_count: number | null;
//       quantity: unknown;
//       addon_amount: unknown;
//     },
//     unitFromCard: number,
//     priceResult: {
//       unit_price: number | null;
//       venue: { id: number; type: VenueType } | null;
//       is_tax_inclusive: boolean | null;
//     },
//   ): Promise<void> {
//     const product = await tx.product.findFirst({
//       where: { id: item.product_id, is_deleted: false },
//       select: { product_type: true, is_tax_inclusive: true },
//     });

//     if (product?.product_type === product_type.PRIVATE_SESSION) {
//       const slots = item.private_session_slots as unknown;
//       if (Array.isArray(slots) && slots.length > 0) {
//         throw new Error(
//           'Price card repricing is not supported for private session bookings with slot-based pricing',
//         );
//       }
//     }

//     const qty = Number(item.quantity || 0);
//     const addonAmount = Number(item.addon_amount || 0);

//     let baseItemPrice = unitFromCard * qty;
//     let finalUnitPriceStored = unitFromCard;

//     if (product?.product_type === product_type.COURSE && item.course_session_count) {
//       const sessionCount = Number(item.course_session_count);
//       baseItemPrice = unitFromCard * sessionCount;
//       finalUnitPriceStored = baseItemPrice;
//     }

//     const venue = priceResult.venue;
//     if (!venue?.id) {
//       throw new Error('Product venue was not found for price card repricing');
//     }

//     const taxDefs = await this.loadVenueTaxDefs(tx, venue);
//     const isTaxInclusive = Boolean(
//       priceResult.is_tax_inclusive ?? product?.is_tax_inclusive ?? false,
//     );

//     const taxesArrLine = taxDefs.map(t => ({
//       tax_type_id: t.tax_type_id,
//       tax_type: t.tax_type,
//       tax_value: t.tax_value,
//       tax_name: t.tax_name,
//       tax_amount: undefined as number | undefined,
//     }));

//     let taxableAmount = baseItemPrice + addonAmount;
//     let totalTaxAmount = 0;
//     let totalPrice = 0;

//     if (isTaxInclusive) {
//       const percentageTaxes = taxesArrLine.filter(t => t.tax_type === TaxType.PERCENTAGE);
//       const fixedTaxes = taxesArrLine.filter(t => t.tax_type === TaxType.FIXED);
//       const totalPercent = percentageTaxes.reduce((a, t) => a + t.tax_value, 0);
//       const totalFixed = fixedTaxes.reduce((a, t) => a + t.tax_value, 0);
//       const baseAmount =
//         totalPercent > 0
//           ? (taxableAmount - totalFixed) / (1 + totalPercent / 100)
//           : taxableAmount - totalFixed;
//       taxableAmount = baseAmount;
//       for (const tax of taxesArrLine) {
//         tax.tax_amount =
//           tax.tax_type === TaxType.PERCENTAGE
//             ? (tax.tax_value / 100) * baseAmount
//             : tax.tax_value;
//       }
//       totalTaxAmount = taxesArrLine.reduce((a, t) => a + (t.tax_amount ?? 0), 0);
//       totalPrice = baseAmount + totalTaxAmount;
//     } else {
//       for (const tax of taxesArrLine) {
//         tax.tax_amount =
//           tax.tax_type === TaxType.PERCENTAGE
//             ? (tax.tax_value / 100) * taxableAmount
//             : tax.tax_value;
//       }
//       totalTaxAmount = taxesArrLine.reduce((a, t) => a + (t.tax_amount ?? 0), 0);
//       totalPrice = taxableAmount + totalTaxAmount;
//     }

//     const totalTaxRounded = this.roundMoney(totalTaxAmount);
//     const totalPriceRounded = this.roundMoney(totalPrice);

//     await tx.reservation_item.update({
//       where: { id: item.id },
//       data: {
//         unit_price: new Prisma.Decimal(this.roundMoney(finalUnitPriceStored)),
//         tax_amount: new Prisma.Decimal(totalTaxRounded),
//         total_price: new Prisma.Decimal(totalPriceRounded),
//         is_tax_exclusive: !isTaxInclusive,
//       },
//     });

//     for (const tax of taxesArrLine) {
//       const amt = this.roundMoney(tax.tax_amount ?? 0);
//       await tx.reservation_item_tax.upsert({
//         where: {
//           reservation_item_tax_unique: {
//             reservation_item_id: item.id,
//             tax_type_id: tax.tax_type_id,
//           },
//         },
//         create: {
//           reservation_id: reservationId,
//           reservation_item_id: item.id,
//           tax_type_id: tax.tax_type_id,
//           tax_nature: tax.tax_type,
//           tax_value: tax.tax_value,
//           tax_amount: amt,
//         },
//         update: {
//           tax_value: tax.tax_value,
//           tax_amount: amt,
//           is_active: true,
//           is_deleted: false,
//         },
//       });
//     }

//     const newTaxTypeIds = taxesArrLine.map(t => t.tax_type_id);
//     if (newTaxTypeIds.length > 0) {
//       await tx.reservation_item_tax.updateMany({
//         where: {
//           reservation_item_id: item.id,
//           is_deleted: false,
//           tax_type_id: { notIn: newTaxTypeIds },
//         },
//         data: { is_deleted: true, is_active: false },
//       });
//     } else {
//       await tx.reservation_item_tax.updateMany({
//         where: { reservation_item_id: item.id, is_deleted: false },
//         data: { is_deleted: true, is_active: false },
//       });
//     }
//   }

//   /**
//    * Re-prices each active reservation line using `price_card_id` on the matching
//    * `voucher_applicability_scope` row (same matching rules as eligibility), then
//    * recomputes taxes like `BookingService` upsert (inclusive / exclusive).
//    */
//   private async repriceReservationLinesForPriceCardVoucher(
//     tx: Prisma.TransactionClient,
//     voucher: any,
//     reservationId: number,
//     reservationItemsSnapshot: any[],
//   ): Promise<{ sub_total: number; tax_amount: number }> {
//     const items = await tx.reservation_item.findMany({
//       where: { reservation_id: reservationId, is_deleted: false, is_active: true },
//       select: {
//         id: true,
//         schedule_id: true,
//         product_id: true,
//         ticket_class_id: true,
//         ticket_type_id: true,
//         quantity: true,
//         addon_amount: true,
//         course_session_count: true,
//         private_session_slots: true,
//         private_session_config_id: true,
//         schedule: {
//           select: { sale_channel_id: true, price_card_id: true },
//         },
//       },
//     });

//     const snapById = new Map<number, any>(
//       reservationItemsSnapshot.map((r: any) => [r.id, r]),
//     );

//     for (const item of items) {
//       const snap = snapById.get(item.id);
//       const itemForMatch = snap
//         ? { ...item, schedule: snap.schedule ?? item.schedule }
//         : item;

//       const app = this.pickApplicabilityWithPriceCardForItem(voucher, itemForMatch);
//       if (!app) {
//         throw new Error(
//           'This price-card voucher has no applicability rule (with price card) that matches one or more reservation lines',
//         );
//       }

//       const priceCardId = Number(app.price_card_id);
//       const priceResult = await this.getPriceFromPriceCardTx(
//         tx,
//         priceCardId,
//         item.product_id,
//         item.ticket_class_id,
//         item.ticket_type_id,
//       );

//       let unitFromCard = Number(priceResult.unit_price ?? 0);
//       if (!Number.isFinite(unitFromCard) || unitFromCard <= 0) {
//         throw new Error(
//           `No unit price found on voucher price card ${priceCardId} for product ${item.product_id} (class ${item.ticket_class_id}, type ${item.ticket_type_id})`,
//         );
//       }

//       await this.persistReservationItemPricingFromCardUnit(
//         tx,
//         reservationId,
//         item,
//         unitFromCard,
//         priceResult,
//       );
//     }

//     return this.aggregateActiveReservationTotals(tx, reservationId);
//   }

//   /**
//    * Re-price lines using the schedule / event_config price card (natural checkout pricing),
//    * for rollback when no snapshot exists on `offers_log`.
//    */
//   private async repriceReservationLinesToNaturalSchedulePricing(
//     tx: Prisma.TransactionClient,
//     reservationId: number,
//   ): Promise<{ sub_total: number; tax_amount: number }> {
//     const items = await tx.reservation_item.findMany({
//       where: { reservation_id: reservationId, is_deleted: false, is_active: true },
//       select: {
//         id: true,
//         schedule_id: true,
//         product_id: true,
//         ticket_class_id: true,
//         ticket_type_id: true,
//         quantity: true,
//         addon_amount: true,
//         course_session_count: true,
//         private_session_slots: true,
//       },
//     });

//     for (const item of items) {
//       const naturalCardId = await this.resolveNaturalPriceCardIdForScheduleTx(tx, item.schedule_id);
//       if (naturalCardId == null) {
//         throw new Error(
//           `Cannot resolve natural price card for reservation item ${item.id} (schedule ${item.schedule_id})`,
//         );
//       }
//       const priceResult = await this.getPriceFromPriceCardTx(
//         tx,
//         naturalCardId,
//         item.product_id,
//         item.ticket_class_id,
//         item.ticket_type_id,
//       );
//       const unitFromCard = Number(priceResult.unit_price ?? 0);
//       if (!Number.isFinite(unitFromCard) || unitFromCard <= 0) {
//         throw new Error(
//           `No unit price on natural price card ${naturalCardId} for product ${item.product_id} (class ${item.ticket_class_id}, type ${item.ticket_type_id})`,
//         );
//       }
//       await this.persistReservationItemPricingFromCardUnit(
//         tx,
//         reservationId,
//         item,
//         unitFromCard,
//         priceResult,
//       );
//     }

//     return this.aggregateActiveReservationTotals(tx, reservationId);
//   }

//   private async restorePriceCardVoucherFromRollback(
//     tx: Prisma.TransactionClient,
//     reservationId: number,
//     snapshot: PriceCardVoucherRollback,
//   ): Promise<{ sub_total: number; tax_amount: number }> {
//     for (const line of snapshot.lines) {
//       await tx.reservation_item.update({
//         where: { id: line.reservation_item_id },
//         data: {
//           unit_price: new Prisma.Decimal(this.roundMoney(line.unit_price)),
//           tax_amount: new Prisma.Decimal(this.roundMoney(line.tax_amount)),
//           total_price: new Prisma.Decimal(this.roundMoney(line.total_price)),
//           is_tax_exclusive: line.is_tax_exclusive,
//         },
//       });

//       const taxTypeIds = line.taxes.map(t => t.tax_type_id).filter(id => id != null);
//       if (taxTypeIds.length > 0) {
//         await tx.reservation_item_tax.updateMany({
//           where: {
//             reservation_item_id: line.reservation_item_id,
//             is_deleted: false,
//             tax_type_id: { notIn: taxTypeIds },
//           },
//           data: { is_deleted: true, is_active: false },
//         });
//       } else {
//         await tx.reservation_item_tax.updateMany({
//           where: { reservation_item_id: line.reservation_item_id, is_deleted: false },
//           data: { is_deleted: true, is_active: false },
//         });
//       }

//       for (const t of line.taxes) {
//         const amt = this.roundMoney(t.tax_amount);
//         await tx.reservation_item_tax.upsert({
//           where: {
//             reservation_item_tax_unique: {
//               reservation_item_id: line.reservation_item_id,
//               tax_type_id: t.tax_type_id,
//             },
//           },
//           create: {
//             reservation_id: reservationId,
//             reservation_item_id: line.reservation_item_id,
//             tax_type_id: t.tax_type_id,
//             tax_nature: (t.tax_nature as TaxType) ?? undefined,
//             tax_value: t.tax_value,
//             tax_amount: amt,
//           },
//           update: {
//             tax_nature: (t.tax_nature as TaxType) ?? undefined,
//             tax_value: t.tax_value,
//             tax_amount: amt,
//             is_active: true,
//             is_deleted: false,
//           },
//         });
//       }
//     }

//     return {
//       sub_total: this.roundMoney(snapshot.reservation_sub_total),
//       tax_amount: this.roundMoney(snapshot.reservation_tax_amount),
//     };
//   }

//   private async cleanupExpiredLocks(tx: any) {
//     const expiryMinutes = 15;

//     const expiryTime = new Date(Date.now() - expiryMinutes * 60 * 1000);

//     await tx.offers_log.updateMany({
//       where: {
//         booking_status: 'LOCKED',
//         created_at: { lt: expiryTime },
//         is_deleted: false,
//       },
//       data: {
//         booking_status: 'EXPIRED',
//       },
//     });
//   }

//   private async validateVoucherForReservation(params: VoucherValidationParams): Promise<void> {
//     const {
//       voucher,
//       reservationDate,
//       dayOfWeek,
//       dayOfWeekString,
//       productIds,
//       ticketClassIds,
//       ticketTypeIds,
//       organizationId,
//       reservationItems,
//       reservationSubTotal,
//       reservationId,
//       customerEmail,
//       customerPhone,
//       prismaClient,
//     } = params;

//     // 1. Check voucher status
//     if (voucher.is_deleted) {
//       throw new Error('This voucher was deleted');
//     }

//     if (voucher.voucher_status !== 'ACTIVE') {
//       throw new Error(`This voucher is not active. Current status: ${voucher.voucher_status}`);
//     }

//     function isSameUTCDate(a: Date, b: Date): boolean {
//       return (
//         a.getUTCFullYear() === b.getUTCFullYear() &&
//         a.getUTCMonth() === b.getUTCMonth() &&
//         a.getUTCDate() === b.getUTCDate()
//       );
//     }

//     // 2. Check date validity
//     const reservationDateUTC = reservationDate;

//     if (
//       isSameUTCDate(voucher.valid_from, reservationDateUTC) === false &&
//       voucher.valid_from > reservationDateUTC
//     ) {
//       throw new Error(
//         `This voucher is not valid yet. Valid from: ${voucher.valid_from.toISOString()}`
//       );
//     }

//     if (
//       isSameUTCDate(voucher.valid_until, reservationDateUTC) === false &&
//       voucher.valid_until < reservationDateUTC
//     ) {
//       throw new Error(
//         `This voucher has expired. Valid until: ${voucher.valid_until.toISOString()}`
//       );
//     }

//     // 3. Check blackout dates

//     const resYmd = reservationDate.toISOString().split('T')[0] as string;
//     const isBlackoutDate = (voucher.blackout_dates || []).some(
//       (d: string) => d === resYmd || d.startsWith(resYmd),
//     );

//     if (isBlackoutDate) {
//       throw new Error('This voucher is not valid on this date (blackout date)');
//     }

//     // 4. Check valid days (day of week)
//     const validDaysList = voucher.valid_days || [];
//     if (validDaysList.length > 0 && dayOfWeek) {
//       if (!validDaysList.includes(dayOfWeek)) {
//         const validDaysString = validDaysList
//           .map((d: DayOfWeek) => this.dayOfWeekToString(d))
//           .join(', ');
//         throw new Error(
//           `Voucher is not valid on ${dayOfWeekString || 'this day'}. Valid days: ${validDaysString}`,
//         );
//       }
//     }

//     // 5. Check applicability rules
//     const applicabilities = voucher.voucherApplicabilities || [];

//     // If voucher has no applicability rules, it applies to all (skip this check)
//     if (applicabilities.length > 0) {
//       // Check if any applicability rule matches the organization
//       const orgApplicabilities = applicabilities.filter(
//         (app: any) => app.organization_id === organizationId,
//       );

//       if (orgApplicabilities.length === 0) {
//         throw new Error('This voucher is not applicable for this organization');
//       }

//       const skipSchedulePriceCardEligibility = Boolean((voucher as any).is_price_card_based);

//       // Check if any applicability rule matches the reservation details
//       // An applicability rule matches if ALL specified fields match the reservation
//       const matchingApplicability = orgApplicabilities.find((app: any) => {
//         const noProduct = app.product_id === null || app.product_id === undefined;
//         const noClass = app.ticket_class_id === null || app.ticket_class_id === undefined;
//         const noType = app.ticket_type_id === null || app.ticket_type_id === undefined;
//         const noSale = app.sale_channel_id === null || app.sale_channel_id === undefined;
//         const noPriceCard = app.price_card_id === null || app.price_card_id === undefined;

//         // If all restrictions are null, it applies to all products/tickets
//         if (noProduct && noClass && noType && noSale && noPriceCard) {
//           return true;
//         }

//         // If we have reservation items, check for exact matches (all fields in same item)
//         if (reservationItems && reservationItems.length > 0) {
//           const hasMatchingItem = reservationItems.some((item: any) =>
//             this.reservationItemMatchesApplicability(item, app, {
//               skipSchedulePriceCardMatch: skipSchedulePriceCardEligibility,
//             }),
//           );

//           if (hasMatchingItem) {
//             return true;
//           }
//         }

//         // Fallback: Check if ALL specified fields exist in reservation (separate items)
//         let productMatches = true;
//         let ticketClassMatches = true;
//         let ticketTypeMatches = true;
//         let saleChannelMatches = true;
//         let priceCardMatches = true;

//         if (app.product_id !== null && app.product_id !== undefined) {
//           productMatches = productIds.includes(app.product_id);
//         }

//         if (app.ticket_class_id !== null && app.ticket_class_id !== undefined) {
//           ticketClassMatches = ticketClassIds.includes(app.ticket_class_id);
//         }

//         if (app.ticket_type_id !== null && app.ticket_type_id !== undefined) {
//           ticketTypeMatches = ticketTypeIds.includes(app.ticket_type_id);
//         }

//         if (app.sale_channel_id != null && app.sale_channel_id !== undefined) {
//           saleChannelMatches =
//             reservationItems?.some(
//               (item: any) => item.schedule?.sale_channel_id === app.sale_channel_id,
//             ) ?? false;
//         }

//         if (app.price_card_id != null && app.price_card_id !== undefined) {
//           if (skipSchedulePriceCardEligibility) {
//             priceCardMatches = true;
//           } else {
//             priceCardMatches =
//               reservationItems?.some(
//                 (item: any) =>
//                   item.schedule?.price_card_id != null &&
//                   Number(item.schedule.price_card_id) === Number(app.price_card_id),
//               ) ?? false;
//           }
//         }

//         return (
//           productMatches &&
//           ticketClassMatches &&
//           ticketTypeMatches &&
//           saleChannelMatches &&
//           priceCardMatches
//         );
//       });

//       if (!matchingApplicability) {
//         throw new Error(
//           'This voucher is not applicable for the selected products, ticket classes, or ticket types',
//         );
//       }
//     }

//     // 6. Check time validity (meaningful intraday window only — not placeholder identical times)
//     if (this.voucherHasEffectiveTimeWindow(voucher)) {
//       const now = new Date();
//       const timeStart = new Date(voucher.time_start as Date);
//       const timeEnd = new Date(voucher.time_end as Date);

//       // Set the date part to today for comparison
//       const todayStart = new Date(now);
//       todayStart.setHours(timeStart.getHours(), timeStart.getMinutes(), timeStart.getSeconds(), 0);

//       const todayEnd = new Date(now);
//       todayEnd.setHours(timeEnd.getHours(), timeEnd.getMinutes(), timeEnd.getSeconds(), 0);

//       if (now < todayStart || now > todayEnd) {
//         throw new Error(
//           `This voucher is only valid between ${timeStart.toLocaleTimeString()} and ${timeEnd.toLocaleTimeString()}`,
//         );
//       }
//     }

//     // 7. BXGY: minimum cart quantity (depends on bxgy_type, buy_quantity, get_quantity)
//     if (voucher.voucher_type === 'BXGY') {
//       const totalQty = this.sumReservationQuantities(reservationItems);
//       this.assertBxgyMinimumTicketQuantity(voucher, totalQty);
//     }

//     // 8. AMOUNT / BXGY amount vouchers need value on the voucher row unless price card drives pricing
//     const priceCardBased = Boolean((voucher as any).is_price_card_based);
//     if (voucher.voucher_type === 'AMOUNT') {
//       if (!priceCardBased && (!voucher.value_type || voucher.value == null)) {
//         throw new Error('Voucher discount configuration is incomplete');
//       }
//     } else if (
//       voucher.voucher_type === 'BXGY' &&
//       this.normalizeBxgyType(voucher.bxgy_type) === 'AMOUNT'
//     ) {
//       if (!priceCardBased && (!voucher.value_type || voucher.value == null)) {
//         throw new Error('Voucher discount configuration is incomplete');
//       }
//     }

//     // Validate min transaction amount if reservation subtotal is provided
//     if (reservationSubTotal !== undefined && voucher.min_transaction_amount) {
//       const minTransactionAmount = Number(voucher.min_transaction_amount);
//       if (reservationSubTotal < minTransactionAmount) {
//         throw new Error(
//           `Minimum transaction amount of ${minTransactionAmount} is required for this voucher`,
//         );
//       }
//     }

//     // 9. Check usage limits (if prisma client and reservation info are provided)
//     if (prismaClient && reservationId !== undefined) {
//       // Check total redemptions
//         if (voucher.max_redemptions !== null && voucher.max_redemptions !== undefined) {
//           const totalRedemptions = await prismaClient.offers_log.count({
//             where: {
//               voucher_id: voucher.id,
//               booking_status: 'COMPLETED',
//               is_deleted: false,
//             },
//           });

//           if (totalRedemptions >= voucher.max_redemptions) {
//             throw new Error(
//               `Voucher has reached maximum redemptions limit (${voucher.max_redemptions})`,
//             );
//           }
//         }

//         // Check per-user redemptions (if customer email or phone is provided)
//         if (
//           voucher.max_redemptions_per_user !== null &&
//           voucher.max_redemptions_per_user !== undefined &&
//           (customerEmail || customerPhone)
//         ) {
//           const userRedemptionsWhere: Prisma.offers_logWhereInput = {
//             voucher_id: voucher.id,
//             booking_status: 'COMPLETED',
//             is_deleted: false,
//             ...(customerEmail
//               ? { email: customerEmail }
//               : customerPhone != null
//                 ? { phone: String(customerPhone) }
//                 : {}),
//           };

//           const userRedemptions = await prismaClient.offers_log.count({
//             where: userRedemptionsWhere,
//           });

//           if (userRedemptions >= voucher.max_redemptions_per_user) {
//             throw new Error(
//               `You have reached the maximum redemptions per user limit (${voucher.max_redemptions_per_user}) for this voucher`,
//             );
//           }
//         }

//         // Check per-day redemptions
//         if (
//           voucher.max_redemptions_per_day !== null &&
//           voucher.max_redemptions_per_day !== undefined
//         ) {
//           const todayStart = new Date(reservationDate);
//           todayStart.setHours(0, 0, 0, 0);
//           const todayEnd = new Date(reservationDate);
//           todayEnd.setHours(23, 59, 59, 999);

//           const dayRedemptions = await prismaClient.offers_log.count({
//             where: {
//               voucher_id: voucher.id,
//               booking_status: 'COMPLETED',
//               is_deleted: false,
//               created_at: {
//                 gte: todayStart,
//                 lte: todayEnd,
//               },
//             },
//           });

//           if (dayRedemptions >= voucher.max_redemptions_per_day) {
//             throw new Error(
//               `Voucher has reached maximum redemptions per day limit (${voucher.max_redemptions_per_day})`,
//             );
//           }
//         }

//         // Check per-week redemptions
//         if (
//           voucher.max_redemptions_per_week !== null &&
//           voucher.max_redemptions_per_week !== undefined
//         ) {
//           const weekStart = new Date(reservationDate);
//           weekStart.setDate(weekStart.getDate() - weekStart.getDay()); // Start of week (Sunday)
//           weekStart.setHours(0, 0, 0, 0);
//           const weekEnd = new Date(weekStart);
//           weekEnd.setDate(weekEnd.getDate() + 6);
//           weekEnd.setHours(23, 59, 59, 999);

//           const weekRedemptions = await prismaClient.offers_log.count({
//             where: {
//               voucher_id: voucher.id,
//               booking_status: 'COMPLETED',
//               is_deleted: false,
//               created_at: {
//                 gte: weekStart,
//                 lte: weekEnd,
//               },
//             },
//           });

//           if (weekRedemptions >= voucher.max_redemptions_per_week) {
//             throw new Error(
//               `Voucher has reached maximum redemptions per week limit (${voucher.max_redemptions_per_week})`,
//             );
//           }
//         }

//         // Check per-month redemptions
//         if (
//           voucher.max_redemptions_per_month !== null &&
//           voucher.max_redemptions_per_month !== undefined
//         ) {
//           const monthStart = new Date(reservationDate.getFullYear(), reservationDate.getMonth(), 1);
//           monthStart.setHours(0, 0, 0, 0);
//           const monthEnd = new Date(
//             reservationDate.getFullYear(),
//             reservationDate.getMonth() + 1,
//             0,
//           );
//           monthEnd.setHours(23, 59, 59, 999);

//           const monthRedemptions = await prismaClient.offers_log.count({
//             where: {
//               voucher_id: voucher.id,
//               booking_status: 'COMPLETED',
//               is_deleted: false,
//               created_at: {
//                 gte: monthStart,
//                 lte: monthEnd,
//               },
//             },
//           });

//           if (monthRedemptions >= voucher.max_redemptions_per_month) {
//             throw new Error(
//               `Voucher has reached maximum redemptions per month limit (${voucher.max_redemptions_per_month})`,
//             );
//           }
//         }

//         // Check per-year redemptions
//         if (
//           voucher.max_redemptions_per_year !== null &&
//           voucher.max_redemptions_per_year !== undefined
//         ) {
//           const yearStart = new Date(reservationDate.getFullYear(), 0, 1);
//           yearStart.setHours(0, 0, 0, 0);
//           const yearEnd = new Date(reservationDate.getFullYear(), 11, 31);
//           yearEnd.setHours(23, 59, 59, 999);

//           const yearRedemptions = await prismaClient.offers_log.count({
//             where: {
//               voucher_id: voucher.id,
//               booking_status: 'COMPLETED',
//               is_deleted: false,
//               created_at: {
//                 gte: yearStart,
//                 lte: yearEnd,
//               },
//             },
//           });

//           if (yearRedemptions >= voucher.max_redemptions_per_year) {
//             throw new Error(
//               `Voucher has reached maximum redemptions per year limit (${voucher.max_redemptions_per_year})`,
//             );
//           }
//         }

//       // Check min cart items (ticket count)
//       if (
//         reservationItems &&
//         voucher.min_cart_items !== null &&
//         voucher.min_cart_items !== undefined
//       ) {
//         const totalTickets = reservationItems.reduce(
//           (sum, item) => sum + (item.quantity || 0),
//           0,
//         );
//         if (totalTickets < voucher.min_cart_items) {
//           throw new Error(
//             `Minimum ${voucher.min_cart_items} ticket(s) per redemption is required for this voucher`,
//           );
//         }
//       }
//     }
//   }

//   async getOffers(params: GetOffersParams, user: AuthenticatedRequest['user']) {

//     await this.cleanupExpiredLocks(prisma);

//     const { reservation_id } = params;
//     const { organization } = user.data_scope;

//     const reservation = await prisma.reservation.findFirst({
//       where: {
//         id: reservation_id,
//         is_deleted: false,
//       },
//       include: {
//         reservation_items: {
//           where: {
//             is_deleted: false,
//           },
//           include: {
//             schedule: {
//               select: {
//                 date: true,
//                 days_of_week: true,
//                 sale_channel_id: true,
//                 price_card_id: true,
//               },
//             },
//             product: {
//               select: {
//                 id: true,
//                 business_unit_id: true,
//               },
//             },
//             ticket_class: {
//               select: {
//                 id: true,
//               },
//             },
//             ticket_type: {
//               select: {
//                 id: true,
//               },
//             },
//           },
//         },
//       },
//     });

//     if (!reservation) {
//       throw new Error('Reservation was not found');
//     }

//     if (!reservation.reservation_items || reservation.reservation_items.length === 0) {
//       return this.groupOffersByType([]);
//     }

//     // Collect unique product business unit IDs
//     const productBusinessUnitIds = [
//       ...new Set(
//         reservation.reservation_items.map(item => {
//           if (!item.product?.business_unit_id) {
//             throw new Error('This product is not mapped to any business unit');
//           }
//           return item.product.business_unit_id;
//         })
//       ),
//     ];

//     // If reservation has mixed business units → DO NOT FETCH ANY OFFER
//     if (productBusinessUnitIds.length !== 1) {
//       return this.groupOffersByType([]);
//     }

//     const reservationBusinessUnitId = productBusinessUnitIds[0];


//     // Extract unique values from reservation items
//     const reservationDate = reservation.created_at;
//     if (!reservationDate) {
//       return this.groupOffersByType([]);
//     }

//     // Get day of week from schedule table (days_of_week field)
//     // The schedule.days_of_week is a string like "MON", "TUE", etc.
//     // Get day string like "MON", "TUE"
//     const dayString = reservationDate
//       .toLocaleDateString('en-US', { weekday: 'short' })
//       .toUpperCase(); // e.g. "MON"

//     // Convert string to DayOfWeek enum
//     const dayOfWeekMap: Record<string, DayOfWeek> = {
//       SUN: DayOfWeek.SUN,
//       MON: DayOfWeek.MON,
//       TUE: DayOfWeek.TUE,
//       WED: DayOfWeek.WED,
//       THU: DayOfWeek.THU,
//       FRI: DayOfWeek.FRI,
//       SAT: DayOfWeek.SAT,
//     };

//     const dayOfWeek = dayOfWeekMap[dayString];
//     if (!dayOfWeek) {
//       return this.groupOffersByType([]);
//     }

//     // Extract unique product IDs, ticket class IDs, and ticket type IDs
//     const productIds = [...new Set(reservation.reservation_items.map(item => item.product_id))];
//     const ticketClassIds = [
//       ...new Set(reservation.reservation_items.map(item => item.ticket_class_id)),
//     ];
//     // console.log('ticketClassIds=====>', ticketClassIds);
//     const ticketTypeIds = [
//       ...new Set(reservation.reservation_items.map(item => item.ticket_type_id)),
//     ];
//     // console.log('ticketTypeIds=====>', ticketTypeIds);

//     // Build voucher query
//     // Vouchers must:
//     // 1. Be active and not deleted
//     // 2. Have valid_from <= reservation_date <= valid_until
//     // 3. Match day of week (if valid_days specified)
//     // 4. Not be in blackout dates
//     // 5. Either:
//     //    a. Have applicability rules matching product/ticket_class/ticket_type
//     //    b. OR have no applicability rules (applies to all)
//     //    (Applicability is `voucher_applicability_scope` via `voucherApplicabilities`.)

//     // Build initial query to fetch candidate vouchers
//     // We'll do comprehensive validation later to ensure ALL conditions are met
//     const where: Prisma.voucherWhereInput = {
//       is_deleted: false,
//       voucher_status: 'ACTIVE',
//       valid_from: { lte: reservationDate },
//       valid_until: { gte: reservationDate },
//       business_unit_id: reservationBusinessUnitId,
//       // Include vouchers that might be applicable (we'll validate all conditions later)
//       OR: [
//         // Vouchers with applicability rules for this organization
//         {
//           voucherApplicabilities: {
//             some: {
//               organization_id: organization,
//             },
//           },
//         },
//         // Vouchers with no applicability rules (applies to all)
//         {
//           voucherApplicabilities: {
//             none: {},
//           },
//         },
//       ],
//     };

//     // Fetch all vouchers matching the criteria
//     // We'll filter by valid days in the application layer since Prisma doesn't support
//     // "vouchers that either have no valid_days OR have valid_days including the reservation day"

//     const vouchers = await prisma.voucher.findMany({
//       where,
//       include: {
//         voucherApplicabilities: {
//           where: {
//             organization_id: organization,
//           },
//           include: {
//             product: {
//               select: {
//                 id: true,
//                 name: true,
//               },
//             },
//             ticket_class: {
//               select: {
//                 id: true,
//                 name: true,
//               },
//             },
//             ticket_type: {
//               select: {
//                 id: true,
//                 name: true,
//               },
//             },
//           },
//         },
//         voucherBankOffers: {
//           select: {
//             bank_id: true,
//           },
//         },
//       },
//     });

//     // Filter vouchers using comprehensive validation
//     // This ensures ALL conditions are met, not just any one condition
//     const filteredVouchers = await Promise.all(
//       vouchers.map(async voucher => {
//         try {
//           // Use the validation helper to check ALL conditions
//           // Note: For getOffers, we skip usage limit checks as we don't have reservation subtotal/user info
//           await this.validateVoucherForReservation({
//             voucher,
//             reservationDate,
//             dayOfWeek,
//             dayOfWeekString: dayOfWeek.toUpperCase(),
//             productIds,
//             ticketClassIds,
//             ticketTypeIds,
//             organizationId: organization,
//             reservationItems: reservation.reservation_items,
//           });
//           // If validation passes (no error thrown), include this voucher
//           return voucher;
//         } catch {
//           // If validation fails, exclude this voucher
//           return null;
//         }
//       }),
//     );

//     // console.log('filteredVouchers=====>', JSON.stringify(filteredVouchers, null, 2));

//     // Filter out null values
//     const validVouchers = filteredVouchers.filter((v): v is any => v !== null);

//     const offers: Offer[] = validVouchers.map(voucher =>
//       this.mapVoucherToOfferShape(voucher, dayOfWeek.toUpperCase()),
//     );

//     // Group offers by voucher_type
//     const groupedOffers = this.groupOffersByType(offers);
//     return groupedOffers;
//   }

//   private groupOffersByType(offers: Offer[]): { bank_offers: Offer[]; other_offers: Offer[] } {
//     const bankOffers: Offer[] = [];
//     const otherOffers: Offer[] = [];

//     // Group offers into bank_offers and other_offers
//     offers.forEach(offer => {
//       if (offer.voucher_type === 'BANK_OFFER') {
//         bankOffers.push(offer);
//       } else {
//         otherOffers.push(offer);
//       }
//     });

//     return {
//       bank_offers: bankOffers,
//       other_offers: otherOffers,
//     };
//   }

//   /**
//    * First BIN range on this bank-offer link that matches the card (same rules as validateCardBIN).
//    */
//   private findMatchedBinRangeRow(
//     cardFirst6: string,
//     cardLast4: string,
//     binRangeRelations: Array<{
//       is_active: boolean;
//       is_deleted: boolean;
//       bin_range: {
//         id: number;
//         name: string | null;
//         bin_start: string;
//         bin_end: string | null;
//         is_active: boolean;
//         is_deleted: boolean;
//       } | null;
//     }>,
//   ): {
//     id: number;
//     name: string | null;
//     bin_start: string;
//     bin_end: string | null;
//   } | null {
//     for (const rel of binRangeRelations || []) {
//       if (!rel.is_active || rel.is_deleted) continue;
//       const binRange = rel.bin_range;
//       if (!binRange || !binRange.is_active || binRange.is_deleted) continue;
//       const binStart = binRange.bin_start;
//       if (!binStart) continue;
//       const binEnd = binRange.bin_end || null;
//       if (!binEnd) {
//         if (cardFirst6 === binStart) {
//           return {
//             id: binRange.id,
//             name: binRange.name,
//             bin_start: binRange.bin_start,
//             bin_end: binRange.bin_end,
//           };
//         }
//       } else if (cardFirst6 === binStart && cardLast4 === binEnd) {
//         return {
//           id: binRange.id,
//           name: binRange.name,
//           bin_start: binRange.bin_start,
//           bin_end: binRange.bin_end,
//         };
//       }
//     }
//     return null;
//   }

//   /** Snapshot for `offers_log.metadata` and downstream `booking_record` bank-offer columns. */
//   private async resolveBankOfferSnapshot(
//     tx: Prisma.TransactionClient,
//     voucherId: number,
//     bankId: number,
//     cardFirst6: string,
//     cardLast4: string,
//   ): Promise<{
//     bank_id: number;
//     bank_name: string | null;
//     card_network_id: number | null;
//     card_network_name: string | null;
//     bin_range_id: number | null;
//     bin_range_name: string | null;
//     bin_range_start: string | null;
//     bin_range_end: string | null;
//   }> {
//     const bank = await tx.bank.findFirst({
//       where: { id: bankId, is_deleted: false },
//       select: { id: true, name: true },
//     });

//     const vbo = await tx.voucher_bank_offer.findFirst({
//       where: { voucher_id: voucherId, bank_id: bankId },
//       include: {
//         bin_ranges: {
//           where: { is_active: true, is_deleted: false },
//           include: {
//             bin_range: {
//               select: {
//                 id: true,
//                 name: true,
//                 bin_start: true,
//                 bin_end: true,
//                 is_active: true,
//                 is_deleted: true,
//               },
//             },
//           },
//         },
//         card_networks: {
//           where: {
//             card_network: { is_deleted: false, is_active: true },
//           },
//           include: {
//             card_network: { select: { id: true, name: true } },
//           },
//         },
//       },
//     });

//     const firstCn = vbo?.card_networks?.find(r => r.card_network)?.card_network ?? null;

//     let matched: {
//       id: number;
//       name: string | null;
//       bin_start: string;
//       bin_end: string | null;
//     } | null = null;
//     if (vbo?.bin_ranges?.length) {
//       matched = this.findMatchedBinRangeRow(cardFirst6, cardLast4, vbo.bin_ranges as any);
//     }

//     return {
//       bank_id: bankId,
//       bank_name: bank?.name ?? null,
//       card_network_id: firstCn?.id ?? null,
//       card_network_name: firstCn?.name ?? null,
//       bin_range_id: matched?.id ?? null,
//       bin_range_name: matched?.name ?? null,
//       bin_range_start: matched?.bin_start ?? null,
//       bin_range_end: matched?.bin_end ?? null,
//     };
//   }

//   private validateCardBIN(card_first6: string, card_last4: string, voucherBankOffers: any[]): boolean {
//     // Check if card BIN matches any BIN range in any bank offer
//     for (const bankOffer of voucherBankOffers) {
//       if (!bankOffer.bin_ranges || bankOffer.bin_ranges.length === 0) {
//         // If no BIN ranges specified, accept all cards for this bank offer
//         continue;
//       }

//       for (const binRangeRelation of bankOffer.bin_ranges) {
//         if (!binRangeRelation.is_active || binRangeRelation.is_deleted) {
//           continue;
//         }

//         const binRange = binRangeRelation.bin_range;
//         if (!binRange || !binRange.is_active || binRange.is_deleted) {
//           continue;
//         }

//         const binStart = binRange.bin_start;
//         if (!binStart) {
//           continue;
//         }

//         const binEnd = binRange.bin_end || null;

//         // If no end range, check if BIN starts with bin_start
//         if (!binEnd) {
//           if(card_first6 === binStart) {
//             return true;
//           }
//           return false;
//         } else {
//           if(card_first6 === binStart && card_last4 === binEnd) {
//             return true;
//           }
//         }
//       }
//     }

//     return false;
//   }


//   /**
//    * Same eligibility as getOffersByBankAndCard for this voucher (bank + BIN + catalog rules).
//    */
//   private async assertBankOfferAllowedForBankAndCard(
//     user: AuthenticatedRequest['user'],
//     voucherId: number,
//     bankCard: GetOffersByBankCardParams,
//   ): Promise<void> {
//     const grouped = await this.getOffersByBankAndCard(bankCard, user);
//     const allowed = [...grouped.bank_offers, ...grouped.other_offers].some(
//       o => o.voucher_id === voucherId,
//     );
//     if (!allowed) {
//       throw new Error('This bank offer is not valid for the selected bank and card');
//     }
//   }

//   async applyVoucher(
//     params: ApplyVoucherPayload,
//     user: AuthenticatedRequest['user'],
//   ): Promise<ApplyVoucherResponse> {
//     const {
//       reservation_id,
//       voucher_id,
//       voucher_code,
//       card_number,
//       bank_id,
//       card_first6,
//       card_last4,
//     } = params;
//     const { organization } = user.data_scope;

//     if (!voucher_id && !voucher_code) {
//       throw new Error('Either voucher_id or voucher_code is required');
//     }

//     return await prisma.$transaction(async tx => {
//       await this.cleanupExpiredLocks(tx);

//       const existingOffer = await tx.offers_log.findFirst({
//         where: {
//           reservation_id,
//           booking_status: { in: ['LOCKED', 'APPLIED'] },
//           is_deleted: false,
//         },
//       });

//       if (existingOffer) {
//         throw new Error('A voucher has already been applied to this reservation');
//       }

//       const reservation = await tx.reservation.findFirst({
//         where: {
//           id: reservation_id,
//           is_deleted: false,
//         },
//         include: {
//           reservation_items: {
//             where: { is_deleted: false },
//             select: {
//               id: true,
//               schedule_id: true,
//               product_id: true,
//               ticket_class_id: true,
//               ticket_type_id: true,
//               quantity: true,
//               unit_price: true,
//               total_price: true,
//               addon_amount: true,
//               is_tax_exclusive: true,
//               course_session_count: true,
//               private_session_slots: true,
//               private_session_config_id: true,
//               schedule: {
//                 select: {
//                   date: true,
//                   days_of_week: true,
//                   sale_channel_id: true,
//                   price_card_id: true,
//                 },
//               },
//               product: {
//                 select: { id: true, business_unit_id: true },
//               },
//               ticket_class: { select: { id: true } },
//               ticket_type: { select: { id: true } },
//             },
//           },
//         },
//       });

//       if (!reservation) {
//         throw new Error('Reservation was not found');
//       }

//       if (!reservation.reservation_items || reservation.reservation_items.length === 0) {
//         throw new Error('This reservation has no items');
//       }

//       const reservationDate = reservation.created_at;
//       if (!reservationDate) {
//         throw new Error('Reservation date was not found');
//       }

//       const dayString = reservationDate
//         .toLocaleDateString('en-US', { weekday: 'short' })
//         .toUpperCase();

//       const dayOfWeekMap: Record<string, DayOfWeek> = {
//         SUN: DayOfWeek.SUN,
//         MON: DayOfWeek.MON,
//         TUE: DayOfWeek.TUE,
//         WED: DayOfWeek.WED,
//         THU: DayOfWeek.THU,
//         FRI: DayOfWeek.FRI,
//         SAT: DayOfWeek.SAT,
//       };

//       const dayOfWeek = dayOfWeekMap[dayString];
//       if (!dayOfWeek) {
//         throw new Error('Invalid reservation day');
//       }

//       const productIds = [...new Set(reservation.reservation_items.map(item => item.product_id))];
//       const ticketClassIds = [
//         ...new Set(reservation.reservation_items.map(item => item.ticket_class_id)),
//       ];
//       const ticketTypeIds = [
//         ...new Set(reservation.reservation_items.map(item => item.ticket_type_id)),
//       ];

//       const productIdForLog = productIds.length === 1 ? productIds[0] : null;

//       const voucherWhere: Prisma.voucherWhereInput = {
//         is_deleted: false,
//         voucher_status: 'ACTIVE',
//       };

//       if (voucher_id) {
//         voucherWhere.id = voucher_id;
//       } else if (voucher_code) {
//         voucherWhere.code = voucher_code;
//       }

//       const voucher = await tx.voucher.findFirst({
//         where: voucherWhere,
//         include: {
//           voucherApplicabilities: {
//             where: { organization_id: organization },
//           },
//           voucherBankOffers: {
//             include: {
//               bin_ranges: {
//                 where: { is_active: true, is_deleted: false },
//                 include: { bin_range: true },
//               },
//             },
//           },
//         },
//       });

//       if (!voucher) {
//         throw new Error('Voucher was not found or is not active');
//       }

//       if (!voucher.business_unit_id) {
//         throw new Error('This voucher is not mapped to any business unit');
//       }

//       const productBusinessUnitIds = [
//         ...new Set(
//           reservation.reservation_items
//             .map(item => item.product?.business_unit_id)
//             .filter(Boolean),
//         ),
//       ] as number[];

//       if (productBusinessUnitIds.length !== 1) {
//         throw new Error('Reservation contains products from multiple business units');
//       }

//       if (voucher.business_unit_id !== productBusinessUnitIds[0]) {
//         throw new Error('This voucher is not applicable for this product business unit');
//       }

//       const userMatch: any[] = [];
//       if (reservation.email) userMatch.push({ email: reservation.email });
//       if (reservation.phone) userMatch.push({ phone: reservation.phone });

//       if (userMatch.length > 0) {
//         const activeUserLock = await tx.offers_log.findFirst({
//           where: {
//             voucher_id: voucher.id,
//             booking_status: { in: ['LOCKED', 'APPLIED', 'COMPLETED'] },
//             is_deleted: false,
//             OR: userMatch,
//           },
//         });

//         if (activeUserLock) {
//           throw new Error('This voucher is already being used by you');
//         }
//       }

//       const cardFirst6Trim = card_first6?.trim();
//       const cardLast4Trim = card_last4?.trim();

//       if (voucher.voucher_type === 'BANK_OFFER') {
//         if (bank_id == null || !cardFirst6Trim || !cardLast4Trim) {
//           throw new Error('bank_id, card_first6, and card_last4 are required for bank offers');
//         }
//         if (!/^\d{6}$/.test(cardFirst6Trim) || !/^\d{4}$/.test(cardLast4Trim)) {
//           throw new Error('card_first6 and card_last4 must be 6 and 4 digits respectively');
//         }
//         const assembled = `${cardFirst6Trim}xxxx${cardLast4Trim}`;
//         const cardNorm = card_number?.trim();
//         if (cardNorm && cardNorm !== assembled) {
//           throw new Error('card_number does not match card_first6 and card_last4');
//         }

//         await this.assertBankOfferAllowedForBankAndCard(user, voucher.id, {
//           bank_id: Number(bank_id),
//           card_first6: cardFirst6Trim,
//           card_last4: cardLast4Trim,
//         });

//         if (!/^\d{6}xxxx\d{4}$/.test(assembled)) {
//           throw new Error('The card number format is invalid. Expected format: 123456xxxx1234');
//         }
//       } else if (card_number) {
//         throw new Error('Card number is only required for bank offer vouchers');
//       }

//       let subTotal = Number(reservation.sub_total);

//       const lockEntry = await tx.offers_log.create({
//         data: {
//           reservation_id,
//           voucher_id: voucher.id,
//           product_id: productIdForLog,
//           customer_name: reservation.customer_name,
//           email: reservation.email,
//           phone: reservation.phone,
//           pos_user_id: user.id,
//           pos_user_name: `${user.first_name || ''} ${user.last_name || ''}`.trim(),
//           offer_code: voucher.code,
//           offer_name: voucher.name,
//           booking_status: 'LOCKED',
//         },
//       });

//       await this.validateVoucherForReservation({
//         voucher,
//         reservationDate,
//         dayOfWeek,
//         dayOfWeekString: dayOfWeek?.toUpperCase() || null,
//         productIds,
//         ticketClassIds,
//         ticketTypeIds,
//         organizationId: organization,
//         reservationItems: reservation.reservation_items,
//         reservationSubTotal: subTotal,
//         reservationId: reservation_id,
//         customerEmail: reservation.email,
//         customerPhone: reservation.phone ? Number(reservation.phone) : null,
//         prismaClient: tx,
//       });

//       let taxAmount = Number(reservation.tax_amount);

//       const priceCardVoucherRepricesLines =
//         Boolean(voucher.is_price_card_based) &&
//         (voucher.voucher_type === 'AMOUNT' ||
//           voucher.voucher_type === 'BANK_OFFER' ||
//           (voucher.voucher_type === 'BXGY' &&
//             this.normalizeBxgyType(voucher.bxgy_type) === 'AMOUNT'));

//       let priceCardVoucherRollback: PriceCardVoucherRollback | undefined;
//       if (priceCardVoucherRepricesLines) {
//         priceCardVoucherRollback = await this.capturePriceCardVoucherRollbackSnapshot(
//           tx,
//           reservation_id,
//         );
//         const totals = await this.repriceReservationLinesForPriceCardVoucher(
//           tx,
//           voucher,
//           reservation_id,
//           reservation.reservation_items,
//         );
//         subTotal = totals.sub_total;
//         taxAmount = totals.tax_amount;
//       }

//       let discountAmount = 0;
//       let discountBasis = voucher.value_type || '';
//       let percentage: number | undefined;
//       let fixedAmount: number | undefined;
//       let maxDiscountCap: number | undefined;
//       let minTransactionAmount: number | undefined;

//       if (voucher.voucher_type === 'BANK_OFFER') {
//         if (voucher.is_price_card_based) {
//           discountBasis = 'PRICE_CARD';
//           discountAmount = 0;
//         } else {
//           discountBasis = 'BANK_OFFER';
//           if (!voucher.value_type || voucher.value == null) {
//             discountAmount = 0;
//           } else {
//             switch (voucher.value_type) {
//               case 'FIXED_AMOUNT':
//                 fixedAmount = Number(voucher.value || 0);
//                 discountAmount = Math.min(fixedAmount, subTotal);
//                 break;
//               case 'PERCENTAGE':
//                 percentage = Number(voucher.value || 0);
//                 discountAmount = (subTotal * percentage) / 100;
//                 maxDiscountCap = voucher.max_discount_amount
//                   ? Number(voucher.max_discount_amount)
//                   : undefined;
//                 if (maxDiscountCap) {
//                   discountAmount = Math.min(discountAmount, maxDiscountCap);
//                 }
//                 discountAmount = Math.min(discountAmount, subTotal);
//                 break;
//               default:
//                 discountAmount = 0;
//             }
//           }
//         }
//       } else if (voucher.voucher_type === 'BXGY') {
//         discountBasis = 'BXGY';
//         const totalQty = this.sumReservationQuantities(reservation.reservation_items);
//         this.assertBxgyMinimumTicketQuantity(voucher, totalQty);

//         if (this.normalizeBxgyType(voucher.bxgy_type) === 'AMOUNT') {
//           if (voucher.is_price_card_based) {
//             discountAmount = 0;
//             discountBasis = 'PRICE_CARD';
//           } else if (!voucher.value_type || voucher.value == null) {
//             throw new Error('Voucher discount configuration is incomplete');
//           } else {
//             switch (voucher.value_type) {
//               case 'FIXED_AMOUNT':
//                 fixedAmount = Number(voucher.value || 0);
//                 discountAmount = fixedAmount;
//                 minTransactionAmount = voucher.min_transaction_amount
//                   ? Number(voucher.min_transaction_amount)
//                   : undefined;
//                 if (minTransactionAmount && subTotal < minTransactionAmount) {
//                   throw new Error(
//                     `Minimum transaction amount of ${minTransactionAmount} is required for this voucher`,
//                   );
//                 }
//                 discountAmount = Math.min(discountAmount, subTotal);
//                 break;

//               case 'PERCENTAGE':
//                 percentage = Number(voucher.value || 0);
//                 discountAmount = (subTotal * percentage) / 100;
//                 maxDiscountCap = voucher.max_discount_amount
//                   ? Number(voucher.max_discount_amount)
//                   : undefined;
//                 minTransactionAmount = voucher.min_transaction_amount
//                   ? Number(voucher.min_transaction_amount)
//                   : undefined;
//                 if (maxDiscountCap) {
//                   discountAmount = Math.min(discountAmount, maxDiscountCap);
//                 }
//                 if (minTransactionAmount && subTotal < minTransactionAmount) {
//                   throw new Error(
//                     `Minimum transaction amount of ${minTransactionAmount} is required for this voucher`,
//                   );
//                 }
//                 discountAmount = Math.min(discountAmount, subTotal);
//                 break;

//               default:
//                 throw new Error('This voucher value type is not supported');
//             }
//           }
//         } else {
//           discountAmount = this.computeBxgyQuantityDiscountFromCheapestLine(
//             reservation.reservation_items,
//             subTotal,
//           );
//         }
//       } else if (voucher.voucher_type === 'AMOUNT' && voucher.is_price_card_based) {
//         discountAmount = 0;
//         discountBasis = 'PRICE_CARD';
//       } else if (!voucher.value_type || voucher.value == null) {
//         throw new Error('Voucher discount configuration is incomplete');
//       } else {
//         switch (voucher.value_type) {
//           case 'FIXED_AMOUNT':
//             fixedAmount = Number(voucher.value || 0);
//             discountAmount = fixedAmount;
//             minTransactionAmount = voucher.min_transaction_amount
//               ? Number(voucher.min_transaction_amount)
//               : undefined;
//             if (minTransactionAmount && subTotal < minTransactionAmount) {
//               throw new Error(
//                 `Minimum transaction amount of ${minTransactionAmount} is required for this voucher`,
//               );
//             }
//             discountAmount = Math.min(discountAmount, subTotal);
//             break;

//           case 'PERCENTAGE':
//             percentage = Number(voucher.value || 0);
//             discountAmount = (subTotal * percentage) / 100;
//             maxDiscountCap = voucher.max_discount_amount
//               ? Number(voucher.max_discount_amount)
//               : undefined;
//             minTransactionAmount = voucher.min_transaction_amount
//               ? Number(voucher.min_transaction_amount)
//               : undefined;
//             if (maxDiscountCap) {
//               discountAmount = Math.min(discountAmount, maxDiscountCap);
//             }
//             if (minTransactionAmount && subTotal < minTransactionAmount) {
//               throw new Error(
//                 `Minimum transaction amount of ${minTransactionAmount} is required for this voucher`,
//               );
//             }
//             discountAmount = Math.min(discountAmount, subTotal);
//             break;

//         // case 'COMPLEMENTARY':
//         //   percentage = 100;
//         //   discountAmount = subTotal;
//         //   break;

//         // case 'BXGY':
//         //   if (valueSettings.custom_discount_percent) {
//         //     percentage = Number(valueSettings.custom_discount_percent);
//         //     discountAmount = (subTotal * percentage) / 100;
//         //   } else {
//         //     const buyQty = valueSettings.buy_quantity || 1;
//         //     const getQty = valueSettings.get_quantity || 1;
//         //     const totalQty = reservation.reservation_items.reduce(
//         //       (sum, item) => sum + (item.quantity || 0),
//         //       0,
//         //     );
//         //     if (totalQty > 0) {
//         //       const freeQty = Math.floor(totalQty / (buyQty + getQty)) * getQty;
//         //       const avgPrice = subTotal / totalQty;
//         //       discountAmount = freeQty * avgPrice;
//         //     } else {
//         //       discountAmount = 0;
//         //     }
//         //   }
//         //   discountAmount = Math.min(discountAmount, subTotal);
//         //   break;

//           default:
//             throw new Error('This voucher value type is not supported');
//         }
//       }

//       const discountedAmount = subTotal - discountAmount;
//       const newGrandTotal = subTotal + taxAmount - discountAmount;

//       const newDiscountAmount = new Prisma.Decimal(discountAmount);
//       const newGrandTotalDecimal = new Prisma.Decimal(newGrandTotal);

//       const reservationUpdateData: Prisma.reservationUpdateInput = {
//         discount_amount: newDiscountAmount,
//         grand_total: newGrandTotalDecimal,
//       };
//       if (priceCardVoucherRepricesLines) {
//         reservationUpdateData.sub_total = new Prisma.Decimal(subTotal);
//         reservationUpdateData.tax_amount = new Prisma.Decimal(taxAmount);
//       }

//       await tx.reservation.update({
//         where: { id: reservation_id },
//         data: reservationUpdateData,
//       });

//       let bankOfferMetadata: Prisma.InputJsonValue | undefined;
//       if (
//         voucher.voucher_type === 'BANK_OFFER' &&
//         bank_id != null &&
//         cardFirst6Trim &&
//         cardLast4Trim
//       ) {
//         const snap = await this.resolveBankOfferSnapshot(
//           tx,
//           voucher.id,
//           Number(bank_id),
//           cardFirst6Trim,
//           cardLast4Trim,
//         );
//         bankOfferMetadata = {
//           bank_offer_checkout: {
//             ...snap,
//             amount_collectable_from_bank: discountAmount,
//           },
//         };
//       }

//       const mergedOfferMetadata: Record<string, unknown> = {
//         ...(bankOfferMetadata !== undefined
//           ? ({ ...(bankOfferMetadata as object) } as Record<string, unknown>)
//           : {}),
//         ...(priceCardVoucherRollback !== undefined
//           ? { price_card_voucher_rollback: priceCardVoucherRollback }
//           : {}),
//       };
//       const hasOfferMetadata = Object.keys(mergedOfferMetadata).length > 0;

//       await tx.offers_log.update({
//         where: { id: lockEntry.id },
//         data: {
//           booking_status: 'APPLIED',
//           value_type: voucher.value_type,
//           discount_amount: newDiscountAmount,
//           ...(hasOfferMetadata
//             ? { metadata: mergedOfferMetadata as Prisma.InputJsonValue }
//             : {}),
//         },
//       });

//       return {
//         success: true,
//         message: 'Voucher applied successfully',
//         discount_details: {
//           discount_amount: discountAmount,
//           value_type:
//             voucher.value_type ||
//             (voucher.is_price_card_based ? 'PRICE_CARD' : ''),
//           discount_basis: discountBasis,
//           original_amount: subTotal,
//           discounted_amount: discountedAmount,
//           percentage,
//           fixed_amount: fixedAmount,
//           max_discount_cap: maxDiscountCap,
//           min_transaction_amount: minTransactionAmount,
//         },
//         voucher_info: {
//           voucher_id: voucher.id,
//           voucher_code: voucher.code,
//           voucher_name: voucher.name,
//           is_price_card_based: Boolean(voucher.is_price_card_based),
//         },
//         reservation_info: {
//           reservation_id: reservation.id,
//           sub_total: subTotal,
//           tax_amount: taxAmount,
//           discount_amount: discountAmount,
//           grand_total: newGrandTotal,
//         },
//       };
//     });
//   }


//   async removeVoucher(params: RemoveVoucherPayload, _user: AuthenticatedRequest['user']): Promise<RemoveVoucherResponse> {
//     const { reservation_id } = params;

//     return await prisma.$transaction(async tx => {
//       // Get reservation
//       const reservation = await tx.reservation.findFirst({
//         where: {
//           id: reservation_id,
//           is_deleted: false,
//         },
//       });

//       if (!reservation) {
//         throw new Error('Reservation was not found');
//       }

//       // Find the applied voucher for this reservation
//       const appliedOffer = await tx.offers_log.findFirst({
//         where: {
//           reservation_id: reservation_id,
//           booking_status: { in: ['LOCKED', 'APPLIED', 'COMPLETED'] },
//           is_deleted: false,
//         },
//         include: {
//           voucher: {
//             select: {
//               id: true,
//               code: true,
//               name: true,
//               is_price_card_based: true,
//             },
//           },
//         },
//       });

//       if (!appliedOffer) {
//         throw new Error('No voucher is currently applied to this reservation');
//       }

//       const discountAmount = Number(appliedOffer.discount_amount);
//       const voucherRow = appliedOffer.voucher as {
//         id: number;
//         code: string;
//         name: string;
//         is_price_card_based: boolean | null;
//       };
//       const isPriceCardBased = Boolean(voucherRow.is_price_card_based);

//       const rawMeta = appliedOffer.metadata;
//       const metaObj =
//         rawMeta != null && typeof rawMeta === 'object' && !Array.isArray(rawMeta)
//           ? (rawMeta as Record<string, unknown>)
//           : {};
//       const rollbackRaw = metaObj['price_card_voucher_rollback'];
//       const rollbackSnapshot =
//         rollbackRaw != null &&
//         typeof rollbackRaw === 'object' &&
//         !Array.isArray(rollbackRaw) &&
//         (rollbackRaw as PriceCardVoucherRollback).version === 1 &&
//         Array.isArray((rollbackRaw as PriceCardVoucherRollback).lines)
//           ? (rollbackRaw as PriceCardVoucherRollback)
//           : undefined;

//       let subTotal: number;
//       let taxAmount: number;

//       if (isPriceCardBased) {
//         if (rollbackSnapshot && rollbackSnapshot.lines.length > 0) {
//           const totals = await this.restorePriceCardVoucherFromRollback(
//             tx,
//             reservation_id,
//             rollbackSnapshot,
//           );
//           subTotal = totals.sub_total;
//           taxAmount = totals.tax_amount;
//         } else {
//           const totals = await this.repriceReservationLinesToNaturalSchedulePricing(
//             tx,
//             reservation_id,
//           );
//           subTotal = totals.sub_total;
//           taxAmount = totals.tax_amount;
//         }

//         const newDiscountAmount = new Prisma.Decimal(0);
//         const newGrandTotal = new Prisma.Decimal(
//           this.roundMoney(subTotal + taxAmount),
//         );

//         await tx.reservation.update({
//           where: { id: reservation_id },
//           data: {
//             sub_total: new Prisma.Decimal(subTotal),
//             tax_amount: new Prisma.Decimal(taxAmount),
//             discount_amount: newDiscountAmount,
//             grand_total: newGrandTotal,
//           },
//         });
//       } else {
//         subTotal = Number(reservation.sub_total);
//         taxAmount = Number(reservation.tax_amount);
//         const newDiscountAmount = new Prisma.Decimal(0);
//         const newGrandTotal = new Prisma.Decimal(subTotal + taxAmount);

//         await tx.reservation.update({
//           where: { id: reservation_id },
//           data: {
//             discount_amount: newDiscountAmount,
//             grand_total: newGrandTotal,
//           },
//         });
//       }

//       await tx.offers_log.update({
//         where: { id: appliedOffer.id },
//         data: {
//           booking_status: 'CANCELLED',
//         },
//       });

//       const newGrandTotalNum = this.roundMoney(subTotal + taxAmount);

//       return {
//         success: true,
//         message: 'Voucher removed successfully',
//         reservation_info: {
//           reservation_id: reservation.id,
//           sub_total: subTotal,
//           tax_amount: taxAmount,
//           discount_amount: 0,
//           grand_total: newGrandTotalNum,
//         },
//         removed_voucher: {
//           voucher_id: voucherRow.id,
//           voucher_code: voucherRow.code,
//           voucher_name: voucherRow.name,
//           discount_amount: discountAmount,
//         },
//       };
//     });
//   }
// }
