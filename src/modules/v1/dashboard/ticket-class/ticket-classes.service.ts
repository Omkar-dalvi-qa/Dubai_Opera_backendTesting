import { prisma } from '@/config/prisma';
import { Prisma } from '@prisma/client';
import {
  GetAllTicketClassesParams,
  TicketClassPayload,
  UpdateTicketClassPayload,
} from './ticket-classes.types';
import { getPaginationOptions } from '@/utils/pagination';
import { buildPrismaQuery } from '@/utils/queryBuilder';

export class TicketClassService {
  private async assertTicketClassNotUsedInUpcomingSchedule(
    tx: Prisma.TransactionClient | typeof prisma,
    ticketClassId: number,
  ) {
    console.log('ticketClassId', ticketClassId);
    const now = new Date();
    const startOfTodayUtc = new Date(
      Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate(), 0, 0, 0, 0),
    );
    const startOfTomorrowUtc = new Date(startOfTodayUtc.getTime() + 24 * 60 * 60 * 1000);

    const hasFutureScheduleUsage = await tx.schedule.findFirst({
      where: {
        is_deleted: false,
        is_active: true,
        start_datetime: { gte: startOfTomorrowUtc },
        OR: [
          {
            schedulePriceCards: {
              some: {
                price_card: {
                  priceCardClasses: {
                    some: {
                      ticket_class_id: ticketClassId,
                    },
                  },
                },
              },
            },
          },
          {
            eventPricingSchedules:{
              some: {
                event_pricing:{
                  ticket_class_id: ticketClassId,
                },
              },
            }
          }
        ],
      },
      select: { id: true },
    });
    if (hasFutureScheduleUsage) {
      throw new Error(
        'Ticket class cannot be deleted because it is used in a price card for an upcoming schedule',
      );
    }

