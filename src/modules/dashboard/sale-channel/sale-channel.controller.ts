import { Request, Response, NextFunction } from 'express';

import { SaleChannelService } from './sale-channel.service';
import { CreateSaleChannelPayload, UpdateSaleChannelPayload } from './sale-channel.types';
import {
  deleteDetailAndInvalidateList,
  deleteManyDetailsAndInvalidateList,
  getOrSetDetailCache,
  getOrSetListCache,
  setDetailAndInvalidateList,
} from '@/utils/controllerCache';

const saleChannelService = new SaleChannelService();
const SALE_CHANNEL_LIST_CACHE_PREFIX = 'sale-channels:list:';
const SALE_CHANNEL_DETAILS_CACHE_PREFIX = 'sale-channels:detail:';

export class SaleChannelController {
  async getAllSaleChannels(req: Request, res: Response, next: NextFunction): Promise<void> {
    const { is_all, page, limit } = req.query;
    try {
      const { data: result } = await getOrSetListCache<{ saleChannels: any; total: number }>(
        SALE_CHANNEL_LIST_CACHE_PREFIX,
        req.query as Record<string, unknown>,
        () => saleChannelService.getAllSaleChannels(req.query),
      );

      const isAll = String(is_all) === 'true';
      if (isAll) {
        res.success(result.saleChannels.data, 'Sale channels fetched successfully');
      } else {
        res.paginated(
          result.saleChannels,
          Number(page),
          Number(limit),
          Number(result.total),
          'Sale channels fetched successfully',
        );
      }
    } catch (error) {
      console.log('getAllSaleChannels error:', error);
      next(error);
    }
  }

  async getSaleChannelById(req: Request, res: Response, next: NextFunction) {
    const { id } = req.params;
    try {
      const { data: saleChannel } = await getOrSetDetailCache<Record<string, unknown>>(
        SALE_CHANNEL_DETAILS_CACHE_PREFIX,
        { id },
        () => saleChannelService.getSaleChannelById(Number(id)),
      );
      res.success(saleChannel, 'Sale channel found successfully');
    } catch (error) {
      console.log('getSaleChannelById error:', error);
      next(error);
    }
  }

  async createSaleChannel(req: Request, res: Response, next: NextFunction) {
    try {
      const saleChannelData: CreateSaleChannelPayload = req.body;
      const saleChannel = await saleChannelService.createSaleChannel(saleChannelData);
      await setDetailAndInvalidateList(
        SALE_CHANNEL_DETAILS_CACHE_PREFIX,
        SALE_CHANNEL_LIST_CACHE_PREFIX,
        { id: saleChannel.id },
        saleChannel,
      );
      res.created(saleChannel, 'Sale channel created successfully');
    } catch (error) {
      console.log('createSaleChannel error:', error);
      next(error);
    }
  }

  async updateSaleChannel(req: Request, res: Response, next: NextFunction) {
    try {
      const { id } = req.params;
      const saleChannelData: UpdateSaleChannelPayload = req.body;
      const saleChannel = await saleChannelService.updateSaleChannel(Number(id), saleChannelData);
      await setDetailAndInvalidateList(
        SALE_CHANNEL_DETAILS_CACHE_PREFIX,
        SALE_CHANNEL_LIST_CACHE_PREFIX,
        { id },
        saleChannel,
      );
      res.success(saleChannel, 'Sale channel updated successfully');
    } catch (error) {
      console.log('updateSaleChannel error:', error);
      next(error);
    }
  }

  async deleteSaleChannel(req: Request, res: Response, next: NextFunction) {
    try {
      const { id } = req.params;
      const saleChannel = await saleChannelService.deleteSaleChannel(Number(id));
      await deleteDetailAndInvalidateList(SALE_CHANNEL_DETAILS_CACHE_PREFIX, SALE_CHANNEL_LIST_CACHE_PREFIX, { id });
      res.success(saleChannel, 'Sale channel deleted successfully');
    } catch (error) {
      console.log('deleteSaleChannelType error:', error);
      next(error);
    }
  }

  async deleteSaleChannelBulk(req: Request, res: Response, next: NextFunction) {
    try {
      const idsParam = req.query['ids'] as string;
      const ids = idsParam
        .split(',')
        .map((s) => parseInt(s.trim(), 10))
        .filter((n) => !Number.isNaN(n));
      if (!ids.length) {
        throw new Error('Valid ids are required');
      }
      const result = await saleChannelService.deleteSaleChannelBulk(ids);
      await deleteManyDetailsAndInvalidateList(
        SALE_CHANNEL_DETAILS_CACHE_PREFIX,
        SALE_CHANNEL_LIST_CACHE_PREFIX,
        ids.map((saleChannelId) => ({ id: saleChannelId })),
      );
      res.success(result, `Sale channel(s) deleted successfully (${result.count} deleted)`);
    } catch (error) {
      console.log('deleteSaleChannelBulk error:', error);
      next(error);
    }
  }

  async getSaleChannelsByProductId(req: Request, res: Response, next: NextFunction) {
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
      next(error);
    }
  }
}
