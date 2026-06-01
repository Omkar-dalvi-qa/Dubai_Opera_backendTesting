import { NextFunction, Response } from 'express';

import { BlockedTypeService } from './blocked-types.service';
import type {
  CreateBlockedTypePayload,
  UpdateBlockedTypePayload,
} from './blocked-types.types';
import { AuthenticatedRequest } from '@/middleware/authmiddleware';
import { parseBoolean } from '@/utils/commonFunctions';
import {
  deleteDetailAndInvalidateList,
  deleteManyDetailsAndInvalidateList,
  getOrSetDetailCache,
  getOrSetListCache,
  setDetailAndInvalidateList,
} from '@/utils/controllerCache';

const blockedTypeService = new BlockedTypeService();
const LIST_CACHE_PREFIX = 'blocked-types:list:';
const DETAIL_CACHE_PREFIX = 'blocked-types:detail:';

export class BlockedTypeController {
  async getAllBlockedTypes(
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> {
    try {
      const {
        page = 1,
        limit,
        search,
        is_all,
        sort = 'created_at:desc',
        is_limited,
        is_active,
      } = req.query;

      const { data: result } = await getOrSetListCache<{ blockedTypes: any; total: number }>(
        LIST_CACHE_PREFIX,
        req.query as Record<string, unknown>,
        () =>
          blockedTypeService.getAllBlockedTypes({
            page: Number(page),
            limit: Number(limit),
            search: String(search),
            is_all: Boolean(is_all),
            sort: String(sort),
            is_limited: Boolean(is_limited),
            is_active: parseBoolean(is_active),
          }),
      );

      if (is_all) {
        res.success(result.blockedTypes.data, 'Blocked types fetched successfully');
      } else {
        res.paginated(
          result.blockedTypes,
          Number(page),
          Number(limit),
          Number(result.total),
          'Blocked types fetched successfully',
        );
      }
    } catch (error) {
      next(error);
    }
  }

  async getBlockedTypeById(
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> {
    try {
      const { id } = req.params;
      const { data: row } = await getOrSetDetailCache<Record<string, unknown>>(
        DETAIL_CACHE_PREFIX,
        { id },
        () => blockedTypeService.getBlockedTypeById(Number(id)),
      );
      res.success(row, 'Blocked type found successfully');
    } catch (error) {
      next(error);
    }
  }

  async createBlockedType(
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> {
    try {
      const payload = req.body as CreateBlockedTypePayload;
      const row = await blockedTypeService.createBlockedType(payload);
      await setDetailAndInvalidateList(DETAIL_CACHE_PREFIX, LIST_CACHE_PREFIX, { id: row.id }, row);
      res.created(row, 'Blocked type created successfully');
    } catch (error) {
      next(error);
    }
  }

  async updateBlockedType(
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> {
    try {
      const { id } = req.params;
      const payload = req.body as UpdateBlockedTypePayload;
      const row = await blockedTypeService.updateBlockedType(Number(id), payload);
      await setDetailAndInvalidateList(DETAIL_CACHE_PREFIX, LIST_CACHE_PREFIX, { id }, row);
      res.success(row, 'Blocked type updated successfully');
    } catch (error) {
      next(error);
    }
  }

  async deleteBlockedType(
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> {
    try {
      const { id } = req.params;
      const row = await blockedTypeService.deleteBlockedType(Number(id));
      await deleteDetailAndInvalidateList(DETAIL_CACHE_PREFIX, LIST_CACHE_PREFIX, { id });
      res.success(row, 'Blocked type deleted successfully');
    } catch (error) {
      next(error);
    }
  }

  async deleteBlockedTypeBulk(
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> {
    try {
      const idsParam = req.query['ids'] as string;
      const ids = idsParam
        .split(',')
        .map(s => parseInt(s.trim(), 10))
        .filter(n => !Number.isNaN(n));
      if (!ids.length) {
        throw new Error('At least one valid blocked type ID is required');
      }
      const result = await blockedTypeService.deleteBlockedTypeBulk(ids);
      await deleteManyDetailsAndInvalidateList(
        DETAIL_CACHE_PREFIX,
        LIST_CACHE_PREFIX,
        ids.map(blockedTypeId => ({ id: blockedTypeId })),
      );
      res.success(result, `Blocked type(s) deleted successfully (${result.count} deleted)`);
    } catch (error) {
      next(error);
    }
  }
}
