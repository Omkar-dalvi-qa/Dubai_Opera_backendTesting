import { Request, Response } from 'express';

import { TaxTypeService } from './tax-types.service';
import { TaxTypePayload, UpdateTaxTypePayload } from './tax-types.types';

const taxTypeService = new TaxTypeService();

export class TaxTypeController {
  async getAllTaxTypes(req: Request, res: Response): Promise<void> {
    try {
      const {
        page = 1,
        limit,
        search,
        is_all,
        sort = 'created_at:desc',
        is_limited,
      } = req.query;

      const { taxTypes, total } = await taxTypeService.getAllTaxTypes({
        page: Number(page),
        limit: Number(limit),
        search: String(search),
        is_all: Boolean(is_all),
        sort: String(sort),
        is_limited: Boolean(is_limited),
      });

      if (is_all) {
        res.success(
          taxTypes.data,
          'Tax types fetched successfully'
        )
      } else {
        res.paginated(
          taxTypes,
          Number(page),
          Number(limit),
          Number(total),
          'Tax types fetched successfully',
        );
      }
    } catch (error) {
      res.fail((error as Error).message || 'Internal server error');
    }
  }

  async getTaxTypeById(req: Request, res: Response): Promise<void> {
    try {
      const { id } = req.params;
      const taxType = await taxTypeService.getTaxTypeById(Number(id));
      res.success(taxType, 'Tax type found successfully');
    } catch (error) {
      res.fail((error as Error).message || 'Internal server error');
    }
  }

  async createTaxType(req: Request, res: Response): Promise<void> {
    try {
      const payload: TaxTypePayload = req.body;
      const taxType = await taxTypeService.createTaxType(payload);
      res.created(taxType, 'Tax type created successfully');
    } catch (error) {
      console.log('error ====>', error);
      res.fail((error as Error).message || 'Internal server error');
    }
  }

  async updateTaxType(req: Request, res: Response): Promise<void> {
    try {
      const { id } = req.params;
      const payload: UpdateTaxTypePayload = req.body;
      const taxType = await taxTypeService.updateTaxType(Number(id), payload);
      res.success(taxType, 'Tax type updated successfully');
    } catch (error) {
      res.fail((error as Error).message || 'Internal server error');
    }
  }

  async deleteTaxType(req: Request, res: Response): Promise<void> {
    try {
      const { id } = req.params;
      const taxType = await taxTypeService.deleteTaxType(Number(id));
      res.success(taxType, 'Tax type deleted successfully');
    } catch (error) {
      res.fail((error as Error).message || 'Internal server error');
    }
  }
}

