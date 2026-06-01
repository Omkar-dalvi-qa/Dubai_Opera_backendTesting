import type { Prisma, VoucherType, VoucherValueType } from '@prisma/client';
import { product_type } from '@prisma/client';
import { prisma } from '@/config/prisma';
import { ProductService as ProductDetService } from '../products/product-det.services';
import {
  CreateVoucherPromotionPayload,
  UpdateVoucherPromotionPayload,
  GetAllVoucherPromotionsParams,
  ValidatePriceCardApplicabilityPayload,
  CreateVoucherPromotionPayloadForDet,
  VoucherScheduleUsageRule,
  EventScheduleOption,
} from './voucher-promotion.types';
import {
  combineDateAndTime,
  wallClockToDateTime,
  mapDate,
  mapApplicabilityRules,
  mapUsageLimitsToVoucherScalars,
  mapSponsors,
  normalizeBlackoutDates,
  normalizeVoucherType,
  normalizeVoucherValueType,
  normalizeBogoType,
  computeVoucherValueDecimal,
  parseValidDays,
  toDecimalOrNull,
  normalizeVoucherProductType,
} from './voucher-promotion.mapper';
import { getPaginationOptions } from '@/utils/pagination';
import { buildPrismaQuery } from '@/utils/queryBuilder';
import { AuthenticatedRequest } from '@/middleware/authmiddleware';
import { isOrganizationUser } from '@/utils/commonFunctions';

const productDetService = new ProductDetService();

function resolvePayloadVoucherType(payload: { voucher_type?: string; type?: string }): string {
  return String(payload.voucher_type || payload.type || '').trim();
}

function toPrismaVoucherType(raw: string): VoucherType {
  return normalizeVoucherType(raw);
}

export class VoucherPromotionService {
  async getValidVouchersForProduct(
    organizationId: number,
    productId: number,
    sale_channel_ids: number[],
    ticket_class_id: number,
  ): Promise<Array<{ id: number; name: string; code: string }>> {
    if (sale_channel_ids.length === 0) {
      return [];
    }

    console.log('ticket_class_id===>', ticket_class_id);
    console.log('sale_channel_ids===>', sale_channel_ids);

    // const classRecord = await prisma.det_event_category.findFirst({
    //   where:{
    //     det_category_id: ticket_class_id,
    //     is_deleted: false,
    //     is_active: true,
    //   },
    //   select: {
    //     ticket_class_id: true,
    //   }
    // })

    // console.log("classRecord===>", JSON.stringify(classRecord,null,2));

    // if (!classRecord) {
    //   return [];
    // }

    const vouchers = await prisma.voucher.findMany({
      where: {
        is_deleted: false,
        is_active: true,
        voucher_status: 'ACTIVE',
        voucherApplicabilities: {
          some: {
            organization_id: organizationId,
            AND: [
              { OR: [{ product_id: null }, { product_id: productId }] },
              { OR: [{ ticket_class_id: null }, { ticket_class_id: ticket_class_id }] },
              ...(sale_channel_ids.length > 0
                ? [
                    {
                      OR: [
                        { sale_channel_id: null },
                        { sale_channel_id: { in: sale_channel_ids } },
                      ],
                    },
                  ]
                : []),
            ],
          },
        },
      },
      select: {
        id: true,
        name: true,
        code: true,
      },
      orderBy: [{ name: 'asc' }],
    });
    return vouchers;
  }

