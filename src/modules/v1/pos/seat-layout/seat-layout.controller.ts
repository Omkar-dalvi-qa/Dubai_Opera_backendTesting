import { Response, NextFunction } from 'express';
import { SeatLayoutService as DashboardSeatLayoutService } from '../../dashboard/seat-layout/seat-layout.service';
import { SeatLayoutService as PosSeatLayoutService } from './seat-layout.service';
import { prisma } from '@/config/prisma';
import { AuthenticatedRequest } from '@/middleware/authmiddleware';

const seatLayoutService = new DashboardSeatLayoutService();
const posSeatLayoutService = new PosSeatLayoutService();

export class SeatLayoutController {
  async getSeatLayoutPublic(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const p = (req as any).params as { layout_chart_id?: string; event_config_id?: string };
      const layoutChartId = String(p.layout_chart_id ?? '').trim();
      const eventConfigId = Number(p.event_config_id);
      const q = (req as any).query as { currency_code?: string };
      const currencyCode =
        q.currency_code != null && String(q.currency_code).trim() !== ''
          ? String(q.currency_code).trim()
          : null;

      const saleChannel = await prisma.sale_channel.findFirst({
        where: {
          is_deleted: false,
          is_active: true,
          code: 'POS',
        },
        select: {
          id: true,
        },
      });

      const data = await seatLayoutService.getSeatLayoutPublic(
        layoutChartId,
        eventConfigId,
        saleChannel?.id ?? null,
        null,
        currencyCode,
      );
      res.success(data, 'Seat layout fetched successfully');
    } catch (error) {
      next(error);
    }
  }

  async getSeatLayoutByScheduleNew(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      // console.log('getSeatLayoutBySchedule===>', req.distributor);
      // if (!req.distributor) {
      //   throw new Error('The distributor is not authenticated');
      // }
      const p = (req as any).params as { schedule_id?: string };
      const scheduleId = Number(p.schedule_id);
      const data = await posSeatLayoutService.getSeatLayoutPublicNew(req, scheduleId);

      res.success(data, 'Seat layout fetched successfully');
    } catch (error) {
      next(error);
    }
  }
}
