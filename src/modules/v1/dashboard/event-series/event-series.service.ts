import { prisma } from '@/config/prisma';
import {
  CreateEventSeriesPayload,
  GetAllEventSeriesParams,
  UpdateEventSeriesPayload,
} from './event-series.types';
import { getPaginationOptions } from '@/utils/pagination';
import { buildPrismaQuery } from '@/utils/queryBuilder';
import { AuthenticatedRequest } from '@/middleware/authmiddleware';
import {
  isBusinessUnitUser,
  isLocationUser,
  isOrganizationUser,
  isSubLocationUser,
  slugify,
} from '@/utils/commonFunctions';

export class EventSeriesService {
  private async assertBusinessUnitInScope(
    user: AuthenticatedRequest['user'],
    businessUnitId: number,
  ): Promise<void> {
    const bu = await prisma.business_unit.findFirst({
      where: { id: businessUnitId, is_deleted: false, is_active: true },
      select: { id: true, organization_id: true },
    });

    if (!bu) {
      throw new Error('Business unit was not found');
    }

    if (bu.organization_id !== user.data_scope.organization) {
      throw new Error('Business unit is not in your organization');
    }

    const scoped =
      isBusinessUnitUser(user.data_scope) ||
      isLocationUser(user.data_scope) ||
      isSubLocationUser(user.data_scope);

    if (scoped && !user.data_scope.business_unit.includes(bu.id)) {
      throw new Error('Business unit is not in your scope');
    }
  }

  private buildScopeWhere(user: AuthenticatedRequest['user']): Record<string, unknown> {
    if (isOrganizationUser(user.data_scope)) {
      return {
        business_unit: {
          organization_id: user.data_scope.organization,
          is_deleted: false,
        },
      };
    }

    if (
      isBusinessUnitUser(user.data_scope) ||
      isLocationUser(user.data_scope) ||
      isSubLocationUser(user.data_scope)
    ) {
      if (!user.data_scope.business_unit.length) {
        throw new Error('User has no business unit scope');
      }
      return { business_unit_id: { in: user.data_scope.business_unit } };
    }

    throw new Error('User scope is not supported for event series');
  }

  async getAllEventSeries(params: GetAllEventSeriesParams, user: AuthenticatedRequest['user']) {
    const { page, limit, search, sort, is_all, is_limited, is_active, business_unit_id } = params;
    const { skip, take } = getPaginationOptions({ page, limit, is_all }, 10);

    const { where: queryWhere, orderBy } = buildPrismaQuery({
      query: {
        search,
        sort,
        is_active,
        ...(business_unit_id != null && !Number.isNaN(business_unit_id)
          ? { business_unit_id }
          : {}),
      },
      searchFields: [
        { field: 'name' },
        { field: 'short_description' },
        { field: 'description' },
        { field: 'slug' },
      ],
      filterFields: [
        { key: 'is_active', field: 'is_active', type: 'boolean' },
        { key: 'business_unit_id', field: 'business_unit_id', type: 'number' },
      ],
      sortFields: [
        { key: 'id', field: 'id' },
        { key: 'name', field: 'name' },
        { key: 'sort_order', field: 'sort_order' },
        { key: 'created_at', field: 'created_at' },
        { key: 'updated_at', field: 'updated_at' },
        { key: 'is_active', field: 'is_active' },
      ],
      defaultSort: { key: 'sort_order', sortOrder: 'asc' },
      modelWhereType: prisma.event_series,
    });

    if (is_all === true) {
      queryWhere.AND.push({ is_active: true });
    }

    const scopeWhere = this.buildScopeWhere(user);

    const where: Record<string, unknown> = {
      ...queryWhere,
      ...scopeWhere,
      is_deleted: false,
    };

    const selectFields = is_limited
      ? {
          id: true,
          name: true,
          slug: true,
          sort_order: true,
          business_unit_id: true,
        }
      : {
          id: true,
          name: true,
          short_description: true,
          description: true,
          slug: true,
          sort_order: true,
          thumbnail_url: true,
          business_unit_id: true,
          is_active: true,
          created_at: true,
          updated_at: true,
          business_unit: {
            select: {
              id: true,
              name: true,
            },
          },
        };

    const [rows, total] = await Promise.all([
      prisma.event_series.findMany({
        skip,
        take,
        where,
        orderBy,
        select: selectFields,
      }),
      prisma.event_series.count({ where }),
    ]);

    const transformedRows = rows.map(row => ({
      id: row.id,
      name: row.name,
      slug: row.slug,
      sort_order: row.sort_order,
      thumbnail_url: row.thumbnail_url,
      business_unit: row.business_unit?.name,
      is_active: row.is_active,
      created_at: row.created_at,
      updated_at: row.updated_at,
    }));

    const dataToSend = {
      pageHeader: {
        title: 'Event series',
        key: 'event_series',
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
        { key: 'slug', title: 'Slug', type: 'text', width: 160, sortable: false },
        // { key: 'thumbnail_url', title: 'Thumbnail', type: 'image', width: 160, sortable: false },
        { key: 'business_unit', title: 'Business unit', type: 'text', width: 160, sortable: false },
        { key: 'is_active', title: 'Active', type: 'boolean', width: 100, sortable: true },
        { key: 'created_at', title: 'Created at', type: 'date', width: 150, sortable: true },
        { key: 'updated_at', title: 'Updated at', type: 'date', width: 150, sortable: true },
      ],
      data: transformedRows,
    };

    return { eventSeries: dataToSend, total };
  }

