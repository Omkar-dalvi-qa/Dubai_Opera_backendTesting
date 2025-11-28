import { prisma } from '../../../config/prisma';
import {
  GetAllTypeMappingsParams,
  TicketTypeClassPayload,
  UpdateTicketTypeClassPayload,
} from './type-mappings.types';
import { getPaginationOptions } from '@/utils/pagination';
import { buildPrismaQuery } from '@/utils/queryBuilder';

export class TypeMappingService {
  async getAllTypeMappings(params: GetAllTypeMappingsParams, organization_id: string) {
    const { page, limit, search, sort, is_all, is_limited } = params;
    const { skip, take } = getPaginationOptions({ page, limit, is_all }, 10);

    const { where: queryWhere, orderBy } = buildPrismaQuery({
      query: { search, sort },
      searchFields: [],
      filterFields: [
        { key: 'is_active', field: 'is_active', type: 'boolean' },
        { key: 'ticket_type_id', field: 'ticket_type_id', type: 'string' },
        { key: 'ticket_class_id', field: 'ticket_class_id', type: 'string' },
        { key: 'business_unit_id', field: 'business_unit_id', type: 'string' },
        { key: 'location_id', field: 'location_id', type: 'string' },
        { key: 'sub_location_id', field: 'sub_location_id', type: 'string' },
      ],
      sortFields: [
        { key: 'created_at', field: 'created_at' },
        { key: 'updated_at', field: 'updated_at' },
        { key: 'capacity_business_unit', field: 'capacity_business_unit' },
        { key: 'capacity_location', field: 'capacity_location' },
        { key: 'capacity_sub_location', field: 'capacity_sub_location' },
      ],
      defaultSort: { key: 'created_at', sortOrder: 'desc' },
      modelWhereType: prisma.ticket_type_class,
    });

    const where = {
      ...queryWhere,
      is_deleted: false,
      ticket_type: {
        organization_id: organization_id,
        is_deleted: false,
      },
      ticket_class: {
        organization_id: organization_id,
        is_deleted: false,
      },
    };

    const selectFields = is_limited
      ? {
          id: true,
          ticket_type_id: true,
          ticket_class_id: true,
          business_unit_id: true,
          location_id: true,
          sub_location_id: true,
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
        }
      : {
          id: true,
          ticket_type_id: true,
          ticket_class_id: true,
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
          ticket_type: {
            select: {
              id: true,
              name: true,
              description: true,
            },
          },
          ticket_class: {
            select: {
              id: true,
              name: true,
              description: true,
            },
          },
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
        };

    const [typeMappings, total] = await Promise.all([
      prisma.ticket_type_class.findMany({
        skip,
        take,
        where,
        orderBy,
        select: selectFields,
      }),
      prisma.ticket_type_class.count({ where }),
    ]);

    const transformedTypeMappings = typeMappings.map(typeMapping => ({
      ...typeMapping,
      ticket_type: typeMapping.ticket_type.name,
      ticket_class: typeMapping.ticket_class.name,
      business_unit: typeMapping.business_unit?.name,
      location: typeMapping.location?.name,
      sub_location: typeMapping.sub_location?.name,
    }));

    const dataToSend = {
      pageHeader: {
        title: 'Type Mappings',
        key: 'type_mappings',
        showSearch: false,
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
          key: 'ticket_type',
          title: 'Ticket Type',
          type: 'text',
          width: 150,
          sortable: false,
        },
        {
          key: 'ticket_class',
          title: 'Ticket Class',
          type: 'text',
          width: 150,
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
          key: 'capacity',
          title: 'Capacity',
          type: 'number',
          width: 120,
          sortable: true,
        },
        {
          key: 'color',
          title: 'Color',
          type: 'text',
          width: 100,
          sortable: false,
        },
        {
          key: 'is_active',
          title: 'Active',
          type: 'boolean',
          width: 100,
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
      data: transformedTypeMappings,
    };

    return { typeMappings: dataToSend, total };
  }

  async getTypeMappingById(id: string, organization_id: string) {
    let typeMapping = {};
    if (id !== 'new') {
      const typeMappingData = await prisma.ticket_type_class.findFirst({
        where: {
          id,
          is_deleted: false,
          ticket_type: {
            organization_id: organization_id,
            is_deleted: false,
          },
          ticket_class: {
            organization_id: organization_id,
            is_deleted: false,
          },
        },
        select: {
          id: true,
          ticket_type_id: true,
          ticket_class_id: true,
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
          ticket_type: {
            select: {
              id: true,
              name: true,
              description: true,
            },
          },
          ticket_class: {
            select: {
              id: true,
              name: true,
              description: true,
            },
          },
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
        },
      });

      if (!typeMappingData) {
        throw new Error('Type mapping not found');
      }

      typeMapping = {
        business_unit_id: typeMappingData.business_unit_id,
        location_id: typeMappingData.location_id,
        sub_location_id: typeMappingData.sub_location_id,
        ticket_type_id: typeMappingData.ticket_type_id,
        ticket_class_id: typeMappingData.ticket_class_id,
        capacity_business_unit: typeMappingData.capacity_business_unit,
        capacity_location: typeMappingData.capacity_location,
        capacity_sub_location: typeMappingData.capacity_sub_location,
        color: typeMappingData.color,
        is_active: typeMappingData.is_active,
        created_at: typeMappingData.created_at,
      };
    }

    return typeMapping;
  }

  async createTypeMapping(payload: TicketTypeClassPayload, organization_id: string) {
    const {
      business_unit_id,
      location_id,
      sub_location_id,
      ticket_type_id,
      ticket_class_id,
      capacity_business_unit,
      capacity_location,
      capacity_sub_location,
      color,
      is_active = true,
    } = payload;

    console.log('payload===>', payload);

    // Verify ticket_type exists and belongs to organization
    const ticketType = await prisma.ticket_type.findFirst({
      where: {
        id: ticket_type_id,
        is_deleted: false,
        organization_id: organization_id,
      },
    });

    if (!ticketType) {
      throw new Error('Ticket type not found');
    }

    // Verify ticket_class exists and belongs to organization
    const ticketClass = await prisma.ticket_class.findFirst({
      where: {
        id: ticket_class_id,
        is_deleted: false,
        organization_id: organization_id,
      },
    });

    if (!ticketClass) {
      throw new Error('Ticket class not found');
    }

    // Verify business_unit exists and belongs to organization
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

    // Verify location if provided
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
    }

    // Verify sub_location if provided
    if (sub_location_id) {
      if (!location_id) {
        throw new Error('Sub location requires a location');
      }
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

    // Check for duplicate mapping based on unique constraint
    const existingMapping = await prisma.ticket_type_class.findFirst({
      where: {
        ticket_type_id,
        ticket_class_id,
        business_unit_id,
        location_id: location_id ?? null,
        sub_location_id: sub_location_id ?? null,
        is_deleted: false,
      },
    });

    if (existingMapping) {
      throw new Error(
        'Type mapping already exists for this ticket type, ticket class, business unit, location, and sub location combination',
      );
    }

    const newTypeMapping = await prisma.ticket_type_class.create({
      data: {
        ticket_type_id,
        ticket_class_id,
        business_unit_id,
        location_id: location_id ?? null,
        sub_location_id: sub_location_id ?? null,
        capacity_business_unit: capacity_business_unit ?? null,
        capacity_location: capacity_location ?? null,
        capacity_sub_location: capacity_sub_location ?? null,
        color: color ?? null,
        is_active,
        is_deleted: false,
      },
      select: {
        id: true,
        ticket_type_id: true,
        ticket_class_id: true,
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
        ticket_type: {
          select: {
            id: true,
            name: true,
            description: true,
          },
        },
        ticket_class: {
          select: {
            id: true,
            name: true,
            description: true,
          },
        },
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
      },
    });

    return newTypeMapping;
  }

  async updateTypeMapping(
    id: string,
    payload: UpdateTicketTypeClassPayload,
    organization_id: string,
  ) {

    console.log('payload===>', payload);
    const existingMapping = await prisma.ticket_type_class.findUnique({
      where: {
        id,
        is_deleted: false,
        ticket_type: {
          organization_id: organization_id,
          is_deleted: false,
        },
        ticket_class: {
          organization_id: organization_id,
          is_deleted: false,
        },
      },
    });

    if (!existingMapping) {
      throw new Error('Type mapping not found');
    }

    // Determine final values
    const finalTicketTypeId = payload.ticket_type_id ?? existingMapping.ticket_type_id;
    const finalTicketClassId = payload.ticket_class_id ?? existingMapping.ticket_class_id;
    const finalBusinessUnitId = payload.business_unit_id ?? existingMapping.business_unit_id;
    const finalLocationId =
      payload.location_id !== undefined
        ? (payload.location_id ?? null)
        : existingMapping.location_id;
    const finalSubLocationId =
      payload.sub_location_id !== undefined
        ? (payload.sub_location_id ?? null)
        : existingMapping.sub_location_id;

    // Verify ticket_type if being changed
    if (payload.ticket_type_id && payload.ticket_type_id !== existingMapping.ticket_type_id) {
      const ticketType = await prisma.ticket_type.findFirst({
        where: {
          id: payload.ticket_type_id,
          is_deleted: false,
          organization_id: organization_id,
        },
      });

      if (!ticketType) {
        throw new Error('Ticket type not found');
      }
    }

    // Verify ticket_class if being changed
    if (payload.ticket_class_id && payload.ticket_class_id !== existingMapping.ticket_class_id) {
      const ticketClass = await prisma.ticket_class.findFirst({
        where: {
          id: payload.ticket_class_id,
          is_deleted: false,
          organization_id: organization_id,
        },
      });

      if (!ticketClass) {
        throw new Error('Ticket class not found');
      }
    }

    // Verify business_unit if being changed
    if (payload.business_unit_id && payload.business_unit_id !== existingMapping.business_unit_id) {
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
    }

    // Verify location if being changed
    if (payload.location_id !== undefined && finalLocationId !== existingMapping.location_id) {
      if (finalLocationId) {
        const location = await prisma.location.findFirst({
          where: {
            id: finalLocationId,
            is_deleted: false,
            business_unit_id: finalBusinessUnitId ?? '',
          },
        });

        if (!location) {
          throw new Error('Location not found');
        }
      }
    }

    // Verify sub_location if being changed
    if (
      payload.sub_location_id !== undefined &&
      finalSubLocationId !== existingMapping.sub_location_id
    ) {
      if (finalSubLocationId) {
        if (!finalLocationId) {
          throw new Error('Sub location requires a location');
        }
        const subLocation = await prisma.sub_location.findFirst({
          where: {
            id: finalSubLocationId,
            is_deleted: false,
            location_id: finalLocationId,
          },
        });

        if (!subLocation) {
          throw new Error('Sub location not found');
        }
      }
    }

    // Check for duplicate mapping if any key fields are being changed
    const hasKeyChanges =
      finalTicketTypeId !== existingMapping.ticket_type_id ||
      finalTicketClassId !== existingMapping.ticket_class_id ||
      finalBusinessUnitId !== existingMapping.business_unit_id ||
      finalLocationId !== existingMapping.location_id ||
      finalSubLocationId !== existingMapping.sub_location_id;

    if (hasKeyChanges) {
      const duplicateMapping = await prisma.ticket_type_class.findFirst({
        where: {
          id: { not: id },
          ticket_type_id: finalTicketTypeId,
          ticket_class_id: finalTicketClassId,
          business_unit_id: finalBusinessUnitId,
          location_id: finalLocationId,
          sub_location_id: finalSubLocationId,
          is_deleted: false,
        },
      });

      if (duplicateMapping) {
        throw new Error(
          'Type mapping already exists for this ticket type, ticket class, business unit, location, and sub location combination',
        );
      }
    }

    const updateData: any = {};

    if (payload.ticket_type_id !== undefined) {
      updateData.ticket_type_id = payload.ticket_type_id;
    }
    if (payload.ticket_class_id !== undefined) {
      updateData.ticket_class_id = payload.ticket_class_id;
    }
    if (payload.business_unit_id !== undefined) {
      updateData.business_unit_id = payload.business_unit_id;
    }
    if (payload.location_id !== undefined) {
      updateData.location_id = payload.location_id ?? null;
    }
    if (payload.sub_location_id !== undefined) {
      updateData.sub_location_id = payload.sub_location_id ?? null;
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

    const updatedMapping = await prisma.ticket_type_class.update({
      where: { id },
      data: updateData,
      select: {
        id: true,
        ticket_type_id: true,
        ticket_class_id: true,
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
        ticket_type: {
          select: {
            id: true,
            name: true,
            description: true,
          },
        },
        ticket_class: {
          select: {
            id: true,
            name: true,
            description: true,
          },
        },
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
      },
    });

    return updatedMapping;
  }

  async deleteTypeMapping(id: string, organization_id: string) {
    const existingMapping = await prisma.ticket_type_class.findFirst({
      where: {
        id,
        is_deleted: false,
        ticket_type: {
          organization_id: organization_id,
          is_deleted: false,
        },
        ticket_class: {
          organization_id: organization_id,
          is_deleted: false,
        },
      },
    });

    if (!existingMapping) {
      throw new Error('Type mapping not found');
    }

    const deletedMapping = await prisma.ticket_type_class.update({
      where: { id },
      data: { is_deleted: true, is_active: false },
     
    });

    return deletedMapping;
  }
}
