import { NextFunction,  Response } from 'express';
import { ScannerService } from './scanner.service';
import { AuthenticatedRequest } from '@/middleware/authmiddleware';

const scannerService = new ScannerService();
export class ScannerController {
  async getBookingDetails(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const { order_number } = req.params as { order_number: string };
      const data = await scannerService.getBookingDetails(req, order_number);
      res.success(data, 'Booking details fetched successfully');
    } catch (error) {
      next(error);
    }
  }
  async getBookingDetailsWithAddon(
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> {
    try {
      const { order_number, addon_id } = req.params as {
        order_number: string;
        addon_id: string;
      };
      const data = await scannerService.getBookingDetailsWithAddon(
        req,
        order_number,
        Number(addon_id),
      );
      res.success(data, 'Addon booking details fetched successfully');
    } catch (error) {
      next(error);
    }
  }

  async redeemAddon(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const data = await scannerService.redeemAddon(req);
      res.success(data, 'Addon redeemed successfully');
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