  async getAllVoucherPromotions(
    params: GetAllVoucherPromotionsParams,
    user: AuthenticatedRequest['user'],
  ) {
    const { organization } = user.data_scope;
    const { skip, take } = getPaginationOptions(params, 10);

    const { where: queryWhere, orderBy } = buildPrismaQuery({
      query: params,
      searchFields: [{ field: 'name' }, { field: 'code' }, { field: 'description' }],
      filterFields: [
        { key: 'voucher_status', field: 'voucher_status', type: 'string' },
        { key: 'voucher_type', field: 'voucher_type', type: 'string' },
      ],
      sortFields: [
        { key: 'id', field: 'id' },
        { key: 'name', field: 'name' },
        { key: 'code', field: 'code' },
        { key: 'created_at', field: 'created_at' },
        { key: 'updated_at', field: 'updated_at' },
        { key: 'valid_from', field: 'valid_from' },
        { key: 'valid_until', field: 'valid_until' },
        { key: 'is_active', field: 'is_active' },
        { key: 'business_unit_id', field: 'business_unit_id' },
      ],
      defaultSort: { key: 'created_at', sortOrder: 'desc' },
      modelWhereType: prisma.voucher,
    });

    if (params.is_all === true) {
      queryWhere.AND.push({ is_active: true });
    }

    const where: Prisma.voucherWhereInput = {
      ...queryWhere,
      is_deleted: false,
      ...(isOrganizationUser(user.data_scope)
        ? {
            voucherApplicabilities: {
              some: {
                organization_id: organization,
              },
            },
          }
        : {}),
    };

    const selectFields = params.is_limited
      ? {
          id: true,
          code: true,
          name: true,
          voucher_type: true,
          voucher_status: true,
          is_price_card_based: true,
          created_at: true,
        }
      : {
          id: true,
          code: true,
          name: true,
          description: true,
          voucher_type: true,
          voucher_status: true,
          business_unit_id: true,
          valid_from: true,
          valid_until: true,
          is_price_card_based: true,
          created_at: true,
          updated_at: true,
        };

    const [vouchers, total] = await Promise.all([
      prisma.voucher.findMany({
        skip,
        take,
        where,
        orderBy,
        select: selectFields,
      }),
      prisma.voucher.count({ where }),
    ]);

    const dataToSend = {
      pageHeader: {
        title: 'Voucher Promotions',
        key: 'voucherPromotions',
        showSearch: true,
        showAdd: true,
        addType: 'page',
        showDateRangeFilter: false,
        filterBy: [
          {
            key: 'voucher_status',
            label: 'Status',
            type: 'select',
            options: [
              { label: 'Draft', value: 'DRAFT' },
              { label: 'Active', value: 'ACTIVE' },
              { label: 'Inactive', value: 'INACTIVE' },
              { label: 'Suspended', value: 'SUSPENDED' },
              { label: 'Expired', value: 'EXPIRED' },
            ],
          },
          {
            key: 'voucher_type',
            label: 'Type',
            type: 'select',
            options: [
              { label: 'Amount', value: 'AMOUNT' },
              { label: 'Buy X Get Y', value: 'BXGY' },
              { label: 'Bank offer', value: 'BANK_OFFER' },
            ],
          },
        ],
      },
      tableHeader: [
        {
          key: 'code',
          title: 'Voucher Code',
          type: 'text',
          width: 150,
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
          key: 'voucher_type',
          title: 'Type',
          type: 'text',
          width: 150,
          sortable: false,
        },
        {
          key: 'voucher_status',
          title: 'Status',
          type: 'badge',
          width: 120,
          sortable: false,
        },
        {
          key: 'valid_from',
          title: 'Valid From',
          type: 'date',
          width: 150,
          sortable: true,
        },
        {
          key: 'valid_until',
          title: 'Valid Until',
          type: 'date',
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
      data: vouchers,
    };

    return { vouchers: dataToSend, total };
  }

  async getVoucherPromotionById(id: number, _organizationId: number) {
    const voucher = await prisma.voucher.findFirst({
      where: {
        id,
        is_deleted: false,
      },
      include: {
        businessUnit: {
          select: {
            id: true,
            name: true,
          },
        },
        voucherApplicabilities: {
          include: {
            product: {
              select: {
                id: true,
                name: true,
                sku: true,
              },
            },
            ticket_type: {
              select: {
                id: true,
                name: true,
              },
            },
            ticket_class: {
              select: {
                id: true,
                name: true,
              },
            },
            sale_channel_type: {
              select: {
                id: true,
                name: true,
              },
            },
            business_unit: {
              select: {
                id: true,
                name: true,
              },
            },
            price_card: {
              select: {
                id: true,
                name: true,
                description: true,
                business_unit_id: true,
              },
            },
          },
        },
        voucherSponsors: true,
        voucherNotifications: true,
        voucherBankOffers: {
          include: {
            bank: {
              select: {
                id: true,
                name: true,
                code: true,
              },
            },
            card_networks: {
              select: {
                card_network_id: true,
              },
            },
            bin_ranges: {
              select: {
                bin_range_id: true,
              },
            },
          },
        },
        voucherScheduleUsages: {
          where: { is_deleted: false },
          select: {
            product_id: true,
            schedule_id: true,
            max_redemptions: true,
          },
        },
      },
    });

    if (!voucher) {
      throw new Error('Voucher promotion was not found');
    }

    const valueType = voucher.value_type;
    const valueStr = voucher.value?.toString() ?? null;

    const applicabilityProductIds = voucher.voucherApplicabilities
      .map(app => app.product_id)
      .filter((pid): pid is number => pid != null && pid > 0);

    let product_ids = applicabilityProductIds;
    if (voucher.product_type === product_type.EVENT) {
      const linkedEventProductIds = await productDetService.getVoucherLinkedEventProductIds(id);
      product_ids = Array.from(
        new Set([...applicabilityProductIds, ...linkedEventProductIds]),
      ).sort((a, b) => a - b);
    }

    const transformedVoucher = {
      ...voucher,
      start_date: voucher.valid_from.toISOString().split('T')[0],
      start_time: `${String(voucher.valid_from.getHours()).padStart(2, '0')}:${String(
        voucher.valid_from.getMinutes(),
      ).padStart(2, '0')}:${String(voucher.valid_from.getSeconds()).padStart(2, '0')}`,
      end_date: voucher.valid_until.toISOString().split('T')[0],
      end_time: `${String(voucher.valid_until.getHours()).padStart(2, '0')}:${String(
        voucher.valid_until.getMinutes(),
      ).padStart(2, '0')}:${String(voucher.valid_until.getSeconds()).padStart(2, '0')}`,
      valid_days: voucher.valid_days ?? [],
      blackout_dates: voucher.blackout_dates ?? [],
      value_type: valueType,
      value: valueStr,
      discount_amount: valueType === 'FIXED_AMOUNT' ? valueStr : null,
      percent: valueType === 'PERCENTAGE' ? valueStr : null,
      min_transaction_amount: voucher.min_transaction_amount?.toString() ?? null,
      min_cart_items: voucher.min_cart_items ?? null,
      max_discount_amount: voucher.max_discount_amount?.toString() ?? null,
      buy_quantity: voucher.buy_quantity ?? null,
      get_quantity: voucher.get_quantity ?? null,
      bxgy_type: voucher.bxgy_type ?? null,
      usage_limits: {
        max_redemptions: voucher.max_redemptions,
        max_transactions: voucher.max_transactions,
        max_redemptions_per_day: voucher.max_redemptions_per_day,
        max_redemptions_per_week: voucher.max_redemptions_per_week,
        max_redemptions_per_month: voucher.max_redemptions_per_month,
        max_redemptions_per_year: voucher.max_redemptions_per_year,
        max_redemptions_per_user: voucher.max_redemptions_per_user,
        min_tickets_per_redemption: voucher.min_cart_items,
      },
      applicability: this.transformApplicability(voucher.voucherApplicabilities),
      sponsors: voucher.voucherSponsors || [],
      notifications: voucher.voucherNotifications[0] || null,
      bank_offers: voucher.voucherBankOffers.map(vbo => ({
        bank_id: vbo.bank_id,
        card_networks: vbo.card_networks?.map(cn => cn.card_network_id) || [],
        bin_range_ids: vbo.bin_ranges?.map(br => br.bin_range_id) || [],
      })),
      product_type: voucher.product_type,
      product_ids,
      schedule_usage: voucher.voucherScheduleUsages.map(row => ({
        product_id: row.product_id,
        schedule_id: row.schedule_id,
        max_redemptions: row.max_redemptions,
      })),
    };

    return transformedVoucher;
  }

  async getEventScheduleOptionsForProducts(productIds: number[]): Promise<EventScheduleOption[]> {
    const ids = productIds.map(id => Number(id)).filter(id => Number.isFinite(id) && id > 0);
    if (ids.length === 0) return [];

    const rows = await prisma.schedule.findMany({
      where: {
        product_id: { in: ids },
        is_deleted: false,
      },
      select: {
        id: true,
        name: true,
        start_datetime: true,
        end_datetime: true,
        product_id: true,
        product: {
          select: {
            id: true,
            name: true,
            product_type: true,
          },
        },
      },
      orderBy: [{ product_id: 'asc' }, { start_datetime: 'asc' }],
    });

    return rows
      .filter(row => row.product && row.product.product_type === product_type.EVENT)
      .map(row => ({
        product_id: row.product_id,
        product_name: row.product?.name ?? `Event #${row.product_id}`,
        schedule_id: row.id,
        schedule_name: row.name,
        start_datetime: row.start_datetime?.toISOString() ?? null,
        end_datetime: row.end_datetime?.toISOString() ?? null,
      }));
  }

  private async syncVoucherScheduleUsage(
    tx: Prisma.TransactionClient,
    voucherId: number,
    rows: VoucherScheduleUsageRule[] | undefined,
  ): Promise<void> {
    if (rows === undefined) return;

    await tx.voucher_schedule_usage.updateMany({
      where: { voucher_id: voucherId },
      data: { is_deleted: true, is_active: false },
    });

    for (const row of rows) {
      const productId = Number(row.product_id);
      const scheduleId = Number(row.schedule_id);
      if (!Number.isFinite(productId) || productId <= 0) continue;
      if (!Number.isFinite(scheduleId) || scheduleId <= 0) continue;

      const maxRedemptions =
        row.max_redemptions != null && Number.isFinite(Number(row.max_redemptions))
          ? Number(row.max_redemptions)
          : null;

      const existing = await tx.voucher_schedule_usage.findFirst({
        where: { voucher_id: voucherId, schedule_id: scheduleId },
      });

      if (existing) {
        await tx.voucher_schedule_usage.update({
          where: { id: existing.id },
          data: {
            product_id: productId,
            max_redemptions: maxRedemptions,
            is_deleted: false,
            is_active: true,
          },
        });
      } else {
        await tx.voucher_schedule_usage.create({
          data: {
            voucher_id: voucherId,
            product_id: productId,
            schedule_id: scheduleId,
            max_redemptions: maxRedemptions,
          },
        });
      }
    }
  }

  private buildApplicabilityForCreate(
    payload: CreateVoucherPromotionPayload,
    organizationId: number,
  ) {
    const productType = normalizeVoucherProductType(payload.product_type);
    let rules = payload.applicability ?? [];

    if (
      productType === 'EVENT' &&
      Array.isArray(payload.product_ids) &&
      payload.product_ids.length > 0 &&
      !rules.some(rule => rule.product_id != null && Number(rule.product_id) > 0)
    ) {
      rules = payload.product_ids
        .map(id => Number(id))
        .filter(id => Number.isFinite(id) && id > 0)
        .map(product_id => ({
          business_unit_id: payload.business_unit_id ?? null,
          product_id,
          ticket_type_id: null,
          ticket_class_id: null,
          sale_channel_id: null,
          price_card_id: null,
        }));
    }

    return mapApplicabilityRules(rules, organizationId);
  }

  private transformApplicability(
    applicabilities: Array<{
      business_unit_id: number | null;
      sale_channel_id: number | null;
      product_id: number | null;
      ticket_type_id: number | null;
      ticket_class_id: number | null;
      price_card_id: number | null;
      price_card?: {
        id: number;
        name: string;
        description: string | null;
        business_unit_id: number;
      } | null;
    }>,
  ) {
    return applicabilities.map(app => ({
      business_unit_id: app.business_unit_id,
      sale_channel_id: app.sale_channel_id,
      product_id: app.product_id,
      ticket_type_id: app.ticket_type_id,
      ticket_class_id: app.ticket_class_id,
      price_card_id: app.price_card_id ?? null,
      price_card: app.price_card ?? null,
    }));
  }

  private assertBankOffersForType(
    voucherType: VoucherType,
    bank_offers: CreateVoucherPromotionPayload['bank_offers'],
  ) {
    if (voucherType === 'BANK_OFFER') {
      if (!bank_offers?.length) {
        throw new Error('Bank offers are required when voucher type is BANK_OFFER');
      }
    } else if (bank_offers?.length) {
      throw new Error('Bank offers can only be provided when voucher type is BANK_OFFER');
    }
  }

  private async validateBankOffers(
    bank_offers: NonNullable<CreateVoucherPromotionPayload['bank_offers']>,
  ) {
    for (const offer of bank_offers) {
      const bank = await prisma.bank.findFirst({
        where: {
          id: offer.bank_id,
          is_deleted: false,
        },
      });
      if (!bank) {
        throw new Error('Bank was not found');
      }
      if (offer.card_networks?.length) {
        const bankCardNetworks = await prisma.bank_card_networks.findMany({
          where: {
            bank_id: offer.bank_id,
            card_network_id: { in: offer.card_networks },
          },
        });
        if (bankCardNetworks.length !== offer.card_networks.length) {
          throw new Error('One or more card networks are not associated with this bank');
        }
      }
      if (offer.bin_range_ids?.length) {
        const binRanges = await prisma.bank_bin_ranges.findMany({
          where: {
            id: { in: offer.bin_range_ids },
            bank_id: offer.bank_id,
            is_deleted: false,
          },
        });
        if (binRanges.length !== offer.bin_range_ids.length) {
          throw new Error('One or more BIN ranges are not associated with this bank');
        }
      }
    }
  }

  private async validatePriceCardForOrganization(price_card_id: number, organizationId: number) {
    const priceCard = await prisma.price_card.findFirst({
      where: {
        id: price_card_id,
        is_deleted: false,
        business_unit: {
          organization_id: organizationId,
          is_deleted: false,
        },
      },
      select: { id: true },
    });
    if (!priceCard) {
      throw new Error('Price card was not found');
    }
  }

  /**
   * When `is_price_card_based` is true, every rule must have a `price_card_id`.
   * When false, optional `price_card_id` values are still validated if present.
   */
  private async validateApplicabilityPriceCards(
    isPriceCardBased: boolean,
    rules: Array<{ price_card_id: number | null }>,
    organizationId: number,
  ) {
    if (isPriceCardBased) {
      if (!rules.length) {
        throw new Error(
          'At least one applicability rule is required when is_price_card_based is true',
        );
      }
      for (let i = 0; i < rules.length; i++) {
        const id = rules[i]?.price_card_id;
        if (id == null) {
          throw new Error(
            `Each applicability rule requires price_card_id when is_price_card_based is true (missing at index ${i})`,
          );
        }
        await this.validatePriceCardForOrganization(id, organizationId);
      }
      return;
    }
    for (const r of rules) {
      if (r.price_card_id != null) {
        await this.validatePriceCardForOrganization(r.price_card_id, organizationId);
      }
    }
  }

  /**
   * Ensures a price card belongs to the org and covers the requested ticket classes (and types
   * when `price_on_class` is false). When `price_on_class` is true, no ticket types may be sent.
   */
  async validatePriceCardApplicability(
    organizationId: number,
    input: ValidatePriceCardApplicabilityPayload,
  ): Promise<void> {
    const price_card_id = Number(input.price_card_id);
    const ticket_class_ids = (input.ticket_class_ids || []).map(Number).filter(n => n > 0);
    const ticket_type_ids = (input.ticket_type_ids || []).map(Number).filter(n => n > 0);

    if (!ticket_class_ids.length) {
      throw new Error('At least one ticket class is required');
    }

    await this.validatePriceCardForOrganization(price_card_id, organizationId);

    const priceCard = await prisma.price_card.findFirst({
      where: {
        id: price_card_id,
        is_deleted: false,
        business_unit: {
          organization_id: organizationId,
          is_deleted: false,
        },
      },
      select: {
        id: true,
        price_on_class: true,
        priceCardClasses: {
          select: {
            ticket_class_id: true,
            price: true,
            priceCardTicketTypes: {
              select: { ticket_type_id: true },
            },
          },
        },
      },
    });

    if (!priceCard) {
      throw new Error('Price card was not found');
    }

    const priceOnClass = priceCard.price_on_class !== false;

    const classIdToAllowedTypes = new Map<number, Set<number | null>>();
    for (const pcc of priceCard.priceCardClasses) {
      const typeSet = new Set<number | null>();
      if (priceOnClass) {
        // Class-priced card: applicability is by class; ticket types are not stored on the card.
        classIdToAllowedTypes.set(pcc.ticket_class_id, typeSet);
        continue;
      }
      for (const pct of pcc.priceCardTicketTypes) {
        typeSet.add(pct.ticket_type_id);
      }
      classIdToAllowedTypes.set(pcc.ticket_class_id, typeSet);
    }

    for (const cid of ticket_class_ids) {
      if (!classIdToAllowedTypes.has(cid)) {
        throw new Error(
          `Ticket class ${cid} is not configured on this price card. Choose classes that exist on the card.`,
        );
      }
      if (priceOnClass) {
        const row = priceCard.priceCardClasses.find(p => p.ticket_class_id === cid);
        if (!row || row.price == null) {
          throw new Error(
            `Ticket class ${cid} has no class-level price on this price card. Configure class prices on the card first.`,
          );
        }
      }
    }

    const uniqueTypeIds = [...new Set(ticket_type_ids)];

    if (priceOnClass) {
      if (uniqueTypeIds.length > 0) {
        throw new Error(
          'This price card prices by ticket class only; remove ticket type selections for applicability.',
        );
      }
      return;
    }

    if (uniqueTypeIds.length === 0) {
      return;
    }

    for (const classId of ticket_class_ids) {
      const allowed = classIdToAllowedTypes.get(classId);
      if (!allowed) {
        continue;
      }
      for (const typeId of uniqueTypeIds) {
        const explicit = allowed.has(typeId);
        const wildcard = allowed.has(null);
        if (!explicit && !wildcard) {
          throw new Error(
            `Ticket type ${typeId} is not priced for ticket class ${classId} on this price card.`,
          );
        }
      }
    }
  }

  async createVoucherPromotion(organizationId: number, payload: CreateVoucherPromotionPayload) {
    const {
      code,
      name,
      description,
      voucher_status,
      start_date,
      start_time,
      end_date,
      end_time,
      valid_days,
      blackout_dates,
      // applicability,
      usage_limits,
      sponsors,
      notifications,
      bank_offers,
      business_unit_id,
      product_type,
      min_transaction_amount,
      min_cart_items,
      max_discount_amount,
      buy_quantity,
      get_quantity,
      bxgy_type,
      value,
      discount_amount,
      percent,
      is_price_card_based,
      schedule_usage,
    } = payload;

    const rawVt = resolvePayloadVoucherType(payload);
    const voucher_type = toPrismaVoucherType(rawVt);

    this.assertBankOffersForType(voucher_type, bank_offers);
    if (voucher_type === 'BANK_OFFER' && bank_offers) {
      await this.validateBankOffers(bank_offers);
    }

    const existingByCode = await prisma.voucher.findFirst({
      where: { code, is_deleted: false },
    });
    if (existingByCode) {
      throw new Error(
        existingByCode.is_deleted
          ? 'This voucher code is already in use (including by a deleted voucher). Choose another code.'
          : 'A voucher with this code already exists',
      );
    }

    const flagPriceCardBased = is_price_card_based ?? false;
    const normalizedBxgy =
      voucher_type === 'BXGY' ? normalizeBogoType(bxgy_type as string | null) : null;
    const needsAmountDiscount =
      !flagPriceCardBased &&
      (voucher_type === 'AMOUNT' ||
        voucher_type === 'BANK_OFFER' ||
        (voucher_type === 'BXGY' && normalizedBxgy === 'AMOUNT'));

    let value_type: VoucherValueType | null = needsAmountDiscount
      ? normalizeVoucherValueType('AMOUNT', payload.value_type as string | null | undefined)
      : null;

    if (needsAmountDiscount) {
      const rawVal = String(payload.value_type || '').toUpperCase();
      if (rawVal === 'PERCENTAGE' || rawVt === 'PERCENTAGE') {
        value_type = 'PERCENTAGE';
      } else if (rawVal === 'FIXED_AMOUNT' || rawVt === 'FIXED_AMOUNT') {
        value_type = 'FIXED_AMOUNT';
      } else if (!value_type && (percent != null || rawVt === 'PERCENTAGE')) {
        value_type = 'PERCENTAGE';
      } else if (!value_type) {
        value_type = 'FIXED_AMOUNT';
      }
    }

    if (needsAmountDiscount && !value_type) {
      throw new Error('value_type (FIXED_AMOUNT or PERCENTAGE) is required for this voucher');
    }

    const prismaValue = computeVoucherValueDecimal({
      voucherType: 'AMOUNT',
      valueType: value_type,
      value,
      discount_amount,
      percent,
    });
    if (needsAmountDiscount && prismaValue === null) {
      throw new Error('A discount value is required (value, discount_amount, or percent)');
    }

    if (voucher_type === 'BXGY') {
      if (!buy_quantity) {
        throw new Error('buy_quantity is required for BXGY vouchers');
      }
      if (normalizedBxgy === 'QUANTITY' && !get_quantity) {
        throw new Error('get_quantity is required for quantity-based BXGY vouchers');
      }
    }

    const valid_from = combineDateAndTime(start_date, start_time);
    const valid_until = combineDateAndTime(end_date, end_time);
    const time_start = wallClockToDateTime(start_time ?? null);
    const time_end = wallClockToDateTime(end_time ?? null);

    const normalizedProductType = normalizeVoucherProductType(product_type);
    const mappedApplicability = this.buildApplicabilityForCreate(payload, organizationId);
    await this.validateApplicabilityPriceCards(
      flagPriceCardBased,
      mappedApplicability,
      organizationId,
    );
    const usageScalars = mapUsageLimitsToVoucherScalars(usage_limits);

    const voucher = await prisma.$transaction(async tx => {
      const newVoucher = await tx.voucher.create({
        data: {
          code,
          name,
          product_type: normalizedProductType,
          business_unit_id: business_unit_id ?? null,
          description: description || null,
          voucher_type,
          voucher_status: voucher_status || 'DRAFT',
          is_price_card_based: flagPriceCardBased,
          valid_from,
          valid_until,
          time_start,
          time_end,
          valid_days: parseValidDays(valid_days),
          blackout_dates: normalizeBlackoutDates(blackout_dates),
          value_type: needsAmountDiscount ? value_type : null,
          value: needsAmountDiscount ? prismaValue : null,
          min_transaction_amount: toDecimalOrNull(min_transaction_amount ?? null),
          min_cart_items:
            min_cart_items !== undefined && min_cart_items !== null
              ? min_cart_items
              : usageScalars.min_cart_items,
          max_discount_amount: toDecimalOrNull(max_discount_amount ?? null),
          buy_quantity: voucher_type === 'BXGY' ? (buy_quantity ?? null) : null,
          get_quantity: voucher_type === 'BXGY' ? (get_quantity ?? null) : null,
          bxgy_type: voucher_type === 'BXGY' ? normalizeBogoType(bxgy_type as string | null) : null,
          ...{
            max_redemptions: usageScalars.max_redemptions,
            max_transactions: usageScalars.max_transactions,
            max_redemptions_per_user: usageScalars.max_redemptions_per_user,
            max_redemptions_per_day: usageScalars.max_redemptions_per_day,
            max_redemptions_per_week: usageScalars.max_redemptions_per_week,
            max_redemptions_per_month: usageScalars.max_redemptions_per_month,
            max_redemptions_per_year: usageScalars.max_redemptions_per_year,
          },
          is_deleted: false,
          voucherApplicabilities: {
            create:
              mappedApplicability.length > 0
                ? mappedApplicability
                : [
                    {
                      organization_id: organizationId,
                      business_unit_id: null,
                      sale_channel_id: null,
                      product_id: null,
                      ticket_type_id: null,
                      ticket_class_id: null,
                      price_card_id: null,
                    },
                  ],
          },
        },
      });

      const mappedSponsors = mapSponsors(sponsors);
      if (mappedSponsors.length > 0) {
        await tx.voucher_sponsors.createMany({
          data: mappedSponsors.map(sponsor => ({
            voucher_id: newVoucher.id,
            ...sponsor,
          })),
        });
      }

      if (notifications) {
        await tx.voucher_notification.create({
          data: {
            voucher_id: newVoucher.id,
            send_email: notifications.send_email,
            send_sms: notifications.send_sms,
            email_template_id: notifications.email_template_id || null,
            sms_template_id: notifications.sms_template_id || null,
            schedule_at: notifications.schedule_at ? mapDate(notifications.schedule_at) : null,
            status: notifications.status || 'PENDING',
          },
        });
      }

      if (bank_offers?.length) {
        for (const offer of bank_offers) {
          const bankOffer = await tx.voucher_bank_offer.create({
            data: {
              voucher_id: newVoucher.id,
              bank_id: offer.bank_id,
            },
          });
          if (offer.bin_range_ids?.length) {
            await tx.voucher_bank_offer_bin_range.createMany({
              data: offer.bin_range_ids.map(binId => ({
                voucher_bank_offer_id: bankOffer.id,
                bin_range_id: binId,
              })),
            });
          }
          if (offer.card_networks?.length) {
            await tx.voucher_bank_offer_card_network.createMany({
              data: offer.card_networks.map(networkId => ({
                voucher_bank_offer_id: bankOffer.id,
                card_network_id: networkId,
              })),
            });
          }
        }
      }

      if (normalizedProductType === 'EVENT' && Array.isArray(schedule_usage)) {
        await this.syncVoucherScheduleUsage(tx, newVoucher.id, schedule_usage);
      }

      return newVoucher;
    });

    return voucher;
  }

  async createVoucherPromotionForDet(
    detTx: Prisma.TransactionClient,
    organizationId: number,
    payload: CreateVoucherPromotionPayloadForDet,
  ) {
    const {
      code,
      name,
      description,
      start_date,
      start_time,
      end_date,
      end_time,
      valid_days,
      business_unit_id,
      is_price_card_based,
      price_card_id,
      product_id,
    } = payload;
    const existingByCode = await detTx.voucher.findFirst({
      where: { code, is_deleted: false },
    });
    if (existingByCode) {
      throw new Error(
        existingByCode.is_deleted
          ? 'This voucher code is already in use (including by a deleted voucher). Choose another code.'
          : 'A voucher with this code already exists',
      );
    }

    const valid_from = combineDateAndTime(start_date, start_time);
    const valid_until = combineDateAndTime(end_date, end_time);
    const time_start = wallClockToDateTime(start_time ?? null);
    const time_end = wallClockToDateTime(end_time ?? null);

    const priceCard = await detTx.price_card.findUnique({
      where: {
        id: price_card_id,
        is_deleted: false,
      },
      select: {
        id: true,
        name: true,
        description: true,
        business_unit_id: true,
        price_on_class: true,
        is_active: true,
        is_deleted: false,
        priceCardClasses: {
          select: {
            id: true,
            ticket_class_id: true,
            price: true,
            priceCardTicketTypes: {
              select: {
                id: true,
                ticket_type_id: true,
                price: true,
              },
            },
          },
        },
      },
    });
    if (!priceCard) {
      throw new Error('Price card not found');
    }

    let payloadApplicability: any[] = [];

    const priceOnClass = priceCard.price_on_class !== false;

    if (priceOnClass) {
      payloadApplicability = priceCard.priceCardClasses
        .filter(pc => pc.price != null)
        .map(pc => ({
          organization_id: organizationId,
          business_unit_id: business_unit_id ?? null,
          sale_channel_id: null,
          product_id: product_id,
          ticket_type_id: null,
          ticket_class_id: pc.ticket_class_id,
          price_card_id: price_card_id,
        }));
    } else {
      payloadApplicability = priceCard.priceCardClasses.flatMap(pc =>
        (pc.priceCardTicketTypes ?? [])
          .filter(pct => pct.ticket_type_id != null && Number(pct.ticket_type_id) > 0)
          .map(pct => ({
            organization_id: organizationId,
            business_unit_id: business_unit_id ?? null,
            sale_channel_id: null,
            product_id: product_id,
            ticket_type_id: pct.ticket_type_id,
            ticket_class_id: pc.ticket_class_id,
            price_card_id: price_card_id,
          })),
      );
    }

    if (!payloadApplicability.length) {
      throw new Error(
        priceOnClass
          ? 'Price card has no class-level prices configured; add a price per ticket class on the card.'
          : 'Price card has no ticket-type prices configured; add prices per ticket type on the card.',
      );
    }

    const newVoucher = await detTx.voucher.create({
      data: {
        code,
        name,
        business_unit_id: business_unit_id ?? null,
        description: description || null,
        voucher_type: 'AMOUNT',
        voucher_status: 'ACTIVE',
        is_price_card_based: is_price_card_based,
        valid_from,
        valid_until,
        time_start,
        time_end,
        valid_days: parseValidDays(valid_days),
        blackout_dates: [],
        value_type: null,
        value: null,
        min_transaction_amount: null,
        min_cart_items: null,
        max_discount_amount: null,
        buy_quantity: null,
        get_quantity: null,
        bxgy_type: null,
        is_deleted: false,
        voucherApplicabilities: {
          create: payloadApplicability,
        },
      },
    });

    return newVoucher;
  }

  async updateVoucherPromotion(
    id: number,
    organizationId: number,
    payload: UpdateVoucherPromotionPayload,
  ) {
    const existingVoucher = await prisma.voucher.findFirst({
      where: {
        id,
        is_deleted: false,
        voucherApplicabilities: {
          some: { organization_id: organizationId },
        },
      },
    });

    if (!existingVoucher) {
      throw new Error('Voucher promotion was not found');
    }

    if (payload.code && payload.code !== existingVoucher.code) {
      const otherWithCode = await prisma.voucher.findFirst({
        where: { code: payload.code, is_deleted: false },
      });
      if (otherWithCode && otherWithCode.id !== id) {
        throw new Error(
          otherWithCode.is_deleted
            ? 'This voucher code is already in use (including by a deleted voucher). Choose another code.'
            : 'A voucher with this code already exists',
        );
      }
    }

    const effectiveVoucherType = payload.voucher_type
      ? toPrismaVoucherType(resolvePayloadVoucherType(payload as CreateVoucherPromotionPayload))
      : existingVoucher.voucher_type;

    if (payload.bank_offers !== undefined) {
      this.assertBankOffersForType(effectiveVoucherType, payload.bank_offers);
      if (effectiveVoucherType === 'BANK_OFFER' && payload.bank_offers?.length) {
        await this.validateBankOffers(payload.bank_offers);
      }
    }

    const nextIsPriceCardBased =
      payload.is_price_card_based !== undefined
        ? Boolean(payload.is_price_card_based)
        : existingVoucher.is_price_card_based;

    if (nextIsPriceCardBased && payload.applicability === undefined) {
      const scopes = await prisma.voucher_applicability_scope.findMany({
        where: { voucher_id: id },
        select: { price_card_id: true },
      });
      if (!scopes.length || scopes.some(s => s.price_card_id == null)) {
        throw new Error(
          'Each applicability scope must have price_card_id when is_price_card_based is true. Update applicability or assign price cards to all existing scopes.',
        );
      }
    }

    await prisma.$transaction(async tx => {
      const updateData: Prisma.voucherUpdateInput = {};

      if (payload.code !== undefined) {
        updateData.code = payload.code;
      }
      if (payload.name !== undefined) {
        updateData.name = payload.name;
      }
      if (payload.business_unit_id !== undefined) {
        updateData.business_unit_id = payload.business_unit_id;
      }
      if (payload.product_type !== undefined) {
        updateData.product_type = normalizeVoucherProductType(payload.product_type);
      }
      if (payload.description !== undefined) {
        updateData.description = payload.description || null;
      }
      if (payload.voucher_status !== undefined) {
        updateData.voucher_status = payload.voucher_status;
      }
      if (payload.voucher_type !== undefined) {
        const nextVt = toPrismaVoucherType(
          resolvePayloadVoucherType(payload as CreateVoucherPromotionPayload),
        );
        updateData.voucher_type = nextVt;
        if (nextVt !== 'BXGY') {
          updateData.buy_quantity = null;
          updateData.get_quantity = null;
          updateData.bxgy_type = null;
        }
      }

      if (payload.is_price_card_based !== undefined) {
        updateData.is_price_card_based = payload.is_price_card_based;
      }

      if (payload.start_date !== undefined || payload.start_time !== undefined) {
        const v = await tx.voucher.findUnique({ where: { id } });
        const startDate = payload.start_date || v?.valid_from.toISOString().split('T')[0] || '';
        updateData.valid_from = combineDateAndTime(startDate, payload.start_time ?? null);
        if (payload.start_time !== undefined) {
          updateData.time_start = wallClockToDateTime(payload.start_time ?? null);
        }
      }
      if (payload.end_date !== undefined || payload.end_time !== undefined) {
        const v = await tx.voucher.findUnique({ where: { id } });
        const endDate = payload.end_date || v?.valid_until.toISOString().split('T')[0] || '';
        updateData.valid_until = combineDateAndTime(endDate, payload.end_time ?? null);
        if (payload.end_time !== undefined) {
          updateData.time_end = wallClockToDateTime(payload.end_time ?? null);
        }
      }

      if (payload.valid_days !== undefined) {
        updateData.valid_days = parseValidDays(payload.valid_days);
      }
      if (payload.blackout_dates !== undefined) {
        updateData.blackout_dates = normalizeBlackoutDates(payload.blackout_dates);
      }

      if (payload.usage_limits !== undefined) {
        const u = mapUsageLimitsToVoucherScalars(payload.usage_limits);
        updateData.max_redemptions = u.max_redemptions;
        updateData.max_transactions = u.max_transactions;
        updateData.max_redemptions_per_user = u.max_redemptions_per_user;
        updateData.max_redemptions_per_day = u.max_redemptions_per_day;
        updateData.max_redemptions_per_week = u.max_redemptions_per_week;
        updateData.max_redemptions_per_month = u.max_redemptions_per_month;
        updateData.max_redemptions_per_year = u.max_redemptions_per_year;
        if (
          Object.prototype.hasOwnProperty.call(payload.usage_limits, 'min_tickets_per_redemption')
        ) {
          updateData.min_cart_items = u.min_cart_items;
        }
      }

      const nextType =
        (updateData.voucher_type as VoucherType | undefined) ?? existingVoucher.voucher_type;

      const effectiveBxgy =
        nextType === 'BXGY'
          ? payload.bxgy_type !== undefined
            ? normalizeBogoType(payload.bxgy_type as string)
            : normalizeBogoType(existingVoucher.bxgy_type as string | null)
          : null;

      const usesManualAmountFields =
        nextType === 'AMOUNT' ||
        nextType === 'BANK_OFFER' ||
        (nextType === 'BXGY' && effectiveBxgy === 'AMOUNT');

      const amountLike = !nextIsPriceCardBased && usesManualAmountFields;

      const touchesAmountValueFields =
        payload.value_type !== undefined ||
        payload.value !== undefined ||
        payload.discount_amount !== undefined ||
        payload.percent !== undefined;

      if (
        touchesAmountValueFields ||
        payload.min_transaction_amount !== undefined ||
        payload.min_cart_items !== undefined ||
        payload.max_discount_amount !== undefined ||
        payload.buy_quantity !== undefined ||
        payload.get_quantity !== undefined ||
        payload.bxgy_type !== undefined ||
        payload.voucher_type !== undefined ||
        payload.is_price_card_based !== undefined
      ) {
        if (
          payload.is_price_card_based !== undefined &&
          nextIsPriceCardBased &&
          usesManualAmountFields
        ) {
          updateData.value_type = null;
          updateData.value = null;
          updateData.max_discount_amount = null;
        }
        if (touchesAmountValueFields) {
          let value_type: VoucherValueType | null =
            existingVoucher.value_type as VoucherValueType | null;
          if (payload.value_type !== undefined) {
            value_type = amountLike
              ? normalizeVoucherValueType('AMOUNT', payload.value_type as string)
              : null;
          }
          if (amountLike && !value_type) {
            value_type = 'FIXED_AMOUNT';
          }
          if (!amountLike) {
            value_type = null;
          }

          updateData.value_type = value_type;
          updateData.value = amountLike
            ? computeVoucherValueDecimal({
                voucherType: 'AMOUNT',
                valueType: value_type,
                value: payload.value,
                discount_amount:
                  value_type === 'FIXED_AMOUNT'
                    ? payload.discount_amount !== undefined
                      ? payload.discount_amount
                      : (existingVoucher.value?.toString() ?? null)
                    : null,
                percent:
                  value_type === 'PERCENTAGE'
                    ? payload.percent !== undefined
                      ? payload.percent
                      : (existingVoucher.value?.toString() ?? null)
                    : null,
              })
            : null;
        } else if (
          !amountLike &&
          (payload.bxgy_type !== undefined || payload.voucher_type !== undefined)
        ) {
          updateData.value_type = null;
          updateData.value = null;
        }

        if (payload.min_transaction_amount !== undefined) {
          updateData.min_transaction_amount = toDecimalOrNull(payload.min_transaction_amount);
        }
        if (payload.min_cart_items !== undefined) {
          updateData.min_cart_items = payload.min_cart_items;
        }
        if (payload.max_discount_amount !== undefined) {
          updateData.max_discount_amount = toDecimalOrNull(payload.max_discount_amount);
        }
        if (nextType === 'BXGY') {
          if (payload.buy_quantity !== undefined) {
            updateData.buy_quantity = payload.buy_quantity;
          }
          if (payload.get_quantity !== undefined) {
            updateData.get_quantity = payload.get_quantity;
          }
          if (payload.bxgy_type !== undefined) {
            updateData.bxgy_type = normalizeBogoType(payload.bxgy_type as string);
          }
        } else if (nextType === 'AMOUNT' || nextType === 'BANK_OFFER') {
          updateData.buy_quantity = null;
          updateData.get_quantity = null;
          updateData.bxgy_type = null;
        }
      }

      await tx.voucher.update({
        where: { id },
        data: updateData,
      });

      const effectiveProductType =
        payload.product_type !== undefined
          ? normalizeVoucherProductType(payload.product_type)
          : existingVoucher.product_type;

      const shouldSyncEventProductIds =
        effectiveProductType === 'EVENT' && Array.isArray(payload.product_ids);

      if (payload.applicability !== undefined || shouldSyncEventProductIds) {
        let applicabilityInput = payload.applicability;
        if (applicabilityInput === undefined && shouldSyncEventProductIds) {
          applicabilityInput = (payload.product_ids ?? []).map(id => Number(id))
            .map(id => Number(id))
            .filter(id => Number.isFinite(id) && id > 0)
            .map(product_id => ({
              business_unit_id:
                payload.business_unit_id ?? existingVoucher.business_unit_id ?? null,
              product_id,
              ticket_type_id: null,
              ticket_class_id: null,
              sale_channel_id: null,
              price_card_id: null,
            }));
        }

        const rules = mapApplicabilityRules(applicabilityInput || [], organizationId);
        await this.validateApplicabilityPriceCards(nextIsPriceCardBased, rules, organizationId);
        await tx.voucher_applicability_scope.deleteMany({ where: { voucher_id: id } });
        if (rules.length > 0) {
          await tx.voucher_applicability_scope.createMany({
            data: rules.map(rule => ({
              voucher_id: id,
              organization_id: rule.organization_id,
              business_unit_id: rule.business_unit_id,
              sale_channel_id: rule.sale_channel_id,
              product_id: rule.product_id,
              ticket_type_id: rule.ticket_type_id,
              ticket_class_id: rule.ticket_class_id,
              price_card_id: rule.price_card_id,
            })),
          });
        } else {
          if (nextIsPriceCardBased) {
            throw new Error(
              'At least one applicability rule with price_card_id is required when is_price_card_based is true',
            );
          }
          await tx.voucher_applicability_scope.create({
            data: {
              voucher_id: id,
              organization_id: organizationId,
              business_unit_id: null,
              sale_channel_id: null,
              product_id: null,
              ticket_type_id: null,
              ticket_class_id: null,
              price_card_id: null,
            },
          });
        }
      }

      if (payload.sponsors !== undefined) {
        await tx.voucher_sponsors.deleteMany({ where: { voucher_id: id } });
        const mappedSponsors = mapSponsors(payload.sponsors);
        if (mappedSponsors.length > 0) {
          await tx.voucher_sponsors.createMany({
            data: mappedSponsors.map(sponsor => ({
              voucher_id: id,
              ...sponsor,
            })),
          });
        }
      }

      if (payload.notifications !== undefined) {
        await tx.voucher_notification.deleteMany({ where: { voucher_id: id } });
        await tx.voucher_notification.create({
          data: {
            voucher_id: id,
            send_email: payload.notifications.send_email,
            send_sms: payload.notifications.send_sms,
            email_template_id: payload.notifications.email_template_id || null,
            sms_template_id: payload.notifications.sms_template_id || null,
            schedule_at: payload.notifications.schedule_at
              ? mapDate(payload.notifications.schedule_at)
              : null,
            status: payload.notifications.status || 'PENDING',
          },
        });
      }

      if (payload.schedule_usage !== undefined) {
        await this.syncVoucherScheduleUsage(tx, id, payload.schedule_usage);
      }

      if (payload.bank_offers !== undefined) {
        const existingOffers = await tx.voucher_bank_offer.findMany({ where: { voucher_id: id } });
        if (existingOffers.length > 0) {
          const offerIds = existingOffers.map(o => o.id);
          await tx.voucher_bank_offer_bin_range.deleteMany({
            where: { voucher_bank_offer_id: { in: offerIds } },
          });
          await tx.voucher_bank_offer_card_network.deleteMany({
            where: { voucher_bank_offer_id: { in: offerIds } },
          });
          await tx.voucher_bank_offer.deleteMany({ where: { voucher_id: id } });
        }
        if (payload.bank_offers?.length) {
          for (const offer of payload.bank_offers) {
            const bankOffer = await tx.voucher_bank_offer.create({
              data: { voucher_id: id, bank_id: offer.bank_id },
            });
            if (offer.bin_range_ids?.length) {
              await tx.voucher_bank_offer_bin_range.createMany({
                data: offer.bin_range_ids.map(binId => ({
                  voucher_bank_offer_id: bankOffer.id,
                  bin_range_id: binId,
                })),
              });
            }
            if (offer.card_networks?.length) {
              await tx.voucher_bank_offer_card_network.createMany({
                data: offer.card_networks.map(networkId => ({
                  voucher_bank_offer_id: bankOffer.id,
                  card_network_id: Number(networkId),
                })),
              });
            }
          }
        }
      }
    });

    return this.getVoucherPromotionById(id, organizationId);
  }

  async deleteVoucherPromotion(id: number, _organizationId: number) {
    const voucher = await prisma.voucher.findFirst({
      where: {
        id,
        is_deleted: false,
      },
    });

    if (!voucher) {
      throw new Error('Voucher promotion was not found');
    }

    await prisma.voucher.update({
      where: { id },
      data: { is_deleted: true },
    });

    return { message: 'Voucher promotion deleted successfully' };
  }

  async deleteVoucherPromotionBulk(ids: number[], organizationId: number) {
    if (!ids.length) {
      return { count: 0 };
    }

    const result = await prisma.voucher.updateMany({
      where: {
        id: { in: ids },
        is_deleted: false,
        voucherApplicabilities: {
          some: {
            organization_id: organizationId,
          },
        },
      },
      data: { is_deleted: true },
    });

    return { count: result.count };
  }
}
