import { AuthenticatedRequest } from '@/middleware/authmiddleware';
import { Prisma } from '@prisma/client';
import { prisma } from '@/config/prisma';
import {
  GetAllPriceCardsParams,
  CreatePriceCardPayload,
  UpdatePriceCardPayload,
} from './price-cards.types';
import { getPaginationOptions } from '@/utils/pagination';
import { buildPrismaQuery } from '@/utils/queryBuilder';
import { isBusinessUnitUser } from '@/utils/commonFunctions';

export class PriceCardService {
  private async assertNoUpcomingScheduleUsage(
    tx: Prisma.TransactionClient | typeof prisma,
    priceCardId: number,
  ) {
    const now = new Date();
    const startOfTodayUtc = new Date(
      Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate(), 0, 0, 0, 0),
    );
    const startOfTomorrowUtc = new Date(startOfTodayUtc.getTime() + 24 * 60 * 60 * 1000);

    const futureDayUsage = await tx.schedule.findFirst({
      where: {
        // price_card_id: priceCardId,
        schedulePriceCards: {
          some: {
            price_card_id: priceCardId,
          },
        },
        is_deleted: false,
        is_active: true,
        start_datetime: { gte: startOfTomorrowUtc },
      },
      select: { id: true },
    });
    if (futureDayUsage) {
      throw new Error(
        'Price card cannot be deleted because it is used in an upcoming schedule',
      );
    }

    const todaySchedules = await tx.schedule.findMany({
      where: {
        // price_card_id: priceCardId,
        schedulePriceCards: {
          some: {
            price_card_id: priceCardId,
          },
        },
        is_deleted: false,
        is_active: true,
        start_datetime: { gte: startOfTodayUtc, lt: startOfTomorrowUtc },
      },
      select: {
        start_datetime: true,
        product_time_slot: {
          select: {
            time_slot_range: {
              select: {
                start_time: true,
              },
            },
          },
        },
      },
    });

    const hasUpcomingToday = todaySchedules.some(schedule => {
      const scheduleDate = schedule?.start_datetime ? new Date(schedule.start_datetime) : null;
      if (!scheduleDate || Number.isNaN(scheduleDate.getTime())) return false;
      const startTime = schedule?.product_time_slot?.time_slot_range?.start_time
        ? new Date(schedule.product_time_slot.time_slot_range.start_time)
        : null;
      const startDateTime = new Date(scheduleDate);
      if (startTime && !Number.isNaN(startTime.getTime())) {
        startDateTime.setUTCHours(startTime.getUTCHours(), startTime.getUTCMinutes(), 0, 0);
      } else {
        startDateTime.setUTCHours(23, 59, 59, 999);
      }
      return startDateTime >= now;
    });

