import { Decimal } from '@prisma/client/runtime/client';
import { prisma } from '@/config/prisma';
import {
  GetAllAddonsParams,
  CreateAddonPayload,
  UpdateAddonPayload,
} from './addons.types';
import { getPaginationOptions } from '@/utils/pagination';
import { buildPrismaQuery } from '@/utils/queryBuilder';
import { formatTimeToString } from '@/utils/commonFunctions';

function toDecimal(value: string | number | undefined): Decimal {
  if (value === undefined) {
    return new Decimal(0);
  }
  return new Decimal(typeof value === 'string' ? value : value.toString());
}

function convertTimeStringToDateTime(timeString: string | Date): Date {
  // If it's already a Date object, return it
  if (timeString instanceof Date) {
    return timeString;
  }

  // If it's a time string in HH:mm format, convert it
  if (typeof timeString === 'string' && timeString.includes(':')) {
    const today = new Date();
    const [hours, minutes] = timeString.split(':').map(Number);
    const dateTime = new Date(today);
    dateTime.setHours(hours!, minutes!, 0, 0);
    return dateTime;
  }

  // Otherwise, try to parse it as a date string
  return new Date(timeString);
}

export class AddonService {
  async getAllAddons(params: GetAllAddonsParams) {
    const { page, limit, search, sort, is_all, is_active, is_required, product_type, created_at_min, created_at_max, addon_type } = params;
    const { skip, take } = getPaginationOptions({ page, limit, is_all }, 10);
    console.log(params)
    const { where: queryWhere, orderBy } = buildPrismaQuery({
      query: { search, sort, is_active, is_required, product_type, created_at_min, created_at_max, addon_type },
      searchFields: [{ field: 'name' }, { field: 'description' }],
      filterFields: [
        { key: 'is_required', field: 'is_required', type: 'boolean' },
        { key: 'addon_type', field: 'addon_type', type: 'enum' },
        { key: 'is_active', field: 'is_active', type: 'boolean' },
        { key: 'is_active', field: 'is_active', type: 'boolean' },
        { key: 'product_type', field: 'product_type', type: 'enum' },
        { key: 'created_at_min', field: 'valid_from', type: 'date' },
        { key: 'created_at_max', field: 'valid_to', type: 'date' },
      ],
      sortFields: [
        { key: 'sort_order', field: 'sort_order' },
        { key: 'id', field: 'id' },
        { key: 'name', field: 'name' },
        { key: 'created_at', field: 'created_at' },
        { key: 'is_required', field: 'is_required' },
        { key: 'is_active', field: 'is_active' },
      ],
      defaultSort: { key: 'sort_order', sortOrder: 'asc' },
      modelWhereType: prisma.addon,
    });
    
    if (is_all === true) {
      queryWhere.AND.push({ is_active: true });
    }

    const where: any = {
      ...queryWhere,
      is_deleted: false,

      show_on_product_page:true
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

    const addonTypeLabelMap: Record<string, string> = {
      FNB: "Food & Beverage",
      MERCHANDISE: "Merchandise",
      NO_CATEGORY: "No Category",
    };

    const formattedAddons = addons.map((addon) => ({
      ...addon,
      price: typeof addon.price === "object" ? addon.price.toNumber() : addon.price,
      availability: addon.addonAvailabilities.map((avail) => ({
        ...avail,
        start_time: formatTimeToString(avail.start_time),
        end_time: formatTimeToString(avail.end_time),
      })),
      addon_type: addonTypeLabelMap[addon.addon_type] ?? addon.addon_type,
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
            key: 'addon_type',
            label: 'Category',
            type: 'enum',
            options: [
              {
                label: 'No Category',
                value: "NO_CATEGORY",
              },
              {
                label: 'Food & Beverage',
                value: "FNB",
              },
              {
                label: 'Merchandise',
                value: "MERCHANDISE",
              },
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
          key: 'addon_type',
          title: 'Type',
          type: 'text',
          width: 100,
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
      throw new Error('Addon was not found');
    }

    return {
      ...addonData,
      price: typeof addonData.price === 'object' ? addonData.price.toNumber() : addonData.price,
      availability: addonData.addonAvailabilities.map(avail => ({
        ...avail,
        start_time: formatTimeToString(avail.start_time),
        end_time: formatTimeToString(avail.end_time),
      })),
    };
  }

  async createAddon(payload: CreateAddonPayload) {
    const {
      name,
      description,
      product_type = 'SINGLE',
      addon_type = 'FNB',
      is_required = false,
      quantity_equals_ticket_count = false,
      default_stock_quantity = 0,
      image_url,
      price = 0,
      sort_order = 0,
      valid_from,
      valid_to,
      days_of_week = [],
      is_active = true,
      availability = [],
    } = payload;

    // Check for duplicate name
    const duplicateName = await prisma.addon.findFirst({
      where: {
        name,
        is_deleted: false,

        show_on_product_page:true
      },
    });

    if (duplicateName) {
      throw new Error('An addon with this name already exists');
    }

    // Validate date range
    if (valid_from && valid_to && new Date(valid_from) > new Date(valid_to)) {
      throw new Error('Valid To must be after Valid From');
    }

    // Validate availability time ranges
    if (availability && availability.length > 0) {
      for (const avail of availability) {
        const startDateTime = convertTimeStringToDateTime(avail.start_time);
        const endDateTime = convertTimeStringToDateTime(avail.end_time);
        if (startDateTime >= endDateTime) {
          throw new Error('End Time must be after Start Time for all availability entries');
        }
      }
    }

    const addon = await prisma.addon.create({
      data: {
        name,
        description: description ?? null,
        product_type,
        addon_type,
        is_required,
        quantity_equals_ticket_count,
        default_stock_quantity,
        image_url: image_url ?? null,
        price: toDecimal(price),
        sort_order,
        valid_from: product_type === 'EVENT' ? null : valid_from ? new Date(valid_from) : null,
        valid_to: product_type === 'EVENT' ? null : valid_to ? new Date(valid_to) : null,
        days_of_week: days_of_week || [],
        is_active,
        is_deleted: false,
        addonAvailabilities: {
          create: availability.map(avail => ({
            start_time: convertTimeStringToDateTime(avail.start_time),
            end_time: convertTimeStringToDateTime(avail.end_time),
            is_active: avail.is_active ?? true,
            is_deleted: false,
          })),
        },
      },
      include: {
        addonAvailabilities: {
          where: { is_deleted: false },
        },
      },
    });

    return {
      ...addon,
      price: typeof addon.price === 'object' ? addon.price.toNumber() : addon.price,
      availability: addon.addonAvailabilities.map(avail => ({
        ...avail,
        start_time: formatTimeToString(avail.start_time),
        end_time: formatTimeToString(avail.end_time),
      })),
    };
  }

  async updateAddon(id: number, payload: UpdateAddonPayload) {
    const existingAddon = await prisma.addon.findFirst({
      where: {
        id: id,
        is_deleted: false,
        show_on_product_page:true
      },
    });

    if (!existingAddon) {
      throw new Error('Addon was not found');
    }

    const updateData: any = {};

    if (payload.name !== undefined) {
      // Check for duplicate name if name is being updated
      const duplicateName = await prisma.addon.findFirst({
        where: {
          id: { not: id },
          name: payload.name,
          is_deleted: false,
          show_on_product_page:true
        },
      });

      if (duplicateName) {
        throw new Error('An addon with this name already exists');
      }
      updateData.name = payload.name;
    }
    if (payload.description !== undefined) {
      updateData.description = payload.description ?? null;
    }
    if (payload.product_type !== undefined) {
      updateData.product_type = payload.product_type;
      if (payload.product_type === 'EVENT') {
        updateData.valid_from = null;
        updateData.valid_to = null;
      }
    }
    if (payload.addon_type !== undefined) {
      updateData.addon_type = payload.addon_type;
    }
    if (payload.product_type !== undefined) {
      updateData.product_type = payload.product_type;
      if (payload.product_type === 'EVENT') {
        updateData.valid_from = null;
        updateData.valid_to = null;
      }
    }
    if (payload.is_required !== undefined) {
      updateData.is_required = payload.is_required;
    }
    if (payload.quantity_equals_ticket_count !== undefined) {
      updateData.quantity_equals_ticket_count = payload.quantity_equals_ticket_count;
    }
    if (payload.default_stock_quantity !== undefined) {
      updateData.default_stock_quantity = payload.default_stock_quantity;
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
        throw new Error('Valid To must be after Valid From');
      }
    } else if (updateData.valid_from !== undefined && existingAddon.valid_to) {
      if (new Date(updateData.valid_from) > new Date(existingAddon.valid_to)) {
        throw new Error('Valid To must be after Valid From');
      }
    } else if (updateData.valid_to !== undefined && existingAddon.valid_from) {
      if (new Date(existingAddon.valid_from) > new Date(updateData.valid_to)) {
        throw new Error('Valid To must be after Valid From');
      }
    }

    // Handle availability updates
    if (payload.availability !== undefined) {
      // Validate availability time ranges
      if (payload.availability.length > 0) {
        for (const avail of payload.availability) {
          const startDateTime = convertTimeStringToDateTime(avail.start_time);
          const endDateTime = convertTimeStringToDateTime(avail.end_time);
          if (startDateTime >= endDateTime) {
            throw new Error('End Time must be after Start Time for all availability entries');
          }
        }
      }

      // Soft delete all existing availabilities
      await prisma.addon_availability.updateMany({
        where: {
          addon_id: id,
          is_deleted: false,
        },
        data: {
          is_deleted: true,
          is_active: false,
        },
      });

      // Create new availabilities if provided
      if (payload.availability.length > 0) {
        await prisma.addon_availability.createMany({
          data: payload.availability.map(avail => ({
            addon_id: id,
            start_time: convertTimeStringToDateTime(avail.start_time),
            end_time: convertTimeStringToDateTime(avail.end_time),
            is_active: avail.is_active ?? true,
            is_deleted: false,
          })),
        });
      }
    }

    const updatedAddon = await prisma.addon.update({
      where: { id: id },
      data: updateData,
      include: {
        addonAvailabilities: {
          where: { is_deleted: false },
        },
      },
    });

    return {
      ...updatedAddon,
      price:
        typeof updatedAddon.price === 'object' ? updatedAddon.price.toNumber() : updatedAddon.price,
        availability: updatedAddon.addonAvailabilities.map(avail => ({
        ...avail,
        start_time: formatTimeToString(avail.start_time),
        end_time: formatTimeToString(avail.end_time),
      })),
    };
  }

  async deleteAddon(id: number) {
    const existingAddon = await prisma.addon.findFirst({
      where: {
        id: id,
        is_deleted: false,
        show_on_product_page:true
      },
    });

    if (!existingAddon) {
      throw new Error('Addon was not found');
    }

    // Check if addon is used in any products
    const productAddonCount = await prisma.product_addon.count({
      where: {
        addon_id: id,
      },
    });

    if (productAddonCount > 0) {
      throw new Error('This addon cannot be deleted because it is associated with products');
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

  async deleteAddonBulk(ids: number[]) {
    if (!ids.length) {
      return { count: 0, deletedIds: [] };
    }

    const existing = await prisma.addon.findMany({
      where: {
        id: { in: ids },
        is_deleted: false,
        show_on_product_page:true
      },
      select: { id: true },
    });

    const deletedIds: number[] = [];
    let count = 0;

    for (const row of existing) {
      const productAddonCount = await prisma.product_addon.count({
        where: { addon_id: row.id },
      });
      if (productAddonCount > 0) {
        continue;
      }
      await prisma.addon.update({
        where: { id: row.id },
        data: { is_deleted: true, is_active: false },
      });
      deletedIds.push(row.id);
      count += 1;
    }

    return { count, deletedIds };
  }
}
