import { prisma } from '@/config/prisma';
import { product_type, reservation_status, bookingEventType } from '@prisma/client';
import { AuthenticatedRequest } from '@/middleware/authmiddleware';
import { AppError } from '@/middleware/errorHandler';
import {
  resolveBusinessUnitTimezone,
  utcBoundsForCalendarDayYmd,
  buildScheduleSlotStart,
  resolveProductTimezone,
} from '@/utils/business-timezone.helper';
import {
  buildBookingCalendarIcs,
  slugifyIcsFilename,
} from '@/utils/calendarIcs';
import { AppleCalendarIcsResult } from './common.types';
import {
  SupervisorCredentials,
  verifyPosSupervisorCredentials,
} from '@/utils/posSupervisorAuth';

export class CommonService {
  async verifySupervisor(
    user: AuthenticatedRequest['user'],
    credentials: SupervisorCredentials,
  ): Promise<{ supervisor_user_id: number }> {
    const { supervisorUserId } = await verifyPosSupervisorCredentials(user, credentials);
    return { supervisor_user_id: supervisorUserId };
  }

  private async getCurrencyDetails(user: AuthenticatedRequest['user']): Promise<any> {
    const currencyId = user.token_record.currency_id;
    if (!currencyId) return null;

    const currency = await prisma.currency.findFirst({
      where: {
        id: currencyId,
        is_deleted: false,
      },
      select: {
        id: true,
        name: true,
        code: true,
      },
    });

    return currency ?? null;
  }

  async getCurrencyDetail(user: AuthenticatedRequest['user']): Promise<any> {
    const currencyDetails = await this.getCurrencyDetails(user);
    return {
      currency: currencyDetails,
    };
  }

  /** Active countries from `country` — `name` / `code` align with `customer.country` / `customer.countryCode`. */
  async getCountries(): Promise<{ code: string; name: string }[]> {
    const rows = await prisma.country.findMany({
      where: {
        is_deleted: false,
        is_active: true,
      },
      select: {
        name: true,
        iso_code: true,
      },
      orderBy: { name: 'asc' },
    });
    return rows.map((r) => ({ code: r.iso_code ?? '', name: r.name }));
  }

  async getPaymentModes(): Promise<any> {
    const paymentModes = await prisma.payment_mode.findMany({
      where: {
        is_deleted: false,
        is_active: true,
      },
      select: {
        id: true,
        name: true,
        code: true,
      },
    });
    return paymentModes;
  }

  async getCategories(
    user: AuthenticatedRequest['user'],
    productType: 'PRODUCT' | 'COURSE' | 'EVENT' | 'CASH_CARD' | undefined,
    date: string | undefined,
  ): Promise<any> {
    const buIds = user.data_scope.business_unit ?? [];
    const businessTimezone = buIds.length
      ? await resolveBusinessUnitTimezone(buIds[0])
      : 'UTC';

    const hasDate = Boolean(date?.trim());
    const start = hasDate
      ? utcBoundsForCalendarDayYmd(date!, businessTimezone).start
      : undefined;
    const end = hasDate
      ? utcBoundsForCalendarDayYmd(date!, businessTimezone).end
      : undefined;
    const now = new Date();

    const productTypeMap = {
      PRODUCT: [product_type.SINGLE],
      COURSE: [product_type.COURSE, product_type.PRIVATE_SESSION],
      EVENT: [product_type.EVENT],
      CASH_CARD: [product_type.CASH_CARD],
    };

    const categories = await prisma.category.findMany({
      where: {
        is_deleted: false,
        is_active: true,
        ...(productType && {
          product_type: {
            in: productTypeMap[productType],
          },
        }),
        ...(hasDate && productType !== 'CASH_CARD' && start && end && {
          products: {
            some: {
              is_deleted: false,
              status: { in: ['PUBLISHED', 'OPEN_TO_SALE'] },
              schedules: {
                some: {
                  is_deleted: false,
                  is_active: true,
                  start_datetime: { gte: start, lte: end },
                },
              },
            },
          },
        }),
        ...(!hasDate && productType === 'EVENT' && {
          products: {
            some: {
              is_deleted: false,
              status: { in: ['PUBLISHED', 'OPEN_TO_SALE'] },
              product_type: product_type.EVENT,
              schedules: {
                some: {
                  is_deleted: false,
                  is_active: true,
                  start_datetime: { gte: now },
                },
              },
            },
          },
        }),
        ...(!hasDate && productType && productType !== 'CASH_CARD' && productType !== 'EVENT' && {
          products: {
            some: {
              is_deleted: false,
              status: { in: ['PUBLISHED', 'OPEN_TO_SALE'] },
            },
          },
        }),
        ...(productType === 'CASH_CARD' && {
          products: {
            some: {
              is_deleted: false,
              product_type: product_type.CASH_CARD,
              status: { in: ['PUBLISHED', 'OPEN_TO_SALE'] },
            },
          },
        }),
      },
      select: {
        id: true,
        name: true,
        slug: true,
      },
    });
    return categories;
  }

