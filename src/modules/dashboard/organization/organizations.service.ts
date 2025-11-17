
import { prisma } from '../../../config/prisma';
import {
  GetAllOrganizationsParams,
  OrganizationPayload,
  UpdateOrganizationPayload,
} from './organizations.types';

export class OrganizationsService {
  async getAllOrganizations(params: GetAllOrganizationsParams) {
    const { page, limit, search, is_all, sortBy, sortOrder } = params;

    const skip = (Number(page) - 1) * Number(limit);
    const take = Number(limit);

    const whereClause: any = {
      is_deleted: false,
      ...(is_all ? {} : { is_active: true }),
    };

    if (search) {
      whereClause.OR = [
        { name: { contains: search, mode: 'insensitive' } },
        { code: { contains: search, mode: 'insensitive' } },
        { address_line1: { contains: search, mode: 'insensitive' } },
        { phone_primary: { contains: search, mode: 'insensitive' } },
      ];
    }

    const orderableFields = ['created_at', 'updated_at', 'name', 'code'] as const;
    const sortField = orderableFields.includes(sortBy as (typeof orderableFields)[number])
      ? sortBy
      : 'created_at';

    const [organizations, total] = await prisma.$transaction([
      prisma.organization.findMany({
        skip,
        take,
        where: whereClause,
        orderBy: {
          [sortField]: sortOrder,
        },
      }),
      prisma.organization.count({ where: whereClause }),
    ]);

    return {
      organizations,
      total,
    };
  }

  async getOrganizationById(id: string) {
    const organization = await prisma.organization.findFirst({
      where: {
        id,
        is_deleted: false,
      },
    });

    if (!organization) {
      throw new Error('Organization not found');
    }

    return organization;
  }

  async createOrganization(payload: OrganizationPayload) {
    const { name, code, base_currency, timezone, address_line1, phone_primary, is_active = true } = payload;

    if (code) {
      const existingByCode = await prisma.organization.findFirst({
        where: {
          code,
          is_deleted: false,
        },
      });

      if (existingByCode) {
        throw new Error('Organization code already exists');
      }
    }

    const organization = await prisma.organization.create({
      data: {
        name,
        code: code ?? null,
        base_currency: base_currency ?? null,
        timezone: timezone ?? null,
        address_line1: address_line1 ?? null,
        phone_primary: phone_primary ?? null,
        is_active: is_active,
        is_deleted: false,
      },
    });

    return organization;
  }

  async updateOrganization(id: string, payload: UpdateOrganizationPayload) {
    const existingOrganization = await prisma.organization.findFirst({
      where: {
        id,
        is_deleted: false,
      },
    });

    if (!existingOrganization) {
      throw new Error('Organization not found');
    }

    if (payload.code !== undefined && payload.code !== existingOrganization.code) {
      if (payload.code) {
        const duplicateCode = await prisma.organization.findFirst({
          where: {
            id: { not: id },
            code: payload.code,
            is_deleted: false,
          },
        });

        if (duplicateCode) {
          throw new Error('Organization code already exists');
        }
      }
    }

    const updateData: any = {};

    if (payload.name !== undefined) {
      updateData.name = payload.name;
    }
    if (payload.code !== undefined) {
      updateData.code = payload.code ?? null;
    }
    if (payload.base_currency !== undefined) {
      updateData.base_currency = payload.base_currency ?? null;
    }
    if (payload.timezone !== undefined) {
      updateData.timezone = payload.timezone ?? null;
    }
    if (payload.address_line1 !== undefined) {
      updateData.address_line1 = payload.address_line1 ?? null;
    }
    if (payload.phone_primary !== undefined) {
      updateData.phone_primary = payload.phone_primary ?? null;
    }
    if (payload.is_active !== undefined) {
      updateData.is_active = payload.is_active;
    }

    const updatedOrganization = await prisma.organization.update({
      where: { id },
      data: updateData,
    });

    return updatedOrganization;
  }

  async deleteOrganization(id: string) {
    const existingOrganization = await prisma.organization.findFirst({
      where: {
        id,
        is_deleted: false,
      },
    });

    if (!existingOrganization) {
      throw new Error('Organization not found');
    }

    const deletedOrganization = await prisma.organization.update({
      where: { id },
      data: {
        is_deleted: true,
        is_active: false,
      },
    });

    return deletedOrganization;
  }
}

