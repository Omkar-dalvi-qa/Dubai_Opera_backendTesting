import { BalanceType, product_type } from '@prisma/client';
import { prisma } from '@/config/prisma';
import { AuthenticatedRequest } from '@/middleware/authmiddleware';
import { StartSessionPayload } from './session.types';
import type { CloseShiftUserReport } from './close-shift-report.types';
// import { isBusinessUnitUser, isSubLocationUser, isLocationUser } from '@/utils/commonFunctions';

export class SessionService {
  async checkSession(user: AuthenticatedRequest['user']): Promise<any> {
    const { organization } = user.data_scope;
    const token_record = user.token_record;
    const currentTerminalId = token_record.terminal_id;
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const tomorrow = new Date(today);
    tomorrow.setDate(today.getDate() + 1);

    const session = await prisma.pos_session.findFirst({
      where: {
        organization_id: organization,
        user_id: user.id,
        terminal_id: currentTerminalId,
        is_deleted: false,
        is_active: true,
        created_at: {
          gte: today,
          lt: tomorrow,
        },
      },
    });

    if (!session) {
      return null;
    }

    const saleChannel = await prisma.sale_channel.findFirst({
      where: {
        code: "POS",
        is_deleted: false,
      },
      select: {
        id: true,
        name: true,
        code: true,
      },
    });
    
    const modifiedSession = {
      ...session, 
      sale_channel_id: saleChannel?.id ?? null,
      sale_channel_name: saleChannel?.name ?? null,
      sale_channel_code: saleChannel?.code ?? null,
    };

    return modifiedSession;
  }

  /**
   * Returns active sessions that would be closed when starting a new session
   * (same predicate as `startSession` → `updateMany` where).
   */
  async existingSessionCheck(user: AuthenticatedRequest['user']): Promise<{
    has_other_active_sessions: boolean;
    count: number;
    sessions: Array<{
      id: number;
      terminal_id: number | null;
      terminal_name: string | null;
      terminal_code: string | null;
      start_time: Date;
    }>;
  }> {
    const { organization } = user.data_scope;
    const token_record = user.token_record;
    const currentTerminalId = token_record.terminal_id;

    const where = {
      organization_id: organization,
      user_id: user.id,
      is_deleted: false,
      is_active: true,
      ...(currentTerminalId !== null && currentTerminalId !== undefined
        ? {
            terminal_id: {
              not: currentTerminalId,
            },
          }
        : {}),
    }

    const sessions = await prisma.pos_session.findMany({
      where,
      select: {
        id: true,
        terminal_id: true,
        start_time: true,
        terminal: {
          select: {
            name: true,
            code: true,
          },
        },
      },
      orderBy: { start_time: 'desc' },
    });

    const mapped = sessions.map(s => ({
      id: s.id,
      terminal_id: s.terminal_id,
      terminal_name: s.terminal?.name ?? null,
      terminal_code: s.terminal?.code ?? null,
      start_time: s.start_time,
    }));

    return {
      has_other_active_sessions: mapped.length > 0,
      count: mapped.length,
      sessions: mapped,
    };
  }

  async startSession(
    payload: StartSessionPayload,
    user: AuthenticatedRequest['user'],
  ): Promise<any> {
    const { organization } = user.data_scope;
    const token_record = user.token_record;
    const currentTerminalId = token_record.terminal_id;

    if (!token_record.business_unit_id ) {
      throw new Error('No business unit, location or sub location is assigned to the user');
    }

    // ------- DO NOT REMOVE THIS COMMENTED CODE -------
    
    // if (!token_record.terminal_id) {
    //   throw new Error('Terminal not assigned to the user');
    // }

    if (
      !payload.opening_balance_denominations ||
      payload.opening_balance_denominations.length === 0
    ) {
      throw new Error('Opening balance denominations are required');
    }

    const openingBalanceTotal = payload.opening_balance_denominations.reduce(
      (acc, denomination) => acc + denomination.denomination_value * denomination.quantity,
      0,
    );

    const transaction = await prisma.$transaction(async tx => {
      await tx.pos_session.updateMany({
        where: {
          organization_id: organization,
          user_id: user.id,
          is_deleted: false,
          is_active: true,
          ...(currentTerminalId !== null && currentTerminalId !== undefined
            ? {
                terminal_id: {
                  not: currentTerminalId,
                },
              }
            : {}),
        },
        data: {
          is_active: false,
          end_time: new Date(),
        },
      });

      return tx.pos_session.create({
        data: {
          terminal_id: token_record.terminal_id,
          organization_id: organization,
          user_id: user.id,
          business_unit_id: token_record.business_unit_id,
          location_id: token_record.location_id,
          sub_location_id: token_record.sub_location_id,
          start_time: new Date(),
          opening_balance_total: openingBalanceTotal,
          posSessionBalances: {
            create: payload.opening_balance_denominations.map(denomination => ({
              balance_type: BalanceType.OPENING,
              denomination_value: denomination.denomination_value,
              quantity: denomination.quantity,
              currency_id: token_record.currency_id,
              total_amount: denomination.denomination_value * denomination.quantity,
            })),
          },
        },
      });
    });

    return transaction;
  }

