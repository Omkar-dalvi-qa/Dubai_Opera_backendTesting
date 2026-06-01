import { NextFunction, Response } from 'express';
import { PrintEngineService } from './print-engine.service';
import { AuthenticatedRequest } from '@/middleware/authmiddleware';

const printEngineService = new PrintEngineService();

export class PrintEngineController {
  async generatePrintData(
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> {
    try {
      const { format_type, order_number } = req.query;
      const data = await printEngineService.generatePrintData(
        { format_type: String(format_type), order_number: String(order_number) },
        req.user,
      );

      res.success(data, 'Print data fetched successfully');
    } catch (error) {
      next(error);
    }
  }

  async generateLastReceipt(
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> {
    try {
      const data = await printEngineService.generateLastReceipt(req.user);
      res.success(data, 'Last receipt fetched successfully');
    } catch (error) {
      next(error);
    }
  }
}
