import { prisma } from '../../../config/prisma';
import {
  GetAllPricingRulesParams,
  CreatePricingRulePayload,
  UpdatePricingRulePayload,
  ProductPricingRulePayload,
} from './pricing-rules.types';
import { getPaginationOptions } from '@/utils/pagination';
import { buildPrismaQuery } from '@/utils/queryBuilder';
import { SchedulerService } from '../scheduler/scheduler.service';
import { AuthenticatedRequest } from '@/middleware/authmiddleware';

export class PricingRuleService {
  private schedulerService: SchedulerService;

  constructor() {
    this.schedulerService = new SchedulerService();
  }

  /**
   * Get all pricing rule masters with their child pricing rules
   */
  async getAllPricingRules(params: GetAllPricingRulesParams, _user: AuthenticatedRequest['user']) {
    const { page, limit, search, sort, is_all, filters } = params;
    const { skip, take } = getPaginationOptions({ page, limit, is_all }, 10);

    // Parse filters if present
    let parsedFilters: Record<string, unknown> = {};
    if (filters && typeof filters === 'string') {
      try {
        parsedFilters = JSON.parse(filters);
      } catch (e) {
        parsedFilters = {};
      }
    } else if (filters && typeof filters === 'object') {
      parsedFilters = filters;
    }

    const queryParams = {
      search,
      sort,
      ...parsedFilters,
    };

    const { where: queryWhere, orderBy } = buildPrismaQuery({
      query: queryParams,
      searchFields: [{ field: 'name' }, { field: 'description' }],
      filterFields: [{ key: 'is_active', field: 'is_active', type: 'boolean' }],
      sortFields: [
        { key: 'created_at', field: 'created_at' },
        { key: 'updated_at', field: 'updated_at' },
        { key: 'name', field: 'name' },
      ],
      defaultSort: { key: 'created_at', sortOrder: 'desc' },
      modelWhereType: (prisma as any).pricing_rule_master,
    });

    if (is_all === true) {
      queryWhere.AND.push({ is_active: true });
    }

    const whereClause = {
      ...queryWhere,
      is_deleted: false,
    };

    // Select fields for pricing_rule_master
    const selectFields = {
      id: true,
      name: true,
      description: true,
      is_active: true,
      created_at: true,
      updated_at: true,
      productPricingRules: {
        where: { is_deleted: false },
        select: {
          id: true,
          name: true,
          description: true,
          ruleType: true,
          price_card_id: true,
          price_card: {
            select: {
              id: true,
              name: true,
              color: true,
            },
          },
          business_unit_id: true,
          business_unit: {
            select: {
              id: true,
              name: true,
            },
          },
          validFrom: true,
          validTo: true,
          time_slot_range_id: true,
          time_slot_range: {
            select: {
              id: true,
              start_time: true,
              end_time: true,
            },
          },
          sale_channel_id: true,
          sale_channel: {
            select: {
              id: true,
              name: true,
            },
          },
          isStackable: true,
          isBlocking: true,
          is_active: true,
          products: {
            select: {
              product: {
                select: {
                  id: true,
                  name: true,
                },
              },
            },
          },
          dates: {
            select: {
              id: true,
              date: true,
            },
          },
          weekdays: {
            select: {
              id: true,
              dayOfWeek: true,
            },
          },
        },
      },
    };

    const [pricingRuleMasters, total] = await Promise.all([
      (prisma as any).pricing_rule_master.findMany({
        skip,
        take,
        where: whereClause,
        orderBy,
        select: selectFields,
      }),
      (prisma as any).pricing_rule_master.count({ where: whereClause }),
    ]);

    // Transform data for frontend
    const transformedRules = pricingRuleMasters.map((master: any) => ({
      id: String(master.id),
      name: master.name,
      description: master.description,
      is_active: master.is_active,
      created_at: master.created_at,
      updated_at: master.updated_at,
      rulesCount: master.productPricingRules.length,
      // Summary of child rules
      ruleTypes: [...new Set(master.productPricingRules.map((r: any) => r.ruleType))].join(', '),
      businessUnits: [...new Set(master.productPricingRules.map((r: any) => r.business_unit?.name).filter(Boolean))].join(', '),
      priceCards: [...new Set(master.productPricingRules.map((r: any) => r.price_card?.name).filter(Boolean))].join(', '),
    }));

    const dataToSend = {
      pageHeader: {
        title: 'Pricing Rule Masters',
        key: 'pricing_rules_masters',
        is_all_records: false,
        showSearch: true,
        showAdd: true,
        addType: 'page',
        showDateRangeFilter: false,
        filterBy: [
          {
            key: 'is_active',
            label: 'Active',
            type: 'boolean',
            options: [
              { label: 'Active', value: true },
              { label: 'Inactive', value: false },
            ],
          },
        ],
      },
      tableHeader: [
        { key: 'name', title: 'Name', type: 'text', width: 250, sortable: true },
        { key: 'description', title: 'Description', type: 'text', width: 200, sortable: false },
        { key: 'rulesCount', title: 'Rules', type: 'number', width: 80, sortable: false },
        { key: 'ruleTypes', title: 'Rule Types', type: 'text', width: 150, sortable: false },
        { key: 'businessUnits', title: 'Business Units', type: 'text', width: 150, sortable: false },
        { key: 'priceCards', title: 'Price Cards', type: 'text', width: 150, sortable: false },
        { key: 'is_active', title: 'Status', type: 'boolean', width: 100, sortable: true },
      ],
      data: transformedRules,
    };

    return {
      pricingRules: dataToSend,
      total,
    };
  }

