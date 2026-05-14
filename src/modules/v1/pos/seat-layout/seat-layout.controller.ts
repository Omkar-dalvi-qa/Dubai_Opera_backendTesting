import { Response, NextFunction } from 'express';
import { SeatLayoutService } from '../../dashboard/seat-layout/seat-layout.service';
import { prisma } from '@/config/prisma';

const seatLayoutService = new SeatLayoutService();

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
}
