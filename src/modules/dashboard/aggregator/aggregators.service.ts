import { Prisma } from '@prisma/client';
import { prisma } from '../../../config/prisma';
import {
  CreateAggregatorPayload,
  UpdateAggregatorPayload,
} from './aggregators.types';
import { getPaginationOptions } from '@/utils/pagination';
import { buildPrismaQuery } from '@/utils/queryBuilder';

export class AggregatorService {
 

  async getAllAggregators(query: any) {
    const { skip, take } = getPaginationOptions(query, 10);

    const { where, orderBy } = buildPrismaQuery({
      query,
      searchFields: [
        { field: 'name' },
        { field: 'code' },
        { field: 'commission_type' },
        { field: 'support_email' },
        { field: 'support_phone' },
      ],
      filterFields: [
        { key: 'is_active', field: 'is_active', type: 'boolean' },
        { key: 'created_at_min', field: 'created_at', type: 'date' },
        { key: 'created_at_max', field: 'created_at', type: 'date' },
      ],
      sortFields: [
        { key: 'name', field: 'name' },
        { key: 'code', field: 'code' },
        { key: 'commission_type', field: 'commission_type' },
        { key: 'is_active', field: 'is_active' },
        { key: 'created_at', field: 'created_at' },
        { key: 'updated_at', field: 'updated_at' },
      ],
      defaultSort: { key: 'created_at', sortOrder: 'desc' },
      modelWhereType: prisma.aggregator,
    });

    const isLimited = query.is_limited === "true" || query.is_limited === true;
    const selectFields = isLimited
      ? {
        id: true,
        name: true,
      }
      : undefined;

    const [aggregators, total] = await Promise.all([
      prisma.aggregator.findMany({
        skip,
        take,
        where,
        orderBy,
        select: selectFields,
      }),
      prisma.aggregator.count({ where }),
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
      formLayout: {
        type: 'grid',
        columns: 2,
      },
      formFields: [
        {
          key: 'name',
          label: 'Name',
          type: 'text',
          required: true,
          placeholder: 'Booking.com',
        },
        {
          key: 'code',
          label: 'Code',
          type: 'text',
          required: false,
          placeholder: 'BC',
        },
        {
          key: 'commission_type',
          label: 'Commission Type',
          type: 'text',
          required: false,
          placeholder: 'percentage',
        },
        {
          key: 'commission_definition',
          label: 'Commission Definition',
          type: 'json',
          required: false,
          placeholder: '{"rate": 15, "type": "percentage"}',
        },
        {
          key: 'api_credentials',
          label: 'API Credentials',
          type: 'json',
          required: false,
          placeholder: '{"api_key": "your_api_key", "secret": "your_secret"}',
        },
        {
          key: 'integration_details',
          label: 'Integration Details',
          type: 'json',
          required: false,
          placeholder: '{"endpoint": "https://api.example.com", "version": "v1"}',
        },
        {
          key: 'support_email',
          label: 'Support Email',
          type: 'email',
          required: false,
          placeholder: 'support@example.com',
        },
        {
          key: 'support_phone',
          label: 'Support Phone',
          type: 'text',
          required: false,
          placeholder: '+1234567890',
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

  async createAggregator(payload: CreateAggregatorPayload) {
    const {
      name,
      code,
      commission_type,
      commission_definition,
      api_credentials,
      integration_details,
      support_email,
      support_phone,
      rate_override_allowed,
      is_active,
    } = payload;

    const existingAggregator = await prisma.aggregator.findFirst({
      where: {
        name,
        is_deleted: false,
      },
    });

    if (existingAggregator) {
      throw new Error('Aggregator already exists');
    }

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

    const createData: any = {
      name,
      code: code ?? null,
      commission_type: commission_type ?? null,
      commission_definition: (commission_definition ?? null) as Prisma.InputJsonValue,
      api_credentials: (api_credentials ?? null) as Prisma.InputJsonValue,
      integration_details: (integration_details ?? null) as Prisma.InputJsonValue,
      support_email: support_email ?? null,
      support_phone: support_phone ?? null,
      rate_override_allowed: rate_override_allowed ?? false,
      is_active: is_active ?? true,
      is_deleted: false,
    };

    const newAggregator = await prisma.aggregator.create({
      data: createData,
      select: undefined,
    });

    return newAggregator;
  }

  async updateAggregator(id: string, payload: UpdateAggregatorPayload) {
    const {
      name,
      code,
      commission_type,
      commission_definition,
      api_credentials,
      integration_details,
      support_email,
      support_phone,
      rate_override_allowed,
      is_active,
    } = payload;

    const existingAggregator = await prisma.aggregator.findFirst({
      where: {
        id,
        is_deleted: false,
      },
    });

    if (!existingAggregator) {
      throw new Error('Aggregator not found');
    }

    if (name && name !== existingAggregator.name) {
      const duplicateName = await prisma.aggregator.findFirst({
        where: {
          id: { not: id },
          name,
          is_deleted: false,
        },
      });

      if (duplicateName) {
        throw new Error('Aggregator with the same name already exists');
      }
    }

    if (code && code !== existingAggregator.code) {
      const duplicateCode = await prisma.aggregator.findFirst({
        where: {
          id: { not: id },
          code,
          is_deleted: false,
        },
      });

      if (duplicateCode) {
        throw new Error('Aggregator with the same code already exists');
      }
    }

    const updateData: any = {};

    if (name !== undefined) {
      updateData.name = name;
    }

    if (code !== undefined) {
      updateData.code = code ?? null;
    }

    if (commission_type !== undefined) {
      updateData.commission_type = commission_type ?? null;
    }

    if (commission_definition !== undefined) {
      updateData.commission_definition = (commission_definition ?? null) as Prisma.InputJsonValue;
    }

    if (api_credentials !== undefined) {
      updateData.api_credentials = (api_credentials ?? null) as Prisma.InputJsonValue;
    }

    if (integration_details !== undefined) {
      updateData.integration_details = (integration_details ?? null) as Prisma.InputJsonValue;
    }

    if (support_email !== undefined) {
      updateData.support_email = support_email ?? null;
    }

    if (support_phone !== undefined) {
      updateData.support_phone = support_phone ?? null;
    }

    if (rate_override_allowed !== undefined) {
      updateData.rate_override_allowed = rate_override_allowed;
    }

    if (is_active !== undefined) {
      updateData.is_active = is_active;
    }

    const updatedAggregator = await prisma.aggregator.update({
      where: { id },
      data: updateData,
    });

    const { is_deleted, ...aggregatorResponse } = updatedAggregator;

    return aggregatorResponse;
  }

  async deleteAggregator(id: string) {
    const existingAggregator = await prisma.aggregator.findFirst({
      where: { id, is_deleted: false },
    });

    if (!existingAggregator) {
      throw new Error('Aggregator not found');
    }

    const deletedAggregator = await prisma.aggregator.update({
      where: { id },
      data: { is_deleted: true, is_active: false },
    });

    const { is_deleted, ...aggregatorResponse } = deletedAggregator;

    return aggregatorResponse;
  }
}

