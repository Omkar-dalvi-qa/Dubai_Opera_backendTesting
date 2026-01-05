import { Response } from 'express';
import { Readable } from 'stream';

import { SchedulerService } from './scheduler.service';
import { prisma } from '@/config/prisma';
import {
  CreateSchedulePayload,
  GetSchedulesQuery,
  GetSchedulesGridQuery,
  CreateSchedulePayloadWithConfigurations,
  BuildDateRangeConfigurationsPayload,
} from './scheduler.types';
import { AuthenticatedRequest } from '@/middleware/authmiddleware';

const schedulerService = new SchedulerService();

export class SchedulerController {
  async exportSchedules(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      const { business_unit_id, sale_channel_id, product_id, date_from, date_to } = req.query;
      const query: GetSchedulesQuery = {
        business_unit_id: Number(business_unit_id),
        sale_channel_id: sale_channel_id ? Number(sale_channel_id) : undefined,
        product_id: product_id ? Number(product_id) : undefined,
        date_from: date_from ? String(date_from) : undefined,
        date_to: date_to ? String(date_to) : undefined,
      };

      const schedules = await schedulerService.getSchedules(query);

      const escapeCsv = (value: unknown) => {
        const str = value === null || value === undefined ? '' : String(value);
        const escaped = str.replace(/"/g, '""');
        return /[",\n\r]/.test(escaped) ? `"${escaped}"` : escaped;
      };

      const formatDdMmYyyy = (isoOrDate: unknown) => {
        if (!isoOrDate) return '';
        const d = new Date(isoOrDate as any);
        if (Number.isNaN(d.getTime())) return '';
        // Use UTC to avoid timezone shifting the day for midnight dates
        const dd = String(d.getUTCDate()).padStart(2, '0');
        const mm = String(d.getUTCMonth() + 1).padStart(2, '0');
        const yyyy = String(d.getUTCFullYear());
        return `${dd}-${mm}-${yyyy}`;
      };

      const headers = [
        'id',
        'business_unit_id',
        'business_unit_name',
        'product_id',
        'product_name',
        'sale_channel_id',
        'sale_channel_name',
        'date',
        'days_of_week',
        'time_slots',
        'time_slot_range',
        'price_card_id',
        'price_card_name',
        'is_active',
        'created_at',
        'updated_at',
      ];

      // Resolve names for the top "format" section
      const businessUnit = await prisma.business_unit.findFirst({
        where: { id: query.business_unit_id },
        select: { name: true },
      });
      const businessUnitName = businessUnit?.name || '';

      let productName = 'All Products';
      if (query.product_id) {
        const product = await prisma.product.findFirst({
          where: { id: query.product_id },
          select: { name: true },
        });
        productName = product?.name || '';
      }

      let saleChannelName = 'All sale channels';
      if (query.sale_channel_id) {
        const saleChannel = await prisma.sale_channel.findFirst({
          where: { id: query.sale_channel_id },
          select: { name: true },
        });
        saleChannelName = saleChannel?.name || '';
      }

      let dateLabel = 'All';
      if (query.date_from && query.date_to) {
        const from = formatDdMmYyyy(query.date_from);
        const to = formatDdMmYyyy(query.date_to);
        dateLabel = from === to ? from : `${from} - ${to}`;
      } else if (query.date_from) {
        dateLabel = formatDdMmYyyy(query.date_from);
      } else if (query.date_to) {
        dateLabel = formatDdMmYyyy(query.date_to);
      }

      const filenameParts = [
        'schedules_export',
        `bu${query.business_unit_id}`,
        query.product_id ? `p${query.product_id}` : undefined,
        query.sale_channel_id ? `sc${query.sale_channel_id}` : undefined,
      ].filter(Boolean);

      const filename = `${filenameParts.join('_')}.csv`;

      res.setHeader('Content-Type', 'text/csv; charset=utf-8');
      res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
      res.setHeader('Cache-Control', 'no-store');

      const rows = schedules.map((s: any) => {
        const timeSlotRange = s?.product_time_slot?.time_slot_range
          ? `${s.product_time_slot.time_slot_range.start_time ?? ''} - ${
              s.product_time_slot.time_slot_range.end_time ?? ''
            }`
          : '';

        return {
          id: s?.id ?? '',
          business_unit_id: s?.business_unit_id ?? '',
          business_unit_name: s?.business_unit?.name ?? '',
          product_id: s?.product_id ?? '',
          product_name: s?.product?.name ?? '',
          sale_channel_id: s?.sale_channel_id ?? '',
          sale_channel_name: s?.sale_channel?.name ?? '',
          date: formatDdMmYyyy(s?.date),
          days_of_week: s?.days_of_week ?? '',
          time_slots: s?.time_slots ?? '',
          time_slot_range: timeSlotRange,
          price_card_id: s?.price_card_id ?? '',
          price_card_name: s?.price_card?.name ?? '',
          is_active:
            typeof s?.is_active === 'boolean' ? (s.is_active ? 'TRUE' : 'FALSE') : '',
          created_at: s?.created_at ? new Date(s.created_at).toISOString() : '',
          updated_at: s?.updated_at ? new Date(s.updated_at).toISOString() : '',
        };
      });

      const emptyRow = () => new Array(headers.length).fill('').join(',') + '\n';

      const readable = Readable.from(
        (function* () {
          // "Format" section (matches the sample template)
          yield `${escapeCsv(`Bussines Name: ${businessUnitName}`)}${','.repeat(headers.length - 1)}\n`;
          yield `${escapeCsv(`Product Name: ${productName}`)}${','.repeat(headers.length - 1)}\n`;
          yield `${escapeCsv(`Sale Chanel Name: ${saleChannelName}`)}${','.repeat(headers.length - 1)}\n`;
          yield `${escapeCsv(`Date : ${dateLabel}`)}${','.repeat(headers.length - 1)}\n`;

          // Single spacer row (per requested export format)
          yield emptyRow();

          yield `${headers.join(',')}\n`;
          for (const r of rows) {
            yield `${headers.map((h) => escapeCsv((r as any)[h])).join(',')}\n`;
          }
        })(),
      );

      readable.pipe(res);
    } catch (error) {
      console.log('exportSchedules error:', error);
      res.status(500).json({
        success: false,
        message: (error as Error).message || 'Internal server error',
      });
    }
  }

  async getSchedules(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      const { business_unit_id, sale_channel_id, product_id, date_from, date_to } = req.query;
      const query: GetSchedulesQuery = {
        business_unit_id: Number(business_unit_id),
        sale_channel_id: sale_channel_id ? Number(sale_channel_id) : undefined,
        product_id: product_id ? Number(product_id) : undefined,
        date_from: date_from ? String(date_from) : undefined,
        date_to: date_to ? String(date_to) : undefined,
      };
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
      const timeSlots = await schedulerService.getProductTimeSlots(Number(productId));
      res.success(timeSlots, 'Product time slots fetched successfully');
    } catch (error) {
      console.log('getProductTimeSlots error:', error);
      res.fail((error as Error).message || 'Internal server error');
    }
  }

