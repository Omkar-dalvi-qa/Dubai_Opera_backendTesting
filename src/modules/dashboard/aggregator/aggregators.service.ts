import { Prisma } from '@prisma/client';
import { prisma } from '../../../config/prisma';
import {
  AggregatorPayload,
  GetAllAggregatorsParams,
  UpdateAggregatorPayload,
} from './aggregators.types';
import { getPaginationOptions } from '@/utils/pagination';
import { buildPrismaQuery } from '@/utils/queryBuilder';

export class AggregatorService {
  async getAllAggregators(params: GetAllAggregatorsParams) {
    const { page, limit, search, sort, is_all, is_limited } = params;
    const { skip, take } = getPaginationOptions({ page, limit, is_all }, 10);

    const { where, orderBy } = buildPrismaQuery({
      query: { search, sort },
      searchFields: [
        { field: 'name' },
        { field: 'code' },
        { field: 'commission_type' },
        { field: 'support_email' },
        { field: 'support_phone' },
      ],
      filterFields: [{ key: 'is_active', field: 'is_active', type: 'boolean' }],
      sortFields: [
        { key: 'created_at', field: 'created_at' },
        { key: 'updated_at', field: 'updated_at' },
        { key: 'name', field: 'name' },
        { key: 'code', field: 'code' },
      ],
      defaultSort: { key: 'created_at', sortOrder: 'desc' },
      modelWhereType: prisma.aggregator,
    });

    const whereClause = {
      ...where,
      is_deleted: false,
    };

    const selectFields = is_limited
      ? {
          id: true,
          name: true,
        }
      : {
          id: true,
          name: true,
          code: true,
          commission_type: true,
          commission_definition: true,
          api_credentials: true,
          integration_details: true,
          support_email: true,
          support_phone: true,
          rate_override_allowed: true,
          is_active: true,
          created_at: true,
          updated_at: true,
        };

    const [aggregators, total] = await Promise.all([
      prisma.aggregator.findMany({
        skip,
        take,
        where: whereClause,
        orderBy,
        select: selectFields,
      }),
      prisma.aggregator.count({ where: whereClause }),
    ]);

    const dataToSend = {
      pageHeader: {
        title: 'Aggregators',
        key: 'aggregators',
        showSearch: true,
        showAdd: true,
        addType: 'page', // drawer,modal,page
        showDateRangeFilter: false,
        filterBy: [
          {
            key: 'is_active',
            label: 'Active',
            type: 'boolean',
            options: [
              {
                label: 'Active',
                value: true,
              },
              {
                label: 'Inactive',
                value: false,
              },
            ],
          },
        ],
      },
      tableHeader: [
        {
          key: 'name',
          title: 'Name',
          type: 'text',
          width: 150,
          sortable: true,
        },
        {
          key: 'code',
          title: 'Code',
          type: 'text',
          width: 150,
          sortable: true,
        },
        {
          key: 'commission_type',
          title: 'Commission Type',
          type: 'text',
          width: 150,
          sortable: false,
        },
        {
          key: 'support_email',
          title: 'Support Email',
          type: 'text',
          width: 150,
          sortable: false,
        },
        {
          key: 'support_phone',
          title: 'Support Phone',
          type: 'text',
          width: 150,
          sortable: false,
        },
        {
          key: 'rate_override_allowed',
          title: 'Rate Override Allowed',
          type: 'boolean',
          width: 150,
          sortable: false,
        },
        {
          key: 'is_active',
          title: 'Active',
          type: 'boolean',
          width: 150,
          sortable: true,
        },
        {
          key: 'created_at',
          title: 'Created At',
          type: 'date',
          width: 150,
          sortable: true,
        },
        {
          key: 'updated_at',
          title: 'Updated At',
          type: 'date',
          width: 150,
          sortable: true,
        },
      ],
      data: aggregators,
    };

    return { aggregators: dataToSend, total };
  }

  async getAggregatorById(id: string) {
    let aggregator = {};
    if (id !== 'new') {
      const aggregatorData = await prisma.aggregator.findFirst({
        where: { id, is_deleted: false },
      });

      if (!aggregatorData) {
        throw new Error('Aggregator not found');
      }

      aggregator = {
        ...aggregatorData,
      };
    }

    const dataToSend = {
      pageHeader: {
        title: 'Aggregator',
        key: 'aggregator',
      },
      formFields: [
        {
          key: 'name',
          label: 'Name',
          type: 'text',
          required: true,
        },
        {
          key: 'code',
          label: 'Code',
          type: 'text',
          required: false,
        },
        {
          key: 'commission_type',
          label: 'Commission Type',
          type: 'text',
          required: false,
        },
        {
          key: 'commission_definition',
          label: 'Commission Definition',
          type: 'json',
          required: false,
        },
        {
          key: 'api_credentials',
          label: 'API Credentials',
          type: 'json',
          required: false,
        },
        {
          key: 'integration_details',
          label: 'Integration Details',
          type: 'json',
          required: false,
        },
        {
          key: 'support_email',
          label: 'Support Email',
          type: 'email',
          required: false,
        },
        {
          key: 'support_phone',
          label: 'Support Phone',
          type: 'text',
          required: false,
        },
        {
          key: 'rate_override_allowed',
          label: 'Rate Override Allowed',
          type: 'switch',
          required: false,
        },
        {
          key: 'is_active',
          label: 'Status',
          type: 'switch',
          required: true,
        },
      ],
      values: aggregator,
    };

    return dataToSend;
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
        is_active: active ?? true,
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
      updateData.is_active = payload.active;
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

