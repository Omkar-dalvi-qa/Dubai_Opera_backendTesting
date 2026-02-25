import { prisma } from '../../../config/prisma';
import {
  GetAllAttributesParams,
  CreateAttributePayload,
  UpdateAttributePayload,
} from './attributes.types';
import { getPaginationOptions } from '@/utils/pagination';
import { buildPrismaQuery } from '@/utils/queryBuilder';

function generateSlug(name: string): string {
  return name
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

export class AttributeService {
  async getAllAttributes(params: GetAllAttributesParams) {
    const { page, limit, search, sort, is_all, is_active } = params;
    const { skip, take } = getPaginationOptions({ page, limit, is_all }, 10);

    const { where: queryWhere, orderBy } = buildPrismaQuery({
      query: { search, sort, is_active },
      searchFields: [{ field: 'name' }, { field: 'slug' }],
      filterFields: [{ key: 'is_active', field: 'is_active', type: 'boolean' }],
      sortFields: [
        { key: 'id', field: 'id' },
        { key: 'name', field: 'name' },
        { key: 'slug', field: 'slug' },
        { key: 'created_at', field: 'created_at' },
        { key: 'updated_at', field: 'updated_at' },
        { key: 'is_active', field: 'is_active' },
      ],
      defaultSort: { key: 'created_at', sortOrder: 'desc' },
      modelWhereType: prisma.attribute,
    });

    if (is_all === true) {
      queryWhere.AND.push({ is_active: true });
    }

    const where: any = {
      ...queryWhere,
      is_deleted: false,
    };

    const selectFields = {
      id: true,
      name: true,
      slug: true,
      is_active: true,
      created_at: true,
      updated_at: true,
      values: {
        select: {
          id: true,
          value: true,
          sort_order: true,
        },
      },
    };

    const [attributes, total] = await Promise.all([
      prisma.attribute.findMany({
        skip,
        take,
        where,
        orderBy,
        select: selectFields,
      }),
      prisma.attribute.count({ where }),
    ]);

    const dataToSend = {
      pageHeader: {
        title: 'Attributes',
        key: 'attributes',
        showSearch: true,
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
          key: 'name',
          title: 'Name',
          type: 'text',
          width: 150,
          sortable: true,
        },
        {
          key: 'slug',
          title: 'Slug',
          type: 'text',
          width: 150,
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
      data: attributes,
    };

    return { attributes: dataToSend, total };
  }

  async getAttributeById(id: number) {
    let attribute = {};

    const attributeId = typeof id === 'string' ? parseInt(id, 10) : id;
    const attributeData = await prisma.attribute.findFirst({
      where: {
        id: attributeId,
        is_deleted: false,
      },
      include: {
        values: {
          orderBy: {
            sort_order: 'asc',
          },
          select: {
            id: true,
            value: true,
            sort_order: true,
          },
        },
      },
    });

    if (!attributeData) {
      throw new Error('Attribute was not found');
    }

    attribute = attributeData;

    return attribute;
  }

  async createAttribute(payload: CreateAttributePayload) {
    const { name, slug, is_active = true, values } = payload;

    // Generate slug from name if not provided
    const finalSlug = slug || generateSlug(name);

    // Check for duplicate slug
    const duplicateSlug = await prisma.attribute.findFirst({
      where: {
        slug: finalSlug,
        is_deleted: false,
      },
    });

    if (duplicateSlug) {
      throw new Error('An attribute with this slug already exists');
    }

    // Check for duplicate name
    const duplicateName = await prisma.attribute.findFirst({
      where: {
        name,
        is_deleted: false,
      },
    });

    if (duplicateName) {
      throw new Error('An attribute with this name already exists');
    }

    const attribute = await prisma.attribute.create({
      data: {
        name,
        slug: finalSlug,
        is_active,
        is_deleted: false,
        values: {
          create: values?.map(value => ({
            value: value.value,
            sort_order: value.sort_order,
          })),
        },
      },
    });

    return attribute;
  }

  async updateAttribute(id: number, payload: UpdateAttributePayload) {
    console.log('payload', payload);
    const existingAttribute = await prisma.attribute.findFirst({
      where: {
        id: id,
        is_deleted: false,
      },
    });

    if (!existingAttribute) {
      throw new Error('Attribute was not found');
    }

    const updateData: any = {};

    if (payload.name !== undefined) {
      // Check for duplicate name if name is being updated
      const duplicateName = await prisma.attribute.findFirst({
        where: {
          id: { not: id },
          name: payload.name,
          is_deleted: false,
        },
      });

      if (duplicateName) {
        throw new Error('An attribute with this name already exists');
      }
      updateData.name = payload.name;

      // Auto-generate slug if name changed but slug not provided
      if (payload.slug === undefined) {
        updateData.slug = generateSlug(payload.name);
      }
    }

    if (payload.is_active !== undefined) {
      updateData.is_active = payload.is_active;
    }

    if (payload.values !== undefined) {
      updateData.values = {
        deleteMany: {},
        create: payload.values?.map(value => ({
          value: value.value,
          sort_order: value.sort_order,
        })),
      };
    }

    const updatedAttribute = await prisma.attribute.update({
      where: { id: id },
      data: updateData,
    });

    return updatedAttribute;
  }

  async deleteAttribute(id: number) {
    const existingAttribute = await prisma.attribute.findFirst({
      where: {
        id: id,
        is_deleted: false,
      },
    });

    if (!existingAttribute) {
      throw new Error('Attribute was not found');
    }

    // Check if attribute is used in any products
    const productAttributeCount = await prisma.product_attribute_value.count({
      where: {
        attribute_id: id,
      },
    });

    if (productAttributeCount > 0) {
      throw new Error('This attribute cannot be deleted because it is associated with products');
    }

    // Delete attribute and its associated values in a transaction
    const deletedAttribute = await prisma.$transaction(async (tx) => {
      // Delete all associated attribute values first
      await tx.attribute_value.deleteMany({
        where: {
          attribute_id: id,
        },
      });

      // Then soft-delete the attribute
      return tx.attribute.update({
        where: { id: id },
        data: {
          is_deleted: true,
          is_active: false,
        },
      });
    });

    return deletedAttribute;
  }

  async deleteAttributeBulk(ids: number[]) {
    if (!ids.length) {
      return { count: 0, deletedIds: [] };
    }

    const existing = await prisma.attribute.findMany({
      where: {
        id: { in: ids },
        is_deleted: false,
      },
      select: { id: true },
    });

    const deletedIds: number[] = [];
    let count = 0;

    for (const row of existing) {
      const productAttributeCount = await prisma.product_attribute_value.count({
        where: { attribute_id: row.id },
      });
      if (productAttributeCount > 0) {
        continue;
      }
      await prisma.$transaction(async (tx) => {
        await tx.attribute_value.deleteMany({
          where: { attribute_id: row.id },
        });
        await tx.attribute.update({
          where: { id: row.id },
          data: { is_deleted: true, is_active: false },
        });
      });
      deletedIds.push(row.id);
      count += 1;
    }

    return { count, deletedIds };
  }
}