  async createSchedule(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      const {
        business_unit_id,
        sale_channel_id,
        product_id,
        days_of_week,
        time_slots,
        date_from,
        date_to,
        pricing_rule_id,
      } = req.body;
      const scheduleData: CreateSchedulePayload = {
        business_unit_id: Number(business_unit_id),
        sale_channel_id: Number(sale_channel_id),
        product_id: Number(product_id),
        days_of_week,
        time_slots: time_slots.map((ts: any) => Number(ts)),
        date_from: String(date_from),
        date_to: String(date_to),
        pricing_rule_id: pricing_rule_id ? Number(pricing_rule_id) : undefined,
      };
      const result = await schedulerService.createSchedule(scheduleData);
      res.created(result, 'Schedules created successfully');
    } catch (error) {
      console.log('createSchedule error:', error);
      res.fail((error as Error).message || 'Internal server error');
    }
  }

  async createScheduleWithConfigurations(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      const { business_unit_id, sale_channel_id, product_id, configurations } = req.body;
      const scheduleData: CreateSchedulePayloadWithConfigurations = {
        business_unit_id: Number(business_unit_id),
        sale_channel_id: Number(sale_channel_id),
        product_id: Number(product_id),
        configurations: configurations.map((config: any) => ({
          date_from: String(config.date_from),
          date_to: String(config.date_to),
          config: config.config.map((cfg: any) => ({
            day_of_week: String(cfg.day_of_week),
            time_slot_id: Number(cfg.time_slot_id),
            price_card_id: Number(cfg.price_card_id),
          })),
        })),
      };
      const result = await schedulerService.createScheduleWithConfigurations(scheduleData);
      res.created(result, 'Schedules created successfully');
    } catch (error) {
      console.log('createScheduleWithConfigurations error:', error);
      res.fail((error as Error).message || 'Internal server error');
    }
  }

  async buildDateRangeConfigurations(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      const {
        business_unit_id,
        sale_channel_id,
        product_id,
        selected_product_timeslot_ids,
        selected_days_of_week,
        config_from_date,
        config_to_date,
        default_price_card_id,
      } = req.body;
      const scheduleData: BuildDateRangeConfigurationsPayload = {
        business_unit_id: Number(business_unit_id),
        sale_channel_id: Number(sale_channel_id),
        product_id: Number(product_id),
        selected_product_timeslot_ids: selected_product_timeslot_ids.map((ts: any) => Number(ts)),
        selected_days_of_week: selected_days_of_week.map((day: any) => String(day)),
        config_from_date: String(config_from_date),
        config_to_date: String(config_to_date),
        default_price_card_id: Number(default_price_card_id),
      };
      const result = await schedulerService.buildDateRangeConfigurations(scheduleData);
      res.success(result, 'Date range configurations built successfully');
    } catch (error) {
      console.log('buildDateRangeConfigurations error:', error);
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
        Number(productId),
        Number(sale_channel_id),
        date ? String(date) : undefined,
        time_slot_id ? Number(time_slot_id) : undefined,
      );
      res.success(result, 'Product price card fetched successfully');
    } catch (error) {
      console.log('getProductPriceCard error:', error);
      res.fail((error as Error).message || 'Internal server error');
    }
  }

  async getSchedulePriceCard(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      const { scheduleId } = req.params;

      if (!scheduleId) {
        res.fail('scheduleId is required');
        return;
      }

      const result = await schedulerService.getSchedulePriceCard(Number(scheduleId));
      res.success(result, 'Schedule price card fetched successfully');
    } catch (error) {
      console.log('getSchedulePriceCard error:', error);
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
        Number(productId),
        Number(sale_channel_id),
        Number(price_card_id),
        Number(time_slot_id),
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
      const { business_unit_id, date, sale_channel_id } = req.query;
      const query: GetSchedulesGridQuery = {
        business_unit_id: Number(business_unit_id),
        date: String(date),
        sale_channel_id: sale_channel_id ? Number(sale_channel_id) : undefined,
      };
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

      if (!business_unit_id) {
        res.fail('business_unit_id is required');
        return;
      }

      const dates = await schedulerService.getScheduleDates(Number(business_unit_id));
      res.success({ dates }, 'Schedule dates fetched successfully');
    } catch (error) {
      console.log('getScheduleDates error:', error);
      res.fail((error as Error).message || 'Internal server error');
    }
  }

  async updateScheduleStatus(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      const { scheduleId } = req.params;
      const {
        is_active,
        update_all_for_combination,
        business_unit_id,
        sale_channel_id,
        product_id,
        days_of_week,
        time_slot_id,
        price_card_id,
        excluded_schedule_ids,
      } = req.body;

      if (typeof is_active !== 'boolean') {
        res.fail('is_active must be a boolean');
        return;
      }

      const options = update_all_for_combination
        ? {
            updateAllForCombination: true,
            businessUnitId: business_unit_id ? Number(business_unit_id) : undefined,
            saleChannelId:
              sale_channel_id !== undefined
                ? sale_channel_id
                  ? Number(sale_channel_id)
                  : null
                : undefined,
            productId: product_id ? Number(product_id) : undefined,
            daysOfWeek: days_of_week ? String(days_of_week) : undefined,
            timeSlotId: time_slot_id ? Number(time_slot_id) : undefined,
            priceCardId:
              price_card_id !== undefined
                ? price_card_id
                  ? Number(price_card_id)
                  : null
                : undefined,
            excludedScheduleIds: excluded_schedule_ids
              ? Array.isArray(excluded_schedule_ids)
                ? excluded_schedule_ids.map((id: any) => Number(id))
                : []
              : undefined,
          }
        : undefined;

      const result = await schedulerService.updateScheduleStatus(
        Number(scheduleId),
        is_active,
        options,
      );
      res.success(
        result,
        update_all_for_combination
          ? 'Schedule statuses updated successfully'
          : 'Schedule status updated successfully',
      );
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

      const result = await schedulerService.getScheduleDateRange(Number(scheduleId));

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

  async updateSchedulePriceCard(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      const { scheduleId } = req.params;
      
      // Log the entire request body first
      console.log('[updateSchedulePriceCard] Full request body:', JSON.stringify(req.body, null, 2));
      
      const {
        price_card_id,
        update_all_for_combination,
        business_unit_id,
        sale_channel_id,
        product_id,
        days_of_week,
        time_slot_id,
        date,
        excluded_schedule_ids,
      } = req.body;

      console.log('[updateSchedulePriceCard] Extracted excluded_schedule_ids:', excluded_schedule_ids);
      console.log('[updateSchedulePriceCard] Type of excluded_schedule_ids:', typeof excluded_schedule_ids);
      console.log('[updateSchedulePriceCard] Is array?', Array.isArray(excluded_schedule_ids));

      if (!price_card_id) {
        res.fail('price_card_id is required');
        return;
      }

      const options = update_all_for_combination
        ? {
            updateAllForCombination: true,
            businessUnitId: business_unit_id ? Number(business_unit_id) : undefined,
            saleChannelId:
              sale_channel_id !== undefined
                ? sale_channel_id
                  ? Number(sale_channel_id)
                  : null
                : undefined,
            productId: product_id ? Number(product_id) : undefined,
            daysOfWeek: days_of_week ? String(days_of_week) : undefined,
            timeSlotId: time_slot_id ? Number(time_slot_id) : undefined,
            date: date ? String(date) : undefined,
            excludedScheduleIds: excluded_schedule_ids
              ? Array.isArray(excluded_schedule_ids)
                ? excluded_schedule_ids.map((id: any) => Number(id))
                : []
              : undefined,
          }
        : undefined;

      console.log('[updateSchedulePriceCard] Request body excluded_schedule_ids:', excluded_schedule_ids);
      console.log('[updateSchedulePriceCard] Options excludedScheduleIds:', options?.excludedScheduleIds);
      console.log('[updateSchedulePriceCard] Full Options:', JSON.stringify(options, null, 2));

      const result = await schedulerService.updateSchedulePriceCard(
        Number(scheduleId),
        Number(price_card_id),
        options,
      );
      res.success(
        result,
        update_all_for_combination
          ? 'Schedule price cards updated successfully'
          : 'Schedule price card updated successfully',
      );
    } catch (error) {
      console.log('updateSchedulePriceCard error:', error);
      res.fail((error as Error).message || 'Internal server error');
    }
  }
}
