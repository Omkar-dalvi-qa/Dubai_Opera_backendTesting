
import { prisma } from '@/config/prisma';
import { AuthenticatedRequest } from '@/middleware/authmiddleware';
// import { StartSessionPayload, calculateClosingBalancePayload } from './denomination.types';

export class SessionService {
  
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
      throw new Error('Country not found');
    }

    const transformedData = {
      currency: existingCountry.currency || "AED",
      // country_id: country_id,
      // country_name: existingCountry.name,
      denominations: existingCountry.countryDenominations.map(d => d.value),
    };

    return transformedData;
  }
}
