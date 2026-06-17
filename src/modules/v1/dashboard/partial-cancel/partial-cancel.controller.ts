import { NextFunction, Response } from 'express';
import { AuthenticatedRequest } from '@/middleware/authmiddleware';
import { BookingService } from '@/modules/v1/pos/booking/booking.service';
import type { PartialCancelBody } from './partial-cancel.types';

const bookingService = new BookingService();

export class PartialCancelController {
  async getBookingDetails(
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> {
    try {
      const { order_number } = req.params;
      const transaction = await bookingService.getBookingDetails(String(order_number));
      res.success(transaction, 'Transaction details fetched successfully');
    } catch (error) {
      next(error);
    }
  }

  async previewPartialCancelEventSeats(
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> {
    try {
      const { order_number } = req.params;
      const body = req.body as PartialCancelBody;
      const result = await bookingService.previewPartialCancelEventSeats(
        req.user,
        String(order_number),
        body,
      );
      res.success(result, 'Partial cancel preview');
    } catch (error) {
      next(error);
    }
  }

  async partialCancelEventSeats(
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> {
    try {
      const { order_number } = req.params;
      const body = req.body as PartialCancelBody;
      const result = await bookingService.partialCancelEventSeats(
        req.user,
        String(order_number),
        body,
        { requireSupervisorAuth: false },
      );
      res.success(result, 'Partial cancellation applied');
    } catch (error) {
      next(error);
    }
  }
}
