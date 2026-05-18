import { prisma } from '@/config/prisma';
import { buildPrismaQuery } from '@/utils/queryBuilder';
import { getPaginationOptions } from '@/utils/pagination';
import {
  CreateEventPresenterPayload,
  UpdateEventPresenterPayload,
} from './event-presenters.types';

export class EventPresentersService {
  async getAllEventPresenters(query: Record<string, unknown>) {
    const { skip, take } = getPaginationOptions(query, 10);

    const { where, orderBy } = buildPrismaQuery({
      query,
      searchFields: [{ field: 'name' }, { field: 'description' }],
      filterFields: [{ key: 'is_active', field: 'is_active', type: 'boolean' }],
      sortFields: [
        { key: 'created_at', field: 'created_at' },
        { key: 'updated_at', field: 'updated_at' },
        { key: 'name', field: 'name' },
        { key: 'sort_order', field: 'sort_order' },
        { key: 'is_active', field: 'is_active' },
      ],
      defaultSort: { key: 'sort_order', sortOrder: 'asc' },
      modelWhereType: prisma.event_presenter,
    });

    if (query['is_all'] === 'true' || query['is_all'] === true) {
      where.AND.push({ is_active: true });
    }

    const isLimited = query['is_limited'] === 'true' || query['is_limited'] === true;
    const selectFields = isLimited
      ? {
          id: true,
          name: true,
          sort_order: true,
        }
      : {
          id: true,
          name: true,
          description: true,
          image_url: true,
          sort_order: true,
          is_active: true,
          created_at: true,
          updated_at: true,
        };

    const [rows, total] = await Promise.all([
      prisma.event_presenter.findMany({
        skip,
        take,
        where,
        orderBy,
        select: selectFields,
      }),
      prisma.event_presenter.count({ where }),
    ]);

    const dataToSend = {
      pageHeader: {
        title: 'Event presenters',
        key: 'event_presenters',
        showSearch: true,
        showAdd: true,
        addType: 'page',
        is_all_records: true,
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
        { key: 'name', title: 'Name', type: 'text', width: 200, sortable: true },
        { key: 'description', title: 'Description', type: 'text', width: 260, sortable: false },
        { key: 'sort_order', title: 'Order', type: 'number', width: 90, sortable: true },
        { key: 'is_active', title: 'Active', type: 'boolean', width: 90, sortable: true },
        { key: 'created_at', title: 'Created At', type: 'date', width: 150, sortable: true },
        { key: 'updated_at', title: 'Updated At', type: 'date', width: 150, sortable: true },
      ],
      data: rows,
    };

    return { eventPresenters: dataToSend, total };
  }

  async getEventPresenterById(id: number) {
    const row = await prisma.event_presenter.findFirst({
      where: { id, is_deleted: false },
    });

    if (!row) {
      throw new Error('Event presenter was not found');
    }

    return {
      id: row.id,
      name: row.name,
      description: row.description,
      image_url: row.image_url,
      sort_order: row.sort_order,
      is_active: row.is_active,
      created_at: row.created_at,
      updated_at: row.updated_at,
    };
  }

  async createEventPresenter(payload: CreateEventPresenterPayload) {
    const { name, description, image_url, is_active } = payload;

    let sortOrder = payload.sort_order;
    if (sortOrder === undefined) {
      const agg = await prisma.event_presenter.aggregate({
        where: { is_deleted: false },
        _max: { sort_order: true },
      });
      sortOrder = (agg._max.sort_order ?? -1) + 1;
    }

    return prisma.event_presenter.create({
      data: {
        name,
        description: description ?? null,
        image_url: image_url ?? null,
        sort_order: sortOrder,
        is_active: is_active ?? true,
        is_deleted: false,
      },
    });
  }

  async updateEventPresenter(id: number, payload: UpdateEventPresenterPayload) {
    const existing = await prisma.event_presenter.findFirst({
      where: { id, is_deleted: false },
    });

    if (!existing) {
      throw new Error('Event presenter was not found');
    }

    const updateData: {
      name?: string;
      description?: string | null;
      image_url?: string | null;
      sort_order?: number;
      is_active?: boolean;
    } = {};

    if (payload.name !== undefined) {
      updateData.name = payload.name;
    }
    if (payload.description !== undefined) {
      updateData.description = payload.description ?? null;
    }
    if (payload.image_url !== undefined) {
      updateData.image_url = payload.image_url ?? null;
    }
    if (payload.sort_order !== undefined) {
      updateData.sort_order = payload.sort_order;
    }
    if (payload.is_active !== undefined) {
      updateData.is_active = payload.is_active;
    }

    return prisma.event_presenter.update({
      where: { id },
      data: updateData,
    });
  }

  async deleteEventPresenter(id: number) {
    const existing = await prisma.event_presenter.findFirst({
      where: { id, is_deleted: false },
    });

    if (!existing) {
      throw new Error('Event presenter was not found');
    }

    return prisma.event_presenter.update({
      where: { id },
      data: { is_deleted: true, is_active: false },
    });
  }

  async deleteEventPresentersBulk(ids: number[]) {
    if (!ids.length) {
      return { count: 0, deletedIds: [] as number[] };
    }

    const existing = await prisma.event_presenter.findMany({
      where: { id: { in: ids }, is_deleted: false },
      select: { id: true },
    });

    const existingIds = existing.map(r => r.id);
    let count = 0;

    for (const row of existing) {
      await prisma.event_presenter.update({
        where: { id: row.id },
        data: { is_deleted: true, is_active: false },
      });
      count += 1;
    }

    return { count, deletedIds: existingIds };
  }
}
