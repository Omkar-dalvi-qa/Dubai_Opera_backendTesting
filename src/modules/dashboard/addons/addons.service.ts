import { Decimal } from '@prisma/client/runtime/client';
import { prisma } from '../../../config/prisma';
import { GetAllAddonsParams, CreateAddonPayload, UpdateAddonPayload } from './addons.types';
import { getPaginationOptions } from '@/utils/pagination';
import { buildPrismaQuery } from '@/utils/queryBuilder';

function toDecimal(value: string | number | undefined): Decimal {
  if (value === undefined) {
    return new Decimal(0);
  }
  return new Decimal(typeof value === 'string' ? value : value.toString());
}

export class AddonService {
  async getAllAddons(params: GetAllAddonsParams) {
    const { page, limit, search, sort, is_all, is_limited, type } = params;
    const { skip, take } = getPaginationOptions({ page, limit, is_all }, 10);

    const { where: queryWhere, orderBy } = buildPrismaQuery({
      query: { search, sort },
      searchFields: [{ field: 'name' }, { field: 'description' }],
      filterFields: [
        { key: 'type', field: 'type', type: 'string' },
        { key: 'is_required', field: 'is_required', type: 'boolean' },
      ],
      sortFields: [
        { key: 'sort_order', field: 'sort_order' },
        { key: 'id', field: 'id' },
        { key: 'name', field: 'name' },
      ],
      defaultSort: { key: 'sort_order', sortOrder: 'asc' },
      modelWhereType: prisma.addon,
    });

    const where: any = {
      ...queryWhere,
    };

    if (type) {
      where.type = type;
    }

    const selectFields = {
      id: true,
      name: true,
      description: true,
      type: true,
      is_required: true,
      image_url: true,
      price: true,
      sort_order: true,
    };

    const [addons, total] = await Promise.all([
      prisma.addon.findMany({
        skip,
        take,
        where,
        orderBy,
        select: selectFields,
      }),
      prisma.addon.count({ where }),
    ]);

    const dataToSend = {
      pageHeader: {
        title: 'Addons',
        key: 'addons',
        showSearch: true,
        showAdd: true,
        addType: 'page',
        showDateRangeFilter: false,
        filterBy: [
          {
            key: 'type',
            label: 'Type',
            type: 'string',
            options: [
              { label: 'Checkbox', value: 'CHECKBOX' },
              { label: 'Radio', value: 'RADIO' },
              { label: 'Dropdown', value: 'DROPDOWN' },
              { label: 'Text', value: 'TEXT' },
              { label: 'Quantity', value: 'QUANTITY' },
            ],
          },
          {
            key: 'is_required',
            label: 'Required',
            type: 'boolean',
            options: [
              {
                label: 'Required',
                value: true,
              },
              {
                label: 'Optional',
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
          key: 'type',
          title: 'Type',
          type: 'text',
          width: 120,
          sortable: false,
        },
        {
          key: 'description',
          title: 'Description',
          type: 'text',
          width: 200,
          sortable: false,
        },
        {
          key: 'price',
          title: 'Price',
          type: 'text',
          width: 100,
          sortable: false,
        },
        {
          key: 'is_required',
          title: 'Required',
          type: 'boolean',
          width: 100,
          sortable: true,
        },
        {
          key: 'sort_order',
          title: 'Sort Order',
          type: 'text',
          width: 100,
          sortable: true,
        },
      ],
      data: addons,
    };

    return { addons: dataToSend, total };
  }

  async getAddonById(id: string | number) {
    let addon = {};
    if (id !== 'new') {
      const addonId = typeof id === 'string' ? parseInt(id, 10) : id;
      const addonData = await prisma.addon.findFirst({
        where: {
          id: addonId,
        },
      });

      if (!addonData) {
        throw new Error('Addon not found');
      }

      addon = {
        ...addonData,
        price: typeof addonData.price === 'object' ? addonData.price.toNumber() : addonData.price,
      };
    }

    return addon;
  }

  async createAddon(payload: CreateAddonPayload) {
    const {
      name,
      description,
      type,
      is_required = false,
      image_url,
      price = 0,
      sort_order = 0,
    } = payload;

    // Check for duplicate name
    const duplicateName = await prisma.addon.findFirst({
      where: {
        name,
      },
    });

    if (duplicateName) {
      throw new Error('Addon name already exists');
    }

    const addon = await prisma.addon.create({
      data: {
        name,
        description: description ?? null,
        type,
        is_required,
        image_url: image_url ?? null,
        price: toDecimal(price),
        sort_order,
        is_active: true,
      },
    });

    return {
      ...addon,
      price: typeof addon.price === 'object' ? addon.price.toNumber() : addon.price,
    };
  }

  async updateAddon(id: string | number, payload: UpdateAddonPayload) {
    const addonId = typeof id === 'string' ? parseInt(id, 10) : id;
    const existingAddon = await prisma.addon.findFirst({
      where: {
        id: addonId,
      },
    });

    if (!existingAddon) {
      throw new Error('Addon not found');
    }

    const updateData: any = {};

    if (payload.name !== undefined) {
      // Check for duplicate name if name is being updated
      const duplicateName = await prisma.addon.findFirst({
        where: {
          id: { not: addonId },
          name: payload.name,
        },
      });

      if (duplicateName) {
        throw new Error('Addon name already exists');
      }
      updateData.name = payload.name;
    }
    if (payload.description !== undefined) {
      updateData.description = payload.description ?? null;
    }
    if (payload.type !== undefined) {
      updateData.type = payload.type;
    }
    if (payload.is_required !== undefined) {
      updateData.is_required = payload.is_required;
    }
    if (payload.image_url !== undefined) {
      updateData.image_url = payload.image_url ?? null;
    }
    if (payload.price !== undefined) {
      updateData.price = toDecimal(payload.price);
    }
    if (payload.sort_order !== undefined) {
      updateData.sort_order = payload.sort_order;
    }
    if (payload.is_active !== undefined) {
      updateData.is_active = payload.is_active;
    }

    const updatedAddon = await prisma.addon.update({
      where: { id: addonId },
      data: updateData,
    });

    return {
      ...updatedAddon,
      price:
        typeof updatedAddon.price === 'object' ? updatedAddon.price.toNumber() : updatedAddon.price,
    };
  }

  async deleteAddon(id: string | number) {
    const addonId = typeof id === 'string' ? parseInt(id, 10) : id;
    const existingAddon = await prisma.addon.findFirst({
      where: {
        id: addonId,
      },
    });

    if (!existingAddon) {
      throw new Error('Addon not found');
    }

    // Check if addon is used in any products
    const productAddonCount = await prisma.product_addon.count({
      where: {
        addon_id: addonId,
      },
    });

    if (productAddonCount > 0) {
      throw new Error('Cannot delete addon as it is associated with products');
    }

    const deletedAddon = await prisma.addon.delete({
      where: { id: addonId },
    });

    return {
      ...deletedAddon,
      price:
        typeof deletedAddon.price === 'object' ? deletedAddon.price.toNumber() : deletedAddon.price,
    };
  }
}