  async getCashRegisterDetails(user: AuthenticatedRequest['user']): Promise<any> {
    const token_record = user.token_record;
    const currentTerminalId = token_record.terminal_id;
    const currencyDetails = await this.getCurrencyDetails(user);

    const session = await prisma.pos_session.findFirst({
      where: {
        terminal_id: currentTerminalId,
        is_deleted: false,
        is_active: true,
      },
      include: {
        posSessionBalances: true,
      },
    });

    if (!session) throw new Error('Session not found');

    /* ---------------- CASH ---------------- */

    const openingCash = session.posSessionBalances
      .filter(b => b.balance_type === 'OPENING')
      .reduce((sum, b) => sum + Number(b.total_amount ?? 0), 0);

    /* ---------------- SALES ---------------- */

    const [sales, cashPayments, cashRefunds] = await Promise.all([
      prisma.transaction_master.aggregate({
        where: {
          is_deleted: false,
          is_active: true,
          payment_status: 'PAID',
          terminal_id: session.terminal_id,
          payment_date: {
            gte: session.start_time,
            lte: session.end_time ?? new Date(),
          },
        },
        _sum: { grand_total: true },
      }),

      prisma.transaction_master.aggregate({
        where: {
          is_deleted: false,
          is_active: true,
          payment_status: 'PAID',
          terminal_id: session.terminal_id,
          payment_mode: { code: 'CASH' },
          payment_date: {
            gte: session.start_time,
            lte: session.end_time ?? new Date(),
          },
        },
        _sum: { grand_total: true },
      }),
      prisma.transaction_master.aggregate({
        where: {
          is_deleted: false,
          is_active: true,
          payment_status: 'VOID',
          terminal_id: session.terminal_id,
          payment_mode: { code: 'CASH' },
          payment_date: {
            gte: session.start_time,
            lte: session.end_time ?? new Date(),
          },
        },
        _sum: { grand_total: true },
      }),
    ]);

    const totalSaleAmount = Number(sales._sum.grand_total ?? 0);
    const totalPayment = totalSaleAmount;
    const cashPayment = Number(cashPayments._sum.grand_total ?? 0);

    /* ---------------- PLACEHOLDERS ---------------- */
    const totalSaleReturn = Number(cashRefunds._sum.grand_total ?? 0);

    /* ---------------- FINAL ---------------- */

    const totalCash = openingCash + cashPayment - totalSaleReturn;

    return {
      currency: currencyDetails,
      details: {
        opening_cash: openingCash,
        cash_in_hand: openingCash + cashPayment,
        total_sale_amount: totalSaleAmount,
        total_payment: totalPayment,
        cash_payment: cashPayment,
        total_sale_return: totalSaleReturn,
        total_cash: totalCash,
      },
    };
  }

