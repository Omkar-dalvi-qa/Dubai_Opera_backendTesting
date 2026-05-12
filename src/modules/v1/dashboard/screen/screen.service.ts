import { prisma } from '@/config/prisma';
import { getPaginationOptions } from '@/utils/pagination';
import { buildPrismaQuery } from '@/utils/queryBuilder';
import {
  EventSchedulerScreenOption,
  GetAllScreensParams,
  ScreenPayload,
  UpdateScreenPayload,
} from './screen.types';
import { AuthenticatedRequest } from '@/middleware/authmiddleware';
import { isBusinessUnitUser, slugify } from '@/utils/commonFunctions';

const screenListInclude = {
  business_unit: { select: { id: true, name: true } },
  location: { select: { id: true, name: true } },
  sub_location: { select: { id: true, name: true } },
  active_screen_layout: {
    select: { id: true, label: true, is_draft: true, published_at: true },
  },
} as const;

const screenDetailInclude = screenListInclude;

async function assertScreenHierarchy(
  business_unit_id: number,
  location_id: number | null | undefined,
  sub_location_id: number | null | undefined,
): Promise<void> {
  if (location_id == null) {
    if (sub_location_id != null) {
      throw new Error('Sub-location requires a location');
    }
    return;
  }
  const location = await prisma.location.findFirst({
    where: { id: location_id, is_deleted: false },
  });
  if (!location) {
    throw new Error('Location was not found');
  }
  if (location.business_unit_id !== business_unit_id) {
    throw new Error('Location does not belong to the selected business unit');
  }
  if (sub_location_id != null) {
    const sub = await prisma.sub_location.findFirst({
      where: { id: sub_location_id, is_deleted: false },
    });
    if (!sub) {
      throw new Error('Sub-location was not found');
    }
    if (sub.location_id !== location_id) {
      throw new Error('Sub-location does not belong to the selected location');
    }
  }
}

async function assertActiveLayoutBelongsToScreen(
  screenId: number,
  layoutId: number,
): Promise<void> {
  const layout = await prisma.screen_layout.findFirst({
    where: {
      id: layoutId,
      screen_id: screenId,
      is_deleted: false,
    },
  });
  if (!layout) {
    throw new Error('Screen layout was not found for this screen');
  }
}

export class ScreenService {
  private async assertScreenLayoutsNotUsedInUpcomingSchedules(screenId: number) {
    const now = new Date();
    const startOfTodayUtc = new Date(
      Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate(), 0, 0, 0, 0),
    );
    const startOfTomorrowUtc = new Date(startOfTodayUtc.getTime() + 24 * 60 * 60 * 1000);

    const futureUsage = await prisma.event_config.findFirst({
      where: {
        is_deleted: false,
        is_active: true,
        start_datetime: { gte: startOfTomorrowUtc },
        layout: {
          is: {
            screen_id: screenId,
            is_deleted: false,
            is_active: true,
          },
        },
      },
      select: { id: true },
    });
    if (futureUsage) {
      throw new Error(
        'Screen cannot be deleted because one of its layouts is used in an upcoming schedule',
      );
    }

    const todayUsageRows = await prisma.event_config.findMany({
      where: {
        is_deleted: false,
        is_active: true,
        start_datetime: { gte: startOfTodayUtc, lt: startOfTomorrowUtc },
        layout: {
          is: {
            screen_id: screenId,
            is_deleted: false,
            is_active: true,
          },
        },
      },
      select: {
        start_datetime: true,
        // time_slot: {
        //   select: {
        //     start_time: true,
        //   },
        // },
      },
    });

    const hasUpcomingTodayUsage = todayUsageRows.some(row => {
      const eventDate = row?.start_datetime ? new Date(row.start_datetime) : null;
      if (!eventDate || Number.isNaN(eventDate.getTime())) return false;
      const startTime = row?.start_datetime ? new Date(row.start_datetime) : null;
      const startDateTime = new Date(eventDate);
      if (startTime && !Number.isNaN(startTime.getTime())) {
        startDateTime.setUTCHours(startTime.getUTCHours(), startTime.getUTCMinutes(), 0, 0);
      } else {
        startDateTime.setUTCHours(23, 59, 59, 999);
      }
      return startDateTime >= now;
    });

