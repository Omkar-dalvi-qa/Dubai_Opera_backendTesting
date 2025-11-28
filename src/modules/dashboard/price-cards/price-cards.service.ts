import { prisma } from '../../../config/prisma';
import {
  GetAllPriceCardsParams,
  CreatePriceCardPayload,
  UpdatePriceCardPayload,
} from './price-cards.types';
import { getPaginationOptions } from '@/utils/pagination';
import { buildPrismaQuery } from '@/utils/queryBuilder';

export class PriceCardService {
  async getAllPriceCards(params: GetAllPriceCardsParams, organization_id: string) {
    const {
      page,
      limit,
      search,
      sort,
      is_all,
      is_limited,
      business_unit_id,
      location_id,
      sub_location_id,
    } = params;
    const { skip, take } = getPaginationOptions({ page, limit, is_all }, 10);

    const { where: queryWhere, orderBy } = buildPrismaQuery({
      query: { search, sort },
      searchFields: [{ field: 'color' }],
      filterFields: [
        { key: 'is_active', field: 'is_active', type: 'boolean' },
        { key: 'business_unit_id', field: 'business_unit_id', type: 'string' },
        { key: 'location_id', field: 'location_id', type: 'string' },
        { key: 'sub_location_id', field: 'sub_location_id', type: 'string' },
      ],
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
      business_unit: {
        organization_id: organization_id,
      },
    };

    if (business_unit_id) {
      where.business_unit_id = business_unit_id;
    }
    if (location_id) {
      where.location_id = location_id;
    }
    if (sub_location_id) {
      where.sub_location_id = sub_location_id;
    }

    const selectFields = is_limited
      ? {
          id: true,
          business_unit_id: true,
          location_id: true,
          sub_location_id: true,
          color: true,
          is_active: true,
        }
      : {
          id: true,
          business_unit_id: true,
          location_id: true,
          sub_location_id: true,
          capacity_business_unit: true,
          capacity_location: true,
          capacity_sub_location: true,
          color: true,
          is_active: true,
          created_at: true,
          updated_at: true,
          business_unit: {
            select: {
              id: true,
              name: true,
            },
          },
          location: {
            select: {
              id: true,
              name: true,
            },
          },
          sub_location: {
            select: {
              id: true,
              name: true,
            },
          },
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
      business_unit: pc.business_unit?.name,
      location: pc.location?.name,
      sub_location: pc.sub_location?.name,
      capacity_business_unit: pc.capacity_business_unit,
      capacity_location: pc.capacity_location,
      capacity_sub_location: pc.capacity_sub_location,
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
          {
            key: 'business_unit_id',
            label: 'Business Unit',
            type: 'string',
          },
          {
            key: 'location_id',
            label: 'Location',
            type: 'string',
          },
          {
            key: 'sub_location_id',
            label: 'Sub Location',
            type: 'string',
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
          key: 'business_unit',
          title: 'Business Unit',
          type: 'text',
          width: 150,
          sortable: false,
        },
        {
          key: 'location',
          title: 'Location',
          type: 'text',
          width: 150,
          sortable: false,
        },
        {
          key: 'sub_location',
          title: 'Sub Location',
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

  async getPriceCardById(id: string, organization_id: string) {
    let priceCard = {};
    if (id !== 'new') {
      const priceCardData = await prisma.price_card.findFirst({
        where: {
          id,
          is_deleted: false,
          business_unit: {
            organization_id: organization_id,
          },
        },
        include: {
          business_unit: {
            select: {
              id: true,
              name: true,
            },
          },
          location: {
            select: {
              id: true,
              name: true,
            },
          },
          sub_location: {
            select: {
              id: true,
              name: true,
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
        throw new Error('Price card not found');
      }

      const transformedPriceCard = {
        id: priceCardData.id,
        business_unit_id: priceCardData.business_unit_id,
        location_id: priceCardData.location_id,
        sub_location_id: priceCardData.sub_location_id,
        capacity_business_unit: priceCardData.capacity_business_unit,
        capacity_location: priceCardData.capacity_location,
        capacity_sub_location: priceCardData.capacity_sub_location,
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
    const {
      business_unit_id,
      location_id,
      sub_location_id,
      capacity_business_unit,
      capacity_location,
      capacity_sub_location,
      color,
      is_active = true,
      classes,
    } = payload;

    // Validate business unit exists and belongs to organization
    const businessUnit = await prisma.business_unit.findFirst({
      where: {
        id: business_unit_id,
        is_deleted: false,
        organization_id: organization_id,
      },
    });

    if (!businessUnit) {
      throw new Error('Business unit not found');
    }

    // Validate location exists and belongs to business unit (if provided)
    if (location_id) {
      const location = await prisma.location.findFirst({
        where: {
          id: location_id,
          is_deleted: false,
          business_unit_id: business_unit_id,
        },
      });

      if (!location) {
        throw new Error('Location not found');
      }

      // Validate sub location exists and belongs to location (if provided)
      if (sub_location_id) {
        const subLocation = await prisma.sub_location.findFirst({
          where: {
            id: sub_location_id,
            is_deleted: false,
            location_id: location_id,
          },
        });

        if (!subLocation) {
          throw new Error('Sub location not found');
        }
      }
    } else if (sub_location_id) {
      // If sub_location_id is provided but location_id is not, that's invalid
      throw new Error('Sub location requires a location');
    }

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
        business_unit_id,
        location_id: location_id ?? null,
        sub_location_id: sub_location_id ?? null,
        capacity_business_unit: capacity_business_unit ?? null,
        capacity_location: capacity_location ?? null,
        capacity_sub_location: capacity_sub_location ?? null,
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
        business_unit: {
          select: {
            id: true,
            name: true,
          },
        },
        location: {
          select: {
            id: true,
            name: true,
          },
        },
        sub_location: {
          select: {
            id: true,
            name: true,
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

    return priceCard;
  }

  async updatePriceCard(id: string, payload: UpdatePriceCardPayload, organization_id: string) {
    const existingPriceCard = await prisma.price_card.findFirst({
      where: {
        id,
        is_deleted: false,
        business_unit: {
          organization_id: organization_id,
        },
      },
    });

    if (!existingPriceCard) {
      throw new Error('Price card not found');
    }

    const updateData: any = {};

    // Validate and update business unit if provided
    if (payload.business_unit_id !== undefined) {
      const businessUnit = await prisma.business_unit.findFirst({
        where: {
          id: payload.business_unit_id,
          is_deleted: false,
          organization_id: organization_id,
        },
      });

      if (!businessUnit) {
        throw new Error('Business unit not found');
      }
      updateData.business_unit_id = payload.business_unit_id;
    }

    // Validate and update location if provided
    if (payload.location_id !== undefined) {
      if (payload.location_id === null) {
        // Allow setting location_id to null
        updateData.location_id = null;
        // If location is null, sub_location should also be null
        updateData.sub_location_id = null;
      } else {
        const businessUnitId = payload.business_unit_id ?? existingPriceCard.business_unit_id;
        const location = await prisma.location.findFirst({
          where: {
            id: payload.location_id,
            is_deleted: false,
            business_unit_id: businessUnitId,
          },
        });

        if (!location) {
          throw new Error('Location not found');
        }
        updateData.location_id = payload.location_id;
      }
    }

    // Validate and update sub location if provided
    if (payload.sub_location_id !== undefined) {
      if (payload.sub_location_id === null) {
        // Allow setting sub_location_id to null
        updateData.sub_location_id = null;
      } else {
        const locationId = payload.location_id ?? existingPriceCard.location_id ?? null;
        if (!locationId) {
          throw new Error('Sub location requires a location');
        }
        const subLocation = await prisma.sub_location.findFirst({
          where: {
            id: payload.sub_location_id,
            is_deleted: false,
            location_id: locationId,
          },
        });

        if (!subLocation) {
          throw new Error('Sub location not found');
        }
        updateData.sub_location_id = payload.sub_location_id;
      }
    }

    if (payload.capacity_business_unit !== undefined) {
      updateData.capacity_business_unit = payload.capacity_business_unit ?? null;
    }
    if (payload.capacity_location !== undefined) {
      updateData.capacity_location = payload.capacity_location ?? null;
    }
    if (payload.capacity_sub_location !== undefined) {
      updateData.capacity_sub_location = payload.capacity_sub_location ?? null;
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

  async deletePriceCard(id: string, organization_id: string) {
    const existingPriceCard = await prisma.price_card.findFirst({
      where: {
        id,
        is_deleted: false,
        business_unit: {
          organization_id: organization_id,
        },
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
