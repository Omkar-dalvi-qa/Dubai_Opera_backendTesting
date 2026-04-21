import { prisma } from '@/config/prisma';
import { AuthenticatedRequest } from '@/middleware/authmiddleware';
// import { StartSessionPayload, calculateClosingBalancePayload } from './denomination.types';

export class SessionService {
  async getDenomination(user: AuthenticatedRequest['user']): Promise<any> {
    const token_record = user.token_record;
    const country_id = token_record.country_id;

    if (!country_id) {
      throw new Error('No country is assigned to the organization');
    }

    const existingCountry = await prisma.country.findFirst({
      where: {
        id: country_id,
        is_deleted: false,
        is_active: true,
      },
      select: {
        name: true,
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
      throw new Error('Country was not found');
    }

    const transformedData = {
      currency: existingCountry.currency,
      denominations: existingCountry.countryDenominations.map(d => d.value),
    };

    return transformedData;
  }
}
