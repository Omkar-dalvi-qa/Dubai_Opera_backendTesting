import { prisma } from '@/config/prisma';
import { getPaginationOptions } from '@/utils/pagination';
import { buildPrismaQuery } from '@/utils/queryBuilder';
import { GetAllImageSetsParams, ImageSetPayload, UpdateImageSetPayload } from './image-sets.types';

export class ImageSetService {
  async getAllImageSets(params: GetAllImageSetsParams) {
    const { page, limit, search, sort, is_all, is_limited, is_active, is_primary } = params;
    const { skip, take } = getPaginationOptions({ page, limit, is_all }, 10);

    const { where, orderBy } = buildPrismaQuery({
      query: { search, sort, is_active, is_primary },
      searchFields: [{ field: 'name' }, { field: 'description' }],
      filterFields: [
        { key: 'is_active', field: 'is_active', type: 'boolean' },
        { key: 'is_primary', field: 'is_primary', type: 'boolean' },
      ],
      sortFields: [
        { key: 'created_at', field: 'created_at' },
        { key: 'updated_at', field: 'updated_at' },
        { key: 'name', field: 'name' },
        { key: 'width', field: 'width' },
        { key: 'height', field: 'height' },
        { key: 'is_active', field: 'is_active' },
        { key: 'is_primary', field: 'is_primary' },
      ],
      defaultSort: { key: 'created_at', sortOrder: 'desc' },
      modelWhereType: prisma.image_set,
    });
    
    if (is_all === true) {
      where.AND.push({ is_active: true });
    }

    const whereClause = {
      ...where,
      is_deleted: false,
    };

    const selectFields = is_limited
      ? {
        id: true,
        name: true,
        width: true,
        height: true,
      }
      : {
        id: true,
        name: true,
        description: true,
        width: true,
        height: true,
        is_primary: true,
        is_active: true,
        created_at: true,
        updated_at: true,
      };

    const [imageSets, total] = await Promise.all([
      prisma.image_set.findMany({
        skip,
        take,
        where: whereClause,
        orderBy,
        select: selectFields,
      }),
      prisma.image_set.count({ where: whereClause }),
    ]);

    const dataToSend = {
      pageHeader: {
        title: 'Image Sets',
        key: 'image-sets',
        showSearch: true,
        showAdd: true,
        addType: 'page',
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
          {
            key: 'is_primary',
            label: 'Primary',
            type: 'boolean',
            options: [
              {
                label: 'Primary',
                value: true,
              },
              {
                label: 'Not Primary',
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
          key: 'width',
          title: 'Width',
          type: 'number',
          width: 100,
          sortable: true,
        },
        {
          key: 'height',
          title: 'Height',
          type: 'number',
          width: 100,
          sortable: true,
        },
        {
          key: 'is_primary',
          title: 'Primary',
          type: 'boolean',
          width: 100,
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
      data: imageSets,
    };

    return { imageSets: dataToSend, total };
  }

  async getImageSetById(id: number) {
    const imageSetData = await prisma.image_set.findFirst({
      where: { id, is_deleted: false },
    });

    if (!imageSetData) {
      throw new Error('Image set was not found');
    }

    const imageSet = {
      id: imageSetData.id,
      name: imageSetData.name,
      description: imageSetData.description,
      width: imageSetData.width,
      height: imageSetData.height,
      is_primary: imageSetData.is_primary,
      is_active: imageSetData.is_active,
      created_at: imageSetData.created_at,
      updated_at: imageSetData.updated_at,
    };

    return imageSet;
  }

  async createImageSet(payload: ImageSetPayload) {
    const { name, description, width, height, is_primary = false, is_active = true } = payload;

    // Check for duplicate name
    const duplicateName = await prisma.image_set.findFirst({
      where: {
        name,
        is_deleted: false,
      },
    });

    if (duplicateName) {
      throw new Error('An image set with this name already exists');
    }

    const imageSet = await prisma.image_set.create({
      data: {
        name,
        description: description || null,
        width,
        height,
        is_primary,
        is_active,
        is_deleted: false,
      },
    });

    return imageSet;
  }

  async updateImageSet(id: number, payload: UpdateImageSetPayload) {
    const existingImageSet = await prisma.image_set.findFirst({
      where: {
        id,
        is_deleted: false,
      },
    });

    if (!existingImageSet) {
      throw new Error('Image set was not found');
    }

    // Check for duplicate name if name is being updated
    if (payload.name !== undefined && payload.name !== existingImageSet.name) {
      const duplicateName = await prisma.image_set.findFirst({
        where: {
          id: { not: id },
          name: payload.name,
          is_deleted: false,
        },
      });

      if (duplicateName) {
        throw new Error('An image set with this name already exists');
      }
    }

    const updateData: any = {};

    if (payload.name !== undefined) {
      updateData.name = payload.name;
    }
    if (payload.description !== undefined) {
      updateData.description = payload.description || null;
    }
    if (payload.width !== undefined) {
      updateData.width = payload.width;
    }
    if (payload.height !== undefined) {
      updateData.height = payload.height;
    }
    if (payload.is_primary !== undefined) {
      updateData.is_primary = payload.is_primary;
    }
    if (payload.is_active !== undefined) {
      updateData.is_active = payload.is_active;
    }

    const updatedImageSet = await prisma.image_set.update({
      where: { id },
      data: updateData,
    });

    return updatedImageSet;
  }

  async deleteImageSet(id: number) {
    const existingImageSet = await prisma.image_set.findFirst({
      where: {
        id,
        is_deleted: false,
      },
    });

    if (!existingImageSet) {
      throw new Error('Image set was not found');
    }

    const deletedImageSet = await prisma.image_set.update({
      where: { id },
      data: {
        is_deleted: true,
        is_active: false,
      },
    });

    return deletedImageSet;
  }

  async deleteImageSetBulk(ids: number[]) {
    if (!ids.length) {
      return { count: 0 };
    }

    const result = await prisma.image_set.updateMany({
      where: {
        id: { in: ids },
        is_deleted: false,
      },
      data: { is_deleted: true, is_active: false },
    });

    return { count: result.count };
  }
}

