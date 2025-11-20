import { Request, Response } from 'express';

import { AggregatorService } from './aggregators.service';
import { AggregatorPayload, UpdateAggregatorPayload } from './aggregators.types';

const aggregatorService = new AggregatorService();

export class AggregatorController {
  async getAllAggregators(req: Request, res: Response): Promise<void> {
    try {
      const {
        page = 1,
        limit,
        search,
        is_all,
        sort = 'created_at:desc',
        is_limited,
      } = req.query;

      const { aggregators, total } = await aggregatorService.getAllAggregators({
        page: Number(page),
        limit: Number(limit),
        search: String(search),
        is_all: Boolean(is_all),
        sort: String(sort),
        is_limited: Boolean(is_limited),
      });

      if (is_all) {
        res.success(
          aggregators.data,
          'Aggregators fetched successfully'
        )
      } else {
        res.paginated(
          aggregators,
          Number(page),
          Number(limit),
          Number(total),
          'Aggregators fetched successfully',
        );
      }
    } catch (error) {
      res.fail((error as Error).message || 'Internal server error');
    }
  }

  async getAggregatorById(req: Request, res: Response): Promise<void> {
    try {
      const { id } = req.params;
      const aggregator = await aggregatorService.getAggregatorById(String(id));
      res.success(aggregator, 'Aggregator found successfully');
    } catch (error) {
      res.fail((error as Error).message || 'Internal server error');
    }
  }

  async createAggregator(req: Request, res: Response): Promise<void> {
    try {
      const payload: AggregatorPayload = req.body;
      const aggregator = await aggregatorService.createAggregator(payload);
      res.created(aggregator, 'Aggregator created successfully');
    } catch (error) {
      res.fail((error as Error).message || 'Internal server error');
    }
  }

  async updateAggregator(req: Request, res: Response): Promise<void> {
    try {
      const { id } = req.params;
      const payload: UpdateAggregatorPayload = req.body;
      const aggregator = await aggregatorService.updateAggregator(String(id), payload);
      res.success(aggregator, 'Aggregator updated successfully');
    } catch (error) {
      res.fail((error as Error).message || 'Internal server error');
    }
  }

  async deleteAggregator(req: Request, res: Response): Promise<void> {
    try {
      const { id } = req.params;
      const aggregator = await aggregatorService.deleteAggregator(String(id));
      res.success(aggregator, 'Aggregator deleted successfully');
    } catch (error) {
      res.fail((error as Error).message || 'Internal server error');
    }
  }
}

