import { Request, Response } from 'express';

import { AggregatorService } from './aggregators.service';
import { AggregatorPayload, UpdateAggregatorPayload } from './aggregators.types';
import {
  createdResponse,
  errorResponse,
  paginatedResponse,
  successResponse,
} from '@/utils/response';

const aggregatorService = new AggregatorService();

export class AggregatorController {
  async getAllAggregators(req: Request, res: Response): Promise<void> {
    try {
      const {
        page = 1,
        limit = 10,
        search = '',
        is_all = false,
        sortBy = 'created_at',
        sortOrder = 'desc',
      } = req.query;

      const { aggregators, total } = await aggregatorService.getAllAggregators({
        page: Number(page),
        limit: Number(limit),
        search: String(search),
        is_all: Boolean(is_all),
        sortBy: String(sortBy),
        sortOrder: String(sortOrder) as 'asc' | 'desc',
      });

      paginatedResponse(
        res,
        aggregators,
        Number(page),
        Number(limit),
        Number(total),
        'Aggregators fetched successfully',
      );
    } catch (error) {
      errorResponse(res, (error as Error).message || 'Internal server error');
    }
  }

  async getAggregatorById(req: Request, res: Response): Promise<void> {
    try {
      const { id } = req.params;
      const aggregator = await aggregatorService.getAggregatorById(String(id));
      successResponse(res, aggregator, 'Aggregator found successfully');
    } catch (error) {
      errorResponse(res, (error as Error).message || 'Internal server error');
    }
  }

  async createAggregator(req: Request, res: Response): Promise<void> {
    try {
      const payload: AggregatorPayload = req.body;
      const aggregator = await aggregatorService.createAggregator(payload);
      createdResponse(res, aggregator, 'Aggregator created successfully');
    } catch (error) {
      errorResponse(res, (error as Error).message || 'Internal server error');
    }
  }

  async updateAggregator(req: Request, res: Response): Promise<void> {
    try {
      const { id } = req.params;
      const payload: UpdateAggregatorPayload = req.body;
      const aggregator = await aggregatorService.updateAggregator(String(id), payload);
      successResponse(res, aggregator, 'Aggregator updated successfully');
    } catch (error) {
      errorResponse(res, (error as Error).message || 'Internal server error');
    }
  }

  async deleteAggregator(req: Request, res: Response): Promise<void> {
    try {
      const { id } = req.params;
      const aggregator = await aggregatorService.deleteAggregator(String(id));
      successResponse(res, aggregator, 'Aggregator deleted successfully');
    } catch (error) {
      errorResponse(res, (error as Error).message || 'Internal server error');
    }
  }
}