  async buildCloseShiftUserReport(
    session_id: number,
    closingTime: Date = new Date(),
  ): Promise<CloseShiftUserReport> {
    const session = await prisma.pos_session.findFirst({
      where: {
        id: session_id,
        is_deleted: false,
      },
      include: {
        user: {
          select: {
            first_name: true,
            last_name: true,
            username: true,
          },
        },
        terminal: {
          select: {
            name: true,
            code: true,
          },
        },
        business_unit: {
          select: { name: true },
        },
        location: {
          select: { name: true },
        },
        organization: {
          select: { name: true },
        },
      },
    });

    if (!session) {
      throw new Error('Session was not found');
    }

    const paymentDateFilter = {
      gte: session.start_time,
      lte: closingTime,
    };

    const [bookingRecords, addonRows, salesAggregate, currencyRow] = await Promise.all([
      prisma.booking_record.findMany({
        where: {
          user_id: session.user_id,
          terminal_id: session.terminal_id,
          is_deleted: false,
          booking_status: 'CONVERTED',
          payment_status: 'PAID',
          sale_channel_code: 'POS',
          product_type: 'EVENT',
          payment_date: paymentDateFilter,
        },
        select: {
          product_id: true,
          product_name: true,
          quantity: true,
          total_price: true,
          currency_code: true,
          currency_symbol: true,
        },
      }),
      prisma.reservation_item_addons.findMany({
        where: {
          is_deleted: false,
          reservation: {
            status: 'CONVERTED',
            user_id: session.user_id,
            terminal_id: session.terminal_id,
            sale_channel: { code: 'POS' },
            transactions: {
              some: {
                is_deleted: false,
                payment_status: 'PAID',
                payment_date: paymentDateFilter,
              },
            },
          },
          reservation_item: {
            is_deleted: false,
            product_type: product_type.EVENT,
          },
        },
        select: {
          quantity: true,
          reservation_item: {
            select: {
              product_id: true,
              product: {
                select: {
                  id: true,
                  name: true,
                },
              },
            },
          },
        },
      }),
      prisma.transaction_master.aggregate({
        where: {
          user_id: session.user_id,
          terminal_id: session.terminal_id,
          is_deleted: false,
          payment_status: 'PAID',
          payment_date: paymentDateFilter,
        },
        _sum: { grand_total: true },
      }),
      prisma.transaction_master.findFirst({
        where: {
          user_id: session.user_id,
          terminal_id: session.terminal_id,
          is_deleted: false,
          payment_status: 'PAID',
          payment_date: paymentDateFilter,
        },
        select: {
          currency: {
            select: {
              code: true,
              symbol: true,
            },
          },
        },
        orderBy: { payment_date: 'desc' },
      }),
    ]);

    const eventMap = new Map<
      number,
      {
        event_id: number;
        event_name: string;
        tickets_booked: number;
        addons_sold: number;
        event_sales_total: number;
      }
    >();

    for (const record of bookingRecords) {
      const current = eventMap.get(record.product_id) ?? {
        event_id: record.product_id,
        event_name: record.product_name,
        tickets_booked: 0,
        addons_sold: 0,
        event_sales_total: 0,
      };
      current.tickets_booked += Number(record.quantity ?? 0);
      current.event_sales_total += Number(record.total_price ?? 0);
      eventMap.set(record.product_id, current);
    }

    for (const addon of addonRows) {
      const eventId = addon.reservation_item.product.id;
      const eventName = addon.reservation_item.product.name;
      const current = eventMap.get(eventId) ?? {
        event_id: eventId,
        event_name: eventName,
        tickets_booked: 0,
        addons_sold: 0,
        event_sales_total: 0,
      };
      current.addons_sold += Number(addon.quantity ?? 0);
      eventMap.set(eventId, current);
    }

    const events = Array.from(eventMap.values()).sort((a, b) =>
      a.event_name.localeCompare(b.event_name),
    );

    const totals = events.reduce(
      (acc, event) => {
        acc.tickets_booked += event.tickets_booked;
        acc.addons_sold += event.addons_sold;
        return acc;
      },
      { tickets_booked: 0, addons_sold: 0, sales_amount: 0 },
    );
    totals.sales_amount = Number(salesAggregate._sum.grand_total ?? 0);

    const cashierName =
      `${session.user?.first_name ?? ''} ${session.user?.last_name ?? ''}`.trim() ||
      session.user?.username ||
      '—';

    const currencyCode =
      bookingRecords.find((r) => r.currency_code)?.currency_code ??
      currencyRow?.currency?.code ??
      'AED';
    const currencySymbol =
      bookingRecords.find((r) => r.currency_symbol)?.currency_symbol ??
      currencyRow?.currency?.symbol ??
      null;

    return {
      session_id: session.id,
      session_code: `S${session.id}`,
      organization_name: session.organization?.name ?? '—',
      location_name:
        session.location?.name ?? session.business_unit?.name ?? '—',
      station_name: session.terminal?.name ?? '—',
      station_code: session.terminal?.code ?? null,
      cashier_name: cashierName,
      opening_time: session.start_time.toISOString(),
      closing_time: closingTime.toISOString(),
      currency_code: currencyCode,
      currency_symbol: currencySymbol,
      events,
      totals,
    };
  }

