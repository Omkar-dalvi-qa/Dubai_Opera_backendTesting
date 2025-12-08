import { Response } from 'express';

import { SchedulerService } from './scheduler.service';
import { CreateSchedulePayload, GetSchedulesQuery, GetSchedulesGridQuery, ScheduleDateRangeResponse } from './scheduler.types';
import { AuthenticatedRequest } from '@/middleware/authmiddleware';

const schedulerService = new SchedulerService();

export class SchedulerController {
  async getSchedules(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      const query: GetSchedulesQuery = req.query as any;
      const schedules = await schedulerService.getSchedules(query);
      res.success(schedules, 'Schedules fetched successfully');
    } catch (error) {
      console.log('getSchedules error:', error);
      res.fail((error as Error).message || 'Internal server error');
    }
  }

  async getProductTimeSlots(req: AuthenticatedRequest, res: Response): Promise<void> {
    const { productId } = req.params;
    try {
      const timeSlots = await schedulerService.getProductTimeSlots(String(productId));
      res.success(timeSlots, 'Product time slots fetched successfully');
    } catch (error) {
      console.log('getProductTimeSlots error:', error);
      res.fail((error as Error).message || 'Internal server error');
    }
  }

  async createSchedule(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      const scheduleData: CreateSchedulePayload = req.body;
      const result = await schedulerService.createSchedule(scheduleData);
      res.created(result, 'Schedules created successfully');
    } catch (error) {
      console.log('createSchedule error:', error);
      res.fail((error as Error).message || 'Internal server error');
    }
  }

  async getProductPriceCard(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      const { productId } = req.params;
      const { sale_channel_id, time_slot_id, date } = req.query;

      if (!sale_channel_id) {
        res.fail('sale_channel_id is required');
        return;
      }

      const result = await schedulerService.getProductPriceCard(
        String(productId),
        String(sale_channel_id),
        date ? String(date) : undefined,
        time_slot_id ? String(time_slot_id) : undefined,
      );
      res.success(result, 'Product price card fetched successfully');
    } catch (error) {
      console.log('getProductPriceCard error:', error);
      res.fail((error as Error).message || 'Internal server error');
    }
  }

  async updateProductPriceCard(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      const { productId } = req.params;
      const { sale_channel_id, price_card_id, time_slot_id, date } = req.body;

      if (!sale_channel_id || !price_card_id || !time_slot_id) {
        res.fail('sale_channel_id, price_card_id and time_slot_id are required');
        return;
      }

      const result = await schedulerService.updateProductPriceCard(
        String(productId),
        String(sale_channel_id),
        String(price_card_id),
        String(time_slot_id),
        date ? String(date) : undefined,
      );
      res.success(result, 'Product price card updated successfully');
    } catch (error) {
      console.log('updateProductPriceCard error:', error);
      res.fail((error as Error).message || 'Internal server error');
    }
  }

  async getSchedulesGrid(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      const query: GetSchedulesGridQuery = req.query as any;
      const result = await schedulerService.getSchedulesGrid(query);
      res.success(result, 'Schedules grid fetched successfully');
    } catch (error) {
      console.log('getSchedulesGrid error:', error);
      res.fail((error as Error).message || 'Internal server error');
    }
  }

  async getScheduleDates(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      const { business_unit_id } = req.query;

      if (!business_unit_id || typeof business_unit_id !== 'string') {
        res.fail('business_unit_id is required');
        return;
      }

      const dates = await schedulerService.getScheduleDates(String(business_unit_id));
      res.success({ dates }, 'Schedule dates fetched successfully');
    } catch (error) {
      console.log('getScheduleDates error:', error);
      res.fail((error as Error).message || 'Internal server error');
    }
  }

  async updateScheduleStatus(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      const { scheduleId } = req.params;
      const { is_active } = req.body;

      if (typeof is_active !== 'boolean') {
        res.fail('is_active must be a boolean');
        return;
      }

      const result = await schedulerService.updateScheduleStatus(String(scheduleId), is_active);
      res.success(result, 'Schedule status updated successfully');
    } catch (error) {
      console.log('updateScheduleStatus error:', error);
      res.fail((error as Error).message || 'Internal server error');
    }
  }

  async getScheduleDateRange(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      const { scheduleId } = req.params;

      if (!scheduleId) {
        res.fail('scheduleId is required');
        return;
      }

      const result = await schedulerService.getScheduleDateRange(String(scheduleId));
      
      if (!result) {
        res.fail('Schedule not found or no date range available');
        return;
      }

      res.success(result, 'Schedule date range fetched successfully');
    } catch (error) {
      console.log('getScheduleDateRange error:', error);
      res.fail((error as Error).message || 'Internal server error');
    }
  }
}
