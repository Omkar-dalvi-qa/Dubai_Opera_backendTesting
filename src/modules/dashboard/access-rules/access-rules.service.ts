import { prisma } from '../../../config/prisma';
import {
  GetAllAccessRulesParams,
  CreateAccessRulePayload,
  UpdateAccessRulePayload,
} from './access-rules.types';
import { getPaginationOptions } from '@/utils/pagination';
import { buildPrismaQuery } from '@/utils/queryBuilder';

export class AccessRuleService {
  async getAllAccessRules(params: GetAllAccessRulesParams) {
    const { page, limit, sort, is_all, filters } = params;
    const { skip, take } = getPaginationOptions({ page, limit, is_all }, 10);

    // Parse filters if present
    let parsedFilters: any = {};
    if (filters && typeof filters === 'string') {
      try {
        parsedFilters = JSON.parse(filters);
      } catch (e) {
        parsedFilters = {};
      }
    } else if (filters && typeof filters === 'object') {
      parsedFilters = filters;
    }

    // Extract product_id from filters if present (will be handled separately due to many-to-many relationship)
    const { product_id, ...otherFilters } = parsedFilters;

    const { where: queryWhere, orderBy } = buildPrismaQuery({
      query: { ...otherFilters, sort },
      searchFields: [], // access_rule doesn't have name/description fields
      filterFields: [
        { key: 'ruleType', field: 'ruleType', type: 'string' },
        { key: 'is_active', field: 'is_active', type: 'boolean' },
      ],
      sortFields: [
        { key: 'created_at', field: 'createdAt' },
        { key: 'updated_at', field: 'updatedAt' },
        { key: 'priority', field: 'priority' },
      ],
      defaultSort: { key: 'created_at', sortOrder: 'desc' },
      modelWhereType: prisma.access_rule as any,
    });

    if (is_all === true) {
      queryWhere.AND.push({ is_active: true });
    }

    const where: any = {
      ...queryWhere,
      is_deleted: false, // Only show non-deleted records by default
      // Handle product_id filter through the many-to-many relationship
      ...(product_id ? {
        accessRuleProducts: {
          some: {
            product_id: typeof product_id === 'string' ? Number(product_id) : Number(product_id),
          },
        },
      } : {}),
    };

    const selectFields = {
      id: true,
      ruleType: true,
      validFrom: true,
      validTo: true,
      validDaysFromIssue: true,
      time_slot_range_id: true,
      time_slot_range: {
        select: {
          id: true,
          start_time: true,
          end_time: true,
        },
      },
      maxDailyUses: true,
      maxTotalUses: true,
      maxHourlyUses: true,
      priority: true,
      isBlockingRule: true,
      isStackable: true,
      is_active: true,
      is_deleted: true,
      createdAt: true,
      updatedAt: true,
      accessRuleProducts: {
        select: {
          product: {
            select: {
              id: true,
              name: true,
            },
          },
        },
      },
      dateRules: {
        select: {
          id: true,
          date: true,
          maxDailyUsesOverride: true,
          isBlocked: true,
        },
      },
    };

    // Fetch products for filter dropdown
    let products: Array<{ id: number; name: string }> = [];
    if (parsedFilters.product_id) {
      // If a product is selected, we can show it in the filter
      const product = await prisma.product.findFirst({
        where: {
          id: typeof parsedFilters.product_id === 'string' 
            ? Number(parsedFilters.product_id) 
            : Number(parsedFilters.product_id),
          is_deleted: false,
        },
        select: { id: true, name: true },
      });
      if (product) {
        products = [product];
      }
    }

    const [accessRules, total] = await Promise.all([
      (prisma as any).access_rule.findMany({
        skip,
        take,
        where,
        orderBy,
        select: selectFields,
      }),
      (prisma as any).access_rule.count({ where }),
    ]);

    const transformedRules = accessRules.map((rule: any) => ({
      id: String(rule.id),
      ruleType: rule.ruleType,
      validFrom: rule.validFrom,
      validTo: rule.validTo,
      validDaysFromIssue: rule.validDaysFromIssue,
      time_slot_range_id: rule.time_slot_range_id,
      time_slot_range: rule.time_slot_range,
      maxDailyUses: rule.maxDailyUses,
      maxTotalUses: rule.maxTotalUses,
      maxHourlyUses: rule.maxHourlyUses,
      priority: rule.priority,
      isBlockingRule: rule.isBlockingRule,
      isStackable: rule.isStackable,
      is_active: rule.is_active,
      is_deleted: rule.is_deleted,
      products: rule.accessRuleProducts
        .map((p: any) => p.product?.name || '')
        .filter(Boolean),
      dateRules: rule.dateRules.map((d: any) => ({
        date: d.date,
        maxDailyUsesOverride: d.maxDailyUsesOverride,
        isBlocked: d.isBlocked,
      })),
      createdAt: rule.createdAt,
      updatedAt: rule.updatedAt,
    }));

    const dataToSend = {
      pageHeader: {
        title: 'Access Rules',
        key: 'access_rules',
        is_all_records: false,
        showSearch: false, // No search fields available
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
          {
            key: 'ruleType',
            label: 'Rule Type',
            type: 'string',
            options: [
              { label: 'Fixed Date', value: 'FIXED_DATE' },
              { label: 'Date Range', value: 'DATE_RANGE' },
              { label: 'Relative Days', value: 'RELATIVE_DAYS' },
              { label: 'Time Range', value: 'TIME_RANGE' },
              { label: 'Usage Limit', value: 'USAGE_LIMIT' },
            ],
          },
          ...(products && products.length > 0 ? [{
            key: 'product_id',
            label: 'Product',
            type: 'string' as const,
            options: products.map(p => ({
              label: p.name,
              value: String(p.id),
            })),
          }] : []),
        ],
      },
      tableHeader: [
        { key: 'id', title: 'ID', type: 'text', width: 80, sortable: true },
        { key: 'ruleType', title: 'Rule Type', type: 'text', width: 150, sortable: true },
        { key: 'priority', title: 'Priority', type: 'number', width: 100, sortable: true },
        { key: 'validFrom', title: 'Valid From', type: 'date', width: 150, sortable: false },
        { key: 'validTo', title: 'Valid To', type: 'date', width: 150, sortable: false },
        { key: 'products', title: 'Products', type: 'badge', width: 200, sortable: false },
        { key: 'isBlockingRule', title: 'Blocking', type: 'boolean', width: 100, sortable: true },
        { key: 'isStackable', title: 'Stackable', type: 'boolean', width: 100, sortable: true },
        { key: 'is_active', title: 'Status', type: 'boolean', width: 100, sortable: true },
      ],
      data: transformedRules,
    };