  /**
   * Get a single pricing rule master by ID with all child rules
   */
  async getPricingRuleById(id: number) {
    const master = await (prisma as any).pricing_rule_master.findFirst({
      where: {
        id,
        is_deleted: false,
      },
      select: {
        id: true,
        name: true,
        description: true,
        is_active: true,
        created_at: true,
        updated_at: true,
        productPricingRules: {
          where: { is_deleted: false },
          select: {
            id: true,
            name: true,
            description: true,
            ruleType: true,
            price_card_id: true,
            price_card: {
              select: {
                id: true,
                name: true,
                color: true,
              },
            },
            business_unit_id: true,
            business_unit: {
              select: {
                id: true,
                name: true,
              },
            },
            validFrom: true,
            validTo: true,
            time_slot_range_id: true,
            time_slot_range: {
              select: {
                id: true,
                start_time: true,
                end_time: true,
              },
            },
            sale_channel_id: true,
            sale_channel: {
              select: {
                id: true,
                name: true,
              },
            },
            isStackable: true,
            isBlocking: true,
            is_active: true,
            products: {
              select: {
                product: {
                  select: {
                    id: true,
                    name: true,
                  },
                },
              },
            },
            dates: {
              select: {
                id: true,
                date: true,
              },
            },
            weekdays: {
              select: {
                id: true,
                dayOfWeek: true,
              },
            },
          },
        },
      },
    });

    if (!master) {
      throw new Error('Pricing rule master was not found');
    }

    // Transform the data
    return {
      id: master.id,
      name: master.name,
      description: master.description,
      is_active: master.is_active,
      created_at: master.created_at,
      updated_at: master.updated_at,
      productPricingRules: master.productPricingRules.map((rule: any) => ({
        id: rule.id,
        name: rule.name,
        description: rule.description,
        ruleType: rule.ruleType,
        price_card_id: rule.price_card_id,
        price_card: rule.price_card,
        business_unit_id: rule.business_unit_id,
        business_unit: rule.business_unit,
        validFrom: rule.validFrom,
        validTo: rule.validTo,
        time_slot_range_id: rule.time_slot_range_id,
        time_slot_range: rule.time_slot_range,
        sale_channel_id: rule.sale_channel_id,
        sale_channel: rule.sale_channel,
        isStackable: rule.isStackable,
        isBlocking: rule.isBlocking,
        is_active: rule.is_active,
        products: rule.products.map((p: any) => p.product),
        dates: rule.dates,
        weekdays: rule.weekdays,
      })),
    };
  }

  /**
   * Create a new pricing rule master with child rules
   */
  async createPricingRule(payload: CreatePricingRulePayload) {
    const { name, description, is_active, productPricingRules } = payload;

    // Create the master record
    const master = await (prisma as any).pricing_rule_master.create({
      data: {
        name,
        description: description || null,
        is_active: is_active !== false,
      },
    });

    // Create child pricing rules if provided
    if (productPricingRules && productPricingRules.length > 0) {
      for (const rule of productPricingRules) {
        await this.createProductPricingRule(master.id, rule);
      }
    }

    // Fetch and return the complete record
    return this.getPricingRuleById(master.id);
  }

