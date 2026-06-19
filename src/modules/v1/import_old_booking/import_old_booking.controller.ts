import { Request, Response, NextFunction } from 'express';
import {
  runBookingImport,
  verifyBookingCsv,
  listImportProducts,
  listImportSchedules,
  deleteScheduleBookings,
} from './import_old_booking.service';

export class ImportOldBookingController {
  async getProducts(_req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const products = await listImportProducts();
      res.success(products, 'Products fetched');
    } catch (error) {
      next(error);
    }
  }

  async getSchedules(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const productId = Number(req.params['productId']);
      if (!productId) {
        res.fail('productId is required', 400);
        return;
      }
      const schedules = await listImportSchedules(productId);
      res.success(schedules, 'Schedules fetched');
    } catch (error) {
      next(error);
    }
  }

  async verifyCsv(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const file = req.file;
      if (!file) {
        res.fail('CSV file is required', 400);
        return;
      }
      const csvContent = file.buffer.toString('utf-8');
      const organizationId = req.body.organizationId ? Number(req.body.organizationId) : null;
      const limit = req.body.limit ? Number(req.body.limit) : null;

      const result = await verifyBookingCsv({ csvContent, organizationId, dryRun: true, limit });
      res.success(result, 'Verification complete');
    } catch (error) {
      next(error);
    }
  }

  async importCsv(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const file = req.file;
      if (!file) {
        res.fail('CSV file is required', 400);
        return;
      }
      const csvContent = file.buffer.toString('utf-8');
      const organizationId = Number(req.body.organizationId ?? req.query['organizationId'] ?? 0) || null;
      const scheduleId = Number(req.body.scheduleId ?? req.query['scheduleId'] ?? 0) || null;
      const dryRun = req.body.dryRun === 'true' || req.body.dryRun === true || req.query['dryRun'] === 'true';
      const limit = Number(req.body.limit ?? req.query['limit'] ?? 0) || null;

      const result = await runBookingImport({ csvContent, organizationId, scheduleId, dryRun, limit });
      res.success(result, dryRun ? 'Dry run complete' : 'Import complete');
    } catch (error) {
      next(error);
    }
  }

  async deleteSchedule(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const scheduleId = Number(req.params['scheduleId']);
      if (!scheduleId) {
        res.fail('scheduleId is required', 400);
        return;
      }
      const result = await deleteScheduleBookings(scheduleId);
      res.success(result, 'Schedule bookings deleted');
    } catch (error) {
      next(error);
    }
  }
}
