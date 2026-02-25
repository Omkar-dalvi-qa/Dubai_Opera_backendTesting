import { prisma } from '../../../config/prisma';
import { CreateExpertisePayload, UpdateExpertisePayload } from './expertise.types';
import { getPaginationOptions } from '@/utils/pagination';
import { buildPrismaQuery } from '@/utils/queryBuilder';

export class ExpertiseService {
  expertiseSelectFields = {
    id: true,
    name: true,
    slug: true,
    is_active: true,
    created_at: true,
    updated_at: true,
  };

  // Helper function to generate slug from name
  private generateSlug(name: string): string {
    return name
      .toLowerCase()
      .trim()
      .replace(/[^\w\s-]/g, '') // Remove special characters
      .replace(/[\s_-]+/g, '-') // Replace spaces and underscores with hyphens
      .replace(/^-+|-+$/g, ''); // Remove leading/trailing hyphens
  }

  async getAllExpertises(query: any) {
    const { skip, take } = getPaginationOptions(query, 10);

    const { where, orderBy } = buildPrismaQuery({
      query,
      searchFields: [{ field: 'name' }, { field: 'slug' }],
      filterFields: [
        { key: 'is_active', field: 'is_active', type: 'boolean' },
        { key: 'created_at_min', field: 'created_at', type: 'date' },
        { key: 'created_at_max', field: 'created_at', type: 'date' },
      ],
      sortFields: [
        { key: 'created_at', field: 'created_at' },
        { key: 'updated_at', field: 'updated_at' },
        { key: 'name', field: 'name' },
        { key: 'slug', field: 'slug' },
        { key: 'is_active', field: 'is_active' },
      ],
      defaultSort: { key: 'created_at', sortOrder: 'desc' },
      modelWhereType: prisma.expertise,
    });

    if (query.is_all === true || query.is_all === 'true') {
      where.AND.push({ is_active: true });
    }

    const isLimited = query.is_limited === 'true' || query.is_limited === true;
    const selectFields = isLimited
      ? {
          id: true,
          name: true,
          slug: true,
        }
      : this.expertiseSelectFields;

    const [expertises, total] = await Promise.all([
      prisma.expertise.findMany({
        skip,
        take,
        where,
        orderBy,
        select: selectFields,
      }),
      prisma.expertise.count({ where }),
    ]);

    const dataToSend = {
      pageHeader: {
        title: 'Expertises',
        key: 'expertises',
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
          key: 'slug',
          title: 'Slug',
          type: 'text',
          width: 200,
          sortable: true,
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
      data: expertises,
    };

    return { expertises: dataToSend, total };
  }

  async getExpertiseById(id: number) {
    const expertiseData = await prisma.expertise.findFirst({
      where: { id, is_deleted: false },
    });

    if (!expertiseData) {
      throw new Error('Expertise was not found');
    }

    const expertise = {
      id: expertiseData.id,
      name: expertiseData.name,
      slug: expertiseData.slug,
      description: expertiseData.description,
      is_active: expertiseData.is_active,
      created_at: expertiseData.created_at,
      updated_at: expertiseData.updated_at,
    };

    return expertise;
  }

  async createExpertise(payload: CreateExpertisePayload) {
    const { name, description, is_active } = payload;

    // Generate slug if not provided
    let finalSlug = this.generateSlug(name);

    // Ensure slug is unique by appending a number if needed

    // Check if expertise with same name exists
    const existingExpertiseByName = await prisma.expertise.findFirst({
      where: {
        name,
        is_deleted: false,
      },
    });

    if (existingExpertiseByName) {
      throw new Error('An expertise with this name already exists');
    }

    const newExpertise = await prisma.expertise.create({
      data: {
        name,
        slug: finalSlug,
        description: description ?? null,
        is_active: is_active ?? true,
        is_deleted: false,
      },
    });

    return newExpertise;
  }

  async updateExpertise(id: number, payload: UpdateExpertisePayload) {
    const { name, description, is_active } = payload;

    const existingExpertise = await prisma.expertise.findFirst({
      where: {
        id,
        is_deleted: false,
      },
    });

    if (!existingExpertise) {
      throw new Error('Expertise was not found');
    }

    // Handle slug update

    // Ensure slug is unique if it's being changed

    // Check for duplicate name
    if (name && name !== existingExpertise.name) {
      const duplicateExpertise = await prisma.expertise.findFirst({
        where: {
          id: { not: id },
          name,
          is_deleted: false,
        },
      });

      if (duplicateExpertise) {
        throw new Error('An expertise with this name already exists');
      }
    }

    const updateData: any = {};

    if (name !== undefined) {
      updateData.name = name;
    }

    if (is_active !== undefined) {
      updateData.is_active = is_active;
    }

    if (description !== undefined) {
      updateData.description = description;
    }

    const updatedExpertise = await prisma.expertise.update({
      where: { id },
      data: updateData,
    });

    const { is_deleted, ...expertiseResponse } = updatedExpertise;

    return expertiseResponse;
  }

  async deleteExpertise(id: number) {
    const existingExpertise = await prisma.expertise.findFirst({
      where: { id, is_deleted: false },
    });

    if (!existingExpertise) {
      throw new Error('Expertise was not found');
    }

    const deletedExpertise = await prisma.expertise.update({
      where: { id },
      data: { is_deleted: true, is_active: false },
    });

    const { is_deleted, ...expertiseResponse } = deletedExpertise;

    return expertiseResponse;
  }

  async deleteExpertiseBulk(ids: number[]) {
    if (!ids.length) {
      return { count: 0 };
    }

    const result = await prisma.expertise.updateMany({
      where: {
        id: { in: ids },
        is_deleted: false,
      },
      data: { is_deleted: true, is_active: false },
    });

    return { count: result.count };
  }
}
