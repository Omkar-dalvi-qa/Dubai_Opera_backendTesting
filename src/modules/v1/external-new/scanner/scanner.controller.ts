import { NextFunction, Response } from 'express';
import { ScannerService } from './scanner.service';
import { ScannerAddonRedeemError, ScannerTicketRedeemError } from './scanner.types';
import { AuthenticatedRequest } from '@/middleware/authmiddleware';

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
      const data = await scannerService.getBookingDetailsWithAddon(req, barcode);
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
      if (error instanceof ScannerAddonRedeemError) {
        res.fail(error.message, error.statusCode, { ...error.addonData });
        return;
      }
      if (error instanceof ScannerTicketRedeemError) {
        res.fail(error.message, error.statusCode, { ...error.ticketData });
        return;
      }
      next(error);
    }
  }
}
