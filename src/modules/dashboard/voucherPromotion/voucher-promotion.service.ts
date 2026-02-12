import { prisma } from '../../../config/prisma';
import {
  CreateVoucherPromotionPayload,
  UpdateVoucherPromotionPayload,
  GetAllVoucherPromotionsParams,
} from './voucher-promotion.types';
import {
  mapBlackoutDates,
  combineDateAndTime,
  mapDate,
  mapApplicabilityRules,
  mapUsageLimits,
  mapSponsors,
  mapValueSettings,
} from './voucher-promotion.mapper';
import { getPaginationOptions } from '@/utils/pagination';
import { buildPrismaQuery } from '@/utils/queryBuilder';
import { AuthenticatedRequest } from '@/middleware/authmiddleware';
import { isOrganizationUser } from '@/utils/commonFunctions';

export class VoucherPromotionService {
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
      ],
      defaultSort: { key: 'created_at', sortOrder: 'desc' },
      modelWhereType: prisma.voucher,
    });

    if (params.is_all === true) {
      queryWhere.AND.push({ is_active: true });
    }

    const where: any = {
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
          created_at: true,
        }
      : {
          id: true,
          code: true,
          name: true,
          description: true,
          voucher_type: true,
          voucher_status: true,
          is_sponsored: true,
          valid_from: true,
          valid_until: true,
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
              { label: 'Redeemed', value: 'REDEEMED' },
            ],
          },
          {
            key: 'voucher_type',
            label: 'Type',
            type: 'select',
            options: [
              { label: 'Fixed Amount', value: 'FIXED_AMOUNT' },
              { label: 'Percentage', value: 'PERCENTAGE' },
              { label: 'Complementary', value: 'COMPLEMENTARY' },
              { label: 'Promotional', value: 'PROMOTIONAL' },
              { label: 'Corporate', value: 'CORPORATE' },
              { label: 'BXGY', value: 'BXGY' },
              { label: 'Sponsored', value: 'SPONSORED' },
              { label: 'Gift Card', value: 'GIFT_CARD' },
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

  async getVoucherPromotionById(id: number, organizationId: number) {
    const voucher = await prisma.voucher.findFirst({
      where: {
        id,
        is_deleted: false,
        voucherApplicabilities: {
          some: {
            organization_id: organizationId,
          },
        },
      },
      include: {
        businessUnit: {
          select: {
            id: true,
            name: true,
          },
        },
        voucherValidDays: true,
        voucherBlackoutDates: true,
        voucherUsageLimit: true,
        voucherValueSettings: {
          include: {
            free_ticket_type: {
              select: {
                id: true,
                name: true,
              },
            },
            free_ticket_class: {
              select: {
                id: true,
                name: true,
              },
            },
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
      },
    });

    if (!voucher) {
      throw new Error('Voucher promotion not found');
    }

    // Get value settings (first record)
    const valueSettings = voucher.voucherValueSettings[0];

    // Transform the data to match frontend format
    const transformedVoucher = {
      ...voucher,
      voucher_type: voucher.voucher_type,
      voucher_status: voucher.voucher_status,
      // Split valid_from and valid_until into date and time
      start_date: voucher.valid_from.toISOString().split('T')[0],
      start_time: `${String(voucher.valid_from.getHours()).padStart(2, '0')}:${String(
        voucher.valid_from.getMinutes(),
      ).padStart(2, '0')}:${String(voucher.valid_from.getSeconds()).padStart(2, '0')}`,
      end_date: voucher.valid_until.toISOString().split('T')[0],
      end_time: `${String(voucher.valid_until.getHours()).padStart(2, '0')}:${String(
        voucher.valid_until.getMinutes(),
      ).padStart(2, '0')}:${String(voucher.valid_until.getSeconds()).padStart(2, '0')}`,
      valid_days: voucher.voucherValidDays.map(vd => vd.day),
      blackout_dates: voucher.voucherBlackoutDates.map(bd => bd.date.toISOString().split('T')[0]),
      // Value settings from voucher_value_settings table
      value_type: valueSettings?.value_type || null,
      discount_amount: valueSettings?.discount_amount?.toString() || null,
      min_transaction_amount: valueSettings?.min_transaction_amount?.toString() || null,
      percent: valueSettings?.percent?.toString() || null,
      max_discount_amount: valueSettings?.max_discount_amount?.toString() || null,
      ticket_quantity: valueSettings?.ticket_quantity || null,
      max_free_tickets_txn: valueSettings?.max_free_tickets_txn || null,
      ticket_type_id: valueSettings?.free_ticket_type_id || null,
      ticket_class_id: valueSettings?.free_ticket_class_id || null,
      applies_to: valueSettings?.applies_to || null,
      buy_quantity: valueSettings?.buy_quantity || null,
      get_quantity: valueSettings?.get_quantity || null,
      max_free_tickets: valueSettings?.max_free_tickets || null,
      bogo_type: valueSettings?.bogo_type || null,
      custom_discount_percent: valueSettings?.custom_discount_percent || null,
      // Usage limits
      usage_limits: voucher.voucherUsageLimit[0]
        ? {
            max_redemptions: voucher.voucherUsageLimit[0].max_redemptions,
            max_redemptions_per_day: voucher.voucherUsageLimit[0].max_redemptions_per_day,
            max_redemptions_per_week: voucher.voucherUsageLimit[0].max_redemptions_per_week,
            max_redemptions_per_month: voucher.voucherUsageLimit[0].max_redemptions_per_month,
            max_redemptions_per_year: voucher.voucherUsageLimit[0].max_redemptions_per_year,
            max_redemptions_per_user: voucher.voucherUsageLimit[0].max_redemptions_per_user,
            min_amount_per_redemption:
              voucher.voucherUsageLimit[0].min_amount_per_redemption?.toString() || null,
            min_tickets_per_redemption:
              voucher.voucherUsageLimit[0].min_tickets_per_redemption || null,
            allow_partial_redemption:
              voucher.voucherUsageLimit[0].allow_partial_redemption || false,
            combinable_with_offers: voucher.voucherUsageLimit[0].combinable_with_offers || false,
            combinable_with_bank_offers:
              voucher.voucherUsageLimit[0].combinable_with_bank_offers || false,
          }
        : {
            max_redemptions: null,
            max_redemptions_per_day: null,
            max_redemptions_per_week: null,
            max_redemptions_per_month: null,
            max_redemptions_per_year: null,
            max_redemptions_per_user: null,
            min_amount_per_redemption: null,
            min_tickets_per_redemption: null,
            allow_partial_redemption: false,
            combinable_with_offers: false,
            combinable_with_bank_offers: false,
          },
      applicability: this.transformApplicability(voucher.voucherApplicabilities),
      sponsors: voucher.voucherSponsors || [],
      notifications: voucher.voucherNotifications[0] || null,
      bank_offers: voucher.voucherBankOffers.map(vbo => ({
        bank_id: vbo.bank_id,
        card_networks: vbo.card_networks?.map(cn => cn.card_network_id) || [],
        bin_range_ids: vbo.bin_ranges?.map(br => br.bin_range_id) || [],
      })),
    };

    return transformedVoucher;
  }

  private transformApplicability(applicabilities: any[]) {
    // Return applicability rules as-is since each rule now has single values
    return applicabilities.map(app => ({
      business_unit_id: app.business_unit_id,
      sale_channel_id: app.sale_channel_id,
      product_id: app.product_id,
      ticket_type_id: app.ticket_type_id,
      ticket_class_id: app.ticket_class_id,
    }));
  }

  async createVoucherPromotion(organizationId: number, payload: CreateVoucherPromotionPayload) {
    const {
      code,
      name,
      description,
      voucher_status,
      voucher_type,
      start_date,
      start_time,
      end_date,
      end_time,
      valid_days,
      blackout_dates,
      value_type,
      discount_amount,
      min_transaction_amount,
      percent,
      max_discount_amount,
      ticket_quantity,
      max_free_tickets_txn,
      ticket_type_id,
      ticket_class_id,
      applies_to,
      buy_quantity,
      get_quantity,
      max_free_tickets,
      bogo_type,
      bogo_ticket_type_id,
      bogo_ticket_class_id,
      custom_discount_percent,
      applicability,
      usage_limits,
      sponsors,
      notifications,
      bank_offers,
      business_unit_id,
    } = payload;
    console.log("payload > ", payload)

    // Validate code uniqueness
    const existingVoucher = await prisma.voucher.findFirst({
      where: {
        code,
        is_deleted: false,
      },
    });

    if (existingVoucher) {
      throw new Error('Voucher code already exists');
    }

    // Validate bank offers when voucher_type is BANK_OFFER
    if (voucher_type === 'BANK_OFFER') {
      if (!bank_offers || bank_offers.length === 0) {
        throw new Error('bank_offers is required when voucher_type is BANK_OFFER');
      }

      // Validate each bank offer has required bank_id
      for (const offer of bank_offers) {
        if (!offer.bank_id) {
          throw new Error('bank_id is required for each bank offer');
        }

        // Validate bank exists
        const bank = await prisma.bank.findFirst({
          where: {
            id: offer.bank_id,
            is_deleted: false,
          },
        });

        if (!bank) {
          throw new Error(`Bank with id ${offer.bank_id} not found`);
        }

        // Validate card networks if provided
        if (offer.card_networks && offer.card_networks.length > 0) {
          const bankCardNetworks = await prisma.bank_card_networks.findMany({
            where: {
              bank_id: offer.bank_id,
              card_network_id: { in: offer.card_networks },
            },
          });

          if (bankCardNetworks.length !== offer.card_networks.length) {
            throw new Error(
              `One or more card networks are not associated with bank ${offer.bank_id}`,
            );
          }
        }

        // Validate bin ranges if provided
        if (offer.bin_range_ids && offer.bin_range_ids.length > 0) {
          const binRanges = await prisma.bank_bin_ranges.findMany({
            where: {
              id: { in: offer.bin_range_ids },
              bank_id: offer.bank_id,
              is_deleted: false,
            },
          });

          if (binRanges.length !== offer.bin_range_ids.length) {
            throw new Error(`One or more BIN ranges are not associated with bank ${offer.bank_id}`);
          }
        }
      }
    } else {
      // If voucher_type is not BANK_OFFER, bank_offers should not be provided
      if (bank_offers && bank_offers.length > 0) {
        throw new Error('bank_offers can only be provided when voucher_type is BANK_OFFER');
      }
    }

    // Combine date and time into ISO DateTime
    const valid_from = combineDateAndTime(start_date, start_time);
    const valid_until = combineDateAndTime(end_date, end_time);

    // Validate ticket type exists if provided
    if (ticket_type_id) {
      const ticketType = await prisma.ticket_type.findFirst({
        where: {
          id: ticket_type_id,
          organization_id: organizationId,
          is_deleted: false,
        },
      });

      if (!ticketType) {
        throw new Error('Ticket type not found');
      }
    }

    // Validate ticket class exists if provided
    if (ticket_class_id) {
      const ticketClass = await prisma.ticket_class.findFirst({
        where: {
          id: ticket_class_id,
          organization_id: organizationId,
          is_deleted: false,
        },
      });

      if (!ticketClass) {
        throw new Error('Ticket class not found');
      }
    }

    // Validate products exist if provided
    const allProductIds = (applicability || [])
      .map(app => app.product_id)
      .filter((id): id is number => id !== null && id !== undefined);

    const uniqueProductIds = [...new Set(allProductIds)];

    if (uniqueProductIds.length > 0) {
      const productCount = await prisma.product.count({
        where: {
          id: { in: uniqueProductIds },
          organization_id: organizationId,
          is_deleted: false,
        },
      });

      if (productCount !== uniqueProductIds.length) {
        throw new Error('One or more products not found');
      }
    }

    // Validate ticket classes in applicability
    const allTicketClassIds = (applicability || [])
      .map(app => app.ticket_class_id)
      .filter((id): id is number => id !== null && id !== undefined);

    const uniqueTicketClassIds = [...new Set(allTicketClassIds)];

    if (uniqueTicketClassIds.length > 0) {
      const ticketClassCount = await prisma.ticket_class.count({
        where: {
          id: { in: uniqueTicketClassIds },
          organization_id: organizationId,
          is_deleted: false,
        },
      });

      if (ticketClassCount !== uniqueTicketClassIds.length) {
        throw new Error('One or more ticket classes not found');
      }
    }

    // Validate ticket types in applicability
    const allTicketTypeIds = (applicability || [])
      .map(app => app.ticket_type_id)
      .filter((id): id is number => id !== null);

    const uniqueTicketTypeIds = [...new Set(allTicketTypeIds)];

    if (uniqueTicketTypeIds.length > 0) {
      const ticketTypeCount = await prisma.ticket_type.count({
        where: {
          id: { in: uniqueTicketTypeIds },
          organization_id: organizationId,
          is_deleted: false,
        },
      });

      if (ticketTypeCount !== uniqueTicketTypeIds.length) {
        throw new Error('One or more ticket types not found');
      }
    }

    // Validate sale channel types (only if provided)
    const saleChannelTypeIds = (applicability || [])
      .map(app => app.sale_channel_id)
      .filter((id): id is number => id !== null && id !== undefined);

    const uniqueSaleChannelTypeIds = [...new Set(saleChannelTypeIds)];

    if (uniqueSaleChannelTypeIds.length > 0) {
      const saleChannelTypeCount = await prisma.sale_channel.count({
        where: {
          id: { in: uniqueSaleChannelTypeIds },
        },
      });

      if (saleChannelTypeCount !== uniqueSaleChannelTypeIds.length) {
        throw new Error('One or more sale channel types not found');
      }
    }

    // Create voucher with all nested relations
    const voucher = await prisma.$transaction(async tx => {
      const newVoucher = await tx.voucher.create({
        data: {
          code,
          name,
          business_unit_id,
          description: description || null,
          voucher_type,
          voucher_status: voucher_status || 'ACTIVE',
          valid_from,
          valid_until,
          is_deleted: false,
        },
      });

      // Create value settings in voucher_value_settings table
      const valueSettingsData = mapValueSettings({
        value_type,
        discount_amount,
        min_transaction_amount,
        percent,
        max_discount_amount,
        ticket_quantity,
        max_free_tickets_txn,
        ticket_type_id,
        ticket_class_id,
        applies_to,
        buy_quantity,
        get_quantity,
        max_free_tickets,
        bogo_type,
        bogo_ticket_type_id,
        bogo_ticket_class_id,
        custom_discount_percent,
      });
      await tx.voucher_value_settings.create({
        data: {
          voucher_id: newVoucher.id,
          ...valueSettingsData,
        },
      });

      // Create valid days
      if (valid_days && valid_days.length > 0) {
        await tx.voucher_valid_days.createMany({
          data: valid_days.map(day => ({
            voucher_id: newVoucher.id,
            day,
          })),
        });
      }

      // Create blackout dates
      const mappedBlackoutDates = mapBlackoutDates(blackout_dates);
      if (mappedBlackoutDates && mappedBlackoutDates.length > 0) {
        await tx.voucher_blackout_dates.createMany({
          data: mappedBlackoutDates.map(date => ({
            voucher_id: newVoucher.id,
            date,
          })),
        });
      }

      // Create applicability rules
      // If no applicability rules provided, create a default one with just organization_id
      const mappedApplicabilityRules = mapApplicabilityRules(applicability || [], organizationId);
      if (mappedApplicabilityRules.length > 0) {
        await tx.voucher_applicability_scope.createMany({
          data: mappedApplicabilityRules.map(rule => ({
            voucher_id: newVoucher.id,
            organization_id: rule.organization_id,
            business_unit_id: rule.business_unit_id,
            sale_channel_id: rule.sale_channel_id,
            product_id: rule.product_id,
            ticket_type_id: rule.ticket_type_id,
            ticket_class_id: rule.ticket_class_id,
          })),
        });
      } else {
        // Create a default applicability rule with just organization_id
        // This ensures the voucher shows up in the organization's voucher list
        await tx.voucher_applicability_scope.create({
          data: {
            voucher_id: newVoucher.id,
            organization_id: organizationId,
            business_unit_id: null,
            sale_channel_id: null,
            product_id: null,
            ticket_type_id: null,
            ticket_class_id: null,
          },
        });
      }

      // Create usage limits
      const mappedUsageLimits = mapUsageLimits(usage_limits);
      await tx.voucher_usage_limit.create({
        data: {
          voucher_id: newVoucher.id,
          ...mappedUsageLimits,
        },
      });

      // Create sponsors
      const mappedSponsors = mapSponsors(sponsors);
      if (mappedSponsors.length > 0) {
        await tx.voucher_sponsors.createMany({
          data: mappedSponsors.map(sponsor => ({
            voucher_id: newVoucher.id,
            ...sponsor,
          })),
        });
      }

      // Create notifications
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

      //create Bank Offers
      if (bank_offers && bank_offers.length > 0) {
        for (const offer of bank_offers) {
          if (offer.bank_id) {
            const bankOffer = await tx.voucher_bank_offer.create({
              data: {
                voucher_id: newVoucher.id,
                bank_id: offer.bank_id,
              },
            });

            // Link bin ranges if provided
            if (offer.bin_range_ids && offer.bin_range_ids.length) {
              await tx.voucher_bank_offer_bin_range.createMany({
                data: offer.bin_range_ids.map(id => ({
                  voucher_bank_offer_id: bankOffer.id,
                  bin_range_id: id,
                })),
              });
            }

            // Link card networks if provided
            if (offer.card_networks && offer.card_networks.length) {
              await tx.voucher_bank_offer_card_network.createMany({
                data: offer.card_networks.map(networkId => ({
                  voucher_bank_offer_id: bankOffer.id,
                  card_network_id: networkId,
                })),
              });
            }
          }
        }
      }
      return newVoucher;
    });

    return voucher;
  }

  async updateVoucherPromotion(
    id: number,
    organizationId: number,
    payload: UpdateVoucherPromotionPayload,
  ) {
    console.log("payloadforupdatingvoucher", payload)
    // Check if voucher exists
    const existingVoucher = await prisma.voucher.findFirst({
      where: {
        id,
        is_deleted: false,
        voucherApplicabilities: {
          some: {
            organization_id: organizationId,
          },
        },
      },
    });

    if (!existingVoucher) {
      throw new Error('Voucher promotion not found');
    }

    // Validate code uniqueness if code is being updated
    if (payload.code && payload.code !== existingVoucher.code) {
      const codeExists = await prisma.voucher.findFirst({
        where: {
          code: payload.code,
          is_deleted: false,
          id: { not: id },
        },
      });

      if (codeExists) {
        throw new Error('Voucher code already exists');
      }
    }

    // Determine the effective voucher_type (use payload if provided, otherwise existing)
    const effectiveVoucherType = payload.voucher_type || existingVoucher.voucher_type;

    // Validate bank offers when voucher_type is BANK_OFFER
    if (effectiveVoucherType === 'BANK_OFFER') {
      // If bank_offers are being updated, validate them
      if (payload.bank_offers !== undefined) {
        if (!payload.bank_offers || payload.bank_offers.length === 0) {
          throw new Error('bank_offers is required when voucher_type is BANK_OFFER');
        }

        // Validate each bank offer has required bank_id
        for (const offer of payload.bank_offers) {
          if (!offer.bank_id) {
            throw new Error('bank_id is required for each bank offer');
          }

          // Validate bank exists
          const bank = await prisma.bank.findFirst({
            where: {
              id: offer.bank_id,
              is_deleted: false,
            },
          });

          if (!bank) {
            throw new Error(`Bank with id ${offer.bank_id} not found`);
          }

          // Validate card networks if provided
          if (offer.card_networks && offer.card_networks.length > 0) {
            const bankCardNetworks = await prisma.bank_card_networks.findMany({
              where: {
                bank_id: offer.bank_id,
                card_network_id: { in: offer.card_networks },
              },
            });

            if (bankCardNetworks.length !== offer.card_networks.length) {
              throw new Error(
                `One or more card networks are not associated with bank ${offer.bank_id}`,
              );
            }
          }

          // Validate bin ranges if provided
          if (offer.bin_range_ids && offer.bin_range_ids.length > 0) {
            const binRanges = await prisma.bank_bin_ranges.findMany({
              where: {
                id: { in: offer.bin_range_ids },
                bank_id: offer.bank_id,
                is_deleted: false,
              },
            });

            if (binRanges.length !== offer.bin_range_ids.length) {
              throw new Error(
                `One or more BIN ranges are not associated with bank ${offer.bank_id}`,
              );
            }
          }
        }
      } else if (existingVoucher.voucher_type !== 'BANK_OFFER') {
        // If changing to BANK_OFFER but bank_offers not provided, throw error
        if (payload.voucher_type === 'BANK_OFFER') {
          throw new Error('bank_offers is required when voucher_type is BANK_OFFER');
        }
      }
    } else {
      // If voucher_type is not BANK_OFFER, bank_offers should not be provided
      if (payload.bank_offers && payload.bank_offers.length > 0) {
        throw new Error('bank_offers can only be provided when voucher_type is BANK_OFFER');
      }
    }

    // Update voucher
    const updatedVoucher = await prisma.$transaction(async tx => {
      const updateData: any = {};

      if (payload.code !== undefined) updateData.code = payload.code;
      if (payload.name !== undefined) updateData.name = payload.name;
      if (payload.name !== undefined) updateData.business_unit_id = payload.business_unit_id;
      if (payload.description !== undefined) updateData.description = payload.description || null;
      if (payload.voucher_status !== undefined) updateData.voucher_status = payload.voucher_status;
      if (payload.voucher_type !== undefined) {
        updateData.voucher_type = payload.voucher_type;
        // Update is_sponsored based on voucher_type
        updateData.is_sponsored = payload.voucher_type === 'SPONSORED';
      }
      if (payload.is_sponsored !== undefined) updateData.is_sponsored = payload.is_sponsored;

      // Combine start_date + start_time and end_date + end_time
      if (payload.start_date !== undefined || payload.start_time !== undefined) {
        const existingVoucher = await tx.voucher.findUnique({
          where: { id },
        });
        const startDate =
          payload.start_date || existingVoucher?.valid_from.toISOString().split('T')[0] || '';
        const startTime = payload.start_time || null;
        updateData.valid_from = combineDateAndTime(startDate, startTime);
      }
      if (payload.end_date !== undefined || payload.end_time !== undefined) {
        const existingVoucher = await tx.voucher.findUnique({
          where: { id },
        });
        const endDate =
          payload.end_date || existingVoucher?.valid_until.toISOString().split('T')[0] || '';
        const endTime = payload.end_time || null;
        updateData.valid_until = combineDateAndTime(endDate, endTime);
      }

      const updated = await tx.voucher.update({
        where: { id },
        data: updateData,
      });

      // Update value settings in voucher_value_settings table
      if (
        payload.value_type !== undefined ||
        payload.discount_amount !== undefined ||
        payload.min_transaction_amount !== undefined ||
        payload.percent !== undefined ||
        payload.max_discount_amount !== undefined ||
        payload.ticket_quantity !== undefined ||
        payload.max_free_tickets_txn !== undefined ||
        payload.ticket_type_id !== undefined ||
        payload.ticket_class_id !== undefined ||
        payload.applies_to !== undefined ||
        payload.buy_quantity !== undefined ||
        payload.get_quantity !== undefined ||
        payload.max_free_tickets !== undefined ||
        payload.bogo_type !== undefined ||
        payload.bogo_ticket_type_id !== undefined ||
        payload.bogo_ticket_class_id !== undefined ||
        payload.custom_discount_percent !== undefined
      ) {
        const existingValueSettings = await tx.voucher_value_settings.findFirst({
          where: { voucher_id: id },
        });

        const valueSettingsData = mapValueSettings({
          value_type: (payload.value_type ||
            existingValueSettings?.value_type ||
            'FIXED_AMOUNT') as 'FIXED_AMOUNT' | 'PERCENTAGE' | 'COMPLEMENTARY' | 'BXGY',
          discount_amount:
            payload.discount_amount !== undefined
              ? payload.discount_amount
              : existingValueSettings?.discount_amount?.toString() || null,
          min_transaction_amount:
            payload.min_transaction_amount !== undefined
              ? payload.min_transaction_amount
              : existingValueSettings?.min_transaction_amount?.toString() || null,
          percent:
            payload.percent !== undefined
              ? payload.percent
              : existingValueSettings?.percent?.toString() || null,
          max_discount_amount:
            payload.max_discount_amount !== undefined
              ? payload.max_discount_amount
              : existingValueSettings?.max_discount_amount?.toString() || null,
          ticket_quantity: payload.ticket_quantity ?? existingValueSettings?.ticket_quantity,
          max_free_tickets_txn:
            payload.max_free_tickets_txn ?? existingValueSettings?.max_free_tickets_txn,
          ticket_type_id: payload.ticket_type_id ?? existingValueSettings?.free_ticket_type_id,
          ticket_class_id: payload.ticket_class_id ?? existingValueSettings?.free_ticket_class_id,
          applies_to: (payload.applies_to ?? existingValueSettings?.applies_to) as
            | 'LOWEST_PRICED'
            | 'HIGHEST_PRICED'
            | 'SPECIFIC_TYPE'
            | null,
          buy_quantity: payload.buy_quantity ?? existingValueSettings?.buy_quantity,
          get_quantity: payload.get_quantity ?? existingValueSettings?.get_quantity,
          max_free_tickets: payload.max_free_tickets ?? existingValueSettings?.max_free_tickets,
          bogo_type: (payload.bogo_type ?? existingValueSettings?.bogo_type) as
            | 'SAME_TYPE'
            | 'SAME_CLASS'
            | 'ANY'
            | 'SPECIFIC'
            | null,
          bogo_ticket_type_id: payload.bogo_ticket_type_id ?? null,
          bogo_ticket_class_id: payload.bogo_ticket_class_id ?? null,
          custom_discount_percent:
            payload.custom_discount_percent ?? existingValueSettings?.custom_discount_percent,
        });

        if (existingValueSettings) {
          await tx.voucher_value_settings.update({
            where: { id: existingValueSettings.id },
            data: valueSettingsData,
          });
        } else {
          await tx.voucher_value_settings.create({
            data: {
              voucher_id: id,
              ...valueSettingsData,
            },
          });
        }
      }

      // Update valid days
      if (payload.valid_days !== undefined) {
        await tx.voucher_valid_days.deleteMany({
          where: { voucher_id: id },
        });
        if (payload.valid_days && payload.valid_days.length > 0) {
          await tx.voucher_valid_days.createMany({
            data: payload.valid_days.map(day => ({
              voucher_id: id,
              day,
            })),
          });
        }
      }

      // Update blackout dates
      if (payload.blackout_dates !== undefined) {
        await tx.voucher_blackout_dates.deleteMany({
          where: { voucher_id: id },
        });
        const mappedBlackoutDates = mapBlackoutDates(payload.blackout_dates);
        if (mappedBlackoutDates && mappedBlackoutDates.length > 0) {
          await tx.voucher_blackout_dates.createMany({
            data: mappedBlackoutDates.map(date => ({
              voucher_id: id,
              date,
            })),
          });
        }
      }

      // Update applicability
      if (payload.applicability !== undefined) {
        await tx.voucher_applicability_scope.deleteMany({
          where: { voucher_id: id },
        });
        const mappedApplicabilityRules = mapApplicabilityRules(
          payload.applicability || [],
          organizationId,
        );
        if (mappedApplicabilityRules.length > 0) {
          await tx.voucher_applicability_scope.createMany({
            data: mappedApplicabilityRules.map(rule => ({
              voucher_id: id,
              organization_id: rule.organization_id,
              business_unit_id: rule.business_unit_id,
              sale_channel_id: rule.sale_channel_id,
              product_id: rule.product_id,
              ticket_type_id: rule.ticket_type_id,
              ticket_class_id: rule.ticket_class_id,
            })),
          });
        } else {
          // Create a default applicability rule with just organization_id
          // This ensures the voucher shows up in the organization's voucher list
          await tx.voucher_applicability_scope.create({
            data: {
              voucher_id: id,
              organization_id: organizationId,
              business_unit_id: null,
              sale_channel_type: undefined,
              product_id: null,
              ticket_type_id: null,
              ticket_class_id: null,
            },
          });
        }
      }

      // Update usage limits
      if (payload.usage_limits !== undefined) {
        await tx.voucher_usage_limit.deleteMany({
          where: { voucher_id: id },
        });
        const mappedUsageLimits = mapUsageLimits(payload.usage_limits);
        await tx.voucher_usage_limit.create({
          data: {
            voucher_id: id,
            ...mappedUsageLimits,
          },
        });
      }

      // Update sponsors
      if (payload.sponsors !== undefined) {
        await tx.voucher_sponsors.deleteMany({
          where: { voucher_id: id },
        });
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

      // Update notifications
      if (payload.notifications !== undefined) {
        await tx.voucher_notification.deleteMany({
          where: { voucher_id: id },
        });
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

      // Update bank offers
      if (payload.bank_offers !== undefined) {
        // Get all existing bank offers to delete related records
        const existingOffers = await tx.voucher_bank_offer.findMany({
          where: { voucher_id: id },
        });

        // Delete child records first (to avoid foreign key constraint violations)
        if (existingOffers.length > 0) {
          const offerIds = existingOffers.map(o => o.id);

          // Delete BIN ranges
          await tx.voucher_bank_offer_bin_range.deleteMany({
            where: {
              voucher_bank_offer_id: { in: offerIds },
            },
          });

          // Delete card networks
          await tx.voucher_bank_offer_card_network.deleteMany({
            where: {
              voucher_bank_offer_id: { in: offerIds },
            },
          });

          // Delete parent bank offers
          await tx.voucher_bank_offer.deleteMany({
            where: { voucher_id: id },
          });
        }

        // Create new bank offers from array
        if (payload.bank_offers && payload.bank_offers.length > 0) {
          for (const offer of payload.bank_offers) {
            if (offer.bank_id) {
              // Create fresh bank offer
              const bankOffer = await tx.voucher_bank_offer.create({
                data: {
                  voucher_id: id,
                  bank_id: offer.bank_id,
                },
              });

              // Recreate BIN_RANGE links (if provided)
              if (offer.bin_range_ids && offer.bin_range_ids.length > 0) {
                await tx.voucher_bank_offer_bin_range.createMany({
                  data: offer.bin_range_ids.map(binId => ({
                    voucher_bank_offer_id: bankOffer.id,
                    bin_range_id: binId,
                  })),
                });
              }

              // Recreate CARD Network links (if provided)
              if (offer.card_networks && offer.card_networks.length > 0) {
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
      }

      return updated;
    });

    return this.getVoucherPromotionById(updatedVoucher.id, organizationId);
  }

  async deleteVoucherPromotion(id: number, organizationId: number) {
    const voucher = await prisma.voucher.findFirst({
      where: {
        id,
        is_deleted: false,
        voucherApplicabilities: {
          some: {
            organization_id: organizationId,
          },
        },
      },
    });

    if (!voucher) {
      throw new Error('Voucher promotion not found');
    }

    await prisma.voucher.update({
      where: { id },
      data: {
        is_deleted: true,
      },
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
