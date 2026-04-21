import { Request, Response, NextFunction } from 'express';
import { EventSeatsService } from './event-seats.service';

const service = new EventSeatsService();

export class EventSeatsController {
  /** GET /dashboard/seats/summary?eventId= */
  async summary(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const q = req.query as Record<string, string>;
      const eventId = Number(q['eventId']);
      const data = await service.summary(eventId);
      res.success(data, 'Seat summary loaded');
    } catch (error) {
      next(error);
    }
  }

  /**
   * GET /dashboard/seats?eventId=&rowStart=&rowEnd=&colStart=&colEnd=
   */
  async listByViewport(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const q = req.query as Record<string, string>;
      const eventId = Number(q['eventId']);
      const rowStart = Number(q['rowStart']);
      const rowEnd = Number(q['rowEnd']);
      const colStart = Number(q['colStart']);
      const colEnd = Number(q['colEnd']);

      const data = await service.listByViewport({
        eventId,
        rowStart,
        rowEnd,
        colStart,
        colEnd,
      });

      res.success(data, 'Seats fetched successfully');
    } catch (error) {
      next(error);
    }
  }

  /** GET /dashboard/seats/world-viewport?eventId=&minX=&maxX=&minY=&maxY= */
  async listByWorldViewport(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const q = req.query as Record<string, string>;
      const eventId = Number(q['eventId']);
      const minX = Number(q['minX']);
      const maxX = Number(q['maxX']);
      const minY = Number(q['minY']);
      const maxY = Number(q['maxY']);
      const data = await service.listByWorldViewport({ eventId, minX, maxX, minY, maxY });
      res.success(data, 'Seats fetched successfully');
    } catch (error) {
      next(error);
    }
  }

  /**
   * POST /dashboard/seats/sync-from-layout
   * Body: { eventId, layoutId, mode?: 'replace_all' | 'insert_only' }
   */
  async syncFromLayout(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const body = req.body as {
        eventId: number;
        layoutId: number;
        mode?: 'replace_all' | 'insert_only';
      };
      const data = await service.syncFromScreenLayout({
        eventId: body.eventId,
        layoutId: body.layoutId,
        mode: body.mode ?? 'insert_only',
      });
      res.success(data, 'Seat grid synced from screen layout');
    } catch (error) {
      next(error);
    }
  }

  /** POST /dashboard/seats/sync-world-from-layout */
  async syncWorldPositionsFromLayout(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const body = req.body as { eventId: number; layoutId: number };
      const data = await service.syncWorldPositionsFromLayout({
        eventId: body.eventId,
        layoutId: body.layoutId,
      });
      res.success(data, 'World positions updated from layout');
    } catch (error) {
      next(error);
    }
  }
}
