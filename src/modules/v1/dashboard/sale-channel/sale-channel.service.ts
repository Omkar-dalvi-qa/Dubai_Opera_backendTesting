import { prisma } from '@/config/prisma';
import { CreateSaleChannelPayload, UpdateSaleChannelPayload } from './sale-channel.types';
import { getPaginationOptions } from '@/utils/pagination';
import { buildPrismaQuery } from '@/utils/queryBuilder';
import { product_status } from '@prisma/client';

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

    if (query.is_all === true || query.is_all === 'true') {
      where.AND.push({ is_active: true });
    }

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
        // showDateRangeFilter: true,
        filterBy: [
          {
            key: 'is_active',
            label: 'Status',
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
      throw new Error('Sale channel was not found');
    }

    const saleChannelType = {
      id: saleChannelData.id,
      name: saleChannelData.name,
      code: saleChannelData.code,
      is_active: saleChannelData.is_active,
      created_at: saleChannelData.created_at,
      updated_at: saleChannelData.updated_at,
    };

    return saleChannelType;
  }

  async createSaleChannel(payload: CreateSaleChannelPayload) {
    const { name, code, is_active } = payload;

    // Check if sale channel type with same code exists (including soft-deleted ones due to unique constraint)
    const existingSaleChannel = await prisma.sale_channel.findFirst({
      where: {
        code,
      },
    });

    if (existingSaleChannel) {
      if (existingSaleChannel.is_deleted) {
        throw new Error(
          'Sale channel with this code was previously deleted. Please use a different code.',
        );
      }
      throw new Error('A sale channel with this code already exists');
    }

    // Check if sale channel type with same name exists (only non-deleted)
    const existingSaleChannelByName = await prisma.sale_channel.findFirst({
      where: {
        name,
        is_deleted: false,
      },
    });

    if (existingSaleChannelByName) {
      throw new Error('A sale channel with this name already exists');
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
      throw new Error('Sale channel was not found');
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
        throw new Error('A sale channel with this code already exists');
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
        throw new Error('A sale channel with this name already exists');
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
      throw new Error('Sale channel was not found');
    }

    const deletedSaleChannel = await prisma.sale_channel.update({
      where: { id },
      data: { is_deleted: true, is_active: false },
    });

    const { is_deleted, ...saleChannelResponse } = deletedSaleChannel;

    return saleChannelResponse;
  }

  async deleteSaleChannelBulk(ids: number[]) {
    if (!ids.length) {
      return { count: 0 };
    }

    const result = await prisma.sale_channel.updateMany({
      where: {
        id: { in: ids },
        is_deleted: false,
      },
      data: { is_deleted: true, is_active: false },
    });

    return { count: result.count };
  }

  async getSaleChannelsByProductIds(productId: number) {
    if (!productId) {
      return [];
    }

    const product = await prisma.product.findFirst({
      where: {
        id: productId,
        is_deleted: false,
        status: product_status.PUBLISHED,
      },
      select: {
        id: true,
        product_type: true,
      },
    });

    if (!product) {
      console.log('Product not found');
      return [];
    }

    let saleChannels = [];
    switch (product.product_type) {
      case 'EVENT': {
        const eventPricingSaleChannels = await prisma.event_pricing_sale_channel.findMany({
          where: {
            event_pricing: {
              product_id: productId,
              is_deleted: false,
              is_active: true,
            },
          },
          select: {
            sale_channel: {
              select: {
                id: true,
                name: true,
                code: true,
              },
            },
          },
        });

        console.log('eventPricingSaleChannels====>', eventPricingSaleChannels);

        // Each `event_pricing_sale_channel` row points to one `sale_channel`, but the
        // same channel can repeat across pricing rows. Dedupe by `sale_channel.id`
        // (Set on objects compares by reference, so it won't dedupe these).
        const seenSaleChannelIds = new Set<number>();
        const uniqueSaleChannels: { id: number; name: string; code: string }[] = [];
        for (const eps of eventPricingSaleChannels) {
          const sc = eps.sale_channel;
          if (!sc || seenSaleChannelIds.has(sc.id)) continue;
          seenSaleChannelIds.add(sc.id);
          uniqueSaleChannels.push(sc);
        }

        console.log('uniqueSaleChannels====>', uniqueSaleChannels);
        saleChannels = uniqueSaleChannels;
        break;
      }
      default: {
        const productPrices = await prisma.product_price.findMany({
          where: {
            product_id: productId,
            is_deleted: false,
            is_active: true,
            sale_channel: {
              is_deleted: false,
              is_active: true,
            },
          },
          select: {
            // price_card_id: true,
            // price_card: {
            //   select: {
            //     color: true,
            //     name: true,
            //   },
            // },
            sale_channel: {
              select: {
                id: true,
                name: true,
                code: true,
              },
            },
          },
        });

        console.log('productPrices====>', productPrices);
        const uniqueSaleChannels: { id: number; name: string; code: string }[] = [];
        const seenSaleChannelIds = new Set<number>();
        for (const pp of productPrices) {
          const sc = pp.sale_channel;
          if (!sc || seenSaleChannelIds.has(sc.id)) continue;
          seenSaleChannelIds.add(sc.id);
          uniqueSaleChannels.push(sc as { id: number; name: string; code: string });
        }

        saleChannels = uniqueSaleChannels;

        break;
      }
    }

    // const productPrices = await prisma.product_price.findMany({
    //   where: {
    //     product_id: productId,
    //     is_deleted: false,
    //     is_active: true,
    //     sale_channel: {
    //       is_deleted: false,
    //       is_active: true,
    //     },
    //   },
    //   select: {
    //     price_card_id: true,
    //     price_card: {
    //       select: {
    //         color: true,
    //         name: true,
    //       },
    //     },
    //     sale_channel: {
    //       select: {
    //         id: true,
    //         name: true,
    //         code: true,
    //         is_active: true,
    //       },
    //     },
    //   },
    // });

    // // Deduplicate channels in case multiple price rows exist
    // const map = new Map<
    //   number,
    //   {
    //     id: number;
    //     name: string;
    //     code: string | null;
    //     is_active: boolean;
    //     price_card_id: number | null;
    //     price_card_color: string | null;
    //     price_card_name: string | null;
    //   }
    // >();
    // productPrices.forEach(pp => {
    //   const sc = pp.sale_channel;
    //   if (sc && !map.has(sc.id)) {
    //     map.set(sc.id, {
    //       id: sc.id,
    //       name: sc.name,
    //       code: sc.code,
    //       is_active: sc.is_active,
    //       price_card_id: pp.price_card_id ?? null,
    //       price_card_color: pp.price_card?.color ?? null,
    //       price_card_name: pp.price_card?.name ?? null,
    //     });
    //   }
    // });

    // return Array.from(map.values());
    return saleChannels;
  }
}
