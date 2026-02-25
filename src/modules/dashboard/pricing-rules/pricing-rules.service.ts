import { prisma } from '../../../config/prisma';
import {
  GetAllPricingRulesParams,
  CreatePricingRulePayload,
  UpdatePricingRulePayload,
} from './pricing-rules.types';
import { getPaginationOptions } from '@/utils/pagination';
import { buildPrismaQuery } from '@/utils/queryBuilder';
import { SchedulerService } from '../scheduler/scheduler.service';
import { isBusinessUnitUser, isLocationUser, isSubLocationUser } from '@/utils/commonFunctions';
import { AuthenticatedRequest } from '@/middleware/authmiddleware';

export class PricingRuleService {
  private schedulerService: SchedulerService;

  constructor() {
    this.schedulerService = new SchedulerService();
  }

  async getAllPricingRules(params: GetAllPricingRulesParams, user: AuthenticatedRequest['user']) {
    const { page, limit, search, sort, is_all, filters } = params;
    const { business_unit } = user.data_scope;
    const { skip, take } = getPaginationOptions({ page, limit, is_all }, 10);

    // Parse filters if present
    let parsedFilters: any = {};
    if (filters && typeof filters === 'string') {
      try {
        parsedFilters = JSON.parse(filters);
      } catch (e) {
        // If parsing fails, treat as empty object
        parsedFilters = {};
      }
    } else if (filters && typeof filters === 'object') {
      parsedFilters = filters;
    }

    // Merge search, sort, and filters for buildPrismaQuery
    // Filters should contain filter keys like business_unit_id, sale_channel_id, etc.
    const queryParams = {
      search,
      sort,
      ...parsedFilters,
    };

    // Extract product_id from filters if present (will be handled separately due to many-to-many relationship)
    const { product_id, ...otherFilters } = parsedFilters;

    const { where: queryWhere, orderBy } = buildPrismaQuery({
      query: { ...queryParams, ...otherFilters },
      searchFields: [{ field: 'name' }, { field: 'description' }],
      filterFields: [
        { key: 'is_active', field: 'is_active', type: 'boolean' },
        { key: 'ruleType', field: 'ruleType', type: 'string' },
        { key: 'business_unit_id', field: 'business_unit_id', type: 'number' },
        { key: 'sale_channel_id', field: 'sale_channel_id', type: 'number' },
      ],
      sortFields: [
        { key: 'created_at', field: 'createdAt' },
        { key: 'updated_at', field: 'updatedAt' },
        { key: 'priority', field: 'priority' },
        { key: 'business_unit_id', field: 'business_unit_id' },
        { key: 'id', field: 'id' },
        { key: 'is_active', field: 'is_active' },
        { key: 'name', field: 'name' },
      ],
      defaultSort: { key: 'created_at', sortOrder: 'desc' },
      modelWhereType: prisma.product_pricing_rule,
    });

    if (is_all === true) {
      queryWhere.AND.push({ is_active: true });
    }

    const whereClause: any = {
      ...queryWhere,
      is_deleted: false,
      // Handle product_id filter through the many-to-many relationship
      // product_id can come as string or number from frontend, so we handle both
      ...(product_id
        ? {
            products: {
              some: {
                product_id:
                  typeof product_id === 'string' ? Number(product_id) : Number(product_id),
              },
            },
          }
        : {}),
      ...(isBusinessUnitUser(user.data_scope) ? { business_unit_id: { in: business_unit } } : {}),
      ...(isLocationUser(user.data_scope) ? { id: { in: ['__NO_VALUE__'] } } : {}),
      ...(isSubLocationUser(user.data_scope) ? { id: { in: ['__NO_VALUE__'] } } : {}),
    };

    const selectFields = {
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
      priority: true,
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
    };

    // Fetch filter options
    const [businessUnits, saleChannels] = await Promise.all([
      prisma.business_unit.findMany({
        where: { is_deleted: false, is_active: true },
        select: { id: true, name: true },
        orderBy: { name: 'asc' },
      }),
      prisma.sale_channel.findMany({
        where: { is_deleted: false, is_active: true },
        select: { id: true, name: true },
        orderBy: { name: 'asc' },
      }),
    ]);

    // Fetch products based on business_unit_id filter if present
    let products: Array<{ id: number; name: string }> = [];
    if (parsedFilters.business_unit_id) {
      // Use the distribution channel endpoint logic to get products for the business unit
      const productsData = await prisma.product.findMany({
        where: {
          is_deleted: false,
          status: 'PUBLISHED',
          OR: [
            // Default distribution channel
            { business_unit_id: parsedFilters.business_unit_id },
            // Additional distribution channels
            {
              productDistributionChannels: {
                some: {
                  business_unit_id: parsedFilters.business_unit_id,
                },
              },
            },
          ],
        },
        select: { id: true, name: true },
        orderBy: { name: 'asc' },
      });
      products = productsData;
    } else {
      // If no business unit selected, fetch all products (or leave empty for better UX)
      // For better UX, we'll leave it empty so user must select business unit first
      products = [];
    }

    const [pricingRules, total] = await Promise.all([
      prisma.product_pricing_rule.findMany({
        skip,
        take,
        where: whereClause,
        orderBy,
        select: selectFields,
      }),
      prisma.product_pricing_rule.count({ where: whereClause }),
    ]);

    const transformedRules = pricingRules.map(rule => ({
      id: String(rule.id), // Convert to string for frontend compatibility
      name: rule.name,
      description: rule.description,
      ruleType: rule.ruleType,
      price_card_id: rule.price_card_id,
      price_card: rule.price_card?.name || null, // Convert object to string (name)
      validFrom: rule.validFrom,
      validTo: rule.validTo,
      time_slot_range_id: rule.time_slot_range_id,
      time_slot_range: rule.time_slot_range,
      sale_channel_id: rule.sale_channel_id,
      sale_channel: rule.sale_channel?.name || null, // Convert object to string (name)
      priority: rule.priority,
      isStackable: rule.isStackable,
      isBlocking: rule.isBlocking,
      is_active: rule.is_active,
      products: rule.products
        .map(p => p.product?.name || '')
        .filter(Boolean)
        .join(', '), // Convert array of objects to comma-separated string
      dates: rule.dates.map(d => d.date),
      weekdays: rule.weekdays.map(w => w.dayOfWeek),
    }));

    const dataToSend = {
      pageHeader: {
        title: 'Product Pricing Rules',
        key: 'pricing_rules',
        is_all_records: false,
        showSearch: true,
        showAdd: true,
        addType: 'page',
        showDateRangeFilter: false,
        filterBy: [
          {
            key: 'is_active',
            label: 'Status',
            type: 'boolean',
            options: [
              { label: 'Active', value: true },
              { label: 'Inactive', value: false },
            ],
          },
          {
            key: 'ruleType',
            label: 'Rule Type',
            type: 'string',
            options: [
              { label: 'Date Range', value: 'DATE_RANGE' },
              { label: 'Fixed Date', value: 'FIXED_DATE' },
              { label: 'Time Range', value: 'TIME_RANGE' },
              { label: 'Days', value: 'DAYS' },
              { label: 'Always', value: 'ALWAYS' },
            ],
          },
          {
            key: 'business_unit_id',
            label: 'Business Unit',
            type: 'string',
            options: businessUnits.map(bu => ({
              label: bu.name,
              value: bu.id,
            })),
          },
          {
            key: 'sale_channel_id',
            label: 'Sales Channel',
            type: 'string',
            options: saleChannels.map(sc => ({
              label: sc.name,
              value: sc.id,
            })),
          },
          ...(products && products.length > 0
            ? [
                {
                  key: 'product_id',
                  label: 'Product',
                  type: 'string' as const,
                  options: products.map(p => ({
                    label: p.name,
                    value: String(p.id),
                  })),
                },
              ]
            : []),
        ],
      },
      tableHeader: [
        { key: 'name', title: 'Name', type: 'text', width: 200, sortable: true },
        { key: 'ruleType', title: 'Rule Type', type: 'text', width: 150, sortable: true },
        { key: 'business_unit', title: 'Business Unit', type: 'text', width: 150, sortable: false },
        { key: 'price_card', title: 'Price Card', type: 'text', width: 150, sortable: false },
        { key: 'sale_channel', title: 'Sale Channel', type: 'text', width: 150, sortable: false },
        { key: 'priority', title: 'Priority', type: 'number', width: 100, sortable: true },
        { key: 'products', title: 'Products', type: 'text', width: 200, sortable: false },
        { key: 'is_active', title: 'Status', type: 'boolean', width: 100, sortable: true },
      ],
      data: transformedRules,
    };

    return {
      pricingRules: dataToSend,
      total,
    };
  }

