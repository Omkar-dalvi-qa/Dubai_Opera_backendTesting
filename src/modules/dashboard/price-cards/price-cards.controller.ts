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
        location_id,
        sub_location_id,
      } = req.query;

      const organization_id = req.user.data_scope.organization;

      const { priceCards, total } = await priceCardService.getAllPriceCards(
        {
          page: Number(page),
          limit: Number(limit),
          search: String(search),
          is_all: Boolean(is_all),
          sort: String(sort),
          is_limited: Boolean(is_limited),
          business_unit_id: business_unit_id ? String(business_unit_id) : null,
          location_id: location_id ? String(location_id) : null,
          sub_location_id: sub_location_id ? String(sub_location_id) : null,
        },
        organization_id,
      );

      if (is_all) {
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
      const organization_id = req.user.data_scope.organization;
      const priceCard = await priceCardService.getPriceCardById(String(id), organization_id);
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
        String(id),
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
      const organization_id = req.user.data_scope.organization;
      const priceCard = await priceCardService.deletePriceCard(String(id), organization_id);
      res.success(priceCard, 'Price card deleted successfully');
    } catch (error) {
      res.fail((error as Error).message || 'Internal server error');
    }
  }
}

