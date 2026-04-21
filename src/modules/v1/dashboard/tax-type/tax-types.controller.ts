import { Request, Response, NextFunction } from 'express';

import { TaxTypeService } from './tax-types.service';
import { TaxTypePayload, UpdateTaxTypePayload } from './tax-types.types';
import { parseBoolean } from '@/utils/commonFunctions';
import {
  deleteDetailAndInvalidateList,
  deleteManyDetailsAndInvalidateList,
  getOrSetDetailCache,
  getOrSetListCache,
  setDetailAndInvalidateList,
} from '@/utils/controllerCache';

const taxTypeService = new TaxTypeService();
const TAX_TYPE_LIST_CACHE_PREFIX = 'tax-types:list:';
const TAX_TYPE_DETAILS_CACHE_PREFIX = 'tax-types:detail:';

export class TaxTypeController {
  async getAllTaxTypes(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { page = 1, limit, search, is_all, sort = 'created_at:desc', is_limited, is_active } = req.query;
      const { data: result } = await getOrSetListCache<{ taxTypes: any; total: number }>(
        TAX_TYPE_LIST_CACHE_PREFIX,
        req.query as Record<string, unknown>,
        () => taxTypeService.getAllTaxTypes({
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
        res.success(result.taxTypes.data, 'Tax types fetched successfully');
      } else {
        res.paginated(
          result.taxTypes,
          Number(page),
          Number(limit),
          Number(result.total),
          'Tax types fetched successfully',
        );
      }
    } catch (error) {
      next(error);
    }
  }

  async getTaxTypeById(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { id } = req.params;
      const { data: taxType } = await getOrSetDetailCache<Record<string, unknown>>(
        TAX_TYPE_DETAILS_CACHE_PREFIX,
        { id },
        () => taxTypeService.getTaxTypeById(Number(id)),
      );
      res.success(taxType, 'Tax type found successfully');
    } catch (error) {
      next(error);
    }
  }

  async createTaxType(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const payload: TaxTypePayload = req.body;
      const taxType = await taxTypeService.createTaxType(payload);
      await setDetailAndInvalidateList(
        TAX_TYPE_DETAILS_CACHE_PREFIX,
        TAX_TYPE_LIST_CACHE_PREFIX,
        { id: taxType.id },
        taxType,
      );
      res.created(taxType, 'Tax type created successfully');
    } catch (error) {
      console.log('error ====>', error);
      next(error);
    }
  }

  async updateTaxType(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { id } = req.params;
      const payload: UpdateTaxTypePayload = req.body;
      const taxType = await taxTypeService.updateTaxType(Number(id), payload);
      await setDetailAndInvalidateList(TAX_TYPE_DETAILS_CACHE_PREFIX, TAX_TYPE_LIST_CACHE_PREFIX, { id }, taxType);
      res.success(taxType, 'Tax type updated successfully');
    } catch (error) {
      next(error);
    }
  }

  async deleteTaxType(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { id } = req.params;
      const taxType = await taxTypeService.deleteTaxType(Number(id));
      await deleteDetailAndInvalidateList(TAX_TYPE_DETAILS_CACHE_PREFIX, TAX_TYPE_LIST_CACHE_PREFIX, { id });
      res.success(taxType, 'Tax type deleted successfully');
    } catch (error) {
      next(error);
    }
  }

  async deleteTaxTypeBulk(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const idsParam = req.query['ids'] as string;
      const ids = idsParam
        .split(',')
        .map((s) => parseInt(s.trim(), 10))
        .filter((n) => !Number.isNaN(n));
      if (!ids.length) {
        throw new Error('Valid ids are required');
      }
      const result = await taxTypeService.deleteTaxTypeBulk(ids);
      await deleteManyDetailsAndInvalidateList(
        TAX_TYPE_DETAILS_CACHE_PREFIX,
        TAX_TYPE_LIST_CACHE_PREFIX,
        ids.map((taxTypeId) => ({ id: taxTypeId })),
      );
      res.success(result, `Tax type(s) deleted successfully (${result.count} deleted)`);
    } catch (error) {
      next(error);
    }
  }
}
