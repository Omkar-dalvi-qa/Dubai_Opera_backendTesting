import { Request, Response } from 'express';

import { TimeSlotRangeService } from './time-slot-ranges.service';
import { TimeSlotRangePayload, UpdateTimeSlotRangePayload } from './time-slot-ranges.types';
import { AuthenticatedRequest } from '@/middleware/authmiddleware';

const timeSlotRangeService = new TimeSlotRangeService();

export class TimeSlotRangeController {
  async getAllTimeSlotRanges(req: AuthenticatedRequest  , res: Response): Promise<void> {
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
        filters,
      } = req.query;

      // Parse filters if provided
      let parsedFilters;
      if (filters && typeof filters === 'string') {
        try {
          parsedFilters = JSON.parse(filters);
        } catch (error) {
          console.error('Error parsing filters:', error);
        }
      }

      const { timeSlotRanges, total } = await timeSlotRangeService.getAllTimeSlotRanges({
        page: Number(page),
        limit: Number(limit),
        search: String(search),
        is_all: Boolean(is_all),
        sort: String(sort),
        is_limited: Boolean(is_limited),
        business_unit_id: business_unit_id ? Number(business_unit_id) : undefined,
        location_id: location_id ? Number(location_id) : undefined,
        sub_location_id: sub_location_id ? Number(sub_location_id) : undefined,
        filters: parsedFilters,
      }, req.user);

      if (is_all) {
        res.success(
          timeSlotRanges.data,
          'Time slot ranges fetched successfully'
        )
      } else {
        res.paginated(
          timeSlotRanges,
          Number(page),
          Number(limit),
          Number(total),
          'Time slot ranges fetched successfully',
        );
      }
    } catch (error) {
      console.error('Error in getAllTimeSlotRanges:', error);
      res.fail((error as Error).message || 'Internal server error');
    }
  }

  async getTimeSlotRangeById(req: Request, res: Response): Promise<void> {
    try {
      const { id } = req.params;
      const timeSlotRange = await timeSlotRangeService.getTimeSlotRangeById(Number(id));
      res.success(timeSlotRange, 'Time slot range found successfully');
    } catch (error) {
      console.error('Error in getTimeSlotRangeById:', error);
      res.fail((error as Error).message || 'Internal server error');
    }
  }

  async createTimeSlotRange(req: Request, res: Response): Promise<void> {
    try {
      const payload: TimeSlotRangePayload = req.body;
      const timeSlotRange = await timeSlotRangeService.createTimeSlotRange(payload);
      res.created(timeSlotRange, 'Time slot range created successfully');
    } catch (error) {
      console.error('Error in createTimeSlotRange:', error);
      res.fail((error as Error).message || 'Internal server error');
    }
  }

  async updateTimeSlotRange(req: Request, res: Response): Promise<void> {
    try {
      const { id } = req.params;
      const payload: UpdateTimeSlotRangePayload = req.body;
      const timeSlotRange = await timeSlotRangeService.updateTimeSlotRange(Number(id), payload);
      res.success(timeSlotRange, 'Time slot range updated successfully');
    } catch (error) {
      console.error('Error in updateTimeSlotRange:', error);
      res.fail((error as Error).message || 'Internal server error');
    }
  }

  async deleteTimeSlotRange(req: Request, res: Response): Promise<void> {
    try {
      const { id } = req.params;
      const timeSlotRange = await timeSlotRangeService.deleteTimeSlotRange(Number(id));
      res.success(timeSlotRange, 'Time slot range deleted successfully');
    } catch (error) {
      console.error('Error in deleteTimeSlotRange:', error);
      res.fail((error as Error).message || 'Internal server error');
    }
  }
}

