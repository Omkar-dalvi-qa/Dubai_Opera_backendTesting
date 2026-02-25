import { prisma } from '../../../config/prisma';
import { CreateEmploymentTypePayload, UpdateEmploymentTypePayload } from './employment-type.types';
import { getPaginationOptions } from '@/utils/pagination';
import { buildPrismaQuery } from '@/utils/queryBuilder';

export class EmploymentTypeService {
  employmentTypeSelectFields = {
    id: true,
    name: true,
    description: true,
    is_active: true,
    created_at: true,
    updated_at: true,
  };

  async getAllEmploymentTypes(query: any, organization_id: number) {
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
      modelWhereType: prisma.employment_type,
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
      : this.employmentTypeSelectFields;

    const [employmentTypes, total] = await Promise.all([
      prisma.employment_type.findMany({
        skip,
        take,
        where,
        orderBy,
        select: selectFields,
      }),
      prisma.employment_type.count({ where }),
    ]);

    const dataToSend = {
      pageHeader: {
        title: 'Employment Types',
        key: 'employment_types',
        showSearch: true,
        showAdd: true,
        addType: 'page', // drawer,modal,page
        // showDateRangeFilter: true,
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
      data: employmentTypes,
    };

    return { employmentTypes: dataToSend, total };
  }

  async getEmploymentTypeById(id: number, organization_id: number) {
    const employmentTypeData = await prisma.employment_type.findFirst({
      where: { id, organization_id, is_deleted: false },
    });

    if (!employmentTypeData) {
      throw new Error('Employment type was not found');
    }

    const employmentType = {
      id: employmentTypeData.id,
      name: employmentTypeData.name,
      description: employmentTypeData.description,
      is_active: employmentTypeData.is_active,
      created_at: employmentTypeData.created_at,
      updated_at: employmentTypeData.updated_at,
    };

    return employmentType;
  }

  async createEmploymentType(payload: CreateEmploymentTypePayload, organization_id: number) {
    const { name, description, is_active } = payload;

    // Check if employment type with same name exists in the organization
    const existingEmploymentType = await prisma.employment_type.findFirst({
      where: {
        name,
        organization_id,
        is_deleted: false,
      },
    });

    if (existingEmploymentType) {
      throw new Error('An employment type with this name already exists in this organization');
    }

    const newEmploymentType = await prisma.employment_type.create({
      data: {
        name,
        description: description || null,
        is_active: is_active ?? true,
        organization_id,
        is_deleted: false,
      },
    });

    return newEmploymentType;
  }

  async updateEmploymentType(id: number, payload: UpdateEmploymentTypePayload, organization_id: number) {
    const { name, description, is_active } = payload;

    const existingEmploymentType = await prisma.employment_type.findFirst({
      where: {
        id,
        organization_id,
        is_deleted: false,
      },
    });

    if (!existingEmploymentType) {
      throw new Error('Employment type was not found');
    }

    // Check for duplicate name in the same organization
    if (name && name !== existingEmploymentType.name) {
      const duplicateEmploymentType = await prisma.employment_type.findFirst({
        where: {
          id: { not: id },
          name,
          organization_id,
          is_deleted: false,
        },
      });

      if (duplicateEmploymentType) {
        throw new Error('An employment type with this name already exists in this organization');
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

    const updatedEmploymentType = await prisma.employment_type.update({
      where: { id },
      data: updateData,
    });

    const { is_deleted, organization_id: _, ...employmentTypeResponse } = updatedEmploymentType;

    return employmentTypeResponse;
  }

  async deleteEmploymentType(id: number, organization_id: number) {
    const existingEmploymentType = await prisma.employment_type.findFirst({
      where: { id, organization_id, is_deleted: false },
    });

    if (!existingEmploymentType) {
      throw new Error('Employment type was not found');
    }

    const deletedEmploymentType = await prisma.employment_type.update({
      where: { id },
      data: { is_deleted: true, is_active: false },
    });

    const { is_deleted, organization_id: _, ...employmentTypeResponse } = deletedEmploymentType;

    return employmentTypeResponse;
  }

  async deleteEmploymentTypeBulk(ids: number[], organization_id: number) {
    if (!ids.length) {
      return { count: 0 };
    }

    const result = await prisma.employment_type.updateMany({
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

