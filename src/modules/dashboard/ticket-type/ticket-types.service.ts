import { prisma } from '../../../config/prisma';
import {
  GetAllTicketTypesParams,
  TicketTypePayload,
  UpdateTicketTypePayload,
} from './ticket-types.types';

function toDate(value: string | Date | null | undefined): Date | null {
  if (!value) {
    return null;
  }
  if (value instanceof Date) {
    return value;
  }
  const date = new Date(value);
  if (isNaN(date.getTime())) {
    throw new Error('Invalid date');
  }
  return date;
}

function toJsonValue(value: any) {
  if (value === undefined || value === null) {
    return null;
  }
  return value;
}

export class TicketTypeService {
  async getAllTicketTypes(params: GetAllTicketTypesParams) {
    const { page, limit, search, is_all, sortBy, sortOrder } = params;

    const skip = (Number(page) - 1) * Number(limit);
    const take = Number(limit);

    const whereClause: any = {
      is_deleted: false,
      ...(is_all ? {} : { is_active: true }),
    };

    if (search) {
      whereClause.OR = [
        { name: { contains: search, mode: 'insensitive' } },
        { description: { contains: search, mode: 'insensitive' } },
        { image_url: { contains: search, mode: 'insensitive' } },
      ];
    }

    const orderableFields = ['created_at', 'updated_at', 'name'] as const;
    const sortField = orderableFields.includes(sortBy as (typeof orderableFields)[number])
      ? sortBy
      : 'created_at';

    const [ticketTypes, total] = await prisma.$transaction([
      prisma.ticket_type.findMany({
        skip,
        take,
        where: whereClause,
        orderBy: {
          [sortField]: sortOrder,
        },
      }),
      prisma.ticket_type.count({ where: whereClause }),
    ]);

    return {
      ticketTypes,
      total,
    };
  }

  async getTicketTypeById(id: string) {
    const ticketType = await prisma.ticket_type.findFirst({
      where: {
        id,
        is_deleted: false,
      },
    });

    if (!ticketType) {
      throw new Error('Ticket type not found');
    }

    return ticketType;
  }

  async createTicketType(payload: TicketTypePayload) {
    const {
      name,
      description,
      valid_from,
      refundable = false,
      transferable = false,
      allow_reschedule = false,
      default_quantity,
      image_url,
      rules_json,
      is_active = true,
    } = payload;

    const duplicateName = await prisma.ticket_type.findFirst({
      where: {
        name,
        is_deleted: false,
      },
    });

    if (duplicateName) {
      throw new Error('Ticket type name already exists');
    }

    const ticketType = await prisma.ticket_type.create({
      data: {
        name,
        description: description ?? null,
        valid_from: toDate(valid_from),
        refundable,
        transferable,
        allow_reschedule,
        default_quantity: default_quantity ?? null,
        image_url: image_url ?? null,
        rules_json: toJsonValue(rules_json),
        is_active,
        is_deleted: false,
      },
    });

    return ticketType;
  }

  async updateTicketType(id: string, payload: UpdateTicketTypePayload) {
    const existingTicketType = await prisma.ticket_type.findFirst({
      where: {
        id,
        is_deleted: false,
      },
    });

    if (!existingTicketType) {
      throw new Error('Ticket type not found');
    }

    if (payload.name !== undefined && payload.name !== existingTicketType.name) {
      const duplicateName = await prisma.ticket_type.findFirst({
        where: {
          id: { not: id },
          name: payload.name,
          is_deleted: false,
        },
      });

      if (duplicateName) {
        throw new Error('Ticket type name already exists');
      }
    }

    const updateData: any = {};

    if (payload.name !== undefined) {
      updateData.name = payload.name;
    }
    if (payload.description !== undefined) {
      updateData.description = payload.description ?? null;
    }
    if (payload.valid_from !== undefined) {
      updateData.valid_from = toDate(payload.valid_from);
    }
    if (payload.refundable !== undefined) {
      updateData.refundable = payload.refundable;
    }
    if (payload.transferable !== undefined) {
      updateData.transferable = payload.transferable;
    }
    if (payload.allow_reschedule !== undefined) {
      updateData.allow_reschedule = payload.allow_reschedule;
    }
    if (payload.default_quantity !== undefined) {
      updateData.default_quantity = payload.default_quantity ?? null;
    }
    if (payload.image_url !== undefined) {
      updateData.image_url = payload.image_url ?? null;
    }
    if (payload.rules_json !== undefined) {
      updateData.rules_json = toJsonValue(payload.rules_json);
    }
    if (payload.is_active !== undefined) {
      updateData.is_active = payload.is_active;
    }

    const updatedTicketType = await prisma.ticket_type.update({
      where: { id },
      data: updateData,
    });

    return updatedTicketType;
  }

  async deleteTicketType(id: string) {
    const existingTicketType = await prisma.ticket_type.findFirst({
      where: {
        id,
        is_deleted: false,
      },
    });

    if (!existingTicketType) {
      throw new Error('Ticket type not found');
    }

    const deletedTicketType = await prisma.ticket_type.update({
      where: { id },
      data: {
        is_deleted: true,
        is_active: false,
      },
    });

    return deletedTicketType;
  }
}

