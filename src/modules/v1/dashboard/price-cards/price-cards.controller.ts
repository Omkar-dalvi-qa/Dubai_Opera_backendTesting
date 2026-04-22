import { NextFunction, Response } from 'express';

import { PriceCardService } from './price-cards.service';
import { CreatePriceCardPayload, UpdatePriceCardPayload } from './price-cards.types';
import { AuthenticatedRequest } from '@/middleware/authmiddleware';
import { parseBoolean } from '@/utils/commonFunctions';

const priceCardService = new PriceCardService();

export class PriceCardController {
  async getAllPriceCards(
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> {
    try {
      const {
        page = 1,
        limit,
        search,
        is_all,
        sort = 'created_at:desc',
        is_limited,
        business_unit_id,
        is_active,
      } = req.query;

      const isAll = String(is_all).toLowerCase() === 'true';
      const isLimited = String(is_limited).toLowerCase() === 'true';

      const { priceCards, total } = await priceCardService.getAllPriceCards(
        {
          page: Number(page),
          limit: Number(limit),
          search: String(search),
          is_all: isAll,
          sort: String(sort),
          is_limited: isLimited,
          business_unit_id: business_unit_id ? Number(business_unit_id) : undefined,
          is_active: parseBoolean(is_active),
        },
        req.user,
      );

      if (isAll) {
        res.success(priceCards.data, 'Price cards fetched successfully');
      } else {
        res.paginated(
          priceCards,
          Number(page),
          Number(limit),
          Number(total),
          'Price cards fetched successfully',
        );
      }
    } catch (error) {
      console.log('getAllPriceCards error ====>', error);
      next(error);
    }
  }

  async getPriceCardById(
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> {
    try {
      const { id } = req.params;
      const priceCard = await priceCardService.getPriceCardById(Number(id));
      res.success(priceCard, 'Price card found successfully');
    } catch (error) {
      console.log('getPriceCardById error ====>', error);
      next(error);
    }
  }

  async createPriceCard(
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> {
    try {
      const payload: CreatePriceCardPayload = req.body;
      const organization_id = req.user.data_scope.organization;
      const priceCard = await priceCardService.createPriceCard(payload, organization_id);
      res.created(
        priceCard,
        payload.isCopyMode ? 'Price card copied successfully' : 'Price card created successfully',
      );
    } catch (error) {
      console.log('createPriceCard error ====>', error);
      next(error);
    }
  }

  async updatePriceCard(
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> {
    try {
      const { id } = req.params;
      const payload: UpdatePriceCardPayload = req.body;
      const organization_id = req.user.data_scope.organization;
      const priceCard = await priceCardService.updatePriceCard(
        Number(id),
        payload,
        organization_id,
      );
      res.success(
        priceCard,
        payload.isCopyMode ? 'Price card copied successfully' : 'Price card updated successfully',
      );
    } catch (error) {
      console.log('updatePriceCard error ====>', error);
      next(error);
    }
  }

  async deletePriceCard(
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> {
    try {
      const { id } = req.params;
      const priceCard = await priceCardService.deletePriceCard(Number(id));
      res.success(priceCard, 'Price card deleted successfully');
    } catch (error) {
      console.log('deletePriceCard error ====>', error);
      next(error);
    }
  }

  async deletePriceCardBulk(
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
        throw new Error('Valid ids are required');
      }
      const result = await priceCardService.deletePriceCardBulk(ids);
      res.success(result, `Price card(s) deleted successfully (${result.count} deleted)`);
    } catch (error) {
      console.log('deletePriceCardBulk error ====>', error);
      next(error);
    }
  }
}
