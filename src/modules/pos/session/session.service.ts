import { BalanceType } from '@prisma/client';
import { prisma } from '@/config/prisma';
import { AuthenticatedRequest } from '@/middleware/authmiddleware';
import { StartSessionPayload, calculateClosingBalancePayload } from './session.types';

export class SessionService {
  async checkSession(user: AuthenticatedRequest['user']): Promise<any> {
    const { organization } = user.data_scope;
    const session = await prisma.pos_session.findFirst({
      where: {
        organization_id: organization,
        user_id: user.id,
        // business_unit_id: business_unit,
        // location_id: location,
        // sub_location_id: sub_location,
        is_deleted: false,
        is_active: true,
      },
    });
    return session;
  }
  async getDenomination(user: AuthenticatedRequest['user']): Promise<any> {
    const { organization } = user.data_scope;

    const organizationdetails = await prisma.organization.findFirst({
      where: {
        id: organization,
        is_deleted: false,
        is_active: true,
      },
      select: {
        country_id: true,
      },
    });

    if (!organization) {
      throw new Error('Country not found');
    }

    const country_id = organizationdetails?.country_id;

    if (!country_id) {
      throw new Error('Country ID is required');
    }

    const existingCountry = await prisma.country.findFirst({
      where: {
        id: country_id,
        is_deleted: false,
        is_active: true,
      },
      select: {
        currency: {
          select: {
            id: true,
            name: true,
            code: true,
            symbol: true,
          },
        },
        countryDenominations: {
          where: {
            is_deleted: false,
            is_active: true,
          },
          select: {
            value: true,
          },
        },
      },
    });

    if (!existingCountry) {
      throw new Error('Country not found');
    }

    const transformedData = {
      currency: existingCountry.currency,
      denominations: existingCountry.countryDenominations.map(d => d.value),
    };

    return transformedData;
  }

  async startSession(
    payload: StartSessionPayload,
    user: AuthenticatedRequest['user'],
  ): Promise<any> {
    // if (!payload.business_unit_id) {
    //   throw new Error('Business unit ID is required');
    // }

    const { organization } = user.data_scope;

    // const business_unit_id = business_unit[0];

    // if (!business_unit || !business_unit.includes(payload.business_unit_id)) {
    //   throw new Error('Business unit is required');
    // }

    // if (location && !location.includes(payload.location_id)) {
    //   throw new Error('Location not found');
    // }

    // if (sub_location && !sub_location.includes(payload.sub_location_id)) {
    //   throw new Error('Sub location not found');
    // }

    // if (!payload.currency_id) {
    //   throw new Error('Currency ID is required');
    // }

    // const existingCurrency = await prisma.currency.findFirst({
    //   where: {
    //     id: payload.currency_id,
    //     is_deleted: false,
    //     is_active: true,
    //   },
    // });
    // if (!existingCurrency) {
    //   throw new Error('Currency not found');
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
      await tx.pos_session.create({
        data: {
          organization_id: organization,
          user_id: user.id,
          // business_unit_id: payload.business_unit_id,
          // location_id: payload.location_id || null,
          // sub_location_id: payload.sub_location_id || null,
          start_time: new Date(),
          opening_balance_total: openingBalanceTotal,
          posSessionBalances: {
            create: payload.opening_balance_denominations.map(denomination => ({
              balance_type: BalanceType.OPENING,
              denomination_value: denomination.denomination_value,
              quantity: denomination.quantity,
              // currency_id: payload.currency_id,
              total_amount: denomination.denomination_value * denomination.quantity,
            })),
          },
        },
      });
    });

    return transaction;
  }

  async closeSession(session_id: string): Promise<any> {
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
      throw new Error('Session not found');
    }

    const updatedSession = await prisma.pos_session.update({
      where: {
        id: session_id,
      },
      data: {
        end_time: new Date(),
      },
    });
    return updatedSession;
  }

  async calculateClosingBalance(
    session_id: string,
    payload: calculateClosingBalancePayload,
  ): Promise<any> {
    if (!session_id) {
      throw new Error('Session ID is required');
    }

    if (!payload.currency_id) {
      throw new Error('Currency ID is required');
    }

    if (
      !payload.closing_balance_denominations ||
      payload.closing_balance_denominations.length === 0
    ) {
      throw new Error('Closing balance denominations are required');
    }

    const existingSession = await prisma.pos_session.findFirst({
      where: {
        id: session_id,
        is_deleted: false,
        is_active: true,
      },
    });

    if (!existingSession) {
      throw new Error('Session not found');
    }

    const closingBalanceTotal = payload.closing_balance_denominations.reduce(
      (acc, denomination) => acc + denomination.denomination_value * denomination.quantity,
      0,
    );

    const transaction = await prisma.$transaction(async tx => {
      await tx.pos_session.update({
        where: {
          id: session_id,
        },
        data: {
          closing_balance_total: closingBalanceTotal,
          // system_calculated_total:
          // total_difference:
          // total_difference_reason:
          is_active: false,
          posSessionBalances: {
            create: payload.closing_balance_denominations.map(denomination => ({
              balance_type: BalanceType.CLOSING,
              denomination_value: denomination.denomination_value,
              quantity: denomination.quantity,
              currency_id: payload.currency_id,
            })),
          },
        },
      });
    });

    return transaction;
  }
}