    const todayScheduleRows = await tx.schedule.findMany({
      where: {
        is_deleted: false,
        is_active: true,
        start_datetime: { gte: startOfTodayUtc, lt: startOfTomorrowUtc },
        // price_card: {
        //   is: {
        //     priceCardClasses: {
        //       some: { ticket_class_id: ticketClassId },
        //     },
        //   },
        // },
        OR: [
          {
            schedulePriceCards: {
              some: {
                price_card: {
                  priceCardClasses: {
                    some: {
                      ticket_class_id: ticketClassId,
                    },
                  },
                },
              },
            },
          },
          {
            eventPricingSchedules:{
              some: {
                event_pricing:{
                  ticket_class_id: ticketClassId,
                },
              },
            }
          }
        ],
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
    const hasTodayUpcomingScheduleUsage = todayScheduleRows.some(schedule => {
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
    if (hasTodayUpcomingScheduleUsage) {
      throw new Error(
        'Ticket class cannot be deleted because it is used in a price card for an upcoming schedule1',
      );
    }
  }

  async getAllTicketClasses(params: GetAllTicketClassesParams, organization_id: number) {
    const { page, limit, search, sort, is_all, is_limited, is_active } = params;
    const { skip, take } = getPaginationOptions({ page, limit, is_all }, 10);

    const { where: queryWhere, orderBy } = buildPrismaQuery({
      query: { search, sort, is_active },
      searchFields: [{ field: 'name' }, { field: 'description' }],
      filterFields: [
        { key: 'is_active', field: 'is_active', type: 'boolean' },
        { key: 'business_unit_id', field: 'business_unit_id', type: 'number' },
      ],
      sortFields: [
        { key: 'created_at', field: 'created_at' },
        { key: 'updated_at', field: 'updated_at' },
        { key: 'name', field: 'name' },
        { key: 'is_active', field: 'is_active' },
      ],
      defaultSort: { key: 'created_at', sortOrder: 'desc' },
      modelWhereType: prisma.ticket_class,
    });

    if (is_all === true) {
      queryWhere.AND.push({ is_active: true });
    }

    const where = {
      ...queryWhere,
      is_deleted: false,
      organization_id: organization_id,
      // ...(typeof business_unit_id !== 'undefined' ? { business_unit_id: business_unit_id ?? null } : {}),
    };

    const selectFields = is_limited
      ? {
          id: true,
          name: true,
        }
      : {
          id: true,
          name: true,
          description: true,
          color: true,
          is_active: true,
          created_at: true,
          updated_at: true,
        };

    const [ticketClasses, total] = await Promise.all([
      prisma.ticket_class.findMany({
        skip,
        take,
        where,
        orderBy,
        select: selectFields,
      }),
      prisma.ticket_class.count({ where }),
    ]);

    const dataToSend = {
      pageHeader: {
        title: 'Ticket Classes',
        key: 'ticket_classes',
        showSearch: true,
        showAdd: true,
        addType: 'page', // drawer,modal,page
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
          key: 'name',
          title: 'Name',
          type: 'text',
          width: 150,
          sortable: true,
        },
        {
          key: 'description',
          title: 'Description',
          type: 'text',
          width: 200,
          sortable: false,
        },
        {
          key: 'color',
          title: 'Color',
          type: 'color',
          width: 80,
          sortable: false,
        },
        {
          key: 'is_active',
          title: 'Active',
          type: 'boolean',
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
      data: ticketClasses,
    };

    return { ticketClasses: dataToSend, total };
  }

  async getTicketClassById(id: number, organization_id: number) {
    const ticketClassData = await prisma.ticket_class.findFirst({
      where: { id, is_deleted: false, organization_id: organization_id },
    });

    if (!ticketClassData) {
      throw new Error('Ticket class was not found');
    }

    const ticketClass = {
      ...ticketClassData,
    };

    return ticketClass;
  }

  async createTicketClass(payload: TicketClassPayload, organization_id: number) {
    const { business_unit_id, description, color, is_active = true } = payload;
    const name = payload.name.trim().toUpperCase();

    if (business_unit_id) {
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
    }

    const duplicateName = await prisma.ticket_class.findFirst({
      where: {
        name,
        is_deleted: false,
        organization_id: organization_id,
      },
    });

    if (duplicateName) {
      throw new Error('Ticket class name already exists for this business unit');
    }

    const ticketClass = await prisma.ticket_class.create({
      data: {
        name,
        description: description ?? null,
        color: color ?? null,
        is_active,
        is_deleted: false,
        organization_id: organization_id,
      },
    });

    return ticketClass;
  }

  async updateTicketClass(id: number, payload: UpdateTicketClassPayload, organization_id: number) {
    const existingTicketClass = await prisma.ticket_class.findFirst({
      where: {
        id,
        is_deleted: false,
        organization_id: organization_id,
      },
    });

    if (!existingTicketClass) {
      throw new Error('Ticket class was not found');
    }

    let nextBusinessUnitId =
      payload.business_unit_id !== undefined ? (payload.business_unit_id ?? null) : null;

    if (payload.business_unit_id !== undefined) {
      if (payload.business_unit_id) {
        const businessUnit = await prisma.business_unit.findFirst({
          where: {
            id: payload.business_unit_id,
            is_deleted: false,
            organization_id: organization_id,
          },
        });

        if (!businessUnit) {
          throw new Error('Business unit was not found');
        }
      } else {
        nextBusinessUnitId = null;
      }
    }

    const nextName =
      payload.name !== undefined ? payload.name.trim().toUpperCase() : existingTicketClass.name;

    const duplicateName = await prisma.ticket_class.findFirst({
      where: {
        id: { not: id },
        name: nextName,
        is_deleted: false,
        organization_id: organization_id,
      },
    });

    if (duplicateName) {
      throw new Error('Ticket class name already exists for this business unit');
    }

    const updateData: any = {};

    if (payload.business_unit_id !== undefined) {
      updateData.business_unit_id = nextBusinessUnitId;
    }
    if (payload.name !== undefined) {
      updateData.name = nextName;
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

    const updatedTicketClass = await prisma.ticket_class.update({
      where: { id },
      data: updateData,
    });

    return updatedTicketClass;
  }

  async deleteTicketClass(id: number, organization_id: number) {
    const existingTicketClass = await prisma.ticket_class.findFirst({
      where: {
        id,
        is_deleted: false,
        organization_id: organization_id,
      },
    });

    if (!existingTicketClass) {
      throw new Error('Ticket class was not found');
    }

    await this.assertTicketClassNotUsedInUpcomingSchedule(prisma, id);

    const deletedTicketClass = await prisma.ticket_class.update({
      where: { id },
      data: {
        is_deleted: true,
        is_active: false,
      },
    });

    return deletedTicketClass;
  }

  async deleteTicketClassBulk(ids: number[], organization_id: number) {
    if (!ids.length) {
      return { count: 0 };
    }

    let count = 0;
    await prisma.$transaction(async tx => {
      for (const id of ids) {
        const existingTicketClass = await tx.ticket_class.findFirst({
          where: {
            id,
            organization_id,
            is_deleted: false,
          },
        });
        if (!existingTicketClass) continue;

        await this.assertTicketClassNotUsedInUpcomingSchedule(tx, id);

        await tx.ticket_class.update({
          where: { id },
          data: { is_deleted: true, is_active: false },
        });
        count += 1;
      }
    });

    return { count };
  }

  /**
   * Get ticket classes for a given ticket type
   * Fetches ticket classes that are associated with the ticket type through:
   * 1. Price card classes -> price card ticket types
   * 2. Reservation items (direct relationship)
   */
  async getTicketClassesByTicketType(ticketTypeId: number, organizationId: number) {
    if (!ticketTypeId) {
      return [];
    }

    // Get ticket classes from price card ticket types
    const priceCardClasses = await prisma.price_card_ticket_types.findMany({
      where: {
        ticket_type_id: ticketTypeId,
        price_card_class: {
          ticket_class: {
            is_deleted: false,
            is_active: true,
            organization_id: organizationId,
          },
        },
      },
      select: {
        price_card_class: {
          select: {
            ticket_class: {
              select: {
                id: true,
                name: true,
                description: true,
                is_active: true,
              },
            },
          },
        },
      },
      distinct: ['price_card_class_id'],
    });

    // Get ticket classes from reservation items
    const reservationClasses = await prisma.reservation_item.findMany({
      where: {
        ticket_type_id: ticketTypeId,
        reservation: {
          is_deleted: false,
        },
      },
      select: {
        ticket_class_id: true,
        ticket_class: {
          select: {
            id: true,
            name: true,
            description: true,
            is_active: true,
          },
        },
      },
      distinct: ['ticket_class_id'],
    });

    // Combine and deduplicate ticket classes
    const ticketClassMap = new Map<number, any>();

    // Add from price card classes
    priceCardClasses.forEach(pctt => {
      const ticketClass = pctt.price_card_class?.ticket_class;
      if (ticketClass && ticketClass.is_active) {
        ticketClassMap.set(ticketClass.id, {
          id: ticketClass.id,
          name: ticketClass.name,
          description: ticketClass.description,
        });
      }
    });

    // Add from reservation items
    reservationClasses.forEach(item => {
      if (item.ticket_class && item.ticket_class.is_active) {
        ticketClassMap.set(item.ticket_class.id, {
          id: item.ticket_class.id,
          name: item.ticket_class.name,
          description: item.ticket_class.description,
        });
      }
    });

    return Array.from(ticketClassMap.values());
  }
}
