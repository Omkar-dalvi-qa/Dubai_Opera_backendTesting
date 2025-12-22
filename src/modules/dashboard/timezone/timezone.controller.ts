import { Request, Response } from 'express';

import { TimezoneService } from './timezone.service';
import { CreateTimezonePayload, UpdateTimezonePayload } from './timezone.types';

const timezoneService = new TimezoneService();

export class TimezoneController {
  async getAllTimezones(req: Request, res: Response): Promise<void> {
    const { is_all, page, limit } = req.query;
    try {
      const { timezones, total } = await timezoneService.getAllTimezones(req.query);

      const isAll = String(is_all) === 'true';
      if (isAll) {
        res.success(
          timezones.data,
          'Timezones fetched successfully'
        );
      } else {
        res.paginated(
          timezones,
          Number(page),
          Number(limit),
          Number(total),
          'Timezones fetched successfully',
        );
      }
    } catch (error) {
      console.log('getAllTimezones error:', error);
      res.fail((error as Error).message || 'Internal server error');
    }
  }

  async getTimezoneById(req: Request, res: Response) {
    const { id } = req.params;
    try {
      const timezone = await timezoneService.getTimezoneById(Number(id));
      res.success(timezone, 'Timezone found successfully');
    } catch (error) {
      console.log('getTimezoneById error:', error);
      res.fail((error as Error).message || 'Internal server error');
    }
  }

  async createTimezone(req: Request, res: Response) {
    try {
      const timezoneData: CreateTimezonePayload = req.body;
      const timezone = await timezoneService.createTimezone(timezoneData);
      res.created(timezone, 'Timezone created successfully');
    } catch (error) {
      console.log('createTimezone error:', error);
      res.fail((error as Error).message || 'Internal server error');
    }
  }

  async updateTimezone(req: Request, res: Response) {
    try {
      const { id } = req.params;
      const timezoneData: UpdateTimezonePayload = req.body;
      const timezone = await timezoneService.updateTimezone(Number(id), timezoneData);
      res.success(timezone, 'Timezone updated successfully');
    } catch (error) {
      console.log('updateTimezone error:', error);
      res.fail((error as Error).message || 'Internal server error');
    }
  }

  async deleteTimezone(req: Request, res: Response) {
    try {
      const { id } = req.params;
      const timezone = await timezoneService.deleteTimezone(Number(id));
      res.success(timezone, 'Timezone deleted successfully');
    } catch (error) {
      console.log('deleteTimezone error:', error);
      res.fail((error as Error).message || 'Internal server error');
    }
  }
}
