import { prisma } from '@/config/prisma';
import { AppError } from '@/middleware/errorHandler';
import { getPaginationOptions } from '@/utils/pagination';
import { buildPrismaQuery } from '@/utils/queryBuilder';
import type {
  CreateBlockedTypePayload,
  GetAllBlockedTypesParams,
  UpdateBlockedTypePayload,
} from './blocked-types.types';

export class BlockedTypeService {
  async getAllBlockedTypes(params: GetAllBlockedTypesParams) {
    const { page, limit, search, sort, is_all, is_limited, is_active } = params;
    const { skip, take } = getPaginationOptions({ page, limit, is_all }, 10);

    const { where: queryWhere, orderBy } = buildPrismaQuery({
      query: { search, sort, is_active },
      searchFields: [{ field: 'name' }, { field: 'code' }, { field: 'description' }],
      filterFields: [{ key: 'is_active', field: 'is_active', type: 'boolean' }],
      sortFields: [
        { key: 'created_at', field: 'created_at' },
        { key: 'updated_at', field: 'updated_at' },
        { key: 'name', field: 'name' },
        { key: 'code', field: 'code' },
        { key: 'id', field: 'id' },
      ],
      defaultSort: { key: 'created_at', sortOrder: 'desc' },
      modelWhereType: prisma.blocked_type,
    });

    if (is_all === true) {
      queryWhere.AND.push({ is_active: true });
    }

    const whereClause = {
      ...queryWhere,
      is_deleted: false,
      ...(is_limited ? { is_active: true } : {}),
    };

    const selectFields = is_limited
      ? {
          id: true,
          name: true,
          code: true,
          is_active: true,
        }
      : {
          id: true,
          name: true,
          code: true,
          description: true,
          is_active: true,
          created_at: true,
          updated_at: true,
        };

    const [rows, total] = await Promise.all([
      prisma.blocked_type.findMany({
        skip,
        take,
        where: whereClause,
        orderBy,
        select: selectFields,
      }),
      prisma.blocked_type.count({ where: whereClause }),
    ]);

    const dataToSend = {
      pageHeader: {
        title: 'Blocked Types',
        key: 'blocked-types',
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
        { key: 'name', title: 'Name', type: 'text', width: 220, sortable: true },
        { key: 'code', title: 'Code', type: 'text', width: 140, sortable: true },
        {
          key: 'description',
          title: 'Description',
          type: 'text',
          width: 280,
          sortable: false,
        },
        { key: 'is_active', title: 'Status', type: 'boolean', width: 100, sortable: true },
        {
          key: 'created_at',
          title: 'Created At',
          type: 'date',
          width: 150,
          sortable: true,
        },
      ],
      data: rows,
    };

    return { blockedTypes: dataToSend, total };
  }

  async getBlockedTypeById(id: number) {
    const row = await prisma.blocked_type.findFirst({
      where: { id, is_deleted: false },
    });

    if (!row) {
      throw new AppError('Blocked type not found', 404);
    }

    return row;
  }

  private normalizeBlockedTypeCode(
    code: string | null | undefined,
  ): string | null {
    if (code == null) {
      return null;
    }
    const trimmed = code.trim();
    if (!trimmed) {
      return null;
    }
    return trimmed.toUpperCase();
  }

  async createBlockedType(payload: CreateBlockedTypePayload) {
    const { name, description, is_active = true } = payload;
    const trimmedName = name?.trim();
    const normalizedCode = this.normalizeBlockedTypeCode(payload.code);

    if (!trimmedName) {
      throw new AppError('Name is required', 400);
    }

    if (normalizedCode) {
      const duplicateCode = await prisma.blocked_type.findFirst({
        where: { code: normalizedCode, is_deleted: false },
      });
      if (duplicateCode) {
        throw new AppError('A blocked type with this code already exists', 409);
      }
    }

    const duplicateName = await prisma.blocked_type.findFirst({
      where: { name: trimmedName, is_deleted: false },
    });

    if (duplicateName) {
      throw new AppError('A blocked type with this name already exists', 409);
    }

    return prisma.blocked_type.create({
      data: {
        name: trimmedName,
        code: normalizedCode,
        description: description ?? null,
        is_active,
        is_deleted: false,
      },
    });
  }

  async updateBlockedType(id: number, payload: UpdateBlockedTypePayload) {
    const existing = await prisma.blocked_type.findFirst({
      where: { id, is_deleted: false },
    });

    if (!existing) {
      throw new AppError('Blocked type not found', 404);
    }

    const updateData: {
      name?: string;
      code?: string | null;
      description?: string | null;
      is_active?: boolean;
    } = {};

    if (payload.name !== undefined) {
      const trimmedName = payload.name.trim();
      if (!trimmedName) {
        throw new AppError('Name is required', 400);
      }

      const duplicateName = await prisma.blocked_type.findFirst({
        where: {
          id: { not: id },
          name: trimmedName,
          is_deleted: false,
        },
      });

      if (duplicateName) {
        throw new AppError('A blocked type with this name already exists', 409);
      }

      updateData.name = trimmedName;
    }

    if (payload.code !== undefined) {
      const normalizedCode = this.normalizeBlockedTypeCode(payload.code);
      if (normalizedCode) {
        const duplicateCode = await prisma.blocked_type.findFirst({
          where: {
            id: { not: id },
            code: normalizedCode,
            is_deleted: false,
          },
        });
        if (duplicateCode) {
          throw new AppError('A blocked type with this code already exists', 409);
        }
      }
      updateData.code = normalizedCode;
    }

    if (payload.description !== undefined) {
      updateData.description = payload.description ?? null;
    }

    if (payload.is_active !== undefined) {
      updateData.is_active = payload.is_active;
    }

    return prisma.blocked_type.update({
      where: { id },
      data: updateData,
    });
  }

  async deleteBlockedType(id: number) {
    const existing = await prisma.blocked_type.findFirst({
      where: { id, is_deleted: false },
    });

    if (!existing) {
      throw new AppError('Blocked type not found', 404);
    }

    return prisma.blocked_type.update({
      where: { id },
      data: { is_deleted: true, is_active: false },
    });
  }

  async deleteBlockedTypeBulk(ids: number[]) {
    if (!ids.length) {
      return { count: 0, deletedIds: [] as number[] };
    }

    const existing = await prisma.blocked_type.findMany({
      where: { id: { in: ids }, is_deleted: false },
      select: { id: true },
    });

    let count = 0;
    for (const row of existing) {
      await prisma.blocked_type.update({
        where: { id: row.id },
        data: { is_deleted: true, is_active: false },
      });
      count += 1;
    }

    return { count, deletedIds: existing.map((r: { id: number }) => r.id) };
  }
}
