import { NextFunction, Request, Response } from 'express';
import { BookingService } from './booking.service';

const bookingService = new BookingService();

export class BookingController {
  async getHealth(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const data = await bookingService.getHealth();
      res.success(data, 'Booking external module is healthy');
    } catch (error) {
      next(error);
    }
  }
}
