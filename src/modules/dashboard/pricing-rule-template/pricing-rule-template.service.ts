import { prisma } from '../../../config/prisma';
import {
  GetAllPricingRuleTemplatesParams,
  CreatePricingRuleTemplatePayload,
  UpdatePricingRuleTemplatePayload,
} from './pricing-rule-template.types';
import { getPaginationOptions } from '@/utils/pagination';
import { buildPrismaQuery } from '@/utils/queryBuilder';
import { AuthenticatedRequest } from '@/middleware/authmiddleware';
import {
  isBusinessUnitUser,
  isSubLocationUser,
  isLocationUser,
  formatTimeToString,
} from '@/utils/commonFunctions';

export class PricingRuleTemplateService {
  async getAllPricingRuleTemplates(
    params: GetAllPricingRuleTemplatesParams,
    user: AuthenticatedRequest['user'],
  ) {
    const { page, limit, search, sort, is_all, business_unit_id } = params;
    const { skip, take } = getPaginationOptions({ page, limit, is_all }, 10);

    const { where: queryWhere, orderBy } = buildPrismaQuery({
      query: { search, sort },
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
      ],
      defaultSort: { key: 'created_at', sortOrder: 'desc' },
      modelWhereType: prisma.pricing_rule_template,
    });

    console.log('hit===>1');

    const { business_unit, location, sub_location } = user.data_scope;

