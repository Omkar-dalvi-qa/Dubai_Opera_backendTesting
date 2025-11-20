import { Prisma } from '@prisma/client';
import { prisma } from '../../../config/prisma';
import {
  AggregatorPayload,
  GetAllAggregatorsParams,
  UpdateAggregatorPayload,
} from './aggregators.types';

export class AggregatorService {
  async getAllAggregators(params: GetAllAggregatorsParams) {
    const { page, limit, search, is_all, sortBy, sortOrder } = params;

    const skip = (Number(page) - 1) * Number(limit);
    const take = Number(limit);

    const whereClause: any = {
      is_deleted: false,
      ...(is_all ? {} : { active: true }),
    };

    if (search) {
      whereClause.OR = [
        { name: { contains: search, mode: 'insensitive' } },
        { code: { contains: search, mode: 'insensitive' } },
        { commission_type: { contains: search, mode: 'insensitive' } },
        { support_email: { contains: search, mode: 'insensitive' } },
        { support_phone: { contains: search, mode: 'insensitive' } },
      ];
    }

    const orderableFields = ['created_at', 'updated_at', 'name', 'code'] as const;
    const sortField = orderableFields.includes(sortBy as (typeof orderableFields)[number])
      ? sortBy
      : 'created_at';

    const [aggregators, total] = await prisma.$transaction([
      prisma.aggregator.findMany({
        skip,
        take,
        where: whereClause,
        orderBy: {
          [sortField]: sortOrder,
        },
      }),
      prisma.aggregator.count({ where: whereClause }),
    ]);

    return {
      aggregators,
      total,
    };
  }

  async getAggregatorById(id: string) {
    const aggregator = await prisma.aggregator.findFirst({
      where: {
        id,
        is_deleted: false,
      },
    });

    if (!aggregator) {
      throw new Error('Aggregator not found');
    }

    return aggregator;
  }

  async createAggregator(payload: AggregatorPayload) {
    const {
      name,
      code,
      commission_type,
      commission_definition,
      api_credentials,
      integration_details,
      support_email,
      support_phone,
      rate_override_allowed = false,
      active = true,
    } = payload;

    if (code) {
      const duplicateCode = await prisma.aggregator.findFirst({
        where: {
          code,
          is_deleted: false,
        },
      });

      if (duplicateCode) {
        throw new Error('Aggregator code already exists');
      }
    }

    const duplicateName = await prisma.aggregator.findFirst({
      where: {
        name,
        is_deleted: false,
      },
    });

    if (duplicateName) {
      throw new Error('Aggregator name already exists');
    }

    const aggregator = await prisma.aggregator.create({
      data: {
        name,
        code: code ?? null,
        commission_type: commission_type ?? null,
        commission_definition: (commission_definition ?? null) as Prisma.InputJsonValue,
        api_credentials: (api_credentials ?? null) as Prisma.InputJsonValue,
        integration_details: (integration_details ?? null) as Prisma.InputJsonValue,
        support_email: support_email ?? null,
        support_phone: support_phone ?? null,
        rate_override_allowed,
        is_active: active,
        is_deleted: false,
      },
    });

    return aggregator;
  }

  async updateAggregator(id: string, payload: UpdateAggregatorPayload) {
    const existingAggregator = await prisma.aggregator.findFirst({
      where: {
        id,
        is_deleted: false,
      },
    });

    if (!existingAggregator) {
      throw new Error('Aggregator not found');
    }

    if (payload.code !== undefined && payload.code !== existingAggregator.code) {
      if (payload.code) {
        const duplicateCode = await prisma.aggregator.findFirst({
          where: {
            id: { not: id },
            code: payload.code,
            is_deleted: false,
          },
        });

        if (duplicateCode) {
          throw new Error('Aggregator code already exists');
        }
      }
    }

    if (payload.name !== undefined && payload.name !== existingAggregator.name) {
      const duplicateName = await prisma.aggregator.findFirst({
        where: {
          id: { not: id },
          name: payload.name,
          is_deleted: false,
        },
      });

      if (duplicateName) {
        throw new Error('Aggregator name already exists');
      }
    }

    const updateData: any = {};

    if (payload.name !== undefined) {
      updateData.name = payload.name;
    }
    if (payload.code !== undefined) {
      updateData.code = payload.code ?? null;
    }
    if (payload.commission_type !== undefined) {
      updateData.commission_type = payload.commission_type ?? null;
    }
    if (payload.commission_definition !== undefined) {
      updateData.commission_definition = (payload.commission_definition ?? null);
    }
    if (payload.api_credentials !== undefined) {
      updateData.api_credentials = (payload.api_credentials ?? null);
    }
    if (payload.integration_details !== undefined) {
      updateData.integration_details = (payload.integration_details ?? null);
    }
    if (payload.support_email !== undefined) {
      updateData.support_email = payload.support_email ?? null;
    }
    if (payload.support_phone !== undefined) {
      updateData.support_phone = payload.support_phone ?? null;
    }
    if (payload.rate_override_allowed !== undefined) {
      updateData.rate_override_allowed = payload.rate_override_allowed;
    }
    if (payload.active !== undefined) {
      updateData.active = payload.active;
    }

    const updatedAggregator = await prisma.aggregator.update({
      where: { id },
      data: updateData,
    });

    return updatedAggregator;
  }

  async deleteAggregator(id: string) {
    const existingAggregator = await prisma.aggregator.findFirst({
      where: {
        id,
        is_deleted: false,
      },
    });

    if (!existingAggregator) {
      throw new Error('Aggregator not found');
    }

    const deletedAggregator = await prisma.aggregator.update({
      where: { id },
      data: {
        is_deleted: true,
        is_active: false,
      },
    });

    return deletedAggregator;
  }
}

