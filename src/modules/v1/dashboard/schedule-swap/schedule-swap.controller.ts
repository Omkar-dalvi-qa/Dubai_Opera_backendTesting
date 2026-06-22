import { Request, Response, NextFunction } from 'express';
import { checkScheduleSwap, performScheduleSwap } from './schedule-swap.service';

function parseBody(req: Request): { scheduleId: number; newStart: string; newEnd: string } {
  const scheduleId = Number(req.body.scheduleId ?? req.body.schedule_id ?? 0);
  const newStart = String(req.body.newStart ?? req.body.new_start ?? '');
  const newEnd = String(req.body.newEnd ?? req.body.new_end ?? '');
  return { scheduleId, newStart, newEnd };
}

export class ScheduleSwapController {
  async check(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { scheduleId, newStart, newEnd } = parseBody(req);
      if (!scheduleId || !newStart || !newEnd) {
        res.fail('scheduleId, newStart and newEnd are required', 400);
        return;
      }
      const result = await checkScheduleSwap({ scheduleId, newStart, newEnd });
      res.success(result, 'Swap check complete');
    } catch (error) {
      next(error);
    }
  }

  async swap(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { scheduleId, newStart, newEnd } = parseBody(req);
      if (!scheduleId || !newStart || !newEnd) {
        res.fail('scheduleId, newStart and newEnd are required', 400);
        return;
      }
      const sendEmail = req.body.sendEmail === true || req.body.sendEmail === 'true';
      const performedBy = (req as any).user?.id ?? null;
      const result = await performScheduleSwap({
        scheduleId,
        newStart,
        newEnd,
        sendEmail,
        performedBy,
      });
      res.success(result, 'Schedule swapped');
    } catch (error) {
      next(error);
    }
  }
}