  async getPricingRuleById(id: number) {
    const rule = await prisma.product_pricing_rule.findFirst({
      where: {
        id,
        is_deleted: false,
      },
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
        priority: true,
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
    });

    if (!rule) {
      throw new Error('Pricing rule was not found');
    }

    return {
      ...rule,
      products: rule.products.map(p => p.product),
      dates: rule.dates.map(d => d.date),
      weekdays: rule.weekdays.map(w => w.dayOfWeek),
    };
  }

  async createPricingRule(payload: CreatePricingRulePayload) {
    const { product_ids, fixed_date, days_of_week, validFrom, validTo, ...ruleData } = payload;

    // Create the pricing rule
    const rule = await prisma.product_pricing_rule.create({
      data: {
        name: ruleData.name,
        description: ruleData.description,
        ruleType: ruleData.ruleType,
        price_card_id: ruleData.price_card_id ? Number(ruleData.price_card_id) : null,
        business_unit_id: ruleData.business_unit_id ? Number(ruleData.business_unit_id) : null,
        validFrom: validFrom ? new Date(validFrom) : null,
        validTo: validTo ? new Date(validTo) : null,
        time_slot_range_id: ruleData.time_slot_range_id,
        sale_channel_id: ruleData.sale_channel_id ? Number(ruleData.sale_channel_id) : null,
        priority: ruleData.priority || 0,
        isStackable: ruleData.isStackable || false,
        isBlocking: ruleData.isBlocking || false,
        // Create associated products
        products:
          product_ids && product_ids.length > 0
            ? {
                create: product_ids.map(productId => ({
                  product_id: productId,
                })),
              }
            : undefined,
        // Create fixed date if rule type is FIXED_DATE
        dates:
          ruleData.ruleType === 'FIXED_DATE' && fixed_date
            ? {
                create: {
                  date: new Date(fixed_date),
                },
              }
            : undefined,
        // Create weekdays if rule type is DAYS
        weekdays:
          ruleData.ruleType === 'DAYS' && days_of_week && days_of_week.length > 0
            ? {
                create: days_of_week.map(day => ({
                  dayOfWeek: day as any,
                })),
              }
            : undefined,
      },
      include: {
        price_card: true,
        business_unit: true,
        sale_channel: true,
        time_slot_range: true,
        products: {
          include: {
            product: true,
          },
        },
        dates: true,
        weekdays: true,
      },
    });

    return {
      ...rule,
      products: rule.products.map(p => p.product),
      dates: rule.dates.map(d => d.date),
      weekdays: rule.weekdays.map(w => w.dayOfWeek),
    };
  }

