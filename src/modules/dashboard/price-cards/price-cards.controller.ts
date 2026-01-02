import { Response } from 'express';

import { PriceCardService } from './price-cards.service';
import { CreatePriceCardPayload, UpdatePriceCardPayload } from './price-cards.types';
import { AuthenticatedRequest } from '@/middleware/authmiddleware';

const priceCardService = new PriceCardService();

export class PriceCardController {
  async getAllPriceCards(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      const {
        page = 1,
        limit,
        search,
        is_all,
        sort = 'created_at:desc',
        is_limited,
        business_unit_id,
      } = req.query;

      console.log('getAllPriceCards',is_limited, typeof is_limited);

      const isAll = is_all === true || String(is_all) === 'true';
      const isLimited = is_limited === true || String(is_limited) === 'true';

      const { priceCards, total } = await priceCardService.getAllPriceCards({
        page: Number(page),
        limit: Number(limit),
        search: String(search),
        is_all: isAll,
        sort: String(sort),
        is_limited: isLimited,
        business_unit_id: business_unit_id ? Number(business_unit_id) : undefined,
      }, req.user);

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
      console.log('error ====>', error);
      res.fail((error as Error).message || 'Internal server error');
    }
  }

  async getPriceCardById(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      const { id } = req.params;
      const priceCard = await priceCardService.getPriceCardById(Number(id));
      res.success(priceCard, 'Price card found successfully');
    } catch (error) {
      res.fail((error as Error).message || 'Internal server error');
    }
  }

  async createPriceCard(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      const payload: CreatePriceCardPayload = req.body;
      const organization_id = req.user.data_scope.organization;
      const priceCard = await priceCardService.createPriceCard(payload, organization_id);
      res.created(priceCard, 'Price card created successfully');
    } catch (error) {
      res.fail((error as Error).message || 'Internal server error');
    }
  }

  async updatePriceCard(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      const { id } = req.params;
      const payload: UpdatePriceCardPayload = req.body;
      const organization_id = req.user.data_scope.organization;
      const priceCard = await priceCardService.updatePriceCard(
        Number(id),
        payload,
        organization_id,
      );
      res.success(priceCard, 'Price card updated successfully');
    } catch (error) {
      res.fail((error as Error).message || 'Internal server error');
    }
  }

  async deletePriceCard(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      const { id } = req.params;
      const priceCard = await priceCardService.deletePriceCard(Number(id));
      res.success(priceCard, 'Price card deleted successfully');
    } catch (error) {
      res.fail((error as Error).message || 'Internal server error');
    }
  }
}
