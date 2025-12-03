import { Request, Response } from 'express';

import { SaleChannelTypeService } from './sale-channel-types.service';
import { CreateSaleChannelTypePayload, UpdateSaleChannelTypePayload } from './sale-channel-types.types';

const saleChannelTypeService = new SaleChannelTypeService();

export class SaleChannelTypeController {
  async getAllSaleChannelTypes(req: Request, res: Response): Promise<void> {
    const { is_all, page, limit } = req.query;
    try {
      const { saleChannelTypes, total } = await saleChannelTypeService.getAllSaleChannelTypes(req.query);

      const isAll = String(is_all) === 'true';
      if (isAll) {
        res.success(
          saleChannelTypes.data,
          'Sale channel types fetched successfully'
        );
      } else {
        res.paginated(
          saleChannelTypes,
          Number(page),
          Number(limit),
          Number(total),
          'Sale channel types fetched successfully',
        );
      }
    } catch (error) {
      console.log('getAllSaleChannelTypes error:', error);
      res.fail((error as Error).message || 'Internal server error');
    }
  }

  async getSaleChannelTypeById(req: Request, res: Response) {
    const { id } = req.params;
    try {
      const saleChannelType = await saleChannelTypeService.getSaleChannelTypeById(String(id));
      res.success(saleChannelType, 'Sale channel type found successfully');
    } catch (error) {
      console.log('getSaleChannelTypeById error:', error);
      res.fail((error as Error).message || 'Internal server error');
    }
  }

  async createSaleChannelType(req: Request, res: Response) {
    try {
      const saleChannelTypeData: CreateSaleChannelTypePayload = req.body;
      const saleChannelType = await saleChannelTypeService.createSaleChannelType(saleChannelTypeData);
      res.created(saleChannelType, 'Sale channel type created successfully');
    } catch (error) {
      console.log('createSaleChannelType error:', error);
      res.fail((error as Error).message || 'Internal server error');
    }
  }

  async updateSaleChannelType(req: Request, res: Response) {
    try {
      const { id } = req.params;
      const saleChannelTypeData: UpdateSaleChannelTypePayload = req.body;
      const saleChannelType = await saleChannelTypeService.updateSaleChannelType(String(id), saleChannelTypeData);
      res.success(saleChannelType, 'Sale channel type updated successfully');
    } catch (error) {
      console.log('updateSaleChannelType error:', error);
      res.fail((error as Error).message || 'Internal server error');
    }
  }

  async deleteSaleChannelType(req: Request, res: Response) {
    try {
      const { id } = req.params;
      const saleChannelType = await saleChannelTypeService.deleteSaleChannelType(String(id));
      res.success(saleChannelType, 'Sale channel type deleted successfully');
    } catch (error) {
      console.log('deleteSaleChannelType error:', error);
      res.fail((error as Error).message || 'Internal server error');
    }
  }
}

