import { prisma } from '../../../config/prisma';
import {
  GetAllTicketClassesParams,
  TicketClassPayload,
  UpdateTicketClassPayload,
} from './ticket-classes.types';
import { getPaginationOptions } from '@/utils/pagination';
import { buildPrismaQuery } from '@/utils/queryBuilder';

export class TicketClassService {
  async getAllTicketClasses(params: GetAllTicketClassesParams, organization_id: string) {
    const { page, limit, search, sort, is_all, is_limited } = params;
    const { skip, take } = getPaginationOptions({ page, limit, is_all }, 10);

    const { where: queryWhere, orderBy } = buildPrismaQuery({
      query: { search, sort },
      searchFields: [{ field: 'name' }, { field: 'description' }],
      filterFields: [
        { key: 'is_active', field: 'is_active', type: 'boolean' },
        { key: 'business_unit_id', field: 'business_unit_id', type: 'string' },
      ],
      sortFields: [
        { key: 'created_at', field: 'created_at' },
        { key: 'updated_at', field: 'updated_at' },
        { key: 'name', field: 'name' },
      ],
      defaultSort: { key: 'created_at', sortOrder: 'desc' },
      modelWhereType: prisma.ticket_class,
    });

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

  async getTicketClassById(id: string, organization_id: string) {
    let ticketClass = {};
    if (id !== 'new') {
      const ticketClassData = await prisma.ticket_class.findFirst({
        where: { id, is_deleted: false, organization_id: organization_id },
      });

      if (!ticketClassData) {
        throw new Error('Ticket class not found');
      }

      ticketClass = {
        ...ticketClassData,
      };
    }

    // const businessUnitOptions = await prisma.business_unit.findMany({
    //   where: {
    //     is_deleted: false,
    //     is_active: true,
    //     organization_id: organization_id,
    //   },
    //   select: {
    //     id: true,
    //     name: true,
    //   },
    // });

    // const dataToSend = {
    //   pageHeader: {
    //     title: 'Ticket Class',
    //     key: 'ticket_class',
    //   },
    //   formLayout: {
    //     type: 'grid',
    //     columns: 2,
    //   },
    //   formFields: [
    //     {
    //       key: 'business_unit_id',
    //       label: 'Business Unit',
    //       type: 'select',
    //       required: false,
    //       placeholder: 'Select business unit',
    //       options: businessUnitOptions.map(bu => ({
    //         label: bu.name,
    //         value: bu.id,
    //       })),
    //     },
    //     {
    //       key: 'name',
    //       label: 'Name',
    //       type: 'text',
    //       required: true,
    //       placeholder: 'VIP',
    //     },
    //     {
    //       key: 'description',
    //       label: 'Description',
    //       type: 'textarea',
    //       required: false,
    //       placeholder: 'VIP ticket class with premium benefits',
    //     },
    //     {
    //       key: 'is_active',
    //       label: 'Status',
    //       type: 'switch',
    //       required: true,
    //     },
    //   ],
    //   values: ticketClass,
    // };

    return ticketClass;
  }

  async createTicketClass(payload: TicketClassPayload, organization_id: string) {
    const { business_unit_id, name, description, is_active = true } = payload;

    if (business_unit_id) {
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
        is_active,
        is_deleted: false,
        organization_id: organization_id,
      },
    });

    return ticketClass;
  }

  async updateTicketClass(id: string, payload: UpdateTicketClassPayload, organization_id: string) {
    const existingTicketClass = await prisma.ticket_class.findFirst({
      where: {
        id,
        is_deleted: false,
        organization_id: organization_id,
      },
    });

    if (!existingTicketClass) {
      throw new Error('Ticket class not found');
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
          throw new Error('Business unit not found');
        }
      } else {
        nextBusinessUnitId = null;
      }
    }

    const nextName = payload.name ?? existingTicketClass.name;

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
      updateData.name = payload.name;
    }
    if (payload.description !== undefined) {
      updateData.description = payload.description ?? null;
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

  async deleteTicketClass(id: string, organization_id: string) {
    const existingTicketClass = await prisma.ticket_class.findFirst({
      where: {
        id,
        is_deleted: false,
        organization_id: organization_id,
      },
    });

    if (!existingTicketClass) {
      throw new Error('Ticket class not found');
    }

    const deletedTicketClass = await prisma.ticket_class.update({
      where: { id },
      data: {
        is_deleted: true,
        is_active: false,
      },
    });

    return deletedTicketClass;
  }

  /**
   * Get ticket classes for a given ticket type
   * Fetches ticket classes that are associated with the ticket type through:
   * 1. Price card classes -> price card ticket types
   * 2. Reservation items (direct relationship)
   */
  async getTicketClassesByTicketType(ticketTypeId: string, organizationId: string) {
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
    const ticketClassMap = new Map<string, any>();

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
