import { NextFunction, Response } from 'express';
import moment from 'moment';
import { SeatLayoutService } from './seat-layout.service';
import { ExternalRequest } from '@/middleware/externalAuth';
import { prisma } from '@/config/prisma';
import { SeatLayoutService as DashboardSeatLayoutService } from '@/modules/v1/dashboard/seat-layout/seat-layout.service';
import { BusinessUnitSettingService } from '@/modules/v1/dashboard/business-unit/business-unit-setting.service';

const seatLayoutService = new SeatLayoutService();
const dashboardSeatLayoutService = new DashboardSeatLayoutService();
const businessUnitSettingService = new BusinessUnitSettingService();

export class SeatLayoutController {
  async getSeatLayoutPublic(
    req: ExternalRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> {
    try {
      if (!req.distributor) {
        throw new Error('The distributor is not authenticated1');
      }
      const p = req.params as { layout_chart_id?: string; event_config_id?: string };
      const layoutChartId = String(p.layout_chart_id ?? '').trim();
      const eventConfigId = Number(p.event_config_id);
      const q = req.query as { currency_code?: string };
      const currencyCode =
        q.currency_code != null && String(q.currency_code).trim() !== ''
          ? String(q.currency_code).trim()
          : null;

      // const saleChannel = await prisma.sale_channel.findFirst({
      //   where: {
      //     is_deleted: false,
      //     is_active: true,
      //     code: 'THIRD_PARTY',
      //   },
      //   select: {
      //     id: true,
      //   },
      // });

      const data = await dashboardSeatLayoutService.getSeatLayoutPublic(
        layoutChartId,
        eventConfigId,
        // saleChannel?.id ?? null,
        req.distributor.sale_channel.id ?? null,
        req.distributor.id ?? null,
        currencyCode,
      );
      res.success(data, 'Seat layout fetched successfully');
    } catch (error) {
      next(error);
    }
  }

  async getSeatLayoutBySchedule(
    req: ExternalRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> {
    try {
      console.log('getSeatLayoutBySchedule===>', req.distributor);
      if (!req.distributor) {
        throw new Error('The distributor is not authenticated');
      }
      const p = req.params as { schedule_id?: string };
      const scheduleId = Number(p.schedule_id);
      // const layoutChartId = String(p.layout_chart_id ?? '').trim();
      // const eventConfigId = Number(p.event_config_id);
      const q = req.query as { currency_code?: string };
      const currencyCode =
        q.currency_code != null && String(q.currency_code).trim() !== ''
          ? String(q.currency_code).trim()
          : null;

      const schedule = await prisma.schedule.findFirst({
        where: {
          id: scheduleId,
          is_deleted: false,
          is_active: true,
        },
        select: { id: true, start_datetime: true },
      });
      if (!schedule) {
        throw new Error('Schedule not found');
      }

      // Apply distributor's allowed_days_of_week (set on req in verifyExternalAccessKey).
      // Empty list = no day-of-week restriction.
      const allowedDaysSet = new Set(
        (req.distributor.allowed_days_of_week ?? []).map(d => String(d).trim().toUpperCase()),
      );
      if (allowedDaysSet.size > 0) {
        if (!schedule.start_datetime) {
          throw new Error('Schedule is not available for this distributor today');
        }
        const day = moment(schedule.start_datetime).format('ddd').toUpperCase();
        if (!allowedDaysSet.has(day)) {
          throw new Error('Schedule is not available for this distributor today');
        }
      }

      const eventConfig = await prisma.event_config.findFirst({
        where:{
          schedule_id: scheduleId,
          is_deleted: false,
          is_active: true,
        },
        select:{
          id:true,
          is_seat_booking_enabled: true,
          layout: {
            select: {
              chart_id: true,
            },
          },
        }
      })

      if (!eventConfig) {
        throw new Error('Schedule no found');
      }

      if (!eventConfig.is_seat_booking_enabled) {
        throw new Error('No seat layout available for this schedule');
      }

      const layoutChartId = String(eventConfig.layout?.chart_id ?? '').trim();
      const eventConfigId = eventConfig.id;
      

      const data = await dashboardSeatLayoutService.getSeatLayoutPublic(
        layoutChartId,
        eventConfigId,
        req.distributor.sale_channel.id ?? null,
        req.distributor.id ?? null,
        currencyCode,
      );

      // const data = await seatLayoutService.getSeatLayoutPublic(
      //   layoutChartId,
      //   eventConfigId,
      //   req.distributor.sale_channel.id ?? null,
      //   req.distributor.id ?? null,
      //   currencyCode,
      // );

      // const { screenDetails, ...newData } = data;

      res.success(data, 'Seat layout fetched successfully');
    } catch (error) {
      next(error);
    }
  }

  async getSeatLayoutByScheduleNew(
    req: ExternalRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> {
    try {
      console.log('getSeatLayoutBySchedule===>', req.distributor);
      if (!req.distributor) {
        throw new Error('The distributor is not authenticated');
      }
      const p = req.params as { schedule_id?: string };
      const scheduleId = Number(p.schedule_id);
      // const layoutChartId = String(p.layout_chart_id ?? '').trim();
      // const eventConfigId = Number(p.event_config_id);
      // const q = req.query as { currency_code?: string };
      // const currencyCode =
      //   q.currency_code != null && String(q.currency_code).trim() !== ''
      //     ? String(q.currency_code).trim()
      //     : null;

      const schedule = await prisma.schedule.findFirst({
        where: {
          id: scheduleId,
          is_deleted: false,
          is_active: true,
        },
        select: { id: true, start_datetime: true },
      });
      if (!schedule) {
        throw new Error('Schedule not found');
      }

      // Apply distributor's allowed_days_of_week (set on req in verifyExternalAccessKey).
      // Empty list = no day-of-week restriction.
      const allowedDaysSet = new Set(
        (req.distributor.allowed_days_of_week ?? []).map(d => String(d).trim().toUpperCase()),
      );
      if (allowedDaysSet.size > 0) {
        if (!schedule.start_datetime) {
          throw new Error('Schedule is not available for this distributor today');
        }
        const day = moment(schedule.start_datetime).format('ddd').toUpperCase();
        if (!allowedDaysSet.has(day)) {
          throw new Error('Schedule is not available for this distributor today');
        }
      }

      const eventConfig = await prisma.event_config.findFirst({
        where:{
          schedule_id: scheduleId,
          is_deleted: false,
          is_active: true,
        },
        select:{
          id:true,
          is_seat_booking_enabled: true,
          layout: {
            select: {
              chart_id: true,
            },
          },
        }
      })

      if (!eventConfig) {
        throw new Error('Schedule no found');
      }

      if (!eventConfig.is_seat_booking_enabled) {
        throw new Error('No seat layout available for this schedule');
      }

      // const layoutChartId = String(eventConfig.layout?.chart_id ?? '').trim();
      // const eventConfigId = eventConfig.id;
      

      // const data = await dashboardSeatLayoutService.getSeatLayoutPublic(
      //   layoutChartId,
      //   eventConfigId,
      //   req.distributor.sale_channel.id ?? null,
      //   req.distributor.id ?? null,
      //   currencyCode,
      // );

      const data = await seatLayoutService.getSeatLayoutPublicNew(
        // layoutChartId,
        // eventConfigId,
        // req.distributor.sale_channel.id ?? null,
        // req.distributor.id ?? null,
        // currencyCode,
        req,
        scheduleId,
      );

      // const { screenDetails, ...newData } = data;

      res.success(data, 'Seat layout fetched successfully');
    } catch (error) {
      next(error);
    }
  }

  async getSeatLayoutSocketPolicy(
    req: ExternalRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> {
    try {
      const businessUnitId = Number((req.params as { business_unit_id?: string }).business_unit_id);
      const q = req.query as { sale_channel_id?: string };
      const saleChannelId =
        q.sale_channel_id != null && String(q.sale_channel_id).trim() !== ''
          ? Number(q.sale_channel_id)
          : null;
      const seat_layout_socket_enabled =
        await businessUnitSettingService.isSeatLayoutSocketEnabledForSaleChannel(
          businessUnitId,
          saleChannelId,
        );
      res.success({ seat_layout_socket_enabled }, 'Seat layout socket policy loaded');
    } catch (error) {
      next(error);
    }
  }

  async getSeatPrice(req: ExternalRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const data = await seatLayoutService.getSeatPrice(req);
      res.success(data, 'Seat price fetched successfully');
    } catch (error) {
      next(error);
    }
  }
}
