import { prisma } from '@/config/prisma';
import {
  GetAllPricingRuleTemplatesParams,
  CreatePricingRuleTemplatePayload,
  UpdatePricingRuleTemplatePayload,
  TemplateConfigurationPayload,
} from './pricing-rule-template.types';
import { getPaginationOptions } from '@/utils/pagination';
import { buildPrismaQuery } from '@/utils/queryBuilder';
import { AuthenticatedRequest } from '@/middleware/authmiddleware';
import { isBusinessUnitUser, isSubLocationUser, isLocationUser } from '@/utils/commonFunctions';
import { Prisma } from '@prisma/client';

export class PricingRuleTemplateService {
  async getAllPricingRuleTemplates(
    params: GetAllPricingRuleTemplatesParams,
    user: AuthenticatedRequest['user'],
  ) {
    const { page, limit, search, sort, is_all, is_active } = params;
    const { skip, take } = getPaginationOptions({ page, limit, is_all }, 10);

    const { where: queryWhere, orderBy } = buildPrismaQuery({
      query: { search, sort, is_active },
      searchFields: [{ field: 'name' }, { field: 'description' }],
      filterFields: [
        { key: 'business_unit_id', field: 'business_unit_id', type: 'number' },
        { key: 'is_active', field: 'is_active', type: 'boolean' },
        { key: 'created_at_min', field: 'created_at', type: 'date' },
        { key: 'created_at_max', field: 'created_at', type: 'date' },
      ],
      sortFields: [
        { key: 'id', field: 'id' },
        { key: 'name', field: 'name' },
        { key: 'created_at', field: 'created_at' },
        { key: 'updated_at', field: 'updated_at' },
        { key: 'is_active', field: 'is_active' },
        { key: 'business_unit_id', field: 'business_unit_id' },
      ],
      defaultSort: { key: 'created_at', sortOrder: 'desc' },
      modelWhereType: prisma.pricing_rule_template,
    });

    if (is_all === true) {
      queryWhere.AND.push({ is_active: true });
    }

    const { business_unit, location, sub_location } = user.data_scope;

    // Handle business_unit_id from query parameter vs data scope
    const hasBusinessUnitIdInQuery = queryWhere.business_unit_id !== undefined;

    const where: any = {
      ...queryWhere,
      is_deleted: false,
      // Apply data scope business_unit_id filter only if no business_unit_id specified in query
      // If business_unit_id is specified in query, it takes precedence over data scope
      ...(isBusinessUnitUser(user.data_scope) && !hasBusinessUnitIdInQuery
        ? { business_unit_id: { in: business_unit } }
        : {}),
      ...(isLocationUser(user.data_scope) ? { location_id: { in: location } } : {}),
      ...(isSubLocationUser(user.data_scope) ? { sub_location_id: { in: sub_location } } : {}),
    };
    console.log('hit===>2');

    const [templates, total] = await Promise.all([
      prisma.pricing_rule_template.findMany({
        skip,
        take,
        where,
        orderBy,
        include: {
          business_unit: {
            select: {
              id: true,
              name: true,
            },
          },
          product: {
            select: {
              id: true,
              name: true,
              sku: true,
            },
          },
          pricingRuleTemplateSaleChannels: {
            select: {
              id: true,
              sale_channel: {
                select: {
                  id: true,
                  name: true,
                },
              },
            },
          },
          templateConfigurations: {
            where: { is_deleted: false },
            include: {
              templateConfigurationsConfigs: {
                where: { is_deleted: false },
                include: {
                  product_time_slot: {
                    select: {
                      id: true,
                      time_slot_range: {
                        select: {
                          id: true,
                          start_time: true,
                          end_time: true,
                        },
                      },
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
            },
          },
        },
      }),
      prisma.pricing_rule_template.count({ where }),
    ]);
    console.log('hit===>3');

    const formattedTemplates = templates.map(template => {
      const saleChannelNames = template.pricingRuleTemplateSaleChannels
        .map(channel => channel.sale_channel?.name)
        .filter(Boolean);
      
      return {
        id: template.id,
        name: template.name,
        description: template.description,
        business_unit: template.business_unit?.name,
        is_active: template.is_active,
        product: template.product?.name,
        sale_channel: saleChannelNames.length > 0 ? saleChannelNames.join(", ") : null,
        sale_channels: saleChannelNames,
      };
    });
    console.log('hit===>4');
    const dataToSend = {
      pageHeader: {
        title: 'Pricing Rule Templates',
        key: 'pricing-rule-templates',
        showSearch: true,
        showAdd: true,
        addType: 'page',
        showDateRangeFilter: true,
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
          key: 'id',
          title: 'ID',
          type: 'number',
          width: 100,
          sortable: true,
        },
        {
          key: 'name',
          title: 'Name',
          type: 'text',
          width: 200,
          sortable: true,
        },

        {
          key: 'business_unit',
          title: 'Business Unit',
          type: 'text',
          width: 150,
          sortable: false,
        },
        {
          key: 'product',
          title: 'Product',
          type: 'text',
          width: 150,
          sortable: false,
        },
        {
          key: 'sale_channel',
          title: 'Sale Channel',
          type: 'badge',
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
      ],
      data: formattedTemplates,
    };
    console.log('hit===>5');

    return { templates: dataToSend, total };
  }

  async getPricingRuleTemplateById(id: number) {
    const template = await prisma.pricing_rule_template.findFirst({
      where: {
        id: id,
        is_deleted: false,
      },
      include: {
        business_unit: {
          select: {
            id: true,
            name: true,
          },
        },
        product: {
          select: {
            id: true,
            name: true,
            sku: true,
          },
        },
        pricingRuleTemplateSaleChannels: {
          where: { is_deleted: false, is_active: true },
          select: {
            id: true,
            sale_channel: {
              select: {
                id: true,
                name: true,
              },
            },
          },
        },
        templateConfigurations: {
          where: { is_deleted: false },
          include: {
            templateConfigurationsConfigs: {
              where: { is_deleted: false },
              include: {
                product_time_slot: {
                  select: {
                    id: true,
                    time_slot_range: {
                      select: {
                        id: true,
                        start_time: true,
                        end_time: true,
                      },
                    },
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
          },
        },
      },
    });

    if (!template) {
      throw new Error('Pricing rule template was not found');
    }

    return {
      id: template.id,
      name: template.name,
      description: template.description,
      business_unit_id: template.business_unit_id,
      business_unit: template.business_unit ? {
        id: template.business_unit.id,
        name: template.business_unit.name,
      } : null,
      product_id: template.product_id,
      product: template.product ? {
        id: template.product.id,
        name: template.product.name,
        sku: template.product.sku,
      } : null,
      sale_channel_ids: template.pricingRuleTemplateSaleChannels.map(
        channel => channel.sale_channel?.id,
      ),
      pricingRuleTemplateSaleChannels: template.pricingRuleTemplateSaleChannels.map(
        channel => ({
          id: channel.id,
          sale_channel: channel.sale_channel ? {
            id: channel.sale_channel.id,
            name: channel.sale_channel.name,
          } : null,
        }),
      ),
      days_of_week: template.days_of_week || [],
      is_active: template.is_active,
      created_at: template.created_at,
      updated_at: template.updated_at,
      configurations: template.templateConfigurations.map((config: any) => ({
        id: config.id,
        date_from: config.date_from,
        date_to: config.date_to,
        is_allow_override: config.is_allow_override,
        is_active: config.is_active,
        config: config.templateConfigurationsConfigs.map((cfg: any) => ({
          id: cfg.id,
          day_of_week: cfg.day_of_week,
          product_time_slot_id: cfg.product_time_slot_id,
          price_card_id: cfg.price_card_id,
          is_active: cfg.is_active,
          product_time_slot: cfg.product_time_slot ? {
            id: cfg.product_time_slot.id,
            time_slot_range: cfg.product_time_slot.time_slot_range ? {
              id: cfg.product_time_slot.time_slot_range.id,
              start_time: cfg.product_time_slot.time_slot_range.start_time,
              end_time: cfg.product_time_slot.time_slot_range.end_time,
            } : null,
          } : null,
          price_card: cfg.price_card ? {
            id: cfg.price_card.id,
            name: cfg.price_card.name,
          } : null,
        })),
      })),
    };
  }

  async createPricingRuleTemplate(payload: CreatePricingRuleTemplatePayload) {
    const {
      name,
      description,
      business_unit_id,
      product_id,
      sale_channel_ids,
      is_active = true,
      configurations = [],
    } = payload;

    // Check for duplicate name within the same business unit
    const duplicateName = await prisma.pricing_rule_template.findFirst({
      where: {
        name,
        business_unit_id,
        product_id,
        is_deleted: false,
        pricingRuleTemplateSaleChannels: {
          some: {
            sale_channel_id: { in: sale_channel_ids },
          },
        },
      },
    });

    if (duplicateName) {
      throw new Error(
        'A pricing rule template with this name already exists for this business unit, product and sale channels',
      );
    }

    // Validate business unit exists
    const businessUnit = await prisma.business_unit.findFirst({
      where: {
        id: business_unit_id,
        is_deleted: false,
      },
    });

    if (!businessUnit) {
      throw new Error('Business unit was not found');
    }

    // Validate product exists
    const product = await prisma.product.findFirst({
      where: {
        id: product_id,
        is_deleted: false,
      },
    });

    if (!product) {
      throw new Error('Product was not found');
    }

    // Validate sale channel exists
    const saleChannels = await prisma.sale_channel.findMany({
      where: {
        id: { in: sale_channel_ids },
        is_deleted: false,
        is_active: true,
      },
    });

    if (!saleChannels || saleChannels.length === 0) {
      throw new Error('No sale channels were found');
    }

    // Validate configurations if provided
    for (const config of configurations) {
      if (new Date(config.date_from) > new Date(config.date_to)) {
        throw new Error('End date must be after start date for all configurations');
      }

      if (config.config && config.config.length > 0) {
        for (const cfg of config.config) {
          // Validate time slot exists
          const productTimeSlot = await prisma.product_time_slot.findFirst({
            where: {
              id: cfg.product_time_slot_id,
              is_deleted: false,
            },
          });

          if (!productTimeSlot) {
            throw new Error('Product time slot was not found');
          }

          // Validate price card exists
          const priceCard = await prisma.price_card.findFirst({
            where: {
              id: cfg.price_card_id,
              is_deleted: false,
            },
          });

          if (!priceCard) {
            throw new Error('Price card was not found');
          }
        }
      }
    }

    const transaction = await prisma.$transaction(async tx => {
      const template = await tx.pricing_rule_template.create({
        data: {
          name,
          description: description ?? null,
          business_unit_id,
          is_active,
          is_deleted: false,
          product_id,
          pricingRuleTemplateSaleChannels: {
            create: sale_channel_ids.map(sale_channel_id => ({
              sale_channel_id,
              is_active: true,
              is_deleted: false,
            })),
          },
          templateConfigurations: {
            create: configurations.map(config => ({
              date_from: new Date(config.date_from),
              date_to: new Date(config.date_to),
              priority_order: config.priority_order ?? 0,
              is_allow_override: config.is_allow_override ?? false,
              is_active: config.is_active ?? true,
              is_deleted: false,
              templateConfigurationsConfigs: {
                create: (config.config || []).map(cfg => ({
                  day_of_week: cfg.day_of_week,
                  product_time_slot_id: cfg.product_time_slot_id,
                  price_card_id: cfg.price_card_id,
                  is_active: cfg.is_active ?? true,
                  is_deleted: false,
                })),
              },
            })),
          },
        },
      });

      // Update existing schedules if updateExisting is true
      if (payload.update_existing && configurations.length > 0) {
        await this.updateExistingSchedulesFromTemplate(template.id, tx);
      }

      return template;
    });

    return {
      ...transaction,
    };
  }

  /**
   * Helper function to normalize configurations for comparison
   */
  private normalizeConfigurationForComparison(config: any) {
    const normalized = {
      date_from: new Date(config.date_from).toISOString(),
      date_to: new Date(config.date_to).toISOString(),
      priority_order: config.priority_order ?? 0,
      is_allow_override: config.is_allow_override ?? false,
      is_active: config.is_active ?? true,
      config: (config.config || [])
        .map((cfg: any) => ({
          day_of_week: cfg.day_of_week,
          product_time_slot_id: cfg.product_time_slot_id,
          price_card_id: cfg.price_card_id,
          is_active: cfg.is_active ?? true,
        }))
        .sort((a: any, b: any) => {
          // Sort by day_of_week, then product_time_slot_id, then price_card_id
          if (a.day_of_week !== b.day_of_week) {
            return a.day_of_week.localeCompare(b.day_of_week);
          }
          if (a.product_time_slot_id !== b.product_time_slot_id) {
            return a.product_time_slot_id - b.product_time_slot_id;
          }
          return a.price_card_id - b.price_card_id;
        }),
    };
    return normalized;
  }

  /**
   * Helper function to compare two configuration arrays
   */
  private configurationsAreEqual(existingConfigs: any[], newConfigs: any[]): boolean {
    if (existingConfigs.length !== newConfigs.length) {
      return false;
    }

    // Normalize and sort both arrays for comparison
    const normalizedExisting = existingConfigs
      .map(c => this.normalizeConfigurationForComparison(c))
      .sort((a, b) => {
        // Sort by date_from, then priority_order
        if (a.date_from !== b.date_from) {
          return a.date_from.localeCompare(b.date_from);
        }
        return a.priority_order - b.priority_order;
      });

    const normalizedNew = newConfigs
      .map(c => this.normalizeConfigurationForComparison(c))
      .sort((a, b) => {
        if (a.date_from !== b.date_from) {
          return a.date_from.localeCompare(b.date_from);
        }
        return a.priority_order - b.priority_order;
      });

    // Deep compare each configuration
    for (let i = 0; i < normalizedExisting.length; i++) {
      const existing = normalizedExisting[i];
      const newConfig = normalizedNew[i];

      if (!existing || !newConfig) {
        return false;
      }

      if (
        existing.date_from !== newConfig.date_from ||
        existing.date_to !== newConfig.date_to ||
        existing.priority_order !== newConfig.priority_order ||
        existing.is_allow_override !== newConfig.is_allow_override ||
        existing.is_active !== newConfig.is_active ||
        existing.config.length !== newConfig.config.length
      ) {
        return false;
      }

      // Compare config arrays
      for (let j = 0; j < existing.config.length; j++) {
        const existingCfg = existing.config[j];
        const newCfg = newConfig.config[j];

        if (!existingCfg || !newCfg) {
          return false;
        }

        if (
          existingCfg.day_of_week !== newCfg.day_of_week ||
          existingCfg.product_time_slot_id !== newCfg.product_time_slot_id ||
          existingCfg.price_card_id !== newCfg.price_card_id ||
          existingCfg.is_active !== newCfg.is_active
        ) {
          return false;
        }
      }
    }

    return true;
  }

  /**
   * Check if existing schedules exist for the given configurations
   * Returns true if schedules exist, false otherwise
   * Handles overlapping date ranges in configurations
   */
  async checkExistingSchedulesForConfigurations(
    business_unit_id?: number,
    product_id?: number,
    sale_channel_ids?: number[],
    configurations?: TemplateConfigurationPayload[],
  ): Promise<boolean> {
    console.log(
      'checking existing schedules for configurations ====>',
      business_unit_id,
      product_id,
      sale_channel_ids,
      configurations,
    );
    // If no configurations provided, return false
    if (!configurations || configurations.length === 0) {
      return false;
    }
    console.log('hit===>1');
    // If required fields are missing, return false
    if (!business_unit_id || !product_id) {
      return false;
    }
    console.log('hit===>2');
    // Check each configuration
    for (const config of configurations) {
      const dateFrom = new Date(config.date_from);
      const dateTo = new Date(config.date_to);

      // Skip if date range is invalid
      if (dateFrom > dateTo) {
        continue;
      }
      console.log('hit===>3');
      // If config has no nested configs, check for any schedule in the date range
      if (!config.config || config.config.length === 0) {
        console.log('hit===>3.1');
        const scheduleExists = await prisma.schedule.findFirst({
          where: {
            business_unit_id,
            product_id,
            ...(sale_channel_ids && sale_channel_ids.length > 0
              ? { sale_channel_id: { in: sale_channel_ids } }
              : {}),
            start_datetime: {
              gte: dateFrom,
              lte: dateTo,
            },
            is_active: true,
          },
        });
        console.log('hit===>4');
        if (scheduleExists) {
          return true;
        }
        console.log('hit===>5');
      } else {
        // Check each nested config
        for (const cfg of config.config) {
          console.log('hit===>3.2');
          const scheduleExists = await prisma.schedule.findFirst({
            where: {
              business_unit_id,
              product_id,
              ...(sale_channel_ids && sale_channel_ids.length > 0
                ? { sale_channel_id: { in: sale_channel_ids } }
                : {}),
              days_of_week: cfg.day_of_week,
              time_slots: cfg.product_time_slot_id,
              start_datetime: {
                gte: dateFrom,
                lte: dateTo,
              },
              is_active: true,
            },
          });
          console.log('hit===>6');
          if (scheduleExists) {
            return true;
          }
          console.log('hit===>7');
        }
      }
    }
    console.log('hit===>8');
    return false;
  }

  /**
   * Common function to update existing schedules based on pricing rule template
   * Updates schedules that match the template criteria and have dates >= current datetime
   */
  private async updateExistingSchedulesFromTemplate(
    templateId: number,
    tx?: Prisma.TransactionClient,
  ): Promise<void> {
    const transaction = tx ?? prisma;
    const now = new Date();
    // now.setHours(0, 0, 0, 0); // Start of current day
    console.log('updating existing schedules ====>', now);

    // Get the template with all its active configurations
    const template = await transaction.pricing_rule_template.findUnique({
      where: { id: templateId, is_active: true, is_deleted: false },
      include: {
        templateConfigurations: {
          where: {
            is_active: true,
            is_deleted: false,
          },
          include: {
            templateConfigurationsConfigs: {
              where: {
                is_active: true,
                is_deleted: false,
              },
            },
            
          },
        },
        pricingRuleTemplateSaleChannels:{
          where: { is_deleted: false, is_active: true },
        }
      },
    });

    if (!template) {
      throw new Error('Pricing rule template was not found');
    }

    // Sort configurations by priority_order (descending)
    // Lower priority_order = higher priority, so we process lower priority first
    // Then higher priority rules will overwrite lower priority ones
    const sortedConfigurations = [...template.templateConfigurations].sort(
      (a, b) => (b.priority_order ?? 0) - (a.priority_order ?? 0),
    );

    // Process each configuration
    for (const config of sortedConfigurations) {
      // Only process configurations that have dates in the future or today
      const configDateTo = new Date(config.date_to);
      // configDateTo.setHours(23, 59, 59, 999);

      if (configDateTo < now) {
        continue; // Skip past configurations
      }

      // Determine the effective date range (from max of now and config.date_from)
      const effectiveDateFrom = new Date(
        Math.max(now.getTime(), new Date(config.date_from).getTime()),
      );
      // effectiveDateFrom.setHours(0, 0, 0, 0);

      const effectiveDateTo = new Date(config.date_to);
      // effectiveDateTo.setHours(23, 59, 59, 999);

      // Process each configuration config (day_of_week, time_slot, price_card combination)
      for (const configConfig of config.templateConfigurationsConfigs) {
        // Find schedules that match:
        // - business_unit_id, product_id, sale_channel_id
        // - date >= effectiveDateFrom (current datetime or config start, whichever is later)
        // - date <= effectiveDateTo
        // - days_of_week matches
        // - time_slots matches product_time_slot_id

        const whereClause: any = {
          schedule: {
            business_unit_id: template.business_unit_id,
            product_id: template.product_id,
            sale_channel_id: { in: template.pricingRuleTemplateSaleChannels.map(channel => channel.sale_channel_id) },
            days_of_week: configConfig.day_of_week,
            time_slots: configConfig.product_time_slot_id,
            start_datetime: {
              gte: effectiveDateFrom,
              lte: effectiveDateTo,
            },
          },
        };

        // Update matching schedules with the price card from the configuration
        // await transaction.schedule.updateMany({
        //   where: whereClause,
        //   data: {
        //     price_card_id: configConfig.price_card_id,
        //   },
        // });
        await transaction.schedule_price_card.updateMany({
          where: whereClause,
          data: {
            price_card_id: configConfig.price_card_id,
          },
        })
      }
    }
  }

  async updatePricingRuleTemplate(id: number, payload: UpdatePricingRuleTemplatePayload) {
    const existingTemplate = await prisma.pricing_rule_template.findFirst({
      where: {
        id: id,
        is_deleted: false,
      },
      include: {
        templateConfigurations: {
          where: { is_deleted: false },
          include: {
            templateConfigurationsConfigs: {
              where: { is_deleted: false },
            },
          },
        },
      },
    });

    if (!existingTemplate) {
      throw new Error('Pricing rule template was not found');
    }

    // Fetch existing configurations for comparison
    const existingConfigurations = existingTemplate.templateConfigurations.map(config => ({
      date_from: config.date_from,
      date_to: config.date_to,
      priority_order: config.priority_order ?? 0,
      is_allow_override: config.is_allow_override ?? false,
      is_active: config.is_active,
      config: config.templateConfigurationsConfigs.map(cfg => ({
        day_of_week: cfg.day_of_week,
        product_time_slot_id: cfg.product_time_slot_id,
        price_card_id: cfg.price_card_id,
        is_active: cfg.is_active,
      })),
    }));

    const updateData: any = {};

    if (payload.name !== undefined) {
      // Check for duplicate name if name is being updated
      const duplicateName = await prisma.pricing_rule_template.findFirst({
        where: {
          id: { not: id },
          name: payload.name,
          business_unit_id: payload.business_unit_id || existingTemplate.business_unit_id,
          product_id: payload.product_id || existingTemplate.product_id,
          pricingRuleTemplateSaleChannels: {
            some: {
              sale_channel_id: {
                in: payload.sale_channel_ids,
              },
            },
          },
          is_deleted: false,
        },
      });

      if (duplicateName) {
        throw new Error(
          'A pricing rule template with this name already exists for this business unit, product and sale channel',
        );
      }
      updateData.name = payload.name;
    }

    if (payload.description !== undefined) {
      updateData.description = payload.description ?? null;
    }

    if (payload.business_unit_id !== undefined) {
      // Validate business unit exists
      const businessUnit = await prisma.business_unit.findFirst({
        where: {
          id: payload.business_unit_id,
          is_deleted: false,
        },
      });

      if (!businessUnit) {
        throw new Error('Business unit was not found');
      }
      updateData.business_unit_id = payload.business_unit_id;
    }

    if (payload.is_active !== undefined) {
      updateData.is_active = payload.is_active;
    }

    // Handle product update
    if (payload.product_id !== undefined) {
      // Validate product exists
      const product = await prisma.product.findFirst({
        where: {
          id: payload.product_id,
          is_deleted: false,
        },
      });

      if (!product) {
        throw new Error('Product was not found');
      }

      updateData.product_id = payload.product_id;
    }

    // Handle sale channel update
    if (payload.sale_channel_ids !== undefined) {
      // Validate sale channel exists
      const saleChannels = await prisma.sale_channel.findMany({
        where: {
          id: { in: payload.sale_channel_ids },
          is_deleted: false,
        },
      });

      if (!saleChannels || saleChannels.length === 0) {
        throw new Error('No sale channels were found');
      }
    }

    const transaction = await prisma.$transaction(async tx => {
      // Handle configurations update
      if (payload.configurations !== undefined) {
        // Validate configurations
        for (const config of payload.configurations) {
          if (new Date(config.date_from) > new Date(config.date_to)) {
            throw new Error('End date must be after start date for all configurations');
          }

          if (config.config && config.config.length > 0) {
            for (const cfg of config.config) {
              // Validate time slot exists
              const productTimeSlot = await tx.product_time_slot.findFirst({
                where: {
                  id: cfg.product_time_slot_id,
                  is_deleted: false,
                },
              });

              if (!productTimeSlot) {
                throw new Error('Product time slot was not found');
              }

              // Validate price card exists
              const priceCard = await tx.price_card.findFirst({
                where: {
                  id: cfg.price_card_id,
                  is_deleted: false,
                },
              });

              if (!priceCard) {
                throw new Error('Price card was not found');
              }
            }
          }
        }

        // Soft delete all existing configurations
        await tx.template_configurations.updateMany({
          where: {
            pricing_rule_template_id: id,
            is_deleted: false,
          },
          data: {
            is_deleted: true,
            is_active: false,
          },
        });

        // Soft delete all existing configuration configs
        const existingConfigs = await tx.template_configurations.findMany({
          where: {
            pricing_rule_template_id: id,
            is_deleted: false,
          },
          select: { id: true },
        });

        if (existingConfigs.length > 0) {
          await tx.template_configurations_config.updateMany({
            where: {
              template_configurations_id: { in: existingConfigs.map(c => c.id) },
              is_deleted: false,
            },
            data: {
              is_deleted: true,
              is_active: false,
            },
          });
        }

        // Create new configurations if provided
        if (payload.configurations.length > 0) {
          for (const config of payload.configurations) {
            console.log('config===>', config);
            const createdConfig = await tx.template_configurations.create({
              data: {
                pricing_rule_template_id: id,
                date_from: new Date(config.date_from),
                date_to: new Date(config.date_to),
                priority_order: config.priority_order ?? 0,
                is_allow_override: config.is_allow_override || false,
                is_active: config.is_active ?? true,
                is_deleted: false,
              },
            });

            if (config.config && config.config.length > 0) {
              await tx.template_configurations_config.createMany({
                data: config.config.map(cfg => ({
                  template_configurations_id: createdConfig.id,
                  day_of_week: cfg.day_of_week,
                  product_time_slot_id: cfg.product_time_slot_id,
                  price_card_id: cfg.price_card_id,
                  is_active: cfg.is_active ?? true,
                  is_deleted: false,
                })),
              });
            }
          }
        }
      }

      // Update sale channels
      if (payload.sale_channel_ids !== undefined) {
        // Soft delete only non-deleted existing records
        await tx.pricing_rule_template_sale_channel.updateMany({
          where: { 
            pricing_rule_template_id: id,
            is_deleted: false,
          },
          data: {
            is_deleted: true,
            is_active: false,
          },
        });
        
        if (payload.sale_channel_ids.length > 0) {
          // Get existing records (including soft-deleted ones) for this template
          const existingRecords = await tx.pricing_rule_template_sale_channel.findMany({
            where: {
              pricing_rule_template_id: id,
            },
            select: {
              id: true,
              sale_channel_id: true,
              is_deleted: true,
            },
          });

          // Create a map of existing sale_channel_ids
          const existingChannelIds = new Set(
            existingRecords.map(record => record.sale_channel_id)
          );

          // Separate into records to reactivate and records to create
          const recordsToReactivate: number[] = [];
          const recordsToCreate: Array<{ pricing_rule_template_id: number; sale_channel_id: number }> = [];

          for (const sale_channel_id of payload.sale_channel_ids) {
            if (existingChannelIds.has(sale_channel_id)) {
              // Find the existing record ID to reactivate
              const existingRecord = existingRecords.find(
                r => r.sale_channel_id === sale_channel_id
              );
              if (existingRecord) {
                recordsToReactivate.push(existingRecord.id);
              }
            } else {
              // New record to create
              recordsToCreate.push({
                pricing_rule_template_id: id,
                sale_channel_id,
              });
            }
          }

          // Reactivate existing records
          if (recordsToReactivate.length > 0) {
            await tx.pricing_rule_template_sale_channel.updateMany({
              where: {
                id: { in: recordsToReactivate },
              },
              data: {
                is_deleted: false,
                is_active: true,
              },
            });
          }

          // Create new records only for sale channels that don't exist
          if (recordsToCreate.length > 0) {
            await tx.pricing_rule_template_sale_channel.createMany({
              data: recordsToCreate.map(record => ({
                ...record,
                is_active: true,
                is_deleted: false,
              })),
            });
          }
        }
      }

      // Update the template
      const updatedTemplate = await tx.pricing_rule_template.update({
        where: { id: id },
        data: updateData,
      });

      // Update existing schedules if updateExisting is true AND configurations have changed
      if (payload.update_existing && payload.configurations !== undefined) {
        const configurationsChanged = !this.configurationsAreEqual(
          existingConfigurations,
          payload.configurations,
        );

        if (configurationsChanged) {
          await this.updateExistingSchedulesFromTemplate(id, tx);
        }
      }

      return updatedTemplate;
    });

    return {
      ...transaction,
    };
  }

  async deletePricingRuleTemplate(id: number) {
    const existingTemplate = await prisma.pricing_rule_template.findFirst({
      where: {
        id: id,
        is_deleted: false,
      },
    });

    if (!existingTemplate) {
      throw new Error('Pricing rule template was not found');
    }

    // Soft delete the template and all related records
    await prisma.$transaction([
      // Soft delete template
      prisma.pricing_rule_template.update({
        where: { id: id },
        data: {
          is_deleted: true,
          is_active: false,
        },
      }),
      // Soft delete configurations
      prisma.template_configurations.updateMany({
        where: {
          pricing_rule_template_id: id,
          is_deleted: false,
        },
        data: {
          is_deleted: true,
          is_active: false,
        },
      }),
    ]);

    // Get configuration IDs to soft delete configs
    const configs = await prisma.template_configurations.findMany({
      where: {
        pricing_rule_template_id: id,
      },
      select: { id: true },
    });

    if (configs.length > 0) {
      await prisma.template_configurations_config.updateMany({
        where: {
          template_configurations_id: { in: configs.map(c => c.id) },
          is_deleted: false,
        },
        data: {
          is_deleted: true,
          is_active: false,
        },
      });
    }

    const deletedTemplate = await prisma.pricing_rule_template.findUnique({
      where: { id: id },
      include: {
        business_unit: {
          select: {
            id: true,
            name: true,
          },
        },
      },
    });

    return deletedTemplate;
  }

  async deletePricingRuleTemplateBulk(ids: number[]) {
    if (!ids.length) {
      return { count: 0 };
    }

    let count = 0;
    await prisma.$transaction(async tx => {
      for (const id of ids) {
        const existingTemplate = await tx.pricing_rule_template.findFirst({
          where: { id, is_deleted: false },
        });
        if (!existingTemplate) continue;

        await tx.pricing_rule_template.update({
          where: { id },
          data: { is_deleted: true, is_active: false },
        });

        await tx.template_configurations.updateMany({
          where: {
            pricing_rule_template_id: id,
            is_deleted: false,
          },
          data: { is_deleted: true, is_active: false },
        });

        const configs = await tx.template_configurations.findMany({
          where: { pricing_rule_template_id: id },
          select: { id: true },
        });

        if (configs.length > 0) {
          await tx.template_configurations_config.updateMany({
            where: {
              template_configurations_id: { in: configs.map(c => c.id) },
              is_deleted: false,
            },
            data: { is_deleted: true, is_active: false },
          });
        }

        count += 1;
      }
    });

    return { count };
  }
}
