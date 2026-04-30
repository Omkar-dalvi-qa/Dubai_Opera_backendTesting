import { Response, NextFunction } from 'express';
import { AuthenticatedRequest } from '@/middleware/authmiddleware';
import { EventSchedulerService } from './event-scheduler.service';
import type {
  CopySchedulerScheduleBody,
  CreateSchedulerOccurrenceBody,
  UpdateSchedulerOccurrenceBody,
} from './event-scheduler.types';

const eventSchedulerService = new EventSchedulerService();

export class EventSchedulerController {
  async getEvents(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const business_unit_id = Number(req.query['business_unit_id']);
      const events = await eventSchedulerService.getEventProductsForScheduler(
        business_unit_id,
        req.user,
      );
      res.success(events, 'Event scheduler events fetched successfully');
    } catch (error) {
      console.log('getEvents (event-scheduler) error:', error);
      next(error);
    }
  }

  async getConfigs(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const business_unit_id = Number(req.query['business_unit_id']);
      const start_date = String(req.query['start_date'] ?? '');
      const end_date = String(req.query['end_date'] ?? '');
      const screen_id = Number(req.query['screen_id']);
      const configs = await eventSchedulerService.getEventConfigsForScheduler(
        business_unit_id,
        start_date,
        end_date,
        screen_id,
        req.user,
      );
      res.success(configs, 'Event scheduler configs fetched successfully');
    } catch (error) {
      console.log('getConfigs (event-scheduler) error:', error);
      next(error);
    }
  }

  async copySchedule(
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> {
    try {
      const result = await eventSchedulerService.copySchedulerSchedule(
        req.body as CopySchedulerScheduleBody,
        req.user,
      );
      res.success(result, 'Schedule copy completed');
    } catch (error) {
      console.log('copySchedule (event-scheduler) error:', error);
      next(error);
    }
  }

  async createOccurrence(
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> {
    try {
      const result = await eventSchedulerService.createSchedulerOccurrence(
        req.body as CreateSchedulerOccurrenceBody,
        req.user,
      );
      res.success(result, 'Event occurrence created successfully');
    } catch (error) {
      console.log('createOccurrence (event-scheduler) error:', error);
      next(error);
    }
  }

  async updateOccurrence(
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> {
    try {
      const id = Number(req.params['id']);
      const result = await eventSchedulerService.updateSchedulerOccurrence(
        id,
        req.body as UpdateSchedulerOccurrenceBody,
        req.user,
      );
      res.success(result, 'Event occurrence updated successfully');
    } catch (error) {
      console.log('updateOccurrence (event-scheduler) error:', error);
      next(error);
    }
  }

  async deleteOccurrence(
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> {
    try {
      const id = Number(req.params['id']);
      const result = await eventSchedulerService.deleteSchedulerOccurrence(id, req.user);
      res.success(result, 'Event occurrence deleted successfully');
    } catch (error) {
      console.log('deleteOccurrence (event-scheduler) error:', error);
      next(error);
    }
  }
}
