import { Request, Response } from 'express';

import { AggregatorService } from './aggregators.service';
import { CreateAggregatorPayload, UpdateAggregatorPayload } from './aggregators.types';

const aggregatorService = new AggregatorService();

export class AggregatorController {
  async getAllAggregators(req: Request, res: Response): Promise<void> {
    const { is_all, page, limit } = req.query
    try {
      const { aggregators, total } = await aggregatorService.getAllAggregators(req.query);

      const isAll = String(is_all) === "true";
      if (isAll) {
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
      console.log("getAllAggregators error:", error);
      res.fail((error as Error).message || 'Internal server error');
    }
  }

  async getAggregatorById(req: Request, res: Response) {
    const { id } = req.params;
    try {
      const aggregator = await aggregatorService.getAggregatorById(String(id));
      res.success(aggregator, 'Aggregator found successfully');
    } catch (error) {
      console.log("getAggregatorById error:", error);
      res.fail((error as Error).message || 'Internal server error');
    }
  }

  async createAggregator(req: Request, res: Response) {
    try {
      const aggregatorData: CreateAggregatorPayload = req.body;
      const aggregator = await aggregatorService.createAggregator(aggregatorData);
      res.created(aggregator, 'Aggregator created successfully');
    } catch (error) {
      console.log("createAggregator error:", error);
      res.fail((error as Error).message || 'Internal server error');
    }
  }

  async updateAggregator(req: Request, res: Response) {
    try {
      const { id } = req.params;
      const aggregatorData: UpdateAggregatorPayload = req.body;
      const aggregator = await aggregatorService.updateAggregator(String(id), aggregatorData);
      res.success(aggregator, 'Aggregator updated successfully');
    } catch (error) {
      console.log("updateAggregator error:", error);
      res.fail((error as Error).message || 'Internal server error');
    }
  }

  async deleteAggregator(req: Request, res: Response) {
    try {
      const { id } = req.params;
      const aggregator = await aggregatorService.deleteAggregator(String(id));
      res.success(aggregator, 'Aggregator deleted successfully');
    } catch (error) {
      console.log("deleteAggregator error:", error);
      res.fail((error as Error).message || 'Internal server error');
    }
  }
}