  async closeSession(session_id: number): Promise<{
    session: Awaited<ReturnType<typeof prisma.pos_session.update>>;
    close_shift_report: CloseShiftUserReport;
  }> {
    if (!session_id) {
      throw new Error('Session ID is required');
    }

    const existingSession = await prisma.pos_session.findFirst({
      where: {
        id: session_id,
        is_deleted: false,
        is_active: true,
      },
    });
    if (!existingSession) {
      throw new Error('Session was not found');
    }

    const closingTime = new Date();
    const close_shift_report = await this.buildCloseShiftUserReport(
      session_id,
      closingTime,
    );

    const updatedSession = await prisma.pos_session.update({
      where: {
        id: session_id,
      },
      data: {
        end_time: closingTime,
        is_active: false,
      },
    });

    return {
      session: updatedSession,
      close_shift_report,
    };
  }

  // async calculateClosingBalance(
  //   session_id: string,
  //   payload: calculateClosingBalancePayload,
  // ): Promise<any> {
  //   if (!session_id) {
  //     throw new Error('Session ID is required');
  //   }

  //   const token_record = user.token_record;

  //   if (
  //     !payload.closing_balance_denominations ||
  //     payload.closing_balance_denominations.length === 0
  //   ) {
  //     throw new Error('Closing balance denominations are required');
  //   }

  //   const existingSession = await prisma.pos_session.findFirst({
  //     where: {
  //       id: session_id,
  //       is_deleted: false,
  //       is_active: true,
  //     },
  //   });

  //   if (!existingSession) {
  //     throw new Error('Session was not found');
  //   }

  //   const closingBalanceTotal = payload.closing_balance_denominations.reduce(
  //     (acc, denomination) => acc + denomination.denomination_value * denomination.quantity,
  //     0,
  //   );

  //   const transaction = await prisma.$transaction(async tx => {
  //     await tx.pos_session.update({
  //       where: {
  //         id: session_id,
  //       },
  //       data: {
  //         closing_balance_total: closingBalanceTotal,
  //         // system_calculated_total:
  //         // total_difference:
  //         // total_difference_reason:
  //         is_active: false,
  //         posSessionBalances: {
  //           create: payload.closing_balance_denominations.map(denomination => ({
  //             balance_type: BalanceType.CLOSING,
  //             denomination_value: denomination.denomination_value,
  //             quantity: denomination.quantity,
  //             currency_id: token_record.currency_id,
  //           })),
  //         },
  //       },
  //     });
  //   });

  //   return transaction;
  // }

  async generateCloseShiftReportPdf(report: CloseShiftUserReport): Promise<Buffer> {
    const { generateCloseShiftReportPDF } = await import('@/templates/close-shift-report-pdf');
    return generateCloseShiftReportPDF(report);
  }
}
