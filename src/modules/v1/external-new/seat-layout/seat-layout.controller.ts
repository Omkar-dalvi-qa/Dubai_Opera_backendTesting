import { NextFunction, Response } from 'express';
import moment from 'moment';
import { SeatLayoutService } from './seat-layout.service';
import { ExternalRequest } from '@/middleware/externalAuth';
import { prisma } from '@/config/prisma';
import { SeatLayoutService as DashboardSeatLayoutService } from '@/modules/v1/dashboard/seat-layout/seat-layout.service';
import { BusinessUnitSettingService } from '@/modules/v1/dashboard/business-unit/business-unit-setting.service';
import { logger } from '@/config/logger';
import { capturePosthogException } from '@/services/posthog-logs.service';

const seatLayoutService = new SeatLayoutService();
const dashboardSeatLayoutService = new DashboardSeatLayoutService();
const businessUnitSettingService = new BusinessUnitSettingService();

type SeatLayoutLogContext = {
  operation: string;
  distributorId?: number;
  scheduleId?: number;
  eventConfigId?: number;
  layoutChartId?: string;
  businessUnitId?: number;
};

function seatCountFromLayoutData(data: unknown): number | undefined {
  if (!data || typeof data !== 'object') return undefined;
  const seats = (data as { seats?: unknown }).seats;
  return Array.isArray(seats) ? seats.length : undefined;
}

function logSeatLayoutFetched(ctx: SeatLayoutLogContext, resultCount?: number): void {
  logger.info(
    {
      type: 'external_seat_layout_fetched',
      module: 'external',
      operation: ctx.operation,
      distributorId: ctx.distributorId,
      ...(ctx.scheduleId != null ? { scheduleId: ctx.scheduleId } : {}),
      ...(ctx.eventConfigId != null ? { eventConfigId: ctx.eventConfigId } : {}),
      ...(ctx.layoutChartId ? { layoutChartId: ctx.layoutChartId } : {}),
      ...(ctx.businessUnitId != null ? { businessUnitId: ctx.businessUnitId } : {}),
      ...(resultCount != null ? { resultCount } : {}),
    },
    'External seat layout fetched',
  );
}

function logSeatLayoutFailed(ctx: SeatLayoutLogContext, error: unknown): void {
  logger.error(
    {
      type: 'external_seat_layout_failed',
      module: 'external',
      operation: ctx.operation,
      distributorId: ctx.distributorId,
      ...(ctx.scheduleId != null ? { scheduleId: ctx.scheduleId } : {}),
      ...(ctx.eventConfigId != null ? { eventConfigId: ctx.eventConfigId } : {}),
      ...(ctx.layoutChartId ? { layoutChartId: ctx.layoutChartId } : {}),
      ...(ctx.businessUnitId != null ? { businessUnitId: ctx.businessUnitId } : {}),
      err: error,
    },
    'External seat layout failed',
  );
  void capturePosthogException(error, {
    module: 'external',
    source: 'seat-layout.controller',
    operation: ctx.operation,
    distributorId: ctx.distributorId,
    ...(ctx.scheduleId != null ? { scheduleId: ctx.scheduleId } : {}),
    ...(ctx.eventConfigId != null ? { eventConfigId: ctx.eventConfigId } : {}),
    ...(ctx.layoutChartId ? { layoutChartId: ctx.layoutChartId } : {}),
    ...(ctx.businessUnitId != null ? { businessUnitId: ctx.businessUnitId } : {}),
  });
}

export class SeatLayoutController {
  async getSeatLayoutPublic(
    req: ExternalRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> {
    const p = req.params as { layout_chart_id?: string; event_config_id?: string };
    const layoutChartId = String(p.layout_chart_id ?? '').trim();
    const eventConfigId = Number(p.event_config_id);
    const ctx: SeatLayoutLogContext = {
      operation: 'getSeatLayoutPublic',
      distributorId: req.distributor?.id,
      layoutChartId: layoutChartId || undefined,
      eventConfigId: Number.isFinite(eventConfigId) ? eventConfigId : undefined,
    };

    try {
      if (!req.distributor) {
        throw new Error('The distributor is not authenticated1');
      }
      const q = req.query as { currency_code?: string };
      const currencyCode =
        q.currency_code != null && String(q.currency_code).trim() !== ''
          ? String(q.currency_code).trim()
          : null;

      const data = await dashboardSeatLayoutService.getSeatLayoutPublic(
        layoutChartId,
        eventConfigId,
        req.distributor.sale_channel.id ?? null,
        req.distributor.id ?? null,
        currencyCode,
      );
      logSeatLayoutFetched(ctx, seatCountFromLayoutData(data));
      res.success(data, 'Seat layout fetched successfully');
    } catch (error) {
      logSeatLayoutFailed(ctx, error);
      next(error);
    }
  }

  async getSeatLayoutBySchedule(
    req: ExternalRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> {
    const p = req.params as { schedule_id?: string };
    const scheduleId = Number(p.schedule_id);
    const ctx: SeatLayoutLogContext = {
      operation: 'getSeatLayoutBySchedule',
      distributorId: req.distributor?.id,
      scheduleId: Number.isFinite(scheduleId) ? scheduleId : undefined,
    };

    try {
      if (!req.distributor) {
        throw new Error('The distributor is not authenticated');
      }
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
        where: {
          schedule_id: scheduleId,
          is_deleted: false,
          is_active: true,
        },
        select: {
          id: true,
          is_seat_booking_enabled: true,
          layout: {
            select: {
              chart_id: true,
            },
          },
        },
      });

      if (!eventConfig) {
        throw new Error('Schedule no found');
      }

      if (!eventConfig.is_seat_booking_enabled) {
        throw new Error('No seat layout available for this schedule');
      }

      const layoutChartId = String(eventConfig.layout?.chart_id ?? '').trim();
      const eventConfigId = eventConfig.id;
      ctx.layoutChartId = layoutChartId || undefined;
      ctx.eventConfigId = eventConfigId;

      const data = await dashboardSeatLayoutService.getSeatLayoutPublic(
        layoutChartId,
        eventConfigId,
        req.distributor.sale_channel.id ?? null,
        req.distributor.id ?? null,
        currencyCode,
      );

      logSeatLayoutFetched(ctx, seatCountFromLayoutData(data));
      res.success(data, 'Seat layout fetched successfully');
    } catch (error) {
      logSeatLayoutFailed(ctx, error);
      next(error);
    }
  }