    return {
      accessRules: dataToSend,
      total,
    };
  }

  async getAccessRuleById(id: number) {
    const rule = await (prisma as any).access_rule.findFirst({
      where: {
        id,
        is_deleted: false,
      },
      select: {
        id: true,
        ruleType: true,
        validFrom: true,
        validTo: true,
        validDaysFromIssue: true,
        time_slot_range_id: true,
        time_slot_range: {
          select: {
            id: true,
            start_time: true,
            end_time: true,
          },
        },
        maxDailyUses: true,
        maxTotalUses: true,
        maxHourlyUses: true,
        priority: true,
        isBlockingRule: true,
        isStackable: true,
        is_active: true,
        is_deleted: true,
        createdAt: true,
        updatedAt: true,
        accessRuleProducts: {
          select: {
            product: {
              select: {
                id: true,
                name: true,
              },
            },
          },
        },
        dateRules: {
          select: {
            id: true,
            date: true,
            maxDailyUsesOverride: true,
            isBlocked: true,
          },
        },
      },
    });

    if (!rule) {
      throw new Error('Access rule was not found');
    }

    return {
      ...rule,
      products: rule.accessRuleProducts.map((p: any) => p.product),
      dateRules: rule.dateRules,
    };
  }

  async createAccessRule(payload: CreateAccessRulePayload) {
    const { product_ids, fixed_date, validFrom, validTo, ...ruleData } = payload;

    // Create the access rule
    const rule = await (prisma as any).access_rule.create({
      data: {
        ruleType: ruleData.ruleType,
        validFrom: validFrom ? new Date(validFrom) : null,
        validTo: validTo ? new Date(validTo) : null,
        validDaysFromIssue: ruleData.validDaysFromIssue,
        time_slot_range_id: ruleData.time_slot_range_id,
        maxDailyUses: ruleData.maxDailyUses,
        maxTotalUses: ruleData.maxTotalUses,
        maxHourlyUses: ruleData.maxHourlyUses,
        priority: ruleData.priority || 0,
        isBlockingRule: ruleData.isBlockingRule || false,
        isStackable: ruleData.isStackable || false,
        is_active: ruleData.is_active !== undefined ? ruleData.is_active : true,
        is_deleted: false,
        // Create associated products
        accessRuleProducts:
          product_ids && product_ids.length > 0
            ? {
                create: product_ids.map(productId => ({
                  product_id: productId,
                })),
              }
            : undefined,
        // Create fixed date override if rule type is FIXED_DATE and fixed_date is provided
        dateRules:
          ruleData.ruleType === 'FIXED_DATE' && fixed_date
            ? {
                create: {
                  date: new Date(fixed_date),
                  isBlocked: false,
                },
              }
            : undefined,
      },
      include: {
        time_slot_range: true,
        accessRuleProducts: {
          include: {
            product: true,
          },
        },
        dateRules: true,
      },
    });

    return {
      ...rule,
      products: rule.accessRuleProducts.map((p: any) => p.product),
      dateRules: rule.dateRules,
    };
  }

  async updateAccessRule(id: number, payload: UpdateAccessRulePayload) {
    const { product_ids, fixed_date, validFrom, validTo, ...ruleData } = payload;

    // First, get the existing rule
    const existingRule = await (prisma as any).access_rule.findUnique({
      where: { id },
      include: {
        accessRuleProducts: true,
        dateRules: true,
      },
    });

    if (!existingRule) {
      throw new Error('Access rule was not found');
    }

    // Update the rule
    await (prisma as any).access_rule.update({
      where: { id },
      data: {
        ruleType: ruleData.ruleType,
        validFrom: validFrom !== undefined ? (validFrom ? new Date(validFrom) : null) : undefined,
        validTo: validTo !== undefined ? (validTo ? new Date(validTo) : null) : undefined,
        validDaysFromIssue: ruleData.validDaysFromIssue,
        time_slot_range_id: ruleData.time_slot_range_id,
        maxDailyUses: ruleData.maxDailyUses,
        maxTotalUses: ruleData.maxTotalUses,
        maxHourlyUses: ruleData.maxHourlyUses,
        priority: ruleData.priority,
        isBlockingRule: ruleData.isBlockingRule,
        isStackable: ruleData.isStackable,
        is_active: ruleData.is_active !== undefined ? ruleData.is_active : undefined,
      },
    });

    // Update products (delete all and recreate)
    if (product_ids !== undefined) {
      await (prisma as any).access_rule_product.deleteMany({
        where: { access_rule_id: id },
      });

      if (product_ids.length > 0) {
        await (prisma as any).access_rule_product.createMany({
          data: product_ids.map(productId => ({
            access_rule_id: id,
            product_id: productId,
          })),
        });
      }
    }

    // Update fixed date (delete all and recreate)
    if (fixed_date !== undefined && ruleData.ruleType === 'FIXED_DATE') {
      await prisma.product_access_date_override.deleteMany({
        where: { accessRuleId: id },
      });

      if (fixed_date) {
        await prisma.product_access_date_override.create({
          data: {
            accessRuleId: id,
            date: new Date(fixed_date),
            isBlocked: false,
          },
        });
      }
    }

    // Fetch updated rule with all relations
    const updatedRule = await (prisma as any).access_rule.findUnique({
      where: { id },
      include: {
        time_slot_range: true,
        accessRuleProducts: {
          include: {
            product: true,
          },
        },
        dateRules: true,
      },
    });

    return {
      ...updatedRule,
      products: updatedRule!.accessRuleProducts.map((p: any) => p.product),
      dateRules: updatedRule!.dateRules,
    };
  }

  async deleteAccessRule(id: number) {
    const rule = await (prisma as any).access_rule.findUnique({
      where: { id },
      include: {
        accessRuleProducts: true,
        dateRules: true,
        redemptions: true,
      },
    });

    if (!rule) {
      throw new Error('Access rule was not found');
    }

    // Check if rule has any redemptions
    if (rule.redemptions.length > 0) {
      throw new Error('This access rule cannot be deleted because it has redemptions. Please remove redemptions first.');
    }

    // Soft delete the rule
    await (prisma as any).access_rule.update({
      where: { id },
      data: {
        is_deleted: true,
        is_active: false,
      },
    });

    return { message: 'Access rule deleted successfully' };
  }
}