  /**
   * Update a pricing rule master and its child rules
   */
  async updatePricingRule(id: number, payload: UpdatePricingRulePayload) {
    const { name, description, is_active, productPricingRules } = payload;

    // Check if master exists
    const existingMaster = await (prisma as any).pricing_rule_master.findFirst({
      where: { id, is_deleted: false },
      include: {
        productPricingRules: {
          where: { is_deleted: false },
          include: { products: true },
        },
      },
    });

    if (!existingMaster) {
      throw new Error('Pricing rule master was not found');
    }

    // Update master record
    await (prisma as any).pricing_rule_master.update({
      where: { id },
      data: {
        ...(name !== undefined && { name }),
        ...(description !== undefined && { description: description || null }),
        ...(is_active !== undefined && { is_active }),
      },
    });

    // Handle child rules if provided
    if (productPricingRules !== undefined) {
      const existingRuleIds = existingMaster.productPricingRules.map((r: any) => r.id);
      const incomingRuleIds = productPricingRules.filter(r => r.id).map(r => r.id!);

      // Find rules to delete (exist in DB but not in incoming payload)
      const rulesToDelete = existingRuleIds.filter((ruleId: number) => !incomingRuleIds.includes(ruleId));

      // Soft delete removed rules
      if (rulesToDelete.length > 0) {
        await prisma.product_pricing_rule.updateMany({
          where: { id: { in: rulesToDelete } },
          data: { is_deleted: true, is_active: false },
        });

        // Reapply pricing rules for affected products
        for (const ruleId of rulesToDelete) {
          const rule = existingMaster.productPricingRules.find((r: any) => r.id === ruleId);
          if (rule) {
            for (const product of rule.products) {
              this.schedulerService
                .reapplyPricingRulesForProduct(product.product_id)
                .catch((err: Error) => console.error(`Error reapplying rules for product ${product.product_id}:`, err));
            }
          }
        }
      }

      // Create or update rules
      for (const rule of productPricingRules) {
        if (rule.id && existingRuleIds.includes(rule.id)) {
          // Update existing rule
          await this.updateProductPricingRule(rule.id, rule);
        } else {
          // Create new rule
          await this.createProductPricingRule(id, rule);
        }
      }
    }

    // Fetch and return the updated record
    return this.getPricingRuleById(id);
  }

  /**
   * Delete a pricing rule master and its child rules
   */
  async deletePricingRule(id: number) {
    // Get master with child rules and their products
    const master = await (prisma as any).pricing_rule_master.findFirst({
      where: { id, is_deleted: false },
      include: {
        productPricingRules: {
          where: { is_deleted: false },
          include: { products: true },
        },
      },
    });

    if (!master) {
      throw new Error('Pricing rule master was not found');
    }

    // Collect all affected product IDs
    const affectedProductIds = new Set<number>();
    for (const rule of master.productPricingRules) {
      for (const product of rule.products) {
        affectedProductIds.add(product.product_id);
      }
    }

    // Soft delete all child rules
    await prisma.product_pricing_rule.updateMany({
      where: { pricing_rule_master_id: id } as any,
      data: { is_deleted: true, is_active: false },
    });

    // Soft delete master
    await (prisma as any).pricing_rule_master.update({
      where: { id },
      data: { is_deleted: true, is_active: false },
    });

    // Reapply pricing rules for affected products
    for (const productId of affectedProductIds) {
      this.schedulerService
        .reapplyPricingRulesForProduct(productId)
        .then(result => {
          console.log(`Reapplied pricing rules for product ${productId}: ${result.updatedCount} schedules updated`);
        })
        .catch(error => {
          console.error(`Error reapplying pricing rules for product ${productId}:`, error);
        });
    }

    return { message: 'Pricing rule master deleted successfully' };
  }

  /**
   * Helper: Create a single product pricing rule
   */
  private async createProductPricingRule(masterId: number, rule: ProductPricingRulePayload) {
    const { product_ids, fixed_date, days_of_week, validFrom, validTo, ...ruleData } = rule;

    // Build the data object with proper relation syntax
    const createData: any = {
      pricing_rule_master: {
        connect: { id: masterId },
      },
      name: ruleData.name || null,
      description: ruleData.description || null,
      ruleType: ruleData.ruleType,
      validFrom: validFrom ? new Date(validFrom) : null,
      validTo: validTo ? new Date(validTo) : null,
      isStackable: ruleData.isStackable || false,
      isBlocking: ruleData.isBlocking || false,
    };

    // Add optional relations using connect syntax
    if (ruleData.price_card_id) {
      createData.price_card = {
        connect: { id: Number(ruleData.price_card_id) },
      };
    }

    if (ruleData.business_unit_id) {
      createData.business_unit = {
        connect: { id: Number(ruleData.business_unit_id) },
      };
    }

    if (ruleData.time_slot_range_id) {
      createData.time_slot_range = {
        connect: { id: Number(ruleData.time_slot_range_id) },
      };
    }

    if (ruleData.sale_channel_id) {
      createData.sale_channel = {
        connect: { id: Number(ruleData.sale_channel_id) },
      };
    }

    // Create associated products (junction table uses direct field)
    if (product_ids && product_ids.length > 0) {
      createData.products = {
        create: product_ids.map(productId => ({
          product_id: productId,
        })),
      };
    }

    // Create fixed date if rule type is FIXED_DATE
    if (ruleData.ruleType === 'FIXED_DATE' && fixed_date) {
      createData.dates = {
        create: {
          date: new Date(fixed_date),
        },
      };
    }

    // Create weekdays if rule type is DAYS
    if (ruleData.ruleType === 'DAYS' && days_of_week && days_of_week.length > 0) {
      createData.weekdays = {
        create: days_of_week.map(day => ({
          dayOfWeek: day as any,
        })),
      };
    }

    const createdRule = await prisma.product_pricing_rule.create({
      data: createData,
    });

    return createdRule;
  }

