import { prisma } from '../../../config/prisma';
import {
  GetAllPriceCardsParams,
  CreatePriceCardPayload,
  UpdatePriceCardPayload,
} from './price-cards.types';
import { getPaginationOptions } from '@/utils/pagination';
import { buildPrismaQuery } from '@/utils/queryBuilder';

export class PriceCardService {
  async getAllPriceCards(params: GetAllPriceCardsParams) {
    const { page, limit, search, sort, is_all, is_limited } = params;
    const { skip, take } = getPaginationOptions({ page, limit, is_all }, 10);

    const { where: queryWhere, orderBy } = buildPrismaQuery({
      query: { search, sort },
      searchFields: [{ field: 'color' }],
      filterFields: [{ key: 'is_active', field: 'is_active', type: 'boolean' }],
      sortFields: [
        { key: 'created_at', field: 'created_at' },
        { key: 'updated_at', field: 'updated_at' },
      ],
      defaultSort: { key: 'created_at', sortOrder: 'desc' },
      modelWhereType: prisma.price_card,
    });

    const where: any = {
      ...queryWhere,
      is_deleted: false,
    };

    const selectFields = is_limited
      ? {
          id: true,
          name: true,
          color: true,
          is_active: true,
        }
      : {
          id: true,
          name: true,
          color: true,
          is_active: true,
          created_at: true,
          updated_at: true,
          priceCardClasses: {
            select: {
              ticket_class: {
                select: {
                  id: true,
                  name: true,
                },
              },
            },
          },
        };

    const [priceCards, total] = await Promise.all([
      prisma.price_card.findMany({
        skip,
        take,
        where,
        orderBy,
        select: selectFields,
      }),
      prisma.price_card.count({ where }),
    ]);

    const transformedPriceCards = priceCards.map(pc => ({
      id: pc.id,
      name: pc.name,
      color: pc.color,
      classes: pc.priceCardClasses?.map((pc: any) => pc?.ticket_class?.name) ?? [],
      is_active: pc.is_active,
      created_at: pc.created_at,
      updated_at: pc.updated_at,
    }));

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
          key: 'classes',
          title: 'Classes',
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

  async getPriceCardById(id: string) {
    let priceCard = {};
    if (id !== 'new') {
      const priceCardData = await prisma.price_card.findFirst({
        where: {
          id,
          is_deleted: false,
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

      if (!priceCardData) {
        throw new Error('Price card not found');
      }

      const transformedPriceCard = {
        id: priceCardData.id,
        name: priceCardData.name,
        description: priceCardData.description,
        color: priceCardData.color,
        classes: priceCardData.priceCardClasses.map(pc => ({
          ticket_class_id: pc.ticket_class_id,
          ticket_types: pc.priceCardTicketTypes.map(pt => ({
            ticket_type_id: pt.ticket_type_id,
            price: pt.price,
          })),
        })),
      };

      priceCard = transformedPriceCard;
    }

    return priceCard;
  }

  async createPriceCard(payload: CreatePriceCardPayload, organization_id: string) {
    const { name, description, color, is_active = true, classes } = payload;

    // Validate ticket classes and ticket types
    for (const cardClass of classes) {
      const ticketClass = await prisma.ticket_class.findFirst({
        where: {
          id: cardClass.ticket_class_id,
          is_deleted: false,
          organization_id: organization_id,
        },
      });

      if (!ticketClass) {
        throw new Error(`Ticket class ${cardClass.ticket_class_id} not found`);
      }

      for (const ticketType of cardClass.ticket_types) {
        const ticketTypeRecord = await prisma.ticket_type.findFirst({
          where: {
            id: ticketType.ticket_type_id,
            is_deleted: false,
            organization_id: organization_id,
          },
        });

        if (!ticketTypeRecord) {
          throw new Error(`Ticket type ${ticketType.ticket_type_id} not found`);
        }
      }
    }

    // Create price card with nested relations
    const priceCard = await prisma.price_card.create({
      data: {
        name,
        description,
        color: color ?? null,
        is_active,
        is_deleted: false,
        priceCardClasses: {
          create: classes.map(cardClass => ({
            ticket_class_id: cardClass.ticket_class_id,
            priceCardTicketTypes: {
              create: cardClass.ticket_types.map(tt => ({
                ticket_type_id: tt.ticket_type_id,
                price: tt.price,
              })),
            },
          })),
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

  async updatePriceCard(id: string, payload: UpdatePriceCardPayload, organization_id: string) {
    const existingPriceCard = await prisma.price_card.findFirst({
      where: {
        id,
        is_deleted: false,
      },
    });

    if (!existingPriceCard) {
      throw new Error('Price card not found');
    }

    const updateData: any = {};

    if (payload.name !== undefined) {
      updateData.name = payload.name;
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

    // Handle classes update if provided
    if (payload.classes !== undefined) {
      // Validate ticket classes and ticket types
      for (const cardClass of payload.classes) {
        const ticketClass = await prisma.ticket_class.findFirst({
          where: {
            id: cardClass.ticket_class_id,
            is_deleted: false,
            organization_id: organization_id,
          },
        });

        if (!ticketClass) {
          throw new Error(`Ticket class ${cardClass.ticket_class_id} not found`);
        }

        for (const ticketType of cardClass.ticket_types) {
          const ticketTypeRecord = await prisma.ticket_type.findFirst({
            where: {
              id: ticketType.ticket_type_id,
              is_deleted: false,
              organization_id: organization_id,
            },
          });

          if (!ticketTypeRecord) {
            throw new Error(`Ticket type ${ticketType.ticket_type_id} not found`);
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
            await tx.price_card_class.create({
              data: {
                price_card_id: id,
                ticket_class_id: item.ticket_class_id,
                priceCardTicketTypes: {
                  create: item.ticket_types.map(tt => ({
                    ticket_type_id: tt.ticket_type_id,
                    price: tt.price,
                  })),
                },
              },
            });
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

  async deletePriceCard(id: string) {
    const existingPriceCard = await prisma.price_card.findFirst({
      where: {
        id,
        is_deleted: false,
      },
    });

    if (!existingPriceCard) {
      throw new Error('Price card not found');
    }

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
}
