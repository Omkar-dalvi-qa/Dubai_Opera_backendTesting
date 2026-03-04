import { prisma } from '../../../config/prisma';
import {
  GetAllTicketTypesParams,
  TicketTypePayload,
  UpdateTicketTypePayload,
} from './ticket-types.types';
import { getPaginationOptions } from '@/utils/pagination';
import { buildPrismaQuery } from '@/utils/queryBuilder';

function toDate(value: string | Date | null | undefined): Date | null {
  if (!value) {
    return null;
  }
  if (value instanceof Date) {
    return value;
  }
  const date = new Date(value);
  if (isNaN(date.getTime())) {
    throw new Error('The date is invalid');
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
  async getAllTicketTypes(params: GetAllTicketTypesParams, organization_id: number) {
    if (!organization_id) {
      throw new Error('No organization is assigned to the user');
    }

    const { page, limit, search, sort, is_all, is_limited, is_active } = params;
    const { skip, take } = getPaginationOptions({ page, limit, is_all }, 10);

    const { where, orderBy } = buildPrismaQuery({
      query: { search, sort, is_active },
      searchFields: [{ field: 'name' }, { field: 'description' }, { field: 'image_url' }],
      filterFields: [{ key: 'is_active', field: 'is_active', type: 'boolean' }],
      sortFields: [
        { key: 'created_at', field: 'created_at' },
        { key: 'updated_at', field: 'updated_at' },
        { key: 'name', field: 'name' },
        { key: 'is_active', field: 'is_active' },
      ],
      defaultSort: { key: 'created_at', sortOrder: 'desc' },
      modelWhereType: prisma.ticket_type,
    });

    if (is_all === true) {
      where.AND.push({ is_active: true });
    }

    const whereClause = {
      ...where,
      is_deleted: false,
      organization_id: organization_id,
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
        valid_from: true,
        refundable: true,
        transferable: true,
        allow_reschedule: true,
        image_url: true,
        is_active: true,
        created_at: true,
        updated_at: true,
      };

    const [ticketTypes, total] = await Promise.all([
      prisma.ticket_type.findMany({
        skip,
        take,
        where: whereClause,
        orderBy,
        select: selectFields,
      }),
      prisma.ticket_type.count({ where: whereClause }),
    ]);

    const dataToSend = {
      pageHeader: {
        title: 'Ticket Types',
        key: 'ticket_types',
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
          key: 'valid_from',
          title: 'Valid From',
          type: 'date',
          width: 150,
          sortable: false,
        },
        {
          key: 'refundable',
          title: 'Refundable',
          type: 'boolean',
          width: 150,
          sortable: false,
        },
        {
          key: 'transferable',
          title: 'Transferable',
          type: 'boolean',
          width: 150,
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
      data: ticketTypes,
    };

    return { ticketTypes: dataToSend, total };
  }

  async getTicketTypeById(id: number, organization_id: number) {
    if (!organization_id) {
      throw new Error('No organization is assigned to the user');
    }

    const ticketTypeData = await prisma.ticket_type.findFirst({
      where: { id, is_deleted: false, organization_id: organization_id },
    });

    if (!ticketTypeData) {
      throw new Error('Ticket type was not found');
    }

    const ticketType = {
      ...ticketTypeData,
    };

    // const dataToSend = {
    //   pageHeader: {
    //     title: 'Ticket Type',
    //     key: 'ticket_type',
    //   },
    //   formLayout: {
    //     type: 'grid',
    //     columns: 2,
    //   },
    //   formFields: [
    //     {
    //       key: 'name',
    //       label: 'Name',
    //       type: 'text',
    //       required: true,
    //       placeholder: 'General Admission',
    //     },
    //     {
    //       key: 'description',
    //       label: 'Description',
    //       type: 'textarea',
    //       required: false,
    //       placeholder: 'Standard admission ticket for the event',
    //     },
    //     {
    //       key: 'valid_from',
    //       label: 'Valid From',
    //       type: 'date',
    //       required: false,
    //     },
    //     {
    //       key: 'refundable',
    //       label: 'Refundable',
    //       type: 'switch',
    //       required: false,
    //     },
    //     {
    //       key: 'transferable',
    //       label: 'Transferable',
    //       type: 'switch',
    //       required: false,
    //     },
    //     {
    //       key: 'allow_reschedule',
    //       label: 'Allow Reschedule',
    //       type: 'switch',
    //       required: false,
    //     },
    //     {
    //       key: 'image_url',
    //       label: 'Image URL',
    //       type: 'text',
    //       required: false,
    //       placeholder: 'https://example.com/image.jpg',
    //     },
    //     {
    //       key: 'is_active',
    //       label: 'Status',
    //       type: 'switch',
    //       required: true,
    //     },
    //   ],
    //   values: ticketType,
    // };

    return ticketType;
  }

  async createTicketType(payload: TicketTypePayload, organization_id: number) {
    const {
      name,
      description,
      valid_from,
      refundable = false,
      transferable = false,
      allow_reschedule = false,
      image_url,
      rules_json,
      is_active = true,
    } = payload;

    if (!organization_id) {
      throw new Error('No organization is assigned to the user');
    }

    const duplicateName = await prisma.ticket_type.findFirst({
      where: {
        name,
        is_deleted: false,
        organization_id: organization_id,
      },
    });

    if (duplicateName) {
      throw new Error('A ticket type with this name already exists');
    }

    const ticketType = await prisma.ticket_type.create({
      data: {
        name,
        description: description ?? null,
        valid_from: toDate(valid_from),
        refundable,
        transferable,
        allow_reschedule,
        image_url: image_url ?? null,
        rules_json: toJsonValue(rules_json),
        is_active,
        is_deleted: false,
        organization_id: organization_id,
      },
    });

    return ticketType;
  }

  async updateTicketType(id: number, payload: UpdateTicketTypePayload, organization_id: number) {
    if (!organization_id) {
      throw new Error('No organization is assigned to the user');
    }

    const existingTicketType = await prisma.ticket_type.findFirst({
      where: {
        id,
        is_deleted: false,
        organization_id: organization_id,
      },
    });

    if (!existingTicketType) {
      throw new Error('Ticket type was not found');
    }

    if (payload.name !== undefined && payload.name !== existingTicketType.name) {
      const duplicateName = await prisma.ticket_type.findFirst({
        where: {
          id: { not: id },
          name: payload.name,
          is_deleted: false,
          organization_id: organization_id,
        },
      });

      if (duplicateName) {
        throw new Error('A ticket type with this name already exists');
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

  async deleteTicketType(id: number, organization_id: number) {
    if (!organization_id) {
      throw new Error('No organization is assigned to the user');
    }

    const existingTicketType = await prisma.ticket_type.findFirst({
      where: {
        id,
        is_deleted: false,
        organization_id: organization_id,
      },
    });

    if (!existingTicketType) {
      throw new Error('Ticket type was not found');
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

  async deleteTicketTypeBulk(ids: number[], organization_id: number) {
    if (!organization_id) {
      throw new Error('No organization is assigned to the user');
    }
    if (!ids.length) {
      return { count: 0 };
    }

    const result = await prisma.ticket_type.updateMany({
      where: {
        id: { in: ids },
        organization_id,
        is_deleted: false,
      },
      data: { is_deleted: true, is_active: false },
    });

    return { count: result.count };
  }
}
