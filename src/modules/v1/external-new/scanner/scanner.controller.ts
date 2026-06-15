import { NextFunction,  Response } from 'express';
import { ScannerService } from './scanner.service';
import { AuthenticatedRequest } from '@/middleware/authmiddleware';
import { parseOrderNumberWithAddon } from './scanner.validators';
import { AppError } from '@/middleware/errorHandler';

const scannerService = new ScannerService();
export class ScannerController {
  async getBookingDetails(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const { barcode } = req.params as { barcode: string };
      const data = await scannerService.getBookingDetails(req, barcode);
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
      const { barcode, addon_id } = req.params as {
        barcode: string;
        addon_id: string;
      };
      const data = await scannerService.getBookingDetailsWithAddon(
        req,
        barcode,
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
