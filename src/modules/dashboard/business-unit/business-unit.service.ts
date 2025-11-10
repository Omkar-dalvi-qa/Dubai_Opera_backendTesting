import { prisma } from '../../../config/prisma';
import {
  BusinessUnitPayload,
  GetAllBusinessUnitsParams,
  UpdateBusinessUnitPayload,
} from './business-unit.types';

export class BusinessUnitService {
  async getAllBusinessUnits(params: GetAllBusinessUnitsParams) {
    const { page, limit, search, is_all, sortBy, sortOrder, organization_id } = params;

    const skip = (Number(page) - 1) * Number(limit);
    const take = Number(limit);

    const whereClause: any = {
      is_deleted: false,
      ...(is_all ? {} : { active: true }),
    };

    if (organization_id) {
      whereClause.organization_id = organization_id;
    }

    if (search) {
      whereClause.OR = [
        { name: { contains: search, mode: 'insensitive' } },
        { code: { contains: search, mode: 'insensitive' } },
        { city: { contains: search, mode: 'insensitive' } },
        { country: { contains: search, mode: 'insensitive' } },
        { phone_primary: { contains: search, mode: 'insensitive' } },
      ];
    }

    const orderableFields = ['created_at', 'updated_at', 'name', 'code'] as const;
    const sortField = orderableFields.includes(sortBy as (typeof orderableFields)[number])
      ? sortBy
      : 'created_at';

    const [businessUnits, total] = await prisma.$transaction([
      prisma.business_unit.findMany({
        skip,
        take,
        where: whereClause,
        orderBy: {
          [sortField]: sortOrder,
        },
      }),
      prisma.business_unit.count({ where: whereClause }),
    ]);

    return {
      businessUnits,
      total,
    };
  }

  async getBusinessUnitById(id: string) {
    const businessUnit = await prisma.business_unit.findFirst({
      where: {
        id,
        is_deleted: false,
      },
    });

    if (!businessUnit) {
      throw new Error('Business unit not found');
    }

    return businessUnit;
  }

  async createBusinessUnit(payload: BusinessUnitPayload) {
    const {
      organization_id,
      name,
      code,
      description,
      address_line1,
      city,
      country,
      timezone,
      phone_primary,
      is_franchise = false,
      active = true,
    } = payload;

    const organizationIdValue = BigInt(organization_id);

    if (code) {
      const duplicateCode = await prisma.business_unit.findFirst({
        where: {
          organization_id: organizationIdValue,
          code,
          is_deleted: false,
        },
      });

      if (duplicateCode) {
        throw new Error('Business unit code already exists for this organization');
      }
    }

    const duplicateName = await prisma.business_unit.findFirst({
      where: {
        organization_id: organizationIdValue,
        name,
        is_deleted: false,
      },
    });

    if (duplicateName) {
      throw new Error('Business unit name already exists for this organization');
    }

    const businessUnit = await prisma.business_unit.create({
      data: {
        organization_id: organizationIdValue,
        name,
        code: code ?? null,
        description: description ?? null,
        address_line1: address_line1 ?? null,
        city: city ?? null,
        country: country ?? null,
        timezone: timezone ?? null,
        phone_primary: phone_primary ?? null,
        is_franchise,
        active,
        is_deleted: false,
      },
    });

    return businessUnit;
  }

  async updateBusinessUnit(id: string, payload: UpdateBusinessUnitPayload) {
    const existingBusinessUnit = await prisma.business_unit.findFirst({
      where: {
        id,
        is_deleted: false,
      },
    });

    if (!existingBusinessUnit) {
      throw new Error('Business unit not found');
    }

    const nextOrganizationId =
      payload.organization_id !== undefined
        ? BigInt(payload.organization_id)
        : existingBusinessUnit.organization_id;
    const nextName = payload.name ?? existingBusinessUnit.name;
    const nextCode = payload.code ?? existingBusinessUnit.code ?? undefined;

    if (nextCode) {
      const duplicateCode = await prisma.business_unit.findFirst({
        where: {
          id: { not: id },
          organization_id: nextOrganizationId,
          code: nextCode,
          is_deleted: false,
        },
      });

      if (duplicateCode) {
        throw new Error('Business unit code already exists for this organization');
      }
    }

    const duplicateName = await prisma.business_unit.findFirst({
      where: {
        id: { not: id },
        organization_id: nextOrganizationId,
        name: nextName,
        is_deleted: false,
      },
    });

    if (duplicateName) {
      throw new Error('Business unit name already exists for this organization');
    }

    const updateData: any = {};

    if (payload.organization_id !== undefined) {
      updateData.organization_id = BigInt(payload.organization_id);
    }
    if (payload.name !== undefined) {
      updateData.name = payload.name;
    }
    if (payload.code !== undefined) {
      updateData.code = payload.code ?? null;
    }
    if (payload.description !== undefined) {
      updateData.description = payload.description ?? null;
    }
    if (payload.address_line1 !== undefined) {
      updateData.address_line1 = payload.address_line1 ?? null;
    }
    if (payload.city !== undefined) {
      updateData.city = payload.city ?? null;
    }
    if (payload.country !== undefined) {
      updateData.country = payload.country ?? null;
    }
    if (payload.timezone !== undefined) {
      updateData.timezone = payload.timezone ?? null;
    }
    if (payload.phone_primary !== undefined) {
      updateData.phone_primary = payload.phone_primary ?? null;
    }
    if (payload.is_franchise !== undefined) {
      updateData.is_franchise = payload.is_franchise;
    }
    if (payload.active !== undefined) {
      updateData.active = payload.active;
    }

    const updatedBusinessUnit = await prisma.business_unit.update({
      where: { id },
      data: updateData,
    });

    return updatedBusinessUnit;
  }

  async deleteBusinessUnit(id: string) {
    const existingBusinessUnit = await prisma.business_unit.findFirst({
      where: {
        id,
        is_deleted: false,
      },
    });

    if (!existingBusinessUnit) {
      throw new Error('Business unit not found');
    }

    const deletedBusinessUnit = await prisma.business_unit.update({
      where: { id },
      data: {
        is_deleted: true,
        active: false,
      },
    });

    return deletedBusinessUnit;
  }
}

