import { Request, Response } from 'express';

import { TimeSlotRangeService } from './time-slot-ranges.service';
import { TimeSlotRangePayload, UpdateTimeSlotRangePayload } from './time-slot-ranges.types';
import {
  createdResponse,
  errorResponse,
  paginatedResponse,
  successResponse,
} from '@/utils/response';

const timeSlotRangeService = new TimeSlotRangeService();

export class TimeSlotRangeController {
  async getAllTimeSlotRanges(req: Request, res: Response): Promise<void> {
    try {
      const {
        page = 1,
        limit = 10,
        search = '',
        is_all = false,
        sortBy = 'created_at',
        sortOrder = 'desc',
      } = req.query;

      const { timeSlotRanges, total } = await timeSlotRangeService.getAllTimeSlotRanges({
        page: Number(page),
        limit: Number(limit),
        search: String(search),
        is_all: Boolean(is_all),
        sortBy: String(sortBy),
        sortOrder: String(sortOrder) as 'asc' | 'desc',
      });

      paginatedResponse(
        res,
        timeSlotRanges,
        Number(page),
        Number(limit),
        Number(total),
        'Time slot ranges fetched successfully',
      );
    } catch (error) {
      errorResponse(res, (error as Error).message || 'Internal server error');
    }
  }

  async getTimeSlotRangeById(req: Request, res: Response): Promise<void> {
    try {
      const { id } = req.params;
      const timeSlotRange = await timeSlotRangeService.getTimeSlotRangeById(Number(id));
      successResponse(res, timeSlotRange, 'Time slot range found successfully');
    } catch (error) {
      errorResponse(res, (error as Error).message || 'Internal server error');
    }
  }

  async createTimeSlotRange(req: Request, res: Response): Promise<void> {
    try {
      const payload: TimeSlotRangePayload = req.body;
      const timeSlotRange = await timeSlotRangeService.createTimeSlotRange(payload);
      createdResponse(res, timeSlotRange, 'Time slot range created successfully');
    } catch (error) {
      errorResponse(res, (error as Error).message || 'Internal server error');
    }
  }

  async updateTimeSlotRange(req: Request, res: Response): Promise<void> {
    try {
      const { id } = req.params;
      const payload: UpdateTimeSlotRangePayload = req.body;
      const timeSlotRange = await timeSlotRangeService.updateTimeSlotRange(Number(id), payload);
      successResponse(res, timeSlotRange, 'Time slot range updated successfully');
    } catch (error) {
      errorResponse(res, (error as Error).message || 'Internal server error');
    }
  }

  async deleteTimeSlotRange(req: Request, res: Response): Promise<void> {
    try {
      const { id } = req.params;
      const timeSlotRange = await timeSlotRangeService.deleteTimeSlotRange(Number(id));
      successResponse(res, timeSlotRange, 'Time slot range deleted successfully');
    } catch (error) {
      errorResponse(res, (error as Error).message || 'Internal server error');
    }
  }
}

