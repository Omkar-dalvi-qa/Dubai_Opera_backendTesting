import { prisma } from '@/config/prisma';
import type { ExternalRequest } from '@/middleware/externalAuth';
import type {
  ExternalBusinessUnitsResponse,
  ExternalProduct,
  ExternalProductsResponse,
  ExternalScheduleSummary,
  ExternalScheduleDetail,
  ExternalReservePayload,
} from './external.types';
import { BookingService } from '@/modules/pos/booking/booking.service';
import type { UpsertReservationPayload } from '@/modules/pos/booking/booking.types';

const bookingService = new BookingService();

export class ExternalService {
  async getProductsForDistributor(req: ExternalRequest): Promise<ExternalProductsResponse> {
    if (!req.distributor) {
      throw new Error('Distributor not authenticated');
    }

    const { settings } = req.distributor;
    const { search, product_type, status } = req.query;

    const allowedBusinessUnitIds = [...new Set(settings.map(s => s.business_unit_id))];
    const allowedProductIds = [...new Set(settings.map(s => s.product_id))];

    if (!allowedBusinessUnitIds.length || !allowedProductIds.length) {
      throw new Error('No allowed business units or products configured for this distributor');
    }

    const where: any = {
      is_deleted: false,
    };

    if (allowedBusinessUnitIds.length) {
      where.business_unit_id = { in: allowedBusinessUnitIds };
    }
    if (allowedProductIds.length) {
      where.id = { in: allowedProductIds };
    }

    const searchTerm = (search as string | undefined)?.trim();
    if (searchTerm) {
      where.OR = [
        { name: { contains: searchTerm, mode: 'insensitive' } },
        { sku: { contains: searchTerm, mode: 'insensitive' } },
        { description: { contains: searchTerm, mode: 'insensitive' } },
        { short_description: { contains: searchTerm, mode: 'insensitive' } },
      ];
    }

    if (product_type) {
      where.product_type = product_type;
    }

    // For external/distributor APIs, default to PUBLISHED if not explicitly provided
    if (status) {
      where.status = status;
    } else {
      where.status = 'PUBLISHED';
    }

    const [data, total] = await Promise.all([
      prisma.product.findMany({
        where,
        include: {
          business_unit: {
            select: {
              id: true,
              name: true,
            },
          },
        },
        orderBy: {
          name: 'asc',
        },
      }),
      prisma.product.count({ where }),
    ]);

    return {
      data: data as unknown as ExternalProduct[],
      total,
    };
  }

  async getProductsByBusinessUnitForDistributor(
    req: ExternalRequest,
    businessUnitId: number | undefined,
  ): Promise<ExternalProductsResponse> {
    if (!req.distributor) {
      throw new Error('Distributor not authenticated');
    }

    if (!businessUnitId) {
      throw new Error('business_unit_id is required');
    }

    const { settings } = req.distributor;

    const hasAccess = settings.some(s => s.business_unit_id === businessUnitId);
    if (!hasAccess) {
      throw new Error('Access denied to this business unit');
    }

    const allowedProductIds = settings
      .filter(s => s.business_unit_id === businessUnitId)
      .map(s => s.product_id);

    if (!allowedProductIds.length) {
      throw new Error('No allowed products configured for this business unit for this distributor');
    }

    const where: any = {
      is_deleted: false,
      business_unit_id: businessUnitId,
    };

    if (allowedProductIds.length) {
      where.id = { in: allowedProductIds };
    }

    // For distributor APIs, only published products
    where.status = 'PUBLISHED';

    const [data, total] = await Promise.all([
      prisma.product.findMany({
        where,
        include: {
          business_unit: {
            select: {
              id: true,
              name: true,
            },
          },
        },
        orderBy: {
          name: 'asc',
        },
      }),
      prisma.product.count({ where }),
    ]);

    return {
      data: data as unknown as ExternalProduct[],
      total,
    };
  }

