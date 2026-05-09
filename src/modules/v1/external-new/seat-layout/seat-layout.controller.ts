import { NextFunction, Request, Response } from 'express';
import { SeatLayoutService } from './seat-layout.service';

const seatLayoutService = new SeatLayoutService();

export class SeatLayoutController {
  async getHealth(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const data = await seatLayoutService.getHealth();
      res.success(data, 'Seat layout external module is healthy');
    } catch (error) {
      next(error);
    }
  }
}