    if (hasUpcomingTodayUsage) {
      throw new Error(
        'Screen cannot be deleted because one of its layouts is used in an upcoming schedule',
      );
    }
  }

  async getAllScreens(params: GetAllScreensParams) {
    const {
      page,
      limit,
      search,
      sort,
      is_all,
      is_limited,
      is_active,
      business_unit_id,
      location_id,
      sub_location_id,
    } = params;
    const { skip, take } = getPaginationOptions({ page, limit, is_all }, 10);

    const query: Record<string, unknown> = {
      search,
      sort,
      is_active,
    };
    if (business_unit_id != null) query['business_unit_id'] = business_unit_id;
    if (location_id != null) query['location_id'] = location_id;
    if (sub_location_id != null) query['sub_location_id'] = sub_location_id;

    const { where, orderBy } = buildPrismaQuery({
      query,
      searchFields: [{ field: 'name' }, { field: 'code' }],
      filterFields: [
        { key: 'is_active', field: 'is_active', type: 'boolean' },
        { key: 'business_unit_id', field: 'business_unit_id', type: 'number' },
        { key: 'location_id', field: 'location_id', type: 'number' },
        { key: 'sub_location_id', field: 'sub_location_id', type: 'number' },
      ],
      sortFields: [
        { key: 'created_at', field: 'created_at' },
        { key: 'updated_at', field: 'updated_at' },
        { key: 'name', field: 'name' },
        { key: 'code', field: 'code' },
        { key: 'sort_order', field: 'sort_order' },
        { key: 'is_active', field: 'is_active' },
      ],
      defaultSort: { key: 'sort_order', sortOrder: 'asc' },
      modelWhereType: prisma.screen,
    });

    if (is_all === true) {
      where.AND.push({ is_active: true });
    }

    const whereClause = where;

    const selectFields = is_limited
      ? {
          id: true,
          name: true,
          code: true,
          location_id: true,
          sub_location_id: true,
          business_unit_id: true,
          sort_order: true,
        }
      : undefined;

    const listArgs = {
      skip,
      take,
      where: whereClause,
      orderBy,
    };

    const [rawScreens, total] = await Promise.all([
      is_limited
        ? prisma.screen.findMany({
            ...listArgs,
            select: selectFields!,
          })
        : prisma.screen.findMany({
            ...listArgs,
            include: screenListInclude,
          }),
      prisma.screen.count({ where: whereClause }),
    ]);

    const screens = is_limited
      ? rawScreens
      : (rawScreens as any[]).map(s => ({
          ...s,
          business_unit_name: s.business_unit?.name ?? '',
          location_name: s.location?.name ?? '',
          sub_location_name: s.sub_location?.name ?? '',
        }));

    const dataToSend = {
      pageHeader: {
        title: 'Screens',
        key: 'screens',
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
        { key: 'name', title: 'Name', type: 'text', width: 180, sortable: true },
        { key: 'code', title: 'Code', type: 'text', width: 120, sortable: true },
        {
          key: 'business_unit_name',
          title: 'Business unit',
          type: 'text',
          width: 160,
          sortable: false,
        },
        { key: 'location_name', title: 'Location', type: 'text', width: 160, sortable: false },
        {
          key: 'sub_location_name',
          title: 'Sub-location',
          type: 'text',
          width: 160,
          sortable: false,
        },
        { key: 'sort_order', title: 'Order', type: 'number', width: 80, sortable: true },
        { key: 'is_active', title: 'Active', type: 'boolean', width: 100, sortable: true },
        { key: 'created_at', title: 'Created', type: 'date', width: 150, sortable: true },
        { key: 'updated_at', title: 'Updated', type: 'date', width: 150, sortable: true },
      ],
      data: screens,
    };

    return { screens: dataToSend, total };
  }

  async getScreensForScheduler(
    business_unit_id: number,
    user: AuthenticatedRequest['user'],
  ): Promise<EventSchedulerScreenOption[]> {
    const { business_unit } = user.data_scope;

    if (isBusinessUnitUser(user.data_scope)) {
      if (!business_unit.includes(business_unit_id)) {
        return [];
      }
    }

    const buWhere: { id: number; is_deleted: boolean; is_active: boolean } = {
      id: business_unit_id,
      is_deleted: false,
      is_active: true,
    };

    const buRow = await prisma.business_unit.findFirst({
      where: buWhere,
      select: { id: true },
    });
    if (!buRow) {
      return [];
    }

    const rows = await prisma.screen.findMany({
      where: {
        business_unit_id,
        is_deleted: false,
        is_active: true,
      },
      orderBy: [{ sort_order: 'asc' }, { id: 'asc' }],
      select: {
        id: true,
        name: true,
        screen_layouts: {
          where: { is_deleted: false, is_active: true },
          orderBy: [{ sort_order: 'asc' }, { id: 'asc' }],
          select: { id: true, label: true },
        },
      },
    });

    return rows.map(s => ({
      id: s.id,
      name: s.name,
      layouts: s.screen_layouts.map(l => {
        const label = l.label?.trim();
        return {
          id: l.id,
          name: label && label.length > 0 ? label : `Layout #${l.id}`,
        };
      }),
    }));
  }

  async getScreenById(id: number) {
    const row = await prisma.screen.findFirst({
      where: { id, is_deleted: false },
      include: screenDetailInclude,
    });
    if (!row) {
      throw new Error('Screen was not found');
    }
    return row;
  }

  async createScreen(payload: ScreenPayload) {
    const {
      name,
      code,
      description,
      business_unit_id,
      location_id,
      sub_location_id,
      sort_order = 0,
      is_active = true,
    } = payload;

    const locId = location_id ?? null;
    const subId = sub_location_id != null ? sub_location_id : null;

    await assertScreenHierarchy(business_unit_id, locId, subId);

    const bu = await prisma.business_unit.findFirst({
      where: { id: business_unit_id, is_deleted: false },
    });
    if (!bu) {
      throw new Error('Business unit was not found');
    }

    const slug = slugify(name);

    return prisma.screen.create({
      data: {
        name,
        slug,
        code: code ?? null,
        description: description ?? null,
        business_unit_id,
        location_id: locId,
        sub_location_id: locId != null ? subId : null,
        sort_order,
        is_active,
        is_deleted: false,
      },
      include: screenDetailInclude,
    });
  }

  async updateScreen(id: number, payload: UpdateScreenPayload) {
    const existing = await prisma.screen.findFirst({
      where: { id, is_deleted: false },
    });
    if (!existing) {
      throw new Error('Screen was not found');
    }

    const business_unit_id =
      payload.business_unit_id !== undefined ? payload.business_unit_id : existing.business_unit_id;
    const location_id =
      payload.location_id !== undefined ? payload.location_id : existing.location_id;
    const sub_location_id =
      payload.sub_location_id !== undefined ? payload.sub_location_id : existing.sub_location_id;

    if (
      payload.business_unit_id !== undefined ||
      payload.location_id !== undefined ||
      payload.sub_location_id !== undefined
    ) {
      const effectiveLocationId = location_id ?? null;
      const effectiveSubId = effectiveLocationId == null ? null : (sub_location_id ?? null);
      await assertScreenHierarchy(business_unit_id, effectiveLocationId, effectiveSubId);
    }

    if (
      payload.business_unit_id !== undefined &&
      payload.business_unit_id !== existing.business_unit_id
    ) {
      const bu = await prisma.business_unit.findFirst({
        where: { id: payload.business_unit_id, is_deleted: false },
      });
      if (!bu) {
        throw new Error('Business unit was not found');
      }
    }

    if (payload.active_screen_layout_id !== undefined) {
      if (payload.active_screen_layout_id === null) {
        // cleared below
      } else {
        await assertActiveLayoutBelongsToScreen(id, payload.active_screen_layout_id);
      }
    }

    const data: Record<string, unknown> = {};
    if (payload.name !== undefined) data['name'] = payload.name;
    if (payload.code !== undefined) data['code'] = payload.code;
    if (payload.description !== undefined) data['description'] = payload.description;
    if (payload.business_unit_id !== undefined) data['business_unit_id'] = payload.business_unit_id;
    if (payload.location_id !== undefined) {
      data['location_id'] = payload.location_id;
      if (payload.location_id === null) {
        data['sub_location_id'] = null;
      }
    }
    if (
      payload.sub_location_id !== undefined &&
      !(payload.location_id !== undefined && payload.location_id === null)
    ) {
      data['sub_location_id'] = payload.sub_location_id;
    }
    if (payload.sort_order !== undefined) data['sort_order'] = payload.sort_order;
    if (payload.is_active !== undefined) data['is_active'] = payload.is_active;
    if (payload.active_screen_layout_id !== undefined) {
      data['active_screen_layout_id'] = payload.active_screen_layout_id;
    }

    return prisma.screen.update({
      where: { id },
      data: data as Parameters<typeof prisma.screen.update>[0]['data'],
      include: screenDetailInclude,
    });
  }

  async deleteScreen(id: number) {
    const existing = await prisma.screen.findFirst({
      where: { id, is_deleted: false },
    });
    if (!existing) {
      throw new Error('Screen was not found');
    }

    await this.assertScreenLayoutsNotUsedInUpcomingSchedules(id);

    return prisma.screen.update({
      where: { id },
      data: {
        is_deleted: true,
        is_active: false,
        active_screen_layout_id: null,
      },
    });
  }

  async deleteScreenBulk(ids: number[]) {
    if (!ids.length) {
      return { count: 0, deletedIds: [] as number[] };
    }

    const existing = await prisma.screen.findMany({
      where: { id: { in: ids }, is_deleted: false },
      select: { id: true },
    });

    const existingIds = existing.map(s => s.id);
    let count = 0;

    for (const rowId of existingIds) {
      await this.assertScreenLayoutsNotUsedInUpcomingSchedules(rowId);
      await prisma.screen.update({
        where: { id: rowId },
        data: {
          is_deleted: true,
          is_active: false,
          active_screen_layout_id: null,
        },
      });
      count += 1;
    }

    return { count, deletedIds: existingIds };
  }
}