  async getTodaySales(user: AuthenticatedRequest['user']): Promise<any> {
    const token_record = user.token_record;
    const terminalId = token_record.terminal_id;
    const currencyDetails = await this.getCurrencyDetails(user);

    /* ---------------- GET ACTIVE SESSION ---------------- */
    const session = await prisma.pos_session.findFirst({
      where: {
        terminal_id: terminalId,
        is_deleted: false,
        is_active: true,
      },
    });

    if (!session) throw new Error('Session not found');

    /* ---------------- FETCH ALL PAYMENT MODES ---------------- */
    const paymentModes = await prisma.payment_mode.findMany({
      where: {
        is_active: true,
        is_deleted: false,
      },
      select: {
        id: true,
        name: true,
        code: true,
      },
    });

    /* ---------------- INIT PAYMENT MAP ---------------- */
    const paymentMap = new Map<number, { code: string; name: string; total: number }>();

    for (const mode of paymentModes) {
      paymentMap.set(mode.id, {
        code: mode.code || 'UNKNOWN',
        name: mode.name,
        total: 0,
      });
    }

    /* ---------------- FETCH TRANSACTIONS ---------------- */
    const transactions = await prisma.transaction_master.findMany({
      where: {
        is_deleted: false,
        is_active: true,
        terminal_id: terminalId,
        payment_status: {
          in: ['PAID', 'VOID'],
        },
      },
      select: {
        grand_total: true,
        payment_status: true,
        payment_mode_id: true,
      },
    });

    /* ---------------- CALCULATIONS ---------------- */

    let totalSaleAmount = 0;
    let totalSaleReturn = 0;

    for (const txn of transactions) {
      const amount = Number(txn.grand_total ?? 0);

      // PAID → Sales + Payment summary
      if (txn.payment_status === 'PAID') {
        totalSaleAmount += amount;

        if (paymentMap.has(txn.payment_mode_id)) {
          paymentMap.get(txn.payment_mode_id)!.total += amount;
        }
      }

      // VOID → Sale return only
      if (txn.payment_status === 'VOID') {
        totalSaleReturn += amount;
        totalSaleAmount -= amount;
      }
    }

    /* ---------------- FINAL PAYMENT SUMMARY ---------------- */
    const paymentSummary = Array.from(paymentMap.values()).sort((a, b) =>
      a.name.localeCompare(b.name),
    );

    /* ---------------- TOTAL PAYMENT ---------------- */
    const totalPayment = paymentSummary.reduce((sum, p) => sum + p.total, 0);

    /* ---------------- CASH PAYMENT ---------------- */
    const cashPayment = paymentSummary.find(p => p.code === 'CASH')?.total || 0;

    const paymentFlat: Record<string, number> = {};

    for (const p of paymentSummary) {
      // normalize key
      const key =
        (p.code || p.name)
          ?.toLowerCase()
          .replace(/[^a-z0-9]+/g, '_')
          .replace(/^_|_$/g, '') + '_payment';

      paymentFlat[key] = p.total;
    }

    /* ---------------- FINAL RESPONSE ---------------- */
    return {
      currency: currencyDetails,
      details: {
        ...paymentFlat,
        cash_payment: cashPayment,
        total_payment: totalPayment,
        total_sale_return: totalSaleReturn,
        total_sale_amount: totalSaleAmount,
      },
    };
  }

  async getLastOrderNumber(user: AuthenticatedRequest['user']) {
    const token_record = user.token_record;
    const currentTerminalId = token_record.terminal_id;

    const session = await prisma.pos_session.findFirst({
      where: {
        user_id: user.id,
        terminal_id: currentTerminalId,
        is_deleted: false,
        is_active: true,
      },
    });

    if (!session) {
      throw new Error('Session not found');
    }

    const latestTransaction = await prisma.transaction_master.findFirst({
      where: {
        user_id: user.id,
        terminal_id: session.terminal_id,
        is_deleted: false,
        is_active: true,
        payment_status: 'PAID',
        payment_date: {
          gte: session.start_time,
          lte: session.end_time ?? new Date(),
        },
      },
      orderBy: [{ payment_date: 'desc' }, { id: 'desc' }],
      select: {
        id: true,
        reservation_id: true,
      },
    });

    if (!latestTransaction) {
      throw new Error('No transactions found in active session');
    }

    const reservationId = latestTransaction.reservation_id;

    if (!reservationId) {
      throw new Error('Reservation ID not found for the latest transaction');
    }

    const reservation = await prisma.reservation.findUnique({
      where: {
        id: reservationId,
      },
      select: {
        order_number: true,
      },
    });

    if (!reservation) {
      throw new Error('Reservation not found');
    }

    return reservation.order_number;
  }
  