  async getAllSchedulesForDistributor(
    req: ExternalRequest,
  ): Promise<{ data: ExternalScheduleSummary[]; total: number }> {
    if (!req.distributor) {
      throw new Error('Distributor not authenticated');
    }

    const { settings } = req.distributor;
    const { date_from, date_to } = req.query;

    const allowedBusinessUnitIds = [...new Set(settings.map(s => s.business_unit_id))];
    const allowedProductIds = [...new Set(settings.map(s => s.product_id))];
    const allowedSaleChannelIds = [...new Set(settings.map(s => s.sale_channel_id))];

    if (
      !allowedBusinessUnitIds.length ||
      !allowedProductIds.length ||
      !allowedSaleChannelIds.length
    ) {
      throw new Error(
        'No allowed business units, products or sale channels configured for this distributor',
      );
    }

    const where: any = {
      is_active: true,
      product: {
        is_deleted: false,
      },
      business_unit: {
        is_deleted: false,
        is_active: true,
      },
    };

    if (allowedBusinessUnitIds.length) {
      where.business_unit_id = { in: allowedBusinessUnitIds };
    }
    if (allowedProductIds.length) {
      where.product_id = { in: allowedProductIds };
    }
    if (allowedSaleChannelIds.length) {
      where.sale_channel_id = { in: allowedSaleChannelIds };
    }

    if (date_from && date_to) {
      where.date = {
        gte: new Date(date_from as string),
        lte: new Date(date_to as string),
      };
    } else if (date_from) {
      where.date = {
        gte: new Date(date_from as string),
      };
    } else if (date_to) {
      where.date = {
        lte: new Date(date_to as string),
      };
    }

    const schedules = await prisma.schedule.findMany({
      where,
      include: {
        business_unit: {
          select: {
            id: true,
            name: true,
          },
        },
        sale_channel: {
          select: {
            id: true,
            name: true,
          },
        },
        price_card: {
          select: {
            id: true,
            name: true,
            color: true,
          },
        },
        product: {
          select: {
            id: true,
            name: true,
            description: true,
            is_deleted: true,
          },
        },
        product_time_slot: {
          include: {
            time_slot_range: {
              select: {
                id: true,
                start_time: true,
                end_time: true,
              },
            },
          },
        },
      },
      orderBy: [{ date: 'asc' }, { days_of_week: 'asc' }],
    });

    const data: ExternalScheduleSummary[] = schedules
      .filter(s => !s.product.is_deleted)
      .map(s => ({
        id: s.id,
        business_unit_id: s.business_unit_id,
        sale_channel_id: s.sale_channel_id || undefined,
        product_id: s.product_id,
        date: s.date,
        days_of_week: s.days_of_week,
        time_slots: s.time_slots,
        pricing_rule_id: s.pricing_rule_id || undefined,
        is_active: s.is_active,
        created_at: s.created_at,
        updated_at: s.updated_at,
        product: {
          id: s.product.id,
          name: s.product.name,
          description: s.product.description || undefined,
        },
        product_time_slot: {
          id: s.product_time_slot.id,
          time_slot_range: {
            id: s.product_time_slot.time_slot_range.id,
            start_time: s.product_time_slot.time_slot_range.start_time
              ? (s.product_time_slot.time_slot_range.start_time as Date).toISOString()
              : null,
            end_time: s.product_time_slot.time_slot_range.end_time
              ? (s.product_time_slot.time_slot_range.end_time as Date).toISOString()
              : null,
          },
        },
        business_unit: s.business_unit,
        sale_channel: s.sale_channel || undefined,
        price_card: s.price_card
          ? {
              id: s.price_card.id,
              name: s.price_card.name,
              color: s.price_card.color || '',
            }
          : null,
      }));

    return { data, total: data.length };
  }

  async getBusinessUnitsForDistributor(
    req: ExternalRequest,
  ): Promise<ExternalBusinessUnitsResponse> {
    if (!req.distributor) {
      throw new Error('Distributor not authenticated');
    }

    const { settings } = req.distributor;
    const { search, is_active } = req.query;

    const allowedBusinessUnitIds = [...new Set(settings.map(s => s.business_unit_id))];

    if (!allowedBusinessUnitIds.length) {
      throw new Error('No allowed business units configured for this distributor');
    }

    const where: any = {
      id: { in: allowedBusinessUnitIds },
      is_deleted: false,
    };

    // Default is_active=true for external, unless explicitly filtered
    if (typeof is_active === 'string') {
      if (is_active.toLowerCase() === 'true') {
        where.is_active = true;
      } else if (is_active.toLowerCase() === 'false') {
        where.is_active = false;
      }
    } else {
      where.is_active = true;
    }

    const searchTerm = (search as string | undefined)?.trim();
    if (searchTerm) {
      where.OR = [
        { name: { contains: searchTerm, mode: 'insensitive' } },
        { code: { contains: searchTerm, mode: 'insensitive' } },
        { phone_primary: { contains: searchTerm, mode: 'insensitive' } },
        { email_primary: { contains: searchTerm, mode: 'insensitive' } },
        { registration_number: { contains: searchTerm, mode: 'insensitive' } },
      ];
    }

    const [data, total] = await Promise.all([
      prisma.business_unit.findMany({
        where,
        orderBy: {
          name: 'asc',
        },
      }),
      prisma.business_unit.count({ where }),
    ]);

    return {
      data: data as any,
      total,
    };
  }

