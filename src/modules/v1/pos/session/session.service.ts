import { BalanceType } from '@prisma/client';
import { prisma } from '@/config/prisma';
import { AuthenticatedRequest } from '@/middleware/authmiddleware';
import { StartSessionPayload } from './session.types';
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

  async closeSession(session_id: number): Promise<any> {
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

    const updatedSession = await prisma.pos_session.update({
      where: {
        id: session_id,
      },
      data: {
        end_time: new Date(),
        is_active: false,
      },
    });
    return updatedSession;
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
}