  /**
   * Helper: Update a single product pricing rule
   */
  private async updateProductPricingRule(ruleId: number, rule: ProductPricingRulePayload) {
    const { product_ids, fixed_date, days_of_week, validFrom, validTo, ...ruleData } = rule;

    // Get existing rule for comparison
    const existingRule = await prisma.product_pricing_rule.findUnique({
      where: { id: ruleId },
      include: { products: true },
    });

    if (!existingRule) {
      throw new Error('Product pricing rule was not found');
    }

    // Build update data with proper relation syntax
    const updateData: any = {
      name: ruleData.name !== undefined ? (ruleData.name || null) : undefined,
      description: ruleData.description !== undefined ? (ruleData.description || null) : undefined,
      ruleType: ruleData.ruleType,
      validFrom: validFrom !== undefined ? (validFrom ? new Date(validFrom) : null) : undefined,
      validTo: validTo !== undefined ? (validTo ? new Date(validTo) : null) : undefined,
      isStackable: ruleData.isStackable,
      isBlocking: ruleData.isBlocking,
    };

    // Handle optional relations using connect/disconnect
    if (ruleData.price_card_id !== undefined) {
      if (ruleData.price_card_id) {
        updateData.price_card = {
          connect: { id: Number(ruleData.price_card_id) },
        };
      } else {
        updateData.price_card = {
          disconnect: true,
        };
      }
    }

    if (ruleData.business_unit_id !== undefined) {
      if (ruleData.business_unit_id) {
        updateData.business_unit = {
          connect: { id: Number(ruleData.business_unit_id) },
        };
      } else {
        updateData.business_unit = {
          disconnect: true,
        };
      }
    }

    if (ruleData.time_slot_range_id !== undefined) {
      if (ruleData.time_slot_range_id) {
        updateData.time_slot_range = {
          connect: { id: Number(ruleData.time_slot_range_id) },
        };
      } else {
        updateData.time_slot_range = {
          disconnect: true,
        };
      }
    }

    if (ruleData.sale_channel_id !== undefined) {
      if (ruleData.sale_channel_id) {
        updateData.sale_channel = {
          connect: { id: Number(ruleData.sale_channel_id) },
        };
      } else {
        updateData.sale_channel = {
          disconnect: true,
        };
      }
    }

    // Update the rule
    await prisma.product_pricing_rule.update({
      where: { id: ruleId },
      data: updateData,
    });

    // Update products (delete all and recreate)
    if (product_ids !== undefined) {
      await prisma.product_pricing_rule_product.deleteMany({
        where: { rule_id: ruleId },
      });

      if (product_ids.length > 0) {
        await prisma.product_pricing_rule_product.createMany({
          data: product_ids.map(productId => ({
            rule_id: ruleId,
            product_id: productId,
          })),
        });
      }
    }

    // Update dates (delete all and recreate)
    if (fixed_date !== undefined) {
      await prisma.product_pricing_rule_date.deleteMany({
        where: { pricingRuleId: ruleId },
      });

      if (fixed_date) {
        await prisma.product_pricing_rule_date.create({
          data: {
            pricingRuleId: ruleId,
            date: new Date(fixed_date),
          },
        });
      }
    }

    // Update weekdays (delete all and recreate)
    if (days_of_week !== undefined) {
      await prisma.product_pricing_rule_weekday.deleteMany({
        where: { pricingRuleId: ruleId },
      });

      if (days_of_week.length > 0) {
        await prisma.product_pricing_rule_weekday.createMany({
          data: days_of_week.map(day => ({
            pricingRuleId: ruleId,
            dayOfWeek: day as any,
          })),
        });
      }
    }

    // Update schedules asynchronously
    this.schedulerService
      .updateSchedulesForPricingRule(ruleId)
      .catch(error => console.error(`Error updating schedules for pricing rule ${ruleId}:`, error));

    // Reapply pricing rules for affected products
    const oldProductIds = existingRule.products.map(p => p.product_id);
    const newProductIds = product_ids || oldProductIds;
    const allAffectedProductIds = [...new Set([...oldProductIds, ...newProductIds])];

    for (const productId of allAffectedProductIds) {
      this.schedulerService
        .reapplyPricingRulesForProduct(productId)
        .catch(error => console.error(`Error reapplying pricing rules for product ${productId}:`, error));
    }
  }
}
