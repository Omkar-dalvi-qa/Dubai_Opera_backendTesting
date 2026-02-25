import { Response, NextFunction } from 'express';

import { AttributeService } from './attributes.service';
import { CreateAttributePayload, UpdateAttributePayload } from './attributes.types';
import { AuthenticatedRequest } from '@/middleware/authmiddleware';
import { parseBoolean } from '@/utils/commonFunctions';

const attributeService = new AttributeService();

export class AttributeController {
  async getAllAttributes(
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> {
    try {
      const { page = 1, limit, search, is_all, sort = 'created_at:desc', is_limited, is_active } = req.query;

      const { attributes, total } = await attributeService.getAllAttributes({
        page: Number(page),
        limit: Number(limit),
        search: String(search),
        is_all: Boolean(is_all),
        sort: String(sort),
        is_limited: Boolean(is_limited),
        is_active: parseBoolean(is_active),
      });

      if (is_all) {
        res.success(attributes.data, 'Attributes fetched successfully');
      } else {
        res.paginated(
          attributes,
          Number(page),
          Number(limit),
          Number(total),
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
      const attribute = await attributeService.getAttributeById(Number(id));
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
      res.success(
        result,
        `Attribute(s) deleted successfully (${result.count} deleted)`,
      );
    } catch (error) {
      next(error);
    }
  }
}
