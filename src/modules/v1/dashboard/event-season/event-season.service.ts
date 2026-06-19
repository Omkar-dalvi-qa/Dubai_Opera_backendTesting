import { prisma } from '@/config/prisma';
import {
  CreateEventSeasonPayload,
  GetAllEventSeasonParams,
  UpdateEventSeasonPayload,
} from './event-season.types';
import { getPaginationOptions } from '@/utils/pagination';
import { buildPrismaQuery } from '@/utils/queryBuilder';
import { slugify } from '@/utils/commonFunctions';

export class EventSeasonService {
  private async assertNoOtherCurrentSeason(excludeId?: number) {
    const existingCurrent = await prisma.event_season.findFirst({
      where: {
        is_deleted: false,
        is_current: true,
        ...(excludeId !== undefined ? { id: { not: excludeId } } : {}),
      },
      select: { name: true },
    });

    if (existingCurrent) {
      throw new Error(
        `"${existingCurrent.name}" is currently the active season. Deactivate it before setting another season as current.`,
      );
    }
  }

  async getAllEventSeasons(params: GetAllEventSeasonParams) {
    const { page, limit, search, sort, is_all, is_limited, is_active } = params;
    const { skip, take } = getPaginationOptions({ page, limit, is_all }, 10);

    const { where: queryWhere, orderBy } = buildPrismaQuery({
      query: { search, sort, is_active },
      searchFields: [{ field: 'name' }, { field: 'description' }],
      filterFields: [{ key: 'is_active', field: 'is_active', type: 'boolean' }],
      sortFields: [
        { key: 'id', field: 'id' },
        { key: 'name', field: 'name' },
        { key: 'sort_order', field: 'sort_order' },
        { key: 'created_at', field: 'created_at' },
        { key: 'updated_at', field: 'updated_at' },
      ],
      defaultSort: { key: 'sort_order', sortOrder: 'asc' },
      modelWhereType: prisma.event_season,
    });

    if (is_all === true) {
      queryWhere.AND.push({ is_active: true });
    }

    const where: Record<string, unknown> = {
      ...queryWhere,
      is_deleted: false,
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
          image_url: true,
          sort_order: true,
          is_active: true,
          is_current: true,
          created_at: true,
          updated_at: true,
        };

    const [rows, total] = await Promise.all([
      prisma.event_season.findMany({
        skip,
        take,
        where,
        orderBy,
        select: selectFields,
      }),
      prisma.event_season.count({ where }),
    ]);

    const dataToSend = {
      pageHeader: {
        title: 'Event seasons',
        key: 'event_seasons',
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
              { label: 'Active', value: true },
              { label: 'Inactive', value: false },
            ],
          },
        ],
      },
      tableHeader: [
        { key: 'name', title: 'Name', type: 'text', width: 250, sortable: true },
        { key: 'sort_order', title: 'Sort order', type: 'number', width: 100, sortable: true },
        { key: 'is_active', title: 'Active', type: 'boolean', width: 100, sortable: true },
        { key: 'is_current', title: 'Current', type: 'boolean', width: 100, sortable: true },
        { key: 'created_at', title: 'Created at', type: 'date', width: 150, sortable: true },
        { key: 'updated_at', title: 'Updated at', type: 'date', width: 150, sortable: true },
      ],
      data: rows,
    };

    return { eventSeasons: dataToSend, total };
  }

  async getEventSeasonById(id: number) {
    const row = await prisma.event_season.findFirst({
      where: {
        id,
        is_deleted: false,
      },
    });

    if (!row) {
      throw new Error('Event season was not found');
    }

    return row;
  }

  async createEventSeason(payload: CreateEventSeasonPayload) {
    const slug = slugify(payload.name.trim());
    const existing = await prisma.event_season.findFirst({
      where: { slug },
      select: { id: true },
    });
    if (existing) {
      throw new Error('Slug is already in use');
    }

    const isCurrent = payload.is_current ?? false;
    if (isCurrent) {
      await this.assertNoOtherCurrentSeason();
    }

    return prisma.event_season.create({
      data: {
        slug,
        name: payload.name.trim(),
        description: payload.description ?? '',
        image_url: payload.image_url ?? null,
        sort_order: payload.sort_order ?? 0,
        is_active: payload.is_active ?? true,
        is_current: isCurrent,
      },
    });
  }

  async updateEventSeason(id: number, payload: UpdateEventSeasonPayload) {
    const existing = await this.getEventSeasonById(id);

    if (payload.is_current === true && !existing.is_current) {
      await this.assertNoOtherCurrentSeason(id);
    }

    return prisma.event_season.update({
      where: { id },
      data: {
        ...(payload.name !== undefined ? { name: payload.name.trim() } : {}),
        ...(payload.description !== undefined ? { description: payload.description } : {}),
        ...(payload.image_url !== undefined ? { image_url: payload.image_url ?? null } : {}),
        ...(payload.sort_order !== undefined ? { sort_order: payload.sort_order } : {}),
        ...(payload.is_active !== undefined ? { is_active: payload.is_active } : {}),
        ...(payload.is_current !== undefined ? { is_current: payload.is_current } : {}),
      },
    });
  }

  async deleteEventSeason(id: number) {
    await this.getEventSeasonById(id);

    await prisma.event_season.update({
      where: { id },
      data: { is_deleted: true },
    });

    return { message: 'Event season deleted successfully' };
  }

  async deleteEventSeasonBulk(idsParam: string) {
    const ids = idsParam
      .split(',')
      .map(s => Number(s.trim()))
      .filter(n => Number.isInteger(n) && n > 0);

    if (!ids.length) {
      throw new Error('No valid ids provided');
    }

    await prisma.event_season.updateMany({
      where: {
        id: { in: ids },
        is_deleted: false,
      },
      data: { is_deleted: true },
    });

    return { message: 'Event seasons deleted successfully' };
  }
}
