import { prisma } from '../../../config/prisma';
import {
  CastAndCrewType,
  CreateCastAndCrewPayload,
  UpdateCastAndCrewPayload,
} from './cast-and-crew.types';
import { getPaginationOptions } from '@/utils/pagination';
import { buildPrismaQuery } from '@/utils/queryBuilder';

export class CastAndCrewService {
  async getAllCastAndCrew(query: any) {
    const { skip, take } = getPaginationOptions(query, 10);

    const { where, orderBy } = buildPrismaQuery({
      query,
      searchFields: [{ field: 'name' }, { field: 'description' }],
      filterFields: [
        { key: 'is_active', field: 'is_active', type: 'boolean' },
        { key: 'type', field: 'type', type: 'string' },
      ],
      sortFields: [
        { key: 'created_at', field: 'created_at' },
        { key: 'updated_at', field: 'updated_at' },
        { key: 'name', field: 'name' },
        { key: 'type', field: 'type' },
        { key: 'is_active', field: 'is_active' },
      ],
      defaultSort: { key: 'created_at', sortOrder: 'desc' },
      modelWhereType: prisma.cast_and_crew,
    });

    if (query.is_all === 'true' || query.is_all === true) {
      where.AND.push({ is_active: true });
    }

    const isLimited = query.is_limited === 'true' || query.is_limited === true;
    const selectFields = isLimited
      ? {
          id: true,
          name: true,
          type: true,
        }
      : {
          id: true,
          name: true,
          description: true,
          image_url: true,
          type: true,
          is_active: true,
          created_at: true,
          updated_at: true,
        };

    const [rows, total] = await Promise.all([
      prisma.cast_and_crew.findMany({
        skip,
        take,
        where,
        orderBy,
        select: selectFields,
      }),
      prisma.cast_and_crew.count({ where }),
    ]);

    const dataToSend = {
      pageHeader: {
        title: 'Cast & Crew',
        key: 'cast_and_crew',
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
          {
            key: 'type',
            label: 'Type',
            type: 'string',
            options: [
              { label: 'Sponsors', value: 'SPONSORS' },
              { label: 'Organizers', value: 'ORGANIZERS' },
              { label: 'Partners', value: 'PARTNERS' },
              { label: 'Cast', value: 'CAST' },
              { label: 'Crew', value: 'CREW' },
            ],
          },
        ],
      },
      tableHeader: [
        { key: 'name', title: 'Name', type: 'text', width: 200, sortable: true },
        { key: 'type', title: 'Type', type: 'text', width: 120, sortable: true },
        { key: 'description', title: 'Description', type: 'text', width: 240, sortable: false },
        { key: 'is_active', title: 'Active', type: 'boolean', width: 90, sortable: true },
        { key: 'created_at', title: 'Created At', type: 'date', width: 150, sortable: true },
        { key: 'updated_at', title: 'Updated At', type: 'date', width: 150, sortable: true },
      ],
      data: rows,
    };

    return { castAndCrew: dataToSend, total };
  }

  async getCastAndCrewById(id: number) {
    const row = await prisma.cast_and_crew.findFirst({
      where: { id, is_deleted: false },
    });

    if (!row) {
      throw new Error('Cast and crew entry was not found');
    }

    return {
      id: row.id,
      name: row.name,
      description: row.description,
      image_url: row.image_url,
      type: row.type,
      is_active: row.is_active,
      created_at: row.created_at,
      updated_at: row.updated_at,
    };
  }

  async createCastAndCrew(payload: CreateCastAndCrewPayload) {
    const { name, description, image_url, type, is_active } = payload;

    return prisma.cast_and_crew.create({
      data: {
        name,
        description: description ?? null,
        image_url: image_url ?? null,
        type,
        is_active: is_active ?? true,
        is_deleted: false,
      },
    });
  }

  async updateCastAndCrew(id: number, payload: UpdateCastAndCrewPayload) {
    const existing = await prisma.cast_and_crew.findFirst({
      where: { id, is_deleted: false },
    });

    if (!existing) {
      throw new Error('Cast and crew entry was not found');
    }

    const updateData: {
      name?: string;
      description?: string | null;
      image_url?: string | null;
      type?: CastAndCrewType;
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
    if (payload.type !== undefined) {
      updateData.type = payload.type;
    }
    if (payload.is_active !== undefined) {
      updateData.is_active = payload.is_active;
    }

    return prisma.cast_and_crew.update({
      where: { id },
      data: updateData,
    });
  }

  async deleteCastAndCrew(id: number) {
    const existing = await prisma.cast_and_crew.findFirst({
      where: { id, is_deleted: false },
    });

    if (!existing) {
      throw new Error('Cast and crew entry was not found');
    }

    return prisma.cast_and_crew.update({
      where: { id },
      data: { is_deleted: true, is_active: false },
    });
  }

  async deleteCastAndCrewBulk(ids: number[]) {
    if (!ids.length) {
      return { count: 0, deletedIds: [] as number[] };
    }

    const existing = await prisma.cast_and_crew.findMany({
      where: { id: { in: ids }, is_deleted: false },
      select: { id: true },
    });

    const existingIds = existing.map(r => r.id);
    let count = 0;

    for (const row of existing) {
      await prisma.cast_and_crew.update({
        where: { id: row.id },
        data: { is_deleted: true, is_active: false },
      });
      count += 1;
    }

    return { count, deletedIds: existingIds };
  }
}
