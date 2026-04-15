import { Response, NextFunction } from 'express';

import { AttributeService } from './attributes.service';
import { CreateAttributePayload, UpdateAttributePayload } from './attributes.types';
import { AuthenticatedRequest } from '@/middleware/authmiddleware';
import { parseBoolean } from '@/utils/commonFunctions';
import {
  deleteDetailAndInvalidateList,
  deleteManyDetailsAndInvalidateList,
  getOrSetDetailCache,
  getOrSetListCache,
  setDetailAndInvalidateList,
} from '@/utils/controllerCache';

const attributeService = new AttributeService();
const ATTRIBUTE_LIST_CACHE_PREFIX = 'attributes:list:';
const ATTRIBUTE_DETAILS_CACHE_PREFIX = 'attributes:detail:';

export class AttributeController {
  async getAllAttributes(
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> {
    try {
      const { page = 1, limit, search, is_all, sort = 'created_at:desc', is_limited, is_active } = req.query;
      const { data: result } = await getOrSetListCache<{ attributes: any; total: number }>(
        ATTRIBUTE_LIST_CACHE_PREFIX,
        req.query as Record<string, unknown>,
        () => attributeService.getAllAttributes({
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
        res.success(result.attributes.data, 'Attributes fetched successfully');
      } else {
        res.paginated(
          result.attributes,
          Number(page),
          Number(limit),
          Number(result.total),
          'Attributes fetched successfully',
        );
      }
    } catch (error) {
      next(error);
    }
  }

  async getAttributeById(
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> {
    try {
      const { id } = req.params;
      const { data: attribute } = await getOrSetDetailCache<Record<string, unknown>>(
        ATTRIBUTE_DETAILS_CACHE_PREFIX,
        { id },
        () => attributeService.getAttributeById(Number(id)),
      );
      res.success(attribute, 'Attribute found successfully');
    } catch (error) {
      next(error);
    }
  }

  async createAttribute(
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> {
    try {
      const payload: CreateAttributePayload = req.body;
      const attribute = await attributeService.createAttribute(payload);
      await setDetailAndInvalidateList(
        ATTRIBUTE_DETAILS_CACHE_PREFIX,
        ATTRIBUTE_LIST_CACHE_PREFIX,
        { id: attribute.id },
        attribute,
      );
      res.created(attribute, 'Attribute created successfully');
    } catch (error) {
      next(error);
    }
  }

  async updateAttribute(
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> {
    try {
      const { id } = req.params;
      const payload: UpdateAttributePayload = req.body;
      const attribute = await attributeService.updateAttribute(Number(id), payload);
      await setDetailAndInvalidateList(ATTRIBUTE_DETAILS_CACHE_PREFIX, ATTRIBUTE_LIST_CACHE_PREFIX, { id }, attribute);
      res.success(attribute, 'Attribute updated successfully');
    } catch (error) {
      next(error);
    }
  }

  async deleteAttribute(
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> {
    try {
      const { id } = req.params;
      const attribute = await attributeService.deleteAttribute(Number(id));
      await deleteDetailAndInvalidateList(ATTRIBUTE_DETAILS_CACHE_PREFIX, ATTRIBUTE_LIST_CACHE_PREFIX, { id });
      res.success(attribute, 'Attribute deleted successfully');
    } catch (error) {
      next(error);
    }
  }

  async deleteAttributeBulk(
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> {
    try {
      const idsParam = req.query['ids'] as string;
      const ids = idsParam
        .split(',')
        .map((s) => parseInt(s.trim(), 10))
        .filter((n) => !Number.isNaN(n));
      if (!ids.length) {
        throw new Error('At least one valid attribute ID is required');
      }
      const result = await attributeService.deleteAttributeBulk(ids);
      await deleteManyDetailsAndInvalidateList(
        ATTRIBUTE_DETAILS_CACHE_PREFIX,
        ATTRIBUTE_LIST_CACHE_PREFIX,
        ids.map((attributeId) => ({ id: attributeId })),
      );
      res.success(
        result,
        `Attribute(s) deleted successfully (${result.count} deleted)`,
      );
    } catch (error) {
      next(error);
    }
  }
}