    const where: any = {
      ...queryWhere,
      is_deleted: false,
      ...(isBusinessUnitUser(user.data_scope)
        ? {
            business_unit_id: business_unit_id || business_unit,
          }
        : isLocationUser(user.data_scope)
          ? {
              business_unit: {
                location_id: location,
              },
            }
          : isSubLocationUser(user.data_scope)
            ? {
                business_unit: {
                  location: {
                    sub_location_id: sub_location,
                  },
                },
              }
            : {}),
      ...(business_unit_id ? { business_unit_id } : {}),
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
          sale_channel: {
            select: {
              id: true,
              name: true,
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

    const formattedTemplates = templates.map(template => ({
      //   ...template,
      id: template.id,
      name: template.name,
      description: template.description,
      business_unit_id: template.business_unit_id,
      is_active: template.is_active,

      product: template.product
        ? {
            id: template.product.id,
            name: template.product.name,
            sku: template.product.sku,
          }
        : null,
      sale_channel: template.sale_channel
        ? {
            id: template.sale_channel.id,
            name: template.sale_channel.name,
          }
        : null,
      configurations: template.templateConfigurations.map((config: any) => ({
        id: config.id,
        date_from: config.date_from,
        date_to: config.date_to,
        is_active: config.is_active,
        config: config.templateConfigurationsConfigs.map((cfg: any) => ({
          id: cfg.id,
          day_of_week: cfg.day_of_week,
          product_time_slot_id: cfg.product_time_slot_id,
        //   time_slot: {
        //     id: cfg.time_slot.id,
        //     start_time: formatTimeToString(cfg.time_slot.start_time),
        //     end_time: formatTimeToString(cfg.time_slot.end_time),
        //   },
          price_card_id: cfg.price_card_id,
          //   price_card: {
          //     id: cfg.price_card.id,
          //     name: cfg.price_card.name,
          //   },
          is_active: cfg.is_active,
        })),
      })),
    }));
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
          key: 'description',
          title: 'Description',
          type: 'text',
          width: 250,
          sortable: false,
        },
        {
          key: 'business_unit',
          title: 'Business Unit',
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
        sale_channel: {
          select: {
            id: true,
            name: true,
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
      throw new Error('Pricing rule template not found');
    }

    return {
      id: template.id,
      name: template.name,
      description: template.description,
      business_unit_id: template.business_unit_id,
      product_id: template.product_id,
      sale_channel_id: template.sale_channel_id,
      is_active: template.is_active,
      configurations: template.templateConfigurations.map((config: any) => ({
        id: config.id,
        date_from: config.date_from,
        date_to: config.date_to,
        is_active: config.is_active,
        config: config.templateConfigurationsConfigs.map((cfg: any) => ({
          id: cfg.id,
          day_of_week: cfg.day_of_week,
          product_time_slot_id: cfg.product_time_slot_id,
          //   time_slot: {
          //     id: cfg.time_slot.id,
          //     start_time: formatTimeToString(cfg.time_slot.start_time),
          //     end_time: formatTimeToString(cfg.time_slot.end_time),
          //   },
          price_card_id: cfg.price_card_id,
          //   price_card: {
          //     id: cfg.price_card.id,
          //     name: cfg.price_card.name,
          //   },
          is_active: cfg.is_active,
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
      sale_channel_id,
      is_active = true,
      configurations = [],
    } = payload;

    // Check for duplicate name within the same business unit
    const duplicateName = await prisma.pricing_rule_template.findFirst({
      where: {
        name,
        business_unit_id,
        is_deleted: false,
      },
    });

    if (duplicateName) {
      throw new Error('Pricing rule template name already exists for this business unit');
    }

    // Validate business unit exists
    const businessUnit = await prisma.business_unit.findFirst({
      where: {
        id: business_unit_id,
        is_deleted: false,
      },
    });

    if (!businessUnit) {
      throw new Error('Business unit not found');
    }

    // Validate product exists
    const product = await prisma.product.findFirst({
      where: {
        id: product_id,
        is_deleted: false,
      },
    });

    if (!product) {
      throw new Error('Product not found');
    }

    // Validate sale channel exists
    const saleChannel = await prisma.sale_channel.findFirst({
      where: {
        id: sale_channel_id,
        is_deleted: false,
      },
    });

    if (!saleChannel) {
      throw new Error('Sale channel not found');
    }

    // Validate configurations if provided
    for (const config of configurations) {
      if (new Date(config.date_from) > new Date(config.date_to)) {
        throw new Error('date_to must be after date_from for all configurations');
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
            throw new Error(`Product time slot with id ${cfg.product_time_slot_id} not found`);
          }

          // Validate price card exists
          const priceCard = await prisma.price_card.findFirst({
            where: {
              id: cfg.price_card_id,
              is_deleted: false,
            },
          });

          if (!priceCard) {
            throw new Error(`Price card with id ${cfg.price_card_id} not found`);
          }
        }
      }
    }

    const template = await prisma.pricing_rule_template.create({
      data: {
        name,
        description: description ?? null,
        business_unit_id,
        is_active,
        is_deleted: false,
        product_id,
        sale_channel_id,
        templateConfigurations: {
          create: configurations.map(config => ({
            date_from: new Date(config.date_from),
            date_to: new Date(config.date_to),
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
      //   include: {
      //     business_unit: {
      //       select: {
      //         id: true,
      //         name: true,
      //       },
      //     },
      //     product: {
      //       select: {
      //         id: true,
      //         name: true,
      //         sku: true,
      //       },
      //     },
      //     sale_channel: {
      //       select: {
      //         id: true,
      //         name: true,
      //       },
      //     },
      //     templateConfigurations: {
      //       where: { is_deleted: false },
      //       include: {
      //         templateConfigurationsConfigs: {
      //           where: { is_deleted: false },
      //           include: {
      //             time_slot: {
      //               select: {
      //                 id: true,
      //                 start_time: true,
      //                 end_time: true,
      //               },
      //             },
      //             price_card: {
      //               select: {
      //                 id: true,
      //                 name: true,
      //               },
      //             },
      //           },
      //         },
      //       },
      //     },
      //   },
    });

    return {
      ...template,
      //   product: template.product
      //     ? {
      //         id: template.product.id,
      //         name: template.product.name,
      //         sku: template.product.sku,
      //       }
      //     : null,
      //   sale_channel: template.sale_channel
      //     ? {
      //         id: template.sale_channel.id,
      //         name: template.sale_channel.name,
      //       }
      //     : null,
      //   configurations: template.templateConfigurations.map((config: any) => ({
      //     id: config.id,
      //     date_from: config.date_from,
      //     date_to: config.date_to,
      //     is_active: config.is_active,
      //     config: config.templateConfigurationsConfigs.map((cfg: any) => ({
      //       id: cfg.id,
      //       day_of_week: cfg.day_of_week,
      //       time_slot_id: cfg.time_slot_id,
      //       time_slot: {
      //         id: cfg.time_slot.id,
      //         start_time: formatTimeToString(cfg.time_slot.start_time),
      //         end_time: formatTimeToString(cfg.time_slot.end_time),
      //       },
      //       price_card_id: cfg.price_card_id,
      //       price_card: {
      //         id: cfg.price_card.id,
      //         name: cfg.price_card.name,
      //       },
      //       is_active: cfg.is_active,
      //     })),
      //   })),
    };
  }

  async updatePricingRuleTemplate(id: number, payload: UpdatePricingRuleTemplatePayload) {
    const existingTemplate = await prisma.pricing_rule_template.findFirst({
      where: {
        id: id,
        is_deleted: false,
      },
    });

    if (!existingTemplate) {
      throw new Error('Pricing rule template not found');
    }

    const updateData: any = {};

    if (payload.name !== undefined) {
      // Check for duplicate name if name is being updated
      const duplicateName = await prisma.pricing_rule_template.findFirst({
        where: {
          id: { not: id },
          name: payload.name,
          business_unit_id: payload.business_unit_id || existingTemplate.business_unit_id,
          is_deleted: false,
        },
      });

      if (duplicateName) {
        throw new Error('Pricing rule template name already exists for this business unit');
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
        throw new Error('Business unit not found');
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
        throw new Error('Product not found');
      }

      updateData.product_id = payload.product_id;
    }

    // Handle sale channel update
    if (payload.sale_channel_id !== undefined) {
      // Validate sale channel exists
      const saleChannel = await prisma.sale_channel.findFirst({
        where: {
          id: payload.sale_channel_id,
          is_deleted: false,
        },
      });

      if (!saleChannel) {
        throw new Error('Sale channel not found');
      }

      updateData.sale_channel_id = payload.sale_channel_id;
    }

    // Handle configurations update
    if (payload.configurations !== undefined) {
      // Validate configurations
      for (const config of payload.configurations) {
        if (new Date(config.date_from) > new Date(config.date_to)) {
          throw new Error('date_to must be after date_from for all configurations');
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
              throw new Error(`Product time slot with id ${cfg.product_time_slot_id} not found`);
            }

            // Validate price card exists
            const priceCard = await prisma.price_card.findFirst({
              where: {
                id: cfg.price_card_id,
                is_deleted: false,
              },
            });

            if (!priceCard) {
              throw new Error(`Price card with id ${cfg.price_card_id} not found`);
            }
          }
        }
      }

      // Soft delete all existing configurations
      await prisma.template_configurations.updateMany({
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
      const existingConfigs = await prisma.template_configurations.findMany({
        where: {
          pricing_rule_template_id: id,
          is_deleted: false,
        },
        select: { id: true },
      });

      if (existingConfigs.length > 0) {
        await prisma.template_configurations_config.updateMany({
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
          const createdConfig = await prisma.template_configurations.create({
            data: {
              pricing_rule_template_id: id,
              date_from: new Date(config.date_from),
              date_to: new Date(config.date_to),
              is_active: config.is_active ?? true,
              is_deleted: false,
            },
          });

          if (config.config && config.config.length > 0) {
            await prisma.template_configurations_config.createMany({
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

    // Update the template
    const updatedTemplate = await prisma.pricing_rule_template.update({
      where: { id: id },
      data: updateData,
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
        sale_channel: {
          select: {
            id: true,
            name: true,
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

    return {
      ...updatedTemplate,
      product: updatedTemplate.product
        ? {
            id: updatedTemplate.product.id,
            name: updatedTemplate.product.name,
            sku: updatedTemplate.product.sku,
          }
        : null,
      sale_channel: updatedTemplate.sale_channel
        ? {
            id: updatedTemplate.sale_channel.id,
            name: updatedTemplate.sale_channel.name,
          }
        : null,
      configurations: updatedTemplate.templateConfigurations.map((config: any) => ({
        id: config.id,
        date_from: config.date_from,
        date_to: config.date_to,
        is_active: config.is_active,
        config: config.templateConfigurationsConfigs.map((cfg: any) => ({
          id: cfg.id,
          day_of_week: cfg.day_of_week,
          product_time_slot_id: cfg.product_time_slot_id,
          time_slot: {
            id: cfg.product_time_slot.id,
            start_time: formatTimeToString(cfg.product_time_slot.start_time),
            end_time: formatTimeToString(cfg.product_time_slot.end_time),
          },
          price_card_id: cfg.price_card_id,
          price_card: {
            id: cfg.price_card.id,
            name: cfg.price_card.name,
          },
          is_active: cfg.is_active,
        })),
      })),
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
      throw new Error('Pricing rule template not found');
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
}
