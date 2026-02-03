import { Response, NextFunction } from 'express';

import { AttributeService } from './attributes.service';
import { CreateAttributePayload, UpdateAttributePayload } from './attributes.types';
import { AuthenticatedRequest } from '@/middleware/authmiddleware';

const attributeService = new AttributeService();

export class AttributeController {
  async getAllAttributes(
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> {
    try {
      const { page = 1, limit, search, is_all, sort = 'created_at:desc', is_limited, is_active } = req.query;

      const parseBoolean = (value: any): boolean | undefined => {
        if (value === undefined) return undefined;
        if (value === 'true' || value === true) return true;
        if (value === 'false' || value === false) return false;
        return undefined;
      };
      console.log("qurey>", req.query);

      const { attributes, total } = await attributeService.getAllAttributes({
        page: Number(page),
        limit: Number(limit),
        search: String(search),
        is_all: parseBoolean(is_all),
        sort: String(sort),
        is_limited: parseBoolean(is_limited),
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
}
