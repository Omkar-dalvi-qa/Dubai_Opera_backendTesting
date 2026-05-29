import { NextFunction,  Response } from 'express';
import { ScannerService } from './scanner.service';
import { AuthenticatedRequest } from '@/middleware/authmiddleware';

const scannerService = new ScannerService();
export class ScannerController {
  async getBookingDetails(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const { transaction_id } = req.params as { transaction_id: string };
      const data = await scannerService.getBookingDetails(req, Number(transaction_id));
      res.success(data, 'Booking details fetched successfully');
    } catch (error) {
      next(error);
    }
  }
  async redeemBookings(
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> {
    try {
      const data = await scannerService.redeemBookings(req);
      res.success(data, 'Bookings redeemed successfully');
    } catch (error) {
      next(error);
    }
  }
}
