import { AuthenticatedRequest } from '@/middleware/authmiddleware';
import { TransactionReportService } from './transaction-report.service';
import { NextFunction, Response } from 'express';

const transactionReportService = new TransactionReportService();

export class TransactionReportController {
  async getTransactionReport(
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> {
    const { is_all, page, limit } = req.query;
    try {
      const { rows, total } = await transactionReportService.getTransactionReport(
        req.query as any,
        req.user,
      );

      const isAll = String(is_all) === 'true';
      if (isAll) {
        res.success(rows, 'Transaction report fetched successfully');
      } else {
        res.paginated(
          rows,
          Number(page),
          Number(limit),
          Number(total),
          'Transaction report fetched successfully',
        );
      }
    } catch (error) {
      next(error);
    }
  }

  async generateTransactionReportExcel(
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> {
    try {
      const query = req.query as Record<string, any>;
      const queryWithoutPagination = { ...query, is_all: 'true' };
      const { rows } = await transactionReportService.getTransactionReport(
        queryWithoutPagination as any,
        req.user,
      );

      const filename = `transaction-report-${Date.now()}.xlsx`;

      res.setHeader(
        'Content-Type',
        'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      );
      res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);

      await transactionReportService.generateTransactionReportExcel(res, rows.data, {
        title: 'Transaction Report',
        businessUnitId: query['business_unit_id'] ? Number(query['business_unit_id']) : undefined,
        userId: query['user_id'] ? Number(query['user_id']) : undefined,
        search: query['search'] as string,
        fromDate: query['created_at_min'] as string,
        toDate: query['created_at_max'] as string,
      });
    } catch (error) {
      next(error);
    }
  }
}
