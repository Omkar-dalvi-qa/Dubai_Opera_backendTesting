import { Request, Response } from 'express';

import { SaleChannelService } from './sale-channels.service';
import { CreateSalesChannelPayload, UpdateSalesChannelPayload } from './sale-channels.types';

const saleChannelService = new SaleChannelService();

export class SaleChannelController {
  async getAllSaleChannels(req: Request, res: Response): Promise<void> {
    const { is_all, page, limit } = req.query;
    try {
      const { saleChannels, total } = await saleChannelService.getAllSaleChannels(req.query);

      const isAll = String(is_all) === 'true';
      if (isAll) {
        res.success(saleChannels.data, 'Sale channels fetched successfully');
      } else {
        res.paginated(
          saleChannels,
          Number(page),
          Number(limit),
          Number(total),
          'Sale channels fetched successfully',
        );
      }
    } catch (error) {
      console.log('getAllSaleChannels error:', error);
      res.fail((error as Error).message || 'Internal server error');
    }
  }

  async getSaleChannelById(req: Request, res: Response) {
    const { id } = req.params;
    try {
      const saleChannel = await saleChannelService.getSaleChannelById(String(id));
      res.success(saleChannel, 'Sale channel found successfully');
    } catch (error) {
      console.log('getSaleChannelById error:', error);
      res.fail((error as Error).message || 'Internal server error');
    }
  }

  async createSaleChannel(req: Request, res: Response) {
    try {
      const saleChannelData: CreateSalesChannelPayload = req.body;
      const saleChannel = await saleChannelService.createSaleChannel(saleChannelData);
      res.created(saleChannel, 'Sale channel created successfully');
    } catch (error) {
      console.log('createSaleChannel error:', error);
      res.fail((error as Error).message || 'Internal server error');
    }
  }

  async updateSaleChannel(req: Request, res: Response) {
    try {
      const { id } = req.params;
      const saleChannelData: UpdateSalesChannelPayload = req.body;
      const saleChannel = await saleChannelService.updateSaleChannel(String(id), saleChannelData);
      res.success(saleChannel, 'Sale channel updated successfully');
    } catch (error) {
      console.log('updateSaleChannel error:', error);
      res.fail((error as Error).message || 'Internal server error');
    }
  }

  async deleteSaleChannel(req: Request, res: Response) {
    try {
      const { id } = req.params;
      const saleChannel = await saleChannelService.deleteSaleChannel(String(id));
      res.success(saleChannel, 'Sale channel deleted successfully');
    } catch (error) {
      console.log('deleteSaleChannel error:', error);
      res.fail((error as Error).message || 'Internal server error');
    }
  }

  async getSaleChannelsByProductId(req: Request, res: Response) {
    const { product_id } = req.params;
    try {
      if (!product_id) {
        res.fail('product_id is required');
        return;
      }

      // Support single id ("123") or comma-separated ids ("1,2,3")
      const parts = String(product_id)
        .split(',')
        .map(p => p.trim())
        .filter(p => p.length > 0);

      const productIds = parts.map(p => Number(p)).filter(n => Number.isFinite(n) && n > 0);

      if (productIds.length === 0) {
        res.fail('product_id must contain at least one valid numeric id');
        return;
      }

      const channels = await saleChannelService.getSaleChannelsByProductIds(productIds);
      res.success(channels, 'Sale channels fetched successfully');
    } catch (error) {
      console.log('getSaleChannelsByProductId error:', error);
      res.fail((error as Error).message || 'Internal server error');
    }
  }
}