  async getEventSeriesById(id: number, user: AuthenticatedRequest['user']) {
    const scopeWhere = this.buildScopeWhere(user);

    const row = await prisma.event_series.findFirst({
      where: {
        id,
        is_deleted: false,
        ...scopeWhere,
      },
      include: {
        business_unit: {
          select: {
            id: true,
            name: true,
            organization_id: true,
          },
        },
      },
    });

    if (!row) {
      throw new Error('Event series was not found');
    }

    return row;
  }

  async createEventSeries(payload: CreateEventSeriesPayload, user: AuthenticatedRequest['user']) {
    await this.assertBusinessUnitInScope(user, payload.business_unit_id);

    const slug =
      payload.slug && String(payload.slug).trim().length > 0
        ? String(payload.slug).trim()
        : slugify(payload.name);

    const existing = await prisma.event_series.findFirst({
      where: {
        slug,
        is_deleted: false,
      },
      select: { id: true },
    });
    if (existing) {
      throw new Error('Slug is already in use');
    }

    return prisma.event_series.create({
      data: {
        name: payload.name.trim(),
        short_description: payload.short_description ?? null,
        description: payload.description ?? null,
        slug,
        sort_order: payload.sort_order ?? 0,
        thumbnail_url: payload.thumbnail_url ?? null,
        business_unit_id: payload.business_unit_id,
        is_active: payload.is_active ?? true,
      },
      include: {
        business_unit: {
          select: { id: true, name: true },
        },
      },
    });
  }

  async updateEventSeries(
    id: number,
    payload: UpdateEventSeriesPayload,
    user: AuthenticatedRequest['user'],
  ) {
    const existing = await this.getEventSeriesById(id, user);

    let nextBusinessUnitId = existing.business_unit_id;
    if (payload.business_unit_id !== undefined && payload.business_unit_id !== null) {
      await this.assertBusinessUnitInScope(user, payload.business_unit_id);
      nextBusinessUnitId = payload.business_unit_id;
    }

    // let nextSlug = existing.slug;
    // if (payload.slug !== undefined && payload.slug !== null && String(payload.slug).trim() !== '') {
    //   nextSlug = String(payload.slug).trim();
    // } else if (payload.name !== undefined) {
    //   nextSlug = slugify(payload.name.trim());
    // }

    // const slugCheck = await prisma.event_series.findFirst({
    //   where: {
    //     slug: nextSlug,
    //     is_deleted: false,
    //   },
    //   select: { id: true },
    // });
    // if (slugCheck) {
    //   throw new Error('Slug is already in use');
    // }

    return prisma.event_series.update({
      where: { id },
      data: {
        ...(payload.name !== undefined ? { name: payload.name.trim() } : {}),
        ...(payload.short_description !== undefined
          ? { short_description: payload.short_description }
          : {}),
        ...(payload.description !== undefined ? { description: payload.description } : {}),
        // ...(payload.slug !== undefined || payload.name !== undefined ? { slug: nextSlug } : {}),
        ...(payload.sort_order !== undefined ? { sort_order: payload.sort_order } : {}),
        ...(payload.thumbnail_url !== undefined ? { thumbnail_url: payload.thumbnail_url } : {}),
        ...(payload.business_unit_id !== undefined ? { business_unit_id: nextBusinessUnitId } : {}),
        ...(payload.is_active !== undefined ? { is_active: payload.is_active } : {}),
      },
      include: {
        business_unit: {
          select: { id: true, name: true },
        },
      },
    });
  }

  async deleteEventSeries(id: number, user: AuthenticatedRequest['user']) {
    await this.getEventSeriesById(id, user);

    await prisma.event_series.update({
      where: { id },
      data: { is_deleted: true },
    });

    return { message: 'Event series deleted successfully' };
  }

  async deleteEventSeriesBulk(idsParam: string, user: AuthenticatedRequest['user']) {
    const ids = idsParam
      .split(',')
      .map(s => Number(s.trim()))
      .filter(n => Number.isInteger(n) && n > 0);

    if (!ids.length) {
      throw new Error('No valid ids provided');
    }

    const scopeWhere = this.buildScopeWhere(user);

    await prisma.event_series.updateMany({
      where: {
        id: { in: ids },
        is_deleted: false,
        ...scopeWhere,
      },
      data: { is_deleted: true },
    });

    return { message: 'Event series deleted successfully' };
  }
}
