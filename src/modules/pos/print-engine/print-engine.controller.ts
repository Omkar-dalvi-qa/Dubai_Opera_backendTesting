import { NextFunction, Response } from 'express';
import { PrintEngineService } from './print-engine.service';
import { AuthenticatedRequest } from '@/middleware/authmiddleware';

const printEngineService = new PrintEngineService();

export class PrintEngineController {
  async generatePrintHtml(
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> {
    try {
      const { format_type, transaction_id } = req.query;
      const data = await printEngineService.generatePrintHtml({ format_type: String(format_type), transaction_id: Number(transaction_id) });
      res.success(data, 'Print html fetched successfully');
    } catch (error) {
      next(error);
    }
  }
}
