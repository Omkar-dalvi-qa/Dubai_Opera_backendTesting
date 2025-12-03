import { prisma } from '../../../config/prisma';
import { CreateSaleChannelTypePayload, UpdateSaleChannelTypePayload } from './sale-channel-types.types';
import { getPaginationOptions } from '@/utils/pagination';
import { buildPrismaQuery } from '@/utils/queryBuilder';

export class SaleChannelTypeService {
  saleChannelTypeSelectFields = {
    id: true,
    name: true,
    code: true,
    is_active: true,
    created_at: true,
    updated_at: true,
  };

  async getAllSaleChannelTypes(query: any) {
    const { skip, take } = getPaginationOptions(query, 10);

    const { where, orderBy } = buildPrismaQuery({
      query,
      searchFields: [{ field: 'name' }, { field: 'code' }],
      filterFields: [
        { key: 'is_active', field: 'is_active', type: 'boolean' },
        { key: 'created_at_min', field: 'created_at', type: 'date' },
        { key: 'created_at_max', field: 'created_at', type: 'date' },
      ],
      sortFields: [
        { key: 'created_at', field: 'created_at' },
        { key: 'updated_at', field: 'updated_at' },
        { key: 'name', field: 'name' },
        { key: 'code', field: 'code' },
        { key: 'is_active', field: 'is_active' },
      ],
      defaultSort: { key: 'created_at', sortOrder: 'desc' },
      modelWhereType: prisma.sale_channel_type,
    });

    const isLimited = query.is_limited === 'true' || query.is_limited === true;
    const selectFields = isLimited
      ? {
        id: true,
        name: true,
        code: true,
      }
      : this.saleChannelTypeSelectFields;

    const [saleChannelTypes, total] = await Promise.all([
      prisma.sale_channel_type.findMany({
        skip,
        take,
        where,
        orderBy,
        select: selectFields,
      }),
      prisma.sale_channel_type.count({ where }),
    ]);

    const dataToSend = {
      pageHeader: {
        title: 'Sale Channel Types',
        key: 'sale_channel_types',
        showSearch: true,
        showAdd: true,
        addType: 'page', // drawer,modal,page
        showDateRangeFilter: true,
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
          width: 200,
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
          key: 'is_active',
          title: 'Active',
          type: 'boolean',
          width: 100,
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
      data: saleChannelTypes,
    };

    return { saleChannelTypes: dataToSend, total };
  }

  async getSaleChannelTypeById(id: string) {
    let saleChannelType = {};
    if (id !== 'new') {
      const saleChannelTypeData = await prisma.sale_channel_type.findFirst({
        where: { id, is_deleted: false },
      });

      if (!saleChannelTypeData) {
        throw new Error('Sale channel type not found');
      }

      saleChannelType = {
        name: saleChannelTypeData.name,
        code: saleChannelTypeData.code,
        is_active: saleChannelTypeData.is_active,
      };
    }

    return saleChannelType;
  }

  async createSaleChannelType(payload: CreateSaleChannelTypePayload) {
    const { name, code, is_active } = payload;

    // Check if sale channel type with same code exists
    const existingSaleChannelType = await prisma.sale_channel_type.findFirst({
      where: {
        code,
        is_deleted: false,
      },
    });

    if (existingSaleChannelType) {
      throw new Error('Sale channel type with the same code already exists');
    }

    // Check if sale channel type with same name exists
    const existingSaleChannelTypeByName = await prisma.sale_channel_type.findFirst({
      where: {
        name,
        is_deleted: false,
      },
    });

    if (existingSaleChannelTypeByName) {
      throw new Error('Sale channel type with the same name already exists');
    }

    const newSaleChannelType = await prisma.sale_channel_type.create({
      data: {
        name,
        code,
        is_active: is_active ?? true,
        is_deleted: false,
      },
    });

    return newSaleChannelType;
  }

  async updateSaleChannelType(id: string, payload: UpdateSaleChannelTypePayload) {
    const { name, code, is_active } = payload;

    const existingSaleChannelType = await prisma.sale_channel_type.findFirst({
      where: {
        id,
        is_deleted: false,
      },
    });

    if (!existingSaleChannelType) {
      throw new Error('Sale channel type not found');
    }

    // Check for duplicate code
    if (code && code !== existingSaleChannelType.code) {
      const duplicateSaleChannelType = await prisma.sale_channel_type.findFirst({
        where: {
          id: { not: id },
          code,
          is_deleted: false,
        },
      });

      if (duplicateSaleChannelType) {
        throw new Error('Sale channel type with the same code already exists');
      }
    }

    // Check for duplicate name
    if (name && name !== existingSaleChannelType.name) {
      const duplicateSaleChannelType = await prisma.sale_channel_type.findFirst({
        where: {
          id: { not: id },
          name,
          is_deleted: false,
        },
      });

      if (duplicateSaleChannelType) {
        throw new Error('Sale channel type with the same name already exists');
      }
    }

    const updateData: any = {};

    if (name !== undefined) {
      updateData.name = name;
    }

    if (code !== undefined) {
      updateData.code = code;
    }

    if (is_active !== undefined) {
      updateData.is_active = is_active;
    }

    const updatedSaleChannelType = await prisma.sale_channel_type.update({
      where: { id },
      data: updateData,
    });

    const { is_deleted, ...saleChannelTypeResponse } = updatedSaleChannelType;

    return saleChannelTypeResponse;
  }

  async deleteSaleChannelType(id: string) {
    const existingSaleChannelType = await prisma.sale_channel_type.findFirst({
      where: { id, is_deleted: false },
    });

    if (!existingSaleChannelType) {
      throw new Error('Sale channel type not found');
    }

    const deletedSaleChannelType = await prisma.sale_channel_type.update({
      where: { id },
      data: { is_deleted: true, is_active: false },
    });

    const { is_deleted, ...saleChannelTypeResponse } = deletedSaleChannelType;

    return saleChannelTypeResponse;
  }
}

