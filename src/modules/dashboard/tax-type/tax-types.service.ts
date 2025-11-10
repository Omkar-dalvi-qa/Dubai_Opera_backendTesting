import { Decimal } from '@prisma/client/runtime/library';

import { prisma } from '../../../config/prisma';
import {
  GetAllTaxTypesParams,
  TaxTypePayload,
  UpdateTaxTypePayload,
} from './tax-types.types';

function toDecimal(value: string | number | undefined) {
  if (value === undefined) {
    return undefined;
  }
  return new Decimal(typeof value === 'string' ? value : value.toString());
}

export class TaxTypeService {
  async getAllTaxTypes(params: GetAllTaxTypesParams) {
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
        { description: { contains: search, mode: 'insensitive' } },
      ];
    }

    const orderableFields = ['created_at', 'updated_at', 'name', 'code'] as const;
    const sortField = orderableFields.includes(sortBy as (typeof orderableFields)[number])
      ? sortBy
      : 'created_at';

    const [taxTypes, total] = await prisma.$transaction([
      prisma.tax_type.findMany({
        skip,
        take,
        where: whereClause,
        orderBy: {
          [sortField]: sortOrder,
        },
      }),
      prisma.tax_type.count({ where: whereClause }),
    ]);

    return {
      taxTypes,
      total,
    };
  }

  async getTaxTypeById(id: string) {
    const taxType = await prisma.tax_type.findFirst({
      where: {
        id,
        is_deleted: false,
      },
    });

    if (!taxType) {
      throw new Error('Tax type not found');
    }

    return taxType;
  }

  async createTaxType(payload: TaxTypePayload) {
    const { name, code, description, value, type, is_active = true } = payload;

    if (code) {
      const duplicateCode = await prisma.tax_type.findFirst({
        where: {
          code,
          is_deleted: false,
        },
      });

      if (duplicateCode) {
        throw new Error('Tax type code already exists');
      }
    }

    const duplicateName = await prisma.tax_type.findFirst({
      where: {
        name,
        is_deleted: false,
      },
    });

    if (duplicateName) {
      throw new Error('Tax type name already exists');
    }

    const taxType = await prisma.tax_type.create({
      data: {
        name,
        code: code ?? null,
        description: description ?? null,
        value: toDecimal(value),
        type,
        is_active,
        is_deleted: false,
      },
    });

    return taxType;
  }

  async updateTaxType(id: string, payload: UpdateTaxTypePayload) {
    const existingTaxType = await prisma.tax_type.findFirst({
      where: {
        id,
        is_deleted: false,
      },
    });

    if (!existingTaxType) {
      throw new Error('Tax type not found');
    }

    if (payload.code !== undefined && payload.code !== existingTaxType.code) {
      if (payload.code) {
        const duplicateCode = await prisma.tax_type.findFirst({
          where: {
            id: { not: id },
            code: payload.code,
            is_deleted: false,
          },
        });

        if (duplicateCode) {
          throw new Error('Tax type code already exists');
        }
      }
    }

    if (payload.name !== undefined && payload.name !== existingTaxType.name) {
      const duplicateName = await prisma.tax_type.findFirst({
        where: {
          id: { not: id },
          name: payload.name,
          is_deleted: false,
        },
      });

      if (duplicateName) {
        throw new Error('Tax type name already exists');
      }
    }

    const updateData: any = {};

    if (payload.name !== undefined) {
      updateData.name = payload.name;
    }
    if (payload.code !== undefined) {
      updateData.code = payload.code ?? null;
    }
    if (payload.description !== undefined) {
      updateData.description = payload.description ?? null;
    }
    if (payload.value !== undefined) {
      updateData.value = toDecimal(payload.value);
    }
    if (payload.type !== undefined) {
      updateData.type = payload.type;
    }
    if (payload.is_active !== undefined) {
      updateData.is_active = payload.is_active;
    }

    const updatedTaxType = await prisma.tax_type.update({
      where: { id },
      data: updateData,
    });

    return updatedTaxType;
  }

  async deleteTaxType(id: string) {
    const existingTaxType = await prisma.tax_type.findFirst({
      where: {
        id,
        is_deleted: false,
      },
    });

    if (!existingTaxType) {
      throw new Error('Tax type not found');
    }

    const deletedTaxType = await prisma.tax_type.update({
      where: { id },
      data: {
        is_deleted: true,
        is_active: false,
      },
    });

    return deletedTaxType;
  }
}