  /**
   * Detailed schedule for distributor by date and product id
   * (includes ticket types and classes from price card).
   *
   * NOTE: Implemented here with direct Prisma access to keep scheduler.service generic.
   */
  async getScheduleDetailByDateProductId(
    req: ExternalRequest,
    date: string,
    productId: number,
  ): Promise<ExternalScheduleDetail | null> {
    if (!req.distributor) {
      throw new Error('Distributor not authenticated');
    }

    const { settings } = req.distributor;

    const allowedBusinessUnitIds = [...new Set(settings.map(s => s.business_unit_id))];
    const allowedProductIds = [...new Set(settings.map(s => s.product_id))];
    const allowedSaleChannelIds = [...new Set(settings.map(s => s.sale_channel_id))];

    if (!allowedBusinessUnitIds.length || !allowedProductIds.length) {
      throw new Error('No allowed business units or products configured for this distributor');
    }

    const where: any = {
      is_active: true,
      product_id: productId,
      date: new Date(date),
      product: {
        is_deleted: false,
      },
      business_unit: {
        is_deleted: false,
        is_active: true,
      },
    };

    if (allowedBusinessUnitIds.length) {
      where.business_unit_id = { in: allowedBusinessUnitIds };
    }
    if (allowedProductIds.length) {
      where.product_id = { in: allowedProductIds };
    }
    if (allowedSaleChannelIds.length) {
      where.sale_channel_id = { in: allowedSaleChannelIds };
    }

    const schedules = await prisma.schedule.findMany({
      where,
      include: {
        business_unit: {
          select: {
            id: true,
            name: true,
          },
        },
        sale_channel: {
          select: {
            id: true,
            name: true,
          },
        },
        price_card: true,
        product_time_slot: {
          include: {
            time_slot_range: true,
          },
        },
        product: {
          select: {
            id: true,
            name: true,
            description: true,
          },
        },
      },
    });

    if (!schedules.length) {
      return null;
    }

    // Use base schedule for shared fields (business_unit_id/product_id/date).
    // Sale channel + days_of_week are returned per-slot (inside time_slot_range) as requested.
    const baseSchedule = schedules[0]!;

    // Build time slot ranges from schedules for this date + product.
    // NOTE: key by (time_slot_range_id + schedule_id) so we don't collapse multiple schedules
    // that share the same time_slot_range but differ in sale channel / days_of_week.
    const timeSlotRangeMap = new Map<
      string,
      {
        id: number;
        schedule_id: number;
        sale_channel_id: number;
        sales_channel: string | null;
        days_of_week: string;
        start_time: string | null;
        end_time: string | null;
      }
    >();

    for (const s of schedules) {
      if (!s.product_time_slot?.time_slot_range) continue;
      const ts = s.product_time_slot.time_slot_range;
      const key = `${ts.id}-${s.id}`;
      const existing = timeSlotRangeMap.get(key);
      if (!existing) {
        timeSlotRangeMap.set(key, {
          id: ts.id,
          schedule_id: s.id,
          sale_channel_id: s.sale_channel_id ?? 0,
          sales_channel: s.sale_channel?.name ?? null,
          days_of_week: s.days_of_week,
          start_time: ts.start_time ? (ts.start_time as Date).toISOString() : null,
          end_time: ts.end_time ? (ts.end_time as Date).toISOString() : null,
        });
      }
    }

    const allTimeSlots = Array.from(timeSlotRangeMap.values());

    // Build nested structure: ticket_classes -> ticket_types -> time_slots
    const product_data: ExternalScheduleDetail['product_data'] = [];

    // For now we assume all schedules share the same price card for this product/date,
    // so we use the first schedule that has a price_card_id.
    const scheduleWithPriceCard = schedules.find(s => s.price_card_id);

    if (scheduleWithPriceCard?.price_card_id) {
      const fullPriceCard = await prisma.price_card.findFirst({
        where: {
          id: scheduleWithPriceCard.price_card_id,
          is_deleted: false,
        },
        include: {
          priceCardClasses: {
            include: {
              ticket_class: true,
              priceCardTicketTypes: {
                include: {
                  ticket_type: true,
                },
              },
            },
          },
        },
      });

      if (fullPriceCard) {
        // Group by ticket class
        fullPriceCard.priceCardClasses.forEach(pcClass => {
          const ticket_types: ExternalScheduleDetail['product_data'][0]['ticket_types'] = [];

          // Group ticket types under this class
          pcClass.priceCardTicketTypes.forEach(pcTicketType => {
            ticket_types.push({
              ticket_type: pcTicketType.ticket_type.name,
              ticket_type_id: pcTicketType.ticket_type.id,
              time_slots: [
                {
                  price_card_id: fullPriceCard.id,
                  price: Number(pcTicketType.price),
                  time_slot_range: allTimeSlots,
                },
              ],
            });
          });

          product_data.push({
            ticket_class: pcClass.ticket_class.name,
            ticket_class_id: pcClass.ticket_class.id,
            ticket_types,
          });
        });
      }
    }

    const externalDetail: ExternalScheduleDetail = {
      business_unit_id: baseSchedule.business_unit_id,
      product_id: baseSchedule.product_id,
      date: baseSchedule.date,
      product_data,
    };

    return externalDetail;
  }

