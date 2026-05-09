import { NextFunction, Response } from 'express';
import type { ExternalRequest } from '@/middleware/externalAuth';
import { BookingService } from './booking.service';

const bookingService = new BookingService();

export class BookingController {
  async getHealth(_req: ExternalRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const data = await bookingService.getHealth();
      res.success(data, 'Booking external module is healthy');
    } catch (error) {
      next(error);
    }
  }

  async reserve(req: ExternalRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const data = await bookingService.reserve(req);
      res.success(data, 'Reserve completed');
    } catch (error) {
      next(error);
    }
  }

  async checkout(req: ExternalRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const data = await bookingService.checkout(req);
      res.success(data, 'Checkout completed');
    } catch (error) {
      next(error);
    }
  }

  async getBookingDetailsByTransactionId(
    req: ExternalRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> {
    try {
      const { transaction_id } = req.params as { transaction_id: string };
      const transactionId = Number(transaction_id);
      const data = await bookingService.getBookingDetailsByTransactionId(req, transactionId);
      res.success(data, 'Booking details fetched successfully');
    } catch (error) {
      next(error);
    }
  }

  async redeemBookings(req: ExternalRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const data = await bookingService.redeemBookings(req);
      res.success(data, 'Bookings redeemed successfully');
    } catch (error) {
      next(error);
    }
  }
}
