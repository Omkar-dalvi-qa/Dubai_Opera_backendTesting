import { Request, Response } from 'express';

import { SaleChannelService } from './sale-channel.service';
import { CreateSaleChannelPayload, UpdateSaleChannelPayload } from './sale-channel.types';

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
      const saleChannelData: CreateSaleChannelPayload = req.body;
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
      const saleChannelData: UpdateSaleChannelPayload = req.body;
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
      console.log('deleteSaleChannelType error:', error);
      res.fail((error as Error).message || 'Internal server error');
    }
  }

  async getSaleChannelsByProduct(req: Request, res: Response): Promise<void> {
    const { productId } = req.params;
    try {
      const saleChannels = await saleChannelService.getSaleChannelsByProduct(
        String(productId),
        req.query,
      );
      res.success(saleChannels, 'Sale channels fetched successfully');
    } catch (error) {
      console.log('getSaleChannelsByProduct error:', error);
      res.fail((error as Error).message || 'Internal server error');
    }
  }
}