  /**
   * Create / update reservation for external distributors.
   * Maps external payload to POS UpsertReservationPayload and calls BookingService.upsertReservation.
   */
  async reserve(req: ExternalRequest, payload: ExternalReservePayload): Promise<any> {
    if (!req.distributor) {
      throw new Error('Distributor not authenticated');
    }

    const { settings } = req.distributor;

    const allowedBusinessUnitIds = [...new Set(settings.map(s => Number(s.business_unit_id)))];
    const allowedProductIds = [...new Set(settings.map(s => Number(s.product_id)))];
    const allowedSaleChannelIds = [...new Set(settings.map(s => Number(s.sale_channel_id)))];

    if (
      !allowedBusinessUnitIds.length ||
      !allowedProductIds.length ||
      !allowedSaleChannelIds.length
    ) {
      throw new Error(
        'No allowed business units, products or sale channels configured for this distributor',
      );
    }

    // Derive organization from the first allowed business unit
    const businessUnit = await prisma.business_unit.findFirst({
      where: {
        id: { in: allowedBusinessUnitIds.map(Number) },
        is_deleted: false,
        is_active: true,
      },
      select: {
        organization_id: true,
      },
    });

    if (!businessUnit) {
      throw new Error('No active business unit found for this distributor');
    }

    // Security: ensure all reservation items are within distributor's allowed products / schedules
    for (const item of payload.reservation_items) {
      if (!allowedProductIds.includes(item.product_id)) {
        throw new Error(`Product ${item.product_id} is not allowed for this distributor`);
      }

      const schedule = await prisma.schedule.findFirst({
        where: {
          id: item.schedule_id,
          product_id: item.product_id,
          business_unit_id: { in: allowedBusinessUnitIds },
          sale_channel_id: { in: allowedSaleChannelIds },
          is_active: true,
        },
      });

      if (!schedule) {
        throw new Error(
          `Schedule ${item.schedule_id} not found or not allowed for product ${item.product_id}`,
        );
      }
    }

    // Map external payload to UpsertReservationPayload expected by BookingService
    const upsertPayload: UpsertReservationPayload = {
      // External API does not currently send customer info; set as empty strings
      customer_name: '',
      email: '',
      phone: '',
      // Mark as external distributor reservation
      source: 'EXTERNAL',
      external_distributor_id: Number(req.distributor.id),
      reservation_items: payload.reservation_items.map(item => ({
        product_id: Number(item.product_id),
        schedule_id: item.schedule_id,
        name: '',
        description: null,
        short_description: null,
        ticket_class: {
          id: item.ticket_class.id,
          name: item.ticket_class.name,
        },
        ticket_type: {
          id: item.ticket_type.id,
          name: item.ticket_type.name,
        },
        // Unit price from external payload; BookingService will overwrite with system price
        price: item.price,
        images: [],
        currency: {
          id: 0,
          name: '',
          code: '',
          symbol: '',
          has_time_slots: true,
          has_addons: true,
        },
        quantity: item.quantity,
        is_deleted: false,
        selected_addons: (item.selcted_addons || []).map(addon => ({
          id: Number(addon.id),
          quantity: addon.quantity,
          price: addon.price,
        })),
      })),
    };

    // Call POS booking service with null user (external distributor)
    const reservation = await bookingService.upsertReservation(null, upsertPayload);

    return reservation;
  }
}
