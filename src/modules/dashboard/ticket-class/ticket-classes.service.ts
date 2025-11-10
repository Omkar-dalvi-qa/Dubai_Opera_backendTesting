import { prisma } from '../../../config/prisma';
import {
  GetAllTicketClassesParams,
  TicketClassPayload,
  UpdateTicketClassPayload,
} from './ticket-classes.types';

export class TicketClassService {
  async getAllTicketClasses(params: GetAllTicketClassesParams) {
    const { page, limit, search, is_all, sortBy, sortOrder, business_unit_id } = params;

    const skip = (Number(page) - 1) * Number(limit);
    const take = Number(limit);

    const whereClause: any = {
      is_deleted: false,
      ...(is_all ? {} : { is_active: true }),
    };

    if (typeof business_unit_id !== 'undefined') {
      whereClause.business_unit_id = business_unit_id ?? null;
    }

    if (search) {
      whereClause.OR = [
        { name: { contains: search, mode: 'insensitive' } },
        { description: { contains: search, mode: 'insensitive' } },
      ];
    }

    const orderableFields = ['created_at', 'updated_at', 'name'] as const;
    const sortField = orderableFields.includes(sortBy as (typeof orderableFields)[number])
      ? sortBy
      : 'created_at';

    const [ticketClasses, total] = await prisma.$transaction([
      prisma.ticket_class.findMany({
        skip,
        take,
        where: whereClause,
        orderBy: {
          [sortField]: sortOrder,
        },
      }),
      prisma.ticket_class.count({ where: whereClause }),
    ]);

    return {
      ticketClasses,
      total,
    };
  }

  async getTicketClassById(id: string) {
    const ticketClass = await prisma.ticket_class.findFirst({
      where: {
        id,
        is_deleted: false,
      },
    });

    if (!ticketClass) {
      throw new Error('Ticket class not found');
    }

    return ticketClass;
  }

  async createTicketClass(payload: TicketClassPayload) {
    const { business_unit_id, name, description, is_active = true } = payload;

    let businessUnitIdValue: string | null = null;

    if (business_unit_id) {
      const businessUnit = await prisma.business_unit.findFirst({
        where: {
          id: business_unit_id,
          is_deleted: false,
        },
      });

      if (!businessUnit) {
        throw new Error('Business unit not found');
      }

      businessUnitIdValue = business_unit_id;
    }

    const duplicateName = await prisma.ticket_class.findFirst({
      where: {
        business_unit_id: businessUnitIdValue,
        name,
        is_deleted: false,
      },
    });

    if (duplicateName) {
      throw new Error('Ticket class name already exists for this business unit');
    }

    const ticketClass = await prisma.ticket_class.create({
      data: {
        business_unit_id: businessUnitIdValue,
        name,
        description: description ?? null,
        is_active,
        is_deleted: false,
      },
    });

    return ticketClass;
  }

  async updateTicketClass(id: string, payload: UpdateTicketClassPayload) {
    const existingTicketClass = await prisma.ticket_class.findFirst({
      where: {
        id,
        is_deleted: false,
      },
    });

    if (!existingTicketClass) {
      throw new Error('Ticket class not found');
    }

    let nextBusinessUnitId =
      payload.business_unit_id !== undefined ? payload.business_unit_id ?? null : existingTicketClass.business_unit_id;

    if (payload.business_unit_id !== undefined) {
      if (payload.business_unit_id) {
        const businessUnit = await prisma.business_unit.findFirst({
          where: {
            id: payload.business_unit_id,
            is_deleted: false,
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
        business_unit_id: nextBusinessUnitId,
        name: nextName,
        is_deleted: false,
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

  async deleteTicketClass(id: string) {
    const existingTicketClass = await prisma.ticket_class.findFirst({
      where: {
        id,
        is_deleted: false,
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
}

