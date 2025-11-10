import { Request, Response } from 'express';

import { TaxTypeService } from './tax-types.service';
import { TaxTypePayload, UpdateTaxTypePayload } from './tax-types.types';
import {
  createdResponse,
  errorResponse,
  paginatedResponse,
  successResponse,
} from '@/utils/response';

const taxTypeService = new TaxTypeService();

export class TaxTypeController {
  async getAllTaxTypes(req: Request, res: Response): Promise<void> {
    try {
      const {
        page = 1,
        limit = 10,
        search = '',
        is_all = false,
        sortBy = 'created_at',
        sortOrder = 'desc',
      } = req.query;

      const { taxTypes, total } = await taxTypeService.getAllTaxTypes({
        page: Number(page),
        limit: Number(limit),
        search: String(search),
        is_all: Boolean(is_all),
        sortBy: String(sortBy),
        sortOrder: String(sortOrder) as 'asc' | 'desc',
      });

      paginatedResponse(
        res,
        taxTypes,
        Number(page),
        Number(limit),
        Number(total),
        'Tax types fetched successfully',
      );
    } catch (error) {
      errorResponse(res, (error as Error).message || 'Internal server error');
    }
  }

  async getTaxTypeById(req: Request, res: Response): Promise<void> {
    try {
      const { id } = req.params;
      const taxType = await taxTypeService.getTaxTypeById(String(id));
      successResponse(res, taxType, 'Tax type found successfully');
    } catch (error) {
      errorResponse(res, (error as Error).message || 'Internal server error');
    }
  }

  async createTaxType(req: Request, res: Response): Promise<void> {
    try {
      const payload: TaxTypePayload = req.body;
      const taxType = await taxTypeService.createTaxType(payload);
      createdResponse(res, taxType, 'Tax type created successfully');
    } catch (error) {
      errorResponse(res, (error as Error).message || 'Internal server error');
    }
  }

  async updateTaxType(req: Request, res: Response): Promise<void> {
    try {
      const { id } = req.params;
      const payload: UpdateTaxTypePayload = req.body;
      const taxType = await taxTypeService.updateTaxType(String(id), payload);
      successResponse(res, taxType, 'Tax type updated successfully');
    } catch (error) {
      errorResponse(res, (error as Error).message || 'Internal server error');
    }
  }

  async deleteTaxType(req: Request, res: Response): Promise<void> {
    try {
      const { id } = req.params;
      const taxType = await taxTypeService.deleteTaxType(String(id));
      successResponse(res, taxType, 'Tax type deleted successfully');
    } catch (error) {
      errorResponse(res, (error as Error).message || 'Internal server error');
    }
  }
}

