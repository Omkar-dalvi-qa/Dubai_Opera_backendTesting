import { NextFunction, Response } from 'express';
import { ScannerService } from './scanner.service';
import { AuthenticatedRequest } from '@/middleware/authmiddleware';
import { parseBarcodeWithAddon } from './scanner.validators';
import { AppError } from '@/middleware/errorHandler';

const scannerService = new ScannerService();
export class ScannerController {
  async getBookingDetails(
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> {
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
      const { barcode } = req.params as { barcode: string };
      const parsed = parseBarcodeWithAddon(barcode);
      if (!parsed) {
        throw new AppError(
          'Barcode must be order number UUID with addon id suffix (e.g. 550e8400-e29b-41d4-a716-446655440000-1)',
          400,
        );
      }

      const data = await scannerService.getBookingDetailsWithAddon(
        req,
        parsed.barcode,
        parsed.addonId,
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
      const message =
        data.type === 'ticket' ? 'Ticket redeemed successfully' : 'Addon redeemed successfully';
      res.success(data, message);
    } catch (error) {
      next(error);
    }
  }
}
