import { Decimal } from '@prisma/client/runtime/client';
import { prisma } from '../../../config/prisma';
import {
  GetAllAddonsParams,
  CreateAddonPayload,
  UpdateAddonPayload,
  CreateAddonAvailabilityPayload,
  UpdateAddonAvailabilityPayload,
} from './addons.types';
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
    const { page, limit, search, sort, is_all } = params;
    const { skip, take } = getPaginationOptions({ page, limit, is_all }, 10);

    const { where: queryWhere, orderBy } = buildPrismaQuery({
      query: { search, sort },
      searchFields: [{ field: 'name' }, { field: 'description' }],
      filterFields: [
        { key: 'is_required', field: 'is_required', type: 'boolean' },
        { key: 'is_active', field: 'is_active', type: 'boolean' },
        { key: 'valid_from_min', field: 'valid_from', type: 'date' },
        { key: 'valid_from_max', field: 'valid_from', type: 'date' },
        { key: 'valid_to_min', field: 'valid_to', type: 'date' },
        { key: 'valid_to_max', field: 'valid_to', type: 'date' },
      ],
      sortFields: [
        { key: 'sort_order', field: 'sort_order' },
        { key: 'id', field: 'id' },
        { key: 'name', field: 'name' },
        { key: 'created_at', field: 'created_at' },
      ],
      defaultSort: { key: 'sort_order', sortOrder: 'asc' },
      modelWhereType: prisma.addon,
    });

    const where: any = {
      ...queryWhere,
      is_deleted: false,
    };

    const [addons, total] = await Promise.all([
      prisma.addon.findMany({
        skip,
        take,
        where,
        orderBy,
        include: {
          addonAvailabilities: {
            where: { is_deleted: false },
          },
        },
      }),
      prisma.addon.count({ where }),
    ]);

    const formattedAddons = addons.map(addon => ({
      ...addon,
      price: typeof addon.price === 'object' ? addon.price.toNumber() : addon.price,
    }));

    const dataToSend = {
      pageHeader: {
        title: 'Addons',
        key: 'addons',
        showSearch: true,
        showAdd: true,
        addType: 'page',
        showDateRangeFilter: true,
        filterBy: [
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
          key: 'valid_from',
          title: 'Valid From',
          type: 'date',
          width: 120,
          sortable: false,
        },
        {
          key: 'valid_to',
          title: 'Valid To',
          type: 'date',
          width: 120,
          sortable: false,
        },
        {
          key: 'sort_order',
          title: 'Sort Order',
          type: 'text',
          width: 100,
          sortable: true,
        },
      ],
      data: formattedAddons,
    };

    return { addons: dataToSend, total };
  }

  async getAddonById(id: number) {
    const addonData = await prisma.addon.findFirst({
      where: {
        id: id,
        is_deleted: false,
      },
      include: {
        addonAvailabilities: {
          where: { is_deleted: false },
        },
      },
    });

    if (!addonData) {
      throw new Error('Addon not found');
    }

    return {
      ...addonData,
      price: typeof addonData.price === 'object' ? addonData.price.toNumber() : addonData.price,
    };
  }

  async createAddon(payload: CreateAddonPayload) {
    const {
      name,
      description,
      is_required = false,
      image_url,
      price = 0,
      sort_order = 0,
      valid_from,
      valid_to,
      days_of_week = [],
      is_active = true,
    } = payload;

    // Check for duplicate name
    const duplicateName = await prisma.addon.findFirst({
      where: {
        name,
        is_deleted: false,
      },
    });

    if (duplicateName) {
      throw new Error('Addon name already exists');
    }

    // Validate date range
    if (valid_from && valid_to && new Date(valid_from) > new Date(valid_to)) {
      throw new Error('valid_to must be after valid_from');
    }

    const addon = await prisma.addon.create({
      data: {
        name,
        description: description ?? null,
        is_required,
        image_url: image_url ?? null,
        price: toDecimal(price),
        sort_order,
        valid_from: valid_from ? new Date(valid_from) : null,
        valid_to: valid_to ? new Date(valid_to) : null,
        days_of_week: days_of_week || [],
        is_active,
        is_deleted: false,
      },
    });

    return {
      ...addon,
      price: typeof addon.price === 'object' ? addon.price.toNumber() : addon.price,
    };
  }

  async updateAddon(id: number, payload: UpdateAddonPayload) {
    const existingAddon = await prisma.addon.findFirst({
      where: {
        id: id,
        is_deleted: false,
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
          id: { not: id },
          name: payload.name,
          is_deleted: false,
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
    if (payload.valid_from !== undefined) {
      updateData.valid_from = payload.valid_from ? new Date(payload.valid_from) : null;
    }
    if (payload.valid_to !== undefined) {
      updateData.valid_to = payload.valid_to ? new Date(payload.valid_to) : null;
    }
    if (payload.days_of_week !== undefined) {
      updateData.days_of_week = payload.days_of_week;
    }
    if (payload.is_active !== undefined) {
      updateData.is_active = payload.is_active;
    }

    // Validate date range if both dates are being updated
    if (updateData.valid_from !== undefined && updateData.valid_to !== undefined) {
      const validFrom = updateData.valid_from || existingAddon.valid_from;
      const validTo = updateData.valid_to || existingAddon.valid_to;
      if (validFrom && validTo && new Date(validFrom) > new Date(validTo)) {
        throw new Error('valid_to must be after valid_from');
      }
    } else if (updateData.valid_from !== undefined && existingAddon.valid_to) {
      if (new Date(updateData.valid_from) > new Date(existingAddon.valid_to)) {
        throw new Error('valid_to must be after valid_from');
      }
    } else if (updateData.valid_to !== undefined && existingAddon.valid_from) {
      if (new Date(existingAddon.valid_from) > new Date(updateData.valid_to)) {
        throw new Error('valid_to must be after valid_from');
      }
    }

    const updatedAddon = await prisma.addon.update({
      where: { id: id },
      data: updateData,
    });

    return {
      ...updatedAddon,
      price:
        typeof updatedAddon.price === 'object' ? updatedAddon.price.toNumber() : updatedAddon.price,
    };
  }

  async deleteAddon(id: number) {
    const existingAddon = await prisma.addon.findFirst({
      where: {
        id: id,
        is_deleted: false,
      },
    });

    if (!existingAddon) {
      throw new Error('Addon not found');
    }

    // Check if addon is used in any products
    const productAddonCount = await prisma.product_addon.count({
      where: {
        addon_id: id,
      },
    });

    if (productAddonCount > 0) {
      throw new Error('Cannot delete addon as it is associated with products');
    }

    const deletedAddon = await prisma.addon.update({
      where: { id: id },
      data: {
        is_deleted: true,
        is_active: false,
      },
    });

    return {
      ...deletedAddon,
      price:
        typeof deletedAddon.price === 'object' ? deletedAddon.price.toNumber() : deletedAddon.price,
    };
  }

  // ============================================
  // ADDON AVAILABILITY CRUD OPERATIONS
  // ============================================

  async getAllAddonAvailabilities(addonId: number) {
    const addon = await prisma.addon.findFirst({
      where: {
        id: addonId,
        is_deleted: false,
      },
    });

    if (!addon) {
      throw new Error('Addon not found');
    }

    const availabilities = await prisma.addon_availability.findMany({
      where: {
        addon_id: addonId,
        is_deleted: false,
      },
      orderBy: {
        start_time: 'asc',
      },
    });

    return availabilities;
  }

  async getAddonAvailabilityById(id: number) {
    const availability = await prisma.addon_availability.findFirst({
      where: {
        id: id,
        is_deleted: false,
      },
      include: {
        addon: {
          select: {
            id: true,
            name: true,
          },
        },
      },
    });

    if (!availability) {
      throw new Error('Addon availability not found');
    }

    return availability;
  }

  async createAddonAvailability(payload: CreateAddonAvailabilityPayload) {
    const { addon_id, start_time, end_time, is_active = true } = payload;

    // Verify addon exists
    const addon = await prisma.addon.findFirst({
      where: {
        id: addon_id,
        is_deleted: false,
      },
    });

    if (!addon) {
      throw new Error('Addon not found');
    }

    // Validate time range
    if (new Date(start_time) >= new Date(end_time)) {
      throw new Error('end_time must be after start_time');
    }

    const availability = await prisma.addon_availability.create({
      data: {
        addon_id,
        start_time: new Date(start_time),
        end_time: new Date(end_time),
        is_active,
        is_deleted: false,
      },
      include: {
        addon: {
          select: {
            id: true,
            name: true,
          },
        },
      },
    });

    return availability;
  }

  async updateAddonAvailability(id: number, payload: UpdateAddonAvailabilityPayload) {
    const existingAvailability = await prisma.addon_availability.findFirst({
      where: {
        id: id,
        is_deleted: false,
      },
    });

    if (!existingAvailability) {
      throw new Error('Addon availability not found');
    }

    const updateData: any = {};

    if (payload.start_time !== undefined) {
      updateData.start_time = new Date(payload.start_time);
    }
    if (payload.end_time !== undefined) {
      updateData.end_time = new Date(payload.end_time);
    }
    if (payload.is_active !== undefined) {
      updateData.is_active = payload.is_active;
    }

    // Validate time range
    const startTime = updateData.start_time || existingAvailability.start_time;
    const endTime = updateData.end_time || existingAvailability.end_time;

    if (new Date(startTime) >= new Date(endTime)) {
      throw new Error('end_time must be after start_time');
    }

    const updatedAvailability = await prisma.addon_availability.update({
      where: { id: id },
      data: updateData,
      include: {
        addon: {
          select: {
            id: true,
            name: true,
          },
        },
      },
    });

    return updatedAvailability;
  }

  async deleteAddonAvailability(id: number) {
    const existingAvailability = await prisma.addon_availability.findFirst({
      where: {
        id: id,
        is_deleted: false,
      },
    });

    if (!existingAvailability) {
      throw new Error('Addon availability not found');
    }

    const deletedAvailability = await prisma.addon_availability.update({
      where: { id: id },
      data: {
        is_deleted: true,
        is_active: false,
      },
    });

    return deletedAvailability;
  }
}
