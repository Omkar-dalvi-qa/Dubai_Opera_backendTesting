import { prisma } from '../../../config/prisma';
import { CreateSalesChannelPayload, UpdateSalesChannelPayload } from './sale-channels.types';
import { getPaginationOptions } from '@/utils/pagination';
import { buildPrismaQuery } from '@/utils/queryBuilder';

export class SaleChannelService {
  saleChannelSelectFields = {
    id: true,
    name: true,
    code: true,
    commission_type: true,
    support_email: true,
    support_phone: true,
    is_direct_sales: true,
    is_active: true,
    rate_override_allowed: true,
    sale_channel_type_id: true,
    sale_channel_type: {
      select: {
        id: true,
        name: true,
        code: true,
      },
    },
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
        { key: 'sale_channel_type_id', field: 'sale_channel_type_id', type: 'string' },
        { key: 'commission_type', field: 'commission_type', type: 'string' },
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
          sale_channel_type: {
            select: {
              id: true,
              name: true,
              code: true,
            },
          },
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

    const saleChannelTypeOptions = await prisma.sale_channel_type.findMany({
      where: {
        is_deleted: false,
        is_active: true,
      },
      select: {
        id: true,
        name: true,
        code: true,
      },
    });

    const transform = saleChannels.map(sc => ({
      ...sc,
      sale_channel_type: sc.sale_channel_type?.name || null,
    }));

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
          {
            key: 'sale_channel_type_id',
            label: 'Sale Channel Type',
            type: 'select',
            options: saleChannelTypeOptions.map(sct => ({
              label: sct.name,
              value: sct.id,
            })),
          },
          {
            key: 'commission_type',
            label: 'Commission Type',
            type: 'select',
            options: [
              {
                label: 'Fixed',
                value: 'FIXED',
              },
              {
                label: 'Percentage',
                value: 'PERCENTAGE',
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
          key: 'sale_channel_type',
          title: 'Type',
          type: 'text',
          width: 150,
          sortable: false,
        },
        {
          key: 'is_direct_sales',
          title: 'Is Direct Sales',
          type: 'boolean',
          width: 130,
          sortable: false,
        },
        {
          key: 'commission_type',
          title: 'Commission Type',
          type: 'text',
          width: 150,
          sortable: false,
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
      data: transform,
    };

    return { saleChannels: dataToSend, total };
  }

  async getSaleChannelById(id: string) {
    let saleChannel = {};
    if (id !== 'new') {
      const saleChannelData = await prisma.sale_channel.findFirst({
        where: { id, is_deleted: false },
        include: {
          sale_channel_type: {
            select: {
              id: true,
              name: true,
              code: true,
            },
          },
          tokens: {
            where: { is_deleted: false },
            select: {
              id: true,
              token_key: true,
              token_secret: true,
              valid_from: true,
              valid_until: true,
              ip_restriction: true,
              is_active: true,
            },
          },
          sale_channel_groups: {
            where: { is_deleted: false },
            include: {
              child_sale_channel: {
                select: {
                  id: true,
                  name: true,
                  code: true,
                },
              },
            },
          },
          product_prices: {
            where: { is_deleted: false },
            include: {
              product: {
                select: {
                  id: true,
                  name: true,
                  sku: true,
                },
              },
              price_card: {
                select: {
                  id: true,
                  name: true,
                },
              },
            },
          },
          settings: true,
        },
      });

      if (!saleChannelData) {
        throw new Error('Sale channel not found');
      }

      saleChannel = {
        name: saleChannelData.name,
        code: saleChannelData.code,
        commission_type: saleChannelData.commission_type,
        support_email: saleChannelData.support_email,
        support_phone: saleChannelData.support_phone,
        is_active: saleChannelData.is_active,
        rate_override_allowed: saleChannelData.rate_override_allowed,
        sale_channel_type_id: saleChannelData.sale_channel_type_id,
        tokens: saleChannelData.tokens.map(token => ({
          token_key: token.token_key,
          token_secret: token.token_secret,
          valid_from: token.valid_from,
          valid_until: token.valid_until,
          ip_restriction: token.ip_restriction,
          is_active: token.is_active,
        })),
        sale_channel_group: saleChannelData.sale_channel_groups.map(group => ({
          child_sale_channel_id: group.child_sale_channel_id,
          is_active: group.is_active,
        })),
        product_price: saleChannelData.product_prices.map(pp => ({
          product_id: pp.product_id,
          price_card_id: pp.price_card_id,
          is_active: pp.is_active,
        })),
        settings: saleChannelData.settings
          ? {
              allowed_days_of_week:
                (saleChannelData.settings.allowed_days_of_week as string[]) || null,
              // Convert Date objects from DB into YYYY-MM-DD strings for the date inputs
              sales_start_date: saleChannelData.settings.sales_start_date
                ? saleChannelData.settings.sales_start_date.toISOString().slice(0, 10)
                : null,
              sales_end_date: saleChannelData.settings.sales_end_date
                ? saleChannelData.settings.sales_end_date.toISOString().slice(0, 10)
                : null,
              grace_period_after_end_date:
                saleChannelData.settings.grace_period_after_end_date ?? null,
              start_time: saleChannelData.settings.start_time || null,
              end_time: saleChannelData.settings.end_time || null,
              daily_ticket_cap: saleChannelData.settings.daily_ticket_cap ?? null,
              weekly_ticket_cap: saleChannelData.settings.weekly_ticket_cap ?? null,
              monthly_ticket_cap: saleChannelData.settings.monthly_ticket_cap ?? null,
              yearly_ticket_cap: saleChannelData.settings.yearly_ticket_cap ?? null,
              total_ticket_cap: saleChannelData.settings.total_ticket_cap ?? null,
              allow_voucher_promotions: saleChannelData.settings.allow_voucher_promotions ?? false,
            }
          : undefined,
      };
    }

    return saleChannel;
  }

  async createSaleChannel(payload: CreateSalesChannelPayload) {
    const {
      name,
      code,
      commission_type,
      support_email,
      support_phone,
      is_active,
      rate_override_allowed,
      is_direct_sales,
      sale_channel_type_id,
      tokens,
      sale_channel_group,
      product_price,
      settings,
    } = payload;

    // Validate that sale channel type exists
    const saleChannelType = await prisma.sale_channel_type.findFirst({
      where: {
        id: sale_channel_type_id,
        is_deleted: false,
      },
    });

    if (!saleChannelType) {
      throw new Error('Sale channel type not found');
    }

    // Check if sale channel with same name exists
    const existingSaleChannel = await prisma.sale_channel.findFirst({
      where: {
        name,
        is_deleted: false,
      },
    });

    if (existingSaleChannel) {
      throw new Error('Sale channel with the same name already exists');
    }

    // Check if sale channel with same code exists
    if (code) {
      const existingSaleChannelByCode = await prisma.sale_channel.findFirst({
        where: {
          code,
          is_deleted: false,
        },
      });

      if (existingSaleChannelByCode) {
        throw new Error('Sale channel with the same code already exists');
      }
    }

    // Validate child sale channels if provided
    if (sale_channel_group && sale_channel_group.length > 0) {
      const childChannelIds = sale_channel_group.map(g => g.child_sale_channel_id);
      const childChannelsCount = await prisma.sale_channel.count({
        where: {
          id: { in: childChannelIds },
          is_deleted: false,
        },
      });

      if (childChannelsCount !== childChannelIds.length) {
        throw new Error('One or more child sale channels not found');
      }
    }

    // Validate products if provided
    if (product_price && product_price.length > 0) {
      const productIds = product_price.map(pp => pp.product_id);
      const productsCount = await prisma.product.count({
        where: {
          id: { in: productIds },
          is_deleted: false,
        },
      });

      if (productsCount !== productIds.length) {
        throw new Error('One or more products not found');
      }

      // Validate price cards if provided
      const priceCardIds = product_price
        .map(pp => pp.price_card_id)
        .filter((id): id is string => id !== null && id !== undefined);

      if (priceCardIds.length > 0) {
        const priceCardsCount = await prisma.price_card.count({
          where: {
            id: { in: priceCardIds },
            is_deleted: false,
          },
        });

        if (priceCardsCount !== priceCardIds.length) {
          throw new Error('One or more price cards not found');
        }
      }
    }

    // Create sale channel with nested relations
    const newSaleChannel = await prisma.$transaction(async tx => {
      const saleChannel = await tx.sale_channel.create({
        data: {
          name,
          code: code || null,
          commission_type: commission_type || null,
          support_email: support_email || null,
          support_phone: support_phone || null,
          is_active: is_active ?? true,
          rate_override_allowed: rate_override_allowed ?? false,
          is_direct_sales: is_direct_sales ?? true,
          sale_channel_type_id,
          is_deleted: false,
        },
      });

      // Create tokens
      if (tokens && tokens.length > 0) {
        await tx.sale_channel_token.createMany({
          data: tokens.map(token => ({
            sale_channel_id: saleChannel.id,
            token_key: token.token_key,
            token_secret: token.token_secret,
            valid_from: token.valid_from || new Date(),
            valid_until: token.valid_until || null,
            ip_restriction: token.ip_restriction || null,
            is_active: token.is_active ?? true,
            is_deleted: false,
          })),
        });
      }

      // Create sale channel groups
      if (sale_channel_group && sale_channel_group.length > 0) {
        await tx.sale_channel_group.createMany({
          data: sale_channel_group.map(group => ({
            parent_sale_channel_id: saleChannel.id,
            child_sale_channel_id: group.child_sale_channel_id,
            is_active: group.is_active ?? true,
            is_deleted: false,
          })),
        });
      }

      // Create product prices
      if (product_price && product_price.length > 0) {
        await tx.product_price.createMany({
          data: product_price.map(pp => ({
            product_id: pp.product_id,
            price_card_id: pp.price_card_id || null,
            sale_channel_id: saleChannel.id,
            is_active: pp.is_active ?? true,
            is_deleted: false,
          })),
        });
      }

      // Create settings if provided
      if (settings) {
        const hasAnySetting =
          (settings.allowed_days_of_week && settings.allowed_days_of_week.length > 0) ||
          settings.sales_start_date ||
          settings.sales_end_date ||
          settings.grace_period_after_end_date !== undefined ||
          settings.start_time ||
          settings.end_time ||
          settings.daily_ticket_cap !== undefined ||
          settings.weekly_ticket_cap !== undefined ||
          settings.monthly_ticket_cap !== undefined ||
          settings.yearly_ticket_cap !== undefined ||
          settings.total_ticket_cap !== undefined ||
          settings.allow_voucher_promotions !== undefined;

        if (hasAnySetting) {
          await tx.sale_channel_settings.create({
            data: {
              sale_channel_id: saleChannel.id,
              // Prisma JSON field expects NullableJsonNullValueInput | InputJsonValue | undefined
              // Use undefined instead of null to satisfy the type and omit the field when not provided.
              allowed_days_of_week: settings.allowed_days_of_week ?? undefined,
              sales_start_date: settings.sales_start_date
                ? new Date(settings.sales_start_date)
                : null,
              sales_end_date: settings.sales_end_date ? new Date(settings.sales_end_date) : null,
              grace_period_after_end_date: settings.grace_period_after_end_date ?? null,
              start_time: settings.start_time || null,
              end_time: settings.end_time || null,
              daily_ticket_cap: settings.daily_ticket_cap ?? null,
              weekly_ticket_cap: settings.weekly_ticket_cap ?? null,
              monthly_ticket_cap: settings.monthly_ticket_cap ?? null,
              yearly_ticket_cap: settings.yearly_ticket_cap ?? null,
              total_ticket_cap: settings.total_ticket_cap ?? null,
              allow_voucher_promotions: settings.allow_voucher_promotions ?? false,
              is_active: true,
              is_deleted: false,
            },
          });
        }
      }

      return saleChannel;
    });

    return await prisma.sale_channel.findFirst({
      where: { id: newSaleChannel.id },
      include: {
        sale_channel_type: {
          select: {
            id: true,
            name: true,
            code: true,
          },
        },
      },
    });
  }

  async updateSaleChannel(id: string, payload: UpdateSalesChannelPayload) {
    const {
      name,
      code,
      commission_type,
      support_email,
      support_phone,
      is_active,
      rate_override_allowed,
      is_direct_sales,
      sale_channel_type_id,
      tokens,
      sale_channel_group,
      product_price,
      settings,
    } = payload;

    const existingSaleChannel = await prisma.sale_channel.findFirst({
      where: {
        id,
        is_deleted: false,
      },
    });

    if (!existingSaleChannel) {
      throw new Error('Sale channel not found');
    }

    // Validate sale channel type if being updated
    if (sale_channel_type_id && sale_channel_type_id !== existingSaleChannel.sale_channel_type_id) {
      const saleChannelType = await prisma.sale_channel_type.findFirst({
        where: {
          id: sale_channel_type_id,
          is_deleted: false,
        },
      });

      if (!saleChannelType) {
        throw new Error('Sale channel type not found');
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
        throw new Error('Sale channel with the same name already exists');
      }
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
        throw new Error('Sale channel with the same code already exists');
      }
    }

    // Validate child sale channels if provided
    if (sale_channel_group && sale_channel_group.length > 0) {
      const childChannelIds = sale_channel_group.map(g => g.child_sale_channel_id);
      const childChannelsCount = await prisma.sale_channel.count({
        where: {
          id: { in: childChannelIds },
          is_deleted: false,
        },
      });

      if (childChannelsCount !== childChannelIds.length) {
        throw new Error('One or more child sale channels not found');
      }
    }

    // Validate products if provided
    if (product_price && product_price.length > 0) {
      const productIds = product_price.map(pp => pp.product_id);
      const productsCount = await prisma.product.count({
        where: {
          id: { in: productIds },
          is_deleted: false,
        },
      });

      if (productsCount !== productIds.length) {
        throw new Error('One or more products not found');
      }

      // Validate price cards if provided
      const priceCardIds = product_price
        .map(pp => pp.price_card_id)
        .filter((id): id is string => id !== null && id !== undefined);

      if (priceCardIds.length > 0) {
        const priceCardsCount = await prisma.price_card.count({
          where: {
            id: { in: priceCardIds },
            is_deleted: false,
          },
        });

        if (priceCardsCount !== priceCardIds.length) {
          throw new Error('One or more price cards not found');
        }
      }
    }

    // Update sale channel with nested relations
    const updatedSaleChannel = await prisma.$transaction(async tx => {
      const updateData: any = {};

      if (name !== undefined) updateData.name = name;
      if (code !== undefined) updateData.code = code || null;
      if (commission_type !== undefined) updateData.commission_type = commission_type || null;
      if (support_email !== undefined) updateData.support_email = support_email || null;
      if (support_phone !== undefined) updateData.support_phone = support_phone || null;
      if (is_active !== undefined) updateData.is_active = is_active;
      if (rate_override_allowed !== undefined)
        updateData.rate_override_allowed = rate_override_allowed;
      if (is_direct_sales !== undefined) updateData.is_direct_sales = is_direct_sales;
      if (sale_channel_type_id !== undefined)
        updateData.sale_channel_type_id = sale_channel_type_id;

      const saleChannel = await tx.sale_channel.update({
        where: { id },
        data: updateData,
      });

      // Update tokens (delete and recreate)
      if (tokens !== undefined) {
        // await tx.sale_channel_token.updateMany({
        //   where: { sale_channel_id: id },
        //   data: { is_deleted: true },
        // });

        await tx.sale_channel_token.deleteMany({
          where: { sale_channel_id: id },
        });

        if (tokens.length > 0) {
          await tx.sale_channel_token.createMany({
            data: tokens.map(token => ({
              sale_channel_id: id,
              token_key: token.token_key,
              token_secret: token.token_secret,
              valid_from: token.valid_from || new Date(),
              valid_until: token.valid_until || null,
              ip_restriction: token.ip_restriction || null,
              is_active: token.is_active ?? true,
              is_deleted: false,
            })),
          });

          // for (const token of tokens) {
          //   await tx.sale_channel_token.upsert({
          //     where: {
          //       sale_channel_id_token_key_is_deleted: {
          //         sale_channel_id: id,
          //         token_key: token.token_key,
          //         is_deleted: false,
          //       },
          //     },
          //     create: {
          //       sale_channel_id: id,
          //       token_key: token.token_key,
          //       token_secret: token.token_secret,
          //       valid_from: token.valid_from || new Date(),
          //       valid_until: token.valid_until || null,
          //       ip_restriction: token.ip_restriction || null,
          //       is_active: token.is_active ?? true,
          //     },
          //     update: {
          //       token_secret: token.token_secret,
          //       valid_from: token.valid_from || new Date(),
          //       valid_until: token.valid_until || null,
          //       ip_restriction: token.ip_restriction || null,
          //       is_active: token.is_active ?? true,
          //       is_deleted: false,
          //     },
          //   });
          // }
        }
      }

      // Update sale channel groups (delete and recreate)
      if (sale_channel_group !== undefined) {
        await tx.sale_channel_group.deleteMany({
          where: { parent_sale_channel_id: id },
        });
        if (sale_channel_group.length > 0) {
          await tx.sale_channel_group.createMany({
            data: sale_channel_group.map(group => ({
              parent_sale_channel_id: id,
              child_sale_channel_id: group.child_sale_channel_id,
              is_active: group.is_active ?? true,
              is_deleted: false,
            })),
          });
        }
      }

      // Update product prices (delete and recreate)
      if (product_price !== undefined) {
        // await tx.product_price.updateMany({
        //   where: { sale_channel_id: id },
        //   data: { is_deleted: true },
        // });
        await tx.product_price.deleteMany({
          where: { sale_channel_id: id },
        });

        if (product_price.length > 0) {
          await tx.product_price.createMany({
            data: product_price.map(pp => ({
              product_id: pp.product_id,
              price_card_id: pp.price_card_id || null,
              sale_channel_id: id,
              is_active: pp.is_active ?? true,
              is_deleted: false,
            })),
          });

          // for (const pp of product_price) {
          //   await tx.product_price.upsert({
          //     where: {
          //       product_id_sale_channel_id_is_deleted: {
          //         product_id: pp.product_id,
          //         sale_channel_id: id,
          //         is_deleted: false,
          //       },
          //     },
          //     create: {
          //       product_id: pp.product_id,
          //       price_card_id: pp.price_card_id || null,
          //       is_active: pp.is_active ?? true,
          //       is_deleted: false,
          //     },
          //     update: {
          //       price_card_id: pp.price_card_id || null,
          //       is_active: pp.is_active ?? true,
          //       is_deleted: false,
          //     },
          //   });
          // }
        }
      }

      // Update settings (upsert semantics)
      if (settings !== undefined) {
        const existingSettings = await tx.sale_channel_settings.findFirst({
          where: { sale_channel_id: id },
        });

        const dataToSave: any = {
          allowed_days_of_week: settings.allowed_days_of_week || null,
          sales_start_date: settings.sales_start_date ? new Date(settings.sales_start_date) : null,
          sales_end_date: settings.sales_end_date ? new Date(settings.sales_end_date) : null,
          grace_period_after_end_date: settings.grace_period_after_end_date ?? null,
          start_time: settings.start_time || null,
          end_time: settings.end_time || null,
          daily_ticket_cap: settings.daily_ticket_cap ?? null,
          weekly_ticket_cap: settings.weekly_ticket_cap ?? null,
          monthly_ticket_cap: settings.monthly_ticket_cap ?? null,
          yearly_ticket_cap: settings.yearly_ticket_cap ?? null,
          total_ticket_cap: settings.total_ticket_cap ?? null,
          allow_voucher_promotions: settings.allow_voucher_promotions ?? false,
        };

        if (existingSettings) {
          await tx.sale_channel_settings.update({
            where: { id: existingSettings.id },
            data: dataToSave,
          });
        } else {
          await tx.sale_channel_settings.create({
            data: {
              sale_channel_id: id,
              ...dataToSave,
              is_active: true,
              is_deleted: false,
            },
          });
        }
      }

      return saleChannel;
    });

    return await prisma.sale_channel.findFirst({
      where: { id: updatedSaleChannel.id },
      include: {
        sale_channel_type: {
          select: {
            id: true,
            name: true,
            code: true,
          },
        },
      },
    });
  }

  async deleteSaleChannel(id: string) {
    const existingSaleChannel = await prisma.sale_channel.findFirst({
      where: { id, is_deleted: false },
    });

    if (!existingSaleChannel) {
      throw new Error('Sale channel not found');
    }

    const deletedSaleChannel = await prisma.$transaction(async tx => {
      // Soft delete sale channel
      const saleChannel = await tx.sale_channel.update({
        where: { id },
        data: { is_deleted: true, is_active: false },
      });

      // Soft delete related tokens
      await tx.sale_channel_token.updateMany({
        where: { sale_channel_id: id, is_deleted: false },
        data: { is_deleted: true, is_active: false },
      });

      // Soft delete related sale channel groups
      await tx.sale_channel_group.updateMany({
        where: { parent_sale_channel_id: id, is_deleted: false },
        data: { is_deleted: true, is_active: false },
      });

      // Soft delete related product prices
      await tx.product_price.updateMany({
        where: { sale_channel_id: id, is_deleted: false },
        data: { is_deleted: true, is_active: false },
      });

      // Soft delete settings
      await tx.sale_channel_settings.updateMany({
        where: { sale_channel_id: id, is_deleted: false },
        data: { is_deleted: true, is_active: false },
      });

      return saleChannel;
    });

    return await prisma.sale_channel.findFirst({
      where: { id: deletedSaleChannel.id },
      include: {
        sale_channel_type: {
          select: {
            id: true,
            name: true,
            code: true,
          },
        },
      },
    });
  }

  /**
   * Get all active, non-deleted sales channels that have pricing defined
   * for the given products via product_price table.
   */
  async getSaleChannelsByProductIds(productIds: number[]) {
    if (!productIds || productIds.length === 0) {
      return [];
    }

    const productPrices = await prisma.product_price.findMany({
      where: {
        product_id: { in: productIds },
        is_deleted: false,
        is_active: true,
        sale_channel: {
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
            is_active: true,
          },
        },
      },
    });

    // Deduplicate channels in case multiple price rows exist
    const map = new Map<
      string,
      { id: string; name: string; code: string | null; is_active: boolean }
    >();
    productPrices.forEach(pp => {
      const sc = pp.sale_channel;
      if (sc && !map.has(sc.id)) {
        map.set(sc.id, {
          id: sc.id,
          name: sc.name,
          code: sc.code,
          is_active: sc.is_active,
        });
      }
    });

    return Array.from(map.values());
  }
}
