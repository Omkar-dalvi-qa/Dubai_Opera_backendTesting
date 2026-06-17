import { AuthenticatedRequest } from '@/middleware/authmiddleware';
import { NextFunction, Response } from 'express';
import { PosReportService } from './pos-report.service';

const posReportService = new PosReportService();

export class PosReportController {
  async getDailyTransactions(
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> {
    const { is_all, page, limit } = req.query;
    try {
      const { rows, total } = await posReportService.getDailyTransactions(
        req.query as any,
        req.user,
      );

      const isAll = String(is_all) === 'true';
      if (isAll) {
        res.success(rows, 'POS daily transaction report fetched successfully');
      } else {
        res.paginated(
          rows,
          Number(page),
          Number(limit),
          Number(total),
          'POS daily transaction report fetched successfully',
        );
      }
    } catch (error) {
      next(error);
    }
  }

  async generateDailyTransactionsExcel(
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> {
    try {
      const filename = `pos-daily-transactions-${Date.now()}.xlsx`;
      res.setHeader(
        'Content-Type',
        'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      );
      res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
      await posReportService.generateDailyTransactionsExcel(res, req.query, req.user);
    } catch (error) {
      next(error);
    }
  }

  async getTicketScanned(
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> {
    const { is_all, page, limit } = req.query;
    try {
      const { rows, total } = await posReportService.getTicketScanned(
        req.query as any,
        req.user,
      );

      const isAll = String(is_all) === 'true';
      if (isAll) {
        res.success(rows, 'POS ticket scanned report fetched successfully');
      } else {
        res.paginated(
          rows,
          Number(page),
          Number(limit),
          Number(total),
          'POS ticket scanned report fetched successfully',
        );
      }
    } catch (error) {
      next(error);
    }
  }

  async generateTicketScannedExcel(
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> {
    try {
      const filename = `pos-ticket-scanned-${Date.now()}.xlsx`;
      res.setHeader(
        'Content-Type',
        'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      );
      res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
      await posReportService.generateTicketScannedExcel(res, req.query, req.user);
    } catch (error) {
      next(error);
    }
  }

  async getAddonTransactions(
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> {
    const { is_all, page, limit } = req.query;
    try {
      const { rows, total } = await posReportService.getAddonTransactions(
        req.query as any,
        req.user,
      );

      const isAll = String(is_all) === 'true';
      if (isAll) {
        res.success(rows, 'POS addon transactions report fetched successfully');
      } else {
        res.paginated(
          rows,
          Number(page),
          Number(limit),
          Number(total),
          'POS addon transactions report fetched successfully',
        );
      }
    } catch (error) {
      next(error);
    }
  }

  async generateAddonTransactionsExcel(
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> {
    try {
      const filename = `pos-addon-transactions-${Date.now()}.xlsx`;
      res.setHeader(
        'Content-Type',
        'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      );
      res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
      await posReportService.generateAddonTransactionsExcel(res, req.query, req.user);
    } catch (error) {
      next(error);
    }
  }
}