  async updatePricingRule(id: number, payload: UpdatePricingRulePayload) {
    const { product_ids, fixed_date, days_of_week, validFrom, validTo, ...ruleData } = payload;

    // First, get the existing rule to check rule type
    const existingRule = await prisma.product_pricing_rule.findUnique({
      where: { id },
      include: {
        products: true,
        dates: true,
        weekdays: true,
      },
    });

    if (!existingRule) {
      throw new Error('Pricing rule was not found');
    }

    // Update the rule
    await prisma.product_pricing_rule.update({
      where: { id },
      data: {
        name: ruleData.name,
        description: ruleData.description,
        ruleType: ruleData.ruleType,
        price_card_id:
          ruleData.price_card_id !== undefined
            ? ruleData.price_card_id
              ? Number(ruleData.price_card_id)
              : null
            : undefined,
        business_unit_id:
          ruleData.business_unit_id !== undefined
            ? ruleData.business_unit_id
              ? Number(ruleData.business_unit_id)
              : null
            : undefined,
        validFrom: validFrom ? new Date(validFrom) : null,
        validTo: validTo ? new Date(validTo) : null,
        time_slot_range_id: ruleData.time_slot_range_id,
        sale_channel_id:
          ruleData.sale_channel_id !== undefined
            ? ruleData.sale_channel_id
              ? Number(ruleData.sale_channel_id)
              : null
            : undefined,
        priority: ruleData.priority,
        isStackable: ruleData.isStackable,
        isBlocking: ruleData.isBlocking,
      },
      include: {
        price_card: true,
        sale_channel: true,
        time_slot_range: true,
        products: {
          include: {
            product: true,
          },
        },
        dates: true,
        weekdays: true,
      },
    });

    // Update products (delete all and recreate)
    if (product_ids !== undefined) {
      await prisma.product_pricing_rule_product.deleteMany({
        where: { rule_id: id },
      });

      if (product_ids.length > 0) {
        await prisma.product_pricing_rule_product.createMany({
          data: product_ids.map(productId => ({
            rule_id: id,
            product_id: productId,
          })),
        });
      }
    }

    // Update dates (delete all and recreate)
    if (fixed_date !== undefined) {
      await prisma.product_pricing_rule_date.deleteMany({
        where: { pricingRuleId: id },
      });

      if (fixed_date) {
        await prisma.product_pricing_rule_date.create({
          data: {
            pricingRuleId: id,
            date: new Date(fixed_date),
          },
        });
      }
    }

    // Update weekdays (delete all and recreate)
    if (days_of_week !== undefined) {
      await prisma.product_pricing_rule_weekday.deleteMany({
        where: { pricingRuleId: id },
      });

      if (days_of_week.length > 0) {
        await prisma.product_pricing_rule_weekday.createMany({
          data: days_of_week.map(day => ({
            pricingRuleId: id,
            dayOfWeek: day as any,
          })),
        });
      }
    }

    // Fetch updated rule with all relations
    const updatedRule = await prisma.product_pricing_rule.findUnique({
      where: { id },
      include: {
        price_card: true,
        sale_channel: true,
        time_slot_range: true,
        products: {
          include: {
            product: true,
          },
        },
        dates: true,
        weekdays: true,
      },
    });

    // After updating the pricing rule, update existing schedules
    // This is done asynchronously to not block the response
    this.schedulerService
      .updateSchedulesForPricingRule(id)
      .then(result => {
        console.log(`Updated ${result.updatedCount} schedules for pricing rule ${id}`);
      })
      .catch(error => {
        console.error(`Error updating schedules for pricing rule ${id}:`, error);
      });

    // Get all product IDs that were affected (both old and new)
    const oldProductIds = existingRule.products.map(p => p.product_id);
    const newProductIds = product_ids || oldProductIds;
    const allAffectedProductIds = [...new Set([...oldProductIds, ...newProductIds])];

    // Reapply pricing rules for all affected products
    // to ensure the best rule is applied (considering priority)
    for (const productId of allAffectedProductIds) {
      this.schedulerService
        .reapplyPricingRulesForProduct(productId)
        .then(result => {
          console.log(
            `Reapplied pricing rules for product ${productId}: ${result.updatedCount} schedules updated`,
          );
        })
        .catch(error => {
          console.error(`Error reapplying pricing rules for product ${productId}:`, error);
        });
    }

    return {
      ...updatedRule,
      products: updatedRule!.products.map(p => p.product),
      dates: updatedRule!.dates.map(d => d.date),
      weekdays: updatedRule!.weekdays.map(w => w.dayOfWeek),
    };
  }

  async deletePricingRule(id: number) {
    // Get product IDs before deleting to reapply rules
    const rule = await prisma.product_pricing_rule.findUnique({
      where: { id },
      include: {
        products: true,
      },
    });

    if (!rule) {
      throw new Error('Pricing rule was not found');
    }

    const productIds = rule.products.map(p => p.product_id);

    // Soft delete
    await prisma.product_pricing_rule.update({
      where: { id },
      data: {
        is_deleted: true,
        is_active: false,
      },
    });

    // After deleting the pricing rule, reapply pricing rules for affected products
    // This will remove this rule from schedules and apply the next best rule
    for (const productId of productIds) {
      this.schedulerService
        .reapplyPricingRulesForProduct(productId)
        .then(result => {
          console.log(
            `Reapplied pricing rules for product ${productId} after rule deletion: ${result.updatedCount} schedules updated`,
          );
        })
        .catch(error => {
          console.error(
            `Error reapplying pricing rules for product ${productId} after rule deletion:`,
            error,
          );
        });
    }

    return { message: 'Pricing rule deleted successfully' };
  }
}
