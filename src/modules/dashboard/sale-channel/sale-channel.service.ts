import { prisma } from '../../../config/prisma';
import { CreateSaleChannelPayload, UpdateSaleChannelPayload } from './sale-channel.types';
import { getPaginationOptions } from '@/utils/pagination';
import { buildPrismaQuery } from '@/utils/queryBuilder';

export class SaleChannelService {
  saleChannelSelectFields = {
    id: true,
    name: true,
    code: true,
    is_active: true,
    created_at: true,
    updated_at: true,
  };

  async getAllSaleChannels(query: any) {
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
      modelWhereType: prisma.sale_channel,
    });

    const isLimited = query.is_limited === 'true' || query.is_limited === true;
    const selectFields = isLimited
      ? {
          id: true,
          name: true,
          code: true,
        }
      : this.saleChannelSelectFields;

    const [saleChannels, total] = await Promise.all([
      prisma.sale_channel.findMany({
        skip,
        take,
        where,
        orderBy,
        select: selectFields,
      }),
      prisma.sale_channel.count({ where }),
    ]);

    const dataToSend = {
      pageHeader: {
        title: 'Sale Channels',
        key: 'sale_channels',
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
      data: saleChannels,
    };

    return { saleChannels: dataToSend, total };
  }

  async getSaleChannelById(id: number) {
    const saleChannelData = await prisma.sale_channel.findFirst({
      where: { id, is_deleted: false },
    });

    if (!saleChannelData) {
      throw new Error('Sale channel type not found');
    }

    const saleChannelType = {
      name: saleChannelData.name,
      code: saleChannelData.code,
      is_active: saleChannelData.is_active,
    };

    return saleChannelType;
  }

  async createSaleChannel(payload: CreateSaleChannelPayload) {
    const { name, code, is_active } = payload;

    // Check if sale channel type with same code exists
    const existingSaleChannel = await prisma.sale_channel.findFirst({
      where: {
        code,
        is_deleted: false,
      },
    });

    if (existingSaleChannel) {
      throw new Error('Sale channel type with the same code already exists');
    }

    // Check if sale channel type with same name exists
    const existingSaleChannelByName = await prisma.sale_channel.findFirst({
      where: {
        name,
        is_deleted: false,
      },
    });

    if (existingSaleChannelByName) {
      throw new Error('Sale channel type with the same name already exists');
    }

    const newSaleChannel = await prisma.sale_channel.create({
      data: {
        name,
        code,
        is_active: is_active ?? true,
        is_deleted: false,
      },
    });

    return newSaleChannel;
  }

  async updateSaleChannel(id: number, payload: UpdateSaleChannelPayload) {
    const { name, code, is_active } = payload;

    const existingSaleChannel = await prisma.sale_channel.findFirst({
      where: {
        id,
        is_deleted: false,
      },
    });

    if (!existingSaleChannel) {
      throw new Error('Sale channel type not found');
    }

    // Check for duplicate code
    if (code && code !== existingSaleChannel.code) {
      const duplicateSaleChannel = await prisma.sale_channel.findFirst({
        where: {
          id: { not: id },
          code,
          is_deleted: false,
        },
      });

      if (duplicateSaleChannel) {
        throw new Error('Sale channel type with the same code already exists');
      }
    }

    // Check for duplicate name
    if (name && name !== existingSaleChannel.name) {
      const duplicateSaleChannel = await prisma.sale_channel.findFirst({
        where: {
          id: { not: id },
          name,
          is_deleted: false,
        },
      });

      if (duplicateSaleChannel) {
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

    const updatedSaleChannel = await prisma.sale_channel.update({
      where: { id },
      data: updateData,
    });

    const { is_deleted, ...saleChannelResponse } = updatedSaleChannel;

    return saleChannelResponse;
  }

  async deleteSaleChannel(id: number) {
    const existingSaleChannel = await prisma.sale_channel.findFirst({
      where: { id, is_deleted: false },
    });

    if (!existingSaleChannel) {
      throw new Error('Sale channel type not found');
    }

    const deletedSaleChannel = await prisma.sale_channel.update({
      where: { id },
      data: { is_deleted: true, is_active: false },
    });

    const { is_deleted, ...saleChannelResponse } = deletedSaleChannel;

    return saleChannelResponse;
  }

  async getSaleChannelsByProductIds(productIds: number[]) {
    if (!productIds || productIds.length === 0) {
      return [];
    }

    // Product ↔ sale channel mapping (with price card) comes from schedules
    const schedules = await prisma.schedule.findMany({
      where: {
        product_id: { in: productIds },
        is_active: true,
        sale_channel_id: { not: null },
      },
      select: {
        sale_channel_id: true,
        price_card_id: true,
        sale_channel: {
          select: {
            id: true,
            name: true,
            code: true,
            is_active: true,
          },
        },
      },
    });

    // Deduplicate channels in case multiple schedules exist
    const map = new Map<
      number,
      {
        id: number;
        name: string;
        code: string | null;
        is_active: boolean;
        price_card_id: number | null;
      }
    >();
    schedules.forEach(s => {
      const sc = s.sale_channel;
      if (sc && !map.has(sc.id)) {
        map.set(sc.id, {
          id: sc.id,
          name: sc.name,
          code: sc.code,
          is_active: sc.is_active,
          price_card_id: s.price_card_id ?? null,
        });
        return;
      }

      // When querying multiple products, the same sale_channel may appear multiple times.
      // Keep the first non-null price_card_id; if conflicting values are found, return null.
      if (sc) {
        const existing = map.get(sc.id);
        if (existing) {
          const incoming = s.price_card_id ?? null;
          if (existing.price_card_id === null && incoming !== null) {
            existing.price_card_id = incoming;
          } else if (
            existing.price_card_id !== null &&
            incoming !== null &&
            existing.price_card_id !== incoming
          ) {
            existing.price_card_id = null;
          }
        }
      }
    });

    return Array.from(map.values());
  }
}