    if (hasUpcomingToday) {
      throw new Error(
        'Price card cannot be deleted because it is used in an upcoming schedule',
      );
    }
  }

  async getAllPriceCards(params: GetAllPriceCardsParams, user: AuthenticatedRequest['user']) {
    const { page, limit, search, sort, is_all, is_limited, business_unit_id, is_active } = params;
    const { business_unit } = user.data_scope;
    const { skip, take } = getPaginationOptions({ page, limit, is_all }, 10);

    const { where: queryWhere, orderBy } = buildPrismaQuery({
      query: { search, sort, is_active },
      searchFields: [{ field: 'color' }, { field: 'name' }],
      filterFields: [{ key: 'is_active', field: 'is_active', type: 'boolean' }],
      sortFields: [
        { key: 'created_at', field: 'created_at' },
        { key: 'updated_at', field: 'updated_at' },
        { key: 'name', field: 'name' },
        { key: 'is_active', field: 'is_active' },
        { key: 'business_unit_id', field: 'business_unit_id' },
      ],
      defaultSort: { key: 'created_at', sortOrder: 'desc' },
      modelWhereType: prisma.price_card,
    });

    if (is_all === true) {
      queryWhere.AND.push({ is_active: true });
    }

    const where: any = {
      ...queryWhere,
      is_deleted: false,
    };

    const selectFields = {
      id: true,
      name: true,
      color: true,
      is_active: true,
      business_unit: {
        select: {
          id: true,
          name: true,
        },
      },
      price_on_class: true,
      priceCardClasses: {
        select: {
          price: true,
          ticket_class: {
            select: {
              id: true,
              name: true,
            },
          },
          priceCardTicketTypes: {
            select: {
              ticket_type: {
                select: {
                  id: true,
                  name: true,
                },
              },
            },
          },
        },
      },
    };

    const whereClause: any = {
      ...where,
    };

    // If caller passes business_unit_id (e.g. product default BU), filter to that BU.
    // Enforce BU-scoped users can only request BUs in their scope.
    if (business_unit_id !== undefined) {
      if (isBusinessUnitUser(user.data_scope)) {
        const allowed = Array.isArray(business_unit)
          ? business_unit.map((id: any) => Number(id)).filter((id: any) => Number.isFinite(id))
          : [];
        if (!allowed.includes(business_unit_id)) {
          throw new Error('You do not have access to this business unit');
        }
      }
      whereClause.business_unit_id = business_unit_id;
    } else if (isBusinessUnitUser(user.data_scope)) {
      whereClause.business_unit_id = { in: business_unit };
    }

    const [priceCards, total] = await Promise.all([
      prisma.price_card.findMany({
        skip,
        take,
        where: whereClause,
        orderBy,
        select: selectFields,
      }),
      prisma.price_card.count({ where: whereClause }),
    ]);

    const transformedPriceCards = priceCards.map(pc => {
      // Collect all ticket types from all classes
      const allTicketTypes: string[] = [];
      pc.priceCardClasses?.forEach((priceCardClass: any) => {
        priceCardClass.priceCardTicketTypes?.forEach((ptt: any) => {
          if (ptt?.ticket_type?.name && !allTicketTypes.includes(ptt.ticket_type.name)) {
            allTicketTypes.push(ptt.ticket_type.name);
          }
        });
      });

      return {
        id: pc.id,
        name: pc.name,
        color: pc.color,
        business_unit: (pc as any).business_unit?.name || null,
        classes: pc.priceCardClasses?.map((pc: any) => pc?.ticket_class?.name) ?? [],
        ticket_types: allTicketTypes,
        is_active: pc.is_active,
      };
    });

    const dataToSend = {
      pageHeader: {
        title: 'Price Cards',
        key: 'price_cards',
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
          key: 'color',
          title: 'Color',
          type: 'text',
          width: 100,
          sortable: false,
        },
        {
          key: 'name',
          title: 'Name',
          type: 'text',
          width: 150,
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
          key: 'classes',
          title: 'Classes',
          type: 'badge',
          width: 150,
          sortable: false,
        },
        {
          key: 'ticket_types',
          title: 'Ticket Types',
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
      data: is_limited ? priceCards : transformedPriceCards,
    };

    return { priceCards: dataToSend, total };
  }

  async getPriceCardById(id: number) {
    const priceCardData = await prisma.price_card.findFirst({
      where: {
        id,
        is_deleted: false,
      },
      include: {
        business_unit: {
          include: {
            country: {
              include: {
                currency: {
                  select: {
                    id: true,
                    code: true,
                    symbol: true,
                  },
                },
              },
            },
          },
        },
        priceCardClasses: {
          include: {
            ticket_class: {
              select: {
                id: true,
                name: true,
              },
            },
            priceCardTicketTypes: {
              include: {
                ticket_type: {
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

    if (!priceCardData) {
      throw new Error('Price card was not found');
    }

    const bu = priceCardData.business_unit as any;
    const currency = bu?.country?.currency
      ? { id: bu.country.currency.id, code: bu.country.currency.code, symbol: bu.country.currency.symbol }
      : null;

    const transformedPriceCard = {
      id: priceCardData.id,
      name: priceCardData.name,
      description: priceCardData.description,
      color: priceCardData.color,
      price_on_class: priceCardData.price_on_class,
      business_unit_id: priceCardData.business_unit_id,
      business_unit: priceCardData.business_unit ? {
        id: priceCardData.business_unit.id,
        name: priceCardData.business_unit.name,
      } : null,
      currency,
      is_active: priceCardData.is_active,
      created_at: priceCardData.created_at,
      updated_at: priceCardData.updated_at,
      classes: priceCardData.priceCardClasses.map(pc => ({
        ticket_class_id: pc.ticket_class_id,
        class_price:
          priceCardData.price_on_class && pc.price != null
            ? Number(pc.price)
            : undefined,
        ticket_class: pc.ticket_class
          ? {
              id: pc.ticket_class.id,
              name: pc.ticket_class.name,
            }
          : null,
        ticket_types: pc.priceCardTicketTypes.map(pt => ({
          ticket_type_id: pt.ticket_type_id,
          ticket_type: pt.ticket_type
            ? {
                id: pt.ticket_type.id,
                name: pt.ticket_type.name,
              }
            : null,
          price: pt.price,
        })),
      })),
    };

    return transformedPriceCard;
  }

  async createPriceCard(payload: CreatePriceCardPayload, organization_id: number) {
    const name = payload.name.trim().toUpperCase();
    const {
      description,
      color,
      is_active = true,
      classes,
      business_unit_id,
      price_on_class = true,
    } = payload;

    if (!business_unit_id) {
      throw new Error('Business unit is required');
    }

    const businessUnit = await prisma.business_unit.findFirst({
      where: {
        id: business_unit_id,
        is_deleted: false,
        organization_id: organization_id,
      },
    });
    if (!businessUnit) {
      throw new Error('Business unit was not found');
    }

    for (const cardClass of classes) {
      const ticketClass = await prisma.ticket_class.findFirst({
        where: {
          id: cardClass.ticket_class_id,
          is_deleted: false,
          organization_id: organization_id,
        },
      });

      if (!ticketClass) {
        throw new Error('Ticket class was not found');
      }

      if (price_on_class) {
        const raw = cardClass.class_price;
        if (raw === undefined || raw === null || Number.isNaN(Number(raw))) {
          throw new Error('Each ticket class requires class_price when pricing per class');
        }
      } else {
        const ticketTypes = cardClass.ticket_types || [];
        if (!ticketTypes.length) {
          throw new Error('Each ticket class must include at least one ticket type when pricing per ticket type');
        }
        for (const ticketType of ticketTypes) {
          const ticketTypeRecord = await prisma.ticket_type.findFirst({
            where: {
              id: ticketType.ticket_type_id,
              is_deleted: false,
              organization_id: organization_id,
            },
          });

          if (!ticketTypeRecord) {
            throw new Error('Ticket type was not found');
          }
        }
      }
    }

    // Create price card with nested relations
    const priceCard = await prisma.price_card.create({
      data: {
        business_unit_id: businessUnit.id,
        name,
        description,
        color: color ?? null,
        price_on_class,
        is_active,
        is_deleted: false,
        priceCardClasses: {
          create: classes.map(cardClass => {
            const base = {
              ticket_class_id: cardClass.ticket_class_id,
              price: price_on_class
                ? new Prisma.Decimal(Number(cardClass.class_price))
                : null,
            };
            if (price_on_class) {
              return base;
            }
            return {
              ...base,
              priceCardTicketTypes: {
                create: (cardClass.ticket_types || []).map(tt => ({
                  ticket_type_id: tt.ticket_type_id,
                  price: new Prisma.Decimal(Number(tt.price)),
                })),
              },
            };
          }),
        },
      },
      include: {
        priceCardClasses: {
          include: {
            ticket_class: {
              select: {
                id: true,
                name: true,
              },
            },
            priceCardTicketTypes: {
              include: {
                ticket_type: {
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

    return priceCard;
  }

  async updatePriceCard(id: number, payload: UpdatePriceCardPayload, organization_id: number) {

    const existingPriceCard = await prisma.price_card.findFirst({
      where: {
        id,
        is_deleted: false,
      },
    });

    if (!existingPriceCard) {
      throw new Error('Price card was not found');
    }

    const updateData: any = {};

    if (payload.name !== undefined) {
      updateData.name = payload.name.trim().toUpperCase();
    }
    if (payload.description !== undefined) {
      updateData.description = payload.description ?? null;
    }
    if (payload.color !== undefined) {
      updateData.color = payload.color ?? null;
    }
    if (payload.is_active !== undefined) {
      updateData.is_active = payload.is_active;
    }
    if (payload.business_unit_id !== undefined) {
      updateData.business_unit_id = payload.business_unit_id;
    }
    if (payload.price_on_class !== undefined) {
      updateData.price_on_class = payload.price_on_class;
    }

    // Handle classes update if provided
    if (payload.classes !== undefined) {
      const price_on_class =
        payload.price_on_class !== undefined
          ? payload.price_on_class
          : existingPriceCard.price_on_class;

      for (const cardClass of payload.classes) {
        const ticketClass = await prisma.ticket_class.findFirst({
          where: {
            id: cardClass.ticket_class_id,
            is_deleted: false,
            organization_id: organization_id,
          },
        });

        if (!ticketClass) {
          throw new Error('Ticket class was not found');
        }

        if (price_on_class) {
          const raw = cardClass.class_price;
          if (raw === undefined || raw === null || Number.isNaN(Number(raw))) {
            throw new Error('Each ticket class requires class_price when pricing per class');
          }
        } else {
          const ticketTypes = cardClass.ticket_types || [];
          if (!ticketTypes.length) {
            throw new Error('Each ticket class must include at least one ticket type when pricing per ticket type');
          }
          for (const ticketType of ticketTypes) {
            const ticketTypeRecord = await prisma.ticket_type.findFirst({
              where: {
                id: ticketType.ticket_type_id,
                is_deleted: false,
                organization_id: organization_id,
              },
            });

            if (!ticketTypeRecord) {
              throw new Error('Ticket type was not found');
            }
          }
        }
      }

      // Delete existing classes and create new ones
      await prisma.$transaction(async tx => {
        // Delete existing ticket types
        const existingClasses = await tx.price_card_class.findMany({
          where: { price_card_id: id },
          select: { id: true },
        });

        for (const existingClass of existingClasses) {
          await tx.price_card_ticket_types.deleteMany({
            where: { price_card_class_id: existingClass.id },
          });
        }

        // Delete existing classes
        await tx.price_card_class.deleteMany({
          where: { price_card_id: id },
        });

        if (payload.classes && payload.classes.length > 0) {
          for (const item of payload.classes) {
            const base = {
              price_card_id: id,
              ticket_class_id: item.ticket_class_id,
              price: price_on_class
                ? new Prisma.Decimal(Number(item.class_price))
                : null,
            };
            if (price_on_class) {
              await tx.price_card_class.create({ data: base });
            } else {
              await tx.price_card_class.create({
                data: {
                  ...base,
                  priceCardTicketTypes: {
                    create: (item.ticket_types || []).map(tt => ({
                      ticket_type_id: tt.ticket_type_id,
                      price: new Prisma.Decimal(Number(tt.price)),
                    })),
                  },
                },
              });
            }
          }
        }
      });
    }

    const updatedPriceCard = await prisma.price_card.update({
      where: { id },
      data: updateData,
    });

    return updatedPriceCard;
  }

  async deletePriceCard(id: number) {
    const existingPriceCard = await prisma.price_card.findFirst({
      where: {
        id,
        is_deleted: false,
      },
    });

    if (!existingPriceCard) {
      throw new Error('Price card was not found');
    }

    await this.assertNoUpcomingScheduleUsage(prisma, id);

    // Delete nested relations first
    await prisma.$transaction(async tx => {
      const existingClasses = await tx.price_card_class.findMany({
        where: { price_card_id: id },
        select: { id: true },
      });

      for (const existingClass of existingClasses) {
        await tx.price_card_ticket_types.deleteMany({
          where: { price_card_class_id: existingClass.id },
        });
      }

      await tx.price_card_class.deleteMany({
        where: { price_card_id: id },
      });

      await tx.price_card.update({
        where: { id },
        data: {
          is_deleted: true,
          is_active: false,
        },
      });
    });

    const deletedPriceCard = await prisma.price_card.findFirst({
      where: { id },
    });

    return deletedPriceCard;
  }

  async deletePriceCardBulk(ids: number[]) {
    if (!ids.length) {
      return { count: 0 };
    }

    let count = 0;
    await prisma.$transaction(async tx => {
      for (const id of ids) {
        const existingPriceCard = await tx.price_card.findFirst({
          where: { id, is_deleted: false },
        });
        if (!existingPriceCard) continue;

        await this.assertNoUpcomingScheduleUsage(tx, id);

        const existingClasses = await tx.price_card_class.findMany({
          where: { price_card_id: id },
          select: { id: true },
        });

        for (const existingClass of existingClasses) {
          await tx.price_card_ticket_types.deleteMany({
            where: { price_card_class_id: existingClass.id },
          });
        }

        await tx.price_card_class.deleteMany({
          where: { price_card_id: id },
        });

        await tx.price_card.update({
          where: { id },
          data: { is_deleted: true, is_active: false },
        });
        count += 1;
      }
    });

    return { count };
  }
}