  async getSeatLayoutByScheduleNew(
    req: ExternalRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> {
    const scheduleId = Number((req.params as { schedule_id?: string }).schedule_id);
    const ctx: SeatLayoutLogContext = {
      operation: 'getSeatLayoutByScheduleNew',
      distributorId: req.distributor?.id,
      scheduleId: Number.isFinite(scheduleId) ? scheduleId : undefined,
    };

    try {
      if (!req.distributor) {
        throw new Error('The distributor is not authenticated');
      }
      const data = await seatLayoutService.getSeatLayoutPublicNew(req, scheduleId);
      logSeatLayoutFetched(ctx, seatCountFromLayoutData(data));
      res.success(data, 'Seat layout fetched successfully');
    } catch (error) {
      logSeatLayoutFailed(ctx, error);
      next(error);
    }
  }

  async getSeatLayoutBasic(
    req: ExternalRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> {
    const scheduleId = Number((req.params as { schedule_id?: string }).schedule_id);
    const ctx: SeatLayoutLogContext = {
      operation: 'getSeatLayoutBasic',
      distributorId: req.distributor?.id,
      scheduleId: Number.isFinite(scheduleId) ? scheduleId : undefined,
    };

    try {
      if (!req.distributor) {
        throw new Error('The distributor is not authenticated');
      }
      const data = await seatLayoutService.getSeatLayoutBasic(req, scheduleId);
      logSeatLayoutFetched(ctx, seatCountFromLayoutData(data));
      res.success(data, 'Seat layout fetched successfully');
    } catch (error) {
      logSeatLayoutFailed(ctx, error);
      next(error);
    }
  }

  async getSeatLayoutByScheduleNewByScheduleId(
    req: ExternalRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> {
    const scheduleId = Number((req.params as { schedule_id?: string }).schedule_id);
    const ctx: SeatLayoutLogContext = {
      operation: 'getSeatLayoutByScheduleNewByScheduleId',
      distributorId: req.distributor?.id,
      scheduleId: Number.isFinite(scheduleId) ? scheduleId : undefined,
    };

    try {
      if (!req.distributor) {
        throw new Error('The distributor is not authenticated');
      }
      const data = await seatLayoutService.getSeatLayoutPublicNewByScheduleId(req, scheduleId);
      logSeatLayoutFetched(ctx, seatCountFromLayoutData(data));
      res.success(data, 'Seat layout fetched successfully');
    } catch (error) {
      logSeatLayoutFailed(ctx, error);
      next(error);
    }
  }

  async getSeatLayoutSocketPolicy(
    req: ExternalRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> {
    const businessUnitId = Number((req.params as { business_unit_id?: string }).business_unit_id);
    const ctx: SeatLayoutLogContext = {
      operation: 'getSeatLayoutSocketPolicy',
      distributorId: req.distributor?.id,
      businessUnitId: Number.isFinite(businessUnitId) ? businessUnitId : undefined,
    };

    try {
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
      logSeatLayoutFetched(ctx, 1);
      res.success({ seat_layout_socket_enabled }, 'Seat layout socket policy loaded');
    } catch (error) {
      logSeatLayoutFailed(ctx, error);
      next(error);
    }
  }

  async getSeatPrice(req: ExternalRequest, res: Response, next: NextFunction): Promise<void> {
    const ctx: SeatLayoutLogContext = {
      operation: 'getSeatPrice',
      distributorId: req.distributor?.id,
    };

    try {
      const data = await seatLayoutService.getSeatPrice(req);
      logSeatLayoutFetched(ctx, Array.isArray(data) ? data.length : undefined);
      res.success(data, 'Seat price fetched successfully');
    } catch (error) {
      logSeatLayoutFailed(ctx, error);
      next(error);
    }
  }
}
