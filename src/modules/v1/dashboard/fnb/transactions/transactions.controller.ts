import { Response, NextFunction } from 'express';
import type { AuthenticatedRequest } from '@/middleware/authmiddleware';
import { FnbTransactionsService } from './transactions.service';

const service = new FnbTransactionsService();

function notFound(res: Response, message: string): void {
  res.status(404).json({ success: false, message });
}

export class FnbTransactionsController {
  async listTransactions(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const data = await service.listTransactions(req);
      res.success(data, 'Transactions retrieved successfully');
    } catch (e) {
      next(e);
    }
  }

  async getTransactionById(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const row = await service.getTransactionById(req, Number(req.params['id']));
      res.success(row, 'Transaction retrieved successfully');
    } catch (e: unknown) {
      if ((e as Error)?.message === 'Transaction was not found') {
        notFound(res, 'Transaction was not found');
        return;
      }
      next(e);
    }
  }

  async exportTransactions(_req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      res.status(501).json({
        success: false,
        message: 'Export is not implemented yet. Use GET /fnb/transactions with filters for now.',
      });
    } catch (e) {
      next(e);
    }
  }
}