  async getAppleCalenderIcs(barcode: string): Promise<AppleCalendarIcsResult> {
    const normalizedBarcode = String(barcode ?? '').trim();
    if (!normalizedBarcode) {
      throw new AppError('Barcode is required', 400);
    }

    const bookingRecord = await prisma.booking_record.findFirst({
      where: {
        is_deleted: false,
        is_active: true,
        booking_status: reservation_status.CONVERTED,
        product_type: product_type.EVENT,
        OR: [{ internal_barcode: normalizedBarcode }, { det_barcode: normalizedBarcode }],
      },
      select: {
        id: true,
        order_number: true,
        internal_barcode: true,
        det_barcode: true,
        product_id: true,
        product_name: true,
        seat_name: true,
        seat_number: true,
        gate_name: true,
        zone_name: true,
        ticket_class_name: true,
        det_section: true,
        schedule_date: true,
        schedule_start: true,
        schedule_end: true,
      },
    });

    if (!bookingRecord) {
      throw new AppError('Booking not found for this barcode', 404);
    }

    if (!bookingRecord.schedule_date || !bookingRecord.schedule_start || !bookingRecord.schedule_end) {
      throw new AppError('Event schedule is not available for this booking', 400);
    }

    const timezone = await resolveProductTimezone(bookingRecord.product_id);
    const eventStart = buildScheduleSlotStart(
      bookingRecord.schedule_date,
      bookingRecord.schedule_start,
      timezone,
    );
    const eventEnd = buildScheduleSlotStart(
      bookingRecord.schedule_date,
      bookingRecord.schedule_end,
      timezone,
    );

    if (!eventStart?.isValid || !eventEnd?.isValid) {
      throw new AppError('Event schedule is not available for this booking', 400);
    }

    const seatName = bookingRecord.seat_name?.trim() || null;
    const seatNumber = bookingRecord.seat_number?.trim() || null;
    const seatLabel =
      seatName && seatNumber
        ? `${seatName}:${seatNumber}`
        : seatName ?? seatNumber;

    const ticketLabel = [bookingRecord.ticket_class_name, bookingRecord.det_section]
      .filter((part): part is string => Boolean(part?.trim()))
      .join(' ');

    const descriptionParts = [
      bookingRecord.order_number ? `Booking Ref: ${bookingRecord.order_number}` : null,
      ticketLabel ? `Ticket: ${ticketLabel}` : null,
      seatLabel ? `Seat: ${seatLabel}` : null,
      bookingRecord.gate_name?.trim() || null,
      bookingRecord.zone_name?.trim() || null,
    ].filter((part): part is string => Boolean(part));

    const eventUid =
      bookingRecord.det_barcode ?? bookingRecord.internal_barcode ?? normalizedBarcode;

    const ics = buildBookingCalendarIcs({
      uid: eventUid,
      summary: bookingRecord.product_name,
      description: descriptionParts.join('\n'),
      location: 'Dubai Opera, Downtown Dubai',
      startAt: eventStart,
      endAt: eventEnd,
    });

    return {
      ics,
      filename: slugifyIcsFilename(bookingRecord.product_name, `booking-${bookingRecord.id}`),
    };
  }

  async enablePosPrint(
    user: AuthenticatedRequest['user'],
    orderNumber: string
  ): Promise<{ canPrint: boolean }> {
    const token_record = user.token_record;
    const terminalId = token_record.terminal_id;
  
    if (!terminalId) throw new Error('Terminal not found');
  
    const bookingRecords = await prisma.booking_record.findMany({
      where: { order_number: orderNumber },
      select: {
        det_status: true,
        internal_barcode: true,
        det_barcode: true,
      },
    });
  
    if (bookingRecords.length === 0) {
      throw new Error('Booking records not found');
    }
  
    const canPrint = bookingRecords.every(
      (record) =>
        record.det_status === bookingEventType.NON_DET ||
        record.det_status === bookingEventType.DET_COMPLETED
    );

    return { canPrint };
  }
}
