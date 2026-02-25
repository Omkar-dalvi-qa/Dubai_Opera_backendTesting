import { prisma } from '../../../config/prisma';
import { CreateDesignationPayload, UpdateDesignationPayload } from './designation.types';
import { getPaginationOptions } from '@/utils/pagination';
import { buildPrismaQuery } from '@/utils/queryBuilder';

export class DesignationService {
  designationSelectFields = {
    id: true,
    name: true,
    description: true,
    is_active: true,
    created_at: true,
    updated_at: true,
  };

  async getAllDesignations(query: any, organization_id: string) {
    const { skip, take } = getPaginationOptions(query, 10);

    const { where: queryWhere, orderBy } = buildPrismaQuery({
      query,
      searchFields: [{ field: 'name' }],
      filterFields: [
        { key: 'is_active', field: 'is_active', type: 'boolean' },
        { key: 'created_at_min', field: 'created_at', type: 'date' },
        { key: 'created_at_max', field: 'created_at', type: 'date' },
      ],
      sortFields: [
        { key: 'created_at', field: 'created_at' },
        { key: 'updated_at', field: 'updated_at' },
        { key: 'name', field: 'name' },
        { key: 'is_active', field: 'is_active' },
      ],
      defaultSort: { key: 'created_at', sortOrder: 'desc' },
      modelWhereType: prisma.designation,
    });
    
    if (query.is_all === true || query.is_all === 'true') {
      queryWhere.AND.push({ is_active: true });
    }

    const where = {
      ...queryWhere,
      is_deleted: false,
      organization_id,
    };

    const isLimited = query.is_limited === 'true' || query.is_limited === true;
    const selectFields = isLimited
      ? {
        id: true,
        name: true,
        description: true,
      }
      : this.designationSelectFields;

    const [designations, total] = await Promise.all([
      prisma.designation.findMany({
        skip,
        take,
        where,
        orderBy,
        select: selectFields,
      }),
      prisma.designation.count({ where }),
    ]);

    const dataToSend = {
      pageHeader: {
        title: 'Designations',
        key: 'designations',
        showSearch: true,
        showAdd: true,
        addType: 'page', // drawer,modal,page
        // showDateRangeFilter: true,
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
          width: 200,
          sortable: true,
        },
        {
          key: 'description',
          title: 'Description',
          type: 'text',
          width: 300,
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
      data: designations,
    };

    return { designations: dataToSend, total };
  }

  async getDesignationById(id: number, organization_id: number) {
    const designationData = await prisma.designation.findFirst({
      where: { id: id, organization_id: organization_id, is_deleted: false },
    });

    if (!designationData) {
      throw new Error('Designation was not found');
    }

    const designation = {
      id: designationData.id,
      name: designationData.name,
      description: designationData.description,
      is_active: designationData.is_active,
      created_at: designationData.created_at,
      updated_at: designationData.updated_at,
    };

    return designation;
  }

  async createDesignation(payload: CreateDesignationPayload, organization_id: number) {
    const { name, description, is_active } = payload;

    // Check if designation with same name exists in the organization
    const existingDesignation = await prisma.designation.findFirst({
      where: {
        name,
        organization_id,
        is_deleted: false,
      },
    });

    if (existingDesignation) {
      throw new Error('A designation with this name already exists in this organization');
    }

    const newDesignation = await prisma.designation.create({
      data: {
        name,
        description: description || null,
        is_active: is_active ?? true,
        organization_id,
        is_deleted: false,
      },
    });

    return newDesignation;
  }

  async updateDesignation(id: number, payload: UpdateDesignationPayload, organization_id: number) {
    const { name, description, is_active } = payload;

    const existingDesignation = await prisma.designation.findFirst({
      where: {
        id,
        organization_id,
        is_deleted: false,
      },
    });

    if (!existingDesignation) {
      throw new Error('Designation was not found');
    }

    // Check for duplicate name in the same organization
    if (name && name !== existingDesignation.name) {
      const duplicateDesignation = await prisma.designation.findFirst({
        where: {
          id: { not: id },
          name,
          organization_id,
          is_deleted: false,
        },
      });

      if (duplicateDesignation) {
        throw new Error('A designation with this name already exists in this organization');
      }
    }

    const updateData: any = {};

    if (name !== undefined) {
      updateData.name = name;
    }

    if (description !== undefined) {
      updateData.description = description || null;
    }

    if (is_active !== undefined) {
      updateData.is_active = is_active;
    }

    const updatedDesignation = await prisma.designation.update({
      where: { id },
      data: updateData,
    });

    const { is_deleted, organization_id: _, ...designationResponse } = updatedDesignation;

    return designationResponse;
  }

  async deleteDesignation(id: number, organization_id: number) {
    const existingDesignation = await prisma.designation.findFirst({
      where: { id, organization_id, is_deleted: false },
    });

    if (!existingDesignation) {
      throw new Error('Designation was not found');
    }

    const deletedDesignation = await prisma.designation.update({
      where: { id },
      data: { is_deleted: true, is_active: false },
    });

    const { is_deleted, organization_id: _, ...designationResponse } = deletedDesignation;

    return designationResponse;
  }

  async deleteDesignationBulk(ids: number[], organization_id: number) {
    if (!ids.length) {
      return { count: 0 };
    }

    const result = await prisma.designation.updateMany({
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

